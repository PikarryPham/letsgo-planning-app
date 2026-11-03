// =====================================================================
// LỚP DỮ LIỆU — Sân bay cửa ngõ
// Tọa độ là xấp xỉ (làm tròn, chỉ để đặt lên sơ đồ) — KHÔNG phải số đo
// khảo sát. Các chặng tiếp cận là số liệu mức tổng quan từ nguồn nhà vận
// hành / du lịch, kiểm tra ngày 2026-11-03; luôn đối chiếu lịch tàu trước
// khi đặt vé. Thêm sân bay bằng cách thêm bản ghi; `fit` đánh giá mức phù
// hợp với bộ vùng hiện tại ("best" | "good" | "possible" | "future").
// Tên sân bay, ga, tuyến tàu giữ nguyên; phần mô tả tiếng Việt.
// =====================================================================
window.airportData = [
  {
    id: "kix", code: "KIX", name_en: "Kansai International Airport", name_ja: "関西国際空港",
    city: "Osaka", lat: 34.43, lng: 135.24, coords_note: "xấp xỉ",
    fit: "best", fit_reason: "Có tàu thẳng tới Osaka (Namba / Tennoji / Osaka) và Kyoto; bắt đầu chuyến đi ở đầu Kansai nên lộ trình chạy một chiều lên phía bắc tới Kanazawa.",
    access: [
      { to: "Osaka (Namba)", mode: "Nankai Rapi:t", duration: "34–39 phút", confidence: "Verified" },
      { to: "Osaka (Tennoji / Osaka Stn)", mode: "JR Haruka", duration: "~35–50 phút", confidence: "Likely" },
      { to: "Kyoto", mode: "JR Haruka", duration: "~75 phút", confidence: "Verified" }
    ],
    serves: ["osaka", "nara", "kyoto"],
    sources: ["https://www.kansai-airport.or.jp/en/access/from-airport/train", "https://www.nankai.co.jp/en_railway/traffic/kix.html"]
  },
  {
    id: "itm", code: "ITM", name_en: "Osaka Itami Airport", name_ja: "大阪国際空港（伊丹）",
    city: "Osaka", lat: 34.785, lng: 135.44, coords_note: "xấp xỉ",
    fit: "good", fit_reason: "Chỉ bay nội địa. Hữu ích nếu nối chuyến trong Nhật (ví dụ từ Tokyo hoặc Okinawa). Monorail + Hankyu tới Umeda ~30 phút; các địa điểm Ikeda / Minoh ở ngay cạnh.",
    access: [
      { to: "Osaka (Umeda)", mode: "Osaka Monorail → Hankyu, hoặc xe buýt limousine", duration: "~30 phút", confidence: "Likely" }
    ],
    serves: ["osaka", "nara", "kyoto"],
    sources: []
  },
  {
    id: "ngo", code: "NGO", name_en: "Chubu Centrair International Airport", name_ja: "中部国際空港",
    city: "Nagoya", lat: 34.86, lng: 136.81, coords_note: "xấp xỉ",
    fit: "possible", fit_reason: "Cửa vào miền Trung. Meitetsu tới Nagoya (~35–40 phút), rồi tàu tốc hành Shirasagi tới Tsuruga + Hokuriku Shinkansen tới Fukui / Kanazawa, hoặc Tokaido Shinkansen tới Kyoto (~35 phút). Phù hợp khi sau này chuyến đi mở rộng sang Gifu / Nagano / Shizuoka.",
    access: [
      { to: "Nagoya", mode: "Meitetsu μSKY / Airport Rapid", duration: "~28–40 phút", confidence: "Likely" },
      { to: "Kyoto", mode: "Nagoya → Tokaido Shinkansen", duration: "~35 phút từ Nagoya", confidence: "Likely" },
      { to: "Kanazawa", mode: "Nagoya → Shirasagi tới Tsuruga → Hokuriku Shinkansen", duration: "~2 h 20 – 2 h 50 từ Nagoya", confidence: "Likely" }
    ],
    serves: ["kyoto", "fukui", "ishikawa", "kanazawa"],
    sources: ["https://www.meitetsu.co.jp/exp-nagoya/eng/access/index.html", "https://www.gltjp.com/en/article/item/20997/"]
  },
  {
    id: "hnd", code: "HND", name_en: "Tokyo Haneda Airport", name_ja: "東京国際空港（羽田）",
    city: "Tokyo", lat: 35.55, lng: 139.78, coords_note: "xấp xỉ",
    fit: "possible", fit_reason: "Cửa vào Tokyo. Monorail / Keikyu tới Tokyo Station (~20–40 phút), rồi Hokuriku Shinkansen Kagayaki đi thẳng Kanazawa (~2 h 30) — lựa chọn tự nhiên khi thêm Tokyo / Kanagawa / Shizuoka và đảo chiều lộ trình (Tokyo → Hokuriku → Kansai → KIX).",
    access: [
      { to: "Tokyo Station", mode: "Tokyo Monorail → JR Yamanote, hoặc Keikyu", duration: "~20–40 phút", confidence: "Verified" },
      { to: "Kanazawa", mode: "Hokuriku Shinkansen Kagayaki", duration: "~2 h 30 từ Tokyo Stn", confidence: "Verified" },
      { to: "Kyoto", mode: "Tokaido Shinkansen Nozomi", duration: "~2 h 10 – 2 h 20 từ Tokyo Stn", confidence: "Verified" }
    ],
    serves: ["kanazawa", "ishikawa", "fukui", "kyoto"],
    sources: ["https://www.jreast.co.jp/e/haneda/", "https://ekitan.com/en/article/tokyo-to-kanazawa-shinkansen"]
  },
  {
    id: "nrt", code: "NRT", name_en: "Narita International Airport", name_ja: "成田国際空港",
    city: "Tokyo", lat: 35.77, lng: 140.39, coords_note: "xấp xỉ",
    fit: "possible", fit_reason: "Vai trò như HND nhưng xa hơn ~1 giờ (Narita Express ~53–60 phút tới Tokyo Station). Chỉ chọn vì giá vé hoặc hãng bay.",
    access: [
      { to: "Tokyo Station", mode: "JR Narita Express", duration: "~53–60 phút", confidence: "Verified" },
      { to: "Kanazawa", mode: "Tokyo Stn → Hokuriku Shinkansen Kagayaki", duration: "~2 h 30 từ Tokyo Stn", confidence: "Verified" }
    ],
    serves: ["kanazawa", "ishikawa", "fukui", "kyoto"],
    sources: ["https://www.jreast.co.jp/e/haneda/"]
  },
  {
    id: "kmq", code: "KMQ", name_en: "Komatsu Airport", name_ja: "小松空港",
    city: "Komatsu (Ishikawa)", lat: 36.39, lng: 136.41, coords_note: "xấp xỉ",
    fit: "good", fit_reason: "Sân bay riêng của Ishikawa (nội địa + vài đường bay quốc tế). Xe buýt limousine tới Kanazawa Station ~40 phút. Lý tưởng làm sân bay RA cho vé open-jaw (vào KIX, ra KMQ) để không phải quay đầu.",
    access: [
      { to: "Kanazawa Station", mode: "Xe buýt limousine sân bay", duration: "~40 phút", confidence: "Verified" },
      { to: "Komatsu Station", mode: "Xe buýt", duration: "~12 phút", confidence: "Likely" }
    ],
    serves: ["kanazawa", "ishikawa", "fukui"],
    sources: ["https://www.gltjp.com/en/article/item/21290/", "https://www.fun-japan.jp/en/articles/14029"]
  }
];
