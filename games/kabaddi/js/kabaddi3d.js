'use strict';
// Kabaddi under the lights: a two-colour mat, packed stands and a breath meter over the raider.
if (Desi3) {
  const { T: X, Kit, col } = G3, d = Arcade.games.kabaddi._d, { W, H, M, BK, BO, RAID } = d; let chant = 0;
  function build() {
    const scene = new X.Scene(), r = U.rng(9); scene.background = col('#3a1420'); scene.fog = new X.Fog('#3a1420', 1500, 3200); scene.environment = G3.studio('#ffe8dc', '#5a2a35', '#ffcf9a'); G3.r.toneMappingExposure = .52;
    G3.lights(scene, { sun: '#fff3e2', power: 3, sky: '#ffeade', ground: '#6e3140', fill: .8, at: [M, 0, H / 2], from: [-240, 700, 260], size: 620, ratio: .8 });
    const mat = new Kit().box(W + 150, 10, H + 190, '#7a2333', M, -8, H / 2, { r: 3 }).box(W + 40, 8, H + 40, '#f7e7cf', M, -4.500, H / 2, { r: 2 }); const n = 60; for (let x = 0; x < W; x += n) for (let y = 0; y < H; y += n) mat.box(n - .8, 2, n - .8, (x < M ? ['#f0875f', '#ee7f56'] : ['#4aa6b8', '#439fb2'])[(x / n + y / n) % 2], x + n / 2, 0, y + n / 2, { r: 0 }); const floor = mat.build(); floor.children.forEach(m => { m.castShadow = false; }); scene.add(floor);
    const L = Desi3.flatLine, line = (x, w, c, o) => L(scene, w, H, x, H / 2, c, o); line(M, 9, '#fff'); for (const s of [-1, 1]) { line(M + s * BK, 6, '#fff'); for (let i = 0; i < 9; i++) L(scene, 5, H / 18, M + s * BO, H / 18 + i * H / 9, '#ffe27a'); } for (const [w, h, x, z] of [[W, 7, M, 3], [W, 7, M, H - 3], [7, H, 3, H / 2], [7, H, W - 3, H / 2]]) L(scene, w, h, x, z);
    const st = new Kit(), seats = []; for (let i = 0; i < 6; i++) { st.box(W + 420, 26, 46, i % 2 ? '#5d2130' : '#6b2838', M, i * 26 - 2, -170 - i * 46, { r: 2 }); for (let x = -190; x < W + 200; x += 32) if (r() < .68) seats.push([x + r() * 8, i * 26 + 11, -172 - i * 46, 0]); } for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const x = s < 0 ? -170 - i * 46 : W + 170 + i * 46; st.box(46, 26, H + 60, i % 2 ? '#5d2130' : '#6b2838', x, i * 26 - 2, H / 2, { r: 2 }); for (let z = -10; z < H + 10; z += 32) if (r() < .68) seats.push([x, i * 26 + 11, z + r() * 8, s < 0 ? Math.PI / 2 : -Math.PI / 2]); }
    st.box(W + 60, 34, 8, '#fff4e4', M, 14, -122, { r: 2 }); const pal = ['#e0322b', '#f3a02c', '#1677c9', '#1c9a72', '#f4d8b8']; for (let i = 0; i < 15; i++) st.box(46, 20, 2, pal[i % 5], 15 + i * 58, 14, -117, { r: 1 });
    for (const x of [-250, W + 250]) { st.cyl(7, 9, 430, '#8b8f98', x, 210, -330, { k: 'm' }).box(120, 60, 12, '#4b4f58', x, 440, -326, { r: 3 }); for (let i = 0; i < 8; i++) st.cyl(11, 11, 6, '#fffbe8', x - 42 + (i % 4) * 28, 426 + (i >> 2) * 28, -318, { rx: Math.PI / 2, k: 'g' }); }
    for (let i = 0; i < 4; i++) Desi3.bunting(st, -220 + i * 320, 240, -420, 100 + i * 320, 240, -420, 16, pal); st.box(W + 60, 3, 16, '#a9713f', M, 14, H + 62, { r: 1 }).box(W * 3, 6, 1900, '#4a1a28', M, -16, H / 2, { r: 0 }); const stands = st.build(); stands.children.forEach(m => { m.castShadow = false; }); scene.add(stands);
    const zone = new X.Mesh(new X.PlaneGeometry(M, H).rotateX(-Math.PI / 2), new X.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0, depthWrite: false })); zone.position.set(0, 1.900, H / 2); scene.add(zone); return { scene, zone, crowd: Desi3.crowd(scene, seats, pal) };
  }
  Desi3.attach('kabaddi', {
    build, dust: '#ffe9d2', bounds: [[-10, 0, -20], [W + 10, 0, -20], [-10, 0, H + 62], [W + 10, 0, H + 62], [0, 60, 0], [W, 60, 0]],
    event(a, k, x, y, p, q) {
      const { F } = a, r = a.pl[p]; if (k === 't') { Sound.play('good'); F.glow(x, 26, y, 46, '#fff2a8', .3); F.chunks(x, 28, y, 9, ['#ffd23f', '#fff'], 70, 2.200); } if (k === 'h') { Sound.play('hit'); F.glow(x, 20, y, 40, '#ffb08a', .25); a.shake(3); } if (k === 'f') { Sound.play('bounce'); F.glow(x, 20, y, 34, '#fff', .25); }
      if (k === 'b') Sound.play('click'); if (k === 'B') { Sound.play('power'); F.glow(x, 20, y, 60, '#ffe27a', .4); } if (k === 'w') { Sound.play('win'); a.team(p); a.W3.crowd.cheer(); F.chunks(x, 40, y, 30, ['#ffd23f', '#e0322b', '#fff', '#1677c9'], 120, 3); } if (k === 'c') { Sound.play('take'); a.team(p); a.W3.crowd.cheer(.8); a.shake(6); F.glow(x, 10, y, 80, '#ffe9d2', .6, { smoke: 1, a: .6, up: 16 }); } if (k === 'a') { Sound.play('win'); a.W3.crowd.cheer(1.4); a.team(p, 2.6); }
    },
    pose: (a, e) => ({ wide: a.g.sub === 'raid' && e.s === 0 && e.id !== a.g.star && e.id % 2 !== a.g.rt, reach: false }), mark: (a, e) => (e.k === 1 && a.g.sub === 'raid' ? '#ffd23f' : null),
    draw(a) { const { g, W3, now, dt, me } = a; W3.zone.visible = g.sub === 'raid' && !a.v.demo; W3.zone.position.x = g.rt ? M / 2 : M + M / 2; W3.zone.material.opacity = .05 + .04 * Math.sin(now / 300); chant -= dt; if (g.sub === 'raid' && chant <= 0) { chant = .26; const f = Math.floor(now / 260) % 3; Sound.tone([170, 200, 150][f], .09, 'triangle', me && me.id === g.star ? .06 : .025); } },
    over(a, c, scr) {
      const { g, pl } = a, r = pl[g.star]; if (!r || g.sub !== 'raid') return; const [x, y] = scr(r.x, 98, r.y), bar = (y, q, col) => { c.fillStyle = 'rgba(30,10,16,.85)'; U.rr(c, x - 34, y, 68, 10, 5); c.fill(); if (q > .02) { c.fillStyle = col; U.rr(c, x - 32, y + 2, Math.max(6, 64 * U.clamp(q, 0, 1)), 6, 3); c.fill(); } }; bar(y - 16, g.rl / RAID, g.rl < 5 ? '#ff6a4d' : '#ffffff'); if (g.pr > .01) bar(y - 30, g.pr, '#ffd23f');
    },
    hud(a) {
      const { g, me, v } = a, r = g.star, t = v.seat % 2, raid = g.sub === 'raid', mine = me && me.id === r, h = d.held(g).length, got = g.pl.filter(e => e.k === 1).length; let role;
      if (!raid) role = r % 2 === t ? (mine ? 'You raid next. Get ready.' : `${a.nm(r)} raids next for your team.`) : `${a.nm(r)} is about to raid your side.`;
      else if (mine) role = h ? 'Caught! Tap fast to break free.' : got && (g.bk || got) ? `${got} touched. Run home!` : g.bk ? 'Touch a defender, or head home.' : 'Cross the white line and touch someone.';
      else if (!me) role = 'You are out. A point for your team brings you back.'; else if (r % 2 === t) role = 'Your raider is in. Hold your half.'; else role = me.s === 3 ? 'Hold on!' : me.k ? 'You were touched. Stop the raider and you stay in!' : 'Dive at the raider when they are close.';
      return { clock: U.mmss(g.tl), role, act: !raid ? '' : mine ? (h ? 'Break free' : 'Touch') : r % 2 === t ? '' : 'Grab', hot: mine && h > 0 };
    },
  });
}
