import type { BrandRecord } from '../../shared/data'
import { parseName } from './parse'
import { phoneticCodes, trigrams } from './similarity'

/** One brand name, with every product sold under it. */
export interface Line {
  tokens: string[]
  compact: string
  variants: Variant[]
}

export interface Variant {
  rec: BrandRecord
  line: Line
  /** the name as spelled, see ParsedName.literal */
  literal: string
  /** strengths written in the name itself */
  nameNumbers: number[]
  /** numbers that identify this variant: name strengths, ingredient mg and their sum */
  numbers: number[]
  /** display has no strength number, i.e. the brand's base product ("Zerodol-P", not "Zerodol-P 100mg/500mg") */
  base: boolean
  /** this line is the display name of a product that carries no strength, so typing it names that product */
  namesBase: boolean
  /** strengths not in mg, from the name and the composition: "2%", "60000iu" */
  other: string[]
}

export interface BrandIndex {
  lines: Line[]
  byCompact: Map<string, Line[]>
  byFirstToken: Map<string, Line[]>
  byPhonetic: Map<string, Line[]>
  /** trigram -> positions in `lines` */
  trigrams: Map<string, number[]>
  /** distinct trigrams per line */
  trigramCount: number[]
  byComposition: Map<number, BrandRecord[]>
}

function push<K, V>(map: Map<K, V[]>, key: K, value: V): void {
  const list = map.get(key)
  if (!list) map.set(key, [value])
  else list.push(value)
}

export function buildBrandIndex(records: BrandRecord[]): BrandIndex {
  const index: BrandIndex = {
    lines: [],
    byCompact: new Map(),
    byFirstToken: new Map(),
    byPhonetic: new Map(),
    trigrams: new Map(),
    trigramCount: [],
    byComposition: new Map(),
  }
  const byKey = new Map<string, Line>()

  function addVariant(name: string, rec: BrandRecord) {
    const p = parseName(name)
    if (!p.compact) return
    const key = p.tokens.join(' ')
    let line = byKey.get(key)
    if (!line) {
      line = { tokens: p.tokens, compact: p.compact, variants: [] }
      byKey.set(key, line)
      index.lines.push(line)
      push(index.byCompact, line.compact, line)
      push(index.byFirstToken, line.tokens[0], line)
      for (const code of phoneticCodes(line.compact)) push(index.byPhonetic, code, line)
    }
    if (line.variants.some((v) => v.rec === rec)) return
    const mgs = rec.ingredients.map((i) => i.mg).filter((x) => x > 0)
    const numbers = [...p.numbers, ...mgs]
    if (mgs.length > 1) numbers.push(mgs.reduce((a, b) => a + b, 0))
    const shown = name === rec.display ? p : parseName(rec.display)
    const other = [...shown.other]
    for (const { other_unit: u } of rec.ingredients) {
      if (u && /percent/i.test(u.unit)) other.push(`${u.amount}%`)
      else if (u && /^iu$/i.test(u.unit)) other.push(`${u.amount}iu`)
    }
    const namesBase = !shown.numbers.length && !shown.other.length && shown.compact === line.compact
    line.variants.push({ rec, line, literal: p.literal, nameNumbers: p.numbers, numbers, base: p.numbers.length === 0, namesBase, other })
  }

  for (const rec of records) {
    addVariant(rec.display, rec)
    for (const alias of rec.curated?.aliases ?? []) addVariant(alias, rec)
    push(index.byComposition, rec.composition, rec)
  }

  index.lines.forEach((line, i) => {
    const grams = [...new Set(trigrams(line.compact))]
    index.trigramCount[i] = grams.length
    for (const gram of grams) push(index.trigrams, gram, i)
  })
  return index
}

export const startsWithWords = (line: Line, words: string[]) => words.every((w, i) => line.tokens[i] === w)

/** Every product whose name starts with these words: "voveran" covers Voveran, Voveran-D, Voveran SR and the rest. */
export function familyOf(index: BrandIndex, words: string[]): Variant[] {
  return (index.byFirstToken.get(words[0]) ?? []).filter((l) => startsWithWords(l, words)).flatMap((l) => l.variants)
}

export function sameCompositionAs(index: BrandIndex, rec: BrandRecord, limit: number): string[] {
  return (index.byComposition.get(rec.composition) ?? [])
    .filter((r) => r !== rec && !r.discontinued && r.route === rec.route)
    .sort((a, b) => a.tier - b.tier || a.index - b.index)
    .slice(0, limit)
    .map((r) => r.display)
}
