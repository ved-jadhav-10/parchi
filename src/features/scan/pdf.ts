// PDFs: the text layer where there is one, a picture of the page where there is not. Browser only.
// The legacy build, because many phones in use are some versions behind.
import { getDocument, GlobalWorkerOptions, OPS, Util, type PDFPageProxy } from 'pdfjs-dist/legacy/build/pdf.mjs'
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'
import { vendor } from './assets'
import { MAX_PAGES, ScanError } from './file'
import { context, makeCanvas } from './image'
import type { Piece } from './types'

GlobalWorkerOptions.workerSrc = workerUrl

export interface PdfPage {
  /** empty when the page has to be read as a picture */
  pieces: Piece[]
  /** the text layer was itself made by a scanner's OCR, so it is no more certain than a photo */
  scanned: boolean
  render(): Promise<HTMLCanvasElement>
}

export interface Pdf {
  pages: number
  totalPages: number
  page(n: number): Promise<PdfPage>
  close(): Promise<void>
}

/** Fewer letters than this is a stamp or a page number over a scanned picture. */
const ENOUGH_LETTERS = 20

async function textPieces(page: PDFPageProxy): Promise<Piece[]> {
  const viewport = page.getViewport({ scale: 1 })
  const { items } = await page.getTextContent()
  return items.flatMap((item) => {
    if (!('str' in item) || !item.str.trim()) return []
    const m = Util.transform(viewport.transform, item.transform)
    const h = Math.hypot(m[2], m[3]) || item.height
    return [{ text: item.str, x: m[4], y: m[5] - h, w: item.width, h }]
  })
}

/** Scanner apps lay their OCR text over the picture in the invisible drawing mode. */
async function hasInvisibleText(page: PDFPageProxy): Promise<boolean> {
  const { fnArray, argsArray } = await page.getOperatorList()
  return fnArray.some((fn, i) => fn === OPS.setTextRenderingMode && argsArray[i]?.[0] === 3)
}

export async function openPdf(data: Uint8Array): Promise<Pdf> {
  const task = getDocument({
    data,
    wasmUrl: vendor('pdfjs/wasm/'),
    cMapUrl: vendor('pdfjs/cmaps/'),
    cMapPacked: true,
    standardFontDataUrl: vendor('pdfjs/standard_fonts/'),
  })
  const doc = await task.promise.catch(async (e: unknown) => {
    await task.destroy()
    throw new ScanError((e as Error)?.name === 'PasswordException' ? 'encrypted' : 'broken')
  })
  return {
    pages: Math.min(doc.numPages, MAX_PAGES),
    totalPages: doc.numPages,
    async page(n) {
      const page = await doc.getPage(n)
      const pieces = await textPieces(page)
      const letters = pieces.reduce((sum, p) => sum + p.text.replace(/\s/g, '').length, 0)
      return {
        pieces: letters >= ENOUGH_LETTERS ? pieces : [],
        scanned: letters >= ENOUGH_LETTERS && (await hasInvisibleText(page)),
        async render() {
          const size = page.getViewport({ scale: 1 })
          const viewport = page.getViewport({ scale: 2200 / Math.max(size.width, size.height) })
          const canvas = makeCanvas(viewport.width, viewport.height)
          await page.render({ canvas, canvasContext: context(canvas), viewport }).promise
          return canvas
        },
      }
    },
    close: () => task.destroy(),
  }
}
