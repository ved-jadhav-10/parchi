import { describe, it, expect } from 'vitest'
import { transliterateDevanagari } from './devanagari'
import { canonicalize } from './normalize'
import { parseName } from './parse'
import { ingredientsData } from './testing'

describe('parseName', () => {
  it.each([
    ['Dolo 650', ['dolo'], [650], undefined],
    ['Crocin cold n flu max', ['crocin', 'cold', 'flu', 'max'], [], undefined],
    ['Crocin Cold & Flu Max', ['crocin', 'cold', 'flu', 'max'], [], undefined],
    ['Pan-D', ['pan', 'd'], [], undefined],
    ['Tab. Zerodol-P 100mg/500mg', ['zerodol', 'p'], [100, 500], 'tablet'],
    ['Ascoril LS syp', ['ascoril', 'ls'], [], 'liquid'],
    ['dolo650', ['dolo'], [650], undefined],
    ['Augmentin 1 g', ['augmentin'], [1000], undefined],
    ['Methylcobalamin 1500 mcg', ['methylcobalamin'], [1.5], undefined],
    ['Ascoril LS 100 ml', ['ascoril', 'ls'], [], undefined],
  ])('%s', (raw, tokens, numbers, hint) => {
    const p = parseName(raw)
    expect(p.tokens).toEqual(tokens)
    expect(p.numbers).toEqual(numbers)
    expect(p.formHint).toBe(hint)
  })

  it('keeps short codes such as B12 and D3 as name tokens', () => {
    expect(parseName('Uprise D3').tokens).toEqual(['uprise', 'd3'])
  })
})

describe('transliterateDevanagari', () => {
  it.each([
    ['डोलो', 'dolo'],
    ['डोलो 650', 'dolo 650'],
    ['क्रोसिन', 'krosin'],
    ['Dolo', 'Dolo'],
  ])('%s -> %s', (input, out) => {
    expect(transliterateDevanagari(input)).toBe(out)
  })
})

describe('ingredient canonicalisation matches the data build', () => {
  const data = ingredientsData()
  const tables = {
    aliases: data.aliases,
    saltWords: new Set(data.normalise.salt_words),
    inorganicBases: new Set(data.normalise.inorganic_bases),
  }
  it.each(data.examples)('%s -> %s', (raw, id) => {
    expect(canonicalize(raw, tables)).toBe(id)
  })
})
