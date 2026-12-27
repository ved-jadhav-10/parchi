import { describe, it, expect } from 'vitest'
import { createSuggester } from './suggest'
import { brandRecords, ingredientsData } from './testing'

describe('suggest', () => {
  const suggest = createSuggester(brandRecords(), ingredientsData())
  const namesFor = (q: string, limit?: number) => suggest(q, limit).map((s) => s.name)

  it('offers both generics and brands by prefix', () => {
    const got = suggest('para')
    expect(got[0]).toMatchObject({ name: 'Paracetamol', kind: 'generic' })
    expect(got.some((s) => s.kind === 'brand')).toBe(true)
  })

  it.each([
    ['dol', 'Dolo 650'], ['para', 'Paracetamol'], ['cro', 'Crocin Cold & Flu Max'], ['pan', 'Pantoprazole'],
    ['met', 'Metformin'], ['azi', 'Azithromycin'], ['eco', 'Ecosprin 75'],
  ])('lists the common choice first for %s', (q, first) => {
    expect(namesFor(q)[0]).toBe(first)
  })

  it('ranks common brands above rare ingredients', () => {
    const dol = namesFor('dol', 40)
    expect(dol[0]).toBe('Dolo 650')
    // a rare ingredient may drop off the list altogether; it must never precede the common brand
    expect(dol.slice(0, 8)).not.toContain('Dolutegravir')
    expect(namesFor('para')).not.toContain('Paradichlorobenzene')
    expect(namesFor('dolutegr')[0]).toBe('Dolutegravir')
  })

  it('matches a prefix across the space before a strength', () => {
    expect(namesFor('dolo 65')[0]).toBe('Dolo 650')
    expect(namesFor('DOLO6')[0]).toBe('Dolo 650')
  })

  it('finds a generic by another name', () => {
    expect(namesFor('acetamin')).toContain('Paracetamol')
  })

  it('tolerates a typo', () => {
    expect(namesFor('dolp 650')).toContain('Dolo 650')
    expect(namesFor('paracetmo')).toContain('Paracetamol')
    expect(namesFor('augmnetin').some((n) => n.startsWith('Augmentin'))).toBe(true)
  })

  it('works for Devanagari input', () => {
    expect(namesFor('डोलो 650')[0]).toBe('Dolo 650')
    expect(namesFor('क्रोसिन').some((n) => n.startsWith('Crocin'))).toBe(true)
    expect(namesFor('पैरासिटामोल')).toContain('Paracetamol')
  })

  it('returns distinct names within the limit', () => {
    const got = namesFor('a', 20)
    expect(got).toHaveLength(20)
    expect(new Set(got.map((n) => n.toLowerCase())).size).toBe(20)
  })

  it('returns nothing for empty or unmatched input', () => {
    expect(suggest('')).toEqual([])
    expect(suggest(' - ')).toEqual([])
    expect(suggest('qqqqzzzz')).toEqual([])
  })
})
