import assert from 'node:assert/strict'
import test from 'node:test'
import {
  formatMaxRollPercent,
  getMaxRollPercent,
  getMaxRollPercentClass,
} from '../app/features/gear-score/helpers.js'
import {
  calculateGearPlanItem,
  calculateGearScore,
  getRollValueAtPercent,
  isValidRollValue,
} from '../app/features/gear-score/score-calculation.js'
import gears from '../app/utils/gear.js'
import tiers from '../app/utils/tiers.js'

test("Kaulini's Silence uses the Lv. 2 denominators for the five current rolls", () => {
  const gearType = '[sLv10] Weapons'
  const item = gears[gearType].Hybrid
  const statTypes = [
    'Attack/Intensity %',
    'Basic Stats',
    'Defense Penetration',
    'Maximum Damage',
    'Critical Damage',
  ]
  const statInputs = [21, 23752, 51, 197, 180]
  const { result } = calculateGearScore({
    gearType,
    item,
    statTypes,
    statInputs,
    tierEquivalence: tiers[gearType][item.Type],
    qualityOddsOrder: [0, 1, 2, 3, 4],
    qualityTargetPercent: 75,
    remainingPotentialMultiplier: 3,
    futurePotentialMultiplier: 3,
  })

  assert.deepEqual(result.individual.map(line => line.percent), [100, 98, 100, 75, 89])
  const projected = result.qualityOdds.lines
  const plan = calculateGearPlanItem({
    item,
    statTypes,
    statInputs: projected.map(line => line.projectedValue),
    upgradeCount: 3,
  })
  assert.equal(projected[4].displayRollPercent, 91)
  assert.deepEqual(projected.map(line => line.displayRollPercent), plan.lines.map(line => line.maxPercent))
})

test('a negative enchant value behaves like a blank line for scoring, projections and odds', () => {
  const gearType = '[sLv10] Weapons'
  const item = gears[gearType].Hybrid
  const score = lastValue => calculateGearScore({
    gearType,
    item,
    statTypes: item.Optimal,
    statInputs: [246, 180, 18, 19, lastValue],
    tierEquivalence: tiers[gearType][item.Type],
    qualityOddsOrder: [0, 1, 2, 3, 4],
    qualityTargetPercent: 90,
    remainingPotentialMultiplier: 3,
    futurePotentialMultiplier: 3,
  })

  assert.deepEqual(score(-500), score(''))
})

test('the calculator, planner and odds agree on allowed roll increments', () => {
  assert.equal(isValidRollValue('Maximum Damage', ''), true)
  assert.equal(isValidRollValue('Maximum Damage', -1), false)
  assert.equal(isValidRollValue('Maximum Damage', 10.5), false)
  assert.equal(isValidRollValue('Cooldown Reduction', 0.3), true)
  assert.equal(isValidRollValue('Cooldown Reduction', 0.31), false)
  const item = gears['[sLv10] Weapons'].Hybrid
  const plan = calculateGearPlanItem({
    item, statTypes: item.Optimal, statInputs: [1, 1, 1, 1, 1.25], upgradeCount: 3,
  })
  assert.equal(plan.lines[4].invalid, true)
  assert.equal(plan.eligible, false)
})

test('percentage entry and example rolls respect each enchant increment', () => {
  assert.equal(getRollValueAtPercent(90, 261, 1), 235)
  assert.equal(getRollValueAtPercent(90, 21, 1), 19)
  assert.equal(getRollValueAtPercent(90, 6, 0.1), 5.4)
  assert.equal(getRollValueAtPercent(100, 6.2, 0.1), 6.2)
})

test('tooltip percentages truncate only after single-precision division and multiplication', () => {
  assert.equal(getMaxRollPercent(29, 100), 29)
  assert.equal(getMaxRollPercent(53, 100), 52)
  assert.equal(getMaxRollPercent(59, 100), 58)
  assert.equal(getMaxRollPercent(5.8, 6), 96)
  assert.equal(getMaxRollPercent(1, 24001), 1)
  assert.equal(getMaxRollPercent(24000, 24001), 99)
  assert.equal(getMaxRollPercent(24002, 24001), 100)
})

test('blank lines and missing tooltip ratios have no percentage or color', () => {
  assert.equal(getMaxRollPercent(1, 1, 'Other (Non-damaging)'), null)
  for (const [value, max] of [['', 21], [0, 21], [1, 0], [1, undefined], [NaN, 1]]) {
    const percent = getMaxRollPercent(value, max)
    assert.equal(percent, null)
    assert.equal(formatMaxRollPercent(percent), '')
    assert.equal(getMaxRollPercentClass(percent), '')
  }
})

test('the tooltip color changes at 70 and 90 percent', () => {
  assert.equal(getMaxRollPercentClass(69), 'text-muted-foreground')
  assert.equal(getMaxRollPercentClass(70), 'text-warning-foreground')
  assert.equal(getMaxRollPercentClass(89), 'text-warning-foreground')
  assert.equal(getMaxRollPercentClass(90), 'text-destructive')
  assert.equal(getMaxRollPercentClass(100), 'text-destructive')
})
