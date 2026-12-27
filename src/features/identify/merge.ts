import type { AyurvedaSuggestions } from './ayurveda-suggest'
import { DEVANAGARI, foldSpelling, transliterateDevanagari } from './devanagari'
import type { Suggestion } from './suggest'

/** Ayurvedic names that only start as typed, beside the best medicine, so that neither world hides the other. */
const AYURVEDA_SLOTS = 3

const spelled = (text: string) => foldSpelling(text.toLowerCase().replace(/[^a-z0-9]/g, ''))

export function mergeSuggestions(query: string, medicines: Suggestion[], ayurveda: AyurvedaSuggestions, limit: number): Suggestion[] {
  const slots = Math.max(AYURVEDA_SLOTS, limit - medicines.length)
  const near = ayurveda.other.slice(0, slots)
  // A Hindi name that starts as typed outranks a medicine whose spelling was only guessed from the Hindi.
  const guessed = DEVANAGARI.test(query) && ayurveda.prefix && medicines.length > 0 &&
    !spelled(medicines[0].name).startsWith(spelled(transliterateDevanagari(query)))
  const first = guessed ? 0 : 1
  const ranked = [...ayurveda.exact, ...medicines.slice(0, first), ...near, ...medicines.slice(first), ...ayurveda.other.slice(slots)]
  const seen = new Set<string>()
  const unique = (list: Suggestion[]) => list.filter((s) => !seen.has(s.name.toLowerCase()) && seen.add(s.name.toLowerCase()))
  // Lower matches take the last places, so they are seen without displacing the common medicines.
  const lower = unique(ayurveda.lower.slice(0, AYURVEDA_SLOTS))
  return [...unique(ranked).slice(0, limit - lower.length), ...lower].slice(0, limit)
}
