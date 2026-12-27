import type { CrossCheckData, Finding } from './types'
import { indexes, type Line } from './lines'

const SUPPLEMENT_CLASSES = new Set(['vitamin', 'vitamin_b12', 'supplement', 'probiotic'])

export function duplicateFindings(lines: Line[], data: CrossCheckData): Finding[] {
  const byIngredient = new Map<string, Line[]>()
  for (const line of lines) {
    for (const id of line.ingredients) byIngredient.set(id, [...(byIngredient.get(id) ?? []), line])
  }
  return [...byIngredient].flatMap(([id, found]) => {
    if (found.length < 2) return []
    const classes = data.ingredients.ingredients[id]?.classes ?? []
    // A repeated vitamin is still said, but not as loudly as a repeated medicine.
    const supplement = classes.length > 0 && classes.every((c) => SUPPLEMENT_CLASSES.has(c))
    return [{
      code: 'duplicate_ingredient' as const, id: `duplicate:${id}`, severity: supplement ? ('notice' as const) : ('major' as const),
      evidence: 'established' as const, items: indexes(found), ingredients: [id], herbs: [], sources: [],
    }]
  })
}
