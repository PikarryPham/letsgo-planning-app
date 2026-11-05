// =====================================================================
// LỚP DỮ LIỆU NGÂN SÁCH — Giả định, tỷ giá, tham số mặc định, thông tin còn thiếu
// Sửa tay file này (không sinh tự động). Mọi giá trị ở đây là THAM SỐ, không phải
// fact: bộ mô phỏng cho phép thay đổi từng giá trị và tính lại toàn bộ.
// Tỷ giá: Vietcombank, XML tỷ giá chính thức, đọc 2026-11-04 23:29 (giờ VN).
//   Dùng giá BÁN (khách mua ngoại tệ) — mức bạn thực sự trả khi đổi yên / USD.
//   Cảnh báo tự động nếu tỷ giá cũ hơn fx_stale_days ngày.
// =====================================================================
window.budgetAssumptions = {
  version: "1.0.0",
  updated: "2026-11-05",

  // Ràng buộc chuyến đi do chủ dự án xác nhận 2026-11-05 (MI-01, MI-02, MI-03)
  //   windows: 2 khoảng đại diện (6 ngày) cho 2 lựa chọn ngày đi — ngày cụ thể là GIẢ ĐỊNH để chấm điểm lá thu
  trip_constraints: {
    year: 2027,
    nights: [4, 5],
    windows: [
      { id: "late_oct", label: "Cuối 10 – đầu 11/2027", start: "10-29", end: "11-03", note: "đại diện cho \"cuối tháng 10 – đầu tháng 11\"" },
      { id: "mid_nov", label: "Giữa 11/2027", start: "11-12", end: "11-17", note: "đại diện cho \"giữa tháng 11\"" }
    ],
    group: "3–4 người lớn, 1 nữ; 1 người hộ chiếu Đức (miễn visa), còn lại hộ chiếu Việt Nam"
  },

  fx: {
    JPY: { vnd: 167.3, kind: "Vietcombank bán ra (JPY)", provider: "Vietcombank", as_of: "2026-11-04", url: "https://portal.vietcombank.com.vn/Usercontrols/TVPortal.TyGia/pXML.aspx",
           alternatives: { buy_cash: 156.51, transfer: 158.09 }, note: "chênh lệch mua–bán tiền mặt ~6,9%; quẹt thẻ thường theo tỷ giá chuyển khoản + phí ngoại tệ (đã có dòng phí thẻ riêng)" },
    USD: { vnd: 25910, kind: "Vietcombank bán ra (USD)", provider: "Vietcombank", as_of: "2026-11-04", url: "https://portal.vietcombank.com.vn/Usercontrols/TVPortal.TyGia/pXML.aspx",
           alternatives: { buy_cash: 25500, transfer: 25530 } }
  },
  fx_stale_days: 14,
  ceilings_vnd: [30000000, 35000000],
  card_share_pct: 50,

  // Tham số mặc định — điểm xuất phát cho so sánh và mô phỏng
  defaults: {
    origin: "SGN",
    travelers: 4,
    route: "E",
    nights: 5,
    acc: "business_hotel",
    flight: "direct",
    baggage: "checked",
    transport: "rail",
    dining: "balanced",
    sights: "standard",
    contingency_pct: 10,
    shopping_vnd: 0,
    include_optional: false,
    ceiling_vnd: 35000000,
    visa_path: "agency",
    visa_exempt: 1,        // số người không cần visa Nhật (hộ chiếu Đức — RULE-VISA-09)
    single_rooms: 1,       // số phòng đơn riêng (thành viên nữ duy nhất ở riêng) — chỉnh 0 nếu cả nhóm ở chung căn hộ / phòng gia đình
    trip_window: "late_oct",
    private_room_only: true, // nhóm muốn thành viên nữ có phòng riêng; nếu đắt → căn hộ nhiều phòng ngủ (không dorm / capsule)
    fx_jpy_vnd: null,
    fx_usd_vnd: null
  },

  default_notes: [
    ["Khởi hành", "SGN (TP.HCM) — theo kế hoạch cũ; đổi sân bay đi cần nghiên cứu lại vé"],
    ["Số người", "4 người lớn (tối thiểu 3), 1 nữ ở phòng đơn riêng; 3 nam ở chung (chỉnh trong mô phỏng)"],
    ["Thời gian", "Năm 2027: cuối 10 – đầu 11 hoặc giữa 11; 5N4Đ hoặc 6N5Đ (không dài hơn)"],
    ["Hộ chiếu", "1 người hộ chiếu Đức (miễn visa ≤ 90 ngày); còn lại phổ thông Việt Nam, cư trú TP.HCM, visa du lịch 1 lần"],
    ["Hành lý", "1 kiện ký gửi / người"],
    ["Dự phòng", "10% trên tổng bắt buộc + nên có, áp một lần"],
    ["Mua sắm / quà", "0đ trong tổng (tùy chọn, tự đặt)"]
  ],

  budget_definition: {
    included: [
      "Vé máy bay khứ hồi (hoặc multi-city) + hành lý ký gửi + quá cảnh nếu có",
      "Đưa đón sân bay, tàu/bus liên vùng, đi lại nội thành, pass nếu có lợi",
      "Lưu trú đủ số đêm + thuế lưu trú địa phương",
      "Ăn uống, vé tham quan, eSIM, bảo hiểm, phí thẻ ngoại tệ, lặt vặt",
      "Dự phòng (một lần, % chỉnh được)"
    ],
    excluded: [
      "Visa và chuẩn bị hồ sơ — tính và hiển thị riêng",
      "Tiền chứng minh tài chính (sổ tiết kiệm, số dư) — là tài sản, không phải chi phí",
      "Mua sắm, quà, giải trí thêm — tùy chọn, bật/tắt được",
      "Thuế xuất cảnh Nhật 3.000¥ — đã nằm trong giá vé máy bay"
    ]
  },

  status_legend: {
    OFFICIAL_VERIFIED: "Đọc trực tiếp từ nguồn chính thức (nhà vận hành, chính quyền, cơ quan lãnh sự)",
    LIVE_QUOTE: "Giá quan sát được trên trang đặt chỗ, có ngày / số khách / điều kiện cụ thể",
    THIRD_PARTY_VERIFIED: "Nguồn bên thứ ba đáng tin (báo chí, trang tổng hợp uy tín)",
    HISTORICAL: "Dữ liệu cũ (ví dụ Golden Week 2026) — chỉ tham khảo",
    DERIVED_ESTIMATE: "Tính từ các dữ liệu có nguồn bằng công thức ghi rõ",
    ASSUMPTION: "Giả định phục vụ mô hình — chỉnh được",
    UNVERIFIED: "Chưa xác minh được",
    UNAVAILABLE: "Không truy cập / không tìm được dữ liệu"
  },

  // Missing Information Registry (bản đầy đủ + lịch sử: docs/budget/MISSING_INPUTS.md)
  missing_inputs: [
    { issue_id: "MI-01", category: "Chuyến đi", description: "Chưa chốt năm và ngày đi/về cụ thể", affected_module: "vé máy bay, lưu trú, lá thu, lệ phí visa (đổi từ 1/4 hằng năm)", reason: "data/trip.js year = null", priority: "High", status: "Partly resolved", required_user_input: "năm + ngày đi/về", next_action: "báo giá vé + phòng đúng ngày, cập nhật FLT:* / ACC:*" , resolution: "2026-11-05: năm 2027, cuối 10 – đầu 11 hoặc giữa 11; 5N4Đ / 6N5Đ. Còn thiếu: ngày cụ thể + báo giá đúng ngày (vé chưa mở bán)"},
    { issue_id: "MI-02", category: "Người đi", description: "Chưa chốt số người đi", affected_module: "lưu trú (chia phòng), tổng nhóm", reason: "Excel cũ có 2 người; mô hình mặc định 2", priority: "Medium", status: "Resolved", required_user_input: "số người + ai ở chung phòng", next_action: "đổi defaults.travelers" , resolution: "2026-11-05: 3–4 người, 1 nữ → mặc định 4 người, nữ phòng đơn riêng (single_rooms = 1)"},
    { issue_id: "MI-03", category: "Visa", description: "Loại hộ chiếu / quốc tịch của từng người, đã từng đi Nhật chưa (điều kiện visa nhiều lần)", affected_module: "chi phí visa", reason: "không được giả định mọi người cần visa", priority: "Medium", status: "Partly resolved", required_user_input: "loại hộ chiếu, lịch sử đi Nhật", next_action: "chọn visa_path / thêm VISA:fee_multiple" , resolution: "2026-11-05: 1 hộ chiếu Đức (miễn visa, MOFA), còn lại hộ chiếu VN. Còn thiếu: ai từng đi Nhật trong 3 năm (điều kiện visa nhiều lần)"},
    { issue_id: "MI-04", category: "Visa", description: "Lệ phí visa cho hồ sơ nộp từ 1/4/2027 chưa công bố; địa chỉ / giờ làm việc / hẹn trước của VFS Nhật TP.HCM chưa xác nhận", affected_module: "chi phí visa", reason: "mức 2.590.000đ đã xác nhận trên bảng lệ phí ĐSQ (2026/6/25) nhưng chỉ áp dụng đến 31/3/2027", priority: "Medium", status: "Partly resolved", required_user_input: "bảng lệ phí mới sau 1/4/2027; trang VFS Nhật TP.HCM", next_action: "cập nhật VISA:* trong tools/budget/rates.py", resolution: "2026-11-05: lệ phí 1 lần / nhiều lần OFFICIAL_VERIFIED (ảnh chụp người dùng); phí dịch vụ trọn gói Visana 5.940.000đ; xem docs/budget/VISA_GROUP_CHECKLIST.md" },
    { issue_id: "MI-05", category: "Vé máy bay", description: "Chưa có báo giá đúng đầu tháng 11 (chưa mở bán / chưa chốt năm)", affected_module: "vé máy bay, khuyến nghị", reason: "dùng báo giá ngày tương tự + công thức mùa", priority: "High", status: "Open", required_user_input: "ngày đi", next_action: "chạy lại nghiên cứu vé 2–4 tháng trước" },
    { issue_id: "MI-06", category: "Lưu trú", description: "Chưa chọn khách sạn cụ thể; giá Kyoto mùa thu biến động mạnh", affected_module: "lưu trú", reason: "không bắt buộc ở giai đoạn này", priority: "Low", status: "Open", required_user_input: "không bắt buộc", next_action: "báo giá thật khi có ngày" },
    { issue_id: "MI-07", category: "Bảo hiểm", description: "Biểu phí bảo hiểm là bản cũ (PJICO, Bảo Long); chưa có báo giá Bảo Việt / PVI / BIC / MSIG", affected_module: "bảo hiểm", reason: "trang báo giá yêu cầu nhập thông tin cá nhân", priority: "Low", status: "Open", required_user_input: "báo giá online khi mua", next_action: "cập nhật INS:*" },
    { issue_id: "MI-08", category: "Tài chính", description: "Phí giao dịch ngoại tệ thẻ Vietcombank chưa lấy được; bạn dùng thẻ ngân hàng nào?", affected_module: "phí thẻ", reason: "trang biểu phí không đọc được", priority: "Low", status: "Open", required_user_input: "ngân hàng phát hành thẻ", next_action: "cập nhật FX:card_fee_pct" },
    { issue_id: "MI-09", category: "Lưu trú", description: "Phương án ở nhờ người quen (có trong Excel cũ, ở Tokyo) không áp dụng cho Kansai–Hokuriku — có chỗ ở nhờ nào trên tuyến mới không?", affected_module: "lưu trú", reason: "Excel cũ: ở nhờ ở Tokyo", priority: "Low", status: "Open", required_user_input: "có / không, thành phố, số đêm", next_action: "thêm acc_by_city hoặc loại 'stay_with_friend'" },
    { issue_id: "MI-10", category: "Tham quan", description: "Giá vé chưa xác minh: Kyoto Railway Museum, Hakuryu-en, Yusai-tei, Echizen Ono Castle, Hiyo Moss Garden, To-ji (mùa thu), Kazura Bridge", affected_module: "tham quan", reason: "không đọc được trang chính thức", priority: "Low", status: "Open", required_user_input: "không", next_action: "kiểm tra lại, thêm vào ATT:*" },
    { issue_id: "MI-11", category: "Di chuyển", description: "Giá gửi vali Yamato Kyoto ↔ Kanazawa; Eiheiji Liner 2026; bus tới Fukui Dinosaur Museum", affected_module: "di chuyển", reason: "trang 404 / chỉ có giá 2024", priority: "Low", status: "Open", required_user_input: "không", next_action: "thêm TRN:*" },
    { issue_id: "MI-13", category: "Lưu trú", description: "Giữa 11/2027 còn ngoài khung đặt 365 ngày của nhiều khách sạn — ít báo giá (Kanazawa 2–5 / cấu hình)", affected_module: "lưu trú giữa tháng 11", reason: "khung đặt phòng", priority: "Medium", status: "Open", required_user_input: "không", next_action: "tra lại sau ~15/11/2026" },
    { issue_id: "MI-14", category: "Lưu trú", description: "Nhiều căn hộ để cùng một giá cho mọi ngày xa — chưa đo được chênh lệch mùa cho căn hộ", affected_module: "căn hộ ≥ 2 phòng ngủ", reason: "giá mặc định của chủ nhà", priority: "Low", status: "Open", required_user_input: "không", next_action: "tra lại 3–6 tháng trước ngày đi" },
    { issue_id: "MI-12", category: "Lưu trú", description: "Thuế lưu trú Fukui / Nara / tỉnh Ishikawa: không tìm thấy (khác với xác nhận là không có)", affected_module: "thuế lưu trú", reason: "không có nguồn", priority: "Low", status: "Open", required_user_input: "không", next_action: "kiểm tra lại trang tỉnh" }
  ]
};
