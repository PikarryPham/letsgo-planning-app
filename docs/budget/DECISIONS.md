# DECISIONS — budget module

Quyết định kiến trúc / mô hình quan trọng. Mỗi mục: quyết định · lý do · thay thế đã cân nhắc.

## D-01 · Module riêng `budget/`, không nhồi vào deck lịch trình (2026-11-04)
Deck lịch trình đã 77–80 slide; ngân sách có chu kỳ cập nhật khác (giá, tỷ giá). `budget/index.html` dùng chung `../styles.css` (cùng nhận diện) và đọc chỉ-đọc `../data/trip.js`, `locations.js`. `index.html` giữ nguyên vai trò, chỉ thêm thanh `.hub-nav`. *Thay thế:* thêm chương vào `app.js` — bị loại vì làm nặng deck và trộn logic.

## D-02 · `home.html` làm trang chủ, không đổi `index.html` (2026-11-04)
Link cũ tới `index.html` (Vercel) không bị vỡ. Home hiển thị câu trả lời nhanh tính bằng cùng `model.js`.

## D-03 · Bộ tính thuần `budget/model.js` chạy cả trình duyệt và Node (2026-11-04)
Một nguồn sự thật cho mọi slide, home, mô phỏng và kiểm thử (`validate_budget.js` chạy bất biến trên 648 kịch bản). Không có số tiền nào viết cứng trong UI (validator chặn).

## D-04 · Bằng chứng ≠ đơn giá (2026-11-04)
`budgetCostItems` = báo giá / giá chính thức thô (21 trường); `budgetRates` = đơn giá mô hình (low/typ/high) **sinh bằng code** từ bằng chứng (`tools/budget/rates.py`) với `method` + `inputs`. Đổi một báo giá → build lại → mọi slide liên quan đổi theo. *Thay thế:* gõ tay đơn giá — bị loại vì mất truy vết.

## D-05 · Dữ liệu nghiên cứu thô giữ ở `tools/budget/research/*.json`, build ra `budget/data/` (2026-11-04)
Tương tự `tools/build_locations.py` của deck lịch trình. `assumptions.js` và `scenarios.js` sửa tay; `sources.js`, `costs.js`, `facts.js` sinh tự động.

## D-06 · Dự phòng một lần, trên bắt buộc + nên có (2026-11-04)
Excel cũ cộng dự phòng 3 lớp (buffer mỗi dòng + dòng dự phòng + buffer trên dòng dự phòng). Mặc định 10%, chỉnh 0–25%.

## D-07 · So với trần bằng mức giữa; thấp–cao chỉ là dải rủi ro (2026-11-05)
Mức cao = mọi dòng cùng ở cực trị (vé đặt muộn + phòng phân vị 75 + …) → tổng mức cao 45–50tr cho mọi kịch bản ≥ 6 ngày. Lấy mức cao làm điều kiện thì không phương án nào đạt → kết luận vô dụng. Dự phòng 10% phủ lệch một phần; dải thấp–cao vẫn hiện trên mọi slide.

## D-08 · Quy tắc chọn 3 phương án (2026-11-05)
- **Tiết kiệm nhất:** rẻ nhất (mức giữa) trong các kịch bản ≥ 6 ngày (5N4Đ quá ngắn: 2 ngày là bay).
- **Cân bằng (khuyến nghị chính):** cấu hình mức "Cân bằng" (phòng riêng business hotel, ăn cân bằng, tàu, bay thẳng); chọn **điểm trải nghiệm / triệu đồng** cao nhất với mức giữa ≤ 35tr.
- **Trải nghiệm tốt nhất trong 35tr:** điểm trải nghiệm cao nhất, mọi cấu hình đã chạy, mức giữa ≤ 35tr.
Lưới: 6 tuyến × 6 thời lượng × 5 cấu hình = 180 kịch bản, 2 người. *Lần đầu* "cân bằng" dùng tỷ lệ điểm/chi phí trên mọi cấu hình → luôn ra hostel + ăn tiết kiệm (không còn là "cân bằng") → đã đổi.

## D-09 · Thêm Scenario E và F "ở Osaka, đi Kyoto trong ngày" (2026-11-05)
Dữ liệu lưu trú cho thấy Kyoto đầu tháng 11 ~10.400¥/người/đêm (business hotel, 2 người) so với Osaka ~3.900¥ (×2,6), Osaka → Kyoto chỉ ~30 phút, 410–580¥. Đây là đòn bẩy tiết kiệm lớn nhất sau vé máy bay.

## D-10 · Điểm trải nghiệm có 3 hồ sơ trọng số (2026-11-05)
Trọng số là chủ quan → trình bày kết luận có điều kiện: với cả 3 hồ sơ, phương án cân bằng vẫn là E 7N6Đ; với "ưu tiên lá thu", phương án trải nghiệm chuyển sang F (Hokuriku trước, Osaka sau, hostel) ~35,0tr.

## D-11 · Vé máy bay đầu tháng 11 là ước tính, không phải báo giá (2026-11-05)
Tháng 11/2027 chưa mở bán. Mức giữa = Vietjet Deluxe cùng mùa (25/11/2026), có 20kg + đổi vé miễn phí (hợp với việc phải chờ visa rồi mới xuất vé). Gắn DERIVED_ESTIMATE; MI-05 mở đến khi có báo giá đúng ngày.

## D-12 · Không deploy dữ liệu cá nhân (2026-11-04)
`*.xlsx` vào `.vercelignore` + `.gitignore`; báo cáo kiểm toán không chép tên / giấy tờ; validator quét file public tìm từ khóa cá nhân từ Excel.

## D-13 · Giữ theme sáng như deck hiện có (2026-11-04)
Deck lịch trình không có dark mode; module ngân sách giữ cùng nhận diện. Màu nhóm chi phí theo bảng categorical tham chiếu (thứ tự cố định), dự phòng = xám + vân chéo; luôn kèm chú thích + bảng số (không dựa vào màu).

## D-14 · Ràng buộc nhóm 3–4 người, 1 nữ, 1 hộ chiếu Đức, tối đa 6N5Đ (2026-11-05)
Chủ dự án xác nhận năm 2027, đi cuối 10 – đầu 11 hoặc giữa 11, 5N4Đ hoặc 6N5Đ, nhóm 3–4 người (1 nữ), 1 người hộ chiếu Đức.
- Khuyến nghị chỉ chạy trên số đêm cho phép (`assumptions.trip_constraints.nights = [4, 5]`). Mốc "đủ ngày" của phương án tiết kiệm = min(6, số ngày dài nhất cho phép).
- Mặc định **4 người, nữ ở phòng đơn riêng** (`single_rooms = 1`) — chọn phương án tốn hơn (bảo thủ). Hostel/capsule tính theo giường (có dorm nữ), căn hộ nguyên căn không đổi giá.
- 1 người được miễn visa (`visa_exempt = 1`, nguồn MOFA SRC-VISA-39) → visa nhóm chỉ tính cho 3 người.
- Hai khoảng ngày đại diện (`late_oct` 29/10–3/11, `mid_nov` 12–17/11) chỉ dùng để chấm điểm lá thu. **Giá phòng/vé chưa tách theo khoảng ngày** — cả hai đang dùng báo giá đầu tháng 11; giữa tháng 11 là cao điểm Kyoto nên giá thực tế có thể cao hơn.
- 1 người không có giá phòng đơn → ở một mình phòng đôi (2 × giá/người phòng đôi), nhãn DERIVED_ESTIMATE.

## D-15 · Giá phòng 2027 theo khoảng ngày + ràng buộc phòng riêng (2026-11-05)
Chủ dự án: thành viên nữ muốn phòng riêng; nếu đắt thì chấp nhận căn hộ nguyên căn nhiều phòng ngủ.
- 525 báo giá thật 1 đêm (Osaka 194, Kyoto 247, Kanazawa 84) cho 28/10, 30/10, 11/11, 13/11/2027 → `research/accommodation_2027.json`; `rates.py → acc_window_rates` tạo `ACC:<city>:<type>:<occ>@<window>` (≥ 5 mẫu / ô; ít hơn → model dùng đơn giá chung và ghi rõ).
- Phòng đơn / đôi / 3 người (business hotel + khách sạn tầm trung, phòng tắm riêng) → `business_hotel`; căn hộ ≥ 2 phòng ngủ cho 4 khách → loại mới `apartment_multi` (giá cả căn chia đều; 3 người = giá căn 4 khách × 4/3).
- Căn hộ: **gộp 2 khoảng ngày** — nhiều căn Booking để cùng một giá cho mọi ngày xa, và nguồn khác nhau giữa 2 khoảng → không suy ra chênh lệch mùa.
- `private_room_only` (mặc định true): khuyến nghị bỏ hostel dorm / capsule. Cân bằng: business hotel phòng riêng → nếu không vừa trần thì căn hộ nhiều phòng ngủ → mọi cấu hình còn lại. Mốc 6 ngày chỉ áp cho phương án Tiết kiệm.
- Guesthouse bỏ khỏi lưới khuyến nghị: chưa có báo giá 2027, giá 2026 thấp hơn ~40% → thiên lệch.
- Phát hiện: giá 2027 (đặt trước ~12 tháng) cao hơn nhiều so với đơn giá cũ (phần lớn báo giá sát ngày 11/2026): Osaka phòng đôi 6.600 vs 3.942¥/người; phòng đơn 11.647 vs 7.322¥.
