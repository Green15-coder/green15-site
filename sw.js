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
// Alerts sent by the g15-push function. These run with the app closed.
self.addEventListener('push', e => {
  let m = {}; try { m = e.data.json(); } catch (_) {}
  e.waitUntil(self.registration.showNotification(m.title || 'Green15',
    {body: m.body || 'Open Green15 for the update.', tag: m.tag || 'g15', icon: 'icon-192.png', badge: 'icon-192.png'}));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(l => {
    const c = l.find(x => x.url.startsWith(self.registration.scope));
    return c ? c.focus() : self.clients.openWindow('./');
  }));
});
