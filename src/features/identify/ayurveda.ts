// Ayurveda matches as IdentifiedItems.
import type { AyurvedaData } from '../../shared/data'
import type { IdentifiedItem, ItemKind, Note } from '../../shared/types'
import { buildAyurvedaIndex, words, type AyurvedaIndex, type Entity } from './ayurveda-index'
import { matchAyurveda, type AyurvedaMatch } from './ayurveda-match'
import { note } from './notes'

export type Candidate = IdentifiedItem['candidates'][number]

export function candidateOf(e: Entity): Candidate {
  return {
    name: e.name, ...(e.form ? { form: e.form } : {}), kind: e.kind === 'ambiguous' ? 'herb' : e.kind,
    ingredients: [], ayurveda_id: e.id, herbs: [...e.herbs],
  }
}

/** Which typed dosage words fit a product's form. */
const FORM_FITS: Record<string, RegExp> = { tablet: /tablet|caplet/, capsule: /capsule|caplet/, syrup: /syrup/ }

const blank = (raw: string) => ({ raw, ingredients: [], herbs: [], candidates: [] as Candidate[] })

export interface AyurvedaMatcher {
  index: AyurvedaIndex
  match(raw: string): AyurvedaMatch | null
  item(raw: string, match: AyurvedaMatch): IdentifiedItem
  /** The item for a candidate the user picked; null if it is not an Ayurveda one. */
  fromCandidate(raw: string, candidate: Candidate): IdentifiedItem | null
  /** "XYZ churna": clearly an Ayurvedic preparation, so never to be read as a medicine brand. */
  notFound(raw: string): IdentifiedItem | null
}

export function createAyurvedaMatcher(data: AyurvedaData): AyurvedaMatcher {
  const index = buildAyurvedaIndex(data)

  function plantCandidates(e: Entity): Candidate[] {
    return (e.plants ?? []).map((plant) => {
      const herb = data.herbs[plant]
      return herb
        ? { name: herb.name.en, kind: 'herb' as ItemKind, ingredients: [], ayurveda_id: plant, herbs: [plant] }
        : { name: plant, kind: 'herb' as ItemKind, ingredients: [], herbs: [] }
    })
  }

  function entityItem(raw: string, e: Entity, status: 'sure' | 'confirm', notes: Note[]): IdentifiedItem {
    if (e.kind === 'ambiguous') {
      return {
        ...blank(raw), kind: 'herb', name: e.name, status: 'confirm', composition_complete: false,
        notes: [...notes, note('ambiguous_name', { name: e.name })], candidates: plantCandidates(e),
      }
    }
    return {
      ...blank(raw), kind: e.kind, name: e.name, ...(e.form ? { form: e.form } : {}), herbs: [...e.herbs],
      ayurveda_id: e.id, status, composition_complete: e.complete, notes,
    }
  }

  /** One name for several entries: a shared name is for the user to settle. An ambiguous entry outranks a herb. */
  function listed(raw: string, entities: Entity[], status: 'sure' | 'confirm', notes: Note[]): IdentifiedItem {
    const main = entities.find((e) => e.kind === 'ambiguous') ?? entities[0]
    const item = entityItem(raw, main, entities.length > 1 ? 'confirm' : status, notes)
    if (main.kind !== 'ambiguous' && entities.length > 1) item.candidates = entities.map(candidateOf)
    return item
  }

  function withFormCheck(item: IdentifiedItem, typedForm: string | undefined): IdentifiedItem {
    const fits = typedForm && FORM_FITS[typedForm]
    if (item.kind !== 'ayurvedic_product' || !fits || fits.test(item.form ?? '')) return item
    const params = { form: typedForm, name: item.name!, matched_form: item.form! }
    return { ...item, status: 'confirm', notes: [...item.notes, note('form_not_found', params)] }
  }

  /** Herbs that are known inside a product that is not. */
  function partItem(raw: string, entities: Entity[]): IdentifiedItem {
    const main = entities[0]
    if (entities.length === 1 && main.kind === 'ambiguous') return entityItem(raw, main, 'confirm', [])
    const herbs = [...new Set(entities.flatMap((e) => e.herbs))]
    const names = [...new Set(entities.map((e) => e.name))].join(' + ')
    const single = entities.length === 1
    return {
      ...blank(raw), kind: main.kind === 'formulation' ? 'formulation' : 'herb', name: names, herbs,
      ...(single ? { ayurveda_id: main.id } : {}),
      status: 'confirm', composition_complete: false, notes: [note('herb_known_product_unknown', { name: names })],
    }
  }

  function item(raw: string, m: AyurvedaMatch): IdentifiedItem {
    if (m.how === 'part') return partItem(raw, m.entities)
    if (m.how === 'variant') {
      const params = { name: m.entity.name, words: m.words.join(' ') }
      return { ...entityItem(raw, m.entity, 'confirm', [note('variant_not_listed', params)]), composition_complete: false }
    }
    const notes = m.how === 'close' ? [note('read_as', { raw, name: m.entities[0].name })] : []
    return withFormCheck(listed(raw, m.entities, m.how === 'exact' ? 'sure' : 'confirm', notes), m.typedForm)
  }

  function fromCandidate(raw: string, c: Candidate): IdentifiedItem | null {
    const e = c.ayurveda_id ? index.byId.get(c.ayurveda_id) : undefined
    if (e) return entityItem(raw, e, 'sure', [])
    if (c.kind !== 'herb') return null
    // A plant named only botanically: nothing more is known about it.
    return { ...blank(raw), kind: 'herb', name: c.name, herbs: c.herbs ?? [], status: 'sure', composition_complete: false, notes: [] }
  }

  function notFound(raw: string): IdentifiedItem | null {
    if (!index.hasFormWord(words(raw))) return null
    return {
      ...blank(raw), kind: 'unknown', name: null, status: 'unknown', composition_complete: false,
      notes: [note('ayurvedic_not_found')],
    }
  }

  return { index, match: (raw) => matchAyurveda(index, raw), item, fromCandidate, notFound }
}
