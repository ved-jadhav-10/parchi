import { useEffect } from 'react'

const savingData = () => !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData

/**
 * Gets the list ready before it is asked for: once the browser has nothing else to do, or as soon as a link to it is
 * pointed at or focused. Not when the visitor is saving data.
 */
export function useListWarmup(waiting: boolean, warm: () => void) {
  useEffect(() => {
    if (!waiting || savingData()) return
    const near = (e: Event) => {
      if ((e.target as Element).closest('a[href="#list"]')) warm()
    }
    let cancel = () => {}
    const whenIdle = () => {
      if ('requestIdleCallback' in window) {
        const id = requestIdleCallback(warm, { timeout: 5000 })
        cancel = () => cancelIdleCallback(id)
      } else {
        const id = setTimeout(warm, 1500)
        cancel = () => clearTimeout(id)
      }
    }
    document.addEventListener('pointerover', near)
    document.addEventListener('focusin', near)
    if (document.readyState === 'complete') whenIdle()
    else addEventListener('load', whenIdle)
    return () => {
      document.removeEventListener('pointerover', near)
      document.removeEventListener('focusin', near)
      removeEventListener('load', whenIdle)
      cancel()
    }
  }, [waiting, warm])
}
