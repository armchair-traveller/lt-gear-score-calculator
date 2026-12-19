import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import sharp from 'sharp'
import { scan } from '../app/features/gear-score/screenshot/reader.js'
import { resolveTooltip } from '../app/features/gear-score/screenshot/resolve.js'
import { evaluateImportedGear } from '../app/features/gear-score/gear-evaluation.js'
import { tooltipItems } from '../app/features/gear-score/gear-image-catalog.js'

const comparison = await readFile(new URL('fixtures/tooltip-comparison.png', import.meta.url))
const resized = await readFile(new URL('fixtures/tooltip-resized.png', import.meta.url))

async function read(image) {
  const { data, info: { width, height } } = await sharp(image).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  return scan({ width, height, data })
}

function checkNova(tooltip) {
  assert.equal(tooltip.item.name, "Kaulini's Silence")
  const result = resolveTooltip(tooltip, { gearType: '[9999] Armor', pieceType: 'Helmet' })
  assert.equal(result.equipment.source, 'image')
  assert.equal(result.optionType, 226)
  assert.equal(result.inputEnchantLevel, 2)
  assert.deepEqual(result.lines.map(line => line.rollPercent), [100, 98, 100, 75, 89])
  const evaluation = evaluateImportedGear(result)
  assert.equal(evaluation.pieceType, 'Hybrid')
  assert.deepEqual(evaluation.statTypes, ['Attack/Intensity %', 'Basic Stats', 'Defense Penetration', 'Maximum Damage', 'Critical Damage'])
  assert.deepEqual(evaluation.statInputs, [21, 23752, 51, 197, 180])
  assert.deepEqual(evaluation.result.individual.map(row => row.percent), [100, 98, 100, 75, 89])
  assert.equal(evaluation.result.qualityOdds.rollItemName, result.itemName)
}

function checkPleroma(tooltip) {
  assert.equal(tooltip.item.name, '[Ascended] Annihilation of Might')
  const result = resolveTooltip(tooltip)
  assert.equal(result.gearType, '[8000] Weapons')
  assert.equal(result.inputEnchantLevel, 4)
  assert.ok(result.lines.every(line => line.rollPercent === null))
  const evaluation = evaluateImportedGear(result)
  assert.deepEqual(evaluation.statTypes, ['Defense Penetration', 'Maximum Damage', 'Attack/Intensity %', 'Minimum Damage', 'Critical Damage'])
  assert.deepEqual(evaluation.statInputs, [51, 272, 13, 282, 142])
  assert.deepEqual(evaluation.result.individual.map(row => row.percent), [80, 99, 72, 90, 75])
}

test('reads both native tooltips without merging equipped, set bonus or awakening text', async () => {
  const items = await read(comparison)
  assert.equal(items.length, 2)
  checkNova(items[0])
  checkPleroma(items[1])
})

test('a missing title cannot borrow the neighboring equipment name', async () => {
  const erased = await sharp(comparison).composite([{
    input: { create: { width: 290, height: 20, channels: 3, background: 'white' } },
    top: 8, left: 4,
  }]).png().toBuffer()
  const [unknown, equipped] = await read(erased)
  assert.equal(unknown.item, null)
  assert.equal(unknown.lines.length, 5)
  checkPleroma(equipped)
})

test('clipped prefixes and two consecutive unreadable slots are flagged without consuming awakening rows', async () => {
  for (const [top, width, height, missing] of [[345, 24, 13, [0]], [405, 24, 13, [4]], [360, 234, 28, [1, 2]]]) {
    const damaged = await sharp(comparison).composite([{
      input: { create: { width, height, channels: 3, background: 'white' } },
      top, left: 6,
    }]).png().toBuffer()
    const [nova, equipped] = await read(damaged)
    assert.equal(nova.lines.length, 5)
    assert.deepEqual(nova.lines.flatMap((line, index) => line.uncertain ? [index] : []), missing)
    assert.throws(() => evaluateImportedGear(resolveTooltip(nova)), { code: 'lines_need_review' })
    checkPleroma(equipped)
  }
})

test('reads the supplied resampled crop and preserves a selected Nova scoring profile', async () => {
  const [item] = await read(resized)
  checkNova(item)
  for (const pieceType of ['Direct', 'Summon']) {
    const result = resolveTooltip(item, { gearType: '[sLv10] Weapons', pieceType })
    assert.equal(result.pieceType, pieceType)
    assert.equal(result.equipment.source, 'image')
  }
})

test('handles asymmetric resizing, compression and a second screenshot of a crop', async () => {
  const jpeg = await sharp(comparison).resize(1368, 605, { fit: 'fill' }).jpeg({ quality: 85 }).toBuffer()
  const items = await read(jpeg)
  checkNova(items[0])
  checkPleroma(items[1])
  const webp = await sharp(resized).resize(502, 868, { fit: 'fill' }).webp().toBuffer()
  checkNova((await read(webp))[0])
})

test('flags an inconsistent roll or an unknown label without changing the number', async () => {
  const [tooltip] = await read(resized)
  tooltip.lines[1].value = 2375
  tooltip.lines[2].label = 'Unknown Damage'
  const result = resolveTooltip(tooltip)
  assert.equal(result.lines[1].status, 'needs_review')
  assert.equal(result.lines[1].value, 2375)
  assert.equal(result.lines[2].stat, '')
  assert.equal(result.lines[2].status, 'needs_review')
  assert.throws(() => evaluateImportedGear(result), { code: 'lines_need_review' })
})

test('uses the actual level for a mislabeled max-level Stone option', () => {
  const item = tooltipItems.find(row => row.name === "[Ascended] Kaulini's Spirit")
  const line = { label: 'Strength / Magic', level: 2, percent: true, decimal: false, value: 17, rollPercent: 100 }
  const result = resolveTooltip({ item, lines: [line] })
  assert.equal(result.inputEnchantLevel, 5)
  assert.equal(result.lines[0].status, 'matched')
  assert.equal(result.lines[0].stat, 'Strength/Magic %')
})
