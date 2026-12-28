import { lazy, Suspense } from 'react'
import facts from './facts.json'
import { Failed } from './Failed'

/** The counts the Sources page gives, for other pages to show. */
export const sourceFacts = facts

// Loaded when first opened. A failure stays on this page, so the typed list is not lost.
const Page = lazy(() => import('./SourcesPage').then((m) => ({ default: m.SourcesPage }), () => ({ default: Failed })))

export function Sources() {
  return (
    <Suspense fallback={null}>
      <Page />
    </Suspense>
  )
}
