import {
  createError,
  defineEventHandler,
  getHeader,
  getRequestURL,
  readRawBody,
} from 'h3'
import {
  downloadDiscordAttachment,
  editOriginalDiscordResponse,
  getDiscordFailureContent,
  getDiscordLimiterMessage,
} from '../../utils/discord-api.js'
import { registerDiscordBackgroundTask } from '../../utils/discord-background.js'
import { evaluateImportedGear } from '../../../app/features/gear-score/gear-evaluation.js'
import {
  createDeferredDiscordResponse,
  createGearScoreModalResponse,
  createImmediateDiscordMessage,
  discordInteractionResponseType,
  discordInteractionType,
} from '../../utils/discord-command.js'
import { getDiscordGearPosition } from '../../utils/discord-batch.js'
import {
  buildDiscordResult,
  createPlannerPreview,
  parseDiscordInteraction,
  restoreDiscordResults,
} from '../../utils/discord-results.js'
import { discordJobLimiter } from '../../utils/discord-rate-limit.js'
import {
  discordInteractionReplayGuard,
  getDiscordSafetyIdentifier,
  verifyDiscordRequest,
} from '../../utils/discord-request.js'

const singleDeadlineMs = 15_000
const batchDeadlineMs = 45_000
const discordEditDeadlineMs = 15_000

export default defineEventHandler(async (event) => {
  const applicationId = process.env.DISCORD_APPLICATION_ID
  const publicKey = process.env.DISCORD_PUBLIC_KEY
  if (!applicationId || !publicKey) {
    throw createError({
      statusCode: 500,
      statusMessage: 'Discord interactions are not configured.',
    })
  }

  const signature = getHeader(event, 'x-signature-ed25519')
  const timestamp = getHeader(event, 'x-signature-timestamp')
  const rawBody = await readRawBody(event, false)
  const isVerified = await verifyDiscordRequest({
    body: rawBody,
    signature,
    timestamp,
    publicKey,
  })
  if (!isVerified) {
    throw createError({
      statusCode: 401,
      statusMessage: 'Invalid Discord request signature.',
    })
  }

  let interaction
  try {
    interaction = JSON.parse(rawBody.toString('utf8'))
  }
  catch {
    throw createError({
      statusCode: 400,
      statusMessage: 'Invalid Discord interaction payload.',
    })
  }

  if (String(interaction.application_id || '') !== applicationId) {
    throw createError({
      statusCode: 401,
      statusMessage: 'Discord application ID does not match.',
    })
  }

  if (interaction.type === discordInteractionType.ping) {
    return { type: discordInteractionResponseType.pong }
  }

  let command
  try {
    command = parseDiscordInteraction(interaction)
  }
  catch (error) {
    return createImmediateDiscordMessage(error.message)
  }

  const interactionId = String(interaction.id || '')
  if (!interactionId) {
    return createImmediateDiscordMessage('Discord did not provide a valid interaction ID.')
  }
  const safetyIdentifier = getDiscordSafetyIdentifier(command.userId, applicationId)
  const publicSiteUrl = getPublicSiteUrl(event)
  // Opening a picker or previewing a plan never downloads or charges an image.
  if (command.mode === 'modal') {
    const quota = discordJobLimiter.check(safetyIdentifier)
    if (!quota.ok) return createImmediateDiscordMessage(getDiscordLimiterMessage(quota))
    return createGearScoreModalResponse(command, {
      maxFiles: Math.min(command.maxFiles ?? quota.remaining, quota.remaining),
      weaponProfile: command.weaponProfile,
    })
  }
  if (command.mode === 'plan') {
    try {
      return createPlannerPreview(command.selected, publicSiteUrl)
    }
    catch {
      return createImmediateDiscordMessage('This result could not be restored. Run `/gear-score` again.')
    }
  }

  const response = command.previous
    ? { type: discordInteractionResponseType.deferredUpdate }
    : createDeferredDiscordResponse(command.isPrivate)
  if (!discordInteractionReplayGuard.claim(interactionId)) {
    return discordInteractionReplayGuard.getResponse(interactionId) || response
  }

  const attachments = command.attachments ?? [command.attachment]
  const lease = discordJobLimiter.acquire(safetyIdentifier, Date.now(), attachments.length)
  if (!lease.ok) {
    const response = createImmediateDiscordMessage(getDiscordLimiterMessage(lease))
    discordInteractionReplayGuard.setResponse(interactionId, response)
    return response
  }

  let backgroundCancelled = false
  let unstarted = attachments.length
  const backgroundTask = scheduleDiscordBackgroundTask(() => {
    if (backgroundCancelled) {
      return undefined
    }

    return processGearScoreInteraction({
      applicationId,
      interactionToken: interaction.token,
      attachments,
      gearHint: command.gearHint,
      weaponProfile: command.weaponProfile,
      previous: command.previous,
      onStartImage: () => { unstarted-- },
      publicSiteUrl,
    })
  })
    .catch(error => logDiscordJob('background_failed', Date.now(), error))
    .finally(() => lease.release(unstarted))

  try {
    registerDiscordBackgroundTask(event, backgroundTask)
  }
  catch (error) {
    backgroundCancelled = true
    lease.release(unstarted)
    discordInteractionReplayGuard.release(interactionId)
    throw createError({
      statusCode: 500,
      statusMessage: error.message,
    })
  }

  discordInteractionReplayGuard.setResponse(interactionId, response)
  return response
})

export async function processGearScoreInteraction({
  applicationId,
  interactionToken,
  attachment,
  attachments = [attachment],
  previous,
  gearHint,
  weaponProfile,
  publicSiteUrl,
  onStartImage,
  importGearImageImpl,
  evaluateImportedGearImpl: evaluateGear = evaluateImportedGear,
  renderGearSnapshotBufferImpl,
  downloadDiscordAttachmentImpl = downloadDiscordAttachment,
  editOriginalDiscordResponseImpl = editOriginalDiscordResponse,
  loadSnapshotItemImageImpl = loadSnapshotItemImage,
  loadSnapshotFontImpl = loadSnapshotFont,
  signal = AbortSignal.timeout(attachments.length > 1 ? batchDeadlineMs : singleDeadlineMs),
}) {
  const startedAt = Date.now()
  const edit = payload => editOriginalDiscordResponseImpl({
    applicationId,
    interactionToken,
    ...payload,
    signal: AbortSignal.timeout(discordEditDeadlineMs),
  })

  try {
    const importImage = importGearImageImpl
      || (await import('../../utils/gear-image-import-service.js')).importGearImage
    const results = restoreDiscordResults(previous ?? [])
    const offset = Math.max(0, ...results.map(item => parseInt(item.number, 10)))

    // Limit peak decoded pixel memory to one image per job. Failures and
    // skipped downloads keep their original numbers alongside verified items.
    for (const [index, image] of attachments.entries()) {
      const number = offset + index + 1
      try {
        signal.throwIfAborted()
        onStartImage?.()
        const { buffer, mimeType } = await downloadDiscordAttachmentImpl(image, { signal })
        const imported = await importImage({
          buffer, mimeType, gearHint, weaponProfile, signal, comparePosition: getDiscordGearPosition,
        })
        signal.throwIfAborted()
        const pair = Array.isArray(imported)
        for (const [side, item] of (pair ? imported : [imported]).entries()) {
          const label = pair ? `${number}${side ? 'R' : 'L'}` : number
          try {
            results.push({ number: label, evaluation: evaluateGear(item), itemName: item.itemName })
          }
          catch (error) {
            results.push({ number: label, error })
          }
        }
      }
      catch (error) {
        results.push({ number, error })
      }
    }

    const response = buildDiscordResult(results, publicSiteUrl)
    if (results.length === 1 && results[0].evaluation && !signal.aborted) {
      const { snapshotPayload } = results[0].evaluation
      try {
        const [itemImageBuffer, geistFontBuffers] = await Promise.all([
          loadSnapshotItemImageImpl(snapshotPayload),
          loadSnapshotFontImpl(),
        ])
        const renderSnapshot = renderGearSnapshotBufferImpl
          || (await import('../../utils/gear-snapshot.js')).renderGearSnapshotBuffer
        signal.throwIfAborted()
        const file = await renderSnapshot(snapshotPayload, {
          ...(itemImageBuffer ? { itemImageBuffer } : {}),
          ...(geistFontBuffers?.length ? { geistFontBuffers } : {}),
        })
        if (!signal.aborted) response.file = file
      }
      catch (error) {
        // A missing font or failed render shouldn't cost the player a score.
        logDiscordJob('snapshot_failed', startedAt, error)
      }
    }

    await edit(response)
    const failure = results.find(item => item.error)
    const outcome = results.some(item => item.evaluation) ? 'partial' : 'evaluation_failed'
    logDiscordJob(failure ? outcome : 'success', startedAt, failure?.error)
  }
  catch (error) {
    // Preserve the original scores if a continuation cannot be restored or edited.
    if (!previous) {
      try {
        await edit({ content: getDiscordFailureContent(error) })
      }
      catch (editError) {
        logDiscordJob('edit_failed', startedAt, editError)
      }
    }
    logDiscordJob('evaluation_failed', startedAt, error)
  }
}

async function loadSnapshotItemImage(snapshotPayload) {
  const itemImageKey = String(snapshotPayload?.itemImageKey || '').split('/').pop()
  if (!itemImageKey) {
    return null
  }

  const itemImage = await useStorage('assets:gear-images').getItemRaw(itemImageKey)
  if (!itemImage) {
    return null
  }

  return Buffer.from(itemImage)
}

async function loadSnapshotFont() {
  const storage = useStorage('assets:snapshot-fonts')
  const fontBuffers = await Promise.all(
    [400, 500, 600, 700, 800, 900].map(async (weight) => {
      const font = await storage.getItemRaw(`geist-latin-${weight}-normal.woff2`)
      return font ? Buffer.from(font) : null
    }),
  )
  return fontBuffers.filter(Boolean)
}

export function scheduleDiscordBackgroundTask(task, schedule = setTimeout) {
  return new Promise((resolve) => {
    schedule(resolve, 0)
  }).then(task)
}

function getPublicSiteUrl(event) {
  const configuredUrl = process.env.NUXT_PUBLIC_SITE_URL
    || process.env.VERCEL_PROJECT_PRODUCTION_URL
    || process.env.VERCEL_URL
  if (configuredUrl) {
    return /^[a-z][a-z\d+.-]*:\/\//i.test(configuredUrl)
      ? configuredUrl
      : `https://${configuredUrl}`
  }

  return getRequestURL(event).origin
}

function logDiscordJob(outcome, startedAt, error) {
  const elapsedMs = Math.max(0, Date.now() - startedAt)
  const code = String(error?.code || error?.name || (outcome === 'success' ? 'OK' : 'UNKNOWN'))
  console.info('[discord-gear-score]', { outcome, code, elapsedMs })
}
