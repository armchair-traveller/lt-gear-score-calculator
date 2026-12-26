import { fileURLToPath } from 'node:url'
import {
  createCanvas,
  GlobalFonts,
  loadImage as loadCanvasImage,
} from '@napi-rs/canvas'
import { renderGearSnapshotCanvas } from '../../app/utils/snapshot-renderer.js'

// Literal URLs let Nitro copy exactly the same files that Node uses in standalone renders.
const geistFonts = [
  new URL('../../node_modules/@fontsource/geist/files/geist-latin-500-normal.woff2', import.meta.url),
  new URL('../../node_modules/@fontsource/geist/files/geist-latin-700-normal.woff2', import.meta.url),
  new URL('../../node_modules/@fontsource/geist/files/geist-latin-900-normal.woff2', import.meta.url),
]
const fredokaFont = new URL('../../node_modules/@fontsource/fredoka/files/fredoka-latin-600-normal.woff2', import.meta.url)
let fontsRegistered = false

const itemImages = {
  'Badge_3500.png': new URL('../../app/assets/Badge_3500.png', import.meta.url),
  'Badge_9999.png': new URL('../../app/assets/Badge_9999.png', import.meta.url),
  'Boots_6000.png': new URL('../../app/assets/Boots_6000.png', import.meta.url),
  'Boots_9999.png': new URL('../../app/assets/Boots_9999.png', import.meta.url),
  'Chestplate_6000.png': new URL('../../app/assets/Chestplate_6000.png', import.meta.url),
  'Chestplate_9999.png': new URL('../../app/assets/Chestplate_9999.png', import.meta.url),
  'Cloak_7000.png': new URL('../../app/assets/Cloak_7000.png', import.meta.url),
  'Cloak_sLv5.png': new URL('../../app/assets/Cloak_sLv5.png', import.meta.url),
  'Crystal_5000.png': new URL('../../app/assets/Crystal_5000.png', import.meta.url),
  'Crystal_9000.png': new URL('../../app/assets/Crystal_9000.png', import.meta.url),
  'Direct_sLv10.png': new URL('../../app/assets/Direct_sLv10.png', import.meta.url),
  'Earrings_7000.png': new URL('../../app/assets/Earrings_7000.png', import.meta.url),
  'Earrings_sLv5.png': new URL('../../app/assets/Earrings_sLv5.png', import.meta.url),
  'Fauld_6000.png': new URL('../../app/assets/Fauld_6000.png', import.meta.url),
  'Fauld_9999.png': new URL('../../app/assets/Fauld_9999.png', import.meta.url),
  'Glasses_5000.png': new URL('../../app/assets/Glasses_5000.png', import.meta.url),
  'Glasses_9000.png': new URL('../../app/assets/Glasses_9000.png', import.meta.url),
  'Gloves_6000.png': new URL('../../app/assets/Gloves_6000.png', import.meta.url),
  'Gloves_9999.png': new URL('../../app/assets/Gloves_9999.png', import.meta.url),
  'Helmet_6000.png': new URL('../../app/assets/Helmet_6000.png', import.meta.url),
  'Helmet_9999.png': new URL('../../app/assets/Helmet_9999.png', import.meta.url),
  'Hybrid_sLv10.png': new URL('../../app/assets/Hybrid_sLv10.png', import.meta.url),
  'Ring_7000.png': new URL('../../app/assets/Ring_7000.png', import.meta.url),
  'Ring_sLv5.png': new URL('../../app/assets/Ring_sLv5.png', import.meta.url),
  'Stockings_5000.png': new URL('../../app/assets/Stockings_5000.png', import.meta.url),
  'Stockings_9000.png': new URL('../../app/assets/Stockings_9000.png', import.meta.url),
  'Stone_8000.png': new URL('../../app/assets/Stone_8000.png', import.meta.url),
  'Stone_sLv10.png': new URL('../../app/assets/Stone_sLv10.png', import.meta.url),
  'Summon_sLv10.png': new URL('../../app/assets/Summon_sLv10.png', import.meta.url),
  'Weapon_4000.png': new URL('../../app/assets/Weapon_4000.png', import.meta.url),
  'Weapon_8000.png': new URL('../../app/assets/Weapon_8000.png', import.meta.url),
}

export function getGearSnapshotItemAssetUrl(key) {
  return Object.hasOwn(itemImages, key) ? itemImages[key] : null
}

const decodedImageCache = new Map()

export function loadServerSnapshotImage(url) {
  const path = fileURLToPath(url)
  if (!decodedImageCache.has(path)) {
    decodedImageCache.set(path, loadCanvasImage(path))
  }
  return decodedImageCache.get(path)
}

export function registerServerSnapshotFonts() {
  if (!fontsRegistered) {
    fontsRegistered = geistFonts.every(url => GlobalFonts.registerFromPath(fileURLToPath(url), 'Geist'))
      && Boolean(GlobalFonts.registerFromPath(fileURLToPath(fredokaFont), 'Fredoka'))
  }
  return fontsRegistered
}

export async function renderGearSnapshotBuffer(payload) {
  if (!registerServerSnapshotFonts()) {
    throw new Error('Snapshot fonts could not be registered.')
  }

  const canvas = await renderGearSnapshotCanvas({
    ...payload,
    itemImage: getGearSnapshotItemAssetUrl(payload.itemImageKey),
  }, {
    createCanvas,
    loadImage: loadServerSnapshotImage,
  })
  return canvas.toBuffer('image/png')
}
