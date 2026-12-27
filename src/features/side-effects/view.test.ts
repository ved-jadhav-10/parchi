import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { AyurvedaData, SideEffectsData } from '../../shared/data'
import type { IdentifiedItem } from '../../shared/types'
import { matchesHazard } from '../../shared/hazards'
import { herbalView, medicineView, type HerbSafety, type SideEffectsView } from './view'

const data = (file: string) => JSON.parse(readFileSync(`public/data/${file}`, 'utf8'))
const ayurveda: AyurvedaData = data('ayurveda.json')
const safety: HerbSafety = data('herb_safety.json')

const source = (n: number) => ({ label: `Source ${n}`, url: `https://example.org/${n}` })
/** made-up effects, only to exercise the merging */
const medicines: SideEffectsData = {
  schema: 1,
  terms: Object.fromEntries(['a', 'b', 'c', 'd'].map((t) => [t, { en: `Effect ${t}`, hi: `असर ${t}` }])),
  items: {
    one: { common: ['a', 'b'], serious: ['c'], careful: [], sources: [source(1)] },
    two: { common: ['b'], serious: ['c'], careful: ['d'], sources: [source(1), source(2)] },
    empty: { common: [], serious: [], careful: [], sources: [], no_data: true },
  },
}
const medicine = (...ids: string[]) => {
  const view = medicineView('en', { ingredients: ids.map((id) => ({ id, mg: 1 })) }, medicines, (id) => id.toUpperCase())
  return view as Extract<SideEffectsView, { kind: 'medicine' }>
}

describe('medicineView', () => {
  it('merges ingredients without repeats and names the ingredient only where they differ', () => {
    const view = medicine('one', 'two')
    expect(view.common.map((e) => [e.term, e.from])).toEqual([['a', ['ONE']], ['b', undefined]])
    expect(view.serious).toEqual([{ term: 'c', text: 'Effect c', limited: false }])
    expect(view.careful[0].from).toEqual(['TWO'])
    expect(view.sources.map((s) => s.url)).toEqual([source(1).url, source(2).url])
  })

  it('labels nothing for one ingredient, and says which ingredients have no data', () => {
    expect(medicine('one').common.every((e) => !e.from)).toBe(true)
    const view = medicine('one', 'empty', 'missing')
    expect(view.noData).toEqual(['EMPTY', 'MISSING'])
    expect(view.common[0].from).toEqual(['ONE'])
  })

  it('returns nothing for an item without ingredients', () => {
    expect(medicine()).toBeNull()
  })
})

const item = (kind: IdentifiedItem['kind'], ayurveda_id: string, herbs: string[] = []) => ({
  kind,
  name: ayurveda_id,
  ayurveda_id,
  herbs,
})
const view = (kind: IdentifiedItem['kind'], id: string, herbs?: string[]) => herbalView('en', item(kind, id, herbs), ayurveda, safety)!
const hazardIds = (v: SideEffectsView) => ('hazards' in v ? v.hazards.map((h) => h.id) : [])

describe('herbalView', () => {
  it('shows one herb with its serious effects and groups to be careful', () => {
    const v = view('herb', 'ashwagandha', ['ashwagandha'])
    if (v.kind !== 'herb') throw new Error(v.kind)
    expect(v.herb!.serious.map((e) => e.term)).toEqual(['liver_injury'])
    expect(v.herb!.careful.map((e) => e.term)).toContain('pregnancy')
    expect(v.herb!.sources.length).toBeGreaterThan(0)
    expect(v.noData).toEqual([])
  })

  it('says when a herb has no data', () => {
    const v = view('herb', 'tulsi', ['tulsi'])
    expect(v).toMatchObject({ kind: 'herb', herb: null, noData: ['Tulsi (holy basil)'] })
  })

  it('groups a product with many herbs and counts ingredients without data', () => {
    const v = view('ayurvedic_product', 'himalaya_liv52')
    if (v.kind !== 'mixture') throw new Error(v.kind)
    expect(v.flagged.every((g) => g.serious.length || g.careful.length)).toBe(true)
    expect(v.others.every((g) => !g.serious.length && !g.careful.length)).toBe(true)
    expect(v.serious.every((e) => e.from?.length)).toBe(true)
    expect(v.noData.length).toBeGreaterThan(3)
  })

  it('raises hazard notices for metals, plants and fermented preparations', () => {
    expect(hazardIds(view('formulation', 'arogyavardhini'))).toContain('mercury')
    expect(hazardIds(view('formulation', 'arjunarishta'))).toContain('alcohol')
    expect(hazardIds(view('herb', 'liquorice', ['liquorice']))).toEqual(['liquorice'])
    expect(hazardIds(view('herb', 'ashwagandha', ['ashwagandha']))).toEqual([])
  })

  it('writes Hindi', () => {
    const v = herbalView('hi', item('herb', 'ashwagandha', ['ashwagandha']), ayurveda, safety)!
    expect(v.kind === 'herb' && v.herb!.serious[0].text).toBe('लिवर को नुकसान')
  })
})

describe('matchesHazard', () => {
  it('matches by element, name start and botanical name start', () => {
    const entry = { parts: [{ name: { en: 'Vacha rhizome', hi: 'वच' }, latin: 'Acorus calamus', element: 'lead' }] }
    for (const match of [{ elements: ['lead'] }, { names: ['vacha'] }, { latin: ['Acorus'] }]) {
      expect(matchesHazard(match, entry)).toBe(true)
    }
    expect(matchesHazard({ names: ['rhizome'], contains_alcohol: true }, entry)).toBe(false)
  })
})

describe('claims that are only about an oil', () => {
  const terms = (v: SideEffectsView) => {
    const groups = v.kind === 'mixture' ? [...v.flagged, ...v.others] : v.kind === 'herb' && v.herb ? [v.herb] : []
    return groups.flatMap((g) => [...g.serious, ...g.careful].map((e) => `${g.id}.${e.term}`))
  }

  it('stay on neem and clove taken on their own', () => {
    expect(terms(view('herb', 'neem', ['neem']))).toEqual(['neem.neem_oil_poisoning', 'neem.liver_injury', 'neem.children'])
    expect(terms(view('herb', 'clove', ['clove']))).toEqual(['clove.clove_oil_poisoning', 'clove.children'])
  })

  it('are left out of recipes that use another part of the plant', () => {
    const neem = terms(view('formulation', 'arogyavardhini'))
    expect(neem).not.toContain('neem.liver_injury')
    expect(neem).not.toContain('neem.neem_oil_poisoning')
    expect(neem).not.toContain('neem.children')
    const chyawanprash = view('ayurvedic_product', 'dabur_chyawanprash')
    expect(terms(chyawanprash).some((t) => t.startsWith('clove.'))).toBe(false)
    expect(chyawanprash.kind === 'mixture' && chyawanprash.noData.some((n) => n.startsWith('Clove'))).toBe(true)
  })

  it('show for a recipe that lists the oil', () => {
    const data = structuredClone(ayurveda)
    const recipe = data.formulations.arogyavardhini as unknown as { ingredients: { herb: string | null; form?: string }[] }
    recipe.ingredients.find((p) => p.herb === 'neem')!.form = 'oil'
    const v = herbalView('en', item('formulation', 'arogyavardhini'), data, safety)!
    expect(terms(v)).toContain('neem.neem_oil_poisoning')
    expect(terms(v)).toContain('neem.children')
    expect(terms(v)).toContain('neem.liver_injury')
  })
})
