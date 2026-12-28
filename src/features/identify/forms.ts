export const SOLID_FORMS = new Set(['tablet', 'capsule'])
export const LIQUID_FORMS = new Set(['syrup', 'suspension', 'dry_syrup', 'oral_solution', 'oral_drops', 'oral_gel'])

/** Which form is put forward first. A dry powder capsule ranks with capsules, under whose name it is often asked for. */
export const formRank = (form: string): number =>
  SOLID_FORMS.has(form) || form === 'inhalation_capsule' ? 0 : LIQUID_FORMS.has(form) ? 1 : 2
