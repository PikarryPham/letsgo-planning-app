# -*- coding: utf-8 -*-
"""
LỚP BỔ SUNG — thời điểm lá thu điển hình (例年の見頃) của từng địa điểm.

Khóa: id collection → tên đã lưu đúng như trong list Google Maps (giống curated_enrichment.py).
Giá trị: start / end = khoảng đẹp nhất điển hình ("MM-DD"; 上旬 = 01–10, 中旬 = 11–20, 下旬 = 21–30/31),
         color_start = bắt đầu đổi màu (nếu nguồn ghi), kind = momiji | unkai | susuki | ginkgo,
         source = trang đã đọc, note = trích nguồn + chỗ các nguồn lệch nhau.
Tra ngày 2026-11-04, ưu tiên koyo.walkerplus.com → weathernews.jp → tenki.jp → trang chính thức.
Mức điển hình nhiều năm, mỗi năm lệch khoảng ±1 tuần — không phải dự báo cho năm đi.
Không tìm được nguồn thì KHÔNG ghi (không suy đoán). Các mục đã tra nhưng không có nguồn:
  NAR-02 Murou Art Forest: Không tìm thấy dữ liệu 見頃 (Walkerplus / Weathernews / tenki.jp / uda-kankou).
  OSA-07 Nakanoshima Park: Không tìm thấy nguồn cho 中之島公園 / ginkgo 御堂筋.
  OSA-09 Ikeda Castle Ruins: Không có nguồn riêng cho 池田城跡公園.
  KYO-01 Mirei Shigemori Garden Museum: Không tìm thấy dữ liệu 見頃 (Walkerplus / Weathernews / tenki.jp / trang chính thức).
  KYO-31 Shirakawa Canal: Không có dữ liệu lá thu cho 祇園白川 (chỉ có dữ liệu hoa anh đào).
  ISH-05 Shishiku Highland: Không tìm thấy nguồn uy tín (Walkerplus/WN/tenki/hot-ishikawa) ghi 例年の見頃 cho 獅子吼高原.
  ISH-08 Hiyo Moss Garden: Không có nguồn nào ghi 見頃 lá đỏ cho 日用苔の里; vườn rêu, nghỉ đông cuối 12–giữa 3.
  FUK-01 Osensui Park: Không tìm thấy nguồn lá thu cho '御泉水公園'.
"""
AUTUMN = {
  "osaka-nara": {
    "Isuien Garden and Neiraku Museum": {"start": "11-11", "end": "11-30", "color_start": "11-11", "kind": "momiji", "source": "https://koyo.walkerplus.com/detail/ar0729e154704/data.html", "note": "Walkerplus: 例年の見頃 11月中旬～11月下旬; 色付き始め 11月中旬."},  # NAR-01
    "Mount Yoshino": {"start": "10-11", "end": "11-30", "color_start": "10-11", "kind": "momiji", "source": "https://koyo.walkerplus.com/detail/ar0729e154808/data.html", "note": "Walkerplus 吉野山(中千本): 10月中旬～11月下旬 (lá anh đào đổi màu trước, カエデ từ đầu tháng 11)."},  # NAR-03
    "Tatsuta Park": {"start": "11-11", "end": "12-10", "color_start": "11-01", "kind": "momiji", "source": "https://koyo.walkerplus.com/detail/ar0729e154705/data.html", "note": "Walkerplus 奈良県立竜田公園: 11月中旬～12月上旬; Weathernews giống."},  # NAR-04
    "Hase-dera": {"start": "10-21", "end": "12-10", "color_start": "10-21", "kind": "momiji", "source": "https://koyo.walkerplus.com/detail/ar0729e13081/data.html", "note": "Walkerplus: 10月下旬～12月上旬; Weathernews ghi 11月中旬～12月上旬."},  # NAR-05
    "Yoshimizu Shrine": {"start": "10-11", "end": "11-30", "color_start": "10-11", "kind": "momiji", "source": "https://koyo.walkerplus.com/detail/ar0729e154808/data.html", "note": "Không có trang riêng; dùng số liệu 吉野山(中千本) của Walkerplus: 10月中旬～11月下旬."},  # NAR-06
    "Takagiyama Observatory": {"start": "10-11", "end": "11-30", "color_start": "10-11", "kind": "momiji", "source": "https://koyo.walkerplus.com/detail/ar0729e12748/data.html", "note": "Dùng số liệu 吉野山(上千本) của Walkerplus: 10月中旬～11月下旬; カエデ đổi màu từ 11月上旬."},  # NAR-07
    "Soni Highlands": {"start": "10-01", "end": "11-30", "color_start": "09-11", "kind": "susuki", "source": "https://yamatoji.nara-kankou.or.jp/023flower_spot/sonikogen/0000000001/", "note": "Du lịch Nara (chính thức): ススキ 10月上旬～11月下旬; trổ bông từ giữa tháng 9, vàng óng cuối tháng 11."},  # NAR-08
    "Mt. Kasuga Primeval Forest": {"start": "10-21", "end": "12-10", "color_start": "10-21", "kind": "momiji", "source": "https://koyo.walkerplus.com/detail/ar0729e12962/data.html", "note": "Không có trang riêng; dùng số liệu 奈良公園 (bao gồm 春日山原始林) của Walkerplus. Weathernews: 11月中旬～12月上旬."},  # NAR-09
    "Wakakusayama Hill": {"start": "10-21", "end": "12-10", "color_start": "10-21", "kind": "momiji", "source": "https://koyo.walkerplus.com/detail/ar0729e12962/data.html", "note": "Không có trang riêng; dùng số liệu 奈良公園 của Walkerplus: 10月下旬～12月上旬; Weathernews 11月中旬～12月上旬."},  # NAR-10
    "Nara Park": {"start": "10-21", "end": "12-10", "color_start": "10-21", "kind": "momiji", "source": "https://koyo.walkerplus.com/detail/ar0729e12962/data.html", "note": "Walkerplus: 10月下旬～12月上旬 (lá đỏ, ginkgo, lá anh đào); Weathernews ghi 11月中旬～12月上旬."},  # NAR-13
    "Minoh Falls": {"start": "11-11", "end": "12-10", "color_start": "11-01", "kind": "momiji", "source": "https://koyo.walkerplus.com/detail/ar0727e13007/data.html", "note": "Walkerplus 箕面公園: 11月中旬～12月上旬; 色付き始め 11月上旬; Weathernews giống."},  # OSA-18
    "Osaka Castle": {"start": "11-01", "end": "12-10", "color_start": "11-01", "kind": "momiji", "source": "https://koyo.walkerplus.com/detail/ar0727e154680/data.html", "note": "Walkerplus: 11月上旬～12月上旬 (ginkgo, lá đỏ, zelkova); Weathernews ghi 11月中旬～12月上旬."},  # OSA-21
  },
  "kyoto": {
    "Tenryu-ji": {"start": "11-11", "end": "12-10", "color_start": "11-11", "kind": "momiji", "source": "https://koyo.walkerplus.com/detail/ar0726e154674/data.html", "note": "Walkerplus: 11月中旬～12月上旬; Weathernews ghi 11月下旬."},  # KYO-02
    "Arashiyama Yusai-Tei Gallery": {"start": "11-11", "end": "12-10", "color_start": "11-11", "kind": "momiji", "source": "https://koyo.walkerplus.com/detail/ar0726e520595/data.html", "note": "Walkerplus: 11月中旬～12月上旬."},  # KYO-03
    "Hakuryū-en Garden": {"start": "11-11", "end": "11-30", "color_start": "11-11", "kind": "momiji", "source": "https://koyo.walkerplus.com/detail/ar0726e392492/", "note": "Walkerplus: 見頃 11月中旬～下旬; mở cửa mùa thu 2026: 10/10–6/12, phải đặt trước."},  # KYO-04
    "Enryaku-ji Temple": {"start": "10-21", "end": "11-20", "color_start": "10-11", "kind": "momiji", "source": "https://koyo.walkerplus.com/detail/ar0725e13056/data.html", "note": "Walkerplus 比叡山: 10月下旬～11月中旬; Weathernews 比叡山延暦寺 giống."},  # KYO-06
    "Kinone-michi": {"start": "11-11", "end": "11-30", "color_start": "11-01", "kind": "momiji", "source": "https://koyo.walkerplus.com/detail/ar0726e13174/data.html", "note": "Không có số liệu riêng; dùng 鞍馬寺 của Walkerplus: 11月中旬～11月下旬."},  # KYO-07
    "Kuramadera Temple": {"start": "11-11", "end": "11-30", "color_start": "11-01", "kind": "momiji", "source": "https://koyo.walkerplus.com/detail/ar0726e13174/data.html", "note": "Walkerplus: 11月中旬～11月下旬; 色付き始め 11月上旬; Weathernews giống."},  # KYO-08
    "Togetsukyō Bridge": {"start": "11-21", "end": "12-10", "color_start": "11-11", "kind": "momiji", "source": "https://koyo.walkerplus.com/detail/ar0726e13147/data.html", "note": "Không có trang riêng; dùng 嵐山 của Walkerplus (có nhắc 渡月橋): 11月下旬～12月上旬."},  # KYO-09
    "Tōfuku-ji Temple": {"start": "11-21", "end": "12-10", "color_start": "11-11", "kind": "momiji", "source": "https://koyo.walkerplus.com/detail/ar0726e13141/data.html", "note": "Walkerplus: 11月下旬～12月上旬; Weathernews ghi 11月中旬～12月上旬."},  # KYO-10
    "Arashiyama": {"start": "11-21", "end": "12-10", "color_start": "11-11", "kind": "momiji", "source": "https://koyo.walkerplus.com/detail/ar0726e13147/data.html", "note": "Walkerplus: 11月下旬～12月上旬; 色付き始め 11月中旬; Weathernews giống."},  # KYO-15
    "Byōdo-in Temple": {"start": "11-11", "end": "12-10", "color_start": "11-01", "kind": "momiji", "source": "https://koyo.walkerplus.com/detail/ar0726e207747/data.html", "note": "Walkerplus: 11月中旬～12月上旬; Weathernews ghi 11月下旬."},  # KYO-16
    "Arashiyama Monkey Park Iwatayama": {"start": "11-21", "end": "12-10", "color_start": "11-11", "kind": "momiji", "source": "https://koyo.walkerplus.com/detail/ar0726e13147/data.html", "note": "Không có số liệu riêng; dùng tạm 嵐山 của Walkerplus: 11月下旬～12月上旬 (theo khu vực)."},  # KYO-19
    "Kiyomizu-dera": {"start": "11-21", "end": "12-10", "color_start": "11-21", "kind": "momiji", "source": "https://koyo.walkerplus.com/detail/ar0726e13139/data.html", "note": "Walkerplus 東山(清水寺): 11月下旬～12月上旬; Weathernews giống."},  # KYO-22
    "Higashiyama Ward": {"start": "11-11", "end": "12-10", "color_start": "11-11", "kind": "momiji", "source": "https://koyo.walkerplus.com/detail/ar0726e13211/data.html", "note": "Dùng 東山(高台寺) của Walkerplus: 11月中旬～12月上旬; Weathernews giống."},  # KYO-34
    "Kitano Tenman-gu": {"start": "11-11", "end": "12-10", "color_start": "11-11", "kind": "momiji", "source": "https://weathernews.jp/koyo/spot/26132/", "note": "Weathernews / tenki.jp: 11月中旬～12月上旬; Walkerplus: もみじ苑 mở 2026: 31/10–6/12."},  # KYO-37
    "Nijō Castle": {"start": "11-11", "end": "12-10", "color_start": "11-11", "kind": "momiji", "source": "https://koyo.walkerplus.com/detail/ar0726e369200/data.html", "note": "Walkerplus 元離宮二条城: 11月中旬～12月上旬 (lá đỏ + ginkgo); Weathernews giống."},  # KYO-43
    "Shōseien Garden": {"start": "10-21", "end": "12-10", "color_start": "10-11", "kind": "momiji", "source": "https://koyo.walkerplus.com/detail/ar0726e393292/data.html", "note": "Walkerplus: 10月下旬～12月上旬; Weathernews ghi 11月中旬～11月下旬."},  # KYO-44
    "To-ji Temple": {"start": "11-11", "end": "12-10", "color_start": "11-01", "kind": "momiji", "source": "https://koyo.walkerplus.com/detail/ar0726e123782/data.html", "note": "Walkerplus: 11月中旬～12月上旬; Weathernews ghi 11月下旬～12月上旬."},  # KYO-49
    "Kifune Shrine": {"start": "11-11", "end": "11-30", "color_start": "11-01", "kind": "momiji", "source": "https://koyo.walkerplus.com/detail/ar0726e13175/data.html", "note": "Walkerplus 洛北(貴船神社): 11月中旬～11月下旬; Weathernews ghi 11月上旬～11月下旬."},  # KYO-51
  },
  "fukui-ishikawa-kanazawa": {
    "Mantokuji Temple": {"start": "11-11", "end": "11-30", "color_start": "11-01", "kind": "momiji", "source": "https://koyo.walkerplus.com/list/ar0518/", "note": "Walkerplus: 色付き始め 11月上旬, 見頃 11月中旬〜下旬; tenki.jp giống."},  # FUK-02
    "Nishiyama Park": {"start": "10-21", "end": "11-30", "color_start": None, "kind": "momiji", "source": "https://koyo.walkerplus.com/list/ar0518/", "note": "Walkerplus: 見頃 10月下旬〜11月下旬; tenki.jp ghi 11月上旬〜下旬."},  # FUK-03
    "Ichijōdani Asakura Clan Ruins": {"start": "11-01", "end": "11-30", "color_start": "11-01", "kind": "momiji", "source": "https://koyo.walkerplus.com/list/ar0518/", "note": "Walkerplus: 色付き始め 11月上旬, 見頃 11月上旬〜11月下旬."},  # FUK-05
    "Kazura Bridge": {"start": "10-21", "end": "11-10", "color_start": None, "kind": "momiji", "source": "https://www.fuku-e.com/spot/detail_1490.html?id=490", "note": "fuku-e.com: 紅葉 10月下旬〜11月上旬頃; cầu đóng mùa đông 12月〜3月頃."},  # FUK-06
    "Yōkōkan Garden": {"start": "11-11", "end": "11-30", "color_start": "11-01", "kind": "momiji", "source": "https://koyo.walkerplus.com/list/ar0518/", "note": "Walkerplus: 見頃 11月中旬〜下旬, 色付き 11月上旬; tenki.jp ghi 11月上旬〜12月上旬."},  # FUK-07
    "Echizen Ono Castle": {"start": "11-01", "end": "11-30", "color_start": None, "kind": "unkai", "source": "https://www.onocastle.net/skycastle/", "note": "Trang chính thức: biển mây 10月〜4月末, nhiều nhất khoảng tháng 11; từ rạng sáng đến ~9 giờ."},  # FUK-09
    "Lake Kuzuryu": {"start": "10-11", "end": "11-10", "color_start": "10-11", "kind": "momiji", "source": "https://koyo.walkerplus.com/list/ar0518/", "note": "Walkerplus: 見頃 10月中旬〜11月上旬; tenki.jp ghi 10月下旬〜11月中旬."},  # FUK-10
    "Daihonzan Eiheiji": {"start": "11-01", "end": "11-20", "color_start": "10-21", "kind": "momiji", "source": "https://koyo.walkerplus.com/list/ar0518/", "note": "Walkerplus: 見頃 11月上旬〜中旬, 色付き 10月下旬; tenki.jp ghi 10月下旬〜11月上旬."},  # FUK-11
    "Kakusenkei Gorges": {"start": "11-11", "end": "11-30", "color_start": "11-01", "kind": "momiji", "source": "https://koyo.walkerplus.com/list/ar0517/2.html", "note": "Walkerplus: 色付き始め 11月上旬, 見頃 11月中旬〜下旬; tenki.jp ghi 11月中旬〜12月上旬."},  # ISH-09
    "Natadera Temple": {"start": "11-01", "end": "11-30", "color_start": "10-21", "kind": "momiji", "source": "https://koyo.walkerplus.com/list/ar0517/", "note": "Walkerplus: 見頃 11月上旬〜下旬, 色付き 10月下旬; Weathernews ghi 11月中旬〜下旬."},  # ISH-10
    "Hakusan Shirakawago White Rd": {"start": "10-21", "end": "11-10", "color_start": "10-21", "kind": "momiji", "source": "https://koyo.walkerplus.com/detail/ar0517e12765/data.html", "note": "Walkerplus (ふくべの大滝): 見頃 10月下旬〜11月上旬; tenki.jp: 10月上旬〜下旬. Đường mở 2026: 12/6–10/11 (tenki.jp) — đóng sau 10/11."},  # ISH-13
    "Samurai Residence Kurando Terashima's House": {"start": "11-11", "end": "11-30", "color_start": "11-01", "kind": "momiji", "source": "https://koyo.walkerplus.com/list/ar0517/", "note": "Walkerplus (ドウダンツツジ): 色付き始め 11月上旬, 見頃 11月中旬〜11月下旬."},  # KNZ-12
    "Utatsuyama Park": {"start": "11-11", "end": "11-30", "color_start": None, "kind": "momiji", "source": "https://www.kanazawa-kankoukyoukai.or.jp/article/detail_152.html", "note": "Hiệp hội du lịch Kanazawa: 11月中旬〜下旬 (chung cho bài viết); Jorudan ghi 11月下旬."},  # KNZ-13
    "American Maple Street": {"start": "10-11", "end": "11-20", "color_start": "10-11", "kind": "momiji", "source": "https://koyo.walkerplus.com/list/ar0517/", "note": "Walkerplus: 見頃 10月中旬〜11月中旬; Hiệp hội du lịch Kanazawa ghi 11月上旬."},  # KNZ-15
    "Oyama Shrine Garden": {"start": "11-11", "end": "11-30", "color_start": None, "kind": "momiji", "source": "https://www.kanazawa-kankoukyoukai.or.jp/article/detail_152.html", "note": "Hiệp hội du lịch Kanazawa: '11月半ばには紅葉が美しく色づきます' (chung 11月中旬〜下旬)."},  # KNZ-16
    "Gyokusen-inmaru Garden": {"start": "11-11", "end": "11-30", "color_start": "11-11", "kind": "momiji", "source": "https://koyo.walkerplus.com/list/ar0517/", "note": "Walkerplus: 色付き始め 11月中旬, 見頃 11月中旬〜11月下旬."},  # KNZ-17
    "Kenroku-en": {"start": "11-01", "end": "11-30", "color_start": "11-01", "kind": "momiji", "source": "https://koyo.walkerplus.com/list/ar0517/", "note": "Walkerplus: 見頃 11月上旬〜下旬 (Weathernews, tenki giống). 雪吊り (dây chống tuyết) dựng từ 1/11, bắt đầu ở 唐崎松."},  # KNZ-18
    "Kanazawa Castle Park": {"start": "11-11", "end": "11-30", "color_start": None, "kind": "momiji", "source": "https://www.kanazawa-kankoukyoukai.or.jp/article/detail_152.html", "note": "Chỉ có ghi chú chung của hiệp hội du lịch Kanazawa: 11月中旬〜下旬; không có trang riêng."},  # KNZ-20
  },
}
