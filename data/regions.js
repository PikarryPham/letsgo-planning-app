// =====================================================================
// LỚP DỮ LIỆU — Cấu trúc địa lý
//   Nhật Bản → vùng lớn (Kansai, Hokuriku, …) → tỉnh → chương (section)
// Một "section" là một chương của deck. Thường section = tỉnh.
// Có thể nâng một thành phố thành chương riêng (Kanazawa) bằng bộ lọc
// `city`; địa điểm có city khớp sẽ vào chương đó thay vì chương tỉnh.
// Thêm vùng / tỉnh / chương mới bằng cách thêm bản ghi ở đây — deck sinh
// toàn bộ slide của chương từ danh sách này.
// Quy ước: tên vùng / tỉnh / ga giữ nguyên (không dịch); phần mô tả tiếng Việt.
// =====================================================================
window.macroRegionsData = [
  { id: "kansai",   name_en: "Kansai",   name_ja: "関西",   color: "#D9704A", color_soft: "#F8E3D8", prefectures: ["osaka", "kyoto", "nara", "shiga", "hyogo", "wakayama", "mie"] },
  { id: "hokuriku", name_en: "Hokuriku", name_ja: "北陸",   color: "#2E7F8C", color_soft: "#D6EBEE", prefectures: ["fukui", "ishikawa", "toyama"] },
  { id: "chubu",    name_en: "Chubu",    name_ja: "中部",   color: "#5E8C3A", color_soft: "#E1EDD5", prefectures: ["shizuoka", "nagano", "gifu", "aichi", "yamanashi", "niigata"] },
  { id: "kanto",    name_en: "Kanto",    name_ja: "関東",   color: "#6F5BA8", color_soft: "#E4DFF2", prefectures: ["tokyo", "kanagawa", "chiba", "saitama", "ibaraki", "tochigi", "gunma"] },
  { id: "hokkaido", name_en: "Hokkaido", name_ja: "北海道", color: "#3A6FB0", color_soft: "#DCE6F4", prefectures: ["hokkaido"] },
  { id: "kyushu",   name_en: "Kyushu",   name_ja: "九州",   color: "#B0583A", color_soft: "#F2DED5", prefectures: ["fukuoka", "saga", "nagasaki", "kumamoto", "oita", "miyazaki", "kagoshima"] },
  { id: "okinawa",  name_en: "Okinawa",  name_ja: "沖縄",   color: "#2A8F7A", color_soft: "#D5EEE8", prefectures: ["okinawa"] }
];

// Các chương của deck, theo thứ tự di chuyển (khớp với luồng đề xuất).
window.regionsData = [
  {
    id: "osaka", name_en: "Osaka", name_ja: "大阪", macro_region: "kansai", prefecture: "Osaka", prefecture_ja: "大阪府",
    geo_key: "osaka", hub_station: "Osaka / Umeda · Namba · Shin-Osaka",
    description: "Thành phố lớn nhất Kansai và là điểm vào quen thuộc từ KIX. Các địa điểm đã lưu tập trung ở Minami (Namba, Shinsaibashi, Nipponbashi, Shinsekai), Kita (Umeda, Nakanoshima), khu lâu đài và vùng vịnh (Tempozan), cộng thêm Ikeda và Minoh ở ngoại ô phía bắc.",
    status: "Completed"
  },
  {
    id: "nara", name_en: "Nara", name_ja: "奈良", macro_region: "kansai", prefecture: "Nara", prefecture_ja: "奈良県",
    geo_key: "nara", hub_station: "Kintetsu Nara · JR Nara",
    description: "Nara Park và Todai-ji cách Osaka hoặc Kyoto 35–45 phút bằng Kintetsu. Nhiều địa điểm đã lưu nằm sâu trong tỉnh (Yoshino, Hase-dera, Soni, Muro) và cần tuyến Kintetsu Osaka / Yoshino cộng xe buýt — nên xếp thành các chuyến nửa ngày hoặc cả ngày riêng.",
    status: "Completed"
  },
  {
    id: "kyoto", name_en: "Kyoto", name_ja: "京都", macro_region: "kansai", prefecture: "Kyoto", prefecture_ja: "京都府",
    geo_key: "kyoto", hub_station: "Kyoto Station",
    description: "List lớn nhất. Các cụm: Higashiyama / Gion, Arashiyama, thung lũng Kurama–Kibune, phía tây bắc (Kinkaku-ji, Kitano), khu mua sắm trung tâm, khu ga, Uji và Mt. Hiei (Enryaku-ji nằm ngay bên kia ranh giới, thuộc Shiga). Một số khu vườn mùa thu cần đặt chỗ trước.",
    status: "Completed",
    extra_prefectures: ["Shiga"]
  },
  {
    id: "fukui", name_en: "Fukui", name_ja: "福井", macro_region: "hokuriku", prefecture: "Fukui", prefecture_ja: "福井県",
    geo_key: "fukui", hub_station: "Fukui Station (Hokuriku Shinkansen) · Tsuruga (đổi tàu)",
    description: "Đi từ Kyoto / Osaka bằng Thunderbird tới Tsuruga rồi Hokuriku Shinkansen. Các địa điểm đã lưu trải từ thành phố Fukui (Yokokan, Atagozaka, Ichijodani), Sabae, Eiheiji, Katsuyama (Dinosaur Museum), thung lũng Ono / Kuzuryu tới Obama trên bờ biển Wakasa.",
    status: "Completed"
  },
  {
    id: "ishikawa", name_en: "Ishikawa (Kaga & Noto)", name_ja: "石川（加賀・能登）", macro_region: "hokuriku", prefecture: "Ishikawa", prefecture_ja: "石川県",
    geo_key: "ishikawa", hub_station: "Kanazawa Station · Komatsu · Kaga-Onsen · Wakura-Onsen",
    description: "Toàn bộ Ishikawa ngoài thành phố Kanazawa: phía Kaga (Natadera, Kakusenkei, Hakusan, Komatsu, Nomi) và bán đảo Noto (Chirihama, Ganmon, Notojima, Shiroyone Senmaida). Noto vẫn đang phục hồi sau động đất tháng 1/2024 — kiểm tra đường đi trước khi tới.",
    status: "Completed",
    exclude_city: "Kanazawa"
  },
  {
    id: "kanazawa", name_en: "Kanazawa", name_ja: "金沢", macro_region: "hokuriku", prefecture: "Ishikawa", prefecture_ja: "石川県",
    city: "Kanazawa", geo_key: "ishikawa", hub_station: "Kanazawa Station (Tsuzumi-mon Gate)",
    description: "Phân mục thành phố của Ishikawa, được nâng thành chương riêng. Kenroku-en, công viên lâu đài và Higashi Chaya là lõi; list còn có một cụm dày các cửa hàng anime / đồ cũ quanh Tatemachi và khu ga.",
    status: "Completed"
  }
];
