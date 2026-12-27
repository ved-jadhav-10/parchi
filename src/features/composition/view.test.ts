import { describe, expect, it } from 'vitest'
import { formulaParts } from './formula'
import { shortComposition } from './summary'
import { compositionView, strengthOf, type Reference } from './view'

const ref: Reference = {
  ingredients: {
    paracetamol: { name: 'Paracetamol', curated: true, classes: ['analgesic_antipyretic'] },
    mystery: { name: 'Mystery', curated: false },
  },
  compounds: {
    paracetamol: { kind: 'compound', cid: 1983, formula: 'C8H9NO2', weight: 151.16 },
    blend: { kind: 'mixture', reason: 'x' },
    gone: { kind: 'not_found', reason: 'x' },
  },
}

describe('compositionView', () => {
  it('shows strength, class and formula for a tablet', () => {
    const v = compositionView({ form: 'tablet', composition_complete: true, ingredients: [{ id: 'paracetamol', mg: 500 }] }, ref)
    expect(v.unit).toBe('tablet')
    expect(v.mayBeMore).toBe(false)
    expect(v.rows[0]).toMatchObject({
      name: 'Paracetamol',
      strength: { kind: 'amount', amount: 500, unit: 'mg', per: 'unit' },
      classes: ['analgesic_antipyretic'],
      formula: { kind: 'formula', formula: 'C8H9NO2', weight: 151.16 },
    })
  })

  it('says when there may be more and when a formula is missing', () => {
    const ids = ['mystery', 'blend', 'gone', 'not_in_names']
    const v = compositionView({ composition_complete: false, ingredients: ids.map((id) => ({ id, mg: 0 })) }, ref)
    expect(v.mayBeMore).toBe(true)
    expect(v.rows.map((r) => r.formula.kind)).toEqual(['missing', 'mixture', 'missing', 'missing'])
    expect(v.rows.every((r) => r.strength.kind === 'unknown')).toBe(true)
    expect(v.rows[3].name).toBe('not in names')
  })

  it('converts spoon liquids to 5 ml and leaves drops as written', () => {
    expect(strengthOf({ id: 'x', mg: 100, per_volume_ml: 1 }, 'syrup', {})).toMatchObject({ amount: 500, per: '5ml' })
    expect(strengthOf({ id: 'x', mg: 100, per_volume_ml: 1 }, 'oral_drops', {})).toMatchObject({ amount: 100, per: 1 })
    expect(strengthOf({ id: 'x', mg: 4, per_volume_ml: 5, per_volume_assumed: true }, 'syrup', {})).toMatchObject({ assumed: true })
  })

  it('handles other units and unknown strengths', () => {
    expect(strengthOf({ id: 'x', mg: 0, other_unit: { unit: 'percent_ww', amount: 2 } }, undefined, {})).toMatchObject({ amount: 2 })
    expect(strengthOf({ id: 'x', mg: 5, strength_unknown: true }, undefined, {})).toEqual({ kind: 'unknown' })
  })

  it('writes a short line in either language', () => {
    const ing = [{ id: 'paracetamol', mg: 250, per_volume_ml: 5 }]
    expect(shortComposition('en', ing, 'syrup', ref.ingredients)).toBe('Paracetamol 250 mg in 5 ml')
    expect(shortComposition('hi', ing, 'syrup', ref.ingredients)).toBe('Paracetamol 5 ml में 250 mg')
  })
})

describe('formulaParts', () => {
  const show = (f: string) => formulaParts(f).map((p) => (p.as === 'base' ? p.text : `${p.as === 'sub' ? '_' : '^'}${p.text}`)).join(' ')
  it('subscripts counts, not hydrate coefficients, and raises charges', () => {
    expect(show('C8H9NO2')).toBe('C _8 H _9 NO _2')
    expect(show('C2H4.2H2O')).toBe('C _2 H _4 .2H _2 O')
    expect(show('Ca+2')).toBe('Ca ^+2')
    expect(show('Al(OH)3')).toBe('Al(OH) _3')
  })
})
