// 完全オフライン用 Service Worker。データ/フォントを差し替えたら CACHE の番号を上げてください。
const CACHE = 'yi-recognizer-v14';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
const OPTIONAL = ['table.csv','table.tsv','table.json','table.txt','data.csv','data.json','freq.csv',
                  'yi.woff2','yi.ttf','yi.otf','font.woff2','font.ttf','font.otf'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    // GitHub Pages は約10分キャッシュを返すことがあるので、必ずサーバーから取り直す
    await Promise.all(CORE.map(async n => {
      const r = await fetch(n, {cache: 'reload'});
      if (!r.ok) throw new Error(n);
      await c.put(n, r);
    }));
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

// 対応表は「通信できれば常に最新を取得、できなければ保存済みを使う」。差し替えるだけで更新される。
const DATA = /\/(table\.(csv|tsv|json|txt)|data\.(csv|json)|freq\.csv)$/;
const WAIT_MS = 3000;   // 通信が遅いとき（海外など）は、これだけ待って保存済みに切り替える

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (DATA.test(new URL(e.request.url).pathname)) {
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      const saved = await c.match(e.request, {ignoreSearch: true});
      const net = fetch(e.request, {cache: 'no-cache'}).then(r => {
        if (r.ok) c.put(e.request, r.clone());
        return r;
      });
      if (!saved) return net.catch(() => Response.error());
      const timeout = new Promise(res => setTimeout(() => res(saved), WAIT_MS));
      return Promise.race([net.catch(() => saved), timeout]);
    })());
    return;
  }
  e.respondWith((async () => {
    const hit = await caches.match(e.request, {ignoreSearch: true});
    if (hit) return hit;
    try { return await fetch(e.request); }
    catch (_) { return e.request.mode === 'navigate' ? caches.match('index.html') : Response.error(); }
  })());
});
