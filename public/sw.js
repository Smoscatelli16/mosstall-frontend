// public/sw.js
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