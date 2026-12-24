// Keeps the whole app on the device. The page is one file, so an update is all or nothing:
// a new version downloads in the background and is used the next time the app opens.
const CACHE = 'arcadia-5fb34ab8a1b6'
const FILES = ["./","./icon-180.png","./icon-192.png","./icon-512.png","./manifest.webmanifest"]

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()))
})
// The airplane button asks for everything to be downloaded again. addAll changes nothing unless every file arrives.
self.addEventListener('message', e => {
  if (e.data !== 'store') return
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => e.ports[0].postMessage(true), () => e.ports[0].postMessage(false)))
})
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('arcadia-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()))
})
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.endsWith('/games.html')) return
  const key = e.request.mode === 'navigate' ? './' : e.request
  e.respondWith(caches.open(CACHE).then(c => c.match(key, { ignoreSearch: true })).then(hit => hit || fetch(e.request)))
})
