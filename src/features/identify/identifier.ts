import { loadAyurveda, loadBrands, loadIngredients, type AyurvedaData, type BrandRecord, type IngredientsData } from '../../shared/data'
import type { IdentifiedItem } from '../../shared/types'
import { createAyurvedaMatcher, type Candidate } from './ayurveda'
import { suggestAyurveda } from './ayurveda-suggest'
import { combinedIdentify } from './combined'
import { mergeSuggestions } from './merge'
import { createMedicineMatcher } from './resolve'
import { parseList } from './segment'
import { createSuggester, type Suggestion } from './suggest'

export interface Identifier {
  identify(raw: string): IdentifiedItem
  identifyList(text: string): IdentifiedItem[]
  suggest(query: string, limit?: number): Suggestion[]
  /** The full item for a candidate or suggestion the user picked. */
  itemFromCandidate(raw: string, candidate: Candidate): IdentifiedItem
  /** False when the Ayurveda data could not be loaded, so only medicines are matched. */
  ayurvedaAvailable: boolean
  /** Canonical ingredient id for any spelling; null if unknown. */
  canonicalId(name: string): string | null
  ingredientName(id: string): string | undefined
}

export function createIdentifier(brands: BrandRecord[], ingredients: IngredientsData, herbal?: AyurvedaData): Identifier {
  const medicines = createMedicineMatcher(brands, ingredients)
  const suggestMedicines = createSuggester(brands, ingredients, medicines.soundsLikeBrands)
  const ayurveda = herbal && createAyurvedaMatcher(herbal)
  const identify = ayurveda ? combinedIdentify(medicines, ayurveda) : medicines.identify

  const suggest: Identifier['suggest'] = (query, limit = 8) => {
    const found = suggestMedicines(query, limit)
    return ayurveda ? mergeSuggestions(query, found, suggestAyurveda(ayurveda.index, query), limit) : found
  }

  function itemFromCandidate(raw: string, candidate: Candidate): IdentifiedItem {
    if (candidate.kind !== 'brand' && candidate.kind !== 'generic') {
      // A shared name picked from suggestions carries no herbs yet: matching it asks which plant.
      const shared = !candidate.ayurveda_id && ayurveda?.index.byKey.has(candidate.name.toLowerCase().replace(/[^a-z]/g, ''))
      const item = shared ? null : ayurveda?.fromCandidate(raw, candidate)
      return item ?? { ...identify(candidate.name), raw }
    }
    const product = candidate.kind === 'brand' ? medicines.findProduct(candidate.name, candidate.form, candidate.ingredients) : null
    if (product) return { ...product, raw }
    const strengthMissing = candidate.ingredients.some((i) => i.strength_unknown)
    return {
      raw, kind: candidate.kind, name: candidate.name, ...(candidate.form ? { form: candidate.form } : {}),
      ingredients: candidate.ingredients.map((i) => ({ ...i })), herbs: [], status: 'sure',
      composition_complete: candidate.kind === 'generic',
      notes: strengthMissing ? [{ code: 'generic_strength_missing' }] : [], candidates: [],
    }
  }

  return {
    identify,
    identifyList: (text) => parseList(text).map(identify),
    suggest,
    itemFromCandidate,
    ayurvedaAvailable: ayurveda !== undefined,
    canonicalId: medicines.generic.canonicalId,
    ingredientName: medicines.generic.ingredientName,
  }
}

let cached: Promise<Identifier> | null = null

/**
 * Loads the data and builds the index once; after a failed load the next call retries. Medicines work without the
 * Ayurveda file, and the next call then tries for it again.
 */
export function loadIdentifier(): Promise<Identifier> {
  cached ??= Promise.all([loadBrands(), loadIngredients(), loadAyurveda().catch(() => undefined)])
    .then(([brands, ingredients, herbal]) => {
      if (!herbal) cached = null
      return createIdentifier(brands, ingredients, herbal)
    })
    .catch((e: unknown) => {
      cached = null
      throw e
    })
  return cached
}
