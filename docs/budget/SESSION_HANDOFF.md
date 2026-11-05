# SESSION HANDOFF — budget

## Bootstrap cho phiên sau (đọc theo thứ tự, không quét cả repo)
1. `PROJECT_CONTEXT.md` (toàn dự án) → 2. `docs/budget/BUDGET_CONTEXT.md` → 3. file này → 4. `docs/budget/MISSING_INPUTS.md` → 5. chỉ mở file dữ liệu liên quan task (`budget/data/*.js`, `tools/budget/rates.py`, `tools/budget/research/<chủ đề>.json`).
Giá / quy định cũ hơn ~1 tháng (tỷ giá: 14 ngày) → kiểm tra lại trước khi dùng. Nếu tài liệu khác code → tin code, sửa tài liệu.

---

## 2026-11-05 · Phiên 1 — khởi tạo Budget & Decision Support

**Completed tasks**
- Phase 0: khảo sát dự án; kiểm toán Excel (nguyên nhân 208,34 vs 115,17 triệu, dự phòng tính 3 lớp, dữ liệu sai sheet, thiếu bảo hiểm).
- Nghiên cứu visa, vé máy bay, lưu trú + thuế lưu trú, di chuyển + pass, ăn uống / tham quan / kết nối / tỷ giá.
- Data layer + build: `tools/budget/research/*.json` → `rates.py` → `budget/data/{sources,costs,facts}.js`.
- Bộ tính `budget/model.js`, deck 26 slide, mô phỏng tương tác, 3 phương án tự chọn từ 180 kịch bản, kết luận có điều kiện theo 3 hồ sơ ưu tiên.
- `home.html` + thanh điều hướng 2 chiều trên deck lịch trình (public + nội bộ).
- Validator 51 kiểm tra (PASSED) + ảnh chụp.

**Modified files** (ngoài file mới): `index.html`, `index-internal.html` (thêm `.hub-nav`), `styles.css` (CSS `.hub-nav`), `.vercelignore`, `.gitignore` (`*.xlsx`), `PROJECT_CONTEXT.md`, `README.md`, `data/project_state.js`.
**New files**: `home.html`, `budget/*`, `tools/budget/*`, `docs/budget/*`, `docs/screenshots/budget/*`.

**Important findings**
- Trần 30–35tr **chỉ vừa** khi ở Osaka (đi Kyoto trong ngày) hoặc ở hostel; Kansai + Hokuriku phòng riêng ≈ 37–41tr (7N6Đ: F 37,2 · D 39,0 · B 40,4 · C 40,6).
- Vé máy bay ≈ 16,5tr/người (48% tổng) — đòn bẩy lớn nhất: đặt sớm hãng truyền thống (VNA ~14,7tr) hoặc quá cảnh (~10,7tr, thêm ~10 giờ).
- Kyoto đầu tháng 11 ≈ 2,6× Osaka cho cùng loại phòng; thuế lưu trú Kyoto mới (từ 1/3/2026) không có ngưỡng miễn.
- Lệ phí visa 1 lần tăng lên 2.590.000đ (1/7/2026); không có quy định số dư tối thiểu.
- Kansai-Hokuriku Area Pass là 7 ngày / 19.000¥; chỉ hòa vốn khi đi vòng KIX → Hokuriku → KIX trong 7 ngày.

**Verified sources**: 227 (registry `budget/data/sources.js`); các trang chính thức Đại sứ quán / TLSQ / VFS trả 403 → đọc qua Internet Archive + báo chí.

**Known issues**: Traveloka / Trip.com flights / Skyscanner chặn bot; đầu tháng 11/2027 chưa mở bán vé; deploy Vercel chưa kiểm tra.

**Current assumptions**: 2 người, SGN, 01–10/11 (năm chưa chốt), hộ chiếu VN, 1 kiện ký gửi, dự phòng 10%, tỷ giá 167,30 VND/JPY (VCB 4/11/2026) — chi tiết `ASSUMPTIONS.md`.

**Pending tasks**: MI-01…MI-12 (`MISSING_INPUTS.md`).

**Recommended next actions**
1. Khi chốt năm + ngày (và khi tháng 11/2027 mở bán vé, dự kiến giữa–cuối 11/2026): chạy lại nghiên cứu vé + phòng cho đúng ngày → thay `tools/budget/research/flights.json`, `accommodation.json` → build → validate.
2. Cập nhật tỷ giá trong `budget/data/assumptions.js` (cảnh báo tự hiện sau 14 ngày).
3. Bạn quyết định giữa: **E** (Kansai, ở Osaka, phòng riêng, ~34,6tr) và **F** (Hokuriku trước → Osaka, hostel, ~35,0tr, hợp lá thu đầu tháng 11 hơn).

---

## 2026-11-05 · Phiên 2 — cập nhật thông tin nhóm

**Input mới từ chủ dự án**: năm 2027; "cuối 10 – đầu 11" hoặc "giữa 11"; 5N4Đ hoặc 6N5Đ (không dài hơn); 3–4 người, 1 nữ; 1 người hộ chiếu Đức, còn lại hộ chiếu VN.

**Completed**
- `model.js`: `single_rooms` (phòng đơn riêng, `accFor`), `visa_exempt` (visa nhóm chỉ tính người cần visa, `visa.count`), `trip_window` (chấm điểm lá thu theo khoảng ngày), khuyến nghị theo `trip_constraints.nights`; 1 người không có giá phòng đơn → ở một mình phòng đôi.
- `assumptions.js`: `trip_constraints` (năm, số đêm, 2 khoảng ngày), mặc định 4 người / E / 5 đêm / `single_rooms 1` / `visa_exempt 1`; MI-01, MI-03 partly resolved, MI-02 resolved.
- `scenarios.js`: `rooming_exempt_types`. `data/trip.js`: year 2027. `visa.json`: SRC-VISA-39 + RULE-VISA-09 (Đức miễn visa, MOFA).
- Deck: mô phỏng thêm "Phòng đơn riêng", "Số người miễn visa", "Thời điểm"; slide visa tính nhóm theo số người cần visa; slide khuyến nghị thêm hàng theo thời điểm. localStorage key đổi → `jtp-budget-sim-v2`.
- Validator 54/54 PASSED (thêm 3 kiểm tra).

**Kết quả mô hình (mức giữa, mỗi người, chưa visa)** — 4 người, nữ phòng đơn riêng:
- Cân bằng: **E 6N5Đ** ở Osaka 5 đêm, business hotel, bay thẳng ≈ **33,7tr** (27,5–47,0); 5N4Đ ≈ 30,9tr. Cả nhóm ở chung không phòng đơn: 31,9tr; 3 người: 33,2tr.
- Tiết kiệm: E 6N5Đ hostel + ăn tiết kiệm ≈ 28,4tr. Trải nghiệm: F 6N5Đ (Kanazawa 2đ → Osaka 3đ) hostel ≈ 31,9tr — giữa tháng 11 được nhiều điểm lá thu hơn (10 vs 5).
- Visa: 3 người × ~3,07tr ≈ 9,2tr (người Đức 0đ).
- Phòng riêng mà đi cả Hokuriku 6N5Đ: F 39,5 · D 40,1 · C 41,7 · B 43,8 → vượt 35tr.

**Known gaps**: giá phòng chưa tách theo 2 khoảng ngày (giữa 11 Kyoto đắt hơn); thiếu báo giá phòng 3–4 người ở Osaka (đang ghép phòng đôi + đơn); vé 11/2027 chưa mở bán.

**Tài liệu chính thức nhờ chủ dự án lấy** (trang trả 403 cho máy): lệ phí visa áp dụng từ 1/4/2027; checklist hồ sơ du lịch tự túc (PDF) của TLSQ TP.HCM; danh sách công ty ủy thác mới nhất; bảng phí + checklist + quy trình đặt hẹn của VFS. Lưu vào `docs/budget/official/` (chỉ tài liệu công khai — không để giấy tờ cá nhân).

**Recommended next actions**
1. Báo giá phòng cho 2 khoảng ngày 2027 với nhóm 4 người (phòng đôi/twin + đơn, phòng 3, phòng gia đình/căn hộ 4 người) ở Osaka / Kanazawa / Kyoto → `accommodation.json` → build → validate.
2. Khi tài liệu chính thức về → cập nhật VISA:* (MI-04).
3. Khi vé 10–11/2027 mở bán → báo giá lại FLT:* (MI-05).

---

## 2026-11-05 · Phiên 2b — tài liệu visa chủ dự án gửi

- Đọc 8 PDF + 13 ảnh trong `docs/budget/officials/` (thư mục đã vào `.gitignore` — có bookmark/avatar của chủ dự án và người lạ trên Facebook). Bản chép lại + checklist + mốc thời gian: **`docs/budget/VISA_GROUP_CHECKLIST.md`**.
- `visa.json`: SRC-VISA-40 … 49, RULE-VISA-10 … 13; VISA-FEE-SINGLE / MULTIPLE → OFFICIAL_VERIFIED; thêm VISA-SVC-THIRDPARTY-VISANA; VISA-COURIER có giá (bên thứ ba, cũ). `daily.json`: CONN-ESIM-VISANA (không đổi đơn giá eSIM).
- `rates.py`: VISA:service = trọn gói Visana − lệ phí = 3,35tr (2,5–3,89tr); ghi chú visa cập nhật.
- MI-04 partly resolved. Kết quả ngân sách không đổi (visa nằm ngoài tổng): visa tự nộp 3,07tr/người, trọn gói ≈ 5,94tr/người.
- Còn thiếu: lệ phí từ 1/4/2027; phần dưới mục 7 trang TLSQ TP.HCM; danh sách đại lý ủy thác TP.HCM mới; trang VFS Nhật chính thức.

---

## 2026-11-05 · Phiên 2c — giá phòng thật 2027 + phòng riêng

- Chủ dự án: thành viên nữ ở phòng riêng; nếu đắt → căn hộ nguyên căn nhiều phòng ngủ.
- 3 agent lấy 525 báo giá (Osaka 194 · Kyoto 247 · Kanazawa 84) → `tools/budget/research/accommodation_2027.json`; 22 đơn giá `ACC:…@late_oct|mid_nov` (D-15).
- `model.js`: `accPerPerson(city, type, n, win)` ưu tiên đơn giá theo khoảng ngày; `whole_unit_types`; `recommend` bỏ dorm/capsule khi `private_room_only`, Cân bằng → khách sạn phòng riêng → căn hộ nhiều phòng ngủ.
- Kết quả (4 người, mức giữa, chưa visa, bay thẳng KIX): **E 5N4Đ khách sạn phòng riêng 33,4tr (cuối 10) / 34,8tr (giữa 11)**; E 6N5Đ khách sạn phòng riêng 36,8 / 38,5tr (vượt); **E 6N5Đ căn hộ ≥ 2 phòng ngủ 33,3tr** (ăn tiết kiệm 31,3tr); giữa 11 trải nghiệm tốt nhất: A 6N5Đ (Osaka + Kyoto) căn hộ, ăn tiết kiệm 34,5tr (9 điểm lá thu). 3 người: E 5N4Đ khách sạn 32,8 / 34,4tr; E 6N5Đ căn hộ ăn tiết kiệm 32,9tr.
- Còn thiếu: MI-13 (giữa 11 ngoài khung 365 ngày → tra lại sau ~15/11/2026), MI-14 (giá căn hộ xa ngày là giá mặc định).
