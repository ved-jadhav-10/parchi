import type { IdentifiedItem, Ingredient, ItemKind, Note } from '../../shared/types'

export type Choice = IdentifiedItem['candidates'][number]

export interface Entry {
  key: number
  raw: string
  /** null while the medicine list is still getting ready */
  item: IdentifiedItem | null
  /** the user said none of the guesses is what they take */
  rejected?: boolean
}

export type NoticeType = 'added' | 'addedUnconfirmed' | 'addedUnknown' | 'duplicate' | 'confirmed' | 'removed'

export interface Notice {
  seq: number
  type: NoticeType
  name: string
  key: number
}

export interface ListState {
  entries: Entry[]
  nextKey: number
  removed: { entry: Entry; index: number } | null
  notice: Notice | null
}

export type Action =
  | { type: 'add'; raws: string[] }
  | { type: 'addItem'; item: IdentifiedItem }
  | { type: 'resolve'; key: number; item: IdentifiedItem }
  | { type: 'confirm'; key: number }
  | { type: 'choose'; key: number; item: IdentifiedItem }
  | { type: 'reject'; key: number }
  | { type: 'remove'; key: number }
  | { type: 'undo' }

export const emptyList: ListState = { entries: [], nextKey: 1, removed: null, notice: null }

export const displayName = (e: Entry): string => e.item?.name ?? e.raw

const signature = (ingredients: Ingredient[]) =>
  ingredients
    .map((i) => `${i.id}:${i.mg}:${i.per_volume_ml ?? ''}:${i.other_unit?.amount ?? ''}`)
    .sort()
    .join('|')

/** What makes two entries the same thing. */
export const identity = (item: IdentifiedItem): string =>
  item.name === null
    ? `?${item.raw.trim().toLowerCase()}`
    : `${item.name.toLowerCase()}|${item.form ?? ''}|${signature(item.ingredients)}`

/** Notes that were only about which product was meant; they stop applying once the user has said. */
const MATCHING_NOTES = new Set([
  'read_as', 'read_as_unlisted_word', 'read_as_maybe_missing', 'look_alike', 'strength_assumed',
  'strength_not_found', 'form_not_found',
])

export const confirmed = (item: IdentifiedItem): IdentifiedItem => ({
  ...item,
  status: 'sure',
  notes: item.notes.filter((n) => !MATCHING_NOTES.has(n.code)),
  candidates: [],
})

/**
 * The item for a suggestion or candidate the user picked. `looked` is what the matcher says for that name:
 * when it is the same product it carries the completeness and notes that a choice does not.
 */
export function itemFromChoice(raw: string, choice: Choice, looked?: IdentifiedItem): IdentifiedItem {
  if (looked && looked.name === choice.name && looked.form === choice.form && signature(looked.ingredients) === signature(choice.ingredients))
    return confirmed({ ...looked, raw })
  const kind: ItemKind = choice.kind
  const notes: Note[] = choice.ingredients.some((i) => i.strength_unknown) ? [{ code: 'generic_strength_missing' }] : []
  return {
    raw, kind, name: choice.name, form: choice.form, ingredients: choice.ingredients, herbs: [], status: 'sure',
    // For a brand we cannot tell here whether the source listed every ingredient, so do not claim it.
    composition_complete: kind === 'generic', notes, candidates: [],
  }
}

const firstWord = (name: string) => name.toLowerCase().split(/[\s-]+/)[0]
const ids = (ingredients: Ingredient[]) => ingredients.map((i) => i.id).sort().join('|')

/**
 * When no strength was typed the matcher offers the common one. Returns the candidates that are other
 * strengths of that same brand, apart from the other names; null when strength is not the question.
 */
export function strengthChoice(item: IdentifiedItem): { strengths: Choice[]; others: Choice[] } | null {
  if (item.status !== 'confirm' || !item.name || !item.notes.some((n) => n.code === 'strength_assumed')) return null
  const same = (c: Choice) => firstWord(c.name) === firstWord(item.name!) && ids(c.ingredients) === ids(item.ingredients)
  const strengths = item.candidates.filter(same)
  return strengths.length ? { strengths, others: item.candidates.filter((c) => !same(c)) } : null
}

export const rejected = (item: IdentifiedItem): IdentifiedItem => ({
  ...item,
  kind: 'unknown', name: null, form: undefined, ingredients: [], herbs: [], status: 'unknown',
  composition_complete: false, notes: [{ code: 'not_identified' }], candidates: [],
})

const addedType = (item: IdentifiedItem): NoticeType =>
  item.status === 'sure' ? 'added' : item.status === 'confirm' ? 'addedUnconfirmed' : 'addedUnknown'

const notice = (s: ListState, type: NoticeType, name: string, key: number): Notice => ({
  seq: (s.notice?.seq ?? 0) + 1, type, name, key,
})

/** Put `item` on entry `key`; if another entry is already the same thing, keep only that one and say so. */
function settle(state: ListState, key: number, item: IdentifiedItem, type: NoticeType): ListState {
  const id = identity(item)
  // A guess from a different spelling is not merged away before the user has said what it is.
  const raw = item.raw.toLowerCase()
  const twin = state.entries.find(
    (e) => e.key !== key && e.item && identity(e.item) === id && (item.status !== 'confirm' || e.item.raw.toLowerCase() === raw),
  )
  if (twin) {
    // The user explicitly picking the product settles a twin that was still waiting for confirmation.
    const upgrade = item.status === 'sure' && twin.item!.status !== 'sure'
    return {
      ...state,
      entries: state.entries.filter((e) => e.key !== key).map((e) => (e === twin && upgrade ? { ...e, item } : e)),
      notice: notice(state, 'duplicate', displayName(twin), twin.key),
    }
  }
  return {
    ...state,
    entries: state.entries.map((e) => (e.key === key ? { ...e, item } : e)),
    notice: notice(state, type, item.name ?? item.raw, key),
  }
}

export function listReducer(state: ListState, action: Action): ListState {
  switch (action.type) {
    case 'add': {
      const added = action.raws.map((raw, i): Entry => ({ key: state.nextKey + i, raw, item: null }))
      return { ...state, entries: [...state.entries, ...added], nextKey: state.nextKey + added.length, removed: null }
    }
    case 'addItem': {
      const key = state.nextKey
      const withEntry: ListState = {
        ...state,
        entries: [...state.entries, { key, raw: action.item.raw, item: null }],
        nextKey: key + 1,
        removed: null,
      }
      return settle(withEntry, key, action.item, addedType(action.item))
    }
    case 'resolve': {
      const entry = state.entries.find((e) => e.key === action.key)
      if (!entry || entry.item) return state
      return settle(state, action.key, action.item, addedType(action.item))
    }
    case 'confirm': {
      const entry = state.entries.find((e) => e.key === action.key)
      if (!entry?.item || entry.item.name === null) return state
      return settle(state, action.key, confirmed(entry.item), 'confirmed')
    }
    case 'choose':
      return state.entries.some((e) => e.key === action.key) ? settle(state, action.key, action.item, 'confirmed') : state
    case 'reject': {
      const entry = state.entries.find((e) => e.key === action.key)
      if (!entry?.item) return state
      return {
        ...state,
        entries: state.entries.map((e) => (e === entry ? { ...e, item: rejected(entry.item!), rejected: true } : e)),
        notice: notice(state, 'addedUnknown', entry.raw, entry.key),
      }
    }
    case 'remove': {
      const index = state.entries.findIndex((e) => e.key === action.key)
      if (index < 0) return state
      const entry = state.entries[index]
      return {
        ...state,
        entries: state.entries.filter((e) => e !== entry),
        removed: { entry, index },
        notice: notice(state, 'removed', displayName(entry), entry.key),
      }
    }
    case 'undo': {
      if (!state.removed) return state
      const { entry, index } = state.removed
      const entries = [...state.entries]
      entries.splice(index, 0, entry)
      const restored = { ...state, entries, removed: null }
      // It may have been added again since; then keep just one.
      return entry.item ? settle(restored, entry.key, entry.item, addedType(entry.item)) : restored
    }
  }
}
