import type { AyurvedaSuggestions } from './ayurveda-suggest'
import type { Suggestion } from './suggest'

/** Ayurvedic names that only start as typed, beside the best medicine, so that neither world hides the other. */
const AYURVEDA_SLOTS = 3

export function mergeSuggestions(medicines: Suggestion[], ayurveda: AyurvedaSuggestions, limit: number): Suggestion[] {
  const slots = Math.max(AYURVEDA_SLOTS, limit - medicines.length)
  const near = ayurveda.other.slice(0, slots)
  const ranked = [...ayurveda.exact, ...medicines.slice(0, 1), ...near, ...medicines.slice(1), ...ayurveda.other.slice(slots)]
  const seen = new Set<string>()
  return ranked.filter((s) => !seen.has(s.name.toLowerCase()) && seen.add(s.name.toLowerCase())).slice(0, limit)
}
