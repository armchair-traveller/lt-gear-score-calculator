import assert from 'node:assert/strict'
import test from 'node:test'
import gears from '../app/utils/gear.js'
import {
  evaluateImportedGear,
  GearEvaluationError,
  getSupportedEquipmentOptions,
  parseEquipmentOption,
} from '../app/features/gear-score/gear-evaluation.js'
import { normalizeExtraction } from '../server/utils/gear-image-import.js'

const chestplateExtraction = {
  gearType: '[9999] Armor',
  pieceType: 'Chestplate',
  equipmentVisible: true,
  confidence: 0.99,
  lines: [
    createLine('Lv. 5 Dual Maximum Damage +117 [70%]', 'Dual Maximum Damage', 117, 70),
    createLine('Lv. 5 Basic Stats +9% [32%]', 'Basic Stats', 9, 32),
    createLine(
      'Lv. 5 Attack / Elemental Intensity +303 [91%]',
      'Attack / Elemental Intensity',
      303,
      91,
    ),
    createLine(
      'Lv. 5 Attack / Elemental Intensity +21% [91%]',
      'Attack / Elemental Intensity',
      21,
      91,
    ),
    createLine('Lv. 5 Basic Stats +24011 [92%]', 'Basic Stats', 24011, 92),
  ],
}

test('scores a fully upgraded chestplate against its Lv.5 rating cap', () => {
  const imported = normalizeExtraction(
    chestplateExtraction,
    '[9999] Armor',
    'Chestplate',
    gears,
    { hintProvided: false },
  )
  const evaluation = evaluateImportedGear(imported)

  assert.deepEqual(evaluation.summary, {
    score: 73,
    tier: 'S',
    rating: 6.93,
    scoreText: '73%',
    ratingText: '6.93%',
  })
  assert.equal(evaluation.inputEnchantLevel, 5)
  assert.deepEqual(evaluation.statTypes, [
    'Maximum Damage',
    'Basic Stats %',
    'Attack/Intensity',
    'Attack/Intensity %',
    'Basic Stats',
  ])
  assert.deepEqual(evaluation.statInputs, [117, 9, 303, 21, 24011])
  assert.equal(evaluation.projection.available, false)
  assert.equal(evaluation.snapshotPayload.current.value, '73%')
  assert.equal(evaluation.snapshotPayload.current.tier, 'S')
  assert.equal(evaluation.snapshotPayload.itemImageKey, 'Chestplate_9999.png')
  assert.equal(evaluation.snapshotPayload.lines.length, 5)
  assert.match(evaluation.sharePath, /^\/\?it=/)
  assert.match(evaluation.sharePath, /&el=5$/)
})

test('preserves an unenchanted screenshot row as a zero-value quality-odds slot', () => {
  const imported = normalizeExtraction(
    {
      gearType: '[9999] Armor',
      pieceType: 'Helmet',
      equipmentVisible: true,
      confidence: 0.99,
      lines: [
        createLine('Lv. 5 Attack / Elemental Intensity +245 [74%]', 'Attack / Elemental Intensity', 245, 74),
        createLine('Lv. 5 Dual Accuracy +211 [91%]', 'Dual Accuracy', 211, 91),
        createLine('Lv. 5 Normal Damage Amplification +5.8% [96%]', 'Normal Damage Amplification', 5.8, 96),
        createLine('Lv. 1 Strength / Magic +1', 'Strength / Magic', 1, 0, 1),
        createLine('Lv. 5 Dual Critical Damage +129 [77%]', 'Dual Critical Damage', 129, 77),
      ],
    },
    '[9999] Armor',
    'Helmet',
    gears,
    { hintProvided: false },
  )
  const evaluation = evaluateImportedGear(imported)

  assert.deepEqual(evaluation.statTypes, [
    'Attack/Intensity',
    'Accuracy',
    'Normal Amplification',
    'Strength/Magic',
    'Critical Damage',
  ])
  assert.deepEqual(evaluation.statInputs, [245, 211, 5.8, 0, 129])
  assert.deepEqual(
    evaluation.result.qualityOdds.lines.map(({ index, stat, status }) => ({ index, stat, status })),
    [
      { index: 0, stat: 'Attack/Intensity', status: 'upgrade' },
      { index: 1, stat: 'Accuracy', status: 'upgrade' },
      { index: 2, stat: 'Normal Amplification', status: 'upgrade' },
      { index: 3, stat: 'Strength/Magic', status: 'new' },
      { index: 4, stat: 'Critical Damage', status: 'upgrade' },
    ],
  )
})

test('applies the supplied Glasses rows in source order and keeps Luck as non-damaging', () => {
  const imported = normalizeExtraction(
    {
      gearType: '[9000] Accessories',
      pieceType: 'Glasses',
      equipmentVisible: true,
      confidence: 0.99,
      lines: [
        createLine(
          'Lv. 2 Attack / Elemental Intensity +84 [55%]',
          'Attack / Elemental Intensity',
          84,
          55,
          2,
        ),
        {
          ...createLine('Lv. 1 Luck +1', 'Luck', 1, 0, 1),
          ignored: true,
          ignoreReason: 'Unenchanted placeholder',
        },
        createLine(
          'Lv. 2 Attack / Elemental Intensity +9% [81%]',
          'Attack / Elemental Intensity',
          9,
          81,
          2,
        ),
        createLine('Lv. 2 Dual Minimum Damage +31 [30%]', 'Dual Minimum Damage', 31, 30, 2),
        createLine('Lv. 2 Dual Accuracy +39 [45%]', 'Dual Accuracy', 39, 45, 2),
      ],
    },
    '[9000] Accessories',
    'Glasses',
    gears,
    { hintProvided: false },
  )
  const evaluation = evaluateImportedGear(imported)

  assert.deepEqual(
    imported.lines.map(({ stat, value, ignored, status }) => ({ stat, value, ignored, status })),
    [
      { stat: 'Attack/Intensity', value: 84, ignored: false, status: 'matched' },
      { stat: 'Other (Non-damaging)', value: 1, ignored: false, status: 'other' },
      { stat: 'Attack/Intensity %', value: 9, ignored: false, status: 'matched' },
      { stat: 'Minimum Damage', value: 31, ignored: false, status: 'matched' },
      { stat: 'Accuracy', value: 39, ignored: false, status: 'matched' },
    ],
  )
  assert.deepEqual(evaluation.statTypes, [
    'Attack/Intensity',
    'Other (Non-damaging)',
    'Attack/Intensity %',
    'Minimum Damage',
    'Accuracy',
  ])
  assert.deepEqual(evaluation.statInputs, [84, 1, 9, 31, 39])
})

test('rejects provisional equipment identity rather than silently scoring it', () => {
  const imported = normalizeExtraction(
    {
      ...chestplateExtraction,
      equipmentVisible: false,
    },
    '[9999] Armor',
    'Chestplate',
    gears,
    { hintProvided: false },
  )

  assert.throws(
    () => evaluateImportedGear(imported),
    (error) =>
      error instanceof GearEvaluationError
      && error.code === 'equipment_unresolved',
  )
})

test('rejects active lines that still need OCR review', () => {
  const imported = normalizeExtraction(
    {
      ...chestplateExtraction,
      lines: [
        createLine('Lv. 5 Basic Stats +2401 [92%]', 'Basic Stats', 2401, 92),
      ],
    },
    '[9999] Armor',
    'Chestplate',
    gears,
    { hintProvided: false },
  )

  assert.throws(
    () => evaluateImportedGear(imported),
    (error) =>
      error instanceof GearEvaluationError
      && error.code === 'lines_need_review'
      && error.details.lines[0].reason === 'Value does not match the visible 92% roll',
  )
})

test('rejects duplicate offensive stats but allows repeatable non-damaging lines', () => {
  const baseImport = {
    gearType: '[9999] Armor',
    pieceType: 'Helmet',
    equipment: {
      status: 'resolved',
      source: 'hint',
      imageVisible: false,
      confidence: 1,
      reason: 'Equipment identity supplied by the user',
    },
    inputEnchantLevel: 2,
  }
  const duplicateImport = {
    ...baseImport,
    lines: [
      createNormalizedLine('Critical Damage', 20),
      createNormalizedLine('Critical Damage', 30),
    ],
  }
  const repeatableImport = {
    ...baseImport,
    lines: [
      createNormalizedLine('Other (Non-damaging)', 1, 'other'),
      createNormalizedLine('Other (Non-damaging)', 1, 'other'),
    ],
  }

  assert.throws(
    () => evaluateImportedGear(duplicateImport),
    (error) =>
      error instanceof GearEvaluationError
      && error.code === 'stats_duplicated',
  )
  assert.equal(evaluateImportedGear(repeatableImport).summary.score, 0)
})

test('preserves and rejects more than five active screenshot lines', () => {
  const imported = normalizeExtraction(
    {
      ...chestplateExtraction,
      lines: [
        ...chestplateExtraction.lines,
        createLine('Lv. 5 Other +1', 'Other', 1, 0),
      ],
    },
    '[9999] Armor',
    'Chestplate',
    gears,
    { hintProvided: false },
  )

  assert.equal(imported.lines.length, 6)
  assert.throws(
    () => evaluateImportedGear(imported),
    (error) =>
      error instanceof GearEvaluationError
      && error.code === 'lines_too_many',
  )
})

test('exposes missing-line, unsupported-equipment, and out-of-range fallback codes', () => {
  const resolvedEquipment = {
    status: 'resolved',
    source: 'hint',
    imageVisible: false,
    confidence: 1,
    reason: 'Equipment identity supplied by the user',
  }
  const baseImport = {
    gearType: '[9999] Armor',
    pieceType: 'Helmet',
    equipment: resolvedEquipment,
    inputEnchantLevel: 2,
    lines: [],
  }

  assert.throws(
    () => evaluateImportedGear(baseImport),
    error => error instanceof GearEvaluationError && error.code === 'lines_missing',
  )
  assert.throws(
    () => evaluateImportedGear({
      ...baseImport,
      gearType: '[5000] Accessories',
      pieceType: 'Crystal',
    }),
    error => error instanceof GearEvaluationError && error.code === 'equipment_unsupported',
  )
  assert.throws(
    () => evaluateImportedGear({
      ...baseImport,
      lines: [createNormalizedLine('Critical Damage', 1000)],
    }),
    error => error instanceof GearEvaluationError && error.code === 'values_out_of_range',
  )
})

test('exposes all 27 supported equipment hints with reversible values', () => {
  const options = getSupportedEquipmentOptions()

  assert.equal(options.length, 27)
  options.forEach((option) => {
    assert.deepEqual(parseEquipmentOption(option.value), {
      gearType: option.gearType,
      pieceType: option.pieceType,
    })
  })
  assert.equal(parseEquipmentOption('[sLv10] Weapons::Potential Levels'), null)
  assert.equal(parseEquipmentOption('[4000] Weapon::Weapon'), null)
  assert.equal(parseEquipmentOption('unknown'), null)
})

function createLine(rawText, statText, value, rollPercent, level = 5) {
  return {
    rawText,
    level,
    statText,
    value,
    rollPercent,
    ignored: false,
    ignoreReason: '',
  }
}

function createNormalizedLine(stat, value, status = 'matched') {
  return {
    id: `line-${stat}-${value}`,
    rawText: stat,
    level: 2,
    detectedStat: stat,
    stat,
    value,
    rollPercent: 1,
    ignored: false,
    status,
    reason: 'Ready to apply',
  }
}

test('sLv10 Hybrid projections match the same item at intermediate and final levels', () => {
  for (const [level, values, score] of [
    [2, [220, 168, 18, 19, 301], 85],
    [3, [246, 188, 19, 20, 336], 86],
    [5, [298, 228, 21, 22, 406], 88],
  ]) {
    const item = gears['[sLv10] Weapons'].Hybrid
    const evaluation = evaluateImportedGear({
      gearType: '[sLv10] Weapons',
      pieceType: 'Hybrid',
      equipment: { status: 'resolved', source: 'hint' },
      inputEnchantLevel: level,
      lines: item.Optimal.map((stat, index) => createNormalizedLine(stat, values[index])),
    })

    assert.equal(evaluation.summary.score, score)
    assert.equal(evaluation.projection.available, level < 5)
    assert.equal(evaluation.projection.finalUpgrade, 'Ascended')
    assert.equal(evaluation.projection.finalEnchantLevel, 5)
    assert.equal(evaluation.projection.score, '88%')
    assert.equal(evaluation.projection.rating, '10.82%')
    assert.equal(evaluation.result.individual[0].potentialMaxPerc, 87)
    assert.equal(evaluation.result.qualityOdds.targetQuality, 91)
    assert.equal(evaluation.snapshotPayload.itemImageKey, 'Hybrid_sLv10.png')
  }
})

test('recognizes Lv.5 rolls on sLv10 weapons and stones using their distinct caps', () => {
  for (const [pieceType, cap] of [['Direct', 339], ['Hybrid', 339], ['Summon', 339], ['Stone', 209]]) {
    const gearType = '[sLv10] Weapons'
    const imported = normalizeExtraction({
      gearType,
      pieceType,
      equipmentVisible: true,
      confidence: 0.99,
      lines: [createLine(`Lv. 5 Maximum Damage +${cap} [100%]`, 'Maximum Damage', cap, 100)],
    }, gearType, pieceType, gears)
    const evaluation = evaluateImportedGear(imported)

    assert.equal(evaluation.inputEnchantLevel, 5)
    assert.equal(evaluation.snapshotPayload.lines[0].currentMetric, '100%')
    assert.equal(evaluation.snapshotPayload.itemImageKey, `${pieceType}_sLv10.png`)
    assert.match(evaluation.shareQuery, /&el=5$/)
  }
})
