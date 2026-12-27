// Common Indian brands typed in Hindi script.
import { describe, it, expect } from 'vitest'
import fixture from './fixtures/hindi_brands.json'
import { parseName } from './parse'
import { brandsJson, exactName, testIdentifier } from './testing'

const cases = fixture.cases as [string, string][]

describe('Hindi brand benchmark', () => {
  const id = testIdentifier()
  const rows = cases.map(([typed, want]) => {
    const item = id.identify(typed)
    const named = [...(item.name ? [item.name] : []), ...item.candidates.map((c) => c.name)]
    return { typed, want, item, named: [...new Set(named)], suggested: id.suggest(typed).map((s) => s.name) }
  })
  const share = (pick: (r: (typeof rows)[number]) => string[], k: number) =>
    rows.filter((r) => pick(r).slice(0, k).includes(r.want)).length / rows.length

  it('only uses brands that exist in the index (fixture integrity)', () => {
    const displays = new Set(brandsJson().brands.map((b) => b[0]))
    expect(cases.map(([, want]) => want).filter((w) => !displays.has(w))).toEqual([])
  })

  it('finds them in identify and suggest', () => {
    // Set just under what the matcher reaches (93.0, 97.7, 93.0, 93.0).
    const scores = {
      identify1: share((r) => r.named, 1), identify3: share((r) => r.named, 3),
      suggest1: share((r) => r.suggested, 1), suggest3: share((r) => r.suggested, 3),
    }
    expect(scores.identify1).toBeGreaterThanOrEqual(0.9)
    expect(scores.identify3).toBeGreaterThanOrEqual(0.95)
    expect(scores.suggest1).toBeGreaterThanOrEqual(0.9)
    expect(scores.suggest3).toBeGreaterThanOrEqual(0.9)
    const pct = (x: number) => `${(x * 100).toFixed(1)}%`
    const status = (s: string) => rows.filter((r) => r.item.status === s).length
    console.info(
      `hindi brands n=${rows.length}: identify top-1 ${pct(scores.identify1)} top-3 ${pct(scores.identify3)}, ` +
        `suggest top-1 ${pct(scores.suggest1)} top-3 ${pct(scores.suggest3)}; sure ${status('sure')}, confirm ${status('confirm')}, unknown ${status('unknown')}` +
        rows.filter((r) => r.named[0] !== r.want || r.suggested[0] !== r.want)
          .map((r) => `\n  ${r.typed} (${r.want}): identify ${r.item.status} [${r.named.slice(0, 3).join(', ')}] suggest [${r.suggested.slice(0, 3).join(', ')}]`).join(''),
    )
  })

  it.each([
    ['पैन डी', 'pain d'], ['टेल्मा एच', 'telma h'], ['मोंटेयर एलसी', 'monteyar lc'], ['ग्लाइकोमेट जीपी', 'glaikomet gp'],
  ])('reads the spelled letters in %s', (typed, want) => {
    expect(parseName(typed).tokens.join(' ')).toBe(want)
  })

  it.each([['पैन डी', 'Pan-D'], ['टेल्मा एच', 'Telma H'], ['मोंटेयर एलसी', 'Montair-LC'], ['ग्लाइकोमेट जीपी 1', 'Glycomet-GP 1']])(
    'finds %s first', (typed, want) => {
      const item = id.identify(typed)
      expect(item.name ?? item.candidates[0]?.name).toContain(want)
    })

  it('never returns sure for Hindi input, brand or generic', () => {
    const others = ['डोलो 650', 'पैरासिटामोल 500', 'लोसार्टन 50', 'जिफी', 'मेटफॉर्मिन', 'Dolo 650 गोली']
    for (const typed of [...rows.map((r) => r.typed), ...others]) expect(id.identify(typed).status, typed).not.toBe('sure')
  })

  it.each(['जिफी', 'जिफी 200', 'ज़िफी', 'ज़िफी 200'])('offers both Zifi and Jifi for %s, the popular one first', (typed) => {
    const item = id.identify(typed)
    const offered = [...(item.name ? [item.name] : []), ...item.candidates.map((c) => c.name)]
    expect(offered[0]).toMatch(/^Zifi/)
    expect(offered.some((n) => n.startsWith('Jifi')), offered.join()).toBe(true)
    expect(id.suggest(typed)[0].name).toMatch(/^Zifi/)
  })

  it('still asks which strength, with the others on offer', () => {
    const item = id.identify('डोलो')
    expect(item.notes.map((n) => n.code)).toEqual(expect.arrayContaining(['strength_assumed', 'strength_variants']))
    expect(item.candidates.map((c) => c.name)).toEqual(expect.arrayContaining(['Dolo 500', 'Dolo 1000mg']))
  })

  it('reads a soft g as j', () => {
    expect(id.identify('फ्लैजिल 400').name).toBe('Flagyl 400')
    expect(id.suggest('फ्लैजिल 400').map((s) => s.name)).toContain('Flagyl 400')
  })

  it('is never sure of a different product', () => {
    expect(rows.filter((r) => r.item.status === 'sure' && !exactName(r.typed, r.item.name!))).toEqual([])
    expect(rows.filter((r) => r.item.status === 'sure' && r.item.name !== r.want).map((r) => `${r.typed} -> ${r.item.name}`)).toEqual([])
  })
})
