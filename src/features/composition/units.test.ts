import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { decodeBrands, decodeIngredients, type BrandRecord, type IngredientsData } from '../../shared/data'
import { shortComposition, strengthText } from './summary'
import { strengthOf } from './view'

const read = (file: string) => JSON.parse(readFileSync(`public/data/${file}`, 'utf8'))
let ingredients: IngredientsData['ingredients']
let brands: BrandRecord[]
beforeAll(() => {
  ingredients = decodeIngredients(read('ingredients.json')).ingredients
  brands = decodeBrands(read('brands.json'))
})

const shown = (id: string, mg: number, form?: string, per_volume_ml?: number) =>
  strengthText('en', strengthOf({ id, mg, ...(per_volume_ml ? { per_volume_ml } : {}) }, form, ingredients))

describe('the unit a strength is written in', () => {
  it('writes thyroid medicine and vitamin B12 in mcg, with no rounding left over', () => {
    expect(shown('levothyroxine', 0.05, 'tablet')).toBe('50 mcg')
    expect(shown('levothyroxine', 0.0125, 'tablet')).toBe('12.5 mcg')
    expect(shown('levothyroxine', 0.137, 'tablet')).toBe('137 mcg')
    expect(shown('levothyroxine', 0.05)).toBe('50 mcg')
    expect(shown('mecobalamin', 1.5, 'tablet')).toBe('1500 mcg')
    expect(shown('calcitriol', 0.00025, 'capsule')).toBe('0.25 mcg')
  })

  it('writes inhaled medicines in mcg, and the same medicines by mouth or nebuliser in mg', () => {
    expect(shown('salbutamol', 0.1, 'inhaler')).toBe('100 mcg')
    expect(shown('salbutamol', 2, 'syrup', 5)).toBe('2 mg in 5 ml')
    expect(shown('formoterol', 0.006, 'inhaler')).toBe('6 mcg')
    expect(shown('salmeterol', 0.025, 'capsule')).toBe('25 mcg')
    expect(shown('budesonide', 0.2, 'inhaler')).toBe('200 mcg')
    expect(shown('budesonide', 0.5, 'respules')).toBe('0.5 mg')
    expect(shown('fluticasone', 0.0275, 'nasal_spray')).toBe('27.5 mcg')
  })

  it('leaves medicines that packs sell in mg, however small', () => {
    expect(shown('alprazolam', 0.25, 'tablet')).toBe('0.25 mg')
    expect(shown('clonazepam', 0.5, 'tablet')).toBe('0.5 mg')
    expect(shown('digoxin', 0.25, 'tablet')).toBe('0.25 mg')
    expect(shown('paracetamol', 650, 'tablet')).toBe('650 mg')
    expect(shown('ceftriaxone', 1000, 'injection')).toBe('1000 mg')
  })

  it('uses the same unit in the one-line form used by suggestions and the scan dialog', () => {
    expect(shortComposition('hi', [{ id: 'levothyroxine', mg: 0.05 }], 'tablet', ingredients)).toBe('Levothyroxine 50 mcg')
  })

  it('never shows a long decimal for any product', () => {
    for (const b of brands) {
      for (const i of b.ingredients) {
        const s = strengthOf(i, b.form, ingredients)
        if (s.kind === 'amount' && s.unit === 'mcg') expect(String(s.amount).replace(/\D/g, '').replace(/^0+/, '').length, b.display).toBeLessThanOrEqual(5)
      }
    }
  })

  it('has brand names behind every row that says it rests on them', () => {
    const rows = readFileSync('data/curated/strength_units.csv', 'utf8').trim().split(/\r?\n/).slice(1).map((l) => l.split(','))
    for (const [id, below, forms, basis] of rows) {
      expect(ingredients[id]?.mcg, id).toEqual({ below: Number(below), ...(forms ? { forms: forms.split('|') } : {}) })
      if (basis !== 'brand names') continue
      let mcg = 0
      let mg = 0
      for (const b of brands) {
        const [only, second] = b.ingredients
        if (second || only.id !== id || !(only.mg > 0 && only.mg < Number(below)) || (forms && !forms.split('|').includes(b.form))) continue
        const written = (unit: string) => Number(new RegExp(`(\\d*\\.?\\d+)\\s*(?:${unit})`, 'i').exec(b.display)?.[1])
        if (Math.abs(written('mcg') / 1000 - only.mg) < 1e-9) mcg++
        else if (Math.abs(written('mg') - only.mg) < 1e-9) mg++
      }
      expect(mcg, `${id}: ${mcg} mcg, ${mg} mg`).toBeGreaterThan(mg)
    }
  })
})
