# Chợ đêm ck iu mimi 😘

Phố ẩm thực 3D về đêm: đi dạo (nhân vật nữ + 6 chú mèo: Múi tiu, Mái vàng, Mái đen, Mimi, Khoai tây, Mun) qua 38 quán ShopeeFood theo thứ tự ưu tiên, lại gần quầy để xem thông tin, mở hoặc chia sẻ link quán.

## Tính năng

- **Phố ẩm thực 3D** (Three.js): quán xếp hai bên phố, quán ưu tiên cao ở gần cổng. Mỗi quầy có mô hình món theo loại (gà rán, cháo, trà sữa, phá lấu, sushi...), bảng hiệu có ảnh quán, quầng sáng neon và dây đèn nhấp nháy.
- **Ban đêm**: dải ngân hà + sao nhấp nháy + trăng + sao băng, bầu trời xoay rất chậm.
- **Trạng thái mở cửa**: quán đóng cửa thì tắt đèn và treo bảng "ĐÓNG CỬA" (4 đèn đỏ quanh bảng).
  - Có server: gọi `/api/status` (đọc thật từ ShopeeFood, cache 5 phút).
  - Không có server (GitHub Pages): ước tính theo giờ mở cửa lưu trong `shops.json` (theo giờ Việt Nam), quán không có giờ thì dùng trạng thái đã chụp.
- **Điều khiển**: WASD / mũi tên / joystick; giữ phím lâu, Shift hoặc kéo joystick ra xa để chạy nhanh. Nút "Danh sách" (có ảnh quán, chấm mở/đóng) để nhảy tới quán. Đổi váy hồng / xanh băng.
- **Joystick tuỳ chỉnh** (điện thoại): nút "Joystick" ở góc trên → kéo joystick tới chỗ thích, bấm "Xong"; vị trí được nhớ cho các lần sau ("Mặc định" để đặt lại).
- **Menu quán**: lại gần quầy thì hiện bảng mờ; khung hình tự dịch lên để không che nhân vật. Nút **Chia sẻ** dùng menu chia sẻ của điện thoại (Web Share API), không hỗ trợ thì copy link.
- **Cổng "XEM THÊM"** ở cuối phố: đi qua thì mở app ShopeeFood (`public/config.js`, vị trí hiện là Vincom Center Đồng Khởi; link chưa truyền được vị trí vì chưa biết tham số).

## Dữ liệu

`public/data/shops.json`: mỗi quán có `rank` (thứ tự ưu tiên), `deliveryId`, tên, link, địa chỉ quán, ảnh, tọa độ, `type` (loại món, quyết định mô hình 3D), `brand`, `openTime`/`closeTime`, `snapshotOpen`. Muốn đổi danh sách thì sửa file này.

## Chạy

```sh
npm install
npm run setup   # tải Chromium headless (chỉ cần nếu dùng /api/status)
npm start       # http://localhost:8182
```

`server.mjs` phục vụ `public/` và hai API dùng Chromium headless để đọc dữ liệu từ shopeefood.vn: `/api/status` (trạng thái mở cửa) và `/api/nearby` (chế độ cũ: quán theo quận). API của ShopeeFood là nội bộ, không có tài liệu, có thể đổi bất cứ lúc nào và việc đọc có thể trái điều khoản; chỉ dùng thử cá nhân.

## Deploy lên GitHub Pages

```sh
npm run build:pages   # sao chép public/ vào dist/
# đẩy nội dung dist/ lên nhánh gh-pages (Settings → Pages → Deploy from a branch → gh-pages)
```

Trang tĩnh nên không có `/api/status` thật: dùng bản ước tính theo giờ.

## Cấu trúc

`court.js` (cảnh, quầy, đèn, điều khiển) · `character.js` (nhân vật) · `cats.js` (mèo) · `props.js` (mô hình món) · `sky.js` (bầu trời) · `status.js` (trạng thái mở cửa) · `config.js` (vị trí / link mở app) · `vendor/three` (three@0.187.0, MIT).
