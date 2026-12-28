import { useSyncExternalStore } from 'react'
import type { Arrival } from '../features/home'

export type Route = 'home' | 'list' | 'sources'

let arrived: Arrival = 'load'

// an entry of the history that has been shown before is marked, which tells going back from following a link
const mark = () => history.replaceState({ ...history.state, seen: true }, '')
// added when this file is loaded, so it runs before anything that draws the new page
addEventListener('popstate', () => {
  arrived = history.state?.seen ? 'history' : 'link'
  mark()
})
mark()

export const arrival = () => arrived

// popstate comes before the browser restores the scroll position, so the page to restore it in is there in time
const subscribe = (changed: () => void) => {
  addEventListener('popstate', changed)
  addEventListener('hashchange', changed)
  return () => {
    removeEventListener('popstate', changed)
    removeEventListener('hashchange', changed)
  }
}

const read = (): Route => (location.hash === '#list' ? 'list' : location.hash === '#sources' ? 'sources' : 'home')

/** Three pages, told apart by the address after #, so that the back button works with no router. */
export const useRoute = (): Route => useSyncExternalStore(subscribe, read)
