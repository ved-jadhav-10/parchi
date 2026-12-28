import { describe, expect, it } from 'vitest'
import { homeMessages } from '../../shared/i18n/home'
import { checkTogether } from '../cross-check'
import { realData, realIdentifier } from '../cross-check/testing'
import { SHARED_INGREDIENT, SLIP, SLIP_PAIR, THREE } from './sample'

const identifier = realIdentifier()
const { ingredients } = realData().ingredients
const contents = (typed: string) => {
  const item = identifier.identify(typed)
  expect(item.status, typed).toBe('sure')
  return { item, list: item.ingredients.map((i) => ({ name: ingredients[i.id].name, mg: i.mg })) }
}
const shared = (names: readonly string[]) => checkTogether(names.map((n) => contents(n).item), realData()).findings.filter((f) => f.code === 'duplicate_ingredient')
const expected = (items: number[]) => [{ severity: 'major', items, ingredients: [SHARED_INGREDIENT.toLowerCase()] }]

describe('the samples on the home page are true', () => {
  it('reads each line of the slip as shown', () => {
    for (const row of SLIP) {
      const { item, list } = contents(row.typed)
      if (row.herb) {
        expect(item.kind, row.typed).toBe('herb')
        continue
      }
      const { name, amount, unit } = row.ingredient!
      const found = list.find((i) => i.name === name)
      expect(found, row.typed).toBeDefined()
      expect(list.length, row.typed).toBe(1 + (row.more ?? 0))
      if (amount) expect(found!.mg! * (unit === 'mcg' ? 1000 : 1), row.typed).toBeCloseTo(amount)
    }
  })

  it('finds the shared ingredient in the pair on the slip, as important', () => {
    expect(shared(SLIP_PAIR)).toMatchObject(expected([0, 1]))
  })

  it('reads the three typed names as the names beside them, with those amounts', () => {
    for (const { typed, name, mg } of THREE) {
      const { item, list } = contents(typed)
      expect(item.name).toBe(name)
      expect(item.form).toBe('tablet')
      expect(list).toContainEqual({ name: SHARED_INGREDIENT, mg })
    }
    expect(shared(THREE.map((t) => t.typed))).toMatchObject(expected([0, 1, 2]))
  })
})

describe('home page text', () => {
  it('has both languages with the same placeholders, and makes no promise', () => {
    for (const [key, m] of Object.entries(homeMessages)) {
      expect(m.en.trim(), key).not.toBe('')
      expect(m.hi.trim(), key).not.toBe('')
      expect((m.hi.match(/\{\w+\}/g) ?? []).sort(), key).toEqual((m.en.match(/\{\w+\}/g) ?? []).sort())
      expect(`${m.en} ${m.hi}`, key).not.toMatch(/\b(safe|approved)\b|सुरक्षित|!|—/i)
    }
  })
})
