# ASSUMPTIONS — budget

Mọi giả định đều là THAM SỐ chỉnh được (mô phỏng hoặc file dữ liệu), không phải fact. Cột "Ở đâu" là nơi sửa.

## Chuyến đi

| Giả định | Giá trị | Ở đâu | Ghi chú |
|---|---|---|---|
| Khởi hành | SGN | `assumptions.defaults.origin` | theo Excel cũ; sân bay khác cần nghiên cứu lại vé |
| Ngày | Năm 2027; 2 khoảng đại diện: 29/10–3/11 và 12–17/11 (chỉ dùng chấm điểm lá thu) | `assumptions.trip_constraints.windows` | MI-01 — giá vẫn theo báo giá đầu tháng 11 |
| Thời lượng | 5N4Đ hoặc 6N5Đ (không dài hơn) | `trip_constraints.nights` | chủ dự án xác nhận 5/11/2026 |
| Số người | 4 người lớn (tối thiểu 3), 1 nữ ở phòng đơn riêng, 3 nam ở chung (1 đôi + 1 đơn) | `defaults.travelers`, `defaults.single_rooms` | chỉnh trong mô phỏng |
| Hộ chiếu | 1 người Đức (miễn visa), 3 người phổ thông VN, cư trú TP.HCM, visa 1 lần | `defaults.visa_exempt`, `scenarios.visa_paths` | MI-03 |
| Hành lý | 1 kiện ký gửi / người / chiều | `defaults.baggage` | "chỉ xách tay" trừ 2 × 680.000đ |
| Tỷ giá | 1 JPY = 167,30 VND; 1 USD = 25.910 VND | `assumptions.fx` | Vietcombank bán ra 4/11/2026; cảnh báo khi cũ > 14 ngày |

## Quy tắc tính

| Giả định | Giá trị | Lý do |
|---|---|---|
| Dự phòng | 10% × (bắt buộc + nên có + có điều kiện), **một lần** | Excel cũ áp chồng 3 lớp — sửa lại |
| Ngày ăn / lặt vặt | số đêm + 1 | bảo thủ (tính đủ ngày đến và ngày về) |
| Đi lại nội thành | số đêm ở mỗi thành phố × đơn giá/ngày; + 1 ngày tại điểm đến của mỗi chuyến đi trong ngày | |
| Tham quan | ngày ở thành phố × 1/2/3 điểm (nhẹ / tiêu chuẩn / nhiều), lấy theo thứ tự ưu tiên `scenarios.sights` | danh sách ưu tiên điểm lá thu đúng dịp trước |
| Điểm không bán vé | 0¥, nhãn **ASSUMPTION** (Arashiyama Bamboo, Higashiyama, Minoh Falls, Dotonbori, Shinsekai, Higashi Chaya, American Maple St., Utatsuyama, Gyokusen-inmaru, Nishiyama Park, Kakusenkei, Nara Park) | khu phố / công viên công cộng; chưa có trang xác nhận "miễn phí" |
| Phòng 3 người | 1 phòng đôi + 1 phòng đơn, chia 3 (khi không có ≥ 2 báo giá phòng 3) | |
| Phòng 4 người | 2 phòng đôi (khi không có ≥ 2 báo giá phòng 4) | |
| 1 người | min(giá phòng đơn, 2 × giá/người phòng đôi) | luôn có thể ở một mình phòng đôi |
| Loại phòng thiếu giá ở một thành phố | dùng business hotel, ghi chú trên dòng | không tự điền giá |
| Thuế lưu trú | bậc theo giá/người/đêm (đã gồm thuế tiêu thụ — chênh nhỏ ở ngưỡng) | Fukui / Nara: 0 + UNVERIFIED |
| Phí thẻ | 50% chi tiêu JPY tại Nhật trả bằng thẻ × 1 / 2,95 / 3,49% | `assumptions.card_share_pct` |
| Lặt vặt | locker mỗi 2–3 ngày + giặt sấy mỗi 3–4 ngày + **100–400¥/ngày đồ dùng nhỏ (giả định)** | |
| Ăn khi quá cảnh | 100k / 200k / 350k mỗi lần (giả định) | chỉ khi chọn vé quá cảnh |
| Đến HND 01:00 | 0đ (chờ ở sân bay Haneda mở 24h) | thuê khách sạn sân bay thì cộng thêm |
| Pass | chỉ áp khi các chặng được phủ nằm trong `valid_days` ngày liên tiếp; giữ nguyên thời gian ngồi tàu | |
| Chế độ "ưu tiên bus" | mỗi chặng chọn phương án rẻ hơn giữa bus / tàu thường và tàu nhanh | bus sân bay đắt hơn tàu nên vẫn đi tàu |
| Visa (dịch vụ trọn gói) | phí dịch vụ cộng THÊM vào lệ phí lãnh sự | bảo thủ — báo giá cũ không ghi rõ |

## Vé máy bay (ước tính cho đầu tháng 11)

| Đơn giá | Thấp | Giữa | Cao | Cơ sở |
|---|---|---|---|---|
| KIX khứ hồi bay thẳng | 14,73tr | 16,53tr | 23,95tr | VNA đặt sớm 09/2027 · Vietjet Deluxe 25/11/2026 · VNA đặt trước 3 tuần |
| KIX quá cảnh | 9,62tr | 10,73tr | 14,90tr | 4 báo giá 25/11–09/12/2026 |
| HND vào / KIX ra | 12,99tr | 14,24tr | 20,63tr | 2 vé một chiều Vietjet + hành lý (+ chênh Deluxe, × tỷ lệ VNA/Vietjet) |

Mức "cao" là cực trị: tổng mức cao của chuyến = mọi dòng cùng ở mức cao một lúc, chỉ dùng làm dải rủi ro.

## Điểm trải nghiệm (trọng số là giả định)

```
điểm = 10 × ngày tham quan + 4 × điểm lá thu đúng dịp đã đi + 1,5 × điểm mới chớm màu đã đi
     + 6 × (số vùng lớn − 1) − 1,5 × giờ di chuyển liên vùng/đưa đón − 2 × số lần đổi chỗ ở
ngày tham quan = số đêm − 0,5 × (số nơi ở − 1)
```
Hai hồ sơ thay thế (`scenarios.experience_profiles`): **Ưu tiên lá thu** (8 / 3 / 10 / −1 / −1) và **Ít di chuyển** (2 / 0,5 / 0 / −3 / −4). Slide Khuyến nghị hiển thị kết quả theo cả ba.

## Lưu trú 2027 (D-15)
| Giả định | Giá trị | Ở đâu |
|---|---|---|
| Phòng riêng cho thành viên nữ | `single_rooms = 1`; 3 nam: phòng 3 người (nếu có báo giá) hoặc đôi + đơn | `assumptions.defaults` |
| Chỉ chỗ ở có phòng riêng trong khuyến nghị | `private_room_only = true` (bỏ dorm / capsule) | `assumptions.defaults`, `scenarios.shared_acc_types` |
| Căn hộ ≥ 2 phòng ngủ | giá cả căn (báo giá 4 khách) chia đều; 3 người = × 4/3; gộp 2 khoảng ngày | `scenarios.whole_unit_types`, `rates.py` |
| Giá phòng theo khoảng ngày | ≥ 5 báo giá / ô, phân vị 25/50/75; thiếu → đơn giá chung đầu tháng 11 | `rates.py → acc_window_rates` |
| Một đêm đại diện | giá 1 đêm thứ Năm + thứ Bảy, áp cho mọi đêm của chuyến | — |
