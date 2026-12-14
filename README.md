# Travel Plan — multi-user app + Japan deck

Repo gồm **hai phần**:
1. **Multi-user Travel Planning app** (mới) — `server/` + `web/`, chạy tại `/app/`: tài khoản, nhiều trip, mời thành viên bằng invite code, phân quyền owner/editor/viewer, Timeline · Stays · Money · Board · Checklist · Purchases · Changes · Settings. Agent: đọc `AGENTS.md` trước.
2. **Japan Travel Planning deck** (baseline, giữ nguyên) — mô tả bên dưới.

## Multi-user app — chạy local
Yêu cầu: **Node.js ≥ 22.13**. Database là **Postgres**: trên Vercel dùng Neon (`DATABASE_URL`); khi chạy local không có
`DATABASE_URL` thì app dùng **PGlite** (Postgres nhúng, không cần cài gì) lưu ở `var/pglite`. E2E cần Edge hoặc Chrome.
```
npm install
npm run db:migrate          # tạo/ cập nhật schema (PGlite: var/pglite, hoặc DATABASE_URL nếu có)
npm run db:seed             # (tuỳ chọn) 2 user demo + trip mẫu; in mật khẩu 1 lần
npm start                   # http://127.0.0.1:3000/app/
```
Kiểm tra: `npm run lint` · `npm test` (unit + API, PGlite in-memory) · `npm run test:e2e` · `npm run verify` (tất cả).
PGlite chỉ cho **một process** mở cùng lúc: dừng `npm start` trước khi chạy `db:*` trên cùng thư mục dữ liệu.

**Dữ liệu cũ (SQLite `var/travel.db`, trước khi chuyển sang Postgres):** `npm run db:import-sqlite` chép toàn bộ sang
database đích (`DATABASE_URL` nếu có, không thì PGlite local). Chỉ chạy khi đích chưa có user; mọi người đăng nhập lại.

### Cấu hình (biến môi trường)
| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `DATABASE_URL` | – | Postgres (Neon: chuỗi **pooled**). Trống → PGlite local |
| `PGLITE_DIR` | `var/pglite` | thư mục dữ liệu PGlite khi không có `DATABASE_URL` |
| `PORT` / `HOST` | `3000` / `127.0.0.1` | địa chỉ lắng nghe (server chạy lâu dài) |
| `SESSION_DAYS` | `30` | hạn phiên đăng nhập (trượt) |
| `SECURE_COOKIES` / `TRUST_PROXY` | bật trên Vercel | `1` khi tự host sau HTTPS / reverse proxy |
| `AUTH_RATE_LIMIT` | `30` | số lần đăng nhập/đăng ký mỗi IP mỗi 15 phút (đếm theo từng instance) |
| `PG_POOL_MAX` | `5` | số kết nối Postgres tối đa mỗi instance |
| `SEED_PASSWORD` | ngẫu nhiên | mật khẩu cho user demo khi seed |

## Deploy public (Vercel + Neon, miễn phí)
Cùng cách với repo pokemon-gacha. Cấu hình nằm sẵn trong repo: `vercel.json` (function `api/index.js` phục vụ `/api` và
`/app`, region `sin1`), `scripts/build-vercel.js` (chạy migration lên Neon rồi dựng `public/` chứa deck Nhật),
`.vercelignore` (loại file nội bộ). Chi tiết kiến trúc: `docs/architecture/decisions/0007-postgres-neon-vercel.md`.

1. **Tạo database:** [neon.tech](https://neon.tech) → tạo project, region **AWS Asia Pacific (Singapore)** (cùng region với
   function `sin1`; chọn region khác thì sửa `regions` trong `vercel.json` cho khớp). Copy connection string **pooled**.
2. **(Tuỳ chọn) chuyển dữ liệu cũ lên Neon:** trên máy local, đặt `DATABASE_URL` = chuỗi Neon rồi chạy
   `npm run db:import-sqlite` (PowerShell: `$env:DATABASE_URL="postgres://…"; npm run db:import-sqlite`).
3. **Vercel:** [vercel.com](https://vercel.com) → *Add New → Project* → import repo `letsgo-planning-app`.
   - Framework Preset: **Other**. Build/Output: để mặc định (đã khai báo trong `vercel.json`).
   - Environment Variables: `DATABASE_URL` = chuỗi Neon (tick **Production** và **Preview**).
   - Production Branch: nhánh chứa code này (merge `feature/multi-user` vào `main`, hoặc chọn `feature/multi-user`).
4. **Deploy.** Build chạy migration lên Neon trước. Xong có link `https://<tên-project>.vercel.app` → tự chuyển tới `/app/`;
   deck Nhật vẫn ở `/index.html`, `/budget/`.

Mỗi lần push lên nhánh production, Vercel tự deploy lại. Đổi schema = thêm file `server/db/migrations/NNN_*.sql` (Postgres).

Lưu ý khi deploy:
- **Build báo `DATABASE_URL chưa được cấu hình`**: biến chưa thêm hoặc chưa tick môi trường; biến mới chỉ áp dụng cho lần deploy sau.
- **Push mà Vercel không deploy** (gói Hobby, repo private): email tác giả commit phải gắn với tài khoản GitHub. Kiểm tra
  `git config user.email` của repo này; nếu không phải email của tài khoản GitHub thì đặt
  `git config user.email "<id>+<username>@users.noreply.github.com"` cho các commit sau.
- **Nút "Redeploy"** build lại đúng commit cũ; muốn commit mới nhất thì push commit mới hoặc *Create Deployment* với tên nhánh.
- **Chậm bất thường**: kiểm tra region Neon và `regions` trong `vercel.json` có cùng nơi không (mỗi thao tác chạy nhiều câu SQL).
- Lần đầu sau thời gian rảnh, Neon (gói free) "thức dậy" mất vài giây; request đầu có thể chậm.

Tài liệu: kiến trúc `docs/architecture/`, tính năng & parity `docs/features/`, trạng thái & handoff `docs/agent/`.

---

# Japan Travel Planning Map (baseline deck) — hệ thống kiến thức + trình bày dạng module

Mở trực tiếp bằng trình duyệt (không cần server, không cần build). Mọi thứ trên màn hình được sinh từ các file dữ liệu trong `data/`.

| File | Dùng cho | Nội dung |
|---|---|---|
| **`index.html`** | **Public** — deck phục vụ tĩnh trên Vercel (`/index.html`), gửi link cho người khác | Toàn bộ deck, **không có** chương "Hệ thống" |
| **`index-internal.html`** | **Nội bộ** — chỉ mở trên máy, **không public, không gửi link** | Đầy đủ, thêm chương "Hệ thống" (địa điểm thiếu / chưa xác minh, cách mở rộng, trạng thái dự án) |

| **`home.html`** | **Trang chủ** (public) | Câu trả lời nhanh về ngân sách (tính trực tiếp bằng mô hình) + lối vào hai module |
| **`budget/index.html`** | **Ngân sách** (public) | Deck *Japan Travel Budget & Decision Support*: visa, vé máy bay, lưu trú, di chuyển, ăn uống, so sánh, mô phỏng, khuyến nghị, nguồn |

Ba trang có chung thanh điều hướng **Trang chủ · Lịch trình · Ngân sách**. Tài liệu module ngân sách: `docs/budget/BUDGET_CONTEXT.md`. Build + kiểm tra dữ liệu ngân sách:
```
python -I tools/budget/build_budget_data.py
node tools/budget/validate_budget.js --browser http://127.0.0.1:9333   # bỏ --browser nếu chỉ kiểm tra dữ liệu + mô hình
```

Hai file dùng chung `app.js`, `styles.css`, `data/`; khác nhau ở `<body data-edition="full">`. Sửa khung HTML thì sửa cả hai. `.vercelignore` loại `index-internal.html`, `data/project_state.js`, `tools/`, `docs/` và các file tài liệu khỏi bản deploy.

Quy ước ngôn ngữ: slide và tài liệu bằng tiếng Việt; **tên địa danh / địa điểm / ga tàu / tuyến tàu giữ nguyên, không dịch** (kèm tên tiếng Nhật khi có).

## Điều hướng

| Thao tác | Cách làm |
|---|---|
| Slide sau / trước | `→` `←`, `Space`, `PageDown` / `PageUp`, hoặc nút ở góc dưới phải |
| Slide đầu / cuối | `Home` / `End` |
| Mục lục | `M` hoặc nút **☰ Mục lục**; thanh mỏng trên cùng cũng nhảy giữa các chương |
| Chi tiết địa điểm | bấm vào card, marker trên bản đồ hoặc dòng trong danh sách; `Esc` để đóng |
| Google Maps | mỗi địa điểm đã xác minh có nút **Mở trên Google Maps** (link dùng place id của chính Google) |
| Link trực tiếp | hash trên URL (`#/kyoto-map`) trỏ tới một slide |

## Các lớp

```
DATA           data/*.js      collections · regions · locations (chuẩn) · missing · airports · routes · trip · project_state · geo
PRESENTATION   styles.css + các template slide trong app.js
LOGIC          app.js         sinh slide, bản đồ SVG, điều hướng, modal
VALIDATION     data/missing.js + verification_status / confidence trên từng địa điểm; tools/validate_deck.js
PROJECT STATE  data/project_state.js + PROJECT_CONTEXT.md
```

### Nguồn gốc dữ liệu của từng địa điểm
* **Dữ liệu đã lưu** (nguồn chính): danh tính từ list Google Maps của bạn — tên chính thức EN/JA, place id Google, tọa độ, địa chỉ, phân loại Google, điểm đánh giá, và ghi chú của chính bạn (giữ nguyên văn).
* **Dữ liệu bổ sung** (nguồn phụ): `tools/curated_enrichment.py` — mô tả, điểm nổi bật, mùa, thời gian tham quan, ga, cách di chuyển. Được ghi rõ là "bổ sung" trong phần chi tiết. Bản tiếng Anh cũ: `tools/curated_enrichment_en.py` (không dùng khi build).
* **Thời điểm lá thu** (nguồn phụ): `tools/autumn_timing.py` — 例年の見頃 điển hình của từng địa điểm, có link nguồn (Walkerplus / Weathernews / tenki.jp / trang chính thức). Không có nguồn thì để trống.
* **Dữ liệu bạn cung cấp**: `tools/user_overrides.py` (tùy chọn, cùng cấu trúc với file curated) — ghi đè lên dữ liệu bổ sung. Khóa `confirmed` ghi lại xác nhận của bạn (→ "Đã xác minh · bạn cung cấp").
* **Lịch đi**: `data/trip.js` — khoảng ngày đi (hiện tại: đầu tháng 11) và lưu ý; slide "Lịch đi · lá thu" tự xếp hạng lại khi đổi ngày.

## Ảnh địa điểm
Ảnh thực tế lấy từ **Wikimedia Commons** (giấy phép tự do), chỉ gắn khi file khớp tên + tọa độ của đúng địa điểm; nơi chưa có ảnh phù hợp hiển thị ô màu theo loại. Tác giả + giấy phép hiện ở chú thích ảnh chi tiết và các slide **Tham khảo › Nguồn ảnh**. Dữ liệu: `data/images.js` (không sửa tay) + `assets/photos/`.
```
python -I tools/images/find_candidates.py --thumbs <thư mục tạm>     # tìm ứng viên (chậm: API Wikimedia giới hạn tần suất)
python -I tools/images/contact_sheet.py <thư mục tạm> <thư mục sheet>  # duyệt bằng mắt
python -I tools/images/make_selection.py                               # ghi lựa chọn (PICKS / MANUAL / SKIP trong file)
python -I tools/images/build_images.py                                 # tải ảnh, sinh data/images.js
```

## Build lại dataset chuẩn
```
python -I tools/build_locations.py <thư mục chứa places_*.json, details_*.json, text_*.txt>
```
Dữ liệu trích xuất của phiên 2026-11-03 được lưu trong `tools/extracted/`. Build là idempotent; id ổn định (suy từ thứ tự trong list).

## Kiểm tra deck (cần Microsoft Edge)
```
# PowerShell
Start-Process "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" -ArgumentList '--headless=new','--remote-debugging-port=9333','--user-data-dir=C:\Temp\edgecdp','about:blank'
# rồi (cần playwright-core cài ở đâu đó; trỏ PW_MODULES tới thư mục node_modules của nó)
node tools/validate_deck.js http://127.0.0.1:9333 docs/screenshots index-internal.html   # hoặc index.html cho bản public
```
Script duyệt qua từng slide, báo tràn layout và lỗi console, kiểm tra link Google Maps và chụp ảnh mỗi slide.

## Mở rộng
Xem slide **"Cách mở rộng"** hoặc `PROJECT_CONTEXT.md` → *Design Decisions*. Tóm tắt: thêm bản ghi vào `data/regions.js` và các dòng vào `data/locations.js`; chương, bản đồ, số liệu và menu tự xuất hiện.
