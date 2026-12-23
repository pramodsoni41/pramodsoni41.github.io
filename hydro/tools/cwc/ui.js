/* Flood comparison screen: CWC subzone method against flood formulae, SCS, rational and empirical peaks. Needs calc.js, pages.js, cwc.js. */
const FloodPage = (() => {
  const { $, esc, num, sig, mem, rows, field, pick, carry, head, fail, chart, basins, get, lastYear } = Pages.kit;
  const TS = [5, 10, 25, 50, 100, 200], NAMES = { '1a': 'Luni', '1b': 'Chambal', '1c': 'Betwa', '1d': 'Sone', '1e': 'Upper Indo-Ganga Plains', '1f': 'Middle Ganga Plains', '1g': 'Lower Ganga Plains', '2a': 'North Brahmaputra', '2b': 'South Brahmaputra', '2c': 'Barak', '3a': 'Mahi and Sabarmati', '3b': 'Lower Narmada and Tapi', '3c': 'Upper Narmada and Tapi', '3d': 'Mahanadi', '3e': 'Upper Godavari', '3f': 'Lower Godavari', '3g': 'Indravati', '3h': 'Krishna and Pennar', '3i': 'Kaveri', '4a': 'Upper East Coast', '4b': 'Lower East Coast', '4c': 'South East Coast', '5a': 'Konkan Coast', '5b': 'Malabar Coast', '6': 'Andaman and Nicobar', '7': 'Western Himalayas' };
  const code = (k) => k.length > 1 ? `${k[0]}(${k[1]})` : k, sheet = (k) => k[0] === '4' ? '4' : k[0] === '5' ? '5' : k;    // which report covers a subzone
  const STAND_IN = { '2c': '2b', '6': '5' };
  /* published coefficient ranges, used only where each formula was developed */
  const DICK = { '1e': [6, 6], '1f': [6, 6], '1gp': [6, 6], '7': [11, 14], '2a': [11, 14], '2b': [11, 14], '4a': [22, 28] }, CENTRAL = ['1b', '1c', '1d', '1gh', '3a', '3b', '3c', '3d', '3e', '3f', '3g'];
  const dick = (z) => DICK[z] || (CENTRAL.includes(z) ? [14, 28] : null), ryv = (z) => z[0] === '4' ? [6.8, 8.5] : z === '3h' || z === '3i' ? [8.5, 10.2] : null;
  let data;
  const load = () => data || (data = Promise.all(['zones', 'subzones', 'rain'].map(f => fetch('tools/cwc/' + f + '.json').then(r => { if (!r.ok) throw 0; return r.json(); }))).then(([Z, S, G]) => ({ Z, S, G })).catch(e => { data = null; throw e; }));

  async function open(el) {
    head(el, 'Flood comparison', 'Peak floods by the Central Water Commission (CWC) subzone method, next to other methods.');
    let D; try { D = await load(); } catch { if ($('pgOut')) fail('Could not load the CWC tables. Check your connection and open this tool again.'); return; }
    if (!el.querySelector('#pgIn')?.isConnected) return;
    const list = basins(), want = Watershed.ask; Watershed.ask = null;
    let at = want ? list.findIndex(b => b.result.areaKm2 === want.result.areaKm2) : list.length ? 0 : -1; if (at < 0 && list.length) at = 0;
    const m = { A: 100, L: 20, Lc: 10, S: 3, ll: '25.3000, 83.0000', CN: 82, C: 0.4, T: 50, ...mem('cwc') };
    const opts = Object.keys(NAMES).flatMap(k => k === '1g' ? [['1gh', '1(g) Lower Ganga Plains, hilly'], ['1gp', '1(g) Lower Ganga Plains, plain']] : [[k, code(k) + ' ' + NAMES[k]]]);
    $('pgIn').innerHTML = `<div class="row">${list.length ? pick('fcB', 'Basin', [['', 'Enter by hand'], ...list.map((b, i) => [i, b.name + ' (' + Watershed.area(b.result.areaKm2) + ')'])], at < 0 ? '' : at) : ''}<label class="f" id="fcLLw">Latitude, longitude<input id="fcLL" autocomplete="off" value="${esc(m.ll)}"></label></div>
      ${list.length ? '' : '<p class="note">Tip: outline a basin with Watershed delineation first and these figures fill in by themselves.</p>'}
      <div class="row">${field('fcA', 'Area, km²', m.A, 'min="0"')}${field('fcL', 'Longest stream, km', m.L, 'min="0"')}${field('fcLc', 'Stream length to centroid, km', m.Lc, 'min="0"')}${field('fcS', 'Stream slope, m per km', m.S, 'min="0"')}</div>
      <div class="row">${pick('fcZ', 'CWC subzone', opts, '1f')}</div><p class="fine tight" id="fcZn"></p>
      <p class="fine head3">24-hour rain at a point, mm</p><div class="row three">${field('fcR25', '25-year', '', 'min="0"')}${field('fcR50', '50-year', '', 'min="0"')}${field('fcR100', '100-year', '', 'min="0"')}</div><p class="fine tight" id="fcRn"></p>
      <details><summary>Loss and runoff settings</summary><div class="row">${field('fcI', 'CWC loss rate, cm per h', '', 'min="0" placeholder="From report"')}${field('fcCN', 'Curve number (SCS)', m.CN, 'min="1" max="100"')}${field('fcC', 'Runoff coefficient (rational)', m.C, 'min="0" max="1"')}</div></details>`;
    let river = null, basin = null;
    const v = (i) => parseFloat($(i).value), put = (i, x, d) => { $(i).value = x > 0 ? +x.toFixed(d) : ''; };
    const where = () => { if (basin) return basin.result.centroid || basin.result.outlet; const p = ($('fcLL').value.match(/-?\d+(\.\d+)?/g) || []).map(Number); return p.length === 2 ? [p[1], p[0]] : null; };
    function locate() {                                                         // subzone and rain from the map
      const c = where(), q = basin?.result, share = q ? CWC.zonesOf(D.S, q.ring) : c && CWC.zoneAt(D.S, ...c) ? [[CWC.zoneAt(D.S, ...c), 1]] : [];
      let z = share[0]?.[0] || (c && CWC.zoneAt(D.S, ...c)); const n = $('fcZn'), st = c && CWC.rainStats(D.G, q?.ring, ...c);
      if (z === '1g') z = (q?.zmean != null ? q.zmean > 150 : v('fcS') > 4) ? '1gh' : '1gp';
      if (z) $('fcZ').value = z;
      n.textContent = !z ? 'This place is outside the CWC subzones, so the subzone and rain must be chosen by hand.' : share[1]?.[1] > .1 ? `Found from the map: the basin crosses subzones, ${share.slice(0, 3).map(s => Math.round(s[1] * 100) + '% in ' + code(s[0])).join(', ')}. Compare the results of both.` : 'Found from the map. Boundaries are approximate, so check it if the site is near an edge.';
      [25, 50, 100].forEach(T => put('fcR' + T, st && 10 * CWC.rain24(st, T), 0));
      $('fcRn').innerHTML = st ? 'Estimated from IMD gridded daily rain, 1951 to 2020. At 18 sites used in the CWC reports, the CWC rain maps gave about 12% more on average (12% less to 39% more). For real designs, type the values from the maps in the report.' : 'No rainfall grid here. Type the 24-hour rain values.';
    }
    function use() {
      const i = $('fcB')?.value ?? ''; basin = i === '' ? null : list[i]; $('fcLLw').hidden = !!basin; river = null;
      if (basin) { const q = basin.result; put('fcA', q.areaKm2, 2); put('fcL', q.streamKm, 2); put('fcLc', q.LcKm, 2); put('fcS', q.Seq, 3); }
      locate(); run();
    }
    function run() {
      const p = { A: v('fcA'), L: v('fcL'), Lc: v('fcLc'), S: v('fcS') }, pickd = $('fcZ').value, zk = D.Z[pickd] ? pickd : D.Z[sheet(pickd)] ? sheet(pickd) : STAND_IN[pickd], z = D.Z[zk], known = { 25: v('fcR25'), 50: v('fcR50'), 100: v('fcR100') };
      if (basin && basin.result.Seq == null && !(p.L > 0 && p.S > 0)) return fail(basin.result.adopted ? 'A MERIT-Hydro boundary has no stream figures. Type the stream length, length to centroid and slope.' : 'This basin was saved before the app measured stream slope. Delineate it again, or type the missing figures.');
      if (![p.A, p.L, p.Lc, p.S].every(x => x > 0)) return fail('Enter the area, both stream lengths and the slope as positive numbers.');
      if (p.Lc > p.L) return fail('The length to the centroid cannot be more than the whole stream length.');
      if (!(known[25] > 0 && known[50] > known[25] && known[100] > known[50])) return fail('Enter the 24-hour rain for 25, 50 and 100 years, each larger than the one before.');
      const CN = v('fcCN'), C = v('fcC'), own = v('fcI'); if (!(CN >= 1 && CN <= 100) || !(C > 0 && C <= 1)) return fail('The curve number must be 1 to 100 and the runoff coefficient between 0 and 1.');
      if (!basin) mem('cwc', { ...mem('cwc'), ...p, ll: $('fcLL').value }); mem('cwc', { ...mem('cwc'), CN, C });
      const R = (T) => CWC.rainFrom(known, T), over = own >= 0 ? { loss: own } : {}, F = Object.fromEntries(TS.map(T => [T, CWC.flood(z, p, R(T) / 10, over)])), u = F[50].u, tc = Math.max(1, u.tpRaw / 0.6);
      const M = [{ n: 'CWC unit hydrograph', main: 1, q: T => F[T].peak }];
      if (z.Q) M.push({ n: 'CWC quick formula', q: T => CWC.formula(z, p, T, R(T) / 10, F[T].D), tag: zk === '1e' ? 'Given for 50 years only.' : 'Given for 25, 50 and 100 years.' });
      M.push({ n: 'SCS curve number', q: T => Calc.flood({ area: p.A, CN, P: R(T) * CWC.areal(z, 24, p.A), D: 24, tc }).peak, tag: `Curve number ${num(CN, 0)}, 24 h storm.` });
      M.push({ n: 'Rational', q: T => CWC.rational(C, R(T) * CWC.ratio(z, tc) * CWC.areal(z, tc, p.A) / tc, p.A), tag: `Runoff coefficient ${C}.` + (p.A > 50 ? ' Meant for basins under 50 km², so treat it as a rough check.' : '') });
      if (river) M.push({ n: 'River model (GloFAS)', q: T => river.g.at(T), tag: `Daily mean flow, ${river.n} years, at ${river.at}.` });
      const same = (n, f, tag) => M.push({ n, fix: 1, q: () => f, tag }), dk = dick(pickd), ry = ryv(pickd);
      if (dk) same('Dickens', dk.map(c => CWC.dickens(c, p.A)), dk[0] === dk[1] ? 'Coefficient 6, north Indian plains.' : `Coefficient ${dk[0]} to ${dk[1]}.`);
      if (ry) same('Ryves', ry.map(c => CWC.ryves(c, p.A)), `Coefficient ${ry[0]} to ${ry[1]}.`);
      if (['5a', '5b', '3e', '3h'].includes(pickd)) same('Inglis', [CWC.inglis(p.A), CWC.inglis(p.A)], 'Made for fan-shaped basins of the Western Ghats.');
      if (['3e', '3f', '3h'].includes(pickd)) same('Nawab Jung Bahadur', [48, 60].map(c => CWC.nawazJung(c, p.A)), 'Coefficient 48 to 60, Deccan rivers.');
      same('Dredge and Burge', [CWC.dredge(p.A, p.L), CWC.dredge(p.A, p.L)], 'From area and length only.');
      const warn = [];
      if (pickd !== zk && STAND_IN[pickd]) warn.push(`CWC has not published a report for subzone ${code(pickd)}. These figures borrow the ${esc(z.name)} relations and are only a rough guide.`);
      if (p.A < 25 || p.A > 5000) warn.push(`The CWC reports are meant for basins of 25 to 5,000 km². ${p.A < 25 ? 'For this small basin, prefer the rational method.' : 'For this size, use flood records from a river gauge.'}`);
      else if (p.A > 1500) warn.push('Above about 1,500 km², CWC advises using judgement and checking against neighbouring basins.');
      if (zk === '7') warn.push('The Western Himalayas relations come from only six catchments and leave out snowmelt. CWC asks users to verify them by other methods.');
      if (Math.abs(F[50].g.off - 1) > .05) warn.push('The unit hydrograph shape does not fit this combination of size and slope well. Check the slope.');
      const cell = (x) => x == null ? '' : Array.isArray(x) ? (Math.abs(x[1] / x[0] - 1) < .005 ? sig(x[0]) : sig(x[0]) + ' to ' + sig(x[1])) : sig(x), T0 = TS.includes(+m.T) ? +m.T : 50;
      $('pgOut').innerHTML = `<div class="row">${pick('fcT', 'Return period', TS.map(T => [T, T + ' years']), T0)}</div><h2 id="fcH"></h2><div class="big" id="fcQ"></div>
        ${warn.map(w => `<p class="note warn">${w}</p>`).join('')}<div id="fcBars" class="cmp"></div>
        <h2>All return periods, m³/s</h2><div class="scroll"><table><thead><tr><th>Method</th>${TS.map(T => `<th>${T} y</th>`).join('')}</tr></thead><tbody>${M.filter(k => !k.fix).map(k => `<tr${k.main ? ' class="main"' : ''}><th>${k.n}</th>${TS.map(T => `<td>${cell(k.q(T))}</td>`).join('')}</tr>`).join('')}${M.filter(k => k.fix).map(k => `<tr><th>${k.n}</th><td colspan="${TS.length}" class="left">${cell(k.q())} (any year)</td></tr>`).join('')}</tbody></table></div>
        <p class="fine tight">CWC reports give rain maps for 25, 50 and 100 years. The 5, 10 and 200-year values extend the same rain curve. Empirical formulae give one figure with no return period.</p>
        <h2 id="fcHy"></h2><div id="fcHg"></div><div id="fcD"></div>
        <div class="row"><button class="btn main" id="fcUse">Check channel depth</button><button class="btn" id="fcCsv">Table CSV</button>${river ? '' : '<button class="btn" id="fcRiv">Add river model</button>'}</div><p id="fcRm" role="status" class="fine tight"></p>
        <p class="fine">Method: CWC Flood Estimation Report for subzone ${esc(code(z.report))}, ${z.year}. This calculation reproduces the 50-year peaks printed in 22 CWC worked examples within 4% when the report's storm duration is used. Rational and SCS use a time of concentration of ${num(tc, 1)} h from the CWC lag. Preliminary estimates only: reservoirs, embankments and dam releases are not included. <a class="link" href="https://cwc.gov.in/en/regional-flood-estimation-report" target="_blank" rel="noopener">CWC reports</a></p>`;
      const view = () => {
        const T = +$('fcT').value, f = F[T], got = M.map(k => ({ ...k, x: k.q(T) })).filter(k => k.x != null), top = Math.max(...got.map(k => Array.isArray(k.x) ? k.x[1] : k.x)), ref = f.peak / top * 100; m.T = T; mem('cwc', { ...mem('cwc'), T });
        $('fcH').textContent = `${T}-year peak, CWC method`; $('fcQ').innerHTML = `${sig(f.peak)} <small>m³/s</small>`; $('fcHy').textContent = `${T}-year flood hydrograph`;
        $('fcBars').innerHTML = got.map(k => { const a = Array.isArray(k.x) ? k.x : [0, k.x], one = Array.isArray(k.x) && k.x[1] / k.x[0] < 1.005, lo = one ? 0 : a[0] / top * 100, w = a[1] / top * 100 - lo; return `<div class="cm${k.main ? ' main' : ''}"><b>${k.n}</b><span>${cell(k.x)}</span><div class="lane"><i style="left:${lo.toFixed(1)}%;width:${Math.max(w, .8).toFixed(1)}%"></i><u style="left:${ref.toFixed(1)}%"></u></div>${k.tag ? `<small>${k.tag}</small>` : ''}</div>`; }).join('') + '<p class="fine tight">Vertical line: CWC unit hydrograph. A bar that starts part way shows a range.</p>';
        const end = Math.min(f.q.length, f.q.findLastIndex(q => q > f.base * 1.02 + .001) + 2), q = f.q.slice(0, end), hr = (i) => num(i * f.dt, 0) + ' h', mid = Math.round((q.length - 1) / 2);
        chart($('fcHg'), { v: q, label: hr, unit: 'm³/s', ticks: [[0, '0 h'], [mid, hr(mid)], [q.length - 1, hr(q.length - 1)]], aria: `${T}-year flood hydrograph, flow in cubic metres per second against hours` });
        $('fcD').innerHTML = rows([['24-hour rain at a point', num(R(T), 0) + ' mm'], ['Storm duration', f.D + ' h'], ['Rain in that time', num(R(T) * f.kr, 0) + ' mm'], ['Average over the basin', num(f.R * 10, 0) + ' mm (' + num(f.ka * 100, 0) + '%)'], ['Loss rate', num(f.loss, 2) + ' cm/h'], ['Runoff depth', num(f.excess * 10, 0) + ' mm'], ['Lag to peak, tp', num(f.u.tp, 1) + ' h'], ['Unit hydrograph peak', num(f.u.Qp, 1) + ' m³/s per cm'], ['Unit hydrograph length', f.u.TB + ' h'], ['Base flow', num(f.base, 1) + ' m³/s'], ['Time to peak', num(f.tPeak, 0) + ' h'], ['Peak per km²', num(f.peak / p.A, 2) + ' m³/s']]);
      };
      $('fcT').onchange = view; view();
      $('fcUse').onclick = () => { carry.Q = +F[+$('fcT').value].peak.toPrecision(4); location.hash = 'channel'; };
      $('fcCsv').onclick = () => Watershed.give('csv', 'text/csv', 'method,' + TS.map(T => T + '_year_m3s').join() + '\n' + M.map(k => k.n + ',' + TS.map(T => { const x = k.q(T); return x == null ? '' : Array.isArray(x) ? (x[0].toFixed(0) === x[1].toFixed(0) ? x[0].toFixed(0) : x.map(y => y.toFixed(0)).join(' to ')) : x.toFixed(1); }).join()).join('\n') + `\n\narea_km2,${p.A}\nstream_km,${p.L}\ncentroid_km,${p.Lc}\nslope_m_per_km,${p.S}\nsubzone,${pickd}\nrain24_mm_25_50_100,${known[25]},${known[50]},${known[100]}\n`, (basin?.name || 'basin') + '_floods');
      if ($('fcRiv')) $('fcRiv').onclick = addRiver;
    }
    async function addRiver() {
      const b = $('fcRiv'), c = basin ? basin.result.outlet : where(), say = (t) => { if ($('fcRm')) $('fcRm').textContent = t; }, mine = basin; if (!c) return say('Enter the outlet latitude and longitude first.');
      b.disabled = true; say('Fetching 40 years of modelled flow');
      try {
        const la = [], lo = []; for (const i of [0, -.05, .05]) for (const j of [0, -.05, .05]) { la.push((c[1] + i).toFixed(4)); lo.push((c[0] + j).toFixed(4)); }
        const F = 'https://flood-api.open-meteo.com/v1/flood?daily=river_discharge&', near = await get(F + `latitude=${la}&longitude=${lo}&past_days=30&forecast_days=1`);
        const best = near.map(k => ({ k, q: k.daily.river_discharge.reduce((a, x) => a + (x || 0), 0) })).sort((a, d) => d.q - a.q)[0]; if (!best?.q) throw Object.assign(new Error('No modelled river at this outlet.'), { own: true });
        const h = (await get(F + `latitude=${best.k.latitude}&longitude=${best.k.longitude}&start_date=1984-01-01&end_date=${lastYear()}-12-31`)).daily, am = Calc.annualMax(h.time, h.river_discharge); if (am.length < 15) throw Object.assign(new Error('Too few years of modelled flow here.'), { own: true });
        if (!b.isConnected || basin !== mine) return;
        river = { g: Calc.gumbel(am.map(a => a.max)), n: am.length, at: best.k.latitude.toFixed(2) + ', ' + best.k.longitude.toFixed(2) }; run();
        say('Added. The model cell is the largest river within about 5 km of the outlet, so ignore it if your stream is a small tributary. Flood peaks are higher than daily means.');
      } catch (e) { if (b.isConnected) { b.disabled = false; say(navigator.onLine === false ? 'You are offline. The river model needs a connection.' : e.own ? e.message : 'The river model service did not answer. Try again in a minute.'); } }
    }
    if ($('fcB')) $('fcB').onchange = use; $('fcLL').onchange = () => { river = null; locate(); run(); };
    ['fcA', 'fcL', 'fcLc', 'fcS', 'fcR25', 'fcR50', 'fcR100', 'fcI', 'fcCN', 'fcC'].forEach(i => { $(i).oninput = run; }); $('fcZ').onchange = run;
    use();
  }
  return { open };
})();
