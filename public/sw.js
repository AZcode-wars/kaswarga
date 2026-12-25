const CACHE_NAME = 'kaswarga-shell-v5';
const NAV_TIMEOUT_MS = 3500;
const STATIC_ASSETS = [
  '/offline',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png',
  '/logo-mark.svg',
];

async function preCacheOfflineShell() {
  const cache = await caches.open(CACHE_NAME);
  await Promise.allSettled(
    STATIC_ASSETS.map((asset) => cache.add(new Request(asset, { cache: 'reload' })))
  );

  try {
    const offlineRes = await fetch('/offline', { cache: 'reload' });
    if (offlineRes.ok) {
      await cache.put('/offline', offlineRes.clone());
      const html = await offlineRes.text();
      const matches = html.match(/\/_next\/static\/[^"'\s\\<>]+/g) || [];
      const uniqueAssets = Array.from(new Set(matches));
      await Promise.allSettled(
        uniqueAssets.map(async (assetUrl) => {
          const existing = await cache.match(assetUrl);
          if (!existing) {
            await cache.add(assetUrl);
          }
        })
      );
    }
  } catch {
    // Ignore if offline during install
  }
}

function offlineHtmlFallback() {
  return new Response(
    '<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>KasWarga Offline</title></head><body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0b0f17;color:#f1f5f9;font-family:system-ui,sans-serif;padding:24px;text-align:center"><div><h1 style="font-size:18px;margin:0 0 8px">Koneksi Terputus</h1><p style="font-size:14px;color:#94a3b8;margin:0 0 16px">Sinyal internet tidak tersedia saat ini.</p><button onclick="location.reload()" style="min-height:44px;padding:10px 20px;border:none;border-radius:8px;background:#10b981;color:#020617;font-weight:600;cursor:pointer">Coba Lagi</button></div></body></html>',
    {
      status: 503,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    }
  );
}

function fetchWithNavTimeout(request, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(request, { signal: controller.signal }).finally(() =>
    clearTimeout(timer)
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    preCacheOfflineShell()
      .catch(() => {})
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
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache API responses (auth, balances, patrol scans, webhooks)
  if (url.pathname.startsWith('/api/')) return;

  // Network-first with 3.5s timeout for navigation; fallback to cached /ronda or /offline
  if (request.mode === 'navigate') {
    const isRonda = url.pathname.startsWith('/ronda');
    const isOfflinePage = url.pathname === '/offline';

    event.respondWith(
      fetchWithNavTimeout(request, NAV_TIMEOUT_MS)
        .then((response) => {
          if (response.ok && (isRonda || isOfflinePage)) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          if (isRonda) {
            const cachedRonda = await caches.match(request);
            if (cachedRonda) return cachedRonda;
          }
          const cachedOffline = await caches.match('/offline');
          return cachedOffline || offlineHtmlFallback();
        })
    );
    return;
  }

  // Stale-while-revalidate for immutable Next.js static bundles and static assets
  if (
    url.pathname.startsWith('/_next/static/') ||
    STATIC_ASSETS.includes(url.pathname)
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request)
          .then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return response;
          })
          .catch(() => cached || Response.error());
        return cached || networkFetch;
      })
    );
  }
});

self.addEventListener('push', (event) => {
  if (!event.data) return;

  let payload = {
    title: 'KasWarga',
    body: 'Ada pembaruan baru di KasWarga.',
    url: '/',
    tag: 'kaswarga',
  };

  try {
    const parsed = event.data.json();
    payload = {
      title: parsed.title || payload.title,
      body: parsed.body || payload.body,
      url: parsed.url || payload.url,
      tag: parsed.tag || payload.tag,
    };
  } catch {
    payload.body = event.data.text() || payload.body;
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag: payload.tag,
      data: { url: payload.url },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl =
    (event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (client.url.includes(self.location.origin) && 'focus' in client) {
            client.navigate(targetUrl).catch(() => {});
            return client.focus();
          }
        }
        return self.clients.openWindow(targetUrl);
      })
  );
});
