"""Build budget data layer: tools/budget/research/*.json + tools/budget/rates.py
→ budget/data/sources.js, budget/data/costs.js, budget/data/facts.js

Dùng:  python -I tools/budget/build_budget_data.py

- research/*.json: kết quả nghiên cứu thô theo chủ đề (visa, flights, accommodation,
  transport, daily, legacy). Mỗi file có `sources[]` và `items[]` (+ trường riêng).
- rates.py: RATES (đơn giá mô hình, mỗi cái có method + inputs) và FACTS (văn bản
  biên tập cho slide), EXTRA_SOURCES / EXTRA_ITEMS (bổ sung thủ công có nguồn).
Build là idempotent; chỉ ghi lại 3 file đích. Không đụng tới assumptions.js / scenarios.js.
"""
import importlib.util
import io
import json
import os
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
RESEARCH = os.path.join(HERE, "research")
OUT = os.path.join(ROOT, "budget", "data")

FIELDS = ["id", "phase", "category", "item_name", "description", "currency", "original_price_min", "original_price_max",
          "unit", "quantity", "party_size", "shared_or_individual", "source_name", "source_url", "source_type", "verified_at",
          "travel_date_or_period", "conditions", "confidence", "verification_status", "notes"]
SRC_FIELDS = ["source_id", "topic", "provider", "url", "access_status", "verified_at", "validity_period", "source_type",
              "confidence", "affected_cost_items", "notes"]
STATUSES = ["OFFICIAL_VERIFIED", "LIVE_QUOTE", "THIRD_PARTY_VERIFIED", "HISTORICAL", "DERIVED_ESTIMATE", "ASSUMPTION", "UNVERIFIED", "UNAVAILABLE"]

spec = importlib.util.spec_from_file_location("rates", os.path.join(HERE, "rates.py"))
rates_mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rates_mod)

sources, items, raw = {}, {}, {}
warnings = []
for fn in sorted(os.listdir(RESEARCH)):
    if not fn.endswith(".json"):
        continue
    with open(os.path.join(RESEARCH, fn), encoding="utf-8") as f:
        data = json.load(f)
    topic = fn[:-5]
    raw[topic] = data
    for s in data.get("sources", []):
        sid = s.get("source_id")
        if not sid:
            warnings.append(f"{fn}: nguồn không có source_id")
            continue
        if sid in sources:
            warnings.append(f"{fn}: trùng source_id {sid}")
        sources[sid] = {k: s.get(k) for k in SRC_FIELDS} | {k: v for k, v in s.items() if k not in SRC_FIELDS}
    lists = [data.get("items", [])] + [data.get(k, []) for k in ("baggage_fees",) if isinstance(data.get(k), list)]
    for lst in lists:
        for it in lst:
            iid = it.get("id")
            if not iid:
                warnings.append(f"{fn}: mục không có id")
                continue
            if iid in items:
                warnings.append(f"{fn}: trùng id {iid} (giữ bản đầu)")
                continue
            items[iid] = dict(it, _topic=topic)

for s in getattr(rates_mod, "EXTRA_SOURCES", []):
    sources[s["source_id"]] = {k: s.get(k) for k in SRC_FIELDS} | s
for it in getattr(rates_mod, "EXTRA_ITEMS", []):
    items[it["id"]] = dict(it, _topic="extra")

# chuẩn hóa bằng chứng: đủ 21 trường; điền source_name/url/type từ registry nếu thiếu
for iid, it in items.items():
    src = sources.get(it.get("source_id")) or {}
    it.setdefault("source_name", src.get("provider"))
    it.setdefault("source_url", src.get("url"))
    it.setdefault("source_type", src.get("source_type"))
    if not it.get("source_url") and src.get("url"):
        it["source_url"] = src["url"]
    for k in FIELDS:
        it.setdefault(k, None)
    if str(it.get("source_url") or "").startswith("search:") and it["verification_status"] in ("OFFICIAL_VERIFIED", "LIVE_QUOTE", "THIRD_PARTY_VERIFIED"):
        # chỉ thấy trong đoạn trích kết quả tìm kiếm — không có trang nguồn mở được → không trình bày như fact
        it["notes"] = (it.get("notes") or "") + f" [Hạ từ {it['verification_status']} xuống UNVERIFIED: chỉ có đoạn trích tìm kiếm '{it['source_url'][7:]}', không có link trang nguồn.]"
        it["verification_status"] = "UNVERIFIED"
        it["source_url"] = None
    if it["verification_status"] not in STATUSES:
        warnings.append(f"{iid}: status lạ {it['verification_status']!r} → UNVERIFIED")
        it["verification_status"] = "UNVERIFIED"
    it.pop("_topic", None)

# đơn giá mô hình
RATES = rates_mod.build_rates(items, raw) if hasattr(rates_mod, "build_rates") else rates_mod.RATES
for rid, r in RATES.items():
    r.setdefault("id", rid)
    for i in r.get("inputs", []):
        if i not in items:
            warnings.append(f"rate {rid}: input không tồn tại {i}")
    for s in r.get("source_ids", []):
        if s not in sources:
            warnings.append(f"rate {rid}: source không tồn tại {s}")
FACTS = rates_mod.build_facts(items, raw) if hasattr(rates_mod, "build_facts") else rates_mod.FACTS


def js(name, obj, header):
    body = json.dumps(obj, ensure_ascii=False, indent=1)
    return f"// {header}\n// SINH TỰ ĐỘNG bởi tools/budget/build_budget_data.py — đừng sửa tay; sửa research/*.json hoặc rates.py rồi build lại.\nwindow.{name} = {body};\n"


os.makedirs(OUT, exist_ok=True)
src_list = sorted(sources.values(), key=lambda s: s["source_id"])
with open(os.path.join(OUT, "sources.js"), "w", encoding="utf-8", newline="\n") as f:
    f.write(js("budgetSources", src_list, "LỚP DỮ LIỆU NGÂN SÁCH — Registry nguồn"))
with open(os.path.join(OUT, "costs.js"), "w", encoding="utf-8", newline="\n") as f:
    f.write(js("budgetCostItems", sorted(items.values(), key=lambda i: i["id"]), "LỚP DỮ LIỆU NGÂN SÁCH — Bằng chứng giá (mỗi mục 21 trường schema)"))
    f.write("\n")
    f.write(js("budgetRates", dict(sorted(RATES.items())), "LỚP DỮ LIỆU NGÂN SÁCH — Đơn giá mô hình (low/typ/high, method, inputs → budgetCostItems)"))
with open(os.path.join(OUT, "facts.js"), "w", encoding="utf-8", newline="\n") as f:
    f.write(js("budgetFacts", FACTS, "LỚP DỮ LIỆU NGÂN SÁCH — Quy định, kết luận nghiên cứu, ghi chú slide"))

by_status = {}
for it in items.values():
    by_status[it["verification_status"]] = by_status.get(it["verification_status"], 0) + 1
rs = {}
for r in RATES.values():
    rs[r["status"]] = rs.get(r["status"], 0) + 1
print(f"Nguồn: {len(src_list)} · Bằng chứng: {len(items)} {by_status} · Đơn giá: {len(RATES)} {rs}")
for w in warnings:
    print("WARN", w)
