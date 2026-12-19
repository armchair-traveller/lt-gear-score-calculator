import assert from 'node:assert/strict'
import test from 'node:test'
import gears from '../app/utils/gear.js'
import { calculateQualityOdds, getQualityUpgradeBudget } from '../app/features/gear-score/score-calculation.js'

function budget(gearType, optionType, piece, statTypes, statInputs, {
  level = 2, levels, order = statTypes.map((_, i) => i), target = 1,
} = {}) {
  const upgrades = gears[gearType]['Potential Levels']
  const odds = calculateQualityOdds({
    gearType,
    item: typeof piece === 'string' ? gears[gearType][piece] : piece,
    rollContext: optionType ? { optionType } : null,
    statTypes,
    statInputs,
    lineOrder: order,
    lineEnchantMethods: statTypes.map(() => 'normal'),
    qualityTargetPercent: target,
    lineUpgradeCounts: levels?.map(value => value - 2),
    remainingPotentialMultiplier: upgrades - (level - 2),
    futurePotentialMultiplier: upgrades,
  })
  return getQualityUpgradeBudget({ gearType, optionType, odds, inputEnchantLevel: level, lineEnchantLevels: levels })
}

test("Kaulini's Silence needs fifteen upgrades to take the five pictured Lv.2 lines to Lv.5", () => {
  const result = budget('[sLv10] Weapons', 226, 'Hybrid', [
    'Attack/Intensity %', 'Basic Stats', 'Defense Penetration', 'Maximum Damage', 'Critical Damage',
  ], [21, 23752, 51, 197, 180])
  assert.deepEqual(result.entered.map(line => line.steps), [3, 3, 3, 3, 3])
  assert.deepEqual(result.pending, [])
  assert.deepEqual(result.enteredCost, { hammers: 15, ely: 22_500_000_000 })
  assert.deepEqual(result.fullCost, result.enteredCost)
  assert.deepEqual(result.expectedCost, result.enteredCost)
  assert.deepEqual(result.totalCost, result.enteredCost)
})

test('mixed Mirror levels follow the original slots and exclude unscored and unnecessary rolls', () => {
  const result = budget('[sLv5] Accessories', 205, 'Earrings', [
    'Maximum Damage', 'Stamina', 'Critical Damage', 'Basic Stats', 'Attack/Intensity',
  ], [70, 1000, 80, 12000, ''], { levels: [3, 2, 5, 4, 2], order: [4, 3, 2, 1, 0] })
  assert.deepEqual(result.entered.map(line => [line.index, line.level, line.steps]), [[0, 3, 2], [2, 5, 0], [3, 4, 1]])
  assert.deepEqual(result.entered[1].cost, { hammers: 0, ely: 0 })
  assert.deepEqual(result.pending, [])
  assert.deepEqual(result.totalCost, { hammers: 3, ely: 1_500_000_000 })
})

test('Emeraldia waives Ely for both flat Static Damage upgrades and charges the percentage line', () => {
  for (const [type, piece] of [[189, 'Crystal'], [190, 'Glasses'], [191, 'Stockings']]) {
    const result = budget('[9000] Accessories', type, piece, ['Static Damage', 'Static Damage %'], [10000, 10])
    assert.deepEqual(result.entered.map(line => line.cost), [
      { hammers: 2, ely: 0 }, { hammers: 2, ely: 3_000_000_000 },
    ], piece)
    assert.deepEqual(result.enteredCost, { hammers: 4, ely: 3_000_000_000 })
    const pending = budget('[9000] Accessories', type, piece, ['Static Damage'], [''])
    assert.deepEqual(pending.expectedCost, { hammers: 2, ely: 0 }, piece)
  }
})

test('Pleroma needs a hammer for the base roll and one per upgrade through Lv.4', () => {
  const result = budget('[8000] Weapons', 187, 'Weapon', ['Maximum Damage'], [''], { level: 4 })
  assert.deepEqual(result.enteredCost, { hammers: 0, ely: 0 })
  assert.equal(result.pending[0].level, 2)
  assert.deepEqual(result.expectedCost, { hammers: 2, ely: 0 })
  assert.deepEqual(result.totalCost, { hammers: 3, ely: 0 })
})

test('without a series the remaining levels are known but material estimates stay unset', () => {
  const result = budget('[sLv10] Weapons', null, 'Hybrid', ['Maximum Damage'], [197], { level: 3 })
  assert.equal(result.entered[0].steps, 2)
  assert.equal(result.entered[0].cost, null)
  assert.equal(result.enteredCost, null)
  assert.equal(result.fullCost, null)
  assert.equal(result.expectedCost, null)
  assert.equal(result.totalCost, null)
})

test('an unreachable target keeps the entered upgrade quote without pricing a successful copy', () => {
  const result = budget('[sLv10] Weapons', 226, 'Hybrid', ['Maximum Damage', 'Basic Stats'], [197, ''], { target: 100 })
  assert.deepEqual(result.enteredCost, { hammers: 3, ely: 4_500_000_000 })
  assert.deepEqual(result.pending, [])
  assert.equal(result.totalCost, null)
})

test('the average charges upgrade steps only on the kept copy and roll fees on every attempt', () => {
  // The entered line projects to 5. Each new roll projects to 4 or 5,
  // equally likely. At a target of 10 the third new line is never needed.
  const stats = ['A', 'B', 'C', 'D']
  const item = {
    Optimal: stats,
    Stats: Object.fromEntries(stats.map(name => [name, { Value: 2, DI: 2, Upgrades: [[1, 1], [1, 1], [1, 1]] }])),
  }
  const result = budget('[9999] Armor', 198, item, stats, [4, '', '', ''], {
    level: 4, order: [3, 1, 0, 2], target: 50,
  })
  assert.deepEqual(result.enteredCost, { hammers: 1, ely: 1_500_000_000 })
  assert.deepEqual(result.pending.map(line => [line.index, line.steps, line.finishChance]), [[3, 3, 1 / 4], [1, 3, 1 / 8]])
  assert.deepEqual(result.fullCost, { hammers: 7, ely: 10_500_000_000 })
  // Two thirds of successful copies need four upgrades and one third need seven.
  assert.deepEqual(result.expectedCost, { hammers: 5, ely: 7_500_000_000 })
  // A copy averages 1.25 attempts at 50m each, with a 3/8 chance of finishing.
  const attempts = 1.25 / (3 / 8)
  assert.equal(result.totalCost.hammers, 5 + attempts)
  assert.equal(result.totalCost.ely, 7_500_000_000 + 50_000_000 * attempts)
})
