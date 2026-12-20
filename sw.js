// Service worker: guarda el juego para jugar sin conexión. Sube VERSION al cambiar archivos.
const VERSION = 'kinzo-v4';
const ARCHIVOS = ['./', 'index.html', 'config.js', 'game.js', 'pwa.js', 'manifest.webmanifest',
  'assets/engranaje-cobre.png', 'assets/piedra-de-la-forja.png', 'assets/kinzo-retrato.png', 'assets/pikra.png', 'assets/tic.png', 'assets/forja-taller.png',
  'iconos/icono-192.png', 'iconos/icono-512.png', 'iconos/icono-512-maskable.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Red primero (para recibir actualizaciones); si no hay conexión, la copia guardada.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(fetch(req).then(r => {
    if (r.ok) { const copia = r.clone(); caches.open(VERSION).then(c => c.put(req, copia)); }
    return r;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
