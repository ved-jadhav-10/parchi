import { replaceHindiWords, transliterateDevanagari } from './devanagari'

/** Tokens that join words in a brand name and carry no identity ("Cold & Flu", "cold n flu"). */
const CONNECTORS = new Set(['and', 'n', '&', '+', 'with'])
/** Leading or trailing dosage-form words people type ("Tab. Dolo 650", "Ascoril LS syp"). */
const FORM_HINTS: Record<string, string> = {
  tab: 'tablet', tabs: 'tablet', tablet: 'tablet', tablets: 'tablet',
  cap: 'capsule', caps: 'capsule', capsule: 'capsule', capsules: 'capsule',
  syp: 'liquid', syr: 'liquid', syrup: 'liquid', susp: 'liquid', suspension: 'liquid', liquid: 'liquid', expectorant: 'liquid',
  drop: 'drops', drops: 'drops', gtt: 'drops',
  inj: 'injection', injection: 'injection', amp: 'injection', vial: 'injection', iv: 'injection',
  oint: 'topical', ointment: 'topical', cream: 'topical', gel: 'topical', lotion: 'topical',
  inh: 'inhaler', inhaler: 'inhaler', rotacap: 'inhalation_capsule', rotacaps: 'inhalation_capsule', puff: 'inhaler', respules: 'respules',
}
/** Product forms that satisfy each typed hint. */
export const HINT_FORMS: Record<string, Set<string>> = {
  tablet: new Set(['tablet']),
  // a dry powder capsule is still asked for as a capsule or with the inhaler it goes in
  capsule: new Set(['capsule', 'inhalation_capsule']),
  liquid: new Set(['syrup', 'suspension', 'dry_syrup', 'oral_solution', 'oral_gel']),
  drops: new Set(['oral_drops', 'eye_drops', 'ear_drops', 'eye_ear_drops', 'nasal_drops']),
  injection: new Set(['injection']),
  topical: new Set(['cream', 'ointment', 'gel', 'lotion', 'spray', 'topical_solution', 'dusting_powder', 'oral_gel']),
  // an inhaler and the liquid for a nebuliser are used differently, so neither stands for the other
  inhaler: new Set(['inhaler']),
  // many rotacaps are filed as inhalers in the brand data
  inhalation_capsule: new Set(['inhalation_capsule', 'inhaler']),
  respules: new Set(['respules']),
}

/** "T. Pan 40" and "C. Becosules": the prescription shorthand for tablet and capsule, when a word follows it. */
const SHORTHAND = /^\s*([tc])(\.\s*|\s+)(?=[a-z]{2})/i

export interface Shorthand {
  /** the word the letter stands for, and the letter as typed: brands such as "T Pan" begin with it too */
  form: 'tab' | 'cap'
  letter: string
  dotted: boolean
  rest: string
}

export function shorthand(raw: string): Shorthand | null {
  const m = SHORTHAND.exec(raw)
  if (!m) return null
  return { form: m[1].toLowerCase() === 't' ? 'tab' : 'cap', letter: m[1], dotted: m[2].startsWith('.'), rest: raw.slice(m[0].length) }
}

const STRENGTH_RE = /^(\d+(?:\.\d+)?)(mg|mcg|g|gm|ml|iu|%)?$/

export interface ParsedName {
  /** identity tokens, lowercase, connectors and strengths removed */
  tokens: string[]
  compact: string
  /** `compact` with a last 'n' or 'and' kept: AB-Flo-N is not AB-Flo */
  literal: string
  /** strengths in mg (g and mcg converted); volumes and bare-unit numbers are not included */
  numbers: number[]
  /** per entry of `numbers`: true when typed without a unit ("Thyronorm 50" means 50 mcg) */
  unitless: boolean[]
  /** strengths that are not in mg, as written: "2%", "60000iu" */
  other: string[]
  formHint?: string
}

function toMg(value: number, unit: string | undefined): number | null {
  if (!unit || unit === 'mg') return value
  if (unit === 'g' || unit === 'gm') return value * 1000
  if (unit === 'mcg') return value / 1000
  return null // ml, iu, %: not a mg strength
}

/** Split a brand name or typed query into identity tokens and strengths. */
export function parseName(raw: string): ParsedName {
  const short = shorthand(raw)
  // with the dot it is a form word; without one it is left as typed, since a brand may begin with the letter
  const written = short?.dotted ? `${short.form} ${short.rest}` : raw
  // "E/D" is eye drops
  let t = transliterateDevanagari(replaceHindiWords(written)).toLowerCase().replace(/\be\/d\b/g, 'drops')
  t = t.replace(/&/g, ' & ').replace(/(\d)\s+(mg|mcg|gm|g|ml|iu)\b/g, '$1$2').replace(/(\d)\s+%/g, '$1%')
  t = t.replace(/\b([a-z]{2,})(\d{2,})/g, '$1 $2') // "dolo650" -> "dolo 650"; "b12", "d3" stay whole
  // split "650mg/5ml"-style or "500/125" strengths into separate number tokens
  const pieces = t.split(/[^a-z0-9.%&+]+|(?<=\d)\/(?=\d)|\/(?=\d)/).filter(Boolean)
  const tokens: string[] = []
  const numbers: number[] = []
  const unitless: boolean[] = []
  const other: string[] = []
  let formHint: string | undefined
  let suffix = ''
  for (const piece of pieces) {
    const p = piece.replace(/^\.+|\.+$/g, '')
    if (!p) continue
    const m = STRENGTH_RE.exec(p)
    if (m) {
      const mg = toMg(parseFloat(m[1]), m[2])
      if (mg != null) {
        numbers.push(mg)
        unitless.push(!m[2])
      } else if (m[2] !== 'ml') other.push(`${parseFloat(m[1])}${m[2]}`)
      continue
    }
    if (CONNECTORS.has(p)) {
      suffix = p
      continue
    }
    if (!FORM_HINTS[p]) suffix = ''
    tokens.push(p.replace(/\./g, ''))
  }
  // dosage-form words at either end are hints, not identity ("tab dolo 650", "ascoril ls syp")
  while (tokens.length > 1 && FORM_HINTS[tokens[0]]) formHint = FORM_HINTS[tokens.shift()!]
  while (tokens.length > 1 && FORM_HINTS[tokens[tokens.length - 1]]) formHint = FORM_HINTS[tokens.pop()!]
  return { tokens, compact: tokens.join(''), literal: tokens.join('') + suffix, numbers, unitless, other, formHint }
}

/** Release/strength modifiers that often trail a brand name without changing its identity much. */
export const MODIFIERS = new Set([
  'duo', 'forte', 'plus', 'sr', 'cr', 'er', 'xr', 'xl', 'od', 'ds', 'dt', 'mr', 'la', 'pr', 'ir', 'kid', 'kids',
  'junior', 'jr', 'retard', 'new', 'mt', 'md', 'fast', 'rapid', 'advance', 'active', 'tr', 'gr',
])

