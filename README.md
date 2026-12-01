# Chợ đêm ck iu mimi 😘

Phố ẩm thực 3D về đêm: đi dạo (nhân vật nữ + 6 chú mèo: Múi tiu, Mái vàng, Mái đen, Mimi, Khoai tây, Mun) qua 38 quán ShopeeFood theo thứ tự ưu tiên, lại gần quầy để xem thông tin, mở hoặc chia sẻ link quán.

## Tính năng

- **Phố ẩm thực 3D** (Three.js): quán xếp hai bên phố, quán ưu tiên cao ở gần cổng. Mỗi quầy có mô hình món theo loại (gà rán, cháo, trà sữa, phá lấu, sushi...), bảng hiệu có ảnh quán, quầng sáng neon và dây đèn nhấp nháy.
- **Mùa Noel**: tuyết rơi + sàn tuyết, tuyết đọng trên mái quầy, cổng chào vòm bóng bay Giáng sinh (đỏ - xanh thông - vàng, kẹo gậy, kẹo bạc hà xoắn, sao vàng, dây cờ chữ "CHỢ ĐÊM / CK IU MIMI", biển phụ đề số quán / mở / đóng; `gate.js`) và cổng "ShopeeFood" (cam) trang trí Noel (mũ ông già Noel, vòng hoa, dây lá thông có đèn, quà, kẹo gậy, thông). Dọc phố có thông nhỏ, quà, kẹo gậy, người tuyết ở các khe giữa quầy, hàng thông có đèn nháy phía sau và dây đèn giăng ngang phố.
- **Lâu đài Disneyland** giữa hồ phun nước cầu vồng (đèn màu, cửa sổ sáng) ở quảng trường đầu phố.
- **Biển hiệu quán** lớn, nghiêng về phía camera (phóng to thêm trên điện thoại), các quầy cách nhau xa hơn để biển hiệu không che nhau.
- Nhân vật chính cầm **cây gậy bida vằn trắng đỏ** theo chủ đề Noel.
- **Xe chó kéo ông già Noel** bay ngang qua phố thỉnh thoảng (khoảng 40–80 giây một lần, lần đầu sau ~14 giây), kèm tiếng "hô hô hô" (đoạn âm thanh thật `public/audio/hohoho.mp3`) và bong bóng chat.
- **Nhạc nền** phát qua YouTube IFrame API (`music.js`, video chính thức; không lưu file nhạc có bản quyền trong repo): mặc định *All I Want for Christmas Is You* (Mariah Carey), kèm *Last Christmas* (Ariana Grande), các bài của Billie Eilish và Lady Gaga. Đổi bài / bật tắt trong bảng điều khiển 3D (◀ ▶ hoặc bấm tên bài để mở danh sách). Bắt đầu ở lần chạm / bấm phím đầu tiên (trình duyệt chặn tự phát). Khung trình phát YouTube được ẩn (vô hình, `#music` trong `index.html`); điều khoản YouTube yêu cầu trình phát phải nhìn thấy nên có thể bị chặn bất cứ lúc nào. Muốn hiện lại thì sửa CSS `#music` (width 200px, height 113px, opacity 1). Tiếng "hô hô hô" của ông già Noel vẫn là file âm thanh riêng (`audio.js`) và làm nhạc nhỏ lại trong giây lát.
- Nhân vật chính **"vk iu mimi 😘"** và **"ck iu mimi 😘"** (shipper ShopeeFood: mũ bảo hiểm và đồng phục cam, tay xách túi giữ nhiệt giao hàng) chạy theo; cùng 6 chú mèo, tất cả đội mũ/quàng khăn Noel.
- **Cảnh quanh chợ**: làng quê hẻo lánh phủ tuyết — đồi tuyết ở chân trời, các cụm nhà sáng đèn (cửa sổ phát sáng, khói bếp), rừng thông thưa (`village.js`).
- **Ban đêm**: dải ngân hà + sao nhấp nháy + trăng + sao băng, bầu trời xoay rất chậm.
- **Trạng thái mở cửa**: quán đóng cửa thì tắt đèn và treo bảng "ĐÓNG CỬA" (4 đèn đỏ quanh bảng).
  - Có server: gọi `/api/status` (đọc thật từ ShopeeFood, cache 5 phút).
  - Không có server (GitHub Pages): ước tính từ dữ liệu lưu trong `shops.json` (giờ mở/đóng cửa, và thời điểm mở lại `closedUntil` của quán đang đóng; quán không rõ thì không treo bảng). Chạy `npm run refresh:status` trước khi build để làm mới dữ liệu này.
- **Điều khiển**:
  - Máy tính: **WASD / mũi tên** để đi (giữ lâu hoặc Shift để chạy nhanh); **nhấn giữ chuột trái và kéo** để xoay góc nhìn (trái/phải, lên/xuống); **cuộn chuột** hoặc thao tác zoom trên trackpad (pinch / hai ngón) để zoom.
  - Điện thoại: **nửa trái màn hình** vuốt để chạy theo hướng vuốt (so với hướng camera nhìn), vuốt xa hơn điểm chạm ban đầu thì chạy nhanh (x3); **nửa phải màn hình** vuốt để xoay góc nhìn; **hai ngón chụm / bung** để zoom. Chạy và xoay góc nhìn dùng được cùng lúc bằng hai ngón (mỗi ngón một nửa màn hình).
  - Camera quay quanh nhân vật (không tự quay theo hướng đi). Hướng chạy chốt theo góc nhìn lúc bắt đầu chạy: xoay góc nhìn khi đang chạy không làm đổi hướng chạy (chỉ đổi khi bạn đổi hướng bấm / vuốt).
  - Chỉ zoom được khi đứng yên: đang chạy thì cuộn chuột / pinch bị bỏ qua. Zoom hai ngón dùng được ở bất kỳ đâu trên màn hình: hai ngón cùng nửa màn hình hoặc đặt gần nhau là zoom ngay; hai ngón ở hai nửa thì chờ nhích vài pixel, nếu hai ngón chủ yếu tiến lại gần / ra xa nhau là zoom, còn không là ngón trái chạy + ngón phải xoay. Nếu đã chạy / xoay được khoảng 0,35 giây thì ngón thứ hai chỉ là điều khiển còn lại (không zoom).
  - Chạm nhẹ (không kéo) vào bảng điều khiển 3D để bấm nút.
- **Menu quán**: lại gần quầy thì hiện bảng rất trong suốt để nhìn xuyên thấy nhân vật phía sau (camera không đổi góc). Nút **Chia sẻ** dùng menu chia sẻ của điện thoại (Web Share API), không hỗ trợ thì copy link.
- **Bảng điều khiển 3D ở Disneyland**: lại gần lâu đài thì từ đỉnh tháp "chiếu" lên một bảng điều khiển 3D lơ lửng (hiệu ứng máy chiếu hologram) gồm Nhạc, Váy, Random quán, Danh sách quán, và đổi giao diện Tự động / Ban ngày / Ban đêm. Góc phải trên có nút 🏰 (về Disneyland và mở bảng) và 🔄 (tải lại trang).
- **Theme sáng / tối**: mặc định từ 6h sáng đến trước 17h chiều giờ Việt Nam là ban ngày, còn lại là ban đêm. Lựa chọn trong bảng điều khiển được ưu tiên nhưng chỉ có hiệu lực trong ngày, sang ngày mới tự về chế độ tự động.
- **Pet thằn lằn** (iguana xanh lá) chạy theo nhân vật; **người bán hàng** (nam/nữ ngẫu nhiên) đứng sau mỗi quầy; ck mặc đồng phục tài xế ShopeeFood (mũ bảo hiểm cam, áo khoác bomber cam có dải phản quang, balo giữ nhiệt). Bảng tên dạng ô thoại có mũi nhọn chỉ vào đầu.
- **Random quán = vòng quay may mắn** (nút 🎲 Random): các quán được chọn trở thành các ô trên vòng quay (tick chọn trong danh sách bên dưới; có nút Chọn tất cả / Bỏ chọn hết / Chỉ quán đang mở), bấm QUAY để quay rồi dừng ở một quán. Kết quả chọn bằng `crypto.getRandomValues` (không thiên vị) trước, vòng quay chỉ quay tới đúng ô đó. Chốt xong bấm "Đi tới quán". Lựa chọn được nhớ trên máy.
- **Cổng "XEM THÊM"** ở cuối phố: đi qua thì mở app ShopeeFood (`public/config.js`, chỉ mở app bình thường, không truyền vị trí). Trên điện thoại chuyển trang trực tiếp, trên máy tính mở tab mới; luôn có nút "Mở ShopeeFood" dự phòng.

## Hiệu năng

- Tuyết rơi tính hoàn toàn trên GPU (vertex shader), cỡ hạt tuyết / quầng sáng bị chặn trên; ban ngày tuyết nhỏ và mờ hơn.
- Tự hạ `pixelRatio` khi khung hình chậm kéo dài (nâng lại khi máy thoải mái); bóng đổ vẽ lại mỗi 2 khung hình trên điện thoại.
- Điện thoại: ít đèn thật hơn, tầm vẽ quầy / người bán ngắn hơn, 1100 hạt tuyết; đèn nhấp nháy và ánh đèn làng cập nhật 10–24 lần/giây thay vì mỗi khung hình; dải ngân hà chỉ tạo khi dùng đến ban đêm.


## Màn hình chờ, icon, mật khẩu

- **Màn hình chờ** kiểu Giáng sinh (cây thông, đèn nhấp nháy, tuyết, thanh tiến trình sọc kẹo gậy) hiện sau khi qua cổng mật khẩu và tắt khi cảnh, danh sách quán và các biển hiệu gần nhất đã sẵn sàng (`#loader` trong `index.html`, tiến trình do `court.js` báo).
- **Icon trang web**: `icons/icon.svg` (nền cam ShopeeFood, bát phở đội mũ ông già Noel) + các bản PNG (`icon-192/512`, `apple-touch-icon`, `favicon-32`) + `favicon.ico`; khai báo trong `index.html` và `manifest.webmanifest`.
- **Mật khẩu vào trang** (`auth.js`, `boot.js`): trang mật khẩu hiện TRƯỚC màn hình chờ, nhập đúng mới tải trò chơi. Nhập một lần, lần sau vào thẳng; chỉ hỏi lại khi mật khẩu đã đổi.
  - Mật khẩu **không nằm trong mã nguồn**, cũng không có bản băm của nó ở đâu. Lúc build, `scripts/build-pages.mjs` mã hoá dữ liệu quán (`data/shops.json`) bằng AES-256-GCM với khoá dẫn xuất từ mật khẩu (PBKDF2-SHA256, 600.000 vòng, salt riêng) thành `data/shops.enc.json`; bản rõ không được xuất bản. Nhập đúng mật khẩu = giải mã được dữ liệu.
  - Trình duyệt chỉ lưu **khoá AES không xuất ra được** (IndexedDB) để lần sau tự giải mã, không lưu mật khẩu. Đổi mật khẩu → dữ liệu mã hoá bằng khoá mới → khoá cũ giải mã thất bại → hỏi lại. Build lại với cùng mật khẩu thì không bị hỏi lại.
  - Nhập sai 3 lần thì bị khoá tạm (5 s, 10 s, 20 s... tối đa 5 phút).
  - Mật khẩu nằm ở biến môi trường `SITE_PASSWORD` (độ dài và ký tự tuỳ ý, không có quy tắc kiểm tra; mật khẩu càng dài thì càng khó bị dò). Trên GitHub: *Settings → Secrets and variables → Actions → New repository secret* tên `SITE_PASSWORD`; workflow `.github/workflows/deploy.yml` tự build và đẩy lên `gh-pages` mỗi lần push nhánh `dw/nearby-shops-demo` (hoặc chạy tay ở tab Actions). Build local: tạo `.env` từ `.env.example` rồi `npm run build:pages` (thiếu mật khẩu thì build thất bại, `--no-password` để cố ý build bản không khoá). Chạy dev (`npm start`) thì không có file mã hoá nên không đòi mật khẩu.
  - Giới hạn: đây là trang tĩnh nên JS và mô hình 3D vẫn tải được công khai; chỉ dữ liệu quán được mã hoá thật sự (không có mật khẩu thì thấy phố trống). Mật khẩu ngắn thì dễ bị dò hơn vì kẻ tấn công có thể dò mật khẩu offline trên file mã hoá. Safari có thể xoá IndexedDB của trang sau một thời gian không dùng (khi đó phải nhập lại).

## Dữ liệu

`public/data/shops.json`: mỗi quán có `rank` (thứ tự ưu tiên), `deliveryId`, tên, link, địa chỉ quán, ảnh, tọa độ, `type` (loại món, quyết định mô hình 3D), `brand`, `openTime`/`closeTime`, `closedUntil`. Muốn đổi danh sách thì sửa file này.

## Chạy

```sh
npm install
npm run setup   # tải Chromium headless (chỉ cần nếu dùng /api/status)
npm start       # http://localhost:8182
```

`server.mjs` phục vụ `public/` và hai API dùng Chromium headless để đọc dữ liệu từ shopeefood.vn: `/api/status` (trạng thái mở cửa) và `/api/nearby` (chế độ cũ: quán theo quận). API của ShopeeFood là nội bộ, không có tài liệu, có thể đổi bất cứ lúc nào và việc đọc có thể trái điều khoản; chỉ dùng thử cá nhân.

## Deploy lên GitHub Pages

Tự động: push lên nhánh `dw/nearby-shops-demo` → GitHub Actions (`.github/workflows/deploy.yml`) build với secret `SITE_PASSWORD` và đẩy lên nhánh `gh-pages` (Settings → Pages → Deploy from a branch → `gh-pages`).

Thủ công:

```sh
cp .env.example .env     # điền SITE_PASSWORD
npm run build:pages      # sao chép public/ vào dist/, mã hoá dữ liệu quán
# rồi đẩy nội dung dist/ lên nhánh gh-pages
```

Trang tĩnh nên không có `/api/status` thật: dùng bản ước tính theo giờ.

## Cấu trúc

`court.js` (cảnh, quầy, đèn, điều khiển) · `random.js` (random quán) · `castle.js` (lâu đài) · `noel.js` (trang trí, tuyết) · `sleigh.js` (xe ông già Noel) · `audio.js` (hô hô hô) · `music.js` (nhạc YouTube) · `gate.js` (cổng bóng bay) · `auth.js` + `boot.js` (mật khẩu) · `optimize.js` (gộp mesh giảm draw call) · `perf.js` (giới hạn cỡ hạt, tự hạ độ phân giải khi máy yếu) · `character.js` (nhân vật) · `cats.js` (mèo) · `props.js` (mô hình món) · `sky.js` (bầu trời) · `status.js` (trạng thái mở cửa) · `config.js` (link mở app) · `ck.js` (nhân vật ck) · `uniform.js` (đồng phục ShopeeFood) · `seller.js` (người bán) · `iguana.js` (pet thằn lằn) · `controlpanel.js` (bảng điều khiển 3D) · `village.js` (cảnh làng tuyết) · `nametag.js` · `vendor/three` (three@0.187.0, MIT).

## Ghi nguồn

- Tiếng "hô hô hô": đoạn "Free Santa Sound Effect | Ho Ho Ho Merry Christmas" của kênh YouTube **Royalty Beat SFX** (tác giả ghi là royalty free), chỉ lấy phần âm thanh (mono, mp3).
- Hình ảnh quán: lấy từ ShopeeFood (hotlink), thuộc về các quán / ShopeeFood.
