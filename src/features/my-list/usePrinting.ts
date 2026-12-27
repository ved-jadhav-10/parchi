import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'

/**
 * True while the browser is printing, whether from our button or its own menu. The printed sheet is only put in the
 * page then, so the screen never holds a second copy of the list.
 */
export function usePrinting(): boolean {
  const [printing, setPrinting] = useState(false)
  useEffect(() => {
    const media = matchMedia('print')
    // the sheet has to be there before the browser lays out the page
    const set = (value: boolean) => flushSync(() => setPrinting(value))
    const start = () => set(true)
    const end = () => set(false)
    const change = () => set(media.matches)
    addEventListener('beforeprint', start)
    addEventListener('afterprint', end)
    media.addEventListener('change', change)
    return () => {
      removeEventListener('beforeprint', start)
      removeEventListener('afterprint', end)
      media.removeEventListener('change', change)
    }
  }, [])
  return printing
}
