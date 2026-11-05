/* =====================================================================
   BUDGET MODEL — budget/model.js
   Bộ tính ngân sách thuần (không đụng DOM): chạy được trong trình duyệt
   (window.BudgetModel) và trong Node (require) để kiểm thử tự động
   (tools/budget/validate_budget.js).

   Đầu vào:
     rates      window.budgetRates      (budget/data/costs.js)   — đơn giá có nguồn
     scenarios  window.budgetScenarios  (budget/data/scenarios.js) — tuyến, số đêm, chặng
     assumptions window.budgetAssumptions (budget/data/assumptions.js) — tỷ giá, mặc định
     locations  window.locationsData    (../data/locations.js, tùy chọn) — chấm điểm trải nghiệm

   Quy tắc tính (xem docs/budget/BUDGET_CONTEXT.md → Calculation rules):
     - Mọi dòng tính theo MỖI NGƯỜI; chi phí dùng chung (phòng, phí dọn
       căn hộ) = tổng / số người thực ở. Tổng nhóm = mỗi người × số người.
     - Ba mức low / typ / high được tính song song từ cùng công thức.
     - Dự phòng = contingency_pct × (bắt buộc + nên có + có điều kiện),
       áp MỘT lần. Khoản tùy chọn (mua sắm, quà) tách riêng, bật/tắt được.
     - Visa tính riêng, KHÔNG nằm trong trần 30–35 triệu.
     - Thiếu đơn giá cho một khoản bắt buộc → dòng vẫn hiện "Chưa có dữ liệu"
       và kết quả bị đánh dấu incomplete (không âm thầm bỏ khoản đó).
   ===================================================================== */
(function (root) {
  "use strict";

  const LEVELS = ["low", "typ", "high"];
  // Thứ tự "độ chắc chắn" — dòng gộp nhiều đơn giá mang trạng thái yếu nhất.
  const STATUS_RANK = ["OFFICIAL_VERIFIED", "LIVE_QUOTE", "THIRD_PARTY_VERIFIED", "DERIVED_ESTIMATE", "HISTORICAL", "ASSUMPTION", "UNVERIFIED", "UNAVAILABLE"];
  const worst = (list) => list.filter(Boolean).reduce((w, s) => (STATUS_RANK.indexOf(s) > STATUS_RANK.indexOf(w) ? s : w), "OFFICIAL_VERIFIED");
  const FACT = new Set(["OFFICIAL_VERIFIED", "LIVE_QUOTE", "THIRD_PARTY_VERIFIED"]);

  const tri = (v) => ({ low: v, typ: v, high: v });
  const triOf = (r) => (r ? { low: num(r.low), typ: num(r.typ), high: num(r.high) } : { low: null, typ: null, high: null });
  const num = (x) => (x === null || x === undefined || x === "" || Number.isNaN(+x) ? null : +x);
  const map3 = (t, f) => ({ low: f(t.low, "low"), typ: f(t.typ, "typ"), high: f(t.high, "high") });
  const add3 = (a, b) => map3(a, (v, k) => (v === null || b[k] === null ? null : v + b[k]));
  const mul3 = (a, k) => map3(a, (v) => (v === null ? null : v * k));
  const isNull3 = (t) => t.low === null || t.typ === null || t.high === null;
  const ZERO = tri(0);

  function toVnd(t, currency, fx) {
    if (currency === "VND") return { ...t };
    const r = fx[currency];
    if (!r) throw new Error(`Thiếu tỷ giá ${currency}`);
    return mul3(t, r);
  }

  /* ---------------------------------------------------------------- engine */
  function create(data) {
    const R = data.rates || {};
    const S = data.scenarios || {};
    const A = data.assumptions || {};
    const LOCS = data.locations || [];

    const rate = (id) => R[id] || null;
    const routeOf = (id) => (S.routes || []).find((r) => r.id === id) || null;

    function defaults() { return JSON.parse(JSON.stringify(A.defaults || {})); }
    function fxTable(p) { return { VND: 1, JPY: num(p.fx_jpy_vnd) || A.fx.JPY.vnd, USD: num(p.fx_usd_vnd) || A.fx.USD.vnd }; }

    // Kế hoạch lưu trú cho (tuyến, số đêm): { stays: [[city, nights]...], day_trips: ["Base>Dest"...] }
    function planOf(route, nights) {
      const p = route.plans && route.plans[nights];
      return p ? p : null;
    }

    /* ---------- lưu trú: giá mỗi người / đêm cho loại hình + số người */
    // win = id khoảng ngày (assumptions.trip_constraints.windows): ưu tiên đơn giá báo giá đúng khoảng
    // ngày (`ACC:…@late_oct`), không có thì dùng đơn giá chung đầu tháng 11.
    function accRate(id, win) { return (win && rate(`${id}@${win}`)) || rate(id); }
    function accPerPerson(city, type, n, win) {
      const R0 = (id) => accRate(id, win);
      const tag = (r) => (r.id.includes("@") ? ` · báo giá ${r.id.split("@")[1]}` : "");
      // 1) đơn giá đúng số người ở chung
      const direct = R0(`ACC:${city}:${type}:${n}`);
      if (direct) return { t: triOf(direct), ids: [direct.id], status: direct.status, basis: `${type} · ${n} người/phòng${tag(direct)}` };
      // 1b) căn hộ / nhà nguyên căn: giá cả căn không đổi theo số khách → giá căn 4 người × 4 / n
      if ((S.whole_unit_types || []).includes(type) && n < 4) {
        const u4 = R0(`ACC:${city}:${type}:4`);
        if (u4) return { t: mul3(triOf(u4), 4 / n), ids: [u4.id], status: worst([u4.status, "DERIVED_ESTIMATE"]), basis: `cả căn (báo giá 4 khách) chia ${n}${tag(u4)}` };
      }
      // 2) ghép phòng: 3 người = phòng 2 + phòng 1; 4 người = 2 phòng 2 (chia đều)
      if (n === 3) {
        const two = R0(`ACC:${city}:${type}:2`), one = two && accPerPerson(city, type, 1, win);
        if (two && one) { const t = map3(triOf(two), (v, k) => (v === null || one.t[k] === null ? null : (v * 2 + one.t[k]) / 3));
          return { t, ids: [...new Set([two.id].concat(one.ids))], status: worst([two.status, one.status, "DERIVED_ESTIMATE"]), basis: `1 phòng đôi + 1 phòng đơn, chia 3${tag(two)}` }; }
      }
      if (n === 4) {
        const two = R0(`ACC:${city}:${type}:2`);
        if (two) return { t: triOf(two), ids: [two.id], status: worst([two.status, "DERIVED_ESTIMATE"]), basis: `2 phòng đôi${tag(two)}` };
      }
      // 3) loại tính theo giường / theo người (hostel, capsule) — dùng đơn giá 1 người
      const per = R0(`ACC:${city}:${type}:pp`);
      if (per) return { t: triOf(per), ids: [per.id], status: per.status, basis: `${type} · giá theo người${tag(per)}` };
      // 4) 1 người không có giá phòng đơn → ở một mình phòng đôi (= 2 × giá/người phòng đôi)
      if (n === 1) {
        const two = R0(`ACC:${city}:${type}:2`);
        if (two) return { t: mul3(triOf(two), 2), ids: [two.id], status: worst([two.status, "DERIVED_ESTIMATE"]), basis: `ở một mình phòng đôi (không có báo giá phòng đơn)${tag(two)}` };
      }
      return null;
    }

    // Xếp phòng có k phòng đơn riêng (ví dụ thành viên nữ duy nhất ở riêng): (n−k) người ở chung theo
    // accPerPerson + k người phòng đơn, chia đều cho n. Loại tính theo giường (hostel/capsule — có
    // phòng/dorm nữ) và căn hộ nguyên căn (nhiều phòng ngủ) không đổi giá.
    function accFor(city, type, n, singles, win) {
      const k = Math.max(0, Math.min(n, +singles || 0));
      const perBed = accRate(`ACC:${city}:${type}:pp`, win) && !accRate(`ACC:${city}:${type}:2`, win);
      if (!k || perBed || (S.rooming_exempt_types || []).includes(type)) return accPerPerson(city, type, n, win);
      const one = accPerPerson(city, type, 1, win); if (!one) return null;
      if (k === n) return one;
      const rest = accPerPerson(city, type, n - k, win); if (!rest) return null;
      const t = map3(rest.t, (v, key) => (v === null || one.t[key] === null ? null : ((n - k) * v + k * one.t[key]) / n));
      return { t, ids: [...new Set(rest.ids.concat(one.ids))], status: worst([rest.status, one.status, "DERIVED_ESTIMATE"]), basis: `${n - k} người: ${rest.basis} + ${k} phòng đơn riêng, chia ${n}` };
    }

    function lodgingTax(city, perPersonNightJpy) {
      const tax = rate(`TAX:${city}`);
      if (!tax || !tax.bands) return { t: ZERO, ids: tax ? [tax.id] : [], status: tax ? tax.status : "UNVERIFIED", missing: !tax };
      const bandFor = (price) => { if (price === null) return null; const b = tax.bands.find((x) => price >= x.min && (x.max === null || price <= x.max)); return b ? b.tax : 0; };
      return { t: map3(perPersonNightJpy, (v) => bandFor(v)), ids: [tax.id], status: tax.status };
    }

    /* ---------- chặng di chuyển */
    // mode "bus" = ưu tiên phương án rẻ hơn (bus / tàu thường) cho từng chặng; nếu bus đắt hơn tàu thì vẫn đi tàu
    function legRate(key, mode) {
      const leg = (S.legs || {})[key];
      if (!leg) return null;
      const rail = rate(leg.rail), bus = leg.bus ? rate(leg.bus) : null;
      if (mode === "bus" && bus && (!rail || bus.typ < rail.typ)) return { r: bus, leg, mode: "bus", minutes: leg.minutes_bus };
      return rail ? { r: rail, leg, mode: "rail", minutes: leg.minutes_rail } : { r: null, leg, id: leg.rail };
    }

    // Danh sách chặng theo thứ tự ngày từ kế hoạch
    function itineraryLegs(route, plan) {
      const legs = []; let day = 0;
      const stays = plan.stays.filter((s) => s[1] > 0);
      legs.push({ key: `${route.entry}>${stays[0][0]}`, day: 0, kind: "arrival" });
      stays.forEach(([city, nights], i) => {
        (plan.day_trips || []).filter((d) => d.split(">")[0] === city).forEach((d, j) => legs.push({ key: d, day: day + 1 + j, kind: "day_trip", round_trip: true }));
        day += nights;
        if (i < stays.length - 1) legs.push({ key: `${city}>${stays[i + 1][0]}`, day, kind: "move" });
      });
      legs.push({ key: `${stays[stays.length - 1][0]}>${route.exit}`, day, kind: "departure" });
      return legs;
    }

    function transportLines(route, plan, p) {
      const lines = []; const legs = itineraryLegs(route, plan);
      let pass = null, covered = new Set();
      if (p.transport === "pass" && route.pass) {
        const pr = rate(route.pass.rate);
        const cov = legs.filter((l) => route.pass.covers.includes(l.key));
        if (pr && cov.length) {
          const span = Math.max(...cov.map((l) => l.day)) - Math.min(...cov.map((l) => l.day)) + 1;
          if (span <= (pr.valid_days || 99)) { pass = pr; cov.forEach((l) => covered.add(l)); }
        }
      }
      if (pass) {
        // pass đổi cách trả tiền, không đổi thời gian ngồi tàu → giữ số phút của các chặng được phủ
        const covMin = [...covered].reduce((m, l) => { const lr = legRate(l.key, "rail"); return m + ((lr && lr.minutes) || 0) * (l.round_trip ? 2 : 1); }, 0);
        lines.push(line({ key: "transport.pass", phase: "transport", category: "regional_pass", label: pass.label, requirement: "mandatory", currency: pass.currency, t: triOf(pass), ids: [pass.id], status: pass.status, basis: `1 pass × ${pass.valid_days} ngày, phủ ${covered.size} chặng: ${[...covered].map((l) => l.key.replace(">", "→")).join(", ")}`, minutes: covMin }));
      }
      legs.forEach((l) => {
        if (covered.has(l)) return;
        const lr = legRate(l.key, p.transport === "bus" ? "bus" : "rail");
        if (!lr || !lr.r) { lines.push(line({ key: `transport.leg.${l.key}`, phase: "transport", category: "intercity", label: `Chặng ${l.key.replace(">", " → ")}`, requirement: "mandatory", currency: "JPY", t: { low: null, typ: null, high: null }, ids: [], status: "UNAVAILABLE", basis: "chưa có giá chặng" })); return; }
        const mult = l.round_trip ? 2 : 1;
        lines.push(line({ key: `transport.leg.${l.key}`, phase: "transport", category: l.kind === "arrival" || l.kind === "departure" ? "airport_transfer" : "intercity", label: `${l.kind === "day_trip" ? "Đi trong ngày" : "Chặng"} ${l.key.replace(">", " → ")}${l.round_trip ? " (khứ hồi)" : ""}`, requirement: "mandatory", currency: lr.r.currency, t: mul3(triOf(lr.r), mult), ids: [lr.r.id], status: lr.r.status, basis: `${lr.r.label}${mult > 1 ? " × 2 chiều" : ""}`, minutes: (lr.minutes || 0) * mult }));
      });
      // đi lại trong thành phố
      plan.stays.filter((s) => s[1] > 0).forEach(([city, nights]) => {
        const r = rate(`LOCAL:${city}`);
        lines.push(line({ key: `transport.local.${city}`, phase: "transport", category: "local_transit", label: `Đi lại trong ${city}`, requirement: "mandatory", currency: r ? r.currency : "JPY", t: r ? mul3(triOf(r), nights) : { low: null, typ: null, high: null }, ids: r ? [r.id] : [], status: r ? r.status : "UNAVAILABLE", basis: r ? `${nights} ngày × ${r.label}` : "chưa có dữ liệu" }));
      });
      // đi lại tại điểm đến của chuyến đi trong ngày (bus tới Eiheiji, CAN BUS Kaga…)
      (plan.day_trips || []).forEach((d) => {
        const dest = d.split(">")[1]; const r = rate(`LOCAL:${dest}`); if (!r) return;
        lines.push(line({ key: `transport.local.trip.${d}`, phase: "transport", category: "local_transit", label: `Đi lại tại ${dest} (đi trong ngày)`, requirement: "mandatory", currency: r.currency, t: triOf(r), ids: [r.id], status: r.status, basis: `1 ngày × ${r.label}` }));
      });
      return lines;
    }

    /* ---------- tham quan: lấy k địa điểm đầu trong danh sách xếp hạng mỗi thành phố */
    function sightLines(route, plan, p) {
      const perDay = (S.sight_levels || {})[p.sights] || 2;
      const lines = []; const visited = [];
      const days = {};
      plan.stays.forEach(([c, n]) => { if (n > 0) days[c] = (days[c] || 0) + n; });
      (plan.day_trips || []).forEach((d) => { const [base, dest] = d.split(">"); days[base] = Math.max(0, (days[base] || 0) - 1); days[dest] = (days[dest] || 0) + 1; });
      Object.entries(days).forEach(([city, d]) => {
        const list = (S.sights || {})[city] || [];
        const k = Math.min(list.length, Math.round(d * perDay));
        const pick = list.slice(0, k); let t = ZERO; const ids = []; const st = [];
        pick.forEach((locId) => { const r = rate(`ATT:${locId}`); if (!r) return; t = add3(t, triOf(r)); ids.push(r.id); st.push(r.status); visited.push(locId); });
        if (!pick.length) return;
        lines.push(line({ key: `sights.${city}`, phase: "attraction", category: "attraction", label: `Vé tham quan ${city}`, requirement: "recommended", currency: "JPY", t, ids, status: worst(st), basis: `${pick.length} điểm (${d} ngày × ${perDay}/ngày, theo thứ tự ưu tiên)` }));
      });
      return { lines, visited };
    }

    function line(o) { return Object.assign({ minutes: 0 }, o); }

    /* ---------- tính một kịch bản */
    function compute(input) {
      const p = Object.assign(defaults(), input || {});
      p.travelers = Math.max(1, Math.min(4, +p.travelers || 1));
      p.nights = +p.nights;
      const fx = fxTable(p);
      const route = routeOf(p.route);
      if (!route) throw new Error(`Không có tuyến ${p.route}`);
      const plan = planOf(route, p.nights);
      if (!plan) return { ok: false, reason: `Tuyến ${route.id} không có kế hoạch ${p.nights} đêm`, params: p };
      const n = p.travelers, days = p.nights + 1;
      const lines = [];

      // 1. Vé máy bay (mỗi người, khứ hồi / open-jaw)
      const fk = `FLT:${route.flight_key}:${p.flight}`;
      const f = rate(fk) || rate(`FLT:${route.flight_key}:${p.flight === "direct" ? "transit" : "direct"}`);
      const cabinOnly = f && p.baggage === "cabin" && f.bag_value;
      const ft = f ? (cabinOnly ? map3(triOf(f), (v) => (v === null ? null : Math.max(0, v - f.bag_value))) : triOf(f)) : triOf(null);
      lines.push(line({ key: "flight", phase: "flight", category: "flight", label: f ? f.label : `Vé máy bay ${route.flight_key}`, requirement: "mandatory", currency: f ? f.currency : "VND", t: ft, ids: f ? [f.id] : [], status: f ? f.status : "UNAVAILABLE", basis: f ? (f.id === fk ? "mỗi người, khứ hồi, gồm 1 kiện ký gửi/chiều" : `không có lựa chọn "${p.flight}" — dùng phương án còn lại`) + (cabinOnly ? ` · chỉ xách tay: trừ ${Math.round(f.bag_value).toLocaleString("vi-VN")}đ hành lý` : "") : "chưa có giá", minutes: f ? (f.minutes || 0) : 0 }));
      if (f && p.baggage === "checked" && f.checked_bag_included === false) {
        const b = rate(f.bag_rate || "BAG:default");
        lines.push(line({ key: "flight.bag", phase: "flight", category: "baggage", label: b ? b.label : "Hành lý ký gửi", requirement: "conditional", currency: b ? b.currency : "VND", t: triOf(b), ids: b ? [b.id] : [], status: b ? b.status : "UNAVAILABLE", basis: "mua thêm 2 chiều" }));
      }
      if (f && f.transit && rate("LAYOVER:meal")) {
        const lm = rate("LAYOVER:meal");
        lines.push(line({ key: "flight.layover", phase: "transit", category: "layover", label: lm.label, requirement: "conditional", currency: lm.currency, t: mul3(triOf(lm), 2), ids: [lm.id], status: lm.status, basis: "2 lần quá cảnh (đi + về)" }));
      }
      if (f && f.extra_night) {
        lines.push(line({ key: "flight.extra_night", phase: "transit", category: "airport_night", label: "Đêm đến sớm / chờ sân bay", requirement: "conditional", currency: "JPY", t: ZERO, ids: [f.id], status: f.status, basis: f.extra_night }));
      }

      // 2. Lưu trú + thuế lưu trú
      let incomplete = false;
      plan.stays.filter((s) => s[1] > 0).forEach(([city, nights]) => {
        const type = (p.acc_by_city && p.acc_by_city[city]) || p.acc;
        const sr = p.single_rooms || 0, win = typeof p.trip_window === "string" ? p.trip_window : null;
        const a = accFor(city, type, n, sr, win) || accFor(city, "business_hotel", n, sr, win);
        if (!a) { incomplete = true; lines.push(line({ key: `acc.${city}`, phase: "accommodation", category: "accommodation", label: `Lưu trú ${city}`, requirement: "mandatory", currency: "JPY", t: { low: null, typ: null, high: null }, ids: [], status: "UNAVAILABLE", basis: `chưa có giá ${type}` })); return; }
        const fallback = !accFor(city, type, n, sr, win);
        lines.push(line({ key: `acc.${city}`, phase: "accommodation", category: "accommodation", label: `Lưu trú ${city} · ${nights} đêm`, requirement: "mandatory", currency: "JPY", t: mul3(a.t, nights), ids: a.ids, status: a.status, basis: `${nights} đêm × ${a.basis}${fallback ? " (không có giá loại đã chọn → dùng business hotel)" : ""}`, per_night: a.t }));
        const tx = lodgingTax(city, a.t);
        if (tx.missing) incomplete = incomplete || false; // thuế không có nguồn → hiện 0 nhưng gắn cờ
        lines.push(line({ key: `acc.tax.${city}`, phase: "accommodation", category: "lodging_tax", label: `Thuế lưu trú ${city}`, requirement: "mandatory", currency: "JPY", t: mul3(tx.t, nights), ids: tx.ids, status: tx.status, basis: tx.missing ? "chưa xác minh biểu thuế" : `${nights} đêm × bậc thuế theo giá phòng/người/đêm` }));
      });
      const cleaning = rate(`ACC:cleaning:${p.acc}`);
      if (cleaning) lines.push(line({ key: "acc.cleaning", phase: "accommodation", category: "cleaning_fee", label: cleaning.label, requirement: "mandatory", currency: cleaning.currency, t: mul3(triOf(cleaning), plan.stays.filter((s) => s[1] > 0).length / n), ids: [cleaning.id], status: cleaning.status, basis: `${plan.stays.filter((s) => s[1] > 0).length} lần lưu trú ÷ ${n} người` }));

      // 3. Di chuyển
      transportLines(route, plan, p).forEach((l) => lines.push(l));

      // 4. Ăn uống
      const food = rate(`FOOD:${p.dining}`);
      lines.push(line({ key: "food", phase: "food", category: "food", label: food ? food.label : "Ăn uống", requirement: "mandatory", currency: "JPY", t: food ? mul3(triOf(food), days) : { low: null, typ: null, high: null }, ids: food ? [food.id] : [], status: food ? food.status : "UNAVAILABLE", basis: `${days} ngày × mức ${p.dining}` }));

      // 5. Tham quan
      const sg = sightLines(route, plan, p); sg.lines.forEach((l) => lines.push(l));

      // 6. Kết nối, bảo hiểm, lặt vặt
      const pickBucket = (prefix) => { const c = Object.values(R).filter((r) => r.id.startsWith(prefix) && r.days_max).sort((a, b) => a.days_max - b.days_max); return c.find((r) => days <= r.days_max) || c[c.length - 1] || null; };
      const esim = pickBucket("ESIM:");
      if (esim) lines.push(line({ key: "esim", phase: "connectivity", category: "esim", label: esim.label, requirement: "recommended", currency: esim.currency, t: triOf(esim), ids: [esim.id], status: esim.status, basis: `gói ≤ ${esim.days_max} ngày` }));
      const ins = pickBucket("INS:");
      if (ins) lines.push(line({ key: "insurance", phase: "connectivity", category: "insurance", label: ins.label, requirement: "recommended", currency: ins.currency, t: triOf(ins), ids: [ins.id], status: ins.status, basis: `gói ≤ ${ins.days_max} ngày` }));
      const misc = rate("MISC:daily");
      if (misc) lines.push(line({ key: "misc", phase: "misc", category: "misc", label: misc.label, requirement: "recommended", currency: misc.currency, t: mul3(triOf(misc), days), ids: [misc.id], status: misc.status, basis: `${days} ngày` }));

      // phí thẻ / đổi tiền trên phần chi tiêu bằng JPY tại Nhật
      const cardFee = rate("FX:card_fee_pct");
      if (cardFee) {
        const jpySpend = lines.filter((l) => l.currency === "JPY" && ["food", "transport", "attraction", "misc"].includes(l.phase)).reduce((s, l) => add3(s, l.t), ZERO);
        const share = (num(p.card_share_pct) ?? A.card_share_pct ?? 50) / 100;
        lines.push(line({ key: "fx.card", phase: "connectivity", category: "fx_fee", label: cardFee.label, requirement: "recommended", currency: "JPY", t: map3(jpySpend, (v, k) => (v === null ? null : v * share * triOf(cardFee)[k] / 100)), ids: [cardFee.id], status: worst([cardFee.status, "DERIVED_ESTIMATE"]), basis: `${Math.round(share * 100)}% chi tiêu tại Nhật trả bằng thẻ × phí %` }));
      }

      // 7. Quy đổi VND
      lines.forEach((l) => { l.vnd = isNull3(l.t) ? { low: null, typ: null, high: null } : toVnd(l.t, l.currency, fx); if (isNull3(l.t) && l.requirement === "mandatory") incomplete = true; });

      // 8. Dự phòng (một lần) + tùy chọn + visa
      const core = lines.filter((l) => ["mandatory", "recommended", "conditional"].includes(l.requirement)).reduce((s, l) => add3(s, map3(l.vnd, (v) => v || 0)), ZERO);
      const pct = num(p.contingency_pct) ?? 10;
      const contingency = line({ key: "contingency", phase: "contingency", category: "contingency", label: `Dự phòng ${pct}%`, requirement: "contingency", currency: "VND", t: mul3(core, pct / 100), ids: [], status: "ASSUMPTION", basis: `${pct}% × tổng bắt buộc + nên có (áp một lần)` });
      contingency.vnd = { ...contingency.t };

      const optional = [];
      const shop = num(p.shopping_vnd) || 0;
      if (shop > 0) optional.push(line({ key: "shopping", phase: "shopping", category: "shopping", label: "Mua sắm / quà (tự đặt)", requirement: "optional", currency: "VND", t: tri(shop), vnd: tri(shop), ids: [], status: "ASSUMPTION", basis: "số tiền bạn tự đặt, bật/tắt được" }));

      const visa = visaLines(p, fx);
      visa.count = Math.max(0, n - Math.min(n, Math.max(0, +p.visa_exempt || 0)));  // người miễn visa (ví dụ hộ chiếu Đức) không tốn chi phí visa

      const sum3 = (arr) => arr.reduce((s, l) => add3(s, map3(l.vnd, (v) => v || 0)), ZERO);
      const withCont = add3(core, contingency.vnd);
      const optTotal = sum3(optional);
      const total = p.include_optional ? add3(withCont, optTotal) : withCont;
      const ceiling = num(p.ceiling_vnd) || 35000000;

      // 9. Thời gian & trải nghiệm
      const transitMin = lines.filter((l) => l.phase === "transport").reduce((s, l) => s + (l.minutes || 0), 0);
      const exp = experience(route, plan, sg.visited, transitMin, p);

      // 10. Chất lượng dữ liệu: tỷ trọng tổng (typ) theo loại trạng thái
      const q = { fact: 0, estimate: 0, assumption: 0, missing: 0 };
      lines.concat([contingency]).forEach((l) => { const v = l.vnd.typ || 0; if (l.vnd.typ === null) q.missing++; else if (FACT.has(l.status)) q.fact += v; else if (l.status === "DERIVED_ESTIMATE" || l.status === "HISTORICAL") q.estimate += v; else q.assumption += v; });

      return {
        ok: true, incomplete, params: p, route, plan, fx,
        lines, contingency, optional, visa,
        totals: { core, contingency: contingency.vnd, with_contingency: withCont, optional: optTotal, total, per_day: map3(total, (v) => v / days), group: mul3(total, n), group_visa: mul3(visa.total, visa.count) },
        ceiling: { value: ceiling, gap: map3(total, (v) => ceiling - v), fits: { typ: total.typ <= ceiling, high: total.high <= ceiling, low: total.low <= ceiling } },
        by_phase: byPhase(lines.concat([contingency])),
        experience: exp, quality: q, days
      };
    }

    function visaLines(p, fx) {
      const ids = ((S.visa_paths || {})[p.visa_path || "agency"] || []);
      const lines = ids.map((id) => { const r = rate(id); if (!r) return null; const t = triOf(r); return line({ key: `visa.${id}`, phase: "visa", category: r.category || "visa", label: r.label, requirement: r.requirement || "mandatory", currency: r.currency, t, vnd: isNull3(t) ? { low: null, typ: null, high: null } : toVnd(t, r.currency, fx), ids: [r.id], status: r.status, basis: r.basis || "mỗi người" }); }).filter(Boolean);
      const total = lines.reduce((s, l) => add3(s, map3(l.vnd, (v) => v || 0)), ZERO);
      return { lines, total };
    }

    function byPhase(lines) {
      const out = {};
      lines.forEach((l) => { const k = l.phase; out[k] = out[k] || ZERO; out[k] = add3(out[k], map3(l.vnd, (v) => v || 0)); });
      return out;
    }

    /* ---------- điểm trải nghiệm (mô hình, có công thức — xem BUDGET_CONTEXT.md) */
    // Lá thu: autumn_peak của địa điểm so với cửa sổ ngày đi (data/trip.js) — cùng quy tắc với deck lịch trình
    const doy = (s) => { const [m, d] = s.split("-").map(Number); return [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334][m - 1] + d; };
    // Khoảng ngày đi: p.trip_window (id trong assumptions.trip_constraints.windows hoặc {start,end}) → mặc định data/trip.js
    function windowOf(p) {
      const w = p && p.trip_window;
      if (w && typeof w === "object") return w;
      if (w) return ((A.trip_constraints || {}).windows || []).find((x) => x.id === w) || S.trip_window;
      return S.trip_window;
    }
    function autumnFit(l, W0) {
      const win = W0 || S.trip_window;
      if (!l || !l.autumn_peak || !l.autumn_peak.start || !win) return null;
      const ts = doy(win.start), te = doy(win.end), ps = doy(l.autumn_peak.start), pe = doy(l.autumn_peak.end || l.autumn_peak.start);
      if (ps <= te && pe >= ts) return "peak"; if (ps > te && ps - te <= 10) return "early"; return null;
    }
    function experience(route, plan, visited, transitMin, p) {
      const prof = p.exp_profile && S.experience_profiles && S.experience_profiles[p.exp_profile];
      const W = Object.assign({ sight_day: 10, autumn_peak: 3, autumn_early: 1, region: 6, transit_hour: -3, city_change: -2 }, S.experience_weights || {}, prof ? prof.weights : {});
      const days = p.nights + 1;
      const stays = plan.stays.filter((s) => s[1] > 0);
      const sightDays = Math.max(0, p.nights - 0.5 * stays.length + 0.5);
      const secs = new Set();
      stays.forEach(([c]) => (S.city_sections[c] || []).forEach((s) => secs.add(s)));
      (plan.day_trips || []).forEach((d) => (S.city_sections[d.split(">")[1]] || []).forEach((s) => secs.add(s)));
      const placesInScope = LOCS.filter((l) => secs.has(l.section));
      const byId = new Map(LOCS.map((l) => [l.id, l]));
      const win = windowOf(p);
      const fits = visited.map((id) => autumnFit(byId.get(id), win));
      const peakV = fits.filter((f) => f === "peak").length, earlyV = fits.filter((f) => f === "early").length;
      const regions = new Set([...secs].map((s) => (S.section_macro || {})[s]).filter(Boolean));
      const moves = stays.length - 1;
      const score = W.sight_day * sightDays + W.autumn_peak * peakV + W.autumn_early * earlyV + W.region * Math.max(0, regions.size - 1) + W.transit_hour * (transitMin / 60) + W.city_change * moves;
      return { score: Math.round(score * 10) / 10, sight_days: sightDays, places_in_scope: placesInScope.length, autumn_peak_in_scope: placesInScope.filter((l) => autumnFit(l) === "peak").length,
        autumn_counted: peakV, autumn_early_visited: earlyV, visited: visited.length, regions: [...regions], transit_hours: Math.round(transitMin / 6) / 10, moves, sections: [...secs], days };
    }

    /* ---------- lưới so sánh */
    function grid(base, axes) {
      const keys = Object.keys(axes); const out = [];
      const rec = (i, acc) => { if (i === keys.length) { const r = compute(Object.assign({}, base, acc)); out.push(r); return; } axes[keys[i]].forEach((v) => rec(i + 1, Object.assign({}, acc, { [keys[i]]: v }))); };
      rec(0, {}); return out;
    }

    /* ---------- khuyến nghị: chọn từ kết quả mô hình, không viết tay */
    /* Quy tắc (ghi trong docs/budget/DECISIONS.md) — so với trần bằng MỨC GIỮA (typ); low/high là
       kịch bản cực trị cùng lúc của mọi dòng, chỉ hiển thị như dải rủi ro (dự phòng đã phủ một phần):
         budget     = rẻ nhất trong các kịch bản ≥ min_experience_days ngày
         balanced   = cấu hình mức "Cân bằng" (S.tiers.balanced, phòng riêng): giá trị tốt nhất =
                      điểm trải nghiệm / triệu đồng cao nhất với mức giữa ≤ trần cao (35tr); hòa → điểm cao hơn.
                      Không có → mở rộng sang mọi cấu hình đã chạy.
         experience = điểm trải nghiệm cao nhất trong mọi cấu hình với mức giữa ≤ trần cao (35tr) */
    function recommend(base) {
      const C = A.ceilings_vnd;
      const routes = (S.routes || []).map((r) => r.id);
      const nightsAll = ((A.trip_constraints || {}).nights) || [4, 5, 6, 7, 8, 9];
      const minDays = Math.min(S.min_experience_days || 6, Math.max(...nightsAll) + 1);
      const bal = ((S.tiers || {}).balanced || {}).params || {};
      const configs = [Object.assign({}, bal)].concat((S.recommend_configs || []).map((c) => Object.assign({}, bal, c)));
      const runs = [];
      configs.forEach((cfg) => grid(Object.assign({}, base, cfg), { route: routes, nights: nightsAll }).forEach((r) => { r.config = cfg; runs.push(r); }));
      // Ràng buộc riêng tư (D-15): private_room_only → bỏ loại ở chung giường (hostel dorm, capsule) khỏi khuyến nghị
      const shared = base && base.private_room_only === false ? [] : (S.shared_acc_types || []);
      const valid = runs.filter((r) => r.ok && !r.incomplete && !shared.includes(r.params.acc));
      const ok = valid.filter((r) => r.params.nights + 1 >= minDays);   // mốc "đủ ngày" chỉ cho phương án tiết kiệm
      const byScore = (a, b) => b.experience.score - a.experience.score || a.totals.total.typ - b.totals.total.typ;
      const byValue = (a, b) => (b.experience.score / b.totals.total.typ) - (a.experience.score / a.totals.total.typ) || byScore(a, b);
      const fit = (r) => r.totals.total.typ <= C[1];
      const budget = [...ok].sort((a, b) => a.totals.total.typ - b.totals.total.typ)[0] || null;
      // Cân bằng: (1) mức "Cân bằng" (business hotel, phòng riêng) → (2) loại dự phòng riêng tư (căn hộ nhiều phòng ngủ) → (3) mọi cấu hình hợp lệ
      const fb = S.private_fallback_acc || [];
      const balanced = [...valid.filter((r) => r.config === configs[0] && fit(r))].sort(byValue)[0]
        || [...valid.filter((r) => fb.includes(r.params.acc) && fit(r))].sort(byValue)[0]
        || [...valid.filter(fit)].sort(byValue)[0] || null;
      const experienceBest = [...valid.filter(fit)].sort(byScore)[0] || null;
      return { runs, budget, balanced, experience: experienceBest, configs, nights: nightsAll, min_days: minDays, excluded_acc: shared };
    }

    return { compute, grid, recommend, defaults, rate, routeOf, itineraryLegs, accPerPerson, STATUS_RANK, FACT };
  }

  const api = { create, STATUS_RANK, worst };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.BudgetModel = api;
})(typeof window !== "undefined" ? window : globalThis);
