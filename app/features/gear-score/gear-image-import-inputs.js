import { getBaseEnchantLevel, normalizeInputEnchantLevel } from '../../utils/gear.js'
import { decimalStats, repeatableStats } from './data.js'

const maximumGearLines = 5

// Use the same physical slots as the value importer. A skipped row disappears,
// while an untouched Lv.1 option reserves its slot without making a mix.
export function getImportLineLevels({ gearType, lines }) {
  const base = getBaseEnchantLevel(gearType)
  const levels = getImportSlotLines(lines).map(line => (
    !line?.ignored && line?.level >= base
      ? normalizeInputEnchantLevel(gearType, line.level)
      : null
  ))
  const active = levels.filter(Boolean)
  if (new Set(active).size < 2) return null
  const highest = Math.max(...active)
  return Array.from({ length: maximumGearLines }, (_, i) => levels[i] ?? highest)
}

export function getImportRollContext(importResult) {
  if (!importResult) return null
  const seededStats = getImportSlotLines(importResult.lines).filter(isUnenchantedPlaceholder).map(line => line.stat)
  if (!importResult.optionType && !seededStats.length) return null
  return {
    optionType: importResult.optionType,
    itemName: importResult.itemName,
    seededStats,
  }
}

export function buildGearImageImportInputs(lines, item) {
  const options = Object.keys(item?.Stats ?? {})
  const usedStats = new Set()
  const importLines = getImportSlotLines(lines)
  const statTypes = []
  const statInputs = []

  for (let index = 0; index < maximumGearLines; index += 1) {
    const line = importLines[index]
    const lineStat = item?.Stats?.[line?.stat] ? line.stat : ''
    const selectedStat = getAvailableLineStat(lineStat, options, usedStats)

    statTypes[index] = selectedStat
    statInputs[index] = getImportValue(line, lineStat, selectedStat)

    if (selectedStat && !repeatableStats.includes(selectedStat)) {
      usedStats.add(selectedStat)
    }
  }

  // Fill unused slots only after reserving every recognized source row. Otherwise an
  // unresolved row can consume a stat that appears later and detach all following values.
  for (let index = 0; index < maximumGearLines; index += 1) {
    if (statTypes[index]) {
      continue
    }

    const fallback = getFallbackStat(options, usedStats)
    statTypes[index] = fallback

    if (fallback && !repeatableStats.includes(fallback)) {
      usedStats.add(fallback)
    }
  }

  return {
    statTypes,
    statInputs,
  }
}

function getImportSlotLines(lines) {
  // Unenchanted placeholders are physical gear slots even though they contribute no current score.
  // Other ignored rows remain excluded as user-rejected OCR noise.
  return (Array.isArray(lines) ? lines : [])
    .filter(line => !line?.ignored || isUnenchantedPlaceholder(line))
    .slice(0, maximumGearLines)
}

function isUnenchantedPlaceholder(line) {
  return Boolean(line?.ignored && line?.reason === 'Unenchanted placeholder')
}

function getAvailableLineStat(stat, options, usedStats) {
  if (stat && options.includes(stat) && (repeatableStats.includes(stat) || !usedStats.has(stat))) {
    return stat
  }

  return ''
}

function getFallbackStat(options, usedStats) {
  return options.find(option => repeatableStats.includes(option) || !usedStats.has(option)) ?? ''
}

function getImportValue(line, lineStat, selectedStat) {
  if (!line || !lineStat || selectedStat !== lineStat) {
    return ''
  }

  if (isUnenchantedPlaceholder(line)) {
    return 0
  }

  return !line.ignored && Number(line.value) > 0
    ? formatImportValue(lineStat, line.value)
    : ''
}

function formatImportValue(stat, value) {
  const numericValue = Number(value)
  if (!Number.isFinite(numericValue)) {
    return ''
  }

  return decimalStats.includes(stat)
    ? Number(numericValue.toFixed(1))
    : parseInt(numericValue)
}
