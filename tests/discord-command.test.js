import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createDeferredDiscordResponse,
  createGearScoreModalResponse,
  createImmediateDiscordMessage,
  decodeDiscordEquipmentChoice,
  discordApplicationCommandOptionType,
  discordInteractionResponseType,
  discordMessageFlags,
  getDiscordEquipmentChoices,
  getGearScoreCommandDefinition,
  getGearScoreMessageCommandDefinition,
  parseGearScoreCommand,
} from '../server/utils/discord-command.js'
import { createDiscordJobLimiter } from '../server/utils/discord-rate-limit.js'
import { buildDiscordResult, parseDiscordInteraction } from '../server/utils/discord-results.js'

test('registers the user-installed slash command with current endgame equipment choices', () => {
  const command = getGearScoreCommandDefinition()
  const choices = getDiscordEquipmentChoices()

  assert.equal(command.name, 'gear-score')
  assert.deepEqual(command.integration_types, [1])
  assert.deepEqual(command.contexts, [0, 1, 2])
  assert.ok(choices.length <= 25, 'equipment choices must fit the Discord limit')
  assert.deepEqual(
    [...new Set(choices.map(choice => decodeDiscordEquipmentChoice(choice.value).gearType))],
    ['[sLv10] Weapons', '[sLv5] Accessories', '[9999] Armor', '[9999] Badge 6', '[9000] Accessories'],
  )
  assert.equal(new Set(choices.map(choice => choice.name)).size, choices.length)
  assert.equal(new Set(choices.map(choice => choice.value)).size, choices.length)
  assert.equal(
    command.options.find(option => option.name === 'image').type,
    discordApplicationCommandOptionType.attachment,
  )
  assert.equal(command.options.find(option => option.name === 'image').required, false)
  assert.deepEqual(
    command.options.find(option => option.name === 'equipment').choices,
    choices,
  )
  assert.equal(choices.some(choice => choice.name.includes('[5000] Accessories')), false)
  assert.equal(choices.some(choice => choice.name.includes('[4000] Weapon')), false)
})

test('the Score gear message command uses only supported attachments on the target message', () => {
  const command = getGearScoreMessageCommandDefinition()
  assert.deepEqual(command, {
    type: 3,
    name: 'Score gear',
    integration_types: [1],
    contexts: [0, 1, 2],
  })
  const first = { id: '1', content_type: 'image/png' }
  const second = { id: '2', content_type: 'image/webp' }
  const video = { id: '3', content_type: 'video/mp4' }
  const target = { id: 'target', author: { id: 'author' }, attachments: [second, video, first] }
  const interaction = {
    type: 2,
    user: { id: 'invoker' },
    data: {
      name: command.name,
      type: command.type,
      target_id: target.id,
      resolved: {
        messages: { other: { id: 'other', attachments: [first] }, target },
        attachments: { 1: first },
      },
    },
  }
  assert.deepEqual(parseGearScoreCommand(interaction), {
    mode: 'batch',
    attachments: [second, first],
    weaponProfile: 'Hybrid',
    isPrivate: true,
    userId: 'invoker',
  })
  target.attachments = [video, second]
  assert.equal(parseGearScoreCommand(interaction).mode, 'batch')
  target.attachments = [video]
  assert.throws(() => parseGearScoreCommand(interaction), { code: 'MISSING_IMAGE' })
  target.attachments = Array.from({ length: 10 }, (_, index) => ({ id: String(index), content_type: 'image/jpeg' }))
  assert.equal(parseGearScoreCommand(interaction).attachments.length, 10)
  target.attachments.push({ id: '11', content_type: 'image/png' })
  assert.throws(() => parseGearScoreCommand(interaction), { code: 'INVALID_BATCH' })
  interaction.data.target_id = 'missing'
  assert.throws(() => parseGearScoreCommand(interaction), { code: 'MISSING_IMAGE' })
})

test('decodes catalog-backed choices, including legacy hints from older command registrations', () => {
  assert.deepEqual(
    decodeDiscordEquipmentChoice('[9999] Armor::Chestplate'),
    { gearType: '[9999] Armor', pieceType: 'Chestplate' },
  )
  for (const [gearType, pieceType] of [
    ['[8000] Weapons', 'Weapon'],
    ['[6000] Armor', 'Chestplate'],
    ['[7000] Accessories', 'Cloak'],
    ['[3500] Badge 6', 'Badge'],
  ]) {
    assert.deepEqual(decodeDiscordEquipmentChoice(`${gearType}::${pieceType}`), { gearType, pieceType })
  }
  assert.equal(decodeDiscordEquipmentChoice('[sLv10] Weapons::Potential Levels'), null)
  assert.equal(decodeDiscordEquipmentChoice('[9999] Armor::Missing'), null)
  assert.equal(decodeDiscordEquipmentChoice('[5000] Accessories::Crystal'), null)
  assert.equal(decodeDiscordEquipmentChoice('[9999] Armor::Chestplate::extra'), null)
})

test('parses the attachment, equipment hint, privacy, and guild user', () => {
  const attachment = {
    id: 'attachment-1',
    url: 'https://cdn.discordapp.com/attachments/a/b/image.png',
    content_type: 'image/png',
    size: 128,
  }
  const parsed = parseGearScoreCommand({
    type: 2,
    member: { user: { id: 'user-1' } },
    data: {
      name: 'gear-score',
      options: [
        { type: 11, name: 'image', value: 'attachment-1' },
        { type: 3, name: 'equipment', value: '[9999] Armor::Chestplate' },
        { type: 5, name: 'private', value: true },
      ],
      resolved: {
        attachments: {
          'attachment-1': attachment,
        },
      },
    },
  })

  assert.equal(parsed.mode, 'single')
  assert.equal(parsed.attachment, attachment)
  assert.deepEqual(parsed.gearHint, {
    gearType: '[9999] Armor',
    pieceType: 'Chestplate',
  })
  assert.equal(parsed.isPrivate, true)
  assert.equal(parsed.userId, 'user-1')
})

test('only the picker defaults to private results, including when it submits just one file', () => {
  const dm = { type: 2, user: { id: 'dm-user' }, data: { name: 'gear-score' } }
  const open = parseGearScoreCommand(dm)
  assert.deepEqual(open, { mode: 'modal', userId: 'dm-user', isPrivate: true })
  const modal = createGearScoreModalResponse(open)
  assert.equal(modal.type, 9)
  const [files, profile] = modal.data.components
  assert.equal(files.type, 18)
  assert.equal(files.component.type, 19)
  assert.equal(files.component.min_values, 1)
  assert.equal(files.component.max_values, 10)
  assert.deepEqual(files.component.file_types, ['.png', '.jpeg', '.jpg', '.webp'])
  assert.equal(profile.type, 18)
  assert.equal(profile.component.type, 3)
  assert.equal(profile.component.required, false)
  assert.deepEqual(profile.component.options.map(option => option.value), ['Direct', 'Hybrid', 'Summon'])
  assert.equal(profile.component.options.find(option => option.default).value, 'Hybrid')
  const continuation = createGearScoreModalResponse(open, { maxFiles: 4, weaponProfile: 'Direct' })
  assert.equal(continuation.data.components[0].component.max_values, 4)
  assert.equal(continuation.data.components.length, 1)
  assert.match(continuation.data.components[0].description, /Direct/)

  const submission = batchSubmission(modal, ['11'])
  assert.equal(parseGearScoreCommand(submission).isPrivate, true)
  assert.equal(parseGearScoreCommand(submission).weaponProfile, 'Hybrid')
  submission.data.components.pop()
  assert.equal(parseGearScoreCommand(submission).weaponProfile, 'Hybrid')

  dm.data.options = [{ type: 11, name: 'image', value: '11' }]
  dm.data.resolved = submission.data.resolved
  assert.equal(parseGearScoreCommand(dm).isPrivate, false)
})

test('a failed single screenshot offers a one-file retry with a validated equipment hint', () => {
  const result = buildDiscordResult([{ error: { code: 'equipment_unresolved' } }])
  const message = {
    ...result, flags: 64, application_id: 'app', interaction_metadata: { user: { id: 'user' } },
  }
  const click = parseDiscordInteraction({
    application_id: 'app', type: 3, user: { id: 'user' }, message,
    data: { custom_id: result.components[0].components[0].custom_id },
  })
  const modal = createGearScoreModalResponse(click)
  const [files, hint] = modal.data.components
  assert.equal(files.component.max_values, 1)
  assert.equal(hint.component.custom_id, 'equipment')
  const retry = values => parseDiscordInteraction({
    ...batchSubmission(modal, ['11'], values), application_id: 'app', message,
  })
  assert.deepEqual(retry(['[9999] Armor::Helmet']).gearHint, { gearType: '[9999] Armor', pieceType: 'Helmet' })
  assert.equal(retry([]).isPrivate, true)
  assert.throws(() => retry(['Unknown']), { code: 'INVALID_EQUIPMENT_HINT' })
})

test('batch upload preserves ten identical filenames in picker order and respects the selected profile and privacy', () => {
  const open = parseGearScoreCommand({
    type: 2,
    user: { id: 'user' },
    data: { name: 'gear-score', options: [{ type: 5, name: 'private', value: false }] },
  })
  const modal = createGearScoreModalResponse(open)
  const ids = Array.from({ length: 10 }, (_, i) => String(100 - i))
  const submission = batchSubmission(modal, ids, ['Summon'])
  submission.data.components.reverse()
  const parsed = parseGearScoreCommand(submission)
  assert.equal(parsed.mode, 'batch')
  assert.equal(parsed.userId, 'user')
  assert.equal(parsed.isPrivate, false)
  assert.equal(parsed.weaponProfile, 'Summon')
  assert.deepEqual(parsed.attachments.map(file => file.id), ids)
})

test('invalid picker payloads and misplaced equipment hints fail before starting work', () => {
  const modal = createGearScoreModalResponse({ isPrivate: true })
  const submit = () => batchSubmission(modal, ['11', '22'])
  for (const ids of [[], ['11', '11'], Array.from({ length: 11 }, (_, i) => String(i))]) {
    assert.throws(() => parseGearScoreCommand(batchSubmission(modal, ids)), { code: 'INVALID_BATCH' })
  }
  for (const values of [['Stone'], ['Hybrid', 'Direct'], 'Direct']) {
    assert.throws(() => parseGearScoreCommand(batchSubmission(modal, ['11'], values)), { code: 'INVALID_WEAPON_PROFILE' })
  }
  const unknown = submit()
  unknown.data.custom_id = 'unrelated'
  assert.throws(() => parseGearScoreCommand(unknown), { code: 'UNSUPPORTED_MODAL' })
  const missing = submit()
  delete missing.data.resolved.attachments['22']
  assert.throws(() => parseGearScoreCommand(missing), { code: 'MISSING_IMAGE' })
  const malformed = submit()
  malformed.data.components.push(malformed.data.components[0])
  assert.throws(() => parseGearScoreCommand(malformed), { code: 'INVALID_BATCH' })
  const anonymous = submit()
  delete anonymous.member
  assert.throws(() => parseGearScoreCommand(anonymous), { code: 'MISSING_USER' })
  assert.throws(() => parseGearScoreCommand({
    type: 2,
    user: { id: 'user' },
    data: { name: 'gear-score', options: [{ type: 3, name: 'equipment', value: '[9999] Armor::Helmet' }] },
  }), { code: 'MISSING_IMAGE' })
})

function batchSubmission(modal, ids, profile = []) {
  const [files, profiles] = modal.data.components
  return {
    type: 5,
    member: { user: { id: 'user' } },
    data: {
      custom_id: modal.data.custom_id,
      components: [
        { type: 18, component: { type: 19, custom_id: files.component.custom_id, values: ids } },
        { type: 18, component: { type: 3, custom_id: profiles.component.custom_id, values: profile } },
      ],
      resolved: { attachments: Object.fromEntries(ids.map(id => [id, { id, filename: 'screenshot.png' }])) },
    },
  }
}

test('requires a resolved attachment and a valid generated equipment value', () => {
  assert.throws(
    () => parseGearScoreCommand({
      type: 2,
      data: {
        name: 'gear-score',
        options: [{ type: 11, name: 'image', value: 'missing' }],
        resolved: { attachments: {} },
      },
    }),
    error => error.code === 'MISSING_IMAGE',
  )

  assert.throws(
    () => parseGearScoreCommand({
      type: 2,
      data: {
        name: 'gear-score',
        options: [
          { type: 11, name: 'image', value: 'image' },
          { type: 3, name: 'equipment', value: 'invalid' },
        ],
        resolved: { attachments: { image: {} } },
      },
    }),
    error => error.code === 'INVALID_EQUIPMENT_HINT',
  )
})

test('deferred privacy is fixed on the initial Discord response', () => {
  assert.deepEqual(createDeferredDiscordResponse(false), {
    type: discordInteractionResponseType.deferredChannelMessage,
    data: {},
  })
  assert.deepEqual(createDeferredDiscordResponse(true), {
    type: discordInteractionResponseType.deferredChannelMessage,
    data: { flags: discordMessageFlags.ephemeral },
  })
  assert.deepEqual(createImmediateDiscordMessage('Try later.').data.allowed_mentions, {
    parse: [],
  })
})

test('active and global job limits apply per batch and never charge a rejected request', () => {
  const limiter = createDiscordJobLimiter()
  const first = limiter.acquire('one', 100_000, 4)
  const second = limiter.acquire('two', 100_000, 10)

  assert.equal(first.ok, true)
  assert.equal(second.ok, true)
  assert.equal(limiter.acquire('one', 100_001).code, 'USER_ACTIVE')
  assert.equal(limiter.acquire('three', 100_001).code, 'BUSY')
  assert.equal(limiter.available('one', 100_001), 6)
  assert.equal(limiter.available('three', 100_001), 10)

  first.release()
  const third = limiter.acquire('three', 100_002, 10)
  assert.equal(third.ok, true)
  first.release()
  assert.equal(limiter.activeJobs, 2)
  second.release()
  third.release()
  assert.equal(limiter.activeJobs, 0)
})
