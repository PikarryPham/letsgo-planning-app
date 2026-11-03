// =====================================================================
// LỚP DỮ LIỆU — Google Maps Saved Collections (nguồn chính)
// Mỗi collection một bản ghi. Trạng thái truy cập ghi nhận ngày 2026-11-03.
// Thêm collection mới bằng cách thêm bản ghi ở đây, rồi thêm địa điểm của
// nó vào data/locations.js với source_collection = id này.
// Khóa `access_status` giữ tiếng Anh (được ánh xạ sang nhãn tiếng Việt khi hiển thị).
// =====================================================================
window.collectionsData = [
  {
    id: "osaka-nara",
    name_en: "Osaka – Nara",
    name_ja: "大阪・奈良",
    google_list_title: "Osaka - Nara",
    url: "https://maps.app.goo.gl/UHjW5G5sBz1tbNv96",
    resolved_url: "https://www.google.com/maps/@/data=!4m3!11m2!2s5PaYrrSRQiyvqzeyoVYwOg!3e3",
    list_id: "5PaYrrSRQiyvqzeyoVYwOg",
    owner: "Trang Pham (Sophie Pham)",
    visibility: "List chia sẻ (link công khai)",
    access_status: "Accessible",
    declared_count: 36,
    detected_count: 36,
    checked_on: "2026-11-03",
    method: "Link rút gọn → kiểm tra redirect 302; render list bằng Edge headless; cuộn panel tới khi đủ mục; bấm từng mục để lấy URL địa điểm + tọa độ; mở lại trang địa điểm bằng EN và JA để lấy tên chính thức và địa chỉ.",
    notes: "Đã đọc đủ 36 mục. List trộn địa điểm của tỉnh Osaka và tỉnh Nara; trong dataset chúng được phân theo từng tỉnh."
  },
  {
    id: "fukui-ishikawa-kanazawa",
    name_en: "Fukui – Ishikawa – Kanazawa",
    name_ja: "福井・石川・金沢",
    google_list_title: "Fukui - Ishikawa - Kanazawa",
    url: "https://maps.app.goo.gl/6Q61L9FMe98VGvQn6",
    resolved_url: "https://www.google.com/maps/@/data=!4m3!11m2!2sXDUlBetSI8tOZmCbDMpb_A!3e3",
    list_id: "XDUlBetSI8tOZmCbDMpb_A",
    owner: "Trang Pham (Sophie Pham)",
    visibility: "List chia sẻ (link công khai)",
    access_status: "Accessible",
    declared_count: 45,
    detected_count: 45,
    checked_on: "2026-11-03",
    method: "Cùng phương pháp với osaka-nara.",
    notes: "Đã đọc đủ 45 mục. Các địa điểm trong thành phố Kanazawa được tách thành chương riêng trong Ishikawa. Một mục (Osensui Park) theo địa chỉ Google Maps nằm ở thành phố Fukui nên xuất hiện trong chương Fukui."
  },
  {
    id: "kyoto",
    name_en: "Kyoto",
    name_ja: "京都",
    google_list_title: "Want to go",
    url: "https://maps.app.goo.gl/V7fxnxZzbehNodmN9",
    resolved_url: "https://www.google.com/maps/@/data=!4m3!11m2!2syg4oq1I94jxH3NM7jPon3ZEdXruXVw!3e2",
    list_id: "yg4oq1I94jxH3NM7jPon3ZEdXruXVw",
    owner: "Trang Pham (Sophie Pham)",
    visibility: "List chia sẻ (link công khai)",
    access_status: "Accessible",
    declared_count: 51,
    detected_count: 51,
    checked_on: "2026-11-03",
    method: "Cùng phương pháp với osaka-nara.",
    notes: "List trên Google có tên “Want to go” (tên mặc định của Google); brief gọi đây là collection Kyoto. Đã đọc đủ 51 mục. Một mục là khu hành chính (Higashiyama Ward) chứ không phải địa điểm đơn lẻ, và một mục nằm ở tỉnh Shiga (Enryaku-ji, Otsu)."
  }
];
