export const gearSnapshotWidth = 1200
const lineRowsY = 396
const lineRowHeight = 80
const panelTop = 316
const headerHeight = panelTop + 20

export const gearSnapshotAssets = Object.freeze({
  hero: new URL('../assets/priring.webp', import.meta.url).href,
})

const colors = {
  ink: '#3c2b3e',
  muted: '#725870',
  white: '#ffffff',
  paper: '#fff2da',
  line: '#eee5eb',
  current: '#7054c2',
  projected: '#d42356',
}

export function getGearSnapshotLayout(lineCount) {
  const safeLineCount = Math.max(0, Math.min(5, Number.isFinite(Number(lineCount)) ? Math.trunc(Number(lineCount)) : 0))
  const legalY = lineRowsY + safeLineCount * lineRowHeight + 64
  return {
    width: gearSnapshotWidth,
    height: legalY + 20,
    legalY,
    linesY: lineRowsY,
    lineCount: safeLineCount,
  }
}

export function normalizeGearSnapshotPayload(payload) {
  return {
    ...(payload ?? {}),
    current: payload?.current ?? {},
    projected: payload?.projected ?? null,
    lines: Array.isArray(payload?.lines) ? payload.lines.slice(0, 5) : [],
  }
}

function normalizeText(value, fallback = '—') {
  const text = String(value ?? '').trim()
  return text || fallback
}

function compactRange(value) {
  return normalizeText(value).replace(/%?\s*[~–]\s*/g, '–')
}

function font(ctx, size, weight, family = 'Geist') {
  ctx.font = `${weight} ${size}px "${family}", system-ui, sans-serif`
}

function text(ctx, value, x, y, width, size, weight, color, align = 'left', family) {
  const content = normalizeText(value)
  font(ctx, size, weight, family)
  const measured = ctx.measureText(content).width
  if (measured > width) {
    font(ctx, Math.max(16, Math.floor(size * width / measured)), weight, family)
  }

  ctx.fillStyle = color
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.fillText(content, x, y, width)
}

function box(ctx, x, y, width, height, radius, fill, stroke, lineWidth = 2) {
  ctx.beginPath()
  ctx.roundRect(x, y, width, height, radius)
  ctx.fillStyle = fill
  ctx.fill()
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = lineWidth
    ctx.stroke()
  }
}

function drawBackdrop(ctx, height, image) {
  ctx.fillStyle = colors.paper
  ctx.fillRect(0, 0, gearSnapshotWidth, height)
  ctx.fillStyle = '#ffdd73'
  ctx.fillRect(0, 0, gearSnapshotWidth, headerHeight)
  ctx.fillStyle = colors.ink
  ctx.fillRect(0, headerHeight, gearSnapshotWidth, 3)
  for (const [yStart, yEnd] of [[0, headerHeight], [headerHeight, height]]) {
    ctx.fillStyle = yStart ? '#ffcd96' : '#fff2b2'
    ctx.beginPath()
    for (let y = yStart + 14; y < yEnd; y += 28) {
      for (let x = 14; x < gearSnapshotWidth; x += 28) {
        ctx.moveTo(x + 3, y)
        ctx.arc(x, y, yStart ? 2 : 3, 0, Math.PI * 2)
      }
    }
    ctx.fill()
  }
  if (image) {
    ctx.save()
    ctx.translate(988, 152)
    ctx.rotate(0.12)
    ctx.drawImage(image, -139, -139, 278, 278)
    ctx.restore()
  }
}

function drawItem(ctx, itemName, image) {
  const name = normalizeText(itemName)
  const [, level, piece] = name.match(/^\[([^\]]+)\]\s+(.+)$/) ?? []

  if (image) {
    box(ctx, 62, 44, 92, 92, 24, colors.white, colors.ink, 3)
    ctx.drawImage(image, 69, 51, 78, 78)
  }

  const x = image ? 178 : 62
  text(ctx, level ? `LaTale Gear  ·  ${level}` : 'LaTale Gear', x, 63, 530, 24, 700, colors.muted)
  text(ctx, piece ?? name, x, 107, 795 - x, 42, 600, colors.ink, 'left', 'Fredoka')
}

function drawTier(ctx, tier, x, y, width) {
  ctx.save()
  ctx.translate(x + width / 2, y)
  ctx.rotate(-0.09)
  box(ctx, -width / 2, -19, width, 50, 19, colors.ink)
  box(ctx, -width / 2, -25, width, 50, 19, colors.white, colors.ink, 3)
  ctx.transform(1, 0, -0.15, 1, 0, 0)
  text(ctx, tier, 0, 0, width - 26, 32, 600, colors.ink, 'center', 'Fredoka')
  ctx.restore()
}

function drawResult(ctx, result, label, x, width) {
  text(ctx, label, x, 188, width, 26, 700, colors.muted)

  const tier = result.tier ? compactRange(result.tier) : ''
  font(ctx, 32, 600, 'Fredoka')
  const tierWidth = tier ? Math.min(145, Math.max(84, Math.ceil(ctx.measureText(tier).width) + 30)) : 0
  const available = width - (tier ? tierWidth + 20 : 0)
  const value = compactRange(result.value)
  const number = value.replace(/%$/, '')
  const unit = value.endsWith('%') ? '%' : ''

  // Scale both parts of the number together for ranged scores and decimal ratings.
  font(ctx, 96, 600, 'Fredoka')
  const numberWidth = ctx.measureText(number).width
  font(ctx, 54, 600, 'Fredoka')
  const unitWidth = ctx.measureText(unit).width
  const scale = Math.min(1, available / (numberWidth + unitWidth + 4))
  const midY = 255
  text(ctx, number, x, midY, available, 96 * scale, 600, colors.ink, 'left', 'Fredoka')
  if (unit) {
    text(ctx, unit, x + (numberWidth + 4) * scale, midY + 13 * scale, available, 54 * scale, 600, colors.ink, 'left', 'Fredoka')
  }
  if (tier) {
    drawTier(ctx, tier, x + (numberWidth + unitWidth + 4) * scale + 20, midY, tierWidth)
  }
}

function drawTable(ctx, payload) {
  const hasProjection = Boolean(payload.projected)
  const metric = payload.metricMode === 'rating' ? 'Rating' : 'Roll'
  const columns = [
    { key: 'stat', label: 'Enchant line', x: 80, width: hasProjection ? 385 : 620, align: 'left' },
    { key: 'value', label: payload.current.levelLabel || 'Value', x: hasProjection ? 590 : 882, width: hasProjection ? 105 : 160 },
    { key: 'currentMetric', label: metric, x: hasProjection ? 734 : 1120, width: hasProjection ? 124 : 210, color: colors.current },
  ]

  if (hasProjection) {
    columns.push(
      { key: 'projectedValue', label: payload.projected.levelLabel?.split(' ')[0] || 'Projected', x: 926, width: 172 },
      { key: 'projectedMetric', label: metric, x: 1120, width: 174, color: colors.projected },
    )
  }

  const panelHeight = lineRowsY - panelTop + payload.lines.length * lineRowHeight + 12
  box(ctx, 40, panelTop + 6, 1120, panelHeight, 36, colors.ink)
  box(ctx, 40, panelTop, 1120, panelHeight, 36, colors.white, colors.ink, 3)
  for (const { label, x, width, align } of columns) {
    text(ctx, label, x, 358, width, 24, 700, colors.muted, align ?? 'right')
  }

  payload.lines.forEach((line, index) => {
    const rowY = lineRowsY + index * lineRowHeight
    ctx.fillStyle = colors.line
    ctx.fillRect(80, rowY, 1040, 2)
    for (const { key, x, width, color, align } of columns) {
      const weight = color ? 900 : key === 'stat' ? 700 : 500
      text(ctx, compactRange(line[key]), x, rowY + lineRowHeight / 2, width, 29, weight, color ?? colors.ink, align ?? 'right')
    }
  })
}

export function drawGearSnapshot(ctx, payload, assets = {}) {
  if (!ctx) {
    throw new Error('Canvas 2D is not available.')
  }

  const normalizedPayload = normalizeGearSnapshotPayload(payload)
  const { current, projected, metricMode, itemName, lines } = normalizedPayload
  const layout = getGearSnapshotLayout(lines.length)
  const metric = metricMode === 'rating' ? 'Rating' : 'Score'
  const label = `${current.levelLabel || 'Current'} · ${metric}`

  ctx.save()
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  drawBackdrop(ctx, layout.height, assets.hero)
  drawItem(ctx, itemName, assets.item)
  drawResult(ctx, current, label, 62, projected ? 300 : 660)
  if (projected) {
    drawResult(ctx, projected, projected.levelLabel || 'Projected', 390, 392)
  }
  drawTable(ctx, normalizedPayload)
  text(ctx, 'Unofficial calculator  ·  LaTale artwork © Actoz Soft', 600, layout.legalY - 6, 1060, 19, 500, colors.muted, 'center')
  ctx.restore()

  return { layout, payload: normalizedPayload }
}

async function loadSnapshotAsset(loadImage, source) {
  if (!source || typeof loadImage !== 'function') {
    return null
  }

  try {
    return await loadImage(source)
  }
  catch {
    return null
  }
}

export async function renderGearSnapshotCanvas(payload, options = {}) {
  if (typeof options.createCanvas !== 'function') {
    throw new TypeError('A canvas factory is required.')
  }

  const normalizedPayload = normalizeGearSnapshotPayload(payload)
  const layout = getGearSnapshotLayout(normalizedPayload.lines.length)
  const canvas = await options.createCanvas(layout.width, layout.height)

  if (!canvas) {
    throw new Error('Canvas is not available.')
  }

  canvas.width = layout.width
  canvas.height = layout.height
  const ctx = canvas.getContext?.('2d') ?? null
  if (!ctx) {
    throw new Error('Canvas 2D is not available.')
  }

  const explicitAssets = options.assets ?? {}
  const hasExplicitHero = Object.prototype.hasOwnProperty.call(explicitAssets, 'hero')
  const hasExplicitItem = Object.prototype.hasOwnProperty.call(explicitAssets, 'item')
  const [heroImage, itemImage] = await Promise.all([
    hasExplicitHero
      ? explicitAssets.hero
      : loadSnapshotAsset(options.loadImage, options.heroSource ?? gearSnapshotAssets.hero),
    hasExplicitItem
      ? explicitAssets.item
      : loadSnapshotAsset(options.loadImage, normalizedPayload.itemImage),
  ])

  drawGearSnapshot(ctx, normalizedPayload, {
    hero: heroImage,
    item: itemImage,
  })
  return canvas
}
