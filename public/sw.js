const CACHE = 'td-food-shell-v2'
const SHELL = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png']

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)))
  self.skipWaiting()
})

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))),
  )
  self.clients.claim()
})

// Giao diện: ưu tiên mạng, lỗi mạng thì dùng bản đã lưu. Dữ liệu quán (api/) luôn lấy từ mạng.
self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET' || new URL(request.url).pathname.includes('/api/')) return
  event.respondWith(
    fetch(request)
      .then(res => {
        const copy = res.clone()
        caches.open(CACHE).then(cache => cache.put(request, copy))
        return res
      })
      .catch(() => caches.match(request).then(hit => hit || caches.match('./'))),
  )
})
