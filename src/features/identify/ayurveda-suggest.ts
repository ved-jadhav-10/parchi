// Autocomplete over Ayurvedic names.
import { candidateOf, type Candidate } from './ayurveda'
import { DEVANAGARI } from './devanagari'
import { keyOf, words, type AyurvedaIndex, type Entity } from './ayurveda-index'
import { closeEntities } from './ayurveda-match'

const KIND_RANK: Record<Entity['kind'], number> = {
  herb: 0, ambiguous: 0, formulation: 1, ayurvedic_product: 2, brand: 3, generic: 3, unknown: 3,
}

export interface AyurvedaSuggestions {
  /** names typed in full */
  exact: Candidate[]
  /** names that start as typed, or failing that are a typo away */
  other: Candidate[]
  /** of those, products matched only by the first few Latin letters of a word ("pan" for Pancharishta) */
  lower: Candidate[]
  /** true when `other` starts as typed, false when it is only a typo away */
  prefix: boolean
}

/** A Latin query this long is taken to mean the product it starts, not only the medicines. */
const DELIBERATE = 5

/** Typed up to the end of a word of the name: "liv" for "Liv.52", not "pan" for "Pancharishta". */
const endsAWord = (list: string[], q: string) => list.some((_, i) => keyOf(list.slice(0, i + 1)) === q)

export function suggestAyurveda(index: AyurvedaIndex, query: string): AyurvedaSuggestions {
  const q = keyOf(words(query))
  // Two Hindi letters say as much as three or four Latin ones.
  const hindi = DEVANAGARI.test(q)
  if (q.length < (hindi ? 2 : 3)) return { exact: [], other: [], lower: [], prefix: false }

  const hits = index.names
    .filter((n) => n.key.startsWith(q))
    .sort(
      (a, b) => Number(b.key === q) - Number(a.key === q) || Number(b.primary) - Number(a.primary) ||
        KIND_RANK[a.entity.kind] - KIND_RANK[b.entity.kind] || a.key.length - b.key.length,
    )
  const exact = new Set(hits.filter((h) => h.key === q).map((h) => h.entity))
  let other = [...new Set(hits.map((h) => h.entity))].filter((e) => !exact.has(e))
  if (!hits.length && q.length >= 5) other = closeEntities(index, q)

  // An ambiguous name is offered as typed; choosing it asks which plant.
  const offer = (e: Entity): Candidate => (e.kind === 'ambiguous' ? { name: e.name, kind: 'herb', ingredients: [], herbs: [] } : candidateOf(e))
  const isLower = (e: Entity) =>
    !hindi && q.length < DELIBERATE && e.kind === 'ayurvedic_product' && hits.every((h) => h.entity !== e || !endsAWord(h.words, q))
  return {
    exact: [...exact].map(offer),
    other: other.filter((e) => !isLower(e)).map(offer),
    lower: other.filter(isLower).map(offer),
    prefix: hits.length > 0,
  }
}
