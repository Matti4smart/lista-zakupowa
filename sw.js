// Aplikacja otwiera się z pamięci telefonu (także bez zasięgu), a nową wersję dociąga w tle.
const V = 'koszyk-1';
const PLIKI = ['./', 'index.html', 'app.js', 'dane.js', 'manifest.json', 'icons/icon-192.png', 'fonts/figtree-latin.woff2', 'fonts/figtree-latin-ext.woff2'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(PLIKI)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('koszyk-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(caches.open(V).then(async c => {
    const hit = await c.match(r, { ignoreSearch: true });
    const net = fetch(r).then(x => { if (x.ok) c.put(r, x.clone()); return x; });
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net.catch(() => r.mode === 'navigate' ? c.match('index.html') : Response.error());
  }));
});
