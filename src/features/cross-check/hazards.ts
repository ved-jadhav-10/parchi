// Metals, toxic plants and the like inside an Ayurvedic item.
import type { AyurvedaData } from '../../shared/data'
import { matchesHazard } from '../../shared/hazards'
import { indexes, mergeSources, type Line } from './lines'
import type { CrossCheckData, Finding } from './types'

interface Part { name: string; herb?: string | null; latin?: string; element?: string }
interface RawPart { name: string | { en: string }; herb?: string | null; latin?: string; element?: string }
interface RawEntry { ingredients?: RawPart[]; minerals?: RawPart[]; contains_alcohol?: boolean; latin?: string }

/** What an item is made of, as far as the data says. */
function partsOf(line: Line, ayurveda: AyurvedaData | undefined): { parts: Part[]; alcohol: boolean } {
  const { item } = line
  const id = item.ayurveda_id
  const recipe = (id ? (ayurveda?.formulations[id] ?? ayurveda?.products[id]) : undefined) as RawEntry | undefined
  const listed = [...(recipe?.ingredients ?? []), ...(recipe?.minerals ?? [])]
    .map((p) => ({ ...p, name: typeof p.name === 'string' ? p.name : p.name.en }))
  const herbs: Part[] = item.herbs.map((herb) => {
    const entry = ayurveda?.herbs[herb] as (RawEntry & { name: { en: string } }) | undefined
    return { herb, name: entry?.name.en ?? herb, latin: entry?.latin }
  })
  // A plant known only by its botanical name has no herb id.
  const plant: Part[] = item.kind === 'herb' && !item.herbs.length && item.name ? [{ name: item.name, latin: item.name }] : []
  return { parts: [...listed, ...herbs, ...plant], alcohol: !!recipe?.contains_alcohol }
}

export function hazardFindings(lines: Line[], data: CrossCheckData): Finding[] {
  const ayurvedic = lines
    .filter((l) => l.ingredients.length === 0)
    .map((line) => ({ line, ...partsOf(line, data.ayurveda) }))
  return (data.herbSafety?.hazards ?? []).flatMap((hazard) => {
    const found = ayurvedic.filter((a) => matchesHazard(hazard.match, { parts: a.parts, contains_alcohol: a.alcohol })).map((a) => a.line)
    if (!found.length) return []
    return [{
      code: 'hazard' as const, id: `hazard:${hazard.id}`, severity: 'notice' as const, evidence: hazard.evidence,
      items: indexes(found), ingredients: [], herbs: [], hazardId: hazard.id, sources: mergeSources([hazard.sources]),
    }]
  })
}
