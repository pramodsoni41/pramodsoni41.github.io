// Shared behaviour for the main pages. Each block runs only if its element exists.
{
  const toggle = document.getElementById('navToggle');
  const links = document.getElementById('navLinks');
  toggle?.addEventListener('click', () => {
    toggle.setAttribute('aria-expanded', links.classList.toggle('open'));
  });
}

// Publications: search and type filter
{
  const box = document.getElementById('pubSearch');
  if (box) {
    const buttons = [...document.querySelectorAll('.pub-tools button')];
    const pubs = [...document.querySelectorAll('.pub')];
    const years = [...document.querySelectorAll('.year')];
    const count = document.getElementById('pubCount');
    let type = '';
    const apply = () => {
      const words = box.value.toLowerCase().split(/\s+/).filter(Boolean);
      let n = 0;
      for (const p of pubs) {
        const text = (p.dataset.year + ' ' + p.textContent).toLowerCase();
        const ok = (!type || p.dataset.type === type) && words.every(w => text.includes(w));
        p.hidden = !ok;
        p.style.display = ok ? '' : 'none';
        n += ok;
      }
      for (const y of years) y.style.display = y.querySelector('.pub:not([hidden])') ? '' : 'none';
      count.textContent = n ? `Showing ${n} of ${pubs.length}` : 'No publications match. Try a shorter search.';
    };
    box.addEventListener('input', apply);
    buttons.forEach(b => b.addEventListener('click', () => {
      type = b.dataset.type;
      buttons.forEach(x => x.setAttribute('aria-pressed', x === b));
      apply();
    }));
  }
}

// Home: picture strip arrows
{
  const strip = document.getElementById('strip');
  document.querySelectorAll('[data-move]').forEach(b => b.addEventListener('click', () => {
    strip.scrollBy({ left: b.dataset.move * (strip.firstElementChild.offsetWidth + 18), behavior: 'smooth' });
  }));
}

// Home: live reading from the disdrometer (same feed as rain_forecast.html).
// The strip stays hidden unless a recent reading arrives.
{
  const rain = document.getElementById('rain');
  if (rain) {
    fetch('https://gist.githubusercontent.com/pramodsoni41/bd457ffef8aa2c2451603f9d47ab4d90/raw/forecast.json?t=' + Date.now())
      .then(r => r.json())
      .then(d => {
        const age = (Date.now() - new Date(d.now + '+05:30')) / 60000;
        if (!(age <= 30) || !d.totals) return;
        document.getElementById('rainNow').textContent =
          d.status === 'raining' || d.status === 'warmup' ? `Raining now, ${d.summary?.current_intensity ?? 0} mm/h` : 'No rain right now';
        document.getElementById('rainSum').textContent =
          `Today ${d.totals.today} mm, this month ${d.totals.month} mm, this year ${d.totals.year} mm`;
        rain.hidden = false;
      })
      .catch(() => {});
  }
}

// Home: potential flow past a circular cylinder, with the portrait as the cylinder.
// Stream function: psi = U y (1 - a^2 / r^2)
{
  const cv = document.getElementById('flow');
  const disc = document.querySelector('.disc');
  if (cv && disc) {
    const g = cv.getContext('2d');
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lines = document.createElement('canvas');
    let W, H, cx, cy, a, parts = [], raf = 0, last = 0;

    const vel = (x, y) => {
      const r2 = x * x + y * y, k = a * a / (r2 * r2);
      return [1 - k * (x * x - y * y), -2 * k * x * y];
    };
    const yOn = (x, c) => {           // height of the streamline psi = c at x (c > 0)
      let lo = Math.max(c, Math.sqrt(Math.max(a * a - x * x, 0))), hi = c + a + 1;
      for (let i = 0; i < 24; i++) {
        const m = (lo + hi) / 2;
        if (m - a * a * m / (x * x + m * m) < c) lo = m; else hi = m;
      }
      return (lo + hi) / 2;
    };
    const setup = () => {
      const box = cv.getBoundingClientRect(), d = disc.getBoundingClientRect();
      const dpr = Math.min(devicePixelRatio || 1, 2);
      W = box.width; H = box.height;
      cx = d.left - box.left + d.width / 2; cy = d.top - box.top + d.height / 2; a = d.width / 2 + 8;
      for (const c of [cv, lines]) { c.width = W * dpr; c.height = H * dpr; c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0); }
      const l = lines.getContext('2d');
      const fade = l.createLinearGradient(0, 0, W, 0);
      fade.addColorStop(0, 'rgba(91,67,53,.04)');
      fade.addColorStop(Math.min(.98, Math.max(.02, (cx - a) / W)), 'rgba(91,67,53,.34)');
      fade.addColorStop(1, 'rgba(91,67,53,.34)');
      l.strokeStyle = fade; l.lineWidth = 1;
      for (let c = 7; c < H + a; c += 17) for (const s of [1, -1]) {
        l.beginPath();
        for (let x = 0; x <= W + 5; x += 5) l.lineTo(x, cy + s * yOn(x - cx, c));
        l.stroke();
      }
      parts = Array.from({ length: Math.round(W * H / 5200) }, () => ({ x: Math.random() * W, y: Math.random() * H }));
      parts = parts.filter(p => Math.hypot(p.x - cx, p.y - cy) > a);
      draw(0);
    };
    const draw = dt => {
      g.clearRect(0, 0, W, H);
      g.drawImage(lines, 0, 0, W, H);
      if (still) return;
      g.lineWidth = 1.6; g.lineCap = 'round';
      for (const p of parts) {
        const [u, v] = vel(p.x - cx, p.y - cy);
        p.x += u * dt * 46; p.y += v * dt * 46;
        if (p.x > W + 20 || Math.hypot(p.x - cx, p.y - cy) < a) { p.x = -10; p.y = Math.random() * H; continue; }
        g.strokeStyle = `rgba(138,74,43,${p.x < cx - a ? .06 + .5 * Math.max(0, p.x / (cx - a) - .45) : .6})`;
        g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - u * 13, p.y - v * 13); g.stroke();
      }
    };
    const tick = t => { draw(Math.min((t - last) / 1000, .05)); last = t; raf = requestAnimationFrame(tick); };
    setup();
    let wait;
    const resized = new ResizeObserver(() => { clearTimeout(wait); wait = setTimeout(setup, 80); });
    resized.observe(cv);
    if (!still) new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      if (e.isIntersecting) { last = performance.now(); raf = requestAnimationFrame(tick); }
    }).observe(cv);
  }
}
