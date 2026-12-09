// Service worker mínimo: abre rápido e mostra o catálogo já visto quando o sinal cai.
// Nunca guarda chamadas ao Supabase (pedidos, painel): só o "casco" do site e as fotos.
const VERSAO = 'bmq-v1'
const CASCO = ['/', '/manifest.webmanifest', '/favicon.svg', '/icon-192.png']

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(CASCO)).then(() => self.skipWaiting()))
})
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSAO).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', (e) => {
  const req = e.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== self.location.origin) return // Supabase, fontes: direto na rede
  if (req.mode === 'navigate') { // páginas: rede primeiro, cache como reserva
    e.respondWith(fetch(req).then((r) => { caches.open(VERSAO).then((c) => c.put('/', r.clone())); return r }).catch(() => caches.match('/')))
    return
  }
  e.respondWith(caches.match(req).then((hit) => {
    const rede = fetch(req).then((r) => { if (r.ok) caches.open(VERSAO).then((c) => c.put(req, r.clone())); return r }).catch(() => hit)
    return hit || rede
  }))
})

// Aviso de pré-reserva nova (Web Push)
self.addEventListener('push', (e) => {
  const d = e.data ? e.data.json() : {}
  e.waitUntil(self.registration.showNotification(d.title || 'Bem Me Quer', {
    body: d.body || '', icon: '/icon-192.png', badge: '/icon-192.png', data: { url: d.url || '/admin' },
  }))
})
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const url = (e.notification.data && e.notification.data.url) || '/admin'
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((ws) => {
    for (const w of ws) if ('focus' in w) { w.navigate(url); return w.focus() }
    return self.clients.openWindow(url)
  }))
})
