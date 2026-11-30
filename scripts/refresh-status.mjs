// Làm mới dữ liệu trạng thái lưu trong public/data/shops.json (giờ mở cửa, thời điểm mở lại của quán đang đóng).
// Dùng để ước tính khi không có server (GitHub Pages). Chạy trước khi build:pages: node scripts/refresh-status.mjs
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { fetchShopStatuses } from '../crawler.mjs'

const file = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'data', 'shops.json')
const data = JSON.parse(await fs.readFile(file, 'utf8'))
const statuses = await fetchShopStatuses(data.shops.map(s => s.deliveryId))

let open = 0
for (const shop of data.shops) {
  const st = statuses.get(shop.deliveryId)
  if (!st) continue
  if (st.isOpen) {
    open++
    if (st.openTime && st.closeTime) [shop.openTime, shop.closeTime] = [st.openTime, st.closeTime]
    delete shop.closedUntil
  } else {
    shop.closedUntil = st.closedUntil ?? null // quán đóng không trả giờ đóng cửa nên giữ giờ cũ (nếu có)
  }
  delete shop.snapshotOpen
}
data.statusSnapshotAt = new Date().toISOString()
await fs.writeFile(file, JSON.stringify(data, null, 1) + '\n')
console.log(`Đã cập nhật ${statuses.size}/${data.shops.length} quán: ${open} mở, ${statuses.size - open} đóng`)
