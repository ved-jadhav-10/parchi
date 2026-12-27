// Which world an input belongs to: medicines, Ayurveda, or both.
import type { IdentifiedItem } from '../../shared/types'
import { candidateOf, type AyurvedaMatcher, type Candidate } from './ayurveda'
import { DEVANAGARI } from './devanagari'
import { note } from './notes'
import type { MedicineMatcher } from './resolve'

const asCandidate = (item: IdentifiedItem): Candidate => ({
  name: item.name!, ...(item.form ? { form: item.form } : {}), kind: item.kind,
  ingredients: item.ingredients.map((i) => ({ ...i })),
})

export function combinedIdentify(medicines: MedicineMatcher, ayurveda: AyurvedaMatcher): (input: string) => IdentifiedItem {
  return (input) => {
    const raw = input.trim()
    const found = ayurveda.match(raw)
    // Hindi Ayurvedic names are listed spellings, so a brand transliteration does not compete with them.
    const listedMedicine = !DEVANAGARI.test(raw) && medicines.isListedName(raw)

    if (found?.how === 'exact') {
      const item = ayurveda.item(raw, found)
      if (!listedMedicine) return item
      const medicine = medicines.identify(raw)
      if (!medicine.name) return item
      return {
        ...item, status: 'confirm', notes: [...item.notes, note('also_a_medicine', { name: medicine.name })],
        candidates: [...(item.candidates.length ? item.candidates : found.entities.map(candidateOf)), asCandidate(medicine)],
      }
    }
    if (listedMedicine) return medicines.identify(raw)
    if (found?.how === 'close' || found?.how === 'variant' || (found?.how === 'part' && found.maker)) {
      const item = ayurveda.item(raw, found)
      // A medicine that was also close stays on offer.
      const medicine = medicines.identify(raw)
      return medicine.name && item.name ? { ...item, candidates: [...item.candidates, asCandidate(medicine)] } : item
    }
    const unlisted = ayurveda.notFound(raw)
    if (found?.how === 'part') {
      const medicine = medicines.identify(raw)
      return medicine.name && !unlisted ? medicine : ayurveda.item(raw, found)
    }
    return unlisted ?? medicines.identify(raw)
  }
}
