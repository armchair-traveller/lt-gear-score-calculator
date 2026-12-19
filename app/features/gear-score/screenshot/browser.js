// Keep only small per-row previews after the read. The rest of the screen
// may include private chat, usernames, or other desktop windows.
function rowPreview(source, row) {
  const canvas = document.createElement('canvas')
  canvas.width = row.right - row.left + 1
  canvas.height = row.bottom - row.top + 1
  canvas.getContext('2d').drawImage(source, -row.left, -row.top)
  return canvas.toDataURL()
}

export async function readScreenshot(file, signal) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    throw new Error('Choose a PNG, JPEG, or WebP screenshot.')
  }
  const bitmap = await createImageBitmap(file).catch(() => null)
  if (!bitmap) throw new Error('Could not open this file. Try a different screenshot.')
  const { width, height } = bitmap
  const canvas = document.createElement('canvas')
  try {
    signal.throwIfAborted()
    if (width > 8192 || height > 8192 || width * height > 20_000_000) {
      throw new Error('This screenshot is too large. Crop it to the item tooltip and try again.')
    }
    canvas.width = width
    canvas.height = height
    canvas.getContext('2d').drawImage(bitmap, 0, 0)
  } finally {
    bitmap.close()
  }

  const pixels = canvas.getContext('2d').getImageData(0, 0, width, height)
  const worker = new Worker(new URL('./scan.worker.js', import.meta.url), { type: 'module' })
  try {
    const tooltips = await new Promise((resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true })
      worker.onmessage = event => resolve(event.data)
      worker.onerror = () => reject(new Error('Could not start the screenshot reader. Reload and try again.'))
      worker.postMessage(pixels, [pixels.data.buffer])
    })
    if (!tooltips.length) {
      throw new Error('No enchant lines found. Include the English item tooltip with its “Lv.” rows, at the original size if possible.')
    }
    for (const { lines } of tooltips) {
      for (const line of lines) line.preview = rowPreview(canvas, line.row)
    }
    return tooltips
  } finally {
    worker.terminate()
  }
}
