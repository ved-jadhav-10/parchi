// Fetches what the check needs. A table that fails to load is left out, and coverage says so.
import { loadAyurveda, loadBanned, loadDdi, loadHerbSafety, loadIngredients, loadInteractionRules } from '../../shared/data'
import type { IdentifiedItem } from '../../shared/types'
import { confirmedLines } from './lines'
import type { CrossCheckData } from './types'

const optional = <T>(load: Promise<T>): Promise<T | undefined> => load.catch(() => undefined)

/** DDInter is only fetched once two or more confirmed items could interact. Ingredients are required. */
export async function loadCrossCheckData(items: IdentifiedItem[]): Promise<CrossCheckData> {
  const lines = confirmedLines(items)
  const medicines = lines.filter((l) => l.ingredients.length > 0)
  const herbal = lines.length > medicines.length
  const [ingredients, rules, ddi, banned, herbSafety, ayurveda] = await Promise.all([
    loadIngredients(),
    optional(loadInteractionRules()),
    medicines.length > 1 ? optional(loadDdi()) : undefined,
    medicines.length > 0 ? optional(loadBanned()) : undefined,
    herbal ? optional(loadHerbSafety()) : undefined,
    herbal ? optional(loadAyurveda()) : undefined,
  ])
  return { ingredients, rules, ddi, banned, herbSafety, ayurveda }
}
