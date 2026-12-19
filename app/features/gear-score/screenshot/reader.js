import { tooltipItems, tooltipOptions } from '../gear-image-catalog.js'
import { detectRows } from './detect.js'
import { findPrefix, pattern, readOption, readTitle } from './match.js'

const labels = [...new Set(tooltipOptions.map(option => option.label))]
  .map(label => pattern(label + ' +'))
const titles = tooltipItems.map(item => ({ item, shape: pattern(item.name, true) }))

// Both tooltip windows allocate 35 body rows at y = 29 + 15*i. Enchants
// occupy up to five consecutive slots, followed by red awakening text.
const pitch = 15
const bodyRows = 35
const maxEnchants = 5

export function scan(input) {
  const image = detectRows(input)
  // Bound matching work on cluttered screens and arbitrary server uploads.
  if (image.rows.length > 2000) return []
  const groups = []
  let attempts = 0
  for (const row of image.rows) {
    const origin = findPrefix(image, row)
    if (!origin) continue
    if (++attempts > 30) return []
    const read = readOption(image, row, origin, labels)
    const fit = read?.fit ?? origin
    let group = groups.find(({ entries }) => entries.some(entry =>
      Math.abs(entry.row.left - row.left) < 3 * fit.sx
      && Math.abs(entry.row.top - row.top) < (maxEnchants - 0.5) * pitch * fit.sy,
    ))
    if (!group) {
      group = { entries: [] }
      groups.push(group)
    }
    group.entries.push({ read, row })
  }
  return groups.filter(group => group.entries.some(entry => entry.read?.fit.score >= 0.72))
    .sort((a, b) => a.entries[0].row.left - b.entries[0].row.left)
    .slice(0, 6)
    .map((group, index, panels) => {
      const nextLeft = panels[index + 1]?.entries[0].row.left
      return readTooltip(image, group.entries, input.data, nextLeft)
    })
}

// A clipped "Lv." at either end must not silently shorten the item. Use
// the blue / violet text as evidence only for marking a row for review.
function findClippedRow(image, rgba, fit, left, top) {
  return image.rows.find(row => {
    if (Math.abs(row.top - top) > 3 * fit.sy || row.left < left - 3 * fit.sx
      || row.left > left + 45 * fit.sx || row.right - row.left < 32 * fit.sx
      || row.bottom - row.top > 13 * fit.sy) return false
    let colored = 0
    for (let y = row.top; y <= row.bottom; y++) {
      for (let x = row.left; x <= row.right; x++) {
        const p = (y * image.width + x) * 4
        const blue = rgba[p + 2]
        if (blue > rgba[p + 1] + 18 && blue >= rgba[p] - 5) colored++
      }
    }
    return colored > (row.right - row.left) * fit.sy * 0.25
  })
}

function readTooltip(image, entries, rgba, nextLeft) {
  entries.sort((a, b) => a.row.top - b.row.top)
  const fit = entries.map(entry => entry.read?.fit).filter(Boolean)
    .sort((a, b) => b.score - a.score)[0]
  const { top, left } = entries[0].row
  const stride = pitch * fit.sy
  for (const direction of [-1, 1]) {
    while (entries.at(-1).row.top - entries[0].row.top < (maxEnchants - 1.5) * stride) {
      const edge = direction < 0 ? entries[0] : entries.at(-1)
      const row = findClippedRow(image, rgba, fit, left, edge.row.top + direction * stride)
      if (!row) break
      const entry = { row: { ...row, left } }
      if (direction < 0) entries.unshift(entry)
      else entries.push(entry)
    }
  }
  const item = findItem(image, entries, fit, left, top, nextLeft)
  return { item, lines: readLines(entries, fit, left) }
}

function findItem(image, entries, fit, left, top, nextLeft) {
  // Text starts 8 px inside a panel at least 207 px wide. Allow for
  // cropped body text, but never infer a title across the next item.
  const stride = pitch * fit.sy
  const minWidth = Math.max(191 * fit.sx, ...entries.map(entry => entry.row.right - left + 1))
  const aligned = image.rows.filter(row => Math.abs(row.left - left) <= 3 * fit.sx
    && Math.abs(row.top - top) < bodyRows * stride && row.bottom - row.top < 14 * fit.sy)
  const maxWidth = Math.max(2 * minWidth, ...aligned.map(row => row.right - left + 1)) + 16 * fit.sx
  const end = Math.min(left + maxWidth, nextLeft > left + minWidth ? nextLeft : Infinity)
  const candidates = image.rows.filter(row =>
    row.bottom < top - 2 * stride && row.top > top - (bodyRows + 2) * stride
    && row.left >= left - 2 * fit.sx
    && row.left + row.right >= 2 * left + minWidth - 8 * fit.sx
    && row.left + row.right - left < end
    && row.bottom - row.top < 14 * fit.sy,
  )
  const nearest = candidates.sort((a, b) => b.top - a.top).slice(0, 60)
  const paired = nearest.filter(title => nearest.some(subtitle =>
    Math.abs(subtitle.top - title.top - 16 * fit.sy) < 3 * fit.sy
    && Math.abs(subtitle.left + subtitle.right - title.left - title.right) < 6 * fit.sx,
  ))
  let title = readTitle(image, paired, fit, titles)
  if (!title || title.score < 0.82) title = readTitle(image, nearest, fit, titles)
  return title?.score >= 0.82 ? title.item : null
}

function readLines(entries, fit, left) {
  const stride = pitch * fit.sy
  const lines = []
  for (const { read, row } of entries) {
    const previous = lines.at(-1)
    const distance = previous ? row.top - previous.row.top : 0
    const slots = Math.round(distance / stride)
    for (let slot = 1; slot < slots; slot++) {
      const missing = previous.row.top + Math.round(distance * slot / slots)
      lines.push({
        row: { left, right: Math.max(row.right, previous.row.right), top: missing, bottom: missing + Math.round(11 * fit.sy) },
        uncertain: true,
      })
    }
    lines.push({
      row,
      label: read?.label,
      level: read?.level,
      value: read?.value,
      percent: read?.percent,
      decimal: read?.decimal,
      rollPercent: read?.rollPercent,
      uncertain: !read || read.fit.score < 0.78 || read.levelScore < 0.72
        || read.score < 0.74 || read.min < 0.62 || read.margin < 0.022,
    })
  }
  return lines
}
