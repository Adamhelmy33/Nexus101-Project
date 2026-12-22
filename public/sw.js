/* Nexus 101 service worker: makes the site installable as an app.
   - Pages always come from the network, so students get a new version as soon
     as it is deployed. With no connection they see offline.html.
   - Files in /assets have a new name in every build, so they are safe to keep.
   - Supabase, Google Forms and every other site are never touched or stored. */
const CACHE = 'nexus-v1'
const MAX_ASSETS = 80
const PRECACHE = ['/offline.html', '/icons/icon-192.png']

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

async function store(request, response) {
  const cache = await caches.open(CACHE)
  await cache.put(request, response)
  const assets = (await cache.keys()).filter((r) => new URL(r.url).pathname.startsWith('/assets/'))
  await Promise.all(assets.slice(0, Math.max(0, assets.length - MAX_ASSETS)).map((r) => cache.delete(r)))
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('/offline.html')))
    return
  }

  if (url.pathname.startsWith('/assets/')) {
    event.respondWith((async () => {
      const hit = await caches.match(request)
      if (hit) return hit
      const response = await fetch(request)
      // Vercel answers a missing file with index.html; never keep that.
      const type = response.headers.get('content-type') || ''
      if (response.ok && !type.includes('text/html')) {
        event.waitUntil(store(request, response.clone()).catch(() => {}))
      }
      return response
    })())
    return
  }

  if (PRECACHE.includes(url.pathname)) {
    event.respondWith(fetch(request).catch(() => caches.match(request)))
  }
})
