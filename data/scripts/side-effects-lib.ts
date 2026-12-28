import { join } from 'node:path'
import { ROOT, readJson } from './compounds-lib.ts'

/** Ingredient ids, most brands on sale first. */
export function rankIngredients(): string[] {
  const b = readJson(join(ROOT, 'public', 'data', 'brands.json'))
  const n: number[] = new Array(b.ingredients.length).fill(0)
  for (const brand of b.brands) {
    if (brand[3] & b.flag_bits.discontinued) continue
    for (const entry of b.compositions[brand[1]]) n[entry[0]]++
  }
  return (b.ingredients as string[]).map((id, i) => [id, n[i]] as const).sort((a, z) => z[1] - a[1] || (a[0] < z[0] ? -1 : 1)).map(x => x[0])
}

const US: Record<string, string> = {
  dabigatran_etexilate: 'dabigatran etexilate',
  paracetamol: 'acetaminophen', clavulanic_acid: 'amoxicillin and clavulanate potassium', salbutamol: 'albuterol',
  levosalbutamol: 'levalbuterol', chlorphenamine: 'chlorpheniramine', mecobalamin: 'methylcobalamin',
  ursodeoxycholic_acid: 'ursodiol', beclometasone: 'beclomethasone', chlortalidone: 'chlorthalidone',
  valproic_acid: 'valproic acid', ciclosporin: 'cyclosporine', dicycloverine: 'dicyclomine', torasemide: 'torsemide',
  colecalciferol: 'cholecalciferol', norethisterone: 'norethindrone', cefalexin: 'cephalexin', etamsylate: 'ethamsylate', simeticone: 'simethicone',
  thioctic_acid: 'alpha lipoic acid', chorionic_gonadotrophin: 'chorionic gonadotropin', recombinant_human_erythropoietin_alfa: 'epoetin alfa', retinol: 'vitamin a', tocopherol: 'vitamin e',
  // sold only in combination: the combination's label, as for clavulanic_acid
  sulbactam: 'ampicillin and sulbactam', tazobactam: 'piperacillin and tazobactam', clidinium: 'chlordiazepoxide hydrochloride and clidinium bromide',
  sacubitril: 'sacubitril and valsartan', drospirenone: 'drospirenone and ethinyl estradiol', ethinylestradiol: 'levonorgestrel and ethinyl estradiol',
  glibenclamide: 'glyburide', rifaximin: 'rifaximin', fusidic_acid: 'fusidic acid',
}
export const usName = (id: string, name: string) => US[id] ?? name.toLowerCase()

const NHS: Record<string, string> = {
  insulin_glargine: 'insulin', insulin_aspart: 'insulin', insulin_lispro: 'insulin', insulin_degludec: 'insulin', insulin_detemir: 'insulin',
  insulin_glulisine: 'insulin', insulin_isophane: 'insulin', insulin_isophane_nph: 'insulin', insulin_aspart_protamine: 'insulin',
  insulin_lispro_protamine: 'insulin', human_insulin: 'insulin', human_insulin_soluble_insulin: 'insulin', human_premix: 'insulin',
  prednisolone: 'prednisolone-tablets-and-liquid', salbutamol: 'salbutamol-inhaler', thiamine: 'thiamine-vitamin-b1',
  isosorbide_dinitrate: 'isosorbide-mononitrate-and-isosorbide-dinitrate', isosorbide_mononitrate: 'isosorbide-mononitrate-and-isosorbide-dinitrate',
  hydrocortisone: 'hydrocortisone-tablets', mometasone: 'mometasone-for-skin', betamethasone: 'betamethasone-skin',
  paracetamol: 'paracetamol-for-adults', ibuprofen: 'ibuprofen-for-adults', aspirin: 'low-dose-aspirin',
  diclofenac: 'diclofenac', lidocaine: 'lidocaine-skin-cream',
  fluticasone: 'fluticasone-nasal-spray-and-drops', beclometasone: 'beclometasone-inhaler', valproic_acid: 'sodium-valproate',
  clavulanic_acid: 'co-amoxiclav', hydroxyzine: 'hydroxyzine', progesterone: 'utrogestan', clotrimazole: 'clotrimazole',
}
/**
 * A key for one route has a page only when one is named here: the page found by the ingredient's name is
 * about the usual form, and must not be read as being about this one.
 */
export const nhsSlug = (key: string, name: string): string | null =>
  NHS[key] ?? (key.includes('@') ? null : name.toLowerCase().replace(/[^a-z0-9]+/g, '-'))

export const ROUTES = ['oral', 'injection', 'topical', 'eye', 'ear', 'nasal', 'inhaled', 'vaginal']
/** An entry is keyed "<ingredient>", or "<ingredient>@<route>" for the data about one route. */
export function splitKey(key: string): { id: string; route?: string } {
  const [id, route] = key.split('@')
  if (route !== undefined && !ROUTES.includes(route)) throw new Error(`unknown route in ${key}`)
  return { id, route }
}

export interface Doc {
  type: 'nhs' | 'openfda' | 'other'
  url: string
  label: string
  /** named text sections; quotes are searched in these */
  sections: Record<string, string>
}

export const SIDE_DIR = join(ROOT, 'data', 'curated', 'side-effects')
export const FIELDS = ['common', 'serious', 'careful'] as const
export type Field = (typeof FIELDS)[number]
export const squash = (s: string) => s.replace(/\s+/g, ' ').trim()
