// A brand family is every name that starts with the same word ("Crocin Advance", "Crocin Pain Relief"). When what was
// typed sounds like a family's first word, that family is offered before any look-alike.
import type { BrandIndex, Line } from './brand-index'
import { foldSpelling } from './devanagari'
import type { SoundMatch } from './hindi'
import { LIQUID_FORMS, SOLID_FORMS } from './forms'
import type { ParsedName } from './parse'
import { strengthFit, type Scored } from './scoring'

/** Spellings that sound the same give the same key: "Crosin"/"Crocin", "Serodol"/"Zerodol", "Glicomet"/"Glycomet". */
export const familyKey = (stem: string) =>
  foldSpelling(stem.replace(/ch/g, 'k').replace(/x/g, 'ks')).replace(/z/g, 's').replace(/y/g, 'i')

/** Shorter words sound like too many others. */
const MIN_STEM = 4

const STRENGTH_RANK: Record<Scored['strength'], number> = { match: 0, none: 0, partial: 1, mismatch: 2 }
const formRank = (f: string) => (SOLID_FORMS.has(f) ? 0 : LIQUID_FORMS.has(f) ? 1 : 2)

export function createFamilyFinder(index: BrandIndex) {
  const families = new Map<string, Line[]>()
  for (const line of index.lines) {
    const key = familyKey(line.tokens[0])
    if (key.length < MIN_STEM) continue
    const list = families.get(key)
    if (list) list.push(line)
    else families.set(key, [line])
  }

  /** One match per name in the family: names with every typed word first, then the plainest and most popular. */
  return function find(q: ParsedName): SoundMatch[] {
    const typed = q.tokens.slice(1)
    const matches = (families.get(familyKey(q.tokens[0] ?? '')) ?? []).map((line): SoundMatch => {
      const fits = line.variants.map((variant) => ({ variant, strength: strengthFit(q, variant) }))
      const [best] = fits.sort(
        (a, b) => STRENGTH_RANK[a.strength] - STRENGTH_RANK[b.strength] ||
          formRank(a.variant.rec.form) - formRank(b.variant.rec.form) || a.variant.rec.tier - b.variant.rec.tier ||
          a.variant.rec.index - b.variant.rec.index,
      )
      const named = line.tokens.slice(1)
      return {
        line, variant: best.variant, strength: best.strength,
        covers: typed.every((t) => named.includes(t)), words: named.length === typed.length ? 2 : 0, similarity: 1,
      }
    })
    const rec = (m: SoundMatch) => m.variant.rec
    return matches.sort(
      (a, b) => Number(b.covers) - Number(a.covers) || STRENGTH_RANK[a.strength] - STRENGTH_RANK[b.strength] ||
        b.words - a.words || Number(rec(a).discontinued) - Number(rec(b).discontinued) || rec(a).tier - rec(b).tier ||
        rec(a).ingredients.length - rec(b).ingredients.length || Number(!rec(a).curated) - Number(!rec(b).curated) ||
        rec(a).index - rec(b).index,
    )
  }
}
