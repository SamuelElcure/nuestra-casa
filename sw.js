// Abre al instante con la copia guardada y, por detrás, trae la versión nueva para la próxima vez.
// version.json nunca se guarda: así la app sabe siempre si hay versión nueva y lo avisa.
const CACHE = 'nuestra-casa-v32';
const BASE = ['./', 'index.html', 'app.js', 'manifest.webmanifest', 'icons/ps-192.png', 'icons/ps-apple-touch.png',
  'fuentes/nunito-latin-400-normal.woff2', 'fuentes/nunito-latin-600-normal.woff2', 'fuentes/nunito-latin-700-normal.woff2', 'fuentes/nunito-latin-800-normal.woff2',
  'fuentes/caveat-latin-500-normal.woff2', 'fuentes/caveat-latin-700-normal.woff2', 'fuentes/kalam-latin-400-normal.woff2', 'fuentes/kalam-latin-700-normal.woff2'];

self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(BASE.map((u) => new URL(u, self.registration.scope).href))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== 'casa-fotos').map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.endsWith('version.json')) return;
  const clave = url.origin + url.pathname;   // sin «?v=…»: una sola copia por archivo
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const guardada = await c.match(clave);
    const red = fetch(e.request).then((r) => { if (r.ok) c.put(clave, r.clone()); return r; }).catch(() => guardada);
    return guardada || red;
  }));
});

// Avisos al móvil: notas, propuestas y el «hoy te toca» de la mañana.
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { texto: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.titulo || 'Nuestra casa', {
    body: d.texto || '', tag: d.tag || undefined, renotify: !!d.tag, lang: 'es',
    icon: new URL('icons/ps-192.png', self.registration.scope).href, badge: new URL('icons/ps-192.png', self.registration.scope).href,
    data: { ir: d.ir || '' }
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const ir = (e.notification.data && e.notification.data.ir) || '';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((ws) => {
    const w = ws.find((c) => c.url.startsWith(self.registration.scope));
    if (w) { if (ir) w.postMessage({ ir: ir }); return w.focus(); }
    return self.clients.openWindow(self.registration.scope + (ir ? '#' + ir : ''));
  }));
});
