import { describe, expect, it } from 'vitest'
import { testIdentifier } from './testing'

describe('dry powder capsules for an inhaler', () => {
  const id = testIdentifier()

  it.each(['Tiate 9mcg Transcaps', 'Cap. Tiate 9mcg', 'Tiate 9mcg capsule', 'Tiate 9mcg rotacap', 'Tiate 9mcg Rotacaps'])(
    'are found by "%s"',
    (typed) => {
      const item = id.identify(typed)
      expect([item.name, item.form]).toEqual(['Tiate 9mcg Transcaps', 'inhalation_capsule'])
      expect(item.notes.map((n) => n.code)).not.toContain('form_not_found')
    },
  )

  it('are not what "inhaler" alone asks for when a brand has one', () => {
    expect(id.identify('Tiate inhaler').form).toBe('inhaler')
  })

  it('leave capsules that are swallowed as capsules', () => {
    expect(id.identify('Budecort CR').form).toBe('capsule')
  })
})
