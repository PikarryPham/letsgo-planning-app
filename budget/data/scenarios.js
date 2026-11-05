// =====================================================================
// LỚP DỮ LIỆU NGÂN SÁCH — Kịch bản: tuyến, số đêm, chặng, thứ tự tham quan
// Mỗi tuyến có kế hoạch cho 4–9 đêm (5N4Đ → 10N9Đ):
//   stays:     [[thành phố đóng quân, số đêm], ...] theo thứ tự đi
//   day_trips: ["Nơi ở>Điểm đến", ...] — đi trong ngày, khứ hồi, lấy 1 ngày của nơi ở
// Chặng giữa các điểm được suy ra tự động (model.itineraryLegs) và tra giá ở `legs`.
// Các tuyến là PHƯƠNG ÁN NGHIÊN CỨU, không phải lịch đã chốt.
// Thời gian (phút) lấy từ data/routes.js + data/airports.js (nguồn nhà vận hành,
// kiểm tra 2026-11-03) và nghiên cứu giá vé 2026-11-04; số phút là thời gian ngồi
// tàu/xe điển hình, chưa gồm chờ đổi tàu.
// Tên thành phố / ga giữ nguyên; mô tả tiếng Việt.
// =====================================================================
window.budgetScenarios = {
  routes: [
    {
      id: "A", short: "Kansai (Osaka · Kyoto · Nara)", name: "Scenario A — chỉ Kansai: Osaka · Kyoto · Nara",
      entry: "KIX", exit: "KIX", flight_key: "KIX-KIX",
      flight_note: "Khứ hồi SGN ⇄ KIX",
      plans: {
        4: { stays: [["Osaka", 2], ["Kyoto", 2]], day_trips: ["Osaka>Nara"] },
        5: { stays: [["Osaka", 2], ["Kyoto", 3]], day_trips: ["Osaka>Nara"] },
        6: { stays: [["Osaka", 2], ["Kyoto", 4]], day_trips: ["Osaka>Nara"] },
        7: { stays: [["Osaka", 3], ["Kyoto", 4]], day_trips: ["Osaka>Nara"] },
        8: { stays: [["Osaka", 3], ["Kyoto", 5]], day_trips: ["Osaka>Nara"] },
        9: { stays: [["Osaka", 3], ["Kyoto", 6]], day_trips: ["Osaka>Nara", "Kyoto>Nara"] }
      },
      pass: { rate: "PASS:kansai-wide", covers: ["KIX>Osaka", "Osaka>Kyoto", "Kyoto>KIX", "Osaka>Nara", "Kyoto>Nara"] },
      pros: ["Ít di chuyển nhất, sân bay KIX có tàu thẳng tới Osaka và Kyoto; Nara chỉ 35–45 phút.", "Nhiều lựa chọn lưu trú giá rẻ nhất (Osaka)."],
      cons: ["Đầu tháng 11 phần lớn lá đỏ trong thành phố Kyoto mới chớm; bỏ lỡ Hokuriku đang vào mùa đẹp.", "Kyoto mùa thu đông khách, giá phòng tăng."]
    },
    {
      id: "B", short: "Hokuriku (Kanazawa · Fukui · Kaga)", name: "Scenario B — tập trung Hokuriku: Kanazawa · Fukui · Kaga (vào/ra qua KIX)",
      entry: "KIX", exit: "KIX", flight_key: "KIX-KIX",
      flight_note: "Khứ hồi SGN ⇄ KIX; không có chuyến thẳng SGN → Komatsu",
      plans: {
        4: { stays: [["Kanazawa", 3], ["Fukui", 1]], day_trips: [] },
        5: { stays: [["Kanazawa", 3], ["Fukui", 2]], day_trips: ["Kanazawa>Kaga"] },
        6: { stays: [["Kanazawa", 4], ["Fukui", 2]], day_trips: ["Kanazawa>Kaga"] },
        7: { stays: [["Kanazawa", 4], ["Fukui", 2], ["Kyoto", 1]], day_trips: ["Kanazawa>Kaga"] },
        8: { stays: [["Kanazawa", 4], ["Fukui", 3], ["Kyoto", 1]], day_trips: ["Kanazawa>Kaga"] },
        9: { stays: [["Kanazawa", 5], ["Fukui", 3], ["Kyoto", 1]], day_trips: ["Kanazawa>Kaga"] }
      },
      pass: { rate: "PASS:kansai-hokuriku", covers: ["KIX>Kanazawa", "Kanazawa>Fukui", "Fukui>KIX", "Fukui>Kyoto", "Kyoto>KIX", "Kanazawa>Kaga"] },
      pros: ["Đúng mùa lá thu đầu tháng 11 (Hakusan, Kuzuryu, Kenroku-en với yukitsuri).", "Kanazawa / Fukui ít đông hơn Kyoto."],
      cons: ["Ngày đầu và ngày cuối mất ~3 giờ tàu giữa KIX và Hokuriku.", "Ít chuyến bay quốc tế gần; Komatsu không có chuyến thẳng từ SGN."]
    },
    {
      id: "C", short: "Hokuriku → Kansai (KIX khứ hồi)", name: "Scenario C — đa vùng theo mùa lá: Kanazawa (+Fukui/Kaga) trước, Kyoto · Nara · Osaka sau",
      entry: "KIX", exit: "KIX", flight_key: "KIX-KIX",
      flight_note: "Khứ hồi SGN ⇄ KIX; đi thẳng lên Kanazawa ngày đầu",
      plans: {
        4: { stays: [["Kanazawa", 2], ["Kyoto", 2]], day_trips: [] },
        5: { stays: [["Kanazawa", 2], ["Kyoto", 3]], day_trips: ["Kyoto>Nara"] },
        6: { stays: [["Kanazawa", 3], ["Kyoto", 3]], day_trips: ["Kanazawa>Fukui", "Kyoto>Nara"] },
        7: { stays: [["Kanazawa", 3], ["Kyoto", 3], ["Osaka", 1]], day_trips: ["Kanazawa>Fukui", "Kyoto>Nara"] },
        8: { stays: [["Kanazawa", 3], ["Fukui", 1], ["Kyoto", 3], ["Osaka", 1]], day_trips: ["Kanazawa>Kaga", "Kyoto>Nara"] },
        9: { stays: [["Kanazawa", 3], ["Fukui", 2], ["Kyoto", 3], ["Osaka", 1]], day_trips: ["Kanazawa>Kaga", "Kyoto>Nara"] }
      },
      pass: { rate: "PASS:kansai-hokuriku", covers: ["KIX>Kanazawa", "Kanazawa>Fukui", "Kanazawa>Kyoto", "Fukui>Kyoto", "Kanazawa>Kaga", "Kyoto>Nara", "Kyoto>Osaka", "Osaka>KIX", "Kyoto>KIX"] },
      pros: ["Theo thứ tự lá thu: Hokuriku/vùng núi đẹp trước (đầu tháng 11), Kyoto để cuối cho lá kịp đổi màu.", "Một đường thẳng, không quay đầu; cả hai vùng đã lưu nhiều địa điểm."],
      cons: ["Ngày đầu đi thẳng KIX → Kanazawa ~3 giờ tàu.", "Đổi chỗ ở 2–4 lần; cần gửi hành lý hoặc đi nhẹ."]
    },
    {
      id: "D", short: "Tokyo vào → Hokuriku → Kansai ra (open-jaw)", name: "Scenario D — open-jaw: bay vào Tokyo (HND), Hokuriku Shinkansen lên Kanazawa, ra từ KIX",
      entry: "HND", exit: "KIX", flight_key: "HND-KIX",
      flight_note: "Đi SGN → HND, về KIX → SGN (multi-city)",
      plans: {
        4: { stays: [["Kanazawa", 2], ["Kyoto", 2]], day_trips: [] },
        5: { stays: [["Kanazawa", 2], ["Kyoto", 3]], day_trips: ["Kyoto>Nara"] },
        6: { stays: [["Kanazawa", 3], ["Kyoto", 3]], day_trips: ["Kanazawa>Fukui", "Kyoto>Nara"] },
        7: { stays: [["Kanazawa", 3], ["Kyoto", 3], ["Osaka", 1]], day_trips: ["Kanazawa>Fukui", "Kyoto>Nara"] },
        8: { stays: [["Kanazawa", 3], ["Fukui", 1], ["Kyoto", 3], ["Osaka", 1]], day_trips: ["Kanazawa>Kaga", "Kyoto>Nara"] },
        9: { stays: [["Kanazawa", 3], ["Fukui", 2], ["Kyoto", 3], ["Osaka", 1]], day_trips: ["Kanazawa>Kaga", "Kyoto>Nara"] }
      },
      pass: { rate: "PASS:kansai-hokuriku", covers: ["Kanazawa>Fukui", "Kanazawa>Kyoto", "Fukui>Kyoto", "Kanazawa>Kaga", "Kyoto>Nara", "Kyoto>Osaka", "Osaka>KIX", "Kyoto>KIX"] },
      pros: ["Không quay đầu: Tokyo → Kanazawa thẳng (Kagayaki ~2 h 30), rồi đi dần về Kansai.", "Nhiều chuyến bay tới Tokyo hơn; có thể dùng giá rẻ chiều đi."],
      cons: ["Vé multi-city thường đắt hơn khứ hồi cùng sân bay.", "Chặng Tokyo → Kanazawa là chi phí và thời gian 'chết' (không có địa điểm Tokyo trong list)."]
    },
    {
      id: "E", short: "Kansai, ở Osaka (đi Kyoto trong ngày)", name: "Scenario E — Kansai tiết kiệm: ở Osaka, đi Kyoto và Nara trong ngày",
      entry: "KIX", exit: "KIX", flight_key: "KIX-KIX",
      flight_note: "Khứ hồi SGN ⇄ KIX",
      plans: {
        4: { stays: [["Osaka", 4]], day_trips: ["Osaka>Kyoto", "Osaka>Nara"] },
        5: { stays: [["Osaka", 5]], day_trips: ["Osaka>Kyoto", "Osaka>Kyoto", "Osaka>Nara"] },
        6: { stays: [["Osaka", 6]], day_trips: ["Osaka>Kyoto", "Osaka>Kyoto", "Osaka>Kyoto", "Osaka>Nara"] },
        7: { stays: [["Osaka", 7]], day_trips: ["Osaka>Kyoto", "Osaka>Kyoto", "Osaka>Kyoto", "Osaka>Nara"] },
        8: { stays: [["Osaka", 8]], day_trips: ["Osaka>Kyoto", "Osaka>Kyoto", "Osaka>Kyoto", "Osaka>Kyoto", "Osaka>Nara"] },
        9: { stays: [["Osaka", 9]], day_trips: ["Osaka>Kyoto", "Osaka>Kyoto", "Osaka>Kyoto", "Osaka>Kyoto", "Osaka>Nara", "Osaka>Nara"] }
      },
      pass: { rate: "PASS:kansai-wide", covers: ["KIX>Osaka", "Osaka>KIX", "Osaka>Kyoto", "Osaka>Nara"] },
      pros: ["Giá phòng Osaka đầu tháng 11 chỉ bằng ~40% Kyoto; không phải đổi chỗ ở, không kéo vali.", "Osaka → Kyoto chỉ ~30 phút (JR Special Rapid / Hankyu)."],
      cons: ["Mỗi ngày Kyoto thêm ~1 giờ đi về; không ở được Kyoto buổi sáng sớm / tối (lúc vắng khách).", "Vẫn bỏ qua Hokuriku đang vào mùa lá đẹp."]
    },
    {
      id: "F", short: "Hokuriku → Kansai, ở Osaka thay Kyoto", name: "Scenario F — đa vùng tiết kiệm: Kanazawa (+Fukui/Kaga) trước, rồi ở Osaka đi Kyoto · Nara trong ngày",
      entry: "KIX", exit: "KIX", flight_key: "KIX-KIX",
      flight_note: "Khứ hồi SGN ⇄ KIX; lên Kanazawa ngày đầu, kết thúc ở Osaka cạnh KIX",
      plans: {
        4: { stays: [["Kanazawa", 2], ["Osaka", 2]], day_trips: ["Osaka>Kyoto"] },
        5: { stays: [["Kanazawa", 2], ["Osaka", 3]], day_trips: ["Osaka>Kyoto", "Osaka>Kyoto"] },
        6: { stays: [["Kanazawa", 3], ["Osaka", 3]], day_trips: ["Kanazawa>Fukui", "Osaka>Kyoto", "Osaka>Kyoto"] },
        7: { stays: [["Kanazawa", 3], ["Osaka", 4]], day_trips: ["Kanazawa>Fukui", "Osaka>Kyoto", "Osaka>Kyoto", "Osaka>Nara"] },
        8: { stays: [["Kanazawa", 4], ["Osaka", 4]], day_trips: ["Kanazawa>Fukui", "Kanazawa>Kaga", "Osaka>Kyoto", "Osaka>Kyoto", "Osaka>Nara"] },
        9: { stays: [["Kanazawa", 4], ["Osaka", 5]], day_trips: ["Kanazawa>Fukui", "Kanazawa>Kaga", "Osaka>Kyoto", "Osaka>Kyoto", "Osaka>Kyoto", "Osaka>Nara"] }
      },
      pass: { rate: "PASS:kansai-hokuriku", covers: ["KIX>Kanazawa", "Kanazawa>Fukui", "Kanazawa>Kaga", "Kanazawa>Osaka", "Osaka>Kyoto", "Osaka>KIX"] },
      pros: ["Giữ thứ tự lá thu (Hokuriku trước, Kyoto cuối) nhưng ở Osaka giá rẻ hơn Kyoto ~2,6 lần.", "Chỉ 1 lần đổi chỗ ở; ngày cuối ở cạnh KIX."],
      cons: ["Kanazawa → Osaka ~2 h 20; mỗi ngày Kyoto thêm ~1 giờ đi về.", "Ngày đầu đi thẳng KIX → Kanazawa ~3 giờ tàu."]
    }
  ],

  // Chặng: tra theo "Từ>Tới". rail/bus = id đơn giá trong budget/data/costs.js (budgetRates).
  // minutes_* = thời gian ngồi tàu/xe điển hình (phút).
  legs: {
    "KIX>Osaka":    { rail: "TRN:KIX>Osaka:rail",    bus: "TRN:KIX>Osaka:bus",       minutes_rail: 40,  minutes_bus: 60,  note: "Nankai (Namba) / JR Haruka" },
    "Osaka>KIX":    { rail: "TRN:KIX>Osaka:rail",    bus: "TRN:KIX>Osaka:bus",       minutes_rail: 40,  minutes_bus: 60 },
    "Kyoto>KIX":    { rail: "TRN:KIX>Kyoto:rail",    bus: "TRN:KIX>Kyoto:bus",       minutes_rail: 80,  minutes_bus: 95,  note: "JR Haruka / limousine bus" },
    "KIX>Kanazawa": { rail: "TRN:KIX>Kanazawa:rail", bus: "TRN:KIX>Kanazawa:bus",    minutes_rail: 200, minutes_bus: 340, note: "HARUKA → Kyoto → Thunderbird → Tsuruga → Hokuriku Shinkansen" },
    "Fukui>KIX":    { rail: "TRN:Fukui>KIX:rail",    bus: null,                      minutes_rail: 165 },
    "HND>Kanazawa": { rail: "TRN:HND>Kanazawa:rail", bus: "TRN:HND>Kanazawa:bus",    minutes_rail: 190, minutes_bus: 560, note: "Keikyu/monorail → Tokyo → Kagayaki; bus = xe đêm Tokyo → Kanazawa" },
    "Osaka>Kyoto":  { rail: "TRN:Osaka>Kyoto:rail",  bus: null,                      minutes_rail: 30 },
    "Kyoto>Osaka":  { rail: "TRN:Osaka>Kyoto:rail",  bus: null,                      minutes_rail: 30 },
    "Osaka>Nara":   { rail: "TRN:Osaka>Nara:rail",   bus: null,                      minutes_rail: 40,  note: "Kintetsu Namba → Kintetsu-Nara" },
    "Kyoto>Nara":   { rail: "TRN:Kyoto>Nara:rail",   bus: null,                      minutes_rail: 45,  note: "Kintetsu / JR Nara Line" },
    "Kanazawa>Kyoto": { rail: "TRN:Kyoto>Kanazawa:rail", bus: "TRN:Kyoto>Kanazawa:bus", minutes_rail: 120, minutes_bus: 270, note: "Hokuriku Shinkansen → Tsuruga → Thunderbird" },
    "Kanazawa>Fukui": { rail: "TRN:Kanazawa>Fukui:rail", bus: "TRN:Kanazawa>Fukui:local", minutes_rail: 30, minutes_bus: 80, note: "Shinkansen; phương án rẻ = tàu địa phương IR Ishikawa + Hapi-Line Fukui" },
    "Kanazawa>Osaka": { rail: "TRN:Osaka>Kanazawa:rail", bus: "TRN:Osaka>Kanazawa:bus", minutes_rail: 140, minutes_bus: 360, note: "vé suốt Hokuriku Shinkansen + Thunderbird; bus ban ngày ~6 h" },
    "Fukui>Kyoto":  { rail: "TRN:Fukui>Kyoto:rail",  bus: null,                      minutes_rail: 85,  note: "vé suốt Hokuriku Shinkansen + Thunderbird (đổi ở Tsuruga)" },
    "Kanazawa>Kaga": { rail: "TRN:Kanazawa>Kaga:rail", bus: "TRN:Kanazawa>Kaga:local", minutes_rail: 18, minutes_bus: 46, note: "Shinkansen tới Kaga-Onsen; rẻ hơn = tàu địa phương IR Ishikawa / Hapi-Line" }
  },

  // Thứ tự ưu tiên tham quan mỗi thành phố (id trong data/locations.js). Chỉ gồm điểm đã có
  // giá vé xác minh (ATT:<id> trong costs.js) hoặc nguồn ghi miễn phí. Ưu tiên điểm đẹp đúng dịp lá thu.
  sights: {
    Kyoto: ["KYO-06", "KYO-44", "KYO-02", "KYO-34", "KYO-37", "KYO-08", "KYO-22", "KYO-42", "KYO-18", "KYO-43", "KYO-16", "KYO-40", "KYO-10", "KYO-14", "KYO-26"],
    Osaka: ["OSA-21", "OSA-18", "OSA-19", "OSA-16", "OSA-12", "OSA-23", "OSA-11", "OSA-20", "OSA-15"],
    Nara: ["NAR-13", "NAR-11", "NAR-05"],
    Kanazawa: ["KNZ-18", "KNZ-15", "KNZ-20", "KNZ-12", "KNZ-13", "KNZ-17", "KNZ-11"],
    Fukui: ["FUK-11", "FUK-05", "FUK-03", "FUK-07", "FUK-12"],
    Kaga: ["ISH-10", "ISH-09"]
  },
  extra_transport_rates: ["TRN:ic_icoca", "TRN:locker", "TRN:taxi_kyoto", "PASS:kansai-hokuriku", "PASS:kansai-wide"],
  sight_levels: { light: 1, standard: 2, plus: 3 },

  city_sections: { Osaka: ["osaka"], Kyoto: ["kyoto"], Nara: ["nara"], Kanazawa: ["kanazawa"], Fukui: ["fukui"], Kaga: ["ishikawa"] },
  acc_cities: ["Osaka", "Kyoto", "Kanazawa", "Fukui"],
  acc_types: ["hostel_dorm", "capsule", "guesthouse", "business_hotel", "hotel", "apartment", "apartment_multi", "ryokan"],
  whole_unit_types: ["apartment_multi"],
  shared_acc_types: ["hostel_dorm", "capsule"],        // giường ở chung — loại khỏi khuyến nghị khi private_room_only
  private_fallback_acc: ["apartment_multi"],         // phòng riêng quá đắt → căn hộ nhiều phòng ngủ (mong muốn của nhóm)   // giá cả căn không đổi theo số khách → chia đều
  acc_notes: {},

  // Ba mức chi để so sánh (tham số model)
  tiers: {
    economy:     { label: "Tiết kiệm", params: { acc: "hostel_dorm", dining: "economy", sights: "light", transport: "bus", flight: "transit" },
                   pros: "Rẻ nhất; vẫn đi đủ vùng.", cons: "Phòng dorm dùng chung, ít riêng tư; bus mất thêm nhiều giờ; quá cảnh dài.", hidden: "Locker hành lý, giờ di chuyển dài làm mất thời gian tham quan." },
    balanced:    { label: "Cân bằng", params: { acc: "business_hotel", dining: "balanced", sights: "standard", transport: "rail", flight: "direct" },
                   pros: "Phòng riêng gần ga, tàu nhanh, bay thẳng.", cons: "Đắt hơn mức tiết kiệm đáng kể nếu đi 1 người.", hidden: "Thuế lưu trú tăng theo giá phòng; Kyoto mùa thu giá phòng cao." },
    comfortable: { label: "Thoải mái", params: { acc: "hotel", dining: "comfortable", sights: "plus", transport: "rail", flight: "direct" },
                   pros: "Phòng rộng hơn, ăn đặc sản, nhiều điểm tham quan.", cons: "Dễ vượt trần 35 triệu khi đi dài ngày.", hidden: "Bậc thuế lưu trú cao hơn; ăn uống khu du lịch đắt." }
  },

  // Visa: hai cách nộp (du lịch tự túc ở khu vực TP.HCM không nộp trực tiếp tại TLSQ được)
  visa_paths: {
    agency:  ["VISA:fee_single", "VISA:vfs", "VISA:photo", "VISA:paper", "VISA:bank_confirm", "VISA:travel"],
    service: ["VISA:fee_single", "VISA:vfs", "VISA:service", "VISA:photo", "VISA:paper", "VISA:bank_confirm"]
  },
  visa_path_labels: { agency: "Tự chuẩn bị hồ sơ, nộp qua công ty ủy thác (VFS Global)", service: "Thuê công ty dịch vụ visa trọn gói" },

  // Điểm trải nghiệm (mô hình — trọng số là GIẢ ĐỊNH, xem docs/budget/ASSUMPTIONS.md)
  // Điểm trải nghiệm — trọng số là GIẢ ĐỊNH (docs/budget/ASSUMPTIONS.md). Hồ sơ "balanced" là mặc định;
  // slide Khuyến nghị cho thấy kết luận đổi thế nào với hai hồ sơ còn lại.
  experience_weights: { sight_day: 10, autumn_peak: 4, autumn_early: 1.5, region: 6, transit_hour: -1.5, city_change: -2 },
  experience_profiles: {
    balanced: { label: "Cân bằng", weights: { sight_day: 10, autumn_peak: 4, autumn_early: 1.5, region: 6, transit_hour: -1.5, city_change: -2 } },
    autumn:   { label: "Ưu tiên lá thu", weights: { sight_day: 10, autumn_peak: 8, autumn_early: 3, region: 10, transit_hour: -1, city_change: -1 } },
    relaxed:  { label: "Ít di chuyển", weights: { sight_day: 10, autumn_peak: 2, autumn_early: 0.5, region: 0, transit_hour: -3, city_change: -4 } }
  },
  section_macro: { osaka: "kansai", kyoto: "kansai", nara: "kansai", kanazawa: "hokuriku", fukui: "hokuriku", ishikawa: "hokuriku" },
  min_experience_days: 6,
  rooming_exempt_types: ["apartment", "apartment_multi"],   // căn hộ nguyên căn: nhiều phòng ngủ → xếp phòng đơn riêng không đổi giá
  // Cấu hình thử thêm khi chọn khuyến nghị (ghép lên mức "Cân bằng")
  // guesthouse bỏ khỏi khuyến nghị (2026-11-05): chưa có báo giá 2027, giá cũ 2026 thấp hơn ~40% → thiên lệch (vẫn chọn được trong mô phỏng)
  recommend_configs: [{ acc: "hostel_dorm" }, { dining: "economy" }, { acc: "hostel_dorm", dining: "economy" }, { acc: "apartment_multi" }, { acc: "apartment_multi", dining: "economy" }],
  recommend_acc_types: ["business_hotel", "hostel_dorm", "guesthouse"]
};
