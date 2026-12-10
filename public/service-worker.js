const CACHE_NAME = 'ethiopic-market-swr-v1';
const APP_SHELL_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon.svg',
  '/apple-touch-icon.png',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/pwa-maskable-512x512.png',
];

const CACHEABLE_EXTENSIONS = /\.(?:html|css|js|mjs|png|jpe?g|webp|svg|gif|ico|woff2?|json)$/i;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL_ASSETS))
      .catch(() => undefined)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((oldKey) => caches.delete(oldKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

function isCacheableGetRequest(request, url) {
  if (request.method !== 'GET') return false;
  if (url.origin !== self.location.origin) return false;

  // Never cache Vite HMR endpoints or authenticated/mutating endpoints
  if (url.pathname.startsWith('/@vite') || url.pathname.startsWith('/@react-refresh')) {
    return false;
  }

  // Allow safe public storefront read APIs for offline fallback
  if (url.pathname.startsWith('/api/')) {
    return (
      url.pathname === '/api/bootstrap' ||
      url.pathname === '/api/listings' ||
      url.pathname === '/api/ads/playlist'
    );
  }

  // Navigations (HTML) & static assets (CSS, JS, product images, fonts, manifest)
  if (request.mode === 'navigate') return true;
  if (url.pathname.startsWith('/src/') || url.pathname.startsWith('/assets/')) return true;
  return CACHEABLE_EXTENSIONS.test(url.pathname);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (!isCacheableGetRequest(request, url)) {
    return;
  }

  // Stale-While-Revalidate strategy for HTML, CSS, JS, product images, and public storefront JSON
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cachedResponse = await cache.match(request);

      const networkPromise = fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.ok && networkResponse.type === 'basic') {
            cache.put(request, networkResponse.clone()).catch(() => undefined);
          }
          return networkResponse;
        })
        .catch(() => undefined);

      if (cachedResponse) {
        event.waitUntil(networkPromise);
        return cachedResponse;
      }

      const freshResponse = await networkPromise;
      if (freshResponse) {
        return freshResponse;
      }

      // Offline fallback for page navigation
      if (request.mode === 'navigate') {
        const shell = (await cache.match('/index.html')) || (await cache.match('/'));
        if (shell) return shell;
      }

      return new Response(
        JSON.stringify({ offline: true, error: 'Network unavailable and resource not cached.' }),
        {
          status: 503,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    })
  );
});
