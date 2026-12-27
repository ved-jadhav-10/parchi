// Pictures: decode, turn upright, shrink, and make the letters stand out. Browser only.
import { fileKind, MAX_PIXELS, pixelCount, ScanError } from './file'
import type { Box } from './types'

const LONGEST = 2400
/** Smaller pictures are enlarged, because the reader needs letters about 20 px high or more. */
const SHORTEST_GOOD = 1600

export function makeCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width))
  canvas.height = Math.max(1, Math.round(height))
  return canvas
}

export const context = (canvas: HTMLCanvasElement) => canvas.getContext('2d', { willReadFrequently: true })!

/** Grey, with the darkest and lightest 1% pushed to black and white. */
export function stretchContrast(canvas: HTMLCanvasElement): void {
  const ctx = context(canvas)
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const { data } = image
  const seen = new Uint32Array(256)
  for (let i = 0; i < data.length; i += 4) {
    const grey = (data[i] * 299 + data[i + 1] * 587 + data[i + 2] * 114) / 1000
    data[i] = grey
    seen[data[i]]++
  }
  const edge = data.length / 4 / 100
  let low = 0
  let high = 255
  for (let n = 0; low < 255 && (n += seen[low]) <= edge; ) low++
  for (let n = 0; high > 0 && (n += seen[high]) <= edge; ) high--
  const scale = 255 / Math.max(1, high - low)
  for (let i = 0; i < data.length; i += 4) data[i] = data[i + 1] = data[i + 2] = (data[i] - low) * scale
  ctx.putImageData(image, 0, 0)
}

export async function loadImage(file: Blob): Promise<HTMLCanvasElement> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  if ((pixelCount(bytes) ?? 0) > MAX_PIXELS) throw new ScanError('hugeImage')
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new ScanError(fileKind(bytes) === 'heic' ? 'heic' : 'broken')
  }
  try {
    if (bitmap.width * bitmap.height > MAX_PIXELS) throw new ScanError('hugeImage')
    const long = Math.max(bitmap.width, bitmap.height)
    const scale = long > LONGEST ? LONGEST / long : long < SHORTEST_GOOD ? Math.min(2, SHORTEST_GOOD / long) : 1
    const canvas = makeCanvas(bitmap.width * scale, bitmap.height * scale)
    const ctx = context(canvas)
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    return canvas
  } finally {
    bitmap.close()
  }
}

/** The part of the picture that holds one line, to show beside what was read. */
export function cropLine(canvas: HTMLCanvasElement, box: Box): string {
  const pad = box.h * 0.4
  const x = Math.max(0, box.x - pad)
  const y = Math.max(0, box.y - pad)
  const w = Math.min(canvas.width - x, box.w + pad * 2)
  const h = Math.min(canvas.height - y, box.h + pad * 2)
  const scale = Math.min(1, 640 / w)
  const out = makeCanvas(w * scale, h * scale)
  context(out).drawImage(canvas, x, y, w, h, 0, 0, out.width, out.height)
  return out.toDataURL('image/jpeg', 0.8)
}
