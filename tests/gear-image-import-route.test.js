import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import importHandler from '../server/api/gear-image-import.post.js'
import { maxGearImageBytes } from '../server/utils/gear-image-import-service.js'

function upload(body, headers) {
  return importHandler.fetch(new Request('http://localhost/api/gear-image-import', {
    method: 'POST', body, headers,
  }))
}

test('multipart import selects a single item using the submitted equipment hints', async () => {
  const comparison = await readFile(new URL('fixtures/tooltip-comparison.png', import.meta.url))
  const form = new FormData()
  form.set('image', new File([comparison], 'gear.png', { type: 'image/png' }))
  form.set('gearType', '[sLv10] Weapons')
  form.set('pieceType', 'Summon')

  const response = await upload(form)
  assert.equal(response.status, 200)
  const result = await response.json()
  assert.equal(result.pieceType, 'Summon')
  assert.equal(result.lines.length, 5)
})

test('multipart import rejects malformed bodies, non-file images and oversized uploads', async () => {
  const malformed = await upload('broken', { 'content-type': 'multipart/form-data' })
  assert.equal(malformed.status, 400)

  const form = new FormData()
  form.set('image', 'gear.png')
  const missing = await upload(form)
  assert.equal(missing.status, 400)
  assert.equal((await missing.json()).data.code, 'image_missing')

  const oversized = new Uint8Array(maxGearImageBytes + 1)
  form.set('image', new File([oversized], 'gear.png', { type: 'image/png' }))
  const response = await upload(form)
  assert.equal(response.status, 413)
  assert.equal((await response.json()).data.code, 'image_too_large')

  const tooLarge = await upload(form, { 'content-length': String(maxGearImageBytes * 2) })
  assert.equal(tooLarge.status, 413)
})
