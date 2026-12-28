import { distance } from 'fastest-levenshtein'
import type { IngredientsData } from '../../shared/data'
import type { IdentifiedItem, Ingredient, Note } from '../../shared/types'
import { DEVANAGARI, soundKey } from './devanagari'
import { canonicalize, normaliseText } from './normalize'
import { note } from './notes'
import { parseName, type ParsedName } from './parse'

const FORM_BY_HINT: Record<string, string> = {
  tablet: 'tablet', capsule: 'capsule', liquid: 'syrup', drops: 'oral_drops',
  injection: 'injection', topical: 'cream', inhaler: 'inhaler', inhalation_capsule: 'inhalation_capsule', respules: 'respules',
}

export interface GenericMatcher {
  /** Canonical ingredient id for any spelling ("Acetaminophen" -> "paracetamol"); null if unknown. */
  canonicalId(name: string): string | null
  ingredientName(id: string): string | undefined
  /** True when the whole text is exactly the name of an ingredient. */
  isExactName(text: string): boolean
  /** The id whose name a Hindi spelling sounds like, when only one does. */
  soundsLike(text: string): string | null
  /** "Paracetamol 500", "Cetirizine + Paracetamol"; null unless every part is a known ingredient. */
  match(raw: string, q: ParsedName): IdentifiedItem | null
}

export function createGenericMatcher(data: IngredientsData): GenericMatcher {
  const tables = {
    aliases: data.aliases,
    saltWords: new Set(data.normalise.salt_words),
    inorganicBases: new Set(data.normalise.inorganic_bases),
  }
  // Keyed by compact form, for fuzzy generic names ("paracetmol").
  const aliasCompact = new Map<string, string>()
  for (const [alias, id] of Object.entries(data.aliases)) aliasCompact.set(alias.replace(/[^a-z0-9]/g, ''), id)

  const canonicalId = (name: string): string | null => {
    const id = canonicalize(name, tables)
    return id && data.ingredients[id] ? id : null
  }

  // Sound key -> id, or null where two ingredients share it.
  const bySound = new Map<string, string | null>()
  const written = [...Object.entries(data.aliases), ...Object.entries(data.ingredients).map(([id, i]) => [i.name, id])]
  for (const [text, id] of written) {
    if (!data.ingredients[id]) continue
    const key = soundKey(text.toLowerCase().replace(/[^a-z0-9]/g, ''))
    if (!bySound.has(key)) bySound.set(key, id)
    else if (bySound.get(key) !== id) bySound.set(key, null)
  }
  const soundsLike = (text: string): string | null => {
    const key = soundKey(text.replace(/[^a-z0-9]/g, ''))
    // Short keys match too much.
    return key.length >= 4 ? (bySound.get(key) ?? null) : null
  }

  /** Exact alias first, then (for Hindi input) the same sound, then a close spelling. Below 1 means "ask". */
  function find(text: string, hindi: boolean): { id: string; score: number } | null {
    const id = canonicalId(text)
    if (id) return { id, score: 1 }
    const sounded = hindi ? soundsLike(text) : null
    if (sounded) return { id: sounded, score: 0.9 }
    const compact = normaliseText(text).replace(/[^a-z0-9]/g, '')
    if (compact.length < 5) return null
    let best: { id: string; score: number } | null = null
    for (const [alias, aliasId] of aliasCompact) {
      if (Math.abs(alias.length - compact.length) > 2) continue
      const score = 1 - distance(alias, compact) / Math.max(alias.length, compact.length)
      if (score >= 0.85 && (!best || score > best.score)) best = { id: aliasId, score }
    }
    return best
  }

  function match(raw: string, q: ParsedName): IdentifiedItem | null {
    const ingredients: Ingredient[] = []
    const names: string[] = []
    let inexact = false
    for (const part of raw.split(/\s*\+\s*/).filter(Boolean)) {
      const p = parseName(part)
      if (!p.tokens.length) return null
      const hit = find(p.tokens.join(' '), DEVANAGARI.test(part))
      if (!hit) return null
      inexact ||= hit.score < 1
      const mg = p.numbers[0]
      ingredients.push(mg !== undefined ? { id: hit.id, mg } : { id: hit.id, mg: 0, strength_unknown: true })
      names.push(data.ingredients[hit.id]?.name ?? hit.id)
    }
    if (!ingredients.length) return null

    const name = names.join(' + ')
    const form = q.formHint ? FORM_BY_HINT[q.formHint] : undefined
    const strengthMissing = ingredients.some((i) => i.strength_unknown)
    const notes: Note[] = []
    if (inexact) notes.push(note('read_as', { raw, name }))
    if (strengthMissing) notes.push(note('generic_strength_missing'))
    return {
      raw, kind: 'generic', name, ...(form ? { form } : {}), ingredients, herbs: [],
      // A missing strength is shown as missing, not asked about; a % or IU that was typed but not read is.
      status: inexact || q.other.length ? 'confirm' : 'sure',
      composition_complete: true, notes, candidates: [],
    }
  }

  return {
    canonicalId,
    ingredientName: (id) => data.ingredients[id]?.name,
    isExactName: (text) => canonicalId(text) !== null,
    soundsLike,
    match,
  }
}
