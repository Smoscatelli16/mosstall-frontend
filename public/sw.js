// public/sw.js
const STATIC_CACHE = 'mv-static-v1';
const SAFE_STATIC_URLS = ['/iso-color.png', '/logo-horizontal.png', '/manifest.webmanifest'];

const FORBIDDEN_CACHE_PREFIXES = [
  '/api',
  '/admin',
  '/checkout',
  '/chat',
  '/dashboard',
  '/auth',
  '/login',
  '/register',
  '/onboarding',
];

const isSafeStaticAsset = (url) => {
  if (url.origin !== self.location.origin) return false;
  if (FORBIDDEN_CACHE_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) {
    return false;
  }
  if (url.pathname.startsWith('/_next/static/')) return true;
  if (SAFE_STATIC_URLS.includes(url.pathname)) return true;
  return /\.(?:png|jpg|jpeg|webp|svg|ico|woff2)$/i.test(url.pathname);
};

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(SAFE_STATIC_URLS).catch(() => undefined))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== STATIC_CACHE).map((oldKey) => caches.delete(oldKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', function (event) {
  const req = event.request;
  if (req.method !== 'GET') return;
  if (req.headers.has('authorization')) return;

  let parsedUrl;
  try {
    parsedUrl = new URL(req.url);
  } catch {
    return;
  }

  if (!isSafeStaticAsset(parsedUrl)) {
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((networkRes) => {
        if (networkRes && networkRes.status === 200 && networkRes.type === 'basic') {
          const clone = networkRes.clone();
          caches.open(STATIC_CACHE).then((cache) => cache.put(req, clone)).catch(() => {});
        }
        return networkRes;
      });
    })
  );
});

// --- WEB PUSH VAPID (BRIEF #068 - Task 68.3) ---
self.addEventListener('push', function (event) {
  if (!event.data) return;

  let data = {};
  try {
    data = event.data.json();
  } catch {
    data = { title: 'Mission Vende', body: event.data.text(), url: '/dashboard' };
  }

  const title = data.title || 'Mission Vende';
  const options = {
    body: data.body || 'Tenés una nueva actualización en tu cuenta.',
    icon: '/iso-color.png',
    badge: '/iso-color.png',
    data: {
      url: typeof data.url === 'string' && data.url.startsWith('/') ? data.url : '/dashboard',
    },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/dashboard';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clientList) {
      for (const client of clientList) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});