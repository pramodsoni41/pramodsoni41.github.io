import * as THREE from 'three';
import { createEngine } from './engine.js';
import { phys, mesh } from './kit.js';
import { KINDS, TEAM, makeSushi, makeRing, makeCloth, makeSoy, makeWasabi, makeChopsticks, makeClutter } from './sushi.js';
import { EDGE, HUNGER, step, alive, doomed, copy, launch, fresh, sprout, think } from './rules.js';

const $ = id => document.getElementById(id), pick = a => a[Math.floor(Math.random() * a.length)];
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, mix = (a, b, t) => a + (b - a) * t, ease = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
const SIDE = ['Red', 'Blue'], FALL = [n => `${n} has left the ring. Five-second rule applies.`, n => `${n} is now floor sushi.`, n => `${n} goes looking for the soy sauce.`, n => `${n} bows, slips and leaves.`, n => `${n} was not on today's menu anyway.`];
let S = null, mode = 1, wins = [0, 0], saved = null, clockRate = 1;

/* ---------- Motion ---------- */
const moves = new Set();
const tween = (ms, fn) => new Promise(done => moves.add({ t: 0, ms: calm ? Math.min(ms, 300) : ms, fn, done })), wait = ms => new Promise(done => moves.add({ t: 0, ms, done }));

/* ---------- Sound, made on the spot ---------- */
let ac, loud = true;
const wake = () => { try { ac ??= new AudioContext(); ac.resume(); } catch { } };
function tone(f0, f1, len, type = 'sine', vol = .15, at = 0) {
  if (!ac || !loud) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0008, t + len);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len + .02);
}
function hiss(len, freq, vol = .3, at = 0) {
  if (!ac || !loud) return; const n = ac.sampleRate * len | 0, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; g.gain.value = vol; s.connect(f).connect(g).connect(ac.destination); s.start(ac.currentTime + at);
}
const drum = (at = 0, v = .5) => { tone(150, 48, .4, 'sine', v, at); hiss(.06, 500, v * .6, at); };
const slap = v => { tone(230, 90, .12, 'triangle', .28 * v); hiss(.07, 900, .6 * v); };

/* ---------- Scene ---------- */
const canvas = $('view'); let E;
try {
  E = createEngine(canvas, { key: '#ffe4c4', power: 3.3, sky: '#cfdcff', room: [
    ['#6a4a38', .6, 0, 5, 0, 26, 18, 26], ['#ffeeda', .9, 0, 13.4, 0, 25, .4, 25], ['#1a2350', .4, 0, -3.6, 0, 25, .4, 25],
    ...[0, 1, 2, 3].flatMap(i => [0, 1, 2].map(j => ['#fff4df', 9.5, -9 + i * 2.5, 3.6 + j * 2.7, -12.6, 2.25, 2.4, .2])),
    ['#ff5a30', 7, 6.5, 7, -9, 2.4, 3, 2.4], ['#ff5a30', 6, 10.5, 6.6, -3, 2.4, 3, 2.4], ['#ffd6a0', 6, -12.4, 6, 0, .2, 5, 6], ['#e9f1ff', 1.6, 11.8, 7, 6, .2, 8, 8], ['#ffe9cf', 1.6, 0, 9, 12.6, 14, 5, .2]] });
} catch (e) { $('msg').textContent = 'This game needs 3D graphics (WebGL), which this browser has turned off.'; throw e; }
const { scene, camera, renderer } = E, chop = makeChopsticks(), soy = makeSoy(), dabs = [makeWasabi(), makeWasabi()]; dabs[1].rotation.y = 2;
scene.add(makeCloth(renderer), makeRing(renderer), makeClutter(), chop, soy, ...dabs);
const body = []; for (let i = 0; i < 8; i++) { const o = makeSushi(i % 4, i < 4 ? 0 : 1); scene.add(o); body.push(o); }
const glow = (c, r, w) => { const o = mesh(new THREE.TorusGeometry(r, w, 10, 56).rotateX(Math.PI / 2), phys({ color: c, emissive: c, emissiveIntensity: 1.4, roughness: .4 }), 0, .03); o.castShadow = false; o.visible = false; scene.add(o); return o; };
const mark = glow('#ff2a1a', .72, .035), chosen = glow('#ffd64a', .66, .03);
const DOTS = 26, dots = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), phys({ color: '#fff', emissive: '#fff', emissiveIntensity: .5, roughness: .4 }), DOTS), MX = new THREE.Matrix4(), TINT = new THREE.Color();
dots.frustumCulled = false; dots.visible = false; for (let i = 0; i < DOTS; i++) dots.setColorAt(i, TINT.set('#fff')); scene.add(dots);

/* Bits: rice, steam, confetti */
const BITS = 200, bits = new THREE.InstancedMesh(new THREE.CapsuleGeometry(.5, 1.1, 4, 8), phys({ color: '#fff', roughness: .35, clearcoat: .5 }), BITS), bit = Array.from({ length: BITS }, () => ({ life: 0 })), Q = new THREE.Quaternion(), EU = new THREE.Euler(), P3 = new THREE.Vector3(), S3 = new THREE.Vector3();
bits.frustumCulled = false; bits.castShadow = true; for (let i = 0; i < BITS; i++) { bits.setMatrixAt(i, MX.makeScale(0, 0, 0)); bits.setColorAt(i, TINT.set('#fff')); } scene.add(bits); let nb = 0;
function burst(x, y, z, n, colors, power = 2, size = .05, up = 3, g = 10) {
  if (calm) n = Math.min(n, 8);
  while (n--) { const i = nb++ % BITS, a = Math.random() * 6.28, p = Math.sqrt(Math.random()) * power; bit[i] = { life: 1.4, g, x, y, z, vx: Math.cos(a) * p, vz: Math.sin(a) * p, vy: up * (.4 + Math.random() * .7), r: size * (.7 + Math.random() * .5), a: a * 3 }; bits.setColorAt(i, TINT.set(pick(colors))); }
  bits.instanceColor.needsUpdate = true;
}
function stepBits(dt) {
  let any = false; bit.forEach((b, i) => {
    if (b.life <= 0) return; any = true; b.life -= dt; b.vy -= b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.a += dt * 7; const floor = Math.hypot(b.x, b.z) < 4.1 ? .03 : -.57;
    if (b.y < floor) { b.y = floor; b.vy *= -.35; b.vx *= .6; b.vz *= .6; } const s = b.life > 0 ? b.r * Math.min(1, b.life * 3) : 0; bits.setMatrixAt(i, MX.compose(P3.set(b.x, b.y, b.z), Q.setFromEuler(EU.set(b.a, b.a * .7, 0)), S3.setScalar(s)));
  }); if (any) bits.instanceMatrix.needsUpdate = true; return any;
}
const RICE = ['#fffaf0', '#f4ead6'], face = p => Math.atan2(-p.x * .4, 3);

/* Put every model where the rules say it is */
function place() {
  S.men.forEach((p, i) => { const o = body[i]; Object.assign(p, { r: KINDS[p.kind].r, m: KINDS[p.kind].m }); o.visible = p.in; if (!p.in) return; o.position.set(p.x, .005, p.z); o.rotation.set(0, face(p), 0); o.scale.setScalar(1); o.userData.body.rotation.set(0, 0, 0); temper(p); });
  soy.position.set(S.soy.x, .012, S.soy.z); garnish(); marks(); dirty = true;
}
function garnish() { dabs.forEach((d, i) => { const w = S.wasabi[i]; d.visible = !!w?.on; if (w) d.position.set(w.x, 0, w.z); }); }
const hot = new THREE.Color('#ff2a10');
function temper(p) { body[p.id].userData.body.traverse(o => { if (o.userData.brow) { o.userData.rest ??= o.rotation.z; o.rotation.z = p.rage ? o.userData.brow * .75 : o.userData.rest; } if (o.isInstancedMesh) { if (p.rage) { o.userData.cool ??= o.material; o.material = o.material === o.userData.cool ? Object.assign(o.material.clone(), { color: new THREE.Color('#ffb3a0'), emissive: hot, emissiveIntensity: .4 }) : o.material; } else if (o.userData.cool) o.material = o.userData.cool; } }); }
const left = () => HUNGER - S.flicks % HUNGER;
function marks() { const d = S.live && left() <= 2 ? doomed(S) : null; mark.visible = !!d; if (d) mark.position.set(d.x, .03, d.z); }

/* ---------- Panel ---------- */
const say = t => { $('msg').textContent = t; }, ui = $('ui'), human = t => mode === 3 || t === 0, el = (tag, o = {}, ...kids) => { const e = Object.assign(document.createElement(tag), o); e.append(...kids); return e; };
const title = t => mode === 3 ? `${SIDE[t]} team` : t ? 'Computer' : 'You';
function board() {
  const [a, b] = $('score').querySelectorAll('p'); [a, b].forEach((e, t) => { e.firstChild.textContent = mode === 3 ? SIDE[t] : title(t); e.lastChild.textContent = `${alive(S, t).length} left`; e.classList.toggle('on', S.turn === t); e.title = `Matches won: ${wins[t]}`; });
  const r = Math.ceil(left() / 2); $('hunger').textContent = left() <= 2 ? 'Chopsticks: this round' : `Chopsticks: ${r} rounds`;
}
let answer = null, aim = null, keys = false;
addEventListener('keydown', e => {
  keys = true; if (!aim || !answer || aim.drag || e.target.type === 'range' || $('rules').open) return; const k = { ArrowLeft: [-.04, 0], ArrowRight: [.04, 0], ArrowUp: [0, .04], ArrowDown: [0, -.04] }[e.key]; if (!k) return;
  e.preventDefault(); aim.a += k[0]; aim.pow = Math.max(.1, Math.min(1, aim.pow + k[1])); sliders(); showAim();
}, true); addEventListener('pointerdown', () => keys = false, true);
function sliders() { const a = $('aim'), p = $('pow'); if (!a || !aim) return; a.value = Math.round(((aim.a - aim.base + 9.4248) % 6.2832 - 3.1416) * 57.3); p.value = Math.round(aim.pow * 100); }
function choose(p, drag) {
  const foe = alive(S, 1 - p.team).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0], base = Math.atan2(foe.z - p.z, foe.x - p.x); aim = { p, a: base, base, pow: drag ? 0 : .75, drag };
  [...ui.querySelectorAll('.row button')].forEach((b, i) => b.setAttribute('aria-pressed', i === p.kind)); $('tune')?.remove();
  if (!drag) {
    const go = el('button', { className: 'go' + (p.team ? ' b' : ''), textContent: 'Flick', onclick: fire });
    ui.append(el('div', { id: 'tune' }, el('label', {}, 'Aim', el('input', { type: 'range', id: 'aim', min: -180, max: 180, oninput: e => { aim.a = aim.base + e.target.value / 57.3; showAim(); } })), el('label', {}, 'Power', el('input', { type: 'range', id: 'pow', min: 10, max: 100, oninput: e => { aim.pow = e.target.value / 100; showAim(); } })), go));
    sliders(); layout(); squeal(p);
  }
  showAim();
}
const squeal = p => { const k = [1, .85, 1.35, .6][p.kind]; tone(420 * k, 640 * k, .1, 'triangle', .1); };
/* Dots along the path the sushi would take, up to the first thing it hits */
function showAim() {
  dirty = true; const on = aim && aim.pow > .04; dots.visible = !!on; chosen.visible = !!aim; if (!aim) return; const { p } = aim; chosen.position.set(p.x, .03, p.z);
  body[p.id].rotation.y = Math.atan2(Math.cos(aim.a), Math.sin(aim.a)); if (!on) return;
  const C = copy(S), q = C.men[p.id]; let hit = false, trail = 0, n = 0, lx = q.x, lz = q.z; launch(q, aim.a, aim.pow); TINT.set('#ffe27a').lerp(new THREE.Color('#ff3a1c'), aim.pow ** 1.5);
  for (let i = 0; i < 500 && n < DOTS && !hit && q.in; i++) {
    const go = step(C, 1 / 120, e => { if (e === 'hit') hit = true; }); trail += Math.hypot(q.x - lx, q.z - lz); lx = q.x; lz = q.z;
    if (trail > .27) { trail = 0; if (Math.hypot(q.x - p.x, q.z - p.z) > p.r) { const s = .085; dots.setMatrixAt(n, MX.makeScale(s, s, s).setPosition(q.x, .16, q.z)); dots.setColorAt(n++, TINT); } } if (!go) break;
  }
  while (n < DOTS) dots.setMatrixAt(n++, MX.makeScale(0, 0, 0)); dots.instanceMatrix.needsUpdate = dots.instanceColor.needsUpdate = true;
}
function unaim() { if (aim) { body[aim.p.id].rotation.y = face(aim.p); } aim = null; $('tune')?.remove(); ui.querySelectorAll('.row button').forEach(b => b.setAttribute('aria-pressed', false)); showAim(); layout(); }
function fire() { if (!answer || !aim) return; wake(); const a = { id: aim.p.id, a: aim.a, pow: aim.pow }, done = answer; answer = aim = null; ui.replaceChildren(); showAim(); layout(); done(a); }
const ask = t => new Promise(done => {
  answer = done; ui.replaceChildren(el('div', { className: 'row' + (t ? ' b' : '') }, ...KINDS.map((k, i) => { const p = S.men.find(p => p.team === t && p.kind === i); return el('button', { id: 'k' + i, disabled: !p.in, onclick: () => { wake(); choose(p); } }, k.name, el('small', { textContent: p.rage ? 'Raging!' : k.trait })); }))); if (keys) ui.querySelector('button:not(:disabled)').focus({ preventScroll: true }); layout();
});
const button = (label, cls = '') => new Promise(done => { const b = el('button', { className: 'go ' + cls, textContent: label, onclick: () => { wake(); b.remove(); done(); } }); ui.append(b); if (keys) b.focus({ preventScroll: true }); layout(); });

/* ---------- A flick ---------- */
let sim = null; const falls = new Set();
function tell(e, a, b, v) {
  if (e === 'hit') { const k = Math.min(1, v / 9); if (k > .06) { slap(k); const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2; burst(x, .35, z, Math.round(k * 16), RICE, 2.6 * k + .6, .05, 3.2); } a.spin = (Math.random() - .5) * v * 1.4; b.spin = (Math.random() - .5) * v * 1.8; b.jolt = k; }
  if (e === 'rage') { garnish(); temper(a); say(`${KINDS[a.kind].name} touched the wasabi. Its next flick will be furious.`); sim.said = 1; tone(300, 1500, .5, 'sawtooth', .05); burst(a.x, .8, a.z, 16, ['#ffffff', '#dff0c8'], .7, .06, 1.6, -1.5); }
  if (e === 'out') { sim.out.push(a); say(pick(FALL)(`${human(a.team) && mode !== 3 ? 'Your' : mode === 3 ? SIDE[a.team] + "'s" : 'Their'} ${KINDS[a.kind].name.toLowerCase()}`)); sim.said = 1; tone(900, 180, .55, 'sine', .13); const o = body[a.id], v = Math.hypot(a.vx, a.vz) || 1, k = Math.max(1.6, Math.min(v, 4)) / v; falls.add({ o, p: a, vx: a.vx * k, vz: a.vz * k, vy: .8, t: 0, ax: new THREE.Vector3(a.vz, 0, -a.vx).normalize(), w: 5 }); board(); }
}
function stepFalls(dt) {
  for (const f of falls) {
    const o = f.o; f.t += dt; f.vy -= 14 * dt; o.position.x += f.vx * dt; o.position.y += f.vy * dt; o.position.z += f.vz * dt; o.rotateOnWorldAxis(f.ax, f.w * dt);
    if (o.position.y < -.22 && f.vy < 0) { o.position.y = -.22; if (f.vy < -1.5) { slap(.5); burst(o.position.x, -.4, o.position.z, 10, RICE, 1.4, .05, 2); } f.vy *= -.35; f.vx *= .5; f.vz *= .5; f.w *= .45; if (Math.abs(f.vy) < .7) falls.delete(f); }
    if (f.t > 2.5) falls.delete(f);
  }
}
function flick({ id, a, pow }) {
  const p = S.men[id]; const was = p.rage; launch(p, a, pow); temper(p); body[id].rotation.y = Math.atan2(Math.cos(a), Math.sin(a)); hiss(.18, 1400, .35 * pow); squeal(p); if (was) burst(p.x, .5, p.z, 20, ['#ff6a3a', '#ffd0a0'], 1.6, .05, 2.5);
  follow = p; mark.visible = false; return new Promise(done => { sim = { done, acc: 0, out: [], run: 0 }; });
}
function stepSim(dt) {
  sim.acc += dt; let go = true; while (sim.acc > 1 / 120) { sim.acc -= 1 / 120; sim.run += 1 / 120; go = step(S, 1 / 120, tell); if (!go) sim.acc = 0; }
  for (const p of S.men) if (p.in) { const o = body[p.id], b = o.userData.body, v = Math.hypot(p.vx, p.vz); p.way = (p.way || 0) + v * dt; o.position.set(p.x, .005, p.z); if (p.spin) { o.rotation.y += p.spin * dt; p.spin *= Math.exp(-dt * 3); } p.jolt = (p.jolt || 0) * Math.exp(-dt * 7); b.rotation.z = Math.sin(p.way * 5) * Math.min(.14, v * .03); const s = 1 - (p.jolt || 0) * .22; b.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s)); }
  if (!go && !falls.size) { const s = sim; sim = null; S.men.forEach(p => { p.spin = p.jolt = p.way = 0; body[p.id].userData.body.rotation.z = 0; body[p.id].userData.body.scale.setScalar(1); }); s.done(s); }
}
const settle = () => { const a = S.men.filter(p => p.in).map(p => { const o = body[p.id], y = o.rotation.y, d = Math.atan2(Math.sin(face(p) - y), Math.cos(face(p) - y)); return [o, y, d]; }); return tween(300, t => a.forEach(([o, y, d]) => o.rotation.y = y + d * ease(t))); };
async function eat() {
  const p = doomed(S), o = body[p.id], g = chop.children[0], sticks = g.children, who = `${mode === 3 ? SIDE[p.team] + "'s" : p.team ? 'their' : 'your'} ${KINDS[p.kind].name.toLowerCase()}`; say(`The customer is hungry and reaches for ${who}.`); follow = p; g.visible = true; mark.visible = true; mark.position.set(p.x, .03, p.z);
  const pinch = k => sticks.forEach(s => { s.position.x = s.userData.s * k; }), at = y => chop.position.set(p.x, y, p.z); pinch(.8);
  await tween(1000, t => at(mix(11, .22, ease(t)))); await tween(260, t => pinch(mix(.8, p.r - .02, t))); slap(.4); squeal(p); mark.visible = false; p.in = false; board();
  await tween(1100, t => { const y = 12 * ease(t) ** 1.2; at(.22 + y); o.position.y = y; o.rotation.z = Math.sin(t * 26) * .16 * (1 - t); }); o.visible = false; o.rotation.z = 0; g.visible = false; follow = null;
  hiss(.12, 700, .5); hiss(.12, 500, .5, .22); hiss(.14, 600, .5, .44); say(pick([`Nom. ${who[0].toUpperCase() + who.slice(1)} was delicious.`, `A satisfied noise comes from above.`, `Nom nom. "Compliments to the chef."`])); sprout(S); garnish(); await wait(900);
}
const over = () => !alive(S, 0).length || !alive(S, 1).length;
let run = 0;
async function play() {
  const id = ++run; hero = false; $('score').hidden = false; S.live = true;
  while (id === run) {
    const t = S.turn; saved = copy(S); board(); marks(); layout(); dirty = true; let f;
    if (human(t)) { say(mode === 3 ? `${SIDE[t]} team, drag a sushi back and let go.` : S.flicks ? pick(['Your turn. Drag a sushi back and let go.', 'Your turn. Aim low, think rice.', 'Your turn. Shove somebody.']) : 'You are the red belts. Drag a sushi back and let go.'); f = await ask(t); say(pick(['Hakkeyoi!', 'Belly first!', 'For honour and rice!'])); }
    else { say(pick(['The computer is stamping its feet.', 'The computer throws some salt.', 'The computer slaps its belly.'])); await wait(800); f = think(S, t, mode); await wait(200); }
    const r = await flick(f); follow = null; if (r.out.length > 1) say(`${r.out.length} sushi off the ring in one flick!`); else if (!r.said) say(pick(['A gentle nudge.', 'Lots of stamping, little shoving.', 'Nobody fell. The crowd eats some ginger.']));
    S.flicks++; await settle(); await wait(r.said ? 900 : 350); if (over()) return finish(t); board();
    if (S.flicks % HUNGER === 0) { await eat(); if (over()) return finish(t); }
    S.turn = 1 - t;
  }
}
async function finish(t) {
  saved = null; const w = alive(S, 0).length ? 0 : alive(S, 1).length ? 1 : 1 - t; wins[w]++; S.live = false; marks(); board(); const c = S.men.find(p => p.in); follow = c || null; [0, .18, .36, .7].forEach((a, i) => drum(a, i > 2 ? .7 : .45));
  say((mode === 3 ? `${SIDE[w]} team wins! The prize is not being eaten yet.` : w ? 'The computer wins. Your sushi has been returned to the kitchen.' : 'You win! Grand champion of lunch.') + ` Matches: ${title(0)} ${wins[0]}, ${title(1)} ${wins[1]}.`);
  for (let i = 0; i < 3; i++) { burst(0, 1.5, 0, 50, [TEAM[w], '#ffd64a', '#ffffff'], 3.2, .06, 6); if (c) { const o = body[c.id]; await tween(420, k => o.position.y = Math.sin(k * Math.PI) * .7); drum(0, .4); } else await wait(420); }
  await button('Play again', w ? 'b' : ''); menu();
}
function reset() { moves.clear(); falls.clear(); run++; sim = answer = aim = follow = null; ui.replaceChildren(); chop.children[0].visible = false; showAim(); }
async function menu() {
  reset(); S = fresh(); saved = null; place(); S.men.forEach((p, i) => { body[i].rotation.y = p.team ? .12 : .35 - p.kind * .2 + .1; }); hero = true; $('score').hidden = true;
  say('Eight sushi in sumo belts. One ring. Shove the other team off before the chopsticks arrive.');
  const f = el('fieldset', {}, el('legend', { textContent: 'Who are you up against?' }), ...['Easy', 'Normal', 'Hard', 'A friend'].map((n, i) => el('label', {}, el('input', { type: 'radio', name: 'm', id: 'm' + i, checked: mode === i, onchange: () => { mode = i; wins = [0, 0]; } }), n))); ui.append(f); await button('Start the match'); f.remove(); drum(); drum(.22); drum(.44, .8); S.live = true; hero = false; play();
}

/* ---------- Camera ---------- */
let W = 1, H = 1, dirty = true, follow = null, hero = false, rest = 22, zoom = 1, shiftGoal = 0, heroShift = 0; const ang = { th: 0, ph: .9 };
const cam = { th: .5, ph: 1.1, r: 24, x: 0, z: 0, s: 0 }, look = new THREE.Vector3(), tmp = new THREE.Vector3(), RIM = []; for (let i = 0; i < 16; i++) RIM.push(new THREE.Vector3(Math.cos(i * .3927) * 4.35, i % 2 ? -.2 : .5, Math.sin(i * .3927) * 4.35));
const aimCam = (th, ph, r, x, z) => { look.set(x, 0, z); camera.position.set(x + Math.sin(th) * Math.sin(ph) * r, Math.cos(ph) * r, z + Math.cos(th) * Math.sin(ph) * r); camera.lookAt(look); camera.updateMatrixWorld(); };
function layout() {
  const w = innerWidth, h = innerHeight; if (w !== W || h !== H) { W = w; H = h; E.resize(w, h); }
  // Measure with the aiming sliders ignored, so the ring does not jump while you aim
  const extra = $('tune') ? $('tune').offsetHeight + 12 : 0, top = document.querySelector('header').getBoundingClientRect().bottom + 6, bot = H - $('panel').getBoundingClientRect().top - extra + 8, free = Math.max(.35, 1 - (top + bot) / H), mid = (bot - top) / H; let lo = 7, hi = 70, y0, y1; E.shift = 0;
  for (let i = 0; i < 18; i++) { const r = (lo + hi) / 2; aimCam(ang.th, ang.ph, r, 0, 0); E.lens(); let mx = 0; y0 = 9; y1 = -9; for (const p of RIM) { E.project(p, tmp); mx = Math.max(mx, Math.abs(tmp.x)); y0 = Math.min(y0, tmp.y); y1 = Math.max(y1, tmp.y); } mx < .98 && (y1 - y0) / 2 < free ? hi = r : lo = r; }
  rest = hi; shiftGoal = mid - (y0 + y1) / 2; heroShift = mid - .06; dirty = true;
}
function moveCamera(dt) {
  const f = follow && !calm ? body[follow.id].position : null, k = 1 - Math.exp(-dt * 3.2), goal = { th: ang.th, ph: ang.ph, r: rest * zoom * (f ? .82 : 1), x: f ? f.x * .4 : 0, z: f ? f.z * .4 : 0, s: shiftGoal * (f ? .85 : 1) };
  if (hero) Object.assign(goal, { th: ang.th + .16, ph: Math.min(1.36, ang.ph + .52), r: Math.max(9.6, 10.6 * H / W) * zoom, z: 2.2, s: heroShift }); if (aim?.drag) return false;
  let d = 0; for (const i in goal) { const e = goal[i] - cam[i]; d = Math.max(d, Math.abs(e)); cam[i] += Math.abs(e) < .0015 ? e : e * k; } aimCam(cam.th, cam.ph, cam.r, cam.x, cam.z); E.shift = cam.s; E.focus = cam.r; return d > .0015;
}
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -.3), hitAt = new THREE.Vector3();
const spot = e => { aimCam(cam.th, cam.ph, cam.r, cam.x, cam.z); E.lens(); ray.setFromCamera(new THREE.Vector2(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2), camera); return ray.ray.intersectPlane(plane, hitAt); };
const touch = new Map(); let gap = 0;
canvas.onpointerdown = e => {
  wake(); canvas.setPointerCapture(e.pointerId); touch.set(e.pointerId, [e.clientX, e.clientY]); gap = 0; if (touch.size > 1) { if (aim?.drag) unaim(); return; } if (!answer || !spot(e)) return;
  const p = alive(S, S.turn).map(p => [Math.hypot(p.x - hitAt.x, p.z - hitAt.z), p]).sort((a, b) => a[0] - b[0])[0]; if (p && p[0] < .85) { choose(p[1], true); squeal(p[1]); }
};
canvas.onpointermove = e => {
  const t = touch.get(e.pointerId); if (!t) return; const dx = e.clientX - t[0], dy = e.clientY - t[1]; touch.set(e.pointerId, [e.clientX, e.clientY]);
  if (aim?.drag) { if (!spot(e)) return; const x = aim.p.x - hitAt.x, z = aim.p.z - hitAt.z, d = Math.hypot(x, z); aim.pow = Math.max(0, Math.min(1, (d - .3) / 1.7)); if (d > .2) aim.a = Math.atan2(z, x); say(`Power ${Math.round(aim.pow * 100)}%`); return showAim(); }
  if (touch.size === 1) { ang.th -= dx * .006; ang.ph = Math.max(.12, Math.min(1.25, ang.ph - dy * .005)); } else { const [a, b] = [...touch.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) zoom = Math.max(.4, Math.min(1.3, zoom * gap / g)); gap = g; }
};
canvas.onpointerup = canvas.onpointercancel = e => { touch.delete(e.pointerId); gap = 0; if (!aim?.drag) return; if (e.type === 'pointerup' && aim.pow > .06) fire(); else if (e.type === 'pointerup') choose(aim.p); else unaim(); };
canvas.addEventListener('wheel', e => { e.preventDefault(); zoom = Math.max(.4, Math.min(1.3, zoom * Math.exp(e.deltaY * .001))); }, { passive: false }); addEventListener('resize', layout);
$('sound').onclick = () => { wake(); loud = !loud; $('sound').textContent = loud ? 'Sound on' : 'Sound off'; $('sound').setAttribute('aria-pressed', loud); };
$('speed').onclick = () => { clockRate = clockRate === 1 ? 2 : 1; $('speed').lastChild.textContent = `${clockRate}x`; $('speed').setAttribute('aria-pressed', clockRate === 2); };
$('help').onclick = () => { $('rules').showModal(); $('rules').scrollTop = 0; }; $('shut').onclick = () => $('rules').close(); $('again').onclick = () => { $('rules').close(); menu(); };

/* ---------- Loop ---------- */
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame); const raw = now - last, dt = Math.min(raw, 60) / 1000 * clockRate; last = now; let busy = dirty; dirty = false;
  for (const m of [...moves]) { m.t += dt * 1000; const t = Math.min(1, m.t / m.ms); if (m.fn) { m.fn(t); busy = true; } if (t === 1) { moves.delete(m); m.done(); } }
  if (falls.size) { stepFalls(dt); busy = true; } if (sim) { stepSim(dt); busy = true; } if (stepBits(dt)) busy = true; if (moveCamera(Math.min(raw, 60) / 1000)) busy = true; if (busy) E.pace(raw); E.render(busy);
}
document.fonts.ready.then(() => layout()); window.ready = true;

const store = { get(k) { try { return JSON.parse(localStorage.getItem('sumosushi.' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('sumosushi.' + k, JSON.stringify(v)); } catch { } } };
// the match is kept on this device, so a closed page can go on where it was
addEventListener('pagehide', () => store.set('match', { match: saved, mode, wins })); document.addEventListener('visibilitychange', () => document.hidden && store.set('match', { match: saved, mode, wins })); const boot = d => { if (d?.wins) { mode = d.mode; wins = d.wins; } if (d?.match?.live) { S = d.match; place(); play(); } else menu(); layout(); Object.assign(cam, { r: rest * 1.1 }); };
boot(store.get('match')); requestAnimationFrame(frame);
