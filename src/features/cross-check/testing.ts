// Test helpers: the committed public/data files, read without fetch.
import rulesRaw from '../../../public/data/interaction_rules.json?raw'
import ddiRaw from '../../../public/data/ddi.json?raw'
import bannedRaw from '../../../public/data/banned_fdc.json?raw'
import ingredientsRaw from '../../../public/data/ingredients.json?raw'
import brandsRaw from '../../../public/data/brands.json?raw'
import ayurvedaRaw from '../../../public/data/ayurveda.json?raw'
import {
  createDdiIndex, decodeAyurveda, decodeBanned, decodeBrands, decodeIngredients, decodeInteractionRules,
  type HerbSafetyData,
} from '../../shared/data'
import type { IdentifiedItem } from '../../shared/types'
import { createIdentifier } from '../identify'
import type { CrossCheckData } from './types'

// The herb file may be absent: the glob then finds nothing instead of failing to import.
const herbFiles = import.meta.glob<string>('../../../public/data/herb_safety.json', { query: '?raw', import: 'default', eager: true })
export const builtHerbSafety: HerbSafetyData | undefined = Object.values(herbFiles).map((raw) => JSON.parse(raw) as HerbSafetyData)[0]

let cached: CrossCheckData | null = null
export function realData(): CrossCheckData {
  cached ??= {
    ingredients: decodeIngredients(JSON.parse(ingredientsRaw)),
    rules: decodeInteractionRules(JSON.parse(rulesRaw)),
    ddi: createDdiIndex(JSON.parse(ddiRaw)),
    banned: decodeBanned(JSON.parse(bannedRaw)),
    herbSafety: builtHerbSafety,
    ayurveda: decodeAyurveda(JSON.parse(ayurvedaRaw)),
  }
  return cached
}

export const realIdentifier = () =>
  createIdentifier(decodeBrands(JSON.parse(brandsRaw)), decodeIngredients(JSON.parse(ingredientsRaw)), decodeAyurveda(JSON.parse(ayurvedaRaw)))

/** A confirmed medicine holding these ingredients. */
export function med(ids: string | string[], over: Partial<IdentifiedItem> = {}): IdentifiedItem {
  const list = Array.isArray(ids) ? ids : ids.split(' ')
  return {
    raw: list.join(' + '), kind: 'brand', name: list.join(' + '), form: 'tablet', ingredients: list.map((id) => ({ id, mg: 100 })),
    herbs: [], status: 'sure', composition_complete: true, notes: [], candidates: [], ...over,
  }
}

export function herbItem(ids: string | string[], over: Partial<IdentifiedItem> = {}): IdentifiedItem {
  const herbs = Array.isArray(ids) ? ids : ids.split(' ')
  return {
    raw: herbs.join(' + '), kind: 'herb', name: herbs.join(' + '), ingredients: [], herbs, status: 'sure',
    composition_complete: true, notes: [], candidates: [], ...over,
  }
}

const source = (n: string) => [{ label: n, url: `https://example.org/${n}` }]
const text = { en: 'x', hi: 'क' }

/** A small herb table of our own, so the logic is tested whatever the curated file holds. */
export const HERB_FIXTURE: HerbSafetyData = {
  schema: 1,
  herbs: { karela: {}, liquorice: {}, quiet: { no_data: true } },
  rules: [
    { id: 'sugar', herbs: ['karela'], with: { ingredients: [], classes: ['biguanide', 'sulfonylurea'] }, effect: text, advice: text, evidence: 'limited', sources: source('sugar') },
    { id: 'sugar_more', herbs: ['karela'], with: { ingredients: ['metformin'], classes: [] }, effect: text, advice: text, evidence: 'established', sources: source('sugar2') },
    { id: 'potassium', herbs: ['liquorice'], with: { ingredients: ['digoxin'], classes: [] }, effect: text, advice: text, evidence: 'established', sources: source('potassium') },
  ],
  hazards: [{ id: 'liquorice_notice', match: { herbs: ['liquorice'] }, notice: text, evidence: 'established', sources: source('hz') }],
}
