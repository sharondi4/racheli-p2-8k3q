/* Service worker: פתיחה מהירה וגם בלי חיבור. הנתונים עצמם נשמרים ב-localStorage ובסנכרון. */
const CACHE = 'racheli-p2-v5';
const ASSETS = ['./', 'index.html', 'styles.css', 'data.js', 'icons.js', 'fruits.js', 'fetus.js', 'firestore.js', 'firebase-config.js', 'app.js', 'logo-v2.png', 'splash-photo.jpg', 'manifest.webmanifest', 'icon-v2-192.png', 'icon-v2-512.png', 'apple-touch-icon-v2.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(a => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  const own = u.origin === location.origin;
  const font = /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (!own && !font) return; // לא נוגעים בבקשות Firestore
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(e.request);
    const net = fetch(e.request).then(r => { if (r && r.ok) c.put(e.request, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});
