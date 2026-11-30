// Trạng thái mở cửa của quán. Gọi onUpdate nhiều lần:
//  1) ngay lập tức: ước tính theo giờ mở cửa lưu trong shops.json (theo giờ Việt Nam)
//  2) khi có server: kết quả thật từ ShopeeFood qua api/status (thay thế bản ước tính)
const VN_TZ = 'Asia/Ho_Chi_Minh'

function nowMinutesVN() {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: VN_TZ, hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date())
  const get = type => Number(parts.find(p => p.type === type).value) % 24
  return get('hour') * 60 + get('minute')
}
const toMinutes = t => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))

function estimate(shop) {
  // quán không có giờ mở cửa (đang đóng lúc chụp dữ liệu): dùng trạng thái đã chụp
  if (!shop.openTime || !shop.closeTime) return typeof shop.snapshotOpen === 'boolean' ? { isOpen: shop.snapshotOpen, openTime: null, closeTime: null } : null
  const now = nowMinutesVN()
  const open = toMinutes(shop.openTime)
  const close = toMinutes(shop.closeTime)
  const isOpen = open <= close ? now >= open && now < close : now >= open || now < close
  return { isOpen, openTime: shop.openTime, closeTime: shop.closeTime }
}

export function loadStatuses(shops, onUpdate, { liveTimeoutMs = 45000 } = {}) {
  const estimated = new Map()
  for (const shop of shops) {
    const e = estimate(shop)
    if (e) estimated.set(shop.rank, e)
  }
  onUpdate(estimated, { source: 'hours', checkedAt: Date.now() })

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), liveTimeoutMs)
  return fetch('api/status', { signal: controller.signal })
    .then(async res => {
      if (!res.ok || !(res.headers.get('content-type') || '').includes('json')) return
      const data = await res.json()
      const live = new Map()
      for (const shop of shops) {
        const s = data.statuses?.[shop.deliveryId]
        if (s) live.set(shop.rank, { isOpen: s.isOpen, openTime: s.openTime, closeTime: s.closeTime })
        else if (estimated.has(shop.rank)) live.set(shop.rank, estimated.get(shop.rank))
      }
      onUpdate(live, { source: data.stale ? 'live-stale' : 'live', checkedAt: data.checkedAt })
    })
    .catch(() => {})
    .finally(() => clearTimeout(timer))
}

export const describeSource = ({ source, checkedAt }) => {
  const t = new Date(checkedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
  if (source === 'live') return `trạng thái thật lúc ${t}`
  if (source === 'live-stale') return `trạng thái thật (cũ) lúc ${t}`
  return 'trạng thái ước tính theo giờ mở cửa'
}
