// Vị trí đang dùng để mở ShopeeFood ("Xem thêm" ở cuối phố). Vị trí thật sẽ chọn sau.
export const LOCATION = { name: 'Vincom Center Đồng Khởi', lat: 10.7782, lng: 106.7019 }

// Link mở app ShopeeFood (CONFIG.APP_SHOPEEFOOD_OPEN_LINK của app, môi trường production).
// Chưa tìm thấy tham số nào để truyền vị trí qua link này, nên chưa gắn lat/lng vào URL.
// Khi biết định dạng đúng, chỉ cần sửa hàm này.
export function buildMoreUrl(_location = LOCATION) {
  return 'https://app.shopeefood.vn'
}
