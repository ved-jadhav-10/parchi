// Lines -> the suggestions shown after a scan. Nothing here reads files or draws anything.
import { distance } from 'fastest-levenshtein'
import type { IdentifiedItem, Ingredient } from '../../shared/types'
import { hasMedicineSign, NAME_HEADING, namesIn, STRENGTH_UNIT, type NameLine } from './clean'
import type { Box, Row } from './types'

export interface Suggestion {
  /** what goes on the list when this is added */
  query: string
  item: IdentifiedItem
  row: Row
  /** the part of the line the name was read from */
  box: Box
  /** ticked before the user touches it */
  ticked: boolean
}

export interface SuggestOptions {
  /** the text was read from a picture, so no letter of it is certain and nothing is ticked */
  ocr(row: Row): boolean
}

/** Below this the OCR engine itself does not trust what it read. */
const MIN_CONF = 60
const MIN_CONF_UNKNOWN = 75

const firstWord = (name: string) =>
  name.toLowerCase().replace(/^(?:(?:tab|tabs|tablet|cap|caps|capsule|syp|syr|syrup|inj|oint|drops?|susp|cream|gel)\b\.?|[tc]\.)\s*/, '').split(/[^\p{L}\p{M}]+/u)[0]

/** Whether the first word read is at most one letter off the name it was matched to. */
function near(query: string, item: IdentifiedItem): boolean {
  const word = firstWord(query)
  if (word.length < 5) return false
  return [item.name, ...item.candidates.map((c) => c.name)].some((name) => !!name && distance(word, firstWord(name)) <= 1)
}

interface Read {
  line: NameLine
  item: IdentifiedItem
  row: Row
}

function worthShowing({ line, item }: Read, ocr: boolean): boolean {
  if (ocr && line.conf < (item.status === 'unknown' ? MIN_CONF_UNKNOWN : MIN_CONF)) return false
  if (item.status === 'sure') return true
  const strong = line.marked || (line.billRow && line.hasNumber)
  // A guess needs the line to look like a medicine, or names, places and headings would be offered as look-alikes.
  if (item.status === 'confirm') {
    return strong || (line.billRow && near(line.query, item)) || (near(line.query, item) && !item.notes.some((n) => n.code === 'read_as_maybe_missing'))
  }
  return strong && firstWord(line.query).length >= 3
}

/** A form word, a unit, or a known name with a number: nothing else on the line is as likely to be the medicine. */
const plainlyAName = ({ line, item }: Read) =>
  line.formWord || STRENGTH_UNIT.test(line.query) || (line.hasNumber && item.status !== 'unknown')

/** Makers are printed in a column of their own on bills, and some begin or are the name of a listed product. */
const MAKERS = new Set(
  ('abbott ajanta alem alembic alkem aristo bayer cadila cipla emcure eris fdc glen glenmark gsk hetero indoco intas ipca ' +
    'leeford lupin macleods mankind medley merck micro mylan natco novartis pfizer sanofi sun systopic torrent unichem usv ' +
    'wockhardt zydus').split(' '),
)

/** A maker's name alone is dropped, unless it is just what a listed product with a known strength is called. */
const isMakerOnly = ({ line, item }: Read) =>
  MAKERS.has(line.query.toLowerCase().replace(/[^a-z]/g, '')) &&
  !(item.status === 'sure' && item.ingredients.some((i) => i.mg > 0 || i.other_unit))

const rank = (r: Read) => (r.item.status === 'sure' ? 2 : r.item.status === 'confirm' ? 1 : 0)

/** The left and right edges of the column a heading names. */
interface Column {
  from: number
  to: number
}

function headingColumn(row: Row): Column | null {
  if (row.cells.length < 2) return null
  const at = row.cells.findIndex((c) => NAME_HEADING.test(c.text.trim()))
  if (at < 0) return null
  const h = row.box.h
  return { from: (row.cells[at - 1]?.right ?? -Infinity) - h, to: (row.cells[at + 1]?.left ?? Infinity) - h / 2 }
}

const inColumn = (r: Read, column: Column) => r.line.left !== undefined && r.line.left >= column.from && r.line.left < column.to

const level = (a: Read, b: Read) => a.line.left !== undefined && b.line.left !== undefined && Math.abs(a.line.left - b.line.left) < 2 * a.row.box.h

/** Of each row's columns, the ones that are medicine names. */
function namesOfPage(rows: Row[], reads: Map<Row, Read[]>): Read[] {
  // what the plain names have in common is where they stand, which places the less plain ones
  const anchors = [...reads.values()].flat().filter(plainlyAName)
  const chosen: Read[] = []
  let column: Column | null = null
  for (const row of rows) {
    const heading = headingColumn(row)
    if (heading) {
      column = heading
      continue
    }
    const here = reads.get(row) ?? []
    if (!here.length) continue
    const headed = column ? here.filter((r) => inColumn(r, column!)) : []
    if (headed.length) chosen.push(...headed, ...here.filter((r) => !headed.includes(r) && r.line.formWord))
    else if (here.some(plainlyAName)) chosen.push(...here.filter(plainlyAName))
    else {
      // one of them at most: the rest are makers, codes and remarks
      const placed = here.filter((r) => anchors.some((a) => level(a, r)))
      chosen.push((placed.length ? placed : here).reduce((best, r) => (rank(r) > rank(best) ? r : best)))
    }
  }
  return chosen
}

/** Whether what is in `part` is all in `whole`, at the same strength where `part` gives one. */
const within = (part: Ingredient[], whole: Ingredient[]) =>
  part.length > 0 && part.every((i) => whole.some((w) => w.id === i.id && (i.mg === 0 || i.mg === w.mg)))

/** How many lines under a brand can still be describing it. */
const CONTENTS_LINES = 5

/** "Rosuvastatin (10mg)" printed under "Rosuvas 10" is what is in it, not a second medicine. */
function withoutContents(chosen: Read[], rows: Row[]): Read[] {
  const contents = new Set<Read>()
  for (const brand of chosen) {
    if (brand.item.kind !== 'brand') continue
    let above = brand.row
    for (const row of rows.slice(rows.indexOf(brand.row) + 1, rows.indexOf(brand.row) + 1 + CONTENTS_LINES)) {
      if (row.page !== above.page || row.box.y - (above.box.y + above.box.h) > 2 * above.box.h) break
      above = row
      const under = chosen.filter((r) => r.row === row && level(brand, r))
      const other = under.find(
        (r) => r.item.kind !== 'generic' ? r.item.kind === 'brand' : r.line.ownItem || r.line.billRow || !within(r.item.ingredients, brand.item.ingredients),
      )
      if (other) break
      for (const r of under) if (r.item.kind === 'generic') contents.add(r)
    }
  }
  return chosen.filter((r) => !contents.has(r))
}

const amounts = (ingredients: Ingredient[]) => ingredients.map((i) => `${i.id}:${i.mg}`).sort().join('|')

const sameThing = ({ line, item }: Read) =>
  item.name === null ? `?${line.query.toLowerCase()}` : `${item.name.toLowerCase()}|${item.form ?? ''}|${amounts(item.ingredients)}`

/** The end of a name that ran over: a strength or a form, and nothing else ("5 TABLET", "650 mg"). */
const LEFTOVER = /^\d+(?:\.\d+)? ?(?:mg|mcg|µg|ml|gm?|%)?(?: ?(?:duo|forte|plus|sr|xl|tab|tabs|tablets?|cap|caps|capsules?|syrup))*$/i

/** The other end a name runs over with: a word that makes it another product ("DUO", "PLUS TABLET"). */
const TRAILING_MODIFIER = /^(?:duo|forte|plus|ds|sr|cr|xr|xl|od|mr)(?: (?:tab|tabs|tablets?|cap|caps|capsules?|syrup))?$/i

/** Whether the next printed line, in the same column, looks like the rest of this name. */
function wrapped({ line, row }: Read, rows: Row[]): boolean {
  const next = rows[rows.indexOf(row) + 1]
  if (!next || next.page !== row.page || next.box.y - (row.box.y + row.box.h) > row.box.h) return false
  return next.cells.some((c) => c.left !== undefined && line.left !== undefined && Math.abs(c.left - line.left) < row.box.h && (TRAILING_MODIFIER.test(c.text) || (!line.hasNumber && LEFTOVER.test(c.text))))
}

/** Something on the line, or under it, may be part of the name and was not read as part of it. */
function doubtful(read: Read, rows: Row[], names: Read[]): boolean {
  const { line, row } = read
  const taken = new Set(names.filter((r) => r.row === row).map((r) => r.line.cell))
  const others = row.cells.filter((c, i) => !taken.has(i) && (c.right === undefined || line.right === undefined || c.right > line.right))
  return (
    line.cutDoubt ||
    others.some((c) => STRENGTH_UNIT.test(c.text)) ||
    (!line.hasNumber && /^\d+(?:\.\d+)?$/.test(others[0]?.text ?? '')) ||
    wrapped(read, rows)
  )
}

export async function suggestItems(input: Row[], identify: (text: string) => Promise<IdentifiedItem>, options: SuggestOptions): Promise<Suggestion[]> {
  const rows = [...input].sort((a, b) => a.page - b.page || a.box.y - b.box.y)
  const known = new Map<string, IdentifiedItem>()
  const reads = new Map<Row, Read[]>()
  for (const row of rows) {
    if (headingColumn(row)) continue
    for (const line of namesIn(row)) {
      let item = known.get(line.query)
      if (!item) known.set(line.query, (item = await identify(line.query)))
      const read = { line, item, row }
      if (!isMakerOnly(read) && worthShowing(read, options.ocr(row))) reads.set(row, [...(reads.get(row) ?? []), read])
    }
  }
  const names = namesOfPage(rows, reads)

  // With no form word, strength, dose, expiry date or numbered brand anywhere, this is not a paper about medicines,
  // and whatever looked like a name in it is a coincidence.
  const aboutMedicines =
    rows.some(hasMedicineSign) ||
    names.some(
      ({ line, item }) =>
        item.status === 'sure' && ((item.kind === 'brand' && line.hasNumber) || item.kind === 'formulation' || item.kind === 'ayurvedic_product'),
    )
  if (!aboutMedicines) return []

  const found = new Map<string, Suggestion>()
  for (const read of withoutContents(names, rows)) {
    const { line, item, row } = read
    // Without a number on it, what was read may be only the start of the name, or the maker: it is never ticked.
    const ticked = !options.ocr(row) && item.status === 'sure' && line.hasNumber && !doubtful(read, rows, names)
    // a whole bill row shrunk to a phone's width cannot be read, so the picture holds just the name's column
    const box =
      line.left === undefined || line.right === undefined ? row.box : { x: line.left, y: row.box.y, w: line.right - line.left, h: row.box.h }
    const key = sameThing(read)
    const before = found.get(key)
    if (!before || (before.item.status !== 'sure' && item.status === 'sure')) found.set(key, { query: line.query, item, row, box, ticked })
  }
  return [...found.values()]
}
