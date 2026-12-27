// Brand names typed in Hindi script. Hindi writes English vowels in many ways ("पैन" for Pan, "एज़ी" for Azee), so
// brands are found by their consonants and then ranked. Used for Devanagari input only.
import { distance } from 'fastest-levenshtein'
import type { BrandIndex, Line, Variant } from './brand-index'
import { foldSpelling, soundKey } from './devanagari'
import { LIQUID_FORMS, SOLID_FORMS } from './forms'
import { HINT_FORMS, MODIFIERS, type ParsedName } from './parse'
import { differentIngredients, strengthFit, type Scored } from './scoring'

/** Vowel-aware comparison: spellings that sound alike in Hindi are made equal first. */
const heard = (s: string) => foldSpelling(s.replace(/au/g, 'o').replace(/x/g, 'ks').replace(/y/g, 'i')).replace(/z/g, 'j') // ज and ज़ are often typed for each other

/** A name as spelled, and with the soft "g" of "Flagyl" written "j", as Hindi does. */
const readings = (name: string) => [...new Set([name, name.replace(/g(?=[eiy])/g, 'j')])]

function vowelSimilarity(typed: string, name: string): number {
  const x = heard(typed)
  return Math.max(...readings(name).map(heard).map((y) => 1 - distance(x, y) / Math.max(x.length, y.length, 1)))
}

/** A rival this close in vowels, and no less popular, leaves no clear best. */
const SIMILARITY_MARGIN = 0.1

export interface SoundMatch {
  line: Line
  variant: Variant
  strength: Scored['strength']
  /** every word typed after the brand is in this name */
  covers: boolean
  /** 2 = same words, 1 = the name only adds modifiers such as "Duo", 0 = the name adds other words */
  words: number
  similarity: number
}

export interface SoundMatcher {
  /** Brands whose name has the consonants typed, most likely first. */
  search(q: ParsedName): SoundMatch[]
}

const STRENGTH_RANK = { match: 0, none: 0, partial: 1, mismatch: 2 }
const formRank = (f: string) => (SOLID_FORMS.has(f) ? 0 : LIQUID_FORMS.has(f) ? 1 : 2)

/** Hand-checked, then popularity tier, on sale before discontinued. */
const popularity = (v: Variant) => (v.rec.curated ? 0 : 1 + v.rec.tier) + (v.rec.discontinued ? 5 : 0)

function order(a: SoundMatch, b: SoundMatch): number {
  return (
    Number(b.covers) - Number(a.covers) ||
    STRENGTH_RANK[a.strength] - STRENGTH_RANK[b.strength] ||
    b.words - a.words ||
    Math.round(b.similarity * 10) - Math.round(a.similarity * 10) ||
    popularity(a.variant) - popularity(b.variant) ||
    a.variant.rec.index - b.variant.rec.index
  )
}

export const soundsAsClose = (m: SoundMatch, top: SoundMatch) => m.similarity >= top.similarity - SIMILARITY_MARGIN

/** True when nothing else that is a different medicine fits about as well as the first match. */
export function isClearBest(matches: SoundMatch[]): boolean {
  const [top, ...rest] = matches
  if (!top.covers || top.strength === 'mismatch') return false
  return !rest.some(
    (m) => m.covers === top.covers && STRENGTH_RANK[m.strength] === STRENGTH_RANK[top.strength] && m.words === top.words &&
      soundsAsClose(m, top) && popularity(m.variant) <= popularity(top.variant) &&
      differentIngredients(m.variant.rec, top.variant.rec),
  )
}

export function createSoundMatcher(index: BrandIndex): SoundMatcher {
  const byStem = new Map<string, Line[]>()
  const byWhole = new Map<string, Line[]>()
  const push = (map: Map<string, Line[]>, name: string, line: Line) => {
    for (const key of new Set(readings(name).map(soundKey))) {
      const list = map.get(key)
      if (list) list.push(line)
      else map.set(key, [line])
    }
  }
  for (const line of index.lines) {
    push(byStem, line.tokens[0], line)
    if (line.tokens.length > 1) push(byWhole, line.compact, line)
  }

  function matchLine(q: ParsedName, line: Line, whole: boolean): SoundMatch {
    const typed = whole ? [] : q.tokens.slice(1)
    const named = whole ? [] : line.tokens.slice(1)
    const joined = named.join('')
    const covers = typed.every((t) => named.includes(t)) || typed.join('') === joined
    const extra = named.filter((t) => !typed.includes(t))
    const words = typed.join('') === joined ? 2 : extra.every((t) => MODIFIERS.has(t)) ? 1 : 0

    const fits = line.variants.map((variant) => {
      const wrongForm = q.formHint && !HINT_FORMS[q.formHint]?.has(variant.rec.form)
      return { variant, strength: strengthFit(q, variant), form: wrongForm ? 3 : formRank(variant.rec.form) }
    })
    const [best] = fits.sort(
      (a, b) => STRENGTH_RANK[a.strength] - STRENGTH_RANK[b.strength] || a.form - b.form ||
        popularity(a.variant) - popularity(b.variant) || a.variant.rec.index - b.variant.rec.index,
    )
    const similarity = whole ? vowelSimilarity(q.compact, line.compact) : vowelSimilarity(q.tokens[0], line.tokens[0])
    return { line, variant: best.variant, strength: best.strength, covers, words, similarity }
  }

  function search(q: ParsedName): SoundMatch[] {
    const found = new Map<Line, SoundMatch>()
    const stem = soundKey(q.tokens[0] ?? '')
    // One consonant says too little.
    if (stem.length >= 2) for (const line of byStem.get(stem) ?? []) found.set(line, matchLine(q, line, false))
    const whole = soundKey(q.compact)
    if (whole.length >= 3) {
      for (const line of [...(byWhole.get(whole) ?? []), ...(q.tokens.length > 1 ? (byStem.get(whole) ?? []) : [])]) {
        const match = matchLine(q, line, true)
        const seen = found.get(line)
        if (!seen || order(match, seen) < 0) found.set(line, match)
      }
    }
    return [...found.values()].sort(order)
  }

  return { search }
}
