// Realistic home lists, typed as people write them. The expectations were written before the first run; two were
// then corrected: Shelcal holds plain `calcium`, and DDInter has diclofenac with ibuprofen as moderate only,
// so the two painkillers are reported once, as one class.
import { beforeAll, describe, expect, it } from 'vitest'
import type { Identifier } from '../identify'
import { checkTogether } from './check'
import { builtHerbSafety, realData, realIdentifier } from './testing'
import type { Finding } from './types'

interface Expected { findings: string[]; moderate: string[] }

const LISTS: [name: string, typed: string[], expected: Expected, needsHerbs?: boolean][] = [
  ['heart patient takes a painkiller', ['Ecosprin 75', 'Brufen 400', 'Telma H'],
    { findings: ['interaction:aspirin+ibuprofen', 'interaction:nsaid_ras_diuretic'], moderate: ['interaction:aspirin+telmisartan'] }],
  ['two fever tablets', ['Dolo 650', 'Combiflam'], { findings: ['duplicate:paracetamol'], moderate: [] }],
  ['thyroid with calcium', ['Thyronorm 50', 'Shelcal 500'], { findings: [], moderate: ['interaction:calcium+levothyroxine'] }],
  ['sugar tablets with karela', ['Glycomet GP 1', 'karela'], { findings: ['herb:bitter_melon'], moderate: [] }, true],
  ['insulin with karela', ['Lantus', 'karela'], { findings: ['herb:bitter_melon'], moderate: [] }, true],
  ['clopidogrel with omeprazole', ['Clopilet 75', 'Omez 20'], { findings: ['interaction:clopidogrel+omeprazole'], moderate: [] }],
  ['warfarin with Combiflam', ['Warf 5', 'Combiflam'],
    { findings: ['interaction:ibuprofen+warfarin'], moderate: ['interaction:paracetamol+warfarin'] }],
  ['sildenafil with a nitrate', ['Suhagra 50', 'Sorbitrate 5'], { findings: ['interaction:isosorbide_dinitrate+sildenafil'], moderate: [] }],
  ['acidity and antibiotic', ['Pan D', 'Azithral 500'], { findings: [], moderate: [] }],
  ['acidity and clarithromycin', ['Pan D', 'Claribid 500'], { findings: ['interaction:clarithromycin+domperidone'], moderate: [] }],
  ['pain, fever and acidity', ['Zerodol P', 'Dolo 650', 'Pan 40'], { findings: ['duplicate:paracetamol'], moderate: [] }],
  ['two painkillers', ['Voveran 50', 'Brufen 400'], { findings: ['class:nsaid'], moderate: [] }],
  ['statin with clarithromycin', ['Atorva 10', 'Claribid 500'], { findings: ['interaction:atorvastatin+clarithromycin'], moderate: [] }],
  ['sleeping tablet with tramadol', ['Alprax 0.5', 'Ultracet'], { findings: ['interaction:alprazolam+tramadol'], moderate: [] }],
  ['ordinary BP and sugar', ['Amlong 5', 'Telma 40', 'Glycomet 500'], { findings: [], moderate: [] }],
  ['ashwagandha with BP and thyroid', ['ashwagandha', 'Telma 40', 'Thyronorm 50'],
    { findings: ['herb:ashwagandha', 'herb:ashwagandha'], moderate: [] }, true],
  ['antibiotic with a muscle relaxant', ['Ciplox 500', 'Tizan 2'], { findings: ['interaction:ciprofloxacin+tizanidine'], moderate: [] }],
  ['pain gel with a painkiller', ['Volini gel', 'Brufen 400'], { findings: [], moderate: [] }],
  ['a mercury preparation', ['Arogyavardhini vati'], { findings: ['hazard:copper', 'hazard:mercury'], moderate: [] }, true],
]

// herb findings are compared by herb only: which rules match belongs to the herb table
const short = (f: Finding) => (f.code === 'herb_interaction' ? `herb:${f.herbs[0]}` : f.id)

describe('home lists', () => {
  let identifier: Identifier
  beforeAll(() => {
    identifier = realIdentifier()
  })

  for (const [name, typed, expected, needsHerbs] of LISTS) {
    it.skipIf(needsHerbs && !builtHerbSafety)(name, () => {
      // the user confirms what was read
      const items = typed.map((t) => ({ ...identifier.identify(t), status: 'sure' as const }))
      const result = checkTogether(items, realData())
      expect(
        { findings: result.findings.map(short).sort(), moderate: result.moderate.map(short).sort() },
        items.map((i) => `${i.raw} = ${i.name} [${i.ingredients.map((g) => g.id)}${i.herbs}]`).join('; '),
      ).toEqual({ findings: [...expected.findings].sort(), moderate: [...expected.moderate].sort() })
    })
  }
})
