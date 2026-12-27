// One picked file -> suggestions. The reader and the PDF library are only fetched from here.
import type { IdentifiedItem } from '../../shared/types'
import { fileKind, MAX_IMAGE_BYTES, MAX_PDF_BYTES, ScanError } from './file'
import { cropLine, loadImage, stretchContrast } from './image'
import { rowsFromPieces } from './lines'
import type { Ocr } from './ocr'
import { suggestItems, type Suggestion } from './suggest'
import type { Row } from './types'

const MIN_PAGE_CONF = 35

/** With no news for this long, reading is given up. */
const STALL_MS = 60_000
/** Fetching the reader's files reports nothing between the start and end of each, and the largest is 4 MB. */
const STALL_GETTING_MS = 180_000

export type Stage = 'opening' | 'getting' | 'reading' | 'matching'

export interface Progress {
  stage: Stage
  /** 0 to 1 over the whole job */
  value: number
  page?: number
  pages?: number
}

export interface Found extends Suggestion {
  /** the printed line as it was read */
  line: string
  /** the picture of that line, for text read from a picture */
  crop?: string
}

export interface ScanResult {
  found: Found[]
  /** some of it was read from a picture */
  fromPicture: boolean
  /** a PDF with more pages than are read */
  pagesLeftOut: number
}

export interface ReadOptions {
  identify(text: string): Promise<IdentifiedItem>
  signal: AbortSignal
  onProgress(p: Progress): void
}

/** Reading stops as soon as the user cancels, even in the middle of a step that cannot itself be stopped. */
export function readFile(file: File, { identify, signal, onProgress }: ReadOptions): Promise<ScanResult> {
  const closers: (() => Promise<unknown>)[] = []
  const stop = () => {
    for (const close of closers.splice(0)) void close().catch(() => {})
  }
  // cancelled by the person, or given up on for saying nothing
  const control = new AbortController()
  signal.addEventListener('abort', () => control.abort(signal.reason), { once: true })
  const stopped = () => control.signal.throwIfAborted()
  let quiet: ReturnType<typeof setTimeout> | undefined
  const report = (progress: Progress) => {
    if (control.signal.aborted) return
    clearTimeout(quiet)
    quiet = setTimeout(() => control.abort(new ScanError('stalled')), progress.stage === 'getting' ? STALL_GETTING_MS : STALL_MS)
    onProgress(progress)
  }
  /** A part of the app that did not arrive is a failed download like any other. */
  const fetched = <T>(part: Promise<T>) =>
    part.catch(() => {
      throw new ScanError('needsInternet')
    })

  async function work(): Promise<ScanResult> {
    report({ stage: 'opening', value: 0.02 })
    const kind = fileKind(new Uint8Array(await file.slice(0, 1024).arrayBuffer()))
    if (kind === 'other') throw new ScanError('notSupported')
    if (file.size > (kind === 'pdf' ? MAX_PDF_BYTES : MAX_IMAGE_BYTES)) throw new ScanError(kind === 'pdf' ? 'tooBigPdf' : 'tooBigImage')

    const rows: Row[] = []
    const pictures = new Map<Row, HTMLCanvasElement>()
    const uncertain = new Set<Row>()
    let pages = 1
    let pagesLeftOut = 0
    let page = 1
    let ocr: Ocr | null = null
    let fromPicture = false

    const share = (within: number) => (page - 1 + within) / pages
    const readPicture = async (canvas: HTMLCanvasElement) => {
      fromPicture = true
      if (!ocr) {
        report({ stage: 'getting', value: share(0.1) })
        const { createOcr } = await fetched(import('./ocr'))
        const made = await createOcr(
          (stage, v) => report({ stage, value: share(stage === 'reading' ? 0.4 + v * 0.55 : 0.1 + v * 0.3), page, pages }),
          control.signal,
        )
        if (control.signal.aborted) void made.close()
        stopped()
        closers.push(() => made.close())
        ocr = made
      }
      report({ stage: 'reading', value: share(0.4), page, pages })
      stretchContrast(canvas)
      const attempt = async (scattered: boolean) => {
        const read = await ocr!.read(canvas, page, scattered)
        stopped()
        // a page the reader barely believes is noise or handwriting: offer nothing from it
        return read.confidence < MIN_PAGE_CONF ? [] : read.rows
      }
      let read = await attempt(false)
      // Tables with rules and print on a grey strip are sometimes taken for pictures; look again for loose text.
      if (!(await suggestItems(read, identify, { ocr: () => true })).length) read = await attempt(true)
      for (const row of read) {
        rows.push(row)
        pictures.set(row, canvas)
        uncertain.add(row)
      }
    }

    if (kind === 'pdf') {
      const { openPdf } = await fetched(import('./pdf'))
      const pdf = await openPdf(new Uint8Array(await file.arrayBuffer()))
      closers.push(() => pdf.close())
      stopped()
      pages = pdf.pages
      pagesLeftOut = pdf.totalPages - pdf.pages
      for (; page <= pages; page++) {
        report({ stage: 'opening', value: share(0.05), page, pages })
        const current = await pdf.page(page)
        stopped()
        if (current.pieces.length) {
          for (const row of rowsFromPieces(current.pieces, page)) {
            rows.push(row)
            if (current.scanned) uncertain.add(row)
          }
        } else await readPicture(await current.render())
      }
    } else {
      await readPicture(await loadImage(file))
    }

    report({ stage: 'matching', value: 0.97 })
    const suggestions = await suggestItems(rows, identify, { ocr: (row) => uncertain.has(row) })
    stopped()
    const found = suggestions.map((s) => {
      const picture = pictures.get(s.row)
      return { ...s, line: s.row.cells.map((c) => c.text).join('  '), ...(picture ? { crop: cropLine(picture, s.box) } : {}) }
    })
    return { found, fromPicture: fromPicture || uncertain.size > 0, pagesLeftOut }
  }

  return new Promise<ScanResult>((resolve, reject) => {
    control.signal.addEventListener('abort', () => reject(control.signal.reason), { once: true })
    work()
      .then(resolve, (e: unknown) => reject(e instanceof ScanError || control.signal.aborted ? e : new ScanError('failed')))
      .finally(stop)
  }).finally(() => {
    clearTimeout(quiet)
    stop()
  })
}
