// Typed text -> the herb, formulation or product it names, and how firmly.
import { distance } from 'fastest-levenshtein'
import { FORM_FITS, keyOf, withoutStrength, words, type AyurvedaIndex, type Entity, type Stripped } from './ayurveda-index'

export type AyurvedaMatch =
  /** a listed name, as typed */
  | { how: 'exact'; entities: Entity[]; typedForm?: string }
  /** a misspelt name */
  | { how: 'close'; entities: Entity[]; typedForm?: string }
  /** a listed product or formulation with words it does not have ("Liv 52 Forte") */
  | { how: 'variant'; entity: Entity; words: string[] }
  /** herbs or a formulation inside a product name the data does not have */
  | { how: 'part'; entities: Entity[]; maker: boolean }

/** Spelling differences that are usual in romanised Indian names, and in Hindi. */
export const loose = (key: string) =>
  key
    .replace(/ph/g, 'f').replace(/w/g, 'v').replace(/sh/g, 's').replace(/th/g, 't').replace(/aa/g, 'a')
    .replace(/ee/g, 'i').replace(/oo/g, 'u').replace(/([a-z])\1/g, '$1')
    .replace(/\u094D/g, '').replace(/\u0940/g, '\u093F').replace(/\u0942/g, '\u0941')

const digits = (s: string) => s.replace(/\D/g, '')
const allowedEdits = (length: number) => (length < 5 ? 0 : length < 9 ? 1 : 2)

/** Entities whose names are within a typo or two, closest first. Numbers must agree: "Liv 53" is not "Liv 52". */
export function closeEntities(index: AyurvedaIndex, key: string): Entity[] {
  const typed = loose(key)
  let best = Infinity
  const out: Entity[] = []
  for (const n of index.names) {
    const other = loose(n.key)
    const max = allowedEdits(Math.max(typed.length, other.length))
    if (Math.abs(other.length - typed.length) > max || digits(other) !== digits(typed)) continue
    const d = distance(typed, other)
    if (d > max || d > best) continue
    if (d < best) out.length = 0
    best = d
    if (!out.includes(n.entity)) out.push(n.entity)
  }
  return out
}

/** Of several products under one name, those of the form typed; all of them when the form does not settle it. */
function ofForm(entities: Entity[], form: string | undefined): Entity[] {
  if (!form || !entities.every((e) => e.kind === 'ayurvedic_product')) return entities
  const same = entities.filter((e) => e.form === form)
  if (same.length) return same
  const fitting = entities.filter((e) => FORM_FITS[form]?.test(e.form ?? ''))
  return fitting.length ? fitting : entities
}

/** Listed name, with dosage and plain form words ignored if the name does not include them. */
function lookUp(index: AyurvedaIndex, list: string[]): { entities: Entity[]; typedForm?: string } | null {
  const whole = index.byKey.get(keyOf(list))
  const bare: Stripped = index.strip(list)
  const entities = whole ?? index.byKey.get(keyOf(bare.words))
  if (entities) return { entities: ofForm(entities, bare.form), typedForm: bare.form }
  // "Ashwagandha 500": a bare number after a herb or recipe is its strength.
  const unnumbered = bare.words.filter((w) => !/^\d+$/.test(w))
  if (unnumbered.length && unnumbered.length < bare.words.length) {
    const found = index.byKey.get(keyOf(unnumbered))?.filter((e) => e.kind !== 'ayurvedic_product')
    if (found?.length) return { entities: found, typedForm: bare.form }
  }
  return null
}

/** Longest listed names found inside the words, left to right, and the words left over. */
function namesWithin(index: AyurvedaIndex, list: string[]) {
  const found: { entity: Entity; at: number }[] = []
  const rest: string[] = []
  for (let i = 0; i < list.length; ) {
    let end = list.length
    let hit: Entity[] | undefined
    for (; end > i; end--) if ((hit = index.byKey.get(keyOf(list.slice(i, end))))) break
    if (hit) {
      found.push({ entity: hit[0], at: i })
      i = end
    } else rest.push(list[i++])
  }
  return { found, rest }
}

function withoutMaker(index: AyurvedaIndex, list: string[]): string[] | null {
  for (const maker of index.makers) {
    for (let i = 0; i + maker.length <= list.length; i++) {
      if (maker.every((w, k) => list[i + k] === w)) return [...list.slice(0, i), ...list.slice(i + maker.length)]
    }
  }
  return null
}

export function matchAyurveda(index: AyurvedaIndex, raw: string): AyurvedaMatch | null {
  const list = words(withoutStrength(raw))
  if (!list.length) return null
  const exact = lookUp(index, list)
  if (exact) return { how: 'exact', ...exact }

  const bare = index.strip(list)
  const close = closeEntities(index, keyOf(bare.words))
  if (close.length) return { how: 'close', entities: ofForm(close, bare.form), typedForm: bare.form }

  const unmade = withoutMaker(index, bare.words)
  const { found, rest } = namesWithin(index, unmade ?? bare.words)
  const first = found[0]
  if (first && first.at === 0 && first.entity.kind !== 'herb' && first.entity.kind !== 'ambiguous' && rest.length) {
    return { how: 'variant', entity: first.entity, words: rest }
  }
  if (found.length) return { how: 'part', entities: found.map((f) => f.entity), maker: unmade !== null }
  if (unmade?.length) {
    const near = closeEntities(index, keyOf(unmade))
    if (near.length) return { how: 'part', entities: near.slice(0, 1), maker: true }
  }
  return null
}
