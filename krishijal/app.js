"use strict";
const D = window.DATA, $ = s => document.querySelector(s), NS = "http://www.w3.org/2000/svg";
const MN = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" "), YEARS = Array.from({length: D.y1 - D.y0 + 1}, (_, i) => D.y0 + i);
const VARS = {et: "Evapotranspiration (ET)", rain: "Rainfall", runoff: "Surface runoff", rech: "Groundwater recharge", irr: "Irrigation", sw: "Soil water", rice: "Rice yield", wheat: "Wheat yield", stress: "Water stress"};
const CROP = v => v === "rice" || v === "wheat";
/* map layers offered on each tab; the first is the default */
const LAYERS = {map: ["et", "rain", "runoff", "rech", "irr", "sw", "rice", "wheat"], flow: ["runoff", "rain", "et"], crops: ["wheat", "rice", "irr", "et"], stress: ["stress", "et", "sw"], scen: ["wheat", "rice", "irr", "et", "runoff", "rech"]};
const STEPS = ["#fde725", "#5ec962", "#21918c", "#3b528b", "#440154"], DIFF = ["#b2182b", "#ef8a62", "#f7f7f7", "#67a9cf", "#2166ac"], LEVEL = ["#d9d9d9", "#fbb315", "#f18a59", "#dc3c3d"], NMS = ["Normal", "Watch", "Dry", "Severe"];
const S = {view: "map", year: "all", scen: "baseline", month: "all", hru: null, pt: null, layer: {}};
const run = () => D.runs[S.scen], sum = a => a.reduce((x, y) => x + y, 0), mean = a => { a = a.filter(x => x != null); return a.length ? sum(a) / a.length : null; };
const fmt = (x, n = 0) => x == null ? "no data" : x.toLocaleString("en-IN", {minimumFractionDigits: n, maximumFractionDigits: n});
const yi = () => S.year === "all" ? null : S.year - D.y0, period = () => S.year === "all" ? `${D.y0}–${D.y1} average` : String(S.year);
function el(tag, at = {}, txt) { const e = document.createElement(tag); for (const k in at) e.setAttribute(k, at[k]); if (txt != null) e.textContent = txt; return e; }
function sv(p, tag, at = {}, txt) { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (txt != null) e.textContent = txt; p.appendChild(e); return e; }

/* monthly series -> 12 values for the chosen year, or the average of all years */
const months = a => MN.map((_, m) => S.year === "all" ? mean(YEARS.map((_, y) => a[y * 12 + m])) : a[yi() * 12 + m]);
/* one number for the year: totals for fluxes, average for soil water */
const annual = (a, k) => k === "sw" ? mean(months(a)) : sum(months(a));
const yearly = a => YEARS.map((_, y) => sum(a.slice(y * 12, y * 12 + 12)));
const cropVal = (r, c) => S.year === "all" ? mean(r.crop[c]) : r.crop[c][yi()];

/* ---- tooltip */
const tip = $("#tip");
function show(ev, title, rows) {
  tip.replaceChildren(el("div", {}, title));
  for (const [name, val, col] of rows) { const d = el("div"); if (col) d.append(el("i", {style: `background:${col}`})); d.append(el("b", {}, val), " " + name); tip.append(d); }
  tip.hidden = false; const b = tip.getBoundingClientRect(), r = ev.target.getBoundingClientRect();
  const x = ev.clientX ?? r.left + r.width / 2, y = ev.clientY ?? r.top;
  tip.style.left = Math.max(4, Math.min(innerWidth - b.width - 8, x + 14)) + "px"; tip.style.top = Math.max(4, Math.min(innerHeight - b.height - 8, y + 14)) + "px";
}
const hide = () => tip.hidden = true;
function hover(e, title, rows) { e.addEventListener("pointermove", ev => show(ev, title, rows)); e.addEventListener("focus", ev => show(ev, title, rows)); e.addEventListener("pointerleave", hide); e.addEventListener("blur", hide); }
addEventListener("scroll", hide, {passive: true});

function legend(id, items) { $(id).replaceChildren(...items.map(([n, c, l]) => { const s = el("span"); s.append(el("i", {style: `background:${c}`, class: l ? "l" : ""}), n); return s; })); }
function ticks(max, n = 4) { if (!(max > 0)) return [0, 1]; const p = 10 ** Math.floor(Math.log10(max / n)), st = [1, 2, 2.5, 5, 10].map(k => k * p).find(k => max / k <= n); const t = []; for (let i = 0; i <= Math.ceil(max / st - 1e-9); i++) t.push(+(i * st).toPrecision(6)); return t; }

/* ---- chart: series [{n, c, a, bar}] over labels */
function chart(id, labels, series, o = {}) {
  const box = $(id), W = Math.max(300, box.clientWidth || 600), H = o.h || 250, L = 44, R = 8, T = 10, B = 26; box.replaceChildren();
  const s = sv(box, "svg", {viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": series.map(x => x.n).join(", ") + ". Values are in the table below."});
  const tk = ticks(o.max || Math.max(...series.flatMap(x => x.a.filter(v => v != null)))), top = tk.at(-1), dec = tk[1] % 1 ? (tk[1] * 10 % 1 ? 2 : 1) : 0;
  const X = i => L + (i + .5) * (W - L - R) / labels.length, Y = v => H - B - v / top * (H - B - T), bw = (W - L - R) / labels.length;
  for (const t of tk) { sv(s, "line", {x1: L, x2: W - R, y1: Y(t), y2: Y(t), stroke: "var(--line)"}); sv(s, "text", {x: L - 8, y: Y(t) + 4, "text-anchor": "end"}, fmt(t, dec)); }
  const ev = o.every || Math.ceil(labels.length / (W / 48)); labels.forEach((l, i) => { if (i % ev === 0) sv(s, "text", {x: X(i), y: H - 7, "text-anchor": "middle"}, o.tick ? o.tick(i) : l); });
  for (const q of series.filter(q => q.bar)) q.a.forEach((v, i) => { if (!v) return; const w = Math.min(28, bw - 2), h = H - B - Y(v), r = Math.min(4, h, w / 2), x = X(i) - w / 2;
    sv(s, "path", {d: `M${x} ${H - B}v${-(h - r)}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - r}z`, fill: q.c, opacity: o.on == null || o.on === i ? 1 : .4}); });
  for (const q of series.filter(q => !q.bar)) { let d = "", pen = false; q.a.forEach((v, i) => { if (v == null) { pen = false; return; } d += (pen ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(1); pen = true; }); sv(s, "path", {d, fill: "none", stroke: q.c, "stroke-width": 2, "stroke-linejoin": "round"}); }
  const cur = sv(s, "line", {y1: T, y2: H - B, stroke: "var(--ink2)", visibility: "hidden"}), hit = sv(s, "rect", {x: L, y: 0, width: W - L - R, height: H, fill: "transparent"});
  hit.addEventListener("pointermove", e => { const r = s.getBoundingClientRect(), i = Math.max(0, Math.min(labels.length - 1, Math.floor(((e.clientX - r.left) * W / r.width - L) / bw)));
    cur.setAttribute("x1", X(i)); cur.setAttribute("x2", X(i)); cur.setAttribute("visibility", "visible"); show(e, labels[i], series.map(q => [q.n, fmt(q.a[i], o.dec ?? 0) + (o.unit ? " " + o.unit : ""), q.c])); });
  hit.addEventListener("pointerleave", () => { hide(); cur.setAttribute("visibility", "hidden"); });
}
function hbars(id, rows, dec) {
  const box = $(id), W = Math.max(300, box.clientWidth || 600), rh = 32, L = 158, H = rows.length * rh, mx = Math.max(...rows.map(r => r.v)) || 1; box.replaceChildren();
  const s = sv(box, "svg", {viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": rows.map(r => `${r.n} ${fmt(r.v, dec)}`).join(", ")});
  rows.forEach((r, i) => { const w = Math.max(1, r.v / mx * (W - L - 50)), y = i * rh + 7, q = Math.min(4, w);
    sv(s, "text", {x: L - 10, y: y + 13, "text-anchor": "end", class: r.on ? "v" : ""}, r.n);
    sv(s, "path", {d: `M${L} ${y}h${w - q}q${q} 0 ${q} ${q}v${18 - 2 * q}q0 ${q} ${-q} ${q}h${-(w - q)}z`, fill: "var(--a)", opacity: r.on ? 1 : .5});
    sv(s, "text", {x: L + w + 8, y: y + 13, class: "v"}, fmt(r.v, dec)); });
}
/* ---- the selected place: every tab reads from here */
const HI = () => S.hru == null ? -1 : D.geo.hru.findIndex(h => h.id === S.hru), H = () => D.geo.hru[HI()] || null;
const ser = (r, k) => HI() < 0 ? r.basin[k] : r.hru[k][HI()];
const crop = (r, c) => HI() < 0 ? r.crop[c] : r.yhru[c][S.hru] || null;
const pick = a => a == null ? null : yi() == null ? mean(a) : a[yi()];
const reach = () => H() ? H().ch : D.geo.outlet, rflow = r => r.reach[reach()];
const where = () => HI() < 0 ? "whole basin" : "selected place";

/* water stress: ET/PET ranked against the same calendar month of the baseline */
const ratio = (e, p) => e.map((v, i) => p[i] > 0 ? v / p[i] : 0);
function ranks(x, b) { return x.map((v, i) => { const c = YEARS.map((_, y) => b[y * 12 + i % 12]); return 100 * (c.filter(t => t < v - 1e-9).length + .5 * c.filter(t => Math.abs(t - v) <= 1e-9).length) / c.length; }); }
const level = p => p < 10 ? 3 : p < 20 ? 2 : p < 30 ? 1 : 0;
const hratio = (r, i) => ratio(r.hru.et[i], r.hru.pet[i]);

/* ---- map values and colour steps */
/* five classes covering about equal land area, so every colour is visible */
function steps(ps, dec) {
  ps = ps.filter(p => p[0] != null).sort((a, b) => a[0] - b[0]); const f = v => +v.toFixed(dec), lo = f(ps[0][0]), hi = f(ps.at(-1)[0]);
  const cut = w => { const T = sum(ps.map(w)), b = [lo]; let c = 0, k = 1; for (const p of ps) { c += w(p); while (k < 5 && c > k * T / 5) { const v = f(p[0]); if (v > b.at(-1) && v < hi) b.push(v); k++; } } if (hi > b.at(-1)) b.push(hi); return b; };
  const a = cut(p => p[1]), n = cut(() => 1); return a.length >= n.length ? a : n;
}
function layerData() {
  const r = run(), base = D.runs.baseline, v = S.layer[S.view] || LAYERS[S.view][0], vals = {}, diff = S.view === "scen" && S.scen !== "baseline"; let dec = CROP(v) ? 2 : 0, unit, title = VARS[v], cats = null;
  const one = (q, h, i) => CROP(v) ? pick(q.yhru[v][h.id]) : S.month === "all" ? annual(q.hru[v][i], v) : months(q.hru[v][i])[S.month];
  if (v === "stress") {
    if (yi() != null && S.month !== "all") { cats = NMS; title = `Water stress in ${MN[S.month]}`; D.geo.hru.forEach((h, i) => vals[h.id] = level(ranks(hratio(r, i), hratio(base, i))[yi() * 12 + S.month])); }
    else { unit = "% of water demand met (ET/PET)"; title = "Share of water demand met"; D.geo.hru.forEach((h, i) => { const e = months(r.hru.et[i]), p = months(r.hru.pet[i]); vals[h.id] = 100 * (S.month === "all" ? sum(e) / sum(p) : p[S.month] ? e[S.month] / p[S.month] : 0); }); }
  } else {
    unit = CROP(v) ? "t/ha" : v === "sw" ? "mm (average)" : S.month === "all" ? "mm per year" : "mm in " + MN[S.month];
    D.geo.hru.forEach((h, i) => { const x = one(r, h, i); vals[h.id] = x == null ? null : diff ? x - one(base, h, i) : x; });
    if (diff) title += ", change from baseline";
  }
  const xs = Object.values(vals).filter(x => x != null); let cls, items;
  if (cats) { cls = x => x; items = cats.map((n, i) => [n, LEVEL[i]]); }
  else if (diff && (Math.min(...xs) < -.5 * 10 ** -dec && Math.max(...xs) > .5 * 10 ** -dec || Math.max(...xs.map(Math.abs)) < .5 * 10 ** -dec)) { const m = Math.max(...xs.map(Math.abs)), a = +(m / 5).toFixed(dec) || 10 ** -dec / 2, b = +(m * .6).toFixed(dec) || a; const sg = x => (x > 0 ? "+" : x < 0 ? "−" : "") + fmt(Math.abs(x), dec);
    if (m < .5 * 10 ** -dec) { cls = () => 2; items = [["No change", DIFF[2]]]; }
    else { cls = x => x <= -b ? 0 : x <= -a ? 1 : x < a ? 2 : x < b ? 3 : 4; const all = [`${sg(-b)} or lower`, `${sg(-b)} to ${sg(-a)}`, "Little or no change", `${sg(a)} to ${sg(b)}`, `${sg(b)} or higher`], used = new Set(xs.map(cls)); items = all.map((n, i) => [n, DIFF[i], i]).filter(q => used.has(q[2])).map(q => q.slice(0, 2)); } }
  else { const sg = x => (diff && x > 0 ? "+" : x < 0 ? "−" : "") + fmt(Math.abs(x), dec), b = steps(D.geo.hru.map(h => [vals[h.id], h.ha]), dec), n = Math.max(1, b.length - 1), col = i => STEPS[n === 1 ? 2 : Math.round(i * 4 / (n - 1))]; const c0 = x => { let i = 0; while (i < n - 1 && +x.toFixed(dec) >= b[i + 1]) i++; return i; }; cls = x => n === 1 ? 2 : Math.round(c0(x) * 4 / (n - 1)); items = b.length === 1 ? [[sg(b[0]), col(0)]] : Array.from({length: n}, (_, i) => [diff ? `${sg(b[i])} to ${sg(b[i + 1])}` : `${sg(b[i])}–${sg(b[i + 1])}`, col(i)]); }
  const pal = cats ? LEVEL : items.some(q => DIFF.includes(q[1])) ? DIFF : STEPS, text = x => x == null ? "No crop here" : cats ? cats[x] : (diff && x > 0 ? "+" : "") + fmt(x, dec) + " " + (unit.startsWith("%") ? "% of demand met" : unit);
  return {v, vals, unit, title, items, text, color: x => pal[cls(x)], cats, dec};
}
function drawMap() {
  const sel = $("#var"), L0 = LAYERS[S.view]; sel.replaceChildren(...L0.map(k => el("option", {value: k}, VARS[k]))); sel.value = S.layer[S.view] || L0[0];
  const m = layerData(); $("#month").disabled = CROP(m.v); $("#mapT").textContent = `${m.title}, ${S.month !== "all" && !m.cats && !CROP(m.v) ? MN[S.month] + ", " : ""}${period()}`;
  legend("#mapL", m.items); if (m.unit) $("#mapL").prepend(el("span", {}, m.unit));
  $("#mapH").textContent = S.view === "stress" && m.v === "stress" ? (m.cats ? "Ranked against the same month in the baseline years." : "Choose one year and one month to see stress levels: normal, watch, dry or severe.") : S.view === "flow" ? "The highlighted river reach is the one shown in the charts below." : S.view === "scen" && S.scen === "baseline" ? "Choose another scenario above to map the change from the baseline." : "";
  if (Field.ready) { const c = {}; for (const id in m.vals) if (m.vals[id] != null) { const h = m.color(m.vals[id]); c[id] = [1, 3, 5].map(o => parseInt(h.slice(o, o + 2), 16)); } Field.paint(c, id => m.text(m.vals[id]), S.view === "flow" ? reach() : null); }
  else if (!window.L) simpleMap(m);
  return m;
}
/* offline fallback without a base map */
function simpleMap(m) {
  const g = D.geo, box = $("#mapbox"); box.replaceChildren(); const s = sv(box, "svg", {viewBox: `-10 -10 ${g.w + 20} ${g.h + 20}`, role: "group", "aria-label": "Basin map"});
  for (const d of g.sub) sv(s, "path", {d, fill: "var(--none)"});
  for (const h of g.hru) { const v = m.vals[h.id], e = sv(s, "path", {d: h.d, "fill-rule": "evenodd", class: "h" + (S.hru === h.id ? " sel" : ""), fill: v == null ? "var(--none)" : m.color(v), tabindex: 0, "aria-label": `${h.lu}, sub-basin ${h.sub}: ${m.text(v)}`});
    hover(e, `${h.lu}, sub-basin ${h.sub}`, [["", m.text(v)]]); const f = () => { S.hru = S.hru === h.id ? null : h.id; S.pt = null; hide(); draw(); }; e.addEventListener("click", f); e.addEventListener("keydown", q => { if (q.key === "Enter") f(); }); }
  for (const d of g.sub) sv(s, "path", {d, fill: "none", stroke: "var(--ink)", "stroke-width": 1.5, "pointer-events": "none"});
}
function table(id, head, rows, on) { const t = el("table"), h = el("tr"); head.forEach(x => h.append(el("th", {scope: "col"}, x))); t.append(h);
  rows.forEach((r, i) => { const q = el("tr", i === on ? {class: "on"} : {}); r.forEach(c => { const d = el("td"); if (Array.isArray(c)) d.append(c[0], el("small", {}, c[1])); else d.textContent = c; q.append(d); }); t.append(q); }); $(id).replaceChildren(t); }

/* ---- place card */
function place() {
  const p = S.pt, box = $("#place"), r = run(), b = D.runs.baseline, h = H(); box.replaceChildren(); const add = (...e) => box.append(...e);
  const list = (t, rows) => { add(el("h3", {}, t)); const d = el("dl"); for (const [k, v] of rows) if (v != null) d.append(el("dt", {}, k), el("dd", {}, v)); add(d); };
  const mm = k => fmt(annual(ser(r, k), k)) + " mm", y = c => { const a = crop(r, c); return a ? fmt(pick(a), 2) + " t/ha" : null; }, flow = () => fmt(mean(months(rflow(r))), 1) + " m³/s";
  const dl = (x, w, d, u) => { const q = x - w; return fmt(x, d) + " " + u + (S.scen === "baseline" ? "" : Math.abs(q) < .5 * 10 ** -d ? " (no change)" : ` (${q > 0 ? "+" : "−"}${fmt(Math.abs(q), d)})`); };
  const cv = c => crop(r, c) ? dl(pick(crop(r, c)), pick(crop(b, c)), 2, "t/ha") : null, wv = k => dl(annual(ser(r, k), k), annual(ser(b, k), k), 0, "mm");
  add(el("h2", {}, p ? (p.gps ? "Your location" : "Selected place") : h ? "Selected place" : "Whole basin"));
  if (p) add(el("p", {class: "co"}, `${p.lat.toFixed(5)}°N, ${p.lng.toFixed(5)}°E` + (p.acc ? `, accurate to about ${fmt(p.acc)} m` : "")));
  if (p && !p.f) { add(el("p", {}, `This place is outside the pilot basin, about ${fmt(p.km)} km away. There is no model data here yet, so the charts show the whole basin.`)); const q = el("button", {class: "plain", type: "button"}, "Go to the pilot basin"); q.onclick = () => { S.pt = S.hru = null; Field.clear(); Field.home(); draw(); }; add(q); return; }
  if (!h) add(el("p", {class: "hint"}, "Use “My location”, or tap a place on the map. Every tab then shows that place."));
  if (p) list("At this exact spot (30 m)", [["Land cover, 2021", p.f.cover], ["Slope", p.f.slope]]);
  const lv = () => { const i = HI(), x = i < 0 ? ratio(r.basin.ag_et, r.basin.ag_pet) : hratio(r, i), q = i < 0 ? ratio(b.basin.ag_et, b.basin.ag_pet) : hratio(b, i), l = ranks(x, q).map(level).filter((_, j) => yi() == null || Math.floor(j / 12) === yi()), n = yi() == null ? YEARS.length : 1, c = k => l.filter(z => z === k).length / n; return [["Severe months", fmt(c(3), yi() == null ? 1 : 0) + " per year"], ["Dry months", fmt(c(2), yi() == null ? 1 : 0) + " per year"], ["Watch months", fmt(c(1), yi() == null ? 1 : 0) + " per year"]]; };
  const land = h ? [["Land type", h.lu], ["Soil", h.soil]] : [], rows = {
    map: () => [...land, ["Rainfall", mm("rain")], ["ET", mm("et")], ["Irrigation", mm("irr")], ["Surface runoff", mm("runoff")], ["Rice yield", y("rice")], ["Wheat yield", y("wheat")]],
    flow: () => [["River reach", reach() === D.geo.outlet ? "Basin outlet" : `Reach ${reach()}, sub-basin ${h.sub}`], ["Average flow", flow()], ["Highest month", fmt(Math.max(...months(rflow(r))), 1) + " m³/s"], ["Rainfall here", mm("rain")], ["Runoff here", mm("runoff")]],
    crops: () => [...land, ["Rice yield", y("rice")], ["Wheat yield", y("wheat")], ["Irrigation", mm("irr")], ["ET", mm("et")]],
    stress: () => [...land, ...lv(), ["Rainfall", mm("rain")], ["Irrigation", mm("irr")]],
    scen: () => [["Wheat yield", cv("wheat")], ["Rice yield", cv("rice")], ["Irrigation", wv("irr")], ["ET", wv("et")], ["Surface runoff", wv("runoff")]]};
  list(S.view === "scen" ? `${r.name}, ${period()}` + (S.scen === "baseline" ? "" : " (change from baseline)") : `Model values, ${period()}`, rows[S.view]());
  if (h) { add(el("p", {class: "hint"}, (p && p.f.away ? `This exact spot is not modelled separately. Values are from the nearest modelled land, about ${fmt(p.f.away)} m away. ` : "") + (h.lu === "Cropland" ? "" : "No crops are modelled on this land. ") + `Model values are averages for ${fmt(h.ha / 100)} km² of similar land in sub-basin ${h.sub}, not measurements of one field.`));
    const q = el("button", {class: "plain", type: "button"}, "Show whole basin"); q.onclick = () => { S.hru = S.pt = null; Field.clear(); draw(); }; add(q); }
}
function locate() {
  const m = $("#locMsg"), say = t => m.textContent = t; if (!navigator.geolocation) return say("This browser cannot share a location. Tap your field on the map instead.");
  say("Finding your location…"); navigator.geolocation.getCurrentPosition(q => { say(""); Field.go(q.coords.latitude, q.coords.longitude, q.coords.accuracy, true); },
    e => say(e.code === 1 ? "Location is blocked. Allow it in the browser's site settings, or tap your field on the map." : "Your location could not be found. Tap your field on the map instead."), {enableHighAccuracy: true, timeout: 15000, maximumAge: 60000});
}

/* ---- views */
const V = {
  map(m) {
    const r = run(), b = D.runs.baseline, base = S.scen === "baseline";
    const k = [["Rainfall", annual(r.basin.rain), annual(b.basin.rain), "mm", 0], ["ET", annual(r.basin.et), annual(b.basin.et), "mm", 0], ["Surface runoff", annual(r.basin.runoff), annual(b.basin.runoff), "mm", 0], ["Irrigation", annual(r.basin.irr), annual(b.basin.irr), "mm", 0], ["Rice yield", cropVal(r, "rice"), cropVal(b, "rice"), "t/ha", 2], ["Wheat yield", cropVal(r, "wheat"), cropVal(b, "wheat"), "t/ha", 2]];
    $("#kpis").replaceChildren(...k.map(([n, v, w, u, d]) => { const e = el("div"), x = v - w; e.append(el("span", {}, n), el("strong", {}, fmt(v, d)), el("small", {}, " " + u)); if (!base) e.append(el("span", {}, Math.abs(x) < .5 * 10 ** -d ? "Same as baseline" : `${x > 0 ? "+" : "−"}${fmt(Math.abs(x), d)} vs baseline`)); return e; }));
    const q = [{n: "Rainfall", c: "var(--a)", a: months(ser(r, "rain")), bar: 1}, {n: "ET", c: "var(--b)", a: months(ser(r, "et"))}, {n: "Surface runoff", c: "var(--c)", a: months(ser(r, "runoff"))}];
    $("#wbT").textContent = `Monthly water balance (mm), ${where()}`; legend("#wbL", q.map(x => [x.n, x.c, !x.bar])); chart("#wb", MN, q, {h: 280, unit: "mm"});
    table("#tbl", ["Area", "Land use", "Sub-basin", "Area (km²)", m.title], D.geo.hru.map(x => [String(x.id), x.lu, String(x.sub), fmt(x.ha / 100), m.text(m.vals[x.id])]));
  },
  flow() {
    const r = run(), f = rflow(r), out = reach() === D.geo.outlet, a = yi() == null ? 0 : yi() * 12, z = yi() == null ? f.length : a + 12, lab = f.map((_, i) => `${MN[i % 12]} ${D.y0 + Math.floor(i / 12)}`).slice(a, z);
    const nm = S.scen === "baseline" ? "Simulated" : `Simulated: ${r.name}`, obs = out && D.obs, sim = {n: nm, c: "var(--b)", a: f.slice(a, z)}, q = obs ? [{n: "Observed", c: "var(--a)", a: D.obs.slice(a, z)}, sim] : [sim];
    const at = out ? "at the basin outlet" : `in the river reach for this place (reach ${reach()})`; $("#qT").textContent = `Monthly flow ${at} (m³/s)`; $("#qcT").textContent = `Average flow by month ${out ? "at the outlet" : "in this reach"} (m³/s)`;
    chart("#q", lab, q, {h: 300, dec: 1, unit: "m³/s", every: yi() == null ? (innerWidth < 860 ? 60 : 24) : 1, tick: i => yi() == null ? String(D.y0 + i / 12) : MN[i]});
    const both = f.map((v, i) => obs && D.obs[i] == null ? null : v), c = obs ? [{...q[0], a: months(D.obs)}, {...sim, a: months(both)}] : [{...sim, a: months(both)}]; chart("#qc", MN, c, {dec: 1, unit: "m³/s"});
    const lg = q.map(x => [x.n, x.c, 1]); legend("#qL", lg); legend("#qcL", lg);
    $("#pub").textContent = !out ? "Flow was measured only at the basin outlet, so this reach shows simulated flow." : D.obs ? "" : "Only simulated flow is shown here. The observed record was used for the scores below but is not published.";
    table("#ver", ["Model version", "NSE", "R²", "KGE", "Bias"], D.versions.map(v => [[v.name, v.note], fmt(v.nse, 2), fmt(v.r2, 2), fmt(v.kge, 2), (v.pbias > 0 ? "+" : "") + fmt(v.pbias) + "%"]), D.versions.length - 1);
    table("#tbl", ["Month", ...q.map(x => x.n + " (m³/s)")], lab.map((l, i) => [l, ...q.map(x => fmt(x.a[i], 1))]));
  },
  crops() {
    const r = run(), Y = YEARS.map(String), on = yi(), none = HI() >= 0 && H().lu !== "Cropland", w = none ? "all cropland" : HI() < 0 ? "all cropland" : "selected place", c = k => none ? r.crop[k] : crop(r, k), ir = yearly(ser(r, "irr"));
    $("#cropN").textContent = none ? `The selected place is ${H().lu.toLowerCase()}, so no crop is modelled there. The yield charts show the average for all cropland.` : ""; $("#yrT").textContent = `Rice yield (t/ha), ${w}`; $("#ywT").textContent = `Wheat yield (t/ha), ${w}`; $("#irT").textContent = `Irrigation (mm/year), ${where()}`;
    const mx = Math.max(4, ...c("rice"), ...c("wheat")); chart("#yr", Y, [{n: "Rice", c: "var(--a)", a: c("rice"), bar: 1}], {dec: 2, unit: "t/ha", max: mx, on, h: 220}); chart("#yw", Y, [{n: "Wheat", c: "var(--a)", a: c("wheat"), bar: 1}], {dec: 2, unit: "t/ha", max: mx, on, h: 220});
    chart("#ir", Y, [{n: "Irrigation", c: "var(--a)", a: ir, bar: 1}], {unit: "mm", on, max: 200, h: 200});
    table("#tbl", ["Year", `Rice (t/ha), ${w}`, `Wheat (t/ha), ${w}`, `Irrigation (mm), ${where()}`], Y.map((y, i) => [y, fmt(c("rice")[i], 2), fmt(c("wheat")[i], 2), fmt(ir[i])]), on);
  },
  stress() {
    const i0 = HI(), q = r => i0 < 0 ? ratio(r.basin.ag_et, r.basin.ag_pet) : hratio(r, i0), x = q(run()), pc = ranks(x, q(D.runs.baseline)), CH = ["", "W", "D", "S"];
    $("#stT").textContent = `Water stress by month, ${i0 < 0 ? "all cropland" : "selected place"}`;
    legend("#stL", [["Normal (30% and above)", LEVEL[0]], ["W: Watch (20–30%)", LEVEL[1]], ["D: Dry (10–20%)", LEVEL[2]], ["S: Severe (driest 10%)", LEVEL[3]]]);
    const cw = 34, W = 60 + YEARS.length * cw, s = document.createElementNS(NS, "svg"); s.setAttribute("viewBox", `0 0 ${W} ${12 * 28 + 26}`); s.style.minWidth = "760px"; $("#st").replaceChildren(s);
    YEARS.forEach((y, j) => { sv(s, "text", {x: 60 + j * cw + cw / 2, y: 12 * 28 + 18, "text-anchor": "middle", class: yi() === j ? "v" : ""}, `’${String(y).slice(2)}`);
      MN.forEach((m, k) => { const i = j * 12 + k, c = level(pc[i]), e = sv(s, "rect", {x: 60 + j * cw + 1, y: k * 28 + 1, width: cw - 2, height: 26, rx: 3, fill: c ? LEVEL[c] : "var(--s0)", style: "cursor:pointer", opacity: yi() == null || yi() === j ? 1 : .35, tabindex: 0, "aria-label": `${m} ${y}: ${NMS[c]}`});
        const f = () => { hide(); S.year = y; S.month = k; $("#year").value = y; $("#month").value = k; draw(); }; e.addEventListener("click", f); e.addEventListener("keydown", z => { if (z.key === "Enter") f(); });
        hover(e, `${m} ${y}`, [["", NMS[c]], ["ET/PET", fmt(x[i], 2)], ["rank for this month", fmt(pc[i]) + "%"]]); if (c) sv(s, "text", {x: 60 + j * cw + cw / 2, y: k * 28 + 19, "text-anchor": "middle", style: `fill:${c === 3 ? "#fff" : "#0b0b0b"};font-weight:600`, "pointer-events": "none"}, CH[c]); }); });
    MN.forEach((m, k) => sv(s, "text", {x: 50, y: k * 28 + 18, "text-anchor": "end"}, m));
    table("#tbl", ["Month", "ET/PET", "Rank", "Level"], x.map((v, i) => [`${MN[i % 12]} ${D.y0 + Math.floor(i / 12)}`, fmt(v, 2), fmt(pc[i]) + "%", NMS[level(pc[i])]]).filter((_, i) => yi() == null || Math.floor(i / 12) === yi()));
  },
  scen() {
    const R = Object.entries(D.runs), on = R.findIndex(([k]) => k === S.scen), none = HI() >= 0 && H().lu !== "Cropland", w = none || HI() < 0 ? "all cropland" : "selected place", y = (r, c) => none ? cropVal(r, c) : pick(crop(r, c));
    $("#s1T").textContent = `Wheat yield (t/ha), ${w}`; $("#s2T").textContent = `Rice yield (t/ha), ${w}`;
    for (const [id, c] of [["#s1", "wheat"], ["#s2", "rice"]]) hbars(id, R.map(([k, r]) => ({n: r.name.replace(" (−20% rain)", ""), v: y(r, c), on: k === S.scen})), 2);
    const rows = R.map(([, r]) => [[r.name, r.note], fmt(y(r, "wheat"), 2), fmt(y(r, "rice"), 2), ...["irr", "et", "runoff", "rech"].map(k => fmt(annual(ser(r, k)))), fmt(mean(months(rflow(r))), 1)]), hd = ["Scenario", "Wheat (t/ha)", "Rice (t/ha)", "Irrigation (mm)", "ET (mm)", "Runoff (mm)", "Recharge (mm)", H() ? "River reach flow (m³/s)" : "Outlet flow (m³/s)"];
    $("#sT").textContent = `All scenarios, ${where()}, ${period()}` + (none ? " (yields are for all cropland)" : ""); table("#s3", hd, rows, on); table("#tbl", hd, rows, on);
  }
};
function draw() {
  document.querySelectorAll("section").forEach(s => s.classList.toggle("on", s.dataset.v === S.view)); document.querySelectorAll("nav button").forEach(b => b.setAttribute("aria-selected", b.dataset.v === S.view));
  $("#note").textContent = `${run().name}: ${run().note}.` + (S.year === 2007 || S.view === "stress" ? " Caution: 2007 rainfall is incomplete in the south of the basin, so 2007 looks far drier than it was." : "");
  const m = drawMap(); place(); V[S.view](m);
}
const opts = (id, a) => $(id).append(...a.map(([v, t]) => el("option", {value: v}, t)));
opts("#year", [["all", `All years (${D.y0}–${D.y1})`], ...YEARS.map(y => [y, y])]); opts("#scen", Object.entries(D.runs).map(([k, r]) => [k, r.name])); opts("#month", [["all", "Whole year"], ...MN.map((m, i) => [i, m])]);
for (const [id, k] of [["#year", "year"], ["#scen", "scen"], ["#month", "month"]]) $(id).addEventListener("change", e => { const v = e.target.value; S[k] = v !== "" && !isNaN(v) ? +v : v; draw(); });
$("#var").addEventListener("change", e => { S.layer[S.view] = e.target.value; draw(); });
document.querySelectorAll("nav button").forEach(b => b.addEventListener("click", () => { S.view = b.dataset.v; history.replaceState(null, "", "#" + S.view); draw(); }));
if (V[location.hash.slice(1)]) S.view = location.hash.slice(1);
$("#back").hidden = !!D.obs;
$("#sub").textContent = `Pilot agricultural basin near Seoni, Madhya Pradesh, ${fmt(D.area_km2)} km²`;
$("#foot").textContent = `SWAT+ rev 61, 72 HRUs, ${D.y0}–${D.y1}. Rainfall: IMD 0.25° grid. Land cover: © ESA WorldCover project 2021, contains modified Copernicus Sentinel data (2021). Your location stays in your browser and is not stored. Temperature, humidity, wind and solar: SWAT+ weather generator. Data exported ${D.generated}.`;
let t; addEventListener("resize", () => { clearTimeout(t); t = setTimeout(draw, 150); }); draw();
if (window.L) Field.init("mapbox", p => { S.pt = p; S.hru = p.f ? p.f.hru : null; draw(); }).then(() => {
  $("#loc").hidden = false; $("#fade").hidden = false; $("#loc").onclick = locate; $("#op").oninput = e => Field.opacity(e.target.value / 100); draw();
  /* visitors who already allowed location go straight to it */
  if (navigator.permissions) navigator.permissions.query({name: "geolocation"}).then(q => { if (q.state === "granted") locate(); }).catch(() => {});
}).catch(e => { console.error(e); $("#locMsg").textContent = "The base map could not start."; });
else $("#locMsg").textContent = "The base map needs an internet connection. Showing the simple map.";
