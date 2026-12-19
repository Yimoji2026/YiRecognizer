// 完全オフライン用 Service Worker。データ/フォントを差し替えたら CACHE の番号を上げてください。
const CACHE = 'yi-recognizer-v4';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
const OPTIONAL = ['table.csv','table.tsv','table.json','table.txt','data.csv','data.json',
                  'yi.woff2','yi.ttf','yi.otf','font.woff2','font.ttf','font.otf'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(CORE);
    await Promise.all(OPTIONAL.map(async n => {
      try {
        const r = await fetch(n, {cache: 'reload'});
        if (r.ok && !(r.headers.get('content-type') || '').includes('text/html')) await c.put(n, r);
      } catch (_) {}
    }));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith((async () => {
    const hit = await caches.match(e.request, {ignoreSearch: true});
    if (hit) return hit;
    try { return await fetch(e.request); }
    catch (_) { return e.request.mode === 'navigate' ? caches.match('index.html') : Response.error(); }
  })());
});
