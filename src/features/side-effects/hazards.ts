import type { Localized, Source } from '../../shared/types'

export interface HazardMatch {
  herbs?: string[]
  elements?: string[]
  /** lower-case starts of an ingredient's English name */
  names?: string[]
  /** starts of a botanical name */
  latin?: string[]
  contains_alcohol?: boolean
}

export interface Hazard {
  id: string
  match: HazardMatch
  notice: Localized
  evidence: string
  sources: Source[]
}

export interface Part {
  name: Localized | string
  herb?: string | null
  latin?: string
  element?: string
  /** set when the listed part is this kind of preparation, such as "oil" */
  form?: string
}

export interface Preparation {
  parts?: Part[]
  ingredients?: Part[]
  minerals?: Part[]
  contains_alcohol?: boolean
}

/** The same rules as matches() in data/scripts/validate-herb-safety-ayurveda.ts. */
export function matchesHazard(m: HazardMatch, item: Preparation): boolean {
  if (m.contains_alcohol && item.contains_alcohol) return true
  return (item.parts ?? []).some((p) => {
    const name = typeof p.name === 'string' ? p.name : p.name.en
    return (
      m.herbs?.includes(p.herb ?? '') ||
      m.elements?.includes(p.element ?? '') ||
      m.names?.some((n) => name.toLowerCase().startsWith(n)) ||
      m.latin?.some((l) => p.latin?.startsWith(l))
    )
  })
}

export const hazardsFor = (hazards: Hazard[], item: Preparation): Hazard[] =>
  hazards.filter((h) => matchesHazard(h.match, item))
