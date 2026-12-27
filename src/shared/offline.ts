// The page's side of working offline: starting the worker, and saying when a new version is waiting.

export const UPDATE_CHANNEL = 'parchi-update'

let ready = false
let registration: ServiceWorkerRegistration | undefined
const listeners = new Set<() => void>()
const keepers = new Set<() => boolean>()

function announce() {
  ready = true
  for (const changed of listeners) changed()
}

export const updateReady = {
  subscribe(changed: () => void) {
    listeners.add(changed)
    return () => void listeners.delete(changed)
  },
  get: () => ready,
}

/** `keep` puts away what a reload would lose, and says whether it could. */
export function beforeUpdateReload(keep: () => boolean): () => void {
  keepers.add(keep)
  return () => void keepers.delete(keep)
}

/** Reloads into the new version, only when the person asks. False, and nothing done, if the list could not be kept. */
export function reloadForUpdate(): boolean {
  for (const keep of keepers) if (!keep()) return false
  const waiting = registration?.waiting
  if (!waiting) {
    location.reload()
    return true
  }
  let reloading = false
  const reload = () => {
    if (reloading) return
    reloading = true
    location.reload()
  }
  navigator.serviceWorker.addEventListener('controllerchange', reload)
  setTimeout(reload, 3000)
  waiting.postMessage({ type: 'skipWaiting' })
  return true
}

/** The scripts and styles this page is made of. */
const parts = () =>
  [...document.querySelectorAll<HTMLScriptElement>('script[src]')]
    .map((s) => s.src)
    .concat([...document.querySelectorAll<HTMLLinkElement>('link[rel=stylesheet]')].map((l) => l.href))

/**
 * A waiting worker means a new version only if this page is not already made of its files. If it is, the worker may
 * take over at once, so that this release is also the one that opens without a connection.
 */
function consider(worker: ServiceWorker) {
  const channel = new MessageChannel()
  channel.port1.onmessage = ({ data }) => {
    if (data === false) announce()
    else worker.postMessage({ type: 'skipWaiting' })
  }
  worker.postMessage({ type: 'has', urls: parts() }, [channel.port2])
}

function watch(found: ServiceWorkerRegistration) {
  registration = found
  if (found.waiting && navigator.serviceWorker.controller) consider(found.waiting)
  const follow = (next: ServiceWorker | null) =>
    next?.addEventListener('statechange', () => {
      // with no controller this is the first install, not an update
      if (next.state === 'installed' && navigator.serviceWorker.controller) consider(next)
    })
  // the browser may have found the new one before this was called
  follow(found.installing)
  found.addEventListener('updatefound', () => follow(found.installing))
}

const check = () => void registration?.update().catch(() => {})

let started = false

/** Called once the page can be used, so that nothing here competes with getting it ready. */
export function startOffline() {
  if (started) return
  started = true
  // a data or reader file that no longer matches this page means a newer release is out
  new BroadcastChannel(UPDATE_CHANNEL).onmessage = () => {
    announce()
    check()
  }
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  const register = async () => {
    const found = await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`)
    if (!found) return
    watch(found)
    // on the next visit, not whenever the browser gets round to it
    void found.update().catch(() => {})
    const { active } = await navigator.serviceWorker.ready
    active?.postMessage({ type: 'used', urls: performance.getEntriesByType('resource').map((e) => e.name) })
    // an installed app can stay open for days
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && check())
    addEventListener('vite:preloadError', check)
  }
  const soon = window.requestIdleCallback ?? ((run: () => void) => setTimeout(run, 1000))
  // blocked or unsupported: the app works as before, only not offline
  soon(() => void register().catch(() => {}))
}
