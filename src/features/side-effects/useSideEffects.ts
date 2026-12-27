import { useEffect, useState } from 'react'
import { loadSideEffects, type AyurvedaData, type SideEffectsData } from '../../shared/data'
import { loadHerbSafety } from '../../shared/data/herb-safety'
import { useI18n } from '../../shared/i18n'
import type { IdentifiedItem } from '../../shared/types'
import { isAyurvedic } from '../composition'
import { herbalView, type HerbSafety, type Notice } from './view'

export type Loaded =
  | { state: 'loading' | 'failed' }
  | { state: 'medicine'; data: SideEffectsData }
  | { state: 'herbal'; data: HerbSafety; ayurveda: AyurvedaData }

/** Fetches only the file this item needs, once; the loaders keep it. */
export function useSideEffects(ayurveda: AyurvedaData | null): Loaded {
  const [loaded, setLoaded] = useState<Loaded>({ state: 'loading' })
  useEffect(() => {
    let current = true
    const load: Promise<Loaded> = ayurveda
      ? loadHerbSafety().then((data) => ({ state: 'herbal', data: data as unknown as HerbSafety, ayurveda }))
      : loadSideEffects().then((data) => ({ state: 'medicine', data }))
    load.then(
      (next) => current && setLoaded(next),
      () => current && setLoaded({ state: 'failed' }),
    )
    return () => {
      current = false
    }
  }, [ayurveda])
  return loaded
}

/** The notices about metals and toxic plants for any item, for places that show nothing else about side effects. */
export function useHazards(ayurveda: AyurvedaData | null, needed: boolean): (item: IdentifiedItem) => Notice[] {
  const { lang } = useI18n()
  const [safety, setSafety] = useState<HerbSafety | null>(null)
  useEffect(() => {
    // if it does not load, the check of the list says that herbs could not be checked
    if (needed) loadHerbSafety().then((data) => setSafety(data as unknown as HerbSafety), () => {})
  }, [needed])
  return (item) => {
    if (!safety || !ayurveda || !isAyurvedic(item.kind)) return []
    const view = herbalView(lang, item, ayurveda, safety)
    return view && 'hazards' in view ? view.hazards : []
  }
}
