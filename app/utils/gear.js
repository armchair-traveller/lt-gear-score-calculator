import ratings from '../data/gear-ratings.js'
import ranges from '../data/enchant-ranges.json' with { type: 'json' }

// Share links encode gear and piece indexes. Build in the calculator's rating
// order, independent of the order in the option data.
const gears = {}
for (const [gearType, category] of Object.entries(ratings)) {
  const { baseLevel, maxLevel, pieces } = ranges[gearType]
  const gear = gears[gearType] = { ...category, 'Potential Levels': maxLevel - baseLevel }

  for (const name of getGearPieceNames(gearType, ratings)) {
    // Direct, Hybrid and Summon use the same weapon options with different DI.
    const stats = pieces[name] ?? pieces.Hybrid
    const item = category[name]
    const Stats = {}
    for (const [stat, DI] of Object.entries(item.Stats)) {
      // A repeatable marker for unscored effects, including old shared plans.
      Stats[stat] = stat === 'Other (Non-damaging)'
        ? { DI, Value: 1, Upgrades: Array(maxLevel - baseLevel).fill([1, 1]) }
        : { DI, ...stats[stat] }
    }
    gear[name] = { ...item, Stats }
  }
}

export function getBaseEnchantLevel(gearType) {
  return ranges[gearType]?.baseLevel ?? 2
}

export function getEnchantOptionTypes(item) {
  const types = Object.values(item?.Stats ?? {}).flatMap(stat => Object.keys(stat.BaseRolls ?? {}))
  return [...new Set(types)].map(Number)
}

// A title-less Pleroma weapon or Emeraldia accessory still has one possible
// series. Keep other families unspecified until the player selects a series.
export function resolveRollContext(item, context) {
  if (context?.optionType) return context
  const types = getEnchantOptionTypes(item)
  return types.length === 1 ? { optionType: types[0], seededStats: context?.seededStats ?? [] } : null
}

export function getEnchantProfile(gearType, optionType) {
  return ranges[gearType]?.enchantProfiles?.[optionType] ?? null
}

export function getProjectionEnchantLevel(gearType) {
  return ranges[gearType]?.maxLevel ?? 2
}

export function supportsInputEnchantLevel(gearType) {
  return getProjectionEnchantLevel(gearType) > getBaseEnchantLevel(gearType)
}

export function normalizeInputEnchantLevel(gearType, value) {
  const level = parseInt(value)
  const base = getBaseEnchantLevel(gearType)
  const maximum = getProjectionEnchantLevel(gearType)
  return Number.isFinite(level) ? Math.min(Math.max(level, base), maximum) : base
}

export function getFinalUpgrade(gearType) {
  if (!supportsInputEnchantLevel(gearType)) return ''
  return getProjectionEnchantLevel(gearType) === 5 ? 'Ascended' : 'Lucent'
}

export function getGearPieceNames(gearType, catalog = gears) {
  const category = catalog?.[gearType]
  return Object.keys(category ?? {}).filter(key => category[key]?.Stats)
}

export function getGearImageKey(gearType, pieceType) {
  const level = gearType.slice(1, gearType.indexOf(']'))
  return `${pieceType}_${level}.png`
}

export const legacyGearCategories = Object.freeze([
  '[8000] Weapons',
  '[6000] Armor',
  '[7000] Accessories',
  '[3500] Badge 6',
])

// These older pieces have ratings and options, but aren't offered
// as manual choices. A recognized title or an existing link can select one.
export const titleOnlyGearCategories = Object.freeze(['[5000] Accessories', '[4000] Weapon'])

export function getGearCategories(selected) {
  return Object.keys(gears).filter(category => category === selected || !titleOnlyGearCategories.includes(category))
}

export function getGearSpreadsheetHref(gearType) {
  const href = gears[gearType]?.['Sheet Link']

  return typeof href === 'string' && href.trim() ? href.trim() : null
}

export default gears

// These weapon profiles share one equipment slot and the same rolled options.
export const weaponProfiles = Object.freeze(['Direct', 'Hybrid', 'Summon'])

export function isWeaponProfile(category, piece) {
  return category === '[sLv10] Weapons' && weaponProfiles.includes(piece)
}

export const equipmentShortcuts = getGearCategories()
  .filter(category => !legacyGearCategories.includes(category))
  .flatMap(category => getGearPieceNames(category)
    .filter(piece => !isWeaponProfile(category, piece) || piece === 'Hybrid')
    .map(piece => ({ category, piece, label: isWeaponProfile(category, piece) ? 'Weapon' : piece })))
