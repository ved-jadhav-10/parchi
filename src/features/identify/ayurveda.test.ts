import { describe, it, expect } from 'vitest'
import { decodeAyurveda } from '../../shared/data'
import { createIdentifier } from './identifier'
import { ayurvedaData, brandRecords, codes, ingredientsData, testIdentifier } from './testing'

const id = testIdentifier()

describe('listed Ayurveda names', () => {
  it.each([
    ['Triphala churna', 'formulation', 'triphala'], ['triphala', 'formulation', 'triphala'], ['Triphala tablet', 'formulation', 'triphala'],
    ['Liv 52', 'ayurvedic_product', 'himalaya_liv52'], ['Liv.52 DS', 'ayurvedic_product', 'himalaya_liv52_ds'],
    ['Himalaya Liv 52 DS tablet', 'ayurvedic_product', 'himalaya_liv52_ds'], ['अश्वगंधा', 'herb', 'ashwagandha'],
    ['mulethi', 'herb', 'liquorice'], ['Arjunarishta', 'formulation', 'arjunarishta'], ['गिलोय', 'herb', 'giloy'],
    ['Himalaya Ashwagandha caplet', 'ayurvedic_product', 'himalaya_ashwagandha'],
    ['Himalaya Ashwagandha tablet', 'ayurvedic_product', 'himalaya_ashvagandha_tablet'],
    ['Himalaya Ashwagandha tab 250mg', 'ayurvedic_product', 'himalaya_ashvagandha_tablet'],
    ['Patanjali Ashwagandha', 'ayurvedic_product', 'patanjali_ashwagandha_capsule'],
    ['Organic India Tulsi', 'ayurvedic_product', 'organic_india_tulsi_tea'], ['Ashwagandha 250mg', 'herb', 'ashwagandha'],
    ['Ashwagandha 500', 'herb', 'ashwagandha'], ['neem', 'herb', 'neem'], ['Amla', 'herb', 'amla'], ['अश्वगंधा चूर्ण', 'herb', 'ashwagandha'],
  ])('is sure of %s', (raw, kind, ayurveda_id) => {
    expect(id.identify(raw)).toMatchObject({ kind, ayurveda_id, status: 'sure', ingredients: [] })
  })

  it('lists the herbs a formulation or product contains, and its completeness', () => {
    expect(id.identify('Triphala').herbs.sort()).toEqual(['amla', 'bibhitaki', 'haritaki'])
    expect(id.identify('Dashmularishta').composition_complete).toBe(false)
    expect(id.identify('Liv 52').herbs.length).toBeGreaterThan(0)
  })

  it.each(['Himalaya Ashwagandha', 'Himalaya Ashvagandha', 'Himalaya Ashwagandha 250mg', 'Himalaya Ashwaganda'])(
    'asks which product %s is',
    (raw) => {
      const item = id.identify(raw)
      expect(item.status).toBe('confirm')
      expect(item.candidates.map((c) => c.ayurveda_id).sort()).toEqual(['himalaya_ashvagandha_tablet', 'himalaya_ashwagandha'])
    },
  )

  it('asks when a form typed does not fit the product', () => {
    const item = id.identify('Liv 52 syrup')
    expect(item.status).toBe('confirm')
    expect(codes(item)).toContain('form_not_found')
  })
})

describe('what is not listed as typed', () => {
  it.each(['Liv 52 Forte', 'Liv.52 DS Plus', 'Septilin Plus'])('asks about the variant %s', (raw) => {
    const item = id.identify(raw)
    expect(item).toMatchObject({ status: 'confirm', composition_complete: false })
    expect(codes(item)).toContain('variant_not_listed')
  })

  it.each([
    ['Kapiva Ashwagandha', 'ashwagandha'], ['Baidyanath Tulsi', 'tulsi'], ['Dabur Ashwagandha 250mg capsule', 'ashwagandha'],
    ['बैद्यनाथ अश्वगंधा', 'ashwagandha'],
  ])('knows the herb but not the product in %s', (raw, herb) => {
    const item = id.identify(raw)
    expect(item).toMatchObject({ kind: 'herb', status: 'confirm', composition_complete: false, herbs: [herb] })
    expect(codes(item)).toContain('herb_known_product_unknown')
  })

  it.each(['brahmi', 'shankhpushpi', 'pudina', 'ब्राह्मी', 'Brahmi vati'])('never chooses a plant for %s', (raw) => {
    const item = id.identify(raw)
    expect(item).toMatchObject({ status: 'confirm', herbs: [] })
    expect(item.ayurveda_id).toBeUndefined()
    expect(codes(item)).toContain('ambiguous_name')
    expect(item.candidates.length).toBeGreaterThan(1)
  })

  it.each([
    ['ashwaganda', 'ashwagandha'], ['trifala', 'triphala'], ['चवनप्राश', 'chyawanprash'], ['arjunaristha', 'arjunarishta'],
    ['giloi', 'giloy'],
  ])('asks about the misspelling %s', (raw, ayurveda_id) => {
    const item = id.identify(raw)
    expect(item).toMatchObject({ ayurveda_id, status: 'confirm' })
    expect(codes(item)[0]).toBe('read_as')
  })

  it.each(['XYZ churna', 'Zorvex vati', 'कखग चूर्ण', 'Qwerty arishta'])('says %s was not found rather than naming a brand', (raw) => {
    const item = id.identify(raw)
    expect(item).toMatchObject({ kind: 'unknown', name: null, status: 'unknown', ingredients: [] })
    expect(codes(item)).toEqual(['ayurvedic_not_found'])
  })

  it('does not match a product by its number', () => {
    expect(id.identify('Liv 53').ayurveda_id).toBeUndefined()
  })

  it('asks when a name is both a medicine and a herb', () => {
    const item = id.identify('aloe vera')
    expect(item.status).toBe('confirm')
    expect(codes(item)).toContain('also_a_medicine')
    expect(item.candidates.map((c) => c.kind).sort()).toEqual(['generic', 'herb'])
  })
})

describe('choosing a candidate', () => {
  it('gives the full item for a plant, a medicine and a suggestion', () => {
    const [bacopa] = id.identify('brahmi').candidates
    expect(id.itemFromCandidate('brahmi', bacopa)).toMatchObject({
      raw: 'brahmi', kind: 'herb', ayurveda_id: 'bacopa', herbs: ['bacopa'], status: 'sure', composition_complete: true,
    })
    const mint = id.identify('pudina').candidates.find((c) => !c.ayurveda_id)!
    expect(id.itemFromCandidate('pudina', mint)).toMatchObject({ name: 'Mentha arvensis', herbs: [], composition_complete: false })
    const medicine = id.identify('aloe vera').candidates.find((c) => c.kind === 'generic')!
    expect(id.itemFromCandidate('aloe vera', medicine)).toMatchObject({ kind: 'generic', status: 'sure' })
    const dolo = id.suggest('dolo 650')[0]
    expect(id.itemFromCandidate('dolo 650', dolo)).toMatchObject({ kind: 'brand', name: 'Dolo 650', composition_complete: true })
    expect(id.itemFromCandidate('brahmi', id.suggest('brahmi')[0]).status).toBe('confirm')
  })
})

describe('merged suggestions', () => {
  const namesFor = (q: string) => id.suggest(q).map((s) => s.name)

  it.each([
    ['ash', /^Ashwagandha$/], ['tri', /^Triphala churna$/], ['liv', /Liv\.52 Tablet/], ['गिलोय', /^Giloy/],
    ['अश्व', /^Ashwagandha/], ['mule', /^Liquorice/], ['ashwaganda', /^Ashwagandha/],
  ])('offers it near the top for %s', (q, name) => {
    expect(namesFor(q).slice(0, 4).some((n) => name.test(n)), namesFor(q).join(' | ')).toBe(true)
  })

  it('leaves the best medicine first', () => {
    const medicines = createIdentifier(brandRecords(), ingredientsData())
    for (const q of ['dol', 'para', 'cro', 'pan', 'met', 'azi', 'eco', 'tri', 'ash', 'liv']) {
      expect(id.suggest(q)[0].name, q).toBe(medicines.suggest(q)[0].name)
    }
    for (const q of ['dol', 'para', 'cro', 'azi', 'eco']) expect(id.suggest(q), q).toEqual(medicines.suggest(q))
  })

  it('puts a product that only shares the first letters below the common medicines', () => {
    const medicines = createIdentifier(brandRecords(), ingredientsData())
    const got = id.suggest('pan')
    expect(got.slice(0, -1)).toEqual(medicines.suggest('pan').slice(0, -1))
    expect(got.at(-1)?.name).toBe('Zandu Pancharishta')
  })

  it('puts a Hindi name that starts as typed above a guessed medicine spelling', () => {
    expect(namesFor('अश्व')[0]).toBe('Ashwagandha')
  })
})

describe('without the Ayurveda file', () => {
  it('still matches medicines and says Ayurveda is unavailable', () => {
    const medicines = createIdentifier(brandRecords(), ingredientsData())
    expect(medicines.ayurvedaAvailable).toBe(false)
    expect(medicines.identify('Dolo 650').status).toBe('sure')
  })

  it('rejects a file of another shape', () => {
    expect(() => decodeAyurveda({ schema: 1 })).toThrow('ayurveda.json')
    expect(ayurvedaData().schema).toBe(1)
  })
})

describe('medicine brands are not taken for Ayurveda', () => {
  it('keeps every hand-checked and tier 0 brand a medicine', () => {
    const brands = brandRecords().filter((b) => b.curated || b.tier === 0)
    const exceptions = [...new Set(brands.map((b) => b.display))].flatMap((name) => {
      const item = id.identify(name)
      return item.kind === 'brand' || item.kind === 'generic' ? [] : [`${name} -> ${item.kind} ${item.name}`]
    })
    console.info(`medicine brands checked: ${brands.length}, not medicines: ${exceptions.length}\n  ${exceptions.join('\n  ')}`)
    expect(exceptions).toEqual([])
  })
})
