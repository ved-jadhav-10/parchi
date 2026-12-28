// Brands sold everywhere that the 2022 source list lacked, and rows taken out of it because they were wrong.
import { describe, expect, it } from 'vitest'
import { testIdentifier } from './testing'

const identifier = testIdentifier()

describe('common brands added by hand', () => {
  it.each([
    ['Evion 400', 'tocopherol'],
    ['Celin 500', 'ascorbic_acid'],
    ['D Rise 60K', 'colecalciferol'],
    ['Livogen', 'ferrous_fumarate folic_acid'],
    ['Orofer XT', 'ferrous_ascorbate folic_acid'],
    ['Shelcal HD', 'calcium colecalciferol'],
    ['Glimestar M1', 'glimepiride metformin'],
    ['Crocin Drops', 'paracetamol'],
    ['Enterogermina', 'bacillus_clausii'],
    ['CCM', 'calcium colecalciferol folic_acid'],
  ])('%s', (typed, ids) => {
    const item = identifier.identify(typed)
    expect([item.name, item.ingredients.map((i) => i.id).join(' ')]).toEqual([typed, ids])
  })
})

it('returns no medicine for a maker or a form word on its own', () => {
  for (const typed of ['Cipla', 'CIPLA', 'Lupin', 'Micro', 'Mankind', 'Sun']) expect(identifier.identify(typed).name, typed).toBeNull()
  expect(identifier.identify('Kit').status).not.toBe('sure')
})

describe('names people have at home, added in December 2026', () => {
  it.each([
    ['Tab Zincovit', 'Zincovit', 'tablet'],
    ['Zincovit syrup', 'Zincovit', 'syrup'],
    ['Zincovit drops', 'Zincovit', 'oral_drops'],
    ['Supradyn', 'Supradyn', 'tablet'],
    ['Becadexamin', 'Becadexamin', 'capsule'],
    ['Dexorange syrup', 'Dexorange', 'syrup'],
    ['Revital H', 'Revital H', 'capsule'],
    ['A to Z syrup', 'A to Z', 'syrup'],
    ['A to Z NS', 'A to Z NS', 'tablet'],
    ['Seven Seas', 'Seven Seas', 'capsule'],
    ['Cobadex CZS', 'Cobadex CZS', 'tablet'],
    ['Sporlac', 'Sporlac', 'tablet'],
    ['Boroline', 'Boroline', 'cream'],
    ['Perlice', 'Perlice', 'cream'],
    ['Mala-D', 'Mala-D', 'tablet'],
    ['Saheli', 'Saheli', 'tablet'],
    ['Unwanted Kit', 'Unwanted Kit', 'kit'],
    ['Rantac D', 'Rantac D', 'tablet'],
    ['Walyte ORS', 'Walyte', 'powder'],
    ['Mounjaro 5mg KwikPen', 'Mounjaro 5mg KwikPen', 'injection'],
    ['Voltapraz 20mg', 'Voltapraz 20mg', 'tablet'],
    ['Arnipin 100', 'Arnipin 100', 'tablet'],
    ['Brillo EZ', 'Brillo EZ', 'tablet'],
    ['Tab Methycobal', 'Methycobal', 'tablet'],
  ])('%s', (typed, name, form) => {
    const item = identifier.identify(typed)
    expect([item.name, item.form, item.status]).toEqual([name, form, 'sure'])
  })

  it.each(['Zincovit', 'Dexorange', 'Obeda', 'A to Z', 'Methycobal', 'Nurokind Plus', 'Itch Guard'])('asks about "%s"', (typed) => {
    expect(identifier.identify(typed).status).toBe('confirm')
  })

  it('keeps the neighbours of the new names', () => {
    for (const [typed, name] of [['Unwanted 72', 'Unwanted 72'], ['Omez', 'Omez'], ['Brillo', 'Brillo 180mg'], ['Sevista 30', 'Sevista 30'], ['Rybelsus 3mg', 'Rybelsus 3mg']])
      expect(identifier.identify(typed).name, typed).toBe(name)
  })

  it('writes mecobalamin in Methycobal as 500 mcg', () => {
    expect(identifier.identify('Tab Methycobal').ingredients).toMatchObject([{ id: 'mecobalamin', mg: 0.5 }])
  })
})

describe('herbal products people have at home', () => {
  it.each([
    ['Softovac', 'Softovac Powder'],
    ['Moov', 'Moov Pain Relief Ointment'],
    ['Iodex', 'Iodex Balm'],
    ['Pudin Hara pearls', 'Dabur Pudin Hara Pearls'],
    ['Pudin Hara liquid', 'Dabur Pudin Hara Active Liquid'],
    ['Vicks VapoRub', 'Vicks VapoRub'],
    ['Zandu Balm', 'Zandu Balm'],
    ['Kayam Churna', 'Kayam Churna'],
  ])('%s', (typed, name) => {
    const item = identifier.identify(typed)
    expect([item.name, item.status]).toEqual([name, 'sure'])
  })

  it('asks which Pudin Hara is meant', () => {
    const item = identifier.identify('Pudin Hara')
    expect(item.status).toBe('confirm')
    expect(item.candidates.map((c) => c.name)).toContain('Dabur Pudin Hara Pearls')
  })
})

describe('strengths and contents corrected in December 2026', () => {
  it.each([
    ['Misoprost 100', { misoprostol: 0.1 }],
    ['Selepeg 200', { selexipag: 0.2 }],
    ['Qnerve', { pregabalin: 75, mecobalamin: 1.5 }],
    ['Rozat Gold 10', { aspirin: 75, rosuvastatin: 10, clopidogrel: 75 }],
    ['Rozat Gold 20', { aspirin: 75, rosuvastatin: 20, clopidogrel: 75 }],
  ])('%s', (typed, contents) => {
    expect(Object.fromEntries(identifier.identify(typed).ingredients.map((i) => [i.id, i.mg]))).toEqual(contents)
  })

  it('leaves a strength open (0, shown as not given) where the one listed was impossible', () => {
    expect(identifier.identify('Troycobal SR').ingredients.map((i) => [i.id, i.mg])).toEqual([['mecobalamin', 0], ['pyridoxine', 20]])
    expect(identifier.identify('Ebexid').ingredients.map((i) => i.id)).not.toContain('levothyroxine')
  })

  it('asks which Maxiflo is meant', () => expect(identifier.identify('Maxiflo').status).toBe('confirm'))
})
