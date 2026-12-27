import type { BrandRecord } from '../../shared/data'
import type { Ingredient } from '../../shared/types'
import { startsWithWords, type BrandIndex, type Line, type Variant } from './brand-index'
import { foldSpelling } from './devanagari'
import { LIQUID_FORMS, SOLID_FORMS } from './forms'
import { HINT_FORMS, MODIFIERS, parseName, type ParsedName } from './parse'
import { phoneticCodes, similarity, trigrams, typoDistance } from './similarity'

export interface Scored {
  v: Variant
  name: number
  score: number
  strength: 'none' | 'match' | 'partial' | 'mismatch'
}

/** Same ingredients, strengths and per-volume basis, regardless of order. */
export function signature(ings: Ingredient[]): string {
  return ings.map((i) => `${i.id}:${i.mg}:${i.per_volume_ml ?? ''}`).sort().join('|')
}

/** Different medicines? A truncated composition that is a subset of the other is not evidence of that. */
export function differentIngredients(a: BrandRecord, b: BrandRecord): boolean {
  const sa = new Set(a.ingredients.map((i) => i.id))
  const sb = new Set(b.ingredients.map((i) => i.id))
  if (sa.size === sb.size && [...sa].every((x) => sb.has(x))) return false
  const subset = (x: Set<string>, y: Set<string>) => [...x].every((i) => y.has(i))
  if (!a.complete && subset(sa, sb)) return false
  if (!b.complete && subset(sb, sa)) return false
  return true
}

function candidateLines(index: BrandIndex, q: ParsedName): Line[] {
  const out = new Set<Line>()
  for (const l of index.byCompact.get(q.compact) ?? []) out.add(l)
  for (const l of index.byFirstToken.get(q.tokens[0]) ?? []) out.add(l)
  for (const c of phoneticCodes(q.compact)) for (const l of index.byPhonetic.get(c) ?? []) out.add(l)
  const counts = new Map<number, number>()
  const grams = [...new Set(trigrams(q.compact))]
  for (const g of grams) for (const li of index.trigrams.get(g) ?? []) counts.set(li, (counts.get(li) ?? 0) + 1)
  const ranked = [...counts.entries()]
    .map(([li, shared]) => [li, shared / (grams.length + index.trigramCount[li] - shared)] as const)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 40)
  for (const [li] of ranked) out.add(index.lines[li])
  return [...out]
}

function nameScore(q: ParsedName, l: Line): number {
  if (q.compact === l.compact) return 1
  const sameCount = q.tokens.length === l.tokens.length
  // Compact similarity across different token splits conflates "rablett" with "rablet d".
  let best = similarity(q.compact, l.compact) * (sameCount ? 1 : 0.9)
  const n = Math.min(q.tokens.length, l.tokens.length)
  if (sameCount && n > 1) {
    let s = 0
    for (let i = 0; i < n; i++) s += similarity(q.tokens[i], l.tokens[i])
    best = Math.max(best, s / n)
  }
  if (n > 0 && !sameCount) {
    let s = 0
    for (let i = 0; i < n; i++) s += similarity(q.tokens[i], l.tokens[i])
    s /= n
    const extra = q.tokens.length > l.tokens.length ? q.tokens.slice(n) : l.tokens.slice(n)
    const allModifiers = extra.every((t) => MODIFIERS.has(t))
    const factor = q.tokens.length > l.tokens.length
      ? (allModifiers ? 0.92 : 0.8 - 0.05 * (extra.length - 1))
      : (allModifiers ? 0.94 - 0.02 * (extra.length - 1) : 0.86 - 0.04 * (extra.length - 1))
    best = Math.max(best, s * factor)
  }
  return best
}

const near = (a: number, b: number) => Math.abs(a - b) <= Math.max(1e-6, 0.005 * Math.max(a, b))

/** How many of the typed numbers are among these mg values. A bare number may be in mcg ("Thyronorm 50" = 0.05 mg). */
const numberHits = (q: ParsedName, mgs: number[]) =>
  q.numbers.filter((n, i) => mgs.some((m) => near(n, m) || (q.unitless[i] && near(n, m * 1000)))).length

export function strengthFit(q: ParsedName, v: Variant): Scored['strength'] {
  if (v.other.length && q.other.some((x) => !v.other.includes(x))) return 'mismatch'
  if (q.numbers.length === 0) return 'none'
  const hits = numberHits(q, v.numbers)
  return hits === q.numbers.length ? 'match' : hits > 0 ? 'partial' : 'mismatch'
}

/** "Tab" and "Cap" are written for one another all the time; no other two forms are taken for each other. */
const SWALLOWED = new Set(['tablet', 'capsule'])

const formFit = (hint: string | undefined, form: string) => (!hint || HINT_FORMS[hint]?.has(form) ? 1 : 0.85)

/** A tablet or capsule spelled exactly as typed, a last "N" and the strengths included. */
const spelled = (q: ParsedName, v: Variant) =>
  SWALLOWED.has(v.rec.form) && v.literal === q.literal &&
  (q.numbers.length ? numberHits(q, v.nameNumbers) === q.numbers.length : v.base)

const formPreference = (v: Variant): number => (SOLID_FORMS.has(v.rec.form) ? 0 : LIQUID_FORMS.has(v.rec.form) ? 1 : 2)

function compare(a: Scored, b: Scored): number {
  return (
    b.score - a.score ||
    Number(a.v.rec.discontinued) - Number(b.v.rec.discontinued) ||
    formPreference(a.v) - formPreference(b.v) ||
    Number(b.v.base) - Number(a.v.base) ||
    Number(!!b.v.rec.curated) - Number(!!a.v.rec.curated) ||
    a.v.rec.tier - b.v.rec.tier ||
    a.v.rec.index - b.v.rec.index
  )
}

/** Every plausible product for the typed name, best first. */
export function scoreBrands(index: BrandIndex, q: ParsedName): Scored[] {
  const lines = candidateLines(index, q)
    .map((line) => ({ line, name: nameScore(q, line) }))
    .filter((l) => l.name >= 0.45)
  // A wrong "Tab" or "Cap" counts against a product only when one of the typed form is spelled just as typed.
  // Otherwise the word is left out of the ranking, though the difference is still noted and asked about.
  const swallowed = SWALLOWED.has(q.formHint ?? '')
  const own = swallowed && lines.some((l) => l.name === 1 && l.line.variants.some((v) => v.rec.form === q.formHint && spelled(q, v)))
  const out: Scored[] = []
  for (const { line, name } of lines) {
    for (const v of line.variants) {
      const strength = strengthFit(q, v)
      const sf = strength === 'mismatch' ? 0.72 : strength === 'partial' ? 0.9 : 1
      const swapped = swallowed && SWALLOWED.has(v.rec.form) && v.rec.form !== q.formHint
      const ff = !swapped ? formFit(q.formHint, v.rec.form) : own ? 0.99 : 1
      out.push({ v, name, score: name * sf * ff, strength })
    }
  }
  return out.sort(compare)
}

/**
 * "Voveran 50" is no product's full name, so the name score alone would favour whichever longer name looks closest
 * ("Voveran Plus", which adds paracetamol). Among the products whose names start with the typed words and that have the
 * typed strength, put first: one with the number in its name, then one that does not add ingredients to another.
 */
export function preferTypedStrength(q: ParsedName, scored: Scored[]): Scored[] {
  const top = scored[0]
  if (!q.numbers.length || (top.name === 1 && top.strength === 'match')) return scored
  const fits = scored.filter((s) => s.strength === 'match' && startsWithWords(s.v.line, q.tokens))
  if (!fits.length) return scored
  const ids = fits.map((s) => new Set(s.v.rec.ingredients.map((i) => i.id)))
  const ranked = fits.map((s, i) => ({
    s,
    keys: [
      !(SWALLOWED.has(q.formHint ?? '') && SWALLOWED.has(s.v.rec.form)) && formFit(q.formHint, s.v.rec.form) < 1 ? 1 : 0,
      formPreference(s.v) === 2 ? 1 : 0,
      numberHits(q, parseName(s.v.rec.display).numbers) === q.numbers.length ? 0 : 1,
      // 1 when another fitting product holds only some of these ingredients
      ids.some((other) => other.size < ids[i].size && [...other].every((x) => ids[i].has(x))) ? 1 : 0,
      Number(s.v.rec.discontinued),
    ],
  }))
  // The sort is stable, so ties keep the order of the scores.
  ranked.sort((a, b) => a.keys.reduce((diff, k, i) => diff || k - b.keys[i], 0))
  const best = ranked[0].s
  return best === top ? scored : [best, ...scored.filter((s) => s !== best)]
}

export type UnlistedReason = { code: 'read_as_unlisted_word'; words: string } | { code: 'read_as_maybe_missing' }

/**
 * Why a close but inexact name may be a different product rather than a typo, or null. The index is a 2022 snapshot, so
 * newer brands are missing and their nearest neighbour is often another medicine (measured against an independent 2025
 * brand list in external.test.ts). Typists rarely change a word's first letter and usually make one edit; a word after
 * the brand that the matched product lacks ("Plus", "MD", "D", "XT") usually marks extra ingredients. A word only the
 * product has is fine: typists leave out "Duo" or "Tablet" more often than they add one.
 */
/** Letters people swap because they sound the same ("Krocin"/"Crocin", "Lasics"/"Lasix", "Kymoral"/"Chymoral"). */
const soundAlike = (s: string) => foldSpelling(s.replace(/ch/g, 'k').replace(/x/g, 'ks'))

export function unlistedReason(q: ParsedName, line: Line): UnlistedReason | null {
  const [, ...qRest] = q.tokens
  const [, ...lRest] = line.tokens
  const qStem = soundAlike(q.tokens[0] ?? '')
  const lStem = soundAlike(line.tokens[0] ?? '')
  // A different brand word outweighs extra words: it is a distant match whatever follows it.
  if (qStem && lStem && qStem !== lStem && (qStem[0] !== lStem[0] || typoDistance(qStem, lStem) >= 2)) {
    return { code: 'read_as_maybe_missing' }
  }
  const extra = qRest.filter((t) => !lRest.includes(t))
  if (extra.length) return { code: 'read_as_unlisted_word', words: extra.join(' ') }
  return null
}
