// Saving keeps the question the user answered, not the answer's contents: items are looked up again, and a
// confirmation is given back only to exactly the same product with exactly the same contents.
import type { AyurvedaData } from '../../shared/data'
import type { IdentifiedItem } from '../../shared/types'
import type { Candidate } from '../identify'
import { confirmed, rejected, type Entry } from './state'
import type { SavedItem } from './storage'

type Soon<T> = T | Promise<T>

export interface Search {
  identify(text: string): Soon<IdentifiedItem>
  pick(raw: string, candidate: Candidate): Soon<IdentifiedItem>
  suggest(text: string): Soon<Candidate[]>
}

/** A short stable number for a long description (cyrb53). */
function hash(s: string): string {
  let a = 0xdeadbeef
  let b = 0x41c6ce57
  for (let i = 0; i < s.length; i++) {
    a = Math.imul(a ^ s.charCodeAt(i), 2654435761)
    b = Math.imul(b ^ s.charCodeAt(i), 1597334677)
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909)
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36)
}

/** The recipe behind an Ayurvedic item. A corrected Hindi spelling is not a change of contents. */
function recipe(item: IdentifiedItem, data: AyurvedaData): unknown {
  const table = item.kind === 'ayurvedic_product' ? data.products : item.kind === 'formulation' ? data.formulations : data.herbs
  const record = table[item.ayurveda_id!] as unknown as Record<string, unknown> | undefined
  if (!record) return undefined
  const { latin, ingredients, minerals, complete } = record
  return { latin, ingredients, minerals, complete }
}

/** What exactly an item is and holds; null when the data needed to say so is not there. */
export function fingerprint(item: IdentifiedItem, ayurveda: AyurvedaData | null): string | null {
  const herbal = item.ayurveda_id ? (ayurveda ? recipe(item, ayurveda) : undefined) : null
  if (herbal === undefined) return null
  const medicines = item.ingredients
    .map((i) => [i.id, i.mg, i.per_volume_ml ?? 0, !!i.per_volume_assumed, i.other_unit?.unit ?? '', i.other_unit?.amount ?? 0, !!i.strength_unknown])
    .sort((x, y) => String(x[0]).localeCompare(String(y[0])))
  const whole = [item.name, item.form ?? '', item.kind, item.ayurveda_id ?? '', item.composition_complete, medicines, [...item.herbs].sort(), herbal]
  return hash(JSON.stringify(whole, (key, value: unknown) => (key === 'hi' ? undefined : value)))
}

/** What to keep for one entry. */
export function toSaved(entry: Entry, ayurveda: AyurvedaData | null): SavedItem {
  // still being looked up, or could not be checked this time: keep what was there
  if (entry.saved) return entry.saved
  const { raw, item } = entry
  if (entry.rejected) return { raw, rejected: true }
  if (item?.status !== 'sure' || item.name === null) return { raw }
  const contents = fingerprint(item, ayurveda)
  if (!contents) return { raw }
  const { name, form, kind, ayurveda_id } = item
  return { raw, sure: { name, ...(form ? { form } : {}), kind, ...(ayurveda_id ? { ayurveda_id } : {}), contents } }
}

/** Everything the data offers today that could be the saved product. */
async function* offers(search: Search, saved: SavedItem, first: IdentifiedItem) {
  const name = saved.sure!.name
  const picks = async function* (candidates: Candidate[]) {
    for (const c of candidates) if (c.name === name) yield await search.pick(saved.raw, c)
  }
  yield first
  yield* picks(first.candidates)
  const named = await search.identify(name)
  yield { ...named, raw: saved.raw }
  yield* picks(named.candidates)
  yield* picks(await search.suggest(name))
}

export interface Restored {
  item: IdentifiedItem
  rejected?: boolean
  /** the check could not be made, so what was saved stays saved */
  keep?: boolean
}

export async function restore(search: Search, saved: SavedItem, ayurveda: AyurvedaData | null): Promise<Restored> {
  const first = await search.identify(saved.raw)
  if (saved.rejected) return { item: rejected(first), rejected: true }
  if (!saved.sure) return { item: first }
  for await (const item of offers(search, saved, first)) {
    if (item.name !== null && fingerprint(item, ayurveda) === saved.sure.contents) return { item: confirmed(item) }
  }
  // Not the same any more: whatever was found has to be asked about again.
  const item: IdentifiedItem = first.status === 'sure' ? { ...first, status: 'confirm' } : first
  if (saved.sure.ayurveda_id && !ayurveda) return { item, keep: true }
  return { item: { ...item, notes: [...item.notes, { code: 'saved_changed' }] } }
}
