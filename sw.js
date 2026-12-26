/* Service worker: makes the site work offline and installable as an app.
   Everything is keyed to VERSION in config.js, so raising VERSION there is all an update needs.
   Updates replace the site's files only. People's progress lives in localStorage and is never touched here. */
importScripts('config.js');
const VER = (self.SITE && self.SITE.VERSION) || '1';
const CACHE = 'sat-simplified-' + VER;
const V = '?v=' + encodeURIComponent(VER);
const ASSETS = ['css/style.css', 'js/core.js', 'js/store.js', 'js/content.js', 'js/plan.js', 'js/howto.js', 'js/explain.js', 'js/session.js', 'js/coach.js', 'js/adapt.js', 'js/search.js', 'js/app.js', 'js/app2.js', 'js/access.js', 'js/lessons.js', 'js/app3.js', 'js/tests.js',
  'data/bank.json', 'data/content.json', 'data/lessons.json', 'data/words.json'].map(f => f + V);
const FILES = ['./', 'index.html', 'config.js', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png'].concat(ASSETS);
self.addEventListener('install', e => {
  // cache: 'reload' skips the browser's HTTP cache, so a new version never stores old copies
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('sat-simplified-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // pages: network first, so a fresh page arrives whenever you're online
  if (e.request.mode === 'navigate'){
    e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put('index.html', copy)); return r; }).catch(() => caches.match('index.html')));
    return;
  }
  // files: from this version's cache, else the network
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => { if (r.ok){ const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; })));
});
