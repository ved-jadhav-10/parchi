// People write "Tab" for capsules and "Cap" for tablets. The name and strength still say which product is meant.
import { describe, expect, it } from 'vitest'
import { parseName } from './parse'
import { brandRecords, testIdentifier } from './testing'

const identifier = testIdentifier()

describe('a wrong "Tab" or "Cap"', () => {
  it.each([
    ['Tab Pan D', 'Pan-D'],
    ['T. Pan D', 'Pan-D'],
    ['Tablet Pan D', 'Pan-D'],
    ['Tab Urimax 0.4', 'Urimax 0.4'],
    ['Cap Dolo 650', 'Dolo 650'],
    ['Tab Becosules', 'Becosules'],
  ])('%s is %s, and is asked about', (typed, name) => {
    const item = identifier.identify(typed)
    expect([item.name, item.status]).toEqual([name, 'confirm'])
    expect(item.notes.map((n) => n.code)).toContain('form_not_found')
  })

  it('does not give another medicine for "Tab Omez 20"', () => {
    expect(identifier.identify('Tab Omez 20').name).toMatch(/^Omez( 20mg)?$/)
  })

  it('changes nothing for a sample of the whole list', () => {
    const other: string[] = []
    let tried = 0
    const all = brandRecords().filter((b) => b.form === 'tablet' || b.form === 'capsule')
    for (let i = 0; i < all.length; i += 25) {
      const alone = identifier.identify(all[i].display)
      if (alone.status !== 'sure' || alone.kind !== 'brand' || (alone.form !== 'tablet' && alone.form !== 'capsule')) continue
      tried++
      const swapped = alone.form === 'tablet' ? 'capsule' : 'tablet'
      const got = identifier.identify(`${swapped === 'capsule' ? 'Cap' : 'Tab'} ${all[i].display}`)
      // a product of the typed form under exactly this name is as good a reading
      const same = got.name === alone.name ||
        (got.form === swapped && parseName(got.name!).literal === parseName(all[i].display).literal)
      if (!same) other.push(`${all[i].display} -> ${got.name}`)
    }
    expect(tried).toBeGreaterThan(500)
    expect(other).toEqual([])
  }, 60_000)
})

describe('a liquid or injection found when no form was typed', () => {
  const identify = (typed: string) => testIdentifier().identify(typed)

  it.each(['Acivir 400', 'Vomikind', 'Valparin 200', 'Monocef 1g'])('asks which form "%s" is', (typed) => {
    const item = identify(typed)
    expect(item.status).toBe('confirm')
    expect(item.notes.map((n) => n.code)).toContain('form_assumed')
  })

  it.each(['Ascoril LS', 'Benadryl', 'Acivir 400 DT'])('takes "%s" as read', (typed) => {
    expect(identify(typed).status).toBe('sure')
  })

  it('never takes an inhaler for respules, or the other way about', () => {
    expect(identify('Asthalin inhaler')).toMatchObject({ form: 'inhaler' })
    expect(identify('Asthalin respules')).toMatchObject({ form: 'respules' })
    const item = identify('Duolin respules')
    expect(item.form).toBe('respules')
  })
})

describe('a listing named by one letter, or "OD"', () => {
  it.each(['P', 'P 650', 'Q', 'F', 'OD', 'OD 10mg'])('only offers "%s" to be tapped', (typed) => {
    expect(testIdentifier().identify(typed)).toMatchObject({ status: 'unknown', name: null })
  })
})
