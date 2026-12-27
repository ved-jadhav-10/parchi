import { loadBrands, loadIngredients, type BrandRecord, type IngredientsData } from '../../shared/data'
import type { IdentifiedItem } from '../../shared/types'
import { createMedicineMatcher } from './resolve'
import { parseList } from './segment'
import { createSuggester, type Suggestion } from './suggest'

export interface Identifier {
  identify(raw: string): IdentifiedItem
  identifyList(text: string): IdentifiedItem[]
  suggest(query: string, limit?: number): Suggestion[]
  /** Canonical ingredient id for any spelling; null if unknown. */
  canonicalId(name: string): string | null
  ingredientName(id: string): string | undefined
}

export function createIdentifier(brands: BrandRecord[], ingredients: IngredientsData): Identifier {
  const medicines = createMedicineMatcher(brands, ingredients)
  const suggest = createSuggester(brands, ingredients, medicines.soundsLikeBrands)
  // The Ayurveda index plugs in here: identify and suggest will consult it alongside the medicine matcher.
  const identify = medicines.identify
  return {
    identify,
    identifyList: (text) => parseList(text).map(identify),
    suggest,
    canonicalId: medicines.generic.canonicalId,
    ingredientName: medicines.generic.ingredientName,
  }
}

let cached: Promise<Identifier> | null = null

/** Loads the data and builds the index once; after a failed load the next call retries. */
export function loadIdentifier(): Promise<Identifier> {
  cached ??= Promise.all([loadBrands(), loadIngredients()])
    .then(([brands, ingredients]) => createIdentifier(brands, ingredients))
    .catch((e: unknown) => {
      cached = null
      throw e
    })
  return cached
}
