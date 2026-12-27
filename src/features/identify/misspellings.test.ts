// Brand-resolution accuracy on misspellings.
import { describe, it, expect } from 'vitest'
import fixture from './fixtures/misspellings.json'
import { brandOf, exactName, brandsJson, testIdentifier } from './testing'

const cases = fixture.cases as [string, string][]

describe('misspelling benchmark', () => {
  const id = testIdentifier()
  const displays = new Set(brandsJson().brands.map((b) => b[0]))

  it('only uses brands that exist in the index (fixture integrity)', () => {
    expect(cases.map(([, want]) => want).filter((w) => !displays.has(w))).toEqual([])
  })

  const results = cases.map(([typed, want]) => ({ typed, want, got: id.identify(typed) }))

  it('resolves at least 95% top-1 and never confidently names the wrong brand', () => {
    const wrong = results.filter((x) => brandOf(x.got) !== x.want)
    const confidentWrong = wrong.filter((x) => x.got.name && x.got.status === 'sure')
    const accuracy = 1 - wrong.length / results.length
    const asked = results.filter((x) => x.got.status !== 'sure').length / results.length
    console.info(
      `misspellings: top-1 ${(accuracy * 100).toFixed(1)}% of ${results.length}, asked to confirm ${(asked * 100).toFixed(1)}%` +
        (wrong.length ? `\n  misses: ${wrong.map((x) => `${x.typed} -> ${x.got.name}`).join('; ')}` : ''),
    )
    expect(confidentWrong.map((x) => `${x.typed} -> ${x.got.name}`)).toEqual([])
    const sureInexact = results.filter((x) => x.got.status === 'sure' && !exactName(x.typed, x.got.name!))
    expect(sureInexact.map((x) => `${x.typed} -> ${x.got.name}`)).toEqual([])
    expect(accuracy).toBeGreaterThanOrEqual(0.95)
  })
})
