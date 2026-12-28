// Typed text -> one IdentifiedItem. Deterministic and offline.
import type { BrandRecord, IngredientsData } from '../../shared/data'
import type { IdentifiedItem, Ingredient, Note } from '../../shared/types'
import { buildBrandIndex, familyOf, sameCompositionAs, startsWithWords, type BrandIndex, type Variant } from './brand-index'
import { DEVANAGARI } from './devanagari'
import { createFamilyFinder, familyKey } from './family'
import { LIQUID_FORMS, SOLID_FORMS } from './forms'
import { createGenericMatcher, type GenericMatcher } from './generic'
import { createSoundMatcher, isClearBest, soundsAsClose, type SoundMatch } from './hindi'
import { note } from './notes'
import { MAKERS } from './makers'
import { HINT_FORMS, parseName, shorthand, type ParsedName } from './parse'
import { differentIngredients, preferTypedStrength, scoreBrands, signature, strengthFit, unlistedReason, type Scored } from './scoring'

/** Below this no brand is named at all; only candidates are returned. */
const UNKNOWN_BELOW = 0.6
/** A look-alike with different ingredients scoring within this margin makes the match ambiguous. */
const LOOK_ALIKE_MARGIN = 0.05
/** Names less alike than this are not worth offering: a poor suggestion invites a wrong tap. */
const CANDIDATE_SIMILARITY = 0.7

const copyIngredients = (rec: BrandRecord) => rec.ingredients.map((i) => ({ ...i }))
/** Forms a person may not have meant when they named no form: the user is shown which it is. */
const NEEDS_A_WORD = new Set([...LIQUID_FORMS, 'injection', 'inhaler', 'respules'])
/** Insulins and GLP-1 medicines are what people inject themselves, so naming one says it is an injection. */
const SELF_INJECTED = /insulin|human_premix|glutide|exenatide|lixisenatide|tirzepatide/

/** Names asked about when typed alone, see askWhichOne. */
const SEVERAL_FORMS = new Set(['zincovit', 'dexorange', 'obeda', 'methycobal', 'nurokindplus'])

const formGroup = (form: string) => (SOLID_FORMS.has(form) ? 'solid' : LIQUID_FORMS.has(form) ? 'liquid' : form)

/** Most common first: hand-checked, then popularity tier, on sale before discontinued, then source order. */
const byCommonness = (a: Scored, b: Scored) =>
  Number(!a.v.rec.curated) - Number(!b.v.rec.curated) || a.v.rec.tier - b.v.rec.tier ||
  Number(a.v.rec.discontinued) - Number(b.v.rec.discontinued) || a.v.rec.index - b.v.rec.index
const names = (list: Scored[]) => [...new Set(list.map((s) => s.v.rec.display))].slice(0, 3).join('; ')

const ingredientIds = (rec: BrandRecord) => rec.ingredients.map((i) => i.id).sort().join('|')
/** Composition including the strengths that are not in mg, so that 0.05% and 0.1% creams differ. */
const strengthKey = (v: Variant) => `${signature(v.rec.ingredients)}/${[...new Set(v.other)].sort().join()}`

/**
 * The products sharing the typed words that are not the one shown: the same ingredients in another strength, and other
 * mixes. Another strength in another form only (a syrup beside a tablet) is not a question.
 */
function familyDifferences(index: BrandIndex, q: ParsedName, best: Scored): { strengths: Scored[]; mixes: Scored[] } {
  // What was typed, when the shown name begins with it; otherwise the name it was read as, and also the typed words
  // when they spell that name with the spaces elsewhere ("Qrab" read as "Q Rab" still has the Qrab products).
  const asTyped = startsWithWords(best.v.line, q.tokens)
  const family = familyOf(index, asTyped ? q.tokens : best.v.line.tokens)
  if (!asTyped && best.name === 1) family.push(...familyOf(index, q.tokens))
  const shown = best.v.rec
  const strengths: Scored[] = []
  const mixes: Scored[] = []
  for (const v of family) {
    if (v.rec.discontinued || (q.formHint && !HINT_FORMS[q.formHint]?.has(v.rec.form))) continue
    const entry: Scored = { v, name: 0.9, score: 0.9, strength: 'none' }
    // A shorter, cut-off list counts as a mix here: "Diclogesic-SP" is not the two-ingredient "Diclogesic".
    if (ingredientIds(v.rec) !== ingredientIds(shown)) mixes.push(entry)
    else if (formGroup(v.rec.form) === formGroup(shown.form) && strengthKey(v) !== strengthKey(best.v)) strengths.push(entry)
  }
  return { strengths: strengths.sort(byCommonness), mixes: mixes.sort(byCommonness) }
}

/** One of each strength first, so that a short list of choices shows as many strengths as it can. */
function strengthsFirst(list: Scored[]): Scored[] {
  const seen = new Set<string>()
  const firsts = list.filter((s) => !seen.has(strengthKey(s.v)) && !!seen.add(strengthKey(s.v)))
  return [...firsts, ...list.filter((s) => !firsts.includes(s))]
}

function candidatesOf(list: Scored[], limit = 3): IdentifiedItem['candidates'] {
  const seen = new Set<string>()
  const out: IdentifiedItem['candidates'] = []
  for (const { v, name } of list) {
    if (name < CANDIDATE_SIMILARITY) continue
    const key = `${v.rec.display}|${v.rec.form}|${signature(v.rec.ingredients)}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push({ name: v.rec.display, form: v.rec.form, kind: 'brand', ingredients: copyIngredients(v.rec) })
    if (out.length >= limit) break
  }
  return out
}

function unknownItem(raw: string, scored: Scored[]): IdentifiedItem {
  return {
    raw, kind: 'unknown', name: null, ingredients: [], herbs: [], status: 'unknown', composition_complete: false,
    notes: [note('not_identified')], candidates: candidatesOf(scored),
  }
}

/** The closest names are probably other products: offer them, but put none forward as the answer. */
function maybeMissingItem(raw: string, scored: Scored[]): IdentifiedItem {
  const item = unknownItem(raw, scored)
  const nearest = item.candidates[0]
  return nearest ? { ...item, notes: [note('read_as_maybe_missing', { raw, name: nearest.name })] } : item
}

/** What is worth saying about a product however it was arrived at. */
function productNotes(index: BrandIndex, rec: BrandRecord): Note[] {
  const notes: Note[] = []
  if (!rec.complete) notes.push(note('incomplete_composition'))
  if (rec.discontinued) {
    const alternatives = sameCompositionAs(index, rec, 3).join(', ')
    notes.push(note('discontinued', alternatives ? { alternatives } : undefined))
  }
  return notes
}

/** Choose among the scored products and record why the user might need to check the choice. */
function brandItem(index: BrandIndex, raw: string, q: ParsedName, scored: Scored[], bySound = false): IdentifiedItem {
  let best = scored[0]
  const notes: Note[] = []
  let mustConfirm = false

  // Strength not written: prefer the base product, else take the most common strength (and ask).
  let otherStrengths: Scored[] = []
  let otherMixes: Scored[] = []
  const noStrength = q.numbers.length === 0 && q.other.length === 0
  if (noStrength) {
    const siblings = scored.filter(
      (s) => s.v.line === best.v.line && s.score >= best.score - 1e-9 &&
        formGroup(s.v.rec.form) === formGroup(best.v.rec.form) && !s.v.rec.discontinued,
    )
    const others = () => siblings.filter((x) => signature(x.v.rec.ingredients) !== signature(best.v.rec.ingredients))
    if (others().length && !best.v.base) best = [...siblings].sort(byCommonness)[0]
    otherStrengths = others().sort(byCommonness)
    // A product's full name says which one is meant. Anything less may be any of its family.
    const fullName = best.v.namesBase && best.v.line.tokens.length === q.tokens.length
    if (!fullName) {
      const family = familyDifferences(index, q, best)
      const inLine = new Set(otherStrengths.map((s) => s.v))
      otherStrengths = strengthsFirst([...otherStrengths, ...family.strengths.filter((s) => !inLine.has(s.v))])
      otherMixes = family.mixes.filter((s) => !inLine.has(s.v))
      if (otherStrengths.length || otherMixes.length) mustConfirm = true
    }
    if (otherStrengths.length) {
      if (!fullName) notes.push(note('strength_assumed', { name: best.v.rec.display }))
      notes.push(note('strength_variants', { names: names(otherStrengths) }))
    }
  } else if (best.strength === 'mismatch' || best.strength === 'partial' || q.other.some((x) => !best.v.other.includes(x))) {
    const strength = [...q.numbers, ...q.other].join('/')
    notes.push(note('strength_not_found', { name: best.v.rec.display.split(' ')[0], strength }))
    mustConfirm = true
  }
  if (q.formHint && !HINT_FORMS[q.formHint]?.has(best.v.rec.form)) {
    // e.g. "Volini gel" when only Volini tablets are known: never accept a tablet silently.
    notes.push(note('form_not_found', { form: q.formHint, name: best.v.rec.display, matched_form: best.v.rec.form }))
    mustConfirm = true
  }

  const rivals = scored.filter(
    (s) => s.v.line !== best.v.line && s.score >= best.score - LOOK_ALIKE_MARGIN && differentIngredients(s.v.rec, best.v.rec),
  )
  // Only a name typed exactly is taken without asking: a one-letter difference is often another medicine.
  const exact = best.name === 1
  if (!exact) mustConfirm = true
  const unlisted = exact || bySound ? null : unlistedReason(q, best.v.line)
  if (rivals.length || otherMixes.length) {
    mustConfirm = true
    notes.push(note('look_alike', { names: names([best, ...otherMixes, ...rivals]) }))
  }
  if (!exact) {
    const read = { raw, name: best.v.rec.display }
    notes.unshift(
      !unlisted ? note('read_as', read)
        : unlisted.code === 'read_as_unlisted_word' ? note(unlisted.code, { ...read, words: unlisted.words })
        : note('read_as', read),
    )
  }

  // Other strengths of the same brand come first, then its other mixes, then look-alikes of other names.
  const first: Scored[] = []
  const listed = new Set([best.v])
  for (const s of [...otherStrengths, ...otherMixes, ...rivals, ...scored]) {
    if (listed.has(s.v)) continue
    listed.add(s.v)
    first.push(s)
  }
  const candidates = mustConfirm || notes.length
    ? candidatesOf(first, otherStrengths.length || otherMixes.length ? 5 : 3)
    : []

  const rec = best.v.rec
  notes.push(...productNotes(index, rec))

  return {
    raw, kind: 'brand', name: rec.display, form: rec.form, ingredients: copyIngredients(rec), herbs: [],
    status: mustConfirm ? 'confirm' : 'sure',
    composition_complete: rec.complete, notes, candidates,
  }
}

/** A Hindi spelling found by its consonants: confirm a clear best, otherwise only offer the names. */
function soundItem(index: BrandIndex, raw: string, q: ParsedName, matches: SoundMatch[], clear = isClearBest(matches)): IdentifiedItem {
  // Found by sound or by family, so spelling similarity does not apply to these.
  const asScored = (v: Variant, score: number): Scored => ({ v, name: 0.9, score, strength: strengthFit(q, v) })
  if (!clear) {
    const list = matches.map((m) => asScored(m.variant, 0.9))
    return { ...unknownItem(raw, []), notes: [note('look_alike', { names: names(list) })], candidates: candidatesOf(list, 5) }
  }
  const [top, ...rest] = matches
  // The other names score far enough below not to count as look-alikes again.
  const scored = [
    ...top.line.variants.map((v) => asScored(v, 0.9)),
    ...rest.map((m) => asScored(m.variant, 0.7)),
  ]
  scored.sort((a, b) => Number(b.v === top.variant) - Number(a.v === top.variant))
  const item = brandItem(index, raw, q, scored, true)
  // Another name that sounds the same must be on offer, even when the brand's own strengths fill the list.
  const runnerUp = rest.find((m) => m.line !== top.line && soundsAsClose(m, top))
  if (!runnerUp || item.candidates.some((c) => c.name === runnerUp.variant.rec.display)) return item
  const [offer] = candidatesOf([asScored(runnerUp.variant, 0.7)])
  return { ...item, candidates: [...item.candidates.slice(0, 4), offer] }
}

export interface MedicineMatcher {
  identify(raw: string): IdentifiedItem
  /** For Devanagari input: the products whose names sound like what was typed. */
  soundsLikeBrands(query: string): BrandRecord[]
  /** True when the text is, as typed, a listed brand or ingredient name. */
  isListedName(raw: string): boolean
  /** The product a candidate or suggestion stands for, when it is still in the index. */
  findProduct(name: string, form: string | undefined, ingredients: Ingredient[]): IdentifiedItem | null
  generic: GenericMatcher
}

export function createMedicineMatcher(brands: BrandRecord[], ingredients: IngredientsData): MedicineMatcher {
  const index = buildBrandIndex(brands)
  const generic = createGenericMatcher(ingredients)
  const sounds = createSoundMatcher(index)
  const family = createFamilyFinder(index)

  /**
   * When what was typed sounds like a brand family and the look-alike matching landed elsewhere, the family wins:
   * taken as read if everything that fits is one medicine, otherwise offered for the user to pick.
   */
  function familyFirst(raw: string, item: IdentifiedItem): IdentifiedItem {
    const q = parseName(raw)
    if (DEVANAGARI.test(raw) || item.kind === 'generic' || !q.tokens.length || index.byCompact.has(q.compact)) return item
    const stem = familyKey(q.tokens[0])
    if (item.name && familyKey(parseName(item.name).tokens[0] ?? '') === stem) return item
    const matches = family(q)
    if (!matches.length) return item
    const [top] = matches
    const fitting = matches.filter((m) => m.covers && m.strength === top.strength)
    const clear = top.covers && top.strength !== 'mismatch' &&
      fitting.every((m) => !differentIngredients(m.variant.rec, top.variant.rec))
    return soundItem(index, raw, q, matches, clear)
  }

  function match(raw: string): IdentifiedItem {
    const q = parseName(raw)
    if (!q.compact) return unknownItem(raw, [])

    // Generic names ("Paracetamol 500", "Cetirizine + Paracetamol") resolve to ingredients.
    const name = q.tokens.join(' ')
    if (raw.includes('+') || generic.isExactName(name) || (DEVANAGARI.test(raw) && generic.soundsLike(name))) {
      const item = generic.match(raw, q)
      if (item) return item
    }

    const scored = scoreBrands(index, q)
    // Hindi spellings are matched by their consonants, even when the transliteration happens to spell a listed name.
    if (DEVANAGARI.test(raw)) {
      const matches = sounds.search(q)
      if (matches.length) return soundItem(index, raw, q, matches)
    }
    if (!scored.length || scored[0].score < UNKNOWN_BELOW) return generic.match(raw, q) ?? unknownItem(raw, scored)
    const top = scored[0]
    if (top.name < 1 && unlistedReason(q, top.v.line)?.code === 'read_as_maybe_missing') {
      return generic.match(raw, q) ?? maybeMissingItem(raw, scored)
    }
    return brandItem(index, raw, q, preferTypedStrength(q, scored))
  }

  /**
   * "T Pan 40" is the brand T Pan, or a tablet of Pan 40. Where both exist the user is asked: with the dot the
   * shorthand is put forward, without it the brand, and neither is ever taken as read.
   */
  function eitherReading(raw: string): IdentifiedItem | null {
    const short = shorthand(raw)
    if (!short) return null
    const named = `${short.letter} ${short.rest}`
    if (!index.byCompact.has(parseName(named).compact)) return null
    const brand = match(named)
    const asForm = match(`${short.form} ${short.rest}`)
    if (!asForm.name || !brand.name || asForm.name === brand.name) return null
    if (!short.dotted && !isListedName(asForm.name) && !index.byCompact.has(parseName(`${short.form} ${short.rest}`).compact)) return null
    const [first, second] = short.dotted ? [asForm, brand] : [brand, asForm]
    const other = { name: second.name!, form: second.form, kind: second.kind, ingredients: second.ingredients }
    const rest = first.candidates.filter((c) => c.name !== other.name)
    return {
      ...first,
      raw,
      status: 'confirm',
      notes: [note('look_alike', { names: `${first.name}; ${second.name}` }), ...first.notes.filter((n) => n.code !== 'look_alike')],
      candidates: [other, ...rest].slice(0, 5),
    }
  }

  /** The strengths, in mg, that each mix is sold in as a tablet or capsule. */
  const solidStrengths = new Map<string, Set<number>>()
  for (const rec of brands) {
    if (!SOLID_FORMS.has(rec.form)) continue
    const key = ingredientIds(rec)
    const known = solidStrengths.get(key) ?? new Set<number>()
    for (const { mg } of rec.ingredients) if (mg > 0) known.add(mg)
    solidStrengths.set(key, known)
  }

  /**
   * No form was typed and the product found is a liquid, an injection or something breathed in: it counts only once
   * the user has seen which it is, when a tablet or capsule could have been meant, or for an injection.
   */
  function askForm(raw: string, item: IdentifiedItem): IdentifiedItem {
    if (item.kind !== 'brand' || item.status !== 'sure' || !item.form || !NEEDS_A_WORD.has(item.form)) return item
    const q = parseName(raw)
    if (q.formHint) return item
    const injected = item.form === 'injection' && !item.ingredients.every((i) => SELF_INJECTED.test(i.id))
    const strengths = solidStrengths.get(item.ingredients.map((i) => i.id).sort().join('|'))
    // "125mg/5ml" says it is a liquid
    const tabletStrength = !/\d\s*ml\b/i.test(raw) && q.numbers.some((n) => strengths?.has(n))
    const solids = familyOf(index, q.tokens).filter(
      (v) => SOLID_FORMS.has(v.rec.form) && !v.rec.discontinued && v.line.tokens.length > q.tokens.length,
    )
    if (!injected && !tabletStrength && !solids.length) return item
    const offered = solids
      .map((v): Scored => ({ v, name: 0.9, score: 0.9, strength: strengthFit(q, v) }))
      .sort((a, b) => Number(b.strength === 'match') - Number(a.strength === 'match') || byCommonness(a, b))
    const others = item.candidates.filter((c) => !offered.some((s) => s.v.rec.display === c.name && s.v.rec.form === c.form))
    return {
      ...item,
      status: 'confirm',
      notes: [note('form_assumed', { name: item.name!, matched_form: item.form }), ...item.notes],
      candidates: [...candidatesOf(offered, 3), ...others].slice(0, 5),
    }
  }

  /**
   * These names are sold as more than a tablet or capsule, with different contents or in another form. With no form
   * or strength typed, the one shown is only the likeliest, so the others are offered.
   */
  function askWhichOne(raw: string, item: IdentifiedItem): IdentifiedItem {
    if (item.kind !== 'brand' || item.status !== 'sure') return item
    const q = parseName(raw)
    if (!SEVERAL_FORMS.has(q.compact) || q.formHint || q.numbers.length) return item
    const offered = (index.byCompact.get(q.compact) ?? [])
      .flatMap((line) => line.variants)
      .filter((v) => formGroup(v.rec.form) !== formGroup(item.form!))
      .map((v): Scored => ({ v, name: 0.9, score: 0.9, strength: 'none' }))
    return {
      ...item,
      status: 'confirm',
      notes: [note('form_assumed', { name: item.name!, matched_form: item.form! }), ...item.notes],
      candidates: [...candidatesOf(offered, 3), ...item.candidates].slice(0, 5),
    }
  }

  /** The script cannot tell some products apart and the nukta is often left out, so Hindi input is always checked. */
  function identify(input: string): IdentifiedItem {
    const raw = input.trim()
    // "Cipla" begins the names of products, but typed alone it names none of them.
    const q = parseName(raw)
    if (MAKERS.has(q.compact) && !q.numbers.length && !index.byCompact.has(q.compact)) return unknownItem(raw, scoreBrands(index, q))
    // A few listings are named by one letter, or "OD", which is also how "once a day" is written. Such a name is only
    // offered to be tapped, with or without a strength, and so a scan never puts it forward.
    if (q.compact.length === 1 || q.compact === 'od') return unknownItem(raw, scoreBrands(index, q))
    const either = eitherReading(raw)
    if (either) return either
    const found = familyFirst(raw, match(raw))
    const item = askWhichOne(raw, askForm(raw, found))
    if (found.status !== 'sure' || !DEVANAGARI.test(raw)) return item
    const readAs = item.notes.some((n) => n.code === 'read_as') ? [] : [note('read_as', { raw, name: item.name! })]
    return { ...item, status: 'confirm', notes: [...readAs, ...item.notes] }
  }

  const soundsLikeBrands = (query: string) =>
    DEVANAGARI.test(query) ? sounds.search(parseName(query)).map((m) => m.variant.rec) : []

  const isListedName = (raw: string) => {
    const q = parseName(raw)
    return q.compact !== '' && (index.byCompact.has(q.compact) || generic.isExactName(q.tokens.join(' ')))
  }

  function findProduct(name: string, form: string | undefined, ingredients: Ingredient[]): IdentifiedItem | null {
    const rec = brands.find((b) => b.display === name && b.form === form && signature(b.ingredients) === signature(ingredients))
    if (!rec) return null
    return {
      raw: name, kind: 'brand', name: rec.display, form: rec.form, ingredients: copyIngredients(rec), herbs: [],
      status: 'sure', composition_complete: rec.complete, notes: productNotes(index, rec), candidates: [],
    }
  }

  return { identify, soundsLikeBrands, isListedName, findProduct, generic }
}
