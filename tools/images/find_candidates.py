# -*- coding: utf-8 -*-
"""
BƯỚC 1 của pipeline ảnh — tìm ảnh ứng viên trên Wikimedia Commons cho từng địa điểm.

    python -I tools/images/find_candidates.py [--only OSA-21,KYO-22] [--thumbs <dir>]

    --only ID,ID  chỉ tìm lại các địa điểm này (giữ kết quả cũ của phần còn lại)
    --thumbs DIR  tải ảnh thu nhỏ 330px của mọi ứng viên vào DIR (để dựng contact sheet duyệt bằng mắt)

Nguồn duy nhất: Wikimedia Commons (ảnh giấy phép tự do, có tác giả + giấy phép). Cách khớp địa điểm
↔ ảnh luôn được ghi lại (match_basis):
  1. Wikidata Query Service: thực thể có tọa độ (P625) quanh tọa độ Google Maps của địa điểm VÀ
     nhãn ja/en khớp TÊN  → ảnh P18, ảnh đại diện bài Wikipedia ja/en, file trong Commons category (P373)
  2. Wikidata: thực thể có nhãn trùng chính xác tên ja/en và tọa độ nằm gần địa điểm
  3. Commons full-text search theo tên chính xác (trong ngoặc kép) — chỉ khi 1–2 không ra
Không khớp tên + vị trí => KHÔNG có ứng viên (deck hiển thị ô màu theo loại, không mượn ảnh nơi khác).

Kết quả: tools/images/candidates.json (chưa phải lựa chọn cuối — xem selection.json + build_images.py).
API MediaWiki giới hạn tần suất với client ẩn danh → các lời gọi được gộp lô và giãn nhịp.
"""
import json, math, os, re, sys, threading, time, unicodedata, urllib.parse, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(os.path.dirname(__file__), "candidates.json")
UA = "JapanTravelPlanDeck/1.4 (static personal travel-planning deck; Wikimedia Commons image lookup; low volume)"
AREA_CATS = {"Mountain", "Nature", "Lake", "Park", "Scenic View", "Coast", "Historic Area", "Autumn Foliage"}
AUTUMN_RE = re.compile(r"紅葉|黄葉|もみじ|autumn|fall[ _]|momiji|koyo|kōyō|november|11月|秋", re.I)
_lock = threading.Lock(); _last = [0.0]


def get(url, params=None, binary=False, tries=5, pace=1.5):
    """HTTP qua curl (urllib bị dịch vụ Wikimedia xếp vào nhóm giới hạn rất chặt). Mọi lời gọi API / WDQS
    đi tuần tự và giãn nhịp `pace` giây; chỉ tải ảnh (binary) mới chạy song song. Tôn trọng 429."""
    import subprocess
    for i in range(tries):
        if not binary:
            with _lock:
                wait = pace - (time.time() - _last[0])
                if wait > 0: time.sleep(wait)
                _last[0] = time.time()
        cmd = ["curl", "-sS", "-L", "-m", "90", "-A", UA, "-w", "\n%{http_code}"]
        if params:
            qs = urllib.parse.urlencode(params)
            cmd += (["-G"] if len(qs) < 1800 else []) + ["--data", qs]
        if not binary: cmd += ["-H", "Accept: application/json"]
        r = subprocess.run(cmd + [url], capture_output=True)
        body, _, code = r.stdout.rpartition(b"\n")
        code = code.decode("ascii", "replace").strip()
        if r.returncode == 0 and code == "200":
            return body if binary else json.loads(body.decode("utf-8"))
        if i < tries - 1:
            time.sleep(45 if code == "429" else 4 * (i + 1)); continue
        raise RuntimeError(f"HTTP {code or r.returncode} {url[:80]}")


def load_locations():
    txt = open(os.path.join(ROOT, "data", "locations.js"), encoding="utf-8").read()
    txt = txt[txt.index("window.locationsData"):]
    txt = txt[txt.index("["):].rstrip().rstrip(";")
    return json.loads(txt)


def norm(s):
    s = unicodedata.normalize("NFKD", s or "")
    s = "".join(c for c in s if not unicodedata.combining(c)).lower()
    return re.sub(r"[\s\-‐–—_・･,.'’\"()（）\[\]【】「」/]", "", s)


def km(a, b, c, d):
    p = math.pi / 180
    x = (d - b) * p * math.cos((a + c) / 2 * p); y = (c - a) * p
    return 6371 * math.hypot(x, y)


def name_keys(l):
    """Các biến thể tên dùng để khớp (đã chuẩn hóa)."""
    keys = set()
    for raw in (l.get("name_ja"), l.get("name_en"), l.get("name_saved")):
        if not raw: continue
        keys.add(norm(raw))
        for part in re.split(r"[（(]", raw):          # "渉成園 (枳殻邸)" -> 渉成園
            keys.add(norm(part.strip(" )）")))
        if raw == l.get("name_ja"):
            for part in re.split(r"\s+", raw):         # "名勝 養浩館庭園" -> 養浩館庭園 (chỉ tên tiếng Nhật, >= 4 ký tự,
                if len(norm(part)) >= 4 and not part.isascii(): keys.add(norm(part))   # để "Animate Kyoto" không khớp nhầm thành phố Kyoto)
    return {k for k in keys if len(k) >= 2}


def match(l, labels):
    """exact = nhãn trùng một biến thể tên; partial = nhãn nằm trong tên hoặc ngược lại (>=3 ký tự)."""
    keys = name_keys(l); best = None
    for lab in labels:
        n = norm(lab)
        if len(n) < 2: continue
        if n in keys: return "exact", lab
        for k in keys:
            if len(n) >= 3 and len(k) >= 3 and (n in k or k in n):
                best = ("partial", lab)
    return best or (None, None)


def sparql(q):
    r = get("https://query.wikidata.org/sparql", {"query": q, "format": "json"})
    return [{k: v["value"] for k, v in b.items()} for b in r["results"]["bindings"]]


OPT = """OPTIONAL { ?item rdfs:label ?lja FILTER(LANG(?lja)="ja") } OPTIONAL { ?item rdfs:label ?len FILTER(LANG(?len)="en") }
  OPTIONAL { ?item wdt:P18 ?img } OPTIONAL { ?item wdt:P373 ?cat }
  OPTIONAL { ?ja schema:about ?item ; schema:isPartOf <https://ja.wikipedia.org/> } OPTIONAL { ?en schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> }"""


def rows_to_entities(rows):
    ents = {}
    for r in rows:
        q = r["item"].rsplit("/", 1)[1]
        e = ents.setdefault(q, {"qid": q, "labels": [], "p18": [], "p373": None, "ja": None, "en": None, "dist": float(r["dist"]) if "dist" in r else None, "coord": None})
        for k in ("lja", "len"):
            if r.get(k) and r[k] not in e["labels"]: e["labels"].append(r[k])
        if r.get("img"):
            f = urllib.parse.unquote(r["img"].rsplit("/", 1)[1]).replace("_", " ")
            if f not in e["p18"]: e["p18"].append(f)
        if r.get("cat"): e["p373"] = r["cat"]
        for k in ("ja", "en"):
            if r.get(k): e[k] = urllib.parse.unquote(r[k].rsplit("/", 1)[1]).replace("_", " ")
        if r.get("loc"):
            m = re.match(r"Point\(([-\d.]+) ([-\d.]+)\)", r["loc"])
            if m: e["coord"] = (float(m.group(2)), float(m.group(1)))
    return ents


def find_entity(l):
    lat, lng = float(l["latitude"]), float(l["longitude"])
    area = l.get("category") in AREA_CATS
    radius = 3.0 if area else 0.7
    # bước a: chỉ lấy nhãn quanh tọa độ (truy vấn nhẹ); bước b (detail) mới lấy P18 / category / sitelink của thực thể đã khớp
    rows = sparql(f"""SELECT ?item ?dist ?lja ?len WHERE {{
  SERVICE wikibase:around {{ ?item wdt:P625 ?loc . bd:serviceParam wikibase:center "Point({lng} {lat})"^^geo:wktLiteral ; wikibase:radius "{radius}" ; wikibase:distance ?dist . }}
  OPTIONAL {{ ?item rdfs:label ?lja FILTER(LANG(?lja)="ja") }} OPTIONAL {{ ?item rdfs:label ?len FILTER(LANG(?len)="en") }} }} ORDER BY ?dist LIMIT 6000""")
    best = None
    for e in rows_to_entities(rows).values():
        kind, lab = match(l, e["labels"])
        if not kind: continue
        score = (0 if kind == "exact" else 1, e["dist"])
        if best is None or score < best[0]:
            best = (score, e, f"Wikidata {e['qid']} «{lab}» khớp tên ({'chính xác' if kind == 'exact' else 'một phần'}), cách tọa độ Google Maps {e['dist'] * 1000:.0f} m", kind)
    def detail(e):
        d = rows_to_entities(sparql(f"SELECT ?item ?lja ?len ?img ?cat ?ja ?en WHERE {{ VALUES ?item {{ wd:{e['qid']} }} {OPT} }}")).get(e["qid"])
        if d: d["dist"] = e["dist"]
        return d or e
    if best and best[3] == "exact": return detail(best[1]), best[2], "exact"
    # nhãn trùng chính xác + tọa độ gần
    vals = " ".join(f'"{n}"@{lg}' for n, lg in ((l.get("name_ja"), "ja"), (l.get("name_en"), "en")) if n and '"' not in n)
    if vals:
        rows = sparql(f"""SELECT ?item ?loc ?lja ?len ?img ?cat ?ja ?en WHERE {{ VALUES ?name {{ {vals} }} ?item rdfs:label ?name ; wdt:P625 ?loc . {OPT} }} LIMIT 200""")
        for e in rows_to_entities(rows).values():
            if not e["coord"]: continue
            d = km(lat, lng, e["coord"][0], e["coord"][1])
            if d <= (25 if area else 2):
                return e, f"Wikidata {e['qid']} «{(e['labels'] or [''])[0]}» nhãn trùng chính xác tên, tọa độ P625 cách {d * 1000:.0f} m", "exact"
    if best: return detail(best[1]), best[2], "partial"
    return None, None, None


def page_images(lang, titles):
    out = {}
    for i in range(0, len(titles), 50):
        r = get(f"https://{lang}.wikipedia.org/w/api.php", {"action": "query", "prop": "pageimages", "piprop": "name", "pilimit": 50, "titles": "|".join(titles[i:i + 50]), "format": "json"})
        q = r.get("query", {}); back = {n["to"]: n["from"] for n in q.get("normalized", [])}
        for p in (q.get("pages") or {}).values():
            if p.get("pageimage"): out[back.get(p["title"], p["title"])] = out[p["title"]] = p["pageimage"].replace("_", " ")
    return out


def category_files(cat, limit=80):
    r = get("https://commons.wikimedia.org/w/api.php", {"action": "query", "list": "categorymembers", "cmtitle": "Category:" + cat, "cmtype": "file", "cmlimit": limit, "format": "json"})
    return [m["title"][5:] for m in r.get("query", {}).get("categorymembers", [])]


def commons_search(q, limit=6):
    r = get("https://commons.wikimedia.org/w/api.php", {"action": "query", "list": "search", "srsearch": q + " filetype:bitmap", "srnamespace": 6, "srlimit": limit, "format": "json"})
    return [m["title"][5:] for m in r.get("query", {}).get("search", [])]


def image_info(files):
    out = {}
    for i in range(0, len(files), 45):
        r = get("https://commons.wikimedia.org/w/api.php", {"action": "query", "prop": "imageinfo", "titles": "|".join("File:" + f for f in files[i:i + 45]),
                "iiprop": "url|size|mime|extmetadata", "iiurlwidth": 330, "iiextmetadatafilter": "Artist|LicenseShortName|LicenseUrl|ImageDescription|DateTimeOriginal|GPSLatitude|GPSLongitude", "format": "json"})
        q = r.get("query", {})
        back = {n["to"]: n["from"] for n in q.get("normalized", [])}
        for p in (q.get("pages") or {}).values():
            ii = (p.get("imageinfo") or [None])[0]
            if not ii: continue
            em = ii.get("extmetadata") or {}
            g = lambda k: re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", str((em.get(k) or {}).get("value", "") or ""))).strip()
            t = p["title"]; key = back.get(t, t)[5:]
            try: gps = [float(g("GPSLatitude")), float(g("GPSLongitude"))] if g("GPSLatitude") and g("GPSLongitude") else None
            except ValueError: gps = None
            out[key] = out[t[5:]] = {"file": t[5:], "width": ii.get("width"), "height": ii.get("height"), "mime": ii.get("mime"), "thumb": ii.get("thumburl"),
                        "page": ii.get("descriptionurl"), "artist": g("Artist")[:160], "license": g("LicenseShortName"), "license_url": g("LicenseUrl"),
                        "description": g("ImageDescription")[:300], "date": g("DateTimeOriginal")[:40], "gps": gps}
    return out


def main():
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    only = None; thumbs = None
    a = sys.argv[1:]
    if "--only" in a: only = set(a[a.index("--only") + 1].split(","))
    if "--thumbs" in a: thumbs = a[a.index("--thumbs") + 1]; os.makedirs(thumbs, exist_ok=True)
    prev = {r["id"]: r for r in json.load(open(OUT, encoding="utf-8"))} if os.path.exists(OUT) else {}
    locs = load_locations(); todo = [l for l in locs if not only or l["id"] in only]

    # 1–2. thực thể Wikidata (WDQS — dịch vụ riêng, không dính giới hạn của API MediaWiki)
    def ent(l):
        try: return l["id"], find_entity(l)
        except Exception as e: print("  WDQS lỗi", l["id"], e, flush=True); return l["id"], (None, None, None)
    with ThreadPoolExecutor(1) as ex: found = dict(ex.map(ent, todo))
    print("thực thể:", sum(1 for v in found.values() if v[0]), "/", len(todo), flush=True)

    # ảnh đại diện Wikipedia (gộp lô)
    pim = {lg: page_images(lg, sorted({v[0][lg] for v in found.values() if v[0] and v[0][lg]})) for lg in ("ja", "en")}
    cands = {}
    for l in todo:
        e, basis, kind = found[l["id"]]; c = []
        add = lambda f, how: f and all(f != x[0] for x in c) and c.append((f, how))
        if e:
            for f in e["p18"]: add(f, "Wikidata P18")
            if e["ja"]: add(pim["ja"].get(e["ja"]), f"ảnh đại diện ja.wikipedia «{e['ja']}»")
            if e["en"]: add(pim["en"].get(e["en"]), f"ảnh đại diện en.wikipedia «{e['en']}»")
        cands[l["id"]] = c
    # Commons category (thêm lựa chọn, ưu tiên ảnh mùa thu) + full-text search cho nơi chưa có gì
    for n, l in enumerate(todo):
        e, basis, kind = found[l["id"]]; c = cands[l["id"]]
        add = lambda f, how: f and all(f != x[0] for x in c) and c.append((f, how))
        try:
            if e and e["p373"]:
                files = [f for f in category_files(e["p373"]) if re.search(r"\.jpe?g$", f, re.I)]
                aut = [f for f in files if AUTUMN_RE.search(f)][:3]
                rest = [f for f in files if f not in aut]; step = max(1, len(rest) // 4)
                for f in aut + rest[::step][:5 - len(aut)]: add(f, f"Commons category «{e['p373']}»")
            if len(c) < 3:
                for name in (l.get("name_ja"), l.get("name_en")):
                    if not name: continue
                    for f in commons_search(f'"{name}"', 5): add(f, f"Commons search \"{name}\"")
                    if len(c) >= 5: break
        except Exception as ex_:
            print("  API lỗi", l["id"], ex_, flush=True)
        print(f"{n + 1}/{len(todo)} {l['id']} {len(c)} file", flush=True)
    info = image_info(sorted({f for c in cands.values() for f, _ in c}))

    res = []
    for l in locs:
        if l["id"] not in cands:
            if l["id"] in prev: res.append(prev[l["id"]])
            continue
        e, basis, kind = found[l["id"]]; out = []
        for f, how in cands[l["id"]]:
            ii = info.get(f) or info.get(f.replace("_", " "))
            if not ii or ii["mime"] != "image/jpeg" or (ii["width"] or 0) < 900: continue
            d = km(float(l["latitude"]), float(l["longitude"]), ii["gps"][0], ii["gps"][1]) if ii["gps"] else None
            out.append(dict(ii, how=how, gps_km=round(d, 2) if d is not None else None, autumn=bool(AUTUMN_RE.search(f + " " + ii["description"]))))
        res.append({"id": l["id"], "name_en": l.get("name_en"), "name_ja": l.get("name_ja"), "category": l.get("category"),
                    "entity": e and {"qid": e["qid"], "labels": e["labels"][:4], "commons_category": e["p373"], "jawiki": e["ja"], "enwiki": e["en"]},
                    "entity_match": kind, "match_basis": basis, "candidates": out[:8]})
    json.dump(res, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("xong:", len(res), "địa điểm;", sum(1 for r in res if r["candidates"]), "có ứng viên", flush=True)
    if thumbs:
        jobs = [(os.path.join(thumbs, f"{r['id']}_{i}.jpg"), c["thumb"]) for r in res for i, c in enumerate(r["candidates"]) if c.get("thumb") and (not only or r["id"] in only)]

        def dl(j):
            try: open(j[0], "wb").write(get(j[1], binary=True))
            except Exception as e: print("   thumb lỗi", j[0], e, flush=True)
        with ThreadPoolExecutor(3) as ex: list(ex.map(dl, jobs))
        print("thumbs:", len(jobs))


if __name__ == "__main__":
    main()
