import { checkSchema, jsonLoader } from './json'

export type Compound =
  | { kind: 'compound'; cid: number; formula: string; weight: number }
  | { kind: 'mixture' | 'biologic' | 'not_found'; reason: string }

export type Compounds = Record<string, Compound>

export function decodeCompounds(json: unknown): Compounds {
  checkSchema('compounds.json', json)
  return (json as { compounds: Compounds }).compounds ?? {}
}

const load = jsonLoader('compounds.json', decodeCompounds)

/** Formulas are extra information: if the file is absent or broken, every formula is simply not available. */
export const loadCompounds = (): Promise<Compounds> => load().catch(() => ({}))
