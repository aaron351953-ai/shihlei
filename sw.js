/* 世磊知識庫 Service Worker - 離線可用 */
const CACHE_VERSION = 'shihlei-offline-v3';
const SHELL = [
  './',
  './index.html',
  './js/app.js',
  './js/config.js',
  './js/utils.js'
];
const CDN_PRECACHE = [
  'https://res.cloudinary.com/wfjmatip/raw/upload/v1798676873/shihlei/kb/index-full-v15.html',
  'https://res.cloudinary.com/wfjmatip/raw/upload/v1798673144/shihlei/kb/app-bundle-v10.js',
  'https://cdn.tailwindcss.com/',
  'https://unpkg.com/lucide@0.468.0',
  'https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js',
  'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js',
  'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_VERSION);
    await Promise.allSettled(SHELL.map((u) => cache.add(u).catch(() => null)));
    await Promise.allSettled(CDN_PRECACHE.map((u) =>
      fetch(u, { mode: 'cors', credentials: 'omit' })
        .then((r) => (r.ok ? cache.put(u, r) : null))
        .catch(() => null)
    ));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

function isFirebaseApi(url) {
  return url.hostname.includes('googleapis.com') ||
    url.hostname.includes('firebaseio.com') ||
    url.hostname.includes('firestore.googleapis.com') ||
    url.hostname.includes('identitytoolkit.googleapis.com') ||
    url.hostname.includes('securetoken.googleapis.com');
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (isFirebaseApi(url)) return;

  if (req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html')) {
    event.respondWith((async () => {
      try {
        const net = await fetch(req);
        const cache = await caches.open(CACHE_VERSION);
        cache.put(req, net.clone());
        return net;
      } catch (e) {
        const cached = await caches.match(req) || await caches.match('./index.html') || await caches.match('./');
        if (cached) return cached;
        return new Response('<h1>離線模式</h1><p>請連上網路後重新整理以更新資料。</p>', {
          headers: { 'Content-Type': 'text/html; charset=utf-8' }
        });
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_VERSION);
    const cached = await cache.match(req);
    const netPromise = fetch(req).then((res) => {
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    }).catch(() => null);
    if (cached) {
      netPromise.catch(() => null);
      return cached;
    }
    const net = await netPromise;
    if (net) return net;
    return new Response('', { status: 503, statusText: 'Offline' });
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});
