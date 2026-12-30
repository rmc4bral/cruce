// Guarda la app y el catálogo para poder consultarlos sin señal.
const CACHE = 'cruce-{{V}}'
const ARCHIVOS = "{{ARCHIVOS}}"
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(async c => {
  for (let i = 0; i < ARCHIVOS.length; i += 8) await c.addAll(ARCHIVOS.slice(i, i + 8))
  await self.skipWaiting()
})))
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('cruce-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())))
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return
  if (e.request.mode === 'navigate') return e.respondWith(fetch(e.request).catch(() => caches.match('./')))
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)))
})
