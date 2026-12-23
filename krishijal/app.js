"use strict";
const D = window.DATA, $ = s => document.querySelector(s), NS = "http://www.w3.org/2000/svg";
const MN = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" "), YEARS = Array.from({length: D.y1 - D.y0 + 1}, (_, i) => D.y0 + i);
const VARS = {et: "Evapotranspiration (ET)", rain: "Rainfall", runoff: "Surface runoff", rech: "Groundwater recharge", irr: "Irrigation", sw: "Soil water", rice: "Rice yield", wheat: "Wheat yield"}, CROP = v => v === "rice" || v === "wheat";
const S = {view: "map", year: "all", scen: "baseline", v: "et", month: "all", crop: "wheat", hru: null, pt: null};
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
/* ---- map */
function scale(vals) { const xs = Object.values(vals).filter(v => v != null), lo = Math.min(...xs), hi = Math.max(...xs), k = hi > lo ? 7 : 1, st = (hi - lo) / k; return {lo, k, st, cls: v => k === 1 ? 2 : Math.min(6, Math.floor((v - lo) / st))}; }
function key(lid, vals, unit, dec) {
  const {lo, k, st} = scale(vals), f = v => fmt(v, dec), items = k === 1 ? [[f(lo), "var(--r2)"]] : Array.from({length: k}, (_, i) => [`${f(lo + i * st)}–${f(lo + (i + 1) * st)}`, `var(--r${i})`]);
  if (!(lid === "#mapL" && Field.ready)) items.push([D.geo.hru.some(h => vals[h.id] == null) ? "Not cropland, or not simulated separately" : "Not simulated separately", "var(--none)"]);
  legend(lid, items); $(lid).prepend(el("span", {}, unit));
}
function map(id, lid, vals, unit, dec, click) {
  const g = D.geo, box = $(id); box.replaceChildren(); const s = sv(box, "svg", {viewBox: `-10 -10 ${g.w + 20} ${g.h + 60}`, role: "group", "aria-label": "Basin map"});
  const {cls} = scale(vals);
  for (const d of g.sub) sv(s, "path", {d, fill: "var(--none)"});
  for (const h of g.hru) { const v = vals[h.id], e = sv(s, "path", {d: h.d, "fill-rule": "evenodd", class: "h" + (S.hru === h.id && click ? " sel" : ""), fill: v == null ? "var(--none)" : `var(--r${cls(v)})`, tabindex: 0});
    e.setAttribute("aria-label", `HRU ${h.id}, ${h.lu}: ${v == null ? "no data" : fmt(v, dec) + " " + unit}`);
    hover(e, `HRU ${h.id}, sub-basin ${h.sub}`, [[unit, fmt(v, dec)], [h.lu, fmt(h.ha / 100) + " km²"]]);
    if (click) { const f = () => { S.hru = S.hru === h.id ? null : h.id; hide(); draw(); }; e.addEventListener("click", f); e.addEventListener("keydown", q => { if (q.key === "Enter") f(); }); } }
  for (const d of g.sub) sv(s, "path", {d, fill: "none", stroke: "var(--ink)", "stroke-width": 1.5, "pointer-events": "none"});
  for (const r of g.riv) sv(s, "path", {d: r.d, fill: "none", stroke: "var(--card)", "stroke-width": 2 + r.o * 1.5, "pointer-events": "none"}), sv(s, "path", {d: r.d, fill: "none", stroke: "var(--ink)", "stroke-width": .5 + r.o, "pointer-events": "none"});
  const [x, y] = g.seoni; sv(s, "circle", {cx: x, cy: y, r: 7, fill: "var(--ink)", stroke: "var(--card)", "stroke-width": 3, "pointer-events": "none"});
  sv(s, "text", {x: x + 14, y: y + 8, style: "font-size:24px;fill:var(--ink);paint-order:stroke;stroke:var(--card);stroke-width:6px", "pointer-events": "none"}, "Seoni");
  const km = 20 * g.w / g.wkm; sv(s, "path", {d: `M0 ${g.h + 25}v8h${km}v-8`, fill: "none", stroke: "var(--ink2)", "stroke-width": 2}); sv(s, "text", {x: km + 12, y: g.h + 36, style: "font-size:22px"}, "20 km");
  key(lid, vals, unit, dec);
}
function table(id, head, rows, on) { const t = el("table"), h = el("tr"); head.forEach(x => h.append(el("th", {scope: "col"}, x))); t.append(h);
  rows.forEach((r, i) => { const q = el("tr", i === on ? {class: "on"} : {}); r.forEach(c => { const d = el("td"); if (Array.isArray(c)) d.append(c[0], el("small", {}, c[1])); else d.textContent = c; q.append(d); }); t.append(q); }); $(id).replaceChildren(t); }

/* ---- the selected place */
function place() {
  const p = S.pt, box = $("#place"), r = run(); box.replaceChildren(); const add = (...e) => box.append(...e);
  if (!p) { add(el("h2", {}, "Your field"), el("p", {class: "hint"}, "Use “My location”, or tap any place on the map, to see its land, water and crop values.")); return; }
  add(el("h2", {}, p.gps ? "Your location" : "Selected place"), el("p", {class: "co"}, `${p.lat.toFixed(5)}°N, ${p.lng.toFixed(5)}°E` + (p.acc ? `, accurate to about ${fmt(p.acc)} m` : "")));
  if (!p.f) { add(el("p", {}, `This place is outside the pilot basin, about ${fmt(p.km)} km away. There is no model data here yet.`)); const b = el("button", {class: "plain", type: "button"}, "Go to the pilot basin"); b.onclick = () => Field.home(); add(b); return; }
  const h = D.geo.hru.find(q => q.id === p.f.hru), i = D.geo.hru.indexOf(h), a = k => fmt(annual(r.hru[k][i])), cy = c => { const y = r.yhru[c][h.id]; return y ? fmt(yi() == null ? mean(y) : y[yi()], 2) + " t/ha" : null; };
  const list = (t, rows) => { add(el("h3", {}, t)); const d = el("dl"); for (const [k, v] of rows) if (v != null) d.append(el("dt", {}, k), el("dd", {}, v)); add(d); };
  list("At this exact spot (30 m)", [["Land cover, 2021", p.f.cover], ["Slope", p.f.slope]]);
  list(`Model values, ${period()}`, [["Land type", h.lu], ["Soil", h.soil], ["Rainfall", a("rain") + " mm"], ["ET", a("et") + " mm"], ["Irrigation", a("irr") + " mm"], ["Surface runoff", a("runoff") + " mm"], ["Rice yield", cy("rice")], ["Wheat yield", cy("wheat")]]);
  add(el("p", {class: "hint"}, (p.f.away ? `This exact spot is not modelled separately. Values are from the nearest modelled land, about ${fmt(p.f.away)} m away. ` : "") + `Model values are averages for ${fmt(h.ha / 100)} km² of similar land in sub-basin ${h.sub}, not measurements of one field.`));
}
function locate() {
  const m = $("#locMsg"), say = t => m.textContent = t; if (!navigator.geolocation) return say("This browser cannot share a location. Tap your field on the map instead.");
  say("Finding your location…"); navigator.geolocation.getCurrentPosition(q => { say(""); Field.go(q.coords.latitude, q.coords.longitude, q.coords.accuracy, true); },
    e => say(e.code === 1 ? "Location is blocked. Allow it in the browser's site settings, or tap your field on the map." : "Your location could not be found. Tap your field on the map instead."), {enableHighAccuracy: true, timeout: 15000, maximumAge: 60000});
}

/* ---- views */
const V = {
  map() {
    const r = run(), b = D.runs.baseline, base = S.scen === "baseline";
    const k = [["Rainfall", annual(r.basin.rain), annual(b.basin.rain), "mm", 0], ["ET", annual(r.basin.et), annual(b.basin.et), "mm", 0], ["Surface runoff", annual(r.basin.runoff), annual(b.basin.runoff), "mm", 0], ["Irrigation", annual(r.basin.irr), annual(b.basin.irr), "mm", 0], ["Rice yield", cropVal(r, "rice"), cropVal(b, "rice"), "t/ha", 2], ["Wheat yield", cropVal(r, "wheat"), cropVal(b, "wheat"), "t/ha", 2]];
    $("#kpis").replaceChildren(...k.map(([n, v, w, u, d]) => { const e = el("div"), x = v - w; e.append(el("span", {}, n), el("strong", {}, fmt(v, d)), el("small", {}, " " + u)); if (!base) e.append(el("span", {}, Math.abs(x) < .5 * 10 ** -d ? "Same as baseline" : `${x > 0 ? "+" : "−"}${fmt(Math.abs(x), d)} vs baseline`)); return e; }));
    const vals = {}; D.geo.hru.forEach((h, i) => { const a = CROP(S.v) ? null : r.hru[S.v][i]; if (CROP(S.v)) { const y = r.yhru[S.v][h.id]; vals[h.id] = y ? (yi() == null ? mean(y) : y[yi()]) : null; } else vals[h.id] = S.month === "all" ? annual(a, S.v) : months(a)[S.month]; });
    $("#month").disabled = CROP(S.v); const dc = CROP(S.v) ? 2 : 0;
    const u = CROP(S.v) ? "t/ha" : S.v === "sw" ? "mm (average)" : S.month === "all" ? "mm per year" : "mm in " + MN[S.month];
    $("#mapT").textContent = `${VARS[S.v]}, ${period()}`; 
    if (Field.ready) { const {cls} = scale(vals), css = getComputedStyle(document.documentElement), pal = [0, 1, 2, 3, 4, 5, 6].map(i => { const h = css.getPropertyValue("--r" + i).trim(); return [1, 3, 5].map(o => parseInt(h.slice(o, o + 2), 16)); }), c = {};
      for (const id in vals) if (vals[id] != null) c[id] = pal[cls(vals[id])];
      Field.paint(c, id => vals[id] == null ? "No crop here" : `${fmt(vals[id], dc)} ${u}`); key("#mapL", vals, u, dc); }
    else if (!window.L) map("#mapbox", "#mapL", vals, u, dc, true);
    place();
    const i = S.hru ? D.geo.hru.findIndex(h => h.id === S.hru) : -1, get = q => months(i < 0 ? r.basin[q] : r.hru[q][i]), h = D.geo.hru[i];
    const ser = [{n: "Rainfall", c: "var(--a)", a: get("rain"), bar: 1}, {n: "ET", c: "var(--b)", a: get("et")}, {n: "Surface runoff", c: "var(--c)", a: get("runoff")}];
    $("#wbT").textContent = `Monthly water balance (mm): ${i < 0 ? "whole basin" : `HRU ${h.id}, ${h.lu.toLowerCase()}`}`; legend("#wbL", ser.map(q => [q.n, q.c, !q.bar])); chart("#wb", MN, ser, {h: 330, unit: "mm"});
    $("#wbH").textContent = i < 0 ? "Tap the map to see the water balance for that place." : `${fmt(h.ha / 100)} km² in sub-basin ${h.sub}.`; $("#clear").hidden = i < 0;
    table("#tbl", ["HRU", "Land use", "Area (km²)", `${VARS[S.v]}, ${u}`], D.geo.hru.map(q => [String(q.id), q.lu, fmt(q.ha / 100), fmt(vals[q.id], dc)]));
  },
  flow() {
    const r = run(), a = yi() == null ? 0 : yi() * 12, z = yi() == null ? r.flow.length : a + 12, lab = r.flow.map((_, i) => `${MN[i % 12]} ${D.y0 + Math.floor(i / 12)}`).slice(a, z);
    const nm = S.scen === "baseline" ? "Simulated" : `Simulated: ${r.name}`, pub = !D.obs, sim = {n: nm, c: "var(--b)", a: r.flow.slice(a, z)}, ser = pub ? [sim] : [{n: "Observed", c: "var(--a)", a: D.obs.slice(a, z)}, sim];
    chart("#q", lab, ser, {h: 300, dec: 1, unit: "m³/s", every: yi() == null ? (innerWidth < 860 ? 60 : 24) : 1, tick: i => yi() == null ? String(D.y0 + i / 12) : MN[i]});
    /* only months with both values, so the two averages are comparable */
    const both = r.flow.map((v, i) => !pub && D.obs[i] == null ? null : v), sc = pub ? [{...sim, a: months(both)}] : [{...ser[0], a: months(D.obs)}, {...sim, a: months(both)}]; chart("#qc", MN, sc, {dec: 1, unit: "m³/s"});
    const lg = ser.map(q => [q.n, q.c, 1]); legend("#qL", lg); legend("#qcL", lg);
    table("#ver", ["Model version", "NSE", "R²", "KGE", "Bias"], D.versions.map(v => [[v.name, v.note], fmt(v.nse, 2), fmt(v.r2, 2), fmt(v.kge, 2), (v.pbias > 0 ? "+" : "") + fmt(v.pbias) + "%"]), D.versions.length - 1);
    $("#pub").hidden = !pub; table("#tbl", ["Month", ...ser.map(q => q.n + " (m³/s)")], lab.map((l, i) => [l, ...ser.map(q => fmt(q.a[i], 1))]));
  },
  crops() {
    const r = run(), Y = YEARS.map(String), on = yi(); const ir = yearly(r.basin.irr);
    chart("#yr", Y, [{n: "Rice", c: "var(--a)", a: r.crop.rice, bar: 1}], {dec: 2, unit: "t/ha", max: 4, on, h: 220}); chart("#yw", Y, [{n: "Wheat", c: "var(--a)", a: r.crop.wheat, bar: 1}], {dec: 2, unit: "t/ha", max: 4, on, h: 220});
    chart("#ir", Y, [{n: "Irrigation", c: "var(--a)", a: ir, bar: 1}], {unit: "mm", on, max: 150});
    const vals = {}; D.geo.hru.forEach(h => { const a = r.yhru[S.crop][h.id]; vals[h.id] = a ? (on == null ? mean(a) : a[on]) : null; });
    $("#ymT").textContent = `${S.crop === "rice" ? "Rice" : "Wheat"} yield by area, ${period()}`; map("#ymap", "#ymL", vals, "t/ha", 2);
    table("#tbl", ["Year", "Rice (t/ha)", "Wheat (t/ha)", "Irrigation (mm)"], Y.map((y, i) => [y, fmt(r.crop.rice[i], 2), fmt(r.crop.wheat[i], 2), fmt(ir[i])]), on);
  },
  stress() {
    const q = r => r.basin.ag_et.map((e, i) => e / r.basin.ag_pet[i]), b = q(D.runs.baseline), x = q(run()), NMS = ["Normal", "Watch", "Dry", "Severe"], CH = ["", "W", "D", "S"];
    const rank = (v, m) => { const c = YEARS.map((_, y) => b[y * 12 + m]); return 100 * (c.filter(t => t < v - 1e-9).length + .5 * c.filter(t => Math.abs(t - v) <= 1e-9).length) / c.length; };
    const pc = x.map((v, i) => rank(v, i % 12)), cl = p => p < 10 ? 3 : p < 20 ? 2 : p < 30 ? 1 : 0;
    legend("#stL", [["Normal (30% and above)", "var(--s0)"], ["W: Watch (20–30%)", "var(--s1)"], ["D: Dry (10–20%)", "var(--s2)"], ["S: Severe (driest 10%)", "var(--s3)"]]);
    const cw = 34, W = 60 + YEARS.length * cw, s = document.createElementNS(NS, "svg"); s.setAttribute("viewBox", `0 0 ${W} ${12 * 28 + 26}`); s.style.minWidth = "760px"; $("#st").replaceChildren(s);
    YEARS.forEach((y, j) => { sv(s, "text", {x: 60 + j * cw + cw / 2, y: 12 * 28 + 18, "text-anchor": "middle", class: yi() === j ? "v" : ""}, `’${String(y).slice(2)}`);
      MN.forEach((m, k) => { const i = j * 12 + k, c = cl(pc[i]); const e = sv(s, "rect", {x: 60 + j * cw + 1, y: k * 28 + 1, width: cw - 2, height: 26, rx: 3, fill: `var(--s${c})`, opacity: yi() == null || yi() === j ? 1 : .35, tabindex: 0, "aria-label": `${m} ${y}: ${NMS[c]}`});
        hover(e, `${m} ${y}`, [["", NMS[c]], ["ET/PET", fmt(x[i], 2)], ["rank for this month", fmt(pc[i]) + "%"]]); if (c) sv(s, "text", {x: 60 + j * cw + cw / 2, y: k * 28 + 19, "text-anchor": "middle", style: `fill:${c === 3 ? "#fff" : "#0b0b0b"};font-weight:600`, "pointer-events": "none"}, CH[c]); }); });
    MN.forEach((m, k) => sv(s, "text", {x: 50, y: k * 28 + 18, "text-anchor": "end"}, m));
    table("#tbl", ["Month", "ET/PET", "Rank", "Level"], x.map((v, i) => [`${MN[i % 12]} ${D.y0 + Math.floor(i / 12)}`, fmt(v, 2), fmt(pc[i]) + "%", NMS[cl(pc[i])]]).filter((_, i) => yi() == null || Math.floor(i / 12) === yi()));
  },
  scen() {
    const R = Object.entries(D.runs), on = R.findIndex(([k]) => k === S.scen); for (const [id, c] of [["#s1", "wheat"], ["#s2", "rice"]]) hbars(id, R.map(([k, r]) => ({n: r.name.replace(" (−20% rain)", ""), v: cropVal(r, c), on: k === S.scen})), 2);
    const rows = R.map(([, r]) => [[r.name, r.note], fmt(cropVal(r, "wheat"), 2), fmt(cropVal(r, "rice"), 2), ...["irr", "et", "runoff", "rech"].map(k => fmt(annual(r.basin[k]))), fmt(mean(months(r.flow)), 1)]), hd = ["Scenario", "Wheat (t/ha)", "Rice (t/ha)", "Irrigation (mm)", "ET (mm)", "Runoff (mm)", "Recharge (mm)", "Outlet flow (m³/s)"];
    $("#sT").textContent = `All scenarios, ${period()}`; table("#s3", hd, rows, on); table("#tbl", hd, rows, on);
  }
};
function draw() {
  document.querySelectorAll("section").forEach(s => s.classList.toggle("on", s.dataset.v === S.view)); document.querySelectorAll("nav button").forEach(b => b.setAttribute("aria-selected", b.dataset.v === S.view));
  $("#note").textContent = `${run().name}: ${run().note}.` + (S.year === 2007 || S.view === "stress" ? " Caution: 2007 rainfall is incomplete in the south of the basin, so 2007 looks far drier than it was." : ""); V[S.view]();
}
const opts = (id, a) => $(id).append(...a.map(([v, t]) => el("option", {value: v}, t)));
opts("#year", [["all", `All years (${D.y0}–${D.y1})`], ...YEARS.map(y => [y, y])]); opts("#scen", Object.entries(D.runs).map(([k, r]) => [k, r.name])); opts("#var", Object.entries(VARS)); opts("#month", [["all", "Whole year"], ...MN.map((m, i) => [i, m])]);
for (const [id, k] of [["#year", "year"], ["#scen", "scen"], ["#var", "v"], ["#month", "month"], ["#crop", "crop"]]) $(id).addEventListener("change", e => { const v = e.target.value; S[k] = v !== "" && !isNaN(v) ? +v : v; draw(); });
document.querySelectorAll("nav button").forEach(b => b.addEventListener("click", () => { S.view = b.dataset.v; location.hash = S.view; draw(); }));
$("#clear").addEventListener("click", () => { S.hru = S.pt = null; Field.clear(); draw(); });
if (V[location.hash.slice(1)]) S.view = location.hash.slice(1);
$("#back").hidden = !!D.obs;
$("#sub").textContent = `Pilot agricultural basin near Seoni, Madhya Pradesh, ${fmt(D.area_km2)} km²`;
$("#foot").textContent = `SWAT+ rev 61, 72 HRUs, ${D.y0}–${D.y1}. Rainfall: IMD 0.25° grid. Land cover: © ESA WorldCover project 2021, contains modified Copernicus Sentinel data (2021). Your location stays in your browser and is not stored. Temperature, humidity, wind and solar: SWAT+ weather generator. Data exported ${D.generated}.`;
let t; addEventListener("resize", () => { clearTimeout(t); t = setTimeout(draw, 150); }); draw();
if (window.L) Field.init("mapbox", p => { S.pt = p; S.hru = p.f ? p.f.hru : null; draw(); }).then(() => {
  $("#loc").hidden = false; $("#fade").hidden = false; $("#loc").onclick = locate; $("#op").oninput = e => Field.opacity(e.target.value / 100); draw();
  /* visitors who already allowed location go straight to it */
  if (navigator.permissions) navigator.permissions.query({name: "geolocation"}).then(q => { if (q.state === "granted" && S.view === "map") locate(); }).catch(() => {});
}).catch(e => { console.error(e); $("#locMsg").textContent = "The base map could not start."; });
else $("#locMsg").textContent = "The base map needs an internet connection. Showing the simple map.";
