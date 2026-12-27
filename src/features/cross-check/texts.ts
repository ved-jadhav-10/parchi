// The wording that lives in the data files, for a finding. Screen wording for codes lives in shared/i18n.
import type { Localized } from '../../shared/types'
import type { CrossCheckData, Finding } from './types'

export function findingTexts(finding: Finding, data: CrossCheckData): { effects: Localized[]; advice: Localized[] } {
  const none = { effects: [], advice: [] }
  switch (finding.code) {
    case 'interaction':
      return { ...none, effects: finding.ruleIds.flatMap((id) => data.rules?.rules.find((r) => r.id === id)?.effect ?? []) }
    case 'herb_interaction': {
      const rules = finding.ruleIds.flatMap((id) => data.herbSafety?.rules.find((r) => r.id === id) ?? [])
      const advice = [...new Map(rules.map((r) => [r.advice.en, r.advice])).values()]
      return { effects: rules.map((r) => r.effect), advice }
    }
    case 'hazard':
      return { ...none, effects: data.herbSafety?.hazards.flatMap((h) => (h.id === finding.hazardId ? [h.notice] : [])) ?? [] }
    default:
      return none
  }
}
