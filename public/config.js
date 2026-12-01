// Link mở app ShopeeFood (CONFIG.APP_SHOPEEFOOD_OPEN_LINK của app, môi trường production).
// Chỉ mở app bình thường, không truyền vị trí.
export const MORE_URL = 'https://app.shopeefood.vn'

// ---- Đăng nhập Google (auth.js) ----
// Client ID của OAuth "Web application" tạo ở https://console.cloud.google.com/apis/credentials
// (Authorized JavaScript origins: https://thanductaimgt.github.io và http://localhost:8182 khi chạy thử).
// Để trống thì trang không yêu cầu đăng nhập.
export const GOOGLE_CLIENT_ID = ''

// Chỉ các email này được vào. Lưu dạng SHA-256 của email (chữ thường) để không lộ email trong mã nguồn công khai.
export const ALLOWED_EMAIL_HASHES = [
  'aaeb65b3ac82331ec58db292dd4ddc9a70ef36a884f8f49a0683bea7890a1f2a',
  '14398590bbb74b54f5b7345117cc1db1ecc13e53f8528ca09add6fac354a327b',
  'a8a7e94e1da0000d71c6cb6bf5411eb3ae4383dfaa686a8900f99954c9b2c1c9',
]
