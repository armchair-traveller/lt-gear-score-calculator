import sharp from 'sharp'
import { scan } from '../../app/features/gear-score/screenshot/reader.js'
import { matchesEquipment, resolveTooltip } from '../../app/features/gear-score/screenshot/resolve.js'
import { isWeaponProfile } from '../../app/utils/gear.js'

export const maxGearImageBytes = 8 * 1024 * 1024
export const maxGearImagePixels = 20_000_000
export const maxGearImageDimension = 8192
export const allowedGearImageTypes = new Set(['image/png', 'image/jpeg', 'image/webp'])

const imageFormatsByMimeType = {
  'image/png': 'png',
  'image/jpeg': 'jpeg',
  'image/webp': 'webp',
}

export class GearImageImportError extends Error {
  constructor(code, statusCode, message, options = {}) {
    super(message, options)
    this.name = 'GearImageImportError'
    this.code = code
    this.statusCode = statusCode
    this.details = options.details || null
  }
}

export async function importGearImage({
  buffer,
  mimeType,
  gearHint,
  weaponProfile = 'Hybrid',
  comparePosition,
  signal,
} = {}) {
  signal?.throwIfAborted()
  const image = await validateGearImage({ buffer, mimeType })
  let decoded
  try {
    decoded = await sharp(image.buffer, { limitInputPixels: maxGearImagePixels })
      .autoOrient()
      .toColourspace('srgb')
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true })
  } catch (cause) {
    throw new GearImageImportError('image_invalid', 400, 'Could not decode this image.', { cause })
  }
  signal?.throwIfAborted()
  const { data, info: { width, height } } = decoded
  const tooltips = scan({ data, width, height })
  signal?.throwIfAborted()
  if (!tooltips.length) {
    throw new GearImageImportError('lines_missing', 422, 'No enchant lines found.')
  }

  // Only callers that can present a comparison opt into a pair. The reader
  // returns tooltips in left-to-right order, each with its own title and rows.
  if (!gearHint && comparePosition && tooltips.length === 2 && tooltips.every(({ item }) => item?.name)) {
    const [left, right] = tooltips.map(({ item }) => comparePosition(item.gearType, item.pieceType))
    if (left && left === right) {
      return tooltips.map(tooltip => resolveItem(tooltip, gearHint, weaponProfile))
    }
  }

  // A hint can select a visible item or identify a title-less crop, but
  // cannot override a title.
  const matches = tooltips.filter(({ item }) => item && matchesEquipment(item, gearHint))
  const selected = tooltips.length === 1 ? tooltips[0] : matches.length === 1 ? matches[0] : null
  if (!selected) {
    throw new GearImageImportError('multiple_items', 422, 'Choose one item or crop the screenshot.')
  }
  if (selected.item && gearHint?.gearType && gearHint?.pieceType && !matches.length) {
    throw new GearImageImportError('equipment_hint_conflict', 422, 'Equipment does not match the selected hint.')
  }
  return resolveItem(selected, gearHint, weaponProfile)
}

function resolveItem(tooltip, gearHint, weaponProfile) {
  if (tooltip.lines.length > 5) {
    throw new GearImageImportError('lines_too_many', 422, 'Too many enchant rows.')
  }
  // A build preference applies to a recognized weapon only. It never supplies
  // an equipment identity for a cropped title or changes an elemental stone.
  const { item } = tooltip
  const hint = !gearHint && item && isWeaponProfile(item.gearType, item.pieceType)
    ? { gearType: item.gearType, pieceType: weaponProfile }
    : gearHint
  return resolveTooltip(tooltip, hint)
}

export async function validateGearImage({ buffer, mimeType } = {}) {
  const imageBuffer = toBuffer(buffer)
  if (!imageBuffer?.length) {
    throw new GearImageImportError(
      'image_missing',
      400,
      'Upload an equipment screenshot image.',
    )
  }

  if (!allowedGearImageTypes.has(mimeType)) {
    throw new GearImageImportError(
      'image_type_unsupported',
      400,
      'Use a PNG, JPEG, or WebP image.',
    )
  }

  if (imageBuffer.length > maxGearImageBytes) {
    throw new GearImageImportError(
      'image_too_large',
      413,
      'Image must be smaller than 8 MB.',
    )
  }

  let metadata
  try {
    metadata = await sharp(imageBuffer, {
      animated: true,
      failOn: 'error',
      limitInputPixels: false,
    }).metadata()
  }
  catch (error) {
    throw new GearImageImportError(
      'image_invalid',
      400,
      'The uploaded file is not a readable image.',
      { cause: error },
    )
  }

  const expectedFormat = imageFormatsByMimeType[mimeType]
  if (metadata.format !== expectedFormat) {
    throw new GearImageImportError(
      'image_type_mismatch',
      400,
      'The uploaded file does not match its image type.',
    )
  }

  if (Number(metadata.pages || 1) > 1) {
    throw new GearImageImportError(
      'image_animated',
      400,
      'Animated images are not supported.',
    )
  }

  const width = Number(metadata.autoOrient?.width || metadata.width) || 0
  const height = Number(metadata.autoOrient?.height || metadata.height) || 0
  if (!width || !height) {
    throw new GearImageImportError(
      'image_invalid',
      400,
      'The uploaded image has invalid dimensions.',
    )
  }

  if (
    width > maxGearImageDimension
    || height > maxGearImageDimension
    || width * height > maxGearImagePixels
  ) {
    throw new GearImageImportError(
      'image_dimensions_exceeded',
      413,
      'Image dimensions are too large.',
      {
        details: {
          width,
          height,
        },
      },
    )
  }

  return {
    buffer: imageBuffer,
    mimeType,
    width,
    height,
    format: metadata.format,
  }
}

export function getMultipartFields(parts = []) {
  return (Array.isArray(parts) ? parts : []).reduce((fields, part) => {
    if (!part.name) {
      return fields
    }

    fields[part.name] = part.filename
      ? {
          data: part.data,
          type: part.type || 'application/octet-stream',
          filename: part.filename,
        }
      : { value: String(part.data || '') }

    return fields
  }, {})
}

function toBuffer(value) {
  if (Buffer.isBuffer(value)) {
    return value
  }

  if (value instanceof Uint8Array) {
    return Buffer.from(value.buffer, value.byteOffset, value.byteLength)
  }

  if (value instanceof ArrayBuffer) {
    return Buffer.from(value)
  }

  return null
}
