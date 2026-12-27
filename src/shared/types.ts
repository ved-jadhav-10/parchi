export type Lang = 'en' | 'hi'
export interface Localized { en: string; hi: string }
export interface Source { label: string; url: string }

export interface Ingredient {
  id: string // canonical slug, e.g. "paracetamol"
  mg: number // 0 when unknown or not in mg
  per_volume_ml?: number
  per_volume_assumed?: boolean
  other_unit?: { unit: string; amount: number }
  strength_unknown?: boolean
}

export type ItemKind = 'brand' | 'generic' | 'herb' | 'formulation' | 'ayurvedic_product' | 'unknown'
export interface Note { code: string; params?: Record<string, string | number> }

export interface IdentifiedItem {
  raw: string
  kind: ItemKind
  name: string | null // display name, brand names always in Latin script
  form?: string
  ingredients: Ingredient[] // medicines
  herbs: string[] // herb ids; empty for medicines
  ayurveda_id?: string // id in ayurveda.json for a herb, formulation or product
  status: 'sure' | 'confirm' | 'unknown' // 'confirm' = ask the user before using it
  composition_complete: boolean
  notes: Note[]
  candidates: { name: string; form?: string; kind: ItemKind; ingredients: Ingredient[]; ayurveda_id?: string; herbs?: string[] }[]
}
