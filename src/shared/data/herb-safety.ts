import type { Localized, Source } from '../types'
import { checkSchema, DataLoadError, jsonLoader } from './json'

export type Evidence = 'established' | 'limited'

/** Only the fields cross-checking needs; the file carries more. */
export interface HerbSafetyData {
  schema: number
  herbs: Record<string, { no_data?: boolean }>
  rules: {
    id: string
    herbs: string[]
    with: { ingredients: string[]; classes: string[] }
    effect: Localized
    advice: Localized
    evidence: Evidence
    sources: Source[]
  }[]
  hazards: {
    id: string
    match: { herbs?: string[]; elements?: string[]; names?: string[]; latin?: string[]; contains_alcohol?: boolean }
    notice: Localized
    evidence: Evidence
    sources: Source[]
  }[]
}

export function decodeHerbSafety(json: unknown): HerbSafetyData {
  checkSchema('herb_safety.json', json)
  const data = json as HerbSafetyData
  if (!data.herbs || !Array.isArray(data.rules) || !Array.isArray(data.hazards)) {
    throw new DataLoadError('herb_safety.json', 'missing herbs, rules or hazards')
  }
  return data
}

export const loadHerbSafety = jsonLoader('herb_safety.json', decodeHerbSafety)
