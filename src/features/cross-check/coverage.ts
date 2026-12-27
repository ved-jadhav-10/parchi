// What was not looked at, so that "nothing found" is never read as more than it is.
import type { IdentifiedItem } from '../../shared/types'
import type { Line } from './lines'
import type { Coverage, CrossCheckData, UnavailableData } from './types'

export function coverageOf(items: IdentifiedItem[], lines: Line[], data: CrossCheckData): Coverage {
  const notChecked = items.flatMap<Coverage['notChecked'][number]>((item, index) => {
    if (item.kind === 'unknown' || item.status === 'unknown') return [{ item: index, reason: 'unknown_item' }]
    return item.status === 'sure' ? [] : [{ item: index, reason: 'unconfirmed_item' }]
  })

  const gaps: Coverage['gaps'] = []
  const medicines = lines.filter((l) => l.ingredients.length > 0)
  const herbal = lines.filter((l) => l.ingredients.length === 0)
  const together = lines.length > 1
  for (const line of lines) {
    const { item, index } = line
    if (!item.composition_complete) gaps.push({ item: index, reason: 'incomplete_composition' })
    if (together && line.ingredients.length && !line.systemic) gaps.push({ item: index, reason: 'skin_eye_ear_not_checked' })
    if (together && line.systemic && data.ddi && medicines.length > 1) {
      for (const id of line.ingredients) {
        if (!data.ddi.covers(id)) gaps.push({ item: index, reason: 'ingredient_not_in_ddinter', id })
      }
    }
    if (data.herbSafety) {
      for (const herb of item.herbs) {
        const known = data.herbSafety.herbs[herb]
        if (!known || known.no_data) gaps.push({ item: index, reason: 'herb_no_data', id: herb })
      }
    }
    if (!line.ingredients.length) {
      const id = item.ayurveda_id
      const recipe = id ? (data.ayurveda?.formulations[id] ?? data.ayurveda?.products[id]) : undefined
      if (recipe?.ingredients.some((p) => !p.herb) || (item.kind === 'herb' && !item.herbs.length)) {
        gaps.push({ item: index, reason: 'unlisted_ingredients' })
      }
    }
  }

  const unavailable: UnavailableData[] = []
  if (together && medicines.length > 1 && !data.ddi) unavailable.push('interactions')
  if (together && !data.rules) unavailable.push('interaction_rules')
  if (herbal.length > 0 && !data.herbSafety) unavailable.push('herb_safety')
  if (medicines.length > 0 && !data.banned) unavailable.push('banned')

  return {
    notChecked,
    gaps,
    unavailable,
    databaseIncomplete: !!data.ddi && medicines.length > 1,
    herbPairsNotChecked: herbal.length > 1,
  }
}
