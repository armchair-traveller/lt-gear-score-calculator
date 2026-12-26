import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createCanvas,
  loadImage,
} from '@napi-rs/canvas'
import gears, { getGearImageKey, getGearPieceNames } from '../app/utils/gear.js'
import {
  drawGearSnapshot,
  gearSnapshotAssets,
  getGearSnapshotLayout,
  normalizeGearSnapshotPayload,
} from '../app/utils/snapshot-renderer.js'
import { renderGearSnapshot } from '../app/utils/snapshot.js'
import {
  getGearSnapshotItemAssetUrl,
  loadServerSnapshotImage,
  registerServerSnapshotFonts,
  renderGearSnapshotBuffer,
} from '../server/utils/gear-snapshot.js'

// Canvas caches fallback fonts on the first text measurement, even across canvases.
test.before(() => {
  assert.equal(registerServerSnapshotFonts(), true)
})

function createSnapshotPayload(lineCount = 5) {
  return {
    itemName: '[9999] Armor · Chestplate',
    itemImage: '',
    itemImageKey: 'Chestplate_9999.png',
    metricMode: 'score',
    current: {
      value: '77%',
      tier: 'A',
      levelLabel: 'Lv.2',
    },
    projected: {
      value: '92% – 98%',
      tier: 'SS',
      levelLabel: 'Lv.5 Ascended',
    },
    lines: Array.from({ length: lineCount }, (_, index) => ({
      stat: `Enchant stat ${index + 1}`,
      value: `${100 + index}`,
      currentMetric: `${70 + index}%`,
      projectedValue: `${120 + index} – ${130 + index}`,
      projectedMetric: `${90 + index}% – 100%`,
    })),
  }
}

function getPngDimensions(buffer) {
  assert.deepEqual([...buffer.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10])
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
  }
}

async function getExactColorRatio(buffer, hexColor) {
  const image = await loadImage(buffer)
  const canvas = createCanvas(image.width, image.height)
  const context = canvas.getContext('2d')
  context.drawImage(image, 0, 0)
  const pixels = context.getImageData(0, 0, image.width, image.height).data
  const [red, green, blue] = hexColor
    .match(/[\da-f]{2}/gi)
    .map(component => Number.parseInt(component, 16))
  let matchingPixels = 0

  for (let offset = 0; offset < pixels.length; offset += 4) {
    if (
      pixels[offset] === red
      && pixels[offset + 1] === green
      && pixels[offset + 2] === blue
      && pixels[offset + 3] === 255
    ) {
      matchingPixels += 1
    }
  }

  return matchingPixels / (image.width * image.height)
}

test('snapshot layout keeps the five-line PNG dimensions and caps excess lines', () => {
  assert.deepEqual(
    getGearSnapshotLayout(5),
    {
      width: 1200,
      height: 880,
      legalY: 860,
      linesY: 396,
      lineCount: 5,
    },
  )

  const normalized = normalizeGearSnapshotPayload(createSnapshotPayload(8))
  assert.equal(normalized.lines.length, 5)
})

test('snapshot artwork resolves locally without fetching the LaTale site', async () => {
  assert.equal(new URL(gearSnapshotAssets.hero).protocol, 'file:')
  const image = await loadServerSnapshotImage(gearSnapshotAssets.hero)
  assert.ok(image.width > 0 && image.height > 0)
})

test('rating snapshot keeps mixed levels and both ends of projected ranges', () => {
  const payload = {
    metricMode: 'rating',
    current: { value: '8.55%', levelLabel: 'Lv.2–4' },
    projected: { value: '9.99% ~ 10.90%', levelLabel: 'Lv.5 Ascended' },
    lines: [
      {
        stat: 'Lv.2 Maximum Damage',
        value: '220',
        currentMetric: '1.84%',
        projectedValue: '270 ~ 280',
        projectedMetric: '2.25% ~ 2.34%',
      },
    ],
  }
  const labels = []
  const ctx = createCanvas(1200, 560).getContext('2d')
  ctx.fillText = value => labels.push(value)
  drawGearSnapshot(ctx, payload)
  assert.ok(labels.includes('Lv.2–4 · Rating'))
  assert.ok(labels.includes('9.99–10.90'))
  assert.ok(labels.includes('Lv.2 Maximum Damage'))
  assert.ok(labels.includes('270–280'))
  assert.ok(labels.includes('2.25–2.34%'))
})

test('each gear piece resolves to its own local snapshot artwork', async () => {
  for (const type of Object.keys(gears)) {
    for (const piece of getGearPieceNames(type)) {
      const key = getGearImageKey(type, piece)
      const url = getGearSnapshotItemAssetUrl(key)
      assert.equal(url?.href, new URL(`../app/assets/${key}`, import.meta.url).href, key)
      const image = await loadServerSnapshotImage(url)
      assert.equal(image.width, 128, key)
      assert.equal(image.height, 128, key)
    }
  }
  assert.equal(getGearSnapshotItemAssetUrl('../background.png'), null)
  assert.equal(getGearSnapshotItemAssetUrl('toString'), null)
})

test('Node snapshot renderer creates a PNG with the bundled artwork and fonts', async () => {
  const buffer = await renderGearSnapshotBuffer(createSnapshotPayload())

  assert.ok(Buffer.isBuffer(buffer))
  assert.ok(buffer.length > 50_000)
  assert.deepEqual(getPngDimensions(buffer), {
    width: 1200,
    height: 880,
  })
  const scoreRatio = await getExactColorRatio(buffer, '#7054c2')
  const labelRatio = await getExactColorRatio(buffer, '#725870')
  assert.ok(
    scoreRatio > 0 && scoreRatio < 0.03,
    'score text must not expand into oversized solid shapes',
  )
  assert.ok(
    labelRatio > 0 && labelRatio < 0.03,
    'label text must not expand into oversized solid shapes',
  )
})

test('browser snapshot API still returns a PNG Blob', async () => {
  const originalDocument = globalThis.document
  const originalImage = globalThis.Image

  globalThis.document = {
    createElement() {
      const canvas = createCanvas(1, 1)
      canvas.toBlob = (callback) => {
        callback(new Blob([canvas.toBuffer('image/png')], { type: 'image/png' }))
      }
      return canvas
    },
  }
  delete globalThis.Image

  try {
    const blob = await renderGearSnapshot({
      ...createSnapshotPayload(1),
      itemImage: '',
      projected: null,
    })

    assert.ok(blob instanceof Blob)
    assert.equal(blob.type, 'image/png')
    assert.ok(blob.size > 25_000)

    const buffer = Buffer.from(await blob.arrayBuffer())
    assert.deepEqual(getPngDimensions(buffer), {
      width: 1200,
      height: 560,
    })
  }
  finally {
    if (originalDocument === undefined) {
      delete globalThis.document
    }
    else {
      globalThis.document = originalDocument
    }

    if (originalImage === undefined) {
      delete globalThis.Image
    }
    else {
      globalThis.Image = originalImage
    }
  }
})
