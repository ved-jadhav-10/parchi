// Autocomplete over Ayurvedic names.
import { candidateOf, type Candidate } from './ayurveda'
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
}

export function suggestAyurveda(index: AyurvedaIndex, query: string): AyurvedaSuggestions {
  const q = keyOf(words(query))
  // Two Hindi letters say as much as three or four Latin ones.
  if (q.length < (/[\u0900-\u097F]/.test(q) ? 2 : 3)) return { exact: [], other: [] }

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
  return { exact: [...exact].map(offer), other: other.map(offer) }
}
