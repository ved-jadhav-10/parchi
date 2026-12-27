import { checkSchema, jsonLoader } from './json'

export interface IngredientInfo {
  name: string
  curated: boolean
  atc?: string[]
  classes?: string[]
  /** strengths under `below` mg are written in mcg on packs, in these forms (all forms when not set) */
  mcg?: { below: number; forms?: string[] }
}

export interface IngredientsData {
  schema: number
  ingredients: Record<string, IngredientInfo>
  aliases: Record<string, string>
  normalise: { salt_words: string[]; inorganic_bases: string[] }
  /** [written name, expected ingredient id] pairs from the data build, used to test canonicalisation */
  examples: [string, string | null][]
}

export function decodeIngredients(json: unknown): IngredientsData {
  checkSchema('ingredients.json', json)
  return json as IngredientsData
}

export const loadIngredients = jsonLoader('ingredients.json', decodeIngredients)
