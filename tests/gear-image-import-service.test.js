import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import sharp from 'sharp'
import { importGearImage, validateGearImage } from '../server/utils/gear-image-import-service.js'
import { evaluateImportedGear } from '../app/features/gear-score/gear-evaluation.js'

const comparison = await readFile(new URL('fixtures/tooltip-comparison.png', import.meta.url))
const resized = await readFile(new URL('fixtures/tooltip-resized.png', import.meta.url))
const nova = { gearType: '[sLv10] Weapons', pieceType: 'Direct' }
const pleroma = { gearType: '[8000] Weapons', pieceType: 'Weapon' }
const mimeType = 'image/png'

test('selects a unique matching tooltip or reports ambiguous and conflicting hints', async () => {
  await assert.rejects(importGearImage({ buffer: comparison, mimeType }), { code: 'multiple_items' })
  await assert.rejects(importGearImage({ buffer: resized, mimeType, gearHint: pleroma }), { code: 'equipment_hint_conflict' })
  for (const gearHint of [nova, pleroma]) {
    const result = await importGearImage({ buffer: comparison, mimeType, gearHint })
    assert.equal(result.pieceType, gearHint.pieceType)
    assert.equal(result.equipment.source, 'image')
    assert.equal(evaluateImportedGear(result).lines.length, 5)
  }
})

test('a title-less crop needs a hint for automatic scoring', async () => {
  const buffer = await sharp(resized).extract({ left: 0, top: 420, width: 333, height: 100 }).png().toBuffer()
  const result = await importGearImage({ buffer, mimeType })
  assert.equal(result.equipment.status, 'unresolved')
  assert.throws(() => evaluateImportedGear(result), { code: 'equipment_unresolved' })
  const confirmed = await importGearImage({ buffer, mimeType, gearHint: nova })
  assert.equal(confirmed.equipment.source, 'hint')
  assert.deepEqual(evaluateImportedGear(confirmed).statInputs, [21, 23752, 51, 197, 180])
})

test('auto-orients JPEGs and reads the whole image locally', async () => {
  const buffer = await sharp(resized).rotate(270).withMetadata({ orientation: 6 }).jpeg({ quality: 95 }).toBuffer()
  const result = await importGearImage({ buffer, mimeType: 'image/jpeg' })
  assert.equal(result.itemName, "Kaulini's Silence")
  assert.deepEqual(evaluateImportedGear(result).statInputs, [21, 23752, 51, 197, 180])
})

test('rejects empty, oversized, unreadable or mislabeled files before scoring', async () => {
  const empty = await sharp({ create: { width: 200, height: 200, channels: 3, background: 'white' } }).png().toBuffer()
  const wide = await sharp({ create: { width: 8193, height: 1, channels: 3, background: 'white' } }).png().toBuffer()
  await assert.rejects(importGearImage({ buffer: empty, mimeType }), { code: 'lines_missing' })
  await assert.rejects(validateGearImage({}), { code: 'image_missing' })
  await assert.rejects(validateGearImage({ buffer: Buffer.from('bad'), mimeType }), { code: 'image_invalid' })
  await assert.rejects(validateGearImage({ buffer: wide, mimeType }), { code: 'image_dimensions_exceeded' })
  await assert.rejects(validateGearImage({ buffer: comparison, mimeType: 'image/jpeg' }), { code: 'image_type_mismatch' })
  await assert.rejects(validateGearImage({ buffer: comparison, mimeType: 'image/svg+xml' }), { code: 'image_type_unsupported' })
  await assert.rejects(importGearImage({ buffer: comparison, mimeType, signal: AbortSignal.abort() }), { name: 'AbortError' })
})
