import type { AyurvedaData, Compounds, IngredientsData } from '../../shared/data'
import type { IdentifiedItem, Ingredient } from '../../shared/types'

export type Strength =
  | { kind: 'amount'; amount: number; unit: string; per: 'unit' | '5ml' | number; assumed: boolean }
  | { kind: 'unknown' }

export type Formula =
  | { kind: 'formula'; formula: string; weight: number }
  | { kind: 'mixture' | 'biologic' | 'missing' }

export interface Row {
  id: string
  name: string
  strength: Strength
  classes: string[]
  formula: Formula
}

export interface CompositionView {
  rows: Row[]
  /** what one strength refers to, when it is a countable unit */
  unit: 'tablet' | 'capsule' | null
  mayBeMore: boolean
  volumeAssumed: boolean
}

export interface Reference {
  ingredients: IngredientsData['ingredients']
  compounds: Compounds
  /** null when that file did not load; medicines work without it */
  ayurveda?: AyurvedaData | null
}

/** Liquids that are taken by the spoon are shown per 5 ml; drops and injections stay as written. */
const SPOON_FORMS = new Set(['syrup', 'suspension', 'dry_syrup', 'oral_solution'])

const round = (n: number) => Number(n.toPrecision(4))

export function strengthOf(i: Ingredient, form?: string): Strength {
  if (i.strength_unknown) return { kind: 'unknown' }
  if (i.other_unit) {
    const { amount, unit } = i.other_unit
    return amount > 0 ? { kind: 'amount', amount, unit, per: 'unit', assumed: false } : { kind: 'unknown' }
  }
  if (!(i.mg > 0)) return { kind: 'unknown' }
  const assumed = !!i.per_volume_assumed
  if (!i.per_volume_ml) return { kind: 'amount', amount: i.mg, unit: 'mg', per: 'unit', assumed }
  if (form && SPOON_FORMS.has(form))
    return { kind: 'amount', amount: round((i.mg * 5) / i.per_volume_ml), unit: 'mg', per: '5ml', assumed }
  return { kind: 'amount', amount: i.mg, unit: 'mg', per: i.per_volume_ml, assumed }
}

export const ingredientName = (id: string, ingredients: Reference['ingredients']): string =>
  ingredients[id]?.name ?? id.replace(/_/g, ' ')

function formulaOf(id: string, compounds: Compounds): Formula {
  const c = compounds[id]
  if (!c || c.kind === 'not_found') return { kind: 'missing' }
  if (c.kind !== 'compound') return { kind: c.kind }
  return { kind: 'formula', formula: c.formula, weight: c.weight }
}

export function compositionView(
  item: Pick<IdentifiedItem, 'ingredients' | 'form' | 'composition_complete'>,
  ref: Reference,
): CompositionView {
  const rows = item.ingredients.map((i) => ({
    id: i.id,
    name: ingredientName(i.id, ref.ingredients),
    strength: strengthOf(i, item.form),
    classes: ref.ingredients[i.id]?.classes ?? [],
    formula: formulaOf(i.id, ref.compounds),
  }))
  return {
    rows,
    unit: item.form === 'tablet' || item.form === 'capsule' ? item.form : null,
    mayBeMore: rows.length > 0 && !item.composition_complete,
    volumeAssumed: rows.some((r) => r.strength.kind === 'amount' && r.strength.assumed),
  }
}
