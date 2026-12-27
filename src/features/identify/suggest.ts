// Autocomplete over brand names and generic ingredient names.
import { distance } from 'fastest-levenshtein'
import type { BrandRecord, IngredientsData } from '../../shared/data'
import type { Ingredient, ItemKind } from '../../shared/types'
import { DEVANAGARI, foldSpelling, soundKey, transliterateDevanagari } from './devanagari'
import { LIQUID_FORMS, SOLID_FORMS } from './forms'

export interface Suggestion {
  name: string
  kind: ItemKind
  form?: string
  ingredients: Ingredient[]
  ayurveda_id?: string
  herbs?: string[]
}

interface Entry {
  key: string
  suggestion: Suggestion
}

/** Folding for Hindi queries, where ज and ज़ are often typed for each other. */
const hindiFold = (s: string) => foldSpelling(s).replace(/z/g, 'j')
const compact = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')

/** An ingredient in at least this many brands is common enough to list before any brand. */
const COMMON_INGREDIENT = 100
/** Between brands of tier 2 (group 4) and the long tail (group 5). */
const RARE_INGREDIENT_GROUP = 4.5

/**
 * One list, best first: common ingredients, brands by popularity (tier 0 or hand-checked, then 1 and 2), rare
 * ingredients, then the long tail of brands. A name appears once per kind.
 */
function buildEntries(brands: BrandRecord[], data: IngredientsData): Entry[] {
  const uses = new Map<string, number>()
  for (const b of brands) for (const i of b.ingredients) uses.set(i.id, (uses.get(i.id) ?? 0) + 1)

  const ranked: { entry: Entry; group: number; order: number[] }[] = []
  const written: [string, string][] = [
    ...Object.entries(data.ingredients).map(([id, info]): [string, string] => [info.name, id]),
    ...Object.entries(data.aliases),
  ]
  for (const [text, id] of written) {
    const info = data.ingredients[id]
    if (!info) continue
    const count = uses.get(id) ?? 0
    const key = compact(text)
    ranked.push({
      entry: { key, suggestion: { name: info.name, kind: 'generic', ingredients: [{ id, mg: 0, strength_unknown: true }] } },
      group: count >= COMMON_INGREDIENT ? 0 : RARE_INGREDIENT_GROUP,
      order: [-count, key.length],
    })
  }

  const formRank = (f: string) => (SOLID_FORMS.has(f) ? 0 : LIQUID_FORMS.has(f) ? 1 : 2)
  const brandGroup = (r: BrandRecord) => {
    const tier = r.curated ? 0 : r.tier + (r.discontinued ? 2 : 0)
    return tier === 0 ? 1 : tier === 1 ? 2 : 2 + tier
  }
  const ordered = brands
    .map((rec) => ({ rec, group: brandGroup(rec), order: [Number(!rec.curated), Number(rec.discontinued), formRank(rec.form), rec.index] }))
    .sort(compareRank)
  const seen = new Set<string>()
  for (const { rec, group, order } of ordered) {
    const lower = rec.display.toLowerCase()
    if (seen.has(lower)) continue
    seen.add(lower)
    const suggestion: Suggestion = { name: rec.display, kind: 'brand', form: rec.form, ingredients: rec.ingredients }
    ranked.push({ entry: { key: compact(rec.display), suggestion }, group, order })
  }
  return ranked.sort(compareRank).map((r) => r.entry)
}

function compareRank(a: { group: number; order: number[] }, b: { group: number; order: number[] }): number {
  if (a.group !== b.group) return a.group - b.group
  for (let i = 0; i < a.order.length; i++) if (a.order[i] !== b.order[i]) return a.order[i] - b.order[i]
  return 0
}

export function createSuggester(brands: BrandRecord[], data: IngredientsData, soundsLikeBrands?: (query: string) => BrandRecord[]) {
  const entries = buildEntries(brands, data)
  // Built up front so that the first Hindi keystroke is as quick as the rest.
  const folded = entries.map((e) => hindiFold(e.key))
  const sounds = new Map<string, number>()
  const brandEntry = new Map<string, number>()
  entries.forEach((e, i) => {
    if (e.suggestion.kind === 'brand') brandEntry.set(e.suggestion.name.toLowerCase(), i)
    const key = soundKey(e.key)
    if (e.suggestion.kind === 'generic' && !sounds.has(key)) sounds.set(key, i)
  })

  return function suggest(query: string, limit = 8): Suggestion[] {
    const hindi = DEVANAGARI.test(query)
    let q = compact(transliterateDevanagari(query))
    const sound = hindi ? soundKey(q) : ''
    if (hindi) q = hindiFold(q)
    if (!q) return []
    const keyAt = (i: number) => (hindi ? folded[i] : entries[i].key)

    const seen = new Set<string>()
    const out: Suggestion[] = []
    const add = (i: number) => {
      const s = entries[i].suggestion
      const key = s.name.toLowerCase()
      if (seen.has(key)) return
      seen.add(key)
      out.push({ ...s, ingredients: s.ingredients.map((x) => ({ ...x })) })
    }

    // A name typed in full comes first, then a Hindi spelling of an ingredient, then names that start as typed.
    for (let i = 0; i < entries.length && out.length < limit; i++) if (keyAt(i) === q) add(i)
    const sounded = sound.length >= 4 ? sounds.get(sound) : undefined
    if (sounded !== undefined && out.length < limit) add(sounded)

    // Brands that sound like a Hindi query. A short single word may still be half typed, so then they go last.
    const alike = hindi ? (soundsLikeBrands?.(query) ?? []).map((r) => brandEntry.get(r.display.toLowerCase())!) : []
    const whole = sound.length >= 3 || /\s/.test(query.trim())
    const addAlike = () => {
      for (const i of alike) if (out.length < limit) add(i)
    }
    if (whole) addAlike()

    // Ingredients are held to half the list so that brands stay visible.
    const extraGenerics: number[] = []
    let generics = out.filter((x) => x.kind === 'generic').length
    for (let i = 0; i < entries.length && out.length < limit; i++) {
      if (!keyAt(i).startsWith(q)) continue
      if (entries[i].suggestion.kind !== 'generic') add(i)
      else if (generics < Math.ceil(limit / 2)) {
        const before = out.length
        add(i)
        generics += out.length - before
      } else extraGenerics.push(i)
    }
    for (const i of extraGenerics) if (out.length < limit) add(i)
    if (!whole) addAlike()
    if (out.length >= limit || q.length < 3) return out

    // Close spellings of the start of a name.
    const maxEdits = out.length || q.length < 6 ? 1 : 2 // looser only when nothing matched as typed
    const near: number[][] = [[], []]
    for (let i = 0; i < entries.length && near[0].length < limit; i++) {
      const key = keyAt(i)
      // Typos rarely change both of the first two letters; skipping those keeps each keystroke fast.
      if (key[0] !== q[0] && key[1] !== q[1]) continue
      if (key.length < q.length - maxEdits || key.startsWith(q)) continue
      let d = distance(q, key.slice(0, q.length))
      if (d > 1) d = Math.min(d, distance(q, key.slice(0, q.length - 1)), distance(q, key.slice(0, q.length + 1)))
      if (d <= maxEdits) near[d - 1].push(i)
    }
    for (const i of near.flat()) if (out.length < limit) add(i)
    return out
  }
}
