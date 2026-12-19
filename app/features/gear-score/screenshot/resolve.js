import gears, { getBaseEnchantLevel, getEnchantProfile, normalizeInputEnchantLevel } from '../../../utils/gear.js'
import { getTooltipOptions } from '../gear-image-catalog.js'
import { getMaxRollPercent } from '../helpers.js'

export function matchesEquipment(item, hint) {
  if (!item || !hint) return false
  return item.gearType === hint.gearType && (
    item.pieceType === hint.pieceType
    || (item.gearType === '[sLv10] Weapons' && item.pieceType === 'Hybrid' && ['Direct', 'Summon'].includes(hint.pieceType))
  )
}

export function resolveTooltip({ item, lines }, hint) {
  const validHint = gears[hint?.gearType]?.[hint?.pieceType]?.Stats ? hint : null
  const { gearType, pieceType } = !item || matchesEquipment(item, validHint) ? validHint ?? {} : item
  const options = getTooltipOptions(gearType, pieceType, item?.name)
  const base = getBaseEnchantLevel(gearType)
  const observed = Math.max(base, ...lines.map(line => line.level || 0))
  const resolved = lines.map(line => resolveLine(line, options, observed))
  const level = Math.max(base, ...resolved.map(line => line.level || 0))
  return {
    gearType,
    pieceType,
    equipment: {
      status: item || validHint ? 'resolved' : 'unresolved',
      source: item ? 'image' : validHint ? 'hint' : null,
    },
    itemName: item?.name,
    optionType: item?.optionType,
    tradeability: getEnchantProfile(gearType, item?.optionType)?.tradeability ?? null,
    inputEnchantLevel: normalizeInputEnchantLevel(gearType, level),
    lines: resolved,
  }
}

function resolveLine(line, options, observed) {
  const option = options.find(o => o.label === line.label && o.percent === line.percent && o.decimal === line.decimal)
  const raw = Math.round(line.value * (line.decimal ? 10 : 1))
  const levels = option?.levels.filter(level => option.displayLevels[level] === line.level) ?? []
  // Different enchant levels can have the same text. Prefer a unique match
  // on the printed roll, then the level observed on neighboring rows.
  const matches = levels.filter(level => option.rollMax[level] >= raw
    && (line.rollPercent == null || getMaxRollPercent(raw, option.rollMax[level]) === line.rollPercent))
  const level = matches.length === 1 ? matches[0] : levels.includes(observed) ? observed : line.level
  const max = option?.rollMax[level]
  const other = option?.stat === 'Other (Non-damaging)'
  const placeholder = max === 0 && raw === 1 && !other
  let reason = ''
  if (line.uncertain || !(raw > 0)) reason = 'Check the text against the screenshot'
  else if (!option) reason = 'Choose a stat for this equipment'
  else if (!levels.length) reason = 'Check the enchant level'
  else if (matches.length > 1 && observed === line.level) reason = 'This text can indicate more than one enchant level'
  else if (raw > (max || 1)) reason = 'Value exceeds the maximum for this level'
  else if (line.rollPercent != null && getMaxRollPercent(raw, max) !== line.rollPercent) {
    reason = `Value does not match the visible ${line.rollPercent}% roll`
  }
  const ignored = placeholder && !reason
  return {
    ...line,
    level,
    stat: option?.stat ?? '',
    value: other ? 1 : line.value ?? '',
    ignored,
    status: reason ? 'needs_review' : ignored ? 'ignored' : other ? 'other' : 'matched',
    reason: ignored ? 'Unenchanted placeholder' : reason,
  }
}
