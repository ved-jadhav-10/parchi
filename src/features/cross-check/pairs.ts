// Medicine with medicine: curated rules on top of DDInter levels.
import type { InteractionRule, Severity } from '../../shared/data'
import { acrossItems, indexes, mergeSources, type Line } from './lines'
import type { CrossCheckData, Finding } from './types'

export type InteractionFinding = Extract<Finding, { code: 'interaction' }>

const RANK: Record<Severity, number> = { moderate: 1, major: 2 }
const pairKey = (a: string, b: string) => (a < b ? `${a}+${b}` : `${b}+${a}`)

/**
 * Lines holding an ingredient that count for interactions: taken into the body, or named by the rule
 * as absorbed from where it is put (timolol eye drops).
 */
function holders(lines: Line[], id: string, rule?: InteractionRule): Line[] {
  return lines.filter((l) => l.ingredients.includes(id) && (l.systemic || rule?.non_systemic?.includes(id)))
}

/** A pair sold together in one product was put together on purpose: it is never flagged. */
const soldTogether = (lines: Line[], a: string, b: string) => lines.some((l) => l.ingredients.includes(a) && l.ingredients.includes(b))

export function pairFindings(lines: Line[], data: CrossCheckData): InteractionFinding[] {
  const present = new Set(lines.flatMap((l) => l.ingredients))
  const found = new Map<string, { a: string; b: string; rules: InteractionRule[]; database?: Severity; lines: Line[] }>()

  const add = (x: string, y: string, rule?: InteractionRule, database?: Severity) => {
    if (x === y || soldTogether(lines, x, y)) return
    const [a, b] = x < y ? [x, y] : [y, x]
    const la = holders(lines, a, rule)
    const lb = holders(lines, b, rule)
    if (!acrossItems(la, lb)) return
    const key = pairKey(a, b)
    const entry = found.get(key) ?? { a, b, rules: [], lines: [] }
    if (rule && !entry.rules.includes(rule)) entry.rules.push(rule)
    if (database) entry.database = database
    entry.lines.push(...la, ...lb)
    found.set(key, entry)
  }

  for (const rule of data.rules?.rules ?? []) {
    if (rule.c) continue
    for (const x of rule.a) {
      if (!present.has(x)) continue
      for (const y of rule.b) if (present.has(y)) add(x, y, rule)
    }
  }
  const systemic = new Set(lines.filter((l) => l.systemic).flatMap((l) => l.ingredients))
  for (const hit of data.ddi?.among(systemic) ?? []) add(hit.a, hit.b, undefined, hit.level)

  return [...found].map(([key, { a, b, rules, database, lines: involved }]) => {
    rules.sort((p, q) => RANK[q.severity] - RANK[p.severity] || (p.id < q.id ? -1 : 1))
    const curated = rules[0]?.severity
    // The higher of the two levels wins; the curated text is used whenever there is one.
    const severity = curated && (!database || RANK[curated] >= RANK[database]) ? curated : database!
    return {
      code: 'interaction' as const, id: `interaction:${key}`, severity,
      evidence: rules.length ? ('established' as const) : ('database' as const),
      items: indexes(involved), ingredients: [a, b], herbs: [],
      ruleIds: rules.map((r) => r.id),
      ...(rules.length ? { kind: rules[0].kind } : {}),
      reduces: [...new Set(rules.flatMap((r) => r.reduces ?? []))].filter((id) => id === a || id === b).sort(),
      sources: mergeSources([...rules.map((r) => r.sources), database && data.ddi ? [data.ddi.source] : []]),
    }
  })
}

/** Three-way rules (painkiller + blood pressure medicine + water tablet): one finding per rule. */
export function tripleFindings(lines: Line[], data: CrossCheckData): { finding: InteractionFinding; groups: string[][] }[] {
  return (data.rules?.rules ?? []).flatMap((rule) => {
    if (!rule.c) return []
    const groups = [rule.a, rule.b, rule.c].map((side) => side.filter((id) => holders(lines, id).length > 0).sort())
    if (groups.some((g) => g.length === 0)) return []
    const involved = groups.flatMap((g) => g.flatMap((id) => holders(lines, id)))
    // All three inside one product is that product's make-up, not something the user combined.
    if (lines.some((l) => groups.every((g) => g.some((id) => l.ingredients.includes(id))))) return []
    const finding: InteractionFinding = {
      code: 'interaction', id: `interaction:${rule.id}`, severity: rule.severity, evidence: 'established',
      items: indexes(involved), ingredients: [...new Set(groups.flat())].sort(), herbs: [],
      ruleIds: [rule.id], kind: rule.kind, reduces: [], sources: rule.sources,
    }
    return [{ finding, groups }]
  })
}
