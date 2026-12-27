// External check: our brand index against an independent 2025 list of Indian brands (Eka.Care, MIT).
// The typo tests only misspell brands that are in the index; real input also has brands the 2022 index lacks,
// and the nearest name in the index is then often a different medicine. This measures that open-set case.
import { describe, it, expect } from 'vitest'
import fixture from './fixtures/ekacare_brands.json'
import { codes, exactName, testIdentifier } from './testing'

describe('independent 2025 brand list (Eka.Care)', () => {
  const id = testIdentifier()
  const rows = (fixture.brands as [string, string][]).flatMap(([brand, composition]) => {
    const ids = composition.split('+').map((p) => id.canonicalId(p.trim()))
    // Rows naming something we have no ingredient id for ("multivitamin", "ayurvedic medicine") cannot be compared.
    return ids.every((x): x is string => x !== null) ? [{ brand, want: new Set(ids) }] : []
  })
  const results = rows.map((x) => ({ ...x, got: id.identify(x.brand) }))
  const named = results.filter((x) => x.got.ingredients.length > 0)
  const same = (x: (typeof results)[number]) => x.got.ingredients.length === x.want.size && x.got.ingredients.every((i) => x.want.has(i.id))
  const confidentMismatch = named.filter((x) => !same(x) && x.got.status === 'sure')

  it('reports agreement, and almost never names a different composition without asking', () => {
    const agree = named.filter(same).length
    console.info(
      `eka.care: ${rows.length} comparable brands, ${named.length} named (${((named.length / rows.length) * 100).toFixed(0)}%), ` +
        `same composition ${agree} (${((agree / named.length) * 100).toFixed(0)}% of named), ` +
        `confident mismatch ${confidentMismatch.length} (${((confidentMismatch.length / named.length) * 100).toFixed(1)}%)` +
        `\n  ${confidentMismatch.map((x) => `${x.brand} -> ${x.got.name}`).join('; ')}`,
    )
    expect(rows.length).toBeGreaterThan(800)
    // What is left is one-letter look-alikes (Aritep/Aricep) and exact names whose listing differs;
    // those need the pack, not the name.
    expect(confidentMismatch.length / named.length).toBeLessThanOrEqual(0.02)
  })

  it('is never sure of a different composition unless the name was typed exactly', () => {
    const corrected = confidentMismatch.filter((x) => !exactName(x.brand, x.got.name!))
    expect(corrected.map((x) => `${x.brand} -> ${x.got.name}`)).toEqual([])
    const show = (ids: Iterable<string>) => [...ids].sort().join('+')
    console.info(
      `sure with a different recorded composition: ${confidentMismatch.length}` +
        confidentMismatch.map((x) => `\n  ${x.brand} [list: ${show(x.want)}] -> ${x.got.name} [ours: ${show(x.got.ingredients.map((i) => i.id))}]`).join(''),
    )
    console.info(`asked or unknown: ${((results.filter((x) => x.got.status !== 'sure').length / results.length) * 100).toFixed(1)}% of ${results.length}`)
  })

  it('leaves brands it does not know without a composition instead of guessing', () => {
    for (const x of results.filter((y) => y.got.status === 'unknown')) expect(x.got.ingredients).toEqual([])
  })

  it('asks when the words after the brand differ ("Plus", "MD", "D" usually add an ingredient)', () => {
    for (const typed of ['Zoryl-MD 1/1000 Tablet', 'Fluskin Plus Ointment', 'Sildoo D Plus 4mg Capsules', 'Ketofast Forte Cream']) {
      const got = id.identify(typed)
      expect(got.status, typed).toBe('confirm')
      expect(codes(got)[0], typed).toBe('read_as_unlisted_word')
    }
  })

  it('asks when the brand word differs in its first letter or by more than one typo', () => {
    for (const typed of ['Loranxit 0.5 Tablet', 'Trymosin Plus Tablet', 'Seralite D Tablet', 'Ferocan 200 Tablet', 'Mefcam P Syrup']) {
      expect(id.identify(typed).status, typed).not.toBe('sure')
    }
  })
})
