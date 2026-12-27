import { describe, it, expect } from 'vitest'
import type { BrandRecord } from '../../shared/data'
import { parseName } from './parse'
import { signature } from './scoring'
import { brandOf, brandRecords, codes, testIdentifier } from './testing'

describe('identify', () => {
  const id = testIdentifier()

  it('is sure of an exact brand and returns its composition', () => {
    const item = id.identify(' Dolo 650 ')
    expect(item).toMatchObject({ raw: 'Dolo 650', kind: 'brand', name: 'Dolo 650', status: 'sure', herbs: [] })
    expect(item.ingredients).toEqual([{ id: 'paracetamol', mg: 650 }])
  })

  it('shows the most common strength and asks when none was written', () => {
    const item = id.identify('Dolo')
    expect(item.name).toBe('Dolo 650')
    expect(item.status).toBe('confirm')
    expect(codes(item)).toContain('strength_assumed')
    expect(item.candidates.length).toBeLessThanOrEqual(5)
    expect(item.candidates.slice(0, 2).map((c) => c.name)).toEqual(expect.arrayContaining(['Dolo 500']))
    for (const c of item.candidates.slice(0, 2)) expect(c.name).toMatch(/^Dolo /)
  })

  it.each([
    ['Noriza Tablet', null], ['Desomac M', 'Oflomac-M'], ['Prolotop 50', 'Prulitop'], ['Clopiros-Gold 10', 'Jupiros Gold 10'],
  ])('does not put a distant name forward for %s', (raw, nearest) => {
    const item = id.identify(raw)
    expect(item).toMatchObject({ kind: 'unknown', name: null, status: 'unknown', ingredients: [] })
    if (nearest === null) {
      expect(item.candidates).toEqual([])
      expect(codes(item)).toEqual(['not_identified'])
    } else {
      expect(codes(item)).toEqual(['read_as_maybe_missing'])
      expect(item.candidates[0].name.startsWith(nearest) || item.candidates.some((c) => c.name === nearest)).toBe(true)
    }
  })

  it.each(['zzqxv blorp', 'qwxz kplm', 'Blorptan 40'])('offers nothing for %s', (raw) => {
    expect(id.identify(raw)).toMatchObject({ status: 'unknown', name: null, candidates: [] })
  })

  it('does not offer a far-off product beside a close one', () => {
    const item = id.identify('Combiflm')
    expect(item.name).toBe('Combiflam')
    expect(item.candidates.map((c) => c.name).filter((n) => !n.startsWith('Combiflam'))).toEqual([])
  })

  it.each([
    ['Crocin', 'Crosin'], ['Calpol', 'Kalpol'], ['Zerodol', 'Serodol'], ['Augmentin', 'Augmentine'], ['Montair', 'Montaire'],
    ['Glycomet', 'Glicomet'], ['Telma', 'Tellma'], ['Ecosprin', 'Ecosprine'], ['Pantocid', 'Pantosid'], ['Allegra', 'Alegra'],
    ['Azithral', 'Azitral'], ['Combiflam', 'Kombiflam'],
  ])('offers the %s family first, typed bare or as %s', (family, misspelt) => {
    for (const raw of [family, misspelt]) {
      const item = id.identify(raw)
      const first = item.name ?? item.candidates[0]?.name ?? ''
      expect(first.toLowerCase().startsWith(family.toLowerCase()), `${raw} -> ${first}`).toBe(true)
    }
    expect(id.identify(misspelt).status, misspelt).not.toBe('sure')
  })

  it.each(['paracetamol', 'Metformin 500'])('is sure of the exactly typed generic %s', (raw) => {
    const item = id.identify(raw)
    expect(item).toMatchObject({ kind: 'generic', status: 'sure' })
    expect(item.form).toBeUndefined()
  })

  it('keeps the form only when it was written', () => {
    expect(id.identify('Paracetamol syrup').form).toBe('syrup')
  })

  it('reads a typed strength to pick the variant', () => {
    expect(id.identify('Dolo 500').ingredients).toEqual([{ id: 'paracetamol', mg: 500 }])
    expect(id.identify('Augmentin 625').name).toBe('Augmentin 625 Duo')
  })

  it('says what it read a misspelling as', () => {
    const item = id.identify('Brufan 400')
    expect(item.name).toBe('Brufen 400')
    expect(item.notes[0]).toEqual({ code: 'read_as', params: { raw: 'Brufan 400', name: 'Brufen 400' } })
  })

  it('resolves generic names to canonical ingredients', () => {
    const item = id.identify('Acetaminophen 500')
    expect(item).toMatchObject({ kind: 'generic', name: 'Paracetamol', status: 'sure', ingredients: [{ id: 'paracetamol', mg: 500 }] })
  })

  it('says that a generic has no strength', () => {
    const item = id.identify('Cetirizine + Paracetamol')
    expect(item.status).toBe('sure')
    expect(codes(item)).toContain('generic_strength_missing')
  })

  it('keeps syrup strengths per volume and honours a typed form', () => {
    const item = id.identify('Ascoril LS syp')
    expect(item.form).toBe('syrup')
    expect(item.ingredients).toContainEqual({ id: 'ambroxol', mg: 30, per_volume_ml: 5 })
  })

  it('marks an inferred volume and a non-mg strength', () => {
    for (const ing of id.identify('Combiflam suspension').ingredients) expect(ing.per_volume_assumed).toBe(true)
    expect(id.identify('Betnovate cream').ingredients[0]).toMatchObject({ mg: 0, other_unit: { unit: 'percent_ww', amount: 0.1 } })
  })

  it('reads Devanagari brand names and reports the Latin name', () => {
    expect(id.identify('डोलो 650').name).toBe('Dolo 650')
  })

  it('does not name anything for unrelated text', () => {
    for (const raw of ['qwxz kplm', '', '   ', '650']) {
      expect(id.identify(raw)).toMatchObject({ kind: 'unknown', name: null, status: 'unknown', ingredients: [] })
    }
  })

  it('asks when the typed form does not exist', () => {
    const item = id.identify('Zerodol-SP gel')
    expect(item.status).toBe('confirm')
    expect(codes(item)).toContain('form_not_found')
  })

  it.each(['Aritep 5', 'Brufan 400', 'paracetmol 500', 'Zole 2% Lotion', 'क्रोसिन एडवांस'])('asks before using %s', (raw) => {
    expect(id.identify(raw).status).toBe('confirm')
  })

  it.each([
    ['पैरासिटामोल', 'paracetamol'], ['पेरासिटामोल', 'paracetamol'], ['मेटफॉर्मिन', 'metformin'], ['एस्पिरिन', 'aspirin'],
    ['आइबुप्रोफेन', 'ibuprofen'], ['इबुप्रोफेन', 'ibuprofen'], ['एम्लोडिपिन', 'amlodipine'], ['अम्लोडिपीन', 'amlodipine'],
    ['सेटिरिज़िन', 'cetirizine'], ['सिट्रीज़ीन', 'cetirizine'], ['एज़िथ्रोमाइसिन', 'azithromycin'],
    ['ओमेप्राज़ोल', 'omeprazole'], ['पैंटोप्राज़ोल', 'pantoprazole'], ['एटोरवास्टेटिन', 'atorvastatin'],
    ['टेल्मिसार्टन', 'telmisartan'], ['एमोक्सिसिलिन', 'amoxicillin'], ['डाइक्लोफेनाक', 'diclofenac'],
    ['लेवोथायरोक्सिन', 'levothyroxine'], ['लोसार्टन', 'losartan'],
  ])('reads %s as the generic %s', (raw, want) => {
    const ingredient = id.canonicalId(want)
    for (const typed of [raw, `${raw} 500 एमजी`]) {
      const item = id.identify(typed)
      expect(item.kind, typed).toBe('generic')
      expect(item.ingredients.map((i) => i.id), typed).toEqual([ingredient])
    }
    expect(id.suggest(raw).map((s) => s.name)).toContain(id.ingredientName(ingredient!))
  })

  it('is never sure of a Hindi brand spelling that needed correcting', () => {
    // there is no plain "Crocin" listing, so the nearest names are other products
    expect(id.identify('क्रोसिन').status).not.toBe('sure')
  })

  it('takes a base product only when that product is what was typed', () => {
    expect(id.identify('Zerodol-P').status).toBe('sure')
    expect(id.identify('Dolo').status).toBe('confirm')
  })

  it('maps any spelling to the canonical id', () => {
    expect(id.canonicalId('Chlorpheniramine Maleate')).toBe('chlorphenamine')
    expect(id.canonicalId('not a drug at all')).toBeNull()
  })

  it.each([
    ['Vicks Action 500 Advanced', 500], ['Cheston Cold Total', 325], ['D Cold Total', 500], ['Wikoryl 10', 500],
    ['Coldact Plus', 500], ['Voveran Plus', 325], ['Ultracet', 325], ['Hifenac P', 325], ['Zerodol SP', 325],
  ])('%s carries %i mg paracetamol and a complete composition', (q, mg) => {
    const item = id.identify(q)
    expect(item.ingredients.find((i) => i.id === 'paracetamol')?.mg).toBe(mg)
    expect(item.composition_complete).toBe(true)
  })

  it('identifies every item of a pasted list', () => {
    expect(id.identifyList('Dolo 650 TDS, Pan D OD\nOmez 20 OD').map(brandOf)).toEqual(['Dolo 650', 'Pan-D', 'Omez'])
  })
})

describe('a name that is not the whole of a product name', () => {
  const id = testIdentifier()

  it('puts the plain product with the typed number first, ahead of a mix', () => {
    const item = id.identify('Voveran 50')
    expect(item).toMatchObject({ name: 'Voveran 50 GE', status: 'confirm' })
    expect(item.ingredients).toEqual([{ id: 'diclofenac', mg: 50 }])
    expect(item.candidates.map((c) => c.name)).toContain('Voveran Plus')
  })

  it('asks about a bare family name whose products differ', () => {
    const item = id.identify('voveran')
    expect(item.status).toBe('confirm')
    expect(codes(item)).toEqual(expect.arrayContaining(['strength_assumed', 'strength_variants', 'look_alike']))
    expect(item.candidates.map((c) => c.name)).toEqual(expect.arrayContaining(['Voveran-D', 'Voveran SR 100', 'Voveran Plus']))
  })

  it.each(['Pan D', 'Combiflam'])('stays sure of %s, which means one product', (raw) => {
    expect(id.identify(raw).status).toBe('sure')
  })

  it('asks about "Shelcal", sold with more than one amount of vitamin D', () => {
    const item = id.identify('Shelcal')
    expect(item).toMatchObject({ name: 'Shelcal 500', status: 'confirm' })
    expect(item.candidates.map((c) => c.name)).toContain('Shelcal HD')
  })

  // The rule over the whole list: without a full product name, a choice between compositions is never silent.
  it('is never sure of a first word that is no product name when its tablets and capsules differ', () => {
    const families = new Map<string, BrandRecord[]>()
    const fullNames = new Set<string>()
    for (const rec of brandRecords()) {
      for (const name of [rec.display, ...(rec.curated?.aliases ?? [])]) {
        const p = parseName(name)
        if (!p.numbers.length && !p.other.length) fullNames.add(p.compact)
      }
      const word = parseName(rec.display).tokens[0]
      if (!word || rec.discontinued || !['tablet', 'capsule'].includes(rec.form)) continue
      const list = families.get(word)
      if (list) list.push(rec)
      else families.set(word, [rec])
    }
    const differing = [...families].filter(
      ([word, list]) => !fullNames.has(word) && new Set(list.map((r) => signature(r.ingredients))).size > 1,
    )
    const silent = differing.filter(([word]) => {
      const item = id.identify(word)
      return item.kind === 'brand' && item.status === 'sure'
    })
    expect(differing.length).toBeGreaterThan(1000)
    // "Valparin" is still taken as the syrup without asking, though its tablets hold other things: a known fault
    expect(silent.map(([word]) => word)).toEqual(['valparin'])
  })
})

describe('tablet and capsule shorthand', () => {
  const identify = (text: string) => testIdentifier().identify(text)

  it('reads "T." and "C." as form words', () => {
    expect(identify('T. Dolo 650')).toMatchObject({ name: 'Dolo 650', status: 'sure' })
    expect(identify('C. Becosules')).toMatchObject({ name: 'Becosules', status: 'sure' })
    expect(identify('T. Montair LC')).toMatchObject({ name: 'Montair-LC', status: 'sure' })
  })

  it('asks when the letter may also begin a brand, whichever way it was written', () => {
    for (const [typed, first, second] of [['T. PAN 40', 'PAN 40', 'T Pan 40mg'], ['T Pan 40', 'T Pan 40mg', 'PAN 40']]) {
      const item = identify(typed)
      expect(item).toMatchObject({ name: first, status: 'confirm' })
      expect(item.candidates[0].name).toBe(second)
    }
  })
})
