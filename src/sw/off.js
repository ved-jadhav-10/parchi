// The way out. A build made with PARCHI_SW=off publishes this as /sw.js: every browser that has the offline worker
// picks it up on its next visit, and it removes itself and everything it kept. It reloads nothing.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) if (name.startsWith('parchi-')) await caches.delete(name)
      await self.registration.unregister()
    })(),
  )
})
