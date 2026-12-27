// Two different medicines of one class in different items.
import { acrossItems, indexes, mergeSources, type Line } from './lines'
import type { CrossCheckData, Finding } from './types'

export type ClassFinding = Extract<Finding, { code: 'same_class' }>

export function classFindings(lines: Line[], data: CrossCheckData): ClassFinding[] {
  const systemic = lines.filter((l) => l.systemic)
  return (data.rules?.classes ?? []).flatMap((group) => {
    const members = [...new Set(systemic.flatMap((l) => l.ingredients))]
      .filter((id) => data.ingredients.ingredients[id]?.classes?.includes(group.class))
      .sort()
    const holding = (id: string) => systemic.filter((l) => l.ingredients.includes(id))
    const paired = members.filter((a) => members.some((b) => a !== b && acrossItems(holding(a), holding(b))))
    if (!paired.length) return []
    return [{
      code: 'same_class' as const, id: `class:${group.class}`, severity: 'notice' as const, evidence: 'established' as const,
      items: indexes(paired.flatMap(holding)), ingredients: paired, herbs: [], classId: group.class,
      sources: mergeSources([group.sources]),
    }]
  })
}
