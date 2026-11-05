"""Đơn giá mô hình (budgetRates) + facts cho slide — dùng bởi build_budget_data.py.

Nguyên tắc:
- Giá lấy TỪ bằng chứng (items[...]) bằng code, không gõ lại số. Mỗi đơn giá ghi
  `inputs` (id bằng chứng) + `method` (công thức). Khi bằng chứng đổi → build lại.
- low / typ / high cùng đơn vị (`unit`). Không có dữ liệu → không tạo đơn giá
  (model sẽ báo "chưa có" thay vì tự điền).
- Trạng thái của đơn giá = trạng thái yếu nhất của các input; đơn giá có phép tính
  gộp nhiều input → DERIVED_ESTIMATE; giá trị không có nguồn → ASSUMPTION (ghi rõ).
"""

RANK = ["OFFICIAL_VERIFIED", "LIVE_QUOTE", "THIRD_PARTY_VERIFIED", "DERIVED_ESTIMATE", "HISTORICAL", "ASSUMPTION", "UNVERIFIED", "UNAVAILABLE"]
FACT = {"OFFICIAL_VERIFIED", "LIVE_QUOTE", "THIRD_PARTY_VERIFIED"}


def worst(*sts):
    sts = [s for s in sts if s]
    return max(sts, key=RANK.index) if sts else "UNVERIFIED"


def mk(rid, label, currency, unit, low, typ, high, status, method="", inputs=(), source_ids=(), **kw):
    r = dict(id=rid, label=label, currency=currency, unit=unit, low=low, typ=typ, high=high, status=status,
             method=method, inputs=list(inputs), source_ids=list(source_ids))
    r.update(kw)
    return r


EXTRA_SOURCES = []
EXTRA_ITEMS = []

# điểm công cộng không bán vé (khu phố, công viên mở) — giá 0 là GIẢ ĐỊNH, không phải nguồn
FREE_PUBLIC = {
    "KYO-18": "Arashiyama Bamboo Forest — lối đi công cộng",
    "KYO-34": "Higashiyama Ward — đi dạo phố cổ (Sannenzaka, Ninenzaka, Ishibe-koji)",
    "OSA-18": "Minoh Falls — đường mòn công viên Minoh",
    "OSA-19": "Dotonbori — phố ăn uống",
    "OSA-16": "Shinsekai — khu phố",
    "KNZ-11": "Higashi Chaya District — phố trà cổ",
    "KNZ-15": "American Maple Street — hàng cây phong",
    "KNZ-13": "Utatsuyama Park — công viên",
    "KNZ-17": "Gyokusen-inmaru Garden — vườn trong công viên lâu đài",
    "FUK-03": "Nishiyama Park — công viên",
    "ISH-09": "Kakusenkei Gorges — đường dạo bộ ven suối",
}
# địa điểm nguồn bên thứ ba ghi miễn phí (research daily.json: price null nhưng notes ghi free)
FREE_SOURCED = {"KYO-42": "ATT-KYO-42", "NAR-13": None}

# giá trị chọn làm "typ" cho vé có nhiều mức (đầu tháng 11)
ATT_TYP = {
    "KYO-10": ("min", "Đầu tháng 11 (trước 14/11) giá Tsutenkyo 600; từ 14/11–6/12 là 1.000"),
    "KYO-02": ("mid", "500 chỉ vườn; 1.300 vườn + điện"),
    "KYO-43": ("min", "1.300 vé vào; Honmaru +1.000 phải đặt trước"),
    "NAR-11": ("min", "800 Đại Phật điện; 1.200 vé kết hợp bảo tàng"),
    "OSA-23": ("mid", "giá theo ngày 2.700–3.500"),
}


def att_rates(items):
    out = {}
    for iid, it in items.items():
        if it.get("phase") != "attraction" or not iid.startswith("ATT-"):
            continue
        loc = it.get("location_id") or iid[4:]
        if iid.endswith("-HONBO"):
            continue
        lo, hi = it.get("original_price_min"), it.get("original_price_max")
        if lo is None:
            continue
        if it["verification_status"] in ("UNVERIFIED", "UNAVAILABLE"):
            continue
        hi = hi if hi is not None else lo
        mode, note = ATT_TYP.get(loc, ("min", ""))
        typ = lo if mode == "min" else round((lo + hi) / 2)
        out[f"ATT:{loc}"] = mk(f"ATT:{loc}", it["item_name"], "JPY", "per_person", lo, typ, hi, it["verification_status"],
                               "vé người lớn theo nguồn" + (f"; {note}" if note else ""), [iid], [it.get("source_id")] if it.get("source_id") else [],
                               requirement=it.get("requirement") or "recommended", special=note or None)
    for loc, label in FREE_PUBLIC.items():
        out[f"ATT:{loc}"] = mk(f"ATT:{loc}", label, "JPY", "per_person", 0, 0, 0, "ASSUMPTION",
                               "không bán vé vào cửa (khu phố / công viên công cộng) — miễn phí là giả định, chưa có nguồn xác nhận",
                               requirement="recommended", notes="miễn phí (giả định)")
    for loc, iid in FREE_SOURCED.items():
        it = items.get(iid) if iid else None
        out[f"ATT:{loc}"] = mk(f"ATT:{loc}", (it or {}).get("item_name") or {"NAR-13": "Nara Park"}.get(loc, loc), "JPY", "per_person", 0, 0, 0,
                               "THIRD_PARTY_VERIFIED" if it else "ASSUMPTION",
                               "miễn phí vào cửa theo nguồn bên thứ ba" if it else "công viên mở, không bán vé — miễn phí là giả định",
                               [iid] if it else [], [it["source_id"]] if it and it.get("source_id") else [], notes="miễn phí", requirement="recommended")
    return out


SIGHTS = {
    # ưu tiên: điểm đẹp đúng dịp / mới chớm lá thu đầu tháng 11 → biểu tượng → bảo tàng
    "Kyoto": ["KYO-02", "KYO-18", "KYO-22", "KYO-34", "KYO-42", "KYO-06", "KYO-37", "KYO-08", "KYO-44", "KYO-43", "KYO-40", "KYO-10", "KYO-16", "KYO-14", "KYO-26"],
    "Osaka": ["OSA-21", "OSA-19", "OSA-18", "OSA-16", "OSA-12", "OSA-23", "OSA-11", "OSA-20", "OSA-15"],
    "Nara": ["NAR-13", "NAR-11", "NAR-05"],
    "Kanazawa": ["KNZ-18", "KNZ-20", "KNZ-11", "KNZ-15", "KNZ-12", "KNZ-13", "KNZ-17"],
    "Fukui": ["FUK-11", "FUK-12", "FUK-05", "FUK-03", "FUK-07"],
    "Kaga": ["ISH-10", "ISH-09"],
}


def daily_rates(items, raw):
    out = {}
    d = raw.get("daily", {})
    for t in d.get("food_tiers", []):
        lo, typ, hi = t["jpy_per_person_day"]
        ins = [i for i in t.get("inputs", []) if i in items]
        st = "DERIVED_ESTIMATE"
        label = {"economy": "Ăn uống · Tiết kiệm", "balanced": "Ăn uống · Cân bằng", "comfortable": "Ăn uống · Thoải mái"}[t["tier"]]
        out[f"FOOD:{t['tier']}"] = mk(f"FOOD:{t['tier']}", label, "JPY", "per_person_day", lo, typ, hi, st, t["formula"], ins, requirement="mandatory")

    fx = {e["pair"]: e for e in d.get("exchange_rates", [])}
    usd = fx.get("USD/VND", {}).get("rate_sell")
    U = lambda v: None if v is None or usd is None else round(v * usd, -3)

    def g(i, k="original_price_min"):
        return (items.get(i) or {}).get(k)

    # eSIM — mỗi người (mỗi máy)
    momo_lo, momo_hi = g("CONN-ESIM-MOMO"), g("CONN-ESIM-MOMO", "original_price_max")
    air7, air10 = g("CONN-ESIM-AIRALO"), g("CONN-ESIM-AIRALO", "original_price_max")
    ubigi = g("CONN-ESIM-UBIGI")
    if momo_lo and air7:
        out["ESIM:7d"] = mk("ESIM:7d", "eSIM Nhật ≤ 7 ngày (mỗi máy)", "VND", "per_person_trip", momo_lo, U(ubigi), U(air7), "DERIVED_ESTIMATE",
                            f"thấp = MoMo 10GB/10 ngày {momo_lo:,}đ (khuyến mãi); giữa = Ubigi 10GB/30 ngày US${ubigi}; cao = Airalo không giới hạn 7 ngày US${air7}; USD × {usd:,.0f} (Vietcombank bán ra)",
                            ["CONN-ESIM-MOMO", "CONN-ESIM-UBIGI", "CONN-ESIM-AIRALO"], requirement="recommended", days_max=7)
        out["ESIM:10d"] = mk("ESIM:10d", "eSIM Nhật ≤ 10 ngày (mỗi máy)", "VND", "per_person_trip", momo_lo, momo_hi, U(air10), "DERIVED_ESTIMATE",
                             f"thấp = MoMo 10GB/10 ngày; giữa = MoMo không giới hạn 10 ngày {momo_hi:,}đ; cao = Airalo không giới hạn 10 ngày US${air10}",
                             ["CONN-ESIM-MOMO", "CONN-ESIM-AIRALO"], requirement="recommended", days_max=10)
    # bảo hiểm du lịch
    ir = items.get("INS-RANGE")
    bl_hi = g("INS-BAOLONG", "original_price_max")
    if ir:
        out["INS:10d"] = mk("INS:10d", "Bảo hiểm du lịch quốc tế ≤ 10 ngày (vùng Toàn cầu)", "VND", "per_person_trip", ir["original_price_min"],
                            round((ir["original_price_min"] + ir["original_price_max"]) / 2, -3), ir["original_price_max"], "DERIVED_ESTIMATE",
                            "khoảng tổng hợp từ biểu phí PJICO / Bảo Long (Nhật thuộc vùng 'Toàn cầu'); giữa = trung điểm. Biểu phí cũ → cần báo giá lại khi mua",
                            ["INS-RANGE", "INS-PJICO", "INS-BAOLONG"], requirement="recommended", days_max=10)
    # phí thẻ ngoại tệ
    if "MONEY-CARD-TCB" in items:
        out["FX:card_fee_pct"] = mk("FX:card_fee_pct", "Phí giao dịch ngoại tệ thẻ (trên phần chi bằng thẻ)", "VND", "percent", 1.0, 2.95, 3.49, "DERIVED_ESTIMATE",
                                    "thấp 1% (VPBank) · giữa 2,95% · cao 3,49% (Techcombank Visa); Vietcombank chưa lấy được biểu phí",
                                    ["MONEY-CARD-VPB", "MONEY-CARD-TCB", "MONEY-CARD-VCB"], requirement="recommended")
    # lặt vặt / ngày
    if "MISC-COINLOCKER" in items and "MISC-LAUNDRY" in items:
        lk_lo, lk_hi = g("MISC-COINLOCKER"), g("MISC-COINLOCKER", "original_price_max")
        la_lo, la_hi = g("MISC-LAUNDRY"), g("MISC-LAUNDRY", "original_price_max")
        lo = round(lk_lo / 3 + la_lo / 4 + 100, -1)
        typ = round(((lk_lo + lk_hi) / 2) / 3 + ((la_lo + la_hi) / 2) / 4 + 250, -1)
        hi = round(lk_hi / 2 + la_hi / 3 + 400, -1)
        out["MISC:daily"] = mk("MISC:daily", "Lặt vặt: locker, giặt sấy, đồ dùng nhỏ", "JPY", "per_person_day", lo, typ, hi, "DERIVED_ESTIMATE",
                               f"locker {lk_lo}–{lk_hi}¥ mỗi 2–3 ngày + giặt sấy {la_lo}–{la_hi}¥ mỗi 3–4 ngày + đồ dùng nhỏ 100–400¥/ngày (phần đồ dùng là GIẢ ĐỊNH)",
                               ["MISC-COINLOCKER", "MISC-LAUNDRY"], requirement="recommended")
    out["LAYOVER:meal"] = mk("LAYOVER:meal", "Ăn uống khi quá cảnh (mỗi lần)", "VND", "per_person_layover", 100000, 200000, 350000, "ASSUMPTION",
                             "giả định 1 bữa nhẹ + nước tại sân bay quá cảnh; chưa có nguồn giá", requirement="conditional")
    out.update(att_rates(items))
    return out


def build_rates(items, raw):
    rates = {}
    rates.update(daily_rates(items, raw))
    if "flights" in raw:
        rates.update(flight_rates(items, raw))
    if "accommodation" in raw:
        rates.update(acc_rates(items, raw))
        rates.update(acc_window_rates(items, raw))
    if "transport" in raw:
        rates.update(transport_rates(items, raw))
    if "visa" in raw:
        rates.update(visa_rates(items, raw))
    return rates


# --- các phần dưới được bổ sung khi có kết quả nghiên cứu tương ứng ---
def flight_rates(items, raw):
    """Vé máy bay mỗi người, khứ hồi / multi-city, GỒM 1 kiện ký gửi mỗi chiều.
    Đầu tháng 11/2027 chưa mở bán (FLT-SGN-KIX-RT-2027-11-03-UNAVAILABLE) → ước tính từ báo giá
    thực cùng mùa (25/11–02/12/2026, đặt trước ~3 tuần) + báo giá đặt sớm (09–10/2027)."""
    out = {}

    def p(i, k="original_price_min"):
        v = items[i].get(k)
        return v if v is not None else items[i]["original_price_min"]

    bag = 2 * p("BAG-VJ-JP-20KG-PREBOOK-24H")  # 20kg × 2 chặng, mua trong 24h sau đặt
    BAG_IDS = ["BAG-VJ-JP-20KG-PREBOOK-24H"]

    def fl(rid, label, sub, lo, typ, hi, ids, method, minutes, **kw):
        out[rid] = mk(rid, label, "VND", "per_person_roundtrip", round(lo, -3), round(typ, -3), round(hi, -3), "DERIVED_ESTIMATE", method, ids,
                      requirement="mandatory", sub=sub, minutes=minutes, checked_bag_included=True, **kw)

    fl("FLT:KIX-KIX:direct", "SGN ⇄ KIX bay thẳng", "Vietjet / Vietnam Airlines · ~5–6 h mỗi chiều",
       p("FLT-SGN-KIX-VN-RT-2027-09-08"), p("FLT-SGN-KIX-VJ-RT-DLX-2026-11-25"), p("FLT-SGN-KIX-VN-RT-2026-11-25"),
       ["FLT-SGN-KIX-VN-RT-2027-09-08", "FLT-SGN-KIX-VJ-RT-DLX-2026-11-25", "FLT-SGN-KIX-VJ-RT-ECO-2026-11-25", "FLT-SGN-KIX-VN-RT-2027-10-20", "FLT-SGN-KIX-VN-RT-2026-11-25"] + BAG_IDS,
       f"thấp = Vietnam Airlines đặt sớm ~10 tháng (09/2027); giữa = Vietjet Deluxe (20kg, đổi vé miễn phí) 25/11–02/12/2026 — ≈ Vietjet Eco {p('FLT-SGN-KIX-VJ-RT-ECO-2026-11-25'):,.0f} + 2 kiện 20kg ({bag:,}); "
       f"cao = Vietnam Airlines đặt trước 3 tuần. Đối chiếu: VN 10/2027 đặt sớm {p('FLT-SGN-KIX-VN-RT-2027-10-20'):,.0f}. Đã gồm thuế/phí sân bay (gồm thuế xuất cảnh Nhật)",
       (5 * 60 + 10) + 6 * 60, bag_value=bag, flight_window="ước tính cho đầu tháng 11; chưa mở bán")
    tr = ["FLT-SGN-KIX-HO-RT-2026-11-25", "FLT-SGN-KIX-CZ-RT-2026-12-02", "FLT-SGN-KIX-ZH-RT-2026-11-25", "FLT-SGN-KIX-CX-RT-2026-11-25"]
    vals = sorted(p(i) for i in tr)
    fl("FLT:KIX-KIX:transit", "SGN ⇄ KIX quá cảnh 1 điểm", "Juneyao (PVG) · China Southern (CAN) · Shenzhen (SZX) · Cathay (HKG) · 17–30 h hai chiều",
       vals[0], (vals[1] + vals[2]) / 2, p("FLT-SGN-KIX-CX-RT-2026-11-25", "original_price_max"), tr,
       "thấp = Juneyao qua PVG (2×23kg, chờ 12 h 20); giữa = trung vị 4 báo giá; cao = Cathay qua HKG (1×23kg, chờ 1–2 h). Báo giá 25/11–09/12/2026",
       (9 * 60 + 45) + (11 * 60 + 20), transit=True)
    oj_lo, oj_hi = p("FLT-OJ-SGN-HND-KIX-SGN-VJ"), p("FLT-OJ-SGN-HND-KIX-SGN-VJ", "original_price_max")
    kix_ratio = p("FLT-SGN-KIX-VN-RT-2026-11-25") / p("FLT-SGN-KIX-VJ-RT-DLX-2026-11-25")
    dlx_prem = p("FLT-SGN-KIX-VJ-RT-DLX-2026-11-25") - p("FLT-SGN-KIX-VJ-RT-ECO-2026-11-25")
    fl("FLT:HND-KIX:direct", "SGN → HND · KIX → SGN (multi-city) bay thẳng", "Vietjet VJ820 đến HND 01:00 · VJ829 KIX 09:30",
       oj_lo + bag, oj_lo + dlx_prem, (oj_lo + dlx_prem) * kix_ratio, ["FLT-OJ-SGN-HND-KIX-SGN-VJ", "FLT-SGN-KIX-VJ-RT-DLX-2026-11-25", "FLT-SGN-KIX-VJ-RT-ECO-2026-11-25", "FLT-SGN-KIX-VN-RT-2026-11-25"] + BAG_IDS,
       f"tổng 2 vé một chiều Vietjet Eco {oj_lo:,.0f} (chưa có giá vé multi-city thật); thấp = + 2 kiện 20kg; giữa = + chênh lệch Deluxe như chặng KIX ({dlx_prem:,.0f}); cao = giữa × tỷ lệ VN/Vietjet chặng KIX ({kix_ratio:.2f})",
       (5 * 60 + 40) + 6 * 60, bag_value=bag,
       extra_night="đến HND 01:00 — tính 0đ (chờ ở sân bay Haneda mở 24h tới tàu sớm); thuê khách sạn sân bay thì cộng thêm 1 đêm")
    # tham khảo (không dùng trong tuyến): sân bay khác
    fl("FLT:HND-HND:direct", "SGN ⇄ HND bay thẳng (tham khảo)", "Vietjet · ANA · JAL", p("FLT-SGN-HND-VJ-RT-ECO-2026-11-25") + bag, p("FLT-SGN-HND-VJ-RT-DLX-2026-11-25"), p("FLT-SGN-HND-JL-RT-2026-11-25", "original_price_max"),
       ["FLT-SGN-HND-VJ-RT-ECO-2026-11-25", "FLT-SGN-HND-VJ-RT-DLX-2026-11-25", "FLT-SGN-HND-JL-RT-2026-11-25"] + BAG_IDS, "thấp = Vietjet Eco + 2 kiện; giữa = Vietjet Deluxe; cao = JAL. 25/11–02/12/2026", 700, bag_value=bag, reference_only=True)
    fl("FLT:NRT-NRT:direct", "SGN ⇄ NRT bay thẳng (tham khảo)", "Vietjet · Vietnam Airlines · JAL", p("FLT-SGN-NRT-VJ-RT-ECO-2026-11-25") + bag, p("FLT-SGN-NRT-VJ-RT-ECO-2026-11-25", "original_price_max") + bag, p("FLT-SGN-NRT-JL-RT-2026-11-25", "original_price_max"),
       ["FLT-SGN-NRT-VJ-RT-ECO-2026-11-25", "FLT-SGN-NRT-JL-RT-2026-11-25"] + BAG_IDS, "Vietjet Eco + 2 kiện (giá đổi trong 19 phút); cao = JAL. 25/11–02/12/2026", 720, bag_value=bag, reference_only=True)
    fl("FLT:NGO-NGO:transit", "SGN ⇄ NGO quá cảnh (tham khảo)", "China Eastern (PVG) · China Airlines (TPE); bay thẳng VN ~22 triệu", p("FLT-SGN-NGO-MU-RT-2026-11-25"),
       (p("FLT-SGN-NGO-MU-RT-2026-11-25") + p("FLT-SGN-NGO-CI-RT-2026-11-25")) / 2, p("FLT-SGN-NGO-CI-RT-2026-11-25"), ["FLT-SGN-NGO-MU-RT-2026-11-25", "FLT-SGN-NGO-CI-RT-2026-11-25", "FLT-SGN-NGO-VN-RT-2026-11-25"],
       "2 báo giá quá cảnh 25/11–02/12/2026", 1200, transit=True, reference_only=True)
    fl("FLT:KMQ-KMQ:transit", "SGN ⇄ Komatsu (KMQ) quá cảnh (tham khảo)", "EVA qua TPE · chờ 10–24 h · không có bay thẳng", p("FLT-SGN-KMQ-BR-RT-2026-11-25"), p("FLT-SGN-KMQ-BR-RT-2026-11-25"),
       p("FLT-SGN-KMQ-BR-RT-2026-11-25", "original_price_max"), ["FLT-SGN-KMQ-BR-RT-2026-11-25"], "Google Flights, 25/11–02/12/2026", 2000, transit=True, reference_only=True)
    bk = items["BAG-VJ-JP-20KG-PREBOOK-24H"]
    out["BAG:vj20"] = mk("BAG:vj20", "Hành lý ký gửi Vietjet 20kg (mỗi chặng, mua trong 24h)", "VND", "per_person_sector", bk["original_price_min"], bk["original_price_min"], p("BAG-VJ-JP-AIRPORT-20KG"),
                         bk["verification_status"], "680.000 nếu mua trong 24h sau đặt; 820.000 sau đó; 1.360.000 tại sân bay", ["BAG-VJ-JP-20KG-PREBOOK-24H", "BAG-VJ-JP-20KG-PREBOOK-LATER", "BAG-VJ-JP-AIRPORT-20KG"], requirement="conditional")
    return out


IN_WINDOW = ("2026-11-10", "2027-11-04", "2027-11-06")   # ngày nằm trong cửa sổ đầu tháng 11
AUTUMN = IN_WINDOW + ("2026-11-24",)                      # thêm cuối tháng 11 khi mẫu quá ít


def _q(a, p):
    return a[min(len(a) - 1, int(p * (len(a) - 1) + 0.5))]


WINDOW_LABEL = {"late_oct": "cuối 10 – đầu 11/2027", "mid_nov": "giữa 11/2027"}
# Căn hộ nguyên căn: nhiều chủ nhà Booking.com để cùng một giá cho mọi ngày còn xa (giá mặc định) và nguồn
# khác nhau giữa 2 khoảng ngày (cuối 10: nhiều aparthotel Trip.com; giữa 11: gần như chỉ Booking) → gộp 2 khoảng
# ngày thành một phân bố, không suy ra chênh lệch mùa.
POOL_WINDOW_TYPES = ("apartment_multi",)
WINDOW_MIN_N = 5   # tối thiểu 5 báo giá cho một ô (thành phố × loại × số người × khoảng ngày)
CONFIG_KEY = {"single": ("business_hotel", 1), "twin_double": ("business_hotel", 2), "triple": ("business_hotel", 3),
              "apartment_multi": ("apartment_multi", 4)}


def acc_window_rates(items, raw):
    """Đơn giá theo khoảng ngày đi 2027 (research/accommodation_2027.json, trường `window` + `config`).
    id: ACC:<city>:<type>:<occ>@<window>; model.js ưu tiên id có @window, không có thì dùng đơn giá chung.
    Phòng đơn / đôi / 3 người (business hotel hoặc khách sạn tầm trung, phòng tắm riêng) gộp vào business_hotel;
    căn hộ nguyên căn ≥ 2 phòng ngủ cho 4 khách → apartment_multi:4."""
    from collections import defaultdict
    out, pools = {}, defaultdict(list)
    for iid, it in items.items():
        if it.get("phase") != "accommodation" or not it.get("window") or it.get("verification_status") != "LIVE_QUOTE":
            continue
        if it.get("currency") != "JPY" or it.get("price_per_person_night") is None:
            continue
        k = CONFIG_KEY.get(it.get("config"))
        if not k or (it.get("config") == "apartment_multi" and (it.get("bedrooms") or 0) < 2):
            continue
        for w in (WINDOW_LABEL if k[0] in POOL_WINDOW_TYPES else (it["window"],)):
            pools[(it["city"], k[0], k[1], w)].append((it["price_per_person_night"], iid, (it.get("travel_dates") or {}).get("in")))
    LABEL = {"business_hotel": "Business hotel / khách sạn (phòng riêng)", "apartment_multi": "Căn hộ nguyên căn ≥ 2 phòng ngủ"}
    for (city, t, occ, win), lst in sorted(pools.items()):
        a = sorted(lst)
        vals = [x[0] for x in a]
        if len(vals) < WINDOW_MIN_N:
            continue  # quá ít mẫu (ví dụ giữa 11/2027 còn ngoài khung đặt 365 ngày) — model dùng đơn giá chung đầu tháng 11
        if len(vals) >= 4:
            lo, typ, hi, how = _q(vals, .25), _q(vals, .5), _q(vals, .75), "phân vị 25 / 50 / 75"
        else:
            lo, typ, hi, how = vals[0], _q(vals, .5), vals[-1], "nhỏ nhất / trung vị / lớn nhất"
        dates = sorted({x[2] for x in a if x[2]})
        rid = f"ACC:{city}:{t}:{occ}@{win}"
        out[rid] = mk(rid, f"{LABEL[t]} {city} · {occ} người · {WINDOW_LABEL.get(win, win)}", "JPY", "per_person_night", lo, typ, hi, "DERIVED_ESTIMATE",
                      f"{how} của {len(vals)} báo giá thực 1 đêm (Trip.com/Booking.com, giá gồm thuế tiêu thụ như trang hiển thị, chưa gồm thuế lưu trú) — ngày nhận phòng {', '.join(dates)}; đặt trước ~12 tháng"
                      + ("; GỘP cả 2 khoảng ngày (nhiều căn để cùng giá cho mọi ngày xa — chưa đo được chênh lệch mùa)" if t in POOL_WINDOW_TYPES else ""),
                      [x[1] for x in a], requirement="mandatory", sample_size=len(vals), window=win)
    return out


def acc_rates(items, raw):
    from collections import defaultdict
    out = {}
    pools = {"win": defaultdict(list), "aut": defaultdict(list)}
    for iid, it in items.items():
        if it.get("phase") != "accommodation" or it.get("currency") != "JPY" or it.get("verification_status") != "LIVE_QUOTE":
            continue
        v, td = it.get("price_per_person_night"), (it.get("travel_dates") or {}).get("in")
        if v is None or not td:
            continue
        t = it.get("acc_type"); occ = it.get("occupants")
        key = (it["city"], t, "pp" if t in ("hostel_dorm", "capsule") else occ)
        if td in AUTUMN:
            pools["aut"][key].append((v, iid))
        if td in IN_WINDOW:
            pools["win"][key].append((v, iid))
    stats = {}
    for key in set(pools["aut"]) | set(pools["win"]):
        use, scope = (pools["win"][key], "ngày trong cửa sổ đầu tháng 11 (10/11/2026, 4 & 6/11/2027)") if len(pools["win"][key]) >= 3 else (pools["aut"][key], "các ngày mùa thu (gồm 24/11/2026 — cao hơn đầu tháng 11)")
        if not use:
            continue
        a = sorted(use)
        vals = [x[0] for x in a]
        if len(vals) >= 4:
            lo, typ, hi, how = _q(vals, .25), _q(vals, .5), _q(vals, .75), "phân vị 25 / 50 / 75"
        else:
            lo, typ, hi, how = vals[0], _q(vals, .5), vals[-1], "nhỏ nhất / trung vị / lớn nhất"
        stats[key] = dict(lo=lo, typ=typ, hi=hi, n=len(vals), how=how, scope=scope, ids=[x[1] for x in a])
    LABEL = {"hostel_dorm": "Hostel (giường dorm)", "capsule": "Capsule", "guesthouse": "Guesthouse", "business_hotel": "Business hotel", "hotel": "Khách sạn tầm trung",
             "apartment": "Căn hộ", "ryokan": "Ryokan", "homestay": "Homestay"}
    for (city, t, occ), s in sorted(stats.items(), key=lambda x: str(x[0])):
        if occ in (1, 3, 4) and s["n"] < 2 and (city, t, 2) in stats and stats[(city, t, 2)]["n"] >= 2:
            continue  # 1 báo giá lẻ không thay cho phòng đôi đủ mẫu — model tự ghép phòng (đôi + đơn, 2 phòng đôi)
        lo, typ, hi, note = s["lo"], s["typ"], s["hi"], ""
        if occ == 1 and (city, t, 2) in stats:  # 1 người luôn có thể thuê phòng đôi ở một mình
            two = stats[(city, t, 2)]
            c = (2 * two["lo"], 2 * two["typ"], 2 * two["hi"])
            if c[1] < typ:
                lo, typ, hi = min(lo, c[0]), min(typ, c[1]), min(hi, c[2])
                note = "; giới hạn bởi 2 × giá/người phòng đôi (ở một mình phòng đôi)"
        rid = f"ACC:{city}:{t}:{occ}"
        occ_txt = "giá theo giường / người" if occ == "pp" else f"{occ} người / phòng"
        out[rid] = mk(rid, f"{LABEL.get(t, t)} {city} · {occ_txt}", "JPY", "per_person_night", lo, typ, hi, "DERIVED_ESTIMATE",
                      f"{s['how']} của {s['n']} báo giá thực (Trip.com/Booking.com, đã gồm thuế tiêu thụ, chưa gồm thuế lưu trú) — {s['scope']}{note}"
                      + ("; CHỈ 1 báo giá — độ tin cậy thấp" if s["n"] == 1 else ""),
                      s["ids"], requirement="mandatory", sample_size=s["n"])
    # thuế lưu trú
    jmap = {"Kyoto City": "Kyoto", "Osaka Prefecture": "Osaka", "Kanazawa City": "Kanazawa", "Fukui": "Fukui", "Nara": "Nara"}
    for t in raw["accommodation"].get("lodging_taxes", []):
        city = next((c for k, c in jmap.items() if t["jurisdiction"].startswith(k)), None)
        if not city:
            continue
        bands = [dict(min=b["room_price_per_person_night_jpy_min"], max=b["max"], tax=b["tax_jpy_per_person_night"]) for b in t.get("bands", [])]
        out[f"TAX:{city}"] = mk(f"TAX:{city}", f"Thuế lưu trú {t['jurisdiction']}", "JPY", "per_person_night", None, None, None, t["verification_status"],
                                (f"từ {t['effective_from']}: " + " · ".join(f"{b['min']:,}–{(str(format(b['max'], ',')) if b['max'] else '∞')}¥ → {b['tax']}¥" for b in bands)) if bands else t.get("notes", ""),
                                source_ids=[t["source_id"]] if t.get("source_id") else [], bands=bands, requirement="mandatory", notes=t.get("notes"))
    return out


def transport_rates(items, raw):
    out = {}

    def p(i, k="original_price_min"):
        it = items.get(i)
        if not it:
            raise KeyError(i)
        v = it.get(k)
        return v if v is not None else it.get("original_price_min")

    def st(*ids):
        return worst(*[items[i]["verification_status"] for i in ids])

    def leg(rid, label, lo, typ, hi, ids, method, combo=False, **kw):
        status = "DERIVED_ESTIMATE" if combo else st(*ids)
        out[rid] = mk(rid, label, "JPY", "per_person_oneway", lo, typ, hi, status, method, ids, requirement="mandatory", **kw)

    leg("TRN:KIX>Osaka:rail", "KIX ⇄ Osaka (Nankai)", p("TRN-KIX-NAMBA-NANKAI-EXP"), p("TRN-KIX-NAMBA-NANKAI-EXP"), p("TRN-KIX-NAMBA-RAPIT"),
        ["TRN-KIX-NAMBA-NANKAI-EXP", "TRN-KIX-NAMBA-RAPIT"], "thấp/giữa = Nankai Airport Express 970; cao = Rapi:t ghế chỉ định")
    leg("TRN:KIX>Osaka:bus", "KIX ⇄ Osaka Umeda (limousine bus)", p("TRN-KIX-UMEDA-LIMO-BUS"), p("TRN-KIX-UMEDA-LIMO-BUS"), p("TRN-KIX-UMEDA-LIMO-BUS"),
        ["TRN-KIX-UMEDA-LIMO-BUS"], "giá người lớn")
    leg("TRN:KIX>Kyoto:rail", "Kyoto ⇄ KIX (JR)", p("TRN-KIX-KYOTO-JR-RAPID"), p("TRN-KIX-KYOTO-HARUKA-DISC"), p("TRN-KIX-KYOTO-HARUKA-REG"),
        ["TRN-KIX-KYOTO-JR-RAPID", "TRN-KIX-KYOTO-HARUKA-DISC", "TRN-KIX-KYOTO-HARUKA-REG"], "thấp = JR Rapid (1 h 40); giữa = HARUKA giảm giá khách nước ngoài; cao = HARUKA vé thường")
    leg("TRN:KIX>Kyoto:bus", "Kyoto ⇄ KIX (limousine bus)", p("TRN-KIX-KYOTO-LIMO-BUS"), p("TRN-KIX-KYOTO-LIMO-BUS"), p("TRN-KIX-KYOTO-LIMO-BUS"), ["TRN-KIX-KYOTO-LIMO-BUS"], "giá người lớn")
    k2k_lo, k2k_hi = p("TRN-KYOTO-KANAZAWA-THROUGH"), p("TRN-KYOTO-KANAZAWA-THROUGH", "original_price_max")
    leg("TRN:Kyoto>Kanazawa:rail", "Kyoto ⇄ Kanazawa (Thunderbird + Hokuriku Shinkansen, vé suốt)", k2k_lo, k2k_lo, k2k_hi, ["TRN-KYOTO-KANAZAWA-THROUGH"],
        "vé suốt ghế chỉ định; cao = mùa thường/cao điểm")
    b_lo, b_hi = p("TRN-BUS-KYOTO-KANAZAWA"), p("TRN-BUS-KYOTO-KANAZAWA", "original_price_max")
    leg("TRN:Kyoto>Kanazawa:bus", "Kyoto ⇄ Kanazawa (highway bus)", b_lo, round((b_lo + b_hi) / 2, -2), b_hi, ["TRN-BUS-KYOTO-KANAZAWA"],
        "giá động theo ngày; giữa = trung điểm khoảng giá quan sát", combo=True)
    h_lo, h_reg = p("TRN-KIX-KYOTO-HARUKA-DISC"), p("TRN-KIX-KYOTO-HARUKA-REG")
    leg("TRN:KIX>Kanazawa:rail", "KIX → Kanazawa (HARUKA + Thunderbird + Shinkansen)", p("TRN-KIX-KYOTO-JR-RAPID") + k2k_lo, h_lo + k2k_lo, p("TRN-KANAZAWA-KIX-RAIL"),
        ["TRN-KIX-KYOTO-JR-RAPID", "TRN-KIX-KYOTO-HARUKA-DISC", "TRN-KYOTO-KANAZAWA-THROUGH", "TRN-KANAZAWA-KIX-RAIL"],
        "KIX→Kyoto (JR Rapid / HARUKA giảm giá) + Kyoto→Kanazawa vé suốt; cao = vé suốt Kanazawa↔KIX", combo=True)
    leg("TRN:KIX>Kanazawa:bus", "KIX → Kanazawa (limousine bus + highway bus)", p("TRN-KIX-KYOTO-LIMO-BUS") + b_lo, p("TRN-KIX-KYOTO-LIMO-BUS") + round((b_lo + b_hi) / 2, -2), p("TRN-KIX-KYOTO-LIMO-BUS") + b_hi,
        ["TRN-KIX-KYOTO-LIMO-BUS", "TRN-BUS-KYOTO-KANAZAWA"], "bus KIX→Kyoto + bus Kyoto→Kanazawa (giá động)", combo=True)
    o2k_lo, o2k_hi = p("TRN-OSAKA-KANAZAWA-THROUGH"), p("TRN-OSAKA-KANAZAWA-THROUGH", "original_price_max")
    leg("TRN:Osaka>Kanazawa:rail", "Osaka ⇄ Kanazawa (Thunderbird + Hokuriku Shinkansen, vé suốt)", o2k_lo, o2k_lo, o2k_hi, ["TRN-OSAKA-KANAZAWA-THROUGH"], "vé suốt ghế chỉ định; cao = mùa thường")
    ob_lo, ob_hi = p("TRN-BUS-OSAKA-KANAZAWA"), p("TRN-BUS-OSAKA-KANAZAWA", "original_price_max")
    leg("TRN:Osaka>Kanazawa:bus", "Osaka ⇄ Kanazawa (highway bus)", ob_lo, round((ob_lo + ob_hi) / 2, -2), ob_hi, ["TRN-BUS-OSAKA-KANAZAWA"], "giá động; giữa = trung điểm", combo=True)
    kf = p("TRN-KYOTO-FUKUI-THROUGH")
    leg("TRN:Fukui>Kyoto:rail", "Fukui ⇄ Kyoto (Shinkansen + Thunderbird, vé suốt)", kf, kf, kf, ["TRN-KYOTO-FUKUI-THROUGH"], "vé suốt ghế chỉ định")
    leg("TRN:Fukui>KIX:rail", "Fukui → KIX (vé suốt tới Kyoto + HARUKA)", kf + p("TRN-KIX-KYOTO-JR-RAPID"), kf + h_lo, kf + h_reg,
        ["TRN-KYOTO-FUKUI-THROUGH", "TRN-KIX-KYOTO-JR-RAPID", "TRN-KIX-KYOTO-HARUKA-DISC", "TRN-KIX-KYOTO-HARUKA-REG"], "Fukui→Kyoto vé suốt + Kyoto→KIX (JR Rapid / HARUKA giảm giá / HARUKA thường)", combo=True)
    leg("TRN:Kanazawa>Fukui:rail", "Kanazawa ⇄ Fukui (Hokuriku Shinkansen)", p("TRN-FUKUI-KANAZAWA-SHINKANSEN"), p("TRN-FUKUI-KANAZAWA-SHINKANSEN"),
        p("TRN-FUKUI-KANAZAWA-SHINKANSEN", "original_price_max"), ["TRN-FUKUI-KANAZAWA-SHINKANSEN"], "ghế tự do / ghế chỉ định")
    leg("TRN:Kanazawa>Fukui:local", "Kanazawa ⇄ Fukui (IR Ishikawa + Hapi-line, tàu thường)", p("TRN-FUKUI-KANAZAWA-LOCAL"), p("TRN-FUKUI-KANAZAWA-LOCAL"), p("TRN-FUKUI-KANAZAWA-LOCAL"),
        ["TRN-FUKUI-KANAZAWA-LOCAL"], "vé cơ bản, ~1 h 19")
    leg("TRN:Kanazawa>Kaga:rail", "Kanazawa ⇄ Kaga-Onsen (Shinkansen)", p("TRN-KANAZAWA-KAGAONSEN", "original_price_max"), p("TRN-KANAZAWA-KAGAONSEN", "original_price_max"), p("TRN-KANAZAWA-KAGAONSEN", "original_price_max"),
        ["TRN-KANAZAWA-KAGAONSEN"], "Shinkansen ghế tự do, 18 phút")
    leg("TRN:Kanazawa>Kaga:local", "Kanazawa ⇄ Kaga-Onsen (IR Ishikawa)", p("TRN-KANAZAWA-KAGAONSEN"), p("TRN-KANAZAWA-KAGAONSEN"), p("TRN-KANAZAWA-KAGAONSEN"),
        ["TRN-KANAZAWA-KAGAONSEN"], "tàu thường, ~46 phút")
    leg("TRN:Osaka>Kyoto:rail", "Osaka ⇄ Kyoto", p("TRN-UMEDA-KAWARAMACHI-HANKYU"), p("TRN-OSA-KYO-JR"), p("TRN-SHINOSAKA-KYOTO-SHINKANSEN"),
        ["TRN-UMEDA-KAWARAMACHI-HANKYU", "TRN-OSA-KYO-JR", "TRN-SHINOSAKA-KYOTO-SHINKANSEN"], "thấp = Hankyu; giữa = JR Special Rapid; cao = Shinkansen")
    leg("TRN:Osaka>Nara:rail", "Osaka ⇄ Nara", p("TRN-JRNAMBA-NARA-JR"), p("TRN-NAMBA-KNARA-KINTETSU"), p("TRN-NAMBA-KNARA-KINTETSU"),
        ["TRN-JRNAMBA-NARA-JR", "TRN-NAMBA-KNARA-KINTETSU"], "thấp = JR Yamatoji; giữa/cao = Kintetsu (ga gần Nara Park)")
    leg("TRN:Kyoto>Nara:rail", "Kyoto ⇄ Nara", p("TRN-KYOTO-NARA-JR-MIYAKOJI"), p("TRN-KYOTO-KNARA-KINTETSU"), p("TRN-KYOTO-KNARA-KINTETSU"),
        ["TRN-KYOTO-NARA-JR-MIYAKOJI", "TRN-KYOTO-KNARA-KINTETSU"], "thấp = JR Miyakoji Rapid; giữa/cao = Kintetsu Express")
    hk = [p("TRN-HND-TOKYO-KEIKYU"), p("TRN-HND-TOKYO-KEIKYU", "original_price_max"), p("TRN-HND-TOKYO-MONORAIL", "original_price_max")]
    kg = p("TRN-KANAZAWA-TOKYO-KAGAYAKI")
    leg("TRN:HND>Kanazawa:rail", "HND → Tokyo → Kanazawa (Keikyu/Monorail + Kagayaki)", hk[0] + kg, hk[1] + kg, hk[2] + kg,
        ["TRN-HND-TOKYO-KEIKYU", "TRN-HND-TOKYO-MONORAIL", "TRN-KANAZAWA-TOKYO-KAGAYAKI"], "HND→Tokyo Station + Hokuriku Shinkansen Kagayaki ghế chỉ định", combo=True)
    nb_lo, nb_hi = p("TRN-BUS-TOKYO-KANAZAWA-NIGHT"), p("TRN-BUS-TOKYO-KANAZAWA-NIGHT", "original_price_max")
    leg("TRN:HND>Kanazawa:bus", "HND → Tokyo → Kanazawa (bus đêm)", hk[1] + nb_lo, hk[1] + round((nb_lo + nb_hi) / 2, -2), hk[1] + nb_hi,
        ["TRN-HND-TOKYO-KEIKYU", "TRN-BUS-TOKYO-KANAZAWA-NIGHT"], "Keikyu + bus đêm Tokyo→Kanazawa (giá động; mất 1 đêm trên xe)", combo=True)

    # đi lại nội thành / ngày
    def local(city, lo, typ, hi, ids, method, status=None):
        out[f"LOCAL:{city}"] = mk(f"LOCAL:{city}", method.split(";")[0], "JPY", "per_person_day", lo, typ, hi, status or "DERIVED_ESTIMATE", method, ids, requirement="mandatory")
    bus = p("TRN-KYOTO-CITYBUS"); kp = p("TRN-KYOTO-SUBWAY-BUS-1DAY")
    local("Kyoto", 3 * bus, kp, round(kp * 1.5, -1), ["TRN-KYOTO-CITYBUS", "TRN-KYOTO-SUBWAY-BUS-1DAY"],
          f"bus + subway Kyoto; thấp = 3 lượt bus × {bus}; giữa = vé 1 ngày subway & bus {kp}; cao = vé ngày + tàu ra ngoại thành (Arashiyama / Kurama / Uji) ≈ 1,5 × vé ngày (giả định)")
    om = p("TRN-OSAKA-METRO-SINGLE"); ee = p("TRN-OSAKA-ENJOY-ECO", "original_price_max")
    local("Osaka", 2 * om, ee, 4 * 290, ["TRN-OSAKA-METRO-SINGLE", "TRN-OSAKA-ENJOY-ECO"], f"Osaka Metro; thấp = 2 lượt × {om}; giữa = Enjoy Eco Card ngày thường {ee}; cao = 4 lượt × 290")
    lb = p("TRN-KANAZAWA-LOOP-BUS"); kd = p("TRN-KANAZAWA-1DAY-PASS")
    local("Kanazawa", 2 * lb, kd, 5 * lb, ["TRN-KANAZAWA-LOOP-BUS", "TRN-KANAZAWA-1DAY-PASS"], f"bus Kanazawa; thấp = 2 lượt × {lb}; giữa = Hokutetsu One Day Pass {kd}; cao = 5 lượt")
    ec, el, tj = p("TRN-FUKUI-EIHEIJIGUCHI-ECHIZEN"), p("TRN-FUKUI-EIHEIJI-LINER"), p("TRN-FUKUI-TOJINBO", "original_price_max")
    local("Fukui", 2 * ec, 2 * el, 2 * tj, ["TRN-FUKUI-EIHEIJIGUCHI-ECHIZEN", "TRN-FUKUI-EIHEIJI-LINER", "TRN-FUKUI-TOJINBO"],
          f"đi tới điểm tham quan quanh Fukui; thấp = Echizen Railway khứ hồi; giữa = Eiheiji Liner khứ hồi ({el}, giá 2024); cao = Tojinbo khứ hồi")
    cb = p("TRN-KAGA-CANBUS-1DAY")
    local("Kaga", cb, cb, cb, ["TRN-KAGA-CANBUS-1DAY"], "CAN BUS Kaga Onsen vé 1 ngày (tới Natadera, Yamanaka)", status=st("TRN-KAGA-CANBUS-1DAY"))
    nb = p("TRN-NARA-KOTSU-BUS")
    out["LOCAL:Nara"] = mk("LOCAL:Nara", "bus Nara (thường đi bộ được)", "JPY", "per_person_day", 0, 2 * nb, 4 * nb, "DERIVED_ESTIMATE",
                           f"Nara Park đi bộ từ ga Kintetsu-Nara; giữa = 2 lượt bus × {nb}; cao = 4 lượt", ["TRN-NARA-KOTSU-BUS"], requirement="mandatory", notes="0 = đi bộ, không mất phí")
    # pass
    kh = items["TRN-PASS-KANSAI-HOKURIKU"]; kw = items["TRN-PASS-KANSAI-WIDE"]
    out["PASS:kansai-hokuriku"] = mk("PASS:kansai-hokuriku", "JR Kansai-Hokuriku Area Pass (7 ngày)", "JPY", "per_pass", kh["original_price_min"], kh["original_price_min"], kh["original_price_max"],
                                     kh["verification_status"], "giá chính thức JR West; phủ HARUKA, Thunderbird, Hokuriku Shinkansen Tsuruga–Kanazawa, JR thường; KHÔNG phủ Nankai/Kintetsu/Hankyu, Hapi-line, bus",
                                     ["TRN-PASS-KANSAI-HOKURIKU"], valid_days=7, requirement="mandatory")
    out["PASS:kansai-wide"] = mk("PASS:kansai-wide", "JR Kansai WIDE Area Pass (5 ngày)", "JPY", "per_pass", kw["original_price_min"], kw["original_price_min"], kw["original_price_max"],
                                 kw["verification_status"], "giá chính thức JR West; không gồm Tokaido Shinkansen, Kintetsu, Nankai", ["TRN-PASS-KANSAI-WIDE"], valid_days=5, requirement="mandatory")
    # thông tin phụ (không nằm trong tổng)
    ic = items["TRN-IC-ICOCA"]
    out["TRN:ic_icoca"] = mk("TRN:ic_icoca", "ICOCA (2.000 = 500 tiền cọc + 1.500 tiền nạp)", "JPY", "per_item", 500, 500, 500, ic["verification_status"],
                             "chỉ 500 cọc là 'chi phí' và được hoàn khi trả thẻ ở ga JR West; số dư dùng để trả vé (đã nằm trong các chặng)", ["TRN-IC-ICOCA"], requirement="optional",
                             notes="không cộng vào tổng — tiền cọc hoàn lại được")
    lk = items["TRN-LUGGAGE-LOCKER"]
    out["TRN:locker"] = mk("TRN:locker", "Coin locker ga (mỗi ngày, theo cỡ)", "JPY", "per_day", lk["original_price_min"], round((lk["original_price_min"] + lk["original_price_max"]) / 2, -1), lk["original_price_max"],
                           lk["verification_status"], "nhỏ ~400 → lớn ~900; đã gộp vào 'Lặt vặt' theo tần suất", ["TRN-LUGGAGE-LOCKER"], requirement="optional")
    tx = items["TRN-TAXI-KYOTO"]
    out["TRN:taxi_kyoto"] = mk("TRN:taxi_kyoto", "Taxi Kyoto — phí mở cửa (0,9 km)", "JPY", "per_ride", tx["original_price_min"], tx["original_price_min"], tx["original_price_min"],
                               tx["verification_status"], "mở cửa 500 + 100/255 m; không có trong mô hình (đi chung 3–4 người đôi khi rẻ hơn bus)", ["TRN-TAXI-KYOTO"], requirement="optional")
    return out


def visa_rates(items, raw):
    out = {}

    def from_item(rid, iid, label, requirement, typ_mode="min", **kw):
        it = items.get(iid)
        if not it or it.get("original_price_min") is None:
            return
        lo, hi = it["original_price_min"], it.get("original_price_max") or it["original_price_min"]
        typ = lo if typ_mode == "min" else round((lo + hi) / 2, -3)
        out[rid] = mk(rid, label, it["currency"], it["unit"], lo, typ, hi, it["verification_status"], kw.pop("method", "theo nguồn"), [iid],
                      [it["source_id"]] if it.get("source_id") else [], requirement=requirement, category=it.get("category"), basis=kw.pop("basis", "mỗi người"), **kw)

    from_item("VISA:fee_single", "VISA-FEE-SINGLE", "Lệ phí visa 1 lần (hồ sơ thụ lý 1/7/2026–31/3/2027)", "mandatory",
              method="bảng lệ phí của Đại sứ quán (trang ghi 2026/6/25, ảnh chụp người dùng 5/11/2026); hồ sơ nộp từ 1/4/2027 có thể áp mức mới (chưa công bố)")
    from_item("VISA:vfs", "VISA-FEE-VFS-SERVICE", "Phí tiếp nhận hồ sơ VFS Global (công ty ủy thác)", "mandatory", basis="mỗi hồ sơ")
    from_item("VISA:photo", "VISA-PHOTO", "Ảnh visa 4,5 × 3,5 cm", "mandatory", typ_mode="mid")
    from_item("VISA:bank_confirm", "VISA-BANK-CONFIRM", "Xác nhận số dư / đóng dấu bản copy sổ tiết kiệm (nếu dùng loại này)", "conditional", basis="mỗi hồ sơ")
    out["VISA:paper"] = mk("VISA:paper", "Photocopy, in hồ sơ (10–20 trang)", "VND", "per_application", 20000, 40000, 80000, "ASSUMPTION",
                           "giả định 10–20 trang × 1.000–4.000đ/trang; không tìm được nguồn giá", ["VISA-PHOTOCOPY"], requirement="mandatory", category="copies", basis="mỗi hồ sơ")
    out["VISA:travel"] = mk("VISA:travel", "Đi lại nộp + nhận kết quả (2 lượt, TP.HCM)", "VND", "per_trip", 40000, 100000, 200000, "ASSUMPTION",
                            "giả định 2 lượt xe máy/Grab nội thành; bạn tự chỉnh", ["VISA-TRAVEL-SUBMIT"], requirement="mandatory", category="travel", basis="mỗi người")
    tvl = items.get("VISA-SVC-THIRDPARTY-TVL")
    vnb = items.get("VISA-SVC-THIRDPARTY-VNB")
    vis = items.get("VISA-SVC-THIRDPARTY-VISANA")
    fee = (items.get("VISA-FEE-SINGLE") or {}).get("original_price_min")
    if vis and fee and tvl:
        # Visana công bố giá TRỌN GÓI (gồm lệ phí lãnh sự + VAT) → phần dịch vụ = trọn gói − lệ phí
        svc = vis["original_price_min"] - fee
        usd = next((e["rate_sell"] for e in raw.get("daily", {}).get("exchange_rates", []) if e["pair"] == "USD/VND"), None)
        hi = round(vnb["original_price_min"] * usd, -3) if (vnb and usd) else svc
        lo = min(tvl["original_price_min"], svc)
        out["VISA:service"] = mk("VISA:service", "Phí công ty dịch vụ visa trọn gói (phần dịch vụ, ngoài lệ phí lãnh sự — tùy chọn)", "VND", "per_person", lo, svc, max(hi, svc),
                                 "DERIVED_ESTIMATE",
                                 f"giữa = Visana trọn gói miền Nam {vis['original_price_min']:,}đ (gồm lệ phí lãnh sự + VAT 8%) − lệ phí {fee:,}đ = {svc:,}đ; "
                                 f"thấp = Tân Văn Lang {tvl['original_price_min']:,}đ (trước 1/7/2026); cao = Vietnam Booking US$150 (cũ)",
                                 ["VISA-SVC-THIRDPARTY-VISANA", "VISA-SVC-THIRDPARTY-TVL", "VISA-FEE-SINGLE"] + (["VISA-SVC-THIRDPARTY-VNB"] if vnb else []),
                                 requirement="optional", category="service_fee", basis="mỗi người")
    elif tvl:
        hi = None
        usd = next((e["rate_sell"] for e in raw.get("daily", {}).get("exchange_rates", []) if e["pair"] == "USD/VND"), None)
        if vnb and usd:
            hi = round(vnb["original_price_min"] * usd, -3)
        out["VISA:service"] = mk("VISA:service", "Phí công ty dịch vụ visa trọn gói (tùy chọn)", "VND", "per_person", tvl["original_price_min"], tvl["original_price_min"],
                                 max(hi or tvl["original_price_min"], tvl["original_price_min"]), "THIRD_PARTY_VERIFIED",
                                 "giữa = báo giá công bố Tân Văn Lang (trước đợt tăng lệ phí 1/7/2026); cao = Vietnam Booking US$150 (cũ). Giả định cộng THÊM vào lệ phí lãnh sự (bảo thủ) — hỏi lại báo giá",
                                 ["VISA-SVC-THIRDPARTY-TVL"] + (["VISA-SVC-THIRDPARTY-VNB"] if vnb else []), requirement="optional", category="service_fee", basis="mỗi người")
    return out


def build_facts(items, raw):
    v = raw.get("visa", {})
    f = {}
    def kind(r):
        if r.get("verification_status") != "OFFICIAL_VERIFIED":
            return "unverified"
        return "official" if r.get("official") else "mixed"
    f["visa_rules"] = [dict(question=r["question"], answer=r["answer"], kind=kind(r), official=kind(r) == "official",
                            source_ids=r.get("source_ids", []), verification_status=r.get("verification_status")) for r in v.get("rules", [])]
    f["transit"] = v.get("transit", [])
    f["visa_open_questions"] = v.get("open_questions", [])
    f["visa_notes"] = [
        "Du lịch tự túc ở khu vực TLSQ TP.HCM không nộp trực tiếp được — phải qua công ty ủy thác (VFS Global, Vietravel, Saigontourist…). Lệ phí và phí dịch vụ không hoàn khi bị từ chối; bị từ chối thì 6 tháng không nộp lại cùng mục đích.",
        "Lệ phí 1 lần 2.590.000đ / nhiều lần 5.170.000đ cho hồ sơ thụ lý 1/7/2026–31/3/2027 (bảng lệ phí Đại sứ quán, trang ghi 2026/6/25). Chuyến 10–11/2027 sẽ nộp hồ sơ khoảng 7–10/2027 → áp mức năm tài khóa 2027, chưa công bố.",
        "Thời gian xét: tối thiểu 5 ngày làm việc (TLSQ TP.HCM) / 6 ngày làm việc (ĐSQ Hà Nội, từ 1/2/2024); có thể vài tuần. Nộp sớm nhất 3 tháng trước ngày nhập cảnh; mọi giấy tờ cấp trong vòng 3 tháng; ảnh chụp trong 6 tháng. Chỉ mua vé máy bay sau khi có visa → hồ sơ dùng bản in giữ chỗ.",
        "Nhóm 3 người hộ chiếu VN nộp cùng nhau: đánh số (1), (2), (3) trên mọi giấy tờ, kèm sơ đồ quan hệ (bắt buộc khi ≥ 3 người) và ảnh chụp chung nhìn rõ mặt. Người hộ chiếu Đức miễn visa (≤ 90 ngày).",
        "Trọn gói qua công ty dịch vụ (ví dụ Visana miền Nam 5.940.000đ gồm lệ phí + VAT) ≈ gấp 2,3 lần tự nộp qua VFS (lệ phí + 200.000đ). Mức 'sổ tiết kiệm tối thiểu 5.000 USD' là yêu cầu của đại lý, danh mục chính thức không nêu mức tối thiểu.",
        "Thuế xuất cảnh Nhật 3.000 JPY (từ 1/7/2026) thường đã nằm trong giá vé máy bay — mô hình KHÔNG cộng riêng để tránh tính trùng.",
        "Không có trong mô hình: dịch vụ 'chứng minh tài chính' do một số công ty quảng cáo — rủi ro bị đánh giá là hồ sơ không trung thực.",
    ]
    f["visa_docs_costs_note"] = "Checklist chính thức (du lịch tự túc) KHÔNG yêu cầu giấy xác nhận công việc, đơn nghỉ phép, dịch thuật hay công chứng — chỉ phát sinh nếu công ty ủy thác yêu cầu thêm. Chứng thực bản sao 2.000đ/trang (Bộ Tài chính) nếu cần."
    d = raw.get("daily", {})
    f["connect_notes"] = [
        "Tỷ giá dùng trong mô hình = giá bán JPY của Vietcombank (giá bạn phải trả khi mua yên); chênh lệch mua–bán tiền mặt ~6–7% nên đổi một phần, phần còn lại quẹt thẻ / rút ATM (Seven Bank 110–220 JPY/lần).",
        "Miễn thuế từ 1/11/2026 chuyển sang hoàn tiền: trả giá đã gồm 10% thuế, hải quan xác nhận ở sân bay rồi mới hoàn — cần tạm ứng tiền thuế khi mua sắm (chỉ ảnh hưởng khoản tùy chọn).",
        "Bảo hiểm: nhiều hãng xếp Nhật vào vùng 'Toàn cầu' chứ không phải 'Châu Á' — chọn đúng vùng khi mua; biểu phí trong mô hình là bản cũ, cần báo giá lại.",
        "eSIM: nhu cầu ~1,7 GB/ngày (Excel cũ) → 10–15 GB cho 6–8 ngày; gói không giới hạn đắt hơn ~2 lần.",
    ]
    f["sights_note"] = "Điểm công viên / khu phố không bán vé được tính 0¥ với nhãn Giả định. Đặt trước: Fukui Dinosaur Museum (bắt buộc, nghỉ 11/11 và 25/11), Nijo Honmaru. Tofuku-ji tăng giá mùa thu từ 14/11."
    f["limitations"] = [
        "Năm đi chưa chốt: giá máy bay / phòng là báo giá thực của các ngày tương tự đang mở bán, quy đổi cho đầu tháng 11 bằng công thức (xem từng đơn giá) — không phải báo giá đặt được cho ngày của bạn.",
        "Các trang chính thức của Đại sứ quán / TLSQ / VFS trả lỗi 403 từ máy nghiên cứu; quy định visa đọc qua bản lưu Internet Archive (2025–04/2026) và báo chí — cần đối chiếu lại khi nộp.",
        "Điểm trải nghiệm là mô hình so sánh tương đối với trọng số giả định; không đo được sở thích cá nhân.",
        "Thời điểm lá thu là mức điển hình nhiều năm (data/locations.js → autumn_peak), mỗi năm lệch ±1 tuần.",
        "Giá ăn uống dựa trên thực đơn chuỗi; nhà hàng đặc sản / izakaya là ước tính có phần giả định.",
        "Không gồm: mua sắm, quà (tùy chọn, tự đặt), chi phí trước chuyến tại Việt Nam ngoài visa (đi sân bay SGN, hành lý mua thêm ngoài vé).",
    ]
    f["experience_formula"] = "10 × ngày tham quan + 2 × điểm lá thu đúng dịp (tối đa 2/ngày) − 3 × giờ di chuyển liên vùng/đưa đón − 2 × số lần đổi chỗ ở (trọng số là giả định)"
    f["tier_note"] = "Cùng tuyến và số ngày với phương án khuyến nghị; mỗi mức đổi đồng thời loại phòng, mức ăn, số điểm tham quan, phương tiện và loại vé máy bay."
    f["recommend_rule"] = ("Quy tắc chọn (budget/model.js → recommend), so với trần bằng MỨC GIỮA; dải thấp–cao là cực trị cùng lúc của mọi dòng, chỉ để thấy rủi ro: "
                           "chỉ xét chỗ ở có phòng riêng (bỏ giường dorm / capsule — thành viên nữ ở phòng riêng); "
                           "Tiết kiệm = rẻ nhất trong các kịch bản 6N5Đ; Cân bằng = business hotel phòng riêng + ăn cân bằng + tàu + bay thẳng có điểm trải nghiệm / triệu đồng cao nhất ≤ 35 triệu, "
                           "nếu không có thì căn hộ nguyên căn ≥ 2 phòng ngủ; Trải nghiệm = điểm trải nghiệm cao nhất ≤ 35 triệu. Giá phòng theo báo giá 2027 của khoảng ngày đang chọn.")
    f.update(extra_facts(items, raw))
    return f


def extra_facts(items, raw):
    f = {}
    tr = raw.get("transport", {})
    f["breakeven"] = [dict(itinerary=b["itinerary"], verdict=b["verdict"], arithmetic=b["arithmetic"], inputs=b.get("inputs", [])) for b in tr.get("breakeven", [])]
    f["transport_guidance"] = [
        "Vé suốt Kyoto → Kanazawa (Thunderbird + Hokuriku Shinkansen) rẻ hơn mua hai vé rời ~1.000–1.200¥ — luôn mua vé suốt khi đổi tàu ở Tsuruga.",
        "Kansai-Hokuriku Area Pass (7 ngày, 19.000¥) chỉ hòa vốn khi đi KIX → Hokuriku → về KIX bằng tàu trong ≤ 7 ngày liên tiếp; ra ở Komatsu hoặc chỉ ở Kansai thì vé lẻ rẻ hơn.",
        "Chỉ Kansai: Nankai / Kintetsu / Hankyu + ICOCA rẻ hơn mọi pass JR; HARUKA giảm giá cho khách nước ngoài (2.700¥ Kyoto ⇄ KIX) đáng mua khi cần nhanh.",
        "Bus đường dài Kyoto/Osaka ⇄ Kanazawa có lúc rẻ bằng một nửa tàu (giá động 2.800–7.000¥) nhưng mất 4–6 giờ — đáng khi đi 1 chiều vào ngày không có lịch tham quan.",
        "Đi tàu thường thay Shinkansen giữa Kanazawa ⇄ Fukui tiết kiệm ~1.550¥/chiều, mất thêm ~50 phút.",
        "Không nên mua JR Pass toàn quốc (50.000¥ / 7 ngày) cho tuyến Kansai–Hokuriku: tổng vé lẻ cả chuyến thấp hơn nhiều.",
    ]
    f["local_notes"] = [
        "Kyoto: bus 230¥/lượt; vé 1 ngày subway & bus 1.100¥ hòa vốn từ lượt thứ 5. Vé 1 ngày chỉ bus đã bị bỏ. Kế hoạch giá bus riêng cho du khách (350–400¥) chưa có hiệu lực tháng 11/2026.",
        "Kanazawa: Hokutetsu One Day Pass 800¥; bus Hokutetsu thường và Loop Bus KHÔNG nhận ICOCA.",
        "ICOCA: 2.000¥ gồm 500¥ cọc (hoàn khi trả thẻ ở ga JR West) — tiền nạp dùng trả vé nên không cộng thêm vào tổng.",
        "Gửi vali Yamato giữa các thành phố: chưa lấy được bảng giá chính thức (tham khảo cùng vùng 2.630–3.020¥/kiện) — đáng cân nhắc khi đổi chỗ ở nhiều lần.",
    ]
    ac = raw.get("accommodation", {})
    f["lodging_tax_summary"] = [f"{t['jurisdiction']}: " + (" · ".join(f"{b['room_price_per_person_night_jpy_min']:,}–{format(b['max'], ',') if b['max'] else '∞'}¥ → {b['tax_jpy_per_person_night']}¥" for b in t['bands'] if b.get('tax_jpy_per_person_night') is not None) or t.get("notes", ""))
                                + (f" (từ {t['effective_from']})" if t.get("effective_from") else "") for t in ac.get("lodging_taxes", []) if not t["jurisdiction"].startswith("Japan")]
    f["acc_season_note"] = ("Mùa lá thu: cùng một chỗ ở, Kyoto ngày 10/11 đắt ~2 lần và 24/11 đắt ~3 lần tháng 1; Osaka và Fukui gần như không tăng, Kanazawa ×1,1–1,7. "
                            "Ngày 4/11/2027 mới mở bán một phần (thiếu phòng rẻ) nên đầu thấp có thể còn giảm khi gần ngày. Fukui không có hostel/capsule trên Trip.com và Hostelworld.")
    f["acc_notes"] = {"hostel_dorm": "giá theo giường; phòng tắm chung", "capsule": "giá theo người; không có ở Fukui", "guesthouse": "phòng riêng, thường WC chung",
                      "business_hotel": "phòng nhỏ có WC riêng, gần ga", "hotel": "phòng rộng hơn; dải giá rộng", "apartment": "nguyên căn, lợi khi 3–4 người", "apartment_multi": "nguyên căn ≥ 2 phòng ngủ — mỗi người/nhóm có phòng riêng; giá theo khoảng ngày 2027", "ryokan": "thường gồm bữa tối + sáng"}
    f["duration_note"] = "Dưới 6 ngày, chặng bay + đưa đón chiếm tỷ trọng lớn; trên 8 ngày, lưu trú + ăn uống đẩy tổng vượt 35 triệu nếu ở Kyoto."
    f["risks"] = [
        dict(risk="Giá vé máy bay tăng khi mua muộn", impact="vé là khoản lớn nhất (~30–40% tổng)", mitigation="theo dõi giá 3–4 tháng trước; mua sau khi có visa nhưng chọn vé đổi được", affects="vé máy bay"),
        dict(risk="Kyoto hết phòng rẻ mùa lá thu", impact="giá/người/đêm có thể gấp 2–3 lần", mitigation="đặt sớm phòng hủy miễn phí, hoặc ở Osaka đi Kyoto trong ngày (Scenario E/F)", affects="lưu trú"),
        dict(risk="Visa bị từ chối", impact="mất lệ phí 2,59 triệu + phí VFS; 6 tháng không nộp lại", mitigation="hồ sơ đúng checklist chính thức; không dùng dịch vụ 'chứng minh tài chính'", affects="visa (ngoài trần)"),
        dict(risk="Lá thu lệch ±1 tuần so với mức điển hình", impact="điểm 'đẹp đúng dịp' có thể chưa đỏ hoặc đã rụng", mitigation="xem dự báo tenki.jp / Weathernews 3–4 tuần trước; giữ thứ tự Hokuriku trước, Kyoto sau", affects="trải nghiệm"),
        dict(risk="Tỷ giá JPY tăng", impact="+10% tỷ giá ≈ +6% tổng (phần JPY ~60%)", mitigation="đổi dần; dùng thẻ phí thấp; tỷ giá chỉnh được trong mô phỏng", affects="mọi khoản JPY"),
        dict(risk="Lịch tàu / bão / đóng đường (Hakusan White Road đóng sau 10/11; Noto sau động đất)", impact="phải đổi lịch, thêm vé", mitigation="không xếp điểm theo mùa vào ngày cuối; dự phòng 10%", affects="di chuyển, tham quan"),
        dict(risk="Ốm / mất đồ", impact="viện phí ở Nhật rất cao", mitigation="mua bảo hiểm vùng 'Toàn cầu' (Nhật thường không thuộc gói Châu Á)", affects="bảo hiểm"),
    ]
    f["optimizations"] = [
        "Ở Osaka, đi Kyoto trong ngày: tiết kiệm ~6.000¥/người/đêm so với Kyoto đầu tháng 11.",
        "Đi 2 người, ở chung phòng: business hotel giảm ~40–50%/người so với ở một mình.",
        "Mua vé suốt Kyoto/Osaka ⇄ Kanazawa thay vì hai vé rời; tàu thường Kanazawa ⇄ Fukui.",
        "Ăn sáng konbini, trưa set meal chuỗi (Yayoiken, Sukiya), tối một bữa đặc sản — ~2.700–4.500¥/ngày.",
        "eSIM 10 GB thay vì không giới hạn; thẻ phí ngoại tệ thấp; đổi ít tiền mặt (chênh lệch ~7%).",
        "Điểm lá thu miễn phí: Arashiyama, Higashiyama, Minoh, công viên ở Kanazawa / Fukui.",
    ]
    fr = raw.get("flights", {})
    f["flight_notes"] = [
        "Đầu tháng 11/2027 chưa mở bán (kiểm tra 4/11/2026: Google Flights 'too far in the future', Booking.com không có chuyến) — giá là ƯỚC TÍNH từ báo giá thực cùng mùa 25/11–02/12/2026 và báo giá đặt sớm 09–10/2027.",
        "Giá mỗi người, khứ hồi, phổ thông, đã gồm thuế/phí sân bay (kể cả thuế xuất cảnh Nhật 3.000¥) và 1 kiện ký gửi mỗi chiều. Chọn 'chỉ xách tay' trong mô phỏng để trừ 1,36 triệu (2 kiện Vietjet 20kg).",
        "Vietjet Eco không gồm ký gửi: mua 20kg trong 24h sau khi đặt 680.000đ/chặng, sau đó 820.000đ, tại sân bay 1.360.000đ. Deluxe đắt hơn Eco + 2 kiện ~1,2 triệu nhưng đổi vé miễn phí — có lợi khi phải chờ kết quả visa.",
        "Vietnam Airlines / JAL / ANA bay thẳng đặt sát ~20–24 triệu; đặt sớm 9–11 tháng VN chỉ ~14,7–17,5 triệu → đặt sớm tiết kiệm nhiều nhất ở hãng truyền thống.",
        "Đặt 4 vé cùng lúc VN có thể nhảy hạng giá (+2,5 triệu/người); Vietjet gần như không đổi.",
        "Traveloka (403), Trip.com (432), Skyscanner (captcha) chặn truy cập tự động — không có báo giá từ các trang này; nguồn chính là Booking.com + Google Flights + trang hãng.",
    ]
    f["flight_history"] = [
        "Excel cũ (Golden Week 23/4–5/5/2026): VNA SGN→KIX bay thẳng một chiều 6.073.000; KIX→SGN 8.312.000 → khứ hồi ~14,4 triệu.",
        "Vietjet SGN→HND Deluxe chiều đi 2.889.000–3.189.000 nhưng chiều về sau Golden Week 8.517.000–10.707.000 (gấp ~3 lần).",
        "Quá cảnh qua HAN (VNA) chiều đi 4.352.000–5.036.000 — rẻ nhất nhưng thêm 3–6 giờ.",
    ]
    f["flight_seasonality"] = [s["claim"] for s in fr.get("seasonality", [])]
    f["open_jaw_note"] = "Open-jaw (vào HND, ra KIX) tránh quay đầu nhưng phải cộng chặng Tokyo → Kanazawa (~15.000¥ Shinkansen) và giá vé multi-city; xem Scenario D trong bảng."
    f["direct_vs_transit"] = "Quá cảnh rẻ hơn nhưng thêm nhiều giờ bay, phí ăn khi quá cảnh và rủi ro visa quá cảnh (Đài Loan đổi sân bay, Hong Kong ra khỏi khu quá cảnh)."
    return f
