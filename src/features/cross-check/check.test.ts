import { describe, expect, it } from 'vitest'
import { createDdiIndex } from '../../shared/data'
import type { IdentifiedItem } from '../../shared/types'
import { checkTogether } from './check'
import { findingTexts } from './texts'
import { HERB_FIXTURE, herbItem, med, realData, realIdentifier } from './testing'
import type { CrossCheckData, Finding } from './types'

const data = (): CrossCheckData => ({ ...realData(), herbSafety: HERB_FIXTURE, ayurveda: undefined })
const run = (items: IdentifiedItem[], over: Partial<CrossCheckData> = {}) => checkTogether(items, { ...data(), ...over })
const ids = (findings: Finding[]) => findings.map((f) => f.id)

describe('duplicate ingredient', () => {
  it('names the items that share it', () => {
    const { findings } = run([med('paracetamol'), med('pantoprazole'), med('ibuprofen paracetamol')])
    expect(findings).toMatchObject([{ code: 'duplicate_ingredient', ingredients: ['paracetamol'], items: [0, 2], severity: 'major' }])
  })

  it('says a repeated vitamin more quietly', () => {
    const { findings } = run([med('colecalciferol'), med('colecalciferol')])
    expect(findings).toMatchObject([{ code: 'duplicate_ingredient', severity: 'notice' }])
  })
})

describe('interactions', () => {
  it('uses the curated rule, with its sources', () => {
    const { findings } = run([med('clopidogrel'), med('omeprazole')])
    expect(findings).toMatchObject([{ code: 'interaction', ruleIds: ['clopidogrel_omeprazole'], severity: 'major', evidence: 'established', reduces: ['clopidogrel'] }])
    expect(findings[0].sources.every((s) => s.url.startsWith('https://'))).toBe(true)
    expect(findingTexts(findings[0], data()).effects[0].hi).toMatch(/[\u0900-\u097f]/)
  })

  it('shows a DDInter-only major pair with no explanation of its own', () => {
    const { findings } = run([med('simvastatin'), med('clarithromycin')], { rules: undefined })
    expect(findings).toMatchObject([{ code: 'interaction', ruleIds: [], evidence: 'database' }])
    expect(findings[0].sources[0].label).toContain('CC BY-NC-SA')
  })

  it('puts moderate pairs in their own group and drops minor and unknown', () => {
    const ddi = createDdiIndex({
      schema: 1, source: { name: 'T', url: 'https://example.org', licence: 'L', gaps: '' }, levels: ['unknown', 'minor', 'moderate', 'major'],
      ingredients: ['aaa', 'bbb', 'ccc', 'ddd'], ddinter_ids: { aaa: '1', bbb: '2', ccc: '3', ddd: '4' },
      pairs: [[0, 1, 2], [0, 2, 1], [0, 3, 0]],
    })
    const result = run([med('aaa'), med('bbb'), med('ccc'), med('ddd')], { ddi, rules: undefined })
    expect(result.findings).toEqual([])
    expect(ids(result.moderate)).toEqual(['interaction:aaa+bbb'])
  })

  it('takes the higher level when DDInter and a curated rule both list the pair', () => {
    // domperidone is not in DDInter; aspirin with ibuprofen is major in both, levothyroxine with calcium moderate in both
    const high = run([med('methotrexate'), med('ibuprofen')])
    expect(high.findings).toMatchObject([{ code: 'interaction', severity: 'major', ruleIds: ['methotrexate_nsaid'] }])
    const low = run([med('levothyroxine'), med('calcium_carbonate')])
    expect(run([med('levothyroxine'), med('calcium_carbonate')], { rules: undefined }).moderate).toHaveLength(1)
    expect(ids(low.moderate)).toEqual(['interaction:calcium_carbonate+levothyroxine'])
    expect(low.moderate[0]).toMatchObject({ ruleIds: ['levothyroxine_binders'] })
  })

  it('never flags ingredients sold together in one product', () => {
    const one = run([med('ibuprofen aspirin clopidogrel omeprazole')])
    expect(one.findings).toEqual([])
    expect(one.moderate).toEqual([])
    const twice = run([med('aspirin clopidogrel'), med('clopidogrel')])
    expect(ids(twice.findings)).toEqual(['duplicate:clopidogrel'])
  })

  it('merges a pair matched by two rules into one finding', () => {
    const { findings } = run([med('domperidone'), med('erythromycin')])
    expect(findings).toHaveLength(1)
    expect(findings[0]).toMatchObject({ ruleIds: ['domperidone_cyp3a4', 'domperidone_qt'] })
  })

  it('reports the three-way combination once', () => {
    const { findings, moderate } = run([med('ibuprofen'), med('telmisartan hydrochlorothiazide')])
    expect(ids(findings)).toEqual(['interaction:nsaid_ras_diuretic'])
    expect(findings[0]).toMatchObject({ ingredients: ['hydrochlorothiazide', 'ibuprofen', 'telmisartan'], items: [0, 1] })
    expect(moderate).toEqual([])
  })

  it('leaves out skin and eye products, except where a rule says they are absorbed', () => {
    expect(run([med('diclofenac', { form: 'gel' }), med('warfarin')]).findings).toEqual([])
    const drops = run([med('timolol', { form: 'eye_drops' }), med('salbutamol', { form: 'inhaler' })])
    expect(drops.findings).toMatchObject([{ ruleIds: ['nonselective_beta_blocker_reliever'] }])
    expect(drops.coverage.gaps).toContainEqual({ item: 0, reason: 'skin_eye_ear_not_checked' })
  })
})

describe('antacid gels', () => {
  // they are swallowed, so they must not be left out as skin gels are
  it.each(['Mucaine gel', 'Sucrafil O gel', 'GI-Gel', 'Digene Gel'])('checks %s with levothyroxine', (typed) => {
    const identifier = realIdentifier()
    const gel = identifier.identify(typed)
    expect(gel.status, typed).toBe('sure')
    const found = run([med('levothyroxine'), gel]).moderate
    expect(found.flatMap((f) => ('ruleIds' in f ? f.ruleIds : []))).toContain('levothyroxine_binders')
  })
})

describe('same class', () => {
  it('names two different medicines of one class', () => {
    const { findings } = run([med('pantoprazole'), med('rabeprazole')], { ddi: undefined })
    expect(findings).toMatchObject([{ code: 'same_class', classId: 'ppi', ingredients: ['pantoprazole', 'rabeprazole'], items: [0, 1] }])
    expect(findings[0].sources[0].url).toContain('atcddd')
  })

  it('is folded into a major interaction between the same two', () => {
    const { findings } = run([med('omeprazole'), med('clopidogrel'), med('naproxen'), med('aspirin')])
    expect(findings.length).toBeGreaterThan(0)
    const two = run([med('ramipril'), med('enalapril')], { ddi: createDdiIndex({
      schema: 1, source: { name: 'T', url: 'https://example.org', licence: 'L', gaps: '' }, levels: ['major'],
      ingredients: ['enalapril', 'ramipril'], ddinter_ids: {}, pairs: [[0, 1, 0]],
    }) }).findings
    expect(two).toMatchObject([{ code: 'interaction', classId: 'ace_inhibitor' }])
    expect(two).toHaveLength(1)
  })

  it('takes in a moderate interaction between the same two', () => {
    const { findings, moderate } = run([med('diclofenac'), med('ibuprofen')])
    expect(findings).toMatchObject([{ code: 'same_class', classId: 'nsaid' }])
    expect(findings[0].sources.some((x) => x.label.includes('DDInter'))).toBe(true)
    expect(moderate).toEqual([])
  })

  it('stays quiet when both are inside one product or one is a skin gel', () => {
    expect(run([med('pantoprazole rabeprazole')]).findings).toEqual([])
    expect(run([med('diclofenac', { form: 'gel' }), med('aceclofenac')]).findings).toEqual([])
  })
})

describe('herbs with medicines', () => {
  it('merges rules for one herb and medicine, and lists the medicines that share them', () => {
    const { findings } = run([herbItem('karela'), med('metformin'), med('glimepiride')])
    const herbs = findings.filter((f) => f.code === 'herb_interaction')
    expect(herbs).toMatchObject([
      { ingredients: ['metformin'], herbs: ['karela'], ruleIds: ['sugar', 'sugar_more'], evidence: 'established', items: [0, 1] },
      { ingredients: ['glimepiride'], ruleIds: ['sugar'], evidence: 'limited', smallAmountPossible: false, items: [0, 2] },
    ])
  })

  it('says the amount may be small when the herb is part of a mixture', () => {
    const { findings } = run([herbItem('liquorice amla', { kind: 'formulation' }), med('digoxin')])
    expect(findings.find((f) => f.code === 'herb_interaction')).toMatchObject({ smallAmountPossible: true })
  })

  it('copes with the herb file being absent, and says so', () => {
    const result = run([herbItem('karela'), med('metformin')], { herbSafety: undefined })
    expect(result.findings).toEqual([])
    expect(result.coverage.unavailable).toContain('herb_safety')
  })

  it('reports a hazard once, for every item that holds it', () => {
    const { findings } = run([herbItem('liquorice'), herbItem('liquorice amla', { kind: 'formulation' })])
    expect(findings).toMatchObject([{ code: 'hazard', hazardId: 'liquorice_notice', items: [0, 1] }])
  })
})

describe('banned combination', () => {
  // an entry with no form or strength condition, so the test does not depend on which notifications are listed
  const entry = () => realData().banned!.entries.find((e) => !e.form && !e.strengths_mg && e.ingredients.length === 2)!

  it('matches the exact set of ingredients, with the notification and date', () => {
    const { findings } = run([med(entry().ingredients)])
    const found = findings.find((f) => f.code === 'banned_combination')!
    expect(found).toMatchObject({ certain: true, items: [0] })
    expect(found.code === 'banned_combination' && found.notification.date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(found.sources[0].url).toMatch(/^https:/)
  })

  it('only "may match" when the composition may be incomplete, and not with an extra ingredient', () => {
    const may = run([med(entry().ingredients, { composition_complete: false })]).findings
    expect(may.find((f) => f.code === 'banned_combination')).toMatchObject({ certain: false })
    const more = run([med([...entry().ingredients, 'zzz'])]).findings
    expect(more.filter((f) => f.code === 'banned_combination')).toEqual([])
  })
})

describe('coverage', () => {
  it('lists what was not checked and why', () => {
    const { coverage } = run([
      med('paracetamol', { status: 'confirm' }),
      med([], { kind: 'unknown', status: 'unknown', name: null, ingredients: [] }),
      med('aceclofenac'),
      med('pantoprazole', { composition_complete: false }),
      herbItem('quiet'),
      herbItem('karela'),
    ])
    expect(coverage.notChecked).toEqual([{ item: 0, reason: 'unconfirmed_item' }, { item: 1, reason: 'unknown_item' }])
    expect(coverage.gaps).toEqual(
      expect.arrayContaining([
        { item: 2, reason: 'ingredient_not_in_ddinter', id: 'aceclofenac' },
        { item: 3, reason: 'incomplete_composition' },
        { item: 4, reason: 'herb_no_data', id: 'quiet' },
      ]),
    )
    expect(coverage).toMatchObject({ databaseIncomplete: true, herbPairsNotChecked: true })
  })

  it('does not check an unconfirmed item', () => {
    expect(run([med('warfarin'), med('ibuprofen', { status: 'confirm' })]).findings).toEqual([])
  })

  it('says when interaction data did not load', () => {
    const { coverage } = run([med('warfarin'), med('ibuprofen')], { ddi: undefined, rules: undefined })
    expect(coverage.unavailable).toEqual(expect.arrayContaining(['interactions', 'interaction_rules']))
  })
})

describe('order', () => {
  const items = () => [
    med('paracetamol ibuprofen'), med('paracetamol'), med('warfarin'), med('pantoprazole'), med('rabeprazole'), herbItem('karela'), med('metformin'),
  ]

  it('is by kind, most important first, and the same every time', () => {
    const first = run(items())
    expect(run(items())).toEqual(first)
    const codes = first.findings.map((f) => f.code)
    expect([...new Set(codes)]).toEqual(['duplicate_ingredient', 'interaction', 'herb_interaction', 'same_class'])
    expect(new Set(ids([...first.findings, ...first.moderate])).size).toBe(first.findings.length + first.moderate.length)
  })
})
