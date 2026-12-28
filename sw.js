// Saved copy first, so the arcade starts at once with or without a connection. The picker page checks for a newer
// version in the background and replaces the saved files itself (requests marked ?fresh= always go to the network).
// The list of files to keep is in files.json.
const C = 'offline-arcade-1';
self.addEventListener('install', e => {
  e.waitUntil(fetch('files.json', { cache: 'no-store' }).then(r => r.json())
    .then(files => caches.open(C).then(c => c.addAll(files.map(f => new Request(f, { cache: 'reload' }))))));
  self.skipWaiting();
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).searchParams.has('fresh')) return; // straight to the network, not saved
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit ||
    fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); } return r; })));
});
