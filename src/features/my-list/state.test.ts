import { describe, expect, it } from 'vitest'
import type { IdentifiedItem } from '../../shared/types'
import { emptyList, picked, listReducer, strengthChoice, type Action, type ListState } from './state'

const item = (over: Partial<IdentifiedItem> = {}): IdentifiedItem => ({
  raw: 'dolo', kind: 'brand', name: 'Dolo 650', form: 'tablet', ingredients: [{ id: 'paracetamol', mg: 650 }], herbs: [],
  status: 'sure', composition_complete: true, notes: [], candidates: [], ...over,
})
const run = (...actions: Action[]): ListState => actions.reduce(listReducer, emptyList)

describe('listReducer', () => {
  it('queues entries, then fills them in any order', () => {
    const s = run({ type: 'add', raws: ['a', 'b'] }, { type: 'resolve', key: 2, item: item({ name: 'B' }) })
    expect(s.entries.map((e) => [e.key, e.item?.name ?? null])).toEqual([[1, null], [2, 'B']])
    expect(s.notice).toMatchObject({ type: 'added', name: 'B' })
  })

  it('does not add the same thing twice, and says so', () => {
    const s = run({ type: 'addItem', item: item() }, { type: 'add', raws: ['Dolo 650'] }, { type: 'resolve', key: 2, item: item() })
    expect(s.entries).toHaveLength(1)
    expect(s.notice).toMatchObject({ type: 'duplicate', name: 'Dolo 650', key: 1 })
  })

  it('confirms an item and drops the notes about matching', () => {
    const unsure = item({ status: 'confirm', notes: [{ code: 'read_as' }, { code: 'discontinued' }], candidates: [item() as never] })
    const s = run({ type: 'addItem', item: unsure }, { type: 'confirm', key: 1 })
    expect(s.entries[0].item).toMatchObject({ status: 'sure', candidates: [], notes: [{ code: 'discontinued' }] })
  })

  it('merges when a confirmation turns out to be a duplicate', () => {
    const other = item({ raw: 'dolo 65', status: 'confirm', name: 'Dolo 500', ingredients: [{ id: 'paracetamol', mg: 500 }] })
    const s = run({ type: 'addItem', item: item() }, { type: 'addItem', item: other }, { type: 'choose', key: 2, item: item() })
    expect(s.entries.map((e) => e.key)).toEqual([1])
    expect(s.notice?.type).toBe('duplicate')
  })

  it('asks about a guess even when the product it guesses is already listed', () => {
    const guess = item({ raw: 'doloo 650', status: 'confirm' })
    const asked = run({ type: 'addItem', item: item() }, { type: 'addItem', item: guess })
    expect(asked.entries).toHaveLength(2)
    const after = listReducer(asked, { type: 'confirm', key: 2 })
    expect(after.entries.map((e) => e.key)).toEqual([1])
    expect(after.notice?.type).toBe('duplicate')
  })

  it('keeps a rejected item on the list as unknown', () => {
    const s = run({ type: 'addItem', item: item({ status: 'confirm' }) }, { type: 'reject', key: 1 })
    expect(s.entries[0].item).toMatchObject({ status: 'unknown', name: null, ingredients: [], candidates: [] })
    expect(s.entries[0].raw).toBe('dolo')
    expect(s.entries[0].rejected).toBe(true)
  })

  it('removes and undoes to the same place', () => {
    const three: Action[] = ['A', 'B', 'C'].map((name) => ({ type: 'addItem', item: item({ name, raw: name }) }))
    const removed = run(...three, { type: 'remove', key: 2 })
    expect(removed.entries.map((e) => e.key)).toEqual([1, 3])
    expect(removed.removed?.index).toBe(1)
    expect(listReducer(removed, { type: 'undo' }).entries.map((e) => e.key)).toEqual([1, 2, 3])
  })
})

describe('strengthChoice', () => {
  const cand = (name: string, mg: number, id = 'paracetamol') => ({ name, form: 'tablet', kind: 'brand' as const, ingredients: [{ id, mg }] })

  it('sets the other strengths of the same brand apart from other names', () => {
    const offered = item({
      name: 'Dolo 650', status: 'confirm', notes: [{ code: 'strength_assumed' }],
      candidates: [cand('Dolo 500', 500), cand('Dolo 1000mg', 1000), cand('Dolo Plus', 100, 'aceclofenac'), cand('Calpol 500mg', 500)],
    })
    const split = strengthChoice(offered)!
    expect(split.strengths.map((c) => c.name)).toEqual(['Dolo 500', 'Dolo 1000mg'])
    expect(split.others.map((c) => c.name)).toEqual(['Dolo Plus', 'Calpol 500mg'])
  })

  it('is not asked when the matcher did not assume a strength', () => {
    expect(strengthChoice(item({ status: 'confirm', notes: [{ code: 'read_as' }], candidates: [cand('Dolo 500', 500)] }))).toBeNull()
  })
})

describe('picked', () => {
  it('asks nothing more about a medicine chosen by name, but leaves an Ayurvedic question open', () => {
    expect(picked(item({ status: 'confirm', notes: [{ code: 'strength_assumed' }] }))).toMatchObject({ status: 'sure', notes: [] })
    const shared = item({ kind: 'herb', name: 'Brahmi', status: 'confirm', ingredients: [], notes: [{ code: 'ambiguous_name' }] })
    expect(picked(shared)).toBe(shared)
  })

  it('keeps the warnings that stay true after a yes', () => {
    const unsure = item({
      kind: 'herb', status: 'confirm', ingredients: [],
      notes: [{ code: 'herb_known_product_unknown' }, { code: 'variant_not_listed' }, { code: 'also_a_medicine' }],
    })
    const s = run({ type: 'addItem', item: unsure }, { type: 'confirm', key: 1 })
    expect(s.entries[0].item!.notes.map((n) => n.code)).toEqual(['herb_known_product_unknown', 'variant_not_listed'])
  })

  it('tells two Ayurvedic entries with the same name apart', () => {
    const herb = item({ kind: 'herb', name: 'Tulsi', ingredients: [], ayurveda_id: 'tulsi' })
    const product = item({ kind: 'ayurvedic_product', name: 'Tulsi', ingredients: [], ayurveda_id: 'himalaya_tulasi' })
    expect(run({ type: 'addItem', item: herb }, { type: 'addItem', item: product }).entries).toHaveLength(2)
  })
})
