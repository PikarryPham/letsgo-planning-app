/* =====================================================================
   BUDGET UI — budget/app.js
   Sinh deck ngân sách từ dữ liệu (budget/data/*.js) và bộ tính
   (budget/model.js). Không có con số chi phí nào viết cứng ở đây: mọi
   tổng / so sánh / khuyến nghị đều gọi model khi tải trang, nên sửa một
   đơn giá trong costs.js là mọi slide liên quan tự cập nhật.
   Các phần:
     1. helpers & định dạng      5. chương Di chuyển, Tại Nhật
     2. dữ liệu + model          6. chương So sánh (chạy lưới kịch bản)
     3. chương Tổng quan          7. Mô phỏng, Khuyến nghị, Nguồn
     4. chương Visa, Bay, Lưu trú 8. deck: điều hướng, menu, modal, tooltip
   Quy ước ngôn ngữ: giao diện tiếng Việt; tên địa danh / ga / hãng giữ nguyên.
   ===================================================================== */
(function () {
  "use strict";

  /* ------------------------------------------------------------------ 1. helpers */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const el = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const has = (v) => v !== undefined && v !== null && String(v).trim() !== "" && !(Array.isArray(v) && v.length === 0);
  const isNum = (v) => typeof v === "number" && isFinite(v);

  const vndFull = (v) => (isNum(v) ? Math.round(v).toLocaleString("vi-VN") + " ₫" : "—");
  const tr = (v, d) => (isNum(v) ? (v / 1e6).toLocaleString("vi-VN", { minimumFractionDigits: d ?? 1, maximumFractionDigits: d ?? 1 }) + " tr" : "—");
  const yen = (v) => (isNum(v) ? "¥" + Math.round(v).toLocaleString("ja-JP") : "—");
  const money = (v, cur) => (cur === "JPY" ? yen(v) : cur === "USD" ? (isNum(v) ? "US$" + (+v).toLocaleString("en-US", { maximumFractionDigits: 2 }) : "—") : vndFull(v));
  const range3 = (t, f) => (t && isNum(t.low) && isNum(t.high) && Math.round(t.low) !== Math.round(t.high) ? `${f(t.low)} – ${f(t.high)}` : f(t ? t.typ : null));
  const pct = (a, b) => (isNum(a) && isNum(b) && b ? `${a >= b ? "+" : "−"}${Math.abs(((a - b) / b) * 100).toFixed(0)}%` : "—");
  const signTr = (v) => (isNum(v) ? (v >= 0 ? "+" : "−") + tr(Math.abs(v)) : "—");

  const STATUS = {
    OFFICIAL_VERIFIED: ["ok", "Chính thức"], LIVE_QUOTE: ["info", "Báo giá thực"], THIRD_PARTY_VERIFIED: ["info outline", "Bên thứ ba"],
    HISTORICAL: ["neutral", "Lịch sử"], DERIVED_ESTIMATE: ["warn", "Ước tính có công thức"], ASSUMPTION: ["warn outline", "Giả định"],
    UNVERIFIED: ["bad", "Chưa xác minh"], UNAVAILABLE: ["bad outline", "Không có dữ liệu"]
  };
  const badge = (s) => { const v = STATUS[s] || ["neutral", s || "?"]; return `<span class="badge ${v[0]}" title="${esc(s || "")}">${esc(v[1])}</span>`; };
  const REQ = { mandatory: "Bắt buộc", recommended: "Nên có", optional: "Tùy chọn", conditional: "Có điều kiện", contingency: "Dự phòng" };
  const PHASES = [
    ["flight", "Vé máy bay", "--c-flight"], ["accommodation", "Lưu trú", "--c-accommodation"], ["transport", "Di chuyển", "--c-transport"],
    ["food", "Ăn uống", "--c-food"], ["attraction", "Tham quan", "--c-attraction"], ["connectivity", "Kết nối, bảo hiểm, phí thẻ", "--c-connectivity"],
    ["misc", "Lặt vặt & quá cảnh", "--c-misc"], ["contingency", "Dự phòng", "--c-contingency"]
  ];
  const phaseOf = (k) => (k === "transit" ? "misc" : k);
  const ACC_LABEL = { hostel_dorm: "Hostel (giường dorm)", capsule: "Capsule hotel", guesthouse: "Guesthouse (phòng riêng)", business_hotel: "Business hotel", hotel: "Khách sạn tầm trung", apartment: "Căn hộ nguyên căn", apartment_multi: "Căn hộ ≥ 2 phòng ngủ", ryokan: "Ryokan", homestay: "Homestay" };
  const DINING_LABEL = { economy: "Tiết kiệm", balanced: "Cân bằng", comfortable: "Thoải mái" };
  const SIGHT_LABEL = { light: "Nhẹ (1 điểm/ngày)", standard: "Tiêu chuẩn (2 điểm/ngày)", plus: "Nhiều (3 điểm/ngày)" };
  const TRANSPORT_LABEL = { rail: "Tàu (vé lẻ)", bus: "Ưu tiên bus", pass: "Pass vùng" };
  const FLIGHT_LABEL = { direct: "Bay thẳng", transit: "Quá cảnh 1 điểm" };
  const dur = (n) => `${n + 1}N${n}Đ`;

  /* ------------------------------------------------------------------ 2. data + model */
  const A = window.budgetAssumptions || {};
  const R = window.budgetRates || {};
  const EV = window.budgetCostItems || [];
  const SRC = window.budgetSources || [];
  const S = window.budgetScenarios || {};
  const F = window.budgetFacts || {};
  const LOCS = window.locationsData || [];
  const TRIP = window.tripData || null;
  if (TRIP && TRIP.window && !S.trip_window) S.trip_window = TRIP.window;
  const M = window.BudgetModel.create({ rates: R, scenarios: S, assumptions: A, locations: LOCS });
  const srcOf = (id) => SRC.find((s) => s.source_id === id) || null;
  const evOf = (id) => EV.find((e) => e.id === id) || null;
  const locOf = (id) => LOCS.find((l) => l.id === id) || null;
  /* ảnh địa điểm dùng chung với deck lịch trình (../data/images.js — Wikimedia Commons, đúng địa điểm) */
  const IMG = window.locationImagesData || {}; const ASSET = document.body.dataset.assetBase || "";
  const imgOf = (l) => (l && IMG[l.id]) || null;
  const ph = (l, cls, big) => { const im = imgOf(l); return im ? `<div class="ph ${cls || ""}"><img loading="lazy" decoding="async" src="${esc(ASSET + (big ? im.file : (im.thumb || im.file)))}" alt="${esc(l.name_en)}"${im.focus ? ` style="object-position:${esc(im.focus)}"` : ""}></div>` : `<div class="ph none ${cls || ""}"></div>`; };
  const tile = (l, big, sub) => { const im = imgOf(l); return `<div class="tile" title="${esc(l.name_en)} — ảnh: ${esc(im.author || "")} · ${esc(im.license || "")} · Wikimedia Commons">${ph(l, "", big)}<div class="cap"><b>${esc(l.name_en)}</b>${sub ? `<small>${esc(sub)}</small>` : ""}</div></div>`; };
  const cityLocs = (city) => { const a = (((S.sights || {})[city]) || []).map(locOf).filter(imgOf); return a.length ? a : LOCS.filter((l) => l.city === city && imgOf(l)); };
  const planCities = (r) => [...new Set(r.plan.stays.filter((x) => x[1]).map((x) => x[0]).concat((r.plan.day_trips || []).map((d) => d.split(">")[1])))];
  // n ảnh tiêu biểu của một phương án: xoay vòng qua các thành phố trong lịch, theo thứ tự ưu tiên tham quan của mô hình
  const planLocs = (r, n, skip) => { const cs = planCities(r).map(cityLocs).filter((a) => a.length); const out = []; for (let i = skip || 0; i < (skip || 0) + n && out.length < n; i++) cs.forEach((a) => { const l = a[i % a.length]; if (out.length < n && !out.includes(l)) out.push(l); }); return out; };
  const photoNote = `Ảnh: Wikimedia Commons — tác giả &amp; giấy phép từng ảnh ở <a href="../index.html#/photo-credits-1">deck Lịch trình › Nguồn ảnh</a>.`;
  const routeName = (id) => { const r = M.routeOf(id); return r ? r.name : id; };
  const D = M.defaults();
  const CEIL = A.ceilings_vnd;
  const TC = A.trip_constraints || {};
  const WINDOWS = TC.windows || [];
  const ALLOWED_NIGHTS = TC.nights || [4, 5, 6, 7, 8, 9];
  const fxAgeDays = A.fx && A.fx.JPY && A.fx.JPY.as_of ? Math.floor((Date.now() - new Date(A.fx.JPY.as_of).getTime()) / 864e5) : null;
  const fxStale = fxAgeDays !== null && fxAgeDays > (A.fx_stale_days || 14);
  const run = (p) => M.compute(Object.assign({}, D, p || {}));
  const REC = M.recommend(D);
  const MAIN = REC.balanced || REC.budget;   // khuyến nghị chính = phương án cân bằng do model chọn

  /* ---------- các khối hiển thị dùng lại */
  const segFor = (k) => { const p = PHASES.find((x) => x[0] === k); return p ? `var(${p[2]})` : "var(--c-misc)"; };
  const phaseTotals = (res) => { const out = {}; PHASES.forEach(([k]) => (out[k] = 0)); Object.entries(res.by_phase).forEach(([k, v]) => { out[phaseOf(k)] = (out[phaseOf(k)] || 0) + (v.typ || 0); }); return out; };
  const legend = () => `<div class="legend-row">${PHASES.map(([k, l]) => `<span><i class="legend-sw${k === "contingency" ? " hatch" : ""}" style="--seg:${segFor(k)}"></i>${esc(l)}</span>`).join("")}</div>`;
  function stack(res, max, labels) {
    const t = phaseTotals(res); const total = res.totals.with_contingency.typ || 1; const scale = max || total;
    const segs = PHASES.filter(([k]) => t[k] > 0).map(([k, l]) => `<i class="${k === "contingency" ? "hatch" : ""}" style="--seg:${segFor(k)};width:${(t[k] / scale) * 100}%" data-tip="${esc(l)}: ${esc(tr(t[k]))} (${((t[k] / total) * 100).toFixed(0)}%)"></i>`).join("");
    const showL = labels !== false;
    const ceil = max ? CEIL.map((c, i) => (c <= max ? `<div class="ceil ${i === 0 ? "c30" : ""}" style="left:${(c / max) * 100}%">${showL ? `<span>${tr(c, 0)}</span>` : ""}</div>` : "")).join("") : "";
    return `<div class="stack-wrap"${max && showL ? ` style="margin-top:16px"` : ""}><div class="stack" style="width:${Math.min(100, (total / scale) * 100)}%">${segs}</div>${ceil}</div>`;
  }
  const fitBadge = (res) => { const t = res.totals.total; if (t.high <= CEIL[0]) return `<span class="badge ok">≤ ${tr(CEIL[0], 0)} cả mức cao</span>`; if (t.typ <= CEIL[0]) return `<span class="badge ok outline">≤ ${tr(CEIL[0], 0)}</span>`; if (t.high <= CEIL[1]) return `<span class="badge warn">≤ ${tr(CEIL[1], 0)} cả mức cao</span>`; if (t.typ <= CEIL[1]) return `<span class="badge warn outline">≤ ${tr(CEIL[1], 0)} (mức giữa)</span>`; return `<span class="badge bad">Vượt ${tr(CEIL[1], 0)}</span>`; };
  const fitClass = (v) => (v <= CEIL[0] ? "fit-30" : v <= CEIL[1] ? "fit-35" : "fit-no");
  const head = (title, kicker, right) => `<div class="slide-head"><div><div class="kicker">${esc(kicker || "")}</div><h2>${title}</h2></div>${right ? `<div>${right}</div>` : ""}</div>`;
  const paramsText = (p) => `${p.travelers} người · ${dur(p.nights)} · ${ACC_LABEL[p.acc] || p.acc} · ăn ${DINING_LABEL[p.dining] || p.dining} · ${TRANSPORT_LABEL[p.transport] || p.transport} · ${FLIGHT_LABEL[p.flight] || p.flight} · dự phòng ${p.contingency_pct}%`;
  const extLink = (u, t) => (has(u) && /^https?:/.test(u) ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t || "nguồn ↗")}</a>` : "");
  const rateCell = (id, cur) => { const r = R[id]; if (!r) return `<td class="cell na">—</td>`; return `<td class="cell"><span data-rate="${esc(id)}" style="cursor:pointer">${range3({ low: r.low, typ: r.typ, high: r.high }, (v) => money(v, cur || r.currency))}</span></td>`; };

  /* bảng dòng chi phí của một kết quả */
  function linesTable(res, opts) {
    const o = opts || {}; const rows = res.lines.concat([res.contingency]).concat(o.withOptional ? res.optional : []);
    return `<table class="t b-tbl"><thead><tr><th>Khoản (mỗi người)</th><th>Loại</th><th>Nguồn</th><th class="r">Mức giữa</th><th class="r">Khoảng</th></tr></thead><tbody>${rows.map((l) => `<tr class="click" data-line="${esc(l.key)}"><td><span class="legend-sw${l.phase === "contingency" ? " hatch" : ""}" style="--seg:${segFor(phaseOf(l.phase))}"></span> ${esc(l.label)}<div class="b-note">${esc(l.basis || "")}</div></td><td class="small">${esc(REQ[l.requirement] || l.requirement)}</td><td>${badge(l.status)}</td><td class="r b-num">${l.vnd.typ === null ? `<span class="b-bad">chưa có</span>` : tr(l.vnd.typ, 2)}</td><td class="r b-num b-range">${l.vnd.typ === null ? "" : range3(l.vnd, (v) => tr(v, 2))}</td></tr>`).join("")}
      <tr class="tot"><td colspan="3">Tổng mỗi người (chưa gồm visa${o.withOptional ? "" : ", chưa gồm tùy chọn"})</td><td class="r b-num">${tr(res.totals.total.typ, 2)}</td><td class="r b-num b-range">${range3(res.totals.total, (v) => tr(v, 2))}</td></tr></tbody></table>`;
  }
  let lineCtx = null; // kết quả đang hiển thị — để modal tra dòng

  /* ------------------------------------------------------------------ deck registry */
  const slides = []; const addSlide = (s) => slides.push(s);
  const G = { OV: "Tổng quan", VISA: "Visa & trước khi đi", FLT: "Vé máy bay", ACC: "Lưu trú", TRN: "Di chuyển", GND: "Tại Nhật", CMP: "So sánh", SIM: "Mô phỏng", REC: "Khuyến nghị", SRC: "Nguồn & giới hạn" };

  /* ------------------------------------------------------------------ 3. Tổng quan */
  addSlide({ id: "cover", group: G.OV, label: "Câu trả lời ngắn", build: () => {
    const m = MAIN; const ok = m && m.ok;
    const ans = ok ? `<div class="ans">
        <div class="kpi"><div class="l">Nên đi</div><div class="v">${dur(m.params.nights)}</div><div class="s">${esc(m.route.short || m.route.name)}</div></div>
        <div class="kpi"><div class="l">Bay</div><div class="v">${esc(m.route.entry)} ⇄ ${esc(m.route.exit)}</div><div class="s">${esc(FLIGHT_LABEL[m.params.flight])}</div></div>
        <div class="kpi"><div class="l">Tổng / người (chưa visa)</div><div class="v">${tr(m.totals.total.typ)}</div><div class="s">khoảng ${range3(m.totals.total, (v) => tr(v))}</div></div>
        <div class="kpi"><div class="l">So với trần</div><div class="v ${fitClass(m.totals.total.typ)}">${signTr(CEIL[1] - m.totals.total.typ)}</div><div class="s">dư so với ${tr(CEIL[1], 0)} · ${signTr(CEIL[0] - m.totals.total.typ)} so với ${tr(CEIL[0], 0)}</div></div></div>` : `<div class="card" style="margin-top:20px">Chưa đủ dữ liệu để model chọn phương án.</div>`;
    const hero = ok ? planLocs(m, 3) : [];
    return el(`<section class="slide b-cover${hero.length === 3 ? " has-hero" : ""}">${hero.length === 3 ? `<div class="b-hero">${hero.map((l) => tile(l, true, l.city)).join("")}</div>` : ""}<div class="b-cover-main"><div class="kicker" style="color:var(--region)">Japan Travel Budget &amp; Decision Support</div>
      <div class="title">Ngân sách đi Nhật<span class="ja">日本旅行の予算 · Kansai – Hokuriku · ${esc(TRIP ? TRIP.label.toLowerCase() : "")}</span></div>
      <div class="q">“Có tối đa ${tr(CEIL[0], 0)}–${tr(CEIL[1], 0)}/người, chưa tính visa: nên đi bao nhiêu ngày, vùng nào, di chuyển và ở ra sao?” — kết quả dưới đây do mô hình tính từ dữ liệu có nguồn, giả định ${esc(paramsText(m ? m.params : D))}.</div>
      ${ans}
      <div class="actions"><a class="btn primary" href="#/simulator">Mở bộ mô phỏng →</a><a class="btn" href="#/recommend">Xem 3 phương án</a><a class="btn" href="../index.html">Lịch trình & địa điểm</a><a class="btn" href="../home.html">Trang chủ</a></div>
      <div class="b-note" style="margin-top:16px">Tỷ giá ${esc(A.fx ? `1 JPY = ${A.fx.JPY.vnd} VND (${A.fx.JPY.provider}, ${A.fx.JPY.as_of})` : "")}${fxStale ? ` · <span class="b-warn">tỷ giá đã cũ ${fxAgeDays} ngày — cập nhật trong assumptions.js</span>` : ""} · Dữ liệu cập nhật ${esc(A.updated || "")}.${hero.length === 3 ? ` · ${photoNote}` : ""}</div></div></section>`); } });

  addSlide({ id: "rules", group: G.OV, label: "Mục tiêu & quy ước", build: () => el(`<section class="slide">${head("Ngân sách mục tiêu &amp; cách đọc số", "Quy ước tính")}
      <div class="b-grid3 b-fill">
        <div class="card"><h3>Trong trần ${tr(CEIL[0], 0)}–${tr(CEIL[1], 0)}/người</h3><ul class="b-list">${(A.budget_definition ? A.budget_definition.included : []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
          <h3 style="margin-top:12px">Tính riêng / không tính</h3><ul class="b-list">${(A.budget_definition ? A.budget_definition.excluded : []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
        <div class="card"><h3>Nhãn nguồn trên mọi con số</h3><table class="t"><tbody>${Object.keys(STATUS).map((k) => `<tr><td>${badge(k)}</td><td class="small">${esc((A.status_legend || {})[k] || "")}</td></tr>`).join("")}</tbody></table></div>
        <div class="card"><h3>Giả định mặc định</h3><div class="b-kv">${(A.default_notes || []).map(([k, v]) => `<div class="k">${esc(k)}</div><div>${esc(v)}</div>`).join("")}</div>
          <h3 style="margin-top:12px">Tỷ giá</h3><div class="b-kv">${["JPY", "USD"].filter((c) => A.fx && A.fx[c]).map((c) => `<div class="k">1 ${c}</div><div>${A.fx[c].vnd.toLocaleString("vi-VN")} VND <span class="b-note">· ${esc(A.fx[c].provider)} · ${esc(A.fx[c].as_of)} ${extLink(A.fx[c].url)}</span></div>`).join("")}</div>
          ${fxStale ? `<div class="b-warn small" style="margin-top:6px">Tỷ giá đã quá ${A.fx_stale_days} ngày — cần cập nhật.</div>` : ""}</div>
      </div></section>`) });

  addSlide({ id: "timeline", group: G.OV, label: "Chi phí theo hành trình", build: () => {
    const m = MAIN; const t = phaseTotals(m);
    const steps = [["visa", "Visa (tính riêng)", m.visa.total.typ, "--c-visa", "Trước khi đi 3–6 tuần"], ["connectivity", "Trước khi đi", t.connectivity, "--c-connectivity", "eSIM, bảo hiểm, phí thẻ"], ["flight", "Bay", t.flight, "--c-flight", `${m.route.entry} ⇄ ${m.route.exit}`],
      ["accommodation", "Lưu trú", t.accommodation, "--c-accommodation", `${m.params.nights} đêm + thuế lưu trú`], ["transport", "Di chuyển", t.transport, "--c-transport", "sân bay, liên vùng, nội thành"], ["food", "Ăn uống", t.food, "--c-food", `${m.days} ngày`], ["attraction", "Tham quan", t.attraction, "--c-attraction", "vé vào cửa"], ["misc", "Lặt vặt", t.misc, "--c-misc", "locker, giặt đồ, quá cảnh"], ["contingency", "Dự phòng", t.contingency, "--c-contingency", `${m.params.contingency_pct}% một lần`]];
    return el(`<section class="slide">${head("Chi phí trải dài cả hành trình", "Từ hồ sơ visa đến khi về", `<span class="small muted">${esc(paramsText(m.params))}</span>`)}
      <div class="tl" style="--n:${steps.length}">${steps.map(([k, l, v, c, s]) => `<div class="step" style="--seg:var(${c})"><h3>${esc(l)}</h3><div class="small muted">${esc(s)}</div><div class="v">${tr(v, 2)}</div></div>`).join("")}</div>
      <div class="card" style="margin-top:18px">${legend()}${stack(m)}<div class="b-note" style="margin-top:8px">Visa không nằm trong thanh này (tính riêng ngoài trần). Tổng mỗi người: <b>${tr(m.totals.total.typ, 2)}</b> · cả nhóm ${m.params.travelers} người: <b>${tr(m.totals.group.typ, 1)}</b> · trung bình <b>${tr(m.totals.per_day.typ, 2)}/ngày</b>.</div></div>
      <div class="b-note" style="margin-top:10px">Kịch bản: ${esc(routeName(m.params.route))} — phương án “cân bằng” do mô hình chọn (xem chương Khuyến nghị).</div></section>`); } });

  /* ------------------------------------------------------------------ 4a. Visa */
  addSlide({ id: "visa-costs", group: G.VISA, label: "Chi phí visa", build: () => {
    const paths = Object.entries(S.visa_paths || {});
    const res = paths.map(([k]) => [k, run({ visa_path: k })]);
    return el(`<section class="slide">${head("Chi phí xin visa — tính riêng, ngoài trần", "Visa du lịch ngắn hạn · hộ chiếu Việt Nam (giả định)")}
      <div class="b-grid2 b-fill">${res.map(([k, r]) => `<div class="card scroll"><h3>${esc((S.visa_path_labels || {})[k] || k)}</h3><div class="b-mid">${range3(r.visa.total, (v) => tr(v, 2))}<span class="b-note"> / người</span></div>
        <table class="t b-tbl" style="margin-top:8px"><tbody>${r.visa.lines.map((l) => `<tr class="click" data-rate="${esc(l.ids[0])}"><td>${esc(l.label)}<div class="b-note">${esc(l.basis)}</div></td><td>${badge(l.status)}</td><td class="r b-num">${range3(l.vnd, (v) => tr(v, 2))}</td></tr>`).join("")}</tbody></table>
        <div class="b-note">Nhóm ${D.travelers} người, ${r.visa.count} người cần visa${D.travelers > r.visa.count ? ` (${D.travelers - r.visa.count} người miễn visa — hộ chiếu Đức)` : ""}: ${range3(r.totals.group_visa, (v) => tr(v, 2))}</div></div>`).join("")}</div>
      ${has(F.visa_notes) ? `<div class="card" style="margin-top:12px"><ul class="b-list small">${F.visa_notes.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}</section>`); } });

  addSlide({ id: "visa-finance", group: G.VISA, label: "Chứng minh tài chính", build: () => el(`<section class="slide">${head("Chứng minh tài chính ≠ chi phí", "Financial evidence vs actual expense")}
      <div class="b-grid-side"><div class="card scroll"><table class="t b-tbl"><thead><tr><th>Câu hỏi</th><th>Trả lời theo nguồn</th><th>Loại</th></tr></thead><tbody>${(F.visa_rules || []).map((q) => `<tr><td style="width:30%"><b>${esc(q.question)}</b></td><td class="small">${esc(q.answer)} ${(q.source_ids || []).map((id) => { const s = srcOf(id); return s ? extLink(s.url, s.provider + " ↗") : ""; }).join(" ")}</td><td>${q.kind === "official" ? `<span class="badge ok">Quy định chính thức</span>` : q.kind === "mixed" ? `<span class="badge info">Chính thức vs kinh nghiệm</span>` : badge(q.verification_status)}</td></tr>`).join("") || `<tr><td colspan="3">Chưa có dữ liệu nghiên cứu.</td></tr>`}</tbody></table></div>
        <div class="b-col"><div class="card"><h3>Không cộng vào chi phí</h3><div class="lead">Sổ tiết kiệm, số dư tài khoản, hạn mức thẻ tín dụng là <b>bằng chứng khả năng tài chính</b>, không phải tiền tiêu. Mô hình không cộng các khoản này vào tổng.</div></div>
          <div class="card"><h3>Năm thứ cần phân biệt</h3><ul class="b-list small"><li><b>Số dư tiền gửi</b> (sổ tiết kiệm) — tài sản, có thể vẫn đang gửi.</li><li><b>Số dư tài khoản thanh toán</b> (sao kê, xác nhận số dư).</li><li><b>Hạn mức tín dụng</b> — khả năng vay, không phải tiền của bạn.</li><li><b>Dư nợ tín dụng</b> — khoản nợ; không mặc định là lợi thế.</li><li><b>Khả năng chứng minh tài chính</b> — tổng hợp thu nhập + tài sản theo checklist.</li></ul></div>
          ${has(F.visa_docs_costs_note) ? `<div class="card"><div class="small">${esc(F.visa_docs_costs_note)}</div></div>` : ""}</div></div></section>`) });

  /* ------------------------------------------------------------------ 4b. Vé máy bay */
  const flightRates = () => Object.values(R).filter((r) => r.id.startsWith("FLT:"));
  addSlide({ id: "flights", group: G.FLT, label: "So sánh vé máy bay", build: () => {
    const fr = flightRates().sort((a, b) => (a.typ || 0) - (b.typ || 0)); const max = Math.max(...fr.map((r) => r.high || r.typ || 0)) || 1;
    return el(`<section class="slide">${head("Vé máy bay khứ hồi / người", "Ước tính cho đầu tháng 11 · từ SGN", `<span class="small muted">thanh = mức giữa · vạch xám = khoảng thấp–cao · bấm để xem báo giá gốc</span>`)}
      <div class="b-grid-side"><div class="card scroll"><div class="hbars">${fr.map((r) => `<div class="lab" data-rate="${esc(r.id)}" style="cursor:pointer">${esc(r.label)}<div class="b-note">${esc(r.sub || "")}</div></div><div class="track" data-tip="${esc(r.label)}: ${esc(range3(r, (v) => tr(v, 2)))}"><b style="left:${((r.low || 0) / max) * 100}%;width:${(((r.high || 0) - (r.low || 0)) / max) * 100}%"></b><i style="width:${((r.typ || 0) / max) * 100}%;--seg:${r.transit ? "var(--c-misc)" : "var(--c-flight)"}"></i></div><div class="b-num">${tr(r.typ, 2)} ${badge(r.status)}</div>`).join("")}</div>
        <div class="legend-row" style="margin-top:12px"><span><i class="legend-sw" style="--seg:var(--c-flight)"></i>Bay thẳng</span><span><i class="legend-sw" style="--seg:var(--c-misc)"></i>Quá cảnh</span></div></div>
        <div class="b-col scroll"><div class="card"><h3>Đọc bảng thế nào</h3><ul class="b-list small">${(F.flight_notes || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
        ${has(F.flight_history) ? `<div class="card"><h3>Mốc lịch sử (Excel, Golden Week 2026)</h3><ul class="b-list small">${F.flight_history.map((x) => `<li>${esc(x)}</li>`).join("")}</ul><div class="b-note">Mùa cao điểm — chỉ để so sánh, không dùng làm giá tháng 11.</div></div>` : ""}</div></div></section>`); } });

  addSlide({ id: "airports", group: G.FLT, label: "Sân bay & quá cảnh", build: () => {
    const rows = (S.routes || []).map((r) => { const res = run({ route: r.id }); const fl = res.lines.filter((l) => l.phase === "flight" || l.phase === "transit"); const at = res.lines.filter((l) => l.category === "airport_transfer"); const sum = (a) => a.reduce((s, l) => s + (l.vnd.typ || 0), 0); return { r, res, fl: sum(fl), at: sum(at), min: at.reduce((s, l) => s + (l.minutes || 0), 0) }; });
    return el(`<section class="slide">${head("Tổng chi phí cửa ngõ, không chỉ giá vé", "Vé + đưa đón sân bay + thời gian", `<span class="small muted">${esc(paramsText(D))}</span>`)}
      <div class="card scroll"><table class="t b-tbl"><thead><tr><th>Tuyến</th><th>Vào / ra</th><th class="r">Vé (+ hành lý, quá cảnh)</th><th class="r">Đưa đón sân bay</th><th class="r">Cộng</th><th class="r">Thời gian ra/vào sân bay</th></tr></thead><tbody>${rows.map((x) => `<tr><td><b>${esc(x.r.short || x.r.name)}</b><div class="b-note">${esc(x.r.flight_note || "")}</div></td><td>${esc(x.r.entry)} → … → ${esc(x.r.exit)}</td><td class="r b-num">${tr(x.fl, 2)}</td><td class="r b-num">${tr(x.at, 2)}</td><td class="r b-num"><b>${tr(x.fl + x.at, 2)}</b></td><td class="r b-num">${Math.round(x.min / 6) / 10} h</td></tr>`).join("")}</tbody></table></div>
      <div class="b-grid2" style="margin-top:14px"><div class="card scroll"><h3>Quá cảnh với hộ chiếu Việt Nam</h3><table class="t b-tbl"><tbody>${(F.transit || []).map((t) => `<tr><td><b>${esc(t.hub)}</b></td><td class="small">${esc(t.rule_for_vn_passport)}${t.requires_visa_if ? `<div class="b-note">Cần visa nếu: ${esc(t.requires_visa_if)}</div>` : ""}</td><td>${badge(t.verification_status)}</td></tr>`).join("") || `<tr><td>Chưa có dữ liệu.</td></tr>`}</tbody></table></div>
        <div class="card"><h3>Open-jaw</h3><div class="small">${esc(F.open_jaw_note || "")}</div></div></div></section>`); } });

  /* ------------------------------------------------------------------ 4c. Lưu trú */
  const accCities = () => S.acc_cities || ["Osaka", "Kyoto", "Kanazawa", "Fukui"];
  const accTypes = () => S.acc_types || Object.keys(ACC_LABEL);
  const accId = (c, t) => (R[`ACC:${c}:${t}:2`] ? `ACC:${c}:${t}:2` : `ACC:${c}:${t}:pp`);
  addSlide({ id: "acc-types", group: G.ACC, label: "Loại hình lưu trú", build: () => {
    // mỗi ô = khoảng giá thấp–cao đặt trên MỘT thang chung (0 → giá cao nhất của bảng) để so được giữa loại hình và thành phố
    const max = Math.max(...accTypes().flatMap((t) => accCities().map((c) => { const r = R[accId(c, t)]; return r ? (r.high || r.typ || 0) : 0; }))) || 1;
    const cell = (c, t) => { const id = accId(c, t), r = R[id]; if (!r) return `<td class="cell na">—</td>`; const lo = isNum(r.low) ? r.low : r.typ, hi = isNum(r.high) ? r.high : r.typ;
      return `<td class="cell rng" data-rate="${esc(id)}" data-tip="${esc(ACC_LABEL[t] || t)} · ${esc(c)}: ${esc(range3(r, yen))} / người / đêm (mức giữa ${esc(yen(r.typ))})"><div class="trk"><i style="left:${(lo / max) * 100}%;width:${Math.max(2, ((hi - lo) / max) * 100)}%"></i></div><span>${range3(r, yen)}</span></td>`; };
    const taxRow = (x) => { const i = x.indexOf(": "); const h = i > 0 ? x.slice(0, i) : x, rest = i > 0 ? x.slice(i + 2) : ""; const tiers = rest.includes("→") ? rest.split(" · ") : null;
      return `<div class="k">${esc(h)}</div><div>${tiers ? tiers.map((t) => { const ab = t.split("→"); return `<span class="tier"><span>${esc(ab[0].trim())}</span><b>${esc((ab[1] || "").trim())}</b></span>`; }).join("") : `<span class="b-note">${esc(rest)}</span>`}</div>`; };
    return el(`<section class="slide">${head("Giá mỗi người / đêm theo loại hình", "Đã chuẩn hóa theo người · 2 người ở chung khi là phòng", `<span class="small muted">JPY · bấm ô để xem báo giá gốc · thuế lưu trú tính riêng</span>`)}
      <div class="card scroll b-fill"><table class="t b-tbl matrix acc-matrix"><thead><tr><th>Loại hình</th>${accCities().map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${accTypes().map((t) => `<tr><td title="${esc(((F.acc_notes || S.acc_notes || {})[t]) || "")}"><b>${esc(ACC_LABEL[t] || t)}</b><div class="b-note">${esc(((F.acc_notes || S.acc_notes || {})[t]) || "")}</div></td>${accCities().map((c) => cell(c, t)).join("")}</tr>`).join("")}</tbody></table>
      <div class="b-note" style="margin-top:8px">Thanh cam = khoảng giá thấp–cao, cùng một thang 0 → ${yen(max)} cho cả bảng (càng lệch phải càng đắt). “—” = chưa có báo giá đủ điều kiện → mô hình không tự điền, khi chọn loại đó sẽ quay về business hotel và ghi chú lại. ${esc(F.acc_season_note || "")}</div></div>
      ${has(F.lodging_tax_summary) ? `<div class="card" style="margin-top:12px"><h3>Thuế lưu trú (宿泊税) — theo giá phòng / người / đêm</h3><div class="b-kv tax">${F.lodging_tax_summary.map(taxRow).join("")}</div></div>` : ""}</section>`); } });

  addSlide({ id: "acc-group", group: G.ACC, label: "Đi đông rẻ hơn bao nhiêu", build: () => {
    const city = (MAIN && MAIN.plan.stays[0][0]) || "Kyoto";
    const rows = accTypes().map((t) => ({ t, v: [1, 2, 3, 4].map((n) => M.accPerPerson(city, t, n)) })).filter((x) => x.v.some(Boolean));
    const tot = [1, 2, 3, 4].map((n) => run({ travelers: n })); const maxT = Math.max(CEIL[1], ...tot.map((r) => r.totals.total.typ)) * 1.05;
    return el(`<section class="slide">${head(`Số người ảnh hưởng chi phí mỗi người`, `Lưu trú ${esc(city)} · và tổng chuyến`)}
      <div class="b-grid2 b-fill"><div class="card scroll"><h3>Lưu trú ${esc(city)} — JPY / người / đêm</h3><table class="t b-tbl matrix"><thead><tr><th>Loại</th>${[1, 2, 3, 4].map((n) => `<th class="r">${n} người</th>`).join("")}</tr></thead><tbody>${rows.map((x) => `<tr><td>${esc(ACC_LABEL[x.t] || x.t)}</td>${x.v.map((a) => (a ? `<td class="cell" title="${esc(a.basis)}">${yen(a.t.typ)}</td>` : `<td class="cell na">—</td>`)).join("")}</tr>`).join("")}</tbody></table><div class="b-note" style="margin-top:6px">3 người không có phòng 3 → ghép 1 phòng đôi + 1 phòng đơn; 4 người → 2 phòng đôi hoặc căn hộ. Hostel/capsule tính theo giường nên không đổi.</div></div>
        <div class="card scroll"><h3>Tổng chuyến mỗi người theo số người</h3>${legend()}<div class="stack-rows tall">${tot.map((r, i) => `<div class="lab"><b>${i + 1} người</b><div class="b-note">cả nhóm ${tr(r.totals.group.typ, 1)}</div></div>${stack(r, maxT, i === 0)}<div class="val"><b class="${fitClass(r.totals.total.typ)}">${tr(r.totals.total.typ, 2)}</b><div class="b-note">${i ? pct(r.totals.total.typ, tot[0].totals.total.typ) + " so với 1 người" : "mốc so sánh"}</div></div>`).join("")}</div>
          <div class="b-note" style="margin-top:6px">${esc(paramsText(D).replace(/^\d+ người · /, ""))}. Phần chênh chủ yếu đến từ phòng và phí dọn căn hộ được chia; vé máy bay, ăn uống, vé tham quan là chi phí cá nhân nên không giảm.</div></div></div></section>`); } });

  /* ------------------------------------------------------------------ 5a. Di chuyển */
  addSlide({ id: "legs", group: G.TRN, label: "Giá các chặng chính", build: () => {
    const legs = Object.entries(S.legs || {});
    return el(`<section class="slide">${head("Giá vé các chặng chính (người lớn, một chiều)", "Tàu vs bus · thời gian từ data/routes.js + nguồn nhà vận hành")}
      <div class="card scroll"><table class="t b-tbl matrix"><thead><tr><th>Chặng</th><th class="r">Tàu</th><th class="r">Phút</th><th class="r">Bus</th><th class="r">Phút</th><th>Ghi chú</th></tr></thead><tbody>${legs.map(([k, l]) => `<tr><td><b>${esc(k.replace(">", " → "))}</b></td>${rateCell(l.rail, "JPY")}<td class="cell">${l.minutes_rail || "—"}</td>${l.bus ? rateCell(l.bus, "JPY") : `<td class="cell na">—</td>`}<td class="cell">${l.minutes_bus || "—"}</td><td class="small">${esc(l.note || (R[l.rail] ? R[l.rail].label : ""))}</td></tr>`).join("")}</tbody></table></div></section>`); } });

  addSlide({ id: "transport-modes", group: G.TRN, label: "Tàu vs bus vs pass", build: () => {
    const modes = ["rail", "bus", "pass"];
    const rows = (S.routes || []).map((r) => ({ r, v: modes.map((m) => { const res = run({ route: r.id, transport: m }); const t = res.lines.filter((l) => l.phase === "transport"); return { cost: t.reduce((s, l) => s + (l.vnd.typ || 0), 0), min: t.reduce((s, l) => s + (l.minutes || 0), 0), pass: t.some((l) => l.category === "regional_pass") }; }) }));
    return el(`<section class="slide">${head("Tàu vé lẻ, ưu tiên bus hay mua pass?", "Toàn bộ di chuyển của chuyến · mỗi người", `<span class="small muted">${esc(paramsText(D).replace(/ · Tàu \(vé lẻ\)/, ""))}</span>`)}
      <div class="b-grid-side"><div class="card scroll"><table class="t b-tbl"><thead><tr><th>Tuyến</th>${modes.map((m) => `<th class="r">${esc(TRANSPORT_LABEL[m])}</th>`).join("")}<th>Rẻ nhất</th></tr></thead><tbody>${rows.map((x) => { const best = x.v.reduce((b, v, i) => (v.cost < x.v[b].cost ? i : b), 0); return `<tr><td><b>${esc(x.r.short || x.r.name)}</b></td>${x.v.map((v, i) => `<td class="r b-num${i === best ? " b-ok" : ""}">${tr(v.cost, 2)}<div class="b-note">${Math.round(v.min / 6) / 10} h${i === 2 && !v.pass ? " · pass không lợi/không phủ → vé lẻ" : ""}</div></td>`).join("")}<td>${esc(TRANSPORT_LABEL[modes[best]])}</td></tr>`; }).join("")}</tbody></table></div>
        <div class="b-col scroll"><div class="card"><h3>Điểm hòa vốn của pass</h3><ul class="b-list small">${(F.breakeven || []).map((b) => `<li><b>${esc(b.itinerary)}</b>: ${esc(b.verdict)} <span class="b-note">(${esc(b.arithmetic)})</span></li>`).join("") || "<li>Chưa có dữ liệu.</li>"}</ul></div>
        <div class="card"><h3>Khi nào nên chọn gì</h3><ul class="b-list small">${(F.transport_guidance || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div></div></div></section>`); } });

  addSlide({ id: "local", group: G.TRN, label: "Đi lại trong thành phố", build: () => el(`<section class="slide">${head("Đi lại trong thành phố, IC card, hành lý", "Chi phí nhỏ nhưng cộng dồn theo ngày")}
      <div class="b-grid2 b-fill"><div class="card scroll"><h3>Đơn giá mỗi người / ngày</h3><table class="t b-tbl"><tbody>${Object.values(R).filter((r) => r.id.startsWith("LOCAL:")).map((r) => `<tr class="click" data-rate="${esc(r.id)}"><td><b>${esc(r.id.slice(6))}</b><div class="b-note">${esc(r.label)}</div></td><td>${badge(r.status)}</td><td class="r b-num">${range3(r, yen)}</td></tr>`).join("")}</tbody></table></div>
        <div class="card scroll"><h3>Thẻ IC, hành lý, taxi</h3><table class="t b-tbl"><tbody>${(S.extra_transport_rates || []).map((id) => R[id]).filter(Boolean).map((r) => `<tr class="click" data-rate="${esc(r.id)}"><td>${esc(r.label)}<div class="b-note">${esc(r.notes || "")}</div></td><td>${badge(r.status)}</td><td class="r b-num">${range3(r, (v) => money(v, r.currency))}</td></tr>`).join("")}</tbody></table>
          <ul class="b-list small" style="margin-top:8px">${(F.local_notes || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div></div></section>`) });

  /* ------------------------------------------------------------------ 5b. Tại Nhật */
  addSlide({ id: "food", group: G.GND, label: "Ăn uống", build: () => el(`<section class="slide">${head("Ăn uống: ba mức chi mỗi ngày", "JPY / người / ngày · tính từ giá thực đơn chính thức")}
      <div class="b-grid3">${["economy", "balanced", "comfortable"].map((k) => { const r = R[`FOOD:${k}`]; return `<div class="card click" data-rate="FOOD:${k}" style="cursor:pointer"><div class="src">${esc(DINING_LABEL[k])}</div><div class="b-mid">${r ? yen(r.typ) : "—"}</div><div class="b-range">${r ? range3(r, yen) : ""}</div><div class="small" style="margin-top:6px">${esc(r ? r.method : "")}</div><div style="margin-top:6px">${r ? badge(r.status) : ""}</div></div>`; }).join("")}</div>
      <div class="card scroll" style="margin-top:14px;flex:1;min-height:0"><h3>Mốc giá tham chiếu</h3><table class="t b-tbl"><tbody>${EV.filter((e) => e.phase === "food").map((e) => `<tr><td>${esc(e.item_name)}<div class="b-note">${esc(e.conditions || e.description || "")}</div></td><td class="r b-num">${range3({ low: e.original_price_min, typ: e.original_price_min, high: e.original_price_max ?? e.original_price_min }, (v) => money(v, e.currency))}</td><td>${badge(e.verification_status)}</td><td>${extLink(e.source_url)}</td></tr>`).join("")}</tbody></table></div></section>`) });

  addSlide({ id: "sights", group: G.GND, label: "Vé tham quan", build: () => {
    const cities = Object.keys(S.sights || {});
    return el(`<section class="slide">${head("Vé tham quan các điểm đã lưu", "Theo thứ tự ưu tiên mô hình dùng · người lớn", `<span class="small muted">0 ¥ = nguồn ghi miễn phí · chỉ liệt kê điểm đã xác minh giá</span>`)}
      <div class="b-grid4 b-fill">${cities.map((c) => `<div class="card scroll"><h3>${esc(c)}</h3><table class="t b-tbl"><tbody>${S.sights[c].map((id, i) => { const r = R[`ATT:${id}`]; const l = locOf(id); return `<tr class="click" data-rate="ATT:${esc(id)}"><td class="small"><div class="s-row">${l ? ph(l, "tn") : ""}<div>${i + 1}. ${esc(l ? l.name_en : (r ? r.label : id))}${r && r.special ? `<div class="b-note">${esc(r.special)}</div>` : ""}</div></div></td><td class="r b-num small">${r ? (r.typ === 0 ? "miễn phí" : range3(r, yen)) : "—"}</td></tr>`; }).join("")}</tbody></table></div>`).join("")}</div>
      <div class="b-note" style="margin-top:8px">Mức “Tiêu chuẩn” lấy 2 điểm/ngày theo thứ tự trên (ưu tiên điểm đẹp đúng dịp lá thu đầu tháng 11). ${esc(F.sights_note || "")} ${photoNote}</div></section>`); } });

  addSlide({ id: "connect", group: G.GND, label: "Kết nối & lặt vặt", build: () => {
    const ids = Object.keys(R).filter((k) => /^(ESIM|INS|FX|MISC|LAYOVER|BAG):/.test(k));
    return el(`<section class="slide">${head("Kết nối, bảo hiểm, phí thẻ, lặt vặt", "Khoản nhỏ — dễ bị quên trong bảng cũ")}
      <div class="b-grid-side"><div class="card scroll"><table class="t b-tbl"><thead><tr><th>Khoản</th><th>Loại</th><th>Nguồn</th><th class="r">Giá</th></tr></thead><tbody>${ids.map((id) => { const r = R[id]; return `<tr class="click" data-rate="${esc(id)}"><td>${esc(r.label)}<div class="b-note">${esc(r.method || r.notes || "")}</div></td><td class="small">${esc(REQ[r.requirement] || "")}</td><td>${badge(r.status)}</td><td class="r b-num">${range3(r, (v) => (r.unit === "percent" ? `${v}%` : money(v, r.currency)))}</td></tr>`; }).join("")}</tbody></table></div>
        <div class="b-col scroll"><div class="card"><h3>Ghi chú</h3><ul class="b-list small">${(F.connect_notes || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div></div></div></section>`); } });

  /* ------------------------------------------------------------------ 6. So sánh */
  addSlide({ id: "breakdown", group: G.CMP, label: "Cơ cấu ngân sách", build: () => { lineCtx = MAIN;
    return el(`<section class="slide">${head("Cơ cấu ngân sách phương án khuyến nghị", esc(routeName(MAIN.params.route)), fitBadge(MAIN))}
      <div class="card">${legend()}${stack(MAIN, Math.max(CEIL[1], MAIN.totals.total.high) * 1.04)}<div class="b-note" style="margin-top:8px">${esc(paramsText(MAIN.params))} · vạch đứt = trần ${tr(CEIL[0], 0)} / ${tr(CEIL[1], 0)}.</div></div>
      <div class="card scroll" style="margin-top:12px;flex:1;min-height:0">${linesTable(MAIN)}</div></section>`); } });

  addSlide({ id: "durations", group: G.CMP, label: "Số ngày (5–10)", build: () => {
    const rid = MAIN.params.route; const rs = [4, 5, 6, 7, 8, 9].map((n) => run({ route: rid, nights: n, acc: MAIN.params.acc, dining: MAIN.params.dining })).filter((r) => r.ok);
    const max = Math.max(CEIL[1], ...rs.map((r) => r.totals.total.typ)) * 1.05;
    return el(`<section class="slide">${head("Bao nhiêu ngày là vừa?", esc(routeName(rid)) + " · mỗi người", `<span class="small muted">${esc(ACC_LABEL[MAIN.params.acc])} · ăn ${esc(DINING_LABEL[MAIN.params.dining])}</span>`)}
      <div class="card">${legend()}<div class="stack-rows">${rs.map((r, i) => `<div class="lab"><b>${dur(r.params.nights)}</b></div>${stack(r, max, i === 0)}<div class="val ${fitClass(r.totals.total.typ)}">${tr(r.totals.total.typ, 1)}</div>`).join("")}</div></div>
      <div class="card scroll" style="margin-top:12px;flex:1;min-height:0"><table class="t b-tbl"><thead><tr><th>Thời lượng</th><th class="r">Tổng</th><th class="r">/ ngày</th><th class="r">Lưu trú</th><th class="r">Ăn + tham quan</th><th class="r">Ngày tham quan</th><th class="r">Giờ di chuyển</th><th class="r">Điểm lá thu</th><th>Trần</th></tr></thead><tbody>${rs.map((r) => { const t = phaseTotals(r); return `<tr${r === MAIN || (r.params.nights === MAIN.params.nights) ? ` class="best"` : ""}><td><b>${dur(r.params.nights)}</b></td><td class="r b-num">${tr(r.totals.total.typ, 2)}<div class="b-range">${range3(r.totals.total, (v) => tr(v))}</div></td><td class="r b-num">${tr(r.totals.per_day.typ, 2)}</td><td class="r b-num">${tr(t.accommodation, 1)}</td><td class="r b-num">${tr(t.food + t.attraction, 1)}</td><td class="r">${r.experience.sight_days}</td><td class="r">${r.experience.transit_hours}</td><td class="r">${r.experience.autumn_counted}</td><td>${fitBadge(r)}</td></tr>`; }).join("")}</tbody></table>
      <div class="b-note" style="margin-top:6px">Vé máy bay gần như cố định nên chi phí/ngày giảm khi đi dài hơn; lưu trú + ăn uống tăng tuyến tính theo đêm. ${esc(F.duration_note || "")}</div></div></section>`); } });

  addSlide({ id: "routes", group: G.CMP, label: "Tuyến đường", build: () => {
    const n = MAIN.params.nights; const rs = (S.routes || []).map((r) => run({ route: r.id, nights: n, acc: MAIN.params.acc, dining: MAIN.params.dining })).filter((r) => r.ok);
    const max = Math.max(CEIL[1], ...rs.map((r) => r.totals.total.typ)) * 1.05; const base = rs.find((r) => r.params.route === MAIN.params.route) || rs[0];
    return el(`<section class="slide">${head("Một vùng hay nhiều vùng?", `${dur(n)} · cùng cấu hình · mỗi người`)}
      <div class="card">${legend()}<div class="stack-rows">${rs.map((r, i) => `<div class="lab"><b>${esc(r.route.short || r.route.id)}</b></div>${stack(r, max, i === 0)}<div class="val ${fitClass(r.totals.total.typ)}">${tr(r.totals.total.typ, 1)}</div>`).join("")}</div></div>
      <div class="card scroll" style="margin-top:12px;flex:1;min-height:0"><table class="t b-tbl"><thead><tr><th>Tuyến</th><th class="r">Tổng</th><th class="r">Chênh</th><th class="r">Giờ di chuyển</th><th class="r">Đổi chỗ ở</th><th class="r">Địa điểm đã lưu trong phạm vi</th><th class="r">Lá thu đúng dịp</th><th class="r">Điểm trải nghiệm</th><th>Ưu / nhược</th></tr></thead><tbody>${rs.map((r) => `<tr${r.params.route === MAIN.params.route ? ` class="best"` : ""}><td><b>${esc(r.route.short || r.route.id)}</b><div class="b-note">${esc(r.plan.stays.filter((s) => s[1]).map((s) => `${s[0]} ${s[1]}đ`).join(" → "))}${(r.plan.day_trips || []).length ? " · đi ngày: " + esc(r.plan.day_trips.map((d) => d.split(">")[1]).join(", ")) : ""}</div></td><td class="r b-num">${tr(r.totals.total.typ, 2)}</td><td class="r b-num">${r === base ? "—" : signTr(r.totals.total.typ - base.totals.total.typ)}</td><td class="r">${r.experience.transit_hours}</td><td class="r">${r.experience.moves}</td><td class="r">${r.experience.places_in_scope}</td><td class="r">${r.experience.autumn_peak_in_scope}</td><td class="r"><b>${r.experience.score}</b></td><td class="small">${esc((r.route.pros || []).slice(0, 1).join(""))}<div class="b-note">${esc((r.route.cons || []).slice(0, 1).join(""))}</div></td></tr>`).join("")}</tbody></table>
      <div class="b-note" style="margin-top:6px">Điểm trải nghiệm = ${esc(F.experience_formula || "")}</div></div></section>`); } });

  addSlide({ id: "tiers", group: G.CMP, label: "Tiết kiệm · Cân bằng · Thoải mái", build: () => {
    const tiers = S.tiers || {}; const keys = Object.keys(tiers); const n = MAIN.params.nights; const rid = MAIN.params.route;
    const rs = keys.map((k) => ({ k, r: run(Object.assign({ route: rid, nights: n }, tiers[k].params)) }));
    const base = rs.find((x) => x.k === "balanced") || rs[0];
    return el(`<section class="slide">${head("Ba mức chi — chi thêm có đáng không?", `${esc(routeName(rid))} · ${dur(n)}`)}
      <div class="b-grid3 b-fill">${rs.map(({ k, r }) => `<div class="card scroll"><div class="src">${esc(tiers[k].label)}</div><div class="b-mid ${fitClass(r.totals.total.typ)}">${tr(r.totals.total.typ, 2)}</div><div class="b-range">${range3(r.totals.total, (v) => tr(v))} · ${x(k, r)}</div>${stack(r, Math.max(...rs.map((y) => y.r.totals.total.typ)))}
        <div class="b-note" style="margin:6px 0">${esc(paramsText(r.params).replace(/^\d+ người · \d+N\d+Đ · /, ""))}</div><ul class="b-list small"><li><b>Ưu:</b> ${esc(tiers[k].pros)}</li><li><b>Nhược:</b> ${esc(tiers[k].cons)}</li><li><b>Chi phí ẩn:</b> ${esc(tiers[k].hidden)}</li></ul></div>`).join("")}</div>
      <div class="b-note" style="margin-top:8px">${esc(F.tier_note || "")}</div></section>`);
    function x(k, r) { return k === base.k ? "mốc so sánh" : `${signTr(r.totals.total.typ - base.r.totals.total.typ)} (${pct(r.totals.total.typ, base.r.totals.total.typ)}) so với Cân bằng`; } } });

  addSlide({ id: "options-matrix", group: G.CMP, label: "Lưu trú · bay · 30 vs 35", build: () => {
    const base = MAIN.params; const accRs = accTypes().map((t) => ({ t, r: run(Object.assign({}, base, { acc: t })) })).filter((x) => x.r.ok);
    const fl = ["direct", "transit"].map((f) => ({ f, r: run(Object.assign({}, base, { flight: f })) }));
    const matrix = (S.routes || []).map((rt) => ({ rt, v: [4, 5, 6, 7, 8, 9].map((n) => run(Object.assign({}, base, { route: rt.id, nights: n }))) }));
    const b = MAIN.totals.total.typ;
    return el(`<section class="slide">${head("So sánh nhanh các lựa chọn", "Giữ nguyên mọi tham số khác của phương án khuyến nghị")}
      <div class="b-grid3 b-fill"><div class="card scroll"><h3>Loại lưu trú</h3><table class="t b-tbl"><tbody>${accRs.map((x) => `<tr${x.t === base.acc ? ` class="best"` : ""}><td>${esc(ACC_LABEL[x.t])}${x.r.lines.some((l) => /không có giá loại/.test(l.basis || "")) ? `<div class="b-note">thiếu giá ở một số thành phố</div>` : ""}</td><td class="r b-num ${fitClass(x.r.totals.total.typ)}">${tr(x.r.totals.total.typ, 2)}</td><td class="r b-num b-note">${x.t === base.acc ? "—" : signTr(x.r.totals.total.typ - b)}</td></tr>`).join("")}</tbody></table></div>
        <div class="card scroll"><h3>Bay thẳng vs quá cảnh</h3><table class="t b-tbl"><tbody>${fl.map((x) => { const fline = x.r.lines.find((l) => l.key === "flight"); return `<tr${x.f === base.flight ? ` class="best"` : ""}><td>${esc(FLIGHT_LABEL[x.f])}<div class="b-note">${esc(fline ? fline.label : "")} · ${fline && fline.minutes ? Math.round(fline.minutes / 6) / 10 + " h bay cả 2 chiều" : ""}</div></td><td class="r b-num">${tr(x.r.totals.total.typ, 2)}</td><td class="r b-num b-note">${x.f === base.flight ? "—" : signTr(x.r.totals.total.typ - b)}</td></tr>`; }).join("")}</tbody></table><div class="b-note" style="margin-top:6px">${esc(F.direct_vs_transit || "")}</div></div>
        <div class="card scroll"><h3>Tuyến × số ngày so với trần</h3><table class="t b-tbl matrix"><thead><tr><th></th>${[4, 5, 6, 7, 8, 9].map((n) => `<th class="r">${dur(n)}</th>`).join("")}</tr></thead><tbody>${matrix.map((m) => `<tr><td><b>${esc(m.rt.id)}</b></td>${m.v.map((r) => (r.ok ? `<td class="cell ${fitClass(r.totals.total.typ)}" data-tip="${esc(m.rt.short || m.rt.name)} ${dur(r.params.nights)}: ${tr(r.totals.total.typ, 2)} (cao ${tr(r.totals.total.high, 2)})">${tr(r.totals.total.typ, 1)}</td>` : `<td class="cell na">—</td>`)).join("")}</tr>`).join("")}</tbody></table>
          <div class="legend-row" style="margin-top:8px"><span class="fit-30">■ ≤ ${tr(CEIL[0], 0)}</span><span class="fit-35">■ ${tr(CEIL[0], 0)}–${tr(CEIL[1], 0)}</span><span class="fit-no">■ &gt; ${tr(CEIL[1], 0)}</span></div><div class="b-note">${(S.routes || []).map((r) => `${r.id} = ${r.short || r.name}`).join(" · ")}</div></div></div></section>`); } });

  /* ------------------------------------------------------------------ 7a. Mô phỏng */
  const LS_KEY = "jtp-budget-sim-v2";  // v2: nhóm 3–4 người, phòng đơn riêng, miễn visa, thời điểm đi
  let simState = Object.assign({}, D, (MAIN ? MAIN.params : {}));
  try { const saved = JSON.parse(localStorage.getItem(LS_KEY) || "null"); if (saved && typeof saved === "object") simState = Object.assign(simState, saved); } catch (e) { /* bỏ qua: chế độ riêng tư */ }
  let simRes = null;
  addSlide({ id: "simulator", group: G.SIM, label: "Mô phỏng ngân sách", build: () => {
    const seg = (k, opts) => `<div class="seg" data-k="${k}">${opts.map(([v, l]) => `<button type="button" data-v="${esc(v)}">${esc(l)}</button>`).join("")}</div>`;
    const node = el(`<section class="slide">${head("Mô phỏng ngân sách", "Mọi con số được tính lại khi bạn đổi tham số", `<button class="btn" id="sim-reset" type="button">Về phương án khuyến nghị</button>`)}
      <div class="sim"><div class="controls card">
        <div class="ctl"><label>Số người</label>${seg("travelers", [[1, "1"], [2, "2"], [3, "3"], [4, "4"]])}</div>
        <div class="ctl"><label>Phòng đơn riêng</label>${seg("single_rooms", [[0, "Không"], [1, "1 phòng"], [2, "2 phòng"]])}</div>
        <div class="ctl"><label>Số người miễn visa</label>${seg("visa_exempt", [[0, "0"], [1, "1"], [2, "2"]])}</div>
        <div class="ctl"><label>Số ngày</label>${seg("nights", [4, 5, 6, 7, 8, 9].map((n) => [n, dur(n)]))}</div>
        ${WINDOWS.length ? `<div class="ctl"><label>Thời điểm (chấm điểm lá thu)</label>${seg("trip_window", WINDOWS.map((w) => [w.id, w.label]))}</div>` : ""}
        <div class="ctl"><label>Tuyến</label><select data-k="route">${(S.routes || []).map((r) => `<option value="${esc(r.id)}">${esc(r.id)} · ${esc(r.short || r.name)}</option>`).join("")}</select></div>
        <div class="ctl"><label>Lưu trú</label><select data-k="acc">${accTypes().map((t) => `<option value="${esc(t)}">${esc(ACC_LABEL[t] || t)}</option>`).join("")}</select></div>
        <div class="ctl"><label>Vé máy bay</label>${seg("flight", [["direct", "Bay thẳng"], ["transit", "Quá cảnh"]])}</div>
        <div class="ctl"><label>Hành lý ký gửi</label>${seg("baggage", [["checked", "Có"], ["cabin", "Chỉ xách tay"]])}</div>
        <div class="ctl"><label>Di chuyển</label>${seg("transport", Object.entries(TRANSPORT_LABEL))}</div>
        <div class="ctl"><label>Ăn uống</label>${seg("dining", Object.entries(DINING_LABEL))}</div>
        <div class="ctl"><label>Tham quan</label>${seg("sights", Object.entries(SIGHT_LABEL).map(([k, v]) => [k, v.split(" (")[0]]))}</div>
        <div class="ctl"><label>Dự phòng: <span id="sim-cont"></span>%</label><input type="range" min="0" max="25" step="1" data-k="contingency_pct"></div>
        <div class="ctl"><label>Mua sắm / quà (VND, tùy chọn)</label><input type="number" min="0" step="any" data-k="shopping_vnd"><label style="text-transform:none;letter-spacing:0;margin-top:6px;font-weight:500"><input type="checkbox" data-k="include_optional"> Cộng vào tổng</label></div>
        <div class="ctl"><label>Tỷ giá 1 JPY = ? VND</label><input type="number" min="100" max="300" step="0.5" data-k="fx_jpy_vnd"></div>
        <div class="ctl"><label>Trần ngân sách</label>${seg("ceiling_vnd", CEIL.map((c) => [c, tr(c, 0)]))}</div>
      </div><div class="out" id="sim-out"></div></div></section>`);
    const set = (k, v) => { simState[k] = v; try { localStorage.setItem(LS_KEY, JSON.stringify(simState)); } catch (e) { /* bỏ qua */ } paint(); };
    node.querySelectorAll(".seg").forEach((g) => g.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; const k = g.dataset.k; const v = b.dataset.v; set(k, isNaN(+v) ? v : +v); }));
    node.querySelectorAll("select[data-k]").forEach((s) => s.addEventListener("change", () => set(s.dataset.k, s.value)));
    node.querySelectorAll("input[type=range],input[type=number]").forEach((i) => i.addEventListener("input", () => set(i.dataset.k, i.value === "" ? null : +i.value)));
    node.querySelectorAll("input[type=checkbox]").forEach((i) => i.addEventListener("change", () => set(i.dataset.k, i.checked)));
    node.querySelector("#sim-reset").addEventListener("click", () => { simState = Object.assign({}, D, MAIN ? MAIN.params : {}); try { localStorage.removeItem(LS_KEY); } catch (e) { /* bỏ qua */ } paint(); });
    function paint() {
      node.querySelectorAll(".seg").forEach((g) => g.querySelectorAll("button").forEach((b) => b.classList.toggle("on", String(simState[g.dataset.k]) === b.dataset.v)));
      node.querySelectorAll("select[data-k]").forEach((s) => (s.value = simState[s.dataset.k]));
      node.querySelectorAll("input[type=range],input[type=number]").forEach((i) => { if (document.activeElement !== i) i.value = simState[i.dataset.k] ?? (i.dataset.k === "fx_jpy_vnd" ? A.fx.JPY.vnd : ""); });
      node.querySelectorAll("input[type=checkbox]").forEach((i) => (i.checked = !!simState[i.dataset.k]));
      node.querySelector("#sim-cont").textContent = simState.contingency_pct;
      const r = M.compute(simState); simRes = r; const out = node.querySelector("#sim-out");
      if (!r.ok) { out.innerHTML = `<div class="card">${esc(r.reason)}</div>`; return; }
      const t = r.totals; const ceil = r.ceiling.value; const q = r.quality; const qt = q.fact + q.estimate + q.assumption || 1;
      out.innerHTML = `<div class="kpis"><div class="kpi"><div class="l">Mỗi người</div><div class="v ${t.total.typ <= ceil ? "b-ok" : "b-bad"}">${tr(t.total.typ, 2)}</div><div class="s">${range3(t.total, (v) => tr(v))}</div></div>
          <div class="kpi"><div class="l">${t.total.typ <= ceil ? "Còn dư" : "Vượt"} so với ${tr(ceil, 0)}</div><div class="v">${tr(Math.abs(r.ceiling.gap.typ), 2)}</div><div class="s">mức cao: ${r.ceiling.gap.high >= 0 ? "dư" : "vượt"} ${tr(Math.abs(r.ceiling.gap.high), 1)}</div></div>
          <div class="kpi"><div class="l">Cả nhóm ${r.params.travelers} người</div><div class="v">${tr(t.group.typ, 1)}</div><div class="s">${tr(t.per_day.typ, 2)} / người / ngày</div></div>
          <div class="kpi"><div class="l">Visa (riêng)</div><div class="v">${tr(r.visa.total.typ, 2)}</div><div class="s">/ người cần visa · ${r.visa.count} người: ${tr(t.group_visa.typ, 2)} · ngoài trần</div></div></div>
        ${r.incomplete ? `<div class="card b-bad small">Thiếu đơn giá cho một khoản bắt buộc — tổng đang thấp hơn thực tế. Xem dòng “chưa có”.</div>` : ""}
        <div class="card">${legend()}${stack(r, Math.max(ceil, t.total.high) * 1.04)}
          <div style="margin-top:10px" class="small">Độ chắc chắn của tổng (mức giữa): <div class="qual" style="margin-top:4px"><i style="width:${(q.fact / qt) * 100}%;background:var(--ok)" data-tip="Chính thức / báo giá thực / bên thứ ba: ${((q.fact / qt) * 100).toFixed(0)}%"></i><i style="width:${(q.estimate / qt) * 100}%;background:var(--warn)" data-tip="Ước tính có công thức / lịch sử: ${((q.estimate / qt) * 100).toFixed(0)}%"></i><i style="width:${(q.assumption / qt) * 100}%;background:var(--ink-3)" data-tip="Giả định (gồm dự phòng): ${((q.assumption / qt) * 100).toFixed(0)}%"></i></div>
          <span class="b-note">xanh = giá trực tiếp từ nguồn ${((q.fact / qt) * 100).toFixed(0)}% · vàng = ước tính có công thức từ báo giá thực / giá chính thức ${((q.estimate / qt) * 100).toFixed(0)}% · xám = giả định (gồm dự phòng) ${((q.assumption / qt) * 100).toFixed(0)}%</span></div></div>
        <div class="card">${linesTable(r, { withOptional: true })}</div>
        <div class="b-note">Lịch: ${esc(r.plan.stays.filter((s) => s[1]).map((s) => `${s[0]} ${s[1]} đêm`).join(" → "))}${(r.plan.day_trips || []).length ? " · đi trong ngày: " + esc(r.plan.day_trips.map((d) => d.replace(">", "→")).join(", ")) : ""} · ${r.experience.transit_hours} h di chuyển liên vùng/đưa đón · điểm trải nghiệm ${r.experience.score}</div>`;
      lineCtx = r;
    }
    node._paint = paint; paint(); return node; } });

  /* ------------------------------------------------------------------ 7b. Khuyến nghị */
  addSlide({ id: "recommend", group: G.REC, label: "Ba phương án", build: () => {
    const opts = [["budget", "Tiết kiệm nhất vẫn khả thi", REC.budget], ["balanced", "Cân bằng nhất — khuyến nghị chính", REC.balanced], ["experience", `Trải nghiệm tốt nhất trong ${tr(CEIL[1], 0)}`, REC.experience]];
    return el(`<section class="slide">${head("Ba phương án do mô hình chọn", `Chạy ${REC.runs.length} kịch bản: ${(S.routes || []).length} tuyến × ${(REC.nights || []).length} thời lượng (${(REC.nights || []).map((n) => dur(n)).join(", ")}) × ${(REC.configs || []).length} cấu hình chi tiêu · ${D.travelers} người${D.single_rooms ? `, ${D.single_rooms} phòng đơn riêng` : ""}`)}
      <div class="b-grid3 b-fill">${opts.map(([k, l, r], oi) => { if (!r) return `<div class="card">Không có kịch bản nào thỏa điều kiện.</div>`; const pl = planLocs(r, 3, oi);
        const fact = (kk, v) => `<div class="fact"><span class="k">${kk}</span><span>${v}</span></div>`;
        return `<div class="card opt-card scroll${k === "balanced" ? " main" : ""}">${pl.length ? `<div class="banner">${pl.map((x) => tile(x, false, x.city)).join("")}</div>` : ""}
        <div class="obd"><div class="lbl">${esc(l)}</div><h3>${dur(r.params.nights)} · ${esc(r.route.short || r.route.name)}</h3>
        <div class="price"><div class="b-big ${fitClass(r.totals.total.typ)}">${tr(r.totals.total.typ, 2)}</div><div><div class="b-note">/ người · chưa visa</div><div class="b-range">${range3(r.totals.total, (v) => tr(v))}</div></div><div style="margin-left:auto">${fitBadge(r)}</div></div>
        ${stack(r, Math.max(...opts.filter((o) => o[2]).map((o) => o[2].totals.total.typ)))}
        <div class="facts">${fact("Bay", `${esc(r.route.entry)} ⇄ ${esc(r.route.exit)} · ${esc(FLIGHT_LABEL[r.params.flight])}`)}${fact("Ở", esc(r.plan.stays.filter((x) => x[1]).map((x) => `${x[0]} ${x[1]}đ`).join(" → ")))}${fact("Lưu trú", esc(ACC_LABEL[r.params.acc]))}${fact("Ăn", esc(DINING_LABEL[r.params.dining]))}${fact("Di chuyển", `${esc(TRANSPORT_LABEL[r.params.transport])} · ${r.experience.transit_hours} h`)}${fact("Trải nghiệm", `${r.experience.sight_days} ngày tham quan · ${r.experience.autumn_counted} điểm lá thu · điểm ${r.experience.score}`)}</div>
        <div class="b-note">${esc(reason(k, r))}</div></div></div>`; }).join("")}</div>
      <div class="legend-row" style="margin:10px 0 0">${PHASES.map(([pk, pl]) => `<span><i class="legend-sw${pk === "contingency" ? " hatch" : ""}" style="--seg:${segFor(pk)}"></i>${esc(pl)}</span>`).join("")}</div>
      <div class="b-note" style="margin-top:6px">${esc(F.recommend_rule || "")} Bảng “đổi ưu tiên / thời điểm” ở slide kế tiếp. ${photoNote}</div></section>`);
    function reason(k, r) {
      const others = opts.map((o) => o[2]).filter((x) => x && x !== r);
      const cheapest = [...REC.runs].filter((x) => x.ok).sort((a, b) => a.totals.total.typ - b.totals.total.typ)[0];
      if (k === "budget") return `Rẻ nhất trong ${REC.runs.length} kịch bản đủ ${REC.min_days || S.min_experience_days || 6} ngày; dư ${tr(CEIL[0] - r.totals.total.typ, 1)} so với ${tr(CEIL[0], 0)}. Đánh đổi: ${ACC_LABEL[r.params.acc].toLowerCase()}, ăn ${DINING_LABEL[r.params.dining].toLowerCase()}.`;
      if (k === "balanced") return `Cấu hình mức Cân bằng (phòng riêng, ăn cân bằng, tàu, bay thẳng) có điểm trải nghiệm cao nhất mà mức giữa vẫn ≤ ${tr(r.totals.total.typ <= CEIL[0] ? CEIL[0] : CEIL[1], 0)}.${others.length ? ` So với phương án tiết kiệm: ${signTr(r.totals.total.typ - (REC.budget ? REC.budget.totals.total.typ : 0))}.` : ""}`;
      return `Điểm trải nghiệm cao nhất (${r.experience.score}) trong các kịch bản có mức giữa ≤ ${tr(CEIL[1], 0)}; ${r.experience.sight_days} ngày tham quan.${cheapest ? "" : ""}`;
    } } });

  addSlide({ id: "priorities", group: G.REC, label: "Khi đổi ưu tiên / thời điểm", build: () => el(`<section class="slide">${head("Kết luận có điều kiện", "Phương án cân bằng đổi thế nào khi đổi ưu tiên hoặc thời điểm đi", `<span class="small muted">dòng nền xanh = trùng với khuyến nghị chính</span>`)}
      <div class="card scroll b-fill"><table class="t b-tbl"><thead><tr><th>Nếu ưu tiên / thời điểm là…</th><th>Mô hình chọn</th><th class="r">Tổng / người</th></tr></thead><tbody>${Object.entries(S.experience_profiles || {}).map(([pk, pr]) => { const rr = M.recommend(Object.assign({}, D, { exp_profile: pk })); const b = rr.balanced; return `<tr${b && MAIN && b.params.route === MAIN.params.route && b.params.nights === MAIN.params.nights ? ` class="best"` : ""}><td><b>${esc(pr.label)}</b><div class="b-note">${esc(Object.entries(pr.weights).map(([w, v]) => `${w} ${v}`).join(" · "))}</div></td><td>${b ? `${dur(b.params.nights)} · ${esc(b.route.short)}` : "—"}</td><td class="r b-num">${b ? tr(b.totals.total.typ, 2) : ""}</td></tr>`; }).join("")}${WINDOWS.map((w) => { const rr = M.recommend(Object.assign({}, D, { trip_window: w.id })); const e = rr.experience; return `<tr><td><b>Thời điểm: ${esc(w.label)}</b><div class="b-note">trải nghiệm tốt nhất ≤ ${tr(CEIL[1], 0)} · ${esc(w.start)} → ${esc(w.end)} (ngày đại diện, giả định)</div></td><td>${e ? `${dur(e.params.nights)} · ${esc(e.route.short)} · ${e.experience.autumn_counted} điểm lá thu` : "—"}</td><td class="r b-num">${e ? tr(e.totals.total.typ, 2) : ""}</td></tr>`; }).join("")}</tbody></table>${WINDOWS.length ? `<div class="b-note">Giá phòng theo báo giá thật năm ${esc(String(TC.year || ""))} của từng khoảng ngày (Osaka / Kyoto / Kanazawa; căn hộ gộp 2 khoảng). Khoảng giữa tháng 11 còn ngoài khung đặt 365 ngày của nhiều khách sạn → ít lựa chọn, nên tra lại khi khung đặt mở. Vé máy bay vẫn là ước tính (chưa mở bán).</div>` : ""}</div></section>`) });

  addSlide({ id: "itinerary", group: G.REC, label: "Lịch trình đề xuất", build: () => {
    const r = MAIN; const days = []; const legs = M.itineraryLegs(r.route, r.plan); let d = 1;
    const perDay = (S.sight_levels || {})[r.params.sights] || 2; const used = {};
    const take = (city) => { const list = (S.sights || {})[city] || []; used[city] = used[city] || 0; const out = list.slice(used[city], used[city] + perDay); used[city] += perDay; return out.map((id) => locOf(id)).filter(Boolean); };
    // ngày đi trong ngày đặt từ ngày thứ 2 của mỗi nơi ở (ngày đầu = ngày đến); thừa thì dùng cả ngày đến
    r.plan.stays.filter((s) => s[1] > 0).forEach(([city, nights]) => {
      const trips = (r.plan.day_trips || []).filter((x) => x.split(">")[0] === city);
      const slots = []; for (let i = 1; i < nights; i++) slots.push(i); slots.push(0);
      const tripAt = {}; trips.forEach((t, k) => { if (k < slots.length) tripAt[slots[k]] = t; });
      for (let i = 0; i < nights; i++) {
        const arrive = i === 0 ? legs.find((l) => (l.kind === "arrival" || l.kind === "move") && l.key.split(">")[1] === city) : null;
        const trip = tripAt[i];
        const title = trip ? `${arrive ? arrive.key.replace(">", " → ") + " · " : ""}đi trong ngày ${trip.split(">")[1]}` : (arrive ? arrive.key.replace(">", " → ") : city);
        days.push({ d, city, title, move: !!arrive || !!trip, items: take(trip ? trip.split(">")[1] : city) });
        d++;
      }
    });
    const last = legs[legs.length - 1]; days.push({ d, city: r.route.exit, title: `${last.key.replace(">", " → ")} · bay về`, move: true, items: [] });
    const fitOf = (l) => { if (!l.autumn_peak || !l.autumn_peak.start || !TRIP) return ""; const doy = (s) => { const [m, dd] = s.split("-").map(Number); return [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334][m - 1] + dd; }; const ts = doy(TRIP.window.start), te = doy(TRIP.window.end), ps = doy(l.autumn_peak.start), pe = doy(l.autumn_peak.end || l.autumn_peak.start); return ps <= te && pe >= ts ? " 🍁" : ""; };
    const t = phaseTotals(r);
    return el(`<section class="slide">${head(`Lịch trình gợi ý ${dur(r.params.nights)}`, `${esc(r.route.short || r.route.name)} · ${esc(r.route.entry)} ⇄ ${esc(r.route.exit)}`, fitBadge(r))}
      <div class="days" style="--n:${days.length}">${days.map((x) => `<div class="day${x.move ? " move" : ""}"><div class="dbd"><div class="d">Ngày ${x.d} · ${esc(x.city)}</div><h4>${esc(x.title)}</h4></div>${x.items.length ? x.items.map((l) => (imgOf(l) ? `<div class="tile" title="Ảnh: ${esc(imgOf(l).author)} · ${esc(imgOf(l).license)} · Wikimedia Commons">${ph(l)}<div class="cap"><b>${esc(l.name_en)}${fitOf(l)}</b></div></div>` : `<div class="ph none dtx"><span>${esc(l.name_en)}${fitOf(l)}</span></div>`)).join("") : `<div class="ph none dtx"><span>✈ bay về</span></div>`}</div>`).join("")}</div>
      <div class="b-grid2" style="margin-top:12px"><div class="card"><h3>Ngân sách theo nhóm (mỗi người) — tổng ${tr(r.totals.total.typ, 2)} <span class="b-note">(${range3(r.totals.total, (v) => tr(v))})</span></h3><div class="hbars phase">${PHASES.map(([k, l]) => `<div class="lab">${esc(l)}</div><div class="track" data-tip="${esc(l)}: ${esc(tr(t[k], 2))} (${((t[k] / (r.totals.with_contingency.typ || 1)) * 100).toFixed(0)}%)"><i class="${k === "contingency" ? "hatch" : ""}" style="width:${(t[k] / Math.max(...PHASES.map(([kk]) => t[kk]))) * 100}%;--seg:${segFor(k)}"></i></div><div class="b-num">${tr(t[k], 2)}</div>`).join("")}</div></div>
        <div class="card"><h3>Có thể tối ưu thêm</h3><ul class="b-list small">${(F.optimizations || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul><div class="b-note">🍁 = thường đẹp đúng dịp đầu tháng 11 (data/locations.js → autumn_peak). Thứ tự điểm lấy từ danh sách ưu tiên của mô hình; điều chỉnh tự do trong deck Lịch trình. ${photoNote}</div></div></div></section>`); } });

  addSlide({ id: "risks", group: G.REC, label: "Rủi ro & dự phòng", build: () => el(`<section class="slide">${head("Rủi ro chi phí &amp; mức dự phòng", "Dự phòng " + (MAIN ? MAIN.params.contingency_pct : 10) + "% ≈ " + (MAIN ? tr(MAIN.contingency.vnd.typ, 2) : "—") + " / người")}
      <div class="card scroll b-fill"><table class="t b-tbl"><thead><tr><th>Rủi ro</th><th>Tác động</th><th>Cách giảm</th><th>Ảnh hưởng tới</th></tr></thead><tbody>${(F.risks || []).map((x) => `<tr><td><b>${esc(x.risk)}</b></td><td class="small">${esc(x.impact)}</td><td class="small">${esc(x.mitigation)}</td><td class="small">${esc(x.affects || "")}</td></tr>`).join("")}</tbody></table>
      <div class="b-note" style="margin-top:8px">Khoảng thấp–cao của tổng (${MAIN ? range3(MAIN.totals.total, (v) => tr(v)) : "—"}) đã phản ánh độ bất định của từng đơn giá; dự phòng phủ các rủi ro ngoài mô hình (đổi lịch, ốm, mất đồ, tỷ giá).</div></div></section>`) });

  /* ------------------------------------------------------------------ 7c. Nguồn & giới hạn */
  const SRC_GROUP = (id) => ({ VISA: "Visa", FLT: "Vé máy bay", ACC: "Lưu trú", TRN: "Di chuyển", DLY: "Ăn uống, tham quan, kết nối" }[(String(id).split("-")[1] || "")] || "Khác");
  addSlide({ id: "sources", group: G.SRC, label: "Nguồn đã dùng", build: () => { const groups = {}; SRC.forEach((s) => (groups[SRC_GROUP(s.source_id)] = groups[SRC_GROUP(s.source_id)] || []).push(s));
    const counts = Object.entries(groups).map(([g, a]) => `<span class="badge neutral">${esc(g)} ${a.length}</span>`).join(" ");
    return el(`<section class="slide">${head("Nguồn đã dùng", `Registry nguồn · ${SRC.length} nguồn · kiểm tra ${esc(A.updated || "")}`, counts)}
      <div class="card scroll b-fill"><table class="t b-tbl"><thead><tr><th>ID</th><th>Chủ đề</th><th>Nhà cung cấp</th><th>Loại</th><th>Truy cập</th><th>Xác minh</th><th>Link</th></tr></thead><tbody>${Object.entries(groups).map(([g, arr]) => `<tr class="sub"><td colspan="7"><b>${esc(g)}</b></td></tr>` + arr.map((s) => `<tr><td class="small"><b>${esc(s.source_id)}</b></td><td class="small">${esc(s.topic)}</td><td class="small">${esc(s.provider)}</td><td class="small">${esc(s.source_type)}</td><td class="small">${esc(s.access_status)}</td><td class="small nowrap">${esc(String(s.verified_at || "").slice(0, 10))}</td><td class="small">${extLink(s.url, "mở ↗")}</td></tr>`).join("")).join("")}</tbody></table></div></section>`); } });
  addSlide({ id: "limits", group: G.SRC, label: "Giới hạn & thông tin còn thiếu", build: () => el(`<section class="slide">${head("Giới hạn của mô hình &amp; thông tin còn thiếu", "Đọc trước khi đặt vé")}
      <div class="b-grid2 b-fill"><div class="card scroll"><h3>Thông tin còn thiếu</h3><table class="t b-tbl"><tbody>${(A.missing_inputs || []).map((m) => `<tr><td class="small"><b>${esc(m.issue_id)}</b></td><td class="small">${esc(m.description)}<div class="b-note">Ảnh hưởng: ${esc(m.affected_module)} · cần: ${esc(m.required_user_input || m.next_action)}</div></td><td><span class="badge ${m.priority === "High" ? "bad" : m.priority === "Medium" ? "warn" : "neutral"}">${esc(m.priority)}</span></td></tr>`).join("")}</tbody></table></div>
        <div class="card scroll"><h3>Giới hạn</h3><ul class="b-list small">${(F.limitations || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul><div class="b-note" style="margin-top:10px">Cập nhật dữ liệu: ${esc(A.updated || "")} · Phương pháp đầy đủ: docs/budget/BUDGET_CONTEXT.md (không public).</div></div></div></section>`) });

  /* ------------------------------------------------------------------ 8. deck */
  const deck = $("#deck"); let current = 0;
  slides.forEach((s, i) => { const node = s.build(); node.id = `slide-${s.id}`; node.dataset.index = i; deck.appendChild(node); s.node = node; });
  const sectionPill = $("#section-pill"), counter = $("#counter"), progress = $("#progress"), bar = $("#section-bar");
  const groups = [...new Set(slides.map((s) => s.group))];
  groups.forEach((g) => { const span = document.createElement("span"); span.title = g; span.addEventListener("click", () => go(slides.findIndex((s) => s.group === g))); bar.appendChild(span); });
  function go(i, push) {
    if (i < 0 || i >= slides.length) return; slides[current].node.classList.remove("active"); current = i; const s = slides[i]; s.node.classList.add("active");
    counter.textContent = `${i + 1} / ${slides.length}`; progress.style.width = `${((i + 1) / slides.length) * 100}%`; sectionPill.textContent = `${s.group} · ${s.label}`;
    [...bar.children].forEach((sp, j) => sp.classList.toggle("on", groups[j] === s.group));
    if (s.id === "simulator" && s.node._paint) s.node._paint(); else if (s.id === "breakdown") lineCtx = MAIN;
    if (push !== false) history.replaceState(null, "", `#/${s.id}`);
    groupsEl.querySelectorAll("a").forEach((a) => a.classList.toggle("on", a.dataset.id === s.id));
  }
  const prev = () => go(current - 1), next = () => go(current + 1);
  $("#btn-prev").addEventListener("click", prev); $("#btn-next").addEventListener("click", next);
  const menu = $("#menu"), groupsEl = $(".groups", menu);
  groups.forEach((g) => { const box = el(`<div class="group" style="--c:var(--line-2)"><h3>${esc(g)}</h3></div>`); slides.filter((s) => s.group === g).forEach((s) => { const a = el(`<a href="#/${esc(s.id)}">${esc(s.label)}</a>`); a.dataset.id = s.id; a.addEventListener("click", (e) => { e.preventDefault(); go(slides.indexOf(s)); menu.classList.remove("open"); }); box.appendChild(a); }); groupsEl.appendChild(box); });
  $("#btn-menu").addEventListener("click", () => menu.classList.add("open")); $(".close", menu).addEventListener("click", () => menu.classList.remove("open"));

  /* modal: nguồn & cách tính của một dòng / một đơn giá */
  const modal = $("#modal"), modalContent = $(".content", modal);
  function rateHTML(id) {
    const r = R[id]; if (!r) return `<p>Không có đơn giá <code>${esc(id)}</code>.</p>`;
    const inputs = (r.inputs || []).map(evOf).filter(Boolean); const srcs = [...new Set((r.source_ids || []).concat(inputs.map((e) => e.source_id)).filter(Boolean))].map(srcOf).filter(Boolean);
    return `<div class="card" style="margin-top:10px"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><b>${esc(r.label)}</b>${badge(r.status)}</div>
      <div class="b-kv small" style="margin-top:6px"><div class="k">ID</div><div><code>${esc(r.id)}</code></div><div class="k">Giá</div><div class="b-num">${range3(r, (v) => (r.unit === "percent" ? `${v}%` : money(v, r.currency)))} <span class="b-note">(thấp – giữa ${money(r.typ, r.currency)} – cao) · ${esc(r.unit || "")}</span></div>${has(r.method) ? `<div class="k">Cách tính</div><div>${esc(r.method)}</div>` : ""}${has(r.notes) ? `<div class="k">Ghi chú</div><div>${esc(r.notes)}</div>` : ""}</div>
      ${inputs.length ? `<div class="src" style="margin-top:10px">Dữ liệu đầu vào</div><table class="t b-tbl"><tbody>${inputs.map((e) => `<tr><td class="small">${esc(e.item_name)}<div class="b-note">${esc(e.conditions || e.travel_date_or_period || "")}</div></td><td class="r b-num small">${range3({ low: e.original_price_min, typ: e.original_price_min, high: e.original_price_max ?? e.original_price_min }, (v) => money(v, e.currency))}</td><td>${badge(e.verification_status)}</td><td class="small">${extLink(e.source_url)}</td></tr>`).join("")}</tbody></table>` : ""}
      ${srcs.length ? `<div class="src" style="margin-top:10px">Nguồn</div><ul class="b-list small">${srcs.map((s) => `<li><b>${esc(s.source_id)}</b> ${esc(s.provider)} — ${esc(s.topic)} · ${esc(s.verified_at)} ${extLink(s.url)}</li>`).join("")}</ul>` : ""}</div>`;
  }
  function openLine(key) {
    const res = lineCtx || MAIN; const l = res.lines.concat([res.contingency], res.optional || []).find((x) => x.key === key); if (!l) return;
    modalContent.innerHTML = `<div class="kicker">${esc(REQ[l.requirement] || "")} · ${esc(l.phase)}</div><h2>${esc(l.label)}</h2><div class="b-mid" style="margin-top:8px">${tr(l.vnd.typ, 2)} <span class="b-note">/ người · ${range3(l.vnd, (v) => tr(v, 2))}</span></div><div class="small" style="margin-top:4px">Công thức: ${esc(l.basis || "")} · tiền gốc ${esc(l.currency)} ${range3(l.t, (v) => money(v, l.currency))}</div>${(l.ids || []).map(rateHTML).join("") || `<p class="small">${l.key === "contingency" ? "Dự phòng là tham số (assumptions.defaults.contingency_pct), áp một lần trên tổng bắt buộc + nên có + có điều kiện." : "Không có đơn giá."}</p>`}`;
    modal.classList.add("open");
  }
  const openRate = (id) => { modalContent.innerHTML = `<h2>Đơn giá</h2>${rateHTML(id)}`; modal.classList.add("open"); };
  const closeModal = () => modal.classList.remove("open");
  $(".close", modal).addEventListener("click", closeModal); modal.addEventListener("click", (e) => { if (e.target === modal) closeModal(); });
  deck.addEventListener("click", (e) => { if (e.target.closest("a")) return; const ln = e.target.closest("[data-line]"); if (ln) return openLine(ln.dataset.line); const rt = e.target.closest("[data-rate]"); if (rt) openRate(rt.dataset.rate); });

  /* tooltip cho thanh biểu đồ */
  const tip = document.createElement("div"); tip.id = "b-tip"; document.body.appendChild(tip);
  deck.addEventListener("mousemove", (e) => { const t = e.target.closest("[data-tip]"); if (!t) { tip.style.display = "none"; return; } tip.textContent = t.dataset.tip; tip.style.display = "block"; const x = Math.min(window.innerWidth - tip.offsetWidth - 8, e.clientX + 14); tip.style.left = x + "px"; tip.style.top = (e.clientY + 16) + "px"; });
  deck.addEventListener("mouseleave", () => (tip.style.display = "none"));

  document.addEventListener("keydown", (e) => { if (e.target.matches("input, textarea, select")) return;
    if (e.key === "Escape") { if (modal.classList.contains("open")) closeModal(); else menu.classList.remove("open"); return; }
    if (modal.classList.contains("open")) return;
    if (e.key === "ArrowRight" || e.key === "PageDown" || (e.key === " " && !e.shiftKey)) { e.preventDefault(); next(); }
    else if (e.key === "ArrowLeft" || e.key === "PageUp" || (e.key === " " && e.shiftKey)) { e.preventDefault(); prev(); }
    else if (e.key === "Home") go(0); else if (e.key === "End") go(slides.length - 1);
    else if (e.key.toLowerCase() === "m") menu.classList.toggle("open"); });
  window.addEventListener("hashchange", () => { const id = location.hash.replace(/^#\/?/, ""); const i = slides.findIndex((s) => s.id === id); if (i >= 0 && i !== current) go(i, false); });
  const startId = location.hash.replace(/^#\/?/, ""); const startIdx = slides.findIndex((s) => s.id === startId);
  slides[0].node.classList.add("active"); go(startIdx >= 0 ? startIdx : 0, false);

  window.JTB = { slides, go, model: M, main: MAIN, rec: REC, sim: () => simRes, setSim: (p) => { Object.assign(simState, p); const s = slides.find((x) => x.id === "simulator"); s.node._paint(); return simRes; } };
})();
