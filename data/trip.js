// =====================================================================
// LỚP DỮ LIỆU — Thông tin chuyến đi (do chủ dự án xác nhận)
// `window` là khoảng ngày dạng "MM-DD"; app.js so khoảng này với
// autumn_peak (thời điểm lá thu điển hình, tools/autumn_timing.py) của từng
// địa điểm để xếp ưu tiên. Năm đã chốt (2027); ngày cụ thể chưa chốt.
// Khi chốt ngày, sửa start / end ở đây — slide lá thu tự xếp lại.
// =====================================================================
window.tripData = {
  label: "Đầu tháng 11",
  window: { start: "11-01", end: "11-10" },
  year: 2027,
  // 2026-11-05: chủ dự án xác nhận năm 2027, khoảng "cuối 10 – đầu 11" hoặc "giữa 11", 5N4Đ hoặc 6N5Đ.
  // Chưa chốt ngày cụ thể → window giữ khoảng đầu tháng 11 (nằm trong lựa chọn thứ nhất).
  // Hai khoảng ngày để so sánh ngân sách: budget/data/assumptions.js → trip_constraints.windows
  confirmed_on: "2026-11-04",
  priority: "Ngắm cảnh mùa thu (lá đỏ / lá vàng)",
  notes: [
    "Đầu tháng 11, lá đổi màu trước ở vùng núi và phía bắc: Hokuriku (Fukui, Kaga, Kanazawa), Yoshino, Mt. Hiei, Nara Park. Trong thành phố Kyoto lá thường mới chớm; các điểm nổi tiếng như Kiyomizu-dera, Tofuku-ji, Arashiyama thường đẹp nhất từ khoảng 21/11.",
    "Gợi ý thứ tự: đi Hokuriku trước, Kansai sau. Ba điểm thường hết đẹp khoảng 10/11 (Hakusan Shirakawago White Road, Kazura Bridge, Lake Kuzuryu) nên xếp đầu chuyến. Kyoto để cuối chuyến cho lá kịp đổi màu thêm.",
    "Hakusan Shirakawago White Road chỉ mở đến 10/11 (năm 2026: 12/6–10/11). Kenroku-en bắt đầu dựng dây chống tuyết yukitsuri từ 1/11 — cảnh đặc trưng của đầu tháng 11.",
    "Thời điểm lá thu trong deck là mức điển hình nhiều năm (例年の見頃), mỗi năm lệch khoảng ±1 tuần. Nên xem dự báo lá thu của năm đi khoảng 3–4 tuần trước khi khởi hành."
  ],
  references: [
    { label: "tenki.jp — bản đồ & dự báo lá thu (紅葉見頃情報)", url: "https://tenki.jp/kouyou/" },
    { label: "Weathernews — dự báo lá thu (紅葉見頃予想)", url: "https://weathernews.jp/koyo/" },
    { label: "Walkerplus — 紅葉名所 (thời điểm điển hình từng điểm)", url: "https://koyo.walkerplus.com/" }
  ]
};
