# -*- coding: utf-8 -*-
"""
BƯỚC 2 của pipeline ảnh — ghi lại lựa chọn đã duyệt bằng mắt thành tools/images/selection.json.

    python -I tools/images/make_selection.py

PICKS  : ID -> số thứ tự ứng viên trong candidates.json (đã xem trên contact sheet ngày 2026-11-11).
MANUAL : ID -> (tên file Commons, vì sao đúng địa điểm) cho các nơi phải tìm riêng theo tên tiếng Nhật.
SKIP   : ID -> lý do KHÔNG dùng ảnh nào (ứng viên là nơi khác / chỉ là khu vực xung quanh / không có ảnh tự do).
Địa điểm không nằm trong PICKS / MANUAL sẽ không có ảnh trong deck — không bao giờ mượn ảnh nơi khác.
"""
import json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.stdout.reconfigure(encoding="utf-8", errors="replace")

PICKS = {
    # Nara
    "NAR-03": 0, "NAR-04": 0, "NAR-05": 0, "NAR-06": 0, "NAR-07": 2, "NAR-08": 1, "NAR-09": 1, "NAR-10": 0, "NAR-11": 1, "NAR-12": 0, "NAR-13": 6,
    # Osaka
    "OSA-02": 0, "OSA-03": 0, "OSA-07": 0, "OSA-08": 0, "OSA-09": 1, "OSA-10": 0, "OSA-11": 0, "OSA-12": 0, "OSA-14": 0, "OSA-15": 1, "OSA-16": 3,
    "OSA-17": 0, "OSA-18": 0, "OSA-19": 1, "OSA-20": 2, "OSA-21": 4, "OSA-22": 0, "OSA-23": 0,
    # Ishikawa
    "ISH-01": 1, "ISH-02": 0, "ISH-04": 0, "ISH-05": 0, "ISH-06": 0, "ISH-07": 0, "ISH-08": 4, "ISH-09": 0, "ISH-10": 2, "ISH-11": 0, "ISH-12": 2, "ISH-13": 1,
    # Kanazawa
    "KNZ-11": 0, "KNZ-13": 0, "KNZ-14": 0, "KNZ-17": 0, "KNZ-18": 0, "KNZ-19": 1, "KNZ-20": 4,
    # Fukui
    "FUK-02": 0, "FUK-03": 0, "FUK-04": 0, "FUK-05": 1, "FUK-07": 1, "FUK-08": 1, "FUK-09": 1, "FUK-11": 1, "FUK-12": 0,
    # Kyoto
    "KYO-02": 0, "KYO-06": 1, "KYO-07": 3, "KYO-08": 0, "KYO-09": 0, "KYO-10": 0, "KYO-13": 0, "KYO-14": 0, "KYO-15": 1, "KYO-16": 1, "KYO-17": 1,
    "KYO-18": 0, "KYO-19": 1, "KYO-20": 2, "KYO-21": 5, "KYO-22": 0, "KYO-26": 0, "KYO-28": 0, "KYO-30": 1, "KYO-31": 3, "KYO-32": 3, "KYO-34": 3,
    "KYO-35": 0, "KYO-36": 2, "KYO-37": 0, "KYO-38": 1, "KYO-40": 1, "KYO-42": 2, "KYO-43": 1, "KYO-44": 2, "KYO-45": 0, "KYO-46": 1, "KYO-47": 2,
    "KYO-48": 0, "KYO-49": 0, "KYO-51": 0,
}
MANUAL = {
    "NAR-01": ("Isuien Nara17n4592.jpg", "ảnh đại diện ja.wikipedia «依水園» (tọa độ bài viết cách tọa độ Google Maps ~50 m) — ứng viên tự động chỉ ra tòa Neiraku Museum"),
    "OSA-04": ("Daimaru shinsaibashi 20151229b.JPG", "Commons search «大丸心斎橋店»: mô tả file «大丸心斎橋店本館の心斎橋筋側外観»"),
    "FUK-10": ("九頭竜湖 (KUZURYUKO).jpg", "Commons search «九頭竜湖»: file tên 九頭竜湖, chụp 2015-11-03 mùa lá đỏ — ứng viên tự động chỉ ra ga 九頭竜湖駅 nên bỏ"),
    "KNZ-12": ("寺島蔵人邸001.jpg", "Commons search «寺島蔵人邸»: tên + mô tả file «寺島蔵人邸» — ứng viên tự động là khu 長町武家屋敷跡 (nơi khác) nên bỏ"),
    "KNZ-16": ("Garden of Oyama Shrine.JPG", "Commons search «尾山神社 神苑»: mô tả file «尾山神社・神苑»"),
    "KYO-03": ("嵐山祐齋亭的圓窗房.jpg", "Commons search «祐斎亭»: tên file 嵐山祐齋亭, mô tả «Somekobo Yumeyusai, Arashiyama, Kyoto»"),
    "KYO-29": ("Ippodo tea - Kyoto - Dec 31 2021 various.jpeg", "Commons search «一保堂茶舗»: mô tả file «一保堂茶舗本店 (ippodo, Kyoto)»"),
}
SKIP = {
    "NAR-02": "ứng viên là núi 室生山, không phải 室生山上公園芸術の森",
    "OSA-01": "chỉ khớp khu Shinsaibashi, không có ảnh của quán", "OSA-05": "không có ảnh tự do", "OSA-06": "thực thể Wikidata có nhưng không có ảnh",
    "OSA-13": "chỉ khớp khu Namba", "ISH-03": "không có ảnh tự do",
    "KNZ-01": "chỉ khớp thành phố Kanazawa", "KNZ-02": "không có", "KNZ-03": "không có", "KNZ-04": "ảnh BOOKOFF là chi nhánh khác", "KNZ-05": "không có",
    "KNZ-06": "không có", "KNZ-07": "không có", "KNZ-08": "chỉ khớp thành phố Kanazawa", "KNZ-09": "kết quả tìm không liên quan", "KNZ-10": "không có", "KNZ-15": "không có",
    "FUK-01": "không có", "FUK-06": "ảnh tìm được là Kazurabashi ở Iya (Tokushima) — nơi khác",
    "KYO-01": "thực thể Wikidata có nhưng không có ảnh", "KYO-04": "không có", "KYO-05": "kết quả «Azalea Hill» không phải địa điểm này", "KYO-11": "không có", "KYO-12": "không có",
    "KYO-23": "không có", "KYO-24": "chỉ khớp thành phố Kyoto", "KYO-25": "chỉ khớp thành phố Kyoto", "KYO-27": "chỉ khớp thành phố Kyoto", "KYO-33": "chỉ khớp ga 京都河原町 / chi nhánh Đài Bắc",
    "KYO-39": "kết quả tìm không liên quan", "KYO-41": "không có", "KYO-50": "không có",
}

cands = {r["id"]: r for r in json.load(open(os.path.join(HERE, "candidates.json"), encoding="utf-8"))}
sel = {"_readme": "Sinh bởi make_selection.py — ID -> file Wikimedia Commons đã duyệt + căn cứ khớp địa điểm. '_skipped' = địa điểm cố ý không dùng ảnh và lý do."}
for lid in sorted(cands):
    if lid in MANUAL:
        sel[lid] = {"file": MANUAL[lid][0], "basis": MANUAL[lid][1]}
    elif lid in PICKS:
        c = cands[lid]["candidates"][PICKS[lid]]
        basis = (cands[lid]["match_basis"] + " · " if cands[lid]["match_basis"] else "") + c["how"]
        if c.get("gps_km") is not None: basis += f" · GPS của ảnh cách địa điểm {c['gps_km']} km"
        if not cands[lid]["match_basis"] and c.get("description"): basis += f" · mô tả file: «{c['description'][:90]}»"
        sel[lid] = {"file": c["file"], "basis": basis}
    elif lid not in SKIP:
        print("CHƯA QUYẾT:", lid, cands[lid]["name_en"])
sel["_skipped"] = SKIP
json.dump(sel, open(os.path.join(HERE, "selection.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len([k for k in sel if not k.startswith("_")]), "địa điểm có ảnh ·", len(SKIP), "bỏ qua có lý do")
