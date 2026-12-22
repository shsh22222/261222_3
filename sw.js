// 電波のない場所でも開けるように、アプリ一式を端末に置く。更新は裏で取り、次に開いたときに切り替わる。
const NAME = 'koko-tengoku-v1';
const SHELL = ['./', 'index.html', 'css/app.css', 'manifest.json', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-180.png',
  ...['app', 'sky', 'places', 'koyomi', 'invites', 'insight', 'sprites', 'scene', 'store', 'sound', 'postcard'].map(n => `js/${n}.js`)];
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('koko-tengoku-') && k !== NAME).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url), font = /(^|\.)fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (e.request.method !== 'GET' || (url.origin !== location.origin && !font)) return;
  e.respondWith(caches.open(NAME).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: !font });
    const net = fetch(e.request).then(r => { if (r.ok || r.type === 'opaque') c.put(e.request, r.clone()); return r; });
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net.catch(() => (e.request.mode === 'navigate' ? c.match('index.html') : Response.error()));
  }));
});
