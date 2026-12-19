import assert from 'node:assert/strict'
import test from 'node:test'
import gears, {
  getBaseEnchantLevel,
  getGearPieceNames,
  getProjectionEnchantLevel,
  supportsInputEnchantLevel,
} from '../app/utils/gear.js'
import {
  calculateQualityOdds,
  findBestQualityOddsOrder,
  getBaseRollRange,
  getFinalStatValue,
  getGearQualityBenchmark,
  getSelectedStatMaxValue,
  getStatRatingForValue,
  getStatUpgradeRange,
} from '../app/features/gear-score/score-calculation.js'
import { evaluateImportedGear } from '../app/features/gear-score/gear-evaluation.js'
import { projectGearPlanEntry } from '../app/features/gear-plan/plan-state.js'
import { parseSharedLineLevels } from '../app/features/gear-score/share-url.js'

function evaluate(gearType, pieceType, level, entries) {
  return evaluateImportedGear({
    gearType, pieceType,
    inputEnchantLevel: level,
    equipment: { status: 'resolved', source: 'image' },
    lines: entries.map(([stat, value]) => ({ stat, value, status: 'matched' })),
  })
}

test('each stat covers all transitions from the base roll to full level', () => {
  for (const gearType of Object.keys(gears)) {
    const count = getProjectionEnchantLevel(gearType) - getBaseEnchantLevel(gearType)
    assert.equal(supportsInputEnchantLevel(gearType), count > 0)
    for (const piece of getGearPieceNames(gearType)) {
      const item = gears[gearType][piece]
      for (const stat of item.Optimal) assert.ok(item.Stats[stat])
      for (const [name, info] of Object.entries(item.Stats)) {
        assert.ok(info.Value > 0)
        assert.equal(info.Upgrades.length, count)
        if (name === 'Other (Non-damaging)') continue
        for (const { added, seeded } of Object.values(info.BaseRolls)) {
          assert.ok(added[0] > 0 && added[0] <= added[1] && added[1] <= info.Value)
          if (seeded) assert.ok(seeded[0] > 0 && seeded[0] <= seeded[1] && seeded[1] <= info.Value)
        }
        for (let n = 0; n < count; n++) {
          const [min, max] = info.Upgrades[n]
          assert.ok(min > 0 && min <= max)
          assert.deepEqual(getStatUpgradeRange(info, n, n + 1), [min, max])
        }
      }
    }
  }
})

test('Pleroma and Witch percentage options gain one point then two', () => {
  for (const [gearType, piece, stat, base] of [
    ['[8000] Weapons', 'Weapon', 'Attack/Intensity %', 15],
    ['[8000] Weapons', 'Weapon', 'Static Damage %', 11],
    ['[9000] Accessories', 'Crystal', 'Basic Stats %', 13],
    ['[9000] Accessories', 'Glasses', 'Attack/Intensity %', 11],
  ]) {
    const info = gears[gearType][piece].Stats[stat]
    assert.deepEqual([0, 1, 2].map(n => getFinalStatValue(info, n)), [base, base + 1, base + 3])
    const { result } = evaluate(gearType, piece, 3, [[stat, base + 1]])
    assert.equal(result.individual[0].percent, 100)
    assert.equal(result.individual[0].potentialMax, String(base + 3))
    assert.equal(result.qualityOdds.lines[0].projectedValue, base + 3)
    assert.throws(() => evaluate(gearType, piece, 3, [[stat, base + 2]]), { code: 'values_out_of_range' })
  }

  const plan = projectGearPlanEntry({
    gearType: '[8000] Weapons',
    pieceType: 'Weapon',
    statType: ['Attack/Intensity %', 'Maximum Damage', 'Minimum Damage', 'Critical Damage', 'Basic Stats %'],
    statInput: [12, 230, 227, '', 11],
    currentUpgradeCount: 1,
  })
  assert.deepEqual(plan.statInput, [14, 256, 257, 0, 13])
})

test('Nova profiles share deltas, and Stone and sLv5 use the correct per-level caps', () => {
  const weapons = gears['[sLv10] Weapons']
  for (const profile of ['Direct', 'Hybrid', 'Summon']) {
    const stats = weapons[profile].Stats
    assert.equal(getFinalStatValue(stats['Basic Stats'], 3), 31201)
    assert.equal(getFinalStatValue(stats['Defense Penetration'], 3), 69)
    assert.equal(getFinalStatValue(stats['Maximum Damage'], 3), 339)
  }
  for (const stat of ['Strength/Magic %', 'Maximum HP %', 'Static Damage %']) {
    const info = weapons.Stone.Stats[stat]
    assert.deepEqual([0, 1, 2, 3].map(n => getFinalStatValue(info, n)), [14, 15, 16, 17])
  }

  const jewelry = gears['[sLv5] Accessories']
  assert.equal(getFinalStatValue(jewelry.Earrings.Stats['Defense Penetration'], 3), 69)
  assert.equal(getFinalStatValue(jewelry.Cloak.Stats['Attack/Intensity'], 3), 331)
  assert.equal(getFinalStatValue(jewelry.Ring.Stats['Cooldown Reduction'], 3), 7.4)
  for (const piece of ['Ring', 'Cloak', 'Earrings']) {
    assert.equal(getFinalStatValue(jewelry[piece].Stats['Static Damage'], 3), 53501)
  }
})

test('legacy gear supports upgrade levels while a real Badge 6 line starts and ends at Lv.1', () => {
  for (const type of ['[3500] Badge 6', '[9999] Badge 6']) {
    const badge = evaluate(type, 'Badge', 1, [['Boss Amplification', 4]])
    assert.equal(badge.inputEnchantLevel, 1)
    assert.equal(badge.projection.available, false)
    assert.equal(badge.result.individual[0].percent, 100)
  }
  const armor = evaluate('[6000] Armor', 'Boots', 3, [['Critical Damage', 174], ['Static Damage %', 13]])
  assert.equal(armor.inputEnchantLevel, 3)
  assert.match(armor.shareQuery, /el=3/)
  assert.equal(armor.result.individual[0].potentialMin, '185')
  assert.equal(armor.result.individual[0].potentialMax, '197')
  assert.equal(armor.result.individual[0].potentialMinPerc, 93)
  assert.equal(armor.result.individual[0].potentialMaxPerc, 100)
  assert.equal(armor.result.individual[1].potentialMax, '15')
  const critical = gears['[6000] Armor'].Helmet.Stats['Critical Damage']
  assert.equal(getSelectedStatMaxValue(critical, 0, 2), 131)
  assert.equal(getSelectedStatMaxValue(critical, 4, 2), 110)
  const ring = evaluate('[7000] Accessories', 'Ring', 3, [['Cooldown Reduction', 5.8]])
  assert.equal(ring.result.individual[0].potentialMin, '6.1')
  assert.equal(ring.result.individual[0].potentialMax, '6.5')
})

test('series and preallocated lines constrain base rolls in both odds calculations', () => {
  const gearType = '[sLv10] Weapons'
  const item = gears[gearType].Hybrid
  const stat = 'Maximum Damage'
  const info = item.Stats[stat]
  const rollContext = { optionType: 226, itemName: "Kaulini's Silence", seededStats: [stat] }
  assert.deepEqual(getBaseRollRange(info, stat, rollContext), [53, 261])
  assert.deepEqual(getBaseRollRange(info, stat, { ...rollContext, seededStats: [] }), [52, 260])
  assert.deepEqual(getBaseRollRange(info, stat, { optionType: 225, seededStats: [] }), [1, 260])
  assert.deepEqual(getBaseRollRange(info, stat, { optionType: 227, seededStats: [] }), [209, 261])

  const input = {
    gearType, item, rollContext,
    statTypes: [stat, 'Critical Damage'],
    statInputs: [0, ''],
    lineOrder: [0, 1],
    lineEnchantMethods: ['normal', 'standard'],
    qualityTargetPercent: 25,
    remainingPotentialMultiplier: 2,
    futurePotentialMultiplier: 3,
  }
  const odds = calculateQualityOdds(input)
  assert.equal(odds.rollItemName, "Kaulini's Silence")
  assert.deepEqual(odds.lines.map(row => row.baseRange), ['53 ~ 261', '40 ~ 200'])
  assert.deepEqual(odds.lines.map(row => row.range), ['131 ~ 339', '100 ~ 260'])
  const reverse = calculateQualityOdds({ ...input, lineOrder: [1, 0] })
  assert.ok(Math.abs(findBestQualityOddsOrder(input).totalChance - Math.max(odds.totalChance, reverse.totalChance)) < 1e-10)
})

test('mixed Pleroma max rating assigns levels to optimal stats independently of tooltip order', () => {
  const item = gears['[8000] Weapons'].Weapon
  const stats = ['Defense Penetration', 'Maximum Damage', 'Attack/Intensity %', 'Minimum Damage', 'Critical Damage']
  const counts = [1, 2, 2, 2, 2]
  const selected = stats.reduce((total, stat, i) => {
    const info = item.Stats[stat]
    return total + getStatRatingForValue(info, getSelectedStatMaxValue(info, i, counts[i]))
  }, 0)
  assert.equal(selected.toFixed(2), '13.76')
  // The best reference set gives Lv.3 to Basic Stats, the smallest loss.
  const max = getGearQualityBenchmark(item, 2, [], counts)
  assert.equal(max.toFixed(2), '13.94')
  assert.equal(max, getGearQualityBenchmark(item, 2, [], counts.toReversed()))
  assert.equal(getGearQualityBenchmark(item, 2).toFixed(2), '14.11')
})

test('mixed levels survive skipped and seeded rows, calculator links, projections and plan saves', () => {
  const gearType = '[8000] Weapons'
  const imported = {
    gearType, pieceType: 'Weapon',
    equipment: { status: 'resolved', source: 'image' },
    inputEnchantLevel: 4,
    lines: [
      { level: 2, stat: 'Maximum Damage', value: 221, status: 'matched' },
      { level: 3, stat: 'Strength/Magic', value: 5000, ignored: true },
      { level: 1, stat: 'Defense Penetration', value: 1, ignored: true, reason: 'Unenchanted placeholder' },
      { level: 3, stat: 'Attack/Intensity %', value: 16, status: 'matched' },
      { level: 4, stat: 'Critical Damage', value: 187, status: 'matched' },
      { level: 2, stat: 'Basic Stats %', value: 15, status: 'matched' },
    ],
  }
  const evaluation = evaluateImportedGear(imported)
  const { lineEnchantLevels, statTypes, statInputs, snapshotPayload, result, shareQuery } = evaluation
  assert.deepEqual(lineEnchantLevels, [2, 4, 3, 4, 2])
  assert.deepEqual(result.individual.map(row => row.percent), [100, 0, 100, 100, 100])
  assert.deepEqual(result.qualityOdds.lines.map(row => row.projectedValue), [273, null, 18, 187, 18])
  assert.equal(evaluation.projection.available, true)
  assert.equal(snapshotPayload.current.levelLabel, 'Lv.2–4')
  assert.equal(snapshotPayload.lines[1].stat, 'Lv.3 Attack/Intensity %')
  assert.equal(snapshotPayload.lines[1].projectedValue, '18')

  const params = new URLSearchParams(shareQuery)
  assert.equal(params.get('el'), '4')
  const restored = parseSharedLineLevels(params.get('els'), gearType, 4)
  assert.deepEqual(restored, lineEnchantLevels)
  for (const malformed of ['44444', '14342', '24542', '2434', '23xy2', null]) {
    assert.equal(parseSharedLineLevels(malformed, gearType, 4), null)
  }
  const plan = projectGearPlanEntry({
    gearType, pieceType: 'Weapon', statType: statTypes, statInput: statInputs, currentUpgradeCount: 2,
    lineUpgradeCounts: restored.map(level => level - getBaseEnchantLevel(gearType)),
  })
  assert.deepEqual(plan.statInput, [273, 0, 18, 187, 18])
  imported.lines[0].value = 222
  assert.throws(() => evaluateImportedGear(imported), { code: 'values_out_of_range' })
})
