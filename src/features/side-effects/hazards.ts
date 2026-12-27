import { matchesHazard, type HazardMatch, type Preparation } from '../../shared/hazards'
import type { Localized, Source } from '../../shared/types'

export interface Hazard {
  id: string
  match: HazardMatch
  notice: Localized
  evidence: string
  sources: Source[]
}

export const hazardsFor = (hazards: Hazard[], item: Preparation): Hazard[] =>
  hazards.filter((h) => matchesHazard(h.match, item))
