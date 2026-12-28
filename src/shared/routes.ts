// The form to route mapping of brands.json, kept here so checks need not load 1 MB of brands.
// routes.test.ts fails if the two drift apart.
export const FORM_ROUTE: Record<string, string> = {
  capsule: 'oral', cream: 'topical', dry_syrup: 'oral', dusting_powder: 'topical', ear_drops: 'otic',
  eye_drops: 'ophthalmic', eye_ear_drops: 'ophthalmic', eye_ointment: 'ophthalmic', gel: 'topical', inhalation_capsule: 'inhaled', inhaler: 'inhaled',
  injection: 'parenteral', kit: 'oral', lotion: 'topical', lozenge: 'oral', nasal_drops: 'nasal', nasal_spray: 'nasal',
  ointment: 'topical', oral_drops: 'oral', oral_gel: 'oral', oral_solution: 'oral', oromucosal: 'topical', other: 'other', patch: 'transdermal',
  powder: 'oral', rectal: 'rectal', respules: 'inhaled', shampoo: 'topical', soap: 'topical', spray: 'topical',
  suspension: 'oral', syrup: 'oral', tablet: 'oral', topical_solution: 'topical', vaginal: 'vaginal',
}

/** Skin, eye, ear, nose and vaginal products. An unknown form counts as taken by mouth, so nothing is skipped by guess. */
const LOCAL_ROUTES = new Set(['topical', 'ophthalmic', 'otic', 'nasal', 'vaginal'])

export const routeOf = (form: string | undefined): string => (form && FORM_ROUTE[form]) || 'other'
export const isSystemic = (form: string | undefined): boolean => !LOCAL_ROUTES.has(routeOf(form))
