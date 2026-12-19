// Both the browser and the Discord decoder supply a flat RGBA buffer. Use
// luminance, since JPEG subsampling can smear blue and orange into one another.
export function detectRows({ data, width, height }) {
  const ink = new Uint8Array(width * height)
  for (let i = 0, p = 0; i < ink.length; i++, p += 4) {
    ink[i] = 255 - ((data[p] + 2 * data[p + 1] + data[p + 2]) >> 2)
  }

  // Join adjacent runs on consecutive scanlines. Long connected borders
  // and backgrounds fall out here, leaving text on the tooltip's white paper.
  const pieces = []
  let previous = []
  for (let y = 0; y < height; y++) {
    const next = []
    const offset = y * width
    let cursor = 0
    for (let x = 0; x < width; x++) {
      if (ink[offset + x] < 43) continue
      const left = x
      while (x + 1 < width && ink[offset + x + 1] >= 43) x++
      while (cursor < previous.length && previous[cursor].end < left - 1) cursor++
      let box = null
      for (let k = cursor; k < previous.length && previous[k].start <= x + 1; k++) {
        const parent = root(previous[k].box)
        if (box && box !== parent) {
          extend(box, parent)
          parent.merged = box
        } else {
          box = parent
        }
      }
      if (!box) box = { left, right: x, top: y, bottom: y }
      box.left = Math.min(box.left, left)
      box.right = Math.max(box.right, x)
      box.bottom = y
      next.push({ start: left, end: x, box })
    }
    const finished = new Set()
    for (const { box } of previous) {
      if (!box.merged && box.bottom < y && box.bottom - box.top <= 64) finished.add(box)
    }
    for (const box of finished) pieces.push(box)
    previous = next
    if (pieces.length > 100_000) return { rows: [] }
  }
  for (const { box } of previous) {
    if (!box.merged && box.bottom - box.top <= 64) pieces.push(box)
  }

  // Assemble glyphs left to right. Work with the local text height rather
  // than a fixed pixel gap so that resized crops and side-by-side items work.
  pieces.sort((a, b) => a.left - b.left)
  const rows = []
  let active = []
  for (const part of pieces) {
    if (part.bottom === part.top && part.right === part.left) continue
    if (active.length > 1500) return { rows: [] }
    active = active.filter(row => part.left - row.right <= 75)
    const match = active.find(row =>
      part.left - row.right <= Math.max(4, row.bottom - row.top + 1, part.bottom - part.top + 1)
      && part.top <= row.bottom && part.bottom >= row.top
      && Math.max(part.bottom, row.bottom) - Math.min(part.top, row.top) <= 64,
    )
    if (match) {
      extend(match, part)
    } else {
      active.push(part)
      rows.push(part)
    }
  }
  return {
    ink, width, height,
    rows: rows.filter(row =>
      row.bottom - row.top >= 5
      && row.right - row.left >= 18
      && row.right - row.left >= 2.5 * (row.bottom - row.top),
    ),
  }
}

function extend(box, part) {
  box.left = Math.min(box.left, part.left)
  box.right = Math.max(box.right, part.right)
  box.top = Math.min(box.top, part.top)
  box.bottom = Math.max(box.bottom, part.bottom)
}

function root(box) {
  while (box.merged) box = box.merged
  return box
}
