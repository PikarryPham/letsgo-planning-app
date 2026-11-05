// VALIDATION — budget module (docs/budget/VALIDATION_REPORT.md ghi lại kết quả lần chạy gần nhất)
// Dùng:
//   node tools/budget/validate_budget.js                 # chỉ kiểm tra dữ liệu + model (không cần trình duyệt)
//   node tools/budget/validate_budget.js --browser http://127.0.0.1:9333 [shotDir]
//       # thêm: render budget/index.html, home.html, index.html trong Edge (CDP), kiểm tra lỗi console,
//       #       tràn layout từng slide (1440×900), cuộn ngang trên mobile (390×844), mô phỏng tương tác thật.
// Edge: Start-Process msedge.exe -ArgumentList '--headless=new','--remote-debugging-port=9333','--user-data-dir=C:\Temp\edgecdp','about:blank'
// playwright-core: đặt PW_MODULES trỏ tới thư mục node_modules có playwright-core.
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.join(__dirname, "..", "..");
const results = []; // { gate, check, status: PASSED|FAILED|WARN|NOT VERIFIED, detail }
const rec = (gate, check, ok, detail, warnOnly) => results.push({ gate, check, status: ok ? "PASSED" : warnOnly ? "WARN" : "FAILED", detail: detail || "" });

/* ---------- nạp dữ liệu như trình duyệt (window.*) */
const ctx = { window: {}, console };
ctx.globalThis = ctx;
vm.createContext(ctx);
const load = (rel) => vm.runInContext(fs.readFileSync(path.join(ROOT, rel), "utf8"), ctx, { filename: rel });
["data/trip.js", "data/locations.js", "budget/data/assumptions.js", "budget/data/sources.js", "budget/data/costs.js", "budget/data/scenarios.js", "budget/data/facts.js"].forEach(load);
const W = ctx.window;
const BM = require(path.join(ROOT, "budget", "model.js"));
const A = W.budgetAssumptions, R = W.budgetRates, EV = W.budgetCostItems, SRC = W.budgetSources, S = W.budgetScenarios;
S.trip_window = S.trip_window || W.tripData.window;
const M = BM.create({ rates: R, scenarios: S, assumptions: A, locations: W.locationsData });

const STATUSES = BM.STATUS_RANK;
const srcIds = new Set(SRC.map((s) => s.source_id));
const evIds = new Set(EV.map((e) => e.id));

/* ---------- DATA QUALITY / RESEARCH QUALITY */
{
  const dupS = SRC.length - srcIds.size, dupE = EV.length - evIds.size;
  rec("Research", "source_id duy nhất", dupS === 0, `${SRC.length} nguồn, trùng ${dupS}`);
  rec("Data", "id bằng chứng duy nhất", dupE === 0, `${EV.length} mục, trùng ${dupE}`);
  const srcMissing = SRC.filter((s) => !s.url || !s.verified_at || !s.source_type || !s.access_status);
  rec("Research", "mỗi nguồn có url + verified_at + source_type + access_status", srcMissing.length === 0, srcMissing.map((s) => s.source_id).join(", "));
  const FIELDS = ["id", "phase", "category", "item_name", "description", "currency", "original_price_min", "original_price_max", "unit", "quantity", "party_size", "shared_or_individual", "source_name", "source_url", "source_type", "verified_at", "travel_date_or_period", "conditions", "confidence", "verification_status", "notes"];
  const lack = EV.filter((e) => FIELDS.some((f) => !(f in e)));
  rec("Data", "mục bằng chứng đủ 21 trường schema (null được phép)", lack.length === 0, lack.slice(0, 8).map((e) => `${e.id}: thiếu ${FIELDS.filter((f) => !(f in e)).join("/")}`).join("; "));
  const badStatus = EV.filter((e) => !STATUSES.includes(e.verification_status));
  rec("Data", "verification_status hợp lệ (bằng chứng)", badStatus.length === 0, badStatus.map((e) => e.id).join(", "));
  const zeroNoFree = EV.filter((e) => (e.original_price_min === 0 || e.original_price_max === 0) && !/miễn phí|free|無料/i.test(`${e.notes} ${e.conditions} ${e.description}`));
  rec("Data", "không dùng 0 thay cho giá chưa biết (bằng chứng)", zeroNoFree.length === 0, zeroNoFree.map((e) => e.id).join(", "));
  const evSrc = EV.filter((e) => e.source_id && !srcIds.has(e.source_id));
  rec("Research", "bằng chứng trỏ tới nguồn có trong registry", evSrc.length === 0, evSrc.map((e) => `${e.id}→${e.source_id}`).join(", "));
  const factNoSrc = EV.filter((e) => ["OFFICIAL_VERIFIED", "LIVE_QUOTE", "THIRD_PARTY_VERIFIED"].includes(e.verification_status) && !(e.source_url && /^https?:/.test(e.source_url)));
  rec("Data", "giá trình bày như fact đều có link nguồn", factNoSrc.length === 0, factNoSrc.map((e) => e.id).join(", "));
  const homepageOnly = EV.filter((e) => e.verification_status === "LIVE_QUOTE" && /^https?:\/\/(www\.)?(traveloka|trip|booking)\.com\/?([a-z]{2}(-[a-z]{2})?\/?)?$/i.test(e.source_url || ""));
  rec("Research", "LIVE_QUOTE không dùng link trang chủ OTA làm bằng chứng", homepageOnly.length === 0, homepageOnly.map((e) => e.id).join(", "));
  const histAsQuote = EV.filter((e) => /2026-04-(2[3-9]|30)|2026-05-0[1-5]|Golden Week|(2[3-9]|30)\/0?4\/2026|0?[1-5]\/0?5\/2026/i.test(`${e.travel_date_or_period}`) && e.verification_status !== "HISTORICAL");
  rec("Data", "dữ liệu Golden Week 2026 gắn HISTORICAL", histAsQuote.length === 0, histAsQuote.map((e) => e.id).join(", "));

  // đơn giá mô hình
  const rates = Object.values(R);
  const idMismatch = Object.entries(R).filter(([k, r]) => k !== r.id);
  rec("Data", "khóa budgetRates = id", idMismatch.length === 0, idMismatch.map((x) => x[0]).join(", "));
  const bad = rates.filter((r) => !STATUSES.includes(r.status) || !r.label || !r.currency || !r.unit);
  rec("Data", "đơn giá có status/label/currency/unit", bad.length === 0, bad.map((r) => r.id).join(", "));
  const order = rates.filter((r) => r.typ !== null && !(r.low <= r.typ && r.typ <= r.high));
  rec("Data", "low ≤ typ ≤ high", order.length === 0, order.map((r) => `${r.id} ${r.low}/${r.typ}/${r.high}`).join(", "));
  const neg = rates.filter((r) => [r.low, r.typ, r.high].some((v) => typeof v === "number" && v < 0));
  rec("Data", "không có giá âm", neg.length === 0, neg.map((r) => r.id).join(", "));
  const zeroRate = rates.filter((r) => r.typ === 0 && !(r.status === "OFFICIAL_VERIFIED" || /miễn phí|free|không mất phí|đã gồm/i.test(`${r.notes} ${r.method} ${r.label}`)));
  rec("Data", "đơn giá 0 chỉ khi nguồn ghi miễn phí / đã gồm", zeroRate.length === 0, zeroRate.map((r) => r.id).join(", "));
  const derivedNoMethod = rates.filter((r) => r.status === "DERIVED_ESTIMATE" && (!r.method || !((r.inputs || []).length || (r.source_ids || []).length)));
  rec("Data", "DERIVED_ESTIMATE có method + inputs/sources", derivedNoMethod.length === 0, derivedNoMethod.map((r) => r.id).join(", "));
  const factRateNoSrc = rates.filter((r) => ["OFFICIAL_VERIFIED", "LIVE_QUOTE", "THIRD_PARTY_VERIFIED"].includes(r.status) && !((r.source_ids || []).length || (r.inputs || []).length));
  rec("Data", "đơn giá dạng fact truy được nguồn", factRateNoSrc.length === 0, factRateNoSrc.map((r) => r.id).join(", "));
  const brokenIn = rates.flatMap((r) => (r.inputs || []).filter((i) => !evIds.has(i)).map((i) => `${r.id}→${i}`).concat((r.source_ids || []).filter((s) => !srcIds.has(s)).map((s) => `${r.id}→${s}`)));
  rec("Data", "inputs / source_ids của đơn giá tồn tại", brokenIn.length === 0, brokenIn.slice(0, 12).join(", "));
  const assumptionRates = rates.filter((r) => r.status === "ASSUMPTION");
  rec("Data", "giả định được gắn nhãn (liệt kê)", true, assumptionRates.map((r) => r.id).join(", ") || "không có");

  // tỷ giá
  const fx = A.fx || {};
  const fxOk = ["JPY", "USD"].every((c) => fx[c] && fx[c].vnd > 0 && fx[c].as_of && fx[c].url && fx[c].provider);
  rec("Data", "tỷ giá có nguồn + thời điểm + giá trị", fxOk, ["JPY", "USD"].map((c) => fx[c] ? `${c}=${fx[c].vnd} (${fx[c].provider}, ${fx[c].as_of})` : `${c}: thiếu`).join("; "));
}

/* ---------- SCENARIO INTEGRITY */
{
  const legs = S.legs || {};
  const legBad = Object.entries(legs).filter(([k, l]) => !R[l.rail] || (l.bus && !R[l.bus]));
  rec("Engineering", "mọi chặng trỏ tới đơn giá tồn tại", legBad.length === 0, legBad.map((x) => x[0]).join(", "));
  const sightBad = Object.entries(S.sights || {}).flatMap(([c, ids]) => ids.filter((id) => !R[`ATT:${id}`]).map((id) => `${c}:${id}`));
  rec("Engineering", "danh sách tham quan chỉ gồm điểm đã có giá xác minh", sightBad.length === 0, sightBad.join(", "));
  const locIds = new Set(W.locationsData.map((l) => l.id));
  const sightLoc = Object.values(S.sights || {}).flat().filter((id) => !locIds.has(id));
  rec("Engineering", "điểm tham quan có trong data/locations.js", sightLoc.length === 0, sightLoc.join(", "));
  const missingPlans = []; const legMissing = new Set();
  (S.routes || []).forEach((r) => [4, 5, 6, 7, 8, 9].forEach((n) => { const p = r.plans[n]; if (!p) { missingPlans.push(`${r.id}/${n}`); return; } const tot = p.stays.reduce((s, x) => s + x[1], 0); if (tot !== n) missingPlans.push(`${r.id}/${n}: tổng đêm ${tot}`); M.itineraryLegs(r, p).forEach((l) => { if (!legs[l.key]) legMissing.add(l.key); }); }));
  rec("Engineering", "mỗi tuyến có kế hoạch 4–9 đêm, tổng đêm khớp", missingPlans.length === 0, missingPlans.join(", "));
  rec("Engineering", "mọi chặng phát sinh từ kế hoạch có giá", legMissing.size === 0, [...legMissing].join(", "));
  const flBad = (S.routes || []).filter((r) => !R[`FLT:${r.flight_key}:direct`] && !R[`FLT:${r.flight_key}:transit`]);
  rec("Engineering", "mỗi tuyến có ít nhất một đơn giá vé máy bay", flBad.length === 0, flBad.map((r) => r.id).join(", "));
}

/* ---------- BUDGET MODEL INVARIANTS */
{
  const close = (a, b) => Math.abs(a - b) < 0.5;
  let n = 0, fail = [];
  const routes = (S.routes || []).map((r) => r.id);
  const grid = M.grid({}, { route: routes, nights: [4, 6, 9], travelers: [1, 2, 3, 4], acc: ["hostel_dorm", "business_hotel", "apartment"], transport: ["rail", "bus", "pass"] });
  grid.forEach((r) => {
    if (!r.ok) return; n++;
    const p = r.params;
    ["low", "typ", "high"].forEach((k) => {
      const core = r.lines.filter((l) => ["mandatory", "recommended", "conditional"].includes(l.requirement)).reduce((s, l) => s + (l.vnd[k] || 0), 0);
      if (!close(core, r.totals.core[k])) fail.push(`${p.route}/${p.nights}/${p.travelers} core ${k}`);
      if (!close(r.contingency.vnd[k], core * p.contingency_pct / 100)) fail.push(`${p.route}/${p.nights} contingency ${k}`);
      if (!close(r.totals.with_contingency[k], core + r.contingency.vnd[k])) fail.push(`with_cont ${k}`);
      if (!close(r.totals.group[k], r.totals.total[k] * p.travelers)) fail.push(`group ${k}`);
      [r.totals.total[k], r.totals.per_day[k]].forEach((v) => { if (!(typeof v === "number" && isFinite(v))) fail.push(`NaN ${k}`); });
    });
    if (r.lines.some((l) => l.phase === "contingency")) fail.push("dòng dự phòng lẫn trong lines (tính trùng)");
    if (r.lines.some((l) => l.phase === "visa")) fail.push("visa lẫn trong tổng");
    if (r.lines.some((l) => l.requirement === "optional")) fail.push("khoản tùy chọn lẫn trong tổng bắt buộc");
  });
  rec("Budget", `bất biến phép cộng trên ${n} kịch bản (core, dự phòng 1 lần, nhóm = người × n, không NaN)`, fail.length === 0, [...new Set(fail)].slice(0, 10).join("; "));
  const incompl = grid.filter((r) => r.ok && r.incomplete).map((r) => `${r.params.route}/${r.params.nights}/${r.params.acc}/${r.params.travelers}`);
  rec("Budget", "không có kịch bản thiếu khoản bắt buộc (lưới kiểm tra)", incompl.length === 0, incompl.slice(0, 10).join(", "), true);

  const base = M.compute({});
  const opt = M.compute({ shopping_vnd: 5000000, include_optional: false }), opt2 = M.compute({ shopping_vnd: 5000000, include_optional: true });
  rec("Budget", "tùy chọn tắt → không đổi tổng; bật → cộng đúng", close(opt.totals.total.typ, base.totals.total.typ) && close(opt2.totals.total.typ - base.totals.total.typ, 5000000), `${base.totals.total.typ} / ${opt.totals.total.typ} / ${opt2.totals.total.typ}`);
  const c0 = M.compute({ contingency_pct: 0 }), c20 = M.compute({ contingency_pct: 20 });
  rec("Budget", "dự phòng 0% → 0; 20% = 0,2 × core", close(c0.contingency.vnd.typ, 0) && close(c20.contingency.vnd.typ, c20.totals.core.typ * 0.2), "");
  const t1 = M.compute({ travelers: 1, acc: "business_hotel", single_rooms: 0 }), t2 = M.compute({ travelers: 2, acc: "business_hotel", single_rooms: 0 });
  const fl1 = t1.lines.find((l) => l.key === "flight").vnd.typ, fl2 = t2.lines.find((l) => l.key === "flight").vnd.typ;
  const acc1 = t1.lines.filter((l) => l.category === "accommodation").reduce((s, l) => s + l.vnd.typ, 0), acc2 = t2.lines.filter((l) => l.category === "accommodation").reduce((s, l) => s + l.vnd.typ, 0);
  rec("Budget", "chi phí cá nhân không đổi theo số người; phòng chia theo người", close(fl1, fl2) && acc2 < acc1, `vé ${fl1}/${fl2} · phòng 1p ${Math.round(acc1)} vs 2p ${Math.round(acc2)}`);
  // Nhóm 3–4 người (MI-02/MI-03): phòng đơn riêng làm tăng giá phòng; người miễn visa không tính chi phí visa; khuyến nghị theo số đêm cho phép
  const g0 = M.compute({ travelers: 4, acc: "business_hotel", single_rooms: 0 }), g1 = M.compute({ travelers: 4, acc: "business_hotel", single_rooms: 1 });
  const accOf = (r) => r.lines.filter((l) => l.category === "accommodation").reduce((s, l) => s + l.vnd.typ, 0);
  rec("Budget", "phòng đơn riêng tăng giá phòng / người (4 người)", accOf(g1) > accOf(g0), `${Math.round(accOf(g0))} → ${Math.round(accOf(g1))}`);
  const v0 = M.compute({ travelers: 4, visa_exempt: 0 }), v1 = M.compute({ travelers: 4, visa_exempt: 1 });
  rec("Budget", "visa nhóm chỉ tính người cần visa", v1.visa.count === 3 && close(v1.totals.group_visa.typ, v1.visa.total.typ * 3) && close(v0.totals.group_visa.typ, v0.visa.total.typ * 4) && close(v0.totals.total.typ, v1.totals.total.typ), `${v0.visa.count} / ${v1.visa.count} người`);
  const allowed = (A.trip_constraints || {}).nights;
  if (allowed) { const rr = M.recommend(M.defaults()); const picks = [rr.budget, rr.balanced, rr.experience].filter(Boolean);
    rec("Budget", "khuyến nghị nằm trong số đêm cho phép", picks.length === 3 && picks.every((r) => allowed.includes(r.params.nights)), picks.map((r) => `${r.route.id}/${r.params.nights}`).join(" ")); }
  { const rr = M.recommend(M.defaults()); const picks = [rr.budget, rr.balanced, rr.experience].filter(Boolean); const sh = S.shared_acc_types || [];
    rec("Budget", "khuyến nghị tôn trọng phòng riêng (không dorm / capsule)", !M.defaults().private_room_only || picks.every((r) => !sh.includes(r.params.acc)), picks.map((r) => r.params.acc).join(" ")); }
  { const w = (A.trip_constraints || {}).windows || []; const ids = Object.keys(R).filter((k) => k.includes("@"));
    rec("Data", "đơn giá theo khoảng ngày trỏ tới khoảng ngày khai báo + đủ mẫu", ids.every((k) => w.some((x) => x.id === k.split("@")[1]) && (R[k].sample_size || 0) >= 5), `${ids.length} đơn giá`); }
  const fxA = M.compute({ fx_jpy_vnd: A.fx.JPY.vnd }), fxB = M.compute({ fx_jpy_vnd: A.fx.JPY.vnd * 1.1 });
  const jpyLines = fxA.lines.filter((l) => l.currency === "JPY").reduce((s, l) => s + l.vnd.typ, 0);
  rec("Budget", "đổi tỷ giá chỉ ảnh hưởng khoản JPY (+10% → +10% phần JPY)", close(fxB.totals.core.typ - fxA.totals.core.typ, jpyLines * 0.1), "");
  rec("Budget", "so sánh 30 vs 35 triệu có mặt", (A.ceilings_vnd || []).join(",") === "30000000,35000000", (A.ceilings_vnd || []).join(","));
  const reco = M.recommend(M.defaults());
  rec("Budget", "khuyến nghị sinh từ lưới kịch bản (3 phương án)", !!(reco.budget && reco.balanced && reco.experience), `chạy ${reco.runs.length} kịch bản; budget=${reco.budget && reco.budget.params.route + "/" + reco.budget.params.nights} balanced=${reco.balanced && reco.balanced.params.route + "/" + reco.balanced.params.nights} exp=${reco.experience && reco.experience.params.route + "/" + reco.experience.params.nights}`);
  results.recommend = reco;
}

/* ---------- ENGINEERING: hard-code, đường dẫn, public/internal, dữ liệu cá nhân */
{
  const app = fs.readFileSync(path.join(ROOT, "budget", "app.js"), "utf8");
  const home = fs.readFileSync(path.join(ROOT, "home.html"), "utf8");
  const big = (s) => (s.replace(/\/\*[\s\S]*?\*\//g, "").match(/(?<![\w#.-])\d{4,}(?![\w%])/g) || []).filter((x) => !/^(1100|1440|2026|1e6|864e5)$/.test(x));
  rec("Engineering", "không hard-code số tiền trong budget/app.js", big(app).length === 0, big(app).join(", "));
  rec("Engineering", "không hard-code số tiền trong home.html", big(home.replace(/<style>[\s\S]*?<\/style>/, "")).length === 0, big(home.replace(/<style>[\s\S]*?<\/style>/, "")).join(", "));
  // đường dẫn tương đối
  const files = ["home.html", "index.html", "index-internal.html", "budget/index.html"]; const broken = [];
  files.forEach((f) => { const h = fs.readFileSync(path.join(ROOT, f), "utf8"); const dir = path.dirname(path.join(ROOT, f));
    [...h.matchAll(/(?:src|href)="([^"#:]+?)(?:#[^"]*)?"/g)].map((m) => m[1]).filter((u) => !/^(https?:|mailto:|\/\/)/.test(u) && u).forEach((u) => { if (!fs.existsSync(path.join(dir, u))) broken.push(`${f} → ${u}`); }); });
  rec("Engineering", "không có đường dẫn tương đối hỏng (HTML)", broken.length === 0, broken.join(", "));
  const vi = fs.readFileSync(path.join(ROOT, ".vercelignore"), "utf8");
  const pubFiles = ["home.html", "budget/index.html", "budget/app.js", "budget/model.js"].concat(fs.readdirSync(path.join(ROOT, "budget", "data")).map((f) => "budget/data/" + f));
  const leaks = pubFiles.filter((f) => /project_state|index-internal|LEGACY_DATA_AUDIT/.test(fs.readFileSync(path.join(ROOT, f), "utf8").replace(/\/\/.*$/gm, "")));
  rec("Engineering", "module budget (public) không tham chiếu thành phần nội bộ", leaks.length === 0, leaks.join(", "));
  rec("Engineering", ".vercelignore chặn file Excel, docs/, tools/, bản nội bộ", /\*\.xlsx/.test(vi) && /^docs\//m.test(vi) && /^tools\//m.test(vi) && /^index-internal\.html/m.test(vi), "");
  const PERSONAL = (process.env.PERSONAL_TERMS || "JAIST,hcmus,CoE,chị Hân,(Như)").split(",");
  const personal = pubFiles.concat(["index.html"]).filter((f) => PERSONAL.some((t) => fs.readFileSync(path.join(ROOT, f), "utf8").includes(t)));
  rec("Engineering", "không có dữ liệu cá nhân từ Excel trong file public", personal.length === 0, personal.join(", "));
}

/* ---------- BROWSER (tùy chọn) */
async function browser(cdp, shotDir) {
  let chromium;
  try { ({ chromium } = require(path.join(process.env.PW_MODULES || path.join(ROOT, "node_modules"), "playwright-core"))); } catch (e) { rec("UI", "render trình duyệt", false, "không tìm thấy playwright-core (PW_MODULES)", true); return; }
  const b = await chromium.connectOverCDP(cdp); const c = b.contexts()[0] || await b.newContext();
  const url = (f) => "file:///" + path.join(ROOT, f).replace(/\\/g, "/");
  fs.mkdirSync(shotDir, { recursive: true });
  // 1. deck ngân sách desktop
  const page = await c.newPage(); await page.setViewportSize({ width: 1440, height: 900 }); const errs = [];
  page.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); }); page.on("pageerror", (e) => errs.push("PAGEERROR " + e.message));
  await page.goto(url("budget/index.html")); await page.waitForTimeout(1500);
  const nSlides = await page.evaluate(() => (window.JTB ? window.JTB.slides.length : -1));
  rec("UI", "deck ngân sách tải được", nSlides > 10, `${nSlides} slide`);
  const over = [];
  for (let i = 0; i < nSlides; i++) {
    await page.evaluate((k) => window.JTB.go(k), i); await page.waitForTimeout(160);
    const r = await page.evaluate(() => { const s = document.querySelector(".slide.active"); const o = []; const chk = (e, l) => { const cs = getComputedStyle(e); if (e.scrollHeight > e.clientHeight + 2 && !/auto|scroll/.test(cs.overflowY)) o.push(`${l} ${e.scrollHeight}>${e.clientHeight}`); if (e.scrollWidth > e.clientWidth + 2 && !/auto|scroll/.test(cs.overflowX)) o.push(`${l} rộng ${e.scrollWidth}>${e.clientWidth}`); };
      chk(s, "slide"); s.querySelectorAll(".card, .b-grid2, .b-grid3, .b-grid4, .b-grid-side, .sim, .tl, .days, .kpis").forEach((e, j) => chk(e, e.className.split(" ")[0] + "#" + j));
      const nan = /NaN|undefined|\[object/.test(s.innerText); return { id: s.id, o, nan }; });
    if (r.o.length || r.nan) over.push(`${r.id}: ${r.o.join("; ")}${r.nan ? " NaN/undefined trong nội dung" : ""}`);
    await page.screenshot({ path: path.join(shotDir, `budget-${String(i + 1).padStart(2, "0")}-${r.id.replace("slide-", "")}.png`) });
  }
  rec("UI", "không slide nào tràn nội dung / hiện NaN (1440×900)", over.length === 0, over.join(" | "));
  // 2. mô phỏng: đổi tham số → tổng thay đổi thật
  const sim = await page.evaluate(() => { const a = window.JTB.setSim({ travelers: 1, acc: "business_hotel", nights: 5, dining: "balanced", route: "E" }).totals.total.typ; const b = window.JTB.setSim({ travelers: 4 }).totals.total.typ; const c = window.JTB.setSim({ nights: 9 }).totals.total.typ; const d = window.JTB.setSim({ dining: "comfortable" }).totals.total.typ; const shown = document.querySelector("#sim-out .kpi .v").textContent; return { a, b, c, d, shown }; });
  rec("UI", "mô phỏng tính lại thật khi đổi tham số", sim.a !== sim.b && sim.b !== sim.c && sim.c !== sim.d, JSON.stringify(sim));
  // click UI thật trên một nút
  await page.evaluate(() => window.JTB.go(window.JTB.slides.findIndex((s) => s.id === "simulator")));
  const before = await page.textContent("#sim-out .kpi .v"); await page.click('.seg[data-k="travelers"] button[data-v="2"]'); await page.click('.seg[data-k="dining"] button[data-v="economy"]'); const after = await page.textContent("#sim-out .kpi .v");
  rec("UI", "nút mô phỏng (click thật) cập nhật KPI", before !== after, `${before} → ${after}`);
  await page.evaluate(() => { try { localStorage.removeItem("jtp-budget-sim"); } catch (e) {} });
  // modal nguồn
  await page.evaluate(() => window.JTB.go(window.JTB.slides.findIndex((s) => s.id === "breakdown"))); await page.waitForTimeout(150);
  await page.click("#slide-breakdown tr.click"); const modalOk = await page.evaluate(() => document.querySelector("#modal").classList.contains("open") && document.querySelector("#modal .content").innerText.length > 40);
  rec("UI", "bấm dòng chi phí mở modal nguồn & cách tính", modalOk, "");
  await page.screenshot({ path: path.join(shotDir, "budget-modal.png") });
  rec("Engineering", "không lỗi JavaScript (deck ngân sách)", errs.length === 0, errs.join(" | "));
  await page.close();
  // 3. mobile: không cuộn ngang
  const mob = await c.newPage(); await mob.setViewportSize({ width: 390, height: 844 }); const merr = [];
  mob.on("pageerror", (e) => merr.push(e.message));
  const wide = [];
  for (const f of ["budget/index.html", "home.html"]) {
    await mob.goto(url(f)); await mob.waitForTimeout(1200);
    const ids = await mob.evaluate(() => (window.JTB ? window.JTB.slides.map((s) => s.id) : ["home"]));
    for (let i = 0; i < ids.length; i++) {
      if (ids[0] !== "home") await mob.evaluate((k) => window.JTB.go(k), i);
      await mob.waitForTimeout(80);
      const w = await mob.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (w > 1) wide.push(`${f}#${ids[i]} +${w}px`);
      if (["cover", "simulator", "recommend", "home"].includes(ids[i])) await mob.screenshot({ path: path.join(shotDir, `mobile-${f.replace(/[\/.]/g, "_")}-${ids[i]}.png`), fullPage: true });
    }
  }
  rec("UI", "mobile 390px: không cuộn ngang trang", wide.length === 0, wide.join(", "));
  rec("Engineering", "không lỗi JavaScript trên mobile", merr.length === 0, merr.join(" | "));
  await mob.close();
  // 4. home + deck lịch trình vẫn chạy, link 2 chiều
  const p3 = await c.newPage(); await p3.setViewportSize({ width: 1440, height: 900 }); const e3 = [];
  p3.on("pageerror", (e) => e3.push(e.message)); p3.on("console", (m) => { if (m.type() === "error") e3.push(m.text()); });
  await p3.goto(url("home.html")); await p3.waitForTimeout(1200);
  const hub = await p3.evaluate(() => ({ ans: document.getElementById("hub-ans").innerText, links: [...document.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")) }));
  rec("UI", "home.html hiển thị câu trả lời tính từ model", /tr/.test(hub.ans) && !/NaN/.test(hub.ans), hub.ans.replace(/\s+/g, " ").slice(0, 160));
  await p3.screenshot({ path: path.join(shotDir, "home.png"), fullPage: true });
  await p3.goto(url("index.html")); await p3.waitForTimeout(1500);
  const deck = await p3.evaluate(() => ({ n: window.JTP ? window.JTP.slides.length : -1, nav: [...document.querySelectorAll(".hub-nav a")].map((a) => a.getAttribute("href")) }));
  rec("UI", "deck lịch trình (index.html) vẫn chạy + có link sang ngân sách", deck.n > 50 && deck.nav.includes("budget/index.html") && deck.nav.includes("home.html"), `${deck.n} slide · nav ${deck.nav.join(", ")}`);
  rec("Engineering", "không lỗi JavaScript (home + index.html)", e3.length === 0, e3.join(" | "));
  await p3.close(); await b.close();
}

(async () => {
  const bi = process.argv.indexOf("--browser");
  if (bi > 0) await browser(process.argv[bi + 1] || "http://127.0.0.1:9333", process.argv[bi + 2] || path.join(ROOT, "docs", "screenshots", "budget"));
  else rec("UI", "render trình duyệt", false, "chưa chạy (thêm --browser <cdp>)", true);
  const pad = (s, n) => (s + " ".repeat(n)).slice(0, n);
  results.forEach((r) => console.log(`${pad(r.status, 8)} [${pad(r.gate, 11)}] ${r.check}${r.detail ? "  — " + r.detail : ""}`));
  const failed = results.filter((r) => r.status === "FAILED").length;
  console.log(`\n${results.length} kiểm tra · ${results.filter((r) => r.status === "PASSED").length} PASSED · ${results.filter((r) => r.status === "WARN").length} WARN · ${failed} FAILED`);
  if (process.argv.includes("--json")) fs.writeFileSync(process.argv[process.argv.indexOf("--json") + 1], JSON.stringify(results, null, 1));
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error("ERR", e); process.exit(2); });
