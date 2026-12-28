// The confirmed items, prepared once for all the checks.
import type { IdentifiedItem } from '../../shared/types'
import { isSystemic } from '../../shared/routes'

export interface Line {
  index: number
  item: IdentifiedItem
  ingredients: string[] // unique, sorted
  systemic: boolean
}

/** Only items the user has confirmed are checked. */
export function confirmedLines(items: IdentifiedItem[]): Line[] {
  return items.flatMap((item, index) =>
    item.status === 'sure' && item.kind !== 'unknown'
      ? [{ index, item, ingredients: [...new Set(item.ingredients.map((i) => i.id))].sort(), systemic: isSystemic(item.form) }]
      : [],
  )
}

export const indexes = (lines: Line[]): number[] => [...new Set(lines.map((l) => l.index))].sort((a, b) => a - b)

/** True when the two sides can be found in two different items. */
export const acrossItems = (a: Line[], b: Line[]): boolean => a.some((x) => b.some((y) => x.index !== y.index))

export function mergeSources<T extends { url: string }>(lists: T[][]): T[] {
  return [...new Map(lists.flat().map((s) => [s.url, s])).values()]
}
