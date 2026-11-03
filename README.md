# Japan Travel Planning Map — hệ thống kiến thức + trình bày dạng module

Mở **`index.html`** trực tiếp bằng trình duyệt (không cần server, không cần build). Mọi thứ trên màn hình được sinh từ các file dữ liệu trong `data/`.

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
DATA           data/*.js      collections · regions · locations (chuẩn) · missing · airports · routes · project_state · geo
PRESENTATION   styles.css + các template slide trong app.js
LOGIC          app.js         sinh slide, bản đồ SVG, điều hướng, modal
VALIDATION     data/missing.js + verification_status / confidence trên từng địa điểm; tools/validate_deck.js
PROJECT STATE  data/project_state.js + PROJECT_CONTEXT.md
```

### Nguồn gốc dữ liệu của từng địa điểm
* **Dữ liệu đã lưu** (nguồn chính): danh tính từ list Google Maps của bạn — tên chính thức EN/JA, place id Google, tọa độ, địa chỉ, phân loại Google, điểm đánh giá, và ghi chú của chính bạn (giữ nguyên văn).
* **Dữ liệu bổ sung** (nguồn phụ): `tools/curated_enrichment.py` — mô tả, điểm nổi bật, mùa, thời gian tham quan, ga, cách di chuyển. Được ghi rõ là "bổ sung" trong phần chi tiết. Bản tiếng Anh cũ: `tools/curated_enrichment_en.py` (không dùng khi build).
* **Dữ liệu bạn cung cấp**: `tools/user_overrides.py` (tùy chọn, cùng cấu trúc với file curated) — ghi đè lên dữ liệu bổ sung.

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
node tools/validate_deck.js http://127.0.0.1:9333 docs/screenshots
```
Script duyệt qua từng slide, báo tràn layout và lỗi console, kiểm tra link Google Maps và chụp ảnh mỗi slide.

## Mở rộng
Xem slide **"Cách mở rộng"** hoặc `PROJECT_CONTEXT.md` → *Design Decisions*. Tóm tắt: thêm bản ghi vào `data/regions.js` và các dòng vào `data/locations.js`; chương, bản đồ, số liệu và menu tự xuất hiện.
