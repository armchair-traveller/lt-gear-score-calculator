import { getTooltipIconStyle } from '../gear-score/gear-image-icons.js'

// Use one representative piece when an upgrade path covers a family of gear.
// The tooltip catalog shares artwork between base and upgraded grades.
const previewItems = {
  weapon: 'Annihilation of Providence',
  weapon_transcend: 'Annihilation of Providence',
  weapon_transcend_praise: 'Annihilation of Praise',
  weapon_severance: 'Severance of the Spared',
  weapon_transcend_severance: '[Ascended] Severance of the Spared',
  weapon_kaulini: "Kaulini's Sparing",
  weapon_transcend_kaulini: "[Ascended] Kaulini's Sparing",
  armor_icarus: 'Icarus Breastplate',
  armor_combine_icarus: 'Icarus Breastplate',
  armor_grendel: 'Grendel Breastplate',
  armor_combine_grendel: 'Grendel Breastplate',
  acc1: 'Witch Crystal',
  acc1_combine: 'Combined Emeraldia Crystal',
  acc2_mirror: 'Mirror Earrings',
  acc2_combine_mirror: 'Mirror Earrings',
  acc2_belial: 'Belial Earrings',
  acc2_combine_belial: 'Belial Earrings',
  badge6: 'Mutant Clawrence Badge 6',
}

export function getUpgradeIconStyle(value) {
  if (previewItems[value]) return getTooltipIconStyle(previewItems[value])

  // Equipment outside the enchant catalog has its own game sprite.
  const url = new URL(`../../data/upgrade-icons/${value}.webp`, import.meta.url)
  return {
    backgroundImage: `url("${url.href}")`,
    backgroundSize: 'contain',
    backgroundRepeat: 'no-repeat',
  }
}
