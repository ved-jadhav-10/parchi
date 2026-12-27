// Reading printed text out of a picture with tesseract.js, in this browser. All its files come from this site.
import { createWorker, PSM, type Worker as Reader } from 'tesseract.js'
import { vendor } from './assets'
import { rowOf } from './lines'
import type { Row } from './types'

export interface Ocr {
  /** `scattered` looks for text wherever it is, for pages the usual layout reading makes nothing of */
  read(canvas: HTMLCanvasElement, page: number, scattered?: boolean): Promise<{ rows: Row[]; confidence: number }>
  close(): Promise<void>
}

export async function createOcr(onProgress: (stage: 'getting' | 'reading', value: number) => void): Promise<Ocr> {
  const reader: Reader = await createWorker('eng', 1, {
    workerPath: vendor('tesseract/worker.min.js'),
    corePath: vendor('tesseract'),
    langPath: vendor('tesseract'),
    workerBlobURL: false,
    cacheMethod: 'none',
    logger: (m: { status: string; progress: number }) =>
      onProgress(m.status === 'recognizing text' ? 'reading' : 'getting', m.progress),
    // failures reject the call that caused them
    errorHandler: () => {},
  })

  return {
    async read(canvas, page, scattered = false) {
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
    },
    close: async () => void (await reader.terminate()),
  }
}
