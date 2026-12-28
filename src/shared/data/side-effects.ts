import type { Localized, Source } from '../types'
import { checkSchema, DataLoadError, jsonLoader } from './json'

/** One medicine ingredient in side_effects.json. */
export interface SideEffectEntry {
  common: string[]
  serious: string[]
  careful: string[]
  sources: Source[]
  /** the route the data is about; absent for the medicine taken by mouth or injected */
  route?: string
  no_data?: boolean
}

export interface SideEffectsData {
  schema: number
  terms: Record<string, Localized>
  items: Record<string, SideEffectEntry>
}

export function decodeSideEffects(json: unknown): SideEffectsData {
  checkSchema('side_effects.json', json)
  const data = json as SideEffectsData
  if (!data.terms || !data.items) throw new DataLoadError('side_effects.json', 'missing terms or items')
  return data
}

const load = jsonLoader('side_effects.json', decodeSideEffects)

/**
 * A file that is not there means we have no data yet, so every medicine says so.
 * Any other failure, such as no network, stays an error.
 */
export const loadSideEffects = (): Promise<SideEffectsData> =>
  load().catch((e: unknown) => {
    if (e instanceof DataLoadError && e.message.endsWith('HTTP 404')) return { schema: 1, terms: {}, items: {} }
    throw e
  })
