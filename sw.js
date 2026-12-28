// Network first, so a new version shows at once; the cache makes every game work offline.
// The list of files to keep is in files.json, which the picker page also uses when updating.
const C = 'offline-arcade-1';
self.addEventListener('install', e => {
  e.waitUntil(fetch('files.json', { cache: 'no-store' }).then(r => r.json()).then(files => caches.open(C).then(c => c.addAll(files))));
  self.skipWaiting();
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
