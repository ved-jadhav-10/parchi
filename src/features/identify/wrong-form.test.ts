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
