// Reading printed text out of a picture with tesseract.js, in this browser. All its files come from this site.
import { createWorker, PSM, type Worker as Reader } from 'tesseract.js'
import { vendor } from './assets'
import { ScanError } from './file'
import { rowOf } from './lines'
import type { Row } from './types'

export interface Ocr {
  /** `scattered` looks for text wherever it is, for pages the usual layout reading makes nothing of */
  read(canvas: HTMLCanvasElement, page: number, scattered?: boolean): Promise<{ rows: Row[]; confidence: number }>
  close(): Promise<void>
}

/** What the reader says when one of its files did not arrive; a worker script that did not says nothing at all. */
export const isDownloadFailure = (error: unknown): boolean => {
  const said = String((error as Error | undefined)?.message ?? error ?? '')
  return said === '' || said === 'undefined' || /network|fetch|importScripts/i.test(said)
}

/** `signal` stops the reader at any point, also while it is still starting. */
export async function createOcr(onProgress: (stage: 'getting' | 'reading', value: number) => void, signal: AbortSignal): Promise<Ocr> {
  let spawned: globalThis.Worker | undefined
  // tesseract.js leaves some calls unsettled when something goes wrong, so each is raced against this
  let fail!: (e: unknown) => void
  const failure = new Promise<never>((_, reject) => (fail = reject))
  failure.catch(() => {})
  const stop = () => {
    spawned?.terminate()
    fail(new ScanError('failed'))
  }
  signal.addEventListener('abort', stop, { once: true })

  // It gives no hold on its worker until that has started, so the worker is noted as it is made.
  const Native = globalThis.Worker
  globalThis.Worker = class extends Native {
    constructor(url: string | URL, options?: WorkerOptions) {
      super(url, options)
      spawned = this
    }
  }
  let starting: Promise<Reader>
  try {
    signal.throwIfAborted()
    starting = createWorker('eng', 1, {
      workerPath: vendor('tesseract/worker.min.js'),
      corePath: vendor('tesseract'),
      langPath: vendor('tesseract'),
      workerBlobURL: false,
      cacheMethod: 'none',
      logger: (m: { status: string; progress: number }) =>
        onProgress(m.status === 'recognizing text' ? 'reading' : 'getting', m.progress),
      errorHandler: (e: unknown) => fail(e),
    })
  } finally {
    // the worker is made before createWorker first waits, so nothing else is caught by this
    globalThis.Worker = Native
  }
  spawned?.addEventListener('error', (e) => fail((e as ErrorEvent).message))

  let reader: Reader
  try {
    reader = await Promise.race([starting, failure])
  } catch (e) {
    stop()
    throw new ScanError(!navigator.onLine || isDownloadFailure(e) ? 'needsInternet' : 'failed')
  }

  const read = async (canvas: HTMLCanvasElement, page: number, scattered: boolean) => {
    // thresholding by neighbourhood ('2') also copes with boxes within boxes, shadows and uneven light
    await reader.setParameters({ tessedit_pageseg_mode: scattered ? PSM.SPARSE_TEXT : PSM.AUTO, thresholding_method: scattered ? '2' : '0' } as Parameters<Reader['setParameters']>[0])
    const { data } = await reader.recognize(canvas, {}, { blocks: true, text: false })
    const rows: Row[] = []
    for (const block of data.blocks ?? [])
      for (const paragraph of block.paragraphs)
        for (const line of paragraph.lines) {
          // table rules and specks come out as single marks the engine does not believe
          const words = line.words.filter((w) => w.confidence > 20)
          // a tilted line has a tall box, so column gaps are judged by the height of a usual word
          const height = words.map((w) => w.bbox.y1 - w.bbox.y0).sort((a, b) => a - b)[words.length >> 1]
          const row = rowOf(
            words.map((w) => ({
                text: w.text,
                x: w.bbox.x0,
                y: w.bbox.y0,
                w: w.bbox.x1 - w.bbox.x0,
                h: height,
                conf: w.confidence,
              })),
            page,
          )
          if (row) rows.push({ ...row, box: { x: line.bbox.x0, y: line.bbox.y0, w: line.bbox.x1 - line.bbox.x0, h: line.bbox.y1 - line.bbox.y0 } })
        }
    return { rows, confidence: data.confidence }
  }

  return {
    read: (canvas, page, scattered = false) => Promise.race([read(canvas, page, scattered), failure]),
    close: async () => {
      signal.removeEventListener('abort', stop)
      await reader.terminate()
    },
  }
}
