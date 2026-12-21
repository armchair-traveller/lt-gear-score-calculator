import { isWeaponProfile } from '../../app/utils/gear.js'
import { evaluateSharedGear } from '../../app/features/gear-score/gear-evaluation.js'
import { parseShareState } from '../../app/features/gear-score/share-url.js'
import { buildDiscordBatch } from './discord-batch.js'
import {
  buildDiscordSuccessContent,
  getDiscordFailureContent,
  getDiscordShareUrl,
} from './discord-api.js'
import {
  createImmediateDiscordMessage,
  discordInteractionType,
  discordMessageFlags,
  parseGearScoreCommand,
} from './discord-command.js'

const addId = 'gear-score:add'
const retryId = 'gear-score:retry'
const planId = 'gear-score:plan'
// Each of ten screenshots can contain a comparison pair. Keep subsequent
// additions within the same layout and Discord's 25-option select limit.
const maxPieces = 20

function actionRow(components) {
  return { type: 1, components }
}

function link(label, url) {
  return { type: 2, style: 5, label, url }
}

function maxAdditionalFiles(count) {
  return Math.floor((maxPieces - count) / 2)
}

function itemLabel({ number, position, evaluation }) {
  const { gearType, pieceType } = evaluation
  const series = gearType.split(' ')[0]
  const profile = isWeaponProfile(gearType, pieceType) ? ` · ${pieceType}` : ''
  return `#${number} ${position} ${series.slice(1, -1)}${profile}`
}

function formatItem(item, site) {
  const { summary, projection, snapshotPayload, sharePath } = item.evaluation
  const label = itemLabel(item)
  const url = getDiscordShareUrl(site, sharePath)
  const title = url ? `[${label}](${url})` : label
  const level = snapshotPayload.current.levelLabel
  const current = `**${summary.scoreText} · ${summary.tier}** · ${summary.ratingText} DI`
  const projected = projection.available ? ` → ${projection.rating} DI` : ''
  return `${title} · ${level} · ${current}${projected}`
}

function comparisonTitle({ position, items, projectedLeader }) {
  const [first, second] = items
  const gap = first.evaluation.summary.rating - second.evaluation.summary.rating
  const current = gap > 0
    ? `${position} · #${first.number} leads #${second.number} by ${gap.toFixed(2)}% DI`
    : `${position} · tied for highest DI`
  if (!items.some(item => item.evaluation.projection.available)) return current
  return projectedLeader
    ? `${current} · #${projectedLeader.number} leads at max level`
    : `${current} · no clear winner at max level`
}

function buildEmbed(batch, site) {
  const { items, failures, comparisons, priorities } = batch
  const description = []
  const upgrades = priorities.filter(item => item.opportunityDI > 0.0001).slice(0, 3)
  if (upgrades.length && items.length > 1) {
    description.push('**Upgrade priority · estimated DI to benchmark at max level**')
    description.push(upgrades.map(item =>
      `#${item.number} ${item.position} +${item.opportunityDI.toFixed(2)}%`,
    ).join('  ·  '))
  }
  const fields = []
  function addRows(name, lines) {
    // Never split a calculator URL or a line of retry guidance between fields.
    let field
    for (const line of lines) {
      if (!field || field.value.length + line.length + 1 > 1024) {
        field = { name, value: line }
        fields.push(field)
      } else {
        field.value += `\n${line}`
      }
    }
  }
  const compared = new Set()
  for (const group of comparisons) {
    compared.add(group.position)
    addRows(comparisonTitle(group), group.items.map(item => formatItem(item, site)))
  }
  const others = items.filter(item => !compared.has(item.position))
  addRows(comparisons.length ? 'Other gear' : 'Scores', others.map(item => formatItem(item, site)))

  const retries = Map.groupBy(failures, item => getDiscordFailureContent(item.error))
  addRows('Try these again', Array.from(retries, ([reason, group]) =>
    `**${group.map(item => `#${item.number}`).join(', ')}** · ${reason}`,
  ))
  const notes = ['Numbers follow upload order']
  if ([...items, ...failures].some(item => /[LR]$/.test(item.number))) notes.push('L/R = left/right')
  if (items.some(item => item.evaluation.projection.available)) notes.push('→ projected at max level')
  return {
    title: `${items.length} ${items.length === 1 ? 'piece' : 'pieces'} scored`
      + (failures.length ? ` · ${failures.length} to retry` : ''),
    color: 0x5865f2,
    ...(description.length ? { description: description.join('\n') } : {}),
    fields,
    footer: { text: notes.join(' · ') },
  }
}

export function buildDiscordResult(results, site) {
  const single = results.length === 1
  const buttons = []
  const components = []
  const response = { components }
  let count = 0
  if (single) {
    const [{ evaluation, error, itemName }] = results
    if (evaluation) {
      count = 1
      response.content = buildDiscordSuccessContent(evaluation, itemName)
      const url = getDiscordShareUrl(site, evaluation.sharePath, evaluation.shareQuery)
      if (url) buttons.push(link('Open in the calculator', url))
    } else {
      response.content = getDiscordFailureContent(error)
    }
  } else {
    const batch = buildDiscordBatch(results)
    count = batch.items.length
    response.embeds = [buildEmbed(batch, site)]
    if (count) {
      // Discord sends the original components back on subsequent interactions.
      // Carry the same verified stats as the calculator links, never images or tokens.
      const options = batch.items.map(item => ({
        label: `${itemLabel(item)} · ${item.evaluation.summary.scoreText}`,
        value: `${item.number}:${item.evaluation.shareQuery}`,
      }))
      components.push(actionRow([{
        type: 3, custom_id: planId, placeholder: 'Preview in planner · choose one piece per slot',
        min_values: 1, max_values: count, options,
      }]))
      if (batch.plannerPath && site) {
        buttons.push(link('Preview all in planner', getDiscordShareUrl(site, batch.plannerPath)))
      }
    }
  }
  if (single && !count) {
    buttons.push({ type: 2, style: 1, custom_id: retryId, label: 'Retry with optional hint' })
  } else if (maxAdditionalFiles(count)) {
    const label = single ? 'Compare or add gear' : count < results.length ? 'Add or retry gear' : 'Add gear'
    buttons.push({ type: 2, style: 1, custom_id: addId, label })
  }
  if (buttons.length) components.push(actionRow(buttons))
  return response
}

// Only read the components on the original Discord-signed app message. A
// selected value must reference an option the app actually offered there.
function readPreviousResults(components) {
  const menu = components.find(component => component.custom_id === planId)
  if (!menu) {
    const url = components.find(component => component.style === 5)?.url
    return url ? [{ number: 1, query: new URL(url).search }] : []
  }
  return menu.options.map(({ value }) => {
    const [number, query] = value.split(':')
    return { number, query, value }
  })
}

export function parseDiscordInteraction(interaction) {
  const component = interaction.type === discordInteractionType.messageComponent
  const command = component ? null : parseGearScoreCommand(interaction)
  if (!component && !(interaction.type === discordInteractionType.modalSubmit && interaction.message)) {
    return command
  }

  const { message, data } = interaction
  const userId = interaction.member?.user?.id || interaction.user?.id
  const owner = message?.interaction_metadata?.user?.id ?? message?.interaction?.user?.id
  if (!userId || userId !== owner || message.application_id !== interaction.application_id) {
    throw new Error('Only the player who requested this score can change it. Start your own with `/gear-score`.')
  }
  const components = message.components.flatMap(row => row.components)
  const previous = readPreviousResults(components)
  if (component && data.custom_id === planId) {
    const values = new Set(data.values)
    const selected = previous.filter(item => values.has(item.value))
    if (!selected.length || selected.length !== values.size) throw new Error('Select gear from this result.')
    return { mode: 'plan', selected, userId, isPrivate: true }
  }

  const isPrivate = Boolean(message.flags & discordMessageFlags.ephemeral)
  const retry = components.some(button => button.custom_id === retryId)
  const maxFiles = retry ? 1 : maxAdditionalFiles(previous.length)
  if ((!retry && !components.some(button => button.custom_id === addId))
    || (component && data.custom_id !== (retry ? retryId : addId))
    || (command && (command.isPrivate !== isPrivate || command.attachments.length > maxFiles))) {
    throw new Error('Start a new gear check with `/gear-score`.')
  }
  const weapon = previous.map(item => parseShareState(new URLSearchParams(item.query).get('it')))
    .find(item => isWeaponProfile(item.gearName, item.pieceName))
  if (component) {
    return { mode: 'modal', isPrivate, userId, maxFiles, weaponProfile: weapon?.pieceName, retry }
  }
  return { ...command, previous, weaponProfile: weapon?.pieceName ?? command.weaponProfile }
}

export function restoreDiscordResults(previous) {
  return previous.map(({ number, query }) => ({ number, evaluation: evaluateSharedGear(query) }))
}

export function createPlannerPreview(selected, site) {
  const batch = buildDiscordBatch(restoreDiscordResults(selected))
  if (batch.comparisons.length) {
    const positions = batch.comparisons.map(group => group.position).join(', ')
    return createImmediateDiscordMessage(`Choose one piece per slot. You selected multiple pieces for **${positions}**.`)
  }
  if (!batch.plannerPath) {
    return createImmediateDiscordMessage('Choose planner-supported pieces with at least three filled lines each.')
  }
  const url = getDiscordShareUrl(site, batch.plannerPath)
  return createImmediateDiscordMessage(`[Preview in planner](${url}) · Projected at max level. Your saved gear hasn’t changed.`)
}
