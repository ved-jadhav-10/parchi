// The offline worker. scripts/offline-plugin.ts puts the list of this build's files on the first line.
//
// One rule keeps old code and new data apart: everything cached is named by its content, either in its file name
// (/assets) or in its address (/data/x.json?v=hash), so a cached answer can never belong to another release.
// index.html and the scan reader files have fixed names, so they are checked against this build's hashes.
/* global BUILD */

const APP = 'parchi-app-'
const VENDOR = 'parchi-vendor-'
const app = APP + BUILD.version
const vendor = VENDOR + BUILD.vendorVersion
const address = (url) => new URL(url, self.registration.scope).href
const listed = new Map([...BUILD.core, ...BUILD.extra, ...BUILD.scan].map(([url, sha]) => [address(url), sha]))
const vendorRoot = address('vendor/')
const saveData = () => !!self.navigator.connection?.saveData
const MATCH = { ignoreVary: true }

async function intact(response, sha) {
  if (!sha) return true
  const digest = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer())
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('').startsWith(sha)
}

const contentNamed = (url) => url.includes('/assets/') || url.includes('?v=')

/** Any release's copy of a content-named file is the same file. */
async function cached(url) {
  const own = await (await caches.open(app)).match(url, MATCH)
  if (own || !contentNamed(url)) return own
  for (const name of await caches.keys()) {
    if (!name.startsWith(APP)) continue
    const hit = await (await caches.open(name)).match(url, MATCH)
    if (hit) return hit
  }
}

/** Puts one of this build's files in its cache, from an earlier release if it has not changed. */
async function keep(url) {
  const cache = await caches.open(app)
  if (await cache.match(url, MATCH)) return
  const sha = listed.get(url)
  let response = contentNamed(url) ? await cached(url) : undefined
  if (!response) {
    response = await fetch(url, { cache: contentNamed(url) ? 'default' : 'no-cache', priority: 'low' })
    if (!response.ok || response.redirected || !(await intact(response, sha))) throw new Error('Not this release: ' + url)
  }
  await cache.put(url, response)
}

/** A few at a time, so that what the person is doing is not held up. */
async function keepAll(urls) {
  const queue = [...urls]
  const next = async () => {
    while (queue.length) await keep(queue.shift())
  }
  await Promise.all([next(), next()])
}

// All or nothing: a release that could not be fetched whole does not take over, and is tried again later.
self.addEventListener('install', (event) => {
  const files = saveData() ? BUILD.core : [...BUILD.core, ...BUILD.extra]
  event.waitUntil(keepAll(files.map(([url]) => address(url))))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys()
      // the release before this one stays, for a tab that still has it open
      const earlier = names.filter((n) => n.startsWith(APP) && n !== app).slice(-1)
      for (const name of names) {
        const mine = name.startsWith(APP) || name.startsWith(VENDOR)
        if (mine && name !== app && name !== vendor && !earlier.includes(name)) await caches.delete(name)
      }
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('message', (event) => {
  const { type, urls } = event.data ?? {}
  if (type === 'skipWaiting') void self.skipWaiting()
  // is the page that asks made of this release's files?
  if (type === 'has') event.ports[0]?.postMessage(urls.every((url) => listed.has(url)))
  // what the page used before this worker was looking after it
  if (type === 'used') event.waitUntil(keepAll(urls.filter((url) => listed.has(url))).catch(() => {}))
})

/** The new release is used on the next visit; without a connection, or on one that hangs, the kept one. */
async function page(request) {
  const kept = await (await caches.open(app)).match(address('index.html'), MATCH)
  if (!kept) return fetch(request)
  try {
    const response = await fetch(request, { signal: AbortSignal.timeout(4000) })
    return response.ok ? response : kept
  } catch {
    return kept
  }
}

/** The scan reader: kept when first used. */
async function reader(event) {
  const cache = await caches.open(vendor)
  const hit = await cache.match(event.request, MATCH)
  if (hit) return hit
  const response = await fetch(event.request)
  if (!response.ok) return response
  const shas = BUILD.vendor[event.request.url.slice(vendorRoot.length)] ?? []
  let known = false
  for (const sha of shas) known ||= await intact(response, sha)
  if (!known) {
    // a newer release's file must not be run by this one's code
    new BroadcastChannel('parchi-update').postMessage('stale')
    return Response.error()
  }
  event.waitUntil(
    (async () => {
      await cache.put(event.request, response.clone()).catch(() => {})
      // someone who scans will want the PDF reader too
      if (!saveData()) await keepAll(BUILD.scan.map(([url]) => address(url))).catch(() => {})
    })(),
  )
  return response
}

/** Cache first for the files named by their content; the network first for the few that are not. */
async function file(event) {
  const { url } = event.request
  const named = contentNamed(url)
  if (named) {
    const hit = await cached(url)
    if (hit) return hit
  }
  let response
  try {
    response = await fetch(event.request)
  } catch (e) {
    const hit = await cached(url)
    if (hit) return hit
    throw e
  }
  if (response.ok && listed.has(url)) {
    const copy = response.clone()
    event.waitUntil(
      (async () => {
        if (await intact(copy, listed.get(url))) await (await caches.open(app)).put(url, copy)
      })().catch(() => {}),
    )
  }
  return response
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin || request.headers.has('range')) return
  // the film is only for when there is a connection, and is never kept
  if (request.url.startsWith(address('film/'))) return
  if (request.mode === 'navigate') {
    if ([address(''), address('index.html')].includes(url.origin + url.pathname)) event.respondWith(page(request))
  } else if (request.url.startsWith(vendorRoot)) event.respondWith(reader(event))
  else event.respondWith(file(event))
})
