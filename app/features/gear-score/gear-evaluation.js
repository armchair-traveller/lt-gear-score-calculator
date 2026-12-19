import gears, {
  getBaseEnchantLevel,
  getFinalUpgrade,
  getGearCategories,
  getGearImageKey,
  getGearPieceNames,
  getProjectionEnchantLevel,
  normalizeInputEnchantLevel,
  supportsInputEnchantLevel,
  titleOnlyGearCategories,
} from '../../utils/gear.js'
import tiers from '../../utils/tiers.js'
import {
  defaultOddsEnchantMethod,
  repeatableStats,
} from './data.js'
import { formatEnchantLevel, formatStatValue } from './helpers.js'
import { buildGearImageImportInputs, getImportLineLevels, getImportRollContext } from './gear-image-import-inputs.js'
import {
  calculateGearScore,
  getDefaultQualityTargetPercent,
  getFinalStatValue,
  isStatValueOverMax,
} from './score-calculation.js'
import { encodeShareState, getShareParams } from './share-url.js'

const maximumGearLines = 5

export class GearEvaluationError extends Error {
  constructor(code, message, options = {}) {
    super(message, options)
    this.name = 'GearEvaluationError'
    this.code = code
    this.statusCode = options.statusCode || 422
    this.details = options.details || null
  }
}

export function evaluateImportedGear(importResult, { calculatorPath = '/' } = {}) {
  const equipment = requireResolvedEquipment(importResult)
  const gearType = importResult.gearType
  const pieceType = importResult.pieceType
  const item = gears[gearType]?.[pieceType]
  const tierEquivalence = item ? tiers[gearType]?.[item.Type] : null
  const missingTitle = titleOnlyGearCategories.includes(gearType) && (equipment.source !== 'image' || !importResult.itemName)
  if (!item || !tierEquivalence || missingTitle) {
    throw new GearEvaluationError(
      'equipment_unsupported',
      'That equipment is not supported by the gear-score calculator.',
      {
        details: {
          gearType,
          pieceType,
        },
      },
    )
  }

  const activeLines = getActiveImportLines(importResult.lines)
  validateImportLines(activeLines, item)
  const lineEnchantLevels = getImportLineLevels(importResult)
  const inputEnchantLevel = lineEnchantLevels
    ? Math.max(...lineEnchantLevels)
    : normalizeInputEnchantLevel(gearType, importResult.inputEnchantLevel)
  const baseLevel = getBaseEnchantLevel(gearType)
  const inputUpgradeCount = inputEnchantLevel - baseLevel
  const lineUpgradeCounts = lineEnchantLevels?.map(level => level - baseLevel)
  validateImportValues(activeLines, item, line => (
    lineUpgradeCounts && line.level >= baseLevel
      ? normalizeInputEnchantLevel(gearType, line.level) - baseLevel
      : inputUpgradeCount
  ))

  const { statTypes, statInputs } = buildGearImageImportInputs(importResult.lines, item)
  const rollContext = getImportRollContext(importResult)
  const futurePotentialMultiplier = getProjectionEnchantLevel(gearType) - baseLevel
  const remainingPotentialMultiplier = futurePotentialMultiplier - inputUpgradeCount
  const qualityTargetPercent = getDefaultQualityTargetPercent({ tierEquivalence })
  const { result, validStats } = calculateGearScore({
    gearType,
    item,
    rollContext,
    lineUpgradeCounts,
    tierEquivalence,
    statTypes,
    statInputs,
    qualityOddsOrder: [0, 1, 2, 3, 4],
    qualityLineEnchantMethods: Array(maximumGearLines).fill(defaultOddsEnchantMethod),
    qualityTargetPercent,
    remainingPotentialMultiplier,
    futurePotentialMultiplier,
  })
  const projection = getProjectionSummary({
    gearType,
    inputEnchantLevel,
    lineEnchantLevels,
    result,
  })
  const snapshotPayload = buildEvaluationSnapshotPayload({
    gearType,
    pieceType,
    inputEnchantLevel,
    lineEnchantLevels,
    statTypes,
    statInputs,
    result,
    projection,
  })
  const itemString = encodeShareState({
    gearType,
    pieceType,
    statType: statTypes,
    statInput: statInputs,
  })
  const shareParams = getShareParams({
    itemString,
    statTypes,
    rollContext,
    enchantLevel: inputEnchantLevel,
    lineEnchantLevels,
    includeEnchantLevel: inputUpgradeCount > 0,
  })
  const shareQuery = shareParams.toString()
  const normalizedCalculatorPath = normalizeCalculatorPath(calculatorPath)

  return {
    gearType,
    pieceType,
    equipment,
    itemType: item.Type,
    inputEnchantLevel,
    lineEnchantLevels,
    statTypes,
    statInputs,
    lines: activeLines,
    result,
    validStats,
    summary: {
      score: Number(result.percent),
      tier: result.tier,
      rating: Number(result.DI),
      scoreText: `${result.percent}%`,
      ratingText: `${result.DI}%`,
    },
    projection,
    snapshotPayload,
    shareQuery,
    sharePath: `${normalizedCalculatorPath}?${shareQuery}`,
  }
}

export function getSupportedEquipmentOptions() {
  return getGearCategories().flatMap(gearType => {
    return getGearPieceNames(gearType)
      .map((pieceType) => ({
        gearType,
        pieceType,
        value: `${gearType}::${pieceType}`,
        label: `${gearType} · ${pieceType}`,
      }))
  })
}

export function parseEquipmentOption(value) {
  const [gearType = '', pieceType = ''] = String(value || '').split('::')
  return getGearPieceNames(gearType).includes(pieceType) && !titleOnlyGearCategories.includes(gearType)
    ? { gearType, pieceType }
    : null
}

export { getFinalUpgrade, getProjectionEnchantLevel, supportsInputEnchantLevel }

function requireResolvedEquipment(importResult) {
  const equipment = importResult?.equipment
  if (
    equipment?.status !== 'resolved'
    || !['image', 'hint'].includes(equipment?.source)
  ) {
    throw new GearEvaluationError(
      'equipment_unresolved',
      'The equipment type is not clear. Retake the screenshot with the item title visible or choose an equipment hint.',
      {
        details: {
          reason: equipment?.reason || 'Missing equipment identity provenance',
        },
      },
    )
  }

  return equipment
}

function getActiveImportLines(lines) {
  if (!Array.isArray(lines)) {
    return []
  }

  return lines.filter((line) => !line?.ignored)
}

function validateImportLines(lines, item) {
  if (!lines.length) {
    throw new GearEvaluationError(
      'lines_missing',
      'No gear enchant lines were found in the screenshot.',
    )
  }

  if (lines.length > maximumGearLines) {
    throw new GearEvaluationError(
      'lines_too_many',
      'The screenshot contains more than five active enchant lines.',
      {
        details: {
          lineCount: lines.length,
        },
      },
    )
  }

  const reviewLines = lines
    .map((line, index) => ({ line, index }))
    .filter(({ line }) =>
      !['matched', 'other'].includes(line?.status)
      || !item.Stats?.[line?.stat]
      || !Number.isFinite(Number(line?.value))
      || Number(line?.value) <= 0,
    )
  if (reviewLines.length) {
    throw new GearEvaluationError(
      'lines_need_review',
      'One or more enchant lines could not be read confidently. Retake a tighter, sharper crop.',
      {
        details: {
          lines: reviewLines.map(({ line, index }) => ({
            index,
            id: line?.id || '',
            reason: line?.reason || 'Unreadable enchant line',
          })),
        },
      },
    )
  }

  const seenStats = new Set()
  const duplicateStats = new Set()
  lines.forEach((line) => {
    if (!repeatableStats.includes(line.stat) && seenStats.has(line.stat)) {
      duplicateStats.add(line.stat)
    }
    seenStats.add(line.stat)
  })
  if (duplicateStats.size) {
    throw new GearEvaluationError(
      'stats_duplicated',
      'The screenshot contains duplicate offensive stat lines. Verify the crop and try again.',
      {
        details: {
          stats: Array.from(duplicateStats),
        },
      },
    )
  }
}

function validateImportValues(lines, item, getUpgradeCount) {
  const invalidLines = lines
    .map((line, index) => {
      const statInfo = item.Stats[line.stat]
      const value = Number(line.value)
      const maxValue = getFinalStatValue(statInfo, getUpgradeCount(line))
      return isStatValueOverMax(statInfo, value, maxValue)
        ? {
            index,
            stat: line.stat,
            value,
            maxValue,
          }
        : null
    })
    .filter(Boolean)

  if (invalidLines.length) {
    throw new GearEvaluationError(
      'values_out_of_range',
      'One or more enchant values exceed the maximum for the detected enchant level.',
      {
        details: {
          lines: invalidLines,
        },
      },
    )
  }
}

function getProjectionSummary({ gearType, inputEnchantLevel, lineEnchantLevels, result }) {
  const finalUpgrade = getFinalUpgrade(gearType)
  const finalEnchantLevel = getProjectionEnchantLevel(gearType)
  const available = Boolean(lineEnchantLevels) || inputEnchantLevel < finalEnchantLevel

  return {
    available,
    finalUpgrade,
    currentEnchantLevel: inputEnchantLevel,
    finalEnchantLevel,
    score: available ? result.potentialScore : `${result.percent}%`,
    rating: available ? result.potentialDI : `${result.DI}%`,
    tier: available ? result.potentialTier : result.tier,
  }
}

function buildEvaluationSnapshotPayload({
  gearType,
  pieceType,
  inputEnchantLevel,
  lineEnchantLevels,
  statTypes,
  statInputs,
  result,
  projection,
}) {
  const currentLevelLabel = getFinalUpgrade(gearType)
    ? formatEnchantLevel(inputEnchantLevel, lineEnchantLevels)
    : 'Current'
  const lines = statTypes.flatMap((stat, index) => {
    const inputValue = Number(statInputs[index])
    if (!Number.isFinite(inputValue) || inputValue <= 0) {
      return []
    }

    const row = result.individual[index]
    const line = {
      stat: lineEnchantLevels ? `Lv.${lineEnchantLevels[index]} ${stat}` : stat,
      value: formatStatValue(inputValue, stat),
      currentMetric: `${row.percent}%`,
    }
    if (projection.available) {
      line.projectedValue = formatPotentialValueRange(row)
      line.projectedMetric = formatPotentialLineMetric(row)
    }

    return [line]
  })

  return {
    itemName: gearType.toLowerCase().includes(pieceType.toLowerCase())
      ? gearType
      : `${gearType} · ${pieceType}`,
    itemImage: '',
    itemImageKey: getGearImageKey(gearType, pieceType),
    metricMode: 'score',
    current: {
      value: `${result.percent}%`,
      tier: result.tier,
      levelLabel: currentLevelLabel,
    },
    projected: projection.available
      ? {
          value: result.potentialScore,
          tier: result.potentialTier,
          levelLabel: `Lv.${projection.finalEnchantLevel} ${projection.finalUpgrade}`,
        }
      : null,
    lines,
  }
}

function formatPotentialValueRange(row) {
  if (!row.potentialMin && !row.potentialMax) {
    return '-'
  }

  return row.potentialMin === row.potentialMax
    ? row.potentialMin
    : `${row.potentialMin} ~ ${row.potentialMax}`
}

function formatPotentialLineMetric(row) {
  return row.potentialMinPerc === row.potentialMaxPerc
    ? `${row.potentialMinPerc}%`
    : `${row.potentialMinPerc}% ~ ${row.potentialMaxPerc}%`
}

function normalizeCalculatorPath(path) {
  const normalized = String(path || '/').replace(/\/+$/, '')
  return normalized || '/'
}
