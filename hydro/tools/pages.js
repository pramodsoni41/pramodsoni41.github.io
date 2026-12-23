/* Form-based tools: river flow, design rainfall, design flood, channel flow. Needs calc.js. */
const Pages = (() => {
  const $ = (i) => document.getElementById(i);
  const esc = (s) => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const num = (v, d) => v.toLocaleString('en-IN', { maximumFractionDigits: d, minimumFractionDigits: d });
  const sig = (v) => num(v, Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : 2);
  const mem = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem('hydro.' + k)) || {}; localStorage.setItem('hydro.' + k, JSON.stringify(v)); } catch { return {}; } };
  const rows = (r) => '<dl>' + r.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('') + '</dl>';
  const field = (id, label, val, extra = '') => `<label class="f">${label}<input id="${id}" type="number" inputmode="decimal" step="any" value="${val ?? ''}" ${extra}></label>`;
  const pick = (id, label, opts, val) => `<label class="f">${label}<select id="${id}">${opts.map(([v, t]) => `<option value="${v}" ${String(v) === String(val) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
  const carry = {};                                        // values handed from one tool to the next
  const head = (el, title, text) => { el.innerHTML = `<header class="top"><button class="btn" id="pgBack">Tools</button><h1>${title}</h1></header><div class="pad"><p class="lead">${text}</p><div id="pgIn"></div><div id="pgOut" aria-live="polite"></div></div>`; $('pgBack').onclick = () => { location.hash = ''; }; };
  const fail = (t) => { $('pgOut').innerHTML = `<p class="note warn" role="alert">${esc(t)}</p>`; };

  /* one-series chart (line or bars) with optional band, reference lines and a touch readout */
  function chart(host, { v, label, unit, bar, band, lines = [], ticks, aria }) {
    host.innerHTML = '<div class="read"></div><svg class="ch" role="img"></svg>';
    const svg = host.lastChild, read = host.firstChild; svg.setAttribute('aria-label', aria);
    let on = null;
    const draw = () => {
      const w = svg.clientWidth, h = 210, L = 48, B = 24, R = 10, T = 12, n = v.length; if (!w) return;
      let top = Math.max(...v, ...(band ? band.hi.filter(x => x != null) : []), ...lines.map(l => l.v), 1e-6);
      const p = 10 ** Math.floor(Math.log10(top / 4)), st = [1, 2, 2.5, 5, 10].map(k => k * p).find(k => top / k <= 4.5); top = Math.ceil(top / st) * st;
      const X = (i) => bar ? L + (i + .5) / n * (w - L - R) : L + i / (n - 1) * (w - L - R), Y = (q) => T + (1 - q / top) * (h - T - B);
      let s = ''; for (let q = 0; q <= top + st / 2; q += st) s += `<path class="grid" d="M${L} ${Y(q)}H${w - R}"/><text x="${L - 6}" y="${Y(q) + 4}" text-anchor="end">${num(q, st < 1 ? 1 : st % 1 ? 1 : 0)}</text>`;
      ticks.forEach(([i, t], k) => { s += `<text x="${X(i)}" y="${h - 6}" text-anchor="${k === 0 && !bar ? 'start' : k === ticks.length - 1 ? 'end' : 'middle'}">${esc(t)}</text>`; });
      if (band) { const ix = band.hi.map((q, i) => q == null ? -1 : i).filter(i => i >= 0); if (ix.length) s += `<path class="band" d="M${ix.map(i => X(i) + ' ' + Y(band.hi[i])).join('L')}L${ix.slice().reverse().map(i => X(i) + ' ' + Y(band.lo[i])).join('L')}Z"/>`; }
      if (bar) { const bw = Math.max(2, (w - L - R) / n - 2), r = Math.min(3, bw / 2); v.forEach((q, i) => { const y = Y(q), x = X(i) - bw / 2, b = Y(0); s += `<path class="bar${on === i ? ' on' : ''}" d="M${x} ${b}V${Math.min(b, y + r)}Q${x} ${y} ${x + r} ${y}H${x + bw - r}Q${x + bw} ${y} ${x + bw} ${Math.min(b, y + r)}V${b}Z"/>`; }); }
      else s += `<path class="line" d="M${v.map((q, i) => X(i).toFixed(1) + ' ' + Y(q).toFixed(1)).join('L')}"/>`;
      lines.forEach(l => { s += l.x != null ? `<path class="ref" d="M${X(l.x)} ${T}V${h - B}"/><text x="${X(l.x) + 5}" y="${T + 10}">${esc(l.t)}</text>` : `<path class="ref" d="M${L} ${Y(l.v)}H${w - R}"/><text x="${L + 4}" y="${Y(l.v) - 4}">${esc(l.t)}</text>`; });
      if (on != null && !bar) s += `<path class="ref" d="M${X(on)} ${T}V${h - B}"/><circle class="dot" cx="${X(on)}" cy="${Y(v[on])}" r="5"/>`;
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.innerHTML = s;
      read.textContent = on == null ? 'Touch the chart to read values' : `${label(on)}: ${sig(v[on])} ${unit}`;
      svg._at = (px) => Math.max(0, Math.min(n - 1, bar ? Math.floor((px - L) / (w - L - R) * n) : Math.round((px - L) / (w - L - R) * (n - 1))));
    };
    const move = (e) => { on = svg._at(e.clientX - svg.getBoundingClientRect().left); draw(); };
    svg.onpointermove = move; svg.onpointerdown = move; svg.onpointerleave = () => { if (matchMedia('(hover: hover)').matches) { on = null; draw(); } };
    new ResizeObserver(draw).observe(svg); draw();
  }

  /* place = saved basin, phone location, or typed coordinates */
  const basins = () => { const c = Watershed.current, s = Store.all(); return [...(c && !s.some(b => b.result.areaKm2 === c.result.areaKm2 && b.name === c.name) ? [{ name: c.name || 'Basin on the map', result: c.result }] : []), ...s]; };
  function place(which, go) {
    const list = basins(), m = mem('place');
    $('pgIn').innerHTML = `<div class="row">${list.length ? pick('plB', 'Basin', [['', 'Not from a basin'], ...list.map((b, i) => [i, b.name + ' (' + Watershed.area(b.result.areaKm2) + ')'])], '') : ''}
      <label class="f">Latitude, longitude<input id="plLL" autocomplete="off" placeholder="25.3000, 83.0000" value="${esc(m.ll || '')}"></label></div>
      <div class="row"><button class="btn" id="plGps">Use my location</button><button class="btn main" id="plGo">Show</button></div>`;
    const at = (b) => { const p = which === 'centroid' && b.result.centroid || b.result.outlet; return p[1].toFixed(4) + ', ' + p[0].toFixed(4); };
    if ($('plB')) { $('plB').onchange = (e) => { if (e.target.value !== '') $('plLL').value = at(list[e.target.value]); }; if (list.length) { $('plB').value = 0; $('plLL').value = at(list[0]); } }
    $('plLL').oninput = () => { if ($('plB')) $('plB').value = ''; };
    $('plGps').onclick = () => {
      const g = $('plGps'), done = () => { g.textContent = 'Use my location'; g.disabled = false; };
      if (!navigator.geolocation) return fail('This browser does not share location.');
      g.textContent = 'Locating'; g.disabled = true;
      navigator.geolocation.getCurrentPosition(p => { done(); if (!g.isConnected) return; $('plLL').value = p.coords.latitude.toFixed(4) + ', ' + p.coords.longitude.toFixed(4); $('plLL').oninput(); $('plGo').click(); },
        () => { done(); if (g.isConnected) fail('Could not get your location. Allow it in your phone settings, or type coordinates.'); }, { timeout: 20000 });
    };
    $('plGo').onclick = async () => {
      const p = ($('plLL').value.match(/-?\d+(\.\d+)?/g) || []).map(Number);
      if (p.length !== 2 || Math.abs(p[0]) > 80 || Math.abs(p[1]) > 180) return fail('Enter latitude then longitude, for example 25.3000, 83.0000.');
      mem('place', { ll: $('plLL').value }); const b = $('plB') && $('plB').value !== '' ? list[$('plB').value] : null, btn = $('plGo');
      btn.disabled = true; $('pgOut').innerHTML = '<p class="note">Fetching data</p>';
      try { await go(p[0], p[1], b, () => btn.isConnected); }
      catch (e) { if (btn.isConnected) fail(navigator.onLine === false ? 'You are offline. This tool needs a connection.' : e.own ? e.message : 'The data service did not answer. Try again in a minute.'); }
      btn.disabled = false;
    };
  }
  async function get(u) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 45000);
    try { const r = await fetch(u, { signal: c.signal }), j = await r.json(); if (!r.ok) throw Object.assign(new Error('Data service: ' + (j.reason || r.status)), { own: true }); return j; } finally { clearTimeout(t); }
  }
  const lastYear = () => new Date().getFullYear() - 1;
  const day = (s) => new Date(s + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

  /* ---------- design rainfall ---------- */
  function rain(el) {
    head(el, 'Design rainfall', 'Rain depth for a chosen return period, from daily rainfall since 1980.');
    place('centroid', async (lat, lon, basin, alive) => {
      const d = (await get(`https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lon}&start_date=1980-01-01&end_date=${lastYear()}-12-31&daily=precipitation_sum&timezone=auto`)).daily;
      if (!alive()) return;
      const am = Calc.annualMax(d.time, d.precipitation_sum); if (am.length < 15) throw Object.assign(new Error('Too few years of rainfall here for a frequency estimate.'), { own: true });
      const g = Calc.gumbel(am.map(a => a.max)), big = am.reduce((a, b) => b.max > a.max ? b : a), Ts = [2, 5, 10, 25, 50, 100], Hs = [1, 6, 24], total = d.precipitation_sum.reduce((a, b) => a + (b || 0), 0);
      $('pgOut').innerHTML = `<h2>25-year, 24-hour rain</h2><div class="big">${num(Calc.depthFor(g.at(25), 24), 0)} <small>mm</small></div>
        <div class="scroll"><table><thead><tr><th>Return period</th>${Hs.map(h => `<th>${h} h</th>`).join('')}</tr></thead><tbody>${Ts.map(T => `<tr><th>${T} years</th>${Hs.map(h => `<td>${num(Calc.depthFor(g.at(T), h), 0)} mm</td>`).join('')}</tr>`).join('')}</tbody></table></div>
        <div class="row">${pick('rnT', 'Return period', Ts.map(T => [T, T + ' years']), 25)}${pick('rnD', 'Duration', [1, 2, 3, 6, 12, 24].map(h => [h, h + ' h']), 24)}</div><div class="row"><button class="btn main" id="rnUse">Use in design flood</button></div>
        <h2>Wettest day of each year</h2><div id="rnC"></div>
        ${rows([['Highest on record', num(big.max, 0) + ' mm (' + big.year + ')'], ['Mean yearly maximum', num(g.mean, 0) + ' mm'], ['Mean yearly rainfall', num(total / am.length, 0) + ' mm'], ['Years used', am.length]])}
        <p class="note warn">This is reanalysis rainfall averaged over a wide grid cell, so it usually understates local cloudbursts. For real designs, use IMD station data or the CWC flood estimation reports.</p>
        <p class="fine">Method: Gumbel by moments, 1.13 factor from fixed day to 24 h, one-third power rule for shorter durations. Data: Open-Meteo, ERA5 (Copernicus).</p>`;
      chart($('rnC'), { bar: true, v: am.map(a => a.max), label: i => am[i].year, unit: 'mm', ticks: [0, Math.floor(am.length / 2), am.length - 1].map(i => [i, am[i].year]), aria: 'Highest one-day rainfall in each year, mm' });
      $('rnUse').onclick = () => { const T = +$('rnT').value, D = +$('rnD').value; carry.rain = { P: Math.round(Calc.depthFor(g.at(T), D) * 10) / 10, D, T }; carry.basin = basin; location.hash = 'flood'; };
    });
  }

  /* ---------- design flood ---------- */
  const LAND = [['Paddy', 95, 95, 95, 95], ['Cultivated, straight row', 76, 86, 90, 93], ['Cultivated, contoured', 70, 79, 84, 88], ['Cultivated, bunded', 59, 69, 76, 79], ['Orchard', 39, 53, 67, 71], ['Forest, dense', 26, 40, 58, 61], ['Forest, open', 28, 44, 60, 64], ['Scrub', 33, 47, 64, 67], ['Pasture, poor', 68, 79, 86, 89], ['Pasture, good', 39, 61, 74, 80], ['Waste land', 71, 80, 85, 88], ['Town, 65% paved', 77, 85, 90, 92], ['Roads and hard surface', 77, 86, 91, 93]];
  function flood(el) {
    head(el, 'Design flood', 'Peak flow and hydrograph from a storm, by the SCS curve number method.');
    const list = basins(), m = { area: 25, tc: 3, P: 150, D: 24, CN: 82, lam: 0.2, amc: 2, land: 1, soil: 2, ...mem('flood') }, rn = carry.rain; carry.rain = null;
    if (rn) { m.P = rn.P; m.D = rn.D; }
    $('pgIn').innerHTML = `${rn ? `<p class="note">Using the ${rn.T}-year, ${rn.D}-hour rainfall of ${rn.P} mm.</p>` : ''}
      <div class="row">${list.length ? pick('flB', 'Basin', [['', 'Enter by hand'], ...list.map((b, i) => [i, b.name + ' (' + Watershed.area(b.result.areaKm2) + ')'])], '') : ''}${field('flA', 'Basin area, km²', m.area, 'min="0"')}${field('flTc', 'Time of concentration, h', m.tc, 'min="0"')}</div>
      <div class="row">${field('flP', 'Storm rainfall, mm', m.P, 'min="0"')}${field('flD', 'Storm duration, h', m.D, 'min="0"')}</div>
      <div class="row">${pick('flL', 'Land use', LAND.map((l, i) => [i, l[0]]), m.land)}${pick('flS', 'Soil group', [[0, 'A: deep sand'], [1, 'B: sandy loam'], [2, 'C: clay loam'], [3, 'D: heavy clay, black soil']], m.soil)}</div>
      <div class="row">${pick('flM', 'Ground before the storm', [[1, 'Dry'], [2, 'Average'], [3, 'Wet (monsoon)']], m.amc)}${field('flCN', 'Curve number', m.CN, 'min="1" max="100"')}${pick('flI', 'Initial loss', [[0.1, '0.1 S'], [0.2, '0.2 S (standard)'], [0.3, '0.3 S']], m.lam)}</div>`;
    const cn = () => { const c = LAND[$('flL').value][1 + +$('flS').value], k = $('flM').value; $('flCN').value = Math.round(k === '1' ? Calc.dry(c) : k === '3' ? Calc.wet(c) : c); };
    let warnTc = '';
    const use = (b) => { const q = b.result; $('flA').value = +q.areaKm2.toFixed(2); if (q.pathKm && q.fallM > 0) { $('flTc').value = +Calc.kirpich(q.pathKm * 1000, q.fallM / q.pathKm / 1000).toFixed(2); warnTc = q.areaKm2 > 200 ? 'The time of concentration is a Kirpich estimate, which suits small basins. For this size, enter a better value if you have one.' : ''; } else warnTc = 'This basin has no flow path data, so enter the time of concentration yourself.'; };
    const run = () => {
      const v = (i) => parseFloat($(i).value), p = { area: v('flA'), tc: v('flTc'), P: v('flP'), D: v('flD'), CN: v('flCN'), lam: +$('flI').value };
      if (![p.area, p.tc, p.P, p.D].every(x => x > 0) || !(p.CN >= 1 && p.CN <= 100)) return fail('Enter positive numbers in every box, with a curve number from 1 to 100.');
      if (p.D / p.tc > 260) return fail('The storm is very long compared with the time of concentration. Use a shorter storm duration.');
      mem('flood', { ...p, amc: +$('flM').value, land: +$('flL').value, soil: +$('flS').value });
      const f = Calc.flood(p), end = f.q.findLastIndex(x => x > f.peak * 0.005) + 1, q = f.q.slice(0, Math.max(3, end + 1)), hr = (i) => num(i * f.dt, 1) + ' h', mid = Math.round((q.length - 1) / 2);
      if (!(f.peak > 0)) return fail('All of this rain is absorbed before any runoff starts. Try more rain or a higher curve number.');
      $('pgOut').innerHTML = `<h2>Peak flow</h2><div class="big">${sig(f.peak)} <small>m³/s</small></div>
        ${warnTc ? `<p class="note warn">${warnTc}</p>` : ''}${p.area > 500 ? '<p class="note warn">Large basin. Rain rarely falls evenly over this area, so this single-basin peak is likely too high.</p>' : ''}
        <div id="flC"></div>${rows([['Time to peak from storm start', num(f.tPeak, 1) + ' h'], ['Runoff depth', num(f.runoff, 1) + ' mm'], ['Share of rain that runs off', num(f.runoff / p.P * 100, 0) + '%'], ['Runoff volume', num(f.volume / 1e6, 2) + ' million m³'], ['Peak per km²', num(f.peak / p.area, 2) + ' m³/s']])}
        <div class="row"><button class="btn main" id="flUse">Check channel depth</button><button class="btn" id="flCsv">Hydrograph CSV</button></div>
        <p class="fine">SCS dimensionless unit hydrograph, storm peak at mid-duration, no baseflow. Curve numbers for Indian land use, average condition, adjusted for dry or wet ground.</p>`;
      chart($('flC'), { v: q, label: hr, unit: 'm³/s', ticks: [[0, '0 h'], [mid, hr(mid)], [q.length - 1, hr(q.length - 1)]], aria: 'Flood hydrograph, flow in cubic metres per second against hours' });
      $('flUse').onclick = () => { carry.Q = +f.peak.toPrecision(4); location.hash = 'channel'; };
      $('flCsv').onclick = () => Watershed.give('csv', 'text/csv', 'hours,flow_m3s\n' + f.q.map((x, i) => (i * f.dt).toFixed(3) + ',' + x.toFixed(3)).join('\n'), 'hydrograph');
    };
    ['flL', 'flS', 'flM'].forEach(i => { $(i).addEventListener('change', cn); });
    if ($('flB')) { $('flB').addEventListener('change', (e) => { warnTc = ''; if (e.target.value !== '') use(list[e.target.value]); });
      const k = carry.basin ? list.findIndex(b => b.name === carry.basin.name && b.result.areaKm2 === carry.basin.result.areaKm2) : -1; if (k >= 0) { $('flB').value = k; use(list[k]); } }
    carry.basin = null; $('flA').addEventListener('input', () => { if ($('flB')) $('flB').value = ''; }); $('flTc').addEventListener('input', () => { warnTc = ''; });
    $('pgIn').oninput = run; $('pgIn').onchange = run; run();
  }

  /* ---------- channel ---------- */
  const ROUGH = [[0.012, 'Smooth concrete'], [0.015, 'Rough concrete, brick'], [0.017, 'Stone masonry'], [0.022, 'Clean earth canal'], [0.03, 'Clean natural stream'], [0.035, 'Weedy earth canal'], [0.045, 'Stream with stones and pools'], [0.07, 'Very weedy reach'], [0.1, 'Floodplain with trees']];
  function channel(el) {
    head(el, 'Channel flow', 'Normal depth, velocity and flow type for a rectangular, triangular or trapezoidal channel.');
    const m = { mode: 'Q', Q: 50, y: 2, b: 10, z: 1.5, n: 0.03, S: 0.001, ...mem('channel') }; if (carry.Q) { m.Q = carry.Q; m.mode = 'Q'; }
    $('pgIn').innerHTML = `${carry.Q ? `<p class="note">Using the design flood peak of ${sig(carry.Q)} m³/s.</p>` : ''}<div class="row">${pick('chM', 'I know the', [['Q', 'Flow'], ['y', 'Water depth']], m.mode)}${field('chQ', 'Flow, m³/s', m.Q)}${field('chY', 'Water depth, m', m.y)}</div>
      <div class="row">${field('chB', 'Bed width, m', m.b)}${field('chZ', 'Side slope (H per 1 V)', m.z)}</div>
      <div class="row">${pick('chR', 'Surface', [['', 'Other'], ...ROUGH.map(([n, t]) => [n, t + ' (' + n + ')'])], m.n)}${field('chN', 'Manning n', m.n)}${field('chS', 'Bed slope, m per m', m.S)}</div><svg class="xs" id="chX" viewBox="0 0 340 130" role="img" aria-label="Channel cross-section"></svg>`;
    carry.Q = null;
    const run = () => {
      const byQ = $('chM').value === 'Q', v = (i) => parseFloat($(i).value); $('chQ').parentNode.hidden = !byQ; $('chY').parentNode.hidden = byQ;
      const p = { b: v('chB'), z: v('chZ'), n: v('chN'), S: v('chS') }, k = byQ ? v('chQ') : v('chY'); $('chX').innerHTML = '';
      if (!(p.b >= 0 && p.z >= 0 && p.b + p.z > 0 && p.n > 0 && p.S > 0 && k > 0)) return fail('Enter positive numbers. Bed width can be 0 for a triangle, or side slope 0 for a rectangle, but not both.');
      mem('channel', { ...p, mode: $('chM').value, Q: v('chQ') || m.Q, y: v('chY') || m.y });
      const c = Calc.channel({ ...p, [byQ ? 'Q' : 'y']: k }), near = Math.abs(c.Fr - 1) < 0.1, kind = near ? 'Near critical' : c.Fr < 1 ? 'Subcritical (slow, deep)' : 'Supercritical (fast, shallow)';
      const top = Math.max(c.y, c.yc) * 1.25, W = p.b + 2 * p.z * top, s = Math.min(300 / W, 100 / top), X = (x) => 170 + x * s, Y = (y) => 118 - y * s, half = (y) => p.b / 2 + p.z * y;
      $('chX').innerHTML = `<path class="water" d="M${X(-half(0))} ${Y(0)}L${X(half(0))} ${Y(0)}L${X(half(c.y))} ${Y(c.y)}L${X(-half(c.y))} ${Y(c.y)}Z"/><path class="bed" d="M${X(-half(top))} ${Y(top)}L${X(-half(0))} ${Y(0)}L${X(half(0))} ${Y(0)}L${X(half(top))} ${Y(top)}"/><path class="crit" d="M${X(-half(c.yc))} ${Y(c.yc)}H${X(half(c.yc))}"/>`;
      $('pgOut').innerHTML = `<p class="fine tight">Drawn to scale. Dashed line: critical depth.</p><h2>${byQ ? 'Normal depth' : 'Flow'}</h2><div class="big">${sig(byQ ? c.y : c.Q)} <small>${byQ ? 'm' : 'm³/s'}</small></div>
        ${near ? '<p class="note warn">Flow is close to critical, so the water surface will be unstable. Change the slope or width in a design.</p>' : ''}${c.V > 2 && p.n >= 0.02 && p.n <= 0.035 ? '<p class="note warn">Velocity is above 2 m/s, which erodes most unlined earth channels.</p>' : ''}
        ${rows([['Mean velocity', num(c.V, 2) + ' m/s'], ['Flow type', kind], ['Froude number', num(c.Fr, 2)], ['Critical depth', num(c.yc, 2) + ' m'], ['Critical slope', num(c.Sc, 5)], ['Specific energy', num(c.E, 2) + ' m'], ['Flow area', num(c.A, 2) + ' m²'], ['Top width', num(c.T, 2) + ' m'], ['Hydraulic radius', num(c.R, 2) + ' m'], ['Bed shear stress', num(c.tau, 1) + ' N/m²']])}
        <p class="fine">Manning equation, uniform flow. Does not include bends, bridges or backwater.</p>`;
    };
    $('chR').onchange = (e) => { if (e.target.value) $('chN').value = e.target.value; }; $('chN').addEventListener('input', () => { $('chR').value = ROUGH.some(r => r[0] === +$('chN').value) ? +$('chN').value : ''; });
    $('pgIn').oninput = run; $('pgIn').onchange = run; run();
  }

  /* ---------- river flow outlook ---------- */
  function flow(el) {
    head(el, 'River flow outlook', 'Simulated flow for the past 30 days and the next 30, compared with past years.');
    const F = 'https://flood-api.open-meteo.com/v1/flood?';
    place('outlet', async (lat, lon, basin, alive) => {
      const la = [], lo = []; for (const a of [0, -.05, .05]) for (const b of [0, -.05, .05]) { la.push((lat + a).toFixed(4)); lo.push((lon + b).toFixed(4)); }
      const got = await get(F + `latitude=${la}&longitude=${lo}&daily=river_discharge&past_days=30&forecast_days=30`); if (!alive()) return;
      const cells = [], seen = new Set();
      got.forEach(c => { const k = c.latitude.toFixed(3) + ',' + c.longitude.toFixed(3), v = c.daily.river_discharge.filter(x => x != null); if (seen.has(k) || !v.length) return; seen.add(k); cells.push({ lat: c.latitude, lon: c.longitude, mean: v.reduce((a, b) => a + b, 0) / v.length }); });
      if (!cells.length) throw Object.assign(new Error('No modelled river here. Try a point on a larger river.'), { own: true });
      cells.sort((a, b) => b.mean - a.mean);
      $('pgOut').innerHTML = `<div class="row">${pick('rvC', 'River cell (largest within about 5 km is first)', cells.map((c, i) => [i, `${sig(c.mean)} m³/s average, at ${c.lat.toFixed(3)}, ${c.lon.toFixed(3)}`]), 0)}</div><div id="rvO"></div>`;
      const show = async () => {
        const c = cells[$('rvC').value], O = $('rvO'), at = `latitude=${c.lat}&longitude=${c.lon}&daily=`, mine = O._k = {}; O.innerHTML = '<p class="note">Fetching flow history</p>';
        const [now, old] = await Promise.all([get(F + at + 'river_discharge,river_discharge_p25,river_discharge_p75&past_days=30&forecast_days=30'), c.old || get(F + at + `river_discharge&start_date=1984-01-01&end_date=${lastYear()}-12-31`)]);
        c.old = old; if (!O.isConnected || O._k !== mine) return;
        const d = now.daily, v = d.river_discharge.map(x => x ?? 0), T = 30, today = v[T], h = old.daily, doy = (s) => (Date.UTC(2001, +s.slice(5, 7) - 1, +s.slice(8)) - Date.UTC(2001, 0, 1)) / 864e5, t0 = doy(d.time[T]);
        const like = []; h.time.forEach((s, i) => { const q = h.river_discharge[i]; if (q == null) return; const g = Math.abs(doy(s) - t0); if (Math.min(g, 365 - g) <= 7) like.push(q); }); like.sort((a, b) => a - b);
        const am = Calc.annualMax(h.time, h.river_discharge), g = am.length >= 15 ? Calc.gumbel(am.map(a => a.max)) : null, rank = like.filter(x => x < today).length / like.length;
        const word = like.length < 100 ? 'No long record to compare with' : rank < .1 ? 'Much lower than usual for the time of year' : rank < .25 ? 'Lower than usual for the time of year' : rank <= .75 ? 'Normal for the time of year' : rank <= .9 ? 'Higher than usual for the time of year' : 'Much higher than usual for the time of year';
        const next = v.slice(T), pk = next.indexOf(Math.max(...next)), over = g ? [20, 5, 2].find(R => next[pk] >= g.at(R)) : null, future = (a) => a.map((x, i) => i < T ? null : x);
        O.innerHTML = `<h2>Flow today</h2><div class="big">${sig(today)} <small>m³/s</small></div><p class="lead">${word}.</p>
          ${over ? `<p class="note warn">Forecast peak is above the ${over}-year flood level in this model. Check the official CWC flood forecast.</p>` : ''}<div id="rvG"></div><p class="fine tight">Line: past 30 days and median forecast. Shaded: middle half of forecast runs.</p>
          ${rows([['Highest in next 30 days', sig(next[pk]) + ' m³/s, ' + day(d.time[T + pk])], ...(like.length ? [['Usual for these dates', sig(like[like.length >> 2]) + ' to ' + sig(like[Math.floor(like.length * .75)]) + ' m³/s']] : []), ...(g ? [2, 5, 20, 50].map(R => [R + '-year flood', num(g.at(R), 0) + ' m³/s']).concat([['Years of history', am.length + ' (' + am[0].year + ' to ' + am[am.length - 1].year + ')']]) : [])])}
          <p class="note warn">Model output, not a gauge reading. Dam releases, canals and pumping can make the real flow very different. Do not use it for safety decisions.</p><p class="fine">Data: GloFAS (Copernicus) via Open-Meteo, about 5 km cells. Flood levels: Gumbel by moments.</p>`;
        chart($('rvG'), { v, band: { lo: future(d.river_discharge_p25), hi: future(d.river_discharge_p75) }, lines: [{ x: T, v: 0, t: 'Today' }], label: i => day(d.time[i]), unit: 'm³/s', ticks: [0, T, v.length - 1].map(i => [i, day(d.time[i])]), aria: 'River flow over 60 days in cubic metres per second' });
      };
      $('rvC').onchange = () => show().catch(() => { if ($('rvO')) $('rvO').innerHTML = '<p class="note warn">The data service did not answer. Try again in a minute.</p>'; });
      await show();
    });
  }
  return { rain, flood, channel, flow, kit: { $, esc, num, sig, mem, rows, field, pick, carry, head, fail, chart, basins, get, lastYear } };
})();
