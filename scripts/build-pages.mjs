// Xuất bản tĩnh cho GitHub Pages vào dist/: sao chép public/ (giao diện, mô hình 3D và data/shops.json).
// Cách dùng: node scripts/build-pages.mjs
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DIST = path.join(ROOT, 'dist')

const { shops } = JSON.parse(await fs.readFile(path.join(ROOT, 'public', 'data', 'shops.json'), 'utf8'))
if (!shops?.length) throw new Error('public/data/shops.json rỗng, dừng build')

await fs.rm(DIST, { recursive: true, force: true })
await fs.cp(path.join(ROOT, 'public'), DIST, { recursive: true })
await fs.writeFile(path.join(DIST, '.nojekyll'), '')
console.log(`dist/ sẵn sàng: ${shops.length} quán`)
