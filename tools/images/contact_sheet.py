# -*- coding: utf-8 -*-
"""
BƯỚC 2 (duyệt bằng mắt) — dựng contact sheet từ candidates.json + thư mục thumbnail.

    python -I tools/images/contact_sheet.py <thumb_dir> <out_dir> [rows_per_sheet]

Mỗi dòng = một địa điểm (ID + tên), mỗi ô = một ứng viên có đánh số (0,1,2…) đúng theo
thứ tự trong candidates.json; ô viền cam = ảnh có dấu hiệu mùa thu trong tên / mô tả.
Dùng để chọn số ứng viên ghi vào selection.json.
"""
import json, os, sys
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
thumbs, out = sys.argv[1], sys.argv[2]
sys.stdout.reconfigure(encoding="utf-8", errors="replace")
rows = int(sys.argv[3]) if len(sys.argv) > 3 else 11
os.makedirs(out, exist_ok=True)
data = json.load(open(os.path.join(HERE, "candidates.json"), encoding="utf-8"))
TW, TH, LAB, COLS = 150, 100, 190, 8
try:
    font = ImageFont.truetype("C:/Windows/Fonts/meiryo.ttc", 13); small = ImageFont.truetype("C:/Windows/Fonts/meiryo.ttc", 11)
except Exception:
    font = small = ImageFont.load_default()
for s in range(0, len(data), rows):
    part = data[s:s + rows]
    sheet = Image.new("RGB", (LAB + COLS * (TW + 4), len(part) * (TH + 6)), "white"); d = ImageDraw.Draw(sheet)
    for r, loc in enumerate(part):
        y = r * (TH + 6)
        d.text((4, y + 4), loc["id"], fill="black", font=font)
        d.text((4, y + 24), (loc.get("name_en") or "")[:28], fill="#333", font=small)
        d.text((4, y + 40), (loc.get("name_ja") or "")[:16], fill="#333", font=small)
        d.text((4, y + 58), f"[{loc.get('entity_match') or 'search'}] {loc.get('category')}", fill="#a33" if loc.get("entity_match") != "exact" else "#273", font=small)
        if not loc["candidates"]: d.text((LAB + 6, y + 40), "— không có ứng viên —", fill="#999", font=font)
        for i, c in enumerate(loc["candidates"][:COLS]):
            p = os.path.join(thumbs, f"{loc['id']}_{i}.jpg"); x = LAB + i * (TW + 4)
            try:
                im = Image.open(p).convert("RGB"); im.thumbnail((TW, TH)); sheet.paste(im, (x, y))
            except Exception:
                d.rectangle([x, y, x + TW, y + TH], outline="#ccc")
            if c.get("autumn"): d.rectangle([x, y, x + TW - 1, y + TH - 1], outline="#e8641a", width=3)
            d.rectangle([x, y, x + 15, y + 15], fill="black"); d.text((x + 4, y), str(i), fill="white", font=small)
    name = f"sheet_{s // rows + 1:02d}.jpg"; sheet.save(os.path.join(out, name), quality=82); print(name, part[0]["id"], "→", part[-1]["id"])
