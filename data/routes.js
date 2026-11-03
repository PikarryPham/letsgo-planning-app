// =====================================================================
// LỚP DỮ LIỆU — Giao thông: đầu mối, chặng liên vùng, phương án route
// Chỉ ở mức tổng quan (không có lịch từng chuyến). Thời gian là thời gian
// ngồi tàu điển hình từ nguồn nhà vận hành / du lịch, kiểm tra 2026-11-03.
// `confidence`: Verified | Likely | Needs verification.
// Tọa độ đầu mối là vị trí ga xấp xỉ để vẽ sơ đồ.
// Thêm vùng: thêm đầu mối, các chặng chạm tới nó, và (tùy chọn) phương án
// route mới hoặc điểm dừng mới trong phương án hiện có.
// Tên ga / tuyến tàu giữ nguyên; phần mô tả tiếng Việt.
// =====================================================================
window.hubsData = [
  { id: "osaka",    name_en: "Osaka",    name_ja: "大阪",  lat: 34.70, lng: 135.50, section: "osaka",    kind: "city" },
  { id: "nara",     name_en: "Nara",     name_ja: "奈良",  lat: 34.68, lng: 135.82, section: "nara",     kind: "city" },
  { id: "kyoto",    name_en: "Kyoto",    name_ja: "京都",  lat: 34.99, lng: 135.76, section: "kyoto",    kind: "city" },
  { id: "tsuruga",  name_en: "Tsuruga",  name_ja: "敦賀",  lat: 35.64, lng: 136.07, section: "fukui",    kind: "transfer" },
  { id: "fukui",    name_en: "Fukui",    name_ja: "福井",  lat: 36.06, lng: 136.22, section: "fukui",    kind: "city" },
  { id: "kanazawa", name_en: "Kanazawa", name_ja: "金沢",  lat: 36.58, lng: 136.65, section: "kanazawa", kind: "city" },
  { id: "nagoya",   name_en: "Nagoya",   name_ja: "名古屋", lat: 35.17, lng: 136.88, section: null,       kind: "transfer" },
  { id: "tokyo",    name_en: "Tokyo",    name_ja: "東京",  lat: 35.68, lng: 139.77, section: null,       kind: "transfer" },
  { id: "toyama",   name_en: "Toyama",   name_ja: "富山",  lat: 36.70, lng: 137.21, section: null,       kind: "future" }
];

// Các chặng giữa đầu mối / sân bay. `from` và `to` tham chiếu id đầu mối hoặc sân bay.
window.legsData = [
  { id: "kix-osaka",      from: "kix",      to: "osaka",    mode: "rail",  line: "Nankai Rapi:t (tới Namba) / JR Haruka (tới Tennoji, Osaka)", duration: "35–50 phút", transfers: 0, confidence: "Verified" },
  { id: "kix-kyoto",      from: "kix",      to: "kyoto",    mode: "rail",  line: "Tàu tốc hành JR Haruka", duration: "~75 phút", transfers: 0, confidence: "Verified" },
  { id: "osaka-nara",     from: "osaka",    to: "nara",     mode: "rail",  line: "Kintetsu Nara Line (Osaka-Namba → Kintetsu-Nara); JR Yamatoji Line là lựa chọn thay thế", duration: "35–40 phút (Kintetsu) · ~55 phút (JR)", transfers: 0, confidence: "Verified" },
  { id: "nara-kyoto",     from: "nara",     to: "kyoto",    mode: "rail",  line: "Kintetsu Kyoto Line tốc hành (Kintetsu-Nara → Kyoto); JR Nara Line Miyakoji Rapid là lựa chọn thay thế", duration: "~35 phút (Kintetsu tốc hành) · ~45 phút (JR rapid)", transfers: 0, confidence: "Verified" },
  { id: "osaka-kyoto",    from: "osaka",    to: "kyoto",    mode: "rail",  line: "JR Special Rapid (Osaka → Kyoto) / Tokaido Shinkansen (Shin-Osaka → Kyoto)", duration: "~29 phút (JR Special Rapid) · ~15 phút (Shinkansen)", transfers: 0, confidence: "Verified" },
  { id: "kyoto-tsuruga",  from: "kyoto",    to: "tsuruga",  mode: "rail",  line: "Tàu tốc hành JR Thunderbird", duration: "~50–55 phút", transfers: 0, confidence: "Likely", note: "Thunderbird nay chỉ chạy tới Tsuruga (từ 16/3/2024)." },
  { id: "osaka-tsuruga",  from: "osaka",    to: "tsuruga",  mode: "rail",  line: "Tàu tốc hành JR Thunderbird", duration: "~80–85 phút", transfers: 0, confidence: "Verified" },
  { id: "tsuruga-fukui",  from: "tsuruga",  to: "fukui",    mode: "shinkansen", line: "Hokuriku Shinkansen (Kagayaki / Hakutaka / Tsurugi)", duration: "~20 phút", transfers: 0, confidence: "Likely" },
  { id: "fukui-kanazawa", from: "fukui",    to: "kanazawa", mode: "shinkansen", line: "Hokuriku Shinkansen", duration: "~20–25 phút", transfers: 0, confidence: "Verified" },
  { id: "tsuruga-kanazawa", from: "tsuruga", to: "kanazawa", mode: "shinkansen", line: "Hokuriku Shinkansen", duration: "~35–45 phút", transfers: 0, confidence: "Likely" },
  { id: "kyoto-kanazawa", from: "kyoto",    to: "kanazawa", mode: "rail+shinkansen", line: "Thunderbird → (Tsuruga, cùng ga, đổi tàu ~10 phút) → Hokuriku Shinkansen", duration: "~1 h 50 – 2 h 10 tổng", transfers: 1, confidence: "Verified" },
  { id: "ngo-nagoya",     from: "ngo",      to: "nagoya",   mode: "rail",  line: "Meitetsu μSKY / Airport Rapid", duration: "~28–40 phút", transfers: 0, confidence: "Likely" },
  { id: "nagoya-kyoto",   from: "nagoya",   to: "kyoto",    mode: "shinkansen", line: "Tokaido Shinkansen", duration: "~35 phút", transfers: 0, confidence: "Likely" },
  { id: "nagoya-tsuruga", from: "nagoya",   to: "tsuruga",  mode: "rail",  line: "Tàu tốc hành JR Shirasagi (qua Maibara)", duration: "~1 h 30 – 1 h 50", transfers: 0, confidence: "Likely" },
  { id: "nagoya-kanazawa", from: "nagoya",  to: "kanazawa", mode: "rail+shinkansen", line: "Shirasagi → Tsuruga → Hokuriku Shinkansen", duration: "~2 h 20 – 2 h 50", transfers: 1, confidence: "Likely" },
  { id: "hnd-tokyo",      from: "hnd",      to: "tokyo",    mode: "rail",  line: "Tokyo Monorail + JR Yamanote / Keikyu", duration: "~20–40 phút", transfers: 1, confidence: "Verified" },
  { id: "nrt-tokyo",      from: "nrt",      to: "tokyo",    mode: "rail",  line: "JR Narita Express", duration: "~53–60 phút", transfers: 0, confidence: "Verified" },
  { id: "tokyo-kanazawa", from: "tokyo",    to: "kanazawa", mode: "shinkansen", line: "Hokuriku Shinkansen Kagayaki", duration: "~2 h 30", transfers: 0, confidence: "Verified" },
  { id: "tokyo-kyoto",    from: "tokyo",    to: "kyoto",    mode: "shinkansen", line: "Tokaido Shinkansen Nozomi", duration: "~2 h 10 – 2 h 20", transfers: 0, confidence: "Verified" },
  { id: "kanazawa-kmq",   from: "kanazawa", to: "kmq",      mode: "bus",   line: "Xe buýt limousine sân bay", duration: "~40 phút", transfers: 0, confidence: "Verified" },
  { id: "kanazawa-toyama", from: "kanazawa", to: "toyama",  mode: "shinkansen", line: "Hokuriku Shinkansen", duration: "~20–25 phút", transfers: 0, confidence: "Likely", future: true }
];

// Các phương án route. `stops` tham chiếu id sân bay / đầu mối theo thứ tự di chuyển.
window.routesData = [
  {
    id: "A", name: "Route A — vào từ Kansai (đề xuất hiện tại)", entry: "kix", exit: "kmq",
    stops: ["kix", "osaka", "nara", "kyoto", "fukui", "kanazawa"],
    exit_options: ["Bay về từ Komatsu (KMQ, 40 phút xe buýt) — không quay đầu chút nào", "Quay lại KIX bằng Thunderbird qua Tsuruga (~2 h 40 tới Osaka + 50 phút tới KIX)", "Đi tiếp Tokyo bằng Hokuriku Shinkansen (~2 h 30) rồi bay về từ HND / NRT"],
    pros: ["Một đường thẳng nam→bắc: Osaka → Nara → Kyoto → Fukui → Kanazawa, không quay đầu", "Nara là chuyến đi tạt rẻ giữa Osaka và Kyoto (35 phút mỗi chiều bằng Kintetsu)", "Chỉ một lần đổi tàu thực sự trên toàn trục (Tsuruga)", "Để Kanazawa làm đầu mở để sau này nối Toyama / Shirakawa-go / Tokyo"],
    cons: ["Nếu bay về từ KIX, ngày cuối mất ~3 giờ tàu quay lại Osaka", "Lịch bay quốc tế của Komatsu khá thưa — kiểm tra chuyến bay"],
    recommended: true,
    fit_now: "Tốt nhất", fit_now_key: "best",
    fit_future: "Vẫn hợp khi thêm Toyama / Shizuoka / Tokyo: cứ đi tiếp về phía đông từ Kanazawa."
  },
  {
    id: "B", name: "Route B — vào từ miền Trung (NGO)", entry: "ngo", exit: "kix",
    stops: ["ngo", "nagoya", "kanazawa", "fukui", "kyoto", "nara", "osaka"],
    exit_options: ["Bay về từ KIX (Osaka → KIX 35–50 phút)"],
    pros: ["Nagoya nằm gần giữa Hokuriku và Kansai nên có thể chạy vòng theo chiều nào cũng được", "Tự nhiên nếu Gifu (Shirakawa-go / Takayama), Nagano hoặc Shizuoka gia nhập kế hoạch — Nagoya cũng là đầu mối của chúng", "Kết thúc ở Osaka ngay cạnh KIX để bay về"],
    cons: ["Nagoya → Kanazawa cần Shirasagi + Shinkansen (~2 h 20 – 2 h 50) trước khi thấy bất kỳ địa điểm đã lưu nào", "Không có địa điểm nào trong các list hiện tại ở Aichi, nên chặng vào là thời gian 'chết'", "Hai chặng dài (Nagoya→Kanazawa, vùng Kyoto→Osaka) kẹp hai đầu chuyến đi"],
    recommended: false,
    fit_now: "Có thể", fit_now_key: "possible",
    fit_future: "Tốt khi thêm Gifu / Nagano / Shizuoka (Nagoya trở thành đầu mối thực sự)."
  },
  {
    id: "C", name: "Route C — vào từ Tokyo (HND / NRT)", entry: "hnd", exit: "kix",
    stops: ["hnd", "tokyo", "kanazawa", "fukui", "kyoto", "nara", "osaka"],
    exit_options: ["Bay về từ KIX (open-jaw) — đề xuất", "Bay về từ HND/NRT: Osaka → Tokyo bằng Tokaido Shinkansen ~2 h 30 (Shin-Osaka)"],
    pros: ["Route A đảo chiều: vẫn một đường gọn, chỉ là bắc→nam", "Một chuyến Shinkansen thẳng (Kagayaki ~2 h 30) từ Tokyo tới Kanazawa, không đổi tàu", "Lựa chọn hiển nhiên khi thêm Tokyo / Kanagawa / Shizuoka vào hệ thống", "Nhiều lựa chọn bay quốc tế hơn KIX / NGO"],
    cons: ["Ngày đầu là hơn 3 giờ di chuyển (sân bay → Tokyo → Kanazawa) mà chưa có địa điểm nào ở Tokyo", "Vé khứ hồi tới Tokyo buộc phải có chặng về dài từ Osaka (Shinkansen ~2 h 30) — open-jaw tốt hơn nhiều"],
    recommended: false,
    fit_now: "Có thể", fit_now_key: "possible",
    fit_future: "Tốt nhất khi thêm Tokyo / Kanagawa (bắt đầu ở Kanto, rồi Hokuriku, rồi Kansai, ra ở KIX)."
  }
];

// Trình tự liên vùng đề xuất (dùng cho slide luồng di chuyển).
window.recommendedFlow = {
  route: "A",
  steps: [
    { hub: "kix",      label: "KIX",      sub: "Kansai International Airport", leg: "kix-osaka" },
    { hub: "osaka",    label: "Osaka",    sub: "Minami · Kita · lâu đài · vịnh", leg: "osaka-nara" },
    { hub: "nara",     label: "Nara",     sub: "lõi Nara Park · đi trong ngày Yoshino / Hase / Soni", leg: "nara-kyoto" },
    { hub: "kyoto",    label: "Kyoto",    sub: "Higashiyama · Arashiyama · Kurama · Uji", leg: "kyoto-tsuruga" },
    { hub: "tsuruga",  label: "Tsuruga",  sub: "Đổi tàu: Thunderbird → Hokuriku Shinkansen", leg: "tsuruga-fukui" },
    { hub: "fukui",    label: "Fukui",    sub: "Eiheiji · Dinosaur Museum · Ono · Sabae", leg: "fukui-kanazawa" },
    { hub: "kanazawa", label: "Kanazawa", sub: "Kenroku-en · lâu đài · Higashi Chaya · đi tạt Kaga & Noto", leg: "kanazawa-kmq" },
    { hub: "kmq",      label: "KMQ",      sub: "Komatsu Airport (hoặc đi tiếp Toyama / Tokyo)", leg: null }
  ]
};
