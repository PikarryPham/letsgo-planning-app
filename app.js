/* =====================================================================
   LOGIC + PRESENTATION LAYER — app.js
   Đọc lớp dữ liệu (window.*Data) và sinh toàn bộ deck.
   Không có địa điểm nào hard-code ở đây: thêm region trong data/regions.js
   và địa điểm trong data/locations.js là các slide chương, bản đồ, số liệu
   và menu tự xuất hiện.
   Quy ước ngôn ngữ: giao diện tiếng Việt; tên địa danh / địa điểm / ga tàu
   giữ nguyên (không dịch). Các khóa dữ liệu (category, verification_status,
   access_status…) giữ tiếng Anh và được ánh xạ sang nhãn tiếng Việt ở đây.
   Các phần của file:
     1. helpers            5. slide templates (mở đầu)
     2. dẫn xuất dữ liệu   6. slide templates (theo vùng)
     3. map engine (SVG)   7. slide templates (hệ thống)
     4. detail view        8. deck: build, điều hướng, menu, modal
   Hai phiên bản dùng chung file này:
     index.html            bản public — không có chương "Hệ thống"
     index-internal.html   bản nội bộ (<body data-edition="full">) — đủ mọi
                           slide, KHÔNG deploy (xem .vercelignore)
   ===================================================================== */
(function () {
  "use strict";

  /* ------------------------------------------------------------------ 1. helpers */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const el = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const has = (v) => v !== undefined && v !== null && String(v).trim() !== "" && !(Array.isArray(v) && v.length === 0);

  const CATEGORY_COLORS = {
    "Nature": "#4F8A5B", "Scenic View": "#3B7FA8", "Autumn Foliage": "#C8552E", "Shrine": "#B5453A", "Temple": "#8A5A3C",
    "Castle": "#5C5F7A", "Garden": "#6B9A3C", "Historic Area": "#9A7A2E", "Animal": "#D08A2B", "Museum": "#6F5BA8",
    "Food": "#C9493F", "Shopping": "#2E7F8C", "Onsen": "#B05A7A", "Coast": "#2F74B5", "Mountain": "#5A6E52",
    "Lake": "#2B8AA6", "Park": "#58A05E", "Observation Point": "#3E6E9F", "Lodging": "#8C8C8C", "Other": "#7B7F8A"
  };
  const CATEGORY_LABELS = {
    "Nature": "Thiên nhiên", "Scenic View": "Cảnh đẹp", "Autumn Foliage": "Lá thu", "Shrine": "Đền (thần xã)", "Temple": "Chùa",
    "Castle": "Lâu đài", "Garden": "Vườn", "Historic Area": "Khu phố cổ / di tích", "Animal": "Động vật", "Museum": "Bảo tàng",
    "Food": "Ẩm thực", "Shopping": "Mua sắm", "Onsen": "Onsen", "Coast": "Bờ biển", "Mountain": "Núi",
    "Lake": "Hồ", "Park": "Công viên", "Observation Point": "Đài quan sát", "Lodging": "Lưu trú", "Other": "Khác"
  };
  const catColor = (c) => CATEGORY_COLORS[c] || CATEGORY_COLORS.Other;
  const catLabel = (c) => CATEGORY_LABELS[c] || c || "Khác";
  const chip = (c) => `<span class="chip" style="--cat:${catColor(c)}"><i class="dot"></i>${esc(catLabel(c))}</span>`;

  const VERIF = {
    "Verified from Google Maps Collection": ["ok", "Đã xác minh · Google Maps"],
    "Verified from User Input": ["ok", "Đã xác minh · bạn cung cấp"],
    "Verified from External Source": ["ok", "Đã xác minh · nguồn ngoài"],
    "Partially Verified": ["warn", "Xác minh một phần"],
    "Needs Verification": ["warn", "Cần xác minh"],
    "Needs User Input": ["bad", "Cần bạn bổ sung"],
    "Unable to Verify": ["bad", "Không xác minh được"]
  };
  const verifBadge = (status, short) => { const v = VERIF[status] || ["neutral", status || "Không rõ"]; return `<span class="badge ${v[0]}">${short ? v[1].split(" · ")[0] : v[1]}</span>`; };
  const CONF = { High: "cao", Medium: "trung bình", Low: "thấp", Unknown: "không rõ" };
  const confBadge = (c) => has(c) ? `<span class="badge outline ${c === "High" ? "ok" : c === "Medium" ? "warn" : "bad"}">Độ tin cậy ${CONF[c] || esc(c)}</span>` : "";
  const isVerified = (l) => /^Verified/.test(l.verification_status || "");
  const ACCESS = { "Accessible": ["ok", "Truy cập được"], "Partially Accessible": ["warn", "Truy cập một phần"], "Authentication Required": ["bad", "Yêu cầu đăng nhập"], "Permission Denied": ["bad", "Bị từ chối quyền"], "Unsupported by Current Environment": ["bad", "Môi trường không hỗ trợ"], "Broken Link": ["bad", "Link hỏng"], "Unknown": ["neutral", "Không rõ"] };
  const accessBadge = (s) => { const a = ACCESS[s] || ["neutral", s]; return `<span class="badge ${a[0]}">${esc(a[1])}</span>`; };
  const LEGCONF = { "Verified": ["ok", "Đã xác minh"], "Likely": ["warn", "Khả năng cao"], "Needs verification": ["bad", "Cần xác minh"] };
  const legConfBadge = (c) => { const a = LEGCONF[c] || ["neutral", c]; return `<span class="badge ${a[0]}">${esc(a[1])}</span>`; };
  const FIT = { best: "Phù hợp nhất", good: "Tốt", possible: "Có thể", future: "Sau này" };

  // Lá thu: autumn_peak = { start, end, color_start, kind, source, note } (ngày "MM-DD", mức điển hình 例年の見頃),
  // so với khoảng ngày đi trong data/trip.js.
  const doy = (s) => { const [m, d] = String(s).split("-").map(Number); return [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334][m - 1] + d; };
  const dm = (s) => { const [m, d] = String(s).split("-").map(Number); return `${d}/${m}`; };
  const peakRange = (a) => { if (!a || !a.start) return ""; if (!a.end || a.end === a.start) return dm(a.start);
    return a.start.slice(0, 2) === a.end.slice(0, 2) ? `${+a.start.slice(3)}–${dm(a.end)}` : `${dm(a.start)}–${dm(a.end)}`; };
  const AUTUMN_FIT = { peak: ["ok", "Đẹp đúng dịp"], early: ["warn", "Mới chớm màu"], late: ["neutral", "Thường đẹp muộn hơn"], past: ["neutral", "Thường đã qua đỉnh"] };
  const AUTUMN_KIND = { momiji: "lá đỏ / lá vàng", susuki: "cỏ lau susuki", unkai: "biển mây", ginkgo: "lá vàng ginkgo" };
  function autumnFit(l) {
    const a = l.autumn_peak; if (!TRIP || !TRIP.window || !a || !a.start) return null;
    const t0 = doy(TRIP.window.start), t1 = doy(TRIP.window.end), s = doy(a.start), e = doy(a.end || a.start);
    if (s <= t1 && e >= t0) return "peak"; if (e < t0) return "past";
    return (a.color_start && doy(a.color_start) <= t1) || s - t1 <= 10 ? "early" : "late";
  }
  const autumnBadge = (f) => f ? `<span class="badge ${AUTUMN_FIT[f][0]}">${AUTUMN_FIT[f][1]}</span>` : "";
  const autumnChip = (l) => { const f = autumnFit(l);
    if (f) return `<span class="chip autumn ${f}" title="Lá thu điển hình ${esc(peakRange(l.autumn_peak))}"><i class="dot"></i>${f === "peak" ? "Lá thu đúng dịp" : "Lá thu " + esc(peakRange(l.autumn_peak))}</span>`;
    return (l.tags || []).includes("autumn") ? `<span class="chip" style="--cat:#C8552E"><i class="dot"></i>Mùa thu</span>` : ""; };

  /* ------------------------------------------------------------------ 2. dẫn xuất dữ liệu */
  const GEO = window.geoData || { japan_outline: [], prefectures_coarse: {}, prefectures_fine: {} };
  const COLL = window.collectionsData || [];
  const MACRO = window.macroRegionsData || [];
  const SECTIONS = window.regionsData || [];
  const AIRPORTS = window.airportData || [];
  const HUBS = window.hubsData || [];
  const LEGS = window.legsData || [];
  const ROUTES = window.routesData || [];
  const FLOW = window.recommendedFlow || { steps: [] };
  const LOCS = window.locationsData || [];
  const MISSING = window.missingLocationsData || [];
  const STATE = window.projectStateData || {};
  const TRIP = window.tripData || null;
  const FULL = document.body.dataset.edition === "full";

  const macroOf = (id) => MACRO.find((m) => m.id === id) || { color: "#777", color_soft: "#eee", name_en: id };
  const sectionOf = (id) => SECTIONS.find((s) => s.id === id);
  const hubOrAirport = (id) => HUBS.find((h) => h.id === id) || AIRPORTS.find((a) => a.id === id);
  const legOf = (id) => LEGS.find((l) => l.id === id);

  LOCS.forEach((l) => {
    if (!l.section) {
      const byCity = SECTIONS.find((s) => s.city && s.prefecture === l.prefecture && s.city === l.city);
      const byPref = SECTIONS.find((s) => !s.city && s.prefecture === l.prefecture && (!s.exclude_city || s.exclude_city !== l.city));
      l.section = (byCity || byPref || {}).id || "unassigned";
    }
    const sec = sectionOf(l.section);
    l.macro_region = l.macro_region || (sec && sec.macro_region) || "unknown";
  });
  const locsOf = (secId) => LOCS.filter((l) => l.section === secId);
  const sectionColor = (sec) => macroOf(sec.macro_region).color;
  const sectionSoft = (sec) => macroOf(sec.macro_region).color_soft;
  const catBreakdown = (list) => { const m = {}; list.forEach((l) => { const c = l.category || "Other"; m[c] = (m[c] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
  const countsOf = (list) => ({ total: list.length, verified: list.filter(isVerified).length, needs: list.filter((l) => !isVerified(l)).length });

  /* ------------------------------------------------------------------ 2b. ảnh địa điểm
     data/images.js (sinh bởi tools/images/build_images.py) = { ID: { file, thumb, title, author, license, source_url, … } }.
     Chỉ địa điểm có ảnh ĐÚNG địa điểm đó (Wikimedia Commons, khớp tên + tọa độ) mới có bản ghi;
     còn lại hiển thị ô màu theo loại — không bao giờ mượn ảnh nơi khác. */
  const IMG = window.locationImagesData || {};
  const ASSET = document.body.dataset.assetBase || "";
  const imgOf = (l) => (l && IMG[l.id]) || null;
  const photo = (l, cls, big) => { const im = imgOf(l), c = catColor(l.category);
    return im ? `<div class="ph ${cls || ""}" style="--cat:${c}"><img loading="lazy" decoding="async" src="${esc(ASSET + (big ? im.file : (im.thumb || im.file)))}" alt="${esc(l.name_en || l.name_saved)}"${im.focus ? ` style="object-position:${esc(im.focus)}"` : ""}></div>`
      : `<div class="ph none ${cls || ""}" style="--cat:${c}"><span>${esc(catLabel(l.category))}</span><small>Chưa có ảnh đúng địa điểm này</small></div>`; };
  const creditText = (im) => `${im.author || "không rõ tác giả"} · ${im.license || ""}`;
  const credit = (im) => `<a href="${esc(im.source_url)}" target="_blank" rel="noopener" data-stop="1" title="${esc(im.title || "")}">Ảnh: ${esc(creditText(im))} · Wikimedia Commons ↗</a>`;
  // ảnh tiêu biểu của một chương: địa điểm nổi bật trước, rồi theo số đánh giá Google
  const leadLocs = (secId, n) => locsOf(secId).filter(imgOf).sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || (+b.rating_count || 0) - (+a.rating_count || 0)).slice(0, n);
  const tile = (l, big, cap) => `<div class="tile" data-loc="${esc(l.id)}">${photo(l, "", big)}<div class="cap">${cap || esc(l.name_en)}</div></div>`;

  /* ------------------------------------------------------------------ 3. map engine */
  function projection(bbox, W, H, pad) {
    const [x0, y0, x1, y1] = bbox; const k = Math.cos(((y0 + y1) / 2) * Math.PI / 180);
    const sx = (x1 - x0) * k, sy = (y1 - y0);
    const scale = Math.min((W - 2 * pad) / sx, (H - 2 * pad) / sy);
    const ox = (W - sx * scale) / 2, oy = (H - sy * scale) / 2;
    const p = (lng, lat) => [ox + (lng - x0) * k * scale, oy + (y1 - lat) * scale];
    p.scale = scale; p.k = k; p.W = W; p.H = H; p.bbox = bbox;
    return p;
  }
  const polyInBbox = (poly, b, m) => poly.some(([x, y]) => x >= b[0] - m && x <= b[2] + m && y >= b[1] - m && y <= b[3] + m);
  const pathOf = (poly, p) => "M" + poly.map(([x, y]) => p(x, y).map((v) => v.toFixed(1)).join(" ")).join("L") + "Z";
  const padBbox = (b, f, minSpan) => { let [x0, y0, x1, y1] = b; const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; let dx = Math.max(x1 - x0, minSpan), dy = Math.max(y1 - y0, minSpan); return [cx - dx * (0.5 + f), cy - dy * (0.5 + f), cx + dx * (0.5 + f), cy + dy * (0.5 + f)]; };
  const bboxOfPolys = (polys) => { let b = [999, 999, -999, -999]; polys.forEach((poly) => poly.forEach(([x, y]) => { b = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)]; })); return b; };
  const bboxOfPoints = (pts) => { let b = [999, 999, -999, -999]; pts.forEach((q) => { b = [Math.min(b[0], q.lng), Math.min(b[1], q.lat), Math.max(b[2], q.lng), Math.max(b[3], q.lat)]; }); return b; };
  const prefPolys = (key, fine) => ((fine ? GEO.prefectures_fine : GEO.prefectures_coarse)[key] || {}).polygons || [];

  function scaleBar(p) {
    const pxPerKm = p.scale / 111; const target = 120 / pxPerKm; const nice = [1, 2, 5, 10, 20, 50, 100, 200, 500].reduce((a, c) => Math.abs(c - target) < Math.abs(a - target) ? c : a, 1);
    const w = nice * pxPerKm; const x = p.W - 24 - w, y = p.H - 18;
    return `<g class="scale"><line x1="${x}" y1="${y}" x2="${x + w}" y2="${y}"/><line x1="${x}" y1="${y - 4}" x2="${x}" y2="${y + 4}"/><line x1="${x + w}" y1="${y - 4}" x2="${x + w}" y2="${y + 4}"/><text x="${x + w / 2}" y="${y - 7}" text-anchor="middle">${nice} km</text></g>`;
  }

  function japanMap(opts) {
    const W = opts.W || 1000, H = opts.H || 640, p = projection(opts.bbox, W, H, opts.pad == null ? 20 : opts.pad);
    const hl = {}; SECTIONS.forEach((s) => { if (s.geo_key) hl[s.geo_key] = macroOf(s.macro_region); (s.extra_prefectures || []).forEach((x) => { const k = x.toLowerCase(); if (!hl[k]) hl[k] = Object.assign({}, macroOf(s.macro_region), { extra: true }); }); });
    let out = `<svg class="map" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg"><rect class="water" width="${W}" height="${H}"/>`;
    const margin = 0.5;
    if (opts.outline !== false) (GEO.japan_outline || []).forEach((poly) => { if (polyInBbox(poly, opts.bbox, margin)) out += `<path class="land" d="${pathOf(poly, p)}"/>`; });
    Object.entries(GEO.prefectures_coarse || {}).forEach(([k, pref]) => {
      const m = hl[k]; pref.polygons.forEach((poly) => { if (!polyInBbox(poly, opts.bbox, margin)) return;
        out += m ? `<path class="pref hl" style="--fill:${m.extra ? "#fff" : m.color_soft};--stroke:${m.color}" d="${pathOf(poly, p)}"${m.extra ? ` stroke-dasharray="4 3"` : ""}><title>${esc(pref.name_en)} / ${esc(pref.name_ja)}</title></path>` : `<path class="pref" d="${pathOf(poly, p)}"><title>${esc(pref.name_en)} / ${esc(pref.name_ja)}</title></path>`; });
    });
    if (opts.regionLabels) MACRO.forEach((m) => { const keys = Object.keys(hl).filter((k) => hl[k].id === m.id && !hl[k].extra); if (!keys.length) return; const b = bboxOfPolys(keys.flatMap((k) => prefPolys(k))); const [x, y] = p((b[0] + b[2]) / 2, (b[1] + b[3]) / 2); out += `<text class="region-label" style="--fill-text:${m.color}" x="${x + (m.id === "kansai" ? -70 : 60)}" y="${y + (m.id === "kansai" ? 70 : -60)}" text-anchor="middle">${esc(m.name_en)} ${esc(m.name_ja)}</text>`; });
    if (opts.flow) { const pts = (FLOW.steps || []).map((s) => hubOrAirport(s.hub)).filter((h) => h && h.lat); out += `<polyline class="route main" points="${pts.map((h) => p(h.lng, h.lat).map((v) => v.toFixed(1)).join(",")).join(" ")}"/>`; }
    if (opts.route) { const pts = opts.route.map(hubOrAirport).filter((h) => h && h.lat); out += `<polyline class="route main" points="${pts.map((h) => p(h.lng, h.lat).map((v) => v.toFixed(1)).join(",")).join(" ")}"/>`;
      pts.forEach((h, i) => { const [x, y] = p(h.lng, h.lat); const end = i === 0 || i === pts.length - 1; out += `<g class="rstop${h.code ? " ap" : ""}${h.kind === "transfer" ? " tr" : ""}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${end ? 7 : 5}"/><text x="${(x > W * 0.74 ? x - 10 : x + (h.label_dx || 10)).toFixed(1)}" y="${(y + (h.label_dy || 4)).toFixed(1)}"${x > W * 0.74 ? ` text-anchor="end"` : ""}>${i + 1}. ${esc(h.code || h.name_en)}</text></g>`; }); }
    if (opts.airports) AIRPORTS.forEach((a) => { if (!a.lat) return; const [x, y] = p(a.lng, a.lat); if (x < 0 || y < 0 || x > W || y > H) return; out += `<g class="airport"><rect x="${x - 5}" y="${y - 5}" width="10" height="10" transform="rotate(45 ${x} ${y})"/><text x="${x + 9}" y="${y + 4}">${esc(a.code)}</text><title>${esc(a.name_en)} / ${esc(a.name_ja)}</title></g>`; });
    if (opts.hubs) HUBS.forEach((h) => { if (!h.lat || (h.kind === "future" && !opts.future)) return; const [x, y] = p(h.lng, h.lat); if (x < 0 || y < 0 || x > W || y > H) return; const dx = (h.label_dx || 10), dy = (h.label_dy || 4); out += `<g class="hub ${h.kind}"><circle cx="${x}" cy="${y}" r="${h.kind === "city" ? 6 : 4.5}"/><text x="${x + dx}" y="${y + dy}">${esc(h.name_en)} ${esc(h.name_ja || "")}</text></g>`; });
    if (opts.points) opts.points.forEach((q) => { const [x, y] = p(q.lng, q.lat); out += `<g class="marker pt" data-loc="${esc(q.id)}" transform="translate(${x.toFixed(1)},${y.toFixed(1)})"><circle r="${q.r || 6}" style="fill:${q.color};stroke:#fff"/><title>${esc(q.title)}</title></g>`; });
    if (opts.inset) { const ib = opts.inset, iw = 170, ih = 150, ip = projection(ib, iw, ih, 6); let g = `<g transform="translate(${W - iw - 10},10)"><rect width="${iw}" height="${ih}" fill="#fff" stroke="#D5D0C6" rx="6"/>`; (GEO.japan_outline || []).forEach((poly) => { g += `<path class="land" d="${pathOf(poly, ip)}"/>`; }); const [ax, ay] = ip(opts.bbox[0], opts.bbox[3]), [bx, by] = ip(opts.bbox[2], opts.bbox[1]); g += `<rect x="${ax}" y="${ay}" width="${bx - ax}" height="${by - ay}" fill="none" stroke="var(--accent)" stroke-width="1.5"/></g>`; out += g; }
    if (opts.scale !== false) out += scaleBar(p);
    return out + "</svg>";
  }

  function sectionMap(sec, list, opts) {
    opts = opts || {}; const W = opts.W || 1000, H = opts.H || 640;
    const keys = [sec.geo_key].concat((sec.extra_prefectures || []).map((x) => x.toLowerCase())).filter(Boolean);
    const pts = list.filter((l) => has(l.latitude) && has(l.longitude)).map((l) => ({ lat: +l.latitude, lng: +l.longitude, l }));
    let bbox = opts.bbox || (opts.fitPrefecture || !pts.length ? bboxOfPolys(keys.flatMap((k) => prefPolys(k))) : padBbox(bboxOfPoints(pts), 0.12, 0.08));
    const p = projection(bbox, W, H, opts.pad == null ? 16 : opts.pad);
    const color = sectionColor(sec), soft = sectionSoft(sec);
    let out = `<svg class="map" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg"><rect class="water" width="${W}" height="${H}"/>`;
    Object.entries(GEO.prefectures_coarse || {}).forEach(([k, pref]) => { if (keys.includes(k)) return; pref.polygons.forEach((poly) => { if (polyInBbox(poly, bbox, 0.6)) out += `<path class="pref dim" d="${pathOf(poly, p)}"><title>${esc(pref.name_en)}</title></path>`; }); });
    keys.forEach((k, i) => { const pref = GEO.prefectures_fine[k]; if (!pref) return; pref.polygons.forEach((poly) => { if (polyInBbox(poly, bbox, 0.6)) out += `<path class="pref hl" style="--fill:${i ? "#fff" : soft};--stroke:${color}" d="${pathOf(poly, p)}"${i ? ' stroke-dasharray="4 3"' : ""}><title>${esc(pref.name_en)} / ${esc(pref.name_ja)}</title></path>`; }); });
    if (opts.hubs !== false) HUBS.forEach((h) => { if (!h.lat || h.kind === "future") return; const [x, y] = p(h.lng, h.lat); if (x < 10 || y < 10 || x > W - 10 || y > H - 10) return; out += `<g class="hub transfer"><circle cx="${x}" cy="${y}" r="4"/><text x="${x + 8}" y="${y - 6}">Ga ${esc(h.name_en)}</text></g>`; });
    if (opts.labels) opts.labels.forEach((lb) => { const [x, y] = p(lb.lng, lb.lat); out += `<text class="label ${lb.cls || ""}" x="${x}" y="${y}" text-anchor="middle">${esc(lb.text)}</text>`; });
    pts.forEach((q, i) => { const [x, y] = p(q.lng, q.lat); const n = q.l._num || (i + 1); const r = opts.markerR || 9; out += `<g class="marker ${isVerified(q.l) ? "" : "unverified"}" data-loc="${esc(q.l.id)}" transform="translate(${x.toFixed(1)},${y.toFixed(1)})"><circle r="${r}"/><text>${opts.noNumbers ? "" : n}</text><title>${esc(q.l.name_en)}${has(q.l.name_ja) ? " / " + esc(q.l.name_ja) : ""}</title></g>`; });
    if (opts.scale !== false) out += scaleBar(p);
    return out + "</svg>";
  }

  /* ------------------------------------------------------------------ 4. detail view */
  function detailHTML(l, withMap) {
    const sec = sectionOf(l.section) || {}; const coll = COLL.find((c) => c.id === l.source_collection) || {};
    const kv = [];
    const row = (k, v) => { if (has(v)) kv.push(`<div class="k">${k}</div><div>${v}</div>`); };
    const dedupe = (arr) => arr.filter(has).filter((v, i, a) => a.indexOf(v) === i);
    row("Loại", chip(l.category) + (has(l.category_raw) && l.category_raw !== l.category ? ` <span class="muted small">Google: ${esc(l.category_raw)}</span>` : ""));
    row("Khu vực", dedupe([l.area, l.city, l.prefecture]).map(esc).join(" · ") + (has(l.prefecture_ja) ? ` <span class="ja">${esc(dedupe([l.area_ja, l.city_ja, l.prefecture_ja]).join(" · "))}</span>` : ""));
    row("Địa chỉ", has(l.address_en) ? esc(l.address_en) + (has(l.address_ja) ? `<div class="ja small">${esc(l.address_ja)}</div>` : "") : "");
    row("Điểm nổi bật", has(l.highlights) ? `<ul>${l.highlights.map((h) => `<li>${esc(h)}</li>`).join("")}</ul>` : "");
    row("Mùa đẹp nhất", esc(l.best_season));
    if (l.autumn_peak && l.autumn_peak.start) { const a = l.autumn_peak; row("Lá thu (điển hình)", `<b>${esc(peakRange(a))}</b> · ${esc(AUTUMN_KIND[a.kind] || a.kind || "")} ${autumnBadge(autumnFit(l))}${TRIP ? ` <span class="small muted">so với chuyến đi ${esc(TRIP.label.toLowerCase())}</span>` : ""}<div class="small muted" style="margin-top:4px">${esc(a.note || "")}${has(a.source) ? ` · <a href="${esc(a.source)}" target="_blank" rel="noopener">nguồn ↗</a>` : ""}</div>`); }
    row("Thời gian tham quan", esc(l.estimated_visit_duration));
    row("Ga gần nhất", esc(l.nearest_major_station));
    row("Đầu mối giao thông", esc(l.nearest_transport_hub));
    row("Cách di chuyển", esc(l.transportation_notes));
    row("Đánh giá Google", has(l.rating) ? `${esc(l.rating)}${has(l.rating_count) ? ` (${esc(l.rating_count)} đánh giá)` : ""} <span class="muted small">ảnh chụp từ list đã lưu</span>` : "");
    row("Xác minh", `${verifBadge(l.verification_status)} ${confBadge(l.confidence)}<div class="small muted" style="margin-top:4px">Danh tính: ${esc({ "Merged": "Google Maps + dữ liệu bổ sung", "Google Maps Collection": "Google Maps collection", "Manual User Input": "bạn nhập tay", "External Research": "nghiên cứu ngoài" }[l.source_type] || l.source_type || "")} · ${esc(coll.name_en || l.source_collection || "")} ${has(l.verification_notes) ? "· " + esc(l.verification_notes) : ""}</div>`);
    row("Ghi chú", esc(l.notes));
    if (has(l.tags)) row("Tags", l.tags.map((t) => `<span class="chip">${esc(t)}</span>`).join(" "));
    const note = has(l.user_notes) ? `<div class="note"><div class="src">Ghi chú đã lưu · từ list Google Maps của bạn</div>${esc(l.user_notes)}</div>` : "";
    const enriched = has(l.enrichment_sources) ? `<div class="src" style="margin-top:10px">Dữ liệu bổ sung (enriched): ${esc(l.enrichment_sources)}</div>` : "";
    const link = has(l.google_maps_url) ? `<a class="btn primary" href="${esc(l.google_maps_url)}" target="_blank" rel="noopener">Mở trên Google Maps ↗</a>` : `<span class="badge bad">Chưa có URL Google Maps đã xác minh</span>`;
    const map = withMap && has(l.latitude) ? `<div class="map-wrap">${sectionMap(sec, [l], { W: 520, H: 400, bbox: padBbox([+l.longitude, +l.latitude, +l.longitude, +l.latitude], 0, 0.24), markerR: 10, noNumbers: true, hubs: true })}</div>` : "";
    const im = imgOf(l); const hero = im ? `<figure class="hero">${photo(l, "", true)}<figcaption>${credit(im)}</figcaption></figure>` : "";
    return `<div class="detail${im ? " has-photo" : ""}"><div><div class="kicker" style="--region:${sectionColor(sec)}">${esc(l.id)} · ${esc(sec.name_en || "")} ${esc(sec.name_ja || "")}</div><h2>${esc(l.name_en || l.name_saved)}${has(l.name_ja) ? `<span class="ja">${esc(l.name_ja)}</span>` : ""}</h2>${has(l.short_description) ? `<p class="desc" style="color:var(--ink-2);margin:12px 0 0">${esc(l.short_description)}</p>` : ""}<div class="kv">${kv.join("")}</div>${enriched}</div><div class="side">${hero}<div style="display:flex;gap:10px;flex-wrap:wrap">${link}</div>${note}${map}${has(l.latitude) ? `<div class="small muted">${(+l.latitude).toFixed(5)}, ${(+l.longitude).toFixed(5)} · lấy từ trang địa điểm Google Maps</div>` : `<div class="small muted">Chưa có tọa độ đã xác minh — không vẽ marker.</div>`}</div></div>`;
  }

  /* ------------------------------------------------------------------ 5. slide templates — mở đầu */
  const slides = [];
  const addSlide = (s) => { slides.push(s); return s; };
  const head = (title, kicker, right) => `<div class="slide-head"><div>${kicker ? `<div class="kicker">${kicker}</div>` : ""}<h2>${title}</h2></div>${right ? `<div>${right}</div>` : ""}</div>`;
  const INTRO = "Mở đầu", SYSTEM = "Hệ thống";

  const allCounts = countsOf(LOCS);
  const japanFull = [128.5, 30.6, 146.2, 45.7];
  const focusBbox = (() => { const keys = SECTIONS.map((s) => s.geo_key).filter(Boolean); const b = bboxOfPolys(keys.flatMap((k) => prefPolys(k))); return padBbox(b, 0.22, 1); })();

  const coverTiles = SECTIONS.map((s) => [s, leadLocs(s.id, 1)[0]]).filter((x) => x[1]).slice(0, 6);
  addSlide({ id: "cover", group: INTRO, label: "Trang bìa", build: () => el(`<section class="slide cover">
      ${coverTiles.length >= 3 ? `<div class="mosaic n${coverTiles.length}">${coverTiles.map(([sec, l]) => `<div class="tile" data-go="${esc(sec.id)}" style="--region:${sectionColor(sec)}">${photo(l, "", true)}<div class="cap"><b>${esc(sec.name_en.replace(/\s*\(.*\)/, ""))}</b> <span>${esc(sec.name_ja.replace(/（.*）/, ""))}</span><small>${esc(l.name_en)}</small></div></div>`).join("")}</div>` : `<div class="map-bg">${japanMap({ bbox: japanFull, W: 560, H: 700, scale: false, pad: 10 })}</div>`}
      <div style="position:relative;max-width:${coverTiles.length >= 3 ? 50 : 62}%">
        <div class="kicker" style="--region:var(--accent)">Hệ thống lập kế hoạch du lịch có thể mở rộng</div>
        <h1 class="title">Japan Travel Planning Map<span class="ja">日本旅行計画マップ</span></h1>
        <div class="sub">${SECTIONS.map((s) => `<b>${esc(s.name_en.replace(/\s*\(.*\)/, ""))}</b>`).join(" • ")}</div>
        <div class="meta">${MACRO.filter((m) => SECTIONS.some((s) => s.macro_region === m.id)).map((m) => `<span class="badge" style="background:${m.color_soft};color:${m.color}">${esc(m.name_en)} ${esc(m.name_ja)}</span>`).join("")}<span class="badge neutral">${LOCS.length} địa điểm đã lưu</span><span class="badge ${allCounts.needs ? "warn" : "ok"}">${allCounts.verified} đã xác minh${allCounts.needs ? ` · ${allCounts.needs} cần kiểm tra` : ""}</span><span class="badge neutral">v${esc(STATE.version || "1.0")} · ${esc(STATE.updated || "")}</span></div>
      </div></section>`) });

  addSlide({ id: "japan-overview", group: INTRO, label: "Tổng quan Nhật Bản", build: () => el(`<section class="slide">${head("Các vùng nằm ở đâu so với nhau", "Tổng quan Nhật Bản", `<div class="legend">${MACRO.filter((m) => SECTIONS.some((s) => s.macro_region === m.id)).map((m) => `<span><i class="sw" style="background:${m.color_soft};border:1.5px solid ${m.color}"></i>${esc(m.name_en)} / ${esc(m.name_ja)}</span>`).join("")}<span><i class="sw" style="background:var(--info);border-radius:2px;transform:rotate(45deg);width:10px;height:10px"></i>Sân bay</span><span><i class="sw" style="background:none;border-top:2.5px solid var(--accent);height:0;border-radius:0"></i>Luồng di chuyển đề xuất</span></div>`)}
      <div class="two"><div class="map-wrap">${japanMap({ bbox: focusBbox, hubs: true, airports: true, flow: true, regionLabels: true, inset: japanFull })}</div>
      <div class="panel-list scroll">${MACRO.filter((m) => SECTIONS.some((s) => s.macro_region === m.id)).map((m) => `<div class="card" style="border-left:4px solid ${m.color}"><h3>${esc(m.name_en)} <span class="ja">${esc(m.name_ja)}</span></h3><div class="small muted" style="margin:4px 0 8px">${SECTIONS.filter((s) => s.macro_region === m.id).map((s) => `${esc(s.name_en)} (${locsOf(s.id).length})`).join(" · ")}</div>${(() => { const ls = SECTIONS.filter((s) => s.macro_region === m.id).flatMap((s) => leadLocs(s.id, 2)).slice(0, 6); return ls.length ? `<div class="mini-strip">${ls.map((l) => tile(l)).join("")}</div>` : ""; })()}${m.id === "kansai" ? `<div class="small">Osaka, Nara và Kyoto tạo thành một tam giác gọn: 35–45 phút giữa hai điểm bất kỳ bằng Kintetsu / JR. KIX là cửa ngõ.</div>` : m.id === "hokuriku" ? `<div class="small">Fukui và Kanazawa nằm nối tiếp trên tuyến Hokuriku Shinkansen (Tsuruga → Fukui → Kanazawa → Toyama). Từ Kyoto đi Thunderbird + đổi tàu một lần ở Tsuruga, ~2 giờ tới Kanazawa.</div>` : ""}</div>`).join("")}
      <div class="card"><h3>Cách đọc bản đồ</h3><div class="small" style="margin-top:6px">Tỉnh được tô màu là tỉnh có địa điểm đã lưu; viền đứt = tỉnh chỉ có một địa điểm "lấn sang" (Shiga: Enryaku-ji). Đường đỏ là luồng di chuyển đề xuất từ nam lên bắc. Hình thoi xám là các sân bay cửa ngõ.</div></div></div></div></section>`) });

  addSlide({ id: "coverage", group: INTRO, label: "Độ phủ dữ liệu", build: () => {
    const cards = COLL.map((c) => { const list = LOCS.filter((l) => l.source_collection === c.id); const k = countsOf(list); const miss = MISSING.filter((m) => m.source_collection === c.id && m.status !== "Resolved").length;
      return `<div class="card"><h3>${esc(c.name_en)} <span class="ja">${esc(c.name_ja)}</span></h3><div class="small muted">Tên list trên Google: “${esc(c.google_list_title)}” · ${esc(c.visibility)}</div><div style="margin-top:8px">${accessBadge(c.access_status)} <span class="badge neutral">kiểm tra ${esc(c.checked_on)}</span></div>
      <div class="nums"><div class="stat"><span class="n">${c.detected_count}<span class="muted" style="font-size:.5em">/${c.declared_count}</span></span><span class="l">đọc được / khai báo</span></div><div class="stat"><span class="n" style="color:var(--ok)">${k.verified}</span><span class="l">đã xác minh</span></div><div class="stat"><span class="n" style="color:${(k.needs + miss) ? "var(--warn)" : "var(--ink-3)"}">${k.needs + miss}</span><span class="l">cần bổ sung / kiểm tra</span></div></div>
      <div class="url"><a href="${esc(c.url)}" target="_blank" rel="noopener">${esc(c.url)}</a></div><div class="small" style="margin-top:8px;color:var(--ink-2)">${esc(c.notes)}</div></div>`; }).join("");
    return el(`<section class="slide">${head("Dataset đã đầy đủ chưa?", "Độ phủ dữ liệu · trạng thái xác minh", `<div class="legend"><span>${verifBadge("Verified from Google Maps Collection")}</span><span>${verifBadge("Partially Verified")}</span><span>${verifBadge("Needs Verification")}</span><span>${verifBadge("Needs User Input")}</span></div>`)}
      <div class="coverage">${cards}</div>
      <div class="grid" style="grid-template-columns:repeat(4,1fr);margin-top:16px"><div class="card"><div class="stat"><span class="n">${LOCS.length}</span><span class="l">địa điểm trong dataset chuẩn</span></div></div><div class="card"><div class="stat"><span class="n" style="color:var(--ok)">${allCounts.verified}</span><span class="l">danh tính xác minh từ Google Maps (tên, URL, tọa độ, địa chỉ)</span></div></div><div class="card"><div class="stat"><span class="n" style="color:${allCounts.needs ? "var(--warn)" : "var(--ink-3)"}">${allCounts.needs}</span><span class="l">xác minh một phần / cần kiểm tra</span></div></div><div class="card"><div class="stat"><span class="n" style="color:${MISSING.filter((m) => m.status !== "Resolved").length ? "var(--bad)" : "var(--ink-3)"}">${MISSING.filter((m) => m.status !== "Resolved").length}</span><span class="l">mục còn mở trong Missing Location Registry</span></div></div></div>
      <div class="small muted" style="margin-top:12px">Cách đọc dữ liệu: theo từng link rút gọn (HTTP 302 → list Google Maps), render list bằng trình duyệt thật và cuộn đến khi số mục khớp với tiêu đề, bấm từng mục để lấy URL địa điểm Google Maps, rồi mở lại từng trang địa điểm bằng tiếng Anh và tiếng Nhật để đọc tên chính thức và địa chỉ. Phần bổ sung (thời gian tham quan, ga, điểm nổi bật) lấy từ nguồn du lịch / đường sắt và được ghi rõ trên từng card.</div></section>`); } });

  addSlide({ id: "airports", group: INTRO, label: "Sân bay cửa ngõ", build: () => el(`<section class="slide">${head("Sân bay nào phù hợp với chuyến đi này?", "Tổng quan sân bay cửa ngõ", `<div class="legend"><span><span class="badge" style="background:#F3DCD6;color:var(--accent)">Phù hợp nhất hiện tại</span></span><span><span class="badge info">Tốt</span></span><span><span class="badge neutral">Có thể / sau này</span></span></div>`)}
      <div class="gw-flow"><span>Sân bay quốc tế</span><i class="icon-arrow">→</i><span>Thành phố lớn / đầu mối đường sắt</span><i class="icon-arrow">→</i><span>Vùng du lịch</span></div>
      <div class="airports">${AIRPORTS.map((a) => `<div class="card airport-card ${a.fit === "best" ? "best" : ""}"><div style="display:flex;justify-content:space-between;align-items:flex-start"><div><div class="code">${esc(a.code)}</div><div style="font-weight:600">${esc(a.name_en)}</div><div class="ja small">${esc(a.name_ja)}</div></div><span class="badge ${a.fit === "best" ? "" : a.fit === "good" ? "info" : "neutral"}" style="${a.fit === "best" ? "background:#F3DCD6;color:var(--accent)" : ""}">${esc(FIT[a.fit] || a.fit)}</span></div><div class="small" style="color:var(--ink-2)">${esc(a.fit_reason)}</div><div class="legs">${(a.access || []).map((g) => `<div class="leg"><div><b>→ ${esc(g.to)}</b><div class="muted">${esc(g.mode)}</div></div><div class="d">${esc(g.duration)}</div></div>`).join("")}</div><div class="small muted" style="margin-top:auto">Phục vụ: ${(a.serves || []).map((s) => (sectionOf(s) || { name_en: s }).name_en).join(", ")}</div></div>`).join("")}</div></section>`) });

  addSlide({ id: "travel-flow", group: INTRO, label: "Luồng di chuyển đề xuất", build: () => {
    const nodes = FLOW.steps.map((s, i) => { const h = hubOrAirport(s.hub) || {}; const leg = s.leg ? legOf(s.leg) : null; const isAp = !!h.code; const sec = h.section ? sectionOf(h.section) : null; const kind = isAp ? "airport" : (h.kind === "transfer" ? "transfer" : "city");
      const node = `<div class="node ${kind}" style="--region:${sec ? sectionColor(sec) : "var(--ink-2)"};--region-soft:${sec ? sectionSoft(sec) : "#eee"}">${sec && !isAp && kind === "city" && leadLocs(sec.id, 1)[0] ? `<div class="pin has-ph" data-loc="${esc(leadLocs(sec.id, 1)[0].id)}" title="${esc(leadLocs(sec.id, 1)[0].name_en)}">${photo(leadLocs(sec.id, 1)[0])}</div>` : `<div class="pin">${esc(s.label)}</div>`}<div class="body"><h3>${esc(isAp ? h.code : (h.name_en || s.label))} <span class="ja">${esc(h.name_ja || "")}</span></h3><div class="sub">${esc(isAp ? h.name_en + " · " : "")}${esc(s.sub)}</div>${sec ? `<div class="small muted" style="margin-top:6px">${locsOf(sec.id).length} địa điểm đã lưu</div>` : ""}</div></div>`;
      const legi = leg && i < FLOW.steps.length - 1 ? `<div class="legi"><div class="line"></div><b>${esc(leg.duration)}</b><span>${esc(leg.line.split("(")[0].split("/")[0].trim())}${leg.transfers ? ` · ${leg.transfers} lần đổi tàu` : ""}</span></div>` : "";
      return node + legi; }).join("");
    return el(`<section class="slide">${head("Luồng di chuyển đề xuất", "Route A · vào từ Kansai, đi lên phía bắc theo Hokuriku Shinkansen", `<span class="badge ok">Không quay đầu</span> <span class="badge neutral">1 lần đổi tàu trên trục chính (Tsuruga)</span>`)}
      <div class="flow">${nodes}</div>
      <div class="flow-notes"><div class="card"><div class="src">Hướng đi</div><div class="small">Nam → bắc. Kansai trước (những ngày đầu còn lệch múi giờ thì đi thành phố), sau đó là vùng quê Hokuriku chậm rãi hơn. Đảo chiều (Route C) khi thêm Tokyo.</div></div><div class="card"><div class="src">Tuyến đường sắt chính</div><div class="small">Kintetsu (Osaka ⇄ Nara ⇄ Kyoto) · JR Thunderbird (Kyoto/Osaka → Tsuruga) · Hokuriku Shinkansen (Tsuruga → Fukui → Kanazawa → Toyama).</div></div><div class="card"><div class="src">Đầu mối đổi tàu</div><div class="small"><b>Tsuruga</b> là lần đổi tàu bắt buộc duy nhất (cùng ga, ~10 phút). Ga Kyoto và ga Kanazawa là điểm đóng quân tự nhiên cho các chuyến đi trong ngày.</div></div><div class="card"><div class="src">Mô hình đi trong ngày</div><div class="small">Ở Osaka hoặc Kyoto để đi Nara; ở Kanazawa để đi Kaga / Noto; ở Fukui hoặc Kanazawa để đi Eiheiji / Dinosaur Museum.</div></div></div></section>`); } });

  const routeBbox = (() => { const hs = ROUTES.flatMap((r) => r.stops).map(hubOrAirport).filter((h) => h && h.lat).map((h) => ({ lat: +h.lat, lng: +h.lng })); return hs.length ? padBbox(bboxOfPoints(hs), 0.14, 1) : focusBbox; })();
  addSlide({ id: "route-options", group: INTRO, label: "Phương án route A / B / C", build: () => el(`<section class="slide">${head("Ba cách xâu chuỗi cùng những địa điểm đó", "Phương án route", `<span class="small muted">Thời gian là thời gian ngồi tàu điển hình; kiểm tra lịch tàu trước khi đặt vé.</span>`)}
      <div class="routes">${ROUTES.map((r) => `<div class="card route-card ${r.recommended ? "rec" : ""}">
        <div class="map-wrap rmap">${japanMap({ bbox: routeBbox, W: 300, H: 240, pad: 10, route: r.stops, scale: false })}</div>
        <div class="rhead"><div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start"><h3>${esc(r.name)}</h3>${r.recommended ? `<span class="badge" style="background:#F3DCD6;color:var(--accent)">Đề xuất</span>` : ""}</div>
          <div class="stops">${r.stops.map((id, i) => { const h = hubOrAirport(id) || { name_en: id }; const isAp = !!h.code; const sec = h.section ? sectionOf(h.section) : null; return `${i ? "<i>→</i>" : ""}<span class="${isAp ? "ap" : h.kind === "transfer" ? "tr" : ""}" style="${sec ? `--region-soft:${sectionSoft(sec)}` : ""}">${esc(isAp ? h.code : h.name_en)}</span>`; }).join("")}</div>
          <div class="fit"><span class="src">Hiện tại</span><span><span class="badge ${r.fit_now_key === "best" ? "ok" : "neutral"}">${esc(r.fit_now)}</span></span><span class="src">Sau này</span><span class="small">${esc(r.fit_future)}</span></div></div>
        <div class="pc pro"><div class="h">Ưu điểm</div><ul>${r.pros.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div><div class="pc con"><div class="h">Nhược điểm</div><ul>${r.cons.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div><div class="pc"><div class="h">Điểm ra</div><ul>${(r.exit_options || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div></div>`).join("")}</div></section>`) });

  addSlide({ id: "inter-region-legs", group: INTRO, label: "Các chặng liên vùng", build: () => el(`<section class="slide">${head("Các chặng liên vùng trong một bảng", "Giao thông · mức tổng quan", `<div class="legend"><span>${legConfBadge("Verified")}</span><span>${legConfBadge("Likely")}</span><span>${legConfBadge("Needs verification")}</span></div>`)}
      <div class="scroll" style="flex:1"><table class="t"><thead><tr><th>Từ</th><th>Đến</th><th>Đi bằng gì</th><th>Thời gian điển hình</th><th>Đổi tàu</th><th>Độ tin cậy</th></tr></thead><tbody>${LEGS.filter((g) => !g.future).map((g) => { const f = hubOrAirport(g.from) || { name_en: g.from }, t = hubOrAirport(g.to) || { name_en: g.to }; return `<tr><td><b>${esc(f.code || f.name_en)}</b></td><td><b>${esc(t.code || t.name_en)}</b></td><td>${esc(g.line)}${has(g.note) ? `<div class="small muted">${esc(g.note)}</div>` : ""}</td><td class="nowrap">${esc(g.duration)}</td><td>${g.transfers}</td><td>${legConfBadge(g.confidence)}</td></tr>`; }).join("")}</tbody></table></div></section>`) });

  /* ------------------------------------------------------------------ 5b. slide templates — lịch đi · lá thu */
  if (TRIP && TRIP.window) {
    const AUTUMN = "Lịch đi · lá thu";
    const FIT_COLOR = { peak: "#C8552E", early: "#D89B2B", late: "#9AA0A6", past: "#C9C4BB" };
    const tripRange = `${dm(TRIP.window.start)}–${dm(TRIP.window.end)}`;
    const byFit = { peak: [], early: [], late: [], past: [] };
    LOCS.forEach((l) => { const f = autumnFit(l); if (f) byFit[f].push(l); });
    Object.values(byFit).forEach((arr) => arr.sort((a, b) => doy(a.autumn_peak.start) - doy(b.autumn_peak.start) || doy(a.autumn_peak.end) - doy(b.autumn_peak.end)));
    const fitOrder = ["past", "late", "early", "peak"];
    const legend = ["peak", "early", "late", "past"].filter((f) => byFit[f].length).map((f) => `<span><i class="sw" style="background:${FIT_COLOR[f]};border-radius:50%"></i>${AUTUMN_FIT[f][1]} (${byFit[f].length})</span>`).join("");
    const aRow = (l) => { const sec = sectionOf(l.section) || {}; return `<div class="row" data-loc="${esc(l.id)}" style="--region:${sectionColor(sec)}">${imgOf(l) ? photo(l, "tn") : `<i class="dot"></i>`}<span class="nm">${esc(l.name_en)}${has(l.name_ja) ? `<span class="ja">${esc(l.name_ja)}</span>` : ""}</span><span class="ar">${esc(sec.name_en || "")} · ${esc(peakRange(l.autumn_peak))}</span></div>`; };
    const aTile = (l) => { const sec = sectionOf(l.section) || {}; return `<div class="tile" data-loc="${esc(l.id)}" style="--region:${sectionColor(sec)}">${photo(l)}<div class="cap"><b>${esc(l.name_en)}</b><small>${esc(sec.name_en || "")} · ${esc(peakRange(l.autumn_peak))}</small></div></div>`; };
    const points = LOCS.filter((l) => autumnFit(l) && has(l.latitude)).sort((a, b) => fitOrder.indexOf(autumnFit(a)) - fitOrder.indexOf(autumnFit(b)))
      .map((l) => ({ id: l.id, lat: +l.latitude, lng: +l.longitude, color: FIT_COLOR[autumnFit(l)], r: autumnFit(l) === "peak" ? 7 : 5, title: `${l.name_en} · lá thu ${peakRange(l.autumn_peak)}` }));

    addSlide({ id: "autumn-overview", group: AUTUMN, label: "Đầu tháng 11 — ngắm lá thu ở đâu", build: () => el(`<section class="slide">${head("Đầu tháng 11 — ngắm lá thu ở đâu?", `Lịch đi đã xác nhận · ${esc(TRIP.label)} (${tripRange}) · ưu tiên ${esc(TRIP.priority.toLowerCase())}`, `<div class="legend">${legend}</div>`)}
      <div class="autumn-overview"><div class="map-wrap">${japanMap({ bbox: focusBbox, W: 760, H: 600, hubs: true, points })}</div>
        <div class="autumn-side"><div class="card autumn-list"><div class="src" style="margin-bottom:6px">Đẹp đúng dịp ${tripRange} · ${byFit.peak.length} địa điểm</div><div class="scroll"><div class="a-tiles">${byFit.peak.map(aTile).join("") || `<div class="small muted">Chưa có địa điểm nào.</div>`}</div></div></div>
        <div class="card"><div class="src">Lưu ý khi chọn ngày</div><ul class="small" style="margin:6px 0 0;padding-left:18px">${(TRIP.notes || []).map((n) => `<li>${esc(n)}</li>`).join("")}</ul></div></div></div></section>`) });

    const COLS = [["peak", "Khoảng đẹp nhất trùng ngày đi — ưu tiên xếp vào lịch."], ["early", "Đỉnh rơi vào khoảng 10 ngày sau chuyến đi — lúc đi lá mới chớm màu."], ["late", "Thường đẹp từ giữa / cuối tháng 11 — đầu tháng 11 lá còn xanh nhiều."]];
    addSlide({ id: "autumn-list", group: AUTUMN, label: "Xếp hạng theo thời điểm lá thu", build: () => el(`<section class="slide">${head("Địa điểm mùa thu, xếp theo mức hợp với chuyến đi", `So thời điểm lá thu điển hình (例年の見頃) với ${esc(TRIP.label.toLowerCase())} (${tripRange})`, `<span class="small muted">Bấm một dòng để xem chi tiết và nguồn.</span>`)}
      <div class="autumn-cols">${COLS.map(([f, sub]) => { const list = f === "late" ? byFit.late.concat(byFit.past) : byFit[f]; return `<div class="card autumn-list"><div style="display:flex;justify-content:space-between;align-items:center">${autumnBadge(f)}<span class="small muted">${list.length} địa điểm</span></div><div class="small muted" style="margin:6px 0 8px">${sub}</div><div class="scroll">${list.map(aRow).join("") || `<div class="small muted">—</div>`}</div></div>`; }).join("")}</div>
      <div class="small muted" style="margin-top:10px">${LOCS.filter((l) => (l.tags || []).includes("autumn") && !autumnFit(l)).length} địa điểm có tag mùa thu nhưng chưa tìm được nguồn thời điểm lá thu — không xếp hạng, không suy đoán.</div></section>`) });
  }

  /* ------------------------------------------------------------------ 6. slide templates — theo vùng */
  const CARDS_PER_SLIDE = 8;   // 4 × 2 — mỗi card có ảnh nên ít card hơn, ít chữ hơn trên một slide
  SECTIONS.forEach((sec) => {
    const list = locsOf(sec.id); list.forEach((l, i) => { l._num = i + 1; });
    const color = sectionColor(sec), soft = sectionSoft(sec), k = countsOf(list), cats = catBreakdown(list);
    const group = `${sec.name_en} / ${sec.name_ja}`;
    const style = `--region:${color};--region-soft:${soft}`;
    const miss = MISSING.filter((m) => m.expected_section === sec.id && m.status !== "Resolved");
    const leads = leadLocs(sec.id, 6);
    const row = (l) => `<div class="row ${isVerified(l) ? "" : "unverified"}" data-loc="${esc(l.id)}"><span class="n">${l._num}</span><span class="nm">${esc(l.name_en)}${has(l.name_ja) ? `<span class="ja">${esc(l.name_ja)}</span>` : ""}</span><span class="ar">${esc(l.area || l.city || "")}</span></div>`;

    addSlide({ id: `${sec.id}`, group, label: "Mở chương", section: sec.id, build: () => el(`<section class="slide section-title" style="${style}">${leads.length >= 3 ? `<div class="collage">${leads.slice(0, 3).map((l) => tile(l, true)).join("")}</div>` : `<div class="map-bg">${sectionMap(sec, list, { W: 600, H: 600, fitPrefecture: true, hubs: false, scale: false, noNumbers: true, markerR: 5, pad: 30 })}</div>`}
      <div style="position:relative;max-width:${leads.length >= 3 ? 48 : 58}%"><div class="kicker">Chương · ${esc(macroOf(sec.macro_region).name_en)} ${esc(macroOf(sec.macro_region).name_ja)} · tỉnh ${esc(sec.prefecture)} ${esc(sec.prefecture_ja || "")}</div><h1 class="big">${esc(sec.name_en)}<span class="ja">${esc(sec.name_ja)}</span></h1>
      <div class="meta"><div class="stat"><span class="n">${k.total}</span><span class="l">địa điểm đã lưu</span></div><div class="stat"><span class="n" style="color:var(--ok)">${k.verified}</span><span class="l">đã xác minh</span></div><div class="stat"><span class="n" style="color:${(k.needs + miss.length) ? "var(--warn)" : "var(--ink-3)"}">${k.needs + miss.length}</span><span class="l">cần kiểm tra / bổ sung</span></div></div></div></section>`) });

    addSlide({ id: `${sec.id}-overview`, group, label: "Tổng quan", section: sec.id, build: () => el(`<section class="slide" style="${style}">${head(`${esc(sec.name_en)} <span class="ja">${esc(sec.name_ja)}</span>`, "Tổng quan vùng", `<span class="badge" style="background:${soft};color:${color}">${esc(macroOf(sec.macro_region).name_en)}</span>`)}
      <div class="overview"><div><div class="desc">${esc(sec.description)}</div><div class="stats"><div class="stat"><span class="n">${k.total}</span><span class="l">đã lưu / đọc được</span></div><div class="stat"><span class="n" style="color:var(--ok)">${k.verified}</span><span class="l">đã xác minh</span></div><div class="stat"><span class="n" style="color:${(k.needs + miss.length) ? "var(--warn)" : "var(--ink-3)"}">${k.needs + miss.length}</span><span class="l">cần bổ sung</span></div></div>
        <div class="card"><div class="src">Ga đầu mối</div><div style="font-weight:600;margin-top:2px">${esc(sec.hub_station || "—")}</div>${(sec.extra_prefectures || []).length ? `<div class="small muted" style="margin-top:6px">Gồm cả địa điểm đã lưu ở tỉnh: ${esc(sec.extra_prefectures.join(", "))} (hiển thị viền đứt).</div>` : ""}<div class="small muted" style="margin-top:6px">Khu vực: ${esc([...new Set(list.map((l) => l.area || l.city).filter(has))].slice(0, 10).join(" · "))}</div></div></div>
      <div class="card cat-card"><div class="src" style="margin-bottom:8px">Phân loại địa điểm</div><div class="bars">${cats.map(([c, n]) => `<span class="chip" style="--cat:${catColor(c)}"><i class="dot"></i>${esc(catLabel(c))}</span><div class="bar"><i style="width:${(n / list.length * 100).toFixed(0)}%;--cat:${catColor(c)}"></i></div><span class="v">${n}</span>`).join("")}</div></div>
      <div class="map-wrap">${sectionMap(sec, list, { W: 560, H: 520, fitPrefecture: true, hubs: true, noNumbers: true, markerR: 5 })}</div></div>
      ${leads.length >= 3 ? `<div class="ov-strip">${leads.map((l) => tile(l)).join("")}</div>` : ""}</section>`) });

    addSlide({ id: `${sec.id}-map`, group, label: "Bản đồ địa điểm", section: sec.id, build: () => el(`<section class="slide" style="${style}">${head(`${esc(sec.name_en)} <span class="ja">${esc(sec.name_ja)}</span> — mọi thứ nằm ở đâu`, "Bản đồ địa điểm", `<span class="small muted">Marker đánh số theo ID (${esc(sec.id.toUpperCase().slice(0, 3))}-xx). Bấm marker hoặc dòng để xem chi tiết.${list.some((l) => !has(l.latitude)) ? " Địa điểm chưa có tọa độ xác minh chỉ liệt kê, không vẽ." : ""}</span>`)}
      <div class="map-slide"><div class="map-wrap">${sectionMap(sec, list, { hubs: true })}</div><div class="card map-index scroll"><div class="${list.length > 14 ? "cols" : ""}">${list.map(row).join("")}</div></div></div></section>`) });

    const dense = (() => { const pts = list.filter((l) => has(l.latitude)); if (pts.length < 14) return null; const C = 0.06, cells = {}; pts.forEach((l) => { const kk = `${Math.floor(l.latitude / C)}_${Math.floor(l.longitude / C)}`; cells[kk] = (cells[kk] || 0) + 1; });
      const best = Object.entries(cells).sort((a, b) => b[1] - a[1])[0]; if (!best) return null; const [cy, cx] = best[0].split("_").map(Number); const bbox = [(cx - 1) * C, (cy - 1) * C, (cx + 2) * C, (cy + 2) * C];
      const inside = pts.filter((l) => l.longitude >= bbox[0] && l.longitude <= bbox[2] && l.latitude >= bbox[1] && l.latitude <= bbox[3]); if (inside.length < 10 || inside.length > pts.length - 3) return null;
      const ib = padBbox(bboxOfPoints(inside.map((l) => ({ lat: +l.latitude, lng: +l.longitude }))), 0.1, 0.05); return { bbox: ib, inside }; })();
    if (dense) addSlide({ id: `${sec.id}-map-zoom`, group, label: "Bản đồ · cụm dày", section: sec.id, build: () => el(`<section class="slide" style="${style}">${head(`${esc(sec.name_en)} <span class="ja">${esc(sec.name_ja)}</span> — phóng to cụm dày`, "Bản đồ địa điểm · zoom", `<span class="small muted">${dense.inside.length}/${list.length} địa điểm nằm trong ô ${Math.round((dense.bbox[2] - dense.bbox[0]) * 111 * Math.cos(dense.bbox[1] * Math.PI / 180))} × ${Math.round((dense.bbox[3] - dense.bbox[1]) * 111)} km này.</span>`)}
      <div class="map-slide"><div class="map-wrap">${sectionMap(sec, dense.inside, { bbox: dense.bbox, hubs: true })}</div><div class="card map-index scroll"><div class="${dense.inside.length > 14 ? "cols" : ""}">${dense.inside.map(row).join("")}</div></div></div></section>`) });

    for (let i = 0; i < list.length; i += CARDS_PER_SLIDE) { const page = list.slice(i, i + CARDS_PER_SLIDE); const pn = Math.floor(i / CARDS_PER_SLIDE) + 1, pages = Math.ceil(list.length / CARDS_PER_SLIDE);
      addSlide({ id: `${sec.id}-places-${pn}`, group, label: `Địa điểm ${i + 1}–${Math.min(i + CARDS_PER_SLIDE, list.length)}`, section: sec.id, build: () => el(`<section class="slide" style="${style}">${head(`${esc(sec.name_en)} <span class="ja">${esc(sec.name_ja)}</span> — địa điểm đã lưu`, "Danh sách địa điểm", `<span class="pager">${i + 1}–${Math.min(i + CARDS_PER_SLIDE, list.length)} / ${list.length}${pages > 1 ? ` · trang ${pn}/${pages}` : ""}</span>`)}
        <div class="cards">${page.map((l) => `<div class="card loc-card ${isVerified(l) ? "" : "unverified"}" data-loc="${esc(l.id)}" style="--region:${color}"><div class="top">${photo(l)}<div class="id"><span>${esc(l.id)}</span><span class="tags">${autumnChip(l)}${isVerified(l) ? "" : verifBadge(l.verification_status, true)}</span></div></div><div class="bd"><h3>${esc(l.name_en || l.name_saved)}${has(l.name_ja) ? `<span class="ja">${esc(l.name_ja)}</span>` : ""}</h3><div class="row">${chip(l.category)}${has(l.area) ? `<span class="small muted">${esc(l.area)}</span>` : has(l.city) ? `<span class="small muted">${esc(l.city)}</span>` : ""}</div><div class="why">${esc(l.short_description || l.user_notes || "")}</div><div class="foot"><span>${has(l.estimated_visit_duration) ? "Tham quan " + esc(l.estimated_visit_duration) : ""}</span><span>${has(l.google_maps_url) ? `<a href="${esc(l.google_maps_url)}" target="_blank" rel="noopener" data-stop="1">Maps ↗</a>` : ""}</span></div></div></div>`).join("")}</div></section>`) }); }

    list.filter((l) => l.featured).forEach((l) => addSlide({ id: `${sec.id}-detail-${l.id.toLowerCase()}`, group, label: `★ ${l.name_en}`, section: sec.id, build: () => el(`<section class="slide" style="${style}">${head(`Địa điểm nổi bật`, "Chi tiết địa điểm")}${detailHTML(l, true)}</section>`) }));
  });

  /* ------------------------------------------------------------------ 6b. slide templates — tham khảo */
  const REF = "Tham khảo";
  const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return u; } };
  const extLink = (u, text) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(text || host(u))} ↗</a>`;
  addSlide({ id: "references", group: REF, label: "Nguồn tham khảo", build: () => {
    const autumnSrc = {}; LOCS.forEach((l) => { const u = l.autumn_peak && l.autumn_peak.source; if (has(u)) { const h = host(u); autumnSrc[h] = (autumnSrc[h] || 0) + 1; } });
    return el(`<section class="slide">${head("Nguồn tham khảo", "Tham khảo · list Google Maps, giao thông, lá thu", `<span class="small muted">Link mở ở tab mới.</span>`)}
      <div class="ref-grid">
        <div class="card"><h3>List Google Maps đã lưu</h3><div class="small muted" style="margin:4px 0 10px">Nguồn chính của mọi địa điểm trong deck.</div>${COLL.map((c) => `<div class="ref-item"><div><b>${esc(c.name_en)}</b> <span class="ja">${esc(c.name_ja)}</span><div class="small muted">Tên trên Google: “${esc(c.google_list_title)}” · ${esc(c.detected_count)} địa điểm</div></div>${extLink(c.url, "Mở list")}</div>`).join("")}
          <div class="small muted" style="margin-top:10px">Link Google Maps của từng địa điểm: xem các slide kế tiếp hoặc nút “Maps ↗” trên mỗi card.</div></div>
        <div class="card"><h3>Sân bay &amp; giao thông</h3><div class="small muted" style="margin:4px 0 10px">Số liệu các chặng tiếp cận; luôn đối chiếu lịch tàu trước khi đặt vé.</div>${AIRPORTS.filter((a) => has(a.sources)).map((a) => `<div class="ref-item"><div><b>${esc(a.code)}</b> <span class="small muted">${esc(a.name_en)}</span></div><div class="links">${a.sources.map((u) => extLink(u)).join("")}</div></div>`).join("")}</div>
        <div class="card"><h3>Lá thu &amp; lịch đi</h3><div class="small muted" style="margin:4px 0 10px">Thời điểm lá thu điển hình của từng địa điểm (link nguồn trong phần chi tiết).</div>${Object.entries(autumnSrc).sort((a, b) => b[1] - a[1]).map(([h, n]) => `<div class="ref-item"><div><b>${esc(h)}</b> <span class="small muted">${n} địa điểm</span></div>${extLink("https://" + h, "Mở trang")}</div>`).join("")}
          ${TRIP && has(TRIP.references) ? `<div class="src" style="margin:12px 0 4px">Theo dõi trước chuyến đi</div>${TRIP.references.map((r) => `<div class="ref-item"><div>${esc(r.label)}</div>${extLink(r.url)}</div>`).join("")}` : ""}</div>
      </div></section>`); } });

  const LINKS_PER_SLIDE = 66;
  const LINK_LOCS = SECTIONS.flatMap((sec) => locsOf(sec.id)).concat(LOCS.filter((l) => !sectionOf(l.section)));  // theo thứ tự chương trong deck
  for (let i = 0, pn = 1; i < LINK_LOCS.length; i += LINKS_PER_SLIDE, pn++) {
    const start = i, page = LINK_LOCS.slice(i, i + LINKS_PER_SLIDE), pages = Math.ceil(LINK_LOCS.length / LINKS_PER_SLIDE), num = pn;
    addSlide({ id: `maps-links-${num}`, group: REF, label: `Link Google Maps ${num}/${pages}`, build: () => {
      let prev = null; const rows = page.map((l) => { const sec = sectionOf(l.section) || {}; const cont = prev === null && start > 0 && LINK_LOCS[start - 1].section === l.section;
        const h = l.section !== prev ? `<div class="sec-h" style="--region:${sectionColor(sec)}">${esc(sec.name_en)} <span class="ja">${esc(sec.name_ja)}</span>${cont ? " (tiếp)" : ""}</div>` : ""; prev = l.section;
        return `${h}<div class="row" data-loc="${esc(l.id)}"><span class="id">${esc(l.id)}</span><span class="nm">${esc(l.name_en || l.name_saved)}</span>${has(l.google_maps_url) ? `<a href="${esc(l.google_maps_url)}" target="_blank" rel="noopener" data-stop="1">Maps ↗</a>` : `<span class="muted">—</span>`}</div>`; }).join("");
      return el(`<section class="slide">${head("Link Google Maps từng địa điểm", "Tham khảo · danh bạ link", `<span class="pager">${start + 1}–${Math.min(start + LINKS_PER_SLIDE, LINK_LOCS.length)} / ${LINK_LOCS.length}${pages > 1 ? ` · trang ${num}/${pages}` : ""}</span>`)}<div class="link-cols">${rows}</div></section>`); } });
  }

  const CREDIT_LOCS = LINK_LOCS.filter(imgOf), CREDITS_PER_SLIDE = 45;
  for (let i = 0, pn = 1; i < CREDIT_LOCS.length; i += CREDITS_PER_SLIDE, pn++) {
    const start = i, page = CREDIT_LOCS.slice(i, i + CREDITS_PER_SLIDE), pages = Math.ceil(CREDIT_LOCS.length / CREDITS_PER_SLIDE), num = pn;
    addSlide({ id: `photo-credits-${num}`, group: REF, label: `Nguồn ảnh ${num}/${pages}`, build: () => el(`<section class="slide">${head("Nguồn ảnh &amp; giấy phép", "Tham khảo · ảnh thực tế từ Wikimedia Commons", `<span class="pager">${CREDIT_LOCS.length}/${LOCS.length} địa điểm có ảnh đúng địa điểm${pages > 1 ? ` · trang ${num}/${pages}` : ""}</span>`)}
      <div class="link-cols credits">${page.map((l) => { const im = imgOf(l); return `<div class="row" data-loc="${esc(l.id)}">${photo(l, "tn")}<span class="nm"><b>${esc(l.id)}</b> ${esc(l.name_en || l.name_saved)}<small>${esc(creditText(im))}</small></span><a href="${esc(im.source_url)}" target="_blank" rel="noopener" data-stop="1">Gốc ↗</a></div>`; }).join("")}</div>
      <div class="small muted" style="margin-top:8px">Mỗi ảnh là file Wikimedia Commons gắn với đúng địa điểm (khớp tên + tọa độ; cách khớp ghi trong tools/images/selection.json), dùng theo giấy phép ghi bên cạnh, đã thu nhỏ / cắt khung. ${LOCS.length - CREDIT_LOCS.length} địa điểm chưa tìm được ảnh giấy phép tự do đúng nơi đó → để ô màu, không dùng ảnh nơi khác.</div></section>`) });
  }

  /* ------------------------------------------------------------------ 7. slide templates — hệ thống (chỉ bản nội bộ) */
  const addSystemSlide = (s) => FULL ? addSlide(s) : null;
  addSystemSlide({ id: "missing-registry", group: SYSTEM, label: "Thiếu / chưa xác minh", build: () => { const open = MISSING.filter((m) => m.status !== "Resolved"); const flagged = LOCS.filter((l) => !isVerified(l) || l.confidence === "Low" || l.confidence === "Unknown");
    const tbl = open.length ? `<div class="scroll" style="max-height:38vh"><table class="t"><thead><tr><th>ID</th><th>Collection</th><th>Dữ liệu hiện có</th><th>Vấn đề</th><th>Trạng thái</th><th>Cần bổ sung</th></tr></thead><tbody>${open.map((m) => `<tr><td><b>${esc(m.missing_id)}</b></td><td>${esc(m.collection_name)}</td><td>${esc(m.available_name || "Không rõ")}${has(m.available_url) ? `<div class="small"><a href="${esc(m.available_url)}" target="_blank" rel="noopener">link</a></div>` : ""}</td><td>${esc(m.issue_type)}<div class="small muted">${esc(m.notes || "")}</div></td><td><span class="badge ${/Needs/.test(m.status) ? "bad" : "warn"}">${esc(m.status)}</span></td><td>${esc(m.required_input || "Link Google Maps / tên / địa chỉ / tọa độ")}</td></tr>`).join("")}</tbody></table></div>` : `<div class="empty-state" style="flex:0 0 auto;padding:22px"><div class="big">✓</div><div><b>Không có địa điểm bị thiếu.</b> Mọi mục đã lưu trong cả ba collection đều đã được đọc và nhận diện.</div></div>`;
    const flg = flagged.length ? `<div class="card" style="margin-top:14px;overflow:auto;flex:1;min-height:0"><div class="src" style="margin-bottom:8px">Mục được gắn cờ cần xác minh (vẫn giữ trong dataset, marker viền đứt)</div><table class="t"><thead><tr><th>ID</th><th>Tên</th><th>Chương</th><th>Trạng thái</th><th>Lý do</th></tr></thead><tbody>${flagged.map((l) => `<tr><td><b>${esc(l.id)}</b></td><td>${esc(l.name_en)}${has(l.name_ja) ? ` <span class="ja">${esc(l.name_ja)}</span>` : ""}</td><td>${esc((sectionOf(l.section) || {}).name_en || l.section)}</td><td>${verifBadge(l.verification_status)} ${confBadge(l.confidence)}</td><td class="small">${esc(l.verification_notes || l.notes || "")}</td></tr>`).join("")}</tbody></table></div>` : "";
    return el(`<section class="slide">${head("Địa điểm thiếu / chưa xác minh", "Missing Location Registry", `<span class="badge ${open.length ? "bad" : "ok"}">${open.length} đang mở</span> <span class="badge ${flagged.length ? "warn" : "ok"}">${flagged.length} gắn cờ</span>`)}${tbl}${flg}
      <div class="card" style="margin-top:14px"><div class="src">Quy trình khôi phục — cách xử lý một mục ở phiên sau</div><div class="protocol"><span>Nhận dữ liệu từ bạn</span><i>→</i><span>Tìm missing_id</span><i>→</i><span>Xác minh</span><i>→</i><span>Chuẩn hóa</span><i>→</i><span>Gộp vào data/locations.js</span><i>→</i><span>Cập nhật số liệu & bản đồ vùng</span><i>→</i><span>Chỉ cập nhật route nếu liên quan</span><i>→</i><span>Đánh dấu Resolved trong data/missing.js</span><i>→</i><span>Cập nhật PROJECT_CONTEXT.md</span></div><div class="small muted" style="margin-top:8px">Định dạng chấp nhận: link Google Maps · “Tên, Thành phố” · địa chỉ đầy đủ · tọa độ. Ví dụ: <code>KYO-MISSING-02 = https://maps.app.goo.gl/…</code></div></div></section>`); } });

  addSystemSlide({ id: "architecture", group: SYSTEM, label: "Cách mở rộng", build: () => el(`<section class="slide">${head("Thêm địa điểm, vùng, route và sân bay", "Kiến trúc dữ liệu có thể mở rộng")}
      <div class="arch"><div><pre>japan-travel-plan/
├── index.html            mở trực tiếp, không cần server
├── styles.css            PRESENTATION (theme, layout)
├── app.js                LOGIC (slide sinh từ dữ liệu)
├── data/
│   ├── collections.js    các list Google Maps + trạng thái truy cập
│   ├── regions.js        vùng lớn → tỉnh → chương
│   ├── locations.js      DATASET CHUẨN (nguồn sự thật)
│   ├── missing.js        Missing Location Registry
│   ├── airports.js       sân bay cửa ngõ + chặng tiếp cận
│   ├── routes.js         đầu mối, chặng liên vùng, phương án route
│   ├── project_state.js  TRẠNG THÁI DỰ ÁN (slide cuối)
│   └── geo.js            polygon tỉnh đã giản lược (bản đồ nền)
├── tools/                script build / kiểm tra
└── PROJECT_CONTEXT.md    ngữ cảnh lâu dài + bàn giao</pre>
        <div class="small muted" style="margin-top:10px">Slide, bản đồ, số liệu, menu và badge đều được suy ra khi tải trang. Thiếu trường dữ liệu không làm hỏng layout — dòng đó đơn giản bị bỏ qua.</div></div>
      <div class="panel-list scroll"><div class="card"><h3>Thêm một địa điểm</h3><ol><li>Thêm một bản ghi vào <b>data/locations.js</b> (id, name_en, name_ja, prefecture, city, category, google_maps_url, latitude, longitude, source_collection, verification_status, confidence …).</li><li>Địa điểm tự rơi vào đúng chương (tỉnh → chương; chương theo thành phố như Kanazawa được ưu tiên khi <code>city</code> khớp).</li><li>Tùy chọn: <code>featured: true</code> để có slide chi tiết riêng.</li></ol></div>
        <div class="card"><h3>Thêm một vùng (ví dụ Shizuoka, Toyama, Tokyo)</h3><ol><li>Thêm một chương vào <b>data/regions.js</b> (name_en / name_ja, macro_region, prefecture, geo_key = khóa tỉnh trong geo.js).</li><li>Thêm địa điểm của vùng đó. Slide mở chương, tổng quan, bản đồ và card được sinh tự động.</li><li>Thêm đầu mối + chặng trong <b>data/routes.js</b>, nếu cần thêm một điểm dừng vào phương án route.</li></ol></div>
        <div class="card"><h3>Thêm sân bay / phương tiện</h3><ol><li>Thêm vào <b>data/airports.js</b> với <code>fit</code> và các chặng tiếp cận.</li><li>Thêm chặng vào <b>data/routes.js</b>; bảng chặng và card route tự cập nhật.</li></ol></div>
        <div class="card"><h3>Lịch trình theo ngày (sau này)</h3><ol><li>File dự kiến <b>data/itinerary.js</b>: ngày → thành phố đóng quân → danh sách id địa điểm theo thứ tự.</li><li>Có thể thêm template slide timeline trong app.js mà không đụng vào các slide hiện có.</li></ol></div></div></div></section>`) });

  addSystemSlide({ id: "project-state", group: SYSTEM, label: "Trạng thái dự án & bàn giao", build: () => { const L = (arr) => (arr && arr.length) ? `<ul>${arr.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : `<div class="small muted">—</div>`;
    return el(`<section class="slide">${head("Trạng thái dự án", "Harness · trạng thái thực thi cho phiên sau", `<span class="badge neutral">v${esc(STATE.version || "")}</span> <span class="badge neutral">${esc(STATE.updated || "")}</span>`)}
      <div class="state"><div class="card"><span class="badge ok">Hoàn thành</span>${L(STATE.completed)}</div><div class="card"><span class="badge info">Đang làm</span>${L(STATE.in_progress)}</div><div class="card"><span class="badge warn">Cần xác minh</span>${L(STATE.needs_verification)}</div><div class="card"><span class="badge bad">Chờ bạn bổ sung</span>${L(STATE.waiting_for_user_input)}</div><div class="card"><span class="badge bad outline">Bị chặn</span>${L(STATE.blocked)}</div><div class="card"><span class="badge neutral">Mở rộng sau</span>${L(STATE.future_expansion)}</div></div>
      ${has(STATE.recommended_next_step) ? `<div class="card" style="margin-top:14px"><div class="src">Bước tiếp theo đề xuất</div><div>${esc(STATE.recommended_next_step)}</div></div>` : ""}</section>`); } });

  /* ------------------------------------------------------------------ 8. deck */
  const deck = $("#deck"); let current = 0;
  slides.forEach((s, i) => { const node = s.build(); node.id = `slide-${s.id}`; node.dataset.index = i; deck.appendChild(node); s.node = node; });

  const sectionPill = $("#section-pill"), counter = $("#counter"), progress = $("#progress"), bar = $("#section-bar");
  const groups = [...new Set(slides.map((s) => s.group))];
  groups.forEach((g) => { const span = document.createElement("span"); span.title = g; span.addEventListener("click", () => go(slides.findIndex((s) => s.group === g))); bar.appendChild(span); });

  function go(i, push) {
    if (i < 0 || i >= slides.length) return; slides[current].node.classList.remove("active"); current = i; const s = slides[i]; s.node.classList.add("active");
    counter.textContent = `${i + 1} / ${slides.length}`; progress.style.width = `${((i + 1) / slides.length) * 100}%`;
    const sec = s.section ? sectionOf(s.section) : null; const c = sec ? sectionColor(sec) : "var(--accent)", cs = sec ? sectionSoft(sec) : "#EFECE6";
    document.body.style.setProperty("--region", c); document.body.style.setProperty("--region-soft", cs); sectionPill.textContent = `${s.group} · ${s.label}`;
    [...bar.children].forEach((sp, j) => sp.classList.toggle("on", groups[j] === s.group));
    if (push !== false) history.replaceState(null, "", `#/${s.id}`);
    menuMark();
  }
  const prev = () => go(current - 1), next = () => go(current + 1);
  $("#btn-prev").addEventListener("click", prev); $("#btn-next").addEventListener("click", next);

  const menu = $("#menu"), groupsEl = $(".groups", menu);
  groups.forEach((g) => { const first = slides.find((s) => s.group === g); const sec = first.section ? sectionOf(first.section) : null; const box = el(`<div class="group" style="--c:${sec ? sectionColor(sec) : "var(--line-2)"}"><h3>${esc(g)}</h3></div>`); slides.filter((s) => s.group === g).forEach((s) => { const a = el(`<a href="#/${esc(s.id)}">${esc(s.label)}</a>`); a.dataset.id = s.id; a.addEventListener("click", (e) => { e.preventDefault(); go(slides.indexOf(s)); closeMenu(); }); box.appendChild(a); }); groupsEl.appendChild(box); });
  const openMenu = () => menu.classList.add("open"), closeMenu = () => menu.classList.remove("open");
  function menuMark() { groupsEl.querySelectorAll("a").forEach((a) => a.classList.toggle("on", a.dataset.id === slides[current].id)); }
  $("#btn-menu").addEventListener("click", openMenu); $(".close", menu).addEventListener("click", closeMenu);

  const modal = $("#modal"), modalContent = $(".content", modal);
  function openDetail(id) { const l = LOCS.find((x) => x.id === id); if (!l) return; modalContent.innerHTML = detailHTML(l, true); modal.classList.add("open"); }
  const closeModal = () => modal.classList.remove("open");
  $(".close", modal).addEventListener("click", closeModal); modal.addEventListener("click", (e) => { if (e.target === modal) closeModal(); });
  deck.addEventListener("click", (e) => { if (e.target.closest("a[data-stop]")) return; const g = e.target.closest("[data-go]"); if (g) { const i = slides.findIndex((s) => s.id === g.dataset.go); if (i >= 0) go(i); return; } const t = e.target.closest("[data-loc]"); if (t) { openDetail(t.dataset.loc); } });
  deck.addEventListener("mouseover", (e) => { const t = e.target.closest("[data-loc]"); if (!t) return; const id = t.dataset.loc; slides[current].node.querySelectorAll(`[data-loc="${CSS.escape(id)}"]`).forEach((n) => n.classList.add("on")); });
  deck.addEventListener("mouseout", (e) => { const t = e.target.closest("[data-loc]"); if (!t) return; slides[current].node.querySelectorAll(".on[data-loc]").forEach((n) => n.classList.remove("on")); });

  document.addEventListener("keydown", (e) => { if (e.target.matches("input, textarea")) return;
    if (e.key === "Escape") { if (modal.classList.contains("open")) closeModal(); else closeMenu(); return; }
    if (modal.classList.contains("open")) return;
    if (e.key === "ArrowRight" || e.key === "PageDown" || (e.key === " " && !e.shiftKey)) { e.preventDefault(); next(); }
    else if (e.key === "ArrowLeft" || e.key === "PageUp" || (e.key === " " && e.shiftKey)) { e.preventDefault(); prev(); }
    else if (e.key === "Home") go(0); else if (e.key === "End") go(slides.length - 1);
    else if (e.key.toLowerCase() === "m") { menu.classList.contains("open") ? closeMenu() : openMenu(); } });
  window.addEventListener("hashchange", () => { const id = location.hash.replace(/^#\/?/, ""); const i = slides.findIndex((s) => s.id === id); if (i >= 0 && i !== current) go(i, false); });

  const startId = location.hash.replace(/^#\/?/, ""); const startIdx = slides.findIndex((s) => s.id === startId);
  slides[0].node.classList.add("active"); go(startIdx >= 0 ? startIdx : 0, false);

  window.JTP = { slides, locations: LOCS, sections: SECTIONS, go, openDetail, counts: allCounts };
})();
