# td-food

Demo: danh sách quán ShopeeFood theo thứ tự ưu tiên, kèm phố ẩm thực 3D để đi dạo qua từng quán và mở link vào app.

## Chạy

```sh
npm install
npm run setup   # tải Chromium headless (1 lần)
npm start       # http://localhost:8182
```

Biến môi trường: `PORT` (mặc định 8182), `CHROME_PATH` (dùng Chrome/Chromium có sẵn thay cho bản Playwright).

## Cách hoạt động

- API của ShopeeFood yêu cầu request có chữ ký, nên không gọi trực tiếp được. `crawler.mjs` mở trang `shopeefood.vn/ho-chi-minh` bằng Chromium headless và đọc response của chính trang đó (`get_browsing_ids`, `get_browsing_infos`).
- Request lấy danh sách được thêm `district_ids` (Quận 1 = `1`) để lọc theo quận, và request lấy chi tiết được gom nhiều id vào một lần.
- `server.mjs` tính khoảng cách (haversine) từ tọa độ Vincom tới từng quán, lọc theo bán kính và trả JSON ở `GET /api/nearby?radius=1&limit=40` (tùy chọn `lat`, `lng`, `district`).
- Kết quả được cache 30 phút trong bộ nhớ và lưu ở `data/` (đã gitignore). Nếu lần gọi mới lỗi thì dùng bản cũ và báo trên giao diện. Giới hạn 6 lần gọi ShopeeFood mỗi phút.

## Giới hạn

- Chỉ lấy được ~23 quán của Quận 1 (độ dài danh sách theo quận mà trang trả về). Quán ở quận lân cận không có, kể cả khi gần Vincom.
- Tọa độ Vincom là gần đúng.
- Đây là API nội bộ không có tài liệu, có thể đổi bất cứ lúc nào, và việc đọc dữ liệu có thể trái điều khoản của ShopeeFood. Chỉ dùng thử cá nhân, không gọi dồn dập.

## Danh sách quán

`public/data/shops.json` là nguồn dữ liệu duy nhất của giao diện: mỗi quán có `rank` (thứ tự ưu tiên), tên, link ShopeeFood, địa chỉ quán, ảnh, tọa độ, `type` (loại món, quyết định mô hình 3D) và `brand`. Muốn đổi danh sách thì sửa file này (giữ thứ tự `rank`).

## Phố ẩm thực 3D

`public/court.html` + `court.js` + `props.js`: phố dài bằng Three.js (bản vendor trong `public/vendor/three`, three@0.187.0, MIT). Quán xếp hai bên, thứ tự ưu tiên tăng dần theo khoảng cách từ cổng. Mỗi quầy có mô hình món theo `type` (gà rán, cháo, chân gà sốt Thái, gà nướng, phá lấu, sushi/takoyaki, trà sữa, trứng vịt lộn, bánh & cà phê, mì cay, ăn vặt cá viên, cơm gà, sữa tươi, sữa chua, bánh tráng, trái cây, tacos). Nhân vật đi bằng WASD/mũi tên hoặc joystick cảm ứng; lại gần quầy thì hiện thông tin và nút mở ShopeeFood; nút "Danh sách" để nhảy tới quán bất kỳ.

## Chạy

```sh
npm install
npm start   # http://localhost:8182 (chỉ cần file tĩnh; server.mjs còn có /api/nearby cũ dùng crawler)
```

## Deploy lên GitHub Pages

Trang hoàn toàn tĩnh nên đưa thẳng lên Pages:

```sh
npm run build:pages   # sao chép public/ vào dist/
# đẩy nội dung dist/ lên nhánh gh-pages (Settings → Pages → Deploy from a branch → gh-pages)
```

## Chế độ cũ: quán gần Vincom Đồng Khởi

`crawler.mjs` + `server.mjs` (`GET /api/nearby`) vẫn còn: dùng Chromium headless (`npm run setup`) để đọc danh sách quán theo quận từ shopeefood.vn. API của ShopeeFood là nội bộ, không có tài liệu, có thể đổi bất cứ lúc nào và việc đọc có thể trái điều khoản; chỉ dùng thử cá nhân.
