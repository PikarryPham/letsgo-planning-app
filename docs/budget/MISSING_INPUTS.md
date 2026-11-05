# MISSING INPUTS — registry

Bản hiển thị trên slide "Giới hạn & thông tin còn thiếu" lấy từ `budget/data/assumptions.js → missing_inputs` (giữ đồng bộ hai nơi).

Khi bạn bổ sung thông tin: (1) tìm `issue_id` · (2) sửa dữ liệu nguồn (`assumptions.js`, `scenarios.js`, `data/trip.js` hoặc `tools/budget/research/*.json` / `rates.py`) · (3) `python -I tools/budget/build_budget_data.py` · (4) `node tools/budget/validate_budget.js --browser …` · (5) đổi `status` → Resolved + ghi ngày · (6) cập nhật `SESSION_HANDOFF.md`. Không cần nghiên cứu lại phần không bị ảnh hưởng.

| issue_id | Nhóm | Mô tả | Ảnh hưởng | Lý do | Ưu tiên | Trạng thái | Cần bạn cung cấp | Bước tiếp |
|---|---|---|---|---|---|---|---|---|
| MI-01 | Chuyến đi | Chưa chốt năm + ngày đi/về | vé, phòng, lá thu, lệ phí visa (đổi từ 1/4) | `data/trip.js` year = null | High | **Partly resolved 2026-11-05**: năm 2027, "cuối 10 – đầu 11" hoặc "giữa 11", 5N4Đ / 6N5Đ (`assumptions.trip_constraints`). Còn thiếu ngày cụ thể | ngày đi/về cụ thể | báo giá phòng cho 2 khoảng ngày + nhóm 3–4 người; báo giá vé khi mở bán |
| MI-02 | Người đi | Chưa chốt số người | chia phòng, tổng nhóm | Excel có 2 người | Medium | **Resolved 2026-11-05**: 3–4 người, 1 nữ → mặc định 4 người, nữ phòng đơn riêng (`single_rooms`) | (tùy chọn) nữ ở riêng hay cả nhóm ở căn hộ | — |
| MI-03 | Visa | Loại hộ chiếu / lịch sử đi Nhật từng người | chi phí visa | không giả định mọi người cần visa | Medium | **Partly resolved 2026-11-05**: 1 hộ chiếu Đức (miễn visa ≤ 90 ngày, MOFA — RULE-VISA-09), 3 hộ chiếu VN (`visa_exempt = 1`) | ai từng đi Nhật trong 3 năm (visa nhiều lần) | — |
| MI-04 | Visa | Lệ phí cho hồ sơ nộp từ 1/4/2027 chưa công bố; VFS Nhật TP.HCM (địa chỉ, giờ, hẹn trước, nộp nhóm) chưa xác nhận | visa | mức hiện hành chỉ đến 31/3/2027 | Medium | **Partly resolved 2026-11-05**: lệ phí 2.590.000 / 5.170.000đ OFFICIAL_VERIFIED từ ảnh chụp bảng lệ phí ĐSQ; checklist nhóm → `VISA_GROUP_CHECKLIST.md` | xem danh sách tài liệu cần lấy ở `SESSION_HANDOFF.md` (phiên 2) | `rates.py` → VISA:* |
| MI-05 | Vé máy bay | Chưa có báo giá đúng đầu tháng 11 (chưa mở bán) | vé, khuyến nghị | dự kiến mở bán giữa–cuối 11/2026 | High | Open | ngày đi | chạy lại nghiên cứu vé |
| MI-06 | Lưu trú | Chưa chọn khách sạn; Kyoto mùa thu biến động mạnh | lưu trú | không bắt buộc giai đoạn này | Low | **Partly resolved 2026-11-05**: 525 báo giá 2027 cho 2 khoảng ngày (D-15) | — | báo giá khi có ngày |
| MI-07 | Bảo hiểm | Biểu phí cũ (PJICO, Bảo Long); chưa có Bảo Việt / PVI / BIC / MSIG | bảo hiểm | trang báo giá cần thông tin cá nhân | Low | Open | báo giá online khi mua | INS:* |
| MI-08 | Tài chính | Phí ngoại tệ thẻ Vietcombank chưa có; bạn dùng thẻ ngân hàng nào? | phí thẻ | trang biểu phí không đọc được | Low | Open | ngân hàng thẻ | FX:card_fee_pct |
| MI-09 | Lưu trú | Có chỗ ở nhờ trên tuyến Kansai–Hokuriku không? (Excel cũ: ở nhờ ở Tokyo) | lưu trú | không áp dụng cho tuyến mới | Low | Open | có/không, thành phố, số đêm | `acc_by_city` |
| MI-10 | Tham quan | Chưa xác minh giá: Kyoto Railway Museum, Hakuryu-en, Yusai-tei, Echizen Ono Castle, Hiyo Moss Garden, To-ji mùa thu, Kazura Bridge | tham quan | trang chính thức không đọc được | Low | Open | — | thêm ATT:* |
| MI-11 | Di chuyển | Giá gửi vali Yamato Kyoto↔Kanazawa; Eiheiji Liner 2026; bus tới Dinosaur Museum | di chuyển | trang 404 / chỉ có giá 2024 | Low | Open | — | thêm TRN:* |
| MI-12 | Lưu trú | Thuế lưu trú Fukui / Nara / tỉnh Ishikawa: không tìm thấy (≠ xác nhận không có) | thuế lưu trú | không có nguồn | Low | Open | — | kiểm tra lại trang tỉnh |
| MI-13 | Lưu trú | Giữa 11/2027 (11 & 13/11) còn ngoài khung đặt 365 ngày của nhiều khách sạn — Kanazawa chỉ 2–5 báo giá / cấu hình, Osaka/Kyoto ít lựa chọn hơn cuối 10 | lưu trú giữa 11 | khung đặt phòng | Medium | Open | — | tra lại sau ~15/11/2026 cho mid_nov (cùng URL trong `accommodation_2027.json`) |
| MI-14 | Lưu trú | Căn hộ Booking để cùng một giá cho mọi ngày xa (giá mặc định) — chưa đo được chênh lệch mùa; vị trí căn Airbnb chỉ hiện sau khi đặt | căn hộ ≥ 2 phòng ngủ | dữ liệu xa ngày | Low | Open | — | tra lại 3–6 tháng trước ngày đi |
