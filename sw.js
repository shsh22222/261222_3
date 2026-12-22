// 電波のない場所でも開けるように、一式を端末に置く。更新は裏で取り、次に開いたときに切り替わる。
const NAME = 'tengoku-hiroi-v2';
const SHELL = ['./', 'index.html', 'css/app.css', 'manifest.json', 'vendor/matter.min.js', 'fonts/BIZUDPGothic-Regular.woff2', 'fonts/BIZUDPGothic-Bold.woff2', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-180.png',
  ...['app', 'data', 'orders', 'next', 'piece', 'stage', 'trace', 'drop', 'route', 'store', 'label', 'sound', 'sky', 'places'].map(n => `js/${n}.js`)];
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => /^(tengoku-hiroi|kamisama-daiko|koko-tengoku)-/.test(k) && k !== NAME).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(NAME).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true }), net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; });
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net.catch(() => (e.request.mode === 'navigate' ? c.match('index.html') : Response.error()));
  }));
});
