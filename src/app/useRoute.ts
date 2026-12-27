import { useSyncExternalStore } from 'react'

const subscribe = (changed: () => void) => {
  addEventListener('hashchange', changed)
  return () => removeEventListener('hashchange', changed)
}

/** Two pages, told apart by the address after #, so that the back button works with no router. */
export const useRoute = (): 'list' | 'sources' => useSyncExternalStore(subscribe, () => (location.hash === '#sources' ? 'sources' : 'list'))
