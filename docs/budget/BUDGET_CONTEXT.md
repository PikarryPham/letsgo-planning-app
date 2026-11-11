# BUDGET CONTEXT — Japan Travel Budget & Decision Support

> Đọc file này khi task liên quan tới ngân sách. Đọc kèm `SESSION_HANDOFF.md` (mới nhất) và `MISSING_INPUTS.md`.
> Không cần đọc lại cả repository: mọi con số nằm ở `budget/data/`, mọi phép tính ở `budget/model.js`.

## 1. Business requirements

- Câu hỏi nghiệm thu: **"Có tối đa 30–35 triệu VND/người, chưa tính visa — nên đi Nhật bao nhiêu ngày, vùng nào, di chuyển và lưu trú ra sao để vừa tiết kiệm, vừa đáng giá?"**
- Trần: **30.000.000 và 35.000.000 VND/người**, đã gồm vé máy bay khứ hồi + toàn bộ chi phí tại Nhật + dự phòng; **không gồm visa** (visa vẫn được nghiên cứu và hiển thị riêng).
- Khoản tùy chọn (mua sắm, quà) tách riêng, bật/tắt được; không âm thầm bỏ khoản bắt buộc.
- Chuyến đi: **đầu tháng 11** (cửa sổ 01–10/11, `data/trip.js`), năm chưa chốt (giả định gần nhất: 2027), ưu tiên **lá thu**; khởi hành từ **SGN** (theo Excel cũ — giả định, chỉnh được).

## 2. Scope

| Trong phạm vi | Ngoài phạm vi |
|---|---|
| Visa (tính riêng), trước khi đi (eSIM, bảo hiểm), vé máy bay, đưa đón sân bay, lưu trú + thuế lưu trú, di chuyển liên vùng + nội thành, ăn uống, vé tham quan, kết nối, phí thẻ, lặt vặt, quá cảnh, dự phòng | Đặt vé / thanh toán / nộp hồ sơ (Rule 11) · số dư thực tế, giấy tờ cá nhân (Rule 12) · mua sắm cụ thể |

## 3. Kiến trúc module (đã triển khai)

```
home.html                 trang chủ public — câu trả lời nhanh (tính bằng model) + điều hướng
index.html                deck lịch trình (public) — thêm thanh .hub-nav, không đổi vai trò
index-internal.html       deck lịch trình (nội bộ, không deploy) — thêm .hub-nav
budget/
  index.html              deck ngân sách (public); dùng ../styles.css + budget/styles.css
  app.js                  UI: sinh slide từ data + model; KHÔNG có số tiền viết cứng
  model.js                bộ tính thuần (trình duyệt + Node)
  styles.css              thành phần riêng (stacked bar, matrix, simulator)
  data/
    assumptions.js        tỷ giá (nguồn + ngày), tham số mặc định, quy ước, missing_inputs
    sources.js            registry nguồn (source_id) — SINH TỰ ĐỘNG
    costs.js              budgetCostItems (bằng chứng) + budgetRates (đơn giá mô hình) — SINH TỰ ĐỘNG
    scenarios.js          tuyến A–D, kế hoạch 4–9 đêm, chặng, thứ tự tham quan, mức chi
    facts.js              quy định visa, quá cảnh, hòa vốn pass, rủi ro, ghi chú — SINH TỰ ĐỘNG
tools/budget/
  research/*.json         kết quả nghiên cứu thô từng chủ đề (nguồn sự thật cho sources/costs)
  rates.py                đơn giá mô hình (DERIVED_ESTIMATE có method + inputs) + facts biên tập
  build_budget_data.py    research/*.json + rates.py → budget/data/{sources,costs,facts}.js
  audit_legacy_xlsx.py    kiểm toán Excel cũ (chỉ đọc)
  validate_budget.js      quality gates (dữ liệu, model, engineering; --browser cho UI)
docs/budget/              tài liệu (không deploy)
```

Dùng chung với deck lịch trình (chỉ đọc): `data/trip.js` (cửa sổ ngày), `data/locations.js` (địa điểm + `autumn_peak` để chấm điểm trải nghiệm và chọn điểm tham quan), `data/regions.js`.

Public / internal: `budget/` và `home.html` là public (deploy). Không file nào trong `budget/` tham chiếu `data/project_state.js`, `index-internal.html` hay docs. Excel (`*.xlsx`) bị chặn ở `.vercelignore` và `.gitignore`. Validator kiểm tra tự động.

## 4. Budget definition

```
Tổng mỗi người (so với trần) = Σ khoản bắt buộc + nên có + có điều kiện   (core)
                              + dự phòng = contingency_pct × core            (MỘT lần)
                              [+ tùy chọn nếu bật include_optional]
Visa mỗi người               = tính riêng (S.visa_paths) — không cộng vào tổng trên
Tổng nhóm                     = tổng mỗi người × số người
Chi phí / ngày                = tổng mỗi người ÷ (số đêm + 1)
Budget gap                    = trần − tổng mỗi người
```

## 5. Cost categories (phase → category)

| phase | category | requirement mặc định | Đơn vị đơn giá |
|---|---|---|---|
| visa | visa_fee, agency_fee, service_fee, photo, copies, courier, travel | mandatory / optional | VND / người |
| flight | flight, baggage | mandatory / conditional | VND / người khứ hồi |
| transit | layover, airport_night | conditional | VND hoặc JPY |
| accommodation | accommodation, lodging_tax, cleaning_fee | mandatory | JPY / người / đêm (đã chia phòng) |
| transport | airport_transfer, intercity, local_transit, regional_pass | mandatory | JPY / người / chiều · / ngày · / pass |
| food | food | mandatory | JPY / người / ngày (3 mức) |
| attraction | attraction | recommended | JPY / người / điểm |
| connectivity | esim, insurance, fx_fee | recommended | VND / chuyến · % |
| misc | misc | recommended | JPY / người / ngày |
| contingency | contingency | — | % core |
| shopping | shopping | optional | VND (người dùng tự đặt) |

Ánh xạ từ Excel cũ (`Danh mục`): Vé máy bay→flight · Visa & giấy tờ→visa · Bảo hiểm→connectivity/insurance · Khách sạn→accommodation · Ăn uống→food · Di chuyển→transport · Vé tham quan→attraction · Giải trí, Mua sắm, Quà→shopping (optional) · SIM/eSIM→connectivity/esim · Dự phòng→contingency.

## 6. Data schema

**Bằng chứng** (`budgetCostItems[]`, 21 trường bắt buộc theo brief): `id, phase, category, item_name, description, currency, original_price_min, original_price_max, unit, quantity, party_size, shared_or_individual, source_name, source_url, source_type, verified_at, travel_date_or_period, conditions, confidence, verification_status, notes` (+ `source_id`, `requirement`, trường riêng theo chủ đề như `city`, `acc_type`, `route`). Không có dữ liệu → `null`, **không dùng 0** (0 chỉ khi nguồn ghi miễn phí).

**Đơn giá mô hình** (`budgetRates{id: …}`): `id, group, label, currency, unit, low, typ, high, status, method, inputs[] (id bằng chứng), source_ids[], requirement, notes` (+ `days_max` cho gói eSIM/bảo hiểm, `bands` cho thuế, `valid_days` cho pass, `transit`, `minutes`, `checked_bag_included`, `extra_night` cho vé). Quy ước id:

| Mẫu id | Ý nghĩa |
|---|---|
| `FLT:<vào-ra>:<direct|transit>` | vé khứ hồi / multi-city mỗi người (VND) |
| `ACC:<city>:<type>:<1|2|3|4|pp>` | JPY / người / đêm khi n người ở chung; `pp` = theo giường |
| `ACC:cleaning:<type>` | phí dọn mỗi lần lưu trú (chia theo người) |
| `TAX:<city>` | biểu thuế lưu trú `{bands:[{min,max,tax}]}` theo giá/người/đêm |
| `TRN:<from>><to>:<rail|bus|local>` | vé một chiều mỗi người (JPY) |
| `LOCAL:<city>` | đi lại nội thành mỗi người / ngày |
| `PASS:<name>` | pass vùng (`valid_days`) |
| `FOOD:<economy|balanced|comfortable>` | ăn uống / người / ngày |
| `ATT:<location id>` | vé vào cửa người lớn (0 = nguồn ghi miễn phí) |
| `ESIM:<n>d`, `INS:<n>d` | gói theo số ngày (`days_max`) |
| `FX:card_fee_pct` | phí giao dịch ngoại tệ (%) |
| `MISC:daily`, `LAYOVER:meal`, `BAG:*` | lặt vặt / quá cảnh / hành lý |
| `VISA:*` | các khoản visa (dùng trong `S.visa_paths`) |

**Nguồn** (`budgetSources[]`): `source_id, topic, provider, url, access_status, verified_at, validity_period, source_type, confidence, affected_cost_items, notes`.

**Trạng thái** (`verification_status`): `OFFICIAL_VERIFIED · LIVE_QUOTE · THIRD_PARTY_VERIFIED · HISTORICAL · DERIVED_ESTIMATE · ASSUMPTION · UNVERIFIED · UNAVAILABLE`. Một dòng gộp nhiều đơn giá mang trạng thái **yếu nhất**.

## 7. Source validation rules

1. Quy định visa, phí hành chính, giá vé tàu, thuế lưu trú: **nguồn chính thức** (Đại sứ quán / Tổng LSQ, nhà vận hành, chính quyền địa phương).
2. Vé máy bay / phòng: báo giá có điều kiện (site, ngày, số khách, hạng vé/loại phòng, thời điểm xem). Link trang chủ OTA **không** là bằng chứng (validator chặn).
3. Giá Golden Week 2026 trong Excel = `HISTORICAL`, không dùng làm giá tháng 11 (validator chặn nếu gắn nhãn khác).
4. Ước tính phải có `method` + `inputs` (validator chặn nếu thiếu).
5. Nguồn không truy cập được → ghi `access_status` + chuyển nguồn khác; không giả vờ đã đọc.
6. Nguồn mâu thuẫn → ghi cả hai, chọn theo độ tin cậy, nêu trong `notes`.

## 8. Calculation assumptions (chi tiết + giá trị: `ASSUMPTIONS.md`)

- Ngày ăn uống / lặt vặt = số đêm + 1 (bảo thủ: tính đủ ngày đến và ngày về).
- Đi lại nội thành tính theo số đêm ở mỗi thành phố.
- Tham quan: `số ngày ở thành phố × điểm/ngày` (1/2/3) điểm đầu tiên trong danh sách ưu tiên `S.sights[city]`; đi trong ngày lấy 1 ngày của nơi ở và dùng danh sách của điểm đến.
- Phòng 3 người không có giá riêng → 1 phòng đôi + 1 phòng đơn chia 3; 4 người → 2 phòng đôi. Loại hình không có giá ở một thành phố → dùng business hotel và ghi chú trên dòng.
- Pass: chỉ áp khi các chặng được phủ nằm trong `valid_days` ngày liên tiếp; chặng ngoài pass vẫn mua vé lẻ.
- Phí thẻ: `card_share_pct` (mặc định 50%) chi tiêu JPY tại Nhật × `FX:card_fee_pct`.
- Dự phòng mặc định 10% (Excel cũ dùng 10% nhưng áp chồng 3 lớp — nay áp một lần).

## 9. Scenario modeling rules

- 6 tuyến (`scenarios.js`): **A** Kansai · **B** Hokuriku · **C** Hokuriku → Kansai (KIX khứ hồi) · **D** HND vào → Hokuriku → KIX ra · **E** Kansai ở Osaka (đi Kyoto/Nara trong ngày) · **F** Hokuriku → Osaka.
- Mỗi tuyến có kế hoạch 4–9 đêm; **khuyến nghị chỉ chạy trên `assumptions.trip_constraints.nights`** (hiện [4, 5] = 5N4Đ, 6N5Đ — D-14).
- **Nhóm**: `travelers` 1–4; `single_rooms` = số phòng đơn riêng (nữ ở riêng); `visa_exempt` = số người miễn visa (hộ chiếu Đức). Visa nhóm = visa/người × (người − miễn).
- **Điểm trải nghiệm** (giả định, công thức + 3 hồ sơ trọng số trong `ASSUMPTIONS.md`); điểm lá thu so với `trip_window` (id trong `trip_constraints.windows` hoặc `data/trip.js`).
- **Khuyến nghị** (`model.recommend`, D-07): lưới tuyến × số đêm cho phép × 5 cấu hình chi tiêu, so với trần bằng **mức giữa**:
  - *Tiết kiệm*: rẻ nhất với ≥ min(6, số ngày dài nhất cho phép) ngày.
  - *Cân bằng (khuyến nghị chính)*: cấu hình mức "Cân bằng" (business hotel, ăn cân bằng, tàu, bay thẳng) có điểm/triệu đồng cao nhất với mức giữa ≤ 35tr.
  - *Trải nghiệm*: điểm cao nhất với mức giữa ≤ 35tr.

## 10. Dependency-aware updates

| Thay đổi | Sửa ở đâu | Phần tự tính lại |
|---|---|---|
| Tỷ giá | `assumptions.js → fx` | mọi khoản JPY, tất cả slide, home |
| Giá vé máy bay | `research/flights.json` hoặc `rates.py` (FLT:*) → build | vé, khuyến nghị |
| Giá phòng / thuế lưu trú | `rates.py` (ACC:*, TAX:*) → build | lưu trú, số người, mức chi |
| Giá tàu / pass | `rates.py` (TRN:*, PASS:*, LOCAL:*) → build | di chuyển, hòa vốn |
| Phí visa | `rates.py` (VISA:*) → build | chỉ slide visa (ngoài tổng) |
| Số ngày / số người / loại hình | tham số (`assumptions.defaults` hoặc mô phỏng) | tất cả, không cần build |
| Lịch trình | `scenarios.js → routes[].plans` / `sights` | tuyến đó |
| Ngày đi | `data/trip.js → window` | điểm lá thu, khuyến nghị |

Sau mỗi thay đổi: `python -I tools/budget/build_budget_data.py` → `node tools/budget/validate_budget.js` (→ `--browser`).

## 11. Current implementation status (2026-11-05, v1.0.0)

| Phần | Trạng thái |
|---|---|
| Kiểm toán Excel cũ | ✔ `LEGACY_DATA_AUDIT.md` + `tools/budget/audit_legacy_xlsx.py` |
| Nghiên cứu 5 chủ đề | ✔ 227 nguồn · 695 bằng chứng (444 báo giá thực, 63 chính thức) — `RESEARCH_LOG.md` |
| Đơn giá mô hình | ✔ 161 đơn giá (76 ước tính có công thức, 22 chính thức, 44 bên thứ ba, 15 giả định có nhãn) |
| Bộ tính + mô phỏng | ✔ `budget/model.js`; 6 tuyến (A–F) × 4–9 đêm; 1–4 người; 7 loại lưu trú; 3 mức ăn; tàu / bus / pass; bay thẳng / quá cảnh; hành lý; dự phòng; tỷ giá; trần 30/35 |
| Deck ngân sách | ✔ 27 slide (`budget/index.html`), public — v1.4.0 (2026-11-11): thêm ảnh + bố cục trực quan, slide `priorities` tách từ `recommend`; xem PROJECT_CONTEXT.md → "Ảnh địa điểm" |
| Trang chủ + điều hướng 2 chiều | ✔ `home.html`; `.hub-nav` trên cả 3 trang |
| Kiểm tra | ✔ 56/56 PASSED (`VALIDATION_REPORT.md`); deploy Vercel: NOT VERIFIED |

**Kết quả mô hình hiện tại** (phiên 2c — 4 người, nữ phòng riêng, tối đa 6N5Đ, giá phòng thật 2027, mức giữa, chưa visa): Cân bằng = **E 5N4Đ** ở Osaka, business hotel phòng riêng, bay thẳng KIX ⇄ KIX → **33,4tr/người** (cuối 10) / 34,8tr (giữa 11). 6N5Đ chỉ vừa trần khi ở **căn hộ ≥ 2 phòng ngủ**: E 6N5Đ 33,3tr (ăn tiết kiệm 31,3tr); khách sạn phòng riêng 6N5Đ = 36,8 / 38,5tr. Giữa 11, trải nghiệm tốt nhất = A 6N5Đ (Osaka + Kyoto) căn hộ, ăn tiết kiệm 34,5tr. Visa 3 người ≈ 9,2tr (người Đức miễn). Lịch sử: phiên 1 (2 người) E 7N6Đ 34,6tr; phiên 2 (giá phòng cũ) E 6N5Đ 33,7tr.

## 12. Outstanding work

1. Báo giá phòng cho 2 khoảng ngày 2027 + nhóm 4 người (twin/đơn/phòng 3/căn hộ 4) và vé khi tháng 10–11/2027 mở bán (MI-01, MI-05) — thay FLT:*, ACC:* rồi build.
2. Xác nhận lệ phí visa / VFS tại quầy (MI-04).
3. Bổ sung giá MI-10, MI-11; báo giá bảo hiểm (MI-07).
4. Tùy chọn: lịch trình theo ngày dùng chung với deck lịch trình (`data/itinerary.js`) thay cho lịch suy ra từ `scenarios.js`.
5. Tùy chọn: kiểm tra deploy Vercel (`/budget/`, `home.html`).
