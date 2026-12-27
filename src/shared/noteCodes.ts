/** Every Note.code the app emits. Lives in shared so that i18n can require a message for each one. */
export type NoteCode =
  | 'not_identified'
  | 'read_as' // raw, name
  | 'read_as_unlisted_word' // raw, name, words: the extra words often mean a different composition
  | 'read_as_maybe_missing' // raw, name (nearest): not identified, may be a brand the data does not have; see candidates
  | 'strength_assumed' // name: strength not written, the most common one shown
  | 'strength_variants' // names: also sold in other strengths
  | 'strength_not_found' // name, strength
  | 'form_not_found' // form, name, matched_form
  | 'look_alike' // names
  | 'incomplete_composition' // the source lists at most two ingredients
  | 'discontinued' // alternatives?: brands with the same composition
  | 'generic_strength_missing'
