import {
  encodeShareState,
  getShareParams,
} from '../gear-score/share-url.js'
import { getProjectionEnchantLevel } from '../../utils/gear.js'
import { sanitizeGearPlanEntry } from './plan-state.js'

export function getGearPlanEntryCalculatorPath(entryOrSlot) {
  const rawEntry = getEntry(entryOrSlot)
  const entry = sanitizeGearPlanEntry(rawEntry)
  if (!entry) {
    return null
  }

  const itemString = encodeShareState(entry)
  const enchantLevel = getProjectionEnchantLevel(entry.gearType)
  const params = getShareParams({
    itemString,
    enchantLevel,
    includeEnchantLevel: enchantLevel > 2,
  })

  return `/?${params.toString()}`
}

function getEntry(value) {
  if (
    value
    && typeof value === 'object'
    && !Array.isArray(value)
    && Object.hasOwn(value, 'entry')
  ) {
    return value.entry
  }

  return value
}
