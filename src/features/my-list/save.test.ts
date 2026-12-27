import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { decodeAyurveda, decodeBrands, decodeIngredients, type AyurvedaData, type BrandRecord, type IngredientsData } from '../../shared/data'
import type { IdentifiedItem } from '../../shared/types'
import { createIdentifier, type Identifier } from '../identify/identifier'
import { fingerprint, restore, toSaved, type Search } from './restore'
import { emptyList, listReducer, savedList, type Action, type Entry, type ListState } from './state'
import { parseSaved, sameItems, serialise, type SavedItem } from './storage'

const read = (file: string) => JSON.parse(readFileSync(`public/data/${file}`, 'utf8'))

let brands: BrandRecord[]
let ingredients: IngredientsData
let ayurveda: AyurvedaData
let now: Identifier
beforeAll(() => {
  brands = decodeBrands(read('brands.json'))
  ingredients = decodeIngredients(read('ingredients.json'))
  ayurveda = decodeAyurveda(read('ayurveda.json'))
  now = createIdentifier(brands, ingredients, ayurveda)
})

const search = (i: Identifier): Search => ({ identify: i.identify, pick: i.itemFromCandidate, suggest: (t) => i.suggest(t) })
const entry = (item: IdentifiedItem, raw = item.raw): Entry => ({ key: 1, raw, item })
/** save as the app does, through the text kept in storage */
const roundTrip = (e: Entry): SavedItem => {
  const parsed = parseSaved(serialise([toSaved(e, ayurveda)]))
  if (parsed.state !== 'ok') throw new Error(parsed.state)
  return parsed.items[0]
}

describe('what is kept', () => {
  it('is what was typed and the answer given, never the contents', () => {
    const saved = toSaved(entry(now.identify('Dolo 650')), ayurveda)
    expect(Object.keys(saved)).toEqual(['raw', 'sure'])
    expect(Object.keys(saved.sure!)).toEqual(['name', 'form', 'kind', 'contents'])
    expect(serialise([saved])).not.toContain('paracetamol')
  })

  it('keeps an unanswered item as only what was typed', () => {
    const guess = now.identify('doloo 650')
    expect(guess.status).toBe('confirm')
    expect(toSaved(entry(guess), ayurveda)).toEqual({ raw: 'doloo 650' })
  })
})

describe('restore', () => {
  it('brings back confirmed medicines, herbs, recipes and products', async () => {
    for (const typed of ['Dolo 650', 'Combiflam', 'Triphala', 'Ashwagandha', 'Dabur Chyawanprash', 'Paracetamol 500 + Caffeine 65', 'हाजमोला']) {
      const item = now.identify(typed)
      const sure = entry({ ...item, status: 'sure' })
      const back = await restore(search(now), roundTrip(sure), ayurveda)
      expect(back.item.status, typed).toBe('sure')
      expect(fingerprint(back.item, ayurveda), typed).toBe(fingerprint(sure.item!, ayurveda))
    }
  })

  it('brings back a product chosen from the suggestions or for a misspelling', async () => {
    for (const typed of ['dolo', 'augmentin', 'crocin', 'shelcal', 'liv 52']) {
      for (const choice of now.suggest(typed).slice(0, 6)) {
        const item = now.itemFromCandidate(choice.name, choice)
        if (item.status !== 'sure') continue
        const back = await restore(search(now), roundTrip(entry(item)), ayurveda)
        expect(back.item, `${typed}: ${choice.name} ${choice.form}`).toMatchObject({ status: 'sure', name: item.name, ingredients: item.ingredients })
        expect(back.item.form).toBe(item.form)
      }
    }
    const guess = now.identify('doloo 650')
    const chosen = { ...guess, status: 'sure' as const }
    expect((await restore(search(now), roundTrip(entry(chosen, 'doloo 650')), ayurveda)).item).toMatchObject({ status: 'sure', name: 'Dolo 650' })
  })

  it('asks again when the same name now holds something else, and never carries the yes across', async () => {
    const saved = roundTrip(entry(now.identify('Dolo 650')))
    const changed = brands.map((b) => (b.display === 'Dolo 650' ? { ...b, ingredients: [{ id: 'paracetamol', mg: 500 }] } : b))
    const later = createIdentifier(changed, ingredients, ayurveda)
    const { item } = await restore(search(later), saved, ayurveda)
    expect(item.status).toBe('confirm')
    expect(item.ingredients).toEqual([{ id: 'paracetamol', mg: 500 }])
    expect(item.notes.map((n) => n.code)).toContain('saved_changed')
    // and it is now saved as unanswered
    expect(toSaved(entry(item, saved.raw), ayurveda)).toEqual({ raw: 'Dolo 650' })
  })

  it('asks again when a recipe changes, but not when only its Hindi wording does', async () => {
    const saved = roundTrip(entry(now.identify('Triphala')))
    const edit = (change: (recipe: { ingredients: Record<string, unknown>[] }) => void) => {
      const copy = structuredClone(ayurveda)
      change(copy.formulations.triphala as unknown as { ingredients: Record<string, unknown>[] })
      return copy
    }
    const reworded = edit((r) => Object.assign(r.ingredients[0], { name: { en: 'Haritaki', hi: 'हर्र' } }))
    expect((await restore(search(createIdentifier(brands, ingredients, reworded)), saved, reworded)).item.status).toBe('sure')
    const more = edit((r) => r.ingredients.push({ herb: null, name: { en: 'Sugar', hi: 'चीनी' } }))
    expect((await restore(search(createIdentifier(brands, ingredients, more)), saved, more)).item.status).toBe('confirm')
  })

  it('does not know a product that has gone', async () => {
    const saved: SavedItem = { raw: 'Zzqxv 10', sure: { name: 'Zzqxv 10', kind: 'brand', contents: 'x' } }
    expect((await restore(search(now), saved, ayurveda)).item.status).not.toBe('sure')
  })

  it('keeps the saved answer when the Ayurveda file did not load', async () => {
    const saved = roundTrip(entry(now.identify('Triphala')))
    const without = createIdentifier(brands, ingredients)
    const back = await restore(search(without), saved, null)
    expect(back.keep).toBe(true)
    expect(back.item.status).not.toBe('sure')
    expect(toSaved({ ...entry(back.item, saved.raw), saved }, null)).toEqual(saved)
  })

  it('remembers that none of the guesses was right', async () => {
    const back = await restore(search(now), { raw: 'Dolo 650', rejected: true }, ayurveda)
    expect(back).toMatchObject({ rejected: true, item: { status: 'unknown', name: null, ingredients: [] } })
  })
})

describe('reading what is stored', () => {
  it('tells broken, newer and old data apart', () => {
    for (const text of ['', 'not json', '[]', 'null', '{}', '{"v":0,"items":[]}', '{"v":1}', '{"items":[]}']) {
      expect(parseSaved(text).state, text).toBe('broken')
    }
    expect(parseSaved('{"v":2,"anything":true}').state).toBe('newer')
  })

  it('drops entries it cannot read, and a confirmation it cannot read in full', () => {
    const parsed = parseSaved(
      '{"v":1,"items":[{"raw":"a"},{"nope":1},null,{"raw":""},{"raw":"b","sure":{"name":"B"}},{"raw":"c","sure":{"name":"C","kind":"x","contents":"1"}}]}',
    )
    expect(parsed).toEqual({ state: 'ok', items: [{ raw: 'a' }, { raw: 'b' }, { raw: 'c' }], dropped: 3 })
  })
})

describe('two tabs', () => {
  const sure = { name: 'Dolo 650', form: 'tablet', kind: 'brand' as const, contents: 'a' }
  const same = (a: SavedItem[], b: SavedItem[]) => sameItems(serialise(a), serialise(b))

  it('takes no notice of order, fingerprints or an item still being looked up', () => {
    expect(same([{ raw: 'a' }, { raw: 'b', sure }], [{ raw: 'b', sure: { ...sure, contents: 'z' } }, { raw: 'a' }])).toBe(true)
    expect(same([{ raw: 'b' }], [{ raw: 'b', sure }])).toBe(true)
  })

  it('stops for a different item, answer or product', () => {
    expect(same([{ raw: 'a' }], [{ raw: 'a' }, { raw: 'b' }])).toBe(false)
    expect(same([{ raw: 'a' }], [{ raw: 'c' }])).toBe(false)
    expect(same([{ raw: 'a' }], [{ raw: 'a', rejected: true }])).toBe(false)
    expect(same([{ raw: 'b', sure }], [{ raw: 'b', sure: { ...sure, name: 'Dolo 500' } }])).toBe(false)
    expect(sameItems('{oops', serialise([]))).toBe(false)
  })
})

describe('the list with saved entries', () => {
  const run = (from: ListState, ...actions: Action[]) => actions.reduce(listReducer, from)
  const dolo = () => now.identify('Dolo 650')

  it('announces nothing as saved items are filled in, and drops the saved record', () => {
    const s = run(savedList([{ raw: 'Dolo 650' }]), { type: 'resolve', key: 1, item: dolo() })
    expect(s.notice).toBeNull()
    expect(s.entries[0].saved).toBeUndefined()
    expect(s.nextKey).toBe(2)
  })

  it('forgets the saved answer once the user answers', () => {
    const guess = now.identify('doloo 650')
    const saved: SavedItem = { raw: 'doloo 650', sure: { name: 'Dolo 650', kind: 'brand', contents: 'old' } }
    const s = run(savedList([saved]), { type: 'resolve', key: 1, item: guess, keep: true }, { type: 'confirm', key: 1 })
    expect(s.entries[0].saved).toBeUndefined()
  })

  it('clears the list and undoes it, keeping anything added since out of the way', () => {
    const two = run(emptyList, { type: 'addItem', item: dolo() }, { type: 'addItem', item: now.identify('Combiflam') })
    const cleared = run(two, { type: 'clear' })
    expect(cleared.entries).toEqual([])
    expect(cleared.notice?.type).toBe('cleared')
    expect(run(cleared, { type: 'undo' }).entries).toEqual(two.entries)
    // adding something ends the chance to undo
    expect(run(cleared, { type: 'add', raws: ['x'] }, { type: 'undo' }).entries).toHaveLength(1)
    expect(run(emptyList, { type: 'clear' })).toBe(emptyList)
  })

  it('undoes only the latest of a removal and a clear', () => {
    const s = run(emptyList, { type: 'addItem', item: dolo() }, { type: 'addItem', item: now.identify('Combiflam') }, { type: 'remove', key: 1 }, { type: 'clear' }, { type: 'undo' })
    expect(s.entries.map((e) => e.key)).toEqual([2])
    expect(run(s, { type: 'undo' })).toBe(s)
  })
})
