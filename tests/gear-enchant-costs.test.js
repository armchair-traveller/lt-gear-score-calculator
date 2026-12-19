import assert from 'node:assert/strict'
import test from 'node:test'
import gears, { getEnchantProfile } from '../app/utils/gear.js'
import { getOddsEnchantMethodOptions } from '../app/features/gear-score/data.js'
import { evaluateImportedGear } from '../app/features/gear-score/gear-evaluation.js'
import { tooltipItems } from '../app/features/gear-score/gear-image-catalog.js'
import { calculateQualityOdds, findBestQualityOddsOrder } from '../app/features/gear-score/score-calculation.js'
import { resolveTooltip } from '../app/features/gear-score/screenshot/resolve.js'
import { parseSharedRollContext } from '../app/features/gear-score/share-url.js'

const titles = new Map(tooltipItems.map(item => [item.name, item]))

function planFor(name, method, target = 1) {
  const { gearType, pieceType, optionType } = titles.get(name)
  const item = gears[gearType][pieceType]
  const upgrades = gears[gearType]['Potential Levels']
  return {
    gearType, item, rollContext: { optionType, itemName: name, seededStats: [] },
    statTypes: item.Optimal.slice(0, 2), statInputs: ['', ''],
    lineOrder: [0, 1], lineEnchantMethods: [method, method],
    qualityTargetPercent: target,
    remainingPotentialMultiplier: upgrades, futurePotentialMultiplier: upgrades,
  }
}

test('every catalog title has selectable base recipes and a trade category', () => {
  for (const { name, gearType, optionType } of tooltipItems) {
    const profile = getEnchantProfile(gearType, optionType)
    assert.ok(['tradable', 'untradeable'].includes(profile.tradeability), name)
    const methods = getOddsEnchantMethodOptions(gearType, profile)
    assert.ok(methods.length, name)
    for (const { costsByTradeability, successRate } of methods) {
      assert.deepEqual(Object.keys(costsByTradeability), [profile.tradeability], name)
      assert.ok(successRate > 0 && successRate <= 1)
      assert.ok(costsByTradeability[profile.tradeability].hammers > 0)
    }
  }
})

test('one active cost path is used for attempts, expected materials and the full sequence', () => {
  for (const [name, tradeability] of [
    ["Kaulini's Silence", 'tradable'], ['Severance of the Silence', 'untradeable'],
    ['Belial Ring', 'tradable'], ['Mirror Ring', 'untradeable'],
    ['Grendel Gloves', 'tradable'], ['Icarus Gloves', 'untradeable'],
  ]) {
    const charged = tradeability === 'tradable'
    const input = planFor(name, 'standard')
    const odds = calculateQualityOdds(input)
    assert.equal(odds.tradeability, tradeability)
    assert.equal(odds.rollItemName, name)
    const cost = { hammers: 2, ely: charged ? 100_000_000 : 0 }
    assert.deepEqual(odds.lines[0].costsByTradeability, { [tradeability]: cost })
    assert.deepEqual(odds.materials.perStart, { [tradeability]: cost })
    assert.deepEqual(odds.materials.fullSequence, { [tradeability]: { hammers: 4, ely: 2 * cost.ely } })
    assert.deepEqual(Object.keys(odds.materials.perTarget), [tradeability])
    assert.equal(odds.materials.perTarget[tradeability].ely, cost.ely / odds.totalChance)
    assert.equal(odds.materials.perTarget[tradeability].hammers, 2 / odds.totalChance)
    const normal = calculateQualityOdds(planFor(name, 'normal'))
    assert.deepEqual(normal.materials.perStart[tradeability], { hammers: 1, ely: charged ? 50_000_000 : 0 })
  }
})

test('Special costs distinguish plain, sealable and legendary variants', () => {
  for (const [name, hammers] of [
    ["Kaulini's Silence", 30], ['Severance of the Silence', 10],
    ['Belial Ring', 30], ['Mirror Ring', 10],
  ]) {
    const odds = calculateQualityOdds(planFor(name, 'special'))
    assert.deepEqual(odds.materials.perStart[odds.tradeability], { hammers, ely: 0 })
    assert.equal(odds.lines[0].successRate, 1)
  }
})

test('only methods exposed by the client are used for legacy and legendary imports and optimization', () => {
  for (const [name, method, hammers] of [
    ['[Ascended] Annihilation of Might', 'normal', 1],
    ['[Legendary] Grendel Gloves', 'special', 30],
    ['[Legendary] Severance of the Hostile', 'special', 30],
    ['[Legendary] Belial Ring', 'special', 30],
  ]) {
    const input = planFor(name, 'standard')
    const odds = calculateQualityOdds(input)
    assert.equal(odds.lines[0].enchantMethod, method)
    assert.equal(odds.lines[0].successRate, 1)
    assert.deepEqual(odds.materials.perStart, { tradable: { hammers, ely: 0 } })
    assert.ok(Math.abs(findBestQualityOddsOrder(input).totalChance - 1) < 1e-9)
    assert.deepEqual(calculateQualityOdds({ ...input, qualityTargetPercent: 100 }).materials.perTarget,
      { tradable: { hammers: null, ely: null } })
  }
})

test('a title-less crop keeps both comparisons and a shared recognized item restores the recipe and seeded slots', () => {
  const item = titles.get("Kaulini's Silence")
  const lines = [
    { label: 'Dual Maximum Damage', level: 2, percent: false, decimal: false, value: 197 },
    { label: 'Dual Critical Damage', level: 1, percent: false, decimal: false, value: 1 },
  ]
  const unknown = evaluateImportedGear(resolveTooltip({ lines }, item))
  assert.equal(unknown.result.qualityOdds.tradeability, null)
  assert.deepEqual(Object.keys(unknown.result.qualityOdds.materials.perTarget), ['untradeable', 'tradable'])
  const recognized = evaluateImportedGear(resolveTooltip({ item, lines }))
  assert.equal(recognized.result.qualityOdds.tradeability, 'tradable')
  const params = new URLSearchParams(recognized.shareQuery)
  const restore = (option, seed) => parseSharedRollContext(option, seed, gears[item.gearType].Hybrid, recognized.statTypes)
  assert.deepEqual(restore(params.get('op'), params.get('seed')), { optionType: 226, seededStats: ['Critical Damage'] })
  assert.equal(restore('229', '01000'), null)
  assert.equal(restore(null, null), null)
  assert.deepEqual(restore('226', 'oops'), { optionType: 226, seededStats: [] })
})

test('a single series supplies the right fees for manual entries and preserves a title-less untouched line', () => {
  const input = {
    gearType: '[9000] Accessories', item: gears['[9000] Accessories'].Crystal,
    statTypes: ['Critical Damage'], statInputs: [''], lineOrder: [0],
    qualityTargetPercent: 1, remainingPotentialMultiplier: 2, futurePotentialMultiplier: 2,
  }
  const manual = calculateQualityOdds(input)
  assert.equal(manual.optionType, 189)
  assert.equal(manual.tradeability, 'tradable')
  assert.deepEqual(manual.materials.perStart, { tradable: { hammers: 2, ely: 100_000_000 } })
  assert.equal(manual.lines[0].baseRange, '1 ~ 80')
  const untouched = calculateQualityOdds({ ...input, rollContext: { seededStats: ['Critical Damage'] } })
  assert.equal(untouched.lines[0].baseRange, '2 ~ 81')
})
