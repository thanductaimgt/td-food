// Cổng mật khẩu. Mật khẩu KHÔNG nằm trong mã nguồn và cũng không có bản băm của nó ở đâu cả:
//  - Lúc build (scripts/build-pages.mjs) dữ liệu quán được mã hoá AES-256-GCM bằng khoá dẫn xuất từ mật khẩu (PBKDF2-SHA256,
//    600.000 vòng, salt riêng) → data/shops.enc.json. Nhập đúng mật khẩu = giải mã thành công; sai = không đọc được dữ liệu.
//  - Nhập đúng một lần: khoá AES (CryptoKey KHÔNG xuất ra được) được lưu trong IndexedDB của trình duyệt, lần sau tự giải mã,
//    không hỏi lại. Mật khẩu không được lưu ở bất cứ đâu. Đổi mật khẩu → dữ liệu mã hoá bằng khoá mới → khoá cũ giải mã thất bại
//    → hỏi lại mật khẩu.
//  - Nhập sai nhiều lần thì bị khoá tạm (tăng dần), giảm tốc độ dò mật khẩu.
// Không có file data/shops.enc.json (chạy dev local) thì không đòi mật khẩu và đọc data/shops.json như bình thường.
//
// LƯU Ý: đây là trang tĩnh nên mã nguồn (JS, mô hình 3D) vẫn tải được công khai; chỉ dữ liệu quán được mã hoá thật sự.
const ENC_URL = 'data/shops.enc.json'
const PLAIN_URL = 'data/shops.json'
const DB_NAME = 'td-food-auth'
const STORE = 'keys'
const KEY_ID = 'shops'
const FAIL_KEY = 'authFails'
const FREE_TRIES = 3

let shops = null
export const getShops = () => shops

const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0))

// ---- IndexedDB: lưu CryptoKey không xuất ra được ----
const idb = () =>
  new Promise((resolve, reject) => {
    const r = indexedDB.open(DB_NAME, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(STORE)
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  })
async function idbOp(mode, fn) {
  try {
    const db = await idb()
    return await new Promise((resolve, reject) => {
      const req = fn(db.transaction(STORE, mode).objectStore(STORE))
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
  } catch {
    return undefined // trình duyệt chặn IndexedDB (chế độ riêng tư...): chỉ là không nhớ được mật khẩu
  }
}
const loadKey = () => idbOp('readonly', s => s.get(KEY_ID))
const saveKey = key => idbOp('readwrite', s => s.put(key, KEY_ID))
const dropKey = () => idbOp('readwrite', s => s.delete(KEY_ID))

async function decrypt(key, env) {
  try {
    const buf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(env.iv) }, key, b64(env.data))
    return JSON.parse(new TextDecoder().decode(buf))
  } catch {
    return null // sai khoá (sai / đã đổi mật khẩu) hoặc dữ liệu hỏng
  }
}

async function deriveKey(password, env) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password.normalize('NFKC')), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64(env.salt), iterations: env.iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt'])
}

// ---- khoá tạm khi nhập sai nhiều lần ----
const fails = () => {
  try {
    return JSON.parse(localStorage.getItem(FAIL_KEY) || '{"n":0,"until":0}')
  } catch {
    return { n: 0, until: 0 }
  }
}
function recordFail() {
  const f = fails()
  f.n++
  if (f.n >= FREE_TRIES) f.until = Date.now() + Math.min(5 * 2 ** (f.n - FREE_TRIES), 300) * 1000 // 5s, 10s, 20s ... tối đa 5 phút
  localStorage.setItem(FAIL_KEY, JSON.stringify(f))
}

async function fetchEnvelope() {
  const res = await fetch(ENC_URL, { cache: 'no-cache' })
  if (!res.ok) return null
  try {
    const env = await res.json()
    return env?.data && env?.iv && env?.salt ? env : null
  } catch {
    return null
  }
}

async function fetchPlain() {
  const res = await fetch(PLAIN_URL)
  if (!res.ok) throw new Error('Không tải được danh sách quán')
  return res.json()
}

function promptPassword(env) {
  const form = document.getElementById('login')
  const input = document.getElementById('login-pass')
  const msg = document.getElementById('login-msg')
  const btn = document.getElementById('login-go')
  const eye = document.getElementById('login-eye')
  document.body.classList.add('need-login')
  const setMsg = (t, bad = true) => {
    msg.textContent = t
    msg.classList.toggle('bad', bad)
  }
  let timer = 0
  const lockout = () => {
    clearInterval(timer)
    const tick = () => {
      const left = Math.ceil((fails().until - Date.now()) / 1000)
      const locked = left > 0
      input.disabled = btn.disabled = locked
      if (locked) setMsg(`Nhập sai nhiều lần, thử lại sau ${left} giây.`)
      else {
        clearInterval(timer)
        if (msg.classList.contains('bad') && msg.textContent.startsWith('Nhập sai nhiều lần')) setMsg('')
        input.focus()
      }
    }
    tick()
    if (fails().until > Date.now()) timer = setInterval(tick, 500)
  }
  lockout()
  eye.onclick = () => {
    input.type = input.type === 'password' ? 'text' : 'password'
    eye.textContent = input.type === 'password' ? '👁' : '🙈'
  }
  if (!window.crypto?.subtle) setMsg('Trình duyệt này không hỗ trợ mã hoá (cần mở trang bằng HTTPS).')
  input.focus()
  return new Promise(resolve => {
    form.onsubmit = async e => {
      e.preventDefault()
      const pw = input.value
      if (!pw || btn.disabled || !window.crypto?.subtle) return
      input.disabled = btn.disabled = true
      setMsg('Đang kiểm tra...', false)
      await new Promise(r => setTimeout(r, 30)) // cho chữ "Đang kiểm tra" kịp hiện trước khi tính khoá (vài trăm ms)
      try {
        const key = await deriveKey(pw, env)
        const data = await decrypt(key, env)
        if (data) {
          input.value = ''
          localStorage.removeItem(FAIL_KEY)
          await saveKey(key)
          navigator.storage?.persist?.() // xin trình duyệt giữ dữ liệu lâu dài, không tự xoá khi thiếu bộ nhớ
          shops = data
          document.body.classList.remove('need-login')
          return resolve()
        }
        recordFail()
        input.value = ''
        input.disabled = btn.disabled = false
        setMsg('Sai mật khẩu, thử lại nhé.')
        lockout()
      } catch (err) {
        input.disabled = btn.disabled = false
        setMsg(`Lỗi: ${err.message}`)
      }
    }
  })
}

// Gọi trước khi tải phần còn lại của trò chơi (boot.js). Xong thì getShops() có dữ liệu quán.
export async function unlock() {
  const env = await fetchEnvelope()
  if (!env) {
    shops = await fetchPlain()
    return
  }
  const saved = window.crypto?.subtle ? await loadKey() : undefined
  if (saved) {
    const data = await decrypt(saved, env)
    if (data) {
      shops = data
      return
    }
    await dropKey() // khoá cũ không còn đúng (đã đổi mật khẩu)
  }
  await promptPassword(env)
}
