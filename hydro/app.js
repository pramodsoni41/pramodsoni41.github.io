/* Shell: tool list, saved basins, routing. To add a tool: load its script and add an entry to TOOLS. */
{
  const $ = (id) => document.getElementById(id);
  const TOOLS = [
    { id: 'watershed', name: 'Watershed delineation', text: 'Tap a river. Get its basin, streams and shape figures.', ui: () => Watershed,
      icon: '<path d="M22 4C11 7 5 16 8 26c2 8 8 12 14 14 7-2 14-8 15-17C38 13 32 6 22 4Z" fill="#d8402a" fill-opacity=".14" stroke="#d8402a" stroke-width="2.5"/><path d="M22 40V24M22 28 14 17M22 24l8-11" fill="none" stroke="#1673b8" stroke-width="3" stroke-linecap="round"/>' },
    { id: 'pollution', name: 'River pollution nearby', text: 'Planned next.', icon: '<path d="M4 28c6-5 12 5 18 0s12 5 18 0M4 36c6-5 12 5 18 0s12 5 18 0" fill="none" stroke="#1673b8" stroke-width="3" stroke-linecap="round"/><path d="M22 6c5 6 7 9 7 12a7 7 0 0 1-14 0c0-3 2-6 7-12Z" fill="#7b6a2e"/>' }
  ];
  const esc = (s) => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const Store = window.Store = {
    all() { try { return JSON.parse(localStorage.getItem('hydro.saved')) || []; } catch { return []; } },
    put(list) { try { localStorage.setItem('hydro.saved', JSON.stringify(list)); return true; } catch { return false; } }
  };
  $('tools').innerHTML = TOOLS.map(t => `<button class="tool" id="tool-${t.id}" ${t.ui ? '' : 'disabled'}><svg viewBox="0 0 44 44" aria-hidden="true">${t.icon}</svg><div><b>${t.name}</b><span>${t.text}</span></div></button>`).join('');
  TOOLS.forEach(t => t.ui && ($('tool-' + t.id).onclick = () => { location.hash = t.id; }));

  function hero(b, note) {
    const xs = b.ring.map(p => p[0]), ys = b.ring.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const k = Math.cos((y0 + y1) / 2 * Math.PI / 180), s = Math.min(384 / ((x1 - x0) * k), 284 / (y1 - y0));
    const px = (p) => ((p[0] - (x0 + x1) / 2) * k * s + 200).toFixed(1) + ' ' + ((((y0 + y1) / 2) - p[1]) * s + 150).toFixed(1);
    $('heroMap').innerHTML = `<path d="M${b.ring.map(px).join('L')}Z" fill="#fff" fill-opacity=".1" stroke="#ff8a73" stroke-width="2.2" stroke-linejoin="round"/>` +
      b.net.reaches.map(r => `<path d="M${r.line.map(px).join('L')}" fill="none" stroke="#8fd6ee" stroke-linecap="round" stroke-linejoin="round" stroke-width="${0.6 + r.order * 0.8}"/>`).join('');
    $('heroNote').textContent = note;
  }
  async function home() {
    const list = Store.all();
    $('savedHead').hidden = !list.length;
    $('savedList').innerHTML = list.map((b, i) => `<li><button class="open" data-i="${i}">${esc(b.name)}<span>${Watershed.area(b.result.areaKm2)}, ${esc(new Date(b.when).toLocaleDateString())}</span></button><button class="del link" data-i="${i}" aria-label="Delete ${esc(b.name)}">Delete</button></li>`).join('');
    $('savedList').onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return; const i = +b.dataset.i;
      if (b.className === 'open') { Watershed.pending = list[i]; location.hash = 'watershed'; }
      else if (confirm('Delete "' + list[i].name + '"?')) { list.splice(i, 1); Store.put(list); home(); }
    };
    if (list.length) hero(list[0].result, 'Last saved basin: ' + list[0].name);
    else try { const d = await (await fetch('demo.json')).json(); hero(d, d.caption); } catch { $('heroNote').textContent = 'Field tools for hydrology and hydraulics.'; }
  }
  function go() {
    const t = TOOLS.find(t => t.ui && '#' + t.id === location.hash);
    $('home').hidden = !!t; $('stage').hidden = !t;
    if (t) t.ui().open($('stage')); else { Watershed.close(); home(); }
  }
  addEventListener('hashchange', go); go();

  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const ios = /iPhone|iPad/.test(navigator.userAgent), hint = $('installHint');
  if (!standalone && ios) { hint.hidden = false; hint.textContent = 'To install: tap Share in Safari, then Add to Home Screen.'; }
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); hint.hidden = false; hint.innerHTML = '<button class="btn" id="install">Install on this device</button>';
    $('install').onclick = () => { e.prompt(); hint.hidden = true; };
  });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
