"use strict";
/* Daily root-zone water balance after FAO Irrigation and Drainage Paper 56 (single crop coefficient).
   kc: initial, mid, end. st: stage lengths in days. zr: deepest roots (m). p: share of stored water usable before stress.
   Stage lengths are typical for central India and are assumptions to be checked locally. */
const CROPS = {
  Wheat: {kc: [.4, 1.15, .3], st: [20, 30, 45, 25], zr: 1.0, p: .55},
  Gram: {kc: [.4, 1.0, .35], st: [20, 30, 40, 20], zr: .8, p: .5},
  Maize: {kc: [.3, 1.2, .35], st: [20, 35, 40, 25], zr: 1.0, p: .55},
  Soybean: {kc: [.4, 1.15, .5], st: [20, 25, 40, 20], zr: .8, p: .5},
  Rice: {kc: [1.05, 1.2, .75], st: [25, 30, 40, 25], zr: .5, p: .2, pond: 50, bund: 100}
};
/* mm of plant-available water per metre of soil; perc: daily seepage under standing water (rice), mm */
const SOILS = {"Black clay (heavy)": {taw: 180, perc: 2}, "Loam (medium)": {taw: 140, perc: 4}, "Sandy (light)": {taw: 90, perc: 7}};
const METHODS = {"Flood or furrow": .6, "Sprinkler": .75, "Drip": .9};
const STAGES = ["Early growth", "Fast growth", "Flowering and grain filling", "Ripening"];
const DAY = 864e5, dnum = s => Math.round(Date.parse(s + "T00:00Z") / DAY), dstr = n => new Date(n * DAY).toISOString().slice(0, 10);
const total = c => c.st.reduce((a, b) => a + b, 0);
function stage(c, d) { let s = 0; for (let i = 0; i < 4; i++) { s += c.st[i]; if (d < s) return i; } return 4; }
function kcAt(c, d) {
  const [a, b, m, e] = c.st, k = c.kc; if (d < a) return k[0]; if (d < a + b) return k[0] + (k[1] - k[0]) * (d - a) / b;
  if (d < a + b + m) return k[1]; return k[1] + (k[2] - k[1]) * Math.min(1, (d - a - b - m) / e);
}
const rootAt = (c, d) => .25 + (c.zr - .25) * Math.min(1, Math.max(0, d) / (c.st[0] + c.st[1]));
/* One day. D is water missing from the root zone (mm); below zero means standing water in a rice field. */
function step(c, soil, D, d, w, rain) {
  const TAW = soil.taw * rootAt(c, d), RAW = c.p * TAW, ks = D <= RAW ? 1 : Math.max(0, (TAW - D) / (TAW - RAW)), et = ks * kcAt(c, d) * w.et0;
  const eff = c.pond ? rain : rain < .2 * w.et0 ? 0 : rain, seep = c.pond && D < RAW ? soil.perc : 0;
  D = Math.min(TAW, Math.max(c.pond ? -c.bund : 0, D - eff) + et + seep); return {D, TAW, RAW, et};
}
/* days: [{date, et0, rain}] in order. start: date the soil was last full. today: first forecast day. */
function balance(crop, soilName, sow, start, today, days) {
  const c = CROPS[crop], soil = SOILS[soilName], s0 = dnum(sow), from = Math.max(dnum(start), dnum(days[0].date)), t0 = dnum(today);
  const run = wet => { let D = c.pond ? -c.pond : 0, out = []; for (const w of days) { const n = dnum(w.date); if (n < from || n < s0) continue; const r = step(c, soil, D, n - s0, w, wet || n < t0 ? w.rain : 0); D = r.D; out.push({date: w.date, n, rain: w.rain, ...r}); } return out; };
  const wet = run(true), dry = run(false), past = wet.filter(r => r.n < t0), now = past.length ? past[past.length - 1] : {D: c.pond ? -c.pond : 0, TAW: soil.taw * rootAt(c, t0 - s0), RAW: c.p * soil.taw * rootAt(c, t0 - s0)};
  const cross = a => a.find(r => r.n >= t0 && r.D >= r.RAW) || null, age = t0 - s0;
  let state, when = null; const rain3 = wet.filter(r => r.n >= t0 && r.n < t0 + 3).reduce((a, r) => a + r.rain, 0);
  if (age < 0) state = "notsown"; else if (age >= total(c)) state = "done"; else if (age >= total(c) - 15) state = "ripe";
  else if (now.D >= now.RAW) state = rain3 >= .5 * now.D && rain3 >= 15 ? "rainsoon" : "now";
  else if (cross(wet)) { state = "soon"; when = cross(wet); } else if (cross(dry)) { state = "ifnorain"; when = cross(dry); } else state = "wait";
  const D = when ? when.D : now.D, need = Math.max(0, D + (c.pond || 0));
  return {state, when, now, need, age, stage: stage(c, age), left: total(c) - age, wet, short: dnum(start) < dnum(days[0].date)};
}
if (typeof module !== "undefined") module.exports = {CROPS, SOILS, METHODS, STAGES, balance, kcAt, rootAt, step, total, dnum, dstr, stage};
