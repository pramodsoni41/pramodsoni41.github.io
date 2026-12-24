// The 3D stage: scenery, camera, effects and battles. Stage.play(move) acts a move out; Stage.sync(board) sets the board at once.
{
  const T = THREE, { Actor, SIDES, join, geo } = Cast, V3 = (x, y, z) => new T.Vector3(x, y, z);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, rnd = (a, b) => a + Math.random() * (b - a);
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const ease = { io: k => k < .5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k), out: k => 1 - (1 - k) ** 3, in: k => k * k * k, back: k => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2, line: k => k };
  let R, scene, cam, el, key, W = 1, H = 1, last = 0, speed = 1, slow = 1, skip = 1, shake = 0, busy = false, closeUps = true, brutal = true, skull = null, onPick = () => {}, onSound = () => {};
  const actors = new Map(), tray = [[], []], tweens = [], bits = [], sparks = [], movers = [];
  const xy = s => V3((s & 15) - 3.5, 0, 3.5 - (s >> 4)), face = (a, p) => Math.atan2(p.x - a.x, p.z - a.z);

  // ---- small animation helpers. All of them run on stage time, which slows down on impact and speeds up when a battle is skipped
  const tw = (d, fn, e = 'io') => new Promise(done => { tweens.push({ t: 0, d: Math.max(d, .001), fn, e: ease[e], done }); });
  const wait = d => tw(d, () => {});
  const pose = (a, to, d, e = 'io') => { const from = {}; for (const n in to) from[n] = a.pose[n] === undefined ? (n === 'sx' || n === 'sy' || n === 'fire' ? 1 : n === 'flap' ? .5 : 0) : a.pose[n]; return tw(d, k => { for (const n in to) a.pose[n] = mix(from[n], to[n], k); }, e); };
  const turn = (a, r, d) => { const f = a.root.rotation.y; let dr = (r - f) % (Math.PI * 2); if (dr > Math.PI) dr -= Math.PI * 2; if (dr < -Math.PI) dr += Math.PI * 2; return tw(d, k => { a.root.rotation.y = f + dr * k; }); };
  async function go(a, to, pace = 3.4, step = true) {
    const f = a.root.position.clone(), d = f.distanceTo(to); if (d < .01) return;
    const time = clamp(d / pace, .22, 1.25), hops = Math.max(1, Math.round(d * 1.5)), fly = a.fly; let n = 0; a.walk = fly ? 0 : 1; if (fly) a.pose.flap = 1.4;
    await tw(time, k => { a.root.position.lerpVectors(f, to, k); a.root.position.y = mix(f.y, to.y, k) + (fly ? Math.sin(Math.PI * k) * .32 : Math.abs(Math.sin(Math.PI * k * hops)) * (a.heavy ? .05 : .11)); if (step && Math.floor(k * hops) > n) { n++; onSound(a.heavy ? 'stomp' : fly ? 'flutter' : 'step'); if (a.heavy) shake = Math.max(shake, .05); } });
    a.walk = 0; a.pose.flap = .5; a.root.position.copy(to);
  }
  async function leap(a, to, high = 1.5, d = .62) {
    const f = a.root.position.clone(); await pose(a, { sy: .72, sx: 1.16 }, .13); onSound('whoosh'); pose(a, { sy: 1.14, sx: .93 }, .12);
    await tw(d, k => { a.root.position.lerpVectors(f, to, k); a.root.position.y = Math.sin(Math.PI * k) * high; a.pose.lean = Math.sin(Math.PI * 2 * k) * -.3; }, 'line');
    onSound('step'); puff(to, 7, '#fff0d8', .8); await pose(a, { sy: .78, sx: 1.13, lean: 0 }, .07); pose(a, { sy: 1, sx: 1 }, .22, 'back');
  }

  // ---- particles: one small pool drawn as instances
  const POOL = 420, pool = [], dummy = new T.Object3D(); let inst, cur = 0;
  function spark(p, v, col, life, size, grav = 3, drag = .5) { const s = pool[cur = (cur + 1) % POOL]; s.p.copy(p); s.v.copy(v); s.life = s.max = life; s.size = size; s.g = grav; s.drag = drag; inst.setColorAt(cur, s.c.set(col)); inst.instanceColor.needsUpdate = true; }
  function burst(p, n, cols, pow = 3, size = .06, grav = 5) { for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), u = rnd(-.2, 1); spark(p, V3(Math.cos(a) * rnd(.3, 1), u, Math.sin(a) * rnd(.3, 1)).multiplyScalar(pow), cols[i % cols.length], rnd(.4, 1), size * rnd(.6, 1.4), grav); } }
  function puff(p, n, col, pow = 1) { for (let i = 0; i < n; i++) { const a = i / n * 6.28 + rnd(-.2, .2); spark(V3(p.x + Math.cos(a) * .15, .06, p.z + Math.sin(a) * .15), V3(Math.cos(a) * pow, rnd(.1, .5), Math.sin(a) * pow), col, rnd(.35, .7), rnd(.06, .12), -.2, 2.4); } }
  const rings = [];
  function ring(p, col, size = 1.6) { const m = new T.Mesh(new T.RingGeometry(.8, 1, 40), new T.MeshBasicMaterial({ color: col, transparent: true, side: T.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(p.x, .05, p.z); m.userData.temp = 1; scene.add(m); tw(.55, k => { m.scale.setScalar(.1 + size * k); m.material.opacity = 1 - k; }, 'out').then(() => { scene.remove(m); m.geometry.dispose(); m.material.dispose(); }); }

  // Jagged cracks left in the board where something landed hard. Only the last few stay
  const cracks = [];
  function crack(p, size = 1) {
    if (Math.abs(p.x) > 4 || Math.abs(p.z) > 4 || p.y > .8) return; const pos = [], n = 8, off = rnd(0, 6);
    for (let i = 0; i < n; i++) { let a = off + i / n * 6.283 + rnd(-.25, .25), x = 0, z = 0, w = .05; for (let k = 0; k < 4; k++) { const l = rnd(.13, .27), nx = x + Math.cos(a) * l, nz = z + Math.sin(a) * l, w2 = w * .6, sx = -Math.sin(a), sz = Math.cos(a); pos.push(x + sx * w, 0, z + sz * w, nx + sx * w2, 0, nz + sz * w2, nx - sx * w2, 0, nz - sz * w2, x + sx * w, 0, z + sz * w, nx - sx * w2, 0, nz - sz * w2, x - sx * w, 0, z - sz * w); x = nx; z = nz; w = w2; a += rnd(-.7, .7); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: '#1d1118', transparent: true, opacity: .62, depthWrite: false, side: T.DoubleSide })); m.position.set(p.x, .008, p.z); m.renderOrder = 1; scene.add(m); cracks.push(m); tw(.1, k => m.scale.setScalar(size * (.3 + .7 * k)), 'out'); while (cracks.length > 7) mend(cracks.shift());
  }
  const mend = m => { scene.remove(m); m.geometry.dispose(); m.material.dispose(); };

  // ---- impact: freeze for a beat, flash white, shake, sparks
  async function impact(v, at, pow = 1, cols) {
    if (brutal) { pow *= 1.3; if (pow > 1.4) crack(v.root.position, .55 + pow * .28); }
    slow = .04; setTimeout(() => { slow = brutal ? .22 : .35; setTimeout(() => { slow = 1; }, (brutal ? 260 : 170) / skip); }, (brutal ? 130 : 95) / skip);
    shake = Math.max(shake, .16 * pow); onSound('hit', pow); burst(at, Math.round(26 * pow), cols || ['#ffffff', '#ffe08a', SIDES[v.side].sec], 3.6 * pow, .06); ring(V3(v.root.position.x, 0, v.root.position.z), '#fff3c4', 1.1 * pow);
    const m = v.skin('own'); m.emissive.set('#ffffff'); tw(.22, k => { m.emissiveIntensity = (1 - k) * .95; }, 'line').then(() => m.emissive.set('#000000'));
  }
  // Break into the very shapes it was built from; they bounce, settle, then shrink away
  function smash(v, dir, pow = 1, up = 1) {
    onSound(Cast.now.breaks); const c = v.root.position, S = SIDES[v.side], keep = brutal ? (v.part.head ? 'head' : 'body') : null; skull = null;
    if (keep) { // brutal: the head survives in one piece, for the finishing move
      v.root.updateMatrixWorld(true); const m = new T.Mesh(v.kit.parts[keep], v.mat || Cast.solid); v.part[keep].matrixWorld.decompose(m.position, m.quaternion, m.scale); m.scale.setScalar(1); m.castShadow = true; m.userData.r = .06; m.position.y = Math.max(.1, m.position.y); scene.add(m); skull = { m, v: V3(dir.x * .55, 3.1, dir.z * .55), w: V3(rnd(-6, 6), rnd(-6, 6), rnd(-6, 6)), t: 0, life: 9 }; bits.push(skull);
    }
    for (const m of v.shatter(keep)) {
      scene.add(m); const out = V3(m.position.x - c.x, 0, m.position.z - c.z).multiplyScalar(4.5);
      bits.push({ m, v: V3(dir.x * rnd(.6, 2.2) * pow + out.x + rnd(-.7, .7), rnd(1, 3.4) * up + m.position.y, dir.z * rnd(.6, 2.2) * pow + out.z + rnd(-.7, .7)), w: V3(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)), t: 0, life: brutal ? rnd(2.4, 3.6) : rnd(1.5, 2.3) });
    }
    burst(V3(c.x, c.y + .4, c.z), 34, [S.main, S.sec, S.trim, '#ffffff'], 3.2, .07); puff(V3(c.x, 0, c.z), 16, '#fff0d8', 1.9); scene.remove(v.root);
  }

  // ---- each character's own way of fighting. a: attacker, v: defender, d: unit direction of the blow, p: defender's place
  const near = (p, d, r) => p.clone().addScaledVector(d, -r);
  const GARDEN = {
    async 1(a, v, d, p) { // Sproutling: jumps and brings the mallet down, squashing its target flat
      await go(a, near(p, d, .72)); await pose(a, { armX: -2.5, lean: -.28, nod: -.15 }, .3, 'out'); pose(v, { lean: -.2, armLX: -2.2, armX: -2.2, sy: .93 }, .16); await wait(.12);
      const f = a.root.position.clone(), top = near(p, d, .5); onSound('whoosh'); await tw(.26, k => { a.root.position.lerpVectors(f, top, k); a.root.position.y = Math.sin(Math.PI * Math.min(k, .8) / 1.3) * .75; }, 'out');
      const g = a.root.position.clone(); await Promise.all([pose(a, { armX: .75, lean: .42 }, .11, 'in'), tw(.11, k => { a.root.position.y = g.y * (1 - k * .8); }, 'in')]);
      impact(v, V3(p.x, .75, p.z), 1); await pose(v, { sy: .2, sx: 1.55 }, .09, 'out'); tw(.12, k => { a.root.position.y = g.y * .2 * (1 - k); });
      await pose(v, { sy: .42, sx: 1.25 }, .13); await pose(v, { sy: .26, sx: 1.45 }, .12); await wait(.12); smash(v, d, .7, 1.25); await pose(a, { armX: 0, lean: 0, nod: 0 }, .25);
    },
    async 2(a, v, d, p) { // Bramble hare: vaults in and drives the lance home, sending its target spinning
      const spot = near(p, d, 1.12); a.root.rotation.y = Math.atan2(d.x, d.z); await leap(a, spot, 1.7, .66); await pose(a, { lean: -.22, armX: -.12, twist: -.5, sy: .86, sx: 1.07 }, .24, 'out'); pose(v, { lean: -.22, armLX: -1.8, armX: -1.8 }, .14); await wait(.14);
      const f = a.root.position.clone(), to = near(p, d, .74); onSound('whoosh'); pose(a, { lean: .38, twist: .3, sy: 1.05, sx: 1 }, .1, 'in'); await tw(.1, k => a.root.position.lerpVectors(f, to, k), 'in');
      impact(v, near(p, d, .2).setY(.5), 1.1); const s = v.root.position.clone();
      await tw(.62, k => { v.root.position.set(s.x + d.x * 1.15 * k, Math.sin(Math.PI * k) * 1.25, s.z + d.z * 1.15 * k); v.rig.rotation.x = -k * 9.2 * Math.cos(v.root.rotation.y - Math.atan2(-d.x, -d.z)); v.pose.armLX = -2.6; v.pose.armX = -2.6; }, 'line');
      shake = .14; smash(v, d, 1.1, .9); await pose(a, { lean: 0, twist: 0, armX: 0 }, .28);
    },
    async 3(a, v, d, p) { // Wax sage: gathers its own flame and hurls it. The target is left sooty, wobbles, and crumbles
      const far = a.root.position.distanceTo(p); if (far > 2.5) await go(a, near(p, d, 2.1)); await pose(a, { armX: -2.2, lean: -.18, fire: 2.5 }, .4, 'out'); onSound('charge');
      const c = SIDES[a.side].glow, st = a.root.position.clone().setY(1.35), ball = new T.Mesh(geo.S, new T.MeshBasicMaterial({ color: '#ffd36b' })), halo = new T.Mesh(geo.S, new T.MeshBasicMaterial({ color: c, transparent: true, opacity: .4, depthWrite: false })); ball.add(halo); halo.scale.setScalar(1.7); ball.position.copy(st); ball.userData.temp = 1; scene.add(ball);
      await tw(.42, k => { ball.scale.setScalar(.02 + k * .15); if (Math.random() < .6) { const o = V3(rnd(-.6, .6), rnd(-.3, .6), rnd(-.6, .6)); spark(st.clone().add(o), o.multiplyScalar(-2.6), c, .35, .05, 0); } }); pose(v, { lean: -.18, armLX: -2, armX: -2, sy: .92 }, .15);
      onSound('fire'); pose(a, { armX: .5, lean: .35, fire: .25 }, .14, 'in'); const end = V3(p.x, .5, p.z); await tw(clamp(st.distanceTo(end) * .15, .2, .4), k => { ball.position.lerpVectors(st, end, k); ball.position.y += Math.sin(Math.PI * k) * .3; spark(ball.position, V3(rnd(-.4, .4), rnd(0, .6), rnd(-.4, .4)), Math.random() < .5 ? c : '#ff8a3c', .5, .09, -1); }, 'in');
      scene.remove(ball); ball.material.dispose(); halo.material.dispose(); impact(v, end, 1.35, ['#ffd36b', '#ff8a3c', c]); const s = v.root.position.clone(); v.skin('own').color.set('#3a2c30');
      await tw(.2, k => { v.root.position.set(s.x + d.x * .24 * k, Math.sin(Math.PI * k) * .25, s.z + d.z * .24 * k); }, 'out'); pose(a, { armX: 0, lean: 0, fire: 1 }, .5);
      const h = v.root.position.clone(); onSound('cough'); await tw(.6, k => { v.root.position.x = h.x + Math.sin(k * 60) * .022; v.pose.tilt = Math.sin(k * 14) * .16; if (Math.random() < .35) spark(V3(h.x, .95, h.z), V3(rnd(-.2, .2), .8, rnd(-.2, .2)), '#6d5d63', .8, .1, -.5, 1); }, 'line'); smash(v, d, .35, .5);
    },
    async 4(a, v, d, p) { // Kettle golem: boils over, charges like a barrel, and knocks its target clean off the island
      const st = a.root.position.clone(); onSound('kettle'); await tw(.62, k => { a.pose.sx = 1 + k * .14; a.pose.sy = 1 - k * .1; a.pose.lid = Math.abs(Math.sin(k * 26)) * .13 * k; a.root.position.x = st.x + Math.sin(k * 70) * .015; if (Math.random() < .5) spark(V3(st.x, .85, st.z), V3(rnd(-.5, .5), 1.5, rnd(-.5, .5)), '#ffffff', .6, .11, -1, 1); }, 'line'); a.pose.lid = 0; a.root.position.copy(st);
      pose(v, { lean: -.26, armLX: -2.3, armX: -2.3 }, .3); pose(a, { lean: .3, sx: 1.05, sy: 1 }, .15); await go(a, near(p, d, .62), 5.4); impact(v, near(p, d, .25).setY(.45), 1.6);
      pose(a, { lean: -.12 }, .12).then(() => pose(a, { lean: 0, sx: 1, sy: 1 }, .3)); const s = v.root.position.clone(), side = V3(-d.z, 0, d.x); onSound('fly');
      await tw(.95, k => { v.root.position.set(s.x + d.x * 7.5 * k + side.x * k, s.y + 7 * k - 1.6 * k * k, s.z + d.z * 7.5 * k + side.z * k); v.rig.rotation.x = k * 17; v.rig.rotation.z = k * 6; v.root.scale.setScalar(1 - k * .85); if (Math.random() < .6) spark(v.root.position.clone(), V3(0, 0, 0), '#ffffff', .5, .08, 0); }, 'line');
      const q = v.root.position; scene.remove(v.root); onSound('ting'); burst(q, 14, ['#ffffff', '#ffe9a8'], 1.6, .12, 0);
    },
    async 5(a, v, d, p) { // Moth empress: lifts her target in a spiral of stars, then slams it down
      if (a.root.position.distanceTo(p) > 2.3) await go(a, near(p, d, 1.7), 4); const st = a.root.position.clone(), c = SIDES[a.side].glow; onSound('charge'); pose(a, { armX: -2.3, lean: -.12, flap: 1.6 }, .35, 'out'); tw(.4, k => { a.root.position.y = st.y + .45 * k; });
      await wait(.2); const s = v.root.position.clone(); await tw(1, k => { v.root.position.y = 1.55 * ease.io(k); v.rig.rotation.y = k * k * 16; v.pose.armLX = v.pose.armX = -2.6 * Math.min(1, k * 3); v.pose.tilt = Math.sin(k * 20) * .2; for (let i = 0; i < 2; i++) { const g = k * 22 + i * Math.PI; spark(V3(s.x + Math.cos(g) * .55, .1 + v.root.position.y * rnd(.3, 1.3), s.z + Math.sin(g) * .55), V3(0, .5, 0), i ? c : '#fff6cf', .6, .07, 0); } }, 'line');
      await wait(.12); onSound('whoosh'); pose(a, { armX: .7, lean: .3 }, .12, 'in'); await tw(.15, k => { v.root.position.y = 1.55 * (1 - k); }, 'in'); impact(v, V3(p.x, .3, p.z), 1.7, ['#ffffff', c, '#fff6cf']); ring(p, c, 2.4); await pose(v, { sy: .3, sx: 1.4 }, .06); smash(v, d, .4, 1.6);
      tw(.45, k => { a.root.position.y = st.y + .45 * (1 - k); }); await pose(a, { armX: 0, lean: 0, flap: .5 }, .45);
    },
    async 6(a, v, d, p) { // Toad regent: one swat to the left, one to the right, then a tap to finish
      await go(a, near(p, d, .78), 2.8); pose(v, { lean: -.15 }, .2);
      for (const s of [1, -1]) { await pose(a, { armX: -1.5, armZ: -s * .9, twist: s * .75, lean: -.1 }, .24, 'out'); onSound('whoosh'); await pose(a, { armX: -1.25, armZ: s * .7, twist: -s * .7, lean: .22 }, .11, 'in'); impact(v, V3(p.x, .6, p.z), .8); await pose(v, { tilt: s * .5, look: s * 1.1, armX: -1.4, armLX: -1.4 }, .12, 'out'); }
      await wait(.12); await tw(.5, k => { v.pose.tilt = Math.sin(k * 16) * .3; }, 'line'); await pose(a, { armX: -.6, armZ: 0, twist: 0, lean: 0 }, .22); await pose(a, { armX: -1.3, lean: .2 }, .12); onSound('ting'); const side = v.rig.rotation; await tw(.36, k => { side.x = -k * 1.5; }, 'in'); shake = .16; smash(v, d, .7, .8); await pose(a, { armX: 0, lean: 0 }, .25);
    }
  };

  Cast.themes.garden.fight = GARDEN;
  // A light blow: sparks and a flash, without the slow motion of a full impact
  function tap(v, at, cols, sound = 'slap') { onSound(sound); burst(at, 9, cols || ['#ffffff', '#ffe08a', SIDES[v.side].sec], 2.6, .05); shake = Math.max(shake, .05); const m = v.skin('own'); m.emissive.set('#ffffff'); tw(.1, k => { m.emissiveIntensity = (1 - k) * .8; }, 'line').then(() => m.emissive.set('#000000')); }
  // Short-lived props: beams, ice, sweets. Anything still about when the board is reset is cleared with it
  const glow = (col, opacity = 1, more) => new T.MeshBasicMaterial({ color: col, transparent: opacity < 1, opacity, depthWrite: opacity >= 1, side: T.DoubleSide, ...more });
  function prop(g, m, x = 0, y = 0, z = 0) { const o = new T.Mesh(g.isBufferGeometry ? g : geo[g], m); o.userData.temp = 1; o.position.set(x, y, z); scene.add(o); return o; }
  const drop = o => { scene.remove(o); if (o.material.dispose && o.material !== Cast.solid) o.material.dispose(); };
  const up = V3(0, 1, 0);
  function bolt(col) { const ms = Array.from({ length: 7 }, () => prop('C', glow(col))); return { set(a, b) { let f = a.clone(); ms.forEach((m, i) => { const t = a.clone().lerp(b, (i + 1) / 7); if (i < 6) t.add(V3(rnd(-.16, .16), rnd(-.16, .16), rnd(-.16, .16))); const d = t.clone().sub(f); m.position.copy(f).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(up, d.clone().normalize()); m.scale.set(.022, d.length() * 1.05, .022); f = t; }); }, end() { ms.forEach(drop); } }; }
  const X = { T, V3, geo, SIDES, tw, wait, pose, turn, go, leap, spark, burst, puff, ring, impact, tap, smash, near, crack, join, solid: Cast.solid, prop, drop, glow, bolt, ease, mix, rnd, clamp, sound: n => onSound(n), shake: v => { shake = Math.max(shake, v); }, look: (y, d = 1) => { if (film) { want.at.y = y; want.d *= d; } }, remove: a => scene.remove(a.root) };

  // ---- brutal finishing moves on the head that is left rolling about: a stomp, a double stomp, or a punt off the island
  let turnOf = 0;
  async function finisher(a, d) {
    const h = skull; skull = null; if (!h) return; await wait(.5); const q = h.m.position; if (Math.abs(q.x) > 4.3 || Math.abs(q.z) > 4.3 || q.distanceTo(a.root.position) > 3 || !bits.includes(h)) { h.life = h.t + .3; return; }
    const kill = () => { h.life = 0; h.t = 9; h.m.visible = false; }, flat = V3(q.x, 0, q.z), S = SIDES[1 - a.side]; h.v.set(0, 0, 0); h.w.set(0, 0, 0);
    const crush = pow => { onSound('crush'); slow = .05; setTimeout(() => { slow = .3; setTimeout(() => { slow = 1; }, 200 / skip); }, 110 / skip); shake = Math.max(shake, .2 * pow); crack(flat, .8 * pow); burst(V3(flat.x, .15, flat.z), 34, [S.main, S.sec, S.trim, '#ffffff'], 3.8, .07); ring(flat, '#fff3c4', 1.7); puff(flat, 14, '#fff0d8', 2); };
    const kind = a.type === 5 ? 2 : turnOf++ % 3;
    if (kind < 2) { await turn(a, face(a.root.position, flat), .15); if (kind) { await leap(a, flat, 1, .36); shake = .12; onSound('hit', .8); burst(V3(flat.x, .2, flat.z), 14, [S.main, S.sec], 2.4, .06); h.m.scale.y = .5; h.m.position.y = .03; await wait(.12); } await leap(a, flat, kind ? 2.1 : 1.7, .5); kill(); crush(1.1); await wait(.35); }
    else { const dir = flat.clone().sub(a.root.position).setY(0); if (dir.length() < .2) dir.copy(d); dir.normalize(); const spot = flat.clone().addScaledVector(dir, -.5); await turn(a, Math.atan2(dir.x, dir.z), .15); if (a.root.position.distanceTo(spot) > .12) await go(a, spot, 4); await pose(a, { lean: -.4, twist: -.4, sy: .92 }, .24, 'out'); onSound('whoosh'); await pose(a, { lean: .4, twist: .35, sy: 1.05 }, .08, 'in'); onSound('hit', 1.3); shake = .16; burst(flat.clone().setY(.2), 18, ['#ffffff', S.sec], 3, .06); const s = h.m.position.clone(); h.life = 99; pose(a, { lean: 0, twist: 0, sy: 1 }, .35); onSound('fly'); await tw(.7, k => { h.m.position.set(s.x + dir.x * 9 * k, s.y + 6.5 * k - 1.5 * k * k, s.z + dir.z * 9 * k); h.m.rotation.x = k * 30; h.m.scale.setScalar(1 - k * .7); h.v.set(0, 0, 0); spark(h.m.position, V3(0, 0, 0), '#ffffff', .4, .08, 0); }, 'line'); const e = h.m.position.clone(); kill(); onSound('ting'); burst(e, 12, ['#ffffff', '#ffe9a8'], 1.5, .1, 0); }
  }

  // ---- captured pieces wait beside the board, patched up and a little dizzy
  let plaster;
  function shelve(q, quick) {
    const list = tray[1 - (q >> 3)], i = list.length, side = q >> 3 ? 1 : -1, a = new Actor(q); a.calm = .5; a.root.scale.setScalar(.56);
    const row = i % 8, col = i >> 3; a.root.position.set(side * (4.95 + col * .55), .02, side * (3.3 - row * .62)); a.root.rotation.y = -side * Math.PI / 2; a.pose.tilt = i % 2 ? .13 : -.13;
    plaster = plaster || join([['', 'B', '#ffffff', 0, 0, 0, .15, .045, .02, 0, 0, .6], ['', 'B', '#ffffff', 0, 0, .004, .15, .045, .02, 0, 0, -.6]]); const m = new T.Mesh(plaster, Cast.solid), on = a.part.head && a.type !== 4 ? 'head' : 'body', P = a.kit.parts[on].attributes.position, bb = a.kit.parts[on].boundingBox, h = mix(bb.min.y, bb.max.y, on === 'head' ? .5 : .62); let z = 0; for (let i = 0; i < P.count; i++) if (Math.abs(P.getX(i) - .09) < .06 && Math.abs(P.getY(i) - h) < .07) z = Math.max(z, P.getZ(i)); m.position.set(.09, h, z + .01); a.part[on].add(m);
    scene.add(a.root); list.push(a); if (!quick) { puff(a.root.position, 8, '#ffffff', .7); tw(.4, k => a.root.scale.setScalar(.56 * Math.max(.01, k)), 'back'); }
  }

  // ---- camera: orbits the board; for a capture it swoops in beside the fight
  const eye = { az: 0, el: .86, d: 13.4, at: V3(0, -.1, 0) }, want = { az: 0, el: .86, d: 13.4, at: V3(0, -.1, 0) }, goal = { az: 0, el: .86, zoom: 1 }; let film = false, flipped = false;
  let inset = 0; const fit = () => { return goal.zoom * Math.max(13.9, 12.2 / Math.min((W - inset) / H, 1.06) + 1.9); };
  function settle() { want.az = goal.az; want.el = goal.el; want.d = fit(); want.at.set(0, W / H < .8 ? -.2 : -.25, 0); }
  function shoot(p, a, d) { // choose the side of the fight nearer the player's own viewpoint
    let az = Math.atan2(-d.z, d.x); const diff = x => Math.abs(Math.atan2(Math.sin(x - goal.az), Math.cos(x - goal.az))); if (diff(az + Math.PI) < diff(az)) az += Math.PI; az += Math.sin(goal.az - az) * .35;
    const mid = p.clone().addScaledVector(d, -.55); want.az = eye.az + Math.atan2(Math.sin(az - eye.az), Math.cos(az - eye.az)); want.el = .43; want.d = (W / H < .8 ? 5.6 : 4.5); want.at.set(mid.x, .55, mid.z); film = true;
  }
  function clearView(a, v) { const c = V3(want.at.x + Math.sin(want.az) * Math.cos(want.el) * want.d, 0, want.at.z + Math.cos(want.az) * Math.cos(want.el) * want.d), m = V3(want.at.x, 0, want.at.z), l = c.clone().sub(m), n = l.length(); l.normalize(); for (const o of actors.values()) if (o !== a && o !== v) { const r = o.root.position.clone().sub(m); const k = r.dot(l); if (k > .25 && k < n + 1 && r.addScaledVector(l, -k).length() < 1.35) o.skin('faint'); } }
  function endFilm() { film = false; for (const o of actors.values()) o.skin(); settle(); want.az = eye.az + Math.atan2(Math.sin(goal.az - eye.az), Math.cos(goal.az - eye.az)); eye.az = want.az - (want.az - eye.az); }

  // ---- acting out a move
  async function play(m) {
    busy = true; const a = actors.get(m.f), to = xy(m.t), from = xy(m.f); mark('last', [m.f, m.t]); actors.delete(m.f);
    const vs = m.fl === 2 ? m.t + (m.p >> 3 ? 16 : -16) : m.t, v = m.c ? actors.get(vs) : null;
    if (!a) { busy = false; return; }
    if (v) {
      actors.delete(vs); const p = xy(vs), d = p.clone().sub(from).normalize(), quick = still.matches; v.skin('own'); a.calm = .3;
      if (closeUps && !quick) { shoot(p, from, d); clearView(a, v); }
      onSound('duel'); await Promise.all([turn(a, Math.atan2(d.x, d.z), .3), turn(v, Math.atan2(-d.x, -d.z), .38), wait(closeUps && !quick ? .55 : .3)]);
      if (quick) { await go(a, near(p, d, .7)); impact(v, V3(p.x, .5, p.z), .5); smash(v, d, .5, .5); } else { await Cast.now.fight[a.type](a, v, d, p, X); a.rig.rotation.set(0, 0, 0); a.rig.position.set(0, 0, 0); a.root.scale.setScalar(1); a.root.visible = a.part.stand.visible = true; if (brutal) { a.pose = {}; await finisher(a, d); } }
      await wait(.28); await go(a, to); shelve(m.c); a.calm = 1;
      if (!quick && !m.pr) { onSound('cheer'); const y = a.root.position.y; await tw(.42, k => { a.root.position.y = y + Math.sin(Math.PI * k) * .3; a.pose.armX = a.pose.armLX = -2.6 * Math.sin(Math.PI * k); }); a.root.position.y = 0; }
      if (film) endFilm();
    } else if (a.type === 2) { await turn(a, face(from, to), .16); await leap(a, to, 1.25, .5); }
    else { await turn(a, face(from, to), .16); if (m.fl === 4) { const r = (m.p >> 3) * 112, k = m.t > m.f, rf = r + (k ? 7 : 0), rt = r + (k ? 5 : 3), rook = actors.get(rf); actors.delete(rf); actors.set(rt, rook); await Promise.all([go(a, to, 2.6), wait(.35).then(() => leap(rook, xy(rt), 1.5, .6))]); } else await go(a, to, 4.2); }
    a.pose = {}; a.rig.rotation.set(0, 0, 0); let b = a;
    if (m.pr) { onSound('charge'); await tw(.5, k => { a.root.rotation.y += .25; a.pose.sy = 1 + k * .4; a.pose.sx = 1 - k * .6; const g = k * 20; spark(V3(to.x + Math.cos(g) * .4, k * 1.3, to.z + Math.sin(g) * .4), V3(0, .4, 0), '#fff1b0', .6, .08, 0); }); scene.remove(a.root); b = new Actor(m.pr + (m.p & 8)); b.root.position.copy(to); scene.add(b.root); onSound('ting'); ring(to, '#fff1b0', 1.8); burst(V3(to.x, .7, to.z), 40, ['#fff1b0', '#ffffff', SIDES[b.side].sec], 3, .07); await tw(.45, k => b.root.scale.setScalar(.2 + .8 * k), 'back'); }
    actors.set(m.t, b); turn(b, b.home, .25); busy = false;
  }
  function sync(board) { // no animation: used for joining, undoing and new games
    for (const a of actors.values()) scene.remove(a.root); actors.clear(); for (const l of tray) { l.forEach(a => scene.remove(a.root)); l.length = 0; } for (const b of bits) scene.remove(b.m); bits.length = 0; skull = null; cracks.forEach(mend); cracks.length = 0; tweens.length = 0; busy = false; slow = 1; film = false; settle(); mark('last', []);
    const left = Array(16).fill(0); board.forEach((q, s) => { if (!q || s & 136) return; left[q]++; const a = new Actor(q); a.root.position.copy(xy(s)); scene.add(a.root); actors.set(s, a); });
    for (const c of [0, 8]) { const full = [0, 8, 2, 2, 2, 1]; let extra = 0; for (let y = 2; y < 6; y++) extra += Math.max(0, left[c + y] - full[y]); for (let y = 1; y < 6; y++) for (let n = left[c + y] + (y === 1 ? extra : 0); n < full[y]; n++) shelve(c + y, true); }
  }
  async function finale(win) { // the beaten regent swoons and the winners dance
    const all = [...actors.values()]; if (win < 0) { onSound('draw'); return; } onSound('win'); const k = all.find(a => a.type === 6 && a.side !== win), dance = all.filter(a => a.side === win);
    if (k) { k.calm = 0; tw(1, q => { k.pose.tilt = Math.sin(q * 15) * .25 * (1 - q); }, 'line').then(() => { onSound('stomp'); puff(k.root.position, 14, '#fff0d8', 1.5); return tw(.45, q => { k.rig.rotation.x = -q * 1.45; k.pose.armX = k.pose.armLX = -2 * q; }, 'in'); }); }
    for (const a of dance) { const d = rnd(0, .4); wait(d).then(() => tw(3, q => { a.root.position.y = Math.abs(Math.sin(q * Math.PI * 6)) * .28; a.pose.armX = a.pose.armLX = -2.4 * Math.min(1, q * 8, (1 - q) * 8); }, 'line')); }
    for (let i = 0; i < 9; i++) wait(.3 + i * .32).then(() => burst(V3(rnd(-3.5, 3.5), rnd(2, 3.4), rnd(-3.5, 3.5)), 26, [SIDES[win].sec, SIDES[win].trim, '#ffffff', SIDES[win].glow], 2.6, .08, 2));
  }

  // ---- square markers
  const marks = {}; const LOOK = { last: ['#f4b942', .5, 'sq'], pick: ['#ffcf4d', .9, 'sq'], move: ['#fffbe6', .85, 'dot'], take: ['#f2664f', .95, 'ring'], check: ['#e0344a', .8, 'sq'], cursor: ['#ffffff', 1, 'edge'], hint: ['#7dffe0', .85, 'ring'] };
  const shapes = { sq: () => new T.PlaneGeometry(.94, .94), dot: () => new T.CircleGeometry(.14, 24), ring: () => new T.RingGeometry(.37, .46, 36), edge: () => new T.RingGeometry(.58, .67, 4, 1, Math.PI / 4) };
  function mark(kind, list) { const M = marks[kind] = marks[kind] || { g: shapes[LOOK[kind][2]](), mat: new T.MeshBasicMaterial({ color: LOOK[kind][0], transparent: true, opacity: LOOK[kind][1], depthWrite: false }), on: [] }; M.on.forEach(m => scene.remove(m)); M.on = list.map((s, i) => { const m = new T.Mesh(M.g, M.mat); m.rotation.x = -Math.PI / 2; m.position.copy(xy(s)); m.position.y = .012 + Object.keys(LOOK).indexOf(kind) * .003; m.renderOrder = 2; scene.add(m); return m; }); }

  // ---- scenery: a floating island under a coloured sky, dressed by the theme in use
  let set, hemi, rimLight, worn;
  function world() {
    if (set) { scene.remove(set); set.traverse(o => { if (o.isMesh || o.isPoints) { if (!Object.values(geo).includes(o.geometry)) o.geometry.dispose(); if (o.material !== Cast.solid) o.material.dispose(); } }); } movers.length = 0; set = new T.Group(); scene.add(set);
    const Q = Cast.now; worn = Q.id; const col = h => { const n = parseInt(h.slice(1), 16); return new T.Vector3((n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); }; hemi.color.set(Q.light[0]); hemi.groundColor.set(Q.light[1]); key.color.set(Q.light[2]); rimLight.color.set(Q.light[3]);
    const sky = new T.Mesh(new T.SphereGeometry(80, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { a: { value: col(Q.sky[0]) }, b: { value: col(Q.sky[1]) }, c: { value: col(Q.sky[2]) }, d: { value: col(Q.sky[3]) } }, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;uniform vec3 a,b,c,d;void main(){float h=p.y;vec3 k=h<.0?mix(b,a,smoothstep(-.3,0.,h)):mix(a,c,smoothstep(0.,.42,h));k=mix(k,c,smoothstep(.2,.7,-h));k=mix(k,d,smoothstep(.4,1.,h));gl_FragColor=vec4(k,1.);}' })); set.add(sky);
    const tiles = [], q = (g, col, x, y, z, sx, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => ['', g, col, x, y, z, sx, sy, sz, rx, ry, rz], put = (l, mat = Cast.solid) => { const m = new T.Mesh(join(l), mat); m.receiveShadow = true; m.castShadow = true; set.add(m); return m; };
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) tiles.push(q('B', Q.tiles[(r + f) % 2 ? 0 : 1][(r * 3 + f * 2) % 3], f - 3.5, -.06, 3.5 - r, .975, .12, .975));
    put(tiles, new T.MeshStandardMaterial({ vertexColors: true, roughness: .5 })).castShadow = false;
    const l = [q('B', Q.frame[1], 0, -.1, 0, 8.18, .1, 8.18), q('B', Q.frame[0], 0, -.17, 4.27, 8.9, .3, .4), q('B', Q.frame[0], 0, -.17, -4.27, 8.9, .3, .4), q('B', Q.frame[0], 4.27, -.17, 0, .4, .3, 8.9), q('B', Q.frame[0], -4.27, -.17, 0, .4, .3, 8.9)];
    for (const x of [-4.27, 4.27]) for (const z of [-4.27, 4.27]) l.push(q('S', Q.frame[2], x, .03, z, .17));
    l.push(q('C', Q.ground[0], 0, -.36, 0, 7.5, .5, 7.1), q('C', Q.ground[1], 0, -.62, 0, 7.6, .3, 7.2), q('K', Q.ground[2], 0, -3.4, 0, 7.2, 5.6, 6.8, Math.PI), q('K', Q.ground[3], 1.8, -4.1, .8, 3.8, 5.4, 3.8, Math.PI), q('K', Q.ground[4], -2.6, -3.4, -1, 3.6, 4.2, 3.6, Math.PI));
    let s = 7; const rr = (a, b) => { s = (s * 16807) % 2147483647; return a + (b - a) * (s / 2147483647); };
    Q.scene({ T, l, q, rr, put, geo, join, movers, solid: Cast.solid, add: o => set.add(o), rough: () => new T.MeshStandardMaterial({ vertexColors: true, roughness: .8 }), stars });
    const fp = [], N = 46; for (let i = 0; i < N; i++) fp.push(rr(-7, 7), rr(.3, 3.4), rr(-7, 7)); const fg = new T.BufferGeometry(); fg.setAttribute('position', new T.Float32BufferAttribute(fp.slice(), 3)); const flies = new T.Points(fg, new T.PointsMaterial({ color: Q.motes[0], size: Q.motes[1], transparent: true, opacity: .9, depthWrite: false })); set.add(flies); movers.push(n => { const A = fg.attributes.position; for (let i = 0; i < N; i++) A.setXYZ(i, fp[i * 3] + Math.sin(n * .4 + i) * .6, Q.motes[2] ? (fp[i * 3 + 1] + n * Q.motes[2] * (1 + i % 3 * .4)) % 5 : fp[i * 3 + 1] + Math.sin(n * .7 + i * 2) * .35, fp[i * 3 + 2] + Math.cos(n * .35 + i) * .6); A.needsUpdate = true; });
  }

  function stars(rr, add, col, n = 420, low = .28) { const st = []; for (let i = 0; i < n; i++) { const a = rr(0, 6.283), y = rr(low, 1), r = Math.sqrt(1 - y * y); st.push(Math.cos(a) * r * 74, y * 74, Math.sin(a) * r * 74); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(st, 3)); add(new T.Points(g, new T.PointsMaterial({ color: col, size: 2, sizeAttenuation: false, transparent: true, opacity: .8 }))); }
  Cast.themes.garden.scene = ({ T, l, q, rr, put, geo, join, movers, solid, add, rough, stars }) => {
    for (let i = 0; i < 90; i++) { const a = rr(0, 6.283), r = rr(6.05, 7.2), x = Math.cos(a) * r, z = Math.sin(a) * r * .95; if (i % 3) l.push(q('S', ['#8cba66', '#6b9a55', '#9bc873'][i % 3], x, -.12, z, rr(.12, .34), rr(.1, .24), rr(.12, .34))); else { l.push(q('C', '#5e8a4c', x, 0, z, .012, .3, .012), q('s', ['#f2664f', '#fff0d8', '#f7a7b8', '#f4b942'][i % 4], x, .17, z, .06, .045, .06)); } }
    const shroom = (x, z, h, r, c, lean = 0) => { l.push(q('U', '#ffeccd', x, h / 2 - .15, z, r * .3, h, r * .3, 0, 0, lean), q('H', c, x - lean * h * .5, h - .22, z, r, r * .75, r), q('C', '#ffd9b0', x - lean * h * .5, h - .23, z, r * .93, .05, r * .93)); for (let i = 0; i < 6; i++) { const a = i * 1.047 + x, k = i % 2 ? .55 : .78; l.push(q('s', '#fff6e4', x - lean * h * .5 + Math.cos(a) * r * k, h - .22 + r * .75 * Math.sqrt(1 - k * k), z + Math.sin(a) * r * k, r * .13, r * .08, r * .13)); } };
    shroom(-6.35, -3.3, 2.7, 1.15, '#e8604c', .1); shroom(-5.5, -4.7, 1.5, .7, '#f08a5a'); shroom(-6.9, -1.7, 1, .5, '#f2b04e'); shroom(6.5, -3.1, 1.9, .9, '#2fa395', -.08); shroom(5.7, -4.8, 2.9, 1.05, '#e8604c', -.06); shroom(6.8, 2.9, .9, .46, '#f2b04e'); shroom(-6.7, 3, .8, .42, '#2fa395');
    const book = (x, y, z, w, c, r) => l.push(q('B', c, x, y, z, w, .19, w * .72, 0, r), q('B', '#fff4dc', x, y, z, w * .95, .13, w * .74, 0, r)); book(-3.1, -.02, -5.75, 1.5, '#b93a3f', .2); book(-3.05, .17, -5.75, 1.3, '#28a99b', -.15); book(-3.15, .36, -5.75, 1.1, '#f4b942', .35); book(2.7, -.02, -5.8, 1.4, '#5a4a94', -.25); book(2.75, .17, -5.8, 1.2, '#f2664f', .1);
    // A crooked little treehouse observatory in a hollow stump, at the back
    l.push(q('U', '#8d5341', 0, .7, -6.1, .95, 1.9, .85), q('S', '#6d3f33', 0, .25, -5.32, .28, .42, .1), q('H', '#2f7f78', 0, 1.62, -6.1, 1.15, .95, 1.05), q('C', '#f4b942', .35, 2.4, -5.75, .13, .9, .13, .9, 0, -.35), q('T', '#fff0d8', .55, 2.68, -5.39, .15, .15, .15, .9)); for (const x of [-.45, .45]) l.push(q('S', '#ffe08a', x, .95, -5.36, .13, .16, .06)); 
    put(l, rough());
    const far = []; [[-19, -3, -24, 2.6], [21, 1, -27, 3], [-27, 5, -13, 1.8], [27, -5, -9, 2.2], [3, 7, -38, 2.4], [-18, -4, 22, 2.4], [20, 2, 24, 2.6]].forEach(([x, y, z, r], i) => far.push(q('C', '#7a9f78', x, y, z, r, .5, r), q('K', '#a87472', x, y - r * .8, z, r * .95, r * 1.5, r * .95, Math.PI), q('U', '#f3d3b4', x, y + r * .5, z, r * .22, r, r * .22), q('H', ['#e8806c', '#4fa89c', '#e9b566'][i % 3], x, y + r * .95, z, r * .62, r * .45, r * .62)));
    for (let i = 0; i < 40; i++) { const a = rr(0, 6.283), r = rr(18, 38), y = rr(-13, -6); for (let k = 0; k < 3; k++) far.push(q('s', '#f8c3ac', Math.cos(a) * r + k * 2 - 2, y + (k === 1 ? .6 : 0), Math.sin(a) * r, rr(1.6, 3), rr(.8, 1.4), rr(1.5, 2.5))); } const fm = put(far, new T.MeshLambertMaterial({ vertexColors: true, emissive: '#6b3f45', emissiveIntensity: .35 })); fm.castShadow = false;
    const moon = new T.Mesh(geo.S, new T.MeshBasicMaterial({ color: '#fff0cf' })); moon.scale.setScalar(4.2); moon.position.set(-20, 24, -52); add(moon);
    stars(rr, add, '#fff3d6');
    // Paper lanterns on strings, bobbing above the corners
    [[-5.4, 2.5, 4.6, '#ffb35c'], [5.4, 2.7, 4.6, '#7de3d0'], [-4.4, 3.5, -5.2, '#ff9478'], [4.2, 3.7, -5.4, '#ffd27a'], [-6.6, 3.1, .4, '#ffd27a'], [6.6, 3.2, .1, '#ff9478']].forEach(([x, y, z, c], i) => { const g = new T.Group(), b = new T.Mesh(geo.S, new T.MeshBasicMaterial({ color: c })), t = new T.Mesh(join([q('C', '#8d5341', 0, .27, 0, .1, .05, .1), q('C', '#8d5341', 0, -.27, 0, .1, .05, .1), q('T', '#fff0d8', 0, .4, 0, .08), q('C', '#f4b942', 0, -.42, 0, .015, .28, .015)]), solid); b.scale.set(.25, .27, .25); g.add(b, t); g.position.set(x, y, z); add(g); movers.push(n => { g.position.y = y + Math.sin(n * .9 + i * 1.7) * .14; g.rotation.z = Math.sin(n * .7 + i) * .1; }); });
  };

  function size() { W = el.clientWidth || 1; H = el.clientHeight || 1; R.setPixelRatio(Math.min(devicePixelRatio, W < 700 ? 1.75 : 2)); R.setSize(W, H, false); cam.aspect = W / H; if (inset) cam.setViewOffset(W, H, inset / 2, 0, W, H); else cam.clearViewOffset(); cam.updateProjectionMatrix(); if (!film) want.d = fit(); }
  function frame(now) {
    requestAnimationFrame(frame); const raw = Math.min(.1, (now - last) / 1000 || 0); last = now; const dt = raw * slow * skip * speed;
    for (let i = 0; i < tweens.length; i++) { const t = tweens[i]; t.t += dt; const k = Math.min(1, t.t / t.d); t.fn(t.e(k)); if (k >= 1) { tweens.splice(i--, 1); t.done(); } }
    for (const a of actors.values()) a.update(dt); for (const l of tray) for (const a of l) a.update(dt);
    if (fighters.size) for (const a of fighters) a.update(dt);
    for (let i = 0; i < bits.length; i++) { const b = bits[i], p = b.m.position; b.t += dt; b.v.y -= 11 * dt; p.addScaledVector(b.v, dt); b.m.rotation.x += b.w.x * dt; b.m.rotation.y += b.w.y * dt; b.m.rotation.z += b.w.z * dt; const r = b.m.userData.r; if (p.y < r && b.v.y < 0 && Math.hypot(p.x, p.z) < 7.3) { p.y = r; b.v.y *= -.42; b.v.x *= .7; b.v.z *= .7; b.w.multiplyScalar(.55); if (Math.abs(b.v.y) < .4) b.v.y = 0; } if (b.t > b.life) { const k = 1 - (b.t - b.life) / .35; if (k <= 0) { scene.remove(b.m); bits.splice(i--, 1); } else b.m.scale.setScalar(k); } }
    pool.forEach((s, i) => { if (s.life > 0) { s.life -= dt; s.v.y -= s.g * dt; s.v.multiplyScalar(Math.max(0, 1 - s.drag * dt)); s.p.addScaledVector(s.v, dt); dummy.position.copy(s.p); dummy.rotation.set(s.life * 7, s.life * 5, i); dummy.scale.setScalar(Math.max(0, s.size * Math.min(1, s.life / s.max * 1.6))); } else dummy.scale.setScalar(0); dummy.updateMatrix(); inst.setMatrixAt(i, dummy.matrix); }); inst.instanceMatrix.needsUpdate = true;
    if (!still.matches) for (const f of movers) f(now / 1000);
    const k = 1 - Math.exp(-raw * (film ? 5.5 : 6) * skip); eye.az = mix(eye.az, want.az, k); eye.el = mix(eye.el, want.el, k); eye.d = mix(eye.d, want.d, k); eye.at.lerp(want.at, k);
    shake *= Math.exp(-raw * 7); const sh = still.matches ? 0 : shake; cam.position.set(eye.at.x + Math.sin(eye.az) * Math.cos(eye.el) * eye.d + rnd(-sh, sh), eye.at.y + Math.sin(eye.el) * eye.d + rnd(-sh, sh), eye.at.z + Math.cos(eye.az) * Math.cos(eye.el) * eye.d); cam.lookAt(eye.at); R.render(scene, cam);
  }
  const fighters = new Set(); // pieces that are mid-move, so not on any square

  function pickAt(x, y) { const r = el.getBoundingClientRect(), ray = new T.Raycaster(); ray.setFromCamera(new T.Vector2((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2), cam); let best = null, bd = 1e9; const c = new T.Vector3(), box = new T.Box3(); for (const [s, a] of actors) { const p = a.root.position, h = a.kit.high * .95; box.min.set(p.x - .26, 0, p.z - .26); box.max.set(p.x + .26, h, p.z + .26); if (ray.ray.intersectBox(box, c)) { const d = c.distanceTo(cam.position); if (d < bd) { bd = d; best = s; } } } const g = ray.ray.intersectPlane(new T.Plane(V3(0, 1, 0), 0), c); let sq = null; if (g) { const f = Math.floor(g.x + 4), k = Math.floor(4 - g.z); if (f >= 0 && f < 8 && k >= 0 && k < 8) sq = k * 16 + f; } return { piece: best, square: sq }; }
  function input() {
    const pts = new Map(); let moved = 0, pinch = 0;
    el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 1) moved = 0; else { moved = 99; const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
    el.addEventListener('pointermove', e => { const p = pts.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse') el.style.cursor = Stage.canPick(pickAt(e.clientX, e.clientY)) ? 'pointer' : 'grab'; return; } const dx = e.clientX - p[0], dy = e.clientY - p[1]; if (pts.size === 1) { moved += Math.hypot(dx, dy); if (moved > 7 && !film) { goal.az -= dx * .006; goal.el = clamp(goal.el + dy * .005, .28, 1.5); settle(); } } pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { const [a, b] = [...pts.values()], n = Math.hypot(a[0] - b[0], a[1] - b[1]); goal.zoom = clamp(goal.zoom * pinch / n, .45, 1.6); pinch = n; if (!film) settle(); } });
    const up = e => { if (pts.delete(e.pointerId) && e.type === 'pointerup' && moved <= 7 && !pts.size) { if (busy) { skip = 5; } else onPick(pickAt(e.clientX, e.clientY)); } }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', e => { e.preventDefault(); goal.zoom = clamp(goal.zoom * Math.exp(e.deltaY * .001), .45, 1.6); if (!film) settle(); }, { passive: false });
  }

  window.Stage = {
    start(canvas) {
      el = canvas; R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.12; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
      scene = new T.Scene(); cam = new T.PerspectiveCamera(38, 1, .1, 200); hemi = new T.HemisphereLight('#ffe6d6', '#5b7f86', .78); scene.add(hemi);
      key = new T.DirectionalLight('#fff0d2', 1.75); key.position.set(-5.5, 10, 5.5); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -8.5, right: 8.5, top: 8.5, bottom: -8.5, near: 1, far: 30 }); key.shadow.bias = -.0004; key.shadow.normalBias = .02; scene.add(key);
      rimLight = new T.DirectionalLight('#ff9d8a', .7); rimLight.position.set(6, 4, -8); scene.add(rimLight);
      inst = new T.InstancedMesh(new T.OctahedronGeometry(1), new T.MeshBasicMaterial(), POOL); inst.frustumCulled = false; for (let i = 0; i < POOL; i++) { pool.push({ p: V3(0, 0, 0), v: V3(0, 0, 0), c: new T.Color(), life: 0, max: 1, size: 0, g: 0, drag: 0 }); inst.setColorAt(i, pool[i].c); } scene.add(inst);
      world(); size(); settle(); Object.assign(eye, { az: want.az - .7, el: .5, d: want.d * 1.35 }); const ro = new ResizeObserver(size); ro.observe(el); input(); requestAnimationFrame(frame);
    },
    async play(m) { const a = actors.get(m.f), v = m.c && actors.get(m.fl === 2 ? m.t + (m.p >> 3 ? 16 : -16) : m.t); if (a) fighters.add(a); if (v) fighters.add(v); await play(m); fighters.clear(); skip = 1; },
    sync(b) { for (const a of fighters) scene.remove(a.root); fighters.clear(); scene.children.filter(o => o.userData.temp).forEach(o => scene.remove(o)); skip = 1; sync(b); }, finale, mark, canPick: () => false,
    side(c) { goal.az = c ? Math.PI : 0; settle(); want.az = eye.az + Math.atan2(Math.sin(goal.az - eye.az), Math.cos(goal.az - eye.az)); goal.az = want.az; flipped = !!c; }, get flipped() { return flipped; },
    set inset(v) { if (v !== inset) { inset = v; size(); } },
    // Change cast and scenery. The caller sets the board up again afterwards
    dress(id) { Cast.use(id); if (scene) { this.sync(Array(128).fill(0)); if (worn !== Cast.now.id) world(); } },
    // A small group picture of a cast, drawn with the main renderer between two frames
    portrait(id, w, h) {
      const was = Cast.now.id; Cast.use(id); const Q = Cast.now, s2 = new T.Scene(), c2 = new T.PerspectiveCamera(17.5, w / h, .1, 30); s2.background = new T.Color(Q.sky[2]); s2.add(new T.HemisphereLight(Q.light[0], Q.light[1], .95)); const k2 = new T.DirectionalLight(Q.light[2], 1.9); k2.position.set(-3, 5, 5); s2.add(k2);
      [[5, -.62, 0], [14, .62, 0], [2, 0, .5]].forEach(([q, x, z]) => { const a = new Actor(q); a.root.position.set(x, 0, z); a.root.rotation.y = -x * .5; a.update(.01); s2.add(a.root); }); const fl = new T.Mesh(geo.C, new T.MeshStandardMaterial({ color: Q.ground[0], roughness: .9 })); fl.scale.set(6, .2, 6); fl.position.y = -.1; s2.add(fl); c2.position.set(0, 1.25, 4.5); c2.lookAt(0, .53, 0);
      const out = document.createElement('canvas'); out.width = w; out.height = h; const pr = R.getPixelRatio(); R.setPixelRatio(1); R.setSize(w, h, false); R.render(s2, c2); out.getContext('2d').drawImage(el, 0, 0, w, h); R.setPixelRatio(pr); R.setSize(W, H, false); Cast.use(was); return out;
    },
    // Act out one character's attack on an otherwise empty board
    async show(type, side = 0) { const b = Array(128).fill(0), f = [0, 50, 34, 48, 48, 48, 50][type], t = type < 3 ? 67 : 51, foe = (type === 5 ? 1 : 3) + (side ? 0 : 8); b[f] = type + side * 8; b[t] = foe; this.sync(b); for (const l of tray) { l.forEach(a => scene.remove(a.root)); l.length = 0; } await this.play({ f, t, p: b[f], c: foe, fl: 0, pr: 0 }); await wait(.5); },
    recentre() { goal.el = .86; goal.zoom = 1; this.side(flipped); },
    at: pickAt, matches: b => b.every((q, s) => (s & 136) || (actors.has(s) ? actors.get(s).q : 0) === q) && [...actors].every(([s, a]) => a.root.position.distanceTo(xy(s)) < .01),
    get busy() { return busy; }, skip() { if (busy) skip = 5; }, set speed(v) { speed = v; }, set brutal(v) { brutal = v; }, get brutal() { return brutal; }, set closeUps(v) { closeUps = v; }, get closeUps() { return closeUps; }, set onPick(f) { onPick = f; }, set onSound(f) { onSound = f; }, cheer(side) { for (const a of actors.values()) if (a.side === side && a.type === 6) { puff(a.root.position, 6, '#ffffff', .8); tw(.5, k => { a.root.position.y = Math.sin(Math.PI * k) * .35; a.pose.armX = -2.4 * Math.sin(Math.PI * k); }); } }
  };
}
