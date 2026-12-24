// Keeps FlipTag working offline. Online, it always picks up the newest version you upload.
const CACHE = 'fliptag-v1';
const FILES = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  // only touch FlipTag's own caches: other apps can share this GitHub address
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('fliptag-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  const key = r.mode === 'navigate' ? './' : r;
  const fresh = fetch(r).then(async res => {
    if (res.ok) { const c = await caches.open(CACHE); await c.put(key, res.clone()); }
    return res;
  });
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith((async () => {
    const saved = await (await caches.open(CACHE)).match(key);
    if (!saved) return fresh;
    // on a weak signal, open the saved copy after 2.5 seconds
    const slow = new Promise(ok => setTimeout(() => ok(saved), 2500));
    return Promise.race([fresh.catch(() => saved), slow]);
  })());
});
