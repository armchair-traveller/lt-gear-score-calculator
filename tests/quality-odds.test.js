import assert from 'node:assert/strict'
import test from 'node:test'
import gears from '../app/utils/gear.js'
import {
  getOddsEnchantMethodOptions,
  getQualityTargetPresetValues,
  oddsEnchantMethods,
} from '../app/features/gear-score/data.js'
import {
  calculateQualityOdds,
  findBestQualityOddsOrder,
  getChanceForCopies,
  getGearQualityBenchmark,
  getIncompatibleOddsStats,
  getQualityMethodComparisons,
  getStartsForConfidence,
} from '../app/features/gear-score/score-calculation.js'

const item = {
  Optimal: ['Power', 'Speed'],
  Stats: {
    Power: {
      Value: 10,
      DI: 1,
      Upgrades: [],
    },
    Speed: {
      Value: 10,
      DI: 1,
      Upgrades: [],
    },
  },
}

function getOdds(overrides = {}) {
  return calculateQualityOdds({
    gearType: '[9999] Armor',
    item,
    statTypes: ['Power'],
    statInputs: [''],
    lineOrder: [0],
    lineEnchantMethods: ['standard'],
    qualityTargetPercent: 25,
    remainingPotentialMultiplier: 0,
    futurePotentialMultiplier: 0,
    ...overrides,
  })
}

function assertClose(actual, expected, tolerance = 1e-12) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} should be close to ${expected}`)
}

test('entered lines project only remaining upgrades into final values and percentages', () => {
  const upgradedItem = {
    ...item,
    Stats: {
      ...item.Stats,
      Power: { ...item.Stats.Power, Upgrades: [[2, 2], [2, 2], [2, 2]] },
    },
  }
  const partial = getOdds({
    item: upgradedItem,
    statInputs: ['6'],
    futurePotentialMultiplier: 3,
    remainingPotentialMultiplier: 2,
  }).lines[0]

  assert.equal(partial.projectedValue, 10)
  assertClose(partial.maxRollPercent, 62.5)

  const complete = getOdds({
    item: upgradedItem,
    statInputs: ['10'],
    futurePotentialMultiplier: 3,
    remainingPotentialMultiplier: 0,
  }).lines[0]

  assert.equal(complete.projectedValue, 10)
  assertClose(complete.maxRollPercent, 62.5)
})

test('final roll details omit blanks but retain entered non-damaging lines', () => {
  const result = getOdds({
    item: {
      ...item,
      Stats: {
        ...item.Stats,
        Other: { Value: 10, DI: 0, Upgrades: [[2, 2], [2, 2], [2, 2]] },
      },
    },
    statTypes: ['Power', 'Other'],
    statInputs: ['', '7'],
    lineOrder: [0, 1],
    futurePotentialMultiplier: 3,
    remainingPotentialMultiplier: 2,
  })

  assert.equal(result.lines[0].projectedValue, null)
  assert.equal(result.lines[0].maxRollPercent, null)
  assert.equal(result.lines[1].status, 'ignored')
  assert.equal(result.lines[1].projectedValue, 11)
  assertClose(result.lines[1].maxRollPercent, 68.75)
})

test('final roll details preserve values and percentages above the maximum', () => {
  const line = getOdds({ statInputs: ['12'] }).lines[0]

  assert.equal(line.projectedValue, 12)
  assertClose(line.maxRollPercent, 120)
})

test('quality outcomes separate target, kept miss, and destruction', () => {
  const result = getOdds()

  assertClose(result.totalChance, 0.36)
  assertClose(result.survivedMissChance, 0.24)
  assertClose(result.destroyedChance, 0.4)
  assertClose(
    result.totalChance + result.survivedMissChance + result.destroyedChance,
    1,
  )
  assert.equal(result.targetState, 'active')
  assert.equal(result.lines[0].attemptChanceText, '100.0%')
  assert.equal(result.lines[0].finishChanceText, '36.0%')
})

test('enchanting budget follows the same early-stop policy', () => {
  const result = getOdds()

  assertClose(result.materials.perStart.untradeable.ely, 0)
  assertClose(result.materials.perStart.untradeable.hammers, 2)
  assertClose(result.materials.perStart.tradable.ely, 100_000_000)
  assertClose(result.materials.perStart.tradable.hammers, 2)
  assertClose(result.materials.perTarget.untradeable.ely, 0)
  assertClose(result.materials.perTarget.untradeable.hammers, 2 / 0.36)
  assertClose(result.materials.perTarget.tradable.ely, 100_000_000 / 0.36)
  assertClose(result.materials.perTarget.tradable.hammers, 2 / 0.36)
  assert.deepEqual(result.materials.fullSequence, {
    untradeable: { ely: 0, hammers: 2 },
    tradable: { ely: 100_000_000, hammers: 2 },
  })
  assert.deepEqual(
    result.lines[0].costsByTradeability,
    oddsEnchantMethods.standard.costsByTradeability,
  )
  assertClose(result.expectedStarts, 1 / 0.36)
  assertClose(result.expectedDestroyedItems, 0.4 / 0.36)
  assertClose(result.expectedKeptMisses, 0.24 / 0.36)
  assert.equal(result.startsForHighConfidence, 6)
})

test('an already-secured target skips pending costs and risk', () => {
  const result = getOdds({ qualityTargetPercent: 0 })

  assert.equal(result.targetState, 'secured')
  assert.equal(result.totalChance, 1)
  assert.equal(result.destroyedChance, 0)
  assert.equal(result.materials.perStart.untradeable.ely, 0)
  assert.equal(result.materials.perStart.tradable.ely, 0)
  assert.equal(result.materials.perTarget.untradeable.hammers, 0)
  assert.equal(result.materials.perTarget.tradable.hammers, 0)
  assert.equal(result.lines[0].attemptChance, 0)
})

test('an unreachable target is abandoned before spending materials', () => {
  const result = getOdds({ qualityTargetPercent: 75 })

  assert.equal(result.targetState, 'impossible')
  assert.equal(result.totalChance, 0)
  assertClose(result.survivedMissChance, 1)
  assertClose(result.destroyedChance, 0)
  assert.equal(result.materials.perStart.untradeable.ely, 0)
  assert.equal(result.materials.perStart.tradable.ely, 0)
  assert.equal(result.expectedStarts, null)
  assert.equal(result.materials.perTarget.untradeable.ely, null)
  assert.equal(result.materials.perTarget.tradable.ely, null)
  assert.equal(result.lines[0].attemptChance, 0)
})

test('abandons a surviving piece when remaining maximum rolls cannot reach target', () => {
  const result = getOdds({
    statTypes: ['Power', 'Speed'],
    statInputs: ['', ''],
    lineOrder: [0, 1],
    lineEnchantMethods: ['standard', 'standard'],
    qualityTargetPercent: 75,
  })

  assertClose(result.totalChance, 0.0756)
  assertClose(result.lines[1].attemptChance, 0.36)
  assertClose(result.materials.perStart.untradeable.ely, 0)
  assertClose(result.materials.perStart.untradeable.hammers, 2.72)
  assertClose(result.materials.perStart.tradable.ely, 136_000_000)
  assertClose(result.materials.perStart.tradable.hammers, 2.72)
  assertClose(result.survivedMissChance, 0.3804)
  assertClose(result.destroyedChance, 0.544)
  assertClose(result.expectedStarts, 1 / 0.0756)
  assertClose(result.materials.perTarget.untradeable.ely, 0)
  assertClose(result.materials.perTarget.untradeable.hammers, 2.72 / 0.0756)
  assertClose(result.materials.perTarget.tradable.ely, 136_000_000 / 0.0756, 1e-6)
  assertClose(result.materials.perTarget.tradable.hammers, 2.72 / 0.0756)
})

test('method profiles expose Normal, Super, and eligible Special costs', () => {
  assert.deepEqual(
    getOddsEnchantMethodOptions('[9999] Armor').map((method) => method.label),
    ['Super', 'Normal'],
  )
  assert.deepEqual(
    getOddsEnchantMethodOptions('[sLv5] Accessories').map((method) => method.label),
    ['Super', 'Normal', 'Special'],
  )
  assert.deepEqual(oddsEnchantMethods.normal.costsByTradeability, {
    untradeable: { ely: 0, hammers: 1 },
    tradable: { ely: 50_000_000, hammers: 1 },
  })
  assert.deepEqual(oddsEnchantMethods.standard.costsByTradeability, {
    untradeable: { ely: 0, hammers: 2 },
    tradable: { ely: 100_000_000, hammers: 2 },
  })
  assert.deepEqual(oddsEnchantMethods.special.costsByTradeability, {
    untradeable: { ely: 0, hammers: 10 },
    tradable: { ely: 0, hammers: 30 },
  })
})

test('Special enchanting keeps both item paths free of Ely fees', () => {
  const result = getOdds({
    gearType: '[sLv5] Accessories',
    lineEnchantMethods: ['special'],
  })

  assert.deepEqual(result.materials.perStart, {
    untradeable: { ely: 0, hammers: 10 },
    tradable: { ely: 0, hammers: 30 },
  })
})

test('quick targets reflect practical sLv5 and armor progression', () => {
  assert.deepEqual(getQualityTargetPresetValues('[sLv5] Accessories'), [75, 80, 85])
  assert.deepEqual(getQualityTargetPresetValues('[9999] Armor'), [75, 77.5])
  assert.deepEqual(getQualityTargetPresetValues('[9000] Accessories'), [])
  assert.deepEqual(getQualityTargetPresetValues('[8000] Weapons'), [])
})

test('order optimizer matches an exhaustive permutation search', () => {
  const input = {
    gearType: '[sLv5] Accessories',
    item,
    statTypes: ['Power', 'Speed', 'Power'],
    statInputs: ['', '', ''],
    lineOrder: [0, 1, 2],
    lineEnchantMethods: ['normal', 'standard', 'special'],
    qualityTargetPercent: 80,
    remainingPotentialMultiplier: 0,
    futurePotentialMultiplier: 0,
  }
  const optimized = findBestQualityOddsOrder(input)
  const exhaustiveBest = permutations(input.lineOrder).reduce((best, lineOrder) => {
    const result = calculateQualityOdds({ ...input, lineOrder })
    return Math.max(best, result.totalChance)
  }, 0)

  assertClose(optimized.totalChance, exhaustiveBest)
  assert.deepEqual([...optimized.pendingOrder].sort(), [0, 1, 2])
})

function permutations(values) {
  if (values.length <= 1) {
    return [values]
  }

  return values.flatMap((value, index) =>
    permutations(values.filter((_, otherIndex) => otherIndex !== index))
      .map((permutation) => [value, ...permutation]),
  )
}

test('one remaining line compares exact DI before rounding and identifies the required base step', () => {
  const thirds = {
    item: { Optimal: ['Power'], Stats: { Power: { Value: 3, DI: 1, Upgrades: [] } } },
    qualityTargetPercent: 33.33,
  }
  const first = getOdds(thirds)
  assert.equal(first.targetState, 'active')
  assert.equal(first.totalChance, 0.6)
  assert.equal(first.lines[0].requiredValue, 1)
  assert.equal(first.lines[0].requiredRollPercent, 33)
  assert.equal(getOdds({ ...thirds, statInputs: [1] }).targetState, 'secured')
  assert.equal(getOdds({ ...thirds, statInputs: [2], qualityTargetPercent: 66.67 }).targetState, 'no-rolls')

  const decimal = getOdds({
    item: { Optimal: ['Cooldown Reduction'], Stats: { 'Cooldown Reduction': { Value: 0.3, DI: 1, Upgrades: [[0.1, 0.1]] } } },
    statTypes: ['Cooldown Reduction'],
    qualityTargetPercent: 75,
    remainingPotentialMultiplier: 1,
    futurePotentialMultiplier: 1,
  })
  assert.equal(decimal.lines[0].requiredValue, 0.2)
  assert.equal(decimal.lines[0].requiredRollPercent, 66)
  assertClose(decimal.totalChance, 0.6 * 2 / 3)
  assert.equal(decimal.approximate, false)
})

test('a perfect seeded option can secure a threshold above the same added line’s cap', () => {
  const gearType = '[sLv10] Weapons'
  const item = gears[gearType].Hybrid
  const stat = 'Maximum Damage'
  const input = {
    gearType, item,
    statTypes: [stat],
    rollContext: { optionType: 226, seededStats: [stat] },
    qualityTargetPercent: 339 / 261 * item.Stats[stat].DI / getGearQualityBenchmark(item, 3) * 100,
    remainingPotentialMultiplier: 3,
    futurePotentialMultiplier: 3,
  }
  const seeded = getOdds(input)
  assert.equal(seeded.lines[0].requiredValue, 261)
  assert.equal(seeded.lines[0].requiredRollPercent, 100)
  assertClose(seeded.totalChance, 0.6 / 209)
  const added = getOdds({ ...input, rollContext: { optionType: 226, seededStats: [] } })
  assert.equal(added.targetState, 'impossible')
  assert.equal(added.lines[0].requiredValue, null)
  assert.equal(added.materials.perStart.tradable.hammers, 0)
})

test('incompatible series cannot borrow a missing option and price it as another item', () => {
  const gearType = '[sLv10] Weapons'
  const item = gears[gearType].Hybrid
  const statTypes = ['Boss Added %', 'Other (Non-damaging)']
  assert.deepEqual(getIncompatibleOddsStats(item, statTypes, 225), [])
  assert.deepEqual(getIncompatibleOddsStats(item, statTypes, 226), ['Boss Added %'])
  const input = { gearType, item, statTypes, rollContext: { optionType: 226, seededStats: [] } }
  const odds = getOdds(input)
  assert.equal(odds.targetState, 'incompatible')
  assert.deepEqual(odds.incompatibleStats, ['Boss Added %'])
  assert.deepEqual(getQualityMethodComparisons(odds), [])
  assert.deepEqual(findBestQualityOddsOrder(input), { pendingOrder: [], totalChance: 0 })
})

test('an ignored line alone cannot contribute locked quality or incur costs', () => {
  const odds = getOdds({
    item: { ...item, Stats: { ...item.Stats, Other: { Value: 1, DI: 0, Upgrades: [] } } },
    statTypes: ['Other'], statInputs: [1],
  })
  assert.equal(odds.qualityText, '—')
  assert.equal(odds.targetState, 'no-rolls')
  assert.equal(odds.futureRolls, 0)
  assert.equal(odds.destroyedChance, 0)
  assert.equal(odds.materials.perStart.tradable.ely, 0)
  assert.deepEqual(getQualityMethodComparisons(odds), [])
})

test('same-order method comparisons match full calculations without changing the active plan', () => {
  const input = {
    gearType: '[sLv5] Accessories',
    statTypes: ['Power', 'Speed'], statInputs: ['', ''],
    lineOrder: [1, 0], lineEnchantMethods: ['normal', 'special'],
    qualityTargetPercent: 75,
  }
  const odds = getOdds(input)
  const original = structuredClone(odds)
  const comparisons = getQualityMethodComparisons(odds)
  assert.deepEqual(comparisons.map(row => row.method), ['standard', 'normal', 'special'])
  for (const row of comparisons) {
    const replay = getOdds({ ...input, lineEnchantMethods: [row.method, row.method] })
    assert.equal(row.totalChance, replay.totalChance)
    assert.equal(row.destroyedChance, replay.destroyedChance)
    assert.equal(row.expectedStarts, replay.expectedStarts)
    assert.deepEqual(row.materials, replay.materials)
  }
  assert.deepEqual(odds, original)
})

test('Pleroma without a title uses the single Normal recipe and perfect seeded rolls stay reachable', () => {
  const gearType = '[8000] Weapons'
  const item = gears[gearType].Weapon
  const input = {
    gearType, item,
    statTypes: item.Optimal,
    statInputs: Array(5).fill(''),
    lineOrder: [0, 1, 2, 3, 4],
    qualityTargetPercent: 100,
    remainingPotentialMultiplier: 2,
    futurePotentialMultiplier: 2,
  }
  const added = getOdds(input)
  assert.equal(added.optionType, 187)
  assert.equal(added.targetState, 'impossible')
  assert.deepEqual(added.methods.map(method => method.label), ['Normal'])
  assert.equal(added.lines[0].successRate, 1)
  assert.equal(added.lines[0].baseRange, '1 ~ 220')
  input.rollContext = { seededStats: item.Optimal }
  const odds = getOdds(input)
  const perfect = item.Optimal.map(stat => item.Stats[stat].Value)
  const expected = perfect.reduce((chance, count) => chance / (count - 1), 1)
  assert.equal(odds.targetState, 'active')
  assert.equal(odds.totalChanceText, '<0.0001%')
  assertClose(odds.totalChance / expected, 1)
  assert.equal(odds.approximate, false)
  assert.equal(getOdds({ ...input, statInputs: perfect }).targetState, 'secured')

  const large = { ...input, qualityTargetPercent: 60 }
  const best = findBestQualityOddsOrder(large)
  const replay = getOdds({ ...large, lineOrder: best.pendingOrder })
  assert.equal(replay.approximate, true)
  assertClose(best.totalChance, replay.totalChance)
  assertClose(replay.totalChance + replay.destroyedChance + replay.survivedMissChance, 1)
})

test('confidence and copy counts handle exact boundaries and rare attainable outcomes', () => {
  assert.equal(getStartsForConfidence(0.3, 0.51), 2)
  assert.equal(getChanceForCopies(0.3, 2), 0.51)
  assert.equal(getStartsForConfidence(0, 0.9), null)
  assert.equal(getStartsForConfidence(1, 1), 1)
  assert.equal(getStartsForConfidence(0.9, 1), null)
  assert.equal(getChanceForCopies(1, 0), 0)
  assert.equal(getChanceForCopies(1, 1), 1)
  assert.equal(getChanceForCopies(0, 100), 0)
  const rare = 1e-18
  const count = getStartsForConfidence(rare, 0.9)
  assert.ok(Number.isFinite(count) && count > 0)
  assertClose(getChanceForCopies(rare, count), 0.9)
})
