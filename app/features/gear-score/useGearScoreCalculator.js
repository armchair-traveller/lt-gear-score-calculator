import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter, useState } from '#app'
import gears, {
  getBaseEnchantLevel,
  getEnchantOptionTypes,
  getEnchantProfile,
  resolveRollContext,
  getFinalUpgrade,
  getGearCategories,
  getGearImageKey,
  isWeaponProfile,
  getGearPieceNames as getPieceNames,
  getGearSpreadsheetHref,
  getProjectionEnchantLevel as getCatalogEnchantLevel,
  normalizeInputEnchantLevel,
  supportsInputEnchantLevel as supportsCatalogEnchantLevel,
} from '@/utils/gear.js'
import tiers from '@/utils/tiers.js'
import {
  decimalStats,
  defaultOddsEnchantMethod,
  getOddsEnchantMethodOptions,
  repeatableStats,
  tierGuideRows,
  traitCatalog,
  recommendedOptionGuide,
} from '@/features/gear-score/data.js'
import {
  clamp,
  formatEnchantLevel,
  formatGainRangeWithPrecision,
  formatStatValue,
  getFirstPercent,
  getRollStatusClass,
  getTierClass,
} from '@/features/gear-score/helpers.js'
import { buildGearImageImportInputs, getImportLineLevels, getImportRollContext } from '@/features/gear-score/gear-image-import-inputs.js'
import {
  buildGearComparisonUrl,
  createGearComparisonPayload,
} from '@/features/gear-score/damage-comparison-interop.js'
import {
  calculateGearScore,
  createEmptyGearScoreResult,
  findBestQualityOddsOrder,
  getDefaultQualityTargetPercent,
  getFinalStatValue,
  getRollValueAtPercent,
  getGearQualityBenchmark,
  getSelectedStatMaxValue,
  getStatRatingForValue,
  getInputValue as getScoreInputValue,
  getStatStep as getScoreStatStep,
  hasRolledValue as hasScoreRolledValue,
  isStatValueOverMax,
  isValidRollValue,
} from '@/features/gear-score/score-calculation.js'
import {
  getQualityTargetKey,
  readStoredQualityTargets,
  writeStoredQualityTargets,
} from '@/features/gear-score/quality-target-storage.js'
import {
  encodeShareState,
  getShareParams,
  parseSharedLineLevels,
  parseSharedRollContext,
  parseShareState,
} from '@/features/gear-score/share-url.js'
import { useGearScoreSnapshot } from '@/features/gear-score/useGearScoreSnapshot.js'
import { isGearPlanSlot } from '@/features/gear-plan/data.js'
import { projectGearPlanEntry } from '@/features/gear-plan/plan-state.js'

export function useGearScoreCalculator() {
  const route = useRoute()
  const router = useRouter()
  const runtimeConfig = useRuntimeConfig()
  const gearPlanPersistence = useGearPlanPersistence()
  const upgradeHref = computed(() => router.resolve('/upgrade').href)
  const planHref = computed(() => router.resolve('/plan').href)
  const damageCalculatorHref = computed(() => String(runtimeConfig.public.damageCalculatorUrl))

  const gearType = ref('[sLv10] Weapons')
  const gearSpreadsheetHref = computed(() => getGearSpreadsheetHref(gearType.value))
  const pieceType = ref('Hybrid')
  const highlightedPiece = ref([gearType.value, pieceType.value])
  const inputValueMode = ref('value')
  const resultMode = ref('score')
  const inputEnchantLevel = ref('2')
  const lineEnchantLevels = ref(null)
  const lineUpgradeCounts = computed(() =>
    lineEnchantLevels.value?.map(level => level - getBaseEnchantLevel(gearType.value)),
  )
  const rollContext = ref(null)

  const statType = ref([])
  const statInput = ref(['', '', '', '', ''])
  const statPickerOpen = ref([])
  const qualityOddsOrder = ref([0, 1, 2, 3, 4])
  const qualityLineEnchantMethods = ref(Array(5).fill(defaultOddsEnchantMethod))
  const qualityTargets = ref(readStoredQualityTargets())
  const validStats = ref([])

  const imgUrls = import.meta.glob('../../assets/*.png', {
    import: 'default',
    eager: true,
  })

  const disclaimerOpen = ref(false)
  const invalidInputs = computed(() => statType.value.some((stat, index) =>
    !isValidRollValue(stat, statInput.value[index]) || isInputOverMax(index),
  ))
  const gearSheetOpen = ref(false)
  const clipboardTooltip = ref(false)
  const clipboardToolTipTimeout = ref(null)
  const gearPlanSaveSucceeded = ref(false)
  const gearPlanSaveTimeout = ref(null)

  const results = ref(createEmptyGearScoreResult())

  const gearCategories = computed(() => getGearCategories(gearType.value))
  const pieceOptions = computed(() => getPieceNames(gearType.value))
  const currentItem = computed(() => gears[gearType.value]?.[pieceType.value])
  const statOptions = computed(() => Object.keys(currentItem.value?.Stats ?? {}))
  const selectedImage = computed(() => getItemImage(pieceType.value, gearType.value))
  const selectedTierRows = computed(() => getTierRows(gearType.value, pieceType.value))
  const highlightedStats = computed(() => Object.keys(highlightedItem.value?.Stats ?? {}))
  const highlightedItem = computed(() => gears[highlightedPiece.value[0]]?.[highlightedPiece.value[1]])
  const highlightedTierRows = computed(() => getTierRows(highlightedPiece.value[0], highlightedPiece.value[1]))
  const selectedTraitRows = computed(() => getTraitMatches(validStats.value))
  const highlightedTraitRows = computed(() => getTraitMatches(highlightedStats.value))
  const currentRecommendations = computed(() => recommendedOptionGuide[gearType.value]?.[pieceType.value] ?? null)
  const currentInputEnchantLevelOptions = computed(() => getInputEnchantLevelOptions())
  const qualitySeries = computed(() => getEnchantOptionTypes(currentItem.value).map(optionType => ({
    optionType, profile: getEnchantProfile(gearType.value, optionType),
  })))
  const qualityContext = computed(() => resolveRollContext(currentItem.value, rollContext.value))
  const currentOddsEnchantMethodOptions = computed(() =>
    getOddsEnchantMethodOptions(gearType.value, getEnchantProfile(gearType.value, qualityContext.value?.optionType)),
  )
  const qualityTargetKey = computed(() => getQualityTargetKey(gearType.value, pieceType.value))
  const defaultQualityTargetPercent = computed(() => {
    const item = currentItem.value
    const tierEquivalence = item ? tiers[gearType.value]?.[item.Type] : null
    return getDefaultQualityTargetPercent({ tierEquivalence })
  })
  const qualityTargetPercent = computed(() =>
    qualityTargets.value[qualityTargetKey.value] ?? defaultQualityTargetPercent.value,
  )
  const totalProgress = computed(() => clamp(Number(results.value.percent), 0, 100))
  const potentialProgress = computed(() => clamp(getFirstPercent(results.value.potentialScore), 0, 100))
  const potentialGainText = computed(() => {
    if (resultMode.value === 'rating') {
      return formatGainRange(results.value.potentialDI, Number(results.value.DI))
    }

    return formatGainRange(results.value.potentialScore, Number(results.value.percent))
  })
  const supportsGearPlan = computed(() => isGearPlanSlot(gearType.value, pieceType.value))
  const canSaveToGearPlan = computed(() => {
    if (!supportsGearPlan.value || statType.value.length !== 5 || invalidInputs.value) {
      return false
    }

    const filledLineCount = statInput.value.filter((_, index) => hasRolledValue(index)).length
    const allInputsValid = statInput.value.every((value, index) => {
      const isBlank = value === '' || value === null || value === undefined || Number(value) === 0
      return isBlank || (
        currentItem.value?.Stats?.[statType.value[index]] &&
        hasRolledValue(index)
      )
    })

    return filledLineCount >= 3 && allInputsValid
  })
  const damageComparisonPayload = computed(() => createGearComparisonPayload({
    gearType: gearType.value,
    pieceType: pieceType.value,
    enchantLevel: supportsInputEnchantLevel() && !lineEnchantLevels.value ? getInputEnchantLevelNumber() : undefined,
    statTypes: statType.value,
    statInputs: statInput.value,
  }))
  const damageComparisonUnavailableReason = computed(() => {
    const hasSupportedChanges = Object.keys(
      damageComparisonPayload.value.candidates[0]?.changes ?? {},
    ).length > 0
    if (!hasSupportedChanges) {
      return 'Add a supported stat to compare'
    }

    return invalidInputs.value ? 'Fix invalid rolls to compare' : ''
  })
  const canCompareInDamageCalculator = computed(() => !damageComparisonUnavailableReason.value)
  const damageComparisonHref = computed(() => buildGearComparisonUrl(
    damageCalculatorHref.value,
    damageComparisonPayload.value,
  ))

  function getItemImage(piece, category) {
    return getAsset(getGearImageKey(category, piece))
  }

  function getAsset(name) {
    return imgUrls[`../../assets/${name}`] ?? ''
  }

  function getTierRows(category, piece) {
    const item = gears[category]?.[piece]
    if (!item) {
      return []
    }

    return Object.entries(tiers[category][item.Type]).map(([tier, values]) => ({
      tier,
      ...values,
    }))
  }

  function getTraitMatches(stats) {
    return traitCatalog.filter((trait) => trait.test(stats))
  }

  function canRepeatStat(stat) {
    return repeatableStats.includes(stat)
  }

  function isStatSelectedOnOtherLine(stat, index) {
    if (canRepeatStat(stat)) {
      return false
    }

    return statType.value.some((selectedStat, selectedIndex) => selectedIndex !== index && selectedStat === stat)
  }

  function getUniqueStatTypes(stats) {
    const usedStats = new Set()

    return stats.map((stat) => {
      if (canRepeatStat(stat)) {
        return stat
      }

      if (!usedStats.has(stat)) {
        usedStats.add(stat)
        return stat
      }

      const fallback = statOptions.value.find((option) => !usedStats.has(option))
      if (fallback) {
        usedStats.add(fallback)
        return fallback
      }

      return stat
    })
  }

  function setStatType(index, stat) {
    if (isStatSelectedOnOtherLine(stat, index)) {
      return
    }

    // Manually selecting a stat outside the imported set switches the odds
    // back to the whole gear category.
    if (rollContext.value?.optionType && !canRepeatStat(stat) && !currentItem.value.Stats[stat]?.BaseRolls?.[rollContext.value.optionType]) {
      rollContext.value = null
      resetOddsEnchantMethods()
    }
    statType.value[index] = stat
  }

  function selectStatType(index, stat) {
    setStatType(index, stat)
    statPickerOpen.value[index] = false
  }

  // Keep edits within this running app. A new tab or refresh starts fresh.
  const drafts = useState('enchant-drafts', () => ({}))
  const lastPiece = useState('last-enchant-piece', () => null)
  const cleared = ref(null)
  const draftFields = {
    statType, statInput, inputEnchantLevel, lineEnchantLevels, rollContext,
    qualityOddsOrder, qualityLineEnchantMethods, inputValueMode,
  }
  const draftKey = (category, piece) =>
    category + '/' + (isWeaponProfile(category, piece) ? 'Weapon' : piece)

  function readDraft() {
    return Object.fromEntries(Object.entries(draftFields).map(([name, field]) => {
      const value = field.value
      return [name, Array.isArray(value) ? value.slice() : value]
    }))
  }

  function restoreDraft(draft) {
    for (const [name, field] of Object.entries(draftFields)) {
      field.value = Array.isArray(draft[name]) ? draft[name].slice() : draft[name]
    }
  }

  function rememberPiece() {
    drafts.value[draftKey(gearType.value, pieceType.value)] = readDraft()
  }

  function hasDraft(category, piece) {
    const key = draftKey(category, piece)
    return key !== draftKey(gearType.value, pieceType.value)
      && Boolean(drafts.value[key]?.statInput.some(value => Number(value) > 0))
  }

  function setGear(category, piece) {
    const pieces = getPieceNames(category)
    if (!pieces.length) return
    if (!pieces.includes(piece)) piece = pieces[0]
    gearSheetOpen.value = false
    if (gearType.value === category && pieceType.value === piece) return
    rememberPiece()
    cleared.value = null
    gearType.value = category
    pieceType.value = piece
    highlightedPiece.value = [category, piece]
    const draft = drafts.value[draftKey(category, piece)]
    if (draft) {
      restoreDraft(draft)
    } else {
      changePiece()
      setInputEnchantLevel(inputEnchantLevel.value)
    }
  }

  function changePiece() {
    const options = statOptions.value
    statType.value = options.slice(0, 5)
    resetQualityOddsOrder()
    resetInputs()
  }

  function isDecimalStat(stat) {
    return decimalStats.includes(stat)
  }

  function getStatStep(stat) {
    return getScoreStatStep(stat)
  }

  function getInputValue(index) {
    return getScoreInputValue(statInput.value, index)
  }

  function hasRolledValue(index) {
    return hasScoreRolledValue(statInput.value, index)
  }

  function getPotentialMultiplier(item = gearType.value) {
    return getProjectionEnchantLevel(item) - getBaseEnchantLevel(item)
  }

  function supportsInputEnchantLevel(item = gearType.value) {
    return supportsCatalogEnchantLevel(item)
  }

  function getInputEnchantLevelOptions(item = gearType.value) {
    const base = getBaseEnchantLevel(item)
    const maxLevel = getProjectionEnchantLevel(item)
    return Array.from({ length: maxLevel - base + 1 }, (_, index) => {
      const level = base + index
      return {
        value: String(level),
        label: `Lv.${level}${level === base ? ' Base' : level === maxLevel ? ' Full' : ''}`,
      }
    })
  }

  function getInputEnchantLevelNumber(item = gearType.value) {
    return normalizeInputEnchantLevel(item, inputEnchantLevel.value)
  }

  function getInputEnchantLevelLabel(index) {
    return lineEnchantLevels.value?.[index]
      ? `Lv.${lineEnchantLevels.value[index]}`
      : formatEnchantLevel(getInputEnchantLevelNumber(), lineEnchantLevels.value)
  }

  function getInputEnchantUpgradeCount(item = gearType.value) {
    return getInputEnchantLevelNumber(item) - getBaseEnchantLevel(item)
  }

  function getRemainingPotentialMultiplier(item = gearType.value) {
    return Math.max(0, getPotentialMultiplier(item) - getInputEnchantUpgradeCount(item))
  }

  function getInputMaxValue(stat, index) {
    const statInfo = currentItem.value?.Stats?.[stat]
    if (!statInfo) {
      return null
    }

    return getFinalStatValue(statInfo, lineUpgradeCounts.value?.[index] ?? getInputEnchantUpgradeCount())
  }

  function getInputMaxValueText(stat, index) {
    const value = getInputMaxValue(stat, index)
    return value === null ? '-' : formatStatValue(value, stat)
  }

  function getProjectionEnchantLevel(item = gearType.value) {
    return getCatalogEnchantLevel(item)
  }

  function setInputEnchantLevel(value) {
    lineEnchantLevels.value = null
    inputEnchantLevel.value = String(normalizeInputEnchantLevel(gearType.value, value))
  }

  function getQualityOddsOrder() {
    const maxLines = statType.value.length
    const ordered = qualityOddsOrder.value.filter((index) => Number.isInteger(index) && index >= 0 && index < maxLines)

    for (let i = 0; i < maxLines; i++) {
      if (!ordered.includes(i)) {
        ordered.push(i)
      }
    }

    return ordered
  }

  function resetQualityOddsOrder() {
    qualityOddsOrder.value = statType.value.map((_, index) => index)
  }

  function setQualitySeries(optionType) {
    if (optionType === qualityContext.value?.optionType) return
    const choice = qualitySeries.value.find(choice => choice.optionType === optionType)
    if (!choice && optionType !== null) return
    const seededStats = (rollContext.value?.seededStats ?? [])
      .filter(stat => currentItem.value.Stats[stat]?.BaseRolls?.[optionType]?.seeded)
    rollContext.value = choice ? { optionType, seededStats } : null
    const available = currentOddsEnchantMethodOptions.value.map(method => method.value)
    qualityLineEnchantMethods.value = qualityLineEnchantMethods.value.map(method =>
      available.includes(method) ? method : available[0],
    )
  }

  function setQualitySeeded(stat, seeded) {
    const context = qualityContext.value
    if (!currentItem.value.Stats[stat]?.BaseRolls?.[context?.optionType]?.seeded) return
    const stats = new Set(context.seededStats)
    if (seeded) stats.add(stat)
    else stats.delete(stat)
    rollContext.value = { ...context, seededStats: [...stats] }
  }

  function resetOddsEnchantMethods() {
    setAllQualityLineEnchantMethods(currentOddsEnchantMethodOptions.value[0].value)
  }

  function setQualityLineEnchantMethod(lineIndex, method) {
    if (!Number.isInteger(lineIndex) || lineIndex < 0 || lineIndex >= statType.value.length) {
      return
    }

    const validMethods = currentOddsEnchantMethodOptions.value.map((option) => option.value)
    if (!validMethods.includes(method)) {
      return
    }

    qualityLineEnchantMethods.value[lineIndex] = method
  }

  function setAllQualityLineEnchantMethods(method) {
    const validMethods = currentOddsEnchantMethodOptions.value.map((option) => option.value)
    if (!validMethods.includes(method)) {
      return
    }

    qualityLineEnchantMethods.value = statType.value.map(() => method)
  }

  function movePendingQualityOddsLine(lineIndex, direction) {
    const pendingIndexes = results.value.qualityOdds.lines
      .filter((line) => line.status === 'new')
      .map((line) => line.index)
    const pendingPosition = pendingIndexes.indexOf(lineIndex)
    const nextPendingIndex = pendingIndexes[pendingPosition + direction]
    if (pendingPosition < 0 || nextPendingIndex === undefined) {
      return
    }

    const order = getQualityOddsOrder()
    const pending = new Set(pendingIndexes)
    pendingIndexes.splice(pendingPosition, 1)
    pendingIndexes.splice(pendingPosition + direction, 0, lineIndex)
    let position = 0
    qualityOddsOrder.value = order.map(index => pending.has(index) ? pendingIndexes[position++] : index)
    updateValues()
  }

  function optimizeQualityOddsOrder() {
    const currentOrder = getQualityOddsOrder()
    const pendingIndexes = results.value.qualityOdds.lines
      .filter((line) => line.status === 'new')
      .map((line) => line.index)
    if (pendingIndexes.length < 2) {
      return {
        changed: false,
        beforeChance: results.value.qualityOdds.totalChance,
        afterChance: results.value.qualityOdds.totalChance,
      }
    }

    const beforeChance = results.value.qualityOdds.totalChance
    const calculationInput = getCalculationInput(currentOrder)
    const optimized = findBestQualityOddsOrder({
      gearType: calculationInput.gearType,
      item: calculationInput.item,
      rollContext: calculationInput.rollContext,
      lineUpgradeCounts: calculationInput.lineUpgradeCounts,
      statTypes: calculationInput.statTypes,
      statInputs: calculationInput.statInputs,
      lineOrder: calculationInput.qualityOddsOrder,
      lineEnchantMethods: calculationInput.qualityLineEnchantMethods,
      qualityTargetPercent: calculationInput.qualityTargetPercent,
      remainingPotentialMultiplier: calculationInput.remainingPotentialMultiplier,
      futurePotentialMultiplier: calculationInput.futurePotentialMultiplier,
    })
    const bestChance = optimized.totalChance
    const pendingIndexSet = new Set(pendingIndexes)
    let optimizedPosition = 0
    const bestOrder = currentOrder.map((lineIndex) =>
      pendingIndexSet.has(lineIndex)
        ? optimized.pendingOrder[optimizedPosition++]
        : lineIndex,
    )

    const changed = bestChance > beforeChance + Number.EPSILON
      && bestOrder.some((lineIndex, index) => lineIndex !== currentOrder[index])
    if (changed) {
      qualityOddsOrder.value = bestOrder
      updateValues()
    }

    return {
      changed,
      beforeChance,
      afterChance: bestChance,
    }
  }

  function setQualityTargetPercent(value) {
    if (value === null || value === undefined || String(value).trim() === '') {
      return false
    }

    const raw = Number(value)
    if (!Number.isFinite(raw) || raw < 0 || raw > 100) {
      return false
    }
    const target = Number(raw.toFixed(2))

    if (target.toFixed(2) === defaultQualityTargetPercent.value.toFixed(2)) {
      resetQualityTarget()
      return true
    }

    qualityTargets.value = writeStoredQualityTargets({
      ...qualityTargets.value,
      [qualityTargetKey.value]: target,
    })
    return true
  }

  function resetQualityTarget() {
    const nextTargets = { ...qualityTargets.value }
    delete nextTargets[qualityTargetKey.value]
    qualityTargets.value = writeStoredQualityTargets(nextTargets)
  }

  function getCalculationInput(qualityOrder = getQualityOddsOrder()) {
    const item = currentItem.value
    if (!item) {
      return null
    }

    const remainingPotentialMultiplier = getRemainingPotentialMultiplier()
    const futurePotentialMultiplier = getPotentialMultiplier()
    const tierEquivalence = tiers[gearType.value][item.Type]

    return {
      gearType: gearType.value,
      item,
      rollContext: qualityContext.value,
      lineUpgradeCounts: lineUpgradeCounts.value,
      tierEquivalence,
      statTypes: statType.value,
      statInputs: statInput.value,
      qualityOddsOrder: qualityOrder,
      qualityLineEnchantMethods: qualityLineEnchantMethods.value,
      qualityTargetPercent: qualityTargetPercent.value,
      remainingPotentialMultiplier,
      futurePotentialMultiplier,
    }
  }

  function updateValues() {
    const calculationInput = getCalculationInput()
    if (!calculationInput) {
      return
    }

    const calculated = calculateGearScore(calculationInput)
    results.value = calculated.result
    validStats.value = calculated.validStats
  }

  function setInputValueMode(value) {
    if (['value', 'percent'].includes(value)) {
      inputValueMode.value = value
    }
  }

  function setResultMode(value) {
    if (['score', 'rating'].includes(value)) {
      resultMode.value = value
    }
  }

  function fillExample() {
    // Approximate 90% rolls using the current item, level and stat increments.
    statInput.value = statType.value.map((stat, index) =>
      getRollValueAtPercent(90, getInputMaxValue(stat, index), getStatStep(stat)),
    )
  }

  function resetInputs() {
    rollContext.value = null
    resetOddsEnchantMethods()
    lineEnchantLevels.value = null
    for (let i = 0; i < 5; i++) {
      statInput.value[i] = ''
    }
  }

  function clearStatInputs() {
    const previous = readDraft()
    resetInputs()
    cleared.value = previous
  }

  function undoClear() {
    if (!cleared.value) return
    restoreDraft(cleared.value)
    cleared.value = null
  }

  function applyGearImageImport(importResult) {
    if (!importResult) {
      return
    }

    const nextGear = gears[importResult.gearType]?.[importResult.pieceType]
      ? importResult.gearType
      : gearType.value
    const nextPiece = gears[nextGear]?.[importResult.pieceType]
      ? importResult.pieceType
      : pieceType.value
    const item = gears[nextGear]?.[nextPiece]
    if (!item) {
      return
    }

    rememberPiece()
    cleared.value = null
    gearType.value = nextGear
    pieceType.value = nextPiece
    highlightedPiece.value = [nextGear, nextPiece]

    const {
      statTypes: nextStatType,
      statInputs: nextStatInput,
    } = buildGearImageImportInputs(importResult.lines, item)

    statType.value = nextStatType
    statInput.value = nextStatInput
    inputValueMode.value = 'value'
    rollContext.value = getImportRollContext(importResult)
    resetQualityOddsOrder()
    resetOddsEnchantMethods()
    const levels = getImportLineLevels(importResult)
    setInputEnchantLevel(levels ? Math.max(...levels) : importResult.inputEnchantLevel)
    lineEnchantLevels.value = levels
  }

  function saveCurrentGearToPlan() {
    if (!canSaveToGearPlan.value) {
      return
    }

    const entry = projectGearPlanEntry({
      gearType: gearType.value,
      pieceType: pieceType.value,
      statType: statType.value,
      statInput: statInput.value,
      currentUpgradeCount: getInputEnchantUpgradeCount(),
      lineUpgradeCounts: lineUpgradeCounts.value,
    })
    if (!entry || !gearPlanPersistence.saveEntry(entry)) {
      return
    }

    clearTimeout(gearPlanSaveTimeout.value)
    gearPlanSaveSucceeded.value = true
    gearPlanSaveTimeout.value = setTimeout(() => {
      gearPlanSaveSucceeded.value = false
    }, 1800)
  }

  function getMaxRating() {
    return getGearQualityBenchmark(currentItem.value, getInputEnchantUpgradeCount(), [], lineUpgradeCounts.value)
  }

  function getSelectedRating() {
    const upgrades = getInputEnchantUpgradeCount()
    return statType.value.reduce((rating, stat, index) => {
      const info = currentItem.value?.Stats?.[stat]
      const applied = lineUpgradeCounts.value?.[index] ?? upgrades
      return rating + getStatRatingForValue(info, getSelectedStatMaxValue(info, index, applied))
    }, 0)
  }

  async function generateURL() {
    const resString = encodeShareState({
      gearType: gearType.value,
      pieceType: pieceType.value,
      statType: statType.value,
      statInput: statInput.value,
    })
    const enchantLevel = getInputEnchantLevelNumber()
    const params = getShareParams({
      itemString: resString,
      rollContext: qualityContext.value,
      statTypes: statType.value,
      enchantLevel,
      lineEnchantLevels: lineEnchantLevels.value,
      includeEnchantLevel: enchantLevel > getBaseEnchantLevel(gearType.value),
    })

    try {
      await navigator.clipboard.writeText(getAbsoluteHref({
        path: route.path,
        query: Object.fromEntries(params.entries()),
      }))
      toggleClipboardTooltip()
      return resString
    }
    catch (error) {
      console.error(error)
      return ''
    }
  }

  function readURL(pars) {
    try {
      const { gearName, pieceName, statNames, statValues } = parseShareState(pars)

      gearType.value = gearName
      pieceType.value = pieceName
      highlightedPiece.value = [gearName, pieceName]
      statType.value = getUniqueStatTypes(statNames.slice())
      statInput.value = statValues.slice()
      rollContext.value = parseSharedRollContext(
        getQueryValue(route.query.op), getQueryValue(route.query.seed), currentItem.value, statType.value,
      )
      resetQualityOddsOrder()
      resetOddsEnchantMethods()
    }
    catch (error) {
      console.error(error)
    }
  }

  function acceptDisclaimer() {
    disclaimerOpen.value = false
  }

  function toggleClipboardTooltip() {
    clearTimeout(clipboardToolTipTimeout.value)
    clipboardTooltip.value = true

    clipboardToolTipTimeout.value = setTimeout(() => {
      clipboardTooltip.value = false
    }, 2000)
  }

  function formatGainRange(text, baseValue) {
    return formatGainRangeWithPrecision(text, baseValue, resultMode.value === 'rating' ? 2 : 0)
  }

  function getPotentialValueRange(index) {
    const row = results.value.individual[index]
    if (!row.potentialMin && !row.potentialMax) {
      return '-'
    }

    return row.potentialMin === row.potentialMax
      ? row.potentialMin
      : `${row.potentialMin} ~ ${row.potentialMax}`
  }

  function getLineScoreText(index) {
    const row = results.value.individual[index]
    return resultMode.value === 'rating' ? `${row.DI}%` : `${row.percent}%`
  }

  function isInputOverMax(index) {
    const stat = statType.value[index]
    const statInfo = currentItem.value?.Stats?.[stat]
    const maxValue = getInputMaxValue(stat, index)
    return maxValue !== null && hasRolledValue(index) && isStatValueOverMax(statInfo, getInputValue(index), maxValue)
  }

  function getLineMaxRatingText(index) {
    const stat = statType.value[index]
    const maxRating = getStatRatingForValue(currentItem.value?.Stats?.[stat], getInputMaxValue(stat, index))
    return Number.isFinite(maxRating) ? `${maxRating.toFixed(2)}%` : '0.00%'
  }

  function getLineMaxSummaryText(index) {
    const level = lineEnchantLevels.value ? `${getInputEnchantLevelLabel(index)} · ` : ''
    return `${level}Max ${getInputMaxValueText(statType.value[index], index)} · ${getLineMaxRatingText(index)}`
  }

  function getPotentialLineText(index) {
    const row = results.value.individual[index]
    if (resultMode.value === 'rating') {
      return row.potentialDIMin === row.potentialDIMax
        ? `${row.potentialDIMin}%`
        : `${row.potentialDIMin}% ~ ${row.potentialDIMax}%`
    }

    return row.potentialMinPerc === row.potentialMaxPerc
      ? `${row.potentialMinPerc}%`
      : `${row.potentialMinPerc}% ~ ${row.potentialMaxPerc}%`
  }

  function getPotentialLineTier(index) {
    const row = results.value.individual[index]
    return row.potentialTierMin === row.potentialTierMax
      ? row.potentialTierMin
      : `${row.potentialTierMin} ~ ${row.potentialTierMax}`
  }

  function getAbsoluteHref(to) {
    return new URL(router.resolve(to).href, window.location.origin).toString()
  }

  function getQueryValue(value) {
    return Array.isArray(value) ? value[0] : value
  }

  const {
    snapshotOpen,
    snapshotImageUrl,
    snapshotIsGenerating,
    snapshotError,
    snapshotCopySucceeded,
    snapshotDownloadSucceeded,
    snapshotShareSucceeded,
    snapshotCanShare,
    snapshotCanCopy,
    snapshotExportAction,
    hasSnapshotProjection,
    openSnapshot,
    refreshSnapshot,
    copySnapshot,
    downloadSnapshot,
    shareSnapshot,
  } = useGearScoreSnapshot({
    gearType,
    pieceType,
    lineEnchantLevels,
    selectedImage,
    statType,
    resultMode,
    results,
    getFinalUpgrade,
    getInputEnchantLevelNumber,
    getInputEnchantLevelLabel,
    getProjectionEnchantLevel,
    hasRolledValue,
    getInputValue,
    formatStatValue,
    getPotentialValueRange,
    getPotentialLineText,
    isInputOverMax,
    updateValues,
  })

  changePiece()

  const sharedItem = getQueryValue(route.query.it)
  if (sharedItem) {
    readURL(sharedItem)
    const sharedEnchantLevel = getQueryValue(route.query.el)
    if (sharedEnchantLevel && supportsInputEnchantLevel()) {
      setInputEnchantLevel(sharedEnchantLevel)
      lineEnchantLevels.value = parseSharedLineLevels(
        getQueryValue(route.query.els), gearType.value, getInputEnchantLevelNumber(),
      )
    }
  } else if (lastPiece.value) {
    const [category, piece] = lastPiece.value
    gearType.value = category
    pieceType.value = piece
    highlightedPiece.value = [category, piece]
    restoreDraft(drafts.value[draftKey(category, piece)])
  }

  updateValues()

  onBeforeUnmount(() => {
    rememberPiece()
    lastPiece.value = [gearType.value, pieceType.value]
    clearTimeout(gearPlanSaveTimeout.value)
    clearTimeout(clipboardToolTipTimeout.value)
  })

  watch([statInput, statType, inputEnchantLevel, lineEnchantLevels, rollContext], () => {
    cleared.value = null
    gearPlanSaveSucceeded.value = false
  }, { deep: true, flush: 'sync' })

  watch([statType, statInput, inputEnchantLevel, lineEnchantLevels, rollContext, qualityLineEnchantMethods, qualityTargetPercent], () => {
    updateValues()
  }, { deep: true })

  return {
    gears,
    upgradeHref,
    planHref,
    damageCalculatorHref,
    damageComparisonHref,
    canCompareInDamageCalculator,
    damageComparisonUnavailableReason,
    gearSpreadsheetHref,
    gearType,
    pieceType,
    highlightedPiece,
    inputValueMode,
    resultMode,
    inputEnchantLevel,
    lineEnchantLevels,
    statType,
    statInput,
    statPickerOpen,
    disclaimerOpen,
    invalidInputs,
    gearSheetOpen,
    clipboardTooltip,
    gearPlanSaveSucceeded,
    snapshotOpen,
    snapshotImageUrl,
    snapshotIsGenerating,
    snapshotError,
    snapshotCopySucceeded,
    snapshotDownloadSucceeded,
    snapshotShareSucceeded,
    snapshotCanShare,
    snapshotCanCopy,
    snapshotExportAction,
    hasSnapshotProjection,
    results,
    tierGuideRows,
    gearCategories,
    pieceOptions,
    currentItem,
    statOptions,
    selectedImage,
    selectedTierRows,
    highlightedStats,
    highlightedItem,
    highlightedTierRows,
    selectedTraitRows,
    highlightedTraitRows,
    currentRecommendations,
    currentInputEnchantLevelOptions,
    currentOddsEnchantMethodOptions,
    qualityContext,
    qualitySeries,
    setQualitySeries,
    setQualitySeeded,
    defaultQualityTargetPercent,
    qualityTargetPercent,
    totalProgress,
    potentialProgress,
    potentialGainText,
    supportsGearPlan,
    canSaveToGearPlan,
    getPieceNames,
    getItemImage,
    getAsset,
    isStatSelectedOnOtherLine,
    selectStatType,
    setGear,
    hasDraft,
    getStatStep,
    hasRolledValue,
    supportsInputEnchantLevel,
    getInputMaxValue,
    getInputMaxValueText,
    getInputEnchantLevelNumber,
    getInputEnchantLevelLabel,
    getProjectionEnchantLevel,
    setInputEnchantLevel,
    setInputValueMode,
    setResultMode,
    setQualityLineEnchantMethod,
    setAllQualityLineEnchantMethods,
    movePendingQualityOddsLine,
    optimizeQualityOddsOrder,
    setQualityTargetPercent,
    clearStatInputs,
    canUndoClear: computed(() => Boolean(cleared.value)),
    undoClear,
    fillExample,
    applyGearImageImport,
    getFinalUpgrade,
    saveCurrentGearToPlan,
    getSelectedRating,
    getMaxRating,
    generateURL,
    acceptDisclaimer,
    clamp,
    formatGainRangeWithPrecision,
    openSnapshot,
    refreshSnapshot,
    copySnapshot,
    downloadSnapshot,
    shareSnapshot,
    getLineScoreText,
    isInputOverMax,
    getLineMaxSummaryText,
    getPotentialLineText,
    getPotentialLineTier,
    getTierClass,
    getRollStatusClass,
  }
}
