// ============================================================
//  ULTRA INSTINTO - Service Worker PWA
//  Versión: 1.0.0
// ============================================================

const CACHE_NAME = 'ultra-instinto-v1';
const STATIC_CACHE = 'ultra-instinto-static-v1';
const DYNAMIC_CACHE = 'ultra-instinto-dynamic-v1';

// Recursos esenciales a cachear en la instalación
const STATIC_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
];

// Recursos externos importantes (CDNs)
const EXTERNAL_ASSETS = [
  'https://cdn.tailwindcss.com',
  'https://fonts.googleapis.com/css2?family=Inter:wght@300;400;600;800&family=Orbitron:wght@500;700;900&display=swap',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css',
];

// ── INSTALL: Pre-cache archivos estáticos locales ──────────
self.addEventListener('install', (event) => {
  console.log('[SW] Instalando Ultra Instinto SW...');
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => {
      console.log('[SW] Pre-cacheando archivos estáticos...');
      return cache.addAll(STATIC_ASSETS);
    }).then(() => {
      console.log('[SW] Instalación completa.');
      return self.skipWaiting(); // Activa inmediatamente
    })
  );
});

// ── ACTIVATE: Limpiar cachés viejos ───────────────────────
self.addEventListener('activate', (event) => {
  console.log('[SW] Activando nuevo Service Worker...');
  event.waitUntil(
    caches.keys().then((keyList) => {
      return Promise.all(
        keyList.map((key) => {
          if (key !== STATIC_CACHE && key !== DYNAMIC_CACHE) {
            console.log('[SW] Eliminando caché obsoleto:', key);
            return caches.delete(key);
          }
        })
      );
    }).then(() => {
      console.log('[SW] Activación completa.');
      return self.clients.claim(); // Tomar control de todas las tabs
    })
  );
});

// ── FETCH: Estrategia Cache-First para estáticos, Network-First para dinámicos ──
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // No interceptar peticiones a la API de Gemini (siempre necesitan red)
  if (url.hostname.includes('generativelanguage.googleapis.com')) {
    return; // Pass-through
  }

  // No interceptar peticiones a YouTube
  if (url.hostname.includes('youtube.com') || url.hostname.includes('ytimg.com')) {
    return; // Pass-through
  }

  // Para archivos locales: Cache First → Network fallback
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        if (cachedResponse) {
          return cachedResponse;
        }
        // No está en caché: buscar en red y guardar
        return fetch(request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const cloned = networkResponse.clone();
            caches.open(DYNAMIC_CACHE).then((cache) => cache.put(request, cloned));
          }
          return networkResponse;
        }).catch(() => {
          // Offline y no está en caché: devolver página principal como fallback
          if (request.destination === 'document') {
            return caches.match('./index.html');
          }
        });
      })
    );
    return;
  }

  // Para recursos externos (CDNs: Tailwind, FontAwesome, Google Fonts):
  // Stale-While-Revalidate
  if (
    url.hostname.includes('tailwindcss.com') ||
    url.hostname.includes('cloudflare.com') ||
    url.hostname.includes('googleapis.com') ||
    url.hostname.includes('gstatic.com') ||
    url.hostname.includes('fontawesome.com')
  ) {
    event.respondWith(
      caches.open(DYNAMIC_CACHE).then((cache) => {
        return cache.match(request).then((cachedResponse) => {
          const networkFetch = fetch(request).then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              cache.put(request, networkResponse.clone());
            }
            return networkResponse;
          }).catch(() => cachedResponse); // Si falla la red, usar caché

          return cachedResponse || networkFetch;
        });
      })
    );
  }
});

// ── BACKGROUND SYNC: Sincronizar progreso cuando vuelva la conexión ──
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-warrior-progress') {
    console.log('[SW] Sincronizando progreso del guerrero...');
    // Los datos ya están en localStorage, no se requiere acción adicional
  }
});

// ── PUSH NOTIFICATIONS: Motivación diaria ──────────────────
self.addEventListener('push', (event) => {
  const data = event.data ? event.data.json() : {};
  const title = data.title || 'Ultra Instinto';
  const options = {
    body: data.body || '⚡ El guerrero no descansa. ¡Es hora de entrenar!',
    icon: './icon-192.png',
    badge: './icon-192.png',
    vibrate: [200, 100, 200],
    data: { url: data.url || './' },
    actions: [
      { action: 'open', title: '🔥 Activar' },
      { action: 'dismiss', title: 'Cerrar' }
    ]
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

// ── NOTIFICATION CLICK ─────────────────────────────────────
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  if (event.action === 'open' || !event.action) {
    event.waitUntil(
      clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
        if (clientList.length > 0) {
          return clientList[0].focus();
        }
        return clients.openWindow('./');
      })
    );
  }
});

console.log('[SW] Service Worker de Ultra Instinto cargado.');
