import { getBaseEnchantLevel, getEnchantProfile, getProjectionEnchantLevel, resolveRollContext } from '../../utils/gear.js'
import {
  decimalStats,
  getOddsEnchantMethodOptions,
  qualityOddsGearTypes,
  tradeabilityLabels,
} from './data.js'
import {
  createEmptyIndividualResult,
  formatBaseRollSummary,
  formatProbability,
  formatRange,
  formatStatValue,
  getMaxRollPercent,
  getTierForPercent,
} from './helpers.js'

const allMaterialVariants = Object.keys(tradeabilityLabels)

export function createEmptyGearScoreResult() {
  return {
    individual: [
      createEmptyIndividualResult(),
      createEmptyIndividualResult(),
      createEmptyIndividualResult(),
      createEmptyIndividualResult(),
      createEmptyIndividualResult(),
    ],
    DI: '',
    percent: '',
    tier: '',
    potentialScore: '',
    potentialDI: '',
    potentialDIRange: [0, 0],
    potentialTier: '',
    qualityOdds: getEmptyQualityOdds(),
  }
}

export function getEmptyQualityOdds() {
  return {
    available: false,
    approximate: false,
    methods: [],
    incompatibleStats: [],
    tradeability: null,
    optionType: null,
    rollItemName: '',
    totalChance: 0,
    totalChanceText: '',
    survivedMissChance: 0,
    survivedMissChanceText: '',
    destroyedChance: 0,
    destroyedChanceText: '',
    survivalChance: 0,
    survivalChanceText: '',
    futureRolls: 0,
    futureBaseLines: 0,
    upgradeRolls: 0,
    targetQuality: 0,
    targetQualityText: '',
    qualityMin: 0,
    qualityMax: 0,
    qualityText: '—',
    plannedQualityMin: 0,
    plannedQualityMax: 0,
    plannedQualityText: '',
    showProjectedQuality: true,
    benchmarkDI: 0,
    baseRollText: '',
    isAlreadyComplete: false,
    isTargetReachable: false,
    targetState: 'unavailable',
    expectedStarts: null,
    expectedDestroyedItems: null,
    expectedKeptMisses: null,
    startsForEvenChance: null,
    startsForHighConfidence: null,
    materials: {
      perStart: getEmptyMaterialEstimate(),
      perTarget: getEmptyMaterialEstimate(null),
      fullSequence: getEmptyMaterialEstimate(),
    },
    lines: [],
  }
}

function getEmptyMaterialEstimate(emptyValue = 0, variants = allMaterialVariants) {
  return Object.fromEntries(variants.map(key => [key, { ely: emptyValue, hammers: emptyValue }]))
}

function formatQualityRange(minQuality, maxQuality) {
  const minText = minQuality.toFixed(2)
  const maxText = maxQuality.toFixed(2)
  return minText === maxText ? minText + '%' : minText + '% ~ ' + maxText + '%'
}

export function isDecimalStat(stat) {
  return decimalStats.includes(stat)
}

export function getStatStep(stat) {
  return isDecimalStat(stat) ? 0.1 : 1
}

export function isValidRollValue(stat, value) {
  const units = Number(value ?? 0) / getStatStep(stat)
  return Number.isFinite(units) && units >= 0 && Math.abs(units - Math.round(units)) <= 1e-7
}

export function getRollValueAtPercent(percent, maxValue, step) {
  const units = Math.round((percent * maxValue / 100) / step)
  return Number((units * step).toFixed(getDecimalPlaces(step)))
}

export function getInputValue(statInputs, index) {
  const value = parseFloat(statInputs[index])
  return Number.isFinite(value) && value > 0 ? value : 0
}

export function hasRolledValue(statInputs, index) {
  return statInputs[index] !== '' && getInputValue(statInputs, index) > 0
}

function getDecimalPlaces(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) {
    return 0
  }

  const text = number.toString().toLowerCase()
  if (!text.includes('e')) {
    return (text.split('.')[1] ?? '').length
  }

  const [coefficient, exponentText] = text.split('e')
  const exponent = Number(exponentText)
  const coefficientDecimalPlaces = (coefficient.split('.')[1] ?? '').length
  return Math.max(0, coefficientDecimalPlaces - exponent)
}

function getStatValuePrecision(statInfo) {
  if (!statInfo) {
    return 0
  }

  const values = [
    statInfo.Value,
    ...(statInfo.Upgrades?.flat() ?? []),
  ]

  return values.reduce((precision, value) => Math.max(precision, getDecimalPlaces(value)), 0)
}

export function normalizeStatValue(statInfo, value) {
  const number = Number(value)
  if (!Number.isFinite(number)) {
    return number
  }

  const precision = getStatValuePrecision(statInfo)
  if (precision <= 0) {
    return number
  }

  const factor = 10 ** precision
  return Math.round((number + Number.EPSILON) * factor) / factor
}

export function isStatValueOverMax(statInfo, value, maxValue) {
  const number = Number(value)
  const max = Number(maxValue)
  if (!Number.isFinite(number) || !Number.isFinite(max)) {
    return false
  }

  const precision = getStatValuePrecision(statInfo)
  const normalizedMax = normalizeStatValue(statInfo, max)
  const floatingTolerance = Number.EPSILON * Math.max(1, Math.abs(normalizedMax))
  const decimalTolerance = precision > 0 ? 1 / (10 ** (precision + 6)) : 0
  const tolerance = Math.max(floatingTolerance, decimalTolerance)

  return number - normalizedMax > tolerance
}

export function calculateGearScore({
  gearType,
  item,
  rollContext,
  lineUpgradeCounts,
  tierEquivalence,
  statTypes,
  statInputs,
  qualityOddsOrder,
  qualityLineEnchantMethods,
  qualityTargetPercent,
  remainingPotentialMultiplier,
  futurePotentialMultiplier,
}) {
  let totalDI = 0
  let currentCapGain = 0
  let projectedCapGain = 0
  let potentialGainMin = 0
  let potentialGainMax = 0
  const tierAvailable = Object.keys(tierEquivalence)
  const result = createEmptyGearScoreResult()
  const validStats = ['', '', '', '', '']

  for (let i = 0; i < 5; i++) {
    const stat = statTypes[i]
    const statInfo = item.Stats[stat]
    if (!statInfo) {
      continue
    }

    const maxDI = statInfo.DI
    const maxValue = statInfo.Value
    const currentValue = getInputValue(statInputs, i)
    const hasValue = hasRolledValue(statInputs, i)
    const res = currentValue / maxValue * maxDI
    totalDI += res

    const appliedLevels = lineUpgradeCounts?.[i] ?? futurePotentialMultiplier - remainingPotentialMultiplier
    const [gainMin, gainMax] = getStatUpgradeRange(statInfo, appliedLevels, futurePotentialMultiplier)
    const potentialValueMin = normalizeStatValue(statInfo, currentValue + gainMin)
    const potentialValueMax = normalizeStatValue(statInfo, currentValue + gainMax)

    if (hasValue) {
      const [appliedMin, appliedMax] = getStatUpgradeRange(statInfo, 0, appliedLevels)
      currentCapGain += appliedMax / maxValue * maxDI
      projectedCapGain += (appliedMin + gainMin) / maxValue * maxDI
      potentialGainMin += gainMin / maxValue * maxDI
      potentialGainMax += gainMax / maxValue * maxDI
    }

    const currentMax = getFinalStatValue(statInfo, appliedLevels)
    const projectedMaxCap = getFinalStatValue(statInfo, futurePotentialMultiplier)
    const individual = result.individual[i]

    individual.DI = res.toFixed(2)
    individual.percent = getMaxRollPercent(currentValue, currentMax, stat) ?? 0
    individual.tier = getTierForPercent(individual.percent, tierEquivalence, tierAvailable)
    individual.potentialMin = formatStatValue(potentialValueMin, stat)
    individual.potentialMax = formatStatValue(potentialValueMax, stat)

    if (!hasValue) {
      individual.potentialMinPerc = 0
      individual.potentialMaxPerc = 0
    }
    else {
      individual.potentialMinPerc = getMaxRollPercent(potentialValueMin, projectedMaxCap, stat) ?? 0
      individual.potentialMaxPerc = getMaxRollPercent(potentialValueMax, projectedMaxCap, stat) ?? 0
      validStats[i] = stat
    }

    individual.potentialDIMin = parseFloat(potentialValueMin / maxValue * maxDI).toFixed(2)
    individual.potentialDIMax = parseFloat(potentialValueMax / maxValue * maxDI).toFixed(2)
    individual.potentialTierMin = getTierForPercent(individual.potentialMinPerc, tierEquivalence, tierAvailable)
    individual.potentialTierMax = getTierForPercent(individual.potentialMaxPerc, tierEquivalence, tierAvailable)
  }

  result.DI = totalDI.toFixed(2)
  // Upstream adjusts the base rating only for occupied lines. Both ends
  // of a variable upgrade range use the guaranteed gain as their baseline.
  const currentCap = item.DI + currentCapGain
  result.percent = Math.floor(totalDI / currentCap * 100)
  result.tier = getTierForPercent(result.percent, tierEquivalence, tierAvailable)

  const projectedCap = item.DI + projectedCapGain
  const potentialDIMin = potentialGainMin + totalDI
  const potentialDIMax = potentialGainMax + totalDI

  const potentialMin = Math.floor(potentialDIMin / projectedCap * 100)
  const potentialMax = Math.floor(potentialDIMax / projectedCap * 100)
  let potentialText = potentialMin + '%'
  let potentialDIText = potentialDIMin.toFixed(2) + '%'
  if (potentialMin !== potentialMax) {
    potentialText += ' ~ ' + potentialMax + '%'
  }
  if (potentialDIMin.toFixed(2) !== potentialDIMax.toFixed(2)) {
    potentialDIText += ' ~ ' + potentialDIMax.toFixed(2) + '%'
  }

  const finalTierMin = getTierForPercent(potentialMin, tierEquivalence, tierAvailable)
  const finalTierMax = getTierForPercent(potentialMax, tierEquivalence, tierAvailable)

  let potentialTierText = finalTierMin
  if (finalTierMin !== finalTierMax) {
    potentialTierText += ' ~ ' + finalTierMax
  }

  if (potentialGainMax === 0) {
    potentialText = result.percent + '%'
    potentialDIText = result.DI + '%'
    potentialTierText = result.tier
  }

  result.potentialScore = potentialText
  result.potentialDI = potentialDIText
  result.potentialDIRange = [potentialDIMin, potentialDIMax].map(value => Number(value.toFixed(2)))
  result.potentialTier = potentialTierText
  result.qualityOdds = calculateQualityOdds({
    gearType,
    item,
    rollContext,
    lineUpgradeCounts,
    statTypes,
    statInputs,
    lineOrder: qualityOddsOrder,
    lineEnchantMethods: qualityLineEnchantMethods,
    qualityTargetPercent,
    remainingPotentialMultiplier,
    futurePotentialMultiplier,
  })

  return {
    result,
    validStats,
  }
}

// Upgrade indexes count transitions from the first rolled level. A Lv.3
// Pleroma line has already consumed the +1 step and only +2 remains.
export function getStatUpgradeRange(statInfo, fromUpgradeCount, toUpgradeCount) {
  if (!statInfo || !Number.isInteger(toUpgradeCount) || !(toUpgradeCount > fromUpgradeCount)) return [0, 0]
  let min = 0
  let max = 0
  for (let i = fromUpgradeCount; i < toUpgradeCount; i++) {
    const range = statInfo.Upgrades?.[i]
    if (!range) break
    min += range[0]
    max += range[1]
  }
  return [normalizeStatValue(statInfo, min), normalizeStatValue(statInfo, max)]
}

export function getFinalStatValue(statInfo, upgradeCount) {
  if (!statInfo) return 0
  const [, gain] = getStatUpgradeRange(statInfo, 0, upgradeCount)
  return normalizeStatValue(statInfo, statInfo.Value + gain)
}

// The selected-rating preview treats the fifth slot as the added option on
// older gear. Only its base roll has a reduced ceiling. The tooltip still
// uses the common, full-level denominator for the displayed percentage.
export function getSelectedStatMaxValue(statInfo, index, upgradeCount) {
  const max = getFinalStatValue(statInfo, upgradeCount)
  if (index !== 4) return max
  const reduced = Object.values(statInfo?.BaseRolls ?? {}).find(row => row.added[1] < row.seeded?.[1])
  return reduced ? normalizeStatValue(statInfo, max - statInfo.Value + reduced.added[1]) : max
}

// Imported equipment can distinguish the series and identify untouched
// Lv.1 lines. Without that information, use the whole category's range.
export function getBaseRollRange(statInfo, stat, rollContext) {
  const variants = statInfo.BaseRolls
  const variant = variants?.[rollContext?.optionType]
  if (!variant) {
    const minima = Object.values(variants ?? {}).map(row => row.added[0])
    return [minima.length ? Math.min(...minima) : getStatStep(stat), statInfo.Value]
  }

  if (variant.seeded && rollContext.seededStats?.includes(stat)) {
    // For ordinary series the cap includes one initial point (0.1 for
    // tenths). Legendary increments already include that point.
    const [min, max] = variant.seeded
    return [normalizeStatValue(statInfo, min + statInfo.Value - max), statInfo.Value]
  }
  return variant.added
}

export function getStatRatingForValue(statInfo, value) {
  if (!statInfo || !Number.isFinite(Number(value))) {
    return 0
  }

  return Number(value) / statInfo.Value * statInfo.DI
}

export function getGearQualityBenchmark(item, upgradeCount, lineWeights = [], lineUpgradeCounts) {
  if (!item) {
    return 0
  }

  // The catalog's base DI can differ from the sum of the optimal lines.
  // Keep that baseline and add just the upgrade portion of those lines.
  const useBaseRating = Number.isFinite(item.DI) && !lineWeights.length
  function contribution(stat, index, count) {
    const info = item.Stats[stat]
    if (useBaseRating) {
      const [, gain] = getStatUpgradeRange(info, 0, count)
      return getStatRatingForValue(info, gain)
    }
    const weight = Number.isFinite(lineWeights[index]) ? lineWeights[index] : 1
    return getStatRatingForValue(info, getFinalStatValue(info, count)) * weight
  }

  const base = useBaseRating ? item.DI : 0
  if (!lineUpgradeCounts) {
    return item.Optimal.reduce((total, stat, i) => total + contribution(stat, i, upgradeCount), base)
  }

  // Tooltip order is unrelated to the order of the catalog's optimal stats.
  // Find the best assignment of the five observed levels to those same stats.
  const counts = item.Optimal.map((_, i) => lineUpgradeCounts[i] ?? upgradeCount)
  const ratings = item.Optimal.map((stat, i) => counts.map(count => contribution(stat, i, count)))
  function bestAssignment(index, remaining) {
    if (!remaining.length) return 0
    return Math.max(...remaining.map(slot =>
      ratings[index][slot] + bestAssignment(index + 1, remaining.filter(other => other !== slot)),
    ))
  }
  return base + bestAssignment(0, item.Optimal.map((_, i) => i))
}

export function getDefaultQualityTargetPercent({ tierEquivalence }) {
  const target = parseFloat(tierEquivalence?.SSS?.Penta)
  return Number.isFinite(target) ? target : 0
}

export function calculateGearPlanItem({
  item,
  statTypes,
  statInputs,
  upgradeCount,
  lineWeights = [],
}) {
  if (!item) {
    return createEmptyGearPlanResult()
  }

  const lines = statTypes.map((stat, index) => {
    const statInfo = item.Stats[stat]
    const rawValue = statInputs[index]
    const numericValue = Number(rawValue)
    const value = normalizeStatValue(statInfo, numericValue)
    const weight = Number.isFinite(lineWeights[index]) ? lineWeights[index] : 1
    const hasInput = rawValue !== '' && rawValue !== null && rawValue !== undefined && numericValue !== 0
    const filled = Number.isFinite(numericValue) && numericValue > 0
    const finalMaxValue = getFinalStatValue(statInfo, upgradeCount)
    const currentDI = getStatRatingForValue(statInfo, value) * weight
    const ceilingDI = getStatRatingForValue(statInfo, finalMaxValue) * weight
    const valid = filled && Boolean(statInfo) && isValidRollValue(stat, numericValue)
      && !isStatValueOverMax(statInfo, numericValue, finalMaxValue)
    const maxPercent = getMaxRollPercent(value, finalMaxValue, stat)

    return {
      index,
      stat,
      value,
      weight,
      filled,
      currentDI,
      ceilingDI,
      gapDI: Math.max(ceilingDI - currentDI, 0),
      finalMaxValue,
      maxPercent,
      valid,
      invalid: hasInput && !valid,
    }
  })

  const benchmarkDI = getGearQualityBenchmark(item, upgradeCount, lineWeights)
  const currentDI = lines.reduce((total, line) => total + line.currentDI, 0)
  const selectedCeilingDI = lines.reduce((total, line) =>
    total + (line.filled ? line.ceilingDI : 0), 0)
  const opportunityDI = Math.max(benchmarkDI - currentDI, 0)
  const rollGapDI = Math.min(Math.max(selectedCeilingDI - currentDI, 0), opportunityDI)
  const pieceGapDI = Math.max(opportunityDI - rollGapDI, 0)
  const filledLineCount = lines.filter((line) => line.filled).length
  const eligible = lines.length === 5 && filledLineCount >= 3 && !lines.some((line) => line.invalid)
  const lineStatus = filledLineCount < 3
    ? 'needs-lines'
    : filledLineCount < 5
      ? 'partial'
      : 'penta'

  return {
    filledLineCount,
    eligible,
    lineStatus,
    currentDI,
    benchmarkDI,
    selectedCeilingDI,
    opportunityDI,
    rollGapDI,
    pieceGapDI,
    qualityPercent: benchmarkDI > 0 ? currentDI / benchmarkDI * 100 : 0,
    aboveBenchmark: eligible && currentDI > benchmarkDI,
    lines,
  }
}

function createEmptyGearPlanResult() {
  return {
    filledLineCount: 0,
    eligible: false,
    lineStatus: 'needs-lines',
    currentDI: 0,
    benchmarkDI: 0,
    selectedCeilingDI: 0,
    opportunityDI: 0,
    rollGapDI: 0,
    pieceGapDI: 0,
    qualityPercent: 0,
    aboveBenchmark: false,
    lines: [],
  }
}

export function getIncompatibleOddsStats(item, statTypes, optionType) {
  if (!optionType) return []
  return statTypes.filter(stat => {
    const variants = item?.Stats?.[stat]?.BaseRolls
    return variants && !variants[optionType]
  })
}

function prepareQualityPlan({
  gearType,
  item,
  rollContext,
  lineUpgradeCounts,
  statTypes,
  statInputs,
  lineOrder,
  lineEnchantMethods,
  qualityTargetPercent,
  remainingPotentialMultiplier,
  futurePotentialMultiplier,
}) {
  if (!qualityOddsGearTypes.includes(gearType)) return getEmptyQualityOdds()

  rollContext = resolveRollContext(item, rollContext)
  const optionType = rollContext?.optionType
  const profile = getEnchantProfile(gearType, optionType)
  const methods = getOddsEnchantMethodOptions(gearType, profile)
  const variants = profile ? [profile.tradeability] : allMaterialVariants
  const targetQuality = Math.min(Math.max(Number(qualityTargetPercent) || 0, 0), 100)
  const benchmarkDI = getGearQualityBenchmark(item, futurePotentialMultiplier)
  const targetRating = benchmarkDI * targetQuality / 100
  const incompatibleStats = getIncompatibleOddsStats(item, statTypes, optionType)
  const details = {
    available: true,
    rollItemName: rollContext?.itemName ?? '',
    tradeability: profile?.tradeability ?? null,
    optionType: optionType ?? null,
    methods,
    targetQuality,
    targetQualityText: targetQuality.toFixed(2) + '%',
    benchmarkDI,
    incompatibleStats,
  }
  if (incompatibleStats.length) {
    return { ...getEmptyQualityOdds(), ...details, targetState: 'incompatible', isTargetReachable: false }
  }

  let fixedRating = 0
  let plannedMinRating = 0
  let plannedMaxRating = 0
  const lines = []
  const pending = []
  for (const index of lineOrder) {
    const stat = statTypes[index]
    const info = item.Stats[stat]
    if (!info) continue

    const hasValue = hasRolledValue(statInputs, index)
    const current = getInputValue(statInputs, index)
    const applied = hasValue
      ? lineUpgradeCounts?.[index] ?? futurePotentialMultiplier - remainingPotentialMultiplier
      : 0
    const [gainMin, gainMax] = getStatUpgradeRange(info, applied, futurePotentialMultiplier)
    const finalCap = getFinalStatValue(info, futurePotentialMultiplier)
    const [baseMin, baseMax] = hasValue ? [current, current] : getBaseRollRange(info, stat, rollContext)
    const minValue = normalizeStatValue(info, baseMin + gainMin)
    const maxValue = normalizeStatValue(info, baseMax + gainMax)
    const minRating = getStatRatingForValue(info, minValue)
    const maxRating = getStatRatingForValue(info, maxValue)
    plannedMinRating += minRating
    plannedMaxRating += maxRating

    const status = info.DI <= 0 ? 'ignored' : hasValue ? 'upgrade' : 'new'
    const method = status === 'new'
      ? methods.find(option => option.value === lineEnchantMethods?.[index]) ?? methods[0]
      : null
    if (status === 'upgrade') fixedRating += maxRating
    const line = {
      index,
      stat,
      status,
      projectedValue: hasValue ? maxValue : null,
      range: status === 'ignored' ? 'Ignored' : formatRange(minValue, maxValue, stat),
      rollText: status === 'ignored' ? 'not rolled' : hasValue ? applied < futurePotentialMultiplier ? 'already rolled' : 'complete' : 'needs base roll',
      baseRange: !hasValue && rollContext ? formatRange(baseMin, baseMax, stat) : '',
      requiredValue: null,
      requiredRollPercent: null,
      maxRollPercent: hasValue && finalCap > 0 ? maxValue / finalCap * 100 : null,
      displayRollPercent: hasValue ? getMaxRollPercent(maxValue, finalCap, stat) : null,
      enchantMethod: method?.value ?? null,
      enchantMethodLabel: method?.label ?? '',
      successRate: method?.successRate ?? null,
      costsByTradeability: method?.costsByTradeability ?? getEmptyMaterialEstimate(0, variants),
      pendingStep: method ? pending.length + 1 : null,
      attemptChance: null,
      attemptChanceText: '',
      finishChance: null,
      finishChanceText: '',
    }
    lines.push(line)
    if (method) {
      // All gear in qualityOddsGearTypes has fixed upgrade gains. Only the
      // first roll is random. Keep the exact value step and DI throughout.
      const step = getStatStep(stat)
      pending.push({
        line, info, method, baseMax, step, maxRating,
        count: Math.round((baseMax - baseMin) / step) + 1,
        ratingStep: getStatRatingForValue(info, step),
      })
    }
  }

  const quality = rating => benchmarkDI > 0 ? rating / benchmarkDI * 100 : 0
  const qualityMin = quality(fixedRating)
  const plannedQualityMin = quality(plannedMinRating)
  const plannedQualityMax = quality(plannedMaxRating)
  const isAlreadyComplete = fixedRating >= targetRating - ratingTolerance
  const isTargetReachable = plannedMaxRating >= targetRating - ratingTolerance
  const targetState = isAlreadyComplete ? 'secured' : !pending.length ? 'no-rolls'
    : isTargetReachable ? 'active' : 'impossible'
  const qualityText = fixedRating > 0 ? formatQualityRange(qualityMin, qualityMin) : '—'
  const plannedQualityText = formatQualityRange(plannedQualityMin, plannedQualityMax)
  return {
    details: {
      ...details,
      targetState,
      isAlreadyComplete,
      isTargetReachable,
      qualityMin,
      qualityMax: qualityMin,
      qualityText,
      plannedQualityMin,
      plannedQualityMax,
      plannedQualityText,
      showProjectedQuality: qualityText !== plannedQualityText,
      futureRolls: pending.length,
      futureBaseLines: pending.length,
      upgradeRolls: 0,
      baseRollText: formatBaseRollSummary(pending.map(roll => roll.method), isAlreadyComplete),
      approximate: false,
      lines,
    },
    pending,
    targetGap: targetRating - fixedRating,
    lossBudget: plannedMaxRating - targetRating,
  }
}

// A perfect finish can equal the target up to floating-point summation error.
// This is far below the smallest real rating step.
const ratingTolerance = 1e-12

// Each roll is a uniform number of steps down from its maximum. Count the
// combinations that spend at most the allowed DI loss. The last line has a
// direct solution, so even two ranges with 48,001 values each are inexpensive.
function chanceWithinLoss(rolls, limit, details) {
  if (limit < -ratingTolerance) return 0
  const width = rolls.reduce((sum, roll) => sum + (roll.count - 1) * roll.ratingStep, 0)
  if (limit >= width - ratingTolerance) return 1

  // Count the shorter tail. A miss excludes equality, a hit includes it.
  const reverse = limit > width / 2
  const budget = reverse ? width - limit - ratingTolerance : limit + ratingTolerance
  const ranges = rolls.map(({ count, ratingStep }) => ({
    count,
    step: ratingStep,
    size: Math.min(count, Math.floor(budget / ratingStep) + 1),
  })).sort((a, b) => a.size - b.size || a.step - b.step)
  const combinations = ranges.reduce((product, range) => product * range.count, 1)
  const last = ranges.length - 1

  function countFits(index, remaining) {
    const { step, size } = ranges[index]
    const count = Math.min(size, Math.floor(remaining / step) + 1)
    if (index === last) return count
    let hits = 0
    for (let i = 0; i < count; i++) hits += countFits(index + 1, remaining - i * step)
    return hits
  }

  const iterations = ranges.slice(0, last).reduce((product, range) => product * range.size, 1)
  const exact = iterations <= 200_000
  if (!exact) details.approximate = true
  const fits = exact ? countFits(0, budget) : countBucketedFits(ranges, budget)
  const probability = clampProbability(fits / combinations)
  return reverse ? 1 - probability : probability
}

// For very large combinations, split each discrete roll between adjacent
// buckets in proportion to its position. Bucket only the relevant tail, so
// high targets retain precision and perfect rolls remain individually counted.
function countBucketedFits(ranges, budget) {
  const bins = 1024
  let outcomes = new Float64Array(bins + 1)
  outcomes[0] = 1
  for (const { step, size } of ranges.slice(0, -1)) {
    const weights = new Float64Array(bins + 1)
    for (let i = 0; i < size; i++) {
      const position = Math.min(bins, i * step / budget * bins)
      const lower = Math.floor(position)
      const fraction = position - lower
      weights[lower] += 1 - fraction
      if (fraction) weights[lower + 1] += fraction
    }
    const next = new Float64Array(bins + 1)
    for (let i = 0; i <= bins; i++) {
      if (!weights[i]) continue
      for (let j = 0; j <= bins - i; j++) next[i + j] += weights[i] * outcomes[j]
    }
    outcomes = next
  }
  const { size, step } = ranges.at(-1)
  let hits = 0
  for (let i = 0; i <= bins; i++) {
    hits += outcomes[i] * Math.min(size, Math.floor(budget * (1 - i / bins) / step) + 1)
  }
  return hits
}

// A prefix can stop because it reached the target, or because the rolls so
// far have lost more than a perfect finish could recover. These events depend
// only on the rolls. Enchant success and costs can be applied separately.
function prepareRollOutcomes({ pending, targetGap, lossBudget, details }) {
  let previousHit = details.isAlreadyComplete ? 1 : 0
  const prefix = []
  let maxRating = 0
  for (const roll of pending) {
    const reachable = chanceWithinLoss(prefix, lossBudget, details)
    prefix.push(roll)
    maxRating += roll.maxRating
    const hit = chanceWithinLoss(prefix, maxRating - targetGap, details)
    roll.line.attemptIfSurvived = clampProbability(reachable - previousHit)
    roll.line.finishIfSurvived = clampProbability(hit - previousHit)
    previousHit = hit
  }
  if (pending.length === 1 && details.targetState === 'active') {
    const { line, step, count, info, baseMax, ratingStep } = pending[0]
    const stepsDown = Math.min(count - 1, Math.floor((lossBudget + ratingTolerance) / ratingStep))
    line.requiredValue = normalizeStatValue(info, baseMax - stepsDown * step)
    line.requiredRollPercent = getMaxRollPercent(line.requiredValue, info.Value, line.stat)
  }
}

function priceRolls(details, override) {
  const variants = details.tradeability ? [details.tradeability] : allMaterialVariants
  const perStart = getEmptyMaterialEstimate(0, variants)
  const fullSequence = getEmptyMaterialEstimate(0, variants)
  let totalChance = details.isAlreadyComplete ? 1 : 0
  let destroyedChance = 0
  let survivalProduct = 1
  for (const line of details.lines) {
    if (line.status !== 'new') continue
    const successRate = override?.successRate ?? line.successRate
    const costs = override?.costsByTradeability ?? line.costsByTradeability
    const attemptChance = survivalProduct * line.attemptIfSurvived
    destroyedChance += attemptChance * (1 - successRate)
    survivalProduct *= successRate
    const finishChance = survivalProduct * line.finishIfSurvived
    totalChance += finishChance
    for (const key of variants) {
      const { ely, hammers } = costs[key]
      perStart[key].ely += attemptChance * ely
      perStart[key].hammers += attemptChance * hammers
      fullSequence[key].ely += ely
      fullSequence[key].hammers += hammers
    }
    if (!override) {
      Object.assign(line, {
        attemptChance,
        attemptChanceText: formatProbability(attemptChance),
        finishChance,
        finishChanceText: formatProbability(finishChance),
        targetChanceAfter: totalChance,
        targetChanceAfterText: formatProbability(totalChance),
        aliveBelowTargetChanceAfter: clampProbability(1 - destroyedChance - totalChance),
        cumulativeSurvivalChance: 1 - destroyedChance,
        cumulativeSurvivalChanceText: formatProbability(1 - destroyedChance),
      })
    }
  }
  totalChance = clampProbability(totalChance)
  destroyedChance = clampProbability(destroyedChance)
  const survivedMissChance = clampProbability(1 - totalChance - destroyedChance)
  const perTarget = getEmptyMaterialEstimate(null, variants)
  if (totalChance > 0) {
    for (const key of variants) {
      perTarget[key].ely = perStart[key].ely / totalChance
      perTarget[key].hammers = perStart[key].hammers / totalChance
    }
  }

  return {
    totalChance,
    totalChanceText: formatProbability(totalChance),
    survivedMissChance,
    survivedMissChanceText: formatProbability(survivedMissChance),
    destroyedChance,
    destroyedChanceText: formatProbability(destroyedChance),
    survivalChance: 1 - destroyedChance,
    survivalChanceText: formatProbability(1 - destroyedChance),
    expectedStarts: totalChance > 0 ? 1 / totalChance : null,
    expectedDestroyedItems: totalChance > 0 ? destroyedChance / totalChance : null,
    expectedKeptMisses: totalChance > 0 ? survivedMissChance / totalChance : null,
    startsForEvenChance: getStartsForConfidence(totalChance, 0.5),
    startsForHighConfidence: getStartsForConfidence(totalChance, 0.9),
    materials: { perStart, perTarget, fullSequence },
  }
}

export function calculateQualityOdds(input) {
  const plan = prepareQualityPlan(input)
  if (!plan.details) return plan
  prepareRollOutcomes(plan)
  return { ...plan.details, ...priceRolls(plan.details) }
}

// Reuse the roll probabilities for the current order. No distribution has
// to be rebuilt to compare all Normal, all Super and all Special attempts.
export function getQualityMethodComparisons(odds) {
  if (odds.targetState !== 'active') return []
  return odds.methods.map(method => ({
    method: method.value,
    label: method.label,
    ...priceRolls(odds, method),
  }))
}

export function findBestQualityOddsOrder(input) {
  const { pending, details, targetGap } = prepareQualityPlan(input)
  if (!pending) return { pendingOrder: [], totalChance: 0 }
  const initialOrder = pending.map(roll => roll.line.index)
  if (details.targetState !== 'active') {
    return { pendingOrder: initialOrder, totalChance: details.isAlreadyComplete ? 1 : 0 }
  }

  // All orders reaching the same subset have the same survival product and
  // conditional chance of success. Only the chance of stopping earlier varies.
  const subsetCount = 2 ** pending.length
  const hit = new Float64Array(subsetCount)
  const survival = new Float64Array(subsetCount)
  const best = Array(subsetCount)
  best[0] = { totalChance: 0, pendingOrder: [] }
  for (let mask = 1; mask < subsetCount; mask++) {
    const rolls = pending.filter((_, i) => mask & (1 << i))
    const max = rolls.reduce((sum, roll) => sum + roll.maxRating, 0)
    hit[mask] = chanceWithinLoss(rolls, max - targetGap, details)
    survival[mask] = rolls.reduce((product, roll) => product * roll.method.successRate, 1)
    for (let i = pending.length - 1; i >= 0; i--) {
      if (!(mask & (1 << i))) continue
      const previous = mask ^ (1 << i)
      const gain = survival[mask] * clampProbability(hit[mask] - hit[previous])
      const totalChance = best[previous].totalChance + gain
      if (!best[mask] || totalChance > best[mask].totalChance + Number.EPSILON) {
        best[mask] = {
          totalChance,
          pendingOrder: [...best[previous].pendingOrder, pending[i].line.index],
        }
      }
    }
  }
  return best.at(-1)
}

function clampProbability(probability) {
  return Math.min(Math.max(probability, 0), 1)
}

export function getStartsForConfidence(probability, confidence) {
  if (confidence <= 0) return 0
  if (probability <= 0) return null
  if (probability >= 1) return 1
  if (confidence >= 1) return null
  // Test the lower integer directly. A ratio such as 2.0000000000000004
  // must not turn a 51% goal at 30% per copy into three copies.
  const lower = Math.floor(Math.log1p(-confidence) / Math.log1p(-probability))
  return getChanceForCopies(probability, lower) >= confidence ? lower : lower + 1
}

export function getChanceForCopies(probability, count) {
  const copies = Math.floor(count)
  if (!(copies > 0) || !(probability > 0)) return 0
  if (probability >= 1) return 1
  return -Math.expm1(copies * Math.log1p(-probability))
}

// Roll fees apply on every copy. Level upgrades are paid only on the kept
// copy, and only for the lines rolled before the plan stopped.
export function getQualityUpgradeBudget({ gearType, optionType, odds, inputEnchantLevel, lineEnchantLevels }) {
  const profile = getEnchantProfile(gearType, optionType ?? odds.optionType)
  const base = getBaseEnchantLevel(gearType)
  const final = getProjectionEnchantLevel(gearType)
  const price = (line, level) => {
    const steps = final - level
    if (!profile) return { ...line, level, steps, cost: null }
    let ely = 0
    let hammers = 0
    for (let i = level - base; i < final - base; i++) {
      const fee = profile.upgrades[i]
      const cost = fee.overrides?.[line.stat] ?? fee
      ely += cost.ely
      hammers += cost.hammers
    }
    return { ...line, level, steps, cost: { ely, hammers } }
  }
  const entered = odds.lines
    .filter(line => line.status === 'upgrade')
    .map(line => price(line, lineEnchantLevels?.[line.index] ?? inputEnchantLevel))
    .sort((a, b) => a.index - b.index)
  const pending = odds.targetState === 'active'
    ? odds.lines.filter(line => line.status === 'new' && line.attemptChance > 0).map(line => price(line, base))
    : []
  const sum = lines => profile ? {
    hammers: lines.reduce((acc, line) => acc + line.cost.hammers, 0),
    ely: lines.reduce((acc, line) => acc + line.cost.ely, 0),
  } : null
  const enteredCost = sum(entered)
  const fullCost = sum([...entered, ...pending])
  // Condition the upgrade bill on hitting the target. A high roll can
  // finish the plan before every pending line is needed.
  let expectedCost = enteredCost
  if (profile && pending.length && odds.totalChance > 0) {
    expectedCost = { ely: 0, hammers: 0 }
    const prefix = { ...enteredCost }
    for (const { cost, finishChance } of pending) {
      const weight = finishChance / odds.totalChance
      for (const key of ['ely', 'hammers']) {
        prefix[key] += cost[key]
        expectedCost[key] += prefix[key] * weight
      }
    }
  }
  const rolls = odds.materials.perTarget[profile?.tradeability]
  const totalCost = expectedCost && rolls?.hammers != null ? {
    hammers: rolls.hammers + expectedCost.hammers,
    ely: rolls.ely + expectedCost.ely,
  } : null
  return { entered, pending, enteredCost, fullCost, expectedCost, totalCost }
}
