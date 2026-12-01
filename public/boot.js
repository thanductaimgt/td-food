// Điểm vào của trang: hỏi mật khẩu (nếu cần) TRƯỚC, rồi mới tải trò chơi (three.js, court.js...) và hiện màn hình chờ.
import { unlock } from './auth.js'

try {
  await unlock()
} catch (e) {
  document.body.classList.remove('auth-checking')
  window.__loading?.set(30, `Lỗi: ${e.message}. Thử tải lại trang.`)
  throw e
}
document.body.classList.remove('auth-checking') // qua cổng mật khẩu: hiện màn hình chờ
await import('./court.js')
