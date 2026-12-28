/**
 * sw.js — Service Worker של mommymatch
 * מאפשר התקנה כ-PWA למסך הבית וקבלת התראות Web Push גם כשהאפליקציה סגורה (אנדרואיד + אייפון).
 */

const CACHE_NAME = 'mommymatch-v7';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// קבלת התראת פוש מהשרת (Cloudflare Pages Function)
self.addEventListener('push', (event) => {
  let payload = {
    title: 'mommymatch',
    body: 'יש לך עדכון חדש במסך המאץ׳ים!',
    url: '/?screen=matches'
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch (e) {
      payload.body = event.data.text() || payload.body;
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/assets/icon-192.png',
      badge: '/assets/icon-192.png',
      dir: 'rtl',
      lang: 'he',
      vibrate: [120, 60, 120],
      data: { url: payload.url || '/?screen=matches' }
    })
  );
});

// לחיצה על ההתראה פותחת ישירות את מסך המאץ׳ים
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/?screen=matches';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
