import http from 'node:http'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { fetchDistrictShops, fetchShopStatuses } from './crawler.mjs'

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const PUBLIC_DIR = path.join(ROOT, 'public')
const DATA_DIR = path.join(ROOT, 'data')
const PORT = Number(process.env.PORT) || 8182

// Vincom Center Đồng Khởi, 72 Lê Thánh Tôn, Bến Nghé, Quận 1, TP.HCM (tọa độ gần đúng)
const DEFAULT_LOCATION = { name: 'Vincom Center Đồng Khởi', lat: 10.7782, lng: 106.7019 }
const DEFAULT_DISTRICT_ID = 1 // Quận 1
const CACHE_TTL_MS = 30 * 60 * 1000
const CRAWL_LIMIT_PER_MIN = 6
const STATUS_TTL_MS = 5 * 60 * 1000

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
}

const cache = new Map() // districtId -> { at, shops }
const inflight = new Map() // districtId -> Promise
const crawlTimes = []

const haversineKm = (lat1, lng1, lat2, lng2) => {
  const rad = d => (d * Math.PI) / 180
  const a =
    Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2
  return 6371 * 2 * Math.asin(Math.sqrt(a))
}

const diskFile = districtId => path.join(DATA_DIR, `district-${districtId}.json`)

async function readDisk(districtId) {
  try {
    return JSON.parse(await fs.readFile(diskFile(districtId), 'utf8'))
  } catch {
    return null
  }
}

async function crawl(districtId) {
  const now = Date.now()
  while (crawlTimes.length && now - crawlTimes[0] > 60_000) crawlTimes.shift()
  if (crawlTimes.length >= CRAWL_LIMIT_PER_MIN) throw new Error('Đang gọi ShopeeFood quá nhiều, thử lại sau 1 phút')
  crawlTimes.push(now)

  let shops
  try {
    shops = await fetchDistrictShops({ districtId })
  } catch {
    await new Promise(resolve => setTimeout(resolve, 3000))
    shops = await fetchDistrictShops({ districtId }) // thử lại một lần
  }
  const entry = { at: Date.now(), shops }
  cache.set(districtId, entry)
  await fs.mkdir(DATA_DIR, { recursive: true })
  await fs.writeFile(diskFile(districtId), JSON.stringify(entry))
  return entry
}

// Trả về { at, shops, stale }. Dùng cache còn hạn, nếu lỗi thì dùng bản đã lưu trên đĩa.
async function getDistrict(districtId) {
  const cached = cache.get(districtId)
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return { ...cached, stale: false }

  if (!inflight.has(districtId)) {
    inflight.set(
      districtId,
      crawl(districtId).finally(() => inflight.delete(districtId)),
    )
  }
  try {
    return { ...(await inflight.get(districtId)), stale: false }
  } catch (error) {
    const fallback = cached ?? (await readDisk(districtId))
    if (fallback) return { ...fallback, stale: true, error: error.message }
    throw error
  }
}

const sendJson = (res, status, body) => {
  res.writeHead(status, { 'content-type': MIME['.json'], 'cache-control': 'no-store' })
  res.end(JSON.stringify(body))
}

async function handleNearby(url, res) {
  const num = (key, fallback) => {
    const v = Number(url.searchParams.get(key))
    return Number.isFinite(v) && url.searchParams.get(key) !== null ? v : fallback
  }
  const lat = num('lat', DEFAULT_LOCATION.lat)
  const lng = num('lng', DEFAULT_LOCATION.lng)
  const radiusKm = Math.min(Math.max(num('radius', 1), 0.1), 10)
  const districtId = Math.trunc(num('district', DEFAULT_DISTRICT_ID))
  const limit = Math.min(Math.max(Math.trunc(num('limit', 40)), 1), 120)

  try {
    const data = await getDistrict(districtId)
    const shops = data.shops
      .map(s => ({ ...s, distanceKm: haversineKm(lat, lng, s.lat, s.lng) }))
      .filter(s => s.distanceKm <= radiusKm)
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, limit)
    sendJson(res, 200, {
      location: { name: DEFAULT_LOCATION.name, lat, lng },
      radiusKm,
      districtId,
      fetchedAt: data.at,
      stale: data.stale,
      warning: data.error,
      totalInDistrict: data.shops.length,
      shops,
    })
  } catch (error) {
    sendJson(res, 502, { error: error.message })
  }
}

let statusCache = null // { at, statuses }
let statusInflight = null

async function loadStatuses() {
  if (statusCache && Date.now() - statusCache.at < STATUS_TTL_MS) return { ...statusCache, stale: false }
  if (!statusInflight) {
    statusInflight = (async () => {
      const now = Date.now()
      while (crawlTimes.length && now - crawlTimes[0] > 60_000) crawlTimes.shift()
      if (crawlTimes.length >= CRAWL_LIMIT_PER_MIN) throw new Error('Đang gọi ShopeeFood quá nhiều, thử lại sau 1 phút')
      crawlTimes.push(now)
      const { shops } = JSON.parse(await fs.readFile(path.join(PUBLIC_DIR, 'data', 'shops.json'), 'utf8'))
      const map = await fetchShopStatuses(shops.map(s => s.deliveryId).filter(Boolean))
      statusCache = { at: Date.now(), statuses: Object.fromEntries(map) }
      return statusCache
    })().finally(() => (statusInflight = null))
  }
  try {
    return { ...(await statusInflight), stale: false }
  } catch (error) {
    if (statusCache) return { ...statusCache, stale: true, error: error.message }
    throw error
  }
}

async function handleStatus(res) {
  try {
    const data = await loadStatuses()
    sendJson(res, 200, { checkedAt: data.at, stale: data.stale, warning: data.error, statuses: data.statuses })
  } catch (error) {
    sendJson(res, 502, { error: error.message })
  }
}

async function serveStatic(pathname, res) {
  const rel = pathname === '/' ? 'index.html' : pathname.slice(1)
  const file = path.resolve(PUBLIC_DIR, rel)
  if (!file.startsWith(PUBLIC_DIR + path.sep)) {
    res.writeHead(403).end('Forbidden')
    return
  }
  try {
    const body = await fs.readFile(file)
    res.writeHead(200, {
      'content-type': MIME[path.extname(file)] || 'application/octet-stream',
      ...(rel === 'sw.js' ? { 'cache-control': 'no-cache' } : {}),
    })
    res.end(body)
  } catch {
    res.writeHead(404).end('Not found')
  }
}

http
  .createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost')
    if (req.method !== 'GET') return res.writeHead(405).end()
    if (url.pathname === '/api/nearby') return handleNearby(url, res)
    if (url.pathname === '/api/status') return handleStatus(res)
    if (url.pathname === '/api/default-location') return sendJson(res, 200, DEFAULT_LOCATION)
    return serveStatic(url.pathname, res)
  })
  .listen(PORT, () => console.log(`td-food demo: http://localhost:${PORT}`))
