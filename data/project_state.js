// =====================================================================
// TRẠNG THÁI DỰ ÁN — hiển thị trên slide cuối.
// Bản sao của các mục "Pending Work / Handoff" trong PROJECT_CONTEXT.md.
// Cập nhật file này (không phải app.js) khi công việc chuyển nhóm.
// =====================================================================
window.projectStateData = {
  version: "1.4.0",
  updated: "2026-11-11",
  completed: [
    "Ảnh thực tế cho 100/132 địa điểm (Wikimedia Commons, khớp tên + tọa độ, có tác giả + giấy phép) và bố cục trực quan hơn cho cả hai deck (v1.4.0)",
    "Kiểm tra truy cập cả 3 Google Maps collection (đều truy cập được, 36 + 45 + 51 mục)",
    "Trích xuất mọi mục đã lưu: tên, URL địa điểm Google Maps, tọa độ, tên chính thức EN/JA, địa chỉ, đánh giá, ghi chú của bạn",
    "Dataset chuẩn (data/locations.js) phân loại theo vùng → tỉnh → thành phố → chương",
    "Lớp bổ sung (phân loại, mô tả, điểm nổi bật, mùa, thời gian tham quan, ga) cho cả 132 địa điểm",
    "Các slide tổng quan Nhật Bản, sân bay cửa ngõ, luồng di chuyển, route A/B/C và bảng chặng liên vùng",
    "Chương riêng cho Osaka, Nara, Kyoto, Fukui, Ishikawa (Kaga & Noto), Kanazawa",
    "Kiến trúc dữ liệu mở rộng được + công cụ build / kiểm tra + PROJECT_CONTEXT.md",
    "Chuyển toàn bộ giao diện và nội dung slide sang tiếng Việt (tên địa danh / địa điểm / ga giữ nguyên)",
    "Chốt lịch đi: đầu tháng 11 (data/trip.js), ưu tiên ngắm lá thu — thêm chương “Lịch đi · lá thu” xếp hạng địa điểm theo thời điểm lá thu điển hình (có nguồn từng mục)",
    "Chủ dự án xác nhận (2026-11-04): Higashiyama Ward là điểm tham quan (đi dạo nhà cổ, phố xá); Azalea Hill, Kobogataki Falls, Sabanji, Japanime Art Gallery, CHAMPION đúng là nơi định đi; 'Todai-ji Temple' (東大寺本坊) đúng là nơi định đi",
    "Tách 2 bản deck: index.html (public, không có chương Hệ thống) và index-internal.html (đầy đủ, không deploy)",
    "Thêm chương “Tham khảo”: nguồn tham khảo + danh bạ link Google Maps của cả 132 địa điểm",
    "Đưa code lên GitHub (PikarryPham/japan-idependent-travel-planning-app, nhánh main) + .vercelignore cho deploy Vercel",
    "Module Ngân sách (budget/index.html, 26 slide) + trang chủ home.html: kiểm toán Excel cũ, nghiên cứu visa / vé / lưu trú / di chuyển / ăn uống (227 nguồn), mô hình + mô phỏng, 3 phương án — chi tiết docs/budget/"
  ],
  in_progress: [],
  needs_verification: [
    "Các điểm ở bán đảo Noto (Ganmon, Shiroyone Senmaida, Notojima Aquarium) — tình trạng đường đi và mở cửa sau động đất",
    "Năm đi và ngày cụ thể chưa chốt — khi chốt, sửa data/trip.js và đối chiếu dự báo lá thu năm đó (tenki.jp / Weathernews) khoảng 3–4 tuần trước",
    "Giờ mở cửa Sabanji, Japanime Art Gallery, CHAMPION (danh tính đã xác nhận, giờ mở chưa xác minh)",
    "Các điểm theo mùa / giới hạn vé (Hakuryu-en, Mirei Shigemori Garden, Yusai-tei, Hiyo Moss Garden, Hakusan White Road) — ngày mở và đặt chỗ",
    "Các trường ga gần nhất đánh dấu 'Cần xác minh' hoặc 'Xem chi tiết' (ví dụ Tatsuta Park)",
    "Osensui Park được lưu trong list Ishikawa nhưng địa chỉ Google đặt ở thành phố Fukui — xác nhận bạn định lưu công viên nào",
    "Thời gian các chặng liên vùng đánh dấu 'Khả năng cao' (Kyoto–Tsuruga, Tsuruga–Fukui, các chặng Nagoya) — đối chiếu lịch tàu JR West / JR Central trước khi đặt vé"
  ],
  waiting_for_user_input: [],
  blocked: [],
  future_expansion: [
    "Thêm vùng: Toyama, Shizuoka, Kanagawa, Tokyo, Nagano, Gifu (Shirakawa-go nối từ Hakusan White Road), Hokkaido, Kyushu, Okinawa",
    "Lớp lịch trình theo ngày (data/itinerary.js + template slide timeline)",
    "Tùy chọn bản đồ nền trực tuyến (Leaflet) thay cho bản đồ SVG offline",
    "Giờ mở cửa / link vé từng địa điểm sau khi xác minh"
  ],
  // ngân sách: xem docs/budget/SESSION_HANDOFF.md
  recommended_next_step: "Ngân sách: khi chốt ngày, báo giá lại vé + phòng cho đúng ngày (đầu tháng 11/2027 chưa mở bán) và chọn giữa phương án E (ở Osaka, ~34,6tr) và F (Hokuriku trước, hostel, ~35,0tr). Lịch trình: Chốt năm + ngày đi cụ thể trong tháng 11 và thứ tự vùng (gợi ý: Hokuriku / vùng núi trước, thành phố Kansai sau), rồi dựng lịch trình theo ngày (data/itinerary.js) ưu tiên các địa điểm “Đẹp đúng dịp” trên slide lá thu."
};
