import { lazy, Suspense } from 'react'
import { Failed } from './Failed'

// Loaded when first opened. A failure stays on this page, so the typed list is not lost.
const Page = lazy(() => import('./SourcesPage').then((m) => ({ default: m.SourcesPage }), () => ({ default: Failed })))

export function Sources() {
  return (
    <Suspense fallback={null}>
      <Page />
    </Suspense>
  )
}
