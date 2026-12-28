/** Which entry a product's form gets, on the built data: effects of a cream say nothing about a tablet. */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { SideEffectsData } from '../../shared/data'
import { entryFor, medicineView, routeGroup, type SideEffectsView } from './view'

const json = (file: string) => JSON.parse(readFileSync(`public/data/${file}`, 'utf8'))
const data: SideEffectsData = json('side_effects.json')

const view = (form: string | undefined, ...ids: string[]) =>
  medicineView('en', { form, ingredients: ids.map((id) => ({ id, mg: 1 })) }, data, (id) => id) as Extract<
    SideEffectsView,
    { kind: 'medicine' }
  >
const terms = (form: string | undefined, id: string) => {
  const v = view(form, id)
  return [...v.common, ...v.serious, ...v.careful].map((e) => e.term)
}

describe('side effects by form, on the built data', () => {
  it('gives a ketoconazole tablet the dangers of the tablet, and the cream only its own', () => {
    expect(view('tablet', 'ketoconazole').serious.map((e) => e.term)).toEqual(
      expect.arrayContaining(['liver_injury', 'irregular_heartbeat']),
    )
    expect(terms('cream', 'ketoconazole')).toContain('severe_skin_reaction')
    expect(terms('cream', 'ketoconazole')).not.toContain('liver_injury')
    expect(view('cream', 'ketoconazole').borrowed).toEqual([])
  })

  it('gives a betamethasone tablet more than the skin effects', () => {
    expect(terms('tablet', 'betamethasone')).toEqual(expect.arrayContaining(['serious_infection', 'weak_bones', 'for_infection']))
    expect(terms('cream', 'betamethasone')).not.toContain('weak_bones')
  })

  it('shows the bone marrow warning on a chloramphenicol capsule, and not on the eye drops', () => {
    expect(terms('capsule', 'chloramphenicol')).toContain('low_blood_counts')
    expect(view('capsule', 'chloramphenicol').borrowed).toEqual([])
    expect(terms('eye_drops', 'chloramphenicol')).not.toContain('nerve_damage')
  })

  it('does not show tablet effects for moxifloxacin eye drops', () => {
    expect(terms('eye_drops', 'moxifloxacin')).not.toContain('tendon_damage')
    expect(terms('tablet', 'moxifloxacin')).toContain('tendon_damage')
  })

  it('has its own list for clotrimazole put in the vagina', () => {
    const v = view('vaginal', 'clotrimazole')
    expect(v.sources.map((s) => s.url)).toEqual(['https://www.medicines.org.uk/emc/product/2205/smpc'])
    expect(v.borrowed).toEqual([])
  })

  it('keeps insulin on an injection, and on one typed with no form', () => {
    for (const form of ['injection', 'kit', undefined]) expect(terms(form, 'insulin_glargine')).toContain('low_blood_sugar')
    expect(view('tablet', 'insulin_glargine').otherForm).toEqual(['insulin_glargine'])
  })

  it('says when the only data is for another form', () => {
    const v = view('tablet', 'mometasone')
    expect(v).toMatchObject({ otherForm: ['mometasone'], noData: [], common: [], serious: [], careful: [], sources: [] })
  })

  it('takes a medicine named without a form to be the form we know, and says which', () => {
    const v = view(undefined, 'clotrimazole')
    expect(v.borrowed).toEqual([{ from: 'assumed_topical', names: ['clotrimazole'] }])
    expect(v.otherForm).toEqual([])
    // but the graver list of the swallowed medicine comes first where there is one
    expect(terms(undefined, 'ketoconazole')).toContain('liver_injury')
  })

  it('says there is no side effect list where only who should be careful is known', () => {
    const v = view('tablet', 'zinc')
    expect(v.careful.length).toBeGreaterThan(0)
    expect(v.noData).toEqual(['zinc'])
    expect(view('tablet', 'cefalexin').noData).toEqual([])
  })

  it('labels what it borrows from the medicine swallowed or injected', () => {
    const v = view('cream', 'itraconazole')
    expect(v.borrowed).toEqual([{ from: 'systemic', names: ['itraconazole'] }])
    expect(v.serious.length).toBeGreaterThan(0)
  })

  it('lends eye drop data to ear drops, labelled', () => {
    expect(view('ear_drops', 'chloramphenicol').borrowed).toEqual([{ from: 'eye', names: ['chloramphenicol'] }])
  })

  it('takes each part of a combination cream by itself', () => {
    const v = view('cream', 'beclometasone', 'clotrimazole', 'gentamicin')
    expect(v.borrowed).toEqual([])
    expect(v.otherForm).toEqual([])
    expect(v.noData).toEqual(['gentamicin'])
    expect(v.serious.find((e) => e.term === 'skin_thinning')?.from).toEqual(['beclometasone'])
    expect(v.serious.map((e) => e.term)).not.toContain('breathing_problems')
  })

  it('shows no brand the data of another form without saying so', () => {
    const brands = json('brands.json')
    const keyOf = new Map(Object.entries(data.items).map(([key, entry]) => [entry, key]))
    const systemic = (route: string) => route === 'oral' || route === 'injection'
    const wrong = new Set<string>()
    const seen = new Set<string>()
    for (const row of brands.brands as [string, number, number][]) {
      const form: string = brands.forms[row[2]]
      for (const [ingredient] of brands.compositions[row[1]] as [number][]) {
        const id: string = brands.ingredients[ingredient]
        if (seen.has(`${id}|${form}`)) continue
        seen.add(`${id}|${form}`)
        const found = entryFor(data, id, form)
        if (typeof found === 'string') continue
        const [base, at] = keyOf.get(found.entry)!.split('@')
        expect(base).toBe(id)
        const route = at ?? found.entry.route
        const about = route === undefined ? 'systemic' : route
        const group = routeGroup(form)
        const own = about === group || (systemic(group) && (about === 'systemic' || systemic(about)))
        // a kit or an unnamed form of an insulin
        const insulin = about === 'injection' && (form === 'kit' || form === 'other')
        const labelled =
          found.borrowed === 'systemic'
            ? !systemic(group) && (about === 'systemic' || systemic(about))
            : found.borrowed === about && (group === 'eye' || group === 'ear')
        if (found.borrowed ? !labelled : !own && !insulin) wrong.add(`${id} ${form} <- ${about}`)
      }
    }
    expect([...wrong]).toEqual([])
    expect(seen.size).toBeGreaterThan(2000)
  })
})
