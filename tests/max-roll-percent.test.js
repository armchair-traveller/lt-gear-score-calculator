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
