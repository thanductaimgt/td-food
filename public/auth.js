import { GOOGLE_CLIENT_ID, ALLOWED_EMAIL_HASHES } from './config.js'

// Đăng nhập bằng Google (Google Identity Services). Chỉ các email trong ALLOWED_EMAIL_HASHES được vào.
// Trạng thái đăng nhập lưu vĩnh viễn trong localStorage ('authUser'); không có chức năng đăng xuất.
//
// LƯU Ý: đây là trang tĩnh (GitHub Pages) nên việc chặn chỉ diễn ra ở phía trình duyệt: nó ngăn người lạ vào giao diện,
// nhưng không phải bảo mật thật sự (file mã nguồn và dữ liệu vẫn tải được công khai).
const KEY = 'authUser'

// SHA-256 thuần JS (crypto.subtle chỉ có trên HTTPS / localhost)
function sha256(str) {
  const K = new Uint32Array(64)
  for (let i = 0, n = 2; i < 64; n++) {
    let prime = true
    for (let d = 2; d * d <= n; d++) if (n % d === 0) prime = false
    if (prime) K[i++] = (Math.cbrt(n) % 1) * 4294967296
  }
  const H = new Uint32Array(8)
  for (let i = 0, n = 2; i < 8; n++) {
    let prime = true
    for (let d = 2; d * d <= n; d++) if (n % d === 0) prime = false
    if (prime) H[i++] = (Math.sqrt(n) % 1) * 4294967296
  }
  const bytes = new TextEncoder().encode(str)
  const len = bytes.length
  const padded = new Uint8Array((((len + 9 + 63) >> 6) << 6))
  padded.set(bytes)
  padded[len] = 0x80
  new DataView(padded.buffer).setUint32(padded.length - 4, len * 8)
  const w = new Uint32Array(64)
  const rotr = (x, n) => (x >>> n) | (x << (32 - n))
  for (let off = 0; off < padded.length; off += 64) {
    const dv = new DataView(padded.buffer, off, 64)
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(i * 4)
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3)
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10)
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0
    }
    let [a, b, c, d, e, f, g, h] = H
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0
    }
    H[0] += a; H[1] += b; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h
  }
  return [...H].map(x => x.toString(16).padStart(8, '0')).join('')
}

const isAllowed = email => ALLOWED_EMAIL_HASHES.includes(sha256(String(email).trim().toLowerCase()))

function stored() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (v?.email && isAllowed(v.email)) return v
  } catch {}
  return null
}

function loadGsi() {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) return resolve()
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => reject(new Error('Không tải được Google Sign-In (kiểm tra kết nối mạng)'))
    document.head.appendChild(s)
  })
}

// Xác thực ID token với Google (kiểm tra chữ ký phía Google), rồi kiểm tra email có quyền không.
async function verify(credential) {
  const res = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`)
  if (!res.ok) throw new Error('Google không xác nhận được phiên đăng nhập, thử lại nhé')
  const t = await res.json()
  const iss = String(t.iss || '')
  if (t.aud !== GOOGLE_CLIENT_ID || !/^(https:\/\/)?accounts\.google\.com$/.test(iss) || Number(t.exp) * 1000 < Date.now())
    throw new Error('Phiên đăng nhập không hợp lệ, thử lại nhé')
  if (String(t.email_verified) !== 'true') throw new Error('Email Google này chưa được xác minh')
  return String(t.email).toLowerCase()
}

// Trả về { email } khi đã được phép vào. Chưa đăng nhập thì hiện màn hình đăng nhập và chờ.
export async function requireLogin() {
  const saved = stored()
  if (saved) return saved
  if (!GOOGLE_CLIENT_ID) {
    console.warn('Chưa cấu hình GOOGLE_CLIENT_ID (config.js): bỏ qua bước đăng nhập')
    return { email: null }
  }
  const box = document.getElementById('login')
  const msg = document.getElementById('login-msg')
  document.body.classList.add('need-login')
  const setMsg = (t, bad = true) => {
    msg.textContent = t
    msg.classList.toggle('bad', bad)
  }
  return new Promise(resolve => {
    const finish = email => {
      localStorage.setItem(KEY, JSON.stringify({ email, at: Date.now() }))
      navigator.storage?.persist?.() // xin giữ dữ liệu lâu dài, trình duyệt không tự xoá khi thiếu bộ nhớ
      document.body.classList.remove('need-login')
      resolve({ email })
    }
    const onCredential = async ({ credential }) => {
      setMsg('Đang kiểm tra tài khoản...', false)
      try {
        const email = await verify(credential)
        if (!isAllowed(email)) {
          window.google.accounts.id.disableAutoSelect()
          return setMsg(`Tài khoản ${email} không có quyền vào. Hãy đăng nhập bằng tài khoản được cấp quyền.`)
        }
        finish(email)
      } catch (e) {
        setMsg(e.message)
      }
    }
    const init = () =>
      loadGsi()
        .then(() => {
          window.google.accounts.id.initialize({ client_id: GOOGLE_CLIENT_ID, callback: onCredential, auto_select: true, cancel_on_tap_outside: false, itp_support: true })
          const btn = document.getElementById('g-btn')
          btn.innerHTML = ''
          window.google.accounts.id.renderButton(btn, { theme: 'filled_blue', size: 'large', text: 'signin_with', shape: 'pill', logo_alignment: 'left', width: 260, locale: 'vi' })
          setMsg('Chỉ tài khoản được cấp quyền mới vào được.', false)
        })
        .catch(e => {
          setMsg(e.message)
          box.querySelector('#login-retry').hidden = false
        })
    box.querySelector('#login-retry').onclick = () => {
      box.querySelector('#login-retry').hidden = true
      setMsg('Đang tải Google Sign-In...', false)
      init()
    }
    setMsg('Đang tải Google Sign-In...', false)
    init()
  })
}
