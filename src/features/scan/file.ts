// What a picked file is, from its first bytes, and the limits. No browser APIs beyond bytes.

export const MAX_PDF_BYTES = 15 * 1024 * 1024
export const MAX_IMAGE_BYTES = 25 * 1024 * 1024
export const MAX_PAGES = 5
export const MAX_PIXELS = 50_000_000

export type ScanProblem = 'tooBigPdf' | 'tooBigImage' | 'hugeImage' | 'encrypted' | 'broken' | 'heic' | 'notSupported' | 'failed' | 'needsInternet' | 'stalled'

export class ScanError extends Error {
  constructor(readonly problem: ScanProblem) {
    super(problem)
  }
}

export type FileKind = 'pdf' | 'image' | 'heic' | 'other'

const ascii = (bytes: Uint8Array, from: number, length: number) => String.fromCharCode(...bytes.subarray(from, from + length))

export function fileKind(head: Uint8Array): FileKind {
  // the header may sit after some junk at the start of a PDF
  if (ascii(head, 0, Math.min(head.length, 1024)).includes('%PDF-')) return 'pdf'
  if (ascii(head, 4, 4) === 'ftyp') {
    return /^(?:heic|heix|hevc|heim|heis|hevx|mif1|msf1)$/.test(ascii(head, 8, 4)) ? 'heic' : /^avi[fs]$/.test(ascii(head, 8, 4)) ? 'image' : 'other'
  }
  if (head[0] === 0xff && head[1] === 0xd8) return 'image'
  if (ascii(head, 1, 3) === 'PNG') return 'image'
  if (ascii(head, 0, 3) === 'GIF' || ascii(head, 0, 2) === 'BM') return 'image'
  if (ascii(head, 0, 4) === 'RIFF' && ascii(head, 8, 4) === 'WEBP') return 'image'
  return 'other'
}

/** Width times height for PNG and JPEG, read before decoding so that a huge picture is never unpacked. */
export function pixelCount(bytes: Uint8Array): number | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (ascii(bytes, 1, 3) === 'PNG' && bytes.length >= 24) return view.getUint32(16) * view.getUint32(20)
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null
  let at = 2
  while (at + 9 < bytes.length) {
    if (bytes[at] !== 0xff) return null
    const marker = bytes[at + 1]
    if (marker === 0xff) {
      at += 1
      continue
    }
    // start-of-frame markers carry the size
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return view.getUint16(at + 5) * view.getUint16(at + 7)
    }
    at += 2 + view.getUint16(at + 2)
  }
  return null
}
