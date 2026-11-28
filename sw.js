// Our Class Games web app: works offline and picks up new versions on its own.
// Page files are taken from the network first (so updates arrive), game files are
// named by their content, so once downloaded they are kept and served from the cache.
const SHELL = 'ocg-shell', GAMES = 'ocg-games';
self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(self.clients.claim()); });

function immutable(url) { return /\/g\/[0-9a-f]+\.bin$/.test(url.pathname) || /\/babylon-[0-9a-f]+\.js$/.test(url.pathname); }

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (immutable(url)) {
    e.respondWith(caches.open(GAMES).then(async c => {
      const hit = await c.match(url.pathname);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) c.put(url.pathname, res.clone());
      return res;
    }));
    return;
  }
  const key = url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname;
  e.respondWith(fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(SHELL).then(c => c.put(key, copy)); }
    return res;
  }).catch(() => caches.open(SHELL).then(c => c.match(key)).then(hit => hit || Response.error())));
});

// drop game files that the newest catalog no longer uses
self.addEventListener('message', e => {
  if (!e.data || e.data.type !== 'keep') return;
  const keep = new Set(e.data.paths);
  caches.open(GAMES).then(c => c.keys().then(ks => ks.forEach(k => { if (!keep.has(new URL(k.url).pathname)) c.delete(k); })));
});
