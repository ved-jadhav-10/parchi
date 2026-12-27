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
