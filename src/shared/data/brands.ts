import type { Ingredient } from '../types'
import { checkSchema, jsonLoader } from './json'

/** [ingredient index, mg, per_volume_ml?, unit marker or unit?, amount?] */
type CompositionEntry = [number, number] | [number, number, number | null] | [number, number, null, string, number?]

export interface BrandsJson {
  schema: number
  forms: string[]
  form_route: Record<string, string>
  systemic_routes: string[]
  flag_bits: { discontinued: number; composition_incomplete: number; curated: number }
  ingredients: string[]
  compositions: CompositionEntry[][]
  brands: [display: string, composition: number, form: number, flags: number, tier: number][]
  curated: Record<string, { aliases: string[] }>
}

/** One product variant (a brand name in one dosage form). */
export interface BrandRecord {
  index: number
  display: string
  composition: number
  ingredients: Ingredient[]
  form: string
  route: string
  discontinued: boolean
  complete: boolean
  /** present for hand-checked rows */
  curated?: { aliases: string[] }
  /** 0 = among the most popular in its letter of the source listing ... 3 = long tail */
  tier: number
}

function decodeIngredient(entry: CompositionEntry, ids: string[]): Ingredient {
  const [i, mg, perMl, unit, amount] = entry as [number, number, number | null | undefined, string?, number?]
  const out: Ingredient = { id: ids[i], mg }
  if (perMl != null) out.per_volume_ml = perMl
  if (unit === '~') out.per_volume_assumed = true
  else if (unit === '?') out.strength_unknown = true
  else if (unit) out.other_unit = { unit, amount: amount ?? 0 }
  return out
}

export function decodeBrands(json: unknown): BrandRecord[] {
  checkSchema('brands.json', json)
  const b = json as BrandsJson
  const compositions = b.compositions.map((c) => c.map((e) => decodeIngredient(e, b.ingredients)))
  const bits = b.flag_bits
  return b.brands.map(([display, composition, formIndex, flags, tier], index) => {
    const form = b.forms[formIndex]
    const rec: BrandRecord = {
      index,
      display,
      composition,
      ingredients: compositions[composition],
      form,
      route: b.form_route[form] ?? 'other',
      discontinued: (flags & bits.discontinued) !== 0,
      complete: (flags & bits.composition_incomplete) === 0,
      tier,
    }
    if (flags & bits.curated) rec.curated = b.curated[String(index)]
    return rec
  })
}

export const loadBrands = jsonLoader('brands.json', decodeBrands)
