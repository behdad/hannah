// Offline support (as in Eneri's sw.js), so the app opens and plays with no
// connection, and so Chrome on Android offers to install it.
//
// The page (index.html) is fetched network-first, so a new deploy shows up
// right away.  Every other app URL carries ?v=<content hash>
// (scripts/bust.mjs): a cached copy at that exact URL is that very file, so
// it's served from the cache without asking the network.  Every good
// response is cached under its exact URL, and older versions of the same
// file are dropped, so offline loads get the set from the last visit.  On a
// connection that barely works, the page waits a few seconds (SLOW) for the
// network, then opens from the copy.  Google Fonts: cache first.

const CACHE = 'hannah-v1';
const CORE = ['./', 'index.html'];
const SLOW = 3000; // ms

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    // Only this app's old caches: behdad.org's other apps share the origin's cache store.
    .then(keys => Promise.all(keys.filter(k => k.startsWith('hannah-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function dropOlderVersions(cache, url) {
  const path = new URL(url).pathname;
  for (const req of await cache.keys()) {
    if (new URL(req.url).pathname === path && req.url !== url) await cache.delete(req);
  }
}

const genuine = res => res.ok && res.type === 'basic' && !res.redirected;

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  const isFont = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (url.origin !== location.origin && !isFont) return;
  // Only this app's files (the service worker's scope is /hannah/ anyway).
  if (!isFont && !url.pathname.startsWith(new URL('./', location).pathname)) return;

  e.respondWith(caches.open(CACHE).then(async cache => {
    if (isFont) {
      // (An opaque copy can't answer a CORS request, as a font's is: fetch it again.)
      const cached = await cache.match(e.request);
      if (cached && !(cached.type === 'opaque' && e.request.mode === 'cors')) return cached;
      const res = await fetch(e.request);
      if (res.ok || res.type === 'opaque') cache.put(e.request, res.clone());
      return res;
    }
    if (url.searchParams.has('v')) {
      const cached = await cache.match(e.request);
      if (cached) return cached;
    }
    // The network.  Only the app's own answer is kept: not a redirect or a
    // Wi-Fi login page standing in for it.
    const fromNet = fetch(e.request, { cache: 'no-cache' }).then(async res => {
      if (genuine(res)) {
        await cache.put(e.request, res.clone());
        e.waitUntil(dropOlderVersions(cache, e.request.url));
      }
      return res;
    });
    e.waitUntil(fromNet.catch(() => {}));
    const lastResort = async () => (await cache.match(e.request, { ignoreSearch: true }))
      || (e.request.mode === 'navigate' && await cache.match('index.html'))
      || Response.error();
    const copy = (await cache.match(e.request)) || (e.request.mode === 'navigate' && await cache.match('index.html'));
    if (!copy) return fromNet.catch(lastResort);
    return Promise.race([
      fromNet.then(res => genuine(res) ? res : copy, () => copy),
      new Promise(r => setTimeout(() => r(copy), SLOW)),
    ]);
  }));
});
