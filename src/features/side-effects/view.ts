import type { AyurvedaData, SideEffectEntry, SideEffectsData } from '../../shared/data'
import { routeOf } from '../../shared/routes'
import type { IdentifiedItem, Lang, Localized, Source } from '../../shared/types'
import type { Part, Preparation } from '../../shared/hazards'
import { hazardsFor, type Hazard } from './hazards'

export interface Effect {
  term: string
  text: string
  /** true when the evidence is a few reports or a small study */
  limited: boolean
  /** which ingredients or herbs report it; absent when all of them do */
  from?: string[]
}

export interface Lists {
  common: Effect[]
  serious: Effect[]
  careful: Effect[]
}

export interface HerbGroup extends Lists {
  id: string
  name: string
  sources: Source[]
}

export interface Notice {
  id: string
  text: string
  limited: boolean
  sources: Source[]
}

/** The local form a medicine named without one is taken to be, as we have no data on it taken any other way. */
type Assumed = 'assumed_topical' | 'assumed_eye' | 'assumed_nasal' | 'assumed_inhaled'

/** Lists shown for a form they are not about, or that was not said: each is labelled with the form it is about. */
export interface Borrowed {
  from: 'systemic' | 'eye' | 'ear' | Assumed
  names: string[]
}

export type SideEffectsView =
  /** lists merged over the ingredients of a medicine */
  | (Lists & {
      kind: 'medicine'
      noData: string[]
      /** ingredients whose data is all about some other form, so none of it is shown */
      otherForm: string[]
      borrowed: Borrowed[]
      sources: Source[]
    })
  | { kind: 'herb'; hazards: Notice[]; herb: HerbGroup | null; noData: string[] }
  | {
      kind: 'mixture'
      hazards: Notice[]
      /** serious problems over all herbs, each naming its herbs */
      serious: Effect[]
      /** herbs with serious problems or people who should be careful */
      flagged: HerbGroup[]
      /** herbs with only milder effects reported */
      others: HerbGroup[]
      noData: string[]
    }

/** The fields of herb_safety.json that side effects need. */
export interface HerbSafety {
  terms: Record<string, Localized>
  herbs: Record<
    string,
    { common: TermRef[]; serious: TermRef[]; careful: TermRef[]; evidence?: Record<string, string>; sources: Source[]; no_data?: boolean; only_form?: Record<string, string> }
  >
  hazards: Hazard[]
}
type TermRef = string | { term: string; evidence: string }

const readable = (id: string) => id.replace(/_/g, ' ')
const uniqueSources = (all: Source[]) => [...new Map(all.map((s) => [s.url, s])).values()]

interface Holder extends Lists {
  name: string
}

/** One list without repeats. An entry is labelled only when not every holder reports it. */
function merge(holders: Holder[], list: keyof Lists, total: number): Effect[] {
  const found = new Map<string, Effect & { from: string[] }>()
  for (const h of holders) {
    for (const e of h[list]) {
      const seen = found.get(e.term)
      if (!seen) found.set(e.term, { ...e, from: [h.name] })
      else {
        seen.from.push(h.name)
        seen.limited &&= e.limited
      }
    }
  }
  return [...found.values()].map(({ from, ...e }) => (from.length < total ? { ...e, from } : e))
}

/** How a product is used, in the words that key side effect entries. */
type Route = 'oral' | 'injection' | 'topical' | 'eye' | 'ear' | 'nasal' | 'inhaled' | 'vaginal'
const ASSUMED: Partial<Record<string, Assumed>> = {
  topical: 'assumed_topical', eye: 'assumed_eye', nasal: 'assumed_nasal', inhaled: 'assumed_inhaled',
}
const ROUTES: Route[] = ['oral', 'injection', 'topical', 'eye', 'ear', 'nasal', 'inhaled', 'vaginal']
const GROUP: Record<string, Route> = {
  parenteral: 'injection', topical: 'topical', ophthalmic: 'eye', otic: 'ear', nasal: 'nasal', inhaled: 'inhaled', vaginal: 'vaginal',
}
/** A form not named or not known counts as taken by mouth. */
export const routeGroup = (form: string | undefined): Route => GROUP[routeOf(form)] ?? 'oral'

const hasTerms = (e: SideEffectEntry) => !e.no_data && [e.common, e.serious, e.careful].some((l) => l?.length)

type Found = { entry: SideEffectEntry; borrowed?: Borrowed['from'] } | 'other_form' | 'none'

/**
 * The entry to show for one ingredient of a product in this form. Effects of a cream say nothing about a tablet, so
 * data about another form is not shown. The other way round, effects of the medicine swallowed or injected are shown
 * for a cream or drops when we have nothing closer, and labelled, which errs on the side of caution.
 */
export function entryFor(data: SideEffectsData, id: string, form: string | undefined): Found {
  const usable = (key: string) => {
    const entry = data.items[key]
    return entry && hasTerms(entry) ? entry : undefined
  }
  const plain = usable(id)
  /** the data for one route: its own entry, or the plain one when that says it is about this route */
  const about = (route: Route) => usable(`${id}@${route}`) ?? (plain?.route === route ? plain : undefined)
  const unrouted = plain && !plain.route ? plain : undefined
  const group = routeGroup(form)

  if (group === 'oral' || group === 'injection') {
    const other = group === 'oral' ? 'injection' : 'oral'
    const entry = about(group) ?? unrouted ?? usable(`${id}@${other}`)
    if (entry) return { entry }
    // an insulin typed by name, or in a kit, has no form to go by and is only ever injected
    const formless = !form || form === 'kit' || form === 'other'
    if (formless && plain?.route === 'injection') return { entry: plain }
    const assumed = !form && plain?.route ? ASSUMED[plain.route] : undefined
    if (plain && assumed) return { entry: plain, borrowed: assumed }
  } else {
    const own = about(group)
    if (own) return { entry: own }
    const near = group === 'eye' ? 'ear' : group === 'ear' ? 'eye' : null
    const nearby = near && about(near)
    if (nearby) return { entry: nearby, borrowed: near }
    const systemic = unrouted ?? about('oral') ?? about('injection')
    if (systemic) return { entry: systemic, borrowed: 'systemic' }
  }
  return plain || ROUTES.some((route) => usable(`${id}@${route}`)) ? 'other_form' : 'none'
}

export function medicineView(
  lang: Lang,
  item: Pick<IdentifiedItem, 'ingredients' | 'form'>,
  data: SideEffectsData,
  nameOf: (id: string) => string,
): SideEffectsView | null {
  const ids = [...new Set(item.ingredients.map((i) => i.id))]
  if (!ids.length) return null
  const holders: Holder[] = []
  const noData: string[] = []
  const otherForm: string[] = []
  const borrowed = new Map<Borrowed['from'], string[]>()
  const sources: Source[] = []
  for (const id of ids) {
    const found = entryFor(data, id, item.form)
    const effects = (terms: string[] = []): Effect[] =>
      terms.map((term) => ({ term, text: data.terms[term]?.[lang] ?? readable(term), limited: false }))
    if (typeof found === 'string') {
      ;(found === 'none' ? noData : otherForm).push(nameOf(id))
      continue
    }
    const { entry } = found
    // knowing only who should be careful must not read as having no side effects
    if (!entry.common?.length && !entry.serious?.length) noData.push(nameOf(id))
    if (found.borrowed) borrowed.set(found.borrowed, [...(borrowed.get(found.borrowed) ?? []), nameOf(id)])
    holders.push({ name: nameOf(id), common: effects(entry.common), serious: effects(entry.serious), careful: effects(entry.careful) })
    sources.push(...entry.sources)
  }
  return {
    kind: 'medicine',
    common: merge(holders, 'common', ids.length),
    serious: merge(holders, 'serious', ids.length),
    careful: merge(holders, 'careful', ids.length),
    noData,
    otherForm,
    borrowed: [...borrowed].map(([from, names]) => ({ from, names })),
    sources: uniqueSources(sources),
  }
}

/**
 * `forms` are the forms a recipe lists this herb in; absent for a herb taken on its own.
 * A claim about one form, such as an oil, is left out of a recipe that does not list that form.
 */
function herbGroup(lang: Lang, id: string, name: string, safety: HerbSafety, forms?: Set<string>): HerbGroup | null {
  const h = safety.herbs[id]
  if (!h || h.no_data) return null
  const effects = (refs: TermRef[] = []): Effect[] =>
    refs.flatMap((ref) => {
      const term = typeof ref === 'string' ? ref : ref.term
      const only = h.only_form?.[term]
      if (only && forms && !forms.has(only)) return []
      const grade = typeof ref === 'string' ? h.evidence?.[term] : ref.evidence
      return { term, text: safety.terms[term]?.[lang] ?? readable(term), limited: grade === 'limited' }
    })
  const group = { id, name, common: effects(h.common), serious: effects(h.serious), careful: effects(h.careful), sources: h.sources }
  return group.common.length || group.serious.length || group.careful.length ? group : null
}

type HerbalItem = Pick<IdentifiedItem, 'kind' | 'name' | 'ayurveda_id' | 'herbs'>

/** What the item is made of: the recipe or product list when we have it, else the herbs identified. */
function preparationOf(item: HerbalItem, data: AyurvedaData): Preparation & { recipe: boolean } {
  const table =
    item.kind === 'formulation' ? data.formulations : item.kind === 'ayurvedic_product' ? data.products : undefined
  const entry = item.ayurveda_id ? (table?.[item.ayurveda_id] as unknown as Preparation | undefined) : undefined
  if (entry) return { ...entry, recipe: true, parts: [...(entry.ingredients ?? []), ...(entry.minerals ?? [])] }
  const herbs = data.herbs as unknown as Record<string, { name: Localized; latin?: string }>
  return { recipe: false, parts: item.herbs.map((herb) => ({ herb, name: herbs[herb]?.name ?? readable(herb), latin: herbs[herb]?.latin })) }
}

export function herbalView(
  lang: Lang,
  item: HerbalItem,
  ayurveda: AyurvedaData,
  safety: HerbSafety,
): SideEffectsView | null {
  const preparation = preparationOf(item, ayurveda)
  const parts: Part[] = preparation.parts ?? []
  const hazards = hazardsFor(safety.hazards, preparation).map((h) => ({
    id: h.id,
    text: h.notice[lang],
    limited: h.evidence === 'limited',
    sources: h.sources,
  }))
  const herbNames = ayurveda.herbs as unknown as Record<string, { name: Localized }>
  const groups: HerbGroup[] = []
  const noData = new Set<string>()
  const done = new Set<string>()
  for (const part of parts) {
    const own = typeof part.name === 'string' ? part.name : part.name[lang]
    const name = (part.herb && herbNames[part.herb]?.name[lang]) || own
    if (part.herb && done.has(part.herb)) continue
    if (part.herb) done.add(part.herb)
    const forms = preparation.recipe
      ? new Set(parts.flatMap((p) => (p.herb === part.herb && p.form ? [p.form] : [])))
      : undefined
    const group = part.herb ? herbGroup(lang, part.herb, name, safety, forms) : null
    if (group) groups.push(group)
    else noData.add(name)
  }
  if (!parts.length && item.name) noData.add(item.name)

  if (parts.length <= 1) return { kind: 'herb', hazards, herb: groups[0] ?? null, noData: [...noData] }
  const flagged = groups.filter((g) => g.serious.length || g.careful.length)
  // here every entry names its herbs, even one that all of them report
  const serious = merge(flagged, 'serious', Infinity)
  return {
    kind: 'mixture',
    hazards,
    serious,
    flagged: [...flagged].sort((a, b) => Number(!a.serious.length) - Number(!b.serious.length)),
    others: groups.filter((g) => !flagged.includes(g)),
    noData: [...noData],
  }
}
