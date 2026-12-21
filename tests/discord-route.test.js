import assert from 'node:assert/strict'
import {
  generateKeyPairSync,
  sign,
} from 'node:crypto'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import {
  createApp,
  toWebHandler,
} from 'h3'
import discordInteractionHandler from '../server/api/discord/interactions.post.js'
import { discordJobLimiter } from '../server/utils/discord-rate-limit.js'
import { discordInteractionReplayGuard, getDiscordSafetyIdentifier } from '../server/utils/discord-request.js'

test('Discord interaction route verifies and answers a signed PING', async () => {
  const previousApplicationId = process.env.DISCORD_APPLICATION_ID
  const previousPublicKey = process.env.DISCORD_PUBLIC_KEY
  const { privateKey, publicKey } = generateKeyPairSync('ed25519')
  const applicationId = '123456789'
  const publicKeyHex = publicKey
    .export({ type: 'spki', format: 'der' })
    .subarray(-32)
    .toString('hex')
  const timestamp = String(Math.floor(Date.now() / 1000))
  const body = JSON.stringify({
    type: 1,
    application_id: applicationId,
  })
  const signature = sign(
    null,
    Buffer.concat([Buffer.from(timestamp), Buffer.from(body)]),
    privateKey,
  ).toString('hex')

  process.env.DISCORD_APPLICATION_ID = applicationId
  process.env.DISCORD_PUBLIC_KEY = publicKeyHex

  try {
    const app = createApp()
    app.use(discordInteractionHandler)
    const handle = toWebHandler(app)
    const response = await handle(new Request(
      'http://localhost/api/discord/interactions',
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-signature-ed25519': signature,
          'x-signature-timestamp': timestamp,
        },
        body,
      },
    ))

    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), { type: 1 })

    const rejected = await handle(new Request(
      'http://localhost/api/discord/interactions',
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-signature-ed25519': '00'.repeat(64),
          'x-signature-timestamp': timestamp,
        },
        body,
      },
    ))
    assert.equal(rejected.status, 401)

    const staleTimestamp = String(Number(timestamp) - 10 * 60)
    const staleSignature = sign(
      null,
      Buffer.concat([Buffer.from(staleTimestamp), Buffer.from(body)]),
      privateKey,
    ).toString('hex')
    const stale = await handle(new Request(
      'http://localhost/api/discord/interactions',
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-signature-ed25519': staleSignature,
          'x-signature-timestamp': staleTimestamp,
        },
        body,
      },
    ))
    assert.equal(stale.status, 401)
  }
  finally {
    restoreEnvironmentVariable('DISCORD_APPLICATION_ID', previousApplicationId)
    restoreEnvironmentVariable('DISCORD_PUBLIC_KEY', previousPublicKey)
  }
})

test('duplicate signed commands keep the original deferred response semantics', async () => {
  const previousApplicationId = process.env.DISCORD_APPLICATION_ID
  const previousPublicKey = process.env.DISCORD_PUBLIC_KEY
  const previousVercel = process.env.VERCEL
  const originalFetch = globalThis.fetch
  const fixture = createSignedGearScoreCommand({
    applicationId: '987654321',
    interactionId: `interaction-${Date.now()}`,
  })
  const backgroundTasks = []
  const fetchCalls = []

  process.env.DISCORD_APPLICATION_ID = fixture.applicationId
  process.env.DISCORD_PUBLIC_KEY = fixture.publicKeyHex
  delete process.env.VERCEL
  discordInteractionReplayGuard.reset()
  discordJobLimiter.reset()
  globalThis.fetch = async (url, options = {}) => {
    fetchCalls.push({ method: options.method || 'GET', url: String(url) })
    if ((options.method || 'GET') === 'GET') {
      return new Response(new Uint8Array([0, 0, 0, 0]), {
        headers: {
          'content-type': 'image/png',
          'content-length': '4',
        },
      })
    }
    return new Response('{}')
  }

  try {
    const app = createApp()
    app.use((event) => {
      event.waitUntil = promise => backgroundTasks.push(promise)
    })
    app.use(discordInteractionHandler)
    const handle = toWebHandler(app)
    const first = await handle(fixture.createRequest())
    const duplicate = await handle(fixture.createRequest())

    assert.equal(first.status, 200)
    assert.equal(duplicate.status, 200)
    assert.deepEqual(await first.json(), { type: 5, data: {} })
    assert.deepEqual(await duplicate.json(), { type: 5, data: {} })
    assert.equal(backgroundTasks.length, 1)

    await Promise.allSettled(backgroundTasks)
    assert.equal(fetchCalls.filter(call => call.method === 'GET').length, 1)
    assert.equal(fetchCalls.filter(call => call.method === 'PATCH').length, 1)
  }
  finally {
    globalThis.fetch = originalFetch
    discordInteractionReplayGuard.reset()
    discordJobLimiter.reset()
    restoreEnvironmentVariable('DISCORD_APPLICATION_ID', previousApplicationId)
    restoreEnvironmentVariable('DISCORD_PUBLIC_KEY', previousPublicKey)
    restoreEnvironmentVariable('VERCEL', previousVercel)
  }
})

test('signed picker scores duplicates once, keeps partial results and appends to the owner’s response', async (t) => {
  const now = Date.now()
  t.mock.method(Date, 'now', () => now)
  const fixture = createSignedGearScoreCommand({ applicationId: '12345', interactionId: 'picker' })
  const userKey = getDiscordSafetyIdentifier('user-1', fixture.applicationId)
  const tasks = []
  const downloads = []
  const edits = []
  const env = {
    DISCORD_APPLICATION_ID: fixture.applicationId,
    DISCORD_PUBLIC_KEY: fixture.publicKeyHex,
    NUXT_PUBLIC_SITE_URL: 'https://latale.example',
    VERCEL: undefined,
  }
  for (const [name, value] of Object.entries(env)) {
    const previous = process.env[name]
    t.after(() => restoreEnvironmentVariable(name, previous))
    restoreEnvironmentVariable(name, value)
  }
  t.after(async () => {
    await Promise.allSettled(tasks)
    discordJobLimiter.reset()
    discordInteractionReplayGuard.reset()
  })

  const crop = await readFile(new URL('fixtures/tooltip-resized.png', import.meta.url))
  const pair = await readFile(new URL('fixtures/tooltip-comparison.png', import.meta.url))
  const images = { first: crop, broken: Buffer.from('bad image'), copy: crop, pair }
  t.mock.method(globalThis, 'fetch', async (url, { method, body }) => {
    if (method === 'GET') {
      const id = new URL(url).pathname.split('/').at(-1)
      downloads.push(id)
      return new Response(images[id], { headers: { 'content-type': 'image/png' } })
    }
    assert.equal(method, 'PATCH')
    edits.push({ url, ...JSON.parse(body) })
    return Response.json({})
  })
  const app = createApp()
  app.use((event) => {
    event.waitUntil = promise => tasks.push(promise)
  })
  app.use(discordInteractionHandler)
  const handle = toWebHandler(app)
  async function send(id, type, data, extra = {}) {
    const response = await handle(fixture.createRequest({ id, type, data, token: id, ...extra }))
    assert.equal(response.status, 200)
    return response.json()
  }
  function upload(modal, ids) {
    return {
      custom_id: modal.data.custom_id,
      components: modal.data.components.map(({ component: { type, custom_id } }) => ({
        type: 18,
        component: { type, custom_id, values: type === 19 ? ids : ['Summon'] },
      })),
      resolved: {
        attachments: Object.fromEntries(ids.map(id => [id, {
          id, size: images[id].length, content_type: 'image/png',
          url: `https://cdn.discordapp.com/ephemeral-attachments/123/456/${id}`,
        }])),
      },
    }
  }

  const picker = await send('open', 2, { type: 1, name: 'gear-score' })
  assert.equal(picker.type, 9)
  assert.equal(tasks.length, 0)
  assert.equal(discordJobLimiter.available(userKey), 10)
  const submission = upload(picker, ['first', 'broken', 'copy'])
  const deferred = await send('score', 5, submission)
  assert.deepEqual(deferred, { type: 5, data: { flags: 64 } })
  assert.deepEqual(await send('score', 5, submission), deferred)
  assert.equal(tasks.length, 1)
  await Promise.all(tasks)
  assert.deepEqual(downloads, ['first', 'broken', 'copy'])
  assert.equal(discordJobLimiter.available(userKey), 7)
  assert.equal(edits.length, 1)
  assert.match(edits[0].url, /\/score\/messages\/@original$/)
  const [comparison, failure] = edits[0].embeds[0].fields
  assert.match(comparison.name, /Weapon.*tied/i)
  assert.equal(comparison.value.match(/https:\/\/latale\.example\/\?it=/g).length, 2)
  assert.match(failure.value, /#2.*image/i)
  const [menu, add] = edits[0].components.flatMap(row => row.components)
  assert.equal(add.custom_id, 'gear-score:add')
  assert.equal(menu.options.length, 2)
  assert.match(menu.options[0].label, /#1.*Summon/)
  assert.match(menu.options[1].label, /#3.*Summon/)
  assert.notEqual(menu.options[0].value, menu.options[1].value)

  const message = {
    ...edits[0], flags: 64, application_id: fixture.applicationId,
    interaction_metadata: { user: { id: 'user-1' } },
  }
  const preview = await send('plan', 3, {
    custom_id: menu.custom_id, component_type: 3, values: [menu.options[1].value],
  }, { message })
  assert.equal(preview.data.flags, 64)
  assert.match(preview.data.content, /\/plan\?gp=/)
  const button = { custom_id: add.custom_id, component_type: 2 }
  const denied = await send('other-user', 3, button, { message, member: { user: { id: 'user-2' } } })
  assert.equal(denied.type, 4)
  assert.equal(denied.data.flags, 64)
  const next = await send('add', 3, button, { message })
  assert.equal(next.type, 9)
  assert.equal(next.data.components[0].component.max_values, 7)
  const update = upload(next, ['pair'])
  const rejected = await send('changed-privacy', 5, update, { message: { ...message, flags: 0 } })
  assert.equal(rejected.type, 4)
  assert.equal(rejected.data.flags, 64)
  assert.equal(discordJobLimiter.available(userKey), 7)
  assert.deepEqual(await send('append', 5, update, { message }), { type: 6 })
  await Promise.all(tasks)
  assert.deepEqual(downloads, ['first', 'broken', 'copy', 'pair'])
  assert.equal(discordJobLimiter.available(userKey), 6)
  assert.equal(edits.length, 2)
  assert.match(edits[1].url, /\/append\/messages\/@original$/)
  const options = edits[1].components[0].components[0].options
  assert.deepEqual(options.slice(0, 2), menu.options)
  assert.deepEqual(options.map(option => option.label.split(' ')[0]), ['#1', '#3', '#4L', '#4R'])
  assert.match(options[2].label, /Summon/)
})

test('duplicate limiter rejections replay the original immediate response', async () => {
  const previousApplicationId = process.env.DISCORD_APPLICATION_ID
  const previousPublicKey = process.env.DISCORD_PUBLIC_KEY
  const previousVercel = process.env.VERCEL
  const originalFetch = globalThis.fetch
  const fixture = createSignedGearScoreCommand({
    applicationId: '246813579',
    interactionId: `limited-interaction-${Date.now()}`,
  })
  const backgroundTasks = []

  process.env.DISCORD_APPLICATION_ID = fixture.applicationId
  process.env.DISCORD_PUBLIC_KEY = fixture.publicKeyHex
  delete process.env.VERCEL
  discordInteractionReplayGuard.reset()
  discordJobLimiter.reset()
  globalThis.fetch = async () => {
    throw new Error('A limited interaction must not start background work.')
  }

  try {
    assert.equal(discordJobLimiter.acquire('blocker-1').ok, true)
    assert.equal(discordJobLimiter.acquire('blocker-2').ok, true)

    const app = createApp()
    app.use((event) => {
      event.waitUntil = promise => backgroundTasks.push(promise)
    })
    app.use(discordInteractionHandler)
    const handle = toWebHandler(app)

    const first = await handle(fixture.createRequest())
    const duplicate = await handle(fixture.createRequest())
    const firstPayload = await first.json()
    const duplicatePayload = await duplicate.json()

    assert.equal(first.status, 200)
    assert.equal(duplicate.status, 200)
    assert.deepEqual(duplicatePayload, firstPayload)
    assert.equal(firstPayload.type, 4)
    assert.equal(firstPayload.data.flags, 64)
    assert.match(firstPayload.data.content, /handling other screenshots/i)
    assert.equal(backgroundTasks.length, 0)
  }
  finally {
    globalThis.fetch = originalFetch
    discordInteractionReplayGuard.reset()
    discordJobLimiter.reset()
    restoreEnvironmentVariable('DISCORD_APPLICATION_ID', previousApplicationId)
    restoreEnvironmentVariable('DISCORD_PUBLIC_KEY', previousPublicKey)
    restoreEnvironmentVariable('VERCEL', previousVercel)
  }
})

test('failed background registration cancels work and releases the replay claim', async () => {
  const previousApplicationId = process.env.DISCORD_APPLICATION_ID
  const previousPublicKey = process.env.DISCORD_PUBLIC_KEY
  const previousVercel = process.env.VERCEL
  const originalFetch = globalThis.fetch
  const fixture = createSignedGearScoreCommand({
    applicationId: '135792468',
    interactionId: `unregistered-interaction-${Date.now()}`,
  })
  let fetchCalls = 0

  process.env.DISCORD_APPLICATION_ID = fixture.applicationId
  process.env.DISCORD_PUBLIC_KEY = fixture.publicKeyHex
  delete process.env.VERCEL
  discordInteractionReplayGuard.reset()
  discordJobLimiter.reset()
  globalThis.fetch = async () => {
    fetchCalls += 1
    throw new Error('Cancelled background work must not make requests.')
  }

  try {
    const app = createApp()
    app.use(discordInteractionHandler)
    const response = await toWebHandler(app)(fixture.createRequest())

    assert.equal(response.status, 500)
    await new Promise(resolve => setTimeout(resolve, 10))
    assert.equal(fetchCalls, 0)
    assert.equal(discordJobLimiter.activeJobs, 0)
    assert.equal(
      discordInteractionReplayGuard.claim(fixture.interactionId),
      true,
    )
  }
  finally {
    globalThis.fetch = originalFetch
    discordInteractionReplayGuard.reset()
    discordJobLimiter.reset()
    restoreEnvironmentVariable('DISCORD_APPLICATION_ID', previousApplicationId)
    restoreEnvironmentVariable('DISCORD_PUBLIC_KEY', previousPublicKey)
    restoreEnvironmentVariable('VERCEL', previousVercel)
  }
})

function createSignedGearScoreCommand({
  applicationId,
  interactionId,
  isPrivate = false,
}) {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519')
  const publicKeyHex = publicKey
    .export({ type: 'spki', format: 'der' })
    .subarray(-32)
    .toString('hex')
  const command = {
    id: interactionId,
    type: 2,
    application_id: applicationId,
    token: 'interaction-token',
    member: {
      user: { id: 'user-1' },
    },
    data: {
      name: 'gear-score',
      options: [
        { type: 11, name: 'image', value: 'image-1' },
        { type: 5, name: 'private', value: isPrivate },
      ],
      resolved: {
        attachments: {
          'image-1': {
            id: 'image-1',
            url: 'https://cdn.discordapp.com/attachments/channel/message/gear.png',
            content_type: 'image/png',
            size: 4,
            width: 1,
            height: 1,
          },
        },
      },
    },
  }

  return {
    applicationId,
    interactionId,
    publicKeyHex,
    createRequest(overrides = {}) {
      const timestamp = String(Math.floor(Date.now() / 1000))
      const body = JSON.stringify({ ...command, ...overrides })
      const signature = sign(null, Buffer.from(timestamp + body), privateKey).toString('hex')
      return new Request(
        'http://localhost/api/discord/interactions',
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-signature-ed25519': signature,
            'x-signature-timestamp': timestamp,
          },
          body,
        },
      )
    },
  }
}

function restoreEnvironmentVariable(name, value) {
  if (value === undefined) {
    delete process.env[name]
    return
  }

  process.env[name] = value
}
