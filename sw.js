// Green15 service worker: network first, last copy when offline.
const C = 'g15-shell-v1';
self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== location.origin) return;          // sign-in, database, fonts: untouched
  e.respondWith(fetch(r).then(res => {
    if (res && res.ok && !/green15_(data|core|more)\.json(\.gz)?$|green15_(fast|det)\.json\.gz$/.test(u.pathname)) {
      const copy = res.clone(); caches.open(C).then(c => c.put(r, copy)).catch(() => {});
    }
    return res;
  }).catch(() => caches.match(r).then(m => m || caches.match('./'))));
});
