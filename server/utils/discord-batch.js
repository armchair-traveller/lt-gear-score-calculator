import gears, { getBaseEnchantLevel } from '../../app/utils/gear.js'
import { gearPlanPositions, getGearPlanSlot } from '../../app/features/gear-plan/data.js'
import {
  createEmptyGearPlan,
  encodeGearPlanShare,
  projectGearPlanEntry,
} from '../../app/features/gear-plan/plan-state.js'
import { calculateGearPlanItem } from '../../app/features/gear-score/score-calculation.js'

const positionOrder = Object.keys(gearPlanPositions)

export function getDiscordGearPosition(gearType, pieceType) {
  // Weapon profiles share a slot. Legacy gear outside the planner still
  // compares with its current counterpart by piece name.
  return getGearPlanSlot(gearType, pieceType)?.position ?? pieceType
}

export function buildDiscordBatch(results) {
  const items = []
  const failures = []
  for (const [index, result] of results.entries()) {
    const item = { ...result, number: result.number ?? index + 1 }
    if (!item.evaluation) {
      failures.push(item)
      continue
    }

    const { gearType, pieceType } = item.evaluation
    item.position = getDiscordGearPosition(gearType, pieceType)
    items.push(item)
  }

  const comparisons = []
  const priorities = []
  const plan = createEmptyGearPlan()
  for (const [position, group] of Map.groupBy(items, item => item.position)) {
    if (group.length > 1) {
      // Sort the group only, keeping the original screenshot order for ties
      // and for individual results. Never choose a player's equipped copy.
      group.sort((a, b) => b.evaluation.summary.rating - a.evaluation.summary.rating)
      comparisons.push({ position, items: group, projectedLeader: getProjectedLeader(group) })
      continue
    }

    const [item] = group
    const projected = projectForPlanner(item.evaluation)
    if (!projected) continue
    const { slot, entry, opportunityDI, qualityPercent } = projected
    plan.slots[slot.id] = entry
    priorities.push({ ...item, opportunityDI, qualityPercent })
  }
  priorities.sort((a, b) =>
    b.opportunityDI - a.opportunityDI
    || a.qualityPercent - b.qualityPercent
    || positionOrder.indexOf(a.position) - positionOrder.indexOf(b.position),
  )

  // The planner can store only one piece per position. Offer a preview
  // only when it can represent every successful score.
  const plannerPath = priorities.length && priorities.length === items.length
    ? `/plan?gp=${encodeGearPlanShare(plan)}`
    : ''

  return { items, failures, comparisons, priorities, plannerPath }
}

function getProjectedLeader(items) {
  // Only name a leader if the displayed ranges don't overlap at the top.
  return items.find(candidate => {
    const [min] = candidate.evaluation.result.potentialDIRange
    return items.every(other => other === candidate || min > other.evaluation.result.potentialDIRange[1])
  }) ?? null
}

function projectForPlanner(evaluation) {
  const { gearType, pieceType, statTypes, statInputs, inputEnchantLevel, lineEnchantLevels } = evaluation
  const slot = getGearPlanSlot(gearType, pieceType)
  if (!slot) return null

  const base = getBaseEnchantLevel(gearType)
  const entry = projectGearPlanEntry({
    gearType,
    pieceType,
    statType: statTypes,
    statInput: statInputs,
    currentUpgradeCount: inputEnchantLevel - base,
    lineUpgradeCounts: lineEnchantLevels?.map(level => level - base),
  })
  if (!entry) return null

  const { eligible, opportunityDI, qualityPercent } = calculateGearPlanItem({
    item: gears[gearType][pieceType],
    statTypes: entry.statType,
    statInputs: entry.statInput,
    upgradeCount: slot.upgradeCount,
    lineWeights: slot.lineWeights,
  })
  return eligible ? { slot, entry, opportunityDI, qualityPercent } : null
}
