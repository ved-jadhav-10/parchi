// The list as kept on this device, when the user asks for that. Only what rebuilds it: no contents, no notes.
import type { ItemKind } from '../../shared/types'

export const KEY = 'parchi.list'
const VERSION = 1

export interface SavedItem {
  /** what was typed or picked */
  raw: string
  /** the user said none of the guesses is what they take */
  rejected?: true
  /** present only for an item that was identified for certain; `contents` is a fingerprint of what was in it */
  sure?: { name: string; form?: string; kind: ItemKind; ayurveda_id?: string; contents: string }
}

export type Parsed =
  | { state: 'ok'; items: SavedItem[]; dropped: number }
  /** written by a later version; left exactly as it is */
  | { state: 'newer' }
  | { state: 'broken' }

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const text = (v: unknown): v is string => typeof v === 'string' && v.trim() !== ''
const KINDS: ItemKind[] = ['brand', 'generic', 'herb', 'formulation', 'ayurvedic_product']

function savedItem(v: unknown): SavedItem | null {
  if (!isObject(v) || !text(v.raw)) return null
  const item: SavedItem = { raw: v.raw }
  if (v.rejected === true) return { ...item, rejected: true }
  const s = v.sure
  // a confirmation that cannot be read in full is no confirmation
  if (isObject(s) && text(s.name) && text(s.contents) && KINDS.includes(s.kind as ItemKind)) {
    item.sure = {
      name: s.name,
      ...(text(s.form) ? { form: s.form } : {}),
      kind: s.kind as ItemKind,
      ...(text(s.ayurveda_id) ? { ayurveda_id: s.ayurveda_id } : {}),
      contents: s.contents,
    }
  }
  return item
}

export const serialise = (items: SavedItem[]): string => JSON.stringify({ v: VERSION, items })

export function parseSaved(stored: string): Parsed {
  let json: unknown
  try {
    json = JSON.parse(stored)
  } catch {
    return { state: 'broken' }
  }
  if (!isObject(json) || typeof json.v !== 'number') return { state: 'broken' }
  if (json.v > VERSION) return { state: 'newer' }
  if (json.v !== VERSION || !Array.isArray(json.items)) return { state: 'broken' }
  const items = json.items.flatMap((i) => savedItem(i) ?? [])
  return { state: 'ok', items, dropped: json.items.length - items.length }
}

/**
 * Whether two saved lists hold the same things with the same answers. They may still differ in the order, in the
 * fingerprint, or because one tab has not finished looking an item up; none of that is a change worth stopping for.
 */
export function sameItems(a: string, b: string): boolean {
  const [x, y] = [a, b].map((text) => {
    const parsed = parseSaved(text)
    const key = (i: SavedItem) => JSON.stringify([i.raw, !!i.rejected])
    return parsed.state === 'ok' ? [...parsed.items].sort((i, j) => key(i).localeCompare(key(j))) : null
  })
  if (!x || !y || x.length !== y.length) return false
  const product = ({ sure }: SavedItem) => sure && JSON.stringify([sure.name, sure.form, sure.kind, sure.ayurveda_id])
  return x.every((i, n) => {
    const j = y[n]
    return i.raw === j.raw && !!i.rejected === !!j.rejected && (!i.sure || !j.sure || product(i) === product(j))
  })
}

/** null: nothing is saved. undefined: storage cannot be read. */
export function readStored(): string | null | undefined {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return undefined
  }
}

/** False when the browser refused: storage blocked or full. */
export function writeStored(value: string): boolean {
  try {
    localStorage.setItem(KEY, value)
    return true
  } catch {
    return false
  }
}

export function eraseStored(): boolean {
  try {
    localStorage.removeItem(KEY)
    return true
  } catch {
    return false
  }
}

// For the one reload into a new version, in this tab only, so that a list that is not saved is not lost.
const CARRY = 'parchi.carry'

export function keepCarried(status: string, list: string): boolean {
  try {
    sessionStorage.setItem(CARRY, JSON.stringify({ status, list }))
    return true
  } catch {
    return false
  }
}

export function readCarried(): { status: string; items: SavedItem[] } | null {
  try {
    const { status, list } = JSON.parse(sessionStorage.getItem(CARRY)!) as { status: string; list: string }
    const parsed = parseSaved(list)
    return parsed.state === 'ok' ? { status, items: parsed.items } : null
  } catch {
    return null
  }
}

export function dropCarried(): void {
  try {
    sessionStorage.removeItem(CARRY)
  } catch {
    // nothing was kept, then
  }
}

/** Whether there is a list to come back to: one saved on this device, or one carried over a reload for a new version. */
export const hasKeptList = (): boolean => !!readStored() || readCarried() !== null
