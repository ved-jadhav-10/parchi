/** A run of text with its place on the page. y is the top; units are whatever the page uses, the same for x and y. */
export interface Piece {
  text: string
  x: number
  y: number
  w: number
  h: number
  /** 0 to 100, from OCR only */
  conf?: number
}

export interface Box {
  x: number
  y: number
  w: number
  h: number
}

export interface Cell {
  text: string
  conf: number
  /** where the column begins and ends on the page */
  left?: number
  right?: number
}

/** One printed line, split where the gaps say a new column starts. */
export interface Row {
  cells: Cell[]
  box: Box
  page: number
}
