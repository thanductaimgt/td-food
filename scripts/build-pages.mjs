// Xuất bản tĩnh cho GitHub Pages vào dist/: giao diện (public/) + bản chụp dữ liệu quán (data/district-1.json).
// Cách dùng: node scripts/build-pages.mjs [--offline]   (--offline: dùng data/district-1.json có sẵn, không gọi ShopeeFood)
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { fetchDistrictShops } from '../crawler.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DIST = path.join(ROOT, 'dist')
const DISTRICT_ID = 1
const snapshotFile = path.join(ROOT, 'data', `district-${DISTRICT_ID}.json`)

async function loadSnapshot() {
  if (!process.argv.includes('--offline')) {
    const shops = await fetchDistrictShops({ districtId: DISTRICT_ID })
    return { at: Date.now(), shops }
  }
  return JSON.parse(await fs.readFile(snapshotFile, 'utf8'))
}

const snapshot = await loadSnapshot()
if (!snapshot.shops?.length) throw new Error('Bản chụp dữ liệu rỗng, dừng build')

await fs.rm(DIST, { recursive: true, force: true })
await fs.cp(path.join(ROOT, 'public'), DIST, { recursive: true })
await fs.mkdir(path.join(DIST, 'data'), { recursive: true })
await fs.writeFile(path.join(DIST, 'data', `district-${DISTRICT_ID}.json`), JSON.stringify(snapshot))
await fs.writeFile(path.join(DIST, '.nojekyll'), '')
console.log(`dist/ sẵn sàng: ${snapshot.shops.length} quán, chụp lúc ${new Date(snapshot.at).toISOString()}`)
