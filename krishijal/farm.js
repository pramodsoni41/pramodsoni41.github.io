"use strict";
const $ = i => document.getElementById(i), opt = (s, k) => s.add(new Option(k, k)), f0 = x => Math.round(x).toLocaleString("en-IN");
const today = new Date(Date.now() + 198e5).toISOString().slice(0, 10); /* date in India */
let lang = "en"; const missing = new Set(); /* missing: English text that has no Hindi yet, for testing */
const t = (k, v = {}) => { let s = k; if (lang === "hi") { if (HI[k]) s = HI[k]; else missing.add(k); } return s.replace(/\{(\w+)\}/g, (m, n) => n in v ? v[n] : m); };
const said = {}, say = (id, k, v) => { said[id] = [k, v]; $(id).textContent = k ? t(k, v) : ""; }; /* status lines, kept so they can be redrawn in the other language */
const nice = s => new Date(s + "T00:00Z").toLocaleDateString(lang + "-IN", {weekday: "short", day: "numeric", month: "short", timeZone: "UTC"}), brief = s => new Date(s + "T00:00Z").toLocaleDateString(lang + "-IN", {day: "numeric", month: "short", timeZone: "UTC"});
Object.keys(CROPS).forEach(k => opt($("crop"), k)); Object.keys(SOILS).forEach(k => opt($("soil"), k)); Object.keys(METHODS).forEach(k => opt($("method"), k)); Object.keys(YIELD).forEach(k => opt($("dist"), k)); $("dist").value = "Seoni";
$("irr").max = today; const label = () => say("sowL", $("crop").value === "Rice" ? "Transplanting date" : "Sowing date"); $("crop").onchange = label;
let map, pin, turn = 0, layers, both, osm, shown;
const pick = () => { if (layers) layers.remove(); layers = L.control.layers({[t("Satellite")]: both, [t("Street map")]: osm}).addTo(map); };
function put(lat, lng, zoom) { $("lat").value = lat.toFixed(4); $("lng").value = lng.toFixed(4); mark(zoom); }
function mark(zoom) { if (!map) return; const p = [+$("lat").value, +$("lng").value]; if (!p.every(Number.isFinite)) return; if (pin) pin.setLatLng(p); else pin = L.circleMarker(p, {radius: 8, color: "#fff", weight: 3, fillColor: "#dc3c3d", fillOpacity: 1, interactive: false}).addTo(map); map.setView(p, zoom || map.getZoom()); }
if (window.L) {
  map = L.map("map"); map.setView([22.085, 79.55], 11); const esri = "https://server.arcgisonline.com/ArcGIS/rest/services/";
  const sat = L.tileLayer(esri + "World_Imagery/MapServer/tile/{z}/{y}/{x}", {maxZoom: 19, maxNativeZoom: 17, attribution: "Imagery &copy; Esri, Maxar, Earthstar Geographics"}), names = L.tileLayer(esri + "Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}", {maxZoom: 19, maxNativeZoom: 17}); osm = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {maxZoom: 19, attribution: "&copy; OpenStreetMap contributors"});
  both = L.layerGroup([sat, names]).addTo(map); pick(); mark(); map.on("click", e => put(e.latlng.lat, e.latlng.lng));
} else { $("map").className = "hint"; say("map", "The map could not load. Use your location or type the latitude and longitude."); }
$("lat").onchange = $("lng").onchange = () => mark();
$("loc").onclick = () => { if (!navigator.geolocation) return say("msg", "This browser cannot share a location. Tap the map instead."); say("msg", "Finding your location…");
  navigator.geolocation.getCurrentPosition(q => { say("msg", "Found, accurate to about {m} m", {m: f0(q.coords.accuracy)}); put(q.coords.latitude, q.coords.longitude, 16); }, e => say("msg", e.code === 1 ? "Location is blocked. Allow it in the browser’s settings, or tap the map." : "Your location could not be found. Tap the map instead."), {enableHighAccuracy: true, timeout: 15000}); };
async function weather(lat, lng, past) {
  const u = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,et0_fao_evapotranspiration&timezone=Asia%2FKolkata&past_days=${past}&forecast_days=7`;
  const r = await fetch(u, {signal: AbortSignal.timeout(20000)}); if (!r.ok) throw Error(r.status); const d = (await r.json()).daily;
  return d.time.map((t, i) => ({date: t, hi: d.temperature_2m_max[i], lo: d.temperature_2m_min[i], rain: d.precipitation_sum[i], pop: d.precipitation_probability_max[i], et0: d.et0_fao_evapotranspiration[i]})).filter(w => [w.hi, w.lo, w.rain, w.et0].every(Number.isFinite));
}
$("form").onsubmit = async e => {
  e.preventDefault(); const err = k => { say("err", k); $("out").hidden = true; shown = null; }, me = ++turn, lat = +$("lat").value, lng = +$("lng").value, sow = $("sow").value, irr = $("irr").value, crop = $("crop").value;
  if (!(lat >= 6 && lat <= 38 && lng >= 68 && lng <= 98)) return err("Choose a place in India.");
  if (irr && irr < sow) return err("The last irrigation is before sowing. Leave it empty if you have not irrigated since sowing."); if (irr > today) return err("The last irrigation can’t be in the future.");
  say("err", "Getting the weather…"); const start = irr || sow, past = Math.min(90, Math.max(1, dnum(today) - dnum(start) + 1)); let w;
  try { w = await weather(lat, lng, past).catch(() => weather(lat, lng, past)); } catch (x) { if (me === turn) err("The weather service could not be reached. Check your connection and try again."); return; }
  if (me !== turn) return; if (w.filter(q => q.date >= today).length < 5) return err("The weather service sent incomplete data. Try again later.");
  say("err", ""); $("out").hidden = false; shown = [crop, sow, start, irr, w, $("soil").value, $("method").value, $("dist").value]; show(...shown); $("out").scrollIntoView({behavior: "smooth"});
};
function show(crop, sow, start, irr, w, soil, method, dn) {
  const c = CROPS[crop], r = balance(crop, soil, sow, start, today, w), eff = c.pond ? 1 : METHODS[method], most = 60, big = !c.pond && r.need > most, gross = Math.round((big ? most : r.need) / eff / 5) * 5, fc = w.filter(q => q.date >= today), now = r.when && r.when.date === today, d = r.when && nice(r.when.date);
  const T = {
    now: ["Irrigate now", "The easily available water in the root zone is used up, and not enough rain is forecast in the next 3 days."],
    rainsoon: ["Wait for the rain, then check", "The soil is dry enough to irrigate, but useful rain is forecast in the next 3 days. If it does not come, irrigate."],
    soon: [now ? "Irrigate today" : "Plan to irrigate on {d}", "The easily available water should be used up by then, even with the rain forecast."],
    ifnorain: ["No irrigation if the rain comes", now ? "Forecast rain should be enough for now. If it does not come, irrigate today." : "Forecast rain should be enough for now. If it does not come, irrigate on {d}."],
    wait: ["No irrigation needed this week", "The root zone should have enough water for the next 7 days. Check again in a few days."],
    ripe: ["Irrigation is usually not needed now", "The crop should be ripening and close to harvest."],
    done: ["This crop should already be harvested", "Check the sowing date. It is longer ago than this crop normally takes."],
    notsown: ["Not sown yet", "The sowing date is in the future, so only the weather is shown."]}[r.state];
  $("say").textContent = t(T[0], {d}); $("why").textContent = t(T[1], {d}); const give = ["now", "soon", "rainsoon", "ifnorain"].includes(r.state);
  const q3 = {mm: gross, m3: f0(gross * 4.047), how: lang === "hi" ? t(method) : method.toLowerCase()};
  $("amt").textContent = !give ? "" : c.pond ? t("Amount: about {mm} mm, or {m3} m³ per acre, which leaves about 5 cm of standing water.", q3) : t("Amount: about {mm} mm, or {m3} m³ per acre, allowing for losses with {how} irrigation.", q3) + (big ? " " + t("The soil may need more than this, but too much at once can waterlog the crop. Check the soil again after 3–4 days.") : "");
  const live = !["done", "notsown"].includes(r.state), D = r.now.D, rows = live ? [["Crop age", t("{n} days", {n: r.age})], ["Stage", t(STAGES[r.stage])], ["About days to harvest", r.left], [D < 0 ? "Standing water, yesterday" : "Water missing from root zone, yesterday", t("{n} mm", {n: f0(Math.abs(D))})], ["Irrigation needed at", t("{n} mm missing", {n: f0(r.now.RAW)})]] : [];
  if (live && r.short) rows.push(["Note", t("The last full wetting was over 90 days ago, so this is a rough estimate")]);
  $("facts").replaceChildren(...rows.flatMap(([a, b]) => { const x = document.createElement("dt"), y = document.createElement("dd"); x.textContent = t(a); y.textContent = b; return [x, y]; }));
  const W = [], days = a => a.map(q => nice(q.date)).join("; "), wet = fc.filter(q => q.rain >= 64.5), hot = fc.filter(q => q.hi >= 35), cold = fc.filter(q => q.lo <= 4);
  if (wet.length) W.push(t("Heavy rain possible: {d}. Keep drains open and delay fertiliser and spraying.", {d: days(wet)}));
  if (hot.length && live && r.stage === 2 && ["Wheat", "Gram"].includes(crop)) W.push(t("Hot days during grain filling: {d}. Heat can reduce yield.", {d: days(hot)}));
  if (cold.length && live) W.push(t("Cold nights, with a chance of frost: {d}.", {d: days(cold)}));
  if (!W.length) W.push(t("No heavy rain, damaging heat or frost risk is forecast for this crop.")); $("warn").replaceChildren(...W.map(x => { const l = document.createElement("li"); l.textContent = x; return l; }));
  $("wx").innerHTML = fc.map(q => { const k = r.wet.find(z => z.date === q.date); return `<tr><td>${q.date === today ? t("Today") : nice(q.date)}</td><td>${f0(q.lo)}–${f0(q.hi)}</td><td>${q.rain.toFixed(1)}</td><td>${q.pop == null ? "–" : q.pop + "%"}</td><td>${k && live ? k.et.toFixed(1) : "–"}</td></tr>`; }).join("");
  $("wT").parentNode.hidden = !live; if (live) { $("wT").textContent = t(c.pond ? (irr ? "Field water since the last irrigation (mm)" : "Field water since transplanting (mm)") : irr ? "Soil water since the last irrigation (mm)" : "Soil water since sowing (mm)"); last = r; chart(r); }
  const v = (YIELD[dn] || {})[crop], k = t(dn), y = x => (x / 1000).toFixed(2), name = lang === "hi" ? t(crop) : v ? crop : crop.toLowerCase(); $("yT").textContent = t("District yield outlook, {k}, 2026–27", {k});
  $("yv").textContent = v ? t(c.pond ? "{c}: about {f} t/ha of milled rice, likely between {lo} and {hi} t/ha. Past forecasts here were typically off by {e}%." : "{c}: about {f} t/ha, likely between {lo} and {hi} t/ha. Past forecasts here were typically off by {e}%.", {c: name, f: y(v.f), lo: y(v.lo), hi: y(v.hi), e: v.ape}) : t("No outlook for {c} in {k}, because too little of it is grown there or records are too short.", {c: name, k});
}
let last; addEventListener("resize", () => { if (last && !$("out").hidden && !$("wT").parentNode.hidden) chart(last); });
function chart(r) {
  const a = r.wet, W = $("chart").clientWidth || 800, H = 220, L = 36, R = 10, T = 10, B = 24, lo = Math.min(0, ...a.map(q => q.D)), hi = Math.max(...a.map(q => Math.max(q.D, q.RAW))) * 1.1, n0 = a[0].n, n1 = Math.max(a[a.length - 1].n, n0 + 1), X = n => L + (n - n0) / (n1 - n0) * (W - L - R), Y = z => T + (z - lo) / (hi - lo) * (H - T - B), st = hi - lo > 100 ? 50 : hi - lo > 40 ? 20 : 10, t0 = dnum(today);
  let s = `<rect x="${X(Math.max(n0, t0 - .5))}" width="${X(n1) - X(Math.max(n0, t0 - .5))}" y="${T}" height="${H - T - B}" fill="var(--a)" opacity=".12"/>`; for (let z = Math.ceil(lo / st) * st; z <= hi; z += st) s += `<line x1="${L}" x2="${W - R}" y1="${Y(z)}" y2="${Y(z)}" stroke="var(--line)"/><text x="${L - 6}" y="${Y(z) + 4}" text-anchor="end">${z}</text>`;
  const k = Math.max(1, Math.ceil((n1 - n0) / (W < 600 ? 3 : 7))); for (let n = n0; n <= n1 - k * .6; n += k) s += `<text x="${X(n)}" y="${H - 6}" text-anchor="${n === n0 ? "start" : "middle"}">${brief(dstr(n))}</text>`;
  const p = (g, c) => `<polyline fill="none" stroke="${c}" stroke-width="2" points="${a.map(q => X(q.n) + "," + Y(g(q))).join(" ")}"/>`; $("chart").innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${t("Water missing from the root zone each day, with the level at which irrigation is needed. Lower on the chart is drier.")}">${s}${p(q => q.RAW, "var(--b)")}${p(q => q.D, "var(--a)")}</svg>`;
}
/* language: every text already in the page is remembered in English and swapped in place */
const texts = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), title = document.title;
while (walk.nextNode()) { const n = walk.currentNode, k = n.data.trim(); if (k && !n.parentElement.closest("script, #map, #lang, #out dl, #sowL") && !["Open-Meteo.com"].includes(k)) texts.push([n, k, n.data.match(/^\s*/)[0], n.data.match(/\s*$/)[0]]); }
function speak(to) {
  lang = to; document.documentElement.lang = to; document.title = t(title); texts.forEach(([n, k, a, b]) => n.data = a + t(k) + b); label(); Object.entries(said).forEach(([id, [k, v]]) => say(id, k, v));
  if (map) pick(); if (shown) show(...shown); document.querySelectorAll("#lang button").forEach(b => b.setAttribute("aria-pressed", b.value === to));
}
document.querySelectorAll("#lang button").forEach(b => b.onclick = () => { speak(b.value); try { localStorage.setItem("kj-lang", b.value); } catch (e) {} const u = new URL(location); if (b.value === "hi") u.searchParams.set("lang", "hi"); else u.searchParams.delete("lang"); history.replaceState(null, "", u); });
let first = new URLSearchParams(location.search).get("lang"); if (!first) try { first = localStorage.getItem("kj-lang"); } catch (e) {} speak(first === "hi" ? "hi" : "en");
