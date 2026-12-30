// The page comes from the network when there is one, and from this copy when there is none or it is slow.
const CACHE = 'solar-eb9df6e32a9f';
const THREE = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/0.160.0/three.min.js';
const FONTS = 'https://fonts.googleapis.com/css2?family=Karantina:wght@700&family=Assistant:wght@400;600;700&display=swap';

async function fonts(cache) {
  const res = await fetch(FONTS);
  if (!res.ok) return;
  const css = await res.clone().text();
  await cache.put(FONTS, res);
  await cache.addAll([...new Set(css.match(/https:\/\/fonts\.gstatic\.com\/[^)'"]+/g) || [])]);
}

self.addEventListener('install', e => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  await cache.addAll([
    ...['./', 'manifest.webmanifest', 'icons/180.png', 'icons/192.png'].map(u => new Request(u, { cache: 'reload' })),
    THREE,
  ]);
  await fonts(cache).catch(() => {}); // the page reads well without them
  await cache.add(new Request('earth-data.js', { cache: 'reload' })).catch(() => {}); // the maps of Earth's history
  for (const f of ['cities', 'people']) await cache.add(new Request(`earth/${f}.js`, { cache: 'reload' })).catch(() => {});
  await cache.add(new Request('voice/list.js', { cache: 'reload' })).catch(() => {});
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('solar-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

async function page(request) {
  const cache = await caches.open(CACHE);
  const net = fetch(request.url, { cache: 'no-cache' }).then(async res => {
    if (!res.ok) throw new Error(res.status);
    await cache.put('./', res.clone());
    return res;
  });
  net.catch(() => {});
  const slow = new Promise((_, no) => setTimeout(() => no(new Error('slow')), 4000));
  try { return await Promise.race([net, slow]); }
  catch { return (await cache.match('./', { ignoreVary: true })) || net; }
}

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  if (r.mode === 'navigate') { e.respondWith(page(r)); return; }
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(r, { ignoreVary: true });
    if (hit) return hit;
    const res = await fetch(r);
    if (res.ok && /\/(earth|voice)\//.test(r.url)) c.put(r, res.clone()).catch(() => {}); // a place once visited, or a sentence once heard, works offline too
    return res;
  }));
});
