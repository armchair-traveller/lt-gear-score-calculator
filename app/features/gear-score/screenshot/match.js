import { optionColumns, titleColumns } from './columns.js'

export function pattern(text, title = false) {
  const font = title ? titleColumns : optionColumns
  const columns = Array.from(text).flatMap(char => font[char] ?? font[' '])
  let count = 0
  let top = 11
  let bottom = 0
  for (const column of columns) {
    for (let y = 0; y < 11; y++) {
      if (column & (1 << y)) {
        count++
        top = Math.min(top, y)
        bottom = Math.max(bottom, y)
      }
    }
  }
  return {
    text, columns, count, top, bottom,
    left: columns.findIndex(Boolean),
    right: columns.findLastIndex(Boolean),
    width: columns.length,
  }
}

// Resample at the centers of the expected glyph pixels. Normalizing by ink
// energy makes this independent of option color and overall contrast.
function similarity(image, shape, x, y, sx, sy) {
  const { ink, width } = image
  const { columns } = shape
  let dot = 0
  let energy = 0
  for (let i = 0; i < columns.length; i++) {
    const px = x + (i + 0.5) * sx - 0.5
    const ix = Math.floor(px)
    const fx = px - ix
    for (let j = 0; j < 11; j++) {
      const py = y + (j + 0.5) * sy - 0.5
      const iy = Math.floor(py)
      const fy = py - iy
      const p = iy * width + ix
      const a = ink[p] * (1 - fx) + ink[p + 1] * fx
      const b = ink[p + width] * (1 - fx) + ink[p + width + 1] * fx
      const v = (a * (1 - fy) + b * fy) || 0
      energy += v * v
      if (columns[i] & (1 << j)) dot += v
    }
  }
  return energy ? dot / Math.sqrt(shape.count * energy) : 0
}

const prefix = pattern('Lv. ')
const digits = Array.from('0123456789', char => pattern(char))
const dot = pattern('.')
const unit = pattern('%')
const openRoll = pattern(' [')
const endRoll = pattern('%]')

export function findPrefix(image, row) {
  const height = row.bottom - row.top + 1
  const scale = height / 11
  if (row.right - row.left < scale * 52) return null
  // The L is eight pixels tall. Measure the prefix separately since a
  // descender, bracket, or slash in the rest of the row adds extra height.
  let top = row.bottom
  let bottom = row.top
  for (let y = row.top; y <= row.bottom; y++) {
    for (let x = row.left; x < row.left + 11 * scale; x++) {
      if (image.ink[y * image.width + x] >= 55) {
        top = Math.min(top, y)
        bottom = Math.max(bottom, y)
        break
      }
    }
  }
  const sy = (bottom - top + 1) / 8
  if (sy < 0.6 || sy > 5 || sy < 0.6 * scale || sy > 1.6 * scale) return null
  let best = { score: 0 }
  for (const dx of [0, 0.5, -0.5]) {
    for (let i = -16; i <= 24; i++) {
      const sx = sy * (1 + i / 40)
      const x = row.left + dx
      const y = top - sy
      const score = similarity(image, prefix, x, y, sx, sy)
      if (score > best.score) best = { x, y, sx, sy, score }
    }
  }
  return best.score >= 0.69 ? best : null
}

function refine(image, shape, origin, offset) {
  let best = origin
  for (const step of [0.4, 0.2]) {
    const { x, y, sx, sy } = best
    for (const dx of [0, -step, step]) {
      for (const dw of [0, -step, step]) {
        const scale = sx + (dw - dx) / (shape.width + offset)
        const score = similarity(image, shape, x + dx + offset * scale, y, scale, sy)
        if (score > best.score) best = { ...best, x: x + dx, sx: scale, score }
      }
    }
    for (const dy of [0, -step, step]) {
      for (const dh of [0, -step, step]) {
        const scale = sy + (dh - dy) / 11
        const score = similarity(image, shape, best.x + offset * best.sx, y + dy, best.sx, scale)
        if (score > best.score) best = { ...best, y: y + dy, sy: scale, score }
      }
    }
  }
  return best
}

const statStart = pattern('Lv. 2 ').width
export function readOption(image, row, origin, labels) {
  let best = { score: 0 }
  for (const shape of labels) {
    const end = statStart + shape.width
    for (let i = -20; i <= 20; i++) {
      const sx = origin.sx * (1 + i / 200)
      const remaining = (row.right + 1 - origin.x) / sx - end
      if (remaining < 2 || remaining > 110) continue
      const score = similarity(image, shape, origin.x + sx * statStart, origin.y, sx, origin.sy)
      if (score > best.score) best = { ...origin, sx, score, shape }
    }
  }
  if (!best.shape || best.score < 0.6) return null

  const fit = refine(image, best.shape, best, statStart)
  const level = digitAt(image, fit, prefix.width)
  const numeric = readValue(image, row, fit, statStart + best.shape.width)
  return {
    label: best.shape.text.slice(0, -2),
    level: Number(level.char),
    ...numeric,
    fit,
    levelScore: level.score,
  }
}

function matchAt(image, fit, shape, offset) {
  return similarity(image, shape, fit.x + offset * fit.sx, fit.y, fit.sx, fit.sy)
}

function digitAt(image, fit, offset) {
  let best = { score: 0, char: '', margin: 0 }
  let second = 0
  for (const shape of digits) {
    const score = matchAt(image, fit, shape, offset)
    if (score > best.score) {
      second = best.score
      best = { score, char: shape.text }
    } else {
      second = Math.max(score, second)
    }
  }
  return { ...best, margin: best.score - second }
}

// A game digit always advances six pixels. Match the possible layouts
// against the measured end of the row before reading any digits, keeping
// a unit ('%') and a separate optional bracketed roll out of the number.
function readValue(image, row, fit, start) {
  let best = { score: 0 }
  const end = (row.right + 1 - fit.x) / fit.sx
  for (const percent of [false, true]) {
    for (const decimal of [false, true]) {
      for (let rollLength = 0; rollLength <= 3; rollLength++) {
        const suffixWidth = (percent ? unit.width : 0)
          + (decimal ? dot.width + 6 : 0)
          + (rollLength ? openRoll.width + rollLength * 6 + endRoll.width : 0)
        const length = Math.round((end + 1 - start - suffixWidth) / 6)
        const error = end + 1 - (start + length * 6 + suffixWidth)
        if (length < 1 || length > 6 || Math.abs(error) > 2.5) continue
        let offset = start
        const scores = []
        const margins = []
        function readDigits(count) {
          let result = ''
          for (let i = 0; i < count; i++) {
            const { char, score, margin } = digitAt(image, fit, offset)
            result += char
            scores.push(score)
            margins.push(margin)
            offset += 6
          }
          return result
        }
        function symbol(shape) {
          scores.push(matchAt(image, fit, shape, offset))
          offset += shape.width
          return shape.text
        }
        let value = readDigits(length)
        if (decimal) value += symbol(dot) + readDigits(1)
        if (percent) symbol(unit)
        let rollPercent = null
        if (rollLength) {
          symbol(openRoll)
          rollPercent = Number(readDigits(rollLength))
          symbol(endRoll)
        }
        const score = scores.reduce((sum, n) => sum + n, 0) / scores.length
        if (score > best.score) {
          best = { value: Number(value), percent, decimal, rollPercent, score, min: Math.min(...scores), margin: Math.min(...margins) }
        }
      }
    }
  }
  return best
}

export function readTitle(image, rows, fit, titles) {
  const candidates = []
  for (const row of rows) {
    const width = row.right - row.left + 1
    const height = row.bottom - row.top + 1
    for (const { item, shape } of titles) {
      const sx = width / (shape.right - shape.left + 1)
      const sy = height / (shape.bottom - shape.top + 1)
      if (Math.abs(sx - fit.sx) > fit.sx * 0.035 || Math.abs(sy - fit.sy) > fit.sy * 0.24) continue
      const x = row.left - shape.left * sx
      const y = row.top - shape.top * sy
      const score = similarity(image, shape, x, y, sx, sy)
      if (score > 0.64) candidates.push({ x, y, sx, sy, score, item, shape, row })
    }
  }
  // Neighboring enhancements often differ by just one digit. Compare
  // the strongest candidates again after subpixel alignment.
  return candidates.sort((a, b) => b.score - a.score).slice(0, 6)
    .map(candidate => refine(image, candidate.shape, candidate, 0))
    .sort((a, b) => b.score - a.score)[0]
}
