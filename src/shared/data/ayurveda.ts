import type { Localized } from '../types'
import { checkSchema, DataLoadError, jsonLoader } from './json'

/** Only the fields matching needs; the file carries more. */
export interface AyurvedaEntry<Name = Localized> {
  name: Name
  aliases: string[]
}

export interface AyurvedaRecipe<Name = Localized> extends AyurvedaEntry<Name> {
  ingredients: { herb: string | null }[]
  complete: boolean
}

export interface AyurvedaProduct extends AyurvedaRecipe<string> {
  maker: string
  form: string
  formulation?: string
}

export interface AyurvedaData {
  schema: number
  herbs: Record<string, AyurvedaEntry>
  formulations: Record<string, AyurvedaRecipe>
  products: Record<string, AyurvedaProduct>
  /** one name used for several plants; `candidates` are herb ids or botanical names */
  ambiguous: Record<string, AyurvedaEntry & { candidates: string[] }>
  /** dosage-form word -> its spellings */
  form_words: Record<string, string[]>
}

export function decodeAyurveda(json: unknown): AyurvedaData {
  checkSchema('ayurveda.json', json)
  const data = json as AyurvedaData
  for (const table of ['herbs', 'formulations', 'products', 'ambiguous', 'form_words'] as const) {
    if (typeof data[table] !== 'object' || data[table] === null) throw new DataLoadError('ayurveda.json', `missing ${table}`)
  }
  return data
}

export const loadAyurveda = jsonLoader('ayurveda.json', decodeAyurveda)
