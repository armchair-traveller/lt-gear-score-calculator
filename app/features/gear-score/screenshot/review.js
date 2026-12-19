import gears, { getBaseEnchantLevel, getProjectionEnchantLevel } from '../../../utils/gear.js'
import { repeatableStats } from '../data.js'
import { evaluateImportedGear, GearEvaluationError } from '../gear-evaluation.js'
import { getTooltipOptions } from '../gear-image-catalog.js'
import { getImportLineLevels } from '../gear-image-import-inputs.js'
import { getMaxRollPercent } from '../helpers.js'
import { getFinalStatValue, isDecimalStat } from '../score-calculation.js'
import { resolveTooltip } from './resolve.js'

export function getReviewStats({ gearType, pieceType, itemName }) {
  const options = getTooltipOptions(gearType, pieceType, itemName)
  const available = new Set(options.map(option => option.stat))
  return Object.keys(gears[gearType][pieceType].Stats).filter(stat => available.has(stat))
}

export function createDraft(tooltip, hint) {
  const result = resolveTooltip(tooltip, hint)
  const base = getBaseEnchantLevel(result.gearType)
  const cap = tooltip.item?.maxLevel ?? getProjectionEnchantLevel(result.gearType)
  const levels = Array.from({ length: cap - base + 1 }, (_, i) => i + base)
  const fallbackLevel = Math.max(base, ...result.lines.map(line => levels.includes(line.level) ? line.level : base))
  // An unreadable row still needs an editable level, even on an item
  // whose only available level is locked in the selector.
  for (const line of result.lines) {
    if (!levels.includes(line.level)) line.level = fallbackLevel
    if (line.ignored) line.value = 0
    line.skipped = false
  }
  return {
    ...result,
    confirmed: Boolean(tooltip.item),
    split: Boolean(getImportLineLevels(result)),
    levels,
  }
}

export function setLevel(draft, value) {
  draft.split = value === 'mixed'
  if (!draft.split) {
    for (const line of draft.lines) line.level = value
  }
}

export function editLine(line, field, value) {
  line[field] = value
  if (repeatableStats.includes(line.stat)) {
    line.value = 1
    if (field === 'stat') line.rollPercent = null
  }
  if (line.ignored && line.value === 0) return
  line.ignored = false
  line.status = 'matched'
  line.reason = ''
}

export function reviewDraft(draft) {
  const { gearType, pieceType, lines, levels } = draft
  const base = getBaseEnchantLevel(gearType)
  const stats = gears[gearType][pieceType].Stats
  const seen = new Set()
  const rows = lines.map(line => {
    const info = stats[line.stat]
    const level = levels.includes(line.level) ? line.level : base
    const max = getFinalStatValue(info, level - base)
    const value = Number(line.value)
    const skipped = line.skipped
    const placeholder = line.ignored && !skipped
    const other = repeatableStats.includes(line.stat)
    const roll = other ? line.rollPercent : getMaxRollPercent(value, max)
    let issue = ''
    if (!skipped) {
      if (!info) issue = 'Select a stat'
      else if (seen.has(line.stat)) issue = 'Duplicate stat'
      else if (!placeholder) {
        if (!(value > 0) || value > max) issue = `Enter a value up to ${max}`
        else if (!/^\d+(\.\d)?$/.test(line.value) || (!isDecimalStat(line.stat) && !Number.isInteger(value))) issue = 'Check the decimal places'
        else if (!levels.includes(line.level) && !other) issue = 'Check the level'
        else if (line.status === 'needs_review') issue = line.reason
      }
      if (!other) seen.add(line.stat)
    }
    return { line, roll, level, max, issue, skipped, placeholder, other }
  })

  const included = rows.filter(row => !row.skipped)
  const active = included.filter(row => !row.placeholder)
  const inputEnchantLevel = Math.max(base, ...active.map(row => row.level))
  const result = { ...draft, inputEnchantLevel, lines: included.map(row => row.line) }
  const review = { rows, result }
  if (!draft.confirmed) review.issue = 'Confirm the equipment above.'
  else if (!included.length) review.issue = 'Include at least one line.'
  else if (included.length > 5) review.issue = 'Keep up to five lines.'
  else if (included.some(row => row.issue)) review.issue = 'Check the highlighted lines.'
  else if (!active.length) review.message = 'Unenchanted item'
  else {
    try {
      review.summary = evaluateImportedGear(result).summary
    } catch (error) {
      if (!(error instanceof GearEvaluationError)) throw error
      review.issue = error.message
    }
  }
  return review
}
