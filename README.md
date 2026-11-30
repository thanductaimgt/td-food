# td-food

Demo: hiện các quán ShopeeFood gần **Vincom Center Đồng Khởi** (72 Lê Thánh Tôn, Q1, TP.HCM) để thử flow chọn quán → mở link trong app.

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

## Deploy lên GitHub Pages

GitHub Pages chỉ phục vụ file tĩnh nên không chạy được `server.mjs`. Thay vào đó xuất một bản chụp dữ liệu quán thành JSON, trang tự tính khoảng cách ở trình duyệt:

```sh
npm run build:pages            # gọi ShopeeFood qua Chromium headless, ghi dist/ (thêm -- --offline để dùng data/ có sẵn)
# đẩy nội dung dist/ lên nhánh gh-pages (Settings → Pages → Deploy from a branch → gh-pages)
```

Dữ liệu trên Pages là bản chụp tại thời điểm build, không tự cập nhật: chạy lại `npm run build:pages` và đẩy lại nhánh `gh-pages` khi cần làm mới.

## Food court 3D (bản thử)

`public/court.html` + `court.js`: sân food court 3D bằng Three.js (bản vendor trong `public/vendor/three`, three@0.187.0, MIT). Nhân vật đi bằng WASD/mũi tên hoặc joystick cảm ứng; mỗi quầy là một quán gần Vincom (tối đa 8), lại gần quầy thì hiện thông tin quán và nút mở link ShopeeFood. Dữ liệu lấy qua `nearby.js` (server nếu có, không thì bản chụp tĩnh).
