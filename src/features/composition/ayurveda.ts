import type { AyurvedaData } from '../../shared/data'
import type { IdentifiedItem, ItemKind, Lang, Localized, Source } from '../../shared/types'

/** The fields of ayurveda.json that are shown; the loader types only what matching needs. */
interface HerbEntry {
  name: Localized
  latin: string
  part_used?: Localized
  compounds: { name: string; formula: string | null }[]
  sources: Source[]
}
interface Part {
  herb?: string | null
  name: Localized
  latin?: string
  share?: number
  recipe_amount?: Localized
  amount?: string
}
interface FormulationEntry {
  name: Localized
  ingredients: Part[]
  minerals: Part[]
  note?: Localized
  contains_alcohol?: boolean
  sources: Source[]
}
interface ProductEntry {
  name: string
  maker: string
  amount_basis: Localized | null
  ingredients: Part[]
  minerals?: Part[]
  sources: Source[]
}
interface AmbiguousEntry {
  name: Localized
  candidates: string[]
  note: Localized
  sources: Source[]
}

const herbs = (d: AyurvedaData) => d.herbs as unknown as Record<string, HerbEntry>
const formulations = (d: AyurvedaData) => d.formulations as unknown as Record<string, FormulationEntry>
const products = (d: AyurvedaData) => d.products as unknown as Record<string, ProductEntry>
const ambiguous = (d: AyurvedaData) => d.ambiguous as unknown as Record<string, AmbiguousEntry>

/** What the matcher gives for an item or a candidate. */
export interface Named {
  name: string
  kind: ItemKind
  ayurveda_id?: string
  herbs?: string[]
}

export const isAyurvedic = (kind: ItemKind): boolean => kind === 'herb' || kind === 'formulation' || kind === 'ayurvedic_product'

/** The entry behind a name used for several plants, which carries no id of its own. */
export function sharedPlantName(item: Named, data: AyurvedaData): AmbiguousEntry | null {
  if (item.kind !== 'herb' || item.ayurveda_id) return null
  return Object.values(ambiguous(data)).find((a) => a.name.en === item.name) ?? null
}

/** Herbs and preparations have names in both languages; product names stay as printed. */
export function ayurvedicName(lang: Lang, item: Named, data: AyurvedaData | null): string {
  if (!data || !isAyurvedic(item.kind) || item.kind === 'ayurvedic_product') return item.name
  const own = item.ayurveda_id
    ? (item.kind === 'formulation' ? formulations(data) : herbs(data))[item.ayurveda_id]?.name
    : sharedPlantName(item, data)?.name
  if (own) return own[lang]
  // several herbs known inside a product that is not
  const parts = (item.herbs ?? []).map((id) => herbs(data)[id]?.name[lang])
  return parts.length > 1 && parts.every(Boolean) ? parts.join(' + ') : item.name
}

/** The botanical name of a plant offered for a shared name; a candidate without data is already botanical. */
export const latinName = (item: Named, data: AyurvedaData): string =>
  (item.ayurveda_id && herbs(data)[item.ayurveda_id]?.latin) || item.name

export type Description =
  | { kind: 'latin'; latin: string }
  | { kind: 'shared' }
  | { kind: 'preparation'; names: string[] }
  | { kind: 'product'; maker: string }

/** A short line that tells Ayurvedic look-alikes apart. */
export function describeAyurvedic(lang: Lang, item: Named, data: AyurvedaData): Description | null {
  const id = item.ayurveda_id
  if (item.kind === 'ayurvedic_product') {
    const p = id ? products(data)[id] : undefined
    return p ? { kind: 'product', maker: p.maker } : null
  }
  if (item.kind === 'formulation' && id) {
    const f = formulations(data)[id]
    return f ? { kind: 'preparation', names: f.ingredients.slice(0, 3).map((i) => i.name[lang]) } : null
  }
  if (sharedPlantName(item, data)) return { kind: 'shared' }
  return item.kind === 'herb' ? { kind: 'latin', latin: latinName(item, data) } : null
}

export interface Line {
  name: string
  latin?: string
  /** percent of the whole, when the recipe gives it */
  share?: number
  amount?: string
}

export interface HerbView {
  id: string
  name: string
  latin: string
  part?: string
  compounds: HerbEntry['compounds']
  sources: Source[]
}

export type AyurvedaView =
  | { kind: 'herbs'; herbs: HerbView[] }
  | {
      kind: 'formulation'
      ingredients: Line[]
      minerals: Line[]
      /** amounts for making a whole batch; never a dose */
      batch: { name: string; amount: string }[]
      note?: string
      alcohol: boolean
      mayBeMore: boolean
      sources: Source[]
    }
  | {
      kind: 'product'
      maker: string
      /** what the amounts are for; null when the listing does not say */
      basis: string | null
      hasAmounts: boolean
      ingredients: Line[]
      minerals: Line[]
      mayBeMore: boolean
      sources: Source[]
    }

export function ayurvedaView(
  lang: Lang,
  item: Pick<IdentifiedItem, 'kind' | 'ayurveda_id' | 'herbs' | 'composition_complete'>,
  data: AyurvedaData,
): AyurvedaView | null {
  const id = item.ayurveda_id
  const line = (p: Part): Line => ({
    name: p.name[lang],
    ...(p.latin ? { latin: p.latin } : {}),
    ...(p.share != null ? { share: p.share } : {}),
    ...(p.amount ? { amount: p.amount } : {}),
  })
  const mayBeMore = !item.composition_complete

  const f = item.kind === 'formulation' && id ? formulations(data)[id] : undefined
  if (f) {
    const batch = [...f.ingredients, ...f.minerals].flatMap((p) =>
      p.recipe_amount ? [{ name: p.name[lang], amount: p.recipe_amount[lang] }] : [],
    )
    return {
      kind: 'formulation', ingredients: f.ingredients.map(line), minerals: f.minerals.map(line), batch,
      note: f.note?.[lang], alcohol: !!f.contains_alcohol, mayBeMore, sources: f.sources,
    }
  }
  const p = item.kind === 'ayurvedic_product' && id ? products(data)[id] : undefined
  if (p) {
    const all = [...p.ingredients, ...(p.minerals ?? [])]
    return {
      kind: 'product', maker: p.maker, basis: p.amount_basis?.[lang] ?? null, hasAmounts: all.some((x) => x.amount),
      ingredients: p.ingredients.map(line), minerals: (p.minerals ?? []).map(line), mayBeMore, sources: p.sources,
    }
  }
  const known = item.herbs.flatMap((herb): HerbView[] => {
    const h = herbs(data)[herb]
    return h
      ? [{ id: herb, name: h.name[lang], latin: h.latin, part: h.part_used?.[lang], compounds: h.compounds, sources: h.sources }]
      : []
  })
  return known.length ? { kind: 'herbs', herbs: known } : null
}
