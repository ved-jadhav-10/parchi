// Test helper: builds an identifier from the committed public/data files without fetch.
// `?raw` keeps tsc from type-inferring a 1 MB JSON literal.
import brandsRaw from '../../../public/data/brands.json?raw'
import ayurvedaRaw from '../../../public/data/ayurveda.json?raw'
import ingredientsRaw from '../../../public/data/ingredients.json?raw'
import { decodeAyurveda, decodeBrands, decodeIngredients, type BrandsJson } from '../../shared/data'
import type { IdentifiedItem } from '../../shared/types'
import { createIdentifier, type Identifier } from './identifier'
import { parseName } from './parse'

let identifier: Identifier | null = null

export const brandsJson = () => JSON.parse(brandsRaw) as BrandsJson
export const brandRecords = () => decodeBrands(JSON.parse(brandsRaw))
export const ingredientsData = () => decodeIngredients(JSON.parse(ingredientsRaw))

export const ayurvedaData = () => decodeAyurveda(JSON.parse(ayurvedaRaw))

export function testIdentifier(): Identifier {
  identifier ??= createIdentifier(brandRecords(), ingredientsData(), ayurvedaData())
  return identifier
}

export const brandOf = (item: IdentifiedItem) => (item.kind === 'brand' ? item.name : null)
/** Same name after case, spacing, punctuation and script are normalised. */
export const exactName = (typed: string, name: string) => parseName(typed).compact === parseName(name).compact
export const codes = (item: IdentifiedItem) => item.notes.map((n) => n.code)
