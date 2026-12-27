import { useEffect, useState } from 'react'
import { loadSideEffects, type AyurvedaData, type SideEffectsData } from '../../shared/data'
import { loadHerbSafety } from '../../shared/data/herb-safety'
import type { HerbSafety } from './view'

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
