import { chromium } from 'playwright-core'

const CITY_URL = 'https://shopeefood.vn/ho-chi-minh'
const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'
const INFO_CHUNK = 20
const MAX_SHOPS = 120

const parse = async res => {
  try {
    return await res.json()
  } catch {
    return null
  }
}

const normalize = info => ({
  id: info.delivery_id ?? info.id,
  name: info.name,
  address: info.address,
  url: info.url,
  image: [...(info.photos || [])].sort((a, b) => b.width - a.width)[0]?.value ?? null,
  lat: info.position?.latitude ?? null,
  lng: info.position?.longitude ?? null,
  rating: info.rating?.avg ?? null,
  reviews: info.rating?.display_total_review ?? null,
  isOpen: info.is_open ?? null,
  categories: info.categories || [],
  districtId: info.district_id,
})

/**
 * Mở trang danh sách của ShopeeFood trong trình duyệt headless và đọc các response
 * mà chính trang này gọi (API của ShopeeFood yêu cầu chữ ký nên không gọi trực tiếp được).
 * Request lấy danh sách được thêm `district_ids` để lọc theo quận, và request lấy chi tiết
 * được gom nhiều id lại để không phải cuộn trang.
 */
export async function fetchDistrictShops({ districtId, timeoutMs = 60000 }) {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || undefined,
  })
  try {
    const context = await browser.newContext({ locale: 'vi-VN', userAgent: USER_AGENT })
    const page = await context.newPage()

    const shops = new Map()
    let ids = []
    let finish
    let fail
    const finished = new Promise((resolve, reject) => {
      finish = resolve
      fail = reject
    })

    await page.route('**/api/delivery/get_browsing_ids', async route => {
      const body = JSON.parse(route.request().postData() || '{}')
      const res = await route.fetch({
        postData: JSON.stringify({ ...body, district_ids: [districtId] }),
      })
      ids = ((await parse(res))?.reply?.delivery_ids || []).slice(0, MAX_SHOPS)
      await route.fulfill({ response: res })
      if (!ids.length) fail(new Error(`ShopeeFood không trả danh sách quán (HTTP ${res.status()}), có thể đang bị chặn tạm thời`))
    })

    await page.route('**/api/delivery/get_browsing_infos', async route => {
      if (!ids.length) return route.continue()
      const body = JSON.parse(route.request().postData() || '{}')
      let first
      for (let i = 0; i < ids.length; i += INFO_CHUNK) {
        const res = await route.fetch({
          postData: JSON.stringify({ ...body, delivery_ids: ids.slice(i, i + INFO_CHUNK) }),
        })
        first ??= res
        for (const info of (await parse(res))?.reply?.delivery_infos || []) {
          shops.set(info.delivery_id ?? info.id, normalize(info))
        }
      }
      await route.fulfill({ response: first })
      finish()
    })

    await page.goto(CITY_URL, { waitUntil: 'domcontentloaded', timeout: timeoutMs })
    await Promise.race([
      finished,
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Hết thời gian chờ dữ liệu từ ShopeeFood')), timeoutMs),
      ),
    ])
    const result = [...shops.values()].filter(s => s.lat != null && s.lng != null)
    if (!result.length) throw new Error('ShopeeFood không trả thông tin quán')
    return result
  } finally {
    await browser.close()
  }
}

/**
 * Lấy trạng thái mở cửa hiện tại của một danh sách quán theo `delivery id`.
 * Dùng cùng cách với fetchDistrictShops: để trang shopeefood.vn tự gọi get_browsing_infos
 * (đã có chữ ký), nhưng thay danh sách id bằng danh sách của mình.
 * Trả về Map: deliveryId -> { isOpen, openTime, closeTime, restaurantStatus }.
 */
export async function fetchShopStatuses(deliveryIds, { timeoutMs = 60000 } = {}) {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined })
  try {
    const context = await browser.newContext({ locale: 'vi-VN', userAgent: USER_AGENT })
    const page = await context.newPage()
    const statuses = new Map()
    let finish
    const finished = new Promise(resolve => (finish = resolve))

    await page.route('**/api/delivery/get_browsing_infos', async route => {
      const body = JSON.parse(route.request().postData() || '{}')
      let first
      for (let i = 0; i < deliveryIds.length; i += INFO_CHUNK) {
        const res = await route.fetch({
          postData: JSON.stringify({ ...body, delivery_ids: deliveryIds.slice(i, i + INFO_CHUNK) }),
        })
        first ??= res
        for (const info of (await parse(res))?.reply?.delivery_infos || []) {
          statuses.set(info.id, {
            isOpen: !!info.is_open,
            openTime: info.operating?.open_time?.slice(0, 5) ?? null,
            closeTime: info.operating?.close_time?.slice(0, 5) ?? null,
            restaurantStatus: info.restaurant_status ?? null,
            // quán đang đóng: thời điểm mở lại (giờ Việt Nam, 'YYYY-MM-DD HH:mm')
            closedUntil: !info.is_open && info.operating?.next_available_time ? info.operating.next_available_time.slice(0, 16) : null,
          })
        }
      }
      await route.fulfill({ response: first })
      finish()
    })

    await page.goto(CITY_URL, { waitUntil: 'domcontentloaded', timeout: timeoutMs })
    await Promise.race([
      finished,
      new Promise((_, reject) => setTimeout(() => reject(new Error('Hết thời gian chờ trạng thái quán')), timeoutMs)),
    ])
    if (!statuses.size) throw new Error('ShopeeFood không trả trạng thái quán')
    return statuses
  } finally {
    await browser.close()
  }
}
