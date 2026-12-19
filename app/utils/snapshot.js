import { renderGearSnapshotCanvas } from './snapshot-renderer.js'

const browserImageCache = new Map()

function canvasToBlob(canvas) {
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob((blob) => {
        if (blob) {
          resolve(blob)
        }
        else {
          reject(new Error('Could not create snapshot image.'))
        }
      }, 'image/png')
    }
    catch (error) {
      reject(error)
    }
  })
}

function createBrowserCanvas(width, height) {
  if (typeof document === 'undefined') {
    throw new Error('Canvas 2D is not available in this browser.')
  }

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas
}

function loadBrowserImageUncached(src, timeoutMs = 6000) {
  if (!src || typeof Image === 'undefined') {
    return Promise.resolve(null)
  }

  return new Promise((resolve) => {
    let settled = false
    let timeoutId
    const image = new Image()
    image.crossOrigin = 'anonymous'

    const finish = (result) => {
      if (settled) {
        return
      }

      settled = true
      clearTimeout(timeoutId)
      image.onload = null
      image.onerror = null
      resolve(result)
    }

    image.onload = () => finish(image)
    image.onerror = () => finish(null)
    timeoutId = setTimeout(() => finish(null), timeoutMs)

    try {
      image.src = src
    }
    catch {
      finish(null)
    }
  })
}

function loadBrowserSnapshotImage(src) {
  if (!src) {
    return Promise.resolve(null)
  }

  if (typeof src !== 'string') {
    return loadBrowserImageUncached(src)
  }

  if (!browserImageCache.has(src)) {
    browserImageCache.set(src, loadBrowserImageUncached(src))
  }

  return browserImageCache.get(src)
}

async function waitForSnapshotFonts() {
  if (typeof document === 'undefined' || !document.fonts) {
    return
  }

  try {
    // Keep the exported PNG in sync with Discord without loading these fonts on page open.
    await Promise.all([
      import('@fontsource/geist/latin-500.css'),
      import('@fontsource/geist/latin-700.css'),
      import('@fontsource/geist/latin-900.css'),
    ])
    await Promise.all([
      document.fonts.load('600 42px "Fredoka"'),
      ...[500, 700, 900].map(weight => document.fonts.load(`${weight} 24px "Geist"`)),
    ])
  }
  catch {
    // The renderer's font stacks provide local fallbacks.
  }
}

export async function renderGearSnapshot(payload) {
  if (typeof document === 'undefined') {
    throw new Error('Canvas 2D is not available in this browser.')
  }

  await waitForSnapshotFonts()
  const canvas = await renderGearSnapshotCanvas(payload, {
    createCanvas: createBrowserCanvas,
    loadImage: loadBrowserSnapshotImage,
  })
  return canvasToBlob(canvas)
}
