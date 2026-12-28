// Which printed lines can be a medicine, and what part of the line is its name. No browser, no React.
import { parseList } from '../identify'
import type { Row } from './types'

/** Lines about people, places, papers and money. The whole line is dropped. */
const PERSONAL_OR_ADMIN =
  /\b(?:patient|pt\.? ?name|name ?[:-]|customer|age\b|sex\b|gender|male\b|female|m\.?b\.?b\.?s|b\.?a\.?m\.?s|m\.d\.|reg(?:n|d)?\.? ?no|clinic|hospital|nursing home|address|road\b|street\b|nagar\b|marg\b|colony\b|sector ?\d|floor\b|pin ?code|phone|ph ?[:.]|mob(?:ile)?\b|tel ?[:.]|e-?mail|www\.|https?:|gstin|[cs]?gst\b|d\.?l\.? ?no|licen[cs]e|invoice|bill ?(?:no|date|to)\b|cash memo|receipt|date ?[:-]|doctor|diagnosis|complaint|signature|pharmacist|thank|visit|sub ?total|total\b|amount|discount|net payable|round off|balance\b|upi\b)/i
const TITLED_PERSON = /^\s*(?:dr|mr|mrs|ms|smt|shri|master|baby)\b\.? *[A-Z\u0900-\u097F]/i
const CONTACT = /@|\+91|\d{10}|\b\d{3}[ -]\d{3}[ -]\d{4}\b|\b\d{5}[ -]\d{5}\b/

/** Words that open pack, table-heading and instruction text. Only the name column is tested. */
const NOT_A_NAME =
  /\b(?:mfg|mfd|manufactured|manufactur|marketed|expiry|exp\b|batch|b\.? ?no|m\.?r\.?p|price|qty|quantity|particulars|description|item name|medicine name|product name|rate\b|store\b|keep\b|protect|dosage|directed|physician|practitioner|schedule [a-z]\b|warning|caution|not to be|retail|prescription|sample|contains\b|colou?rs?\b|excipient|each\b|advice|advised|follow ?up|review\b|rx only|net (?:qty|content)|made in|ltd|limited|pvt|laborator|pharmaceuticals?|pharmacy|medical|chemists?|druggists?|healthcare|composition|for external use)/i

const FORM_WORD = /^(?:(?:tab|tabs|tablet|cap|caps|capsule|syp|syr|syrup|inj|oint|ointment|drops?|susp|cream|gel|lotion|inh)\b\.?|e\/d\b|[tc]\.(?=\s*[A-Za-z]{2}))/i
export const STRENGTH_UNIT = /\d\s*(?:mg|mcg|µg|gm?|ml|iu)\b|\d\s*%/i
/** Units only medicines are printed in; grams and millilitres are on any grocery bill. */
const DOSE_UNIT = /\d\s*(?:mg|mcg|µg|iu)\b/i
const AYURVEDIC = /\b(?:churna|churnam|vati|guggulu?|arishtam?|aristha|asava[m]?|kashayam|kwath|taila[m]?|lehyam|avaleha|ghrita|bhasma|ras)\b/i
const EXPIRY = /^(?:(?:0?[1-9]|1[0-2])[/-](?:20)?\d{2}|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[ /-]?(?:20)?\d{2})$/i
const DOSE_PATTERN = /(?:^|\s)[\d½] ?- ?[\d½] ?- ?[\d½]/
/** Signs on a line that the paper is about medicines. */
const MEDICINE_SIGN = /\b(?:rx|tab|tablets?|caps?|capsules?|rotacaps?|syp|syrup|inj|churna|od|bd|tds|sos|expiry|exp)\b|^[tc]\. ?[a-z]{2}/i
const LETTERS = /[A-Za-z]{3,}|[\u0900-\u097F]{2,}/
/** Words that fill a dose, timing or size column. A cell holding nothing else is not a name. */
const FILLER = /\b(?:tab|tabs|tablet|tablets|cap|caps|capsule|capsules|rotacap|rotacaps|syp|syrup|inj|drops?|days?|weeks?|months?|daily|once|twice|thrice|before|after|with|food|meals?|breakfast|lunch|dinner|morning|night|noon|evening|bedtime|when|needed|nos|strips?|pack|size)\b/gi
/** A column heading over the names. */
export const NAME_HEADING = /^(?:particulars?|items?(?: ?name| description)?|products?(?: ?name| description)?|description(?: of goods)?|medicines?(?: name)?|medications?|drugs?(?: name)?|name of (?:the )?(?:medicine|drug|item|product)s?)$/i

export interface NameLine {
  /** what is matched and, when added, put on the list */
  query: string
  conf: number
  /** which column of the row, and where it lies on the page */
  cell: number
  left?: number
  right?: number
  formWord: boolean
  /** a form word, a strength or a preparation name */
  marked: boolean
  /** the row has an expiry date, as a bill's item rows do */
  billRow: boolean
  hasNumber: boolean
  /** the cell has a serial number, form word or dose of its own, so it is a line of its own and not another's contents */
  ownItem: boolean
  /** words cut from the name that may belong to it */
  cutDoubt: boolean
}

export const isPersonalLine = (text: string): boolean =>
  PERSONAL_OR_ADMIN.test(text) || TITLED_PERSON.test(text) || CONTACT.test(text)

/** A serial number printed in the same column as the name. */
const SERIAL = /^\(?\d{1,2}[.):]\)?(?!\d)\s*|^\d{1,2} +(?=[A-Za-z]{3}|[TtCc]\.? ?[A-Za-z]{2})/

function tidy(cell: string): string {
  let t = cell
    .replace(/[\u2012-\u2015\u2212]/g, '-')
    .replace(/\.{2,}|…|_{2,}/g, ' ')
    // "1 - 0 - 1" is one dose pattern
    .replace(/\b([\d½]) ?- ?([\d½]) ?- ?(?=[\d½])/g, '$1-$2-')
    .replace(/\s+/g, ' ')
    // a dose pattern as a photo gets it wrong ("o-0-ix"): the name ends before it
    .replace(/(?<=\S) [\doil|½]{1,2}-[\doil|½]{1,2}-[\doil|½x]{1,3}(?= |$).*$/i, '')
    .trim()
  // bullets, and the specks a photo leaves at the start of a line
  t = t.replace(/^[^A-Za-z0-9\u0900-\u097F(]+/, '').replace(/^(?:rx\b[:.]?|medicines? ?[:-])\s*/i, '')
  t = t.replace(SERIAL, '')
  // "Pantoprazole Sodium eq. to Pantoprazole 40 mg" names the medicine last
  t = t.replace(/^.*\b(?:eq\.?|equivalent) to +/i, '')
  // strips print the pharmacopoeia and the form between the name and the strength
  if (/\b(?:I\.?P|B\.?P|U\.?S\.?P)\b/.test(t) && /\d|tablets?|capsules?/i.test(t)) {
    t = t.replace(/(?<=\s)(?:I\.?P\.?|B\.?P\.?|U\.?S\.?P\.?)(?=\s|$)/g, '')
    t = t.replace(/(?<=\S\s)(?:(?:film[- ]coated|uncoated) )?(?:tablets?|capsules?)\b/gi, '')
  }
  // pack sizes and counts
  t = t
    .replace(/\(\s*\d+ ?(?:tab|cap)[a-z]*\.?\s*\)/gi, '')
    .replace(/\b(?:strip|pack|box|bottle) of \d+.*$/i, '')
    .replace(/(?<=\S)\s+\d+ ?['’`] ?s\b.*$/i, '')
    .replace(/(?<=\S)\s+\d{1,2}s$/i, '')
    .replace(/(?<=\S)\s+(?:\d+ ?)?x ?\d+$/i, '')
    .replace(/(?<=\b(?:tab|tablet|tablets|capsule|capsules))\s+\d+$/i, '')
    .replace(/(?<=\d.*)\s+\d{1,2} ?(?:tabs?|tablets?|caps?|capsules?|nos?|strips?)\.?$/i, '')
  return t.replace(/\s+/g, ' ').replace(/[\s,.:;=+-]+$/, '').trim()
}

/** Words after the cut that are also part of brand names ("Oflox OD"). */
const MAYBE_NAME = /^(?:od|ds|mr|sr|cr|er|xl|xr|dt|md|forte|plus|duo)\b/i

function nameIn(cell: string): Pick<NameLine, 'query' | 'cutDoubt'> | null {
  let tidied = tidy(cell)
  // a numbered "T PAN" is a tablet of PAN; the number has just been taken off
  if (SERIAL.test(cell.replace(/^[^A-Za-z0-9(]+/, ''))) tidied = tidied.replace(/^([TtCc]) (?=[A-Za-z]{2})/, '$1. ')
  const [query] = parseList(tidied)
  if (!query || NOT_A_NAME.test(query) || query.split(/\s+/).length > 7) return null
  if (!LETTERS.test(query.replace(FORM_WORD, '').replace(FILLER, ''))) return null
  const at = tidied.indexOf(query)
  const cut = at < 0 ? '' : tidied.slice(at + query.length).replace(/^[\s,.:;-]+/, '')
  return { query, cutDoubt: MAYBE_NAME.test(cut) }
}

/** Whether anything on a line says the paper is about medicines. */
export const hasMedicineSign = (row: Row): boolean =>
  row.cells.some((c) => DOSE_UNIT.test(c.text) || MEDICINE_SIGN.test(c.text) || EXPIRY.test(c.text) || DOSE_PATTERN.test(c.text))

/** Every column of a line that could be a medicine's name. Which of them is, is for the caller, who sees the page. */
export function namesIn(row: Row): NameLine[] {
  if (isPersonalLine(row.cells.map((c) => c.text).join('  '))) return []
  const billRow = row.cells.some((c) => EXPIRY.test(c.text))
  const names: NameLine[] = []
  for (let at = 0; at < row.cells.length; at++) {
    const first = at
    let { text, conf, left, right } = row.cells[at]
    if (EXPIRY.test(text)) continue
    // "Tab." in a column of its own, or set apart from the name
    if (/^[\d.)\s]*(?:tab|cap|syp|syr|inj|t\.|c\.)\.?$/i.test(text) && row.cells[at + 1]) {
      at += 1
      ;({ conf, right } = row.cells[at])
      text = `${text} ${row.cells[at].text}`
    }
    // a strength in the next column belongs to the name
    const next = row.cells[at + 1]
    if (next && /^\d+(?:\.\d+)? ?(?:mg|mcg|µg)$/i.test(next.text) && !STRENGTH_UNIT.test(text)) {
      at += 1
      right = next.right
      text = `${text} ${next.text}`
    }
    const name = nameIn(text)
    if (!name) continue
    const formWord = FORM_WORD.test(name.query)
    names.push({
      ...name,
      conf,
      cell: first,
      left,
      right,
      formWord,
      marked: formWord || STRENGTH_UNIT.test(name.query) || AYURVEDIC.test(name.query),
      billRow,
      hasNumber: /\d/.test(name.query.replace(FORM_WORD, '')),
      ownItem: formWord || DOSE_PATTERN.test(text) || SERIAL.test(text.replace(/^[^A-Za-z0-9(]+/, '')),
    })
  }
  return names
}
