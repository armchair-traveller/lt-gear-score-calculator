import gears from '../../utils/gear.js'

function slot(gearType, pieceType, position = pieceType) {
  return {
    gearType,
    pieceType,
    position,
    variantLabel: position === pieceType ? gearType.split(' ')[0] : pieceType,
    id: getGearPlanSlotId(gearType, pieceType),
    upgradeCount: gears[gearType]['Potential Levels'],
  }
}

// Each position counts once. Keep the original gear and piece IDs in
// storage and share links, including older weapons and stones.
export const gearPlanSlots = [
  slot('[sLv5] Accessories', 'Cloak'),
  slot('[sLv5] Accessories', 'Earrings'),
  slot('[sLv5] Accessories', 'Ring'),
  slot('[9999] Armor', 'Helmet'),
  slot('[9999] Armor', 'Chestplate'),
  slot('[9999] Armor', 'Fauld'),
  slot('[9999] Armor', 'Gloves'),
  slot('[9999] Armor', 'Boots'),
  slot('[9999] Badge 6', 'Badge'),
  slot('[9000] Accessories', 'Crystal'),
  slot('[9000] Accessories', 'Glasses'),
  slot('[9000] Accessories', 'Stockings'),
  slot('[sLv10] Weapons', 'Hybrid', 'Weapon'),
  slot('[sLv10] Weapons', 'Direct', 'Weapon'),
  slot('[sLv10] Weapons', 'Summon', 'Weapon'),
  slot('[8000] Weapons', 'Weapon'),
  slot('[sLv10] Weapons', 'Stone'),
  slot('[8000] Weapons', 'Stone'),
]

export const gearPlanPositions = Object.groupBy(gearPlanSlots, slot => slot.position)

export const gearPlanStorageKey = 'ltGearPlanV1'
export const gearPlanDeviceMetaStorageKey = 'ltGearPlanDeviceMetaV1'
export const gearPlanShareVersion = '1'

export function getGearPlanSlotId(gearType, pieceType) {
  return `${gearType}::${pieceType}`
}

export function getGearPlanSlot(gearType, pieceType) {
  return gearPlanSlots.find((slot) =>
    slot.gearType === gearType && slot.pieceType === pieceType,
  )
}

export function isGearPlanSlot(gearType, pieceType) {
  return Boolean(getGearPlanSlot(gearType, pieceType))
}
