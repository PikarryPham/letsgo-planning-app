# Kiểm toán dữ liệu cũ — `Plan NB 6N5Đ.xlsx`

- Ngày kiểm toán: **2026-11-04** (Phase 0, phiên budget đầu tiên)
- File gốc: `Plan NB 6N5Đ.xlsx` ở thư mục gốc dự án — **không sửa, không ghi đè**. Mọi số liệu dưới đây đọc bằng `openpyxl` (công thức + giá trị cache), script `tools/budget/audit_legacy_xlsx.py`.
- Bối cảnh file: kế hoạch **Golden Week 2026 (23/4 – 5/5/2026), 6N5Đ, chủ yếu Tokyo + Fukui**, lập trước tháng 7/2026. Chuyến sắp tới là **đầu tháng 11, Kansai + Hokuriku, ưu tiên lá thu** (`data/trip.js`). Vì vậy **không con số nào trong file được dùng làm báo giá hiện tại** — chỉ làm baseline lịch sử.
- File chứa thông tin cá nhân (tên người đi, giấy tờ học tập, nơi ở nhờ). Báo cáo này cố ý **không chép** các chi tiết đó. File Excel đã được thêm vào `.vercelignore` và `.gitignore` để không bị public.

## Nhãn phân loại

| Nhãn | Ý nghĩa |
|---|---|
| **Reusable** | Dùng lại được (cấu trúc, danh mục, logic) |
| **Needs Revalidation** | Có thể đúng nhưng phải kiểm lại với nguồn hiện tại |
| **Outdated** | Thuộc kế hoạch Golden Week 2026 — không áp dụng cho tháng 11 |
| **Inconsistent** | Sai công thức / mâu thuẫn nội bộ / tính trùng |
| **Missing Source** | Không có nguồn hoặc nguồn chỉ là trang chủ |
| **Not Applicable** | Không thuộc phạm vi ngân sách du lịch mới |

---

## 1. Chênh lệch 115,17 triệu (`Ngân sách`) vs 208,34 triệu (`Tổng quan`) — ĐÃ TÌM RA NGUYÊN NHÂN

| Ô | Công thức | Giá trị | Nhận xét |
|---|---|---|---|
| `Ngân sách!J19` | `=SUM(J5:J16)` | **115.170.000** | Tổng đúng phạm vi 12 dòng chi phí |
| `Tổng quan!B6` | `=SUM('Ngân sách'!$J$6:$J$199)` | **208.340.000** | **Sai 2 lỗi cùng lúc** |

Lỗi trong `Tổng quan!B6`:
1. **Bỏ sót dòng 5** (vé máy bay, 22.000.000) vì phạm vi bắt đầu từ `J6`.
2. **Cộng luôn ô tổng `J19`** (115.170.000) vì phạm vi kéo tới `J199`.

Kiểm chứng: `SUM(J6:J16)` = 93.170.000; 93.170.000 + 115.170.000 (J19) = **208.340.000** ✔. Con số 208,34 triệu là **tính trùng**, không phải chi phí.

Lỗi cùng loại ở bảng theo giai đoạn (`Tổng quan!E4:E6`, `SUMIF('Ngân sách'!$A$6:$A$199 …)`): "Trước bay" = 3.080.000 (thiếu 22 triệu vé máy bay ở dòng 5). Tổng ba giai đoạn = 93,17 triệu — lại một con số thứ ba, không khớp cả 115,17 lẫn 208,34.
→ **Inconsistent.**

### Nhưng 115,17 triệu cũng KHÔNG phải "chi phí dự kiến"

| Tầng | Giá trị (VND) | Cách tính |
|---|---|---|
| Tổng mức **thấp** (cột F) | 26.450.000 | JPY × 170 |
| Tổng mức **giữa** (trung bình F,G) | 65.575.000 | — |
| Tổng mức **cao** (cột G) | 104.700.000 | — |
| "Chuẩn bị" (cột H/J) | 115.170.000 | **mức cao × 1,10** |

Vấn đề trong 115,17 triệu:
- **Dùng mức cao nhất** của mọi khoản rồi mới nhân buffer → đây là "số tiền nên mang theo trong trường hợp xấu", không phải chi phí kỳ vọng.
- **Dự phòng bị tính 3 lần**: (a) buffer 10% trên *mọi* dòng (10,47 triệu); (b) dòng riêng "Dự phòng (phát sinh)" 40.000 JPY + "Sau về" 2.000.000 VND; (c) buffer 10% lại nhân lên chính các dòng dự phòng (tổng hai dòng dự phòng sau buffer: 9,68 triệu). → **Inconsistent (tính trùng contingency).**
- **Gộp chi phí visa** (2,2 triệu) — theo quy ước mới, visa tính riêng ngoài trần 30–35 triệu.
- **Gộp các khoản tùy chọn** mua sắm + quà + giải trí = **26,18 triệu** (sau buffer) vào cùng một tổng với khoản bắt buộc.
- **Không rõ đơn vị người/nhóm**: vé máy bay 6–20 triệu và khách sạn 50.000–150.000 JPY không ghi là cho 1 người hay cả nhóm (checklist visa có 2 người tick).
- Bỏ visa và các khoản tùy chọn: 115,17 − 2,2 − 26,18 = **86,79 triệu** — vẫn còn chứa dự phòng tính trùng và giá mùa Golden Week.

**Kết luận:** không con số nào trong hai con số 115,17 / 208,34 triệu là "đúng" để dùng cho chuyến tháng 11. 208,34 là lỗi công thức; 115,17 là trần chuẩn bị theo mức cao + dự phòng chồng chéo, giá Golden Week, lẫn visa và đồ tùy chọn. Mô hình mới tính lại từ đầu (`budget/data/*.js`).

---

## 2. Theo từng sheet

### 2.1 `Checklist Hồ sơ visa`

| Phát hiện | Nhãn |
|---|---|
| Danh sách giấy tờ (đơn xin visa, lịch trình, ảnh 45×45 mm nền trắng, hộ chiếu còn hạn, CCCD, hợp đồng lao động, đơn xin nghỉ phép) — đúng hướng cấu trúc | **Reusable** (cấu trúc) + **Needs Revalidation** (đối chiếu checklist chính thức của Đại sứ quán / Tổng lãnh sự quán) |
| "Sổ tiết kiệm tối thiểu 100 triệu/khách, kỳ hạn còn hiệu lực đến ngày về" và "sao kê 6 tháng, số dư cuối kỳ tối thiểu 100 triệu" — ghi dưới tiêu đề "Dịch vụ visa" (công ty dịch vụ), không có link nguồn chính thức | **Missing Source** — là kinh nghiệm của công ty dịch vụ, **không được trình bày như quy định chính thức** (xem `RESEARCH_LOG.md` → visa) |
| "Chỉ cần 1 trong 2" (sổ tiết kiệm hoặc sao kê) | **Needs Revalidation** |
| Giấy xác nhận cư trú cho người có nơi sinh ở phía Bắc nộp hồ sơ tại khu vực TP.HCM | **Needs Revalidation** (quy định theo khu vực lãnh sự) |
| Giấy tờ học bổng / trúng tuyển du học | **Not Applicable** cho visa du lịch ngắn hạn; thông tin cá nhân — không đưa vào repo/public |
| Link ảnh visa trỏ tới một công ty dịch vụ | **Missing Source** (không phải nguồn chính thức) |
| Không có chi phí (phí visa, phí dịch vụ, ảnh, photo, chuyển phát) | **Missing Source** → được nghiên cứu mới trong phase visa |

### 2.2 `Vé máy bay`

| Phát hiện | Nhãn |
|---|---|
| ~33 báo giá Vietjet, Vietnam Airlines, Traveloka (ANA, Starlux, Air China, Cathay), Booking.com (Air China, EVA) cho **23/4 – 4/5/2026** (Golden Week) | **Outdated** → lưu làm **HISTORICAL** (tham chiếu mức giá mùa cao điểm) |
| Ví dụ mốc lịch sử hữu ích: VNA SGN→KIX bay thẳng Phổ thông Tiết kiệm 6.073.000 (một chiều), KIX→SGN 8.312.000; Vietjet SGN→HND Deluxe 2.889.000–3.189.000, chiều về GW 8.517.000–10.707.000 | **HISTORICAL** — chiều về sau Golden Week đắt gấp ~3 lần chiều đi → không dùng làm giá tháng 11 |
| Dòng 13: VJ828 SGN→KIX ghi "chuyến về" nhưng là **chiều đi** | **Inconsistent** |
| Dòng 37: mô tả ngày "24 tháng 4" nhưng cột ngày ghi **2025** | **Inconsistent** |
| Dòng 37: "Hành lý ký gửi 30 kg" rồi lại "nếu giảm hành lý xuống 30 kg → 10.385.000" | **Inconsistent** |
| Dòng 27: combo ANA "10.708.304/khách (có eSIM)" vs "không eSIM 5.281.460/khách" — chênh 5,4 triệu không thể là giá eSIM; nhiều khả năng một con số là một chiều | **Inconsistent** |
| Nguồn là link trang tìm kiếm / "trong app Traveloka" — không tái lập được báo giá | **Missing Source** (không kiểm chứng lại được) |
| Ghi chú: chuyến đến đêm/sáng sớm → ngủ sân bay | **Reusable** (đưa vào mô hình như chi phí điều kiện "đêm sân bay / khách sạn sân bay") |
| Mã giảm giá BAYTETDONGVUI / BAYTETQT | **Outdated** (khuyến mãi Tết) |

### 2.3 `eSIM`

| Phát hiện | Nhãn |
|---|---|
| Sheet tên "eSIM" nhưng bảng chính là **so sánh nơi bán vé máy bay** (VNA, Traveloka, BestPrice, Skyscanner, Expedia, Google Flights) — tiêu đề cột cũng chép từ sheet vé | **Inconsistent** (dữ liệu nằm sai sheet) |
| Không có giá eSIM nào | **Missing Source** |
| Tham số nhu cầu data: 6 ngày × 1,7 GB/ngày = 10,2 GB ("Normal") | **Reusable** (giả định nhu cầu, cần nhân theo số ngày mới) |
| Tỷ giá nhập tay USD 25.000, EUR 27.000, JPY **để trống** — trong khi `Tổng quan` dùng 170 VND/JPY | **Inconsistent** (hai nơi giữ tỷ giá, không nguồn, không ngày) |

### 2.4 `Ngân sách`

| Phát hiện | Nhãn |
|---|---|
| Cấu trúc giai đoạn (Trước bay / Trong chuyến / Sau về) × nhóm × thấp/cao × tiền tệ gốc + quy đổi | **Reusable** (đã đưa vào schema mới: `phase`, `category`, `currency`, `original_price_min/max`) |
| Công thức H = G × (1 + buffer) | **Inconsistent** (dùng mức cao + buffer cho mọi dòng — xem §1) |
| Dòng "Dự phòng" riêng + buffer trên mọi dòng | **Inconsistent** (contingency tính trùng) |
| Khách sạn chỉ 2 đêm, các đêm còn lại "ở nhờ người quen" | **Outdated / Needs Revalidation** — phương án ở nhờ chỉ áp dụng cho Tokyo trong kế hoạch cũ; chuyến Kansai–Hokuriku không có dữ liệu ở nhờ → mô hình mới tính đủ số đêm lưu trú (ở nhờ chỉ là tùy chọn nếu bạn xác nhận) |
| Di chuyển "Shinkansen Tokyo ↔ Fukui" | **Outdated** (tuyến cũ) |
| Ăn uống 25.000–60.000 JPY cho 6 ngày (≈ 4.200–10.000 JPY/ngày) | **Needs Revalidation** (không nguồn; không rõ 1 người hay nhóm) |
| Thiếu **bảo hiểm du lịch** (có trong `Danh mục` và `Thống kê`, không có trong `Ngân sách`) | **Inconsistent** (bỏ sót khoản nên có) |
| Thiếu thuế lưu trú địa phương, đưa đón sân bay, phí giao dịch thẻ | **Missing Source** (bỏ sót) |
| Visa nằm trong tổng | **Not Applicable** cho trần 30–35 triệu (tách riêng) |
| Không phân biệt 1 người / nhóm | **Inconsistent** |

### 2.5 `Tổng quan`

| Phát hiện | Nhãn |
|---|---|
| `B6` = 208,34 triệu | **Inconsistent** (lỗi phạm vi, §1) |
| `E4:E6` theo giai đoạn | **Inconsistent** (bỏ sót dòng 5) |
| Tỷ giá 170 VND/JPY — không nguồn, không ngày | **Missing Source** + **Outdated** (thay bằng tỷ giá có nguồn trong `budget/data/assumptions.js`) |
| Buffer 10% | **Reusable** như một tham số (mô hình mới: % dự phòng chỉnh được, áp **một lần**) |
| Tổng đã chi / còn lại | **Reusable** (ý tưởng) — nhưng hiện = 0 vì nhật ký trống |

### 2.6 `Checklist Địa Điểm`

| Phát hiện | Nhãn |
|---|---|
| 17 địa điểm: Fukui (5), Tokyo (7), Osaka (1), Kyoto (2), Nara (1), Hakone (1) | — |
| Có trong dataset hiện tại: Daihonzan Eiheiji, Fukui Prefectural Dinosaur Museum, Dotonbori, Fushimi Inari Taisha, Kiyomizu-dera, Nara Park | **Reusable** (đã có trong `data/locations.js`) |
| Tojinbo, Maruoka Castle, Echizen Coast — chưa có trong list Google Maps của bạn | **Needs Revalidation** (ứng viên bổ sung; không tự thêm vào dataset) |
| Tokyo (7) + Hakone (1) | **Not Applicable** cho kế hoạch Kansai–Hokuriku hiện tại (giữ làm ý tưởng cho Scenario đa vùng có Tokyo) |

### 2.7 `Nhật ký chi`

| Phát hiện | Nhãn |
|---|---|
| 296 dòng công thức, **không có dữ liệu** | **Reusable** (mẫu sổ chi tiêu) |
| `K = IF(E="JPY", F×170, F)` — mọi tiền tệ khác JPY bị coi là VND (USD sẽ sai) | **Inconsistent** |
| `SUMIF(…,"TRUE",…)` trên cột "Đã chi?" — cần thử 1 dòng để chắc tiêu chí khớp ô checkbox | **Needs Revalidation** |

### 2.8 `Thống kê`

| Phát hiện | Nhãn |
|---|---|
| Cột B/C (tổng JPY/VND theo nhóm) **trống, không công thức** → toàn bộ bảng = 0, không nối với `Ngân sách` | **Inconsistent** |
| Có nhóm "Bảo hiểm du lịch" mà `Ngân sách` không có | **Inconsistent** |

### 2.9 `Danh mục`

| Phát hiện | Nhãn |
|---|---|
| 12 nhóm chi phí, 3 giai đoạn, 2 tiền tệ | **Reusable** — ánh xạ sang `category` mới (xem `BUDGET_CONTEXT.md` → Cost categories) |
| Thiếu USD dù sheet eSIM có tỷ giá USD | **Inconsistent** (nhỏ) |

---

## 3. Những gì được mang sang mô hình mới

| Từ Excel | Sang | Trạng thái trong mô hình |
|---|---|---|
| Danh mục nhóm + giai đoạn | `budget/data/costs.js` (`phase`, `category`) | Reusable |
| Báo giá vé Golden Week 2026 | `budget/data/costs.js` (nhóm `flight`, `verification_status: HISTORICAL`) | Chỉ tham chiếu, **không** dùng làm giá tháng 11 |
| Ý tưởng buffer % | `assumptions.contingency_pct` | Áp một lần trên tổng chi phí bắt buộc + nên có |
| Nhu cầu data 1,7 GB/ngày | `assumptions` (ghi chú eSIM) | Giả định |
| Checklist visa (cấu trúc) | `budget/data/costs.js` phase `visa` + slide hồ sơ tài chính | Đối chiếu lại nguồn chính thức |
| Tỷ giá 170 | — | **Bỏ** (thay bằng tỷ giá có nguồn + ngày) |
| 115,17 / 208,34 triệu | — | **Bỏ** (giải thích ở §1) |
