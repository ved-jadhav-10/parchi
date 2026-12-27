// Positioned pieces of text -> printed lines with their columns. No browser, no React.
import type { Box, Cell, Piece, Row } from './types'

/** Gaps, as a share of the letter height. */
const SAME_WORD = 0.15
const NEW_COLUMN = 1.4

const boxOf = (pieces: Piece[]): Box => {
  const x = Math.min(...pieces.map((p) => p.x))
  const y = Math.min(...pieces.map((p) => p.y))
  return { x, y, w: Math.max(...pieces.map((p) => p.x + p.w)) - x, h: Math.max(...pieces.map((p) => p.y + p.h)) - y }
}

/** Some PDFs keep a whole row in one string, padded with spaces or drawn with bars. */
const splitPadded = (text: string) => text.split(/\s{3,}|\s*[|¦]\s*|\t+/)

/** One line's pieces, left to right, as columns of words. */
export function rowOf(line: Piece[], page: number): Row | null {
  const pieces = line.filter((p) => p.text.trim()).sort((a, b) => a.x - b.x)
  if (!pieces.length) return null
  const columns: { text: string; confs: number[]; left: number; right: number }[] = []
  let end = -Infinity
  for (const p of pieces) {
    const gap = p.x - end
    const last = columns[columns.length - 1]
    splitPadded(p.text).forEach((part, i) => {
      const text = part.trim()
      if (!text) return
      const conf = p.conf ?? 100
      if (i > 0 || !last || gap > NEW_COLUMN * p.h) columns.push({ text, confs: [conf], left: p.x, right: p.x + p.w })
      else {
        // "Dolo 6" + "50" drawn as two pieces is one number
        // OCR hands over whole words; only a PDF draws one word in parts
        const tight = p.conf === undefined && gap < SAME_WORD * p.h && !/\s$/.test(last.text) && !/^\s/.test(p.text)
        const current = columns[columns.length - 1]
        current.text += (tight ? '' : ' ') + text
        current.confs.push(conf)
        current.right = p.x + p.w
      }
    })
    end = Math.max(end, p.x + p.w)
  }
  const cells: Cell[] = columns.map((c) => ({ text: c.text, conf: c.confs.reduce((a, b) => a + b, 0) / c.confs.length, left: c.left, right: c.right }))
  return cells.length ? { cells, box: boxOf(pieces), page } : null
}

/** For text with no line breaks of its own (a PDF): pieces whose middles are level make one line. */
export function rowsFromPieces(pieces: Piece[], page = 1): Row[] {
  const sorted = pieces.filter((p) => p.text.trim()).sort((a, b) => a.y + a.h / 2 - (b.y + b.h / 2))
  const lines: Piece[][] = []
  let middle = 0
  for (const p of sorted) {
    const centre = p.y + p.h / 2
    const line = lines[lines.length - 1]
    if (line && Math.abs(centre - middle) < 0.5 * Math.min(p.h, line[line.length - 1].h)) line.push(p)
    else {
      lines.push([p])
      middle = centre
    }
  }
  return lines.map((l) => rowOf(l, page)).filter((r): r is Row => r !== null)
}
