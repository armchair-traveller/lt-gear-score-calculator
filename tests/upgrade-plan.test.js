import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { getUpgradeIconStyle } from '../app/features/upgrade/item-icons.js'
import { getMaterial, getUpgradeSearchText, matchesUpgradeSearch } from '../app/features/upgrade/materials.js'
import {
  calculateUpgradePlan,
  formatUpgradeChecklist,
  getAscensionRequirement,
  getAvailableUpgradeItems,
  getUpgradeCatalogGroups,
  normalizeUpgradeTargetLevel,
  parseMaterialCount,
  readUpgradeStock,
  formatUpgradeFee,
} from '../app/features/upgrade/calculation.js'

const materials = JSON.parse(readFileSync(
  new URL('../app/data/item-enhancement-materials.en.json', import.meta.url),
  'utf8',
))

function getItem(value) {
  return materials.find(item => item.value === value)
}

test('calculates material, fee, and affordability from step rows', () => {
  const plan = calculateUpgradePlan({
    item: getItem('acc1'),
    currentLevel: 0,
    targetLevel: 6,
    quantity: 2,
    inventory: [1000, 1000],
  })

  assert.equal(plan.requiredMaterials, 7678)
  assert.equal(plan.requiredFeeMillions, 1200)
  assert.equal(plan.reachableLevel, 1)
  assert.equal(plan.nextStepShortage, 1520)
  assert.equal(plan.steps[0].material, 800)
  assert.equal(plan.steps[0].affordable, true)
  assert.equal(plan.steps[1].affordable, false)
})

test('treats current level as inclusive and target level as exclusive', () => {
  const plan = calculateUpgradePlan({
    item: getItem('acc1'),
    currentLevel: 2,
    targetLevel: 5,
    quantity: 1,
    inventory: [900, 900],
  })

  assert.deepEqual(plan.steps.map(step => step.step), [
    '+2 → +3',
    '+3 → +4',
    '+4 → +5',
  ])
  assert.equal(plan.requiredMaterials, 1960)
  assert.equal(plan.reachableLevel, 3)
  assert.equal(plan.nextStepShortage, 600)
})

test('scales the separately encoded Ascension Stone requirement', () => {
  const requirement = getAscensionRequirement(getItem('weapon_transcend'), 3)

  assert.deepEqual(requirement, {
    name: 'Demiurge Stone of Ascension',
    perItem: 50,
    total: 150,
  })
})

test('a shopping checklist separates remaining stock, full stone cost and exact fees', () => {
  const item = getItem('weapon_transcend')
  const plan = calculateUpgradePlan({ item, quantity: 2, inventory: [102, 210, 0] })
  const checklist = formatUpgradeChecklist(item, plan)

  assert.ok(checklist.startsWith(item.name + ' × 2 · Lucent → Ascended'))
  assert.ok(checklist.includes(item.summary.farm))
  assert.ok(checklist.includes('98 to collect'))
  assert.ok(checklist.includes('Demiurge Stone of Ascension · 100 to collect'))
  assert.ok(checklist.includes((400_000_000).toLocaleString() + ' Ely'))
})

test('a covered plan has no negative shopping amount or unneeded stone entry', () => {
  const item = getItem('necklace')
  const plan = calculateUpgradePlan({ item, ownedMaterials: 99999 })
  const checklist = formatUpgradeChecklist(item, plan)

  assert.ok(checklist.includes('0 to collect'))
  assert.ok(!checklist.includes('Stone'))
  assert.ok(checklist.endsWith('0 Ely'))
})

test('sums the 30 Gabriella badge fees from the individual rows', () => {
  const plan = calculateUpgradePlan({
    item: getItem('badge2'),
    currentLevel: 0,
    targetLevel: 30,
  })

  assert.equal(plan.requiredFeeMillions, 1500)
})

test('treats dash fees as zero', () => {
  const plan = calculateUpgradePlan({
    item: { rows: [{ material: '100', fee: '-' }] },
  })

  assert.equal(plan.requiredFeeMillions, 0)
})

test('excludes disabled and rowless items from selectable upgrades', () => {
  const items = getAvailableUpgradeItems(materials)

  assert.equal(items.length, 35)
  assert.equal(items.some(item => item.value === 'badge6'), false)
})

test('the picker has game artwork and trade information for every entry, even locked items', () => {
  for (const item of materials) {
    const icon = getUpgradeIconStyle(item.value)
    const url = icon?.backgroundImage.match(/^url\("(.+)"\)$/)?.[1]
    assert.ok(url && existsSync(new URL(url)), item.value)
    assert.match(url, /\/(?:gear-image|upgrade)-icons\/.+\.webp$/, item.value)
    assert.equal(typeof item.sealable, 'boolean', item.value)
  }
})

test('upgrade titles consistently identify the equipment, optional stage and series', () => {
  assert.equal(new Set(materials.map(item => item.name)).size, materials.length)
  for (const item of materials) {
    assert.equal(item.summary.type, item.name)
    assert.match(item.name, /^[^()[\]]+?(?: \[(?:Ascended|Combined|Conversion)\])? \([^()]+\)$/)
    if (item.transition) {
      const stage = item.value === 'relic_conversion' ? 'Conversion' : item.transition[1]
      assert.ok(item.name.includes(`[${stage}]`), item.name)
    }
    assert.ok(matchesUpgradeSearch(getUpgradeSearchText(item), item.name))
  }
})

test('older item labels and exact game names still find the renamed upgrade paths', () => {
  for (const [key, search] of [
    ['weapon_transcend_kaulini', 'Kaulini Weapon / Elemental Stone [Ascended]'],
    ['necklace_nuckalava', "Nuckalava's Necklace"],
    ['totem_ellone', "Ellone's Totem"],
    ['acc1', 'Accessory 1 (Crystal / Glasses / Stockings)'],
    ['acc1_combine', 'Combined Emeraldia Stockings'],
    ['badge4', 'Badge #4 (Ferdia)'],
    ['badge4', 'Fredia Fourth Badge'],
    ['badge6', 'Cancer'],
    ['badge6', 'Mutant Clawrence Badge 6'],
  ]) {
    assert.ok(matchesUpgradeSearch(getUpgradeSearchText(getItem(key)), search), search)
  }
})

test('a full equipment name distinguishes paths that share an ingredient', () => {
  const matches = search => materials.filter(item => matchesUpgradeSearch(getUpgradeSearchText(item), search))
    .map(item => item.value)
  assert.deepEqual(matches('Kaulini Weapon / Elemental Stone [Ascended]'), ['weapon_transcend_kaulini'])
  assert.deepEqual(matches('Weapon / Elemental Stone (Kaulini)'), ['weapon_kaulini'])
  assert.deepEqual(matches("Kaulini's Stone of Ascension"), ['weapon_transcend_severance', 'weapon_transcend_kaulini'])
})

test('26.2Q lists base variants together, then ascensions, the necklace and the totem', () => {
  const [latest] = getUpgradeCatalogGroups(materials)
  assert.equal(latest.label, '26.2Q')
  assert.deepEqual(latest.items.map(item => item.value), [
    'weapon_kaulini', 'weapon_severance',
    'weapon_transcend_kaulini', 'weapon_transcend_severance',
    'necklace_nuckalava', 'totem_ellone',
  ])
  for (const item of latest.items.filter(row => row.value !== 'totem_ellone')) {
    assert.match(item.summary.farm, /^Amaranth Nova/)
  }
})

test('Nova weapons and elemental stones have distinct costs through Lucent and ascension', () => {
  for (const [series, sealable, counts, stones] of [
    ['severance', false, [350, 400, 450, 500, 600, 850], 500],
    ['kaulini', true, [700, 800, 900, 1000, 1200, 1700], 999],
  ]) {
    const regular = getItem('weapon_' + series)
    const ascended = getItem('weapon_transcend_' + series)
    assert.equal(regular.sealable, sealable)
    assert.equal(ascended.sealable, sealable)
    const path = calculateUpgradePlan({ item: regular })
    assert.deepEqual(path.steps.map(step => step.amounts), counts.map(n => [n, n]))
    assert.equal(path.requiredFeeMillions, 600)
    const amount = counts.at(-1)
    const plan = calculateUpgradePlan({ item: ascended, inventory: [amount, amount, stones - 1] })
    assert.equal(plan.requiredFeeMillions, 2000)
    assert.deepEqual(plan.supplies.map(s => s.needed), [amount, amount, stones])
    assert.deepEqual(plan.nextStep.shortages, [{ name: "Kaulini's Stone of Ascension", remaining: 1 }])
    const checklist = formatUpgradeChecklist(ascended, plan)
    assert.match(checklist, sealable ? /Tradable when sealed/ : /Untradable/)
    assert.match(checklist, /Lucent → Ascended/)
  }
})

test('the 26.2Q necklace and totem use their own materials, locations and level caps', () => {
  const necklace = calculateUpgradePlan({ item: getItem('necklace_nuckalava') })
  assert.equal(necklace.supplies[0].name, "Nuckalava's Feather")
  assert.deepEqual(necklace.steps.map(s => s.material), [640, 768, 896, 1024, 1216, 1600])
  assert.equal(necklace.neededTotal, 6144)
  assert.equal(necklace.requiredFeeMillions, 600)

  const item = getItem('totem_ellone')
  assert.equal(item.summary.farm, 'River of Hatred and Oath')
  const totem = calculateUpgradePlan({ item })
  assert.equal(totem.supplies[0].name, "Ellone's Lamp")
  assert.deepEqual(totem.steps.map(s => s.material), Array.from({ length: 30 }, (_, i) => 150 + 5 * i))
  assert.equal(totem.neededTotal, 6675)
  assert.equal(totem.requiredFeeMillions, 3000)
})

test('synchronizes a stale target when the current level moves past it', () => {
  assert.equal(normalizeUpgradeTargetLevel(3, 5, 6), 6)
  assert.equal(normalizeUpgradeTargetLevel(3, 2, 6), 3)
})

test('parses complete numeric inputs without mangling scientific notation', () => {
  assert.equal(parseMaterialCount('1e3'), 1000)
  assert.equal(parseMaterialCount('1,000'), 1000)
  assert.equal(parseMaterialCount('999 material'), 0)
})

test('keeps entered inventory within JavaScript safe-integer precision', () => {
  const plan = calculateUpgradePlan({
    item: getItem('relic'),
    currentLevel: 0,
    targetLevel: 1,
    ownedMaterials: '1e30',
  })

  assert.equal(plan.ownedMaterials, Number.MAX_SAFE_INTEGER)
})

test('the complete recipe limits progress even with excess stock of one ingredient', () => {
  const item = getItem('weapon')
  const plan = calculateUpgradePlan({ item, inventory: [200, 32] })
  assert.equal(plan.requiredFeeMillions, 0)
  assert.equal(formatUpgradeFee(0), '0')
  assert.equal(plan.neededTotal, 120)
  assert.equal(plan.remainingTotal, 28)
  assert.equal(plan.reachableLevel, 3)
  assert.equal(plan.nextStepShortage, 8)
  assert.deepEqual(plan.nextStep.shortages, [{ name: item.materials[1], remaining: 8 }])
  assert.equal(plan.covered, false)
  assert.equal(calculateUpgradePlan({ item, inventory: [60, 60] }).covered, true)
})

test('the ascension checklist includes every ingredient and the fee for each copy', () => {
  for (const [key, amount, stones, fee] of [
    ['armor_combine_icarus', 430, 166, 2000],
    ['armor_combine_grendel', 1300, 500, 2000],
    ['acc2_combine_mirror', 650, 250, 1000],
    ['acc2_combine_belial', 1300, 500, 2000],
    ['weapon_transcend', 100, 50, 200],
    ['weapon_transcend_praise', 10, 50, 200],
  ]) {
    const item = getItem(key)
    const plan = calculateUpgradePlan({ item, quantity: 2, inventory: [amount * 2, amount * 2, stones * 2 - 1] })
    assert.equal(plan.requiredFeeMillions, fee * 2)
    assert.equal(plan.remainingTotal, 1)
    assert.equal(plan.reachableLevel, 0)
    assert.deepEqual(plan.supplies.map(row => row.needed), [2 * amount, 2 * amount, 2 * stones])
    assert.ok(formatUpgradeChecklist(item, plan).includes(item.materials[2] + ' · 1 to collect'))
  }
})

test('Mirror Relic conversion is separate from four enhancement levels', () => {
  const plan = calculateUpgradePlan({ item: getItem('relic') })
  assert.equal(plan.maxLevel, 4)
  assert.equal(plan.requiredFeeMillions, 400)
  assert.deepEqual(plan.supplies.map(s => s.needed), [6000, 6000, 3000, 3000])
  const conversion = calculateUpgradePlan({ item: getItem('relic_conversion') })
  assert.deepEqual(conversion.supplies.map(s => s.needed), [500, 500, 250, 250])
})

test('links restore inventory in recipe order and never invent secondary balances', () => {
  const item = getItem('armor_combine_grendel')
  assert.deepEqual(readUpgradeStock(item, '5'), ['5', '0', '0'])
  assert.deepEqual(readUpgradeStock(item, '5', '15.49.80'), ['15', '49', '80'])
  assert.deepEqual(readUpgradeStock(item, '5', '-1.e.42.7000'), ['0', '0', '42'])
})

test('each enabled entry has a named, balanced material list and a consistent fee', () => {
  for (const item of getAvailableUpgradeItems(materials)) {
    const plan = calculateUpgradePlan({ item })
    assert.ok(item.materials.length && plan.feeKnown, item.value)
    assert.equal(plan.neededTotal, parseMaterialCount(item.summary.total), item.value)
    for (const step of plan.steps) {
      assert.equal(step.runningMaterial, step.sourceCumulative, item.value)
      assert.equal(step.amounts.length, item.materials.length)
      assert.ok(step.amounts.every(amount => Number.isInteger(amount) && amount > 0))
    }
  }
})

test('all ingredients have a distinct game sprite, a dungeon and valid difficulty data', () => {
  const names = new Set(getAvailableUpgradeItems(materials).flatMap(item => item.materials))
  const sprites = new Set()
  for (const name of names) {
    const material = getMaterial(name)
    assert.equal(material.name, name)
    assert.ok(material.dungeon.name && material.stackLimit > 0, name)
    if (material.difficulty) assert.ok(material.dungeon.accuracy[material.difficulty] > 0, name)
    assert.ok(existsSync(new URL(material.icon)), name)
    sprites.add(material.icon)
  }
  assert.equal(sprites.size, names.size)
  assert.equal(names.size, 34)
})

test('final targets only consume stones on the final step, for every compatible recipe', () => {
  for (const item of materials.filter(row => row.finishes)) {
    for (const value of item.finishes) {
      const finish = getItem(value)
      assert.deepEqual(finish.materials.slice(0, -1), item.materials)
      assert.equal(finish.stoneIndex, item.materials.length)
      for (const currentLevel of [0, 3, 6]) {
        const base = currentLevel < 6 && calculateUpgradePlan({ item, currentLevel, quantity: 3 })
        const last = calculateUpgradePlan({ item: finish, quantity: 3 })
        const plan = calculateUpgradePlan({ item, currentLevel, finish, quantity: 3 })
        assert.equal(plan.to, finish.transition[1])
        assert.equal(plan.steps.length, 7 - currentLevel)
        assert.ok(plan.steps.slice(0, -1).every(step => step.amounts.at(-1) === 0))
        assert.equal(plan.requiredFeeMillions, (base ? base.requiredFeeMillions : 0) + last.requiredFeeMillions)
        assert.deepEqual(plan.supplies.map(row => row.needed),
          last.supplies.map((row, i) => row.needed + (base && base.supplies[i]?.needed || 0)))
      }
    }
  }
  assert.throws(() => calculateUpgradePlan({
    item: getItem('weapon_severance'), finish: getItem('weapon_transcend_kaulini'),
  }), RangeError)
})

test('Nova inventory reaches Lucent with one stone missing and labels the D5 source separately', () => {
  const item = getItem('weapon_severance')
  const finish = getItem('weapon_transcend_severance')
  const plan = calculateUpgradePlan({ item, finish, inventory: [4000, 4000, 499] })
  assert.equal(plan.reachableLevel, 6)
  assert.equal(plan.nextStep.label, 'Ascended')
  assert.deepEqual(plan.nextStep.shortages, [{ name: "Kaulini's Stone of Ascension", remaining: 1 }])
  const list = formatUpgradeChecklist(item, plan)
  assert.equal(list.match(/Difficulty 5/g).length, 1)
  assert.match(list, /Kaulini's Stone of Ascension · 1 to collect .*Difficulty 5/)
  assert.equal(formatUpgradeFee(plan.requiredFeeMillions * 385), '1.001T')
})

test('the equipment picker matches ingredient names, trade status, old aliases and dungeon difficulty', () => {
  const match = (key, query) => matchesUpgradeSearch(getUpgradeSearchText(getItem(key)), query)
  assert.ok(match('badge5', 'magic training hall'))
  assert.ok(match('badge5', 'Zerenis Training Center'))
  assert.ok(match('weapon_transcend_kaulini', 'stage 5 kaulini tradable'))
  assert.ok(match('weapon_transcend_severance', 'nova untradeable stone'))
  assert.equal(match('weapon_transcend_severance', 'tradable'), false)
  assert.equal(match('weapon_kaulini', 'stage 5'), false)
})
