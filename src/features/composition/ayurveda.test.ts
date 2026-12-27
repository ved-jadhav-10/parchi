import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { decodeAyurveda } from '../../shared/data'
import { ayurvedaView, ayurvedicName, describeAyurvedic, latinName, sharedPlantName } from './ayurveda'

const data = decodeAyurveda(JSON.parse(readFileSync('public/data/ayurveda.json', 'utf8')))
const item = (kind: 'herb' | 'formulation' | 'ayurvedic_product', id: string, herbs: string[] = [], complete = true) => ({
  kind, ayurveda_id: id, herbs, composition_complete: complete,
})

describe('ayurvedaView', () => {
  it('shows a herb with its Latin name, part and compounds', () => {
    const v = ayurvedaView('hi', item('herb', 'ashwagandha', ['ashwagandha']), data)!
    if (v.kind !== 'herbs') throw new Error(v.kind)
    expect(v.herbs[0]).toMatchObject({ name: 'अश्वगंधा', latin: 'Withania somnifera', part: 'जड़' })
    expect(v.herbs[0].compounds.length).toBeGreaterThan(0)
  })

  it('keeps batch weights apart from the ingredient list', () => {
    const v = ayurvedaView('en', item('formulation', 'arjunarishta'), data)!
    if (v.kind !== 'formulation') throw new Error(v.kind)
    expect(v.ingredients.every((i) => i.amount === undefined)).toBe(true)
    expect(v.batch[0]).toEqual({ name: 'Arjuna bark', amount: '4.8 kg' })
  })

  it('groups minerals apart', () => {
    const v = ayurvedaView('en', item('formulation', 'arogyavardhini'), data)!
    if (v.kind !== 'formulation') throw new Error(v.kind)
    expect(v.minerals.length).toBeGreaterThan(0)
  })

  it('gives a product its maker, amounts and what they are for', () => {
    const ds = ayurvedaView('en', item('ayurvedic_product', 'himalaya_liv52_ds'), data)!
    const plain = ayurvedaView('en', item('ayurvedic_product', 'himalaya_liv52'), data)!
    if (ds.kind !== 'product' || plain.kind !== 'product') throw new Error('not products')
    expect(ds).toMatchObject({ maker: 'Himalaya', basis: 'per tablet', hasAmounts: true, mayBeMore: false })
    expect(plain.basis).toBeNull()
    const partial = ayurvedaView('en', item('ayurvedic_product', 'himalaya_tulasi', [], false), data)!
    expect(partial).toMatchObject({ mayBeMore: true })
  })

  it('names things in the chosen language and describes shared names', () => {
    const triphala = { name: 'Triphala churna', kind: 'formulation' as const, ayurveda_id: 'triphala' }
    expect(ayurvedicName('hi', triphala, data)).toBe('त्रिफला चूर्ण')
    expect(describeAyurvedic('en', triphala, data)).toMatchObject({ kind: 'preparation' })
    const brahmi = { name: 'Brahmi', kind: 'herb' as const }
    expect(sharedPlantName(brahmi, data)?.candidates).toEqual(['bacopa', 'gotu_kola'])
    expect(latinName({ name: 'Bacopa', kind: 'herb', ayurveda_id: 'bacopa' }, data)).toBe('Bacopa monnieri')
    expect(latinName({ name: 'Clitoria ternatea', kind: 'herb' }, data)).toBe('Clitoria ternatea')
  })
})
