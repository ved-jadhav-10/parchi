import type { IdentifiedItem } from '../../shared/types'
import { bannedFindings } from './banned'
import { classFindings } from './classes'
import { coverageOf } from './coverage'
import { duplicateFindings } from './duplicates'
import { hazardFindings } from './hazards'
import { herbFindings } from './herbs'
import { confirmedLines, mergeSources } from './lines'
import { pairFindings, tripleFindings, type InteractionFinding } from './pairs'
import { FINDING_CODES, type CrossCheckData, type CrossCheckResult, type Finding, type FindingSeverity } from './types'

const SEVERITY: Record<FindingSeverity, number> = { major: 0, moderate: 1, notice: 2 }

/** Most important first; the same items always give the same order. */
function compare(a: Finding, b: Finding): number {
  return (
    FINDING_CODES.indexOf(a.code) - FINDING_CODES.indexOf(b.code) ||
    SEVERITY[a.severity] - SEVERITY[b.severity] ||
    a.items.join(',').localeCompare(b.items.join(','), 'en', { numeric: true }) ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  )
}

/**
 * A moderate pair that is already part of a three-way finding is not said again;
 * a pair that is also a same-class pair is said once (as the interaction if major, else as the class).
 */
function merge(pairs: InteractionFinding[], triples: ReturnType<typeof tripleFindings>, classes: ReturnType<typeof classFindings>) {
  const insideTriple = (p: InteractionFinding) =>
    triples.some(({ groups }) => {
      const [x, y] = p.ingredients.map((id) => groups.findIndex((g) => g.includes(id)))
      return x >= 0 && y >= 0 && x !== y
    })
  let kept = pairs.filter((p) => !(p.severity === 'moderate' && insideTriple(p)))

  const same = classes.flatMap((c) => {
    const within = kept.filter((p) => p.ingredients.every((id) => c.ingredients.includes(id)))
    for (const p of within) if (p.severity === 'major') p.classId = c.classId
    const major = within.filter((p) => p.severity === 'major')
    const moderate = within.filter((p) => p.severity === 'moderate')
    kept = kept.filter((p) => !moderate.includes(p))
    // Dropped when the major findings already name every member of the class.
    const named = new Set(major.flatMap((p) => p.ingredients))
    if (c.ingredients.every((id) => named.has(id))) return []
    const extra = moderate.flatMap((p) => p.sources)
    return [{ ...c, sources: mergeSources([c.sources, extra]) }]
  })

  return { pairs: kept, classes: same }
}

export function checkTogether(items: IdentifiedItem[], data: CrossCheckData): CrossCheckResult {
  const lines = confirmedLines(items)
  const triples = tripleFindings(lines, data)
  const merged = merge(pairFindings(lines, data), triples, classFindings(lines, data))

  const all: Finding[] = [
    ...duplicateFindings(lines, data),
    ...triples.map((t) => t.finding),
    ...merged.pairs,
    ...herbFindings(lines, data),
    ...merged.classes,
    ...bannedFindings(lines, data),
    ...hazardFindings(lines, data),
  ].sort(compare)

  const isModerate = (f: Finding) => f.code === 'interaction' && f.severity === 'moderate'
  return { findings: all.filter((f) => !isModerate(f)), moderate: all.filter(isModerate), coverage: coverageOf(items, lines, data) }
}
