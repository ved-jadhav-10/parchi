import { describe, expect, it } from 'vitest'
import type { IdentifiedItem } from '../../shared/types'
import { checkTogether } from './check'
import { HERB_FIXTURE, herbItem, med, realData } from './testing'
import type { CrossCheckData } from './types'
import { isShown, togetherView, type ListedItem } from './view'

const data = (): CrossCheckData => ({ ...realData(), herbSafety: HERB_FIXTURE, ayurveda: undefined })
const listed = (...items: IdentifiedItem[]): ListedItem[] => items.map((item, i) => ({ key: i + 10, item, name: item.name! }))
const view = (entries: ListedItem[], over: Partial<CrossCheckData> = {}, current = entries) =>
  togetherView(checkTogether(entries.map((e) => e.item!), { ...data(), ...over }), entries, current)

describe('togetherView', () => {
  it('puts major findings first and moderate ones apart, by entry key', () => {
    const v = view(listed(med('aspirin'), med('ibuprofen'), med('telmisartan hydrochlorothiazide')))
    expect(v.important.map((s) => s.keys)).toEqual([[10, 11], [11, 12]])
    expect(v.moderate.map((s) => s.keys)).toEqual([[10, 12]])
    expect(v.status).toBeNull()
    expect(v.usesDdi).toBe(true)
  })

  it('leaves out the notices that are already on the cards', () => {
    const v = view(listed(herbItem('liquorice'), med('paracetamol')))
    expect([...v.important, ...v.notes]).toEqual([])
    expect(v.status).toBe('nothing')
  })

  it('says nothing was found only when two items were really checked', () => {
    expect(view(listed(med('amlodipine'), med('telmisartan'))).status).toBe('nothing')
    const waiting = view(listed(med('amlodipine'), med('telmisartan', { status: 'confirm' })))
    expect(waiting.status).toBe('too_few')
    expect(waiting.unconfirmed).toEqual([11])
  })

  it('does not say nothing was found when a list did not load', () => {
    const v = view(listed(med('amlodipine'), med('telmisartan')), { ddi: undefined })
    expect(v.status).toBe('incomplete')
    expect(v.unavailable).toEqual(['interactions'])
  })

  it('drops findings about an item that has been removed', () => {
    const entries = listed(med('paracetamol'), med('paracetamol ibuprofen'))
    expect(view(entries).important).toHaveLength(1)
    expect(view(entries, {}, entries.slice(0, 1)).important).toEqual([])
  })

  it('groups what could not be checked by reason', () => {
    const v = view(listed(herbItem('quiet'), med('calcium', { composition_complete: false }), med('levothyroxine')))
    expect(v.gaps.map((g) => g.code)).toEqual(['incomplete_composition', 'herb_no_data', 'ingredient_not_in_ddinter', 'database'])
    expect(v.gaps[1].ids).toEqual(['quiet'])
  })

  it('shows the section for two items, or one with something of its own', () => {
    const one = listed(med('paracetamol'))
    expect(isShown(one, view(one))).toBe(false)
    expect(isShown(listed(med('paracetamol'), med('amlodipine')), null)).toBe(true)
    const banned = listed(med('dicycloverine omeprazole'))
    const v = view(banned)
    expect(v.important.map((s) => s.finding.code)).toEqual(['banned_combination'])
    expect(isShown(banned, v)).toBe(true)
  })
})
