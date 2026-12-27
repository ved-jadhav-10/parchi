import type { Localized, Source } from '../types'
import { checkSchema, DataLoadError, jsonLoader } from './json'

export type Severity = 'major' | 'moderate'
export type InteractionKind = 'adds_effect' | 'reduces_effect' | 'raises_level' | 'contraindicated'

/** A curated rule: every `a` with every `b` (and, for a three-way rule, every `c`). */
export interface InteractionRule {
  id: string
  a: string[]
  b: string[]
  c?: string[]
  severity: Severity
  kind: InteractionKind
  /** for `reduces_effect`: the side that works less well */
  reduces?: string[]
  /** ingredients whose eye, ear or skin products still count for this rule */
  non_systemic?: string[]
  effect: Localized
  sources: Source[]
  checked_on: string
  reviewed: boolean
}

export interface InteractionRulesData {
  schema: number
  rules: InteractionRule[]
  /** classes where taking two different members is worth pointing out */
  classes: { class: string; sources: Source[] }[]
}

export function decodeInteractionRules(json: unknown): InteractionRulesData {
  checkSchema('interaction_rules.json', json)
  const data = json as InteractionRulesData
  if (!Array.isArray(data.rules) || !Array.isArray(data.classes)) {
    throw new DataLoadError('interaction_rules.json', 'missing rules or classes')
  }
  return data
}

export interface DdiJson {
  schema: number
  source: { name: string; url: string; licence: string; gaps: string }
  levels: string[]
  ingredients: string[]
  ddinter_ids: Record<string, string>
  pairs: [number, number, number][]
}

export interface DdiHit {
  a: string // sorted: a < b
  b: string
  level: Severity
}

export interface DdiIndex {
  /** Major and moderate pairs among these ids; minor and unknown are dropped. */
  among(ids: Iterable<string>): DdiHit[]
  /** False when DDInter does not list the drug at all. */
  covers(id: string): boolean
  source: Source
}

/**
 * No index is built up front: a lookup is one pass over the pairs (a few milliseconds),
 * so loading DDInter never costs more than parsing it.
 */
export function createDdiIndex(json: unknown): DdiIndex {
  checkSchema('ddi.json', json)
  const data = json as DdiJson
  if (!Array.isArray(data.pairs) || !data.source?.licence) throw new DataLoadError('ddi.json', 'missing pairs or licence')
  const position = new Map(data.ingredients.map((id, i) => [id, i]))
  const levelName = data.levels.map((l) => (l === 'major' || l === 'moderate' ? l : null))

  return {
    among(ids) {
      const wanted = new Uint8Array(data.ingredients.length)
      for (const id of ids) {
        const i = position.get(id)
        if (i !== undefined) wanted[i] = 1
      }
      const hits: DdiHit[] = []
      for (const [i, j, lv] of data.pairs) {
        const level = levelName[lv]
        if (!wanted[i] || !wanted[j] || !level || i === j) continue
        const [a, b] = [data.ingredients[i], data.ingredients[j]].sort()
        hits.push({ a, b, level })
      }
      return hits
    },
    covers: (id) => Object.hasOwn(data.ddinter_ids, id),
    source: { label: `${data.source.name} (${data.source.licence})`, url: data.source.url },
  }
}

export const loadInteractionRules = jsonLoader('interaction_rules.json', decodeInteractionRules)
export const loadDdi = jsonLoader('ddi.json', createDdiIndex)
