// Xuất bản tĩnh cho GitHub Pages vào dist/: sao chép public/ (giao diện, mô hình 3D, dữ liệu quán).
//
// Mật khẩu vào trang KHÔNG nằm trong mã nguồn. Nó lấy từ biến môi trường SITE_PASSWORD (trên GitHub: Settings → Secrets and
// variables → Actions → secret SITE_PASSWORD; chạy local: đặt trong file .env hoặc `SITE_PASSWORD=... npm run build:pages`).
// Dữ liệu quán (data/shops.json) được mã hoá AES-256-GCM bằng khoá dẫn xuất từ mật khẩu (PBKDF2-SHA256, 600.000 vòng) và
// xuất ra data/shops.enc.json; bản rõ không có trong dist/. Trình duyệt nhập đúng mật khẩu mới giải mã được (xem public/auth.js).
//
// Cách dùng: node scripts/build-pages.mjs            (cần SITE_PASSWORD, tối thiểu 12 ký tự)
//            node scripts/build-pages.mjs --no-password   (cố ý build bản không khoá, chỉ để thử)
import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DIST = path.join(ROOT, 'dist')
const ITERATIONS = 600_000 // khuyến nghị OWASP cho PBKDF2-HMAC-SHA256
const MIN_LENGTH = 12

try {
  process.loadEnvFile(path.join(ROOT, '.env')) // .env đã nằm trong .gitignore
} catch {}

const noPassword = process.argv.includes('--no-password')
const password = process.env.SITE_PASSWORD
if (!noPassword) {
  if (!password) {
    console.error('Thiếu SITE_PASSWORD. Đặt biến môi trường (hoặc secret SITE_PASSWORD trên GitHub), hoặc chạy với --no-password để build bản không khoá.')
    process.exit(1)
  }
  if (password.length < MIN_LENGTH) {
    console.error(`SITE_PASSWORD quá ngắn (tối thiểu ${MIN_LENGTH} ký tự). Dùng một cụm từ dài, ví dụ 4–5 từ ngẫu nhiên.`)
    process.exit(1)
  }
}

const shopsFile = path.join(ROOT, 'public', 'data', 'shops.json')
const raw = await fs.readFile(shopsFile, 'utf8')
const { shops } = JSON.parse(raw)
if (!shops?.length) throw new Error('public/data/shops.json rỗng, dừng build')

await fs.rm(DIST, { recursive: true, force: true })
await fs.cp(path.join(ROOT, 'public'), DIST, { recursive: true })
await fs.writeFile(path.join(DIST, '.nojekyll'), '')

if (noPassword) {
  console.log(`dist/ sẵn sàng (KHÔNG khoá): ${shops.length} quán`)
} else {
  // Salt cố định theo ứng dụng (+ SITE_SALT tuỳ chọn): cùng mật khẩu thì ra cùng khoá ở mọi lần build, nên người dùng đã nhập
  // một lần không bị hỏi lại sau mỗi lần deploy; đổi mật khẩu thì khoá đổi theo và mọi thiết bị phải nhập lại.
  const salt = crypto.createHash('sha256').update(`td-food|${process.env.SITE_SALT ?? ''}`).digest()
  const key = crypto.pbkdf2Sync(password.normalize('NFKC'), salt, ITERATIONS, 32, 'sha256')
  const iv = crypto.randomBytes(12) // ngẫu nhiên mỗi lần build
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
  const data = Buffer.concat([cipher.update(raw, 'utf8'), cipher.final(), cipher.getAuthTag()]) // WebCrypto: bản mã + tag 16 byte
  const envelope = { v: 1, kdf: 'PBKDF2-SHA256', iter: ITERATIONS, salt: salt.toString('base64'), cipher: 'AES-256-GCM', iv: iv.toString('base64'), data: data.toString('base64') }
  await fs.writeFile(path.join(DIST, 'data', 'shops.enc.json'), JSON.stringify(envelope))
  await fs.rm(path.join(DIST, 'data', 'shops.json')) // bản rõ không được xuất bản
  console.log(`dist/ sẵn sàng (đã khoá bằng mật khẩu): ${shops.length} quán`)
}
