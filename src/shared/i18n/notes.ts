import type { NoteCode } from '../noteCodes'
import type { Localized } from '../types'

export const noteMessages: Record<NoteCode, Localized> = {
  not_identified: { en: 'We could not identify this.', hi: 'हम इसे पहचान नहीं पाए।' },
  saved_changed: {
    en: 'What we have for this does not match what was saved. Please check it again.',
    hi: 'इसके बारे में हमारी जानकारी सेव की हुई जानकारी से नहीं मिलती। इसे दोबारा जाँच लें।',
  },
  read_as: { en: 'We read “{raw}” as {name}.', hi: 'हमने “{raw}” को {name} समझा।' },
  read_as_unlisted_word: {
    en: 'We read “{raw}” as {name}, but we do not know the word “{words}”. It often means different ingredients.',
    hi: 'हमने “{raw}” को {name} समझा, पर “{words}” शब्द हमारे पास नहीं है। ऐसे शब्द से अंदर की दवा अक्सर बदल जाती है।',
  },
  read_as_maybe_missing: { en: 'We don’t have this name. Similar names:', hi: 'यह नाम हमारे पास नहीं है। मिलते-जुलते नाम:' },
  strength_assumed: {
    en: 'You did not write the strength. {name} is one of several. Check your pack.',
    hi: 'आपने ताकत (mg) नहीं लिखी। यह कई ताकतों में आती है और {name} उनमें से एक है। अपना पैकेट देखें।',
  },
  strength_variants: { en: 'It is also sold in other strengths: {names}.', hi: 'यह दूसरी ताकत में भी मिलती है: {names}।' },
  strength_not_found: { en: 'We do not have {name} in strength {strength}. Check your pack.', hi: 'हमारे पास {name} की {strength} वाली ताकत नहीं है। अपना पैकेट देखें।' },
  form_not_found: {
    en: 'We do not have this as {form}. {name} is {matched_form}. Check that it is the same.',
    hi: 'हमारे पास यह {form} के रूप में नहीं है। {name} {matched_form} है। देख लें कि यह वही है।',
  },
  form_assumed: {
    en: 'You did not say which form. {name} is {matched_form}. Check that it is what you take.',
    hi: 'आपने रूप नहीं बताया। {name} {matched_form} है। देख लें कि आप यही लेते हैं।',
  },
  look_alike: { en: 'Names that look alike have different ingredients: {names}. Check carefully.', hi: 'मिलते-जुलते नामों में अलग दवाएँ हैं: {names}। ध्यान से देखें।' },
  incomplete_composition: { en: 'There may be more ingredients than shown. Check the pack.', hi: 'इसमें और भी चीज़ें हो सकती हैं। पैकेट देखें।' },
  discontinued: { en: 'This brand may no longer be sold.', hi: 'हो सकता है यह ब्रांड अब न बिकता हो।' },
  ambiguous_name: { en: '{name} is a name used for more than one plant. Choose the one on your pack.', hi: '{name} नाम एक से ज़्यादा पौधों का है। जो आपके पैकेट पर लिखा है, वही चुनें।' },
  herb_known_product_unknown: { en: 'We know {name}, but not this product. It may contain other things we cannot tell you about.', hi: 'हम {name} को जानते हैं, पर इस उत्पाद को नहीं। इसमें और भी चीज़ें हो सकती हैं, जिनके बारे में हम नहीं बता सकते।' },
  variant_not_listed: { en: 'We have {name}, but not the “{words}” version. Its contents may differ.', hi: 'हमारे पास {name} है, पर “{words}” वाला रूप नहीं। उसमें चीज़ें अलग हो सकती हैं।' },
  ayurvedic_not_found: { en: 'This looks like an Ayurvedic product that is not in our data.', hi: 'यह कोई आयुर्वेदिक चीज़ लगती है, जो हमारी जानकारी में नहीं है।' },
  also_a_medicine: { en: 'This name is also listed as a medicine ({name}). Choose which one you take.', hi: 'इस नाम की एक अंग्रेज़ी दवा भी है ({name})। आप जो लेते हैं, वही चुनें।' },
  generic_strength_missing: { en: 'You can check the strength on your pack.', hi: 'ताकत (mg) आप अपने पैकेट पर देख सकते हैं।' },
}

/** Used when a discontinued brand has others with the same composition. */
export const discontinuedWithAlternatives: Localized = {
  en: 'This brand may no longer be sold. Brands listed with the same ingredients: {alternatives}.',
  hi: 'हो सकता है यह ब्रांड अब न बिकता हो। इन्हीं दवाओं वाले दूसरे ब्रांड: {alternatives}।',
}
