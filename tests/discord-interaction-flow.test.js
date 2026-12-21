import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { processGearScoreInteraction } from '../server/api/discord/interactions.post.js'
import { importGearImage } from '../server/utils/gear-image-import-service.js'
import { getDiscordGearPosition } from '../server/utils/discord-batch.js'
import { createPlannerPreview, parseDiscordInteraction } from '../server/utils/discord-results.js'

test('imports, evaluates, renders, and edits the same Discord response', async () => {
  const calls = []
  const evaluation = {
    gearType: '[9999] Armor',
    pieceType: 'Helmet',
    sharePath: '/?it=abc',
    snapshotPayload: {
      itemName: '[9999] Armor · Helmet',
      itemImageKey: 'Helmet_9999.png',
      current: { value: '72%', tier: 'S', levelLabel: 'Lv.2' },
      projected: null,
    },
  }

  await processGearScoreInteraction({
    applicationId: 'application',
    interactionToken: 'token',
    attachment: { id: 'attachment' },
    gearHint: { gearType: '[9999] Armor', pieceType: 'Helmet' },
    publicSiteUrl: 'https://latale.example',
    downloadDiscordAttachmentImpl: async () => ({
      buffer: Buffer.from('image'),
      mimeType: 'image/png',
    }),
    importGearImageImpl: async (input) => {
      calls.push(['import', input])
      return { imported: true }
    },
    evaluateImportedGearImpl: (input) => {
      calls.push(['evaluate', input])
      return evaluation
    },
    loadSnapshotItemImageImpl: async (payload) => {
      calls.push(['asset', payload])
      return Buffer.from('item')
    },
    loadSnapshotFontImpl: async () => {
      calls.push(['font'])
      return [Buffer.from('font')]
    },
    renderGearSnapshotBufferImpl: async (payload, options) => {
      calls.push(['render', payload, options])
      return Buffer.from('snapshot')
    },
    editOriginalDiscordResponseImpl: async (input) => {
      calls.push(['edit', input])
    },
  })

  assert.equal(calls[0][0], 'import')
  assert.deepEqual(calls[0][1].gearHint, {
    gearType: '[9999] Armor',
    pieceType: 'Helmet',
  })
  assert.equal(calls[1][0], 'evaluate')
  assert.deepEqual(calls[4][2], {
    itemImageBuffer: Buffer.from('item'),
    geistFontBuffers: [Buffer.from('font')],
  })
  assert.equal(calls[5][1].applicationId, 'application')
  assert.equal(calls[5][1].interactionToken, 'token')
  assert.deepEqual(calls[5][1].file, Buffer.from('snapshot'))
  assert.match(calls[5][1].content, /72%/)
  const [open, add] = calls[5][1].components[0].components
  assert.equal(open.label, 'Open in the calculator')
  assert.equal(open.url, 'https://latale.example/?it=abc')
  assert.equal(add.custom_id, 'gear-score:add')
})

test('edits the deferred response with guidance when evaluation fails', async () => {
  const edits = []

  await processGearScoreInteraction({
    applicationId: 'application',
    interactionToken: 'token',
    attachment: { id: 'attachment' },
    gearHint: null,
    publicSiteUrl: 'https://latale.example',
    downloadDiscordAttachmentImpl: async () => ({
      buffer: Buffer.from('image'),
      mimeType: 'image/png',
    }),
    importGearImageImpl: async () => ({ imported: true }),
    loadSnapshotFontImpl: async () => null,
    evaluateImportedGearImpl: () => {
      const error = new Error('review')
      error.code = 'lines_need_review'
      throw error
    },
    editOriginalDiscordResponseImpl: async input => edits.push(input),
  })

  assert.equal(edits.length, 1)
  assert.equal(edits[0].file, undefined)
  assert.match(edits[0].content, /did not score/i)
})

test('keeps the score and calculator button when rendering fails', async () => {
  const importCalls = []
  const edits = []

  await processGearScoreInteraction(createProcessOptions({
    importGearImageImpl: async (input) => {
      importCalls.push(input)
      return { pass: 'primary' }
    },
    evaluateImportedGearImpl: () => createEvaluation(),
    renderGearSnapshotBufferImpl: async () => {
      throw new Error('render failed')
    },
    editOriginalDiscordResponseImpl: async input => edits.push(input),
  }))

  assert.equal(importCalls.length, 1)
  assert.equal(edits.length, 1)
  assert.equal(edits[0].file, undefined)
  assert.match(edits[0].content, /72%/)
  assert.equal(edits[0].components[0].components[0].url, 'https://latale.example/?it=abc')
})

function createProcessOptions({
  imageBuffer = Buffer.from('image'),
  ...overrides
} = {}) {
  return {
    applicationId: 'application',
    interactionToken: 'token',
    attachment: { id: 'attachment' },
    gearHint: null,
    publicSiteUrl: 'https://latale.example',
    downloadDiscordAttachmentImpl: async () => ({
      buffer: imageBuffer,
      mimeType: 'image/png',
    }),
    loadSnapshotItemImageImpl: async () => null,
    loadSnapshotFontImpl: async () => null,
    renderGearSnapshotBufferImpl: async () => Buffer.from('snapshot'),
    editOriginalDiscordResponseImpl: async () => {},
    ...overrides,
  }
}

function createEvaluation() {
  return {
    gearType: '[9999] Armor',
    pieceType: 'Helmet',
    sharePath: '/?it=abc',
    snapshotPayload: {
      itemName: '[9999] Armor · Helmet',
      itemImageKey: 'Helmet_9999.png',
      current: { value: '72%', tier: 'S', levelLabel: 'Lv.2' },
      projected: null,
    },
  }
}

test('an ambiguous comparison produces retry guidance without a second pass', async () => {
  const edits = []
  let passes = 0
  await processGearScoreInteraction(createProcessOptions({
    importGearImageImpl: async () => {
      passes++
      throw Object.assign(new Error('Multiple items'), { code: 'multiple_items' })
    },
    editOriginalDiscordResponseImpl: async input => edits.push(input),
  }))

  assert.equal(passes, 1)
  assert.equal(edits.length, 1)
  assert.match(edits[0].content, /more than one item/)
  assert.equal(edits[0].file, undefined)
})

test('ten comparison screenshots fit one reply with twenty individually linked calculator results', async () => {
  const buffer = await readFile(new URL('fixtures/tooltip-comparison.png', import.meta.url))
  const pair = await importGearImage({ buffer, mimeType: 'image/png', comparePosition: getDiscordGearPosition })
  const edits = []
  await processGearScoreInteraction(createProcessOptions({
    attachments: Array.from({ length: 10 }, (_, id) => ({ id })),
    importGearImageImpl: async () => pair,
    editOriginalDiscordResponseImpl: async input => edits.push(input),
  }))
  assert.equal(edits.length, 1)
  assert.equal(edits[0].file, undefined)
  const [embed] = edits[0].embeds
  assert.match(embed.title, /^20 pieces/)
  assert.match(embed.fields[0].name, /tied for highest DI/)
  assert.ok(embed.fields.every(field => field.value.length <= 1024 && field.name.length <= 256))
  assert.ok(JSON.stringify(embed).length < 6000)
  assert.equal(embed.fields.flatMap(field => field.value.match(/https:\/\/latale\.example\/\?it=/g)).length, 20)
  const menu = edits[0].components[0].components[0]
  assert.equal(new Set(menu.options.map(option => option.value)).size, 20)
  assert.ok(menu.options.every(option => option.value.length <= 100))
  const selection = parseDiscordInteraction({
    type: 3, application_id: 'app', user: { id: 'owner' },
    message: {
      application_id: 'app', interaction_metadata: { user: { id: 'owner' } },
      components: edits[0].components,
    },
    data: { custom_id: menu.custom_id, values: menu.options.map(option => option.value) },
  })
  assert.match(createPlannerPreview(selection.selected, 'https://latale.example').data.content, /one piece per slot.*Weapon/)
})

test('a batch deadline returns earlier scores and stops starting downloads', async () => {
  const controller = new AbortController()
  const started = []
  const edits = []
  const buffer = await readFile(new URL('fixtures/tooltip-resized.png', import.meta.url))
  await processGearScoreInteraction(createProcessOptions({
    attachments: ['first', 'second', 'third'],
    signal: controller.signal,
    downloadDiscordAttachmentImpl: async (id, { signal }) => {
      started.push(id)
      if (id === 'second') controller.abort()
      signal.throwIfAborted()
      return { buffer, mimeType: 'image/png' }
    },
    editOriginalDiscordResponseImpl: async input => edits.push(input),
  }))
  assert.deepEqual(started, ['first', 'second'])
  assert.equal(edits.length, 1)
  assert.equal(edits[0].signal.aborted, false)
  const [embed] = edits[0].embeds
  assert.match(embed.fields[0].value, /#1 Weapon.*76%/)
  assert.match(embed.fields[1].value, /#2, #3.*too long/)
})
