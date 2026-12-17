// EDONRA Progressive Web App Service Worker (v3)
const CACHE_VERSION = 'v3';
const STATIC_CACHE_NAME = `edonra-static-${CACHE_VERSION}`;
const RUNTIME_CACHE_NAME = `edonra-runtime-${CACHE_VERSION}`;

// Core application shell assets to pre-cache on install
const PRECACHE_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/favicon.svg',
  '/favicon-32x32.png',
  '/apple-touch-icon.png',
  '/icons/icon-192x192.png',
  '/icons/icon-512x512.png',
  '/icons/maskable-icon-512x512.png',
  '/icons/icon.svg',
];

// Install Event: Pre-cache static shell assets safely
self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(STATIC_CACHE_NAME).then(async (cache) => {
      // Pre-cache core assets individually with error resilience
      await Promise.allSettled(
        PRECACHE_ASSETS.map((url) =>
          cache.add(url).catch((err) => {
            console.warn('[EDONRA SW] Pre-cache skipped for:', url, err);
          })
        )
      );
    })
  );
});

// Activate Event: Clean up outdated caches and take control immediately
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cacheName) => {
            if (
              cacheName !== STATIC_CACHE_NAME &&
              cacheName !== RUNTIME_CACHE_NAME
            ) {
              console.log('[EDONRA SW] Removing outdated cache:', cacheName);
              return caches.delete(cacheName);
            }
          })
        );
      })
      .then(() => self.clients.claim())
  );
});

// Listen for messages from client (e.g. skip waiting request)
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// Fetch Event: Cache strategies tailored for SPA reliability during network interruptions
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  // 1. Completely bypass caching for AI APIs, SSE streams, Google Auth & Firebase
  if (
    request.method !== 'GET' ||
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/__aistudio') ||
    url.hostname.includes('googleapis.com') ||
    url.hostname.includes('firebaseio.com') ||
    url.hostname.includes('gstatic.com') ||
    url.hostname.includes('google.com') ||
    url.hostname.includes('identitytoolkit') ||
    url.hostname.includes('firestore')
  ) {
    return; // Direct network pass-through
  }

  // 2. Navigation requests (HTML page visits): Network-first with cached shell fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const responseClone = response.clone();
            caches.open(STATIC_CACHE_NAME).then((cache) => {
              cache.put('/index.html', responseClone);
            });
          }
          return response;
        })
        .catch(async () => {
          // Serve pre-cached index.html on network failure or brief offline interruption
          const staticCache = await caches.open(STATIC_CACHE_NAME);
          const cachedIndex =
            (await staticCache.match('/index.html')) ||
            (await staticCache.match('/'));

          if (cachedIndex) {
            return cachedIndex;
          }

          // Fallback offline message if cache is somehow missing
          return new Response(
            '<!DOCTYPE html><html><head><meta charset="utf-8"><title>EDONRA</title></head><body style="font-family:system-ui,sans-serif;text-align:center;padding:48px 24px;color:#334155;"><h2>EDONRA</h2><p>Connection interrupted. Please reconnect to continue chatting.</p></body></html>',
            { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
          );
        })
    );
    return;
  }

  // 3. Static assets & scripts (JS, CSS, fonts, images, icons): Stale-While-Revalidate
  const isStaticAsset =
    url.origin === self.location.origin &&
    (url.pathname.startsWith('/assets/') ||
      url.pathname.startsWith('/icons/') ||
      url.pathname.endsWith('.js') ||
      url.pathname.endsWith('.css') ||
      url.pathname.endsWith('.svg') ||
      url.pathname.endsWith('.png') ||
      url.pathname.endsWith('.woff2') ||
      url.pathname.endsWith('.woff') ||
      url.pathname.endsWith('.json'));

  if (isStaticAsset) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        // Fetch fresh version in background and update runtime cache
        const networkFetch = fetch(request)
          .then((networkResponse) => {
            if (
              networkResponse &&
              networkResponse.status === 200 &&
              networkResponse.type === 'basic'
            ) {
              const responseClone = networkResponse.clone();
              caches.open(RUNTIME_CACHE_NAME).then((cache) => {
                cache.put(request, responseClone);
              });
            }
            return networkResponse;
          })
          .catch(() => {
            // Network failure: cached response will serve as fallback
            return cachedResponse;
          });

        // Return cached response immediately if available; otherwise wait for network
        return cachedResponse || networkFetch;
      })
    );
    return;
  }

  // 4. Default fallback: Network with cache fallback
  event.respondWith(
    fetch(request).catch(() => caches.match(request))
  );
});
