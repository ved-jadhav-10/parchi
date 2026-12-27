// Herbs with medicines.
import { indexes, mergeSources, type Line } from './lines'
import type { CrossCheckData, Finding } from './types'

const isMixture = (line: Line): boolean =>
  line.item.kind !== 'herb' || line.item.herbs.length > 1 || line.item.notes.some((n) => n.code === 'herb_known_product_unknown')

export function herbFindings(lines: Line[], data: CrossCheckData): Finding[] {
  const rules = data.herbSafety?.rules ?? []
  const herbLines = lines.filter((l) => l.item.herbs.length > 0)
  const medicineLines = lines.filter((l) => l.systemic && l.ingredients.length > 0)
  const medicines = [...new Set(medicineLines.flatMap((l) => l.ingredients))].sort()
  const herbs = [...new Set(herbLines.flatMap((l) => l.item.herbs))].sort()

  // A herb and a medicine matched by several rules is one finding; medicines sharing herb and rules are listed together.
  const groups = new Map<string, { herb: string; ruleIds: string[]; medicines: string[] }>()
  for (const herb of herbs) {
    for (const medicine of medicines) {
      const classes = data.ingredients.ingredients[medicine]?.classes ?? []
      const ruleIds = rules
        .filter((r) => r.herbs.includes(herb) && (r.with.ingredients.includes(medicine) || r.with.classes.some((c) => classes.includes(c))))
        .map((r) => r.id)
        .sort()
      if (!ruleIds.length) continue
      const key = `${herb}:${ruleIds.join('+')}`
      const group = groups.get(key) ?? { herb, ruleIds, medicines: [] }
      group.medicines.push(medicine)
      groups.set(key, group)
    }
  }

  return [...groups].map(([key, { herb, ruleIds, medicines: found }]) => {
    const from = herbLines.filter((l) => l.item.herbs.includes(herb))
    const matched = rules.filter((r) => ruleIds.includes(r.id))
    return {
      code: 'herb_interaction' as const, id: `herb:${key}`, severity: 'notice' as const,
      evidence: matched.some((r) => r.evidence === 'established') ? ('established' as const) : ('limited' as const),
      items: indexes([...from, ...medicineLines.filter((l) => l.ingredients.some((id) => found.includes(id)))]),
      ingredients: found, herbs: [herb], ruleIds, smallAmountPossible: from.every(isMixture),
      sources: mergeSources(matched.map((r) => r.sources)),
    }
  })
}
