# Travel Plan — multi-user app + Japan deck

Repo gồm **hai phần**:
1. **Multi-user Travel Planning app** (mới) — `server/` + `web/`, chạy tại `/app/`: tài khoản, nhiều trip, mời thành viên bằng invite code, phân quyền owner/editor/viewer, Timeline · Stays · Money · Board · Checklist · Purchases · Changes · Settings. Agent: đọc `AGENTS.md` trước.
2. **Japan Travel Planning deck** (baseline, giữ nguyên) — mô tả bên dưới.

## Multi-user app — setup
Yêu cầu: **Node.js ≥ 22.13** (dùng `node:sqlite` có sẵn, không có runtime dependency). E2E cần Edge hoặc Chrome đã cài.
```
npm install                 # chỉ cài playwright-core (dev, cho E2E)
npm run db:migrate          # tạo var/travel.db
npm run db:seed             # (tuỳ chọn) 2 user demo + trip "Japan in autumn" dựng từ data/locations.js; in mật khẩu 1 lần
npm start                   # http://127.0.0.1:3000/app/
```
Kiểm tra: `npm run lint` · `npm test` (unit + API) · `npm run test:e2e` (2 user, 8 trang × 3 kích thước, dark mode) · `npm run verify` (tất cả).

### Cấu hình (biến môi trường)
| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `PORT` / `HOST` | `3000` / `127.0.0.1` | địa chỉ lắng nghe (`HOST=0.0.0.0` trong container) |
| `DB_FILE` | `var/travel.db` | file SQLite — phải nằm trên ổ lưu trữ bền |
| `SESSION_DAYS` | `30` | hạn phiên đăng nhập (trượt) |
| `SECURE_COOKIES` | – | `1` khi chạy sau HTTPS |
| `TRUST_PROXY` | – | `1` khi sau reverse proxy (lấy IP từ X-Forwarded-For cho rate limit) |
| `AUTH_RATE_LIMIT` | `30` | số lần đăng nhập/đăng ký mỗi IP mỗi 15 phút |
| `SEED_PASSWORD` | ngẫu nhiên | mật khẩu cho user demo khi seed |

### Deploy
Một tiến trình Node + ổ đĩa bền (Render / Fly.io / Railway / VPS / Docker): `npm run db:migrate && npm start`, đặt TLS phía trước, bật `SECURE_COOKIES=1`, `TRUST_PROXY=1`, `HOST=0.0.0.0`, sao lưu định kỳ file `DB_FILE`. Vercel serverless **không** chạy được app (FS tạm thời) — bản deploy Vercel hiện tại vẫn chỉ phục vụ deck tĩnh (`.vercelignore` đã loại thư mục app). Chi tiết: `docs/architecture/decisions/0005-legacy-deck-and-deployment.md`.

Tài liệu: kiến trúc `docs/architecture/`, tính năng & parity `docs/features/`, trạng thái & handoff `docs/agent/`.

---

# Japan Travel Planning Map (baseline deck) — hệ thống kiến thức + trình bày dạng module

Mở trực tiếp bằng trình duyệt (không cần server, không cần build). Mọi thứ trên màn hình được sinh từ các file dữ liệu trong `data/`.

| File | Dùng cho | Nội dung |
|---|---|---|
| **`index.html`** | **Public** — bản deploy lên Vercel, gửi link cho người khác | Toàn bộ deck, **không có** chương "Hệ thống" |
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
