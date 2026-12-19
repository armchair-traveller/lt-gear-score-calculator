import gears, { getBaseEnchantLevel, getGearPieceNames } from '../../utils/gear.js'
import { statIndex } from './data.js'

export function encodeShareState({ gearType, pieceType, statType, statInput }) {
  const gearNum = Object.keys(gears).reverse().indexOf(gearType).toString().padStart(2, '0')
  const pieceNum = getGearPieceNames(gearType).indexOf(pieceType)
  const statNums = []

  statType.forEach((stat) => {
    statNums.push(statIndex.indexOf(stat).toString().padStart(2, '0'))
  })

  for (let i = 0; i < 5; i++) {
    const encodedValue = Math.min(Math.round(Number(statInput[i]) * 10), 999999)
    statNums[i] = statNums[i] + encodedValue.toString().padStart(6, '0')
  }

  return gearNum + pieceNum + statNums.join('')
}

export function getShareParams({ itemString, enchantLevel, includeEnchantLevel, lineEnchantLevels, rollContext, statTypes }) {
  const params = new URLSearchParams({ it: itemString })
  if (rollContext?.optionType) {
    params.set('op', String(rollContext.optionType))
    if (rollContext.seededStats?.length) {
      const seeded = statTypes.map(stat => rollContext.seededStats.includes(stat) ? '1' : '0').join('')
      if (seeded.includes('1')) params.set('seed', seeded)
    }
  }
  if (includeEnchantLevel) {
    params.set('el', String(enchantLevel))
    if (lineEnchantLevels) params.set('els', lineEnchantLevels.join(''))
  }

  return params
}

// Carry the recipe and untouched slots through web and Discord links. Prices
// always come from the local tables, never from parameters in the URL.
export function parseSharedRollContext(option, seed, item, statTypes) {
  if (typeof option !== 'string' || !/^\d+$/.test(option)) return null
  if (!Object.values(item.Stats).some(info => info.BaseRolls?.[option])) return null
  const seededStats = typeof seed === 'string' && /^[01]{5}$/.test(seed)
    ? statTypes.filter((stat, i) => seed[i] === '1' && item.Stats[stat]?.BaseRolls?.[option]?.seeded)
    : []
  return { optionType: Number(option), seededStats }
}

// The standard el value remains the maximum, so links still have a useful
// fallback in clients without mixed-level support.
export function parseSharedLineLevels(value, gearType, enchantLevel) {
  if (typeof value !== 'string' || !/^\d{5}$/.test(value)) return null
  const levels = Array.from(value, Number)
  const minimum = Math.min(...levels)
  if (minimum < getBaseEnchantLevel(gearType) || minimum === enchantLevel || Math.max(...levels) !== enchantLevel) {
    return null
  }
  return levels
}

export function parseShareState(value) {
  const gearName = Object.keys(gears).reverse()[parseInt(value.slice(0, 2))]
  const pieceName = getGearPieceNames(gearName)[parseInt(value.slice(2, 3))]
  const statNames = []
  const statValues = []

  for (let i = 3; i < 36; i += 8) {
    statNames.push(statIndex[parseInt(value.slice(i, i + 2))])
  }
  for (let i = 5; i < 42; i += 8) {
    statValues.push(parseInt(value.slice(i, i + 6)) / 10)
  }

  if (
    !Object.keys(gears).includes(gearName) ||
    !getGearPieceNames(gearName).includes(pieceName) ||
    statNames.map((item) => statIndex.includes(item)).includes(false) ||
    statValues.map((item) => item < 100000 && item >= 0).includes(false)
  ) {
    throw new Error('Invalid item string')
  }

  return {
    gearName,
    pieceName,
    statNames,
    statValues,
  }
}
