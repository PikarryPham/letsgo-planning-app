"""Kiểm toán lại file Excel cũ `Plan NB 6N5Đ.xlsx` (chỉ đọc, không ghi).

Dùng:  python -I tools/budget/audit_legacy_xlsx.py ["Plan NB 6N5Đ.xlsx"] [--dump]

In ra các phép kiểm tra đã nêu trong docs/budget/LEGACY_DATA_AUDIT.md:
  - tổng Ngân sách!J19 và Tổng quan!B6, lý do chênh lệch (phạm vi công thức)
  - tổng mức thấp / giữa / cao / "chuẩn bị" theo tỷ giá trong Tổng quan!B3
  - phần dự phòng bị tính trùng
--dump in thêm toàn bộ ô có dữ liệu (công thức + giá trị cache).
"""
import io
import re
import sys

import openpyxl

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
args = [a for a in sys.argv[1:] if not a.startswith("--")]
path = args[0] if args else "Plan NB 6N5Đ.xlsx"
wb_f = openpyxl.load_workbook(path, data_only=False)
wb_v = openpyxl.load_workbook(path, data_only=True)

if "--dump" in sys.argv:
    for ws in wb_f.worksheets:
        wv = wb_v[ws.title]
        print(f"\n#### {ws.title} ({ws.dimensions})")
        for row in ws.iter_rows():
            cells = []
            for c in row:
                if c.value is None:
                    continue
                if isinstance(c.value, str) and c.value.startswith("="):
                    cells.append(f"{c.coordinate}={c.value!r} -> {wv[c.coordinate].value!r}")
                else:
                    cells.append(f"{c.coordinate}:{c.value!r}")
            if cells:
                print(" | ".join(cells))

ns_f, ns_v = wb_f["Ngân sách"], wb_v["Ngân sách"]
tq_f, tq_v = wb_f["Tổng quan"], wb_v["Tổng quan"]
rate = tq_v["B3"].value
buf = tq_v["B4"].value
print(f"Tỷ giá Tổng quan!B3 = {rate} VND/JPY (không nguồn), buffer B4 = {buf}")

rows = []
for r in range(5, ns_f.max_row + 1):
    grp = ns_v[f"B{r}"].value
    cur = ns_v[f"E{r}"].value
    lo, hi = ns_v[f"F{r}"].value, ns_v[f"G{r}"].value
    if grp and cur in ("VND", "JPY") and hi is not None:
        rows.append((r, ns_v[f"A{r}"].value, grp, cur, lo or 0, hi, ns_v[f"J{r}"].value))
conv = lambda cur, x: x * rate if cur == "JPY" else x
low = sum(conv(c, lo) for _, _, _, c, lo, _, _ in rows)
high = sum(conv(c, hi) for _, _, _, c, _, hi, _ in rows)
print(f"Số dòng chi phí: {len(rows)} (dòng {rows[0][0]}–{rows[-1][0]})")
print(f"Tổng thấp  = {low:,.0f}\nTổng giữa  = {(low + high) / 2:,.0f}\nTổng cao   = {high:,.0f}\nChuẩn bị   = cao × (1+buffer) = {high * (1 + buf):,.0f}")

j19 = ns_v["J19"].value
print(f"\nNgân sách!J19 {ns_f['J19'].value} -> {j19:,.0f}")
b6 = tq_f["B6"].value
print(f"Tổng quan!B6 {b6} -> {tq_v['B6'].value:,.0f}")
m = re.search(r"\$J\$(\d+):\$J\$(\d+)", b6)
if m:
    a, b = int(m.group(1)), int(m.group(2))
    first = rows[0][0]
    rng = sum((ns_v[f"J{r}"].value or 0) for r in range(a, b + 1) if isinstance(ns_v[f"J{r}"].value, (int, float)))
    print(f"  phạm vi J{a}:J{b} = {rng:,.0f}")
    if a > first:
        print(f"  LỖI: bỏ sót dòng {first}..{a - 1} ({sum(x[6] for x in rows if x[0] < a):,.0f})")
    if a <= 19 <= b:
        print(f"  LỖI: phạm vi chứa ô tổng J19 ({j19:,.0f}) → tính trùng")

cont = [x for x in rows if "Dự phòng" in str(x[2])]
print(f"\nDòng dự phòng riêng: {len(cont)} dòng, sau buffer = {sum(x[6] for x in cont):,.0f}")
print(f"Buffer {buf:.0%} trên mọi dòng = {high * buf:,.0f}  → dự phòng bị chồng lớp")
opt = [x for x in rows if any(k in str(x[2]) for k in ("Mua sắm", "Quà", "Giải trí"))]
print(f"Khoản tùy chọn (mua sắm / quà / giải trí) sau buffer = {sum(x[6] for x in opt):,.0f}")
visa = [x for x in rows if "Visa" in str(x[2])]
print(f"Visa sau buffer = {sum(x[6] for x in visa):,.0f} (tính riêng ngoài trần 30–35 triệu)")
