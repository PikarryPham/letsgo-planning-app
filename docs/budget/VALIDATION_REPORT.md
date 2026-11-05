# VALIDATION REPORT — budget module

Lần chạy: **2026-11-05** (chạy lại sau khi cập nhật nhóm 3–4 người — phiên 2), trên máy dự án (Windows, Node 24, Microsoft Edge 156 headless qua CDP).

```
python -I tools/budget/build_budget_data.py
node tools/budget/validate_budget.js --browser http://127.0.0.1:9340 docs/screenshots/budget
→ 56 kiểm tra · 56 PASSED · 0 WARN · 0 FAILED (phiên 2c: + khuyến nghị tôn trọng phòng riêng; đơn giá theo khoảng ngày đủ mẫu)
(phiên 2 thêm: phòng đơn riêng tăng giá phòng; visa nhóm chỉ tính người cần visa; khuyến nghị nằm trong số đêm cho phép)
```

Ảnh chụp từng slide (1440×900) + mobile (390×844) + home + modal: `docs/screenshots/budget/`.

## Kết quả theo quality gate

| Gate | Kiểm tra (tự động) | Kết quả |
|---|---|---|
| **Data** | 695 mục bằng chứng đủ 21 trường schema; status hợp lệ; không dùng 0 thay giá chưa biết; mọi giá trình bày như fact có link nguồn (3 mục chỉ có đoạn trích tìm kiếm đã bị hạ xuống UNVERIFIED khi build); dữ liệu Golden Week 2026 gắn HISTORICAL; 161 đơn giá có low ≤ typ ≤ high, không âm; giá 0 chỉ khi nguồn ghi miễn phí; mọi DERIVED_ESTIMATE có method + inputs; mọi input/source_id tồn tại; 15 giả định được liệt kê; tỷ giá có nguồn + ngày | PASSED |
| **Research** | 227 nguồn, source_id duy nhất, đủ url / verified_at / source_type / access_status; LIVE_QUOTE không dùng link trang chủ OTA | PASSED |
| **Budget** | bất biến phép cộng trên 648 kịch bản (tổng = Σ dòng; dự phòng = % × core, áp 1 lần; nhóm = người × n; không NaN); không kịch bản nào thiếu khoản bắt buộc; tùy chọn tắt/bật đúng; dự phòng 0%/20% đúng; chi phí cá nhân không đổi theo số người, phòng chia theo người; tỷ giá +10% → phần JPY +10%; có trần 30 & 35 triệu; khuyến nghị sinh từ lưới 180 kịch bản | PASSED |
| **Engineering** | không hard-code số tiền trong `budget/app.js`, `home.html`; không đường dẫn tương đối hỏng (home, index, index-internal, budget/index); module budget không tham chiếu file nội bộ; `.vercelignore` chặn `*.xlsx`, `docs/`, `tools/`, `index-internal.html`; không có dữ liệu cá nhân từ Excel trong file public; không lỗi JS (budget, home, index, mobile) | PASSED |
| **UI** | deck ngân sách 26 slide tải được; không slide tràn / hiện NaN ở 1440×900; mô phỏng tính lại thật (đổi số người, số ngày, mức ăn → tổng đổi) và click thật trên nút cập nhật KPI; bấm dòng chi phí mở modal nguồn & cách tính; mobile 390px không cuộn ngang; home hiển thị câu trả lời từ model; deck lịch trình 77 slide vẫn chạy và có link 2 chiều | PASSED |

Deck lịch trình bản nội bộ (sau khi thêm `.hub-nav`): `node tools/validate_deck.js http://127.0.0.1:9340 <thư mục ảnh> index-internal.html` → **80 slide, 0 lỗi console, 0 slide tràn, modal chạy** — PASSED.

## Kiểm tra thủ công (đã xem ảnh chụp)

- Đã xem: cover, ba phương án, số ngày, tuyến, mô phỏng, lịch trình, vé máy bay, lưu trú, di chuyển, visa, so sánh nhanh, home, mobile (mô phỏng).
- Lỗi phát hiện và đã sửa trong phiên: thanh vé máy bay không hiện (cột nhãn chiếm hết chỗ) · nhãn trần 30/35 lặp chồng chữ · luật eVISA chưa xác minh bị gắn nhầm "kinh nghiệm" · chế độ pass báo 0 giờ di chuyển · 11 slide nguồn → gộp 1 slide cuộn · số trong ma trận xuống dòng.

## NOT VERIFIED

| Mục | Lý do |
|---|---|
| Deploy Vercel | Không chạy `vercel` trong phiên này (không có quyền/credential). Đã kiểm tra tĩnh: đường dẫn tương đối, `.vercelignore`, chuẩn hóa `/budget` → `/budget/` trong `budget/index.html`. |
| Điện thoại thật | Chỉ giả lập viewport 390×844 trong Edge. |
| Truy cập link nguồn | Validator kiểm tra link có dạng URL hợp lệ, không mở lại từng link; trạng thái truy cập lấy từ nhật ký nghiên cứu (`access_status`). |
| Giá đặt được thật | Không có báo giá cho đúng đầu tháng 11/2027 (chưa mở bán) — xem `MISSING_INPUTS.md` MI-05. |
