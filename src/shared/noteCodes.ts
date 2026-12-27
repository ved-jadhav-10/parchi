/** Every Note.code the app emits. Lives in shared so that i18n can require a message for each one. */
export type NoteCode =
  | 'not_identified'
  | 'read_as' // raw, name
  | 'read_as_unlisted_word' // raw, name, words: the extra words often mean a different composition
  | 'read_as_maybe_missing' // raw, name (nearest): not identified, may be a brand the data does not have; see candidates
  | 'strength_assumed' // name: strength not written, one of several shown
  | 'strength_variants' // names: also sold in other strengths
  | 'strength_not_found' // name, strength
  | 'form_not_found' // form, name, matched_form
  | 'form_assumed' // name, matched_form: no form was typed, and a tablet may have been meant
  | 'look_alike' // names
  | 'incomplete_composition' // the source lists at most two ingredients
  | 'discontinued' // alternatives?: brands with the same composition
  | 'generic_strength_missing'
  | 'ambiguous_name' // name: one name is used for several plants; see candidates
  | 'herb_known_product_unknown' // name: the herb is known, this product is not, so it may hold more
  | 'variant_not_listed' // name (the listed one), words: this variant is not listed and may differ
  | 'ayurvedic_not_found' // no params: looks like an Ayurvedic preparation that the data does not have
  | 'also_a_medicine' // name: the same name is also a medicine listing; see candidates
  | 'saved_changed' // a saved item no longer matches what was confirmed, so it is asked about again
