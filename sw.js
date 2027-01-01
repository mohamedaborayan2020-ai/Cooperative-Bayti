const CACHE_NAME = 'bayti-cloud-pwa-v32';
const SHELL_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './portal-core.js',
  './portal-render.js',
  './portal-live.js',
  './store-config.json',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './gift-box.png',
  './img-argan.jpg',
  './img-serum.jpg',
  './img-cream.jpg',
  './img-makeup.jpg',
  './img-perfume.jpg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_ASSETS))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const baseScope = (self.registration && self.registration.scope) || (self.location.origin + '/');
  const rawUrl = (event.notification.data && event.notification.data.url) || baseScope;
  let absUrl = baseScope;
  try { absUrl = new URL(rawUrl, baseScope).href; } catch (_) {}
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if (!client.url) continue;
        try {
          const cu = new URL(client.url);
          if (cu.origin === self.location.origin) {
            const p = (client.url !== absUrl && typeof client.navigate === 'function')
              ? client.navigate(absUrl).then((nav) => (nav && nav.focus ? nav.focus() : client.focus()))
              : client.focus();
            return Promise.resolve(p).catch(() => clients.openWindow(absUrl));
          }
        } catch (_) {}
      }
      return clients.openWindow ? clients.openWindow(absUrl) : undefined;
    }).catch(() => (clients.openWindow ? clients.openWindow(absUrl) : undefined))
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Always fetch live Firestore data, QR codes, and app update manifest directly from network
  if (url.hostname === 'firestore.googleapis.com' || url.hostname === 'api.qrserver.com' || url.pathname.endsWith('/app-version.json')) {
    return;
  }

  const isHtmlShell =
    req.mode === 'navigate' ||
    (url.origin === self.location.origin && (
      url.pathname.endsWith('/index.html') ||
      url.pathname.endsWith('/')
    ));

  if (isHtmlShell) {
    event.respondWith(
      new Promise((resolve) => {
        let settled = false;
        const fallbackFromCache = () =>
          caches.match('./index.html', { ignoreSearch: true })
            .then((cached) => cached || caches.match('./', { ignoreSearch: true }));
        const timer = setTimeout(() => {
          if (settled) return;
          fallbackFromCache().then((cached) => {
            if (cached && !settled) {
              settled = true;
              resolve(cached);
            }
          });
        }, 1500);
        fetch(req, { cache: 'no-store' })
          .then((res) => {
            clearTimeout(timer);
            if (res && res.ok) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put('./index.html', copy)).catch(() => {});
            }
            if (!settled) {
              settled = true;
              resolve(res);
            }
          })
          .catch(() => {
            clearTimeout(timer);
            if (!settled) {
              fallbackFromCache().then((cached) => {
                settled = true;
                resolve(cached || Response.error());
              });
            }
          });
      })
    );
    return;
  }

  const isCoreCodeAsset =
    url.origin === self.location.origin &&
    (url.pathname.endsWith('.css') || url.pathname.endsWith('.js') || url.pathname.endsWith('/store-config.json')) &&
    !url.pathname.endsWith('/sw.js');

  if (isCoreCodeAsset) {
    const cacheKey = url.pathname.endsWith('/store-config.json') ? './store-config.json' : url.pathname;
    const isVersionedAsset = url.search.includes('v=');
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        (isVersionedAsset ? cache.match(req) : cache.match(req, { ignoreSearch: true }).then((m) => m || cache.match(cacheKey, { ignoreSearch: true })))
          .then((cached) => {
            const networkPromise = fetch(req, { cache: 'no-store' })
              .then((res) => {
                if (res && res.ok) {
                  cache.put(isVersionedAsset ? req : cacheKey, res.clone()).catch(() => {});
                  cache.put(cacheKey, res.clone()).catch(() => {});
                }
                return res;
              })
              .catch(() => null);
            if (cached) {
              event.waitUntil(networkPromise);
              return cached;
            }
            return networkPromise.then((res) => {
              if (res) return res;
              return cache.match(cacheKey, { ignoreSearch: true }).then((fallback) => fallback || Response.error());
            });
          })
      )
    );
    return;
  }

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.ok && url.origin === self.location.origin) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      });
    })
  );
});
