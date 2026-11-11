# -*- coding: utf-8 -*-
"""
BƯỚC 3 của pipeline ảnh — tải ảnh đã chọn và sinh data/images.js.

    python -I tools/images/build_images.py [--force]

Đầu vào : tools/images/selection.json   { "<ID>": { "file": "<tên file trên Wikimedia Commons>",
                                                    "basis": "<vì sao biết ảnh đúng địa điểm>",
                                                    "focus": "50% 30%" (tùy chọn, object-position) } }
          Địa điểm không có trong selection.json => không có ảnh (deck hiện ô màu theo loại).
Đầu ra  : assets/photos/<ID>.jpg         cạnh dài tối đa 960 px (ảnh chi tiết / ảnh lớn)
          assets/photos/thumb/<ID>.jpg   rộng tối đa 520 px (card, lưới ảnh)
          data/images.js                 window.locationImagesData — KHÔNG sửa tay file này
Tác giả + giấy phép lấy trực tiếp từ metadata của Commons tại thời điểm build và được hiển thị
trong deck (chú thích ảnh chi tiết + slide "Nguồn ảnh").
"""
import datetime, io, json, os, re, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageOps

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from find_candidates import get, ROOT  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
PH = os.path.join(ROOT, "assets", "photos"); TH = os.path.join(PH, "thumb")
ALLOWED = re.compile(r"^(CC BY|CC0|Public domain|PD|CC-BY|Attribution|GFDL|No restrictions|FAL|KOGL|GJSTU|OGL)", re.I)


def info(files):
    out = {}
    for i in range(0, len(files), 40):
        r = get("https://commons.wikimedia.org/w/api.php", {"action": "query", "prop": "imageinfo", "titles": "|".join("File:" + f for f in files[i:i + 40]),
                "iiprop": "url|size|mime|extmetadata", "iiurlwidth": 1280, "iiextmetadatafilter": "Artist|LicenseShortName|LicenseUrl", "format": "json"})
        q = r.get("query", {}); back = {n["to"]: n["from"] for n in q.get("normalized", [])}
        for p in (q.get("pages") or {}).values():
            ii = (p.get("imageinfo") or [None])[0]
            if not ii: continue
            em = ii.get("extmetadata") or {}
            g = lambda k: re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", (em.get(k) or {}).get("value", "") or "")).strip()
            rec = {"title": p["title"][5:], "url": ii.get("thumburl") or ii.get("url"), "source_url": ii.get("descriptionurl"),
                   "author": re.sub(r"^(User:|by )", "", g("Artist"))[:80] or "không rõ tác giả", "license": g("LicenseShortName"), "license_url": g("LicenseUrl")}
            out[p["title"][5:]] = out[back.get(p["title"], p["title"])[5:]] = rec
    return out


def main():
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    force = "--force" in sys.argv
    sel = json.load(open(os.path.join(HERE, "selection.json"), encoding="utf-8"))
    sel = {k: v for k, v in sel.items() if not k.startswith("_") and v and v.get("file")}
    os.makedirs(TH, exist_ok=True)
    meta = info(sorted({v["file"] for v in sel.values()}))
    today = datetime.date.today().isoformat(); out = {}; problems = []
    bpath = os.path.join(HERE, "built.json")   # ID -> file Commons đã tải (để lần build sau không tải lại ảnh không đổi)
    built = json.load(open(bpath, encoding="utf-8")) if os.path.exists(bpath) else {}

    def work(item):
        lid, s = item; m = meta.get(s["file"]) or meta.get(s["file"].replace("_", " "))
        if not m: return lid, None, "không tìm thấy file trên Commons"
        if not ALLOWED.match(m["license"] or ""): return lid, None, f"giấy phép không rõ: {m['license']!r}"
        big = os.path.join(PH, lid + ".jpg"); th = os.path.join(TH, lid + ".jpg")
        if force or not (os.path.exists(big) and os.path.exists(th) and built.get(lid) == m["title"]):
            im = ImageOps.exif_transpose(Image.open(io.BytesIO(get(m["url"], binary=True)))).convert("RGB")
            b = im.copy(); b.thumbnail((960, 960), Image.LANCZOS); b.save(big, "JPEG", quality=74, optimize=True, progressive=True)
            t = im.copy(); t.thumbnail((520, 520), Image.LANCZOS); t.save(th, "JPEG", quality=76, optimize=True, progressive=True)
        w, h = Image.open(big).size
        rec = {"file": f"assets/photos/{lid}.jpg", "thumb": f"assets/photos/thumb/{lid}.jpg", "w": w, "h": h, "title": m["title"], "author": m["author"],
               "license": m["license"], "license_url": m["license_url"], "source_url": m["source_url"], "source": "Wikimedia Commons", "basis": s.get("basis", ""), "retrieved": today}
        if s.get("focus"): rec["focus"] = s["focus"]
        return lid, rec, None

    with ThreadPoolExecutor(6) as ex:
        for lid, rec, err in ex.map(work, sorted(sel.items())):
            if rec: out[lid] = rec
            else: problems.append((lid, err)); print("BỎ", lid, err)
    json.dump({k: v["title"] for k, v in sorted(out.items())}, open(bpath, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    # dọn ảnh của địa điểm không còn trong selection
    for d in (PH, TH):
        for f in os.listdir(d):
            base = f.split(".")[0]
            if os.path.isfile(os.path.join(d, f)) and base not in out: os.remove(os.path.join(d, f))
    head = ("// =====================================================================\n"
            "// DATA LAYER — ẢNH ĐỊA ĐIỂM. Sinh bởi tools/images/build_images.py ngày " + today + " — KHÔNG sửa tay.\n"
            "// Nguồn: Wikimedia Commons (ảnh giấy phép tự do). Mỗi bản ghi giữ tác giả, giấy phép, link gốc và\n"
            "// 'basis' = vì sao biết ảnh đúng địa điểm (khớp tên + tọa độ). Đổi ảnh: sửa tools/images/selection.json\n"
            "// rồi chạy lại build. Địa điểm không có bản ghi = chưa có ảnh đúng nơi đó (deck hiện ô màu theo loại).\n"
            "// =====================================================================\n")
    open(os.path.join(ROOT, "data", "images.js"), "w", encoding="utf-8", newline="\n").write(head + "window.locationImagesData = " + json.dumps(out, ensure_ascii=False, indent=1) + ";\n")
    size = sum(os.path.getsize(os.path.join(dp, f)) for dp, _, fs in os.walk(PH) for f in fs)
    print(f"{len(out)} ảnh · {size / 1e6:.1f} MB · bỏ {len(problems)}")


if __name__ == "__main__":
    main()
