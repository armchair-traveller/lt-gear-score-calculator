import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import {
  evaluateImportedGear,
  evaluateSharedGear,
  GearEvaluationError,
} from '../app/features/gear-score/gear-evaluation.js'
import { tooltipItems } from '../app/features/gear-score/gear-image-catalog.js'
import { resolveTooltip } from '../app/features/gear-score/screenshot/resolve.js'
import { encodeShareState } from '../app/features/gear-score/share-url.js'
import { importGearImage } from '../server/utils/gear-image-import-service.js'

function checkRoundTrip(original) {
  const restored = evaluateSharedGear(original.shareQuery)
  for (const field of [
    'gearType', 'pieceType', 'itemType', 'statTypes', 'statInputs', 'validStats',
    'inputEnchantLevel', 'lineEnchantLevels', 'summary', 'projection', 'snapshotPayload',
    'shareQuery', 'sharePath',
  ]) {
    assert.deepEqual(restored[field], original[field], field)
  }
  assert.equal(restored.equipment.source, 'share')
  assert.throws(() => evaluateImportedGear(restored), { code: 'equipment_unresolved' })
  return restored
}

test('restores a verified screenshot with the selected weapon profile and base enchant level', async () => {
  const imported = await importGearImage({
    buffer: await readFile(new URL('fixtures/tooltip-resized.png', import.meta.url)),
    mimeType: 'image/png',
    gearHint: { gearType: '[sLv10] Weapons', pieceType: 'Summon' },
  })
  const original = evaluateImportedGear(imported)
  assert.doesNotMatch(original.shareQuery, /&el=/)
  const restored = checkRoundTrip(original)
  assert.equal(restored.pieceType, 'Summon')
  assert.equal(restored.result.qualityOdds.optionType, original.result.qualityOdds.optionType)
})

function mixedRing() {
  return evaluateImportedGear(resolveTooltip({
    item: tooltipItems.find(item => item.name === '[Ascended] Mirror Ring'),
    lines: [
      { label: 'Skill Cooldown Reduction', level: 5, value: 7.1, decimal: true, percent: true },
      { label: 'Attack / Elemental Intensity', level: 1, value: 1, decimal: false, percent: true },
      { label: 'Basic Stats', level: 3, value: 15000, decimal: false, percent: false },
    ],
  }))
}

test('restores mixed levels alongside decimal rolls, seeded placeholders and empty slots', () => {
  const original = mixedRing()
  const restored = checkRoundTrip(original)
  assert.deepEqual(restored.statInputs, [7.1, 0, 15000, '', ''])
  assert.deepEqual(restored.lineEnchantLevels, [5, 5, 3, 5, 5])
  assert.deepEqual(restored.result.qualityOdds.lines, original.result.qualityOdds.lines)
})

test('rejects corrupt links, invalid levels, unknown recipes and invalid or over-cap rolls', () => {
  const { shareQuery, gearType, pieceType, statTypes, statInputs } = mixedRing()
  const link = (statType, statInput) => {
    const params = new URLSearchParams(shareQuery)
    params.set('it', encodeShareState({ gearType, pieceType, statType, statInput }))
    return params.toString()
  }
  for (const query of [
    '', 'it=bad', shareQuery + '&el=5',
    shareQuery.replace('el=5', 'el=9'),
    shareQuery.replace('els=55355', 'els=55555'),
    shareQuery.replace('op=207', 'op=888'),
    shareQuery.replace('seed=01000', 'seed=abcde'),
    link(statTypes, [0, 0, 0, 0, 0]),
    link(statTypes, [7.1, 0, 15000.5, 0, 0]),
    link(statTypes, [7.1, 0, 19999, 0, 0]),
    link(statTypes.with(2, 'Critical Damage'), statInputs),
    link(statTypes.with(2, statTypes[0]), statInputs),
  ]) {
    assert.throws(() => evaluateSharedGear(query), GearEvaluationError, query)
  }
})
