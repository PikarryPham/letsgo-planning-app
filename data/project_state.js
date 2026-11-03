// =====================================================================
// TRẠNG THÁI DỰ ÁN — hiển thị trên slide cuối.
// Bản sao của các mục "Pending Work / Handoff" trong PROJECT_CONTEXT.md.
// Cập nhật file này (không phải app.js) khi công việc chuyển nhóm.
// =====================================================================
window.projectStateData = {
  version: "1.1.0",
  updated: "2026-11-04",
  completed: [
    "Kiểm tra truy cập cả 3 Google Maps collection (đều truy cập được, 36 + 45 + 51 mục)",
    "Trích xuất mọi mục đã lưu: tên, URL địa điểm Google Maps, tọa độ, tên chính thức EN/JA, địa chỉ, đánh giá, ghi chú của bạn",
    "Dataset chuẩn (data/locations.js) phân loại theo vùng → tỉnh → thành phố → chương",
    "Lớp bổ sung (phân loại, mô tả, điểm nổi bật, mùa, thời gian tham quan, ga) cho cả 132 địa điểm",
    "Các slide tổng quan Nhật Bản, sân bay cửa ngõ, luồng di chuyển, route A/B/C và bảng chặng liên vùng",
    "Chương riêng cho Osaka, Nara, Kyoto, Fukui, Ishikawa (Kaga & Noto), Kanazawa",
    "Kiến trúc dữ liệu mở rộng được + công cụ build / kiểm tra + PROJECT_CONTEXT.md",
    "Chuyển toàn bộ giao diện và nội dung slide sang tiếng Việt (tên địa danh / địa điểm / ga giữ nguyên)"
  ],
  in_progress: [],
  needs_verification: [
    "Các mục tên chung chung trong list Kyoto (Azalea Hill, Kobogataki Falls, Sabanji, Japanime Art Gallery, CHAMPION) — danh tính lấy từ trang địa điểm Google; xác nhận đúng là nơi bạn định đi",
    "Các điểm ở bán đảo Noto (Ganmon, Shiroyone Senmaida, Notojima Aquarium) — tình trạng đường đi và mở cửa sau động đất",
    "Các điểm theo mùa / giới hạn vé (Hakuryu-en, Mirei Shigemori Garden, Yusai-tei, Hiyo Moss Garden, Hakusan White Road) — ngày mở và đặt chỗ",
    "Các trường ga gần nhất đánh dấu 'Cần xác minh' hoặc 'Xem chi tiết' (ví dụ Tatsuta Park)",
    "Osensui Park được lưu trong list Ishikawa nhưng địa chỉ Google đặt ở thành phố Fukui — xác nhận bạn định lưu công viên nào",
    "'Todai-ji Temple' trong list Nara trỏ tới văn phòng Todai-ji Honbo (東大寺本坊, 39 đánh giá), không phải mục Đại Phật điện — cùng khuôn viên, nhưng nên xác nhận",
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
  recommended_next_step: "Xem các mục được gắn cờ trên slide 'Thiếu / chưa xác minh' và xác nhận các địa điểm Kyoto tên chung chung; sau đó chốt ngày đi để thời điểm lá thu (đầu–cuối tháng 11) dẫn dắt lịch trình theo ngày."
};
