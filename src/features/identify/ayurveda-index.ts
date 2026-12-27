// Names of herbs, formulations and products, compared as written (Latin or Devanagari), not transliterated.
import type { AyurvedaData } from '../../shared/data'
import type { ItemKind } from '../../shared/types'

export interface Entity {
  id: string
  kind: ItemKind | 'ambiguous'
  /** English display name */
  name: string
  herbs: string[]
  complete: boolean
  form?: string
  maker?: string
  /** botanical names or herb ids, for an ambiguous name */
  plants?: string[]
}

/** Lowercase words without nukta or punctuation; chandrabindu is written as anusvara. */
export function words(text: string): string[] {
  return text
    .toLowerCase().normalize('NFD').replace(/\u093C/g, '').replace(/\u0901/g, '\u0902').normalize('NFC')
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter(Boolean)
}

export const keyOf = (list: string[]) => list.join('')

const STRENGTH =
  /\d+(?:\.\d+)?\s*(?:mg|mcg|gm|g|ml|iu|%|एमजी|मिलीग्राम|ग्राम|एमएल)(?![\p{L}\p{M}])/giu
export const withoutStrength = (text: string) => text.replace(STRENGTH, ' ')

/** Forms that do not change which herb or recipe is meant. Others ("ghrita", "bhasma") make a different preparation. */
const PLAIN_FORMS = ['churna', 'vati', 'ghanvati', 'satva', 'ark', 'kwath', 'kadha']
const DOSAGE_WORDS: Record<string, string> = {
  tablet: 'tablet', tablets: 'tablet', tab: 'tablet', गोली: 'tablet', टैबलेट: 'tablet',
  capsule: 'capsule', capsules: 'capsule', cap: 'capsule', caplet: 'caplet', कैप्सूल: 'capsule',
  syrup: 'syrup', syp: 'syrup', सिरप: 'syrup', powder: 'powder', पाउडर: 'powder',
}

/** Which typed dosage words fit a product's form. */
export const FORM_FITS: Record<string, RegExp> = {
  tablet: /tablet|caplet/, capsule: /capsule|caplet/, caplet: /caplet|tablet/, syrup: /syrup/,
}

export interface Stripped {
  words: string[]
  /** "tablet", "capsule", "syrup" or "powder" when written */
  form?: string
}

export interface AyurvedaIndex {
  /** key -> entities carrying that name */
  byKey: Map<string, Entity[]>
  byId: Map<string, Entity>
  /** every name with the words it is made of */
  names: { key: string; words: string[]; entity: Entity; primary: boolean }[]
  makers: string[][]
  /** Drops dosage words and plain form words, keeping at least one word. */
  strip(list: string[]): Stripped
  /** True when an Ayurvedic form word ("churna", "arishta") stands beside other words. */
  hasFormWord(list: string[]): boolean
}

const OTHER_MAKERS = [
  'organic india', 'baidyanath', 'zandu', 'divya', 'hamdard', 'charak', 'kerala ayurveda', 'sri sri tattva', 'sri sri',
  'aimil', 'vasu', 'kapiva', 'himalayan organics', 'dhootapapeshwar', 'unjha', 'पतंजलि', 'डाबर', 'हिमालया', 'हिमालय',
  'बैद्यनाथ', 'झंडू', 'दिव्य',
]

/** Removes each run of words equal to `phrase`, but never everything. */
function remove(list: string[], phrase: string[]): string[] {
  const out: string[] = []
  for (let i = 0; i < list.length; i++) {
    if (phrase.every((w, k) => list[i + k] === w)) i += phrase.length - 1
    else out.push(list[i])
  }
  return out.length ? out : list
}

export function buildAyurvedaIndex(data: AyurvedaData): AyurvedaIndex {
  const herbsOf = (list: { herb: string | null }[]) => [...new Set(list.flatMap((i) => (i.herb ? [i.herb] : [])))]
  const index: AyurvedaIndex = { byKey: new Map(), byId: new Map(), names: [], makers: [], strip, hasFormWord }

  function add(entity: Entity, names: string[]) {
    // An ambiguous name shares ids with herbs ("shankhpushpi"), so it is found by name only.
    if (entity.kind !== 'ambiguous') index.byId.set(entity.id, entity)
    names.forEach((name, i) => {
      const list = words(name)
      const key = keyOf(list)
      if (!key) return
      const found = index.byKey.get(key)
      if (!found) index.byKey.set(key, [entity])
      else if (!found.includes(entity)) found.push(entity)
      else return
      index.names.push({ key, words: list, entity, primary: i === 0 })
    })
  }

  /** The name as given, and without its explanation in brackets. */
  const forms = (name: string) => [name.replace(/\s*\(.*\)\s*/, ' '), name]

  for (const [id, h] of Object.entries(data.herbs)) {
    add({ id, kind: 'herb', name: h.name.en, herbs: [id], complete: true }, [...forms(h.name.en), ...h.aliases, ...forms(h.name.hi)])
  }
  for (const [id, f] of Object.entries(data.formulations)) {
    add({ id, kind: 'formulation', name: f.name.en, herbs: herbsOf(f.ingredients), complete: f.complete },
      [...forms(f.name.en), ...f.aliases, ...forms(f.name.hi)])
  }
  const makers = new Set(OTHER_MAKERS)
  for (const [id, p] of Object.entries(data.products)) {
    makers.add(p.maker.toLowerCase())
    const recipe = p.formulation ? data.formulations[p.formulation]?.ingredients ?? [] : []
    const entity: Entity = {
      id, kind: 'ayurvedic_product', name: p.name, herbs: herbsOf([...p.ingredients, ...recipe]),
      complete: p.complete, form: p.form, maker: p.maker,
    }
    const names = [p.name, p.name.replace(/\s+(tablet|capsule|syrup|caplet)$/i, ''), ...p.aliases]
    const maker = p.maker.toLowerCase()
    const prefixed = p.aliases.filter((a) => !a.toLowerCase().startsWith(maker)).map((a) => `${maker} ${a}`)
    add(entity, [...names, ...prefixed])
  }
  for (const [id, a] of Object.entries(data.ambiguous)) {
    add({ id, kind: 'ambiguous', name: a.name.en, herbs: [], complete: false, plants: a.candidates },
      [...forms(a.name.en), ...a.aliases, ...forms(a.name.hi)])
  }
  index.makers = [...makers].map(words).sort((a, b) => b.length - a.length)

  const plain = PLAIN_FORMS.flatMap((f) => data.form_words[f] ?? []).map(words)
  plain.sort((a, b) => b.length - a.length)
  const formWords = new Set(Object.values(data.form_words).flat().map((w) => keyOf(words(w))))

  function strip(list: string[]): Stripped {
    let form: string | undefined
    let out = list.filter((w) => {
      if (!DOSAGE_WORDS[w]) return true
      form = DOSAGE_WORDS[w]
      return false
    })
    if (!out.length) out = list
    for (const phrase of plain) out = remove(out, phrase)
    return { words: out, form }
  }

  function hasFormWord(list: string[]): boolean {
    return list.length > 1 && list.some((w, i) => formWords.has(w) || formWords.has(w + (list[i + 1] ?? '')))
  }

  // Products whose names differ only in the dosage form ("... Caplet", "... Tablet") all answer to the shared name.
  const sharing = new Map<string, Set<Entity>>()
  for (const n of index.names) {
    if (n.entity.kind !== 'ayurvedic_product') continue
    const key = keyOf(strip(n.words).words)
    sharing.set(key, (sharing.get(key) ?? new Set()).add(n.entity))
  }
  for (const [key, products] of sharing) {
    const found = index.byKey.get(key) ?? []
    if (products.size < 2 || found.some((e) => e.kind !== 'ayurvedic_product')) continue
    const missing = [...products].filter((e) => !found.includes(e))
    index.byKey.set(key, [...found, ...missing])
    for (const entity of missing) index.names.push({ key, words: [key], entity, primary: false })
  }

  return index
}
