// LỚP DỮ LIỆU NGÂN SÁCH — Registry nguồn
// SINH TỰ ĐỘNG bởi tools/budget/build_budget_data.py — đừng sửa tay; sửa research/*.json hoặc rates.py rồi build lại.
window.budgetSources = [
 {
  "source_id": "SRC-ACC-01",
  "topic": "Giá lưu trú Fukui, đêm 2026-11-10→2026-11-11",
  "provider": "Trip.com (danh sách khách sạn, JPY, locale en-US)",
  "url": "https://www.trip.com/hotels/list?cityId=20752&checkin=2026-11-10&checkout=2026-11-11&crn=1&curr=JPY&locale=en-US&adult=2&listFilters=17~3*17*3",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 17:09 UTC",
  "validity_period": "Giá động, chỉ đúng tại thời điểm quan sát",
  "source_type": "booking_site",
  "confidence": "High",
  "affected_cost_items": [
   "accommodation"
  ],
  "notes": "Đọc bằng Edge headless (CDP). Sắp xếp \"Lowest price (incl. tax)\" = listFilters 17~3*17*3; lọc Hostels = 75~TAG_519/520/499; Homes & apts = 75~TAG_1585. URL ở đây là truy vấn đầu tiên của nhóm; các truy vấn khác cùng thành phố/ngày (adult=1..4, bộ lọc khác) ghi chính xác ở source_url của từng item. Trang hiển thị \"Total (incl. taxes & fees)\" ; nhiều thẻ ghi thêm \"Additional charges may apply\". Tổng giá ≈ giá trước thuế × 1,10 → chỉ gồm thuế tiêu thụ, thuế lưu trú địa phương nhiều khả năng thu riêng (DERIVED, chưa xác minh từng khách sạn)."
 },
 {
  "source_id": "SRC-ACC-02",
  "topic": "Giá lưu trú Fukui, đêm 2026-11-24→2026-11-25",
  "provider": "Trip.com (danh sách khách sạn, JPY, locale en-US)",
  "url": "https://www.trip.com/hotels/list?cityId=20752&checkin=2026-11-24&checkout=2026-11-25&crn=1&curr=JPY&locale=en-US&adult=1&listFilters=17~3*17*3",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 17:00 UTC",
  "validity_period": "Giá động, chỉ đúng tại thời điểm quan sát",
  "source_type": "booking_site",
  "confidence": "High",
  "affected_cost_items": [
   "accommodation"
  ],
  "notes": "Đọc bằng Edge headless (CDP). Sắp xếp \"Lowest price (incl. tax)\" = listFilters 17~3*17*3; lọc Hostels = 75~TAG_519/520/499; Homes & apts = 75~TAG_1585. URL ở đây là truy vấn đầu tiên của nhóm; các truy vấn khác cùng thành phố/ngày (adult=1..4, bộ lọc khác) ghi chính xác ở source_url của từng item. Trang hiển thị \"Total (incl. taxes & fees)\" ; nhiều thẻ ghi thêm \"Additional charges may apply\". Tổng giá ≈ giá trước thuế × 1,10 → chỉ gồm thuế tiêu thụ, thuế lưu trú địa phương nhiều khả năng thu riêng (DERIVED, chưa xác minh từng khách sạn)."
 },
 {
  "source_id": "SRC-ACC-03",
  "topic": "Giá lưu trú Fukui, đêm 2027-11-04→2027-11-05",
  "provider": "Trip.com (danh sách khách sạn, JPY, locale en-US)",
  "url": "https://www.trip.com/hotels/list?cityId=20752&checkin=2027-11-04&checkout=2027-11-05&crn=1&curr=JPY&locale=en-US&adult=1&listFilters=17~3*17*3",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 16:58 UTC",
  "validity_period": "Giá động, chỉ đúng tại thời điểm quan sát",
  "source_type": "booking_site",
  "confidence": "High",
  "affected_cost_items": [
   "accommodation"
  ],
  "notes": "Đọc bằng Edge headless (CDP). Sắp xếp \"Lowest price (incl. tax)\" = listFilters 17~3*17*3; lọc Hostels = 75~TAG_519/520/499; Homes & apts = 75~TAG_1585. URL ở đây là truy vấn đầu tiên của nhóm; các truy vấn khác cùng thành phố/ngày (adult=1..4, bộ lọc khác) ghi chính xác ở source_url của từng item. Trang hiển thị \"Total (incl. taxes & fees)\" ; nhiều thẻ ghi thêm \"Additional charges may apply\". Tổng giá ≈ giá trước thuế × 1,10 → chỉ gồm thuế tiêu thụ, thuế lưu trú địa phương nhiều khả năng thu riêng (DERIVED, chưa xác minh từng khách sạn)."
 },
 {
  "source_id": "SRC-ACC-04",
  "topic": "Giá lưu trú Fukui, đêm 2027-01-20→2027-01-21",
  "provider": "Trip.com (danh sách khách sạn, JPY, locale en-US)",
  "url": "https://www.trip.com/hotels/list?cityId=20752&checkin=2027-01-20&checkout=2027-01-21&crn=1&curr=JPY&locale=en-US&adult=2&listFilters=17~3*17*3",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 17:02 UTC",
  "validity_period": "Giá động, chỉ đúng tại thời điểm quan sát",
  "source_type": "booking_site",
  "confidence": "High",
  "affected_cost_items": [
   "accommodation"
  ],
  "notes": "Đọc bằng Edge headless (CDP). Sắp xếp \"Lowest price (incl. tax)\" = listFilters 17~3*17*3; lọc Hostels = 75~TAG_519/520/499; Homes & apts = 75~TAG_1585. URL ở đây là truy vấn đầu tiên của nhóm; các truy vấn khác cùng thành phố/ngày (adult=1..4, bộ lọc khác) ghi chính xác ở source_url của từng item. Trang hiển thị \"Total (incl. taxes & fees)\" ; nhiều thẻ ghi thêm \"Additional charges may apply\". Tổng giá ≈ giá trước thuế × 1,10 → chỉ gồm thuế tiêu thụ, thuế lưu trú địa phương nhiều khả năng thu riêng (DERIVED, chưa xác minh từng khách sạn)."
 },
 {
  "source_id": "SRC-ACC-05",
  "topic": "Giá lưu trú Kanazawa, đêm 2026-11-10→2026-11-11",
  "provider": "Trip.com (danh sách khách sạn, JPY, locale en-US)",
  "url": "https://www.trip.com/hotels/list?cityId=3663&checkin=2026-11-10&checkout=2026-11-11&crn=1&curr=JPY&locale=en-US&adult=1&listFilters=17~3*17*3,75~TAG_519*75*519,75~TAG_520*75*520,75~TAG_499*75*499",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 17:08 UTC",
  "validity_period": "Giá động, chỉ đúng tại thời điểm quan sát",
  "source_type": "booking_site",
  "confidence": "High",
  "affected_cost_items": [
   "accommodation"
  ],
  "notes": "Đọc bằng Edge headless (CDP). Sắp xếp \"Lowest price (incl. tax)\" = listFilters 17~3*17*3; lọc Hostels = 75~TAG_519/520/499; Homes & apts = 75~TAG_1585. URL ở đây là truy vấn đầu tiên của nhóm; các truy vấn khác cùng thành phố/ngày (adult=1..4, bộ lọc khác) ghi chính xác ở source_url của từng item. Trang hiển thị \"Total (incl. taxes & fees)\" ; nhiều thẻ ghi thêm \"Additional charges may apply\". Tổng giá ≈ giá trước thuế × 1,10 → chỉ gồm thuế tiêu thụ, thuế lưu trú địa phương nhiều khả năng thu riêng (DERIVED, chưa xác minh từng khách sạn)."
 },
 {
  "source_id": "SRC-ACC-06",
  "topic": "Giá lưu trú Kanazawa, đêm 2026-11-24→2026-11-25",
  "provider": "Trip.com (danh sách khách sạn, JPY, locale en-US)",
  "url": "https://www.trip.com/hotels/list?cityId=3663&checkin=2026-11-24&checkout=2026-11-25&crn=1&curr=JPY&locale=en-US&adult=1&listFilters=17~3*17*3,75~TAG_519*75*519,75~TAG_520*75*520,75~TAG_499*75*499",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 17:00 UTC",
  "validity_period": "Giá động, chỉ đúng tại thời điểm quan sát",
  "source_type": "booking_site",
  "confidence": "High",
  "affected_cost_items": [
   "accommodation"
  ],
  "notes": "Đọc bằng Edge headless (CDP). Sắp xếp \"Lowest price (incl. tax)\" = listFilters 17~3*17*3; lọc Hostels = 75~TAG_519/520/499; Homes & apts = 75~TAG_1585. URL ở đây là truy vấn đầu tiên của nhóm; các truy vấn khác cùng thành phố/ngày (adult=1..4, bộ lọc khác) ghi chính xác ở source_url của từng item. Trang hiển thị \"Total (incl. taxes & fees)\" ; nhiều thẻ ghi thêm \"Additional charges may apply\". Tổng giá ≈ giá trước thuế × 1,10 → chỉ gồm thuế tiêu thụ, thuế lưu trú địa phương nhiều khả năng thu riêng (DERIVED, chưa xác minh từng khách sạn)."
 },
 {
  "source_id": "SRC-ACC-07",
  "topic": "Giá lưu trú Kanazawa, đêm 2027-11-04→2027-11-05",
  "provider": "Trip.com (danh sách khách sạn, JPY, locale en-US)",
  "url": "https://www.trip.com/hotels/list?cityId=3663&checkin=2027-11-04&checkout=2027-11-05&crn=1&curr=JPY&locale=en-US&adult=1&listFilters=17~3*17*3",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 16:58 UTC",
  "validity_period": "Giá động, chỉ đúng tại thời điểm quan sát",
  "source_type": "booking_site",
  "confidence": "High",
  "affected_cost_items": [
   "accommodation"
  ],
  "notes": "Đọc bằng Edge headless (CDP). Sắp xếp \"Lowest price (incl. tax)\" = listFilters 17~3*17*3; lọc Hostels = 75~TAG_519/520/499; Homes & apts = 75~TAG_1585. URL ở đây là truy vấn đầu tiên của nhóm; các truy vấn khác cùng thành phố/ngày (adult=1..4, bộ lọc khác) ghi chính xác ở source_url của từng item. Trang hiển thị \"Total (incl. taxes & fees)\" ; nhiều thẻ ghi thêm \"Additional charges may apply\". Tổng giá ≈ giá trước thuế × 1,10 → chỉ gồm thuế tiêu thụ, thuế lưu trú địa phương nhiều khả năng thu riêng (DERIVED, chưa xác minh từng khách sạn)."
 },
 {
  "source_id": "SRC-ACC-08",
  "topic": "Giá lưu trú Kanazawa, đêm 2027-01-20→2027-01-21",
  "provider": "Trip.com (danh sách khách sạn, JPY, locale en-US)",
  "url": "https://www.trip.com/hotels/list?cityId=3663&checkin=2027-01-20&checkout=2027-01-21&crn=1&curr=JPY&locale=en-US&adult=1&listFilters=17~3*17*3,75~TAG_519*75*519,75~TAG_520*75*520,75~TAG_499*75*499",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 17:02 UTC",
  "validity_period": "Giá động, chỉ đúng tại thời điểm quan sát",
  "source_type": "booking_site",
  "confidence": "High",
  "affected_cost_items": [
   "accommodation"
  ],
  "notes": "Đọc bằng Edge headless (CDP). Sắp xếp \"Lowest price (incl. tax)\" = listFilters 17~3*17*3; lọc Hostels = 75~TAG_519/520/499; Homes & apts = 75~TAG_1585. URL ở đây là truy vấn đầu tiên của nhóm; các truy vấn khác cùng thành phố/ngày (adult=1..4, bộ lọc khác) ghi chính xác ở source_url của từng item. Trang hiển thị \"Total (incl. taxes & fees)\" ; nhiều thẻ ghi thêm \"Additional charges may apply\". Tổng giá ≈ giá trước thuế × 1,10 → chỉ gồm thuế tiêu thụ, thuế lưu trú địa phương nhiều khả năng thu riêng (DERIVED, chưa xác minh từng khách sạn)."
 },
 {
  "source_id": "SRC-ACC-09",
  "topic": "Giá lưu trú Kyoto, đêm 2026-11-10→2026-11-11",
  "provider": "Trip.com (danh sách khách sạn, JPY, locale en-US)",
  "url": "https://www.trip.com/hotels/list?cityId=734&checkin=2026-11-10&checkout=2026-11-11&crn=1&curr=JPY&locale=en-US&adult=1&listFilters=17~3*17*3,75~TAG_519*75*519,75~TAG_520*75*520,75~TAG_499*75*499",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 17:05 UTC",
  "validity_period": "Giá động, chỉ đúng tại thời điểm quan sát",
  "source_type": "booking_site",
  "confidence": "High",
  "affected_cost_items": [
   "accommodation"
  ],
  "notes": "Đọc bằng Edge headless (CDP). Sắp xếp \"Lowest price (incl. tax)\" = listFilters 17~3*17*3; lọc Hostels = 75~TAG_519/520/499; Homes & apts = 75~TAG_1585. URL ở đây là truy vấn đầu tiên của nhóm; các truy vấn khác cùng thành phố/ngày (adult=1..4, bộ lọc khác) ghi chính xác ở source_url của từng item. Trang hiển thị \"Total (incl. taxes & fees)\" ; nhiều thẻ ghi thêm \"Additional charges may apply\". Tổng giá ≈ giá trước thuế × 1,10 → chỉ gồm thuế tiêu thụ, thuế lưu trú địa phương nhiều khả năng thu riêng (DERIVED, chưa xác minh từng khách sạn)."
 },
 {
  "source_id": "SRC-ACC-10",
  "topic": "Giá lưu trú Kyoto, đêm 2026-11-24→2026-11-25",
  "provider": "Trip.com (danh sách khách sạn, JPY, locale en-US)",
  "url": "https://www.trip.com/hotels/list?cityId=734&checkin=2026-11-24&checkout=2026-11-25&crn=1&curr=JPY&locale=en-US&adult=1&listFilters=17~3*17*3,75~TAG_519*75*519,75~TAG_520*75*520,75~TAG_499*75*499",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 16:56 UTC",
  "validity_period": "Giá động, chỉ đúng tại thời điểm quan sát",
  "source_type": "booking_site",
  "confidence": "High",
  "affected_cost_items": [
   "accommodation"
  ],
  "notes": "Đọc bằng Edge headless (CDP). Sắp xếp \"Lowest price (incl. tax)\" = listFilters 17~3*17*3; lọc Hostels = 75~TAG_519/520/499; Homes & apts = 75~TAG_1585. URL ở đây là truy vấn đầu tiên của nhóm; các truy vấn khác cùng thành phố/ngày (adult=1..4, bộ lọc khác) ghi chính xác ở source_url của từng item. Trang hiển thị \"Total (incl. taxes & fees)\" ; nhiều thẻ ghi thêm \"Additional charges may apply\". Tổng giá ≈ giá trước thuế × 1,10 → chỉ gồm thuế tiêu thụ, thuế lưu trú địa phương nhiều khả năng thu riêng (DERIVED, chưa xác minh từng khách sạn)."
 },
 {
  "source_id": "SRC-ACC-11",
  "topic": "Giá lưu trú Kyoto, đêm 2027-11-04→2027-11-05",
  "provider": "Trip.com (danh sách khách sạn, JPY, locale en-US)",
  "url": "https://www.trip.com/hotels/list?cityId=734&checkin=2027-11-04&checkout=2027-11-05&crn=1&curr=JPY&locale=en-US&adult=1&listFilters=17~3*17*3",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 16:53 UTC",
  "validity_period": "Giá động, chỉ đúng tại thời điểm quan sát",
  "source_type": "booking_site",
  "confidence": "High",
  "affected_cost_items": [
   "accommodation"
  ],
  "notes": "Đọc bằng Edge headless (CDP). Sắp xếp \"Lowest price (incl. tax)\" = listFilters 17~3*17*3; lọc Hostels = 75~TAG_519/520/499; Homes & apts = 75~TAG_1585. URL ở đây là truy vấn đầu tiên của nhóm; các truy vấn khác cùng thành phố/ngày (adult=1..4, bộ lọc khác) ghi chính xác ở source_url của từng item. Trang hiển thị \"Total (incl. taxes & fees)\" ; nhiều thẻ ghi thêm \"Additional charges may apply\". Tổng giá ≈ giá trước thuế × 1,10 → chỉ gồm thuế tiêu thụ, thuế lưu trú địa phương nhiều khả năng thu riêng (DERIVED, chưa xác minh từng khách sạn)."
 },
 {
  "source_id": "SRC-ACC-12",
  "topic": "Giá lưu trú Kyoto, đêm 2027-01-20→2027-01-21",
  "provider": "Trip.com (danh sách khách sạn, JPY, locale en-US)",
  "url": "https://www.trip.com/hotels/list?cityId=734&checkin=2027-01-20&checkout=2027-01-21&crn=1&curr=JPY&locale=en-US&adult=1&listFilters=17~3*17*3,75~TAG_519*75*519,75~TAG_520*75*520,75~TAG_499*75*499",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 16:58 UTC",
  "validity_period": "Giá động, chỉ đúng tại thời điểm quan sát",
  "source_type": "booking_site",
  "confidence": "High",
  "affected_cost_items": [
   "accommodation"
  ],
  "notes": "Đọc bằng Edge headless (CDP). Sắp xếp \"Lowest price (incl. tax)\" = listFilters 17~3*17*3; lọc Hostels = 75~TAG_519/520/499; Homes & apts = 75~TAG_1585. URL ở đây là truy vấn đầu tiên của nhóm; các truy vấn khác cùng thành phố/ngày (adult=1..4, bộ lọc khác) ghi chính xác ở source_url của từng item. Trang hiển thị \"Total (incl. taxes & fees)\" ; nhiều thẻ ghi thêm \"Additional charges may apply\". Tổng giá ≈ giá trước thuế × 1,10 → chỉ gồm thuế tiêu thụ, thuế lưu trú địa phương nhiều khả năng thu riêng (DERIVED, chưa xác minh từng khách sạn)."
 },
 {
  "source_id": "SRC-ACC-13",
  "topic": "Giá lưu trú Kyoto, đêm 2027-11-06→2027-11-07",
  "provider": "Trip.com (danh sách khách sạn, JPY, locale en-US)",
  "url": "https://www.trip.com/hotels/list?cityId=734&checkin=2027-11-06&checkout=2027-11-07&crn=1&curr=JPY&locale=en-US&adult=2&listFilters=17~3*17*3",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 17:10 UTC",
  "validity_period": "Giá động, chỉ đúng tại thời điểm quan sát",
  "source_type": "booking_site",
  "confidence": "High",
  "affected_cost_items": [
   "accommodation"
  ],
  "notes": "Đọc bằng Edge headless (CDP). Sắp xếp \"Lowest price (incl. tax)\" = listFilters 17~3*17*3; lọc Hostels = 75~TAG_519/520/499; Homes & apts = 75~TAG_1585. URL ở đây là truy vấn đầu tiên của nhóm; các truy vấn khác cùng thành phố/ngày (adult=1..4, bộ lọc khác) ghi chính xác ở source_url của từng item. Trang hiển thị \"Total (incl. taxes & fees)\" ; nhiều thẻ ghi thêm \"Additional charges may apply\". Tổng giá ≈ giá trước thuế × 1,10 → chỉ gồm thuế tiêu thụ, thuế lưu trú địa phương nhiều khả năng thu riêng (DERIVED, chưa xác minh từng khách sạn)."
 },
 {
  "source_id": "SRC-ACC-14",
  "topic": "Giá lưu trú Osaka, đêm 2026-11-10→2026-11-11",
  "provider": "Trip.com (danh sách khách sạn, JPY, locale en-US)",
  "url": "https://www.trip.com/hotels/list?cityId=219&checkin=2026-11-10&checkout=2026-11-11&crn=1&curr=JPY&locale=en-US&adult=1&listFilters=17~3*17*3,75~TAG_519*75*519,75~TAG_520*75*520,75~TAG_499*75*499",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 17:07 UTC",
  "validity_period": "Giá động, chỉ đúng tại thời điểm quan sát",
  "source_type": "booking_site",
  "confidence": "High",
  "affected_cost_items": [
   "accommodation"
  ],
  "notes": "Đọc bằng Edge headless (CDP). Sắp xếp \"Lowest price (incl. tax)\" = listFilters 17~3*17*3; lọc Hostels = 75~TAG_519/520/499; Homes & apts = 75~TAG_1585. URL ở đây là truy vấn đầu tiên của nhóm; các truy vấn khác cùng thành phố/ngày (adult=1..4, bộ lọc khác) ghi chính xác ở source_url của từng item. Trang hiển thị \"Total (incl. taxes & fees)\" ; nhiều thẻ ghi thêm \"Additional charges may apply\". Tổng giá ≈ giá trước thuế × 1,10 → chỉ gồm thuế tiêu thụ, thuế lưu trú địa phương nhiều khả năng thu riêng (DERIVED, chưa xác minh từng khách sạn)."
 },
 {
  "source_id": "SRC-ACC-15",
  "topic": "Giá lưu trú Osaka, đêm 2026-11-24→2026-11-25",
  "provider": "Trip.com (danh sách khách sạn, JPY, locale en-US)",
  "url": "https://www.trip.com/hotels/list?cityId=219&checkin=2026-11-24&checkout=2026-11-25&crn=1&curr=JPY&locale=en-US&adult=1&listFilters=17~3*17*3,75~TAG_519*75*519,75~TAG_520*75*520,75~TAG_499*75*499",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 16:56 UTC",
  "validity_period": "Giá động, chỉ đúng tại thời điểm quan sát",
  "source_type": "booking_site",
  "confidence": "High",
  "affected_cost_items": [
   "accommodation"
  ],
  "notes": "Đọc bằng Edge headless (CDP). Sắp xếp \"Lowest price (incl. tax)\" = listFilters 17~3*17*3; lọc Hostels = 75~TAG_519/520/499; Homes & apts = 75~TAG_1585. URL ở đây là truy vấn đầu tiên của nhóm; các truy vấn khác cùng thành phố/ngày (adult=1..4, bộ lọc khác) ghi chính xác ở source_url của từng item. Trang hiển thị \"Total (incl. taxes & fees)\" ; nhiều thẻ ghi thêm \"Additional charges may apply\". Tổng giá ≈ giá trước thuế × 1,10 → chỉ gồm thuế tiêu thụ, thuế lưu trú địa phương nhiều khả năng thu riêng (DERIVED, chưa xác minh từng khách sạn)."
 },
 {
  "source_id": "SRC-ACC-16",
  "topic": "Giá lưu trú Osaka, đêm 2027-11-04→2027-11-05",
  "provider": "Trip.com (danh sách khách sạn, JPY, locale en-US)",
  "url": "https://www.trip.com/hotels/list?cityId=219&checkin=2027-11-04&checkout=2027-11-05&crn=1&curr=JPY&locale=en-US&adult=1&listFilters=17~3*17*3,75~TAG_519*75*519,75~TAG_520*75*520,75~TAG_499*75*499",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 16:53 UTC",
  "validity_period": "Giá động, chỉ đúng tại thời điểm quan sát",
  "source_type": "booking_site",
  "confidence": "High",
  "affected_cost_items": [
   "accommodation"
  ],
  "notes": "Đọc bằng Edge headless (CDP). Sắp xếp \"Lowest price (incl. tax)\" = listFilters 17~3*17*3; lọc Hostels = 75~TAG_519/520/499; Homes & apts = 75~TAG_1585. URL ở đây là truy vấn đầu tiên của nhóm; các truy vấn khác cùng thành phố/ngày (adult=1..4, bộ lọc khác) ghi chính xác ở source_url của từng item. Trang hiển thị \"Total (incl. taxes & fees)\" ; nhiều thẻ ghi thêm \"Additional charges may apply\". Tổng giá ≈ giá trước thuế × 1,10 → chỉ gồm thuế tiêu thụ, thuế lưu trú địa phương nhiều khả năng thu riêng (DERIVED, chưa xác minh từng khách sạn)."
 },
 {
  "source_id": "SRC-ACC-17",
  "topic": "Giá lưu trú Osaka, đêm 2027-01-20→2027-01-21",
  "provider": "Trip.com (danh sách khách sạn, JPY, locale en-US)",
  "url": "https://www.trip.com/hotels/list?cityId=219&checkin=2027-01-20&checkout=2027-01-21&crn=1&curr=JPY&locale=en-US&adult=1&listFilters=17~3*17*3,75~TAG_519*75*519,75~TAG_520*75*520,75~TAG_499*75*499",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 16:58 UTC",
  "validity_period": "Giá động, chỉ đúng tại thời điểm quan sát",
  "source_type": "booking_site",
  "confidence": "High",
  "affected_cost_items": [
   "accommodation"
  ],
  "notes": "Đọc bằng Edge headless (CDP). Sắp xếp \"Lowest price (incl. tax)\" = listFilters 17~3*17*3; lọc Hostels = 75~TAG_519/520/499; Homes & apts = 75~TAG_1585. URL ở đây là truy vấn đầu tiên của nhóm; các truy vấn khác cùng thành phố/ngày (adult=1..4, bộ lọc khác) ghi chính xác ở source_url của từng item. Trang hiển thị \"Total (incl. taxes & fees)\" ; nhiều thẻ ghi thêm \"Additional charges may apply\". Tổng giá ≈ giá trước thuế × 1,10 → chỉ gồm thuế tiêu thụ, thuế lưu trú địa phương nhiều khả năng thu riêng (DERIVED, chưa xác minh từng khách sạn)."
 },
 {
  "source_id": "SRC-ACC-18",
  "topic": "Giá giường dorm/phòng riêng hostel Kanazawa, đêm 2026-11-24→2026-11-25",
  "provider": "Hostelworld (VND)",
  "url": "https://www.hostelworld.com/pwa/s?q=Kanazawa,%20Japan&country=Japan&city=Kanazawa&type=city&id=4284&from=2026-11-24&to=2026-11-25&guests=1&page=1",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 17:03 UTC",
  "validity_period": "Giá động tại thời điểm quan sát",
  "source_type": "booking_site",
  "confidence": "Medium",
  "affected_cost_items": [
   "accommodation"
  ],
  "notes": "Trang kết quả hiển thị giá \"Dorms From\"/\"Privates From\" bằng VND (tiền tệ mặc định), không ghi rõ đã gồm thuế hay chưa; không rõ loại phòng cụ thể."
 },
 {
  "source_id": "SRC-ACC-19",
  "topic": "Giá giường dorm/phòng riêng hostel Kanazawa, đêm 2027-01-20→2027-01-21",
  "provider": "Hostelworld (VND)",
  "url": "https://www.hostelworld.com/pwa/s?q=Kanazawa,%20Japan&country=Japan&city=Kanazawa&type=city&id=4284&from=2027-01-20&to=2027-01-21&guests=1&page=1",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 17:03 UTC",
  "validity_period": "Giá động tại thời điểm quan sát",
  "source_type": "booking_site",
  "confidence": "Medium",
  "affected_cost_items": [
   "accommodation"
  ],
  "notes": "Trang kết quả hiển thị giá \"Dorms From\"/\"Privates From\" bằng VND (tiền tệ mặc định), không ghi rõ đã gồm thuế hay chưa; không rõ loại phòng cụ thể."
 },
 {
  "source_id": "SRC-ACC-20",
  "topic": "Giá giường dorm/phòng riêng hostel Kyoto, đêm 2027-11-04→2027-11-05",
  "provider": "Hostelworld (VND)",
  "url": "https://www.hostelworld.com/pwa/s?q=Kyoto,%20Japan&country=Japan&city=Kyoto&type=city&id=1478&from=2027-11-04&to=2027-11-05&guests=1&page=1",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 17:01 UTC",
  "validity_period": "Giá động tại thời điểm quan sát",
  "source_type": "booking_site",
  "confidence": "Medium",
  "affected_cost_items": [
   "accommodation"
  ],
  "notes": "Trang kết quả hiển thị giá \"Dorms From\"/\"Privates From\" bằng VND (tiền tệ mặc định), không ghi rõ đã gồm thuế hay chưa; không rõ loại phòng cụ thể."
 },
 {
  "source_id": "SRC-ACC-21",
  "topic": "Giá giường dorm/phòng riêng hostel Kyoto, đêm 2027-01-20→2027-01-21",
  "provider": "Hostelworld (VND)",
  "url": "https://www.hostelworld.com/pwa/s?q=Kyoto,%20Japan&country=Japan&city=Kyoto&type=city&id=1478&from=2027-01-20&to=2027-01-21&guests=1&page=1",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 17:01 UTC",
  "validity_period": "Giá động tại thời điểm quan sát",
  "source_type": "booking_site",
  "confidence": "Medium",
  "affected_cost_items": [
   "accommodation"
  ],
  "notes": "Trang kết quả hiển thị giá \"Dorms From\"/\"Privates From\" bằng VND (tiền tệ mặc định), không ghi rõ đã gồm thuế hay chưa; không rõ loại phòng cụ thể."
 },
 {
  "source_id": "SRC-ACC-22",
  "topic": "Giá giường dorm/phòng riêng hostel Nara, đêm 2026-11-24→2026-11-25",
  "provider": "Hostelworld (VND)",
  "url": "https://www.hostelworld.com/pwa/s?q=Nara,%20Japan&country=Japan&city=Nara&type=city&id=4313&from=2026-11-24&to=2026-11-25&guests=1&page=1",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 17:03 UTC",
  "validity_period": "Giá động tại thời điểm quan sát",
  "source_type": "booking_site",
  "confidence": "Medium",
  "affected_cost_items": [
   "accommodation"
  ],
  "notes": "Trang kết quả hiển thị giá \"Dorms From\"/\"Privates From\" bằng VND (tiền tệ mặc định), không ghi rõ đã gồm thuế hay chưa; không rõ loại phòng cụ thể."
 },
 {
  "source_id": "SRC-ACC-23",
  "topic": "Giá giường dorm/phòng riêng hostel Nara, đêm 2027-01-20→2027-01-21",
  "provider": "Hostelworld (VND)",
  "url": "https://www.hostelworld.com/pwa/s?q=Nara,%20Japan&country=Japan&city=Nara&type=city&id=4313&from=2027-01-20&to=2027-01-21&guests=1&page=1",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 17:04 UTC",
  "validity_period": "Giá động tại thời điểm quan sát",
  "source_type": "booking_site",
  "confidence": "Medium",
  "affected_cost_items": [
   "accommodation"
  ],
  "notes": "Trang kết quả hiển thị giá \"Dorms From\"/\"Privates From\" bằng VND (tiền tệ mặc định), không ghi rõ đã gồm thuế hay chưa; không rõ loại phòng cụ thể."
 },
 {
  "source_id": "SRC-ACC-24",
  "topic": "Giá giường dorm/phòng riêng hostel Osaka, đêm 2026-11-24→2026-11-25",
  "provider": "Hostelworld (VND)",
  "url": "https://www.hostelworld.com/pwa/s?q=Osaka,%20Japan&country=Japan&city=Osaka&type=city&id=1420&from=2026-11-24&to=2026-11-25&guests=1&page=1",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 17:02 UTC",
  "validity_period": "Giá động tại thời điểm quan sát",
  "source_type": "booking_site",
  "confidence": "Medium",
  "affected_cost_items": [
   "accommodation"
  ],
  "notes": "Trang kết quả hiển thị giá \"Dorms From\"/\"Privates From\" bằng VND (tiền tệ mặc định), không ghi rõ đã gồm thuế hay chưa; không rõ loại phòng cụ thể."
 },
 {
  "source_id": "SRC-ACC-25",
  "topic": "Giá giường dorm/phòng riêng hostel Osaka, đêm 2027-11-04→2027-11-05",
  "provider": "Hostelworld (VND)",
  "url": "https://www.hostelworld.com/pwa/s?q=Osaka,%20Japan&country=Japan&city=Osaka&type=city&id=1420&from=2027-11-04&to=2027-11-05&guests=1&page=1",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 17:01 UTC",
  "validity_period": "Giá động tại thời điểm quan sát",
  "source_type": "booking_site",
  "confidence": "Medium",
  "affected_cost_items": [
   "accommodation"
  ],
  "notes": "Trang kết quả hiển thị giá \"Dorms From\"/\"Privates From\" bằng VND (tiền tệ mặc định), không ghi rõ đã gồm thuế hay chưa; không rõ loại phòng cụ thể."
 },
 {
  "source_id": "SRC-ACC-26",
  "topic": "Giá giường dorm/phòng riêng hostel Osaka, đêm 2027-01-20→2027-01-21",
  "provider": "Hostelworld (VND)",
  "url": "https://www.hostelworld.com/pwa/s?q=Osaka,%20Japan&country=Japan&city=Osaka&type=city&id=1420&from=2027-01-20&to=2027-01-21&guests=1&page=1",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 17:02 UTC",
  "validity_period": "Giá động tại thời điểm quan sát",
  "source_type": "booking_site",
  "confidence": "Medium",
  "affected_cost_items": [
   "accommodation"
  ],
  "notes": "Trang kết quả hiển thị giá \"Dorms From\"/\"Privates From\" bằng VND (tiền tệ mặc định), không ghi rõ đã gồm thuế hay chưa; không rõ loại phòng cụ thể."
 },
 {
  "source_id": "SRC-ACC-27",
  "topic": "Giá giường dorm/phòng riêng hostel Kyoto, đêm 2026-11-24→2026-11-25",
  "provider": "Hostelworld (VND)",
  "url": "https://www.hostelworld.com/pwa/s?q=Kyoto,%20Japan&country=Japan&city=Kyoto&type=city&id=1478&from=2026-11-24&to=2026-11-25&guests=1&page=1",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 16:59 UTC",
  "validity_period": "Giá động tại thời điểm quan sát",
  "source_type": "booking_site",
  "confidence": "Medium",
  "affected_cost_items": [
   "accommodation"
  ],
  "notes": "Trang kết quả hiển thị giá \"Dorms From\"/\"Privates From\" bằng VND (tiền tệ mặc định), không ghi rõ đã gồm thuế hay chưa; không rõ loại phòng cụ thể."
 },
 {
  "source_id": "SRC-ACC-28",
  "topic": "Thuế lưu trú (宿泊税) Thành phố Kyoto – biểu thuế sau sửa đổi",
  "provider": "Kyoto City (京都市) – trang chính thức",
  "url": "https://www.city.kyoto.lg.jp/gyozai/page/0000236942.html",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 17:00 UTC",
  "validity_period": "Áp dụng cho lượt lưu trú từ 2026-03-01 trở đi",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "accommodation_tax"
  ],
  "notes": "Trang chính thức (ngày trên trang 2026-03-27). Cơ sở tính = giá phòng \"素泊まり\" (phòng + phí dịch vụ) mỗi người mỗi đêm, KHÔNG gồm tiền ăn và thuế tiêu thụ."
 },
 {
  "source_id": "SRC-ACC-29",
  "topic": "Thuế lưu trú (宿泊税) Tỉnh Osaka – biểu thuế sửa đổi",
  "provider": "Osaka Prefecture (大阪府) – trang chính thức",
  "url": "https://www.pref.osaka.lg.jp/o050040/zei/alacarte/shukuhakuzei-kaisei.html",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 16:52 UTC",
  "validity_period": "Áp dụng cho lượt lưu trú từ 2025-09-01",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "accommodation_tax"
  ],
  "notes": "Áp dụng toàn tỉnh Osaka (gồm Osaka City). Học sinh đi tham quan theo trường được miễn."
 },
 {
  "source_id": "SRC-ACC-30",
  "topic": "Thuế lưu trú (宿泊税) Thành phố Kanazawa",
  "provider": "Kanazawa City (金沢市 市民税課)",
  "url": "https://www4.city.kanazawa.lg.jp/soshikikarasagasu/shiminzeika/gyomuannai/1/4/28700.html",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 17:05 UTC",
  "validity_period": "Thuế từ 04/2019; ngưỡng miễn 5.000 yên áp dụng từ 2024-10-01",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "accommodation_tax"
  ],
  "notes": "Trang cũ .../zei/shukuhakuzei/15370.html báo đã chuyển URL (04/2025). Trang mới không nêu kế hoạch sửa đổi 2026/2027."
 },
 {
  "source_id": "SRC-ACC-31",
  "topic": "Thuế tiêu thụ Nhật Bản – thuế suất",
  "provider": "National Tax Agency (国税庁) – タックスアンサー No.6303",
  "url": "https://www.nta.go.jp/taxes/shiraberu/taxanswer/shohi/6303.htm",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 17:12 UTC",
  "validity_period": "Hiện hành",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "accommodation"
  ],
  "notes": "Thuế suất tiêu chuẩn 10% (7,8% quốc gia + 2,2% địa phương); thuế suất giảm 8% chỉ cho thực phẩm/đồ uống (không gồm rượu, ăn tại chỗ) và báo – lưu trú chịu 10%."
 },
 {
  "source_id": "SRC-ACC-32",
  "topic": "Kiểm tra thuế lưu trú Fukui / Ishikawa (cấp tỉnh) / Nara / Kyoto Prefecture",
  "provider": "WebSearch (tiếng Nhật) + tổng hợp bên thứ ba (honichi.com 2026-06-01)",
  "url": "https://honichi.com/news/2026/06/01/accommodation-tax2026/",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 17:10 UTC",
  "validity_period": "Thông tin đến ~05/2026",
  "source_type": "third_party",
  "confidence": "Low",
  "affected_cost_items": [
   "accommodation_tax"
  ],
  "notes": "Không tìm thấy bất kỳ nguồn chính thức nào về thuế lưu trú của Tỉnh Fukui, Thành phố Fukui, Tỉnh Ishikawa (cấp tỉnh), Nara (tỉnh/thành phố) hay Tỉnh Kyoto. Nara City từng hoãn kế hoạch (2020). Đây là kết quả \"không tìm thấy\", không phải xác nhận chính thức \"không có thuế\"."
 },
 {
  "source_id": "SRC-ACC-33",
  "topic": "Traveloka – tìm khách sạn",
  "provider": "Traveloka",
  "url": "https://www.traveloka.com/en-vn/hotel",
  "access_status": "Blocked",
  "verified_at": "2026-11-04 16:58 UTC",
  "validity_period": null,
  "source_type": "booking_site",
  "confidence": "Low",
  "affected_cost_items": [
   "accommodation"
  ],
  "notes": "HTTP 403 + trang CAPTCHA (geo.captcha-delivery.com / DataDome). Không vượt chặn."
 },
 {
  "source_id": "SRC-ACC-34",
  "topic": "Booking.com – tìm khách sạn",
  "provider": "Booking.com",
  "url": "https://www.booking.com/searchresults.html?ss=Kyoto&checkin=2026-11-24&checkout=2026-11-25&group_adults=2&no_rooms=1&group_children=0&selected_currency=JPY&lang=en-us&order=price",
  "access_status": "Blocked",
  "verified_at": "2026-11-04 16:40 UTC",
  "validity_period": null,
  "source_type": "booking_site",
  "confidence": "Low",
  "affected_cost_items": [
   "accommodation"
  ],
  "notes": "Trình duyệt headless: trang tải nhưng bỏ qua ngày (hiển thị 4–5/11) và \"0 properties are available\" cho cả 2026 và 2027 – coi là chặn mềm với bot. WebFetch trả về trang rỗng. Không vượt chặn."
 },
 {
  "source_id": "SRC-ACC-35",
  "topic": "Agoda – tìm khách sạn Kyoto",
  "provider": "Agoda",
  "url": "https://www.agoda.com/search?city=1784&checkIn=2026-11-24&los=1&rooms=1&adults=2&children=0&currency=JPY&sort=priceLowToHigh",
  "access_status": "JS-only",
  "verified_at": "2026-11-04 17:08 UTC",
  "validity_period": null,
  "source_type": "booking_site",
  "confidence": "Low",
  "affected_cost_items": [
   "accommodation"
  ],
  "notes": "HTTP 200, thanh lọc hiển thị nhưng không có thẻ khách sạn/giá sau 12 giây – không lấy được báo giá."
 },
 {
  "source_id": "SRC-ACC27-KNZ-01",
  "topic": "Kanazawa – phòng đơn 1 người (business hotel/hotel), 4 đêm mẫu 2027",
  "provider": "Trip.com",
  "url": "https://www.trip.com/hotels/list?cityId=3663&checkin={in}&checkout={out}&crn=1&curr=JPY&locale=en-US&adult=1&listFilters=17~3*17*3[,15~Range*15*min~max]",
  "access_status": "OK",
  "verified_at": "2026-11-04T23:54:28.124Z",
  "validity_period": "Giá động; chỉ đúng tại thời điểm tra cứu (2026-11-05) cho đêm lưu trú tương ứng năm 2027",
  "source_type": "booking_site",
  "confidence": "high",
  "affected_cost_items": [
   "ACC27-KNZ-SINGLE-20271028-01",
   "ACC27-KNZ-SINGLE-20271028-02",
   "ACC27-KNZ-SINGLE-20271028-03",
   "ACC27-KNZ-SINGLE-20271028-04",
   "ACC27-KNZ-SINGLE-20271028-05",
   "ACC27-KNZ-SINGLE-20271028-06",
   "ACC27-KNZ-SINGLE-20271028-07",
   "ACC27-KNZ-SINGLE-20271030-01",
   "ACC27-KNZ-SINGLE-20271030-02",
   "ACC27-KNZ-SINGLE-20271030-03",
   "ACC27-KNZ-SINGLE-20271030-04",
   "ACC27-KNZ-SINGLE-20271030-05",
   "ACC27-KNZ-SINGLE-20271030-06",
   "ACC27-KNZ-SINGLE-20271030-07",
   "ACC27-KNZ-SINGLE-20271111-01",
   "ACC27-KNZ-SINGLE-20271111-02",
   "ACC27-KNZ-SINGLE-20271113-01",
   "ACC27-KNZ-SINGLE-20271113-02"
  ],
  "notes": "Trip.com danh sách sắp xếp \"Lowest price (incl. tax)\", 1 người lớn, 1 phòng; thêm các trang lọc khoảng giá 0–9k/9–14k/14–28k JPY để lấy mức giá trung bình. Mỗi trang chỉ hiển thị tối đa 10 thẻ."
 },
 {
  "source_id": "SRC-ACC27-KNZ-02",
  "topic": "Kanazawa – phòng twin/double 2 người",
  "provider": "Trip.com",
  "url": "https://www.trip.com/hotels/list?cityId=3663&checkin={in}&checkout={out}&crn=1&curr=JPY&locale=en-US&adult=2&listFilters=17~3*17*3[,15~Range*15*min~max]",
  "access_status": "OK",
  "verified_at": "2026-11-04T23:55:35.013Z",
  "validity_period": "Giá động; chỉ đúng tại thời điểm tra cứu (2026-11-05) cho đêm lưu trú tương ứng năm 2027",
  "source_type": "booking_site",
  "confidence": "high",
  "affected_cost_items": [
   "ACC27-KNZ-TWIN-20271028-01",
   "ACC27-KNZ-TWIN-20271028-02",
   "ACC27-KNZ-TWIN-20271028-03",
   "ACC27-KNZ-TWIN-20271028-04",
   "ACC27-KNZ-TWIN-20271028-05",
   "ACC27-KNZ-TWIN-20271028-06",
   "ACC27-KNZ-TWIN-20271028-07",
   "ACC27-KNZ-TWIN-20271030-01",
   "ACC27-KNZ-TWIN-20271030-02",
   "ACC27-KNZ-TWIN-20271030-03",
   "ACC27-KNZ-TWIN-20271030-04",
   "ACC27-KNZ-TWIN-20271030-05",
   "ACC27-KNZ-TWIN-20271030-06",
   "ACC27-KNZ-TWIN-20271030-07",
   "ACC27-KNZ-TWIN-20271111-01",
   "ACC27-KNZ-TWIN-20271111-02",
   "ACC27-KNZ-TWIN-20271111-03",
   "ACC27-KNZ-TWIN-20271113-01",
   "ACC27-KNZ-TWIN-20271113-02"
  ],
  "notes": "Như trên, 2 người lớn; lọc 9–14k/14–19k/19–45k JPY."
 },
 {
  "source_id": "SRC-ACC27-KNZ-03",
  "topic": "Kanazawa – phòng 3 người (1 phòng)",
  "provider": "Trip.com",
  "url": "https://www.trip.com/hotels/list?cityId=3663&checkin={in}&checkout={out}&crn=1&curr=JPY&locale=en-US&adult=3&listFilters=17~3*17*3[,15~Range*15*min~max]",
  "access_status": "OK",
  "verified_at": "2026-11-05T00:00:17.959Z",
  "validity_period": "Giá động; chỉ đúng tại thời điểm tra cứu (2026-11-05) cho đêm lưu trú tương ứng năm 2027",
  "source_type": "booking_site",
  "confidence": "high",
  "affected_cost_items": [
   "ACC27-KNZ-TRIPLE-20271028-01",
   "ACC27-KNZ-TRIPLE-20271028-02",
   "ACC27-KNZ-TRIPLE-20271028-03",
   "ACC27-KNZ-TRIPLE-20271028-04",
   "ACC27-KNZ-TRIPLE-20271028-05",
   "ACC27-KNZ-TRIPLE-20271030-01",
   "ACC27-KNZ-TRIPLE-20271030-02",
   "ACC27-KNZ-TRIPLE-20271030-03",
   "ACC27-KNZ-TRIPLE-20271030-04",
   "ACC27-KNZ-TRIPLE-20271111-01",
   "ACC27-KNZ-TRIPLE-20271111-02",
   "ACC27-KNZ-TRIPLE-20271113-01"
  ],
  "notes": "3 người lớn/1 phòng; Trip.com hay tự tách thành 2–3 phòng (thẻ \"2 rooms × 1 night\") — các thẻ đó bị loại, chỉ giữ phòng đơn lẻ có ≥3 giường."
 },
 {
  "source_id": "SRC-ACC27-KNZ-04",
  "topic": "Kanazawa – nhà/căn hộ nguyên căn cho 4 người (Trip.com)",
  "provider": "Trip.com",
  "url": "https://www.trip.com/hotels/list?cityId=3663&checkin={in}&checkout={out}&crn=1&curr=JPY&locale=en-US&adult=4&listFilters=17~3*17*3[,15~Range*15*min~max] (+ lọc Homes & apts 75~TAG_*, khoảng giá 19k–999k)",
  "access_status": "OK",
  "verified_at": "2026-11-05T00:05:03.442Z",
  "validity_period": "Giá động; chỉ đúng tại thời điểm tra cứu (2026-11-05) cho đêm lưu trú tương ứng năm 2027",
  "source_type": "booking_site",
  "confidence": "medium",
  "affected_cost_items": [
   "ACC27-KNZ-APT-20271028-07",
   "ACC27-KNZ-APT-20271028-09",
   "ACC27-KNZ-APT1R-20271028-01",
   "ACC27-KNZ-APT-20271030-07",
   "ACC27-KNZ-APT-20271030-09",
   "ACC27-KNZ-APT1R-20271030-01",
   "ACC27-KNZ-APT1R-20271030-02",
   "ACC27-KNZ-APT1R-20271111-01",
   "ACC27-KNZ-APT1R-20271113-01"
  ],
  "notes": "Rất ít căn nhiều phòng ngủ có giá năm 2027 trên Trip.com; bộ lọc \"2 bedrooms\" (66~2) chỉ trả về khách sạn đã hết phòng. Số phòng ngủ đọc từ thẻ (\"Entire unit 3 bedrooms 8 beds\") và trang chi tiết (SAKON UKON)."
 },
 {
  "source_id": "SRC-ACC27-KNZ-05",
  "topic": "Kanazawa – nhà nguyên căn ≥2 phòng ngủ cho 4 người (Airbnb)",
  "provider": "Airbnb",
  "url": "https://www.airbnb.com/s/Kanazawa--Ishikawa--Japan/homes?checkin={in}&checkout={out}&adults=4&min_bedrooms=2&room_types[]=Entire%20home%2Fapt&currency=JPY&locale=en",
  "access_status": "OK",
  "verified_at": "2026-11-05T00:06:07.395Z",
  "validity_period": "Giá động; chỉ đúng tại thời điểm tra cứu (2026-11-05) cho đêm lưu trú tương ứng năm 2027",
  "source_type": "booking_site",
  "confidence": "medium",
  "affected_cost_items": [
   "ACC27-KNZ-APT-20271028-01",
   "ACC27-KNZ-APT-20271028-02",
   "ACC27-KNZ-APT-20271028-03",
   "ACC27-KNZ-APT-20271028-04",
   "ACC27-KNZ-APT-20271028-05",
   "ACC27-KNZ-APT-20271028-06",
   "ACC27-KNZ-APT-20271028-08",
   "ACC27-KNZ-APT-20271030-01",
   "ACC27-KNZ-APT-20271030-02",
   "ACC27-KNZ-APT-20271030-03",
   "ACC27-KNZ-APT-20271030-04",
   "ACC27-KNZ-APT-20271030-05",
   "ACC27-KNZ-APT-20271030-06",
   "ACC27-KNZ-APT-20271030-08",
   "ACC27-KNZ-APT-20271111-01",
   "ACC27-KNZ-APT-20271111-02",
   "ACC27-KNZ-APT-20271111-03",
   "ACC27-KNZ-APT-20271111-04",
   "ACC27-KNZ-APT-20271111-05",
   "ACC27-KNZ-APT-20271111-06",
   "ACC27-KNZ-APT-20271113-01",
   "ACC27-KNZ-APT-20271113-02",
   "ACC27-KNZ-APT-20271113-03",
   "ACC27-KNZ-APT-20271113-04",
   "ACC27-KNZ-APT-20271113-05",
   "ACC27-KNZ-APT-20271113-06"
  ],
  "notes": "Airbnb (không đăng nhập), chế độ \"Prices include all fees\". 50 kết quả cho cuối tháng 10, 22 kết quả cho giữa tháng 11. Số phòng ngủ xác minh trên từng trang listing. Đã loại listing ở Hakusan / vùng nông thôn và listing chỉ có 2 giường."
 },
 {
  "source_id": "SRC-ACC27-KYO-01",
  "topic": "Giá phòng khách sạn Kyoto – khu Kyoto Station (C1/C2/C3)",
  "provider": "Trip.com",
  "url": "https://www.trip.com/hotels/list?cityId=734&checkin=<in>&checkout=<out>&crn=1&adult=<1|2|3>&curr=JPY&locale=en-US&listFilters=29~1*29*1~<n>*2,17~3*17*3,50~8~2858*8*2858~34.98588~135.76026~1,75~TAG_495*75*495,75~TAG_505*75*505,75~TAG_500*75*500,75~TAG_497*75*497[,77~445*77*445],80~0~1*80*0",
  "access_status": "OK",
  "verified_at": "2026-11-05T00:05:50.993Z",
  "validity_period": "Giá động, chỉ đúng tại thời điểm truy cập; ngày lưu trú 2027 (đặt trước ~12 tháng)",
  "source_type": "booking_site",
  "confidence": "high",
  "affected_cost_items": [
   "ACC27-KYO-SINGLE-20271028-03",
   "ACC27-KYO-SINGLE-20271028-05",
   "ACC27-KYO-SINGLE-20271028-06",
   "ACC27-KYO-SINGLE-20271028-08",
   "ACC27-KYO-SINGLE-20271028-09",
   "ACC27-KYO-SINGLE-20271028-12",
   "ACC27-KYO-SINGLE-20271028-13",
   "ACC27-KYO-SINGLE-20271028-14",
   "ACC27-KYO-SINGLE-20271028-18",
   "ACC27-KYO-SINGLE-20271028-19",
   "ACC27-KYO-SINGLE-20271030-03",
   "ACC27-KYO-SINGLE-20271030-04",
   "ACC27-KYO-SINGLE-20271030-07",
   "ACC27-KYO-SINGLE-20271030-08",
   "ACC27-KYO-SINGLE-20271030-09",
   "ACC27-KYO-SINGLE-20271030-12",
   "ACC27-KYO-SINGLE-20271030-13",
   "ACC27-KYO-SINGLE-20271030-15",
   "ACC27-KYO-SINGLE-20271030-16",
   "ACC27-KYO-SINGLE-20271030-18",
   "ACC27-KYO-SINGLE-20271111-01",
   "ACC27-KYO-SINGLE-20271111-03",
   "ACC27-KYO-SINGLE-20271111-05",
   "ACC27-KYO-SINGLE-20271111-06",
   "ACC27-KYO-SINGLE-20271113-01",
   "ACC27-KYO-SINGLE-20271113-04",
   "ACC27-KYO-SINGLE-20271113-05",
   "ACC27-KYO-SINGLE-20271113-06",
   "ACC27-KYO-TWIN_DOUBLE-20271028-02",
   "ACC27-KYO-TWIN_DOUBLE-20271028-04",
   "ACC27-KYO-TWIN_DOUBLE-20271028-05",
   "ACC27-KYO-TWIN_DOUBLE-20271028-06",
   "ACC27-KYO-TWIN_DOUBLE-20271028-09",
   "ACC27-KYO-TWIN_DOUBLE-20271028-11",
   "ACC27-KYO-TWIN_DOUBLE-20271028-12",
   "ACC27-KYO-TWIN_DOUBLE-20271028-17",
   "ACC27-KYO-TWIN_DOUBLE-20271028-18",
   "ACC27-KYO-TWIN_DOUBLE-20271028-19",
   "ACC27-KYO-TWIN_DOUBLE-20271030-04",
   "ACC27-KYO-TWIN_DOUBLE-20271030-05",
   "ACC27-KYO-TWIN_DOUBLE-20271030-08",
   "ACC27-KYO-TWIN_DOUBLE-20271030-09",
   "ACC27-KYO-TWIN_DOUBLE-20271030-10",
   "ACC27-KYO-TWIN_DOUBLE-20271030-14",
   "ACC27-KYO-TWIN_DOUBLE-20271030-16",
   "ACC27-KYO-TWIN_DOUBLE-20271030-17",
   "ACC27-KYO-TWIN_DOUBLE-20271111-01",
   "ACC27-KYO-TWIN_DOUBLE-20271111-04",
   "ACC27-KYO-TWIN_DOUBLE-20271111-05",
   "ACC27-KYO-TWIN_DOUBLE-20271111-07",
   "ACC27-KYO-TWIN_DOUBLE-20271113-02",
   "ACC27-KYO-TWIN_DOUBLE-20271113-04",
   "ACC27-KYO-TWIN_DOUBLE-20271113-07",
   "ACC27-KYO-TWIN_DOUBLE-20271113-08",
   "ACC27-KYO-TRIPLE-20271028-02",
   "ACC27-KYO-TRIPLE-20271028-04",
   "ACC27-KYO-TRIPLE-20271030-02",
   "ACC27-KYO-TRIPLE-20271111-01",
   "ACC27-KYO-TRIPLE-20271111-02",
   "ACC27-KYO-TRIPLE-20271113-01",
   "ACC27-KYO-TRIPLE-20271113-04",
   "ACC27-KYO-TRIPLE-20271113-06"
  ],
  "notes": "Lọc: vị trí \"Kyoto Station and surrounding areas\", loại hình Hotels, \"Private toilet\" (C1/C2), sắp xếp giá thấp nhất (incl. tax). Thẻ hiển thị \"Total (incl. taxes & fees)\". Không đăng nhập. Trang chỉ hiển thị tối đa ~10 thẻ có giá; giữa tháng 11 chỉ còn 4–6 thẻ có giá."
 },
 {
  "source_id": "SRC-ACC27-KYO-02",
  "topic": "Giá phòng khách sạn Kyoto – khu Kawaramachi/Shijo/Sanjo (C1/C2/C3)",
  "provider": "Trip.com",
  "url": "https://www.trip.com/hotels/list?cityId=734&...&listFilters=...,50~8~44319179*8*44319179~35.003773~135.768708~1,...",
  "access_status": "OK",
  "verified_at": "2026-11-05T00:06:30.234Z",
  "validity_period": "Giá động; ngày lưu trú 2027",
  "source_type": "booking_site",
  "confidence": "high",
  "affected_cost_items": [
   "ACC27-KYO-SINGLE-20271028-01",
   "ACC27-KYO-SINGLE-20271028-02",
   "ACC27-KYO-SINGLE-20271028-04",
   "ACC27-KYO-SINGLE-20271028-07",
   "ACC27-KYO-SINGLE-20271028-10",
   "ACC27-KYO-SINGLE-20271028-11",
   "ACC27-KYO-SINGLE-20271028-15",
   "ACC27-KYO-SINGLE-20271028-16",
   "ACC27-KYO-SINGLE-20271028-17",
   "ACC27-KYO-SINGLE-20271028-20",
   "ACC27-KYO-SINGLE-20271030-01",
   "ACC27-KYO-SINGLE-20271030-02",
   "ACC27-KYO-SINGLE-20271030-05",
   "ACC27-KYO-SINGLE-20271030-06",
   "ACC27-KYO-SINGLE-20271030-10",
   "ACC27-KYO-SINGLE-20271030-11",
   "ACC27-KYO-SINGLE-20271030-14",
   "ACC27-KYO-SINGLE-20271030-17",
   "ACC27-KYO-SINGLE-20271030-19",
   "ACC27-KYO-SINGLE-20271030-20",
   "ACC27-KYO-SINGLE-20271111-02",
   "ACC27-KYO-SINGLE-20271111-04",
   "ACC27-KYO-SINGLE-20271111-07",
   "ACC27-KYO-SINGLE-20271111-08",
   "ACC27-KYO-SINGLE-20271113-02",
   "ACC27-KYO-SINGLE-20271113-03",
   "ACC27-KYO-SINGLE-20271113-07",
   "ACC27-KYO-SINGLE-20271113-08",
   "ACC27-KYO-SINGLE-20271113-09",
   "ACC27-KYO-TWIN_DOUBLE-20271028-01",
   "ACC27-KYO-TWIN_DOUBLE-20271028-03",
   "ACC27-KYO-TWIN_DOUBLE-20271028-07",
   "ACC27-KYO-TWIN_DOUBLE-20271028-08",
   "ACC27-KYO-TWIN_DOUBLE-20271028-10",
   "ACC27-KYO-TWIN_DOUBLE-20271028-13",
   "ACC27-KYO-TWIN_DOUBLE-20271028-14",
   "ACC27-KYO-TWIN_DOUBLE-20271028-15",
   "ACC27-KYO-TWIN_DOUBLE-20271028-16",
   "ACC27-KYO-TWIN_DOUBLE-20271030-01",
   "ACC27-KYO-TWIN_DOUBLE-20271030-02",
   "ACC27-KYO-TWIN_DOUBLE-20271030-03",
   "ACC27-KYO-TWIN_DOUBLE-20271030-06",
   "ACC27-KYO-TWIN_DOUBLE-20271030-07",
   "ACC27-KYO-TWIN_DOUBLE-20271030-11",
   "ACC27-KYO-TWIN_DOUBLE-20271030-12",
   "ACC27-KYO-TWIN_DOUBLE-20271030-13",
   "ACC27-KYO-TWIN_DOUBLE-20271030-15",
   "ACC27-KYO-TWIN_DOUBLE-20271111-02",
   "ACC27-KYO-TWIN_DOUBLE-20271111-03",
   "ACC27-KYO-TWIN_DOUBLE-20271111-06",
   "ACC27-KYO-TWIN_DOUBLE-20271111-08",
   "ACC27-KYO-TWIN_DOUBLE-20271113-01",
   "ACC27-KYO-TWIN_DOUBLE-20271113-03",
   "ACC27-KYO-TWIN_DOUBLE-20271113-05",
   "ACC27-KYO-TWIN_DOUBLE-20271113-06",
   "ACC27-KYO-TWIN_DOUBLE-20271113-09",
   "ACC27-KYO-TRIPLE-20271028-01",
   "ACC27-KYO-TRIPLE-20271028-03",
   "ACC27-KYO-TRIPLE-20271030-01",
   "ACC27-KYO-TRIPLE-20271030-03",
   "ACC27-KYO-TRIPLE-20271113-02",
   "ACC27-KYO-TRIPLE-20271113-03",
   "ACC27-KYO-TRIPLE-20271113-05"
  ],
  "notes": "Như SRC-01 nhưng vị trí \"Kawaramachi\"."
 },
 {
  "source_id": "SRC-ACC27-KYO-03",
  "topic": "Căn hộ/nhà nguyên căn ≥2 phòng ngủ cho 4 người lớn (C4)",
  "provider": "Trip.com",
  "url": "https://www.trip.com/hotels/list?cityId=734&...&adult=4&listFilters=29~1*29*1~4*2,17~3*17*3,66~2*66*2|66~3*66*3,75~TAG_1585*75*1585[,vị trí],80~0~1*80*0",
  "access_status": "OK (ít thẻ)",
  "verified_at": "2026-11-05T00:07:02.504Z",
  "validity_period": "Giá động; ngày lưu trú 2027",
  "source_type": "booking_site",
  "confidence": "medium",
  "affected_cost_items": [
   "ACC27-KYO-APARTMENT_MULTI-20271028-01",
   "ACC27-KYO-APARTMENT_MULTI-20271028-02",
   "ACC27-KYO-APARTMENT_MULTI-20271028-03",
   "ACC27-KYO-APARTMENT_MULTI-20271028-04",
   "ACC27-KYO-APARTMENT_MULTI-20271028-05",
   "ACC27-KYO-APARTMENT_MULTI-20271028-06",
   "ACC27-KYO-APARTMENT_MULTI-20271028-07",
   "ACC27-KYO-APARTMENT_MULTI-20271028-08",
   "ACC27-KYO-APARTMENT_MULTI-20271028-09",
   "ACC27-KYO-APARTMENT_MULTI-20271028-10",
   "ACC27-KYO-APARTMENT_MULTI-20271028-11",
   "ACC27-KYO-APARTMENT_MULTI-20271028-12",
   "ACC27-KYO-APARTMENT_MULTI-20271028-13",
   "ACC27-KYO-APARTMENT_MULTI-20271028-14",
   "ACC27-KYO-APARTMENT_MULTI-20271028-15",
   "ACC27-KYO-APARTMENT_MULTI-20271028-16",
   "ACC27-KYO-APARTMENT_MULTI-20271028-17",
   "ACC27-KYO-APARTMENT_MULTI-20271028-18",
   "ACC27-KYO-APARTMENT_MULTI-20271030-01",
   "ACC27-KYO-APARTMENT_MULTI-20271030-02",
   "ACC27-KYO-APARTMENT_MULTI-20271030-03",
   "ACC27-KYO-APARTMENT_MULTI-20271030-04",
   "ACC27-KYO-APARTMENT_MULTI-20271030-05",
   "ACC27-KYO-APARTMENT_MULTI-20271030-06",
   "ACC27-KYO-APARTMENT_MULTI-20271030-07",
   "ACC27-KYO-APARTMENT_MULTI-20271030-08",
   "ACC27-KYO-APARTMENT_MULTI-20271030-09",
   "ACC27-KYO-APARTMENT_MULTI-20271030-10",
   "ACC27-KYO-APARTMENT_MULTI-20271030-11",
   "ACC27-KYO-APARTMENT_MULTI-20271030-12",
   "ACC27-KYO-APARTMENT_MULTI-20271030-13",
   "ACC27-KYO-APARTMENT_MULTI-20271030-14",
   "ACC27-KYO-APARTMENT_MULTI-20271030-15",
   "ACC27-KYO-APARTMENT_MULTI-20271030-16",
   "ACC27-KYO-APARTMENT_MULTI-20271030-17",
   "ACC27-KYO-APARTMENT_MULTI-20271111-01",
   "ACC27-KYO-APARTMENT_MULTI-20271113-01"
  ],
  "notes": "Lọc \"Homes & apts\" + \"2 bedrooms\"/\"3+ bedrooms\". Số phòng ngủ đọc từ dòng \"Entire … N bedrooms … beds\" trên thẻ. Loại các listing ngoài trung tâm (Fushimi Inari, tehen) và listing có ga gần nhất > ~15 phút. Giữa tháng 11 chỉ 1–3 thẻ có giá (cuối T10: 8–10)."
 },
 {
  "source_id": "SRC-ACC27-KYO-04",
  "topic": "Nhà/căn hộ nguyên căn ≥2 phòng ngủ cho 4 người lớn (C4)",
  "provider": "Booking.com",
  "url": "https://www.booking.com/searchresults.html?ss=Kyoto&checkin=<in>&checkout=<out>&group_adults=4&no_rooms=1&group_children=0&selected_currency=JPY&lang=en-us&order=price&nflt=privacy_type%3D3%3Bentire_place_bedroom_count%3D2",
  "access_status": "OK",
  "verified_at": "2026-11-04T23:50:37.590Z",
  "validity_period": "Giá động; ngày lưu trú 2027",
  "source_type": "booking_site",
  "confidence": "high",
  "affected_cost_items": [
   "ACC27-KYO-APARTMENT_MULTI-20271028-19",
   "ACC27-KYO-APARTMENT_MULTI-20271028-20",
   "ACC27-KYO-APARTMENT_MULTI-20271028-21",
   "ACC27-KYO-APARTMENT_MULTI-20271028-22",
   "ACC27-KYO-APARTMENT_MULTI-20271028-23",
   "ACC27-KYO-APARTMENT_MULTI-20271028-24",
   "ACC27-KYO-APARTMENT_MULTI-20271028-25",
   "ACC27-KYO-APARTMENT_MULTI-20271028-26",
   "ACC27-KYO-APARTMENT_MULTI-20271030-18",
   "ACC27-KYO-APARTMENT_MULTI-20271030-19",
   "ACC27-KYO-APARTMENT_MULTI-20271030-20",
   "ACC27-KYO-APARTMENT_MULTI-20271030-21",
   "ACC27-KYO-APARTMENT_MULTI-20271030-22",
   "ACC27-KYO-APARTMENT_MULTI-20271030-23",
   "ACC27-KYO-APARTMENT_MULTI-20271030-24",
   "ACC27-KYO-APARTMENT_MULTI-20271030-25",
   "ACC27-KYO-APARTMENT_MULTI-20271030-26",
   "ACC27-KYO-APARTMENT_MULTI-20271030-27",
   "ACC27-KYO-APARTMENT_MULTI-20271030-28",
   "ACC27-KYO-APARTMENT_MULTI-20271030-29",
   "ACC27-KYO-APARTMENT_MULTI-20271030-30",
   "ACC27-KYO-APARTMENT_MULTI-20271111-02",
   "ACC27-KYO-APARTMENT_MULTI-20271111-03",
   "ACC27-KYO-APARTMENT_MULTI-20271111-04",
   "ACC27-KYO-APARTMENT_MULTI-20271111-05",
   "ACC27-KYO-APARTMENT_MULTI-20271111-06",
   "ACC27-KYO-APARTMENT_MULTI-20271111-07",
   "ACC27-KYO-APARTMENT_MULTI-20271111-08",
   "ACC27-KYO-APARTMENT_MULTI-20271111-09",
   "ACC27-KYO-APARTMENT_MULTI-20271111-10",
   "ACC27-KYO-APARTMENT_MULTI-20271111-11",
   "ACC27-KYO-APARTMENT_MULTI-20271111-12",
   "ACC27-KYO-APARTMENT_MULTI-20271111-13",
   "ACC27-KYO-APARTMENT_MULTI-20271111-14",
   "ACC27-KYO-APARTMENT_MULTI-20271111-15",
   "ACC27-KYO-APARTMENT_MULTI-20271113-02",
   "ACC27-KYO-APARTMENT_MULTI-20271113-03",
   "ACC27-KYO-APARTMENT_MULTI-20271113-04",
   "ACC27-KYO-APARTMENT_MULTI-20271113-05",
   "ACC27-KYO-APARTMENT_MULTI-20271113-06",
   "ACC27-KYO-APARTMENT_MULTI-20271113-07",
   "ACC27-KYO-APARTMENT_MULTI-20271113-08",
   "ACC27-KYO-APARTMENT_MULTI-20271113-09",
   "ACC27-KYO-APARTMENT_MULTI-20271113-10",
   "ACC27-KYO-APARTMENT_MULTI-20271113-11",
   "ACC27-KYO-APARTMENT_MULTI-20271113-12",
   "ACC27-KYO-APARTMENT_MULTI-20271113-13",
   "ACC27-KYO-APARTMENT_MULTI-20271113-14",
   "ACC27-KYO-APARTMENT_MULTI-20271113-15"
  ],
  "notes": "Lọc \"Entire homes & apartments\" + bedrooms ≥2, sắp xếp giá thấp nhất. Số phòng ngủ đọc trực tiếp từ dòng \"Entire … • N bedrooms\" trên thẻ. Số chỗ còn: cuối T10 ~240 chỗ, giữa T11 chỉ ~64 chỗ."
 },
 {
  "source_id": "SRC-ACC27-KYO-05",
  "topic": "Phòng 3 người (1 phòng) khách sạn Kyoto (C3)",
  "provider": "Booking.com",
  "url": "https://www.booking.com/searchresults.html?ss=Kyoto&checkin=<in>&checkout=<out>&group_adults=3&no_rooms=1&group_children=0&selected_currency=JPY&lang=en-us&order=price&nflt=ht_id%3D204",
  "access_status": "OK",
  "verified_at": "2026-11-05T00:01:03.709Z",
  "validity_period": "Giá động; ngày lưu trú 2027",
  "source_type": "booking_site",
  "confidence": "high",
  "affected_cost_items": [
   "ACC27-KYO-TRIPLE-20271028-05",
   "ACC27-KYO-TRIPLE-20271028-06",
   "ACC27-KYO-TRIPLE-20271028-07",
   "ACC27-KYO-TRIPLE-20271028-08",
   "ACC27-KYO-TRIPLE-20271028-09",
   "ACC27-KYO-TRIPLE-20271028-10",
   "ACC27-KYO-TRIPLE-20271028-11",
   "ACC27-KYO-TRIPLE-20271028-12",
   "ACC27-KYO-TRIPLE-20271028-13",
   "ACC27-KYO-TRIPLE-20271028-14",
   "ACC27-KYO-TRIPLE-20271030-04",
   "ACC27-KYO-TRIPLE-20271030-05",
   "ACC27-KYO-TRIPLE-20271030-06",
   "ACC27-KYO-TRIPLE-20271030-07",
   "ACC27-KYO-TRIPLE-20271030-08",
   "ACC27-KYO-TRIPLE-20271030-09",
   "ACC27-KYO-TRIPLE-20271030-10",
   "ACC27-KYO-TRIPLE-20271030-11",
   "ACC27-KYO-TRIPLE-20271111-03",
   "ACC27-KYO-TRIPLE-20271111-04",
   "ACC27-KYO-TRIPLE-20271111-05",
   "ACC27-KYO-TRIPLE-20271111-06",
   "ACC27-KYO-TRIPLE-20271111-07",
   "ACC27-KYO-TRIPLE-20271111-08",
   "ACC27-KYO-TRIPLE-20271111-09",
   "ACC27-KYO-TRIPLE-20271111-10",
   "ACC27-KYO-TRIPLE-20271111-11",
   "ACC27-KYO-TRIPLE-20271113-07",
   "ACC27-KYO-TRIPLE-20271113-08",
   "ACC27-KYO-TRIPLE-20271113-09",
   "ACC27-KYO-TRIPLE-20271113-10",
   "ACC27-KYO-TRIPLE-20271113-11",
   "ACC27-KYO-TRIPLE-20271113-12",
   "ACC27-KYO-TRIPLE-20271113-13",
   "ACC27-KYO-TRIPLE-20271113-14",
   "ACC27-KYO-TRIPLE-20271113-15"
  ],
  "notes": "Lọc loại hình Hotels, 3 người lớn 1 phòng; chỉ lấy thẻ mà \"Recommended for your group\" là 1 phòng duy nhất (không phải 2× phòng). Số chỗ còn: cuối T10 ~180, giữa T11 chỉ ~40."
 },
 {
  "source_id": "SRC-ACC27-KYO-06",
  "topic": "Khoảng cách tới ga (Public transit) – trang chi tiết Booking.com",
  "provider": "Booking.com",
  "url": "https://www.booking.com/hotel/jp/<slug>.html",
  "access_status": "OK",
  "verified_at": "2026-11-05T00:31:31.624Z",
  "validity_period": "Thông tin vị trí tĩnh",
  "source_type": "booking_site",
  "confidence": "medium",
  "affected_cost_items": [
   "ACC27-KYO-SINGLE-20271028-01",
   "ACC27-KYO-SINGLE-20271028-02",
   "ACC27-KYO-SINGLE-20271028-03",
   "ACC27-KYO-SINGLE-20271028-04",
   "ACC27-KYO-SINGLE-20271028-05",
   "ACC27-KYO-SINGLE-20271028-07",
   "ACC27-KYO-SINGLE-20271028-08",
   "ACC27-KYO-SINGLE-20271028-10",
   "ACC27-KYO-SINGLE-20271028-11",
   "ACC27-KYO-SINGLE-20271028-12",
   "ACC27-KYO-SINGLE-20271028-13",
   "ACC27-KYO-SINGLE-20271028-14",
   "ACC27-KYO-SINGLE-20271028-15",
   "ACC27-KYO-SINGLE-20271028-16",
   "ACC27-KYO-SINGLE-20271028-17",
   "ACC27-KYO-SINGLE-20271028-18",
   "ACC27-KYO-SINGLE-20271028-19",
   "ACC27-KYO-SINGLE-20271028-20",
   "ACC27-KYO-SINGLE-20271030-01",
   "ACC27-KYO-SINGLE-20271030-02",
   "ACC27-KYO-SINGLE-20271030-03",
   "ACC27-KYO-SINGLE-20271030-04",
   "ACC27-KYO-SINGLE-20271030-05",
   "ACC27-KYO-SINGLE-20271030-06",
   "ACC27-KYO-SINGLE-20271030-08",
   "ACC27-KYO-SINGLE-20271030-09",
   "ACC27-KYO-SINGLE-20271030-10",
   "ACC27-KYO-SINGLE-20271030-11",
   "ACC27-KYO-SINGLE-20271030-13",
   "ACC27-KYO-SINGLE-20271030-14",
   "ACC27-KYO-SINGLE-20271030-15",
   "ACC27-KYO-SINGLE-20271030-16",
   "ACC27-KYO-SINGLE-20271030-17",
   "ACC27-KYO-SINGLE-20271030-18",
   "ACC27-KYO-SINGLE-20271030-19",
   "ACC27-KYO-SINGLE-20271030-20",
   "ACC27-KYO-SINGLE-20271111-01",
   "ACC27-KYO-SINGLE-20271111-02",
   "ACC27-KYO-SINGLE-20271111-03",
   "ACC27-KYO-SINGLE-20271111-04",
   "ACC27-KYO-SINGLE-20271111-05",
   "ACC27-KYO-SINGLE-20271111-06",
   "ACC27-KYO-SINGLE-20271111-07",
   "ACC27-KYO-SINGLE-20271111-08",
   "ACC27-KYO-SINGLE-20271113-01",
   "ACC27-KYO-SINGLE-20271113-02",
   "ACC27-KYO-SINGLE-20271113-03",
   "ACC27-KYO-SINGLE-20271113-04",
   "ACC27-KYO-SINGLE-20271113-05",
   "ACC27-KYO-SINGLE-20271113-06",
   "ACC27-KYO-SINGLE-20271113-07",
   "ACC27-KYO-SINGLE-20271113-08",
   "ACC27-KYO-SINGLE-20271113-09",
   "ACC27-KYO-TWIN_DOUBLE-20271028-01",
   "ACC27-KYO-TWIN_DOUBLE-20271028-02",
   "ACC27-KYO-TWIN_DOUBLE-20271028-03",
   "ACC27-KYO-TWIN_DOUBLE-20271028-04",
   "ACC27-KYO-TWIN_DOUBLE-20271028-05",
   "ACC27-KYO-TWIN_DOUBLE-20271028-06",
   "ACC27-KYO-TWIN_DOUBLE-20271028-07",
   "ACC27-KYO-TWIN_DOUBLE-20271028-08",
   "ACC27-KYO-TWIN_DOUBLE-20271028-09",
   "ACC27-KYO-TWIN_DOUBLE-20271028-10",
   "ACC27-KYO-TWIN_DOUBLE-20271028-11",
   "ACC27-KYO-TWIN_DOUBLE-20271028-12",
   "ACC27-KYO-TWIN_DOUBLE-20271028-13",
   "ACC27-KYO-TWIN_DOUBLE-20271028-14",
   "ACC27-KYO-TWIN_DOUBLE-20271028-15",
   "ACC27-KYO-TWIN_DOUBLE-20271028-16",
   "ACC27-KYO-TWIN_DOUBLE-20271028-17",
   "ACC27-KYO-TWIN_DOUBLE-20271028-18",
   "ACC27-KYO-TWIN_DOUBLE-20271028-19",
   "ACC27-KYO-TWIN_DOUBLE-20271030-01",
   "ACC27-KYO-TWIN_DOUBLE-20271030-02",
   "ACC27-KYO-TWIN_DOUBLE-20271030-03",
   "ACC27-KYO-TWIN_DOUBLE-20271030-04",
   "ACC27-KYO-TWIN_DOUBLE-20271030-05",
   "ACC27-KYO-TWIN_DOUBLE-20271030-06",
   "ACC27-KYO-TWIN_DOUBLE-20271030-07",
   "ACC27-KYO-TWIN_DOUBLE-20271030-08",
   "ACC27-KYO-TWIN_DOUBLE-20271030-09",
   "ACC27-KYO-TWIN_DOUBLE-20271030-10",
   "ACC27-KYO-TWIN_DOUBLE-20271030-11",
   "ACC27-KYO-TWIN_DOUBLE-20271030-12",
   "ACC27-KYO-TWIN_DOUBLE-20271030-13",
   "ACC27-KYO-TWIN_DOUBLE-20271030-14",
   "ACC27-KYO-TWIN_DOUBLE-20271030-15",
   "ACC27-KYO-TWIN_DOUBLE-20271030-16",
   "ACC27-KYO-TWIN_DOUBLE-20271030-17",
   "ACC27-KYO-TWIN_DOUBLE-20271111-01",
   "ACC27-KYO-TWIN_DOUBLE-20271111-02",
   "ACC27-KYO-TWIN_DOUBLE-20271111-03",
   "ACC27-KYO-TWIN_DOUBLE-20271111-04",
   "ACC27-KYO-TWIN_DOUBLE-20271111-05",
   "ACC27-KYO-TWIN_DOUBLE-20271111-06",
   "ACC27-KYO-TWIN_DOUBLE-20271111-07",
   "ACC27-KYO-TWIN_DOUBLE-20271111-08",
   "ACC27-KYO-TWIN_DOUBLE-20271113-01",
   "ACC27-KYO-TWIN_DOUBLE-20271113-02",
   "ACC27-KYO-TWIN_DOUBLE-20271113-03",
   "ACC27-KYO-TWIN_DOUBLE-20271113-04",
   "ACC27-KYO-TWIN_DOUBLE-20271113-05",
   "ACC27-KYO-TWIN_DOUBLE-20271113-06",
   "ACC27-KYO-TWIN_DOUBLE-20271113-07",
   "ACC27-KYO-TWIN_DOUBLE-20271113-08",
   "ACC27-KYO-TWIN_DOUBLE-20271113-09",
   "ACC27-KYO-TRIPLE-20271028-01",
   "ACC27-KYO-TRIPLE-20271028-02",
   "ACC27-KYO-TRIPLE-20271028-03",
   "ACC27-KYO-TRIPLE-20271028-04",
   "ACC27-KYO-TRIPLE-20271030-01",
   "ACC27-KYO-TRIPLE-20271030-02",
   "ACC27-KYO-TRIPLE-20271030-03",
   "ACC27-KYO-TRIPLE-20271111-01",
   "ACC27-KYO-TRIPLE-20271111-02",
   "ACC27-KYO-TRIPLE-20271113-01",
   "ACC27-KYO-TRIPLE-20271113-02",
   "ACC27-KYO-TRIPLE-20271113-03",
   "ACC27-KYO-TRIPLE-20271113-04",
   "ACC27-KYO-TRIPLE-20271113-05",
   "ACC27-KYO-TRIPLE-20271113-06",
   "ACC27-KYO-APARTMENT_MULTI-20271028-01",
   "ACC27-KYO-APARTMENT_MULTI-20271028-02",
   "ACC27-KYO-APARTMENT_MULTI-20271028-03",
   "ACC27-KYO-APARTMENT_MULTI-20271028-04",
   "ACC27-KYO-APARTMENT_MULTI-20271028-05",
   "ACC27-KYO-APARTMENT_MULTI-20271028-06",
   "ACC27-KYO-APARTMENT_MULTI-20271028-07",
   "ACC27-KYO-APARTMENT_MULTI-20271028-08",
   "ACC27-KYO-APARTMENT_MULTI-20271028-09",
   "ACC27-KYO-APARTMENT_MULTI-20271028-10",
   "ACC27-KYO-APARTMENT_MULTI-20271028-11",
   "ACC27-KYO-APARTMENT_MULTI-20271028-12",
   "ACC27-KYO-APARTMENT_MULTI-20271028-13",
   "ACC27-KYO-APARTMENT_MULTI-20271028-14",
   "ACC27-KYO-APARTMENT_MULTI-20271028-15",
   "ACC27-KYO-APARTMENT_MULTI-20271028-16",
   "ACC27-KYO-APARTMENT_MULTI-20271028-18",
   "ACC27-KYO-APARTMENT_MULTI-20271030-01",
   "ACC27-KYO-APARTMENT_MULTI-20271030-02",
   "ACC27-KYO-APARTMENT_MULTI-20271030-03",
   "ACC27-KYO-APARTMENT_MULTI-20271030-04",
   "ACC27-KYO-APARTMENT_MULTI-20271030-05",
   "ACC27-KYO-APARTMENT_MULTI-20271030-06",
   "ACC27-KYO-APARTMENT_MULTI-20271030-07",
   "ACC27-KYO-APARTMENT_MULTI-20271030-08",
   "ACC27-KYO-APARTMENT_MULTI-20271030-09",
   "ACC27-KYO-APARTMENT_MULTI-20271030-10",
   "ACC27-KYO-APARTMENT_MULTI-20271030-11",
   "ACC27-KYO-APARTMENT_MULTI-20271030-12",
   "ACC27-KYO-APARTMENT_MULTI-20271030-13",
   "ACC27-KYO-APARTMENT_MULTI-20271030-14",
   "ACC27-KYO-APARTMENT_MULTI-20271030-15",
   "ACC27-KYO-APARTMENT_MULTI-20271030-17",
   "ACC27-KYO-APARTMENT_MULTI-20271111-01",
   "ACC27-KYO-APARTMENT_MULTI-20271113-01",
   "ACC27-KYO-TRIPLE-20271028-05",
   "ACC27-KYO-TRIPLE-20271028-06",
   "ACC27-KYO-TRIPLE-20271028-07",
   "ACC27-KYO-TRIPLE-20271028-08",
   "ACC27-KYO-TRIPLE-20271028-09",
   "ACC27-KYO-TRIPLE-20271028-10",
   "ACC27-KYO-TRIPLE-20271028-11",
   "ACC27-KYO-TRIPLE-20271028-12",
   "ACC27-KYO-TRIPLE-20271028-13",
   "ACC27-KYO-TRIPLE-20271028-14",
   "ACC27-KYO-TRIPLE-20271030-04",
   "ACC27-KYO-TRIPLE-20271030-05",
   "ACC27-KYO-TRIPLE-20271030-06",
   "ACC27-KYO-TRIPLE-20271030-07",
   "ACC27-KYO-TRIPLE-20271030-08",
   "ACC27-KYO-TRIPLE-20271030-09",
   "ACC27-KYO-TRIPLE-20271030-10",
   "ACC27-KYO-TRIPLE-20271030-11",
   "ACC27-KYO-TRIPLE-20271111-03",
   "ACC27-KYO-TRIPLE-20271111-04",
   "ACC27-KYO-TRIPLE-20271111-05",
   "ACC27-KYO-TRIPLE-20271111-06",
   "ACC27-KYO-TRIPLE-20271111-07",
   "ACC27-KYO-TRIPLE-20271111-08",
   "ACC27-KYO-TRIPLE-20271111-09",
   "ACC27-KYO-TRIPLE-20271111-10",
   "ACC27-KYO-TRIPLE-20271111-11",
   "ACC27-KYO-TRIPLE-20271113-07",
   "ACC27-KYO-TRIPLE-20271113-08",
   "ACC27-KYO-TRIPLE-20271113-09",
   "ACC27-KYO-TRIPLE-20271113-10",
   "ACC27-KYO-TRIPLE-20271113-11",
   "ACC27-KYO-TRIPLE-20271113-12",
   "ACC27-KYO-TRIPLE-20271113-13",
   "ACC27-KYO-TRIPLE-20271113-14",
   "ACC27-KYO-TRIPLE-20271113-15",
   "ACC27-KYO-APARTMENT_MULTI-20271028-19",
   "ACC27-KYO-APARTMENT_MULTI-20271028-20",
   "ACC27-KYO-APARTMENT_MULTI-20271028-21",
   "ACC27-KYO-APARTMENT_MULTI-20271028-22",
   "ACC27-KYO-APARTMENT_MULTI-20271028-23",
   "ACC27-KYO-APARTMENT_MULTI-20271028-24",
   "ACC27-KYO-APARTMENT_MULTI-20271028-25",
   "ACC27-KYO-APARTMENT_MULTI-20271028-26",
   "ACC27-KYO-APARTMENT_MULTI-20271030-18",
   "ACC27-KYO-APARTMENT_MULTI-20271030-19",
   "ACC27-KYO-APARTMENT_MULTI-20271030-20",
   "ACC27-KYO-APARTMENT_MULTI-20271030-21",
   "ACC27-KYO-APARTMENT_MULTI-20271030-22",
   "ACC27-KYO-APARTMENT_MULTI-20271030-23",
   "ACC27-KYO-APARTMENT_MULTI-20271030-24",
   "ACC27-KYO-APARTMENT_MULTI-20271030-25",
   "ACC27-KYO-APARTMENT_MULTI-20271030-26",
   "ACC27-KYO-APARTMENT_MULTI-20271030-27",
   "ACC27-KYO-APARTMENT_MULTI-20271030-28",
   "ACC27-KYO-APARTMENT_MULTI-20271030-29",
   "ACC27-KYO-APARTMENT_MULTI-20271030-30",
   "ACC27-KYO-APARTMENT_MULTI-20271111-02",
   "ACC27-KYO-APARTMENT_MULTI-20271111-03",
   "ACC27-KYO-APARTMENT_MULTI-20271111-04",
   "ACC27-KYO-APARTMENT_MULTI-20271111-05",
   "ACC27-KYO-APARTMENT_MULTI-20271111-06",
   "ACC27-KYO-APARTMENT_MULTI-20271111-07",
   "ACC27-KYO-APARTMENT_MULTI-20271111-08",
   "ACC27-KYO-APARTMENT_MULTI-20271111-09",
   "ACC27-KYO-APARTMENT_MULTI-20271111-10",
   "ACC27-KYO-APARTMENT_MULTI-20271111-11",
   "ACC27-KYO-APARTMENT_MULTI-20271111-12",
   "ACC27-KYO-APARTMENT_MULTI-20271111-13",
   "ACC27-KYO-APARTMENT_MULTI-20271111-14",
   "ACC27-KYO-APARTMENT_MULTI-20271111-15",
   "ACC27-KYO-APARTMENT_MULTI-20271113-02",
   "ACC27-KYO-APARTMENT_MULTI-20271113-03",
   "ACC27-KYO-APARTMENT_MULTI-20271113-04",
   "ACC27-KYO-APARTMENT_MULTI-20271113-05",
   "ACC27-KYO-APARTMENT_MULTI-20271113-06",
   "ACC27-KYO-APARTMENT_MULTI-20271113-07",
   "ACC27-KYO-APARTMENT_MULTI-20271113-08",
   "ACC27-KYO-APARTMENT_MULTI-20271113-09",
   "ACC27-KYO-APARTMENT_MULTI-20271113-10",
   "ACC27-KYO-APARTMENT_MULTI-20271113-11",
   "ACC27-KYO-APARTMENT_MULTI-20271113-12",
   "ACC27-KYO-APARTMENT_MULTI-20271113-13",
   "ACC27-KYO-APARTMENT_MULTI-20271113-14",
   "ACC27-KYO-APARTMENT_MULTI-20271113-15"
  ],
  "notes": "Booking chỉ liệt kê một số ga chính (thiếu nhiều ga JR/Hankyu/Randen nhỏ như Tambaguchi, Umekoji-Kyotonishi, Omiya (Hankyu)), khoảng cách là ước tính → khoảng cách thực có thể ngắn hơn. Với khách sạn lấy giá từ Trip.com, trang Booking được tìm theo tên."
 },
 {
  "source_id": "SRC-ACC27-KYO-07",
  "topic": "Mục Surroundings – trang chi tiết Trip.com (dự phòng khi không tìm thấy trên Booking)",
  "provider": "Trip.com",
  "url": "https://www.trip.com/hotels/detail/?cityId=734&hotelId=<id>&...",
  "access_status": "OK",
  "verified_at": "2026-11-05T00:31:31.624Z",
  "validity_period": "Thông tin vị trí tĩnh",
  "source_type": "booking_site",
  "confidence": "low",
  "affected_cost_items": [
   "ACC27-KYO-SINGLE-20271028-06",
   "ACC27-KYO-SINGLE-20271028-09",
   "ACC27-KYO-SINGLE-20271030-07",
   "ACC27-KYO-SINGLE-20271030-12",
   "ACC27-KYO-APARTMENT_MULTI-20271028-17",
   "ACC27-KYO-APARTMENT_MULTI-20271030-16"
  ],
  "notes": "Trip.com chỉ liệt kê vài điểm/ga được chọn, không phải ga gần nhất."
 },
 {
  "source_id": "SRC-ACC27-OSA-01",
  "topic": "Osaka – phòng đơn 1 người (C1 single), khách sạn/business hotel",
  "provider": "Trip.com",
  "url": "https://www.trip.com/hotels/list?cityId=219&checkin=2027-10-28&checkout=2027-10-29&crn=1&adult=1&listFilters=17~3*17*3,75~TAG_495*75*495,75~TAG_505*75*505,75~TAG_500*75*500,77~445*77*445,50~50~6740544*50*34.6657531~135.5010362~Namba~6740544~1&curr=JPY&locale=en-US",
  "access_status": "OK",
  "verified_at": "2026-11-05T00:12:01.935Z",
  "validity_period": "Giá live tại thời điểm tra (2026-11-05); giá khách sạn/căn hộ thay đổi theo ngày, cần kiểm tra lại trước khi đặt",
  "source_type": "booking_site",
  "confidence": "high",
  "affected_cost_items": [
   "ACC27-OSA-SINGLE-20271028-01",
   "ACC27-OSA-SINGLE-20271028-02",
   "ACC27-OSA-SINGLE-20271028-03",
   "ACC27-OSA-SINGLE-20271028-04",
   "ACC27-OSA-SINGLE-20271028-05",
   "ACC27-OSA-SINGLE-20271028-06",
   "ACC27-OSA-SINGLE-20271028-07",
   "ACC27-OSA-SINGLE-20271028-08",
   "ACC27-OSA-SINGLE-20271028-09",
   "ACC27-OSA-SINGLE-20271028-10",
   "ACC27-OSA-SINGLE-20271028-11",
   "ACC27-OSA-SINGLE-20271028-12",
   "ACC27-OSA-SINGLE-20271028-13",
   "ACC27-OSA-SINGLE-20271028-14",
   "ACC27-OSA-SINGLE-20271028-15",
   "ACC27-OSA-SINGLE-20271030-01",
   "ACC27-OSA-SINGLE-20271030-02",
   "ACC27-OSA-SINGLE-20271030-03",
   "ACC27-OSA-SINGLE-20271030-04",
   "ACC27-OSA-SINGLE-20271030-05",
   "ACC27-OSA-SINGLE-20271030-06",
   "ACC27-OSA-SINGLE-20271030-07",
   "ACC27-OSA-SINGLE-20271030-08",
   "ACC27-OSA-SINGLE-20271030-09",
   "ACC27-OSA-SINGLE-20271030-10",
   "ACC27-OSA-SINGLE-20271030-11",
   "ACC27-OSA-SINGLE-20271030-12",
   "ACC27-OSA-SINGLE-20271030-13",
   "ACC27-OSA-SINGLE-20271030-14",
   "ACC27-OSA-SINGLE-20271030-15",
   "ACC27-OSA-SINGLE-20271030-16",
   "ACC27-OSA-SINGLE-20271111-01",
   "ACC27-OSA-SINGLE-20271111-02",
   "ACC27-OSA-SINGLE-20271111-03",
   "ACC27-OSA-SINGLE-20271111-04",
   "ACC27-OSA-SINGLE-20271111-05",
   "ACC27-OSA-SINGLE-20271111-06",
   "ACC27-OSA-SINGLE-20271111-07",
   "ACC27-OSA-SINGLE-20271111-08",
   "ACC27-OSA-SINGLE-20271111-09",
   "ACC27-OSA-SINGLE-20271111-10",
   "ACC27-OSA-SINGLE-20271113-01",
   "ACC27-OSA-SINGLE-20271113-02",
   "ACC27-OSA-SINGLE-20271113-03",
   "ACC27-OSA-SINGLE-20271113-04",
   "ACC27-OSA-SINGLE-20271113-05",
   "ACC27-OSA-SINGLE-20271113-06",
   "ACC27-OSA-SINGLE-20271113-07",
   "ACC27-OSA-SINGLE-20271113-08",
   "ACC27-OSA-SINGLE-20271113-09",
   "ACC27-OSA-SINGLE-20271113-10",
   "ACC27-OSA-SINGLE-20271113-11"
  ],
  "notes": "Bộ lọc: Hotels (3 tag), Private toilet (77~445), vị trí Namba; 2 kiểu sắp xếp: Lowest price (incl. tax) (17~3) và Recommended (mặc định); 4 ngày 2027-10-28/10-30/11-11/11-13. Trip.com chỉ hiển thị ~10 thẻ/trang khi chưa đăng nhập ('No additional properties available')."
 },
 {
  "source_id": "SRC-ACC27-OSA-02",
  "topic": "Osaka – phòng twin/double 2 người (C2)",
  "provider": "Trip.com",
  "url": "https://www.trip.com/hotels/list?cityId=219&checkin=2027-10-28&checkout=2027-10-29&crn=1&adult=2&listFilters=17~3*17*3,75~TAG_495*75*495,75~TAG_505*75*505,75~TAG_500*75*500,77~445*77*445,50~50~6740544*50*34.6657531~135.5010362~Namba~6740544~1&curr=JPY&locale=en-US",
  "access_status": "OK",
  "verified_at": "2026-11-05T00:12:01.935Z",
  "validity_period": "Giá live tại thời điểm tra (2026-11-05); giá khách sạn/căn hộ thay đổi theo ngày, cần kiểm tra lại trước khi đặt",
  "source_type": "booking_site",
  "confidence": "high",
  "affected_cost_items": [
   "ACC27-OSA-TWIN_DOUBLE-20271028-01",
   "ACC27-OSA-TWIN_DOUBLE-20271028-02",
   "ACC27-OSA-TWIN_DOUBLE-20271028-03",
   "ACC27-OSA-TWIN_DOUBLE-20271028-04",
   "ACC27-OSA-TWIN_DOUBLE-20271028-05",
   "ACC27-OSA-TWIN_DOUBLE-20271028-06",
   "ACC27-OSA-TWIN_DOUBLE-20271028-07",
   "ACC27-OSA-TWIN_DOUBLE-20271028-08",
   "ACC27-OSA-TWIN_DOUBLE-20271028-09",
   "ACC27-OSA-TWIN_DOUBLE-20271028-10",
   "ACC27-OSA-TWIN_DOUBLE-20271028-11",
   "ACC27-OSA-TWIN_DOUBLE-20271028-12",
   "ACC27-OSA-TWIN_DOUBLE-20271028-13",
   "ACC27-OSA-TWIN_DOUBLE-20271028-14",
   "ACC27-OSA-TWIN_DOUBLE-20271028-15",
   "ACC27-OSA-TWIN_DOUBLE-20271028-16",
   "ACC27-OSA-TWIN_DOUBLE-20271030-01",
   "ACC27-OSA-TWIN_DOUBLE-20271030-02",
   "ACC27-OSA-TWIN_DOUBLE-20271030-03",
   "ACC27-OSA-TWIN_DOUBLE-20271030-04",
   "ACC27-OSA-TWIN_DOUBLE-20271030-05",
   "ACC27-OSA-TWIN_DOUBLE-20271030-06",
   "ACC27-OSA-TWIN_DOUBLE-20271030-07",
   "ACC27-OSA-TWIN_DOUBLE-20271030-08",
   "ACC27-OSA-TWIN_DOUBLE-20271030-09",
   "ACC27-OSA-TWIN_DOUBLE-20271030-10",
   "ACC27-OSA-TWIN_DOUBLE-20271030-11",
   "ACC27-OSA-TWIN_DOUBLE-20271030-12",
   "ACC27-OSA-TWIN_DOUBLE-20271030-13",
   "ACC27-OSA-TWIN_DOUBLE-20271030-14",
   "ACC27-OSA-TWIN_DOUBLE-20271030-15",
   "ACC27-OSA-TWIN_DOUBLE-20271111-01",
   "ACC27-OSA-TWIN_DOUBLE-20271111-02",
   "ACC27-OSA-TWIN_DOUBLE-20271111-03",
   "ACC27-OSA-TWIN_DOUBLE-20271111-04",
   "ACC27-OSA-TWIN_DOUBLE-20271111-05",
   "ACC27-OSA-TWIN_DOUBLE-20271111-06",
   "ACC27-OSA-TWIN_DOUBLE-20271111-07",
   "ACC27-OSA-TWIN_DOUBLE-20271111-08",
   "ACC27-OSA-TWIN_DOUBLE-20271111-09",
   "ACC27-OSA-TWIN_DOUBLE-20271111-10",
   "ACC27-OSA-TWIN_DOUBLE-20271113-01",
   "ACC27-OSA-TWIN_DOUBLE-20271113-02",
   "ACC27-OSA-TWIN_DOUBLE-20271113-03",
   "ACC27-OSA-TWIN_DOUBLE-20271113-04",
   "ACC27-OSA-TWIN_DOUBLE-20271113-05",
   "ACC27-OSA-TWIN_DOUBLE-20271113-06",
   "ACC27-OSA-TWIN_DOUBLE-20271113-07",
   "ACC27-OSA-TWIN_DOUBLE-20271113-08",
   "ACC27-OSA-TWIN_DOUBLE-20271113-09",
   "ACC27-OSA-TWIN_DOUBLE-20271113-10",
   "ACC27-OSA-TWIN_DOUBLE-20271113-11",
   "ACC27-OSA-TWIN_DOUBLE-20271113-12"
  ],
  "notes": "Như SRC-01 nhưng adult=2."
 },
 {
  "source_id": "SRC-ACC27-OSA-03",
  "topic": "Osaka – phòng triple 3 người (C3)",
  "provider": "Trip.com",
  "url": "https://www.trip.com/hotels/list?cityId=219&checkin=2027-10-28&checkout=2027-10-29&crn=1&adult=3&listFilters=17~3*17*3,75~TAG_495*75*495,75~TAG_505*75*505,75~TAG_500*75*500,50~50~6740544*50*34.6657531~135.5010362~Namba~6740544~1&curr=JPY&locale=en-US",
  "access_status": "OK",
  "verified_at": "2026-11-05T00:12:01.935Z",
  "validity_period": "Giá live tại thời điểm tra (2026-11-05); giá khách sạn/căn hộ thay đổi theo ngày, cần kiểm tra lại trước khi đặt",
  "source_type": "booking_site",
  "confidence": "high",
  "affected_cost_items": [
   "ACC27-OSA-TRIPLE-20271028-01",
   "ACC27-OSA-TRIPLE-20271028-02",
   "ACC27-OSA-TRIPLE-20271028-03",
   "ACC27-OSA-TRIPLE-20271028-04",
   "ACC27-OSA-TRIPLE-20271028-05",
   "ACC27-OSA-TRIPLE-20271028-06",
   "ACC27-OSA-TRIPLE-20271028-07",
   "ACC27-OSA-TRIPLE-20271028-08",
   "ACC27-OSA-TRIPLE-20271028-09",
   "ACC27-OSA-TRIPLE-20271028-10",
   "ACC27-OSA-TRIPLE-20271030-01",
   "ACC27-OSA-TRIPLE-20271030-02",
   "ACC27-OSA-TRIPLE-20271030-03",
   "ACC27-OSA-TRIPLE-20271030-04",
   "ACC27-OSA-TRIPLE-20271030-05",
   "ACC27-OSA-TRIPLE-20271030-06",
   "ACC27-OSA-TRIPLE-20271030-07",
   "ACC27-OSA-TRIPLE-20271030-08",
   "ACC27-OSA-TRIPLE-20271030-09",
   "ACC27-OSA-TRIPLE-20271030-10",
   "ACC27-OSA-TRIPLE-20271030-11",
   "ACC27-OSA-TRIPLE-20271030-12",
   "ACC27-OSA-TRIPLE-20271111-01",
   "ACC27-OSA-TRIPLE-20271111-02",
   "ACC27-OSA-TRIPLE-20271111-03",
   "ACC27-OSA-TRIPLE-20271111-04",
   "ACC27-OSA-TRIPLE-20271111-05",
   "ACC27-OSA-TRIPLE-20271111-06",
   "ACC27-OSA-TRIPLE-20271111-07",
   "ACC27-OSA-TRIPLE-20271113-01",
   "ACC27-OSA-TRIPLE-20271113-02",
   "ACC27-OSA-TRIPLE-20271113-03",
   "ACC27-OSA-TRIPLE-20271113-04",
   "ACC27-OSA-TRIPLE-20271113-05",
   "ACC27-OSA-TRIPLE-20271113-06",
   "ACC27-OSA-TRIPLE-20271113-07",
   "ACC27-OSA-TRIPLE-20271113-08",
   "ACC27-OSA-TRIPLE-20271113-09"
  ],
  "notes": "adult=3, crn=1, bộ lọc Hotels + vị trí Namba (không lọc Private toilet). Loại các thẻ 'N rooms ×' (giá cho nhiều phòng) và phòng không đủ giường cho 3."
 },
 {
  "source_id": "SRC-ACC27-OSA-04",
  "topic": "Osaka – căn hộ/nguyên căn ≥2 phòng ngủ cho 4 người (C4)",
  "provider": "Trip.com",
  "url": "https://www.trip.com/hotels/list?cityId=219&checkin=2027-10-28&checkout=2027-10-29&crn=1&adult=4&listFilters=17~3*17*3,66~2*66*2&curr=JPY&locale=en-US",
  "access_status": "OK",
  "verified_at": "2026-11-05T00:12:01.935Z",
  "validity_period": "Giá live tại thời điểm tra (2026-11-05); giá khách sạn/căn hộ thay đổi theo ngày, cần kiểm tra lại trước khi đặt",
  "source_type": "booking_site",
  "confidence": "medium",
  "affected_cost_items": [
   "ACC27-OSA-APARTMENT_MULTI-20271028-06",
   "ACC27-OSA-APARTMENT_MULTI-20271028-07",
   "ACC27-OSA-APARTMENT_MULTI-20271028-08",
   "ACC27-OSA-APARTMENT_MULTI-20271028-10",
   "ACC27-OSA-APARTMENT_MULTI-20271028-12",
   "ACC27-OSA-APARTMENT_MULTI-20271028-14",
   "ACC27-OSA-APARTMENT_MULTI-20271028-15",
   "ACC27-OSA-APARTMENT_MULTI-20271028-16",
   "ACC27-OSA-APARTMENT_MULTI-20271028-17",
   "ACC27-OSA-APARTMENT_MULTI-20271030-06",
   "ACC27-OSA-APARTMENT_MULTI-20271030-10",
   "ACC27-OSA-APARTMENT_MULTI-20271030-11",
   "ACC27-OSA-APARTMENT_MULTI-20271030-12",
   "ACC27-OSA-APARTMENT_MULTI-20271030-13",
   "ACC27-OSA-APARTMENT_MULTI-20271030-14",
   "ACC27-OSA-APARTMENT_MULTI-20271030-15",
   "ACC27-OSA-APARTMENT_MULTI-20271030-16",
   "ACC27-OSA-APARTMENT_MULTI-20271111-06",
   "ACC27-OSA-APARTMENT_MULTI-20271113-06"
  ],
  "notes": "Các tìm kiếm adult=4: (a) Homes & apts (TAG_501/513/503/507/514/524/523/510/521) + 2 bedrooms (66~2), có/không vị trí Namba; (b) chỉ 2 bedrooms (mọi loại hình). Số phòng ngủ đọc từ dòng 'Entire apartment/unit … N bedrooms' trên thẻ. Giữa tháng 11/2027: Homes & apts chỉ còn 1 thẻ 'Sold out' (Peace House Abeno); lọc 2 bedrooms chỉ còn Sakura Sands Suites Hotel."
 },
 {
  "source_id": "SRC-ACC27-OSA-05",
  "topic": "Osaka – căn hộ/nguyên căn ≥2 phòng ngủ cho 4 người (C4)",
  "provider": "Booking.com",
  "url": "https://www.booking.com/searchresults.html?ss=Osaka&checkin=2027-11-11&checkout=2027-11-12&group_adults=4&no_rooms=1&group_children=0&selected_currency=JPY&lang=en-us&nflt=privacy_type%3D3%3Bentire_place_bedroom_count%3D2%3Bdi%3D2884%3Bdi%3D7322%3Bdi%3D7319&order=price",
  "access_status": "OK",
  "verified_at": "2026-11-05T00:12:01.935Z",
  "validity_period": "Giá live tại thời điểm tra (2026-11-05); giá khách sạn/căn hộ thay đổi theo ngày, cần kiểm tra lại trước khi đặt",
  "source_type": "booking_site",
  "confidence": "high",
  "affected_cost_items": [
   "ACC27-OSA-APARTMENT_MULTI-20271028-01",
   "ACC27-OSA-APARTMENT_MULTI-20271028-02",
   "ACC27-OSA-APARTMENT_MULTI-20271028-03",
   "ACC27-OSA-APARTMENT_MULTI-20271028-04",
   "ACC27-OSA-APARTMENT_MULTI-20271028-05",
   "ACC27-OSA-APARTMENT_MULTI-20271028-09",
   "ACC27-OSA-APARTMENT_MULTI-20271028-11",
   "ACC27-OSA-APARTMENT_MULTI-20271028-13",
   "ACC27-OSA-APARTMENT_MULTI-20271030-01",
   "ACC27-OSA-APARTMENT_MULTI-20271030-02",
   "ACC27-OSA-APARTMENT_MULTI-20271030-03",
   "ACC27-OSA-APARTMENT_MULTI-20271030-04",
   "ACC27-OSA-APARTMENT_MULTI-20271030-05",
   "ACC27-OSA-APARTMENT_MULTI-20271030-07",
   "ACC27-OSA-APARTMENT_MULTI-20271030-08",
   "ACC27-OSA-APARTMENT_MULTI-20271030-09",
   "ACC27-OSA-APARTMENT_MULTI-20271111-01",
   "ACC27-OSA-APARTMENT_MULTI-20271111-02",
   "ACC27-OSA-APARTMENT_MULTI-20271111-03",
   "ACC27-OSA-APARTMENT_MULTI-20271111-04",
   "ACC27-OSA-APARTMENT_MULTI-20271111-05",
   "ACC27-OSA-APARTMENT_MULTI-20271111-07",
   "ACC27-OSA-APARTMENT_MULTI-20271111-08",
   "ACC27-OSA-APARTMENT_MULTI-20271111-09",
   "ACC27-OSA-APARTMENT_MULTI-20271113-01",
   "ACC27-OSA-APARTMENT_MULTI-20271113-02",
   "ACC27-OSA-APARTMENT_MULTI-20271113-03",
   "ACC27-OSA-APARTMENT_MULTI-20271113-04",
   "ACC27-OSA-APARTMENT_MULTI-20271113-05",
   "ACC27-OSA-APARTMENT_MULTI-20271113-07",
   "ACC27-OSA-APARTMENT_MULTI-20271113-08",
   "ACC27-OSA-APARTMENT_MULTI-20271113-09"
  ],
  "notes": "Bộ lọc: Entire homes & apartments (privacy_type=3), 2+ bedrooms, khu Minami (di=2884), Shinsaibashi/Namba/Yotsubashi (di=7322), Osaka Station/Umeda/Yodoyabashi/Hommachi (di=7319); order=price và order=popularity; 4 ngày. Tổng = giá hiển thị + '+¥X taxes and fees'. Lấy 5 rẻ nhất (theo tổng) + 3 từ thứ tự phổ biến mỗi ngày; ga gần nhất đọc từ 'Public transit' ở trang chi tiết. Loại Roots Osaka Station3 (ga gần nhất 1.3 km)."
 },
 {
  "source_id": "SRC-DAILY-ESIM-VISANA",
  "topic": "eSIM Nhật Bản — Visana",
  "provider": "VISANA",
  "url": "https://visana.vn/esim/p/nhat-ban",
  "access_status": "Accessible (qua ảnh chụp người dùng)",
  "verified_at": "2026-11-05",
  "validity_period": "Trang không ghi ngày; ảnh chụp 2026-11-05",
  "source_type": "third_party",
  "confidence": "Medium",
  "affected_cost_items": [
   "CONN-ESIM-VISANA"
  ],
  "notes": "Ảnh chụp toàn trang do chủ dự án cung cấp 2026-11-05 (docs/budget/officials/, không đưa lên git; URL suy ra từ tên file vì ảnh không có thanh địa chỉ). Bán chạy: 5GB 5 ngày 204.000đ; 5GB 7 ngày 219.000đ; 10GB 7 ngày 389.000đ; đang chọn 7 ngày + 20GB = 739.000đ. Chỉ data, không số điện thoại; kích hoạt trong 30 ngày kể từ ngày mua; ngày tính theo giờ Bắc Kinh. Trang tự mâu thuẫn về nhà mạng (DoCoMo/KDDI/Softbank vs. KDDI)."
 },
 {
  "source_id": "SRC-DLY-01",
  "topic": "Tỷ giá",
  "provider": "Vietcombank (XML tỷ giá chính thức)",
  "url": "https://portal.vietcombank.com.vn/Usercontrols/TVPortal.TyGia/pXML.aspx",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Tại thời điểm 11/4/2026 11:29:32 PM",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "FX-JPY-VND",
   "FX-USD-VND"
  ],
  "notes": "DateTime 11/4/2026 11:29:32 PM. JPY: Buy 156.51 / Transfer 158.09 / Sell 167.30. USD: Buy 25,500.00 / Transfer 25,530.00 / Sell 25,910.00."
 },
 {
  "source_id": "SRC-DLY-02",
  "topic": "Tỷ giá",
  "provider": "Vietcombank (trang tỷ giá web)",
  "url": "https://www.vietcombank.com.vn/vi-VN/KHCN/Cong-cu-Tien-ich/Ty-gia",
  "access_status": "JS-only",
  "verified_at": "2026-11-04",
  "validity_period": "—",
  "source_type": "official",
  "confidence": "Low",
  "affected_cost_items": [
   "FX-JPY-VND"
  ],
  "notes": "Trang hiển thị 'Dữ liệu đang được cập nhật' lúc 23:00 04/11/2026; không đọc được số. Dùng nguồn XML SRC-DLY-01."
 },
 {
  "source_id": "SRC-DLY-03",
  "topic": "Ăn uống",
  "provider": "Sukiya (official menu)",
  "url": "https://www.sukiya.jp/menu/in/gyudon/100100/index.html",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Giá hiện hành tại ngày truy cập",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "FOOD-GYUDON-SUKIYA"
  ],
  "notes": "牛丼 ミニ420円, 並盛480円, 中盛680円, 大盛680円 (trang ghi như vậy); '当店の価格は全て税込価格'."
 },
 {
  "source_id": "SRC-DLY-04",
  "topic": "Ăn uống",
  "provider": "Yoshinoya (official menu)",
  "url": "https://www.yoshinoya.com/menu/gyudon/gyu-don/",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Giá hiện hành tại ngày truy cập",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "FOOD-GYUDON-YOSHINOYA"
  ],
  "notes": "牛丼 並盛 店内 税込498円; テイクアウト 税込489円."
 },
 {
  "source_id": "SRC-DLY-05",
  "topic": "Ăn uống",
  "provider": "Matsuya – trang chính thức lỗi 503; số liệu từ báo (moneypost)",
  "url": "https://www.moneypost.jp/1171864",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "Từ 13/10/2026",
  "source_type": "third_party",
  "confidence": "Medium",
  "affected_cost_items": [
   "FOOD-GYUDON-MATSUYA"
  ],
  "notes": "Trang chính thức matsuyafoods.co.jp trả 503. Báo: 松屋 牛めし並 480円 từ 13/10/2026 (trước 460円); すき家 並 480円 từ 8/7/2026."
 },
 {
  "source_id": "SRC-DLY-06",
  "topic": "Ăn uống",
  "provider": "Marugame Seimen (thông báo chính thức, qua snippet tìm kiếm)",
  "url": "https://jp.marugame.com/synced-assets/hk3tmtofb/details.pdf",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "Từ 14/01/2026",
  "source_type": "official",
  "confidence": "Medium",
  "affected_cost_items": [
   "FOOD-UDON-MARUGAME"
  ],
  "notes": "Thông báo 29/12/2025: かけうどん(並) 420円→440円 từ 14/01/2026. PDF tải được nhưng không trích văn bản được (nén)."
 },
 {
  "source_id": "SRC-DLY-07",
  "topic": "Ăn uống",
  "provider": "pricey.jp (tổng hợp giá Ichiran)",
  "url": "https://pricey.jp/web/articles/4683",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "Thông tin 'tháng 6/2026'",
  "source_type": "third_party",
  "confidence": "Medium",
  "affected_cost_items": [
   "FOOD-RAMEN-ICHIRAN"
  ],
  "notes": "天然とんこつラーメン: 都内・主要都市 1,080円(税込), 地方店 980円; phụ phí đêm +100円 (22–6h, một số cửa hàng từ 4/2025). Trang chính thức không hiển thị giá."
 },
 {
  "source_id": "SRC-DLY-08",
  "topic": "Ăn uống",
  "provider": "pricey.jp / Impress Gourmet Watch (Sushiro)",
  "url": "https://pricey.jp/web/articles/4518",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "2022–2026",
  "source_type": "third_party",
  "confidence": "Medium",
  "affected_cost_items": [
   "FOOD-SUSHI-CONVEYOR"
  ],
  "notes": "Sushiro đĩa rẻ nhất: 郊外型120円, 準都市型130円, 都市型150円."
 },
 {
  "source_id": "SRC-DLY-09",
  "topic": "Ăn uống",
  "provider": "Impress Gourmet Watch (Kura Sushi)",
  "url": "https://gourmet.watch.impress.co.jp/docs/news/2134100.html",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "Từ 04/09/2026",
  "source_type": "third_party",
  "confidence": "Medium",
  "affected_cost_items": [
   "FOOD-SUSHI-CONVEYOR"
  ],
  "notes": "Kura: giá thấp nhất 115→110円, 120→115, 130→125, 150→145円 từ 4/9/2026."
 },
 {
  "source_id": "SRC-DLY-10",
  "topic": "Ăn uống",
  "provider": "Yomuno / JPrime (Saizeriya) – tổng hợp tìm kiếm",
  "url": "search:サイゼリヤ ミラノ風ドリア 価格 2026 税込",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "Bài 11/08/2026",
  "source_type": "third_party",
  "confidence": "Low",
  "affected_cost_items": [
   "FOOD-FAMILY-SAIZERIYA"
  ],
  "notes": "ミラノ風ドリア 300円(税込) theo bài Yomuno 11/8/2026; JPrime: kế hoạch tăng trung bình 6% (chưa rõ ngày/giá mới). Trang menu chính thức redirect sang book.saizeriya.co.jp (không đọc)."
 },
 {
  "source_id": "SRC-DLY-100",
  "topic": "eSIM",
  "provider": "Airalo (official)",
  "url": "https://www.airalo.com/japan-esim",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Tại ngày truy cập",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "CONN-ESIM-AIRALO"
  ],
  "notes": "Japan unlimited: 7 ngày US$26.50; 10 ngày US$34.50; 5 ngày $17.00; 15 ngày $48.00. Không hiển thị gói GB cố định."
 },
 {
  "source_id": "SRC-DLY-101",
  "topic": "eSIM",
  "provider": "Holafly (official)",
  "url": "https://esim.holafly.com/esim-japan/",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Tại ngày truy cập",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "CONN-ESIM-HOLAFLY"
  ],
  "notes": "7 ngày '$ 27.50USD'; 10 ngày '$ 36.50USD' (unlimited)."
 },
 {
  "source_id": "SRC-DLY-102",
  "topic": "eSIM",
  "provider": "Ubigi (official)",
  "url": "https://cellulardata.ubigi.com/rates-and-coverage/japan-data-plans/japan-10gb-30-days",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Tại ngày truy cập",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "CONN-ESIM-UBIGI"
  ],
  "notes": "'eSIM • JAPAN • 10GB • 30 days • US$16.50'. Trang so sánh: Airalo $18, Saily $18 cho gói tương đương."
 },
 {
  "source_id": "SRC-DLY-103",
  "topic": "eSIM",
  "provider": "Saily (official)",
  "url": "https://saily.com/esim-japan/",
  "access_status": "Blocked",
  "verified_at": "2026-11-04",
  "validity_period": "—",
  "source_type": "official",
  "confidence": "Low",
  "affected_cost_items": [
   "CONN-ESIM-SAILY"
  ],
  "notes": "HTTP 403. Chỉ có số tham chiếu trên trang Ubigi: Saily 10GB/30d ~US$18 (bên thứ ba)."
 },
 {
  "source_id": "SRC-DLY-104",
  "topic": "eSIM",
  "provider": "MoMo (ví điện tử VN – trang eSIM du lịch Nhật)",
  "url": "https://www.momo.vn/esim-du-lich/khu-vuc/nhat-ban",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Tại ngày truy cập (giá khuyến mãi)",
  "source_type": "official",
  "confidence": "Medium",
  "affected_cost_items": [
   "CONN-ESIM-MOMO"
  ],
  "notes": "10GB/10 ngày 172.000đ (gốc 277.000đ); 20GB/10 ngày 296.000đ (gốc 427.000đ); Unlimited 7 ngày 347.000đ; Unlimited 10 ngày 435.000đ (gốc 574.400đ). Không ghi nhà mạng."
 },
 {
  "source_id": "SRC-DLY-105",
  "topic": "Pocket WiFi",
  "provider": "Japan Wireless (official)",
  "url": "https://www.japan-wireless.com/",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Tại ngày truy cập",
  "source_type": "official",
  "confidence": "Medium",
  "affected_cost_items": [
   "CONN-WIFI-POCKET"
  ],
  "notes": "'Truly Unlimited Pocket WiFi - The ONE Plan' From US $4.7/day. Trang bảng giá render bằng JS (không đọc được tổng 7–10 ngày)."
 },
 {
  "source_id": "SRC-DLY-106",
  "topic": "Pocket WiFi",
  "provider": "MATCHA (review Ninja WiFi)",
  "url": "https://matcha-jp.com/jp/9445",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "Từ 2023",
  "source_type": "third_party",
  "confidence": "Low",
  "affected_cost_items": [
   "CONN-WIFI-POCKET"
  ],
  "notes": "NINJA WiFi 3GB/ngày 770円/ngày (sau điều chỉnh 2023)."
 },
 {
  "source_id": "SRC-DLY-11",
  "topic": "Ăn uống",
  "provider": "Yayoiken (official menu – trang hiển thị menu khu vực Hokkaido)",
  "url": "https://www.yayoiken.com/menu_list/index/1",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Giá hiện hành tại ngày truy cập",
  "source_type": "official",
  "confidence": "Medium",
  "affected_cost_items": [
   "FOOD-TEISHOKU-YAYOIKEN"
  ],
  "notes": "しょうが焼定食890円, 肉野菜炒め定食990円, チキン南蛮定食990円, サバの塩焼定食1,090円 (menu Hokkaido; Kansai/Hokuriku có thể khác nhẹ)."
 },
 {
  "source_id": "SRC-DLY-110",
  "topic": "Bảo hiểm",
  "provider": "PJICO – Biểu phí bảo hiểm du lịch quốc tế (PDF chính thức)",
  "url": "https://www.pjico.com.vn/wp-content/uploads/2023/11/B%E1%BA%A3ng-quy%E1%BB%81n-l%E1%BB%A3i-b%E1%BA%A3o-hi%E1%BB%83m-Du-l%E1%BB%8Bch-qu%E1%BB%91c-t%E1%BA%BF.pdf",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Tài liệu đăng 11/2023",
  "source_type": "official",
  "confidence": "Medium",
  "affected_cost_items": [
   "INS-PJICO"
  ],
  "notes": "Đơn vị USD/EUR. '*Châu Á: Không gồm Nhật Bản' → Nhật dùng cột Toàn cầu. Cho tới 8 ngày – Toàn cầu: A(20k)10, B(30k)11, C(50k)12, D(70k)14, E(100k)19. Cho tới 15 ngày – Toàn cầu: 15/16/19/22/35. Gia đình = 2× cá nhân."
 },
 {
  "source_id": "SRC-DLY-111",
  "topic": "Bảo hiểm",
  "provider": "Bảo Long – Brochure Bảo hiểm Du lịch Toàn cầu (PDF chính thức)",
  "url": "https://baolonginsurance.com.vn/Data/Sites/1/media/bao hiem ca nhan/bh-du-lich/brochure-du-lich-quoc-te.pdf",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Không ghi ngày hiệu lực",
  "source_type": "official",
  "confidence": "Medium",
  "affected_cost_items": [
   "INS-BAOLONG"
  ],
  "notes": "Đơn vị 1.000đ. Vùng 'Châu Á ... trừ Nhật' → Nhật thuộc Toàn cầu. Toàn cầu 7–10 ngày cá nhân: Bạc 289, Vàng 510, Kim Cương 731 (nghìn đ); 11–14 ngày: 357/629/901. Quyền lợi tối đa 1/2/3 tỷ đ."
 },
 {
  "source_id": "SRC-DLY-112",
  "topic": "Bảo hiểm",
  "provider": "AAA Assurance (trang sản phẩm)",
  "url": "https://aaa.com.vn/chi-tiet-bao-hiem-du-lich-nuoc-ngoai",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Tại ngày truy cập",
  "source_type": "official",
  "confidence": "Low",
  "affected_cost_items": [
   "INS-AAA"
  ],
  "notes": "'Từ 9.240 VND/1 ngày, tùy khu vực bảo hiểm'; số tiền BH châu Á 210.000.000đ. Không có bảng theo gói."
 },
 {
  "source_id": "SRC-DLY-113",
  "topic": "Bảo hiểm",
  "provider": "Bảo Việt / Liberty / PVI / BIC / MSIG / PTI",
  "url": "https://baovietonline.com.vn/",
  "access_status": "Error",
  "verified_at": "2026-11-04",
  "validity_period": "—",
  "source_type": "official",
  "confidence": "Low",
  "affected_cost_items": [
   "INS-OTHERS"
  ],
  "notes": "Bảo Việt: file quyền lợi redirect sang baovietonline (báo giá online); Liberty brochure 403; PTI PDF 404; PVI/BIC/MSIG: không tìm thấy bảng phí công khai (cần báo giá online)."
 },
 {
  "source_id": "SRC-DLY-114",
  "topic": "Bảo hiểm",
  "provider": "helloroam (blog)",
  "url": "https://helloroam.com/vi-vn/blog/bao-hiem-du-lich-quoc-te-2026-huong-dan-toan-dien-cho-nguoi-viet-di-nuoc-ngoai",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "2026",
  "source_type": "third_party",
  "confidence": "Low",
  "affected_cost_items": [
   "INS-RANGE"
  ],
  "notes": "Ước tính phí cho chuyến Nhật 7–10 ngày ~180.000–400.000đ (blog quảng cáo)."
 },
 {
  "source_id": "SRC-DLY-12",
  "topic": "Ăn uống",
  "provider": "pricey.jp / Yomuno (7-Eleven onigiri)",
  "url": "search:セブンイレブン おにぎり 価格 2026 税込 ツナマヨ",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "Từ 16/02/2026",
  "source_type": "third_party",
  "confidence": "Medium",
  "affected_cost_items": [
   "FOOD-KONBINI-ONIGIRI"
  ],
  "notes": "手巻おにぎり ツナマヨネーズ 税抜182円(税込196円) từ 16/2/2026; 29 món tăng TB 9%. Không tìm thấy giá bento chính thức."
 },
 {
  "source_id": "SRC-DLY-120",
  "topic": "Phí thẻ",
  "provider": "Techcombank (blog chính thức, 26/10/2026)",
  "url": "https://techcombank.com/thong-tin/blog/phi-chuyen-doi-ngoai-te",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Bài ngày 26/10/2026",
  "source_type": "official",
  "confidence": "Medium",
  "affected_cost_items": [
   "MONEY-CARD-TCB"
  ],
  "notes": "Thẻ tín dụng: Priority Visa Signature/Visa Signature 1,1%; Spark 2,59%; Everyday & Visa Eco 2,95%. Thẻ thanh toán: Visa Eco 1,4%; Priority 0,4%; Platinum 2,39%; Private miễn phí. Phí tối thiểu thẻ tín dụng 5.500đ (<100k) / 9.900đ. 'có thể thay đổi'."
 },
 {
  "source_id": "SRC-DLY-121",
  "topic": "Phí thẻ",
  "provider": "Techcombank (thông báo phí quản lý chuyển đổi chi tiêu ngoại tệ Visa)",
  "url": "https://techcombank.com/thong-tin/thong-bao/thong-bao-dieu-chinh-chi-phi-quan-ly-chuyen-doi-chi-tieu-ngoai-te-cua-the-visa-phat-hanh-boi-techcombank",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "Không rõ ngày hiệu lực",
  "source_type": "official",
  "confidence": "Low",
  "affected_cost_items": [
   "MONEY-CARD-TCB"
  ],
  "notes": "3,49% giá trị giao dịch (gồm VAT) cho thẻ tín dụng & ghi nợ Visa (snippet)."
 },
 {
  "source_id": "SRC-DLY-122",
  "topic": "Phí thẻ",
  "provider": "VNBA (tin VPBank)",
  "url": "https://vnba.org.vn/vi/vpbank-dieu-chinh-bieu-phi-the-tin-dung-quoc-te-15728.htm",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "Từ 26/10/2024",
  "source_type": "third_party",
  "confidence": "Low",
  "affected_cost_items": [
   "MONEY-CARD-VPB"
  ],
  "notes": "Giao dịch VNĐ tại nước ngoài: 1% (chưa VAT), tối thiểu 10.000đ cho giao dịch <1 triệu. Không có tỷ lệ phí chuyển đổi ngoại tệ."
 },
 {
  "source_id": "SRC-DLY-123",
  "topic": "Phí thẻ",
  "provider": "Vietcombank",
  "url": "https://www.vietcombank.com.vn/",
  "access_status": "Error",
  "verified_at": "2026-11-04",
  "validity_period": "—",
  "source_type": "official",
  "confidence": "Low",
  "affected_cost_items": [
   "MONEY-CARD-VCB"
  ],
  "notes": "Không tìm thấy biểu phí % giao dịch ngoại tệ hiện hành."
 },
 {
  "source_id": "SRC-DLY-124",
  "topic": "ATM Nhật",
  "provider": "Seven Bank (official – thẻ nước ngoài)",
  "url": "https://www.sevenbank.co.jp/intlcard/service.html",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Hiện hành",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "MONEY-ATM-7BANK"
  ],
  "notes": "'海外発行カードでの１回の引出限度額は10万円です' (từ dải từ 3万円). Phí: '海外発行カードのブランドにより手数料が異なります' (không ghi số)."
 },
 {
  "source_id": "SRC-DLY-125",
  "topic": "ATM Nhật",
  "provider": "Wise / you.co / ATM guides (bên thứ ba)",
  "url": "https://wise.com/us/blog/atms-in-japan",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "2026",
  "source_type": "third_party",
  "confidence": "Low",
  "affected_cost_items": [
   "MONEY-ATM-7BANK",
   "MONEY-ATM-JPPOST"
  ],
  "notes": "Seven Bank 110–220円/lần (tùy mạng thẻ); JP Post 220円/lần, giới hạn 50,000円/lần."
 },
 {
  "source_id": "SRC-DLY-126",
  "topic": "Thuế/miễn thuế",
  "provider": "Japan Tourism Agency – trang cho du khách về リファンド方式",
  "url": "https://www.mlit.go.jp/kankocho/tax-free/page01_000001_00021.html",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Từ 01/11/2026",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "MISC-TAXFREE-REFUND"
  ],
  "notes": "'2026年11月１日購入分から…出国時に空海港（税関）で…確認された後に消費税相当額を返金する「リファンド方式」に移行'. Tối thiểu 5,000円(税抜)/cửa hàng/ngày; xác nhận hải quan trong 90 ngày; không giới hạn tiền với hàng tiêu hao nhưng không được dùng tại Nhật."
 },
 {
  "source_id": "SRC-DLY-13",
  "topic": "Ăn uống",
  "provider": "EDINET DB (tóm tắt IR Doutor Nichires)",
  "url": "https://edinetdb.jp/company/E03518/presentations/",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "Từ 23/07/2026",
  "source_type": "third_party",
  "confidence": "Medium",
  "affected_cost_items": [
   "FOOD-CAFE-DOUTOR"
  ],
  "notes": "ブレンドコーヒー(S) 280円→300円 từ 23/07/2026 (1.203 cửa hàng). Chưa xác nhận là giá đã gồm thuế."
 },
 {
  "source_id": "SRC-DLY-130",
  "topic": "Tủ khóa",
  "provider": "Kintetsu (official coin locker)",
  "url": "https://www.kintetsu.co.jp/gyoumu/coinlocker/",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "8/2026",
  "source_type": "official",
  "confidence": "Medium",
  "affected_cost_items": [
   "MISC-COINLOCKER"
  ],
  "notes": "Các ga chính Kintetsu: 小400–600, 中400–700, 大600–1,000, 特大800–1,500円/ngày (bản 12/8/2026)."
 },
 {
  "source_id": "SRC-DLY-131",
  "topic": "Giặt",
  "provider": "financial-field / electrolux (bên thứ ba)",
  "url": "https://financial-field.com/household/entry-305334",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "—",
  "source_type": "third_party",
  "confidence": "Low",
  "affected_cost_items": [
   "MISC-LAUNDRY"
  ],
  "notes": "Máy sấy ~100円/10 phút; ví dụ máy giặt 300円 + sấy 100円 = 400円/lần; quần áo cần sấy 20–30 phút (200–300円)."
 },
 {
  "source_id": "SRC-DLY-14",
  "topic": "Ăn uống",
  "provider": "Bài tổng hợp (docomo ichioshi) – Starbucks Japan",
  "url": "https://ichioshi.smt.docomo.ne.jp/articles/common/492224",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "Giá 04/2023 (cũ)",
  "source_type": "third_party",
  "confidence": "Low",
  "affected_cost_items": [
   "FOOD-CAFE-STARBUCKS"
  ],
  "notes": "Drip coffee Short 350円, Tall 390円 (thời điểm 4/2023). Có đợt tăng giá 18/02/2026 nhưng không đọc được số mới. Trang chính thức không hiển thị giá."
 },
 {
  "source_id": "SRC-DLY-140",
  "topic": "Quà",
  "provider": "LNEWS (551 Horai tăng giá)",
  "url": "https://www.lnews.jp/2026/08/s0819703.html",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "Từ 01/09/2026",
  "source_type": "third_party",
  "confidence": "Medium",
  "affected_cost_items": [
   "SHOP-551-HORAI"
  ],
  "notes": "豚まん 10個入 2,300円→2,500円 từ 1/9/2026; 2個入 không có trong bảng."
 },
 {
  "source_id": "SRC-DLY-141",
  "topic": "Quà",
  "provider": "trvlogue (blog) – 551 KIX",
  "url": "https://www.trvlogue.com/ja/551-horai-kansai-airport",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "2026",
  "source_type": "third_party",
  "confidence": "Low",
  "affected_cost_items": [
   "SHOP-551-HORAI"
  ],
  "notes": "関西空港店 豚まん 2個 460円 (blog)."
 },
 {
  "source_id": "SRC-DLY-15",
  "topic": "Ăn uống",
  "provider": "Funliday / Walkerplus / Mapple (takoyaki Dotonbori)",
  "url": "https://www.funliday.com/posts/osaka-takoyaki/",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "2025–07/2026",
  "source_type": "third_party",
  "confidence": "Medium",
  "affected_cost_items": [
   "FOOD-STREET-TAKOYAKI"
  ],
  "notes": "Kukuru 本店 たこ焼き8個 960円 (Funliday, cập nhật 7/2026); わなか 8個 450円 (Walker, có thể cũ) / 650円 (Mapple, 道頓堀店)."
 },
 {
  "source_id": "SRC-DLY-16",
  "topic": "Ăn uống",
  "provider": "pricey.jp / Toyo Keizai (giá nước máy bán hàng tự động)",
  "url": "search:コカ・コーラ 自販機 500ml 価格 改定 2025 2026 税込",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "4/2026",
  "source_type": "third_party",
  "confidence": "Medium",
  "affected_cost_items": [
   "FOOD-VENDING-DRINK"
  ],
  "notes": "Coca-Cola Bottlers Japan: giá đề xuất PET 500ml 180→200円(税別) từ 1/10/2025; bài 4/2026: máy bán tự động 500ml 220円, konbini ~172円, siêu thị 90–130円. Có đợt tăng 1/9/2026 (+3.2–18.7%) chưa rõ giá."
 },
 {
  "source_id": "SRC-DLY-17",
  "topic": "Ăn uống",
  "provider": "Mapple / ikyu (Kyoto Arashiyama tofu kaiseki)",
  "url": "search:京都 懐石 ランチ 予算 相場 嵐山 湯豆腐",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "Cập nhật 9/2024",
  "source_type": "third_party",
  "confidence": "Low",
  "affected_cost_items": [
   "FOOD-SPECIAL-KYOTO-KAISEKI"
  ],
  "notes": "松籟庵 豆腐懐石 松葉4,104円 / 松籟4,968円 / 松風6,264円(昼) (2024). Nhà hàng ryotei khác ~6.000–12.000円 (khoảng giá trên ikyu)."
 },
 {
  "source_id": "SRC-DLY-18",
  "topic": "Ăn uống",
  "provider": "Mapple (Fukui Echizen oroshi soba)",
  "url": "search:越前おろしそば 価格 福井 名店",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "2024–2025",
  "source_type": "third_party",
  "confidence": "Low",
  "affected_cost_items": [
   "FOOD-SPECIAL-ECHIZEN-SOBA"
  ],
  "notes": "宿布屋 おろしそば540円; 佐佳枝亭 おろしそば750円, 天おろし1,300円; 見吉屋 あげおろし1,250–1,400円; そば蔵谷川 1,100円."
 },
 {
  "source_id": "SRC-DLY-19",
  "topic": "Ăn uống",
  "provider": "Tìm kiếm Omicho Market kaisendon",
  "url": "search:近江町市場 海鮮丼 価格 相場 2026",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "—",
  "source_type": "third_party",
  "confidence": "Low",
  "affected_cost_items": [
   "FOOD-SPECIAL-KANAZAWA-KAISENDON"
  ],
  "notes": "Không tìm được giá cụ thể; chỉ có 'từ dưới 1.000円 đến loại cao cấp' (井ノ弥). → UNVERIFIED."
 },
 {
  "source_id": "SRC-DLY-20",
  "topic": "Ăn uống (thống kê)",
  "provider": "Japan Tourism Agency – インバウンド消費動向調査 2025年暦年(確報) 概要",
  "url": "https://www.mlit.go.jp/kankocho/content/002020046.pdf",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Năm 2025",
  "source_type": "statistics",
  "confidence": "High",
  "affected_cost_items": [
   "FOOD-STAT-JTA-VN"
  ],
  "notes": "図表6 (観光・レジャー目的, 一般客): ベトナム 190,328円/人; 宿泊費68,537; 飲食費41,600; 交通費18,804; 娯楽等サービス費5,198; 買物代56,188; 平均泊数6.6泊. 全国籍: 224,583; 飲食費48,777; 7.1泊. 図表5 (全目的): ベトナム 303,379; 飲食費70,593; 45.3泊."
 },
 {
  "source_id": "SRC-DLY-21",
  "topic": "Ăn uống (thống kê)",
  "provider": "Japan Tourism Agency – 2026年7-9月期 1次速報",
  "url": "https://www.mlit.go.jp/kankocho/content/002027752.pdf",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Q3/2026 (sơ bộ)",
  "source_type": "statistics",
  "confidence": "Medium",
  "affected_cost_items": [
   "FOOD-STAT-JTA-VN"
  ],
  "notes": "Toàn bộ quốc tịch: 233,677円/人 (+6.1%); ベトナム 356,605円/人 (+6.4%) (全目的, gồm lưu trú dài)."
 },
 {
  "source_id": "SRC-DLY-30",
  "topic": "Tham quan",
  "provider": "museum.or.jp (lịch triển lãm Osaka Castle) + Osaka City",
  "url": "https://www.museum.or.jp/event/125969",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "2026",
  "source_type": "third_party",
  "confidence": "Medium",
  "affected_cost_items": [
   "ATT-OSA-21"
  ],
  "notes": "天守閣入館料: 大人1,200円, 大学生/高校生600円; 9:00–18:00. Blog: tăng từ 600→1,200円 tháng 4/2025 (chưa xác minh). Trang chính thức osakacastle.net không hiện giá; vé web: ars-osakacastle.triplabo.jp."
 },
 {
  "source_id": "SRC-DLY-31",
  "topic": "Tham quan",
  "provider": "Umeda Sky Building official (giờ) + osaka-info.jp/Walkerplus (giá)",
  "url": "https://www.skybldg.co.jp/",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "2026",
  "source_type": "third_party",
  "confidence": "Medium",
  "affected_cost_items": [
   "ATT-OSA-11"
  ],
  "notes": "Official: 9:30–22:30 (vào cuối 22:00). Giá: nhiều nguồn ghi 大人2,000円; mua trước 1,800円 (sự kiện hè 2026). Trang giá vé chính thức (asoview) không đọc."
 },
 {
  "source_id": "SRC-DLY-32",
  "topic": "Tham quan",
  "provider": "Tsutenkaku official",
  "url": "https://www.tsutenkaku.co.jp/annai/index.html",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Từ 04/2026",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "ATT-OSA-12"
  ],
  "notes": "一般展望台 個人料金 1,500円; 12/30/2026–1/3/2027: 1,800円. 9:00–21:45 (vào cuối 21:15). Trang chủ: '4月からの利用料金変更'. Walkerplus lại ghi 一般+特別展望台 1,500円 từ 1/4/2026 (mâu thuẫn) – ưu tiên trang chính thức."
 },
 {
  "source_id": "SRC-DLY-33",
  "topic": "Tham quan",
  "provider": "Kaiyukan official + Walkerplus",
  "url": "https://www.kaiyukan.com/info/ticket/kaiyukan/",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "2026",
  "source_type": "third_party",
  "confidence": "Medium",
  "affected_cost_items": [
   "ATT-OSA-23"
  ],
  "notes": "Official: giá biến động theo ngày ('掲載料金は「大人料金」'), khuyến nghị e-ticket định ngày, có bán tại quầy. Không đọc được lịch giá. Walkerplus/ bên thứ ba: 大人(16+) 2,700円〜; dải 2,700–3,500円."
 },
 {
  "source_id": "SRC-DLY-34",
  "topic": "Tham quan",
  "provider": "Walkerplus (Tennoji Zoo) + PDF chính thức 2023",
  "url": "https://www.walkerplus.com/spot/ar0727s03803/price.html",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "4/2026",
  "source_type": "third_party",
  "confidence": "Medium",
  "affected_cost_items": [
   "ATT-OSA-15"
  ],
  "notes": "入園料 大人500円, 小中学生200円."
 },
 {
  "source_id": "SRC-DLY-35",
  "topic": "Tham quan",
  "provider": "Walkerplus (Cup Noodles Museum Osaka Ikeda)",
  "url": "https://www.walkerplus.com/spot/ar0727s06438/price.html",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "~7/2026",
  "source_type": "third_party",
  "confidence": "Medium",
  "affected_cost_items": [
   "ATT-OSA-10"
  ],
  "notes": "入館無料; マイカップヌードルファクトリー 1食500円 (整理券 trong ngày); チキンラーメンファクトリー 中学生以上1,200円 (cần đặt). Nghỉ thứ Ba."
 },
 {
  "source_id": "SRC-DLY-36",
  "topic": "Tham quan",
  "provider": "All About / museum.or.jp (Osaka Museum of History)",
  "url": "https://news.allabout.co.jp/articles/o/119340/",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "5/2026",
  "source_type": "third_party",
  "confidence": "Medium",
  "affected_cost_items": [
   "ATT-OSA-20"
  ],
  "notes": "常設展 大人600円, 高大生400円; nghỉ thứ Ba."
 },
 {
  "source_id": "SRC-DLY-37",
  "topic": "Tham quan",
  "provider": "Osaka Prefecture (thông báo phí Minoh Park)",
  "url": "https://www.pref.osaka.lg.jp/houbun/reiki/reiki_honbun/k201RG00002178.html",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "Từ 01/04/2022",
  "source_type": "official",
  "confidence": "Medium",
  "affected_cost_items": [
   "ATT-OSA-17"
  ],
  "notes": "昆虫館 個人 大人280円, 団体200円; 中学生以下無料."
 },
 {
  "source_id": "SRC-DLY-40",
  "topic": "Tham quan",
  "provider": "Kiyomizu-dera official + nguồn thứ ba",
  "url": "https://www.kiyomizudera.or.jp/visit/",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "2026",
  "source_type": "third_party",
  "confidence": "Medium",
  "affected_cost_items": [
   "ATT-KYO-22"
  ],
  "notes": "Official: 秋の夜間特別拝観 21–30/11/2026; 成就院特別拝観料 大人600円. Phí thường 大人500円 (nhiều nguồn thứ ba; trang chính thức không hiển thị số)."
 },
 {
  "source_id": "SRC-DLY-41",
  "topic": "Tham quan",
  "provider": "Kinkaku-ji official (giờ) + nguồn thứ ba (giá)",
  "url": "https://www.shokoku-ji.jp/kinkakuji/",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "2026",
  "source_type": "third_party",
  "confidence": "Medium",
  "affected_cost_items": [
   "ATT-KYO-40"
  ],
  "notes": "Official: 拝観時間 9:00–17:00. Giá 大人(高校生以上)500円 theo airtrip/mapple; một nguồn cũ ghi 400円. Có 'おまいりPay' (thẻ) từ 28/9/2026."
 },
 {
  "source_id": "SRC-DLY-42",
  "topic": "Tham quan",
  "provider": "Tofuku-ji official 拝観案内",
  "url": "https://tofukuji.jp/guide/",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Mùa thu 14/11–06/12/2026",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "ATT-KYO-10"
  ],
  "notes": "通天橋・開山堂 大人: 通常期600円, 秋期1,000円 (11/14–12/6). 本坊庭園 500円, '令和8年11月1日より600円'. Không cần đặt cho khách thường; 早朝/夜間貸切拝観 cần đăng ký trước."
 },
 {
  "source_id": "SRC-DLY-43",
  "topic": "Tham quan",
  "provider": "Tenryu-ji official",
  "url": "https://www.tenryuji.com/visit/",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "2026",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "ATT-KYO-02"
  ],
  "notes": "庭園 高校生以上500円; 諸堂 +300円; 法堂「雲龍図」500円 riêng. Vườn 8:30–17:00."
 },
 {
  "source_id": "SRC-DLY-44",
  "topic": "Tham quan",
  "provider": "Nijo-jo Castle official",
  "url": "https://nijo-jocastle.city.kyoto.lg.jp/visit/fee/",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "2026",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "ATT-KYO-43"
  ],
  "notes": "入城券+二の丸御殿観覧券 一般1,300円; 本丸御殿 1,000円 (không gồm vé vào; 事前予約制, bán từ 30 ngày trước)."
 },
 {
  "source_id": "SRC-DLY-45",
  "topic": "Tham quan",
  "provider": "Nguồn thứ ba (Byodo-in)",
  "url": "https://koyo.walkerplus.com/detail/ar0726e207747/data.html",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "9/2025",
  "source_type": "third_party",
  "confidence": "Medium",
  "affected_cost_items": [
   "ATT-KYO-16"
  ],
  "notes": "庭園+鳳翔館 大人700円; 鳳凰堂内部 thêm ~300円 (tiền mặt, theo 1 hướng dẫn), vé theo giờ, tại chỗ, không đặt trước; từ 16/10/2026 sức chứa 35 người/lượt; không có 夜間拝観 mùa thu 2026."
 },
 {
  "source_id": "SRC-DLY-46",
  "topic": "Tham quan",
  "provider": "Jeepe / Rurubu (Kurama-dera)",
  "url": "https://rurubu.jp/andmore/spot/80026307",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "—",
  "source_type": "third_party",
  "confidence": "Medium",
  "affected_cost_items": [
   "ATT-KYO-08"
  ],
  "notes": "愛山費 500円; 霊宝殿 200円; cáp treo ~200円 một chiều (寄進)."
 },
 {
  "source_id": "SRC-DLY-47",
  "topic": "Tham quan",
  "provider": "Rurubu / Jeepe (Enryaku-ji)",
  "url": "https://rurubu.jp/andmore/spot/20000773",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "2025–2026",
  "source_type": "third_party",
  "confidence": "Medium",
  "affected_cost_items": [
   "ATT-KYO-06"
  ],
  "notes": "巡拝料(東塔・西塔・横川共通) 大人1,000円; 国宝殿 500円 riêng."
 },
 {
  "source_id": "SRC-DLY-48",
  "topic": "Tham quan",
  "provider": "Kyoto National Museum official",
  "url": "https://www.kyohaku.go.jp/jp/visit/info/",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "06/10–29/11/2026",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "ATT-KYO-14"
  ],
  "notes": "特別展「源氏物語 王朝のかがやき」10/6–11/29/2026: 一般2,200円 (前売・団体2,000円). 名品ギャラリー 700円 nhưng KHÔNG mở riêng trong thời gian đặc biệt triển. Nghỉ thứ Hai."
 },
 {
  "source_id": "SRC-DLY-49",
  "topic": "Tham quan",
  "provider": "Kyoto Railway Museum (official JS-only) + đại lý",
  "url": "https://www.kyotorailwaymuseum.jp/",
  "access_status": "JS-only",
  "verified_at": "2026-11-04",
  "validity_period": "—",
  "source_type": "third_party",
  "confidence": "Low",
  "affected_cost_items": [
   "ATT-KYO-47"
  ],
  "notes": "Trang chính thức không render. KKday/ActivityJapan: vé 一般 'từ 1,500円' (giá đại lý, không phải giá chính thức)."
 },
 {
  "source_id": "SRC-DLY-50",
  "topic": "Tham quan",
  "provider": "Kyoto Aquarium (press release chính thức, qua snippet)",
  "url": "https://www.kyoto-aquarium.com/wp/wp-content/uploads/2025/11/press_20251201.pdf",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "Từ 10/02/2026",
  "source_type": "official",
  "confidence": "Medium",
  "affected_cost_items": [
   "ATT-KYO-48"
  ],
  "notes": "改定前 2,400円 → 改定後(2026/2/10～) 大人(大学生含む) 2,600円; 高校生2,000円; 中小1,400円; 幼児900円."
 },
 {
  "source_id": "SRC-DLY-51",
  "topic": "Tham quan",
  "provider": "Kitano Tenmangu official",
  "url": "https://kitanotenmangu.or.jp/",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "31/10–06/12/2026",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "ATT-KYO-37"
  ],
  "notes": "史跡御土居のもみじ苑: 令和8年10月31日～12月6日; 大人(中学生以上)1,500円, 小人700円; 9:00–16:00; ライトアップ 11/13–12/6 đến 20:00. (Bên thứ ba: kèm trà bánh – trang chính thức không nêu.)"
 },
 {
  "source_id": "SRC-DLY-52",
  "topic": "Tham quan",
  "provider": "watabi.org (blog) – To-ji",
  "url": "https://watabi.org/articles/toji-autumn-illumination-2026",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "31/10–13/12/2026",
  "source_type": "third_party",
  "confidence": "Low",
  "affected_cost_items": [
   "ATT-KYO-49"
  ],
  "notes": "夜間特別拝観 2026: 18:00–21:30, 大人1,000円, không cần đặt (blog). Giá ban ngày mùa thu 2026 không tìm được (2025: 600円)."
 },
 {
  "source_id": "SRC-DLY-53",
  "topic": "Tham quan",
  "provider": "asoview (Monkey Park Iwatayama)",
  "url": "https://www.asoview.com/note/5317/",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "Không rõ ngày",
  "source_type": "third_party",
  "confidence": "Low",
  "affected_cost_items": [
   "ATT-KYO-19"
  ],
  "notes": "大人(16歳以上)800円. Trang chính thức monkeypark.jp lỗi chứng chỉ."
 },
 {
  "source_id": "SRC-DLY-54",
  "topic": "Tham quan",
  "provider": "Walkerplus (Kyoto International Manga Museum)",
  "url": "https://www.walkerplus.com/spot/ar0726s03577/price.html",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "1/2026",
  "source_type": "third_party",
  "confidence": "Medium",
  "affected_cost_items": [
   "ATT-KYO-26"
  ],
  "notes": "大人1,200円, 中高生400円, 小学生200円."
 },
 {
  "source_id": "SRC-DLY-55",
  "topic": "Tham quan",
  "provider": "happyell / nguồn thứ ba (Shoseien)",
  "url": "https://happyell.co.jp/spot/shouseien",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "—",
  "source_type": "third_party",
  "confidence": "Medium",
  "affected_cost_items": [
   "ATT-KYO-44"
  ],
  "notes": "庭園維持寄付金 大人700円以上."
 },
 {
  "source_id": "SRC-DLY-56",
  "topic": "Tham quan",
  "provider": "Walkerplus (Hakuryu-en)",
  "url": "https://summer.walkerplus.com/odekake/detail/ar0726s77131/",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "—",
  "source_type": "third_party",
  "confidence": "Low",
  "affected_cost_items": [
   "ATT-KYO-04"
  ],
  "notes": "Chỉ mở mùa hoa/lá đỏ; vé tại chỗ + 予約観覧 50 người/ngày. Không tìm thấy phí."
 },
 {
  "source_id": "SRC-DLY-57",
  "topic": "Tham quan",
  "provider": "Walkerplus (Mirei Shigemori Garden Museum)",
  "url": "https://summer.walkerplus.com/odekake/detail/ar0726s78397/data.html",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "—",
  "source_type": "third_party",
  "confidence": "Medium",
  "affected_cost_items": [
   "ATT-KYO-01"
  ],
  "notes": "見学 1,000円; 要予約 (trước 17:00 ngày hôm trước); nghỉ T2, T5 (bất định)."
 },
 {
  "source_id": "SRC-DLY-58",
  "topic": "Tham quan",
  "provider": "Airtrip (Arashiyama Yusai-tei)",
  "url": "https://www.airtrip.jp/travel-column/27990",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "2024",
  "source_type": "third_party",
  "confidence": "Low",
  "affected_cost_items": [
   "ATT-KYO-03"
  ],
  "notes": "Mùa lá đỏ cao điểm (2024: 16/11–1/12) hoàn toàn đặt trước qua web chính thức. Không có giá."
 },
 {
  "source_id": "SRC-DLY-59",
  "topic": "Tham quan",
  "provider": "Walkerplus / museum.or.jp (Ryozen Museum)",
  "url": "https://summer.walkerplus.com/odekake/detail/ar0726s50422/data.html",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "2026",
  "source_type": "third_party",
  "confidence": "Medium",
  "affected_cost_items": [
   "ATT-KYO-35"
  ],
  "notes": "大人1,000円; chỉ tiền mặt; kế hoạch năm FY2026 có 'tăng phí vào cửa' (chưa rõ số)."
 },
 {
  "source_id": "SRC-DLY-60",
  "topic": "Tham quan",
  "provider": "artagenda (Kyoto City KYOCERA Museum – Collection Room)",
  "url": "https://www.artagenda.jp/museum/detail/378",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "Không rõ ngày",
  "source_type": "third_party",
  "confidence": "Low",
  "affected_cost_items": [
   "ATT-KYO-20"
  ],
  "notes": "コレクションルーム 一般: 市内在住520円, 市外730円."
 },
 {
  "source_id": "SRC-DLY-61",
  "topic": "Tham quan",
  "provider": "Nguồn thứ ba (Fushimi Inari)",
  "url": "https://www.ana.co.jp/ja/at/japan-travel-planner/kyoto/0000002.html",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "—",
  "source_type": "third_party",
  "confidence": "Medium",
  "affected_cost_items": [
   "ATT-KYO-42"
  ],
  "notes": "Miễn phí, vào 24 giờ (ANA, các trang du lịch). Trang chính thức inari.jp không nêu phí trên trang chủ/FAQ."
 },
 {
  "source_id": "SRC-DLY-70",
  "topic": "Tham quan",
  "provider": "Todai-ji official 拝観時間・拝観料",
  "url": "https://www.todaiji.or.jp/information/haikan/",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Từ 01/04/2024",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "ATT-NAR-11"
  ],
  "notes": "大仏殿/法華堂/戒壇堂/東大寺ミュージアム: mỗi nơi 800円 (大学生以上); 大仏殿+ミュージアム 1,200円; 大仏殿 11–3月 8:00–17:00; chỉ tiền mặt."
 },
 {
  "source_id": "SRC-DLY-71",
  "topic": "Tham quan",
  "provider": "Walkerplus / Rurubu (Hase-dera)",
  "url": "https://summer.walkerplus.com/odekake/detail_e/ar0729e595068/data.html",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "2026",
  "source_type": "third_party",
  "confidence": "Medium",
  "affected_cost_items": [
   "ATT-NAR-05"
  ],
  "notes": "入山料 大人500円; 特別拝観 1,000円 riêng."
 },
 {
  "source_id": "SRC-DLY-72",
  "topic": "Tham quan",
  "provider": "Isuien – báo cáo sự nghiệp FY2022 (chính thức) + sự kiện 2/2025",
  "url": "https://www.isuien.or.jp/reports/2022/report.pdf",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "FY2022 / 2/2025",
  "source_type": "official",
  "confidence": "Medium",
  "affected_cost_items": [
   "ATT-NAR-01"
  ],
  "notes": "一般1,200円 (gồm 寧楽美術館); 2017 là 900円."
 },
 {
  "source_id": "SRC-DLY-73",
  "topic": "Tham quan",
  "provider": "YAMAP (nhật ký leo núi) – Wakakusayama",
  "url": "https://yamap.com/activities/48054559/article",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "5/2026",
  "source_type": "third_party",
  "confidence": "Low",
  "affected_cost_items": [
   "ATT-NAR-10"
  ],
  "notes": "入山料 150円/người (5/2026); mở cửa khoảng 3/thứ Bảy tuần 3 – 12/Chủ nhật tuần 2."
 },
 {
  "source_id": "SRC-DLY-80",
  "topic": "Tham quan",
  "provider": "Kenroku-en official 利用案内",
  "url": "https://shiro-niwa.pref.ishikawa.lg.jp/kenrokuen-garden/info.html",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Hiện hành",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "ATT-KNZ-18"
  ],
  "notes": "大人(18歳以上)320円; 団体250円; 10/16–2月末 8:00–17:00 (vào cuối 16:30); 早朝無料入園 11/1–2月末 6:00–7:45."
 },
 {
  "source_id": "SRC-DLY-81",
  "topic": "Tham quan",
  "provider": "Kanazawa Castle Park official 料金",
  "url": "https://shiro-niwa.pref.ishikawa.lg.jp/kanazawa-castle/info/fee.php",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Hiện hành",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "ATT-KNZ-20"
  ],
  "notes": "菱櫓・五十間長屋・橋爪門続櫓 個人320円; 河北門・鼠多門 無料; 9:00–16:30."
 },
 {
  "source_id": "SRC-DLY-82",
  "topic": "Tham quan",
  "provider": "Walkerplus / Jorudan (Terashima Kurando)",
  "url": "https://koyo.walkerplus.com/detail/ar0517e478835/data.html",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "2025",
  "source_type": "third_party",
  "confidence": "Medium",
  "affected_cost_items": [
   "ATT-KNZ-12"
  ],
  "notes": "大人310円; 65歳以上210円; 高校生以下無料; 9:30–17:00."
 },
 {
  "source_id": "SRC-DLY-83",
  "topic": "Tham quan",
  "provider": "Walkerplus (Natadera)",
  "url": "https://www.walkerplus.com/spot/ar0517s30433/price.html",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "9/2025",
  "source_type": "third_party",
  "confidence": "Medium",
  "affected_cost_items": [
   "ATT-ISH-10"
  ],
  "notes": "拝観 大人(中学生以上)1,000円; sự kiện đêm 2025 'NAKED夜さんぽ' 2,000円."
 },
 {
  "source_id": "SRC-DLY-84",
  "topic": "Tham quan",
  "provider": "Jorudan / nap-camp (Notojima Aquarium)",
  "url": "https://sp.jorudan.co.jp/zoo_aqua/spot_1560.html",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "Cập nhật 4/8/2026",
  "source_type": "third_party",
  "confidence": "Medium",
  "affected_cost_items": [
   "ATT-ISH-02"
  ],
  "notes": "一般(高校生以上)1,890円; 中学生以下510円; 9:00–17:00 (3/20–11/30)."
 },
 {
  "source_id": "SRC-DLY-85",
  "topic": "Tham quan",
  "provider": "Walkerplus (Ishikawa Zoo)",
  "url": "https://www.walkerplus.com/spot/ar0517s14701/price.html",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "3/2026",
  "source_type": "third_party",
  "confidence": "Medium",
  "affected_cost_items": [
   "ATT-ISH-04"
  ],
  "notes": "大人840円; 中学生以下410円."
 },
 {
  "source_id": "SRC-DLY-90",
  "topic": "Tham quan",
  "provider": "Daihonzan Eiheiji official 参拝",
  "url": "https://daihonzan-eiheiji.com/sanpai.html",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Sau thông báo 15/3/2024",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "ATT-FUK-11"
  ],
  "notes": "拝観料 大人 '七百円' (700円); 受付 8:30–16:30."
 },
 {
  "source_id": "SRC-DLY-91",
  "topic": "Tham quan",
  "provider": "Fukui Prefectural Dinosaur Museum official 料金",
  "url": "https://www.dinosaur.pref.fukui.jp/guide/fee.html",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "FY2026",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "ATT-FUK-12"
  ],
  "notes": "常設展 一般1,000円; 化石研究体験+常設展 2,200円; '予約制となっております'; 9:00–17:00; nghỉ thứ Tư tuần 2 & 4 (11/11, 11/25/2026)."
 },
 {
  "source_id": "SRC-DLY-92",
  "topic": "Tham quan",
  "provider": "Walkerplus (Ichijodani Asakura Museum)",
  "url": "https://summer.walkerplus.com/odekake/detail_e/ar0518e608798/data.html",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "10/10–29/11/2026",
  "source_type": "third_party",
  "confidence": "Medium",
  "affected_cost_items": [
   "ATT-FUK-05"
  ],
  "notes": "博物館 一般700円 (テーマ展 thu 2026); phí 復原町並 không tìm được."
 },
 {
  "source_id": "SRC-DLY-93",
  "topic": "Tham quan",
  "provider": "Jorudan (Yokokan Garden light-up 2025)",
  "url": "https://sp.jorudan.co.jp/leaf/news/jrd_251024_2.html",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "Thu 2025",
  "source_type": "third_party",
  "confidence": "Low",
  "affected_cost_items": [
   "ATT-FUK-07"
  ],
  "notes": "入園料 220円 (thông tin sự kiện ライトアップ 2025)."
 },
 {
  "source_id": "SRC-FLT-01",
  "topic": "Google Flights SGN-KIX khứ hồi 25/11–02/12/2026",
  "provider": "Google Flights",
  "url": "https://www.google.com/travel/flights?curr=VND&hl=en&q=Flights%20from%20SGN%20to%20KIX%20on%202026-11-25%20through%202026-12-02",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 23:40 (giờ VN, UTC+7)",
  "validity_period": "quote-time only",
  "source_type": "metasearch",
  "confidence": "Medium",
  "affected_cost_items": [
   "FLT-SGN-KIX-ZH-RT-2026-11-25",
   "FLT-SGN-KIX-VJ-RT-ECO-2026-11-25",
   "FLT-SGN-KIX-VN-RT-2026-11-25"
  ],
  "notes": "Render qua headless Edge + CDP. Lần đầu đôi khi báo 'Oops, something went wrong', reload thì có 103 kết quả. Price insights: 'Prices are currently typical'. Chọn chiều đi VJ828 → chiều về VJ829 = 14.190.553; chọn VN320 → VN321 = 24.024.000 (lúc 23:45–23:46)."
 },
 {
  "source_id": "SRC-FLT-02",
  "topic": "Google Flights SGN-NRT khứ hồi 25/11–02/12/2026",
  "provider": "Google Flights",
  "url": "https://www.google.com/travel/flights?curr=VND&hl=en&q=Flights%20from%20SGN%20to%20NRT%20on%202026-11-25%20through%202026-12-02",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 23:47 (giờ VN, UTC+7)",
  "validity_period": "quote-time only",
  "source_type": "metasearch",
  "confidence": "Medium",
  "affected_cost_items": [
   "FLT-SGN-NRT-VJ-RT-ECO-2026-11-25",
   "FLT-SGN-NRT-VN-RT-2026-11-25"
  ],
  "notes": "98 kết quả; 'Prices are currently typical'."
 },
 {
  "source_id": "SRC-FLT-03",
  "topic": "Google Flights SGN-HND khứ hồi 25/11–02/12/2026",
  "provider": "Google Flights",
  "url": "https://www.google.com/travel/flights?curr=VND&hl=en&q=Flights%20from%20SGN%20to%20HND%20on%202026-11-25%20through%202026-12-02",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 23:48 (giờ VN, UTC+7)",
  "validity_period": "quote-time only",
  "source_type": "metasearch",
  "confidence": "Medium",
  "affected_cost_items": [
   "FLT-SGN-HND-VJ-RT-ECO-2026-11-25",
   "FLT-SGN-HND-JL-RT-2026-11-25",
   "FLT-SGN-HND-NH-RT-2026-11-25"
  ],
  "notes": "86 kết quả; 'typical'."
 },
 {
  "source_id": "SRC-FLT-04",
  "topic": "Google Flights SGN-KMQ (Komatsu) khứ hồi 25/11–02/12/2026",
  "provider": "Google Flights",
  "url": "https://www.google.com/travel/flights?curr=VND&hl=en&q=Flights%20from%20SGN%20to%20KMQ%20on%202026-11-25%20through%202026-12-02",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 23:49 (giờ VN, UTC+7)",
  "validity_period": "quote-time only",
  "source_type": "metasearch",
  "confidence": "Medium",
  "affected_cost_items": [
   "FLT-SGN-KMQ-BR-RT-2026-11-25"
  ],
  "notes": "46 kết quả, KHÔNG có chuyến bay thẳng SGN–KMQ; mọi phương án đều nối chuyến (TPE/HND/NRT/HKG/CTS)."
 },
 {
  "source_id": "SRC-FLT-05",
  "topic": "Google Flights một chiều SGN→KIX/HND/NRT 25/11 và KIX/HND/NRT→SGN 02/12/2026",
  "provider": "Google Flights",
  "url": "https://www.google.com/travel/flights?curr=VND&hl=en&q=One%20way%20flights%20from%20SGN%20to%20KIX%20on%202026-11-25",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 23:51–23:57 (giờ VN, UTC+7)",
  "validity_period": "quote-time only",
  "source_type": "metasearch",
  "confidence": "Medium",
  "affected_cost_items": [
   "FLT-OW-SGN-KIX-VJ-2026-11-25",
   "FLT-OW-KIX-SGN-VJ-2026-12-02",
   "FLT-OW-HND-SGN-VJ-2026-12-02",
   "FLT-OJ-SGN-KIX-NRT-SGN-VJ"
  ],
  "notes": "6 truy vấn một chiều cùng mẫu URL (đổi mã sân bay/ngày). SGN-KIX VJ 7.650.000; KIX-SGN VJ 6.540.553 (tổng = đúng giá RT VJ 14.190.553 trên Google → Vietjet định giá theo từng chặng). SGN-HND VJ 5.090.000; SGN-NRT VJ 7.650.000, VN 14.424.000; HND-SGN VJ 7.152.737, JAL 10.386.850; NRT-SGN VJ 6.464.334, VN 9.960.348."
 },
 {
  "source_id": "SRC-FLT-06",
  "topic": "Google Flights NGO (Nagoya) khứ hồi & một chiều",
  "provider": "Google Flights",
  "url": "https://www.google.com/travel/flights?curr=VND&hl=en&q=Flights%20from%20SGN%20to%20NGO%20on%202026-11-25%20through%202026-12-02",
  "access_status": "Error",
  "verified_at": "2026-11-04 23:49 và 2026-11-05 00:04 (giờ VN, UTC+7)",
  "validity_period": "quote-time only",
  "source_type": "metasearch",
  "confidence": "Low",
  "affected_cost_items": [],
  "notes": "3 lần đều trả 'No results returned / Oops, something went wrong' dù đã reload. Dùng Booking.com cho NGO thay thế."
 },
 {
  "source_id": "SRC-FLT-07",
  "topic": "Booking.com Flights SGN-KIX khứ hồi 25/11–02/12/2026 (chi tiết hạng vé, hành lý)",
  "provider": "Booking.com",
  "url": "https://flights.booking.com/flights/SGN.AIRPORT-KIX.AIRPORT/?type=ROUNDTRIP&adults=1&cabinClass=ECONOMY&children=&from=SGN.AIRPORT&to=KIX.AIRPORT&depart=2026-11-25&return=2026-12-02&sort=BEST&travelPurpose=leisure&lang=en-gb&cur=VND",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 23:47–23:50 (giờ VN, UTC+7)",
  "validity_period": "quote-time only",
  "source_type": "booking_site",
  "confidence": "High",
  "affected_cost_items": [
   "FLT-SGN-KIX-VJ-RT-ECO-2026-11-25",
   "FLT-SGN-KIX-VJ-RT-DLX-2026-11-25",
   "FLT-SGN-KIX-VJ-RT-SKYBOSS-2026-11-25",
   "FLT-SGN-KIX-VN-RT-2026-11-25",
   "FLT-SGN-KIX-HO-RT-2026-11-25",
   "FLT-SGN-KIX-CX-RT-2026-11-25"
  ],
  "notes": "Qua challenge tự động (HTTP 202 → trang kết quả), 1313 kết quả. Mở 'View details' xem số hiệu, hành lý, điều kiện; 'Fare options' cho Vietjet hiện Eco/Deluxe/Skyboss. Lặp lại lúc 2026-11-05 00:12 (lọc bay thẳng) ra cùng giá VJ."
 },
 {
  "source_id": "SRC-FLT-08",
  "topic": "Booking.com Flights SGN-NRT / SGN-HND / SGN-NGO khứ hồi 25/11–02/12/2026",
  "provider": "Booking.com",
  "url": "https://flights.booking.com/flights/SGN.AIRPORT-NRT.AIRPORT/?type=ROUNDTRIP&adults=1&cabinClass=ECONOMY&children=&from=SGN.AIRPORT&to=NRT.AIRPORT&depart=2026-11-25&return=2026-12-02&sort=BEST&travelPurpose=leisure&lang=en-gb&cur=VND",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 23:52–23:54 và 2026-11-05 00:10–00:11 (giờ VN, UTC+7)",
  "validity_period": "quote-time only",
  "source_type": "booking_site",
  "confidence": "High",
  "affected_cost_items": [
   "FLT-SGN-NRT-VJ-RT-ECO-2026-11-25",
   "FLT-SGN-HND-VJ-RT-ECO-2026-11-25",
   "FLT-SGN-NGO-VN-RT-2026-11-25"
  ],
  "notes": "Cùng mẫu URL, đổi mã NRT/HND/NGO. ~1167–1275 kết quả mỗi tuyến."
 },
 {
  "source_id": "SRC-FLT-09",
  "topic": "Booking.com Flights một chiều (SGN→KIX, SGN→HND; KIX/HND/NRT/NGO→SGN)",
  "provider": "Booking.com",
  "url": "https://flights.booking.com/flights/SGN.AIRPORT-KIX.AIRPORT/?type=ONEWAY&adults=1&cabinClass=ECONOMY&children=&from=SGN.AIRPORT&to=KIX.AIRPORT&depart=2026-11-25&sort=BEST&travelPurpose=leisure&lang=en-gb&cur=VND",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 23:54–23:58 (giờ VN, UTC+7)",
  "validity_period": "quote-time only",
  "source_type": "booking_site",
  "confidence": "High",
  "affected_cost_items": [
   "FLT-OW-SGN-KIX-VJ-2026-11-25",
   "FLT-OW-HND-SGN-VJ-2026-12-02",
   "FLT-OJ-SGN-KIX-HND-SGN-VJ"
  ],
  "notes": "6 truy vấn type=ONEWAY cùng mẫu URL."
 },
 {
  "source_id": "SRC-FLT-10",
  "topic": "Booking.com các cửa sổ khác: 02–09/12/2026, 13–20/01/2027, 06–13/10/2027, 20–27/10/2027, 27/10–03/11/2027, 03–10/11/2027",
  "provider": "Booking.com",
  "url": "https://flights.booking.com/flights/SGN.AIRPORT-KIX.AIRPORT/?type=ROUNDTRIP&adults=1&cabinClass=ECONOMY&children=&from=SGN.AIRPORT&to=KIX.AIRPORT&depart=2027-11-03&return=2027-11-10&sort=BEST&travelPurpose=leisure&lang=en-gb&cur=VND",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 23:59 – 2026-11-05 00:06 (giờ VN, UTC+7)",
  "validity_period": "quote-time only",
  "source_type": "booking_site",
  "confidence": "High",
  "affected_cost_items": [
   "FLT-SGN-KIX-RT-2027-11-03-UNAVAILABLE",
   "FLT-SGN-KIX-VN-RT-2027-10-20",
   "FLT-SGN-KIX-VJ-RT-ECO-2027-01-13"
  ],
  "notes": "03–10/11/2027 và 27/10–03/11/2027: 'We can’t find any flights that match your search' (chưa mở bán). 20–27/10/2027: có kết quả (1011). 06–13/10/2027 KIX/HND/NRT: có kết quả."
 },
 {
  "source_id": "SRC-FLT-11",
  "topic": "Google Flights cửa sổ xa: 02–09/11/2027, 06–13/10/2027, 08–15/09/2027; cửa sổ off-peak 13–20/01/2027",
  "provider": "Google Flights",
  "url": "https://www.google.com/travel/flights?curr=VND&hl=en&q=Flights%20from%20SGN%20to%20KIX%20on%202027-11-02%20through%202027-11-09",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 23:38 – 2026-11-05 00:01 (giờ VN, UTC+7)",
  "validity_period": "quote-time only",
  "source_type": "metasearch",
  "confidence": "High",
  "affected_cost_items": [
   "FLT-SGN-KIX-RT-2027-11-03-UNAVAILABLE",
   "FLT-SGN-KIX-VN-RT-2027-09-08"
  ],
  "notes": "Tháng 11/2027 và 06/10/2027: 'Requested flight date is too far in the future.' 08–15/09/2027: có 21 kết quả, 'Prices are currently low'."
 },
 {
  "source_id": "SRC-FLT-12",
  "topic": "Google Flights Price insights (khoảng giá điển hình, lịch sử giá)",
  "provider": "Google Flights",
  "url": "https://www.google.com/travel/flights?curr=VND&hl=en&q=Flights%20from%20SGN%20to%20KIX%20on%202026-11-25%20through%202026-12-02",
  "access_status": "Accessible",
  "verified_at": "2026-11-05 00:07–00:10 (giờ VN, UTC+7)",
  "validity_period": "quote-time only",
  "source_type": "metasearch",
  "confidence": "Medium",
  "affected_cost_items": [],
  "notes": "Đọc khối 'Price insights' cho SGN-KIX 25/11–02/12, SGN-HND, SGN-NRT cùng ngày, SGN-KIX 13–20/01/2027 và 08–15/09/2027. Nút 'Price graph' mở được nhưng không đọc được giá từng ngày (chỉ có nhãn ngày)."
 },
 {
  "source_id": "SRC-FLT-13",
  "topic": "Vietjet – Fare Rules (Eco/Deluxe/SkyBoss/Business)",
  "provider": "Vietjet Air (official)",
  "url": "https://www.vietjetair.com/en/pages/fare-rules-1607053453722",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 23:52 (giờ VN, UTC+7)",
  "validity_period": "đến khi hãng cập nhật trang",
  "source_type": "airline_official",
  "confidence": "High",
  "affected_cost_items": [
   "FLT-SGN-KIX-VJ-RT-DLX-2026-11-25",
   "FLT-SGN-KIX-VJ-RT-ECO-2026-11-25"
  ],
  "notes": "Nhóm 1 = chặng quốc tế < 7 giờ (SGN–Nhật thuộc nhóm này). Eco: 7kg xách tay, ký gửi 'At extra cost', đổi chuyến 'Change fee applies, Fare difference applies'. Deluxe: 7kg xách tay + 20kg ký gửi, đổi 'Free of charge, Fare difference applies', báo trước ≥3 giờ. SkyBoss: 10kg xách tay + 30kg ký gửi + golf."
 },
 {
  "source_id": "SRC-FLT-14",
  "topic": "Vietjet – Fee and charges (biểu phí hành lý)",
  "provider": "Vietjet Air (official)",
  "url": "https://www.vietjetair.com/en/pages/to-have-a-good-flight-1599448842652/fee-and-charges-1599130343851",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 23:53 (giờ VN, UTC+7)",
  "validity_period": "đến khi hãng cập nhật trang",
  "source_type": "airline_official",
  "confidence": "High",
  "affected_cost_items": [
   "BAG-VJ-JP-20KG-PREBOOK-24H",
   "BAG-VJ-JP-20KG-PREBOOK-LATER",
   "BAG-VJ-JP-30KG-PREBOOK-24H",
   "BAG-VJ-JP-AIRPORT-20KG",
   "BAG-VJ-GATE-HANDLING"
  ],
  "notes": "'Checked baggage charges (per passenger/sector)'; 'VAT is not included. DOM Flights: VAT 8% | ITL Flights: VAT 0%'. Cột Japan/Korea/South Asia. Ghi chú: chặng Nhật/Hàn chỉ mua trước tối đa 40kg."
 },
 {
  "source_id": "SRC-FLT-15",
  "topic": "Vietjet – khuyến mãi 'Free 20KG checked baggage on international flights'",
  "provider": "Vietjet Air (official)",
  "url": "https://www.vietjetair.com/en/news/hot-deals-1697696866958/free-20kg-checked-baggage-on-international-flights-1764663605091",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 23:53 (giờ VN, UTC+7)",
  "validity_period": "đến khi hãng cập nhật trang",
  "source_type": "airline_official",
  "confidence": "High",
  "affected_cost_items": [],
  "notes": "Chỉ áp dụng cho vé đặt/thanh toán đến 31/12/2025 → đã hết hạn, KHÔNG dùng cho mô hình."
 },
 {
  "source_id": "SRC-FLT-16",
  "topic": "Vietnam Airlines – Free checked baggage (tab International → Between Vietnam and Japan)",
  "provider": "Vietnam Airlines (official)",
  "url": "https://www.vietnamairlines.com/vn/en/travel-information/baggage/baggage-allowance-checked-baggage",
  "access_status": "Accessible",
  "verified_at": "2026-11-04 23:58 (giờ VN, UTC+7)",
  "validity_period": "đến khi hãng cập nhật trang",
  "source_type": "airline_official",
  "confidence": "High",
  "affected_cost_items": [
   "BAG-VN-JP-ALLOWANCE"
  ],
  "notes": "Tab nội dung không click được bằng script nhưng đọc được qua textContent của DOM. Ghi chú trang: 'The free checked baggage may vary depending on the itinerary and Fare type'."
 },
 {
  "source_id": "SRC-FLT-17",
  "topic": "Traveloka (vi-vn) – tìm vé SGN-KIX",
  "provider": "Traveloka",
  "url": "https://www.traveloka.com/vi-vn/flight/fullsearch?ap=SGN.KIX&dt=25-11-2026.02-12-2026&ps=1.0.0&sc=ECONOMY",
  "access_status": "Blocked",
  "verified_at": "2026-11-04 23:46 (giờ VN, UTC+7)",
  "validity_period": "quote-time only",
  "source_type": "booking_site",
  "confidence": "Low",
  "affected_cost_items": [],
  "notes": "HTTP 403, trang trống; trang chủ /vi-vn/flight cũng 403 (chặn bot/headless). Không có giá nào từ Traveloka."
 },
 {
  "source_id": "SRC-FLT-18",
  "topic": "Trip.com (vn) – tìm vé SGN-KIX",
  "provider": "Trip.com",
  "url": "https://vn.trip.com/flights/ho-chi-minh-city-to-osaka/tickets-sgn-osa?dcity=sgn&acity=kix&ddate=2026-11-25&rdate=2026-12-02&flighttype=rt&class=y&lowpricesource=searchform&quantity=1&searchboxarg=t&nonstoponly=off&locale=vi-VN&curr=VND",
  "access_status": "Blocked",
  "verified_at": "2026-11-04 23:46 (giờ VN, UTC+7)",
  "validity_period": "quote-time only",
  "source_type": "booking_site",
  "confidence": "Low",
  "affected_cost_items": [],
  "notes": "HTTP 432, nội dung 'whaleguard block'. Không có giá nào từ Trip.com."
 },
 {
  "source_id": "SRC-FLT-19",
  "topic": "Skyscanner VN – SGN-KIX",
  "provider": "Skyscanner",
  "url": "https://www.skyscanner.com.vn/transport/flights/sgn/kix/261125/261202/?adultsv2=1&cabinclass=economy&currency=VND",
  "access_status": "Blocked",
  "verified_at": "2026-11-04 23:57 (giờ VN, UTC+7)",
  "validity_period": "quote-time only",
  "source_type": "metasearch",
  "confidence": "Low",
  "affected_cost_items": [],
  "notes": "Chuyển sang trang captcha 'Are you a person or a robot?'."
 },
 {
  "source_id": "SRC-FLT-20",
  "topic": "Booking.com SGN-KIX khứ hồi 25/11–02/12/2026, 4 người lớn, chỉ bay thẳng",
  "provider": "Booking.com",
  "url": "https://flights.booking.com/flights/SGN.AIRPORT-KIX.AIRPORT/?type=ROUNDTRIP&adults=4&cabinClass=ECONOMY&children=&from=SGN.AIRPORT&to=KIX.AIRPORT&depart=2026-11-25&return=2026-12-02&sort=BEST&travelPurpose=leisure&lang=en-gb&cur=VND&stops=0",
  "access_status": "Accessible",
  "verified_at": "2026-11-05 00:13 (giờ VN, UTC+7)",
  "validity_period": "quote-time only",
  "source_type": "booking_site",
  "confidence": "High",
  "affected_cost_items": [
   "FLT-SGN-KIX-VJ-RT-ECO-2026-11-25",
   "FLT-SGN-KIX-VN-RT-2026-11-25"
  ],
  "notes": "Kiểm tra giá theo số khách: hiển thị giá/người và 'total'."
 },
 {
  "source_id": "SRC-TRN-01",
  "topic": "Nankai Rapi:t – phí tàu tốc hành",
  "provider": "Nankai Electric Railway (EN)",
  "url": "https://www.nankai.co.jp/en_railway/traffic/express/rapit.html",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "từ 2026-04-01",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "TRN-KIX-NAMBA-RAPIT"
  ],
  "notes": "Trang ghi phí đặc biệt (không gồm vé cơ bản): 'Regular Seat 700 yen', 'Super Seat 910 yen' (người lớn, toàn tuyến); mua trên tàu +300 yen; mua qua 'Nankai Ticketless' rẻ hơn 150 yen."
 },
 {
  "source_id": "SRC-TRN-02",
  "topic": "Nankai – thông cáo điều chỉnh phí tốc hành",
  "provider": "Nankai Electric Railway (press release PDF 2026-01-22)",
  "url": "https://www.nankai.co.jp/lib/company/news/pdf/260122.pdf",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "áp dụng từ 2026-04-01",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "TRN-KIX-NAMBA-RAPIT"
  ],
  "notes": "'２０２６年４月１日（水）から、特急料金が新しくなります'. ラピート: 現行 520円 → 改定後 700円 (チケットレス 550円). スーパーシート特別車両料金 210円 không đổi. Mua trên tàu +300円."
 },
 {
  "source_id": "SRC-TRN-03",
  "topic": "JR HARUKA vé một chiều giảm giá cho khách nước ngoài (WEST QR)",
  "provider": "JR West (EN)",
  "url": "https://www.westjr.co.jp/global/en/ticket/westqr/haruka/",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "trang ghi 'current as of February 1, 2025' nhưng cũng ghi 'price will change for tickets sold on or after November 1, 2026'",
  "source_type": "official",
  "confidence": "Medium",
  "affected_cost_items": [
   "TRN-KIX-TENNOJI-HARUKA-DISC",
   "TRN-KIX-SHINOSAKA-HARUKA-DISC",
   "TRN-KIX-KYOTO-HARUKA-DISC",
   "TRN-KIX-NARA-HARUKA-DISC",
   "TRN-KIX-ICOCA-HARUKA"
  ],
  "notes": "Giá người lớn hiển thị: Tennoji 1,600 / Osaka, Shin-Osaka 1,900 / Kyoto 2,700 / Kobe 2,300 / Nara 2,200 yen. Trang tiếng Trung phồn thể (cũ hơn) ghi 1,300 / 1,800 / 2,200 → các con số EN có vẻ là giá mới từ 01/11/2026 (một hướng dẫn bên thứ ba tháng 10/2026 cũng nói Kyoto ¥2,200 → ¥2,700 từ 01/11/2026). Trang không nhắc ICOCA. Cùng nội dung ở /travel-information/en/tickets-passes/oneway/haruka/."
 },
 {
  "source_id": "SRC-TRN-04",
  "topic": "Kansai-Hokuriku Area Pass",
  "provider": "JR West (EN)",
  "url": "https://www.westjr.co.jp/travel-information/en/tickets-passes/jrwest-rail-pass/kansai_hokuriku/",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "trang ghi 'current as of August 1, 2024, and subject to change'",
  "source_type": "official",
  "confidence": "Medium",
  "affected_cost_items": [
   "TRN-PASS-KANSAI-HOKURIKU"
  ],
  "notes": "7 ngày: người lớn 19,000 yen, trẻ em 9,500 yen. Bao gồm ghế chỉ định Sanyo Shinkansen Shin-Osaka–Okayama, Hokuriku Shinkansen Tsuruga–Joetsu-Myoko, Haruka, Thunderbird; JR West Bus tuyến thường; IR Ishikawa chỉ Kanazawa⇔Tsubata; Hapi-Line Fukui chỉ Echizen-Hanando⇔Fukui. Không gồm Tokaido Shinkansen, Hokuriku Shinkansen Joetsu-Myoko–Tokyo, highway bus."
 },
 {
  "source_id": "SRC-TRN-05",
  "topic": "Kansai WIDE Area Pass",
  "provider": "JR West (EN)",
  "url": "https://www.westjr.co.jp/travel-information/en/tickets-passes/jrwest-rail-pass/kansai_wide/",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "'current as of August 1, 2024'",
  "source_type": "official",
  "confidence": "Medium",
  "affected_cost_items": [
   "TRN-PASS-KANSAI-WIDE"
  ],
  "notes": "5 ngày: người lớn 12,000 yen. Gồm Sanyo Shinkansen Shin-Osaka–Okayama, tốc hành trong vùng (HARUKA, KUROSHIO, KONOTORI, SUPER HAKUTO), JR West Bus. Không gồm Tokaido Shinkansen, highway bus. Trang không nêu Thunderbird; 'Tsuruga' chỉ xuất hiện như một tab bản đồ → phạm vi tới Tsuruga CHƯA xác nhận."
 },
 {
  "source_id": "SRC-TRN-06",
  "topic": "Kansai Mini Pass",
  "provider": "JR West (EN)",
  "url": "https://www.westjr.co.jp/travel-information/en/tickets-passes/jrwest-rail-pass/kansaimini/",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "'current as of August 1, 2024'",
  "source_type": "official",
  "confidence": "Medium",
  "affected_cost_items": [
   "TRN-PASS-KANSAI-MINI"
  ],
  "notes": "3 ngày liên tiếp: người lớn 3,000 yen; chỉ tàu Rapid/Local JR West (gồm Kansai-Airport Rapid); HARUKA và mọi Limited Express cần vé riêng."
 },
 {
  "source_id": "SRC-TRN-07",
  "topic": "Hokuriku Area Pass",
  "provider": "JR West (EN)",
  "url": "https://www.westjr.co.jp/travel-information/en/tickets-passes/jrwest-rail-pass/hokuriku/",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "'current as of August 1, 2024'",
  "source_type": "official",
  "confidence": "Medium",
  "affected_cost_items": [
   "TRN-PASS-HOKURIKU-AREA"
  ],
  "notes": "4 ngày: người lớn 7,000 yen. Hokuriku Shinkansen chỉ Tsuruga–Kurobe-Unazukionsen, chỉ ghế tự do (ghế chỉ định cần vé riêng)."
 },
 {
  "source_id": "SRC-TRN-08",
  "topic": "WEST QR Kansai Area Pass",
  "provider": "JR West (EN)",
  "url": "https://www.westjr.co.jp/global/en/ticket/westqr/kansaiarea/",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "'current as of December 1, 2025'; giá 1/2/4 ngày ghi 'from December 19, 2025'",
  "source_type": "official",
  "confidence": "Medium",
  "affected_cost_items": [
   "TRN-PASS-KANSAI-AREA"
  ],
  "notes": "1 ngày 2,700 / 2 ngày 4,700 / 3 ngày 5,500 / 4 ngày 6,700 yen (người lớn). HARUKA ghế tự do không giới hạn, ghế chỉ định tối đa 2 lần. Không gồm Shinkansen và Limited Express khác. Chỉ bán qua đại lý nước ngoài (không bán trong Nhật / JR-WEST ONLINE). Phạm vi ga cụ thể (KIX/Kyoto/Nara) không ghi bằng chữ trên trang."
 },
 {
  "source_id": "SRC-TRN-09",
  "topic": "Hokuriku Arch Pass",
  "provider": "JR West (EN)",
  "url": "https://www.westjr.co.jp/travel-information/en/tickets-passes/other/hokuriku-arch-pass/",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "'current as of January 28, 2026'",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "TRN-PASS-HOKURIKU-ARCH"
  ],
  "notes": "7 ngày: người lớn 35,000 yen, trẻ em 17,500 yen. Hokuriku Shinkansen Tsuruga–Tokyo (ghế chỉ định), HARUKA, THUNDERBIRD, Tokyo Monorail. Không gồm Tokaido/Sanyo Shinkansen. Vẫn đang bán (một nguồn thứ ba nói tăng từ 30,000 lên 35,000 ngày 14/3/2026)."
 },
 {
  "source_id": "SRC-TRN-10",
  "topic": "ICOCA",
  "provider": "JR West (EN)",
  "url": "https://www.westjr.co.jp/global/en/howto/icoca/",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "không ghi ngày",
  "source_type": "official",
  "confidence": "Medium",
  "affected_cost_items": [
   "TRN-IC-ICOCA"
  ],
  "notes": "'2,000 yen (including 500 yen deposit)' cho ICOCA thiết kế riêng bán tại Kansai-airport Station; 'ICOCA can be used all across Japan on railways and buses'."
 },
 {
  "source_id": "SRC-TRN-11",
  "topic": "Japan Rail Pass – bảng giá",
  "provider": "Japan Rail Pass official site",
  "url": "https://japanrailpass.net/en/purchase/price/",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "không ghi ngày hiệu lực",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "TRN-PASS-JRP-7D"
  ],
  "notes": "Ordinary 7 ngày: Online 50,000 yen; Overseas JR-designated agency 53,000 yen. 'the price indicated as of purchasing online or issuing the Exchange Order will apply'."
 },
 {
  "source_id": "SRC-TRN-12",
  "topic": "JR Pass tăng giá 1/10/2026",
  "provider": "JNTO (japan.travel news, 2026-04-20)",
  "url": "https://www.japan.travel/en/ca/news/price-increases-are-coming-to-the-nationwide-japan-rail-pass-2026/",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "hiệu lực 2026-10-01",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "TRN-PASS-JRP-7D"
  ],
  "notes": "Ordinary 7 ngày 50,000 → 53,000 yen 'as of October 1st, 2026'; giá cũ có thể giữ tạm thời khi mua qua website chính thức."
 },
 {
  "source_id": "SRC-TRN-13",
  "topic": "Tra cứu tuyến & giá vé (nhiều chặng)",
  "provider": "Jorudan 乗換案内",
  "url": "https://www.jorudan.co.jp/norikae/cgi/nori.cgi",
  "access_status": "JS-only",
  "verified_at": "2026-11-04",
  "validity_period": "kết quả tra cho ngày khởi hành 2026-11-05 (giá theo mùa của ngày đó)",
  "source_type": "metasearch",
  "confidence": "High",
  "affected_cost_items": [
   "(nhiều mục – xem items có source_id SRC-TRN-13)"
  ],
  "notes": "Đọc bằng headless Edge (CDP). Ví dụ: 京都→金沢 サンダーバード1号+つるぎ2号: 運賃3,740円 + 指定席特急料金3,780円 = 7,520円; 大阪→金沢 4,840+4,370=9,210円; 金沢→東京 かがやき 7,700+6,700=14,400円; 関西空港→京都 はるか 1,860+1,200(自由席)=3,060円; 南海 関西空港→難波 970円, ラピート特急券700円; 小松空港線 1,400円; 中部国際空港→名鉄名古屋 ミュースカイ 980+450=1,430円."
 },
 {
  "source_id": "SRC-TRN-14",
  "topic": "Bảng giờ & giá highway bus (Kanazawa→Osaka; Tokyo→Ishikawa)",
  "provider": "Ekitan 高速バス時刻表",
  "url": "https://ekitan.com/timetable/highwaybus/section/region-00410/region-00518/all",
  "access_status": "JS-only",
  "verified_at": "2026-11-04",
  "validity_period": "giá cho ngày đi 2026-11-12 (thứ Năm)",
  "source_type": "metasearch",
  "confidence": "Medium",
  "affected_cost_items": [
   "TRN-BUS-OSAKA-KANAZAWA",
   "TRN-BUS-TOKYO-KANAZAWA-NIGHT"
  ],
  "notes": "金沢→梅田・大阪: 近鉄バス 金沢特急線 2,800–3,500円 (ngày, ~6h), 西日本JRバス 北陸道青春昼特急 3,800円 (6h02), 夜行 ブルーライナー 4,100円, 西日本JRバス 夜行 5,200–6,800円. 東京→石川 (https://ekitan.com/timetable/highwaybus/section/region-00201/pref-17/all): NH202 4,500円, WILLER 5,600円, 杉崎 6,000円, VIPライナー 6,700円, TouristBus 7,500円, きまっし号 7,800円; 8h25–10h."
 },
 {
  "source_id": "SRC-TRN-15",
  "topic": "N'EX giá vé",
  "provider": "Ekitan (EN article, 2026-08-03)",
  "url": "https://ekitan.com/en/article/nex-jikoku-ryoukin",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "'fares are based on information as of March 2026'",
  "source_type": "third_party",
  "confidence": "Medium",
  "affected_cost_items": [
   "TRN-NRT-TOKYO-NEX",
   "TRN-NRT-NEX-RT-FOREIGN"
  ],
  "notes": "Narita Airport→Tokyo: basic 1,410 + limited express 1,730 = 3,140 yen; →Shinjuku 3,330 yen; N'EX Tokyo Round Trip Ticket (khách nước ngoài) 5,200 yen. Trang JR East chính thức chặn truy cập (Access Denied)."
 },
 {
  "source_id": "SRC-TRN-16",
  "topic": "Skyliner giá vé",
  "provider": "Ekitan (EN article, 2026-08-03)",
  "url": "https://ekitan.com/en/article/skyliner-jikoku-ryoukin",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "'based on information as of 2026'",
  "source_type": "third_party",
  "confidence": "Medium",
  "affected_cost_items": [
   "TRN-NRT-UENO-SKYLINER"
  ],
  "notes": "Narita Airport→Keisei Ueno/Nippori: basic 1,280 + liner ticket 1,300 = 2,580 yen. Jorudan cùng cho 1,267 (IC) + 1,300 = 2,567円 (vé giấy 2,580)."
 },
 {
  "source_id": "SRC-TRN-17",
  "topic": "Kyoto City Bus giá vé",
  "provider": "Kyoto City Transportation Bureau (EN)",
  "url": "https://www2.city.kyoto.lg.jp/kotsu/webguide/en/fare/fare_bus.html",
  "access_status": "JS-only",
  "verified_at": "2026-11-04",
  "validity_period": "hiện hành 2026-11",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "TRN-KYOTO-CITYBUS",
   "TRN-KYOTO-SIGHTSEEING-EXP-BUS"
  ],
  "notes": "'Flat Fare Zone Standard Fare 230Yen'; 'Sightseeing Limited Express Bus 500Yen'; trẻ em 120 / 250 yen."
 },
 {
  "source_id": "SRC-TRN-18",
  "topic": "Subway & Bus 1-Day Pass",
  "provider": "Kyoto City Transportation Bureau (EN)",
  "url": "https://www2.city.kyoto.lg.jp/kotsu/webguide/en/ticket/regular_1day_card_comm.html",
  "access_status": "JS-only",
  "verified_at": "2026-11-04",
  "validity_period": "Year-Round",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "TRN-KYOTO-SUBWAY-BUS-1DAY"
  ],
  "notes": "'Adult Version 1,100 yen'; 'This ticket does not last 24 hours. It is only usable on the day that it is activated.' Gồm toàn bộ Subway, City Bus, một số tuyến Kyoto Bus / Keihan Bus / JR Bus."
 },
 {
  "source_id": "SRC-TRN-19",
  "topic": "Kyoto City Bus – giá hai tầng cư dân/du khách",
  "provider": "tabiris.com / dxmagazine.jp / pricey.jp / travelvoice.jp (tin bài)",
  "url": "https://dxmagazine.jp/news/2654ko106-2/",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "kế hoạch FY2027 (令和9年度)",
  "source_type": "third_party",
  "confidence": "Medium",
  "affected_cost_items": [
   "TRN-KYOTO-CITYBUS-DUALPRICE"
  ],
  "notes": "Thị trưởng công bố 25/2/2026: cư dân 200 yen, không phải cư dân 350–400 yen (trong vùng đồng giá); dự kiến áp dụng trong FY2027, cần sửa điều lệ + phê duyệt MLIT. Tháng 9/2026 vẫn đang đàm phán với MLIT; chưa thấy điều lệ được thông qua."
 },
 {
  "source_id": "SRC-TRN-20",
  "topic": "OSAKA AMAZING PASS",
  "provider": "Osaka Amazing Pass official (EN info)",
  "url": "https://osaka-amazing-pass.com/en/info.html",
  "access_status": "JS-only",
  "verified_at": "2026-11-04",
  "validity_period": "sales period March 25, 2026 – March 31, 2027",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "TRN-OSAKA-AMAZING-1D",
   "TRN-OSAKA-AMAZING-2D",
   "TRN-OSAKA-AMAZING-KIX28H"
  ],
  "notes": "1day ￥3,500; 2day ￥5,000; bản ITM ￥3,800/￥5,400; bản KIX 28-hour ￥5,300 (Oct 1, 2026 – Mar 31, 2027) gồm 1 lượt Nankai KIX→Namba (không chiều ngược) + đi lại trong Osaka + ~40 điểm tham quan; không gồm limousine bus, tàu tốc hành ghế chỉ định cần phụ phí."
 },
 {
  "source_id": "SRC-TRN-21",
  "topic": "Enjoy Eco Card",
  "provider": "Osaka Metro (EN)",
  "url": "https://subway.osakametro.co.jp/en/guide/page/enjoy-eco.php",
  "access_status": "JS-only",
  "verified_at": "2026-11-04",
  "validity_period": "hiện hành (sau khi thu phí barrier-free)",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "TRN-OSAKA-ENJOY-ECO"
  ],
  "notes": "'adult 820 yen(20) 【Saturdays, Sundays, and holidays 620 yen (20)】', toàn bộ Osaka Metro (trừ Yumeshima) + Osaka City Bus."
 },
 {
  "source_id": "SRC-TRN-22",
  "topic": "Komatsu Airport Line (bus sân bay)",
  "provider": "Hokuriku Railroad (Hokutetsu) EN",
  "url": "https://www.hokutetsu.co.jp/en/airport/",
  "access_status": "JS-only",
  "verified_at": "2026-11-04",
  "validity_period": "bảng giờ 2026/10/25〜2026/11/30",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "TRN-KANAZAWA-KMQ-BUS"
  ],
  "notes": "'Kanazawa Station West Gate … 1,400yen(700yen)'; Komatsu Station 310 yen; có thể thanh toán thẻ tín dụng contactless trên xe."
 },
 {
  "source_id": "SRC-TRN-23",
  "topic": "Kanazawa Loop Bus & One Day Pass",
  "provider": "Hokutetsu EN",
  "url": "https://www.hokutetsu.co.jp/en/round/",
  "access_status": "JS-only",
  "verified_at": "2026-11-04",
  "validity_period": "hiện hành",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "TRN-KANAZAWA-1DAY-PASS",
   "TRN-KANAZAWA-LOOP-BUS"
  ],
  "notes": "'One Day Pass Prices Adults ¥800 Children ¥400'; không bán trên xe; không dùng cho Light-Up Bus. Trang không ghi giá vé lẻ Loop Bus."
 },
 {
  "source_id": "SRC-TRN-24",
  "topic": "Cách đi bus/tàu Hokutetsu – IC card",
  "provider": "Hokutetsu EN",
  "url": "https://www.hokutetsu.co.jp/en/howtoride/",
  "access_status": "JS-only",
  "verified_at": "2026-11-04",
  "validity_period": "hiện hành",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "TRN-IC-HOKURIKU"
  ],
  "notes": "'JR buses and Kanazawa Flat Buses (Zaimoku and Nagamachi routes) accept public transit IC cards from throughout Japan, including Suica, Icoca, and Pasmo. Note that nationwide public transit IC cards cannot be used on other buses in Kanazawa.'"
 },
 {
  "source_id": "SRC-TRN-25",
  "topic": "Highway bus Kanazawa–Shirakawa-go–Takayama",
  "provider": "Hokutetsu EN",
  "url": "https://www.hokutetsu.co.jp/en/highway/",
  "access_status": "JS-only",
  "verified_at": "2026-11-04",
  "validity_period": "hiện hành",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "TRN-BUS-KANAZAWA-SHIRAKAWAGO"
  ],
  "notes": "Kanazawa→Gokayama 2,200 / Shirakawa-go 2,800 / Takayama 4,200 yen một chiều; bắt buộc đặt chỗ."
 },
 {
  "source_id": "SRC-TRN-26",
  "topic": "Pokémon bus (Noto)",
  "provider": "Hokutetsu EN",
  "url": "https://www.hokutetsu.co.jp/en/pokemon_bus/",
  "access_status": "JS-only",
  "verified_at": "2026-11-04",
  "validity_period": "chạy cuối tuần & ngày lễ tháng 9–11/2026 và 3/2027",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "TRN-BUS-NOTO-POKEMON"
  ],
  "notes": "'Adults (12 and up) ¥5,000 Kids (6–11) ¥2,500'; tuyến Wakura Onsen ⇔ NOTO SATOYAMA POKÉMON with YOU AIRPORT, ghé Poké Lids; không gồm bữa trưa."
 },
 {
  "source_id": "SRC-TRN-27",
  "topic": "Meitetsu μSKY",
  "provider": "Meitetsu (EN)",
  "url": "https://www.meitetsu.co.jp/eng/",
  "access_status": "JS-only",
  "verified_at": "2026-11-04",
  "validity_period": "hiện hành",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "TRN-NGO-NAGOYA-MUSKY"
  ],
  "notes": "'a ¥450 First class car ticket (μticket) is required in addition to the regular train ticket'."
 },
 {
  "source_id": "SRC-TRN-28",
  "topic": "Kyoto-Osaka Sightseeing Pass",
  "provider": "Keihan Electric Railway (EN)",
  "url": "https://www.keihan.co.jp/travel/en/trains/passes-for-visitors-to-japan/kyoto-osaka.html",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "bán quanh năm",
  "source_type": "official",
  "confidence": "Medium",
  "affected_cost_items": [
   "TRN-PASS-KEIHAN-KYOTO-OSAKA"
  ],
  "notes": "KYOTO-OSAKA Sightseeing Pass: 1-day 1,650 yen / 24-hour 1,850 yen; KYOTO Sightseeing Pass 1,100 / 1,300 yen; 'for visitors to Japan'. Bản kèm Osaka Metro 2,160 yen (bán 1/4/2026–31/3/2027, theo kết quả tìm kiếm)."
 },
 {
  "source_id": "SRC-TRN-29",
  "topic": "KINTETSU RAIL PASS",
  "provider": "Kintetsu Railway (EN)",
  "url": "https://www.kintetsu.co.jp/foreign/english/ticket/",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "không ghi ngày",
  "source_type": "official",
  "confidence": "Medium",
  "affected_cost_items": [
   "TRN-PASS-KINTETSU"
  ],
  "notes": "1day 1,900 / 2day 3,700 / 5day 4,900 / 5day plus 6,700 yen."
 },
 {
  "source_id": "SRC-TRN-30",
  "topic": "KANSAI ONE PASS",
  "provider": "Osaka Metro (metronine.osaka)",
  "url": "https://metronine.osaka/en/ticket/ticket-b04/",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "không ghi ngày",
  "source_type": "official",
  "confidence": "Medium",
  "affected_cost_items": [
   "TRN-IC-KANSAI-ONE-PASS"
  ],
  "notes": "'3,000 yen' (gồm 500 yen đặt cọc), thẻ IC dựa trên ICOCA, dành cho khách quốc tế, bán tại Osaka Metro Information Counter (Shin-Osaka)."
 },
 {
  "source_id": "SRC-TRN-31",
  "topic": "Taxi – phí mở cửa vùng Kinki",
  "provider": "国土交通省近畿運輸局 (公示資料)",
  "url": "https://wwwtb.mlit.go.jp/kinki/content/000379812.pdf",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "Kyoto city: từ 2025-08-06",
  "source_type": "official",
  "confidence": "Medium",
  "affected_cost_items": [
   "TRN-TAXI-KYOTO"
  ],
  "notes": "PDF đã đọc là 京都北部地区 (1.2km 600円 từ 30/9/2026) – KHÔNG phải thành phố Kyoto. Số liệu Kyoto city (初乗り0.9km 500円, 加算255m 100円, thực hiện 令和7年8月6日) chỉ lấy từ snippet tìm kiếm về công bố của 近畿運輸局."
 },
 {
  "source_id": "SRC-TRN-32",
  "topic": "Taxi Osaka",
  "provider": "pricey.jp (bài tổng hợp)",
  "url": "https://www.pricey.jp/web/articles/4765",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "từ 2025-11-05",
  "source_type": "third_party",
  "confidence": "Low",
  "affected_cost_items": [
   "TRN-TAXI-OSAKA"
  ],
  "notes": "Snippet: Osaka (府) sau điều chỉnh 5/11/2025: 初乗り600円/1.2km, 加算100円/231m."
 },
 {
  "source_id": "SRC-TRN-33",
  "topic": "Keifuku Bus – Eiheiji Liner",
  "provider": "京福バス (PDF xin lỗi thu thừa, 2024-04-19)",
  "url": "https://bus.keifuku.co.jp/contents/wp-content/uploads/2024/04/【京福バス】-運賃の過剰収受に関するお詫びとお知らせ.pdf",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "2024-04",
  "source_type": "official",
  "confidence": "Low",
  "affected_cost_items": [
   "TRN-FUKUI-EIHEIJI-LINER"
  ],
  "notes": "Snippet: 永平寺ライナー 福井駅→永平寺 通常運賃750円 (半額 380円 khi có khuyến mãi). Giá 2026 chưa kiểm chứng."
 },
 {
  "source_id": "SRC-TRN-34",
  "topic": "Keifuku Bus – IC card & tuyến demo Komatsu–Tojinbo",
  "provider": "京福バス (official)",
  "url": "https://bus.keifuku.co.jp/topics/11325/",
  "access_status": "JS-only",
  "verified_at": "2026-11-04",
  "validity_period": "2026-10-03 – 2027-02-28 (T7, CN, lễ)",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "TRN-KMQ-TOJINBO-DEMO-BUS",
   "TRN-IC-HOKURIKU"
  ],
  "notes": "'片道運賃 大人（中学生以上）：1,000円（税込）'; '現金のみ'; tuyến 三国駅⇔東尋坊⇔小松空港. Trang https://bus.keifuku.co.jp/rosen/iccard/ ghi '10種類のICカードが利用可能'."
 },
 {
  "source_id": "SRC-TRN-35",
  "topic": "CAN BUS (Kaga) 1-day",
  "provider": "Jorudan press release 2026-08-04 + pamphlet Kaga",
  "url": "https://about.jorudan.co.jp/company/data/pdf_pr/20260804_kaga-canbus.pdf",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "từ 2026-08",
  "source_type": "third_party",
  "confidence": "Medium",
  "affected_cost_items": [
   "TRN-KAGA-CANBUS-1DAY",
   "TRN-KAGA-CANBUS-SINGLE"
  ],
  "notes": "Snippet: '加賀周遊バス キャン・バス1日券' vé mobile, '大人 1,300円'; pamphlet 2026: vé 1 lượt ￥500. Một trang NTA ghi tuyến Komatsu Airport '現在運休中'."
 },
 {
  "source_id": "SRC-TRN-36",
  "topic": "Nara Kotsu bus đồng giá",
  "provider": "奈良県 (tài liệu) / Kintetsu itinerary",
  "url": "https://www.pref.nara.jp/secure/312601/document_6.pdf",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "từ 2024-02-01",
  "source_type": "official",
  "confidence": "Medium",
  "affected_cost_items": [
   "TRN-NARA-KOTSU-BUS"
  ],
  "notes": "Snippet: 路線バス（奈良市内均一エリア） 220円 ⇒ 250円 (令和6年2月1日). Jorudan: 近鉄奈良→春日大社本殿 (77系統) 250円."
 },
 {
  "source_id": "SRC-TRN-37",
  "topic": "Thunderbird / Kyoto–Kanazawa giá suốt (trang tư nhân)",
  "provider": "jr-group.jp (私設サイト, 2026-10-12)",
  "url": "https://jr-group.jp/thunderbird-ryokin/",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "as of 2026-10, mùa thường",
  "source_type": "third_party",
  "confidence": "Medium",
  "affected_cost_items": [
   "TRN-KYOTO-KANAZAWA-THROUGH",
   "TRN-OSAKA-KANAZAWA-THROUGH",
   "TRN-KYOTO-TSURUGA-THUNDERBIRD"
  ],
  "notes": "'当サイトは私設サイトです。' Mùa thường: Osaka–Kanazawa 9,410円, Kyoto–Kanazawa 7,720円 (ghế chỉ định); Kyoto–Tsuruga 1,690+1,730=3,420円; '閑散期は200円引き、繁忙期は200円増し、最繁忙期は400円増し'."
 },
 {
  "source_id": "SRC-TRN-38",
  "topic": "Ưu đãi chuyển tàu tại Tsuruga",
  "provider": "国土交通省 (tài liệu thẩm định) + tin 2024-09",
  "url": "https://www.mlit.go.jp/common/001712629.pdf",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "kỳ hạn công bố của JR West",
  "source_type": "official",
  "confidence": "Low",
  "affected_cost_items": [
   "TRN-KYOTO-KANAZAWA-THROUGH"
  ],
  "notes": "Snippet: biện pháp giảm 10% cả phí tốc hành tàu thường và phí Shinkansen khi chuyển ở Tsuruga (không phải 50% như 乗継割引 cũ); JR West (9/2024) nói giữ theo thời hạn đã công bố. Chưa đọc văn bản gốc."
 },
 {
  "source_id": "SRC-TRN-39",
  "topic": "Takayama-Hokuriku Area Tourist Pass",
  "provider": "japanactivity.com / Japan Uncharted (cite touristpass.jp)",
  "url": "https://japanactivity.com/takayama-hokuriku-area-tourist-pass-guide",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "guide cập nhật 10/2026",
  "source_type": "third_party",
  "confidence": "Low",
  "affected_cost_items": [
   "TRN-PASS-TAKAYAMA-HOKURIKU"
  ],
  "notes": "Snippet: 5 ngày người lớn ¥19,800 (trẻ em ¥9,900). Nguồn khác ghi ¥14,260 (mua ở nước ngoài) – mâu thuẫn."
 },
 {
  "source_id": "SRC-TRN-40",
  "topic": "Welcome Suica / Suica 2026",
  "provider": "Các bài tổng hợp (tokyocheapo, loyaltylobby, wanderlustdesigners…)",
  "url": "https://tokyocheapo.com/travel/the-return-of-suica-cards/",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "2025–2026",
  "source_type": "third_party",
  "confidence": "Low",
  "affected_cost_items": [
   "TRN-IC-WELCOME-SUICA"
  ],
  "notes": "Snippet: Suica thường bán lại không hạn chế từ 1/3/2025; Welcome Suica bán ở Narita/Haneda, dùng 28 ngày, không đặt cọc; Welcome Suica Mobile (iPhone) từ 3/2025. Trang JR East chặn truy cập."
 },
 {
  "source_id": "SRC-TRN-41",
  "topic": "Hapi-line Fukui ICOCA",
  "provider": "ハピラインふくい (PDF 2023-11-20) / tin tức",
  "url": "https://www.hapi-line.co.jp/files/uploads/231120_02オリジナルICOCA発売（HP用）.pdf",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "từ 2024-03-16",
  "source_type": "official",
  "confidence": "Medium",
  "affected_cost_items": [
   "TRN-IC-HOKURIKU"
  ],
  "notes": "Snippet: ハピラインふくい dùng hệ thống ICOCA của JR West, liên thông IC toàn quốc từ ngày khai trương 16/3/2024. IR Ishikawa: chỉ có bằng chứng gián tiếp (ICOCA nối tới IR いしかわ)."
 },
 {
  "source_id": "SRC-TRN-42",
  "topic": "Coin locker ga Kyoto",
  "provider": "japan-experience / fun-japan / kyotostation.com",
  "url": "https://www.fun-japan.jp/en/articles/14242",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "2026",
  "source_type": "third_party",
  "confidence": "Low",
  "affected_cost_items": [
   "TRN-LUGGAGE-LOCKER"
  ],
  "notes": "Snippet: nhỏ ~¥400–500, vừa ~¥500–700, lớn ~¥700–900, XL ~¥1,000/ngày; không tìm thấy bảng giá chính thức của JR West."
 },
 {
  "source_id": "SRC-TRN-43",
  "topic": "Yamato 宅急便 điều chỉnh giá 10/2025",
  "provider": "ecnomikata / money-lifehack (tin)",
  "url": "https://ecnomikata.com/ecnews/eclogistics/46898/",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "từ 2025-10-01",
  "source_type": "third_party",
  "confidence": "Low",
  "affected_cost_items": [
   "TRN-LUGGAGE-YAMATO-KYO-KAN"
  ],
  "notes": "Snippet: tăng giá cỡ 120–200 khoảng 3.5% từ 1/10/2025; ví dụ cùng vùng (thanh toán không tiền mặt) 120 = 2,630円, 140 = 3,020円. Không có giá Kyoto→Ishikawa; trang ước tính của Yamato trả 404."
 },
 {
  "source_id": "SRC-TRN-44",
  "topic": "kyoto.travel – xe buýt Kyoto",
  "provider": "Kyoto City Tourism Association (official)",
  "url": "https://kyoto.travel/en/info/transportation/bus/index.html",
  "access_status": "JS-only",
  "verified_at": "2026-11-04",
  "validity_period": "hiện hành",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "TRN-KYOTO-CITYBUS"
  ],
  "notes": "'Adults can ride for 230 yen within the flat fare area! (The Express sightseeing bus is 500 yen per person)'."
 },
 {
  "source_id": "SRC-TRN-45",
  "topic": "Kyoto bus 1-day pass bị bãi bỏ",
  "provider": "Time Out / trafficnews (tin 2023)",
  "url": "https://www.timeout.jp/tokyo/ja/news/kyoto-will-stop-selling-the-one-day-bus-pass-to-tackle-overtourism-041023",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "ngừng bán cuối 9/2023, ngừng dùng từ 3/2024",
  "source_type": "third_party",
  "confidence": "Medium",
  "affected_cost_items": [
   "TRN-KYOTO-BUS-1DAY"
  ],
  "notes": "Snippet: 'バス1日券' (700 yen) ngừng bán cuối 9/2023; chỉ còn 地下鉄・バス1日券 1,100 yen. Trang chính thức hiện chỉ liệt kê Subway & Bus 1-Day Pass."
 },
 {
  "source_id": "SRC-TRN-46",
  "topic": "Kansai Railway Pass",
  "provider": "Kết quả tìm kiếm (headout, livejapan, kyoto.travel)",
  "url": "https://kyoto.travel/en/getting-around/tickets-and-passes-that-can-be-used-throughout-kansai-area/",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "không xác định",
  "source_type": "third_party",
  "confidence": "Low",
  "affected_cost_items": [
   "TRN-PASS-KANSAI-RAILWAY"
  ],
  "notes": "Snippet mâu thuẫn: 'valid till May 31, 2026' / 'sold between March 1, 2025 and March 31, 2026'; giá 2 ngày 4,300–4,400, 3 ngày 5,300–5,500 (ngày bài không rõ)."
 },
 {
  "source_id": "SRC-VISA-01",
  "topic": "Tổng quan thủ tục visa cho người Việt (kênh nộp, thời gian xét duyệt, quy định từ chối)",
  "provider": "Tổng Lãnh sự quán Nhật Bản tại TP.HCM",
  "url": "https://web.archive.org/web/20250212115255/https://www.hcmcgj.vn.emb-japan.go.jp/itpr_vi/thithuc.html",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Trang ghi ngày 2024/6/3; ảnh lưu archive 2025-02-12. Trang gốc bị chặn 403 nên không xác nhận được bản hiện hành.",
  "source_type": "official",
  "confidence": "Medium",
  "affected_cost_items": [
   "VISA-FEE-AGENCY-OTHER",
   "VISA-FEE-VFS-SERVICE",
   "VISA-TRAVEL-SUBMIT"
  ],
  "notes": "Trích: 'Người Việt Nam mang hộ chiếu phổ thông nhập cảnh vào Nhật Bản cần phải có visa.' TLSQ TP.HCM phụ trách 'từ các tỉnh Đắk Lắk, Phú Yên trở vào'. 'Cửa sổ tiếp nhận và trả kết quả: tại Các công ty ủy thác và Các công ty du lịch chỉ định (tour trọn gói)'; chỉ vợ/chồng/con của người Nhật/người vĩnh trú được nộp trực tiếp tại TLSQ. 'Thời gian xét duyệt ít nhất là 05 ngày làm việc kể từ ngày Tổng Lãnh sự quán Nhật Bản thụ lý hồ sơ.' Không xét cấp sớm (trừ nhân đạo). Bị từ chối thì 'trong vòng 06 tháng người xin visa không được nộp lại hồ sơ xin visa với cùng một mục đích'; không trả lời lý do từ chối. 'Visa có thể xin trước ngày nhập cảnh Nhật Bản ba (03) tháng'; 'visa hiệu lực 1 lần có thời hạn 03 tháng kể từ ngày cấp'. Cao điểm: cuối 2–đầu 4 và cuối 9–cuối 10. Khuyến cáo chỉ xuất vé sau khi có visa; TLSQ không chịu trách nhiệm phí hủy vé. Công ty ủy thác: 'Khi sử dụng dịch vụ này sẽ phát sinh phí dịch vụ riêng được quyết định bởi các công ty trên'. Hotline visa: +84 28 4458 2397."
 },
 {
  "source_id": "SRC-VISA-02",
  "topic": "Danh mục hồ sơ visa du lịch tự túc (lưu trú ngắn hạn, mục đích du lịch)",
  "provider": "Tổng Lãnh sự quán Nhật Bản tại TP.HCM",
  "url": "https://web.archive.org/web/20260418232415/https://www.hcmcgj.vn.emb-japan.go.jp/itpr_vi/visa_dulich_tutuc.html",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Trang ghi ngày 2024/6/3; ảnh lưu archive 2026-04-18 (vẫn còn hiệu lực tại thời điểm đó).",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "VISA-PHOTO",
   "VISA-PHOTOCOPY",
   "VISA-BANK-CONFIRM",
   "VISA-CERTIFIED-COPY",
   "VISA-TRANSLATION"
  ],
  "notes": "Danh mục 7 mục: (1) Hộ chiếu + 1 bản copy trang nhân thân; (2) Đơn xin visa; (3) 'Hình 4.5cm×3.5cm được chụp trong vòng 6 tháng trở lại' – 1 hình; (4) 'Hồ sơ chứng minh khả năng chi trả chuyến đi (01 trong các giấy tờ sau)': 'Sao kê giao dịch tài khoản trả lương 6 tháng gần nhất' / 'Giấy xác nhận số dư tiền gửi có kỳ hạn (ghi rõ ngày gửi, kỳ hạn, ngày cấp)' / 'Sổ tiết kiệm tiền gửi có kỳ hạn (xuất trình bản gốc, nộp bản copy có dấu xác nhận ghi ngày tháng năm của ngân hàng)' / 'Giấy chứng nhận thu nhập do cơ quan thẩm quyền cấp.' Nếu người khác chi trả: nộp giấy tờ nhân thân người chi trả + giấy tờ chứng minh quan hệ. (5) Chương trình lưu trú ghi từng ngày, có giờ bay, số hiệu chuyến bay, địa chỉ/điện thoại nơi ở; (6) Xác nhận đặt chỗ máy bay/hành trình ('Khuyến cáo không được mua vé khi chưa nhận được visa'); (7) Giấy tờ chứng minh quan hệ người cùng đi (khai sinh, kết hôn; người quen: hình ảnh). KHÔNG nêu số dư tối thiểu, KHÔNG nêu thời gian gửi tối thiểu, KHÔNG nêu thẻ tín dụng, KHÔNG yêu cầu giấy xác nhận công việc/đơn nghỉ phép, KHÔNG yêu cầu dịch thuật hay công chứng."
 },
 {
  "source_id": "SRC-VISA-03",
  "topic": "Bảng lệ phí lãnh sự (VND) giai đoạn 2024–2026",
  "provider": "Tổng Lãnh sự quán Nhật Bản tại TP.HCM",
  "url": "https://web.archive.org/web/20250428173850/https://www.hcmcgj.vn.emb-japan.go.jp/itpr_vi/lephi.html",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Bảng áp dụng 01/04/2025–31/03/2026 (đã hết hiệu lực) – dữ liệu lịch sử",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "VISA-FEE-SINGLE-HIST-2025"
  ],
  "notes": "Áp dụng hồ sơ nộp 01/04/2025–31/03/2026: thị thực nhập cảnh 1 lần 500,000 VND; nhiều lần 1,000,000 VND; quá cảnh 120,000 VND (công dân Ấn Độ: 140,000/140,000/10,000). Giai đoạn 24/03/2025–31/03/2025 và 01/04/2024–23/03/2025: 520,000 / 1,030,000 / 120,000. Lệ phí thanh toán bằng tiền mặt VND. Trang cũng nêu lệ phí được điều chỉnh hàng năm (thông lệ áp dụng từ 1/4)."
 },
 {
  "source_id": "SRC-VISA-04",
  "topic": "Visa lưu trú ngắn hạn nhiều lần cho công dân Việt Nam – điều kiện & hồ sơ",
  "provider": "Tổng Lãnh sự quán Nhật Bản tại TP.HCM",
  "url": "https://web.archive.org/web/20250212101703/https://www.hcmcgj.vn.emb-japan.go.jp/itpr_vi/visa_multiple2014.html",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Trang ghi ngày 2024/6/3; ảnh lưu 2025-02-12",
  "source_type": "official",
  "confidence": "Medium",
  "affected_cost_items": [
   "VISA-FEE-MULTIPLE"
  ],
  "notes": "Điều kiện (một trong): (a) đã từng đến Nhật lưu trú ngắn hạn trong 03 năm gần đây, không vi phạm, và đủ khả năng chi trả; (b) đã từng đến Nhật trong 03 năm gần đây và nhiều lần đến các nước G7 khác trong cùng thời gian; (c) 'Người có đủ năng lực kinh tế' và vợ/chồng/con. Thời hạn lưu trú 15 hoặc 30 ngày; hiệu lực tối đa 05 năm. Hồ sơ gồm 'Giấy chứng nhận thu nhập ... do cơ quan nhà nước cấp, Giấy xác nhận số dư tiền gửi ngân hàng hoặc Sổ tiết kiệm', 'Giấy chứng nhận công việc', 'Bản giải trình lý do cần thiết xin cấp thị thực nhiều lần'. Không nêu ngưỡng thu nhập/số dư cụ thể."
 },
 {
  "source_id": "SRC-VISA-05",
  "topic": "Hồ sơ visa quá cảnh Nhật (trước thay đổi 1/7/2026)",
  "provider": "Tổng Lãnh sự quán Nhật Bản tại TP.HCM",
  "url": "https://web.archive.org/web/20250713012635/https://www.hcmcgj.vn.emb-japan.go.jp/itpr_vi/visa_quacanh.html",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Trang ghi 2024/6/3; có thể đã lỗi thời sau 1/7/2026 (xem SRC-VISA-14)",
  "source_type": "official",
  "confidence": "Low",
  "affected_cost_items": [
   "VISA-FEE-TRANSIT"
  ],
  "notes": "Quá cảnh = ghé Nhật trên đường đi nước thứ ba, dưới 15 ngày, chỉ tham quan/nghỉ ngơi. Hồ sơ: hộ chiếu, đơn, ảnh 4.5×3.5 cm, xác nhận đặt chỗ vé quá cảnh, visa/giấy phép nhập cảnh nước đến cuối."
 },
 {
  "source_id": "SRC-VISA-06",
  "topic": "Visa tour trọn gói qua công ty du lịch chỉ định",
  "provider": "Tổng Lãnh sự quán Nhật Bản tại TP.HCM",
  "url": "https://web.archive.org/web/20250212103205/https://www.hcmcgj.vn.emb-japan.go.jp/itpr_vi/tourtrongoicongtydulichchidinh.html",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Chế độ từ 20/11/2014; ảnh lưu 2025-02-12",
  "source_type": "official",
  "confidence": "Medium",
  "affected_cost_items": [],
  "notes": "Chế độ visa 1 lần đơn giản hóa cho khách tour trọn gói của công ty du lịch được chỉ định: lược bỏ một phần giấy tờ (kể cả chứng minh khả năng chi trả). Công ty lo vé, nơi ở, di chuyển; 'Bản thân người tham gia đoàn tour không được tự mình đặt phòng khách sạn'; lưu trú trong vòng 15 ngày. Không áp dụng cho du lịch tự túc."
 },
 {
  "source_id": "SRC-VISA-07",
  "topic": "Danh sách công ty ủy thác xin visa (TLSQ TP.HCM)",
  "provider": "Tổng Lãnh sự quán Nhật Bản tại TP.HCM",
  "url": "https://web.archive.org/web/20241102000425/https://www.hcmcgj.vn.emb-japan.go.jp/visa/RegisteredOutsourcingOffices.pdf",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Bản lưu 2024-11-02; danh sách có thể đã thay đổi",
  "source_type": "official",
  "confidence": "Medium",
  "affected_cost_items": [
   "VISA-FEE-VFS-SERVICE",
   "VISA-FEE-AGENCY-OTHER"
  ],
  "notes": "'REGISTERED TRAVEL AGENCIES' LIST FOR OUTSOURCING VISA PROCEDURES' gồm 12 đơn vị: Indochina, Vietravel, Perfecttour, Transviet, Liên Bang, Viettours, TST, Saigontourist, JTB-TNT, Song Hàn (chi nhánh HCM – bị đình chỉ 22/7/2024–22/1/2025), Tagger Travel, VFS GLOBAL. Lưu ý trong PDF: 'Không tiếp nhận hồ sơ cá nhân tại Tổng Lãnh sự quán Nhật Bản' và 'Xin visa tại các công ty ủy thác sẽ có tính phí thêm.'"
 },
 {
  "source_id": "SRC-VISA-08",
  "topic": "Lệ phí visa từ 1/7/2026 (báo chí dẫn Đại sứ quán Nhật tại Việt Nam)",
  "provider": "Znews (Tri thức – Znews)",
  "url": "https://lifestyle.zingnews.vn/dsq-nhat-ban-tai-viet-nam-chinh-thuc-cap-nhat-phi-visa-2-59-trieu-dong-post1663062.html",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Hồ sơ thụ lý 1/7/2026–31/3/2027",
  "source_type": "news",
  "confidence": "High",
  "affected_cost_items": [
   "VISA-FEE-SINGLE",
   "VISA-FEE-MULTIPLE"
  ],
  "notes": "Bài 25/6/2026: Đại sứ quán Nhật tại Việt Nam cập nhật lệ phí 'đối với hồ sơ được thụ lý từ 1/7/2026-31/3/2027': visa 1 lần 'tăng từ 520.000 đồng lên 2.590.000 đồng'; 2 lần/nhiều lần 'tăng từ 1.030.000 đồng lên 5.170.000 đồng'; gia hạn giấy phép tái nhập quốc 'giữ nguyên 520.000 đồng'. Không nêu phí quá cảnh. (URL gốc znews.vn chuyển hướng 301 sang lifestyle.zingnews.vn.)"
 },
 {
  "source_id": "SRC-VISA-09",
  "topic": "Lệ phí visa từ 1/7/2026 (JPY và VND)",
  "provider": "Tuổi Trẻ Online",
  "url": "https://tuoitre.vn/nhat-ban-tang-phi-visa-tu-1-7-nguoi-viet-ton-hon-5-trieu-dong-100260625145100685.htm",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Từ 1/7/2026",
  "source_type": "news",
  "confidence": "High",
  "affected_cost_items": [
   "VISA-FEE-SINGLE",
   "VISA-FEE-MULTIPLE"
  ],
  "notes": "Bài 25/6/2026: visa 1 lần 'tăng từ 3.000 yen lên 15.000 yen'; nhiều lần 'từ 6.000 yen lên 30.000 yen'; với người Việt theo bảng mới của Đại sứ quán: 2.590.000 đồng (1 lần) và 5.170.000 đồng (nhiều lần). Không nêu phí quá cảnh, hoàn phí, eVISA."
 },
 {
  "source_id": "SRC-VISA-10",
  "topic": "Lệ phí visa áp dụng từ 1/4/2026 (trước đợt tăng 1/7)",
  "provider": "Znews",
  "url": "https://lifestyle.zingnews.vn/nhat-ban-tang-phi-visa-tu-14-post1638632.html",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Công bố cho kỳ 1/4/2026–31/3/2027 nhưng đã bị thay thế từ 1/7/2026",
  "source_type": "news",
  "confidence": "High",
  "affected_cost_items": [
   "VISA-FEE-SINGLE-HIST-2026Q2",
   "VISA-FEE-TRANSIT"
  ],
  "notes": "Bài 28/3/2026 dẫn thông báo Đại sứ quán ngày 27/3/2026: 1 lần 500.000→520.000 đồng; nhiều lần 1.000.000→1.030.000 đồng; quá cảnh 'giữ nguyên ở mức 120.000 đồng'."
 },
 {
  "source_id": "SRC-VISA-11",
  "topic": "Trung tâm tiếp nhận hồ sơ thị thực Nhật Bản (VFS Global) tại Việt Nam – trang tiếng Việt",
  "provider": "VFS Global (đơn vị ủy thác được TLSQ chỉ định)",
  "url": "https://www.vfsglobal.com/one-pager/japan/vietnam/vietnamese/index.html",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Không ghi ngày; footer © 2021; bảng lệ phí visa trên trang đã lỗi thời (520.000/1.030.000/120.000) nên phí dịch vụ cũng có thể đã lỗi thời",
  "source_type": "official",
  "confidence": "Medium",
  "affected_cost_items": [
   "VISA-FEE-VFS-SERVICE",
   "VISA-PHOTO"
  ],
  "notes": "'Công dân Việt Nam hiện đang sinh sống ở Việt Nam có thể nộp hồ sơ ở Trung tâm tiếp nhận hồ sơ xin thị thực Nhật Bản tại 2 thành phố: Hà Nội và Thành phố Hồ Chí Minh.' Phí dịch vụ VFS 200,000 VND 'đã bao gồm thuế', trả tiền mặt VND cùng lệ phí visa khi nộp. 'Tất cả các phí dịch vụ đều không được hoàn trả.' Thời gian xử lý: '5 ngày làm việc không kể ngày nộp hồ sơ tại Hồ Chí Minh' (Hà Nội 6 ngày); phần tổng quan lại ghi 'tối thiểu 9 ngày làm việc' (mâu thuẫn). 'Những khách du lịch ngắn hạn tại Việt Nam không thể nộp hồ sơ ... tại đây' (ý chỉ người nước ngoài đang du lịch ngắn hạn tại VN). Ảnh: '01 ảnh 3,5cm x 4,5cm (ảnh chụp không quá 06 tháng)'. Không liệt kê phí chuyển phát/dịch vụ bổ trợ. Bản visa.vfsglobal.com/one-pager/... bị 403."
 },
 {
  "source_id": "SRC-VISA-12",
  "topic": "VFS Global Japan Vietnam – trang tiếng Anh",
  "provider": "VFS Global",
  "url": "https://www.vfsglobal.com/one-pager/japan/vietnam/english/index.html",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Không ghi ngày; bảng phí visa lỗi thời",
  "source_type": "official",
  "confidence": "Medium",
  "affected_cost_items": [
   "VISA-FEE-VFS-SERVICE",
   "VISA-REFUND"
  ],
  "notes": "'All visa fees must be paid in Vietnamese Dong in cash with the application.' 'VFS Global Service Fee' 200.000 VND 'inclusive of all applicable taxes'. 'All fees are non-refundable.' Xử lý: '5 working days excluding the date of the application in Hochiminh'. 'Except the Transit visa case, the Embassy Officers do not require applicants providing flight tickets.' (mâu thuẫn với danh mục TLSQ yêu cầu xác nhận đặt chỗ). Ảnh 3.5cm x 4.5cm, không quá 6 tháng. Mang theo hộ chiếu cũ nếu có."
 },
 {
  "source_id": "SRC-VISA-13",
  "topic": "JAPAN eVISA – điều kiện cho công dân Việt Nam",
  "provider": "Bộ Ngoại giao Nhật Bản (MOFA)",
  "url": "https://www.mofa.go.jp/j_info/visit/visa/visaonline.html",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "Snippet ghi 'As of May 15 2026'",
  "source_type": "official",
  "confidence": "Medium",
  "affected_cost_items": [],
  "notes": "Trang bị 403. Snippet tìm kiếm: eVISA áp dụng cho 'Nationals of Viet Nam, who reside in Viet Nam and participate in a packaged tour organized by designated travel agencies'; 'For nationals of Viet Nam residing in Viet Nam ... the period of stay of electronic visas will be \"15 days\"'; chỉ hộ chiếu phổ thông. Một snippet khác (bản 15/5/2026) chỉ nêu 15 ngày, không nhắc điều kiện tour – chưa xác nhận được điều kiện tour còn hay đã bỏ. Báo VN (VOV, Tuổi Trẻ News 30/10/2023) ghi eVISA cho khách đoàn tour từ 1/11/2023."
 },
 {
  "source_id": "SRC-VISA-14",
  "topic": "Bãi bỏ loại visa quá cảnh từ 1/7/2026; phí mới toàn cầu",
  "provider": "Business Today (India)",
  "url": "https://www.businesstoday.in/nri/visa/story/japan-raised-visa-fees-globally-from-july-1-but-indians-to-still-pay-just-rs-500-heres-why-541464-2026-07-07",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Từ 1/7/2026",
  "source_type": "news",
  "confidence": "Medium",
  "affected_cost_items": [
   "VISA-FEE-TRANSIT"
  ],
  "notes": "'Japan has abolished the separate transit visa category for all nationalities.' Người trước đây dùng visa quá cảnh nay có thể cần visa lưu trú ngắn hạn. Bài cập nhật 7/7/2026. Snippet trang TLSQ Nhật tại San Francisco (PDF bị 403) cũng ghi 'effective July 1st, 2026, we will no longer issue transit visas'. Chưa có xác nhận riêng của Đại sứ quán Nhật tại Việt Nam."
 },
 {
  "source_id": "SRC-VISA-15",
  "topic": "Thông báo TLSQ Nhật tại San Francisco về phí mới & ngừng cấp visa quá cảnh",
  "provider": "Consulate-General of Japan in San Francisco",
  "url": "https://www.sf.us.emb-japan.go.jp/files/101048791.pdf",
  "access_status": "Blocked",
  "verified_at": "2026-11-04",
  "validity_period": "Từ 1/7/2026",
  "source_type": "official",
  "confidence": "Low",
  "affected_cost_items": [
   "VISA-FEE-TRANSIT"
  ],
  "notes": "WebFetch 403. Chỉ có snippet tìm kiếm: 'effective July 1st, 2026, we will no longer issue transit visas' và người quá cảnh có thể xin visa 1 lần mục đích quá cảnh qua eVISA (áp dụng cho khu vực có eVISA). Không phải nguồn của Việt Nam."
 },
 {
  "source_id": "SRC-VISA-16",
  "topic": "Thuế khách du lịch quốc tế (国際観光旅客税)",
  "provider": "Cục Thuế quốc gia Nhật Bản (国税庁 NTA)",
  "url": "https://www.nta.go.jp/publication/pamph/kansetsu/kanko/index.htm",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Mức 3,000 JPY áp dụng cho lần xuất cảnh từ 1/7/2026 (Reiwa 8)",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "JP-TOURIST-TAX"
  ],
  "notes": "Đọc bằng curl (trang Shift_JIS). Trích: '出国１回につき3,000円'; '（注）令和８年７月１日より前に締結された一定の運送契約による同日以後の出国については、1,000円の税率が適用されます。' Miễn thuế (非課税): '乗継旅客（入国後24時間以内に出国する者）', '2歳未満の者'. Q&A sửa đổi tháng 4/2026."
 },
 {
  "source_id": "SRC-VISA-17",
  "topic": "Thuế khách du lịch quốc tế – trang Hải quan Nhật",
  "provider": "Japan Customs (税関)",
  "url": "https://www.customs.go.jp/kaigairyoko/ryokakuzei.htm",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "（最終更新：令和８年７月１日）",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "JP-TOURIST-TAX"
  ],
  "notes": "Trích: '出国１回につき３,０００円（注）令和８年７月１日より前に締結された一定の運送契約による同日以後の出国については、1,000円の税率が適用されます。' Hãng vận chuyển thu hộ (cộng vào giá vé); máy bay riêng tự nộp cho Hải quan."
 },
 {
  "source_id": "SRC-VISA-18",
  "topic": "Visit Japan Web miễn phí; cảnh báo trang giả",
  "provider": "Japan Customs",
  "url": "https://www.customs.go.jp/english/news/20260528e.html",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Trang không ghi ngày; đường dẫn gợi ý 28/5/2026",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "JP-VJW"
  ],
  "notes": "'Japan Customs does not charge any fee for electronic declaration procedures required upon arrival in Japan.' 'Visit Japan Web is available free of charge.' Cảnh báo 'fake websites impersonating Visit Japan Web' thu phí."
 },
 {
  "source_id": "SRC-VISA-19",
  "topic": "Thuế xuất cảnh tăng – cách thu",
  "provider": "JNTO (japan.travel, Canada)",
  "url": "https://www.japan.travel/en/ca/news/japans-international-tourist-tax-is-increasing/",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Từ 1/7/2026",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "JP-TOURIST-TAX"
  ],
  "notes": "'will increase from 1,000 JPY to 3,000 JPY' 'As of July 1st, 2026'. 'In the vast majority of cases, the tax is automatically factored into passengers' return ticket at the point of purchase.'"
 },
 {
  "source_id": "SRC-VISA-20",
  "topic": "Trạng thái JESTA",
  "provider": "Time Out Tokyo / tổng hợp kết quả tìm kiếm",
  "url": "https://www.timeout.com/tokyo/news/japan-moves-to-implement-new-pre-travel-jesta-authorisation-system-from-2028-031726",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "Dự kiến triển khai trong năm tài khóa 2028",
  "source_type": "news",
  "confidence": "Medium",
  "affected_cost_items": [
   "JP-JESTA"
  ],
  "notes": "Snippet: JESTA chưa triển khai; mục tiêu cuối năm tài khóa 2028; Nội các thông qua sửa đổi Luật Xuất nhập cảnh ngày 10/3/2026 (theo snippet); chỉ áp dụng cho công dân nước được miễn visa – người Việt (cần visa) không thuộc diện JESTA. Phí chưa công bố."
 },
 {
  "source_id": "SRC-VISA-21",
  "topic": "Dịch vụ visa du lịch Nhật (bên thứ ba)",
  "provider": "Tân Văn Lang (công ty dịch vụ visa)",
  "url": "https://tanvanlang.com/visa-du-lich-nhat-ban/",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "'Cập nhật lần cuối: 08/05/2026' (trước đợt tăng phí 1/7/2026)",
  "source_type": "third_party",
  "confidence": "Low",
  "affected_cost_items": [
   "VISA-SVC-THIRDPARTY-TVL"
  ],
  "notes": "'Dịch vụ tư vấn visa Nhật Bản trọn gói chỉ 2tr5 tại TP.HCM, Hà Nội, Đà Nẵng'; 'Giá trọn gói, không phát sinh phí' nhưng không ghi rõ có gồm lệ phí lãnh sự không. 'VISA KO ĐẠT SẼ ĐƯỢC HOÀN PHÍ LSQ' (chỉ hoàn lệ phí lãnh sự – trái với VFS ghi 'All fees are non-refundable'). Ghi phí VFS 200.000 VNĐ/người; thời gian 7–9 ngày làm việc qua VFS; ảnh 4.5×3.5 cm; lệ phí cũ 520.000/1.030.000."
 },
 {
  "source_id": "SRC-VISA-22",
  "topic": "Chi phí làm visa Nhật (bên thứ ba, cũ)",
  "provider": "Vietnam Booking",
  "url": "https://www.vietnambooking.com/visa/faqs-visa/lam-visa-di-nhat-het-bao-nhieu-tien.html",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Đăng/sửa 2023-02-28; bảng phí áp dụng 1/4/2023–31/3/2024 – lỗi thời",
  "source_type": "third_party",
  "confidence": "Low",
  "affected_cost_items": [
   "VISA-SVC-THIRDPARTY-VNB"
  ],
  "notes": "Gói visa du lịch '~ 150 USD'; không rõ có gồm lệ phí lãnh sự; photocopy, dịch thuật/công chứng, bảo hiểm là chi phí riêng. Không nêu chính sách hoàn phí."
 },
 {
  "source_id": "SRC-VISA-23",
  "topic": "Bảng giá dịch vụ visa Nhật (bên thứ ba)",
  "provider": "Vietnam Booking",
  "url": "https://www.vietnambooking.com/visa-product/dich-vu-lam-visa-nhat-ban.html",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Không ghi ngày (có dòng 'Nhập cảnh sớm nhất dự kiến: 19/11/2026')",
  "source_type": "third_party",
  "confidence": "Low",
  "affected_cost_items": [
   "VISA-SVC-THIRDPARTY-VNB"
  ],
  "notes": "Không có gói du lịch riêng; visa công tác 1 lần 250 USD, nhiều lần 310 USD, gia đình 165 USD; 'Dịch vụ chứng minh tài chính xin visa Nhật Bản' 92 USD; 'Dịch vụ chứng minh công việc' 37 USD. Hoàn tiền 'tùy trường hợp cụ thể'. CẢNH BÁO: dịch vụ 'chứng minh tài chính/công việc' hộ là rủi ro – TLSQ nêu 'xử lý nghiêm trường hợp xin visa không đúng sự thật'. Không đưa vào mô hình."
 },
 {
  "source_id": "SRC-VISA-24",
  "topic": "Phí xin visa Nhật (bên thứ ba)",
  "provider": "ACC Group",
  "url": "https://accgroup.vn/phi-xin-visa-nhat",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Không ghi ngày (ảnh tải lên 2024/08)",
  "source_type": "third_party",
  "confidence": "Low",
  "affected_cost_items": [
   "VISA-REFUND"
  ],
  "notes": "Không công bố giá dịch vụ. Liệt kê lệ phí cũ 520.000/1.030.000/120.000. Nói 'thông thường' lệ phí visa không được hoàn nếu bị từ chối. Dịch thuật, công chứng, chứng thực là chi phí thêm."
 },
 {
  "source_id": "SRC-VISA-25",
  "topic": "Giá chụp ảnh thẻ tại TP.HCM",
  "provider": "Toplist.vn",
  "url": "https://toplist.vn/top-list/tiem-chup-anh-the-lay-ngay-dep-nhat-tphcm-15652.htm",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Không ghi ngày đăng",
  "source_type": "blog",
  "confidence": "Low",
  "affected_cost_items": [
   "VISA-PHOTO"
  ],
  "notes": "Mắt Vàng Studio 'dao động khoảng 55.000 – 75.000 đồng tùy gói dịch vụ và thời gian lấy ảnh'; Hải Triều Studio '10.000 – 60.000 đồng tùy kích thước ảnh'; chụp tự động Anh Riết '~50.000 (file mềm) / ~60.000 (ảnh in)'; mức chung TP.HCM 'dao động từ 30.000–150.000 đồng'. (www.toplist.vn lỗi chứng chỉ; dùng toplist.vn.)"
 },
 {
  "source_id": "SRC-VISA-26",
  "topic": "Ảnh visa Nhật – kích thước & giá (bên thứ ba)",
  "provider": "Vietnam Booking",
  "url": "https://www.vietnambooking.com/visa/tin-tuc-visa/anh-visa-nhat-ban.html",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Đăng 08/08/2024",
  "source_type": "third_party",
  "confidence": "Low",
  "affected_cost_items": [
   "VISA-PHOTO"
  ],
  "notes": "Ghi 'Kích cỡ ảnh xin visa Nhật Bản quy định 45mm x 45mm' – MÂU THUẪN với TLSQ TP.HCM và VFS (4.5×3.5 cm). Giá studio 'thường dao động từ 50.000VNĐ đến 150.000 VNĐ cho một bộ ảnh'."
 },
 {
  "source_id": "SRC-VISA-27",
  "topic": "Lệ phí chứng thực bản sao từ bản chính",
  "provider": "Cổng thông tin Bộ Tài chính Việt Nam (hỏi đáp chính sách)",
  "url": "https://portal.mof.gov.vn/hoidapcstc/home/cthoidap/163540",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Trả lời ngày 10/07/2026; căn cứ Thông tư 226/2016/TT-BTC",
  "source_type": "official",
  "confidence": "Medium",
  "affected_cost_items": [
   "VISA-CERTIFIED-COPY"
  ],
  "notes": "Phí chứng thực bản sao từ bản chính '2.000 đồng/trang' (STT 1 Điều 4 Thông tư 226/2016/TT-BTC). Trang không nêu mức từ trang thứ 3 (1.000 đ) và trần 200.000 đ/bản – các mức đó chỉ thấy ở nguồn tổng hợp (hoatieu.vn, snippet)."
 },
 {
  "source_id": "SRC-VISA-28",
  "topic": "Phí xác nhận số dư sổ tiết kiệm (ví dụ 1 ngân hàng)",
  "provider": "Techcombank – Biểu phí dịch vụ tiền gửi tiết kiệm KH thường",
  "url": "https://techcombank.com/content/dam/techcombank/public-site/documents/techcombank-bieu-phi-dich-vu-tien-gui-tiet-kiem-kh-thuong.pdf",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Không rõ ngày hiệu lực của biểu phí",
  "source_type": "official",
  "confidence": "Medium",
  "affected_cost_items": [
   "VISA-BANK-CONFIRM"
  ],
  "notes": "Mục 4.5 CN20605 'Xác nhận số dư Sổ tiết kiệm/Tài khoản tiền gửi có kỳ hạn/Giấy tờ có giá': 50,000 VND/bản đầu tiên; 10,000 VND/mỗi bản tiếp theo. Chỉ là ví dụ Techcombank; ngân hàng khác khác mức (snippet: VPBank có mức 500.000 VND cho giấy xác nhận từ lần thứ hai – chưa mở)."
 },
 {
  "source_id": "SRC-VISA-29",
  "topic": "Taiwan Travel Authorization Certificate (TAC) cho công dân Việt Nam",
  "provider": "Bureau of Consular Affairs, MOFA Taiwan (BOCA)",
  "url": "https://www.boca.gov.tw/cp-220-1885-b6ae7-2.html",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Không ghi ngày",
  "source_type": "official",
  "confidence": "Medium",
  "affected_cost_items": [],
  "notes": "Công dân Việt Nam 'can apply online for an ROC Travel Authorization Certificate'. Điều kiện: hộ chiếu còn ≥6 tháng, có vé đi tiếp/khứ hồi, chưa từng làm lao động phổ thông tại Đài Loan; và một trong: thẻ cư trú/visa còn hiệu lực ('electronic visa must be printed out') hoặc hết hạn <10 năm của Nhật (và các nước khác). TAC hiệu lực 90 ngày, nhiều lần, mỗi lần lưu trú 30 ngày. Phí không nêu."
 },
 {
  "source_id": "SRC-VISA-30",
  "topic": "Điều kiện dùng visa Nhật cho TAC (NIA Taiwan)",
  "provider": "National Immigration Agency (Taiwan) – cổng TAC",
  "url": "https://niaspeedy.immigration.gov.tw/nia_southeast/",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "Không rõ",
  "source_type": "official",
  "confidence": "Low",
  "affected_cost_items": [],
  "notes": "Snippet: 'Applicants who use a visa issued by Japan as the required document must present the proof record of entering Japan or a confirmed onward ticket to Japan when entering Taiwan.' Snippet khác: từ 1/8/2026 hộ chiếu Campuchia không còn đủ điều kiện TAC (không ảnh hưởng VN). Một blog (visatraveler) cho rằng visa Nhật CHƯA SỬ DỤNG không được chấp nhận – mâu thuẫn, chưa xác minh."
 },
 {
  "source_id": "SRC-VISA-31",
  "topic": "Yêu cầu visa Hồng Kông theo quốc tịch",
  "provider": "Immigration Department, HKSAR",
  "url": "https://www.immd.gov.hk/eng/services/visas/visit-transit/visit-visa-entry-permit.html",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Không ghi ngày",
  "source_type": "official",
  "confidence": "Medium",
  "affected_cost_items": [],
  "notes": "Việt Nam: 'Visa Required#' (# = hộ chiếu ngoại giao/công vụ miễn 14 ngày). Nhóm cần visa có tiêu đề cột 'Always require VISA, except in direct transit by air and when the person does not leave the airport transit area' – Việt Nam không bị đánh dấu * (nhóm cần visa cả khi quá cảnh airside)."
 },
 {
  "source_id": "SRC-VISA-32",
  "topic": "Visa Hồng Kông cho người Việt (HKETO Singapore)",
  "provider": "Hong Kong Economic and Trade Office, Singapore",
  "url": "https://www.hketosin.gov.hk/visiting-hong-kong.php",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Không ghi ngày",
  "source_type": "official",
  "confidence": "Medium",
  "affected_cost_items": [],
  "notes": "Người Việt 'Need to apply for a \"visit/transit\" visa'. 'Effective from 25 October 2023, Vietnamese nationals meeting certain criteria may apply for multiple-journey visit visa' hiệu lực tới 24 tháng, mỗi lần ≤14 ngày. 'For nationals of some countries, even making transits through Hong Kong airport on the airside still require a visa' (không nêu Việt Nam)."
 },
 {
  "source_id": "SRC-VISA-33",
  "topic": "Trung Quốc thêm Việt Nam vào chính sách miễn visa quá cảnh 240 giờ",
  "provider": "Shanghai Municipal People's Government (english.shanghai.gov.cn)",
  "url": "https://english.shanghai.gov.cn/en-Latest-WhatsNew/20260820/bcaad9737db44e6ab788dfd785832b6b.html",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Công bố 20/8/2026; ngày hiệu lực không ghi trên trang",
  "source_type": "official",
  "confidence": "Medium",
  "affected_cost_items": [],
  "notes": "'The policy applies to citizens of 57 countries' – Kyrgyzstan và Việt Nam mới được thêm. Cần giấy tờ còn hạn ≥3 tháng và 'onward tickets with confirmed seats and departure dates to a third country or region within 240 hours'; '65 designated ports across 24 provincial-level regions'. Trang không nêu riêng Beijing Capital (PEK). Tuổi Trẻ News 20/8/2026 cũng đưa tin (chỉ snippet)."
 },
 {
  "source_id": "SRC-VISA-34",
  "topic": "Miễn visa quá cảnh Hàn Quốc (thông báo 30/12/2025)",
  "provider": "Đại sứ quán Hàn Quốc tại Canada (mofa.go.kr)",
  "url": "https://www.mofa.go.kr/ca-en/brd/m_5238/view.do?page=1&seq=727682",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Thông báo 2025-12-30",
  "source_type": "official",
  "confidence": "Medium",
  "affected_cost_items": [],
  "notes": "Miễn visa nhập cảnh khi quá cảnh tối đa 30 ngày cho người có visa/thường trú còn hạn của Canada, Mỹ, Úc, New Zealand (hoặc 32 nước châu Âu) – visa NHẬT KHÔNG nằm trong danh sách. Việt Nam được nêu làm ví dụ quốc tịch có thể dùng chương trình nếu có visa Canada. Chương trình Incheon transit tour: vé nối chuyến trong 72 giờ. Trang không mô tả quá cảnh airside."
 },
 {
  "source_id": "SRC-VISA-35",
  "topic": "Chính sách miễn visa mới của Thái Lan từ 15/9/2026",
  "provider": "TAT News (Tourism Authority of Thailand)",
  "url": "https://www.tatnews.org/2026/09/thailand-introduces-new-30-day-and-15-day-visa-exemption-rules-from-15-september/",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "Từ 15/9/2026",
  "source_type": "official",
  "confidence": "Low",
  "affected_cost_items": [],
  "notes": "Việt Nam KHÔNG có trong danh sách 60 nước 30 ngày, nhóm 15 ngày hay VOA của chương trình đơn phương; trang ghi 'Separate bilateral and related entry arrangements will continue to apply where relevant' – miễn visa song phương Việt Nam–Thái Lan (30 ngày theo nguồn bên thứ ba) không được trang này xác nhận."
 },
 {
  "source_id": "SRC-VISA-36",
  "topic": "Các nước miễn visa cho hộ chiếu phổ thông Việt Nam (Thái Lan, Philippines)",
  "provider": "Vietnam Booking (tổng hợp)",
  "url": "https://www.vietnambooking.com/visa/faqs-visa/di-du-lich-dong-nam-a-co-can-visa-khong.html",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "Không rõ",
  "source_type": "third_party",
  "confidence": "Low",
  "affected_cost_items": [],
  "notes": "Snippet: Thái Lan miễn visa 30 ngày cho hộ chiếu phổ thông VN; Philippines 21 ngày. Một số trang tổng hợp khác ghi Philippines 30 ngày cho công dân ASEAN – mâu thuẫn, chưa có nguồn chính thức."
 },
 {
  "source_id": "SRC-VISA-37",
  "topic": "Địa chỉ VFS Global Nhật tại Hà Nội/TP.HCM (bên thứ ba)",
  "provider": "Tân Văn Lang",
  "url": "https://tanvanlang.com/vfs-global/",
  "access_status": "Accessible",
  "verified_at": "2026-11-04",
  "validity_period": "'Cập nhật lần cuối: 04/11/2026'",
  "source_type": "third_party",
  "confidence": "Low",
  "affected_cost_items": [
   "VISA-TRAVEL-SUBMIT",
   "VISA-COURIER"
  ],
  "notes": "VFS TP.HCM: 'Tầng 4, Tòa nhà Resco, 94-96 Nguyễn Du, Phường Bến Nghé, Quận 1'; Hà Nội: 'Tầng 3, Tòa nhà Gelex, 52 Lê Đại Hành'. Chuyển phát nhanh có 'mức phí riêng biệt' (không nêu số)."
 },
 {
  "source_id": "SRC-VISA-38",
  "topic": "Quy tắc chuyển tiếp thuế xuất cảnh theo ngày xuất vé (観光庁)",
  "provider": "Japan Tourism Agency (MLIT)",
  "url": "https://www.mlit.go.jp/kankocho/content/001996464.pdf",
  "access_status": "Search-snippet-only",
  "verified_at": "2026-11-04",
  "validity_period": "Từ 1/7/2026",
  "source_type": "official",
  "confidence": "Medium",
  "affected_cost_items": [
   "JP-TOURIST-TAX"
  ],
  "notes": "Snippet: '令和８年６月 30 日までに発券された一定の航空券等で出国する場合には、引上げ前の税率（1,000 円）が適用される経過措置があります。' (vé xuất trước 30/6/2026 vẫn 1,000 JPY). Đã cố mở PDF 001996466.pdf nhưng không trích được text. Với chuyến đi sau 11/2026 và vé mua sau 30/6/2026: 3,000 JPY."
 },
 {
  "source_id": "SRC-VISA-39",
  "topic": "Danh sách quốc gia miễn visa ngắn hạn vào Nhật (Visa Exemption Arrangements)",
  "provider": "Ministry of Foreign Affairs of Japan (MOFA)",
  "url": "https://web.archive.org/web/20261027160512/https://www.mofa.go.jp/j_info/visit/visa/short/novisa.html",
  "access_status": "Accessible",
  "verified_at": "2026-11-05",
  "validity_period": "Ảnh lưu Internet Archive ngày 2026-10-27; trang gốc mofa.go.jp trả 403 cho truy cập tự động.",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "VISA-FEE-AGENCY-OTHER",
   "VISA-FEE-VFS-SERVICE"
  ],
  "notes": "Trích: 'Japan has reciprocal visa exemption arrangements with 74 countries and regions' — có 'Germany (Note 8)'. 'Period of Stay ... \"90 days\" for other countries and regions.' Note 8: công dân các nước được miễn visa tới 6 tháng theo thỏa thuận song phương, nếu muốn ở quá 90 ngày phải xin gia hạn tại Cục Xuất nhập cảnh. Áp dụng cho mục đích ngắn hạn (du lịch, thăm thân, công tác không nhận thù lao)."
 },
 {
  "source_id": "SRC-VISA-40",
  "topic": "Lệ phí visa năm 2026 (hồ sơ thụ lý 1/7/2026–31/3/2027)",
  "provider": "Đại sứ quán Nhật Bản tại Việt Nam",
  "url": "https://www.vn.emb-japan.go.jp/itpr_ja/visanhapcanhnhatban.html",
  "access_status": "Accessible (qua ảnh chụp người dùng; máy nghiên cứu bị 403)",
  "verified_at": "2026-11-05",
  "validity_period": "Trang ghi ngày 2026/6/25; áp dụng hồ sơ thụ lý 1/7/2026–31/3/2027",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "VISA-FEE-SINGLE",
   "VISA-FEE-MULTIPLE"
  ],
  "notes": "Ảnh chụp / PDF do chủ dự án cung cấp ngày 2026-11-05 (docs/budget/officials/, không đưa lên git): «Screenshot 2026-11-05 061222.png». Bảng: Visa 1 lần – phổ thông 2,590,000; người Ấn Độ 140,000. Visa 2 lần / nhiều lần – phổ thông 5,170,000; người Ấn Độ 140,000. Gia hạn thời hạn cho phép tái nhập quốc 520,000 (VND). URL là trang mục lục visa có liên kết «Lệ phí visa» (URL trang lệ phí không hiện trong ảnh)."
 },
 {
  "source_id": "SRC-VISA-41",
  "topic": "Danh mục hồ sơ visa du lịch tự túc — khu vực TLSQ TP.HCM",
  "provider": "Tổng Lãnh sự quán Nhật Bản tại TP.HCM",
  "url": "https://www.hcmcgj.vn.emb-japan.go.jp/itpr_vi/visa_dulich_tutuc.html",
  "access_status": "Accessible (qua ảnh chụp người dùng)",
  "verified_at": "2026-11-05",
  "validity_period": "Ngày đăng không hiện trong ảnh; ảnh chụp 2026-11-05",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [
   "VISA-PHOTO",
   "VISA-BANK-CONFIRM"
  ],
  "notes": "Ảnh chụp / PDF do chủ dự án cung cấp ngày 2026-11-05 (docs/budget/officials/, không đưa lên git): «Screenshot 2026-11-05 060754.png» (mục 1–7). (1) Hộ chiếu – 1 bản gốc + 1 bản copy trang thông tin. (2) Đơn xin visa – ghi ngày nộp, ký giống chữ ký hộ chiếu. (3) «Hình 4.5cm×3.5cm được chụp trong vòng 6 tháng trở lại». (4) «Hồ sơ chứng minh khả năng chi trả chuyến đi (01 trong các giấy tờ sau)»: sao kê tài khoản trả lương 6 tháng gần nhất; giấy xác nhận số dư tiền gửi có kỳ hạn (ghi rõ ngày gửi, kỳ hạn, ngày cấp); sổ tiết kiệm có kỳ hạn (xuất trình bản gốc, nộp bản copy có dấu xác nhận ghi ngày tháng năm của ngân hàng); giấy chứng nhận thu nhập do cơ quan thẩm quyền cấp. «※ Trường hợp cá nhân không tự trả chi phí, vui lòng nộp các giấy tờ xác định nhân thân của người chi trả chi phí chuyến đi và giấy tờ làm rõ mối quan hệ với người xin visa.» (5) Chương trình lưu trú – ngày giờ đến/về, số chuyến bay, sân bay, hoạt động, nơi lưu trú (địa chỉ, số điện thoại); ghi từng ngày. (6) Xác nhận đặt chỗ máy bay/hành trình – «Khuyến cáo không được mua vé khi chưa nhận được visa»; bản in hành trình bay. (7) Hồ sơ chứng minh quan hệ giữa những người cùng đi – thân nhân: giấy khai sinh, kết hôn; người quen: «Hình ảnh (không đeo kính râm, không đội nón, nhìn rõ mặt)». Ảnh không hiện mục nào sau mục 7. Thanh bên có mẫu PDF: giấy bảo lãnh, giấy lý do mời, danh sách người xin visa, lịch trình lưu trú (Nhật/Anh)."
 },
 {
  "source_id": "SRC-VISA-42",
  "topic": "Du lịch tự túc — thủ tục xin visa (khu vực Đại sứ quán Hà Nội)",
  "provider": "Đại sứ quán Nhật Bản tại Việt Nam",
  "url": "https://www.vn.emb-japan.go.jp/itpr_ja/VN-SVisaTOUR.html",
  "access_status": "Accessible (qua ảnh chụp người dùng)",
  "verified_at": "2026-11-05",
  "validity_period": "Trang ghi ngày 2024/1/17",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [],
  "notes": "Ảnh chụp / PDF do chủ dự án cung cấp ngày 2026-11-05 (docs/budget/officials/, không đưa lên git). Danh mục khu vực Hà Nội có thêm «(4) Giấy chứng nhận công tác của người xin visa – ghi rõ thời gian công tác, mức lương và chức vụ; bằng tiếng Anh hoặc tiếng Nhật». Tài chính: 1 trong (sao kê tài khoản trả lương 6 tháng / chứng nhận tiền gửi có kỳ hạn / giấy chứng nhận thu nhập); «hãy nộp a. Sao kê giao dịch tài khoản ngân hàng nhiều nhất có thể». Nhóm: đánh số thứ tự (1), (2)… trên tờ khai và mọi giấy tờ; «trường hợp có từ 3 người trở lên cần tạo sơ đồ chứng minh mối quan hệ»; ảnh chụp chung không cần có mặt tất cả trên 1 ảnh. Chú ý 8: «Tất cả giấy tờ trong hồ sơ trình nộp phải trong vòng 3 tháng kể từ ngày phát hành.» Không cấp sớm; có thể yêu cầu bổ sung/phỏng vấn."
 },
 {
  "source_id": "SRC-VISA-43",
  "topic": "Visa nhiều lần phổ thông — điều kiện A/B/C",
  "provider": "Đại sứ quán Nhật Bản tại Việt Nam",
  "url": "https://www.vn.emb-japan.go.jp/itpr_ja/VN-MVisa.html",
  "access_status": "Accessible (qua ảnh chụp người dùng)",
  "verified_at": "2026-11-05",
  "validity_period": "Trang ghi ngày 2018/10/5",
  "source_type": "official",
  "confidence": "Medium",
  "affected_cost_items": [
   "VISA-FEE-MULTIPLE"
  ],
  "notes": "Ảnh chụp / PDF do chủ dự án cung cấp ngày 2026-11-05 (docs/budget/officials/, không đưa lên git). Đối tượng: hộ chiếu phổ thông VN/Philippines/Indonesia thỏa A, B hoặc C. A: «trong 3 năm gần đây, có trên 1 lần lưu trú ngắn hạn tại Nhật», không vi phạm, và (đủ năng lực tài chính HOẶC nhiều lần đến G7 trừ Nhật trong 3 năm). B: người có đủ năng lực kinh tế. C: vợ/chồng/con của người thuộc B. Hiệu lực 1/3/5 năm, lưu trú 15 hoặc 30 ngày; có thể không được cấp nhiều lần theo nguyện vọng. Hồ sơ thêm: giấy chứng nhận công tác, bản giải trình lý do xin nhiều lần. Trang không nêu mức thu nhập/số dư cụ thể cho điều kiện B."
 },
 {
  "source_id": "SRC-VISA-44",
  "topic": "Visa nhập cảnh Nhật Bản — thủ tục chung, số ngày xét duyệt",
  "provider": "Đại sứ quán Nhật Bản tại Việt Nam",
  "url": "https://www.vn.emb-japan.go.jp/itpr_ja/visanhapcanhnhatban.html",
  "access_status": "Accessible (qua ảnh chụp người dùng)",
  "verified_at": "2026-11-05",
  "validity_period": "Ảnh chụp 2026-11-05",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [],
  "notes": "Ảnh chụp / PDF do chủ dự án cung cấp ngày 2026-11-05 (docs/budget/officials/, không đưa lên git): «Screenshot 2026-11-05 061310.png», «061334.png», «061200.png». Người xin visa phải là chính chủ (có trường hợp ủy quyền). «Visa có thể xin trước ngày nhập cảnh Nhật Bản là ba (03) tháng.» Nộp qua Đại lý ủy thác do ĐSQ chỉ định; tour trọn gói qua Công ty du lịch chỉ định. «Ngắn nhất là 6 ngày làm việc kể từ ngày tiếp theo của ngày nộp hồ sơ. (Kể từ ngày 1/2/2024)»; có thể vài tuần nếu bổ sung/phỏng vấn; không cấp sớm. «Đại Sứ Quán khuyến cáo chỉ mua vé máy bay sau khi đã được cấp visa.» Cao điểm cuối tháng 2–đầu tháng 4. Visa 1 lần hiệu lực 3 tháng kể từ ngày cấp. Giấy tờ photocopy «có thể bị coi là giả mạo nếu như các giấy tờ này sử dụng xử lí bằng AI và phông chữ bị lỗi». Thông báo 2017/12/18 (cũ): nộp qua đại lý ủy thác xét 05 ngày làm việc."
 },
 {
  "source_id": "SRC-VISA-45",
  "topic": "Mẫu đơn xin visa và mẫu giấy tờ kèm theo (PDF)",
  "provider": "Đại sứ quán Nhật Bản / Bộ Ngoại giao Nhật Bản",
  "url": "https://www.vn.emb-japan.go.jp/itpr_ja/VN-SVisaTOUR.html",
  "access_status": "Accessible (PDF người dùng tải)",
  "verified_at": "2026-11-05",
  "validity_period": "Mẫu hiện hành tại thời điểm tải",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [],
  "notes": "Ảnh chụp / PDF do chủ dự án cung cấp ngày 2026-11-05 (docs/budget/officials/, không đưa lên git): 000124525.pdf = VISA APPLICATION FORM TO ENTER JAPAN (ảnh 45×35mm; có mục Names and addresses of hotels, Dates and duration of previous stays in Japan); 000137089.pdf = Letter of Invitation; 000262545.pdf = Letter of Guarantee; 000262546.pdf = List of Visa Applicants (khi ≥ 2 người nộp cùng lúc có người mời/bảo lãnh); 000262548.pdf / 000475041.pdf = Travel Itinerary / Itinerary in Japan (cột Date · Activity Plan · Contact · Accommodation); 000400857.pdf = mẫu điền 滞在予定表 (tiếng Nhật, ví dụ công tác/thăm thân). Tất cả là mẫu trống."
 },
 {
  "source_id": "SRC-VISA-46",
  "topic": "Danh sách Công ty du lịch chỉ định (tour trọn gói) — khu vực Đại sứ quán Hà Nội",
  "provider": "Đại sứ quán Nhật Bản tại Việt Nam",
  "url": "https://www.vn.emb-japan.go.jp/itpr_ja/visanhapcanhnhatban.html",
  "access_status": "Accessible (PDF người dùng tải: 100515600.pdf)",
  "verified_at": "2026-11-05",
  "validity_period": "Tháng 10 năm 2026",
  "source_type": "official",
  "confidence": "High",
  "affected_cost_items": [],
  "notes": "Ảnh chụp / PDF do chủ dự án cung cấp ngày 2026-11-05 (docs/budget/officials/, không đưa lên git). «Danh sách Công ty du lịch chỉ định (40 Công ty) – Tháng 10 năm 2026 – Đại sứ quán Nhật Bản tại Việt Nam»: các công ty ở Hà Nội / Đà Nẵng (Vietravel, Saigontourist, Hanoitourist, JTB-TNT, Transviet… chi nhánh Hà Nội). Đây là danh sách cho TOUR TRỌN GÓI khu vực ĐSQ Hà Nội — KHÔNG phải danh sách đại lý ủy thác cho du lịch tự túc khu vực TLSQ TP.HCM."
 },
 {
  "source_id": "SRC-VISA-47",
  "topic": "Dịch vụ visa Nhật trọn gói — Visana (phí + danh mục hồ sơ theo đại lý)",
  "provider": "VISANA (Công ty CP Du lịch Khám phá Việt Nam)",
  "url": "https://visana.vn/dich-vu-visa-nhat-ban",
  "access_status": "Accessible (qua ảnh chụp người dùng)",
  "verified_at": "2026-11-05",
  "validity_period": "Trang không ghi ngày cập nhật; ảnh chụp 2026-11-05",
  "source_type": "third_party",
  "confidence": "Medium",
  "affected_cost_items": [
   "VISA-SVC-THIRDPARTY-VISANA"
  ],
  "notes": "Ảnh chụp toàn trang do chủ dự án cung cấp 2026-11-05 (docs/budget/officials/, không đưa lên git; URL suy ra từ tên file vì ảnh không có thanh địa chỉ). Bảng «Phí dịch vụ trọn gói» (tab Du lịch): Miền Bắc – 1 lần 4.960.000, nhiều lần 7.155.000; Miền Nam – 1 lần 5.940.000, nhiều lần 8.670.000, quá cảnh 5.940.000. «Phí dịch vụ bao gồm: Phí lãnh sự xin visa, Phí dịch vụ, Thuế Giá trị gia tăng 8%»; «Không bao gồm: Phí xử lý hồ sơ khẩn». Danh mục hồ sơ theo đại lý (KHÔNG phải danh mục chính thức): hộ chiếu còn hạn 6 tháng + hộ chiếu cũ; ảnh 3,5×4,5; CCCD; sao kê lương 3–6 tháng; «Sổ tiết kiệm tối thiểu 5.000 USD và Xác nhận số dư» (đây là yêu cầu của đại lý — danh mục chính thức của TLSQ/ĐSQ không nêu mức tối thiểu); nhân viên: giấy xác nhận công việc tiếng Anh, HĐLĐ, VssID, sao kê lương 6 tháng (miền Nam). «KHÔNG cung cấp dịch vụ bao đậu». Quy trình: thẩm định 1–2 ngày làm việc, đặt lịch hẹn với Trung tâm tiếp nhận hồ sơ của ĐSQ."
 },
 {
  "source_id": "SRC-VISA-48",
  "topic": "VFS Global Việt Nam — thông tin chung, dịch vụ bổ trợ, địa chỉ (bài viết bên thứ ba)",
  "provider": "VISANA (bài viết)",
  "url": "https://visana.vn/vfs-global",
  "access_status": "Accessible (qua ảnh chụp người dùng)",
  "verified_at": "2026-11-05",
  "validity_period": "«Cập nhật vào 22/11/2024» — cũ ~2 năm",
  "source_type": "third_party",
  "confidence": "Low",
  "affected_cost_items": [
   "VISA-COURIER"
  ],
  "notes": "Ảnh chụp toàn trang do chủ dự án cung cấp 2026-11-05 (docs/budget/officials/, không đưa lên git; URL suy ra từ tên file vì ảnh không có thanh địa chỉ). Bảng giá dịch vụ VFS viết CHUNG (bài thuộc mục Châu Âu, không riêng Nhật): chuyển phát nội thành 25.000; ngoại thành 50.000; photocopy 2.000/trang; chụp ảnh thẻ (6 ảnh) 60.000; SMS 83.000; khai đơn 312.500; dịch vụ cao cấp 1.300.000; phí dịch vụ VFS chung «EUR 25». Địa chỉ VFS Nhật Bản TP.HCM: «Tầng 4 Tòa nhà Resco, Số 94-96 Đường Nguyễn Du, Phường Bến Nghé, Quận 1», hotline 02838227456 (địa chỉ cũ 2024 — cần kiểm tra lại). Không có giờ làm việc / hẹn trước / nộp nhóm cho VFS Nhật."
 },
 {
  "source_id": "SRC-VISA-49",
  "topic": "Bài đăng nhóm Facebook: nên nộp visa Nhật mùa lá đỏ khi nào",
  "provider": "Nhóm Facebook «Chia sẻ kinh nghiệm du lịch Nhật Bản tự túc tất tần tật» (quản trị viên — đơn vị dịch vụ)",
  "url": "https://www.facebook.com/groups/178111869258586/posts/2755388174864263/",
  "access_status": "Accessible (qua ảnh chụp người dùng)",
  "verified_at": "2026-11-05",
  "validity_period": "Đăng khoảng 31/10/2026",
  "source_type": "third_party",
  "confidence": "Low",
  "affected_cost_items": [],
  "notes": "Ảnh chụp toàn trang do chủ dự án cung cấp 2026-11-05 (docs/budget/officials/, không đưa lên git; URL suy ra từ tên file vì ảnh không có thanh địa chỉ). Kinh nghiệm (không phải quy định): nộp hồ sơ trước ngày đi 1,5–2 tháng (đi giữa tháng 10/11 → nộp trong tháng 9); xét duyệt «khoảng 7 đến 10 ngày làm việc», cao điểm lá đỏ có thể lâu hơn; đặt lịch hẹn sớm; tránh vé/phòng không hoàn hủy trước khi có visa. Người đăng là đơn vị bán dịch vụ visa/tour."
 }
];
