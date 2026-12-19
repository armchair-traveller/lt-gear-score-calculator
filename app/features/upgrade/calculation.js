import { getMaterial } from './materials.js'

export function parseMaterialCount(value) {
  const normalized = String(value ?? '').trim().replaceAll(',', '')
  if (!normalized) {
    return 0
  }

  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? parsed : 0
}

export function parseFeeToMillions(value) {
  const text = String(value ?? '').trim()
  if (!text || text === '-') {
    return 0
  }

  const match = text.match(/([\d.]+)\s*([KMBT]?)/i)
  if (!match) {
    return 0
  }

  const amount = Number(match[1])
  const unit = match[2].toUpperCase()
  if (!Number.isFinite(amount)) {
    return 0
  }

  const multipliers = {
    K: 0.001,
    M: 1,
    B: 1000,
    T: 1000000,
  }

  return amount * (multipliers[unit] ?? 1)
}

export function clampInteger(value, min, max) {
  const parsed = Number(String(value ?? '').trim().replaceAll(',', ''))
  if (!Number.isFinite(parsed)) {
    return min
  }

  return Math.min(Math.max(Math.trunc(parsed), min), max)
}

export function normalizeUpgradeTargetLevel(value, currentLevel, maxLevel) {
  const normalizedCurrent = clampInteger(
    currentLevel,
    0,
    Math.max(0, maxLevel - 1),
  )

  return clampInteger(value, normalizedCurrent + 1, maxLevel)
}

export function getAvailableUpgradeItems(entries) {
  return entries.filter(item => !item.disabled && item.rows?.length)
}

export function getAscensionRequirement(item, quantity = 1) {
  if (item?.stoneIndex == null) return null
  const name = item.materials[item.stoneIndex]
  const perItem = item.rows[0].amounts[item.stoneIndex]
  return { name, perItem, total: perItem * clampInteger(quantity, 1, 999) }
}

// An older shared URL carries only the first stock count. Extra resources
// cannot be assumed to be in the player's inventory.
export function readUpgradeStock(item, owned, stock) {
  const values = stock == null ? [owned] : String(stock).split('.')
  return item.materials.map((_, i) => String(clampInteger(values[i], 0, Number.MAX_SAFE_INTEGER)))
}

export function getUpgradeCatalogGroups(entries) {
  const confirmed = getAvailableUpgradeItems(entries)
  const quarterGroups = new Map()

  for (const item of confirmed) {
    const quarter = item.summary?.quarter || 'Other'
    if (!quarterGroups.has(quarter)) {
      quarterGroups.set(quarter, [])
    }
    quarterGroups.get(quarter).push(item)
  }

  const groups = [...quarterGroups.entries()]
    .sort(([left], [right]) => getQuarterOrder(right) - getQuarterOrder(left))
    .map(([label, items]) => ({
      label,
      items: items.sort((left, right) =>
        (left.catalogOrder ?? Number.MAX_SAFE_INTEGER) - (right.catalogOrder ?? Number.MAX_SAFE_INTEGER)
        || left.name.localeCompare(right.name),
      ),
    }))

  const unconfirmed = entries.filter(item => item.disabled || !item.rows?.length)
  if (unconfirmed.length) {
    groups.push({
      label: 'Unconfirmed',
      items: unconfirmed,
    })
  }

  return groups
}

export function calculateUpgradePlan({
  item,
  finish,
  currentLevel = 0,
  targetLevel,
  quantity = 1,
  ownedMaterials = 0,
  inventory,
} = {}) {
  if (finish && !item?.finishes?.includes(finish.value)) {
    throw new RangeError('This item cannot use the selected final recipe.')
  }
  const rows = finish ? [...item.rows, finish.rows[0]] : item?.rows ?? []
  const maxLevel = rows.length

  if (!maxLevel) {
    return createEmptyUpgradePlan()
  }

  const normalizedCurrent = clampInteger(currentLevel, 0, Math.max(0, maxLevel - 1))
  const normalizedTarget = normalizeUpgradeTargetLevel(
    finish ? maxLevel : targetLevel ?? maxLevel,
    normalizedCurrent,
    maxLevel,
  )
  const normalizedQuantity = clampInteger(quantity, 1, 999)
  const names = finish?.materials ?? item.materials ?? ['Primary material']
  const stock = inventory ?? [ownedMaterials]
  const supplies = names.map((name, i) => ({
    name,
    owned: clampInteger(stock[i], 0, Number.MAX_SAFE_INTEGER),
    needed: 0,
    remaining: 0,
  }))
  const normalizedOwned = supplies[0].owned
  const rangeRows = rows.slice(normalizedCurrent, normalizedTarget)

  let runningUnits = 0
  let runningMaterial = 0
  let runningFeeMillions = 0

  const steps = rangeRows.map((row, index) => {
    const level = normalizedCurrent + index + 1
    const transition = level === maxLevel && finish ? finish.transition : item.transition
    const material = parseMaterialCount(row.material) * normalizedQuantity
    const feeMillions = parseFeeToMillions(row.fee) * normalizedQuantity
    // Most recipes take equal counts. Stones and mixed recipes specify
    // their exact counts in the same order as the named ingredients.
    const amounts = supplies.map((resource, i) => {
      // A stone is used only once, when the final recipe is reached.
      const amount = !transition && finish && i === finish.stoneIndex
        ? 0
        : row.amounts ? row.amounts[i] * normalizedQuantity : material
      resource.needed += amount
      resource.remaining = Math.max(0, resource.needed - resource.owned)
      return amount
    })
    const shortages = supplies.filter(r => r.remaining).map(({ name, remaining }) => ({ name, remaining }))
    const units = amounts.reduce((sum, amount) => sum + amount, 0)
    runningUnits += units
    runningMaterial += material
    runningFeeMillions += feeMillions

    return {
      ...row,
      level,
      label: transition?.[1] ?? '+' + level,
      grade: item.levelNames?.[level],
      material,
      feeMillions,
      runningMaterial,
      runningFeeMillions,
      sourceCumulative: parseMaterialCount(row.cumulative) * normalizedQuantity,
      amounts,
      runningAmounts: supplies.map(r => r.needed),
      units,
      runningUnits,
      shortages,
      affordable: !shortages.length,
    }
  })

  const largestStepUnits = Math.max(1, ...steps.map(step => step.units))
  for (const step of steps) step.barPercent = step.units / largestStepUnits * 100
  const requiredMaterials = runningMaterial
  const requiredFeeMillions = runningFeeMillions
  const affordableStepCount = steps.filter(step => step.affordable).length
  const reachableLevel = normalizedCurrent + affordableStepCount
  const nextStep = steps[affordableStepCount] ?? null
  const remainingMaterials = Math.max(0, requiredMaterials - normalizedOwned)
  const extraMaterials = Math.max(0, normalizedOwned - requiredMaterials)
  const neededTotal = supplies.reduce((sum, r) => sum + r.needed, 0)
  const remainingTotal = supplies.reduce((sum, r) => sum + r.remaining, 0)
  const covered = remainingTotal === 0
  const coveragePercent = neededTotal ? (neededTotal - remainingTotal) / neededTotal * 100 : 100
  const from = item.transition?.[0] ?? '+' + normalizedCurrent
  const to = steps.at(-1).label

  return {
    from,
    to,
    finish,
    supplies,
    neededTotal,
    remainingTotal,
    feeKnown: steps.every(step => step.fee != null && step.fee !== '-'),
    maxLevel,
    currentLevel: normalizedCurrent,
    targetLevel: normalizedTarget,
    quantity: normalizedQuantity,
    ownedMaterials: normalizedOwned,
    steps,
    requiredMaterials,
    requiredFeeMillions,
    remainingMaterials,
    extraMaterials,
    covered,
    coveragePercent,
    reachableLevel,
    nextStep,
    nextStepShortage: nextStep?.shortages.reduce((sum, s) => sum + s.remaining, 0) ?? 0,
    currentCumulative: rows
      .slice(0, normalizedCurrent)
      .reduce((total, row) => total + parseMaterialCount(row.material), 0)
      * normalizedQuantity,
    targetCumulative: rows
      .slice(0, normalizedTarget)
      .reduce((total, row) => total + parseMaterialCount(row.material), 0)
      * normalizedQuantity,
    ascensionRequirement: getAscensionRequirement(finish ?? item, normalizedQuantity),
  }
}

export function formatUpgradeNumber(value) {
  return Math.round(Number(value) || 0).toLocaleString()
}

export function formatUpgradeTrade(item) {
  return item.sealable ? 'Tradable when sealed' : 'Untradable'
}

export function formatUpgradeChecklist(item, plan) {
  return [
    `${plan.finish?.name ?? item.name} × ${plan.quantity} · ${plan.from} → ${plan.to}`,
    `${formatUpgradeTrade(item)} · Collect in ${item.summary.farm}`,
    ...plan.supplies.map(resource => {
      const difficulty = getMaterial(resource.name)?.difficulty
      return `${resource.name} · ${formatUpgradeNumber(resource.remaining)} to collect (${formatUpgradeNumber(resource.owned)} owned, ${formatUpgradeNumber(resource.needed)} needed)${difficulty ? ' · Difficulty ' + difficulty : ''}`
    }),
    plan.feeKnown ? `${formatUpgradeNumber(plan.requiredFeeMillions * 1_000_000)} Ely` : 'No Ely fee listed',
  ].join('\n')
}

export function formatUpgradeFee(millions) {
  const normalized = Number(millions) || 0
  if (!normalized) return '0'

  if (normalized >= 1000000) {
    return `${trimDecimal(normalized / 1000000)}T`
  }
  if (normalized >= 1000) {
    return `${trimDecimal(normalized / 1000)}B`
  }

  return `${trimDecimal(normalized)}M`
}

function getQuarterOrder(value) {
  const parsed = Number(String(value ?? '').replace(/[^\d.]/g, ''))
  return Number.isFinite(parsed) ? parsed : -1
}

function trimDecimal(value) {
  return value.toLocaleString(undefined, { maximumFractionDigits: 6 })
}

function createEmptyUpgradePlan() {
  return {
    supplies: [],
    neededTotal: 0,
    remainingTotal: 0,
    feeKnown: false,
    maxLevel: 0,
    currentLevel: 0,
    targetLevel: 0,
    quantity: 1,
    ownedMaterials: 0,
    steps: [],
    requiredMaterials: 0,
    requiredFeeMillions: 0,
    remainingMaterials: 0,
    extraMaterials: 0,
    covered: false,
    coveragePercent: 0,
    reachableLevel: 0,
    nextStep: null,
    nextStepShortage: 0,
    currentCumulative: 0,
    targetCumulative: 0,
    ascensionRequirement: null,
  }
}
