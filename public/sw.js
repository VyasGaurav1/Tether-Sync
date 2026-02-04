/**
 * TetherSync Service Worker
 * Handles caching and offline support
 */

const CACHE_NAME = 'tethersync-v1'
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json'
]

// Install event - cache static assets
self.addEventListener('install', (event) => {
  console.log('[ServiceWorker] Installing...')
  
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('[ServiceWorker] Caching static assets')
        return cache.addAll(STATIC_ASSETS)
      })
      .then(() => {
        console.log('[ServiceWorker] Installed')
        return self.skipWaiting()
      })
  )
})

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  console.log('[ServiceWorker] Activating...')
  
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames
            .filter((name) => name !== CACHE_NAME)
            .map((name) => {
              console.log('[ServiceWorker] Removing old cache:', name)
              return caches.delete(name)
            })
        )
      })
      .then(() => {
        console.log('[ServiceWorker] Activated')
        return self.clients.claim()
      })
  )
})

// Fetch event - serve from cache, fallback to network
self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  
  // Skip non-GET requests
  if (request.method !== 'GET') return
  
  // Skip cross-origin requests
  if (url.origin !== location.origin) return
  
  // Skip API/signaling requests
  if (url.pathname.includes('/api/') || url.pathname.includes('/socket/')) return
  
  // For navigation requests, try network first
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .catch(() => caches.match('/index.html'))
    )
    return
  }
  
  // For static assets, use cache-first strategy
  event.respondWith(
    caches.match(request)
      .then((cachedResponse) => {
        if (cachedResponse) {
          return cachedResponse
        }
        
        return fetch(request)
          .then((networkResponse) => {
            // Cache successful responses for static assets
            if (networkResponse.ok && isStaticAsset(request.url)) {
              const responseClone = networkResponse.clone()
              caches.open(CACHE_NAME)
                .then((cache) => cache.put(request, responseClone))
            }
            return networkResponse
          })
      })
  )
})

// Check if URL is a static asset
function isStaticAsset(url) {
  const staticExtensions = ['.js', '.css', '.png', '.jpg', '.jpeg', '.svg', '.woff', '.woff2']
  return staticExtensions.some((ext) => url.endsWith(ext))
}

// Handle push notifications (for future use)
self.addEventListener('push', (event) => {
  if (!event.data) return
  
  const data = event.data.json()
  const options = {
    body: data.body || 'New notification',
    icon: '/icons/icon-192x192.png',
    badge: '/icons/icon-72x72.png',
    vibrate: [100, 50, 100],
    data: data.data || {}
  }
  
  event.waitUntil(
    self.registration.showNotification(data.title || 'TetherSync', options)
  )
})

// Handle notification clicks
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        // Focus existing window
        for (const client of clientList) {
          if (client.url.includes(self.registration.scope) && 'focus' in client) {
            return client.focus()
          }
        }
        // Open new window if none exists
        if (clients.openWindow) {
          return clients.openWindow('/')
        }
      })
  )
})

// Handle background sync (for offline session rejoining)
self.addEventListener('sync', (event) => {
  console.log('[ServiceWorker] Sync event:', event.tag)
  
  if (event.tag === 'rejoin-session') {
    event.waitUntil(
      // Attempt to rejoin session when back online
      self.clients.matchAll()
        .then((clients) => {
          clients.forEach((client) => {
            client.postMessage({ type: 'ONLINE_REJOIN' })
          })
        })
    )
  }
})

// Listen for messages from the app
self.addEventListener('message', (event) => {
  console.log('[ServiceWorker] Message received:', event.data)
  
  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting()
  }
})

console.log('[ServiceWorker] Loaded')
