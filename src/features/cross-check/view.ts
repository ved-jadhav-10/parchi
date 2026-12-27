// What the screen shows, from the result of the check. No React and no sentences here.
import type { IdentifiedItem } from '../../shared/types'
import type { CrossCheckResult, Finding, GapReason, UnavailableData } from './types'

export interface ListedItem {
  key: number
  /** null while the item is still being identified */
  item: IdentifiedItem | null
  /** the name the user sees on the card */
  name: string
}

export interface Shown {
  finding: Finding
  /** keys of the entries involved */
  keys: number[]
}

export type GapCode = GapReason | 'database' | 'herb_pairs'
export interface Gap {
  code: GapCode
  keys: number[]
  /** ingredient or herb ids, when the gap is about those rather than whole items */
  ids: string[]
}

export interface TogetherView {
  /** major findings, open */
  important: Shown[]
  /** other open findings: herbs with medicines, two of one kind */
  notes: Shown[]
  moderate: Shown[]
  /** what to say when there is no finding to show, or on top of the findings when the check is partial */
  status: 'incomplete' | 'nothing' | 'too_few' | null
  unconfirmed: number[]
  unknown: number[]
  gaps: Gap[]
  unavailable: UnavailableData[]
  usesDdi: boolean
}

/** Gap reasons in the order they are listed. */
const GAP_ORDER: GapReason[] = [
  'incomplete_composition', 'unlisted_ingredients', 'herb_no_data', 'ingredient_not_in_ddinter', 'skin_eye_ear_not_checked',
]
const unique = <T>(all: T[]) => [...new Set(all)]

/**
 * `checked` is the list the result was made from, in order. Entries no longer in `current` are dropped,
 * so a result that is a moment old never mentions something that has been removed.
 */
export function togetherView(result: CrossCheckResult, checked: ListedItem[], current: ListedItem[]): TogetherView {
  const present = new Set(current.map((e) => e.key))
  const key = (index: number) => checked[index].key
  const shown = (findings: Finding[]): Shown[] =>
    findings.flatMap((finding) => {
      // Metals, toxic plants and the like are already on the item's own card, so they are not repeated here.
      if (finding.code === 'hazard') return []
      const keys = finding.items.map(key)
      return keys.every((k) => present.has(k)) ? [{ finding, keys }] : []
    })
  const findings = shown(result.findings)
  const moderate = shown(result.moderate)

  const { coverage } = result
  const listed = (reason: string) => unique(coverage.notChecked.filter((n) => n.reason === reason).map((n) => key(n.item)))
  const gaps: Gap[] = GAP_ORDER.flatMap((code) => {
    const found = coverage.gaps.filter((g) => g.reason === code && present.has(key(g.item)))
    if (!found.length) return []
    return [{ code, keys: unique(found.map((g) => key(g.item))), ids: unique(found.flatMap((g) => g.id ?? [])) }]
  })
  if (coverage.databaseIncomplete) gaps.push({ code: 'database', keys: [], ids: [] })
  if (coverage.herbPairsNotChecked) gaps.push({ code: 'herb_pairs', keys: [], ids: [] })

  const confirmed = checked.filter((e) => e.item?.status === 'sure' && e.item.kind !== 'unknown' && present.has(e.key)).length
  const none = findings.length + moderate.length === 0
  return {
    important: findings.filter((s) => s.finding.severity === 'major'),
    notes: findings.filter((s) => s.finding.severity !== 'major'),
    moderate,
    status: coverage.unavailable.length ? 'incomplete' : !none ? null : confirmed < 2 ? 'too_few' : 'nothing',
    unconfirmed: listed('unconfirmed_item').filter((k) => present.has(k)),
    unknown: listed('unknown_item').filter((k) => present.has(k)),
    gaps,
    unavailable: coverage.unavailable,
    usesDdi: coverage.databaseIncomplete,
  }
}

/** The section is for two or more items; a single one only when something concerns it on its own. */
export const isShown = (current: ListedItem[], view: TogetherView | null): boolean =>
  current.length > 1 || (!!view && view.important.length + view.notes.length + view.moderate.length > 0)
