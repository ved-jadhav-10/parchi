import type { Localized } from '../types'

const l = (en: string, hi: string): Localized => ({ en, hi })
const same = (s: string) => l(s, s)

/** Units other than mg. Symbols stay as printed on packs. */
export const unitNames: Record<string, Localized> = {
  mcg: same('mcg'),
  percent_ww: same('% w/w'),
  iu: same('IU'),
  'i.u': same('IU'),
  'iu/ml': same('IU/ml'),
  'iu/gm': same('IU/g'),
  'u/ml': same('U/ml'),
  'mcg/spray': l('mcg in each spray', 'mcg हर स्प्रे में'),
  mg_per_1g: l('mg in each gram', 'mg हर ग्राम में'),
  'mg_i/ml': same('mg iodine/ml'),
  ml: same('ml'),
  ppm: same('ppm'),
  units: l('units', 'यूनिट'),
  million_iu: l('million IU', 'मिलियन IU'),
  miu: l('million IU', 'मिलियन IU'),
  million_spores: l('million spores', 'मिलियन spores'),
  millionspores: l('million spores', 'मिलियन spores'),
  billion_spores: l('billion spores', 'बिलियन spores'),
  million_cells: l('million cells', 'मिलियन कोशिकाएँ'),
  billion_cells: l('billion cells', 'बिलियन कोशिकाएँ'),
  billion_cfu: l('billion CFU', 'बिलियन CFU'),
  lf: same('Lf'),
  au: same('AU'),
  cu: same('CU'),
  pfu: same('PFU'),
  ffu: same('FFU'),
  elisa: same('ELISA units'),
  'd_-_antigen_units': same('D-antigen units'),
  lac_units: same('lac units'),
}
