import * as THREE from 'three';
import { createEngine } from './engine.js';
import { makeDuck, makeDie, makeTub, makeTable, makeBoard, makeTiles, makeClutter, props, FACE, phys, mesh } from './models.js';

const $ = id => document.getElementById(id), END = 40, BACK = 8;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const rand = n => Math.floor(Math.random() * n), pick = a => a[rand(a.length)];

/* ---------- The rules of the board ---------- */
const DUCKS = [
  { name: 'Quacksalot', color: '#ffc400', hat: 'topper', brow: [.12, 0, .03] },
  { name: 'Beakatrice', color: '#f0527f', hat: 'crown', brow: [-.25] },
  { name: 'Chef Bill', color: '#35b6d6', hat: 'chef', brow: [.35] },
  { name: 'Olaf', color: '#8bc53f', hat: 'viking', brow: [.6] }
];
const KIND = {
  soap: { word: 'Soap', sub: '+3', bg: '#f4a3bd', ink: '#6d1737', tip: 'soap, slide 3 more', worth: 3 },
  banana: { word: 'Banana', sub: '−2', bg: '#ffd84a', ink: '#5a3b00', tip: 'banana, slip back 2', worth: -2 },
  toaster: { word: 'Toast', sub: '+6', bg: '#cf3a2b', ink: '#fff1dc', tip: 'toaster, launched 6 on', worth: 6 },
  nap: { word: 'Nap', sub: 'zzz', bg: '#33428a', ink: '#e6eaff', tip: 'nap, miss a turn', worth: -4 },
  mail: { word: 'Mail', sub: '?', bg: '#f08a4b', ink: '#4e1c04', tip: 'mail, who knows', worth: .6 },
  bread: { word: 'Bread', sub: '+1', bg: '#d9a566', ink: '#4a2508', tip: 'free bread', worth: 1.8 },
  swap: { word: 'Swap', sub: 'uh oh', bg: '#1f8079', ink: '#e9fffb', tip: 'swap places', worth: 0 },
  drain: { word: 'Drain', sub: '−8', bg: '#46555c', ink: '#f0f5f5', tip: 'drain, back 8', worth: -8 }
};
const AT = { 3: 'bread', 5: 'soap', 7: 'mail', 9: 'banana', 11: 'toaster', 13: 'nap', 15: 'bread', 18: 'mail', 20: 'swap', 22: 'drain', 24: 'soap', 26: 'mail', 27: 'bread', 29: 'banana', 31: 'toaster', 32: 'nap', 34: 'swap', 35: 'mail', 37: 'drain', 38: 'banana' };
const MAIL = [
  ['You inherited a pond. It turns out to be a puddle.', 'Forward 2', p => shift(p, 2)],
  ['Your taxes are due. You have no pockets.', 'Back 3', p => shift(p, -3)],
  ['A toddler picked you up and put you down somewhere else.', 'Swap with a random duck', p => swap(p, pick([0, 1, 2, 3].filter(q => q !== p)))],
  ['Free sample at the bakery. You took the whole tray.', 'Gain 2 bread', p => feed(p, 2)],
  ['Somebody called you a goose. The others are mortified for you.', 'Everyone else goes back 1', p => all(q => q !== p, -1)],
  ['You caught your reflection in the tap and stared for an hour.', 'Miss a turn', p => doze(p)],
  ['A strong wind from behind. It was not the wind.', 'Forward 4', p => shift(p, 4)],
  ['Anonymous complaint: the leader is "too smug".', 'Leading duck goes back 4', () => { const m = Math.max(...G.pos); return shift(G.pos.indexOf(m), -4); }],
  ['Someone pulled the plug to see what would happen.', 'Everyone goes back 2', () => all(() => true, -2)],
  ['You are now verified as a real duck. Congratulations.', 'Gain 1 bread, forward 1', p => { feed(p, 1); return shift(p, 1); }]
];
const SPOT = [];
for (const [r, k] of [[3, 1.065], [2, 1]]) {
  let x = -r, z = r;
  for (const [dx, dz] of [[1, 0], [0, -1], [-1, 0], [0, 1]]) for (let i = 0; i < r * 2; i++) { SPOT.push({ x: x * k, z: z * k }); x += dx; z += dz; }
}

let G = { pos: [0, 0, 0, 0], bread: [1, 1, 1, 1], skip: [0, 0, 0, 0], turn: 0, humans: 1, live: false }, saved = null;

/* ---------- Motion ---------- */
const moves = new Set(), clock = { fast: 1 };
const ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
const tween = (ms, fn) => new Promise(done => moves.add({ t: 0, ms: calm ? Math.min(ms, 260) : ms, fn, done }));
const wait = ms => new Promise(done => moves.add({ t: 0, ms, done, still: true }));
const mix = (a, b, t) => a + (b - a) * t;

/* ---------- Sound, made on the spot ---------- */
let ac, loud = true;
const wake = () => { try { ac ??= new AudioContext(); ac.resume(); } catch { } };
function tone(f0, f1, len, type = 'sine', vol = .15, at = 0) {
  if (!ac || !loud) return;
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0008, t + len);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len + .02);
}
function hiss(len, freq, vol = .3, at = 0) {
  if (!ac || !loud) return;
  const n = ac.sampleRate * len | 0, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; g.gain.value = vol; s.connect(f).connect(g).connect(ac.destination); s.start(ac.currentTime + at);
}
const squeak = (p = 0, v = .1) => { const k = [1, 1.25, .85, .65][p]; tone(620 * k, 1500 * k, .09, 'triangle', v); tone(1400 * k, 520 * k, .13, 'triangle', v * .8, .09); };
const clack = (v = .4) => { hiss(.05, 2400, v); hiss(.07, 700, v); };

/* ---------- Scene ---------- */
await Promise.race([Promise.all([document.fonts.load('40px Shrikhand', 'Soap+3−2')]).catch(() => { }), new Promise(r => setTimeout(r, 3500))]);
const canvas = $('view');
let E;
try { E = createEngine(canvas); } catch (e) { $('msg').textContent = 'This game needs 3D graphics (WebGL), which this browser has turned off.'; throw e; }
const { scene, camera, renderer } = E;
const plain = ['#f4f0e6', '#a9d3cf'];
const faces = SPOT.map((_, i) => AT[i] ? KIND[AT[i]] : i ? { bg: plain[(i + (i > 23)) % 2], ink: '#1f4c50' } : { word: 'Start', sub: 'go', bg: '#0f6f76', ink: '#fff3d6' });
const board = makeBoard(renderer), tub = makeTub(renderer);
tub.position.y = .06; tub.rotation.y = -.32;
scene.add(makeTable(renderer), board, tub, makeTiles(SPOT, faces), makeClutter());
for (const i in AT) { const o = props[AT[i]](), g = new THREE.Group(); g.add(o); g.position.set(SPOT[i].x + .27, .09, SPOT[i].z - .27); if (AT[i] === 'mail') g.scale.setScalar(.95); scene.add(g); }
const ducks = DUCKS.map(d => { const o = makeDuck(d.color, d.hat, d.brow); scene.add(o); return o; });
const dice = [makeDie('#c81f2d', '#fff8ec'), makeDie('#f6ecd4', '#16161a')];
dice.forEach((d, i) => { d.position.set(-.62 + i * 1.24, -.16, 4.85); d.quaternion.copy(faceUp(i ? 5 : 3, i ? -.5 : .35)); d.userData.die = i; scene.add(d); });
const rings = ['#ff5a4e', '#ffe9b8', '#ffd02e'].map(c => {
  const m = mesh(new THREE.TorusGeometry(.43, .05, 12, 56).rotateX(Math.PI / 2), phys({ color: c, emissive: c, emissiveIntensity: 1.5, roughness: .4 }));
  m.castShadow = false; m.visible = false; scene.add(m); return m;
});

/* Bits: splashes, bubbles, confetti */
const BITS = 220, bits = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), phys({ color: '#fff', roughness: .15, clearcoat: 1 }), BITS), bit = Array.from({ length: BITS }, () => ({ life: 0 })), M = new THREE.Matrix4(), TINT = new THREE.Color();
bits.frustumCulled = false; bits.castShadow = true; for (let i = 0; i < BITS; i++) { bits.setMatrixAt(i, M.makeScale(0, 0, 0)); bits.setColorAt(i, TINT.set('#fff')); } scene.add(bits);
let nextBit = 0;
function burst(x, y, z, n, colors, power = 3, size = .05, up = 4) {
  if (calm) n = Math.min(n, 12);
  while (n--) {
    const i = nextBit++ % BITS, a = Math.random() * 6.28, p = Math.sqrt(Math.random()) * power;
    bit[i] = { life: 1.6, x, y, z, vx: Math.cos(a) * p, vz: Math.sin(a) * p, vy: up * (.5 + Math.random() * .7), r: size * (.4 + Math.random()) };
    bits.setColorAt(i, TINT.set(pick(colors)));
  }
  bits.instanceColor.needsUpdate = true;
}
function stepBits(dt) {
  let any = false;
  bit.forEach((b, i) => {
    if (b.life <= 0) return;
    any = true; b.life -= dt; b.vy -= 10 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    const floor = Math.max(Math.abs(b.x), Math.abs(b.z)) < 4 ? .08 : -.42;
    if (b.y < floor + b.r) { b.y = floor + b.r; b.vy *= -.35; b.vx *= .7; b.vz *= .7; }
    const s = b.life > 0 ? b.r * Math.min(1, b.life * 3) : 0; bits.setMatrixAt(i, M.makeScale(s, s, s).setPosition(b.x, b.y, b.z));
  });
  if (any) bits.instanceMatrix.needsUpdate = true;
  return any;
}

/* ---------- Where ducks stand ---------- */
const TOP = .09, spare = [[-.23, -.2], [.23, -.2], [-.23, .24], [.23, .24]];
function stand(p, at = G.pos[p]) {
  if (at >= END) { const k = G.pos.filter((v, q) => v >= END && q < p).length; return { x: .15 + k * .3, y: .66, z: .05 }; }
  const here = [0, 1, 2, 3].filter(q => G.pos[q] === at || q === p), s = SPOT[at];
  if (here.length < 2) return { x: s.x, y: TOP, z: s.z };
  const o = here.length === 2 ? [[-.24, 0], [.24, .06]][here.indexOf(p)] : spare[here.indexOf(p)];
  return { x: s.x + o[0], y: TOP, z: s.z + o[1] };
}
const heading = at => { const a = SPOT[Math.min(at, 39)], b = at >= 39 ? { x: 0, z: 0 } : SPOT[at + 1]; return Math.atan2(-(b.z - a.z), b.x - a.x); };
const turnTo = (o, y) => { const a = o.rotation.y; let d = (y - a) % 6.2832; if (d > Math.PI) d -= 6.2832; if (d < -Math.PI) d += 6.2832; return t => o.rotation.y = a + d * t; };
function place() { ducks.forEach((o, p) => { Object.assign(o.position, stand(p)); o.rotation.set(0, heading(G.pos[p]), 0); o.scale.setScalar(1); const b = o.userData.body; b.rotation.set(G.skip[p] ? 1.35 : 0, 0, 0); b.position.set(0, G.skip[p] ? .2 : 0, 0); b.scale.setScalar(1); }); }
/* One arc from where a duck is to where it should stand */
function fly(p, ms, high, { spin = 0, flip = 0, at } = {}) {
  const o = ducks[p], b = o.userData.body, a = o.position.clone(), z = stand(p, at), face = turnTo(o, heading(at ?? G.pos[p])), y0 = o.rotation.y;
  return tween(ms, t => {
    const e = high > .6 || ms > 500 ? t : ease(t);
    o.position.set(mix(a.x, z.x, e), mix(a.y, z.y, e) + 4 * high * t * (1 - t), mix(a.z, z.z, e)); face(Math.min(1, t * 1.6));
    if (spin) o.rotation.y += spin * Math.PI * 2 * ease(t);
    b.rotation.z = -flip * Math.PI * 2 * t; b.position.y = flip ? .35 * Math.sin(Math.PI * t) : 0;
    const s = t < .15 ? 1 - .22 * (t / .15) : t < .3 ? mix(.78, 1.12, (t - .15) / .15) : t > .85 ? mix(1.08, .86, (t - .85) / .15) : 1.1;
    b.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
  }).then(() => { b.scale.setScalar(1); b.rotation.set(G.skip[p] ? 1.35 : 0, 0, 0); b.position.y = G.skip[p] ? .2 : 0; });
}
const settle = () => Promise.all(ducks.map((o, p) => { const s = stand(p); return Math.hypot(o.position.x - s.x, o.position.z - s.z) > .02 ? fly(p, 220, .12) : 0; }));

/* ---------- Things that happen to ducks ---------- */
async function shift(p, n, how = 'hop') {
  const to = Math.min(END, Math.max(0, G.pos[p] + n)), step = Math.sign(n);
  if (how === 'hop') while (G.pos[p] !== to) {
    G.pos[p] += step; squeak(p, .05); await fly(p, 240, .34); clack(.08);
    if (G.pos[p] === END) burst(.2, .9, 0, 110, ['#ffffff', '#c9f4f8', '#8fe0ea'], 2.4, .06, 5.5), hiss(.9, 900, .6), squeak(p, .16);
  } else {
    G.pos[p] = to;
    if (how === 'slide') { hiss(.7, 3000, .15); tone(500, 1300, .6, 'sine', .08); await fly(p, 800, .02, { spin: 1 }); }
    if (how === 'slip') { tone(1200, 240, .5, 'sine', .12); await fly(p, 750, .45, { spin: 1, flip: -1 }); clack(.2); }
    if (how === 'launch') { tone(180, 900, .16, 'square', .06); hiss(.12, 900, .5); await fly(p, 1250, 2.5, { flip: 2 }); clack(.35); squeak(p); }
    if (how === 'bump') { squeak(p, .16); await fly(p, 620, 1.1, { flip: -1, spin: 1 }); }
  }
  view();
}
const all = (who, n) => Promise.all([0, 1, 2, 3].filter(q => who(q) && G.pos[q] < END).map(q => shift(q, n)));
function feed(p, n) { G.bread[p] += n; tone(660, 880, .12, 'triangle', .1); tone(880, 1320, .16, 'triangle', .1, .1); const o = ducks[p].position; burst(o.x, .7, o.z, 14, ['#d99a4e', '#f0d3a0'], 1.2, .04, 2.5); view(); return wait(450); }
async function doze(p) { G.skip[p] = 1; tone(300, 90, .9, 'sine', .12); const b = ducks[p].userData.body; await tween(500, t => { b.rotation.x = 1.35 * ease(t); b.position.y = .2 * ease(t); }); view(); }
async function getUp(p) { G.skip[p] = 0; const b = ducks[p].userData.body; await tween(320, t => { b.rotation.x = 1.35 * (1 - ease(t)); b.position.y = .2 * (1 - ease(t)); }); view(); }
async function swap(p, q) {
  [G.pos[p], G.pos[q]] = [G.pos[q], G.pos[p]]; squeak(p); squeak(q);
  await Promise.all([fly(p, 1000, 1.7, { spin: 1 }), fly(q, 1000, .8, { spin: -1 })]); clack(.2); view();
}
async function flush(p) {
  const o = ducks[p]; tone(500, 70, 1, 'sawtooth', .04); hiss(1, 500, .4);
  const s = SPOT[G.pos[p]], hx = s.x + .27, hz = s.z - .27, a = o.position.clone(), y = o.rotation.y;
  await tween(1000, t => { const k = 1 - ease(t), w = t * 12; o.position.set(hx + (a.x - hx) * k * Math.cos(w) - (a.z - hz) * k * Math.sin(w), a.y, hz + (a.z - hz) * k * Math.cos(w) + (a.x - hx) * k * Math.sin(w)); o.rotation.y = y + t * 16; o.scale.setScalar(Math.max(.01, k)); });
  G.pos[p] = Math.max(0, G.pos[p] - BACK); const z = stand(p);
  await wait(300); o.position.set(z.x, z.y, z.z); o.rotation.y = heading(G.pos[p]); burst(z.x, .2, z.z, 40, ['#ffffff', '#bfeef2'], 1.4, .045, 4); hiss(.4, 1200, .4); squeak(p);
  await tween(350, t => { o.scale.setScalar(Math.max(.01, t * (1 + .5 * Math.sin(t * Math.PI)))); }); o.scale.setScalar(1); view();
}
const rival = p => {
  const o = [0, 1, 2, 3].filter(q => q !== p), up = o.filter(q => G.pos[q] > G.pos[p]).sort((a, b) => G.pos[a] - G.pos[b]);
  return up.length ? up[0] : o.sort((a, b) => G.pos[b] - G.pos[a])[0];
};
async function trigger(p) {
  const k = AT[G.pos[p]], n = DUCKS[p].name;
  if (!k) return;
  if (k === 'soap') { say(`${n} steps on the soap. Dignity: gone. Tiles gained: 3.`); await shift(p, 3, 'slide'); }
  if (k === 'banana') { say(`${n} finds a banana the traditional way.`); await shift(p, -2, 'slip'); }
  if (k === 'toaster') { say(`Ding! ${n} is done on both sides.`); await wait(350); await shift(p, 6, 'launch'); }
  if (k === 'nap') { say(`${n} closes one eye. Then the other. Miss a turn.`); await doze(p); }
  if (k === 'bread') { say(`${n} pockets a slice of bread. Ducks have pockets now.`); await feed(p, 1); }
  if (k === 'drain') { say(`${n} asks what this hole is for.`); await flush(p); }
  if (k === 'swap') { const q = rival(p); say(`${n} looks in the mirror and sees ${DUCKS[q].name}. They swap.`); await wait(500); await swap(p, q); }
  if (k === 'mail') {
    const [text, does, act] = pick(MAIL), card = $('mail'); say(`${n} has mail.`);
    card.querySelector('p').textContent = text; card.querySelector('b').textContent = does; card.hidden = false; hiss(.2, 4000, .2);
    if (p < G.humans) await ask([{ label: 'Accept your fate', go: true }]); else await wait(2600);
    card.hidden = true; await act(p);
  }
  await wait(350);
}

/* ---------- Dice ---------- */
function faceUp(n, yaw) { return new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw).multiply(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(...FACE[n]), new THREE.Vector3(0, 1, 0))); }
function roll(vals) {
  return Promise.all(dice.map((d, i) => {
    const x1 = -.62 + i * 1.24 + (Math.random() - .5) * .3, z1 = 4.85 + (Math.random() - .5) * .2, x0 = 4.8 + i * .7, z0 = 6.2, end = faceUp(vals[i], (Math.random() - .5) * 1.2);
    const ax = new THREE.Vector3(Math.random() - .5, Math.random() - .5, 1).normalize(), q = new THREE.Quaternion(), hits = [.42, .68, .85];
    let h = 0;
    return tween(1150 + i * 130, t => {
      const e = 1 - (1 - t) ** 2.2, seg = t < .42 ? 1.7 * (1 - (t / .42) ** 2) : t < .68 ? .75 * Math.sin((t - .42) / .26 * Math.PI) : t < .85 ? .25 * Math.sin((t - .68) / .17 * Math.PI) : 0;
      d.position.set(mix(x0, x1, e), -.16 + seg, mix(z0, z1, e));
      d.quaternion.copy(end).premultiply(q.setFromAxisAngle(ax, 13 * (1 - Math.min(1, t / .88)) ** 1.5));
      if (t > hits[h]) { clack(.5 - h * .14); h++; }
    });
  }));
}

/* ---------- Panel ---------- */
const say = t => { $('msg').textContent = t; };
let answer = null, keys = false;
addEventListener('keydown', () => keys = true, true); addEventListener('pointerdown', () => keys = false, true);
function ask(list) {
  return new Promise(done => {
    const box = $('acts'), had = keys;
    answer = i => { if (!list[i]) return; answer = null; box.replaceChildren(); rings.forEach(r => r.visible = false); dirty = true; layout(); done(list[i].value ?? i); };
    box.replaceChildren(...list.map((o, i) => {
      const b = document.createElement('button');
      if (o.go) { b.className = 'go'; b.textContent = o.label; }
      else { const n = document.createElement('i'), s = document.createElement('span'), m = document.createElement('small'); n.className = o.cls; n.textContent = o.n; s.textContent = o.label; m.textContent = o.tip; s.append(m); b.append(n, s); }
      b.onclick = () => { wake(); answer?.(i); }; return b;
    }));
    if (had) box.firstChild.focus({ preventScroll: true });
    layout();
  });
}
const icon = c => `<svg viewBox="0 0 34 34" aria-hidden="true"><path fill="${c}" d="M4 17c3 2 7 2 9-1a8 8 0 1 1 13-3c4 3 5 8 2 12-3 5-19 6-23-1-2-3-2-5-1-7z"/><path fill="#f26a12" d="M25 9l6 1c1 2-3 4-7 3z"/><circle cx="21" cy="9" r="1.7" fill="#111"/></svg>`;
$('who').innerHTML = DUCKS.map(d => `<li>${icon(d.color)}<b>${d.name}</b><span></span></li>`).join('');
function view() {
  [...$('who').children].forEach((li, p) => { li.className = p === G.turn ? 'on' : ''; li.lastChild.textContent = `${G.pos[p] >= END ? 'In the bath' : `Tile\u00a0${G.pos[p]}`}, ${G.bread[p]}\u00a0bread`; });
}

/* ---------- A turn ---------- */
const landing = (p, n) => {
  const to = Math.min(END, G.pos[p] + n), k = AT[to], hit = to < END ? [0, 1, 2, 3].filter(q => q !== p && G.pos[q] === to) : [];
  let worth = n + (k ? KIND[k].worth : 0) + hit.length * 3; if (k === 'swap') worth = n + (G.pos[rival(p)] - to); if (to === END) worth = 99;
  return { to, worth, tip: [to === END ? 'into the bath!' : `tile ${to}`, hit.length && `bumps ${hit.map(q => DUCKS[q].name).join(' and ')}`, k && KIND[k].tip].filter(Boolean).join(', ') };
};
async function turn(p) {
  const n = DUCKS[p].name, me = p < G.humans; saved = JSON.parse(JSON.stringify(G)); view();
  if (G.skip[p]) { say(`${n} is still snoring.`); await wait(1100); await getUp(p); return; }
  if (me) { say(G.humans > 1 ? `${n}, it's your turn.` : G.pos[0] ? 'Your turn.' : `You are ${n}, the duck with the monocle. Four ducks, one bath.`); await ask([{ label: 'Roll the dice', go: true }]); }
  else { say(`${n} shakes the dice with no hands.`); await wait(500); }
  const [a, b] = [rand(6) + 1, rand(6) + 1], twin = a === b; await roll([a, b]);
  const list = [{ n: a, cls: 'r' }]; if (!twin) list.push({ n: b, cls: '' });
  if (twin || G.bread[p]) list.push({ n: a + b, cls: 's', cost: twin ? 0 : 1 });
  list.forEach(o => { const l = landing(p, o.n); Object.assign(o, l, { value: o, label: `Move ${o.n}${o.cost ? ' for 1 bread' : o.cls === 's' ? ', free' : ''}` }); });
  let c;
  if (me) {
    say(twin ? `Double ${a}! Move both dice for free if you like.` : G.bread[p] ? 'Pick a die, or spend bread to move both.' : 'Pick a die. No bread left to move both.');
    list.forEach((o, i) => { const r = rings[o.cls === 's' ? 2 : i], s = o.to < END ? SPOT[o.to] : { x: 0, z: 0 }; r.position.set(s.x, o.to < END ? .11 : 1.1, s.z); r.visible = true; r.userData.pick = i; }); dirty = true;
    c = await ask(list); say(pick([`${c.n} it is. Off you waddle.`, `${c.n}. Bold. Wet. Noted.`, `${c.n} tiles, tiny orange feet.`]));
  } else { await wait(500); c = list.reduce((x, y) => y.worth - (y.cost ? 2.2 : 0) > x.worth - (x.cost ? 2.2 : 0) ? y : x); say(`${n} picks ${c.n}${c.cost ? ' and pays in bread' : ''}.`); }
  if (c.cost) { G.bread[p]--; view(); }
  follow = p; await shift(p, c.n); if (over()) return;
  const hit = [0, 1, 2, 3].filter(q => q !== p && G.pos[q] === G.pos[p]);
  if (hit.length) { say(`${n} sits on ${hit.map(q => DUCKS[q].name).join(' and ')}. Squeak.`); await Promise.all(hit.map(q => { if (G.skip[q]) G.skip[q] = 0; return shift(q, -3, 'bump'); })); }
  await settle(); await trigger(p); await settle(); if (!over()) follow = -1;
}
const over = () => G.pos.some(v => v >= END);
let run = 0;
async function play() {
  const id = ++run; hero = false; $('panel').className = ''; $('extra').replaceChildren(); $('who').hidden = false; view(); layout();
  while (id === run) { await turn(G.turn); if (over()) return finish(); await wait(250); G.turn = (G.turn + 1) % 4; }
}
async function finish() {
  saved = null; const w = G.pos.findIndex(v => v >= END); follow = w; view();
  say(w < G.humans ? (G.humans > 1 ? `${DUCKS[w].name} wins the bath and will not be sharing it.` : 'You win! The water is lukewarm and it is all yours.') : `${DUCKS[w].name} wins. You may use the bath after, if there is any water left.`);
  [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .3, 'triangle', .12, i * .13));
  for (let i = 0; i < 3; i++) { burst(0, 1.6, 0, 60, DUCKS.map(d => d.color), 3.2, .055, 6); await wait(500); }
  const o = document.createElement('ol'); [0, 1, 2, 3].sort((a, b) => G.pos[b] - G.pos[a]).forEach(p => { const l = document.createElement('li'), b = document.createElement('b'), s = document.createElement('span'); b.textContent = DUCKS[p].name; s.textContent = G.pos[p] >= END ? 'In the bath' : `${END - G.pos[p]} tiles short`; l.append(b, s); o.append(l); });
  $('extra').replaceChildren(o); layout(); await ask([{ label: 'Play again', go: true }]); menu();
}
function reset() { moves.clear(); run++; answer = null; follow = -1; rings.forEach(r => r.visible = false); $('mail').hidden = true; $('acts').replaceChildren(); dirty = true; }
async function menu() {
  reset(); const h = G.humans; G = { pos: [0, 0, 0, 0], bread: [1, 1, 1, 1], skip: [0, 0, 0, 0], turn: 0, humans: h, live: false }; saved = null; place();
  ducks.forEach((o, p) => { o.position.set(SPOT[p].x, TOP, SPOT[p].z); o.rotation.y = -1.05 - p * .13; });
  hero = true; $('panel').className = 'start'; $('who').hidden = true; say('Four rubber ducks. One bath. Roll two dice, pick one, and try not to step on the soap.');
  $('extra').innerHTML = `<fieldset><legend>How many people are playing? The computer plays the other ducks.</legend>${[1, 2, 3, 4].map(n => `<label><input type="radio" name="n" id="n${n}" value="${n}" ${n === h ? 'checked' : ''}>${n === 1 ? 'Just me' : n + ' people'}</label>`).join('')}</fieldset>`;
  $('extra').onchange = e => { if (e.target.name === 'n') G.humans = +e.target.value; };
  layout(); await ask([{ label: 'Start the race', go: true }]); G.live = true; hero = false; ducks.forEach((_, p) => squeak(p, .06)); await Promise.all(ducks.map((_, p) => fly(p, 500 + p * 90, .7))); play();
}

/* ---------- Camera ---------- */
let W = 1, H = 1, dirty = true, follow = -1, hero = false, rest = 22, zoom = 1, ang = { th: .2, ph: .82 };
const cam = { th: .55, ph: .98, r: 30, x: 0, z: 0, s: 0 }, look = new THREE.Vector3(), tmp = new THREE.Vector3();
const EDGE = [[-4, 0, 4], [4, 0, 4], [4, 0, -4], [-4, 0, -4], [-3.3, .9, -3.3], [3.3, .9, -3.3], [-1, -.4, 5.3], [1, -.4, 5.3], [0, 1.7, 0]].map(p => new THREE.Vector3(...p));
const aim = (th, ph, r, x, z) => { look.set(x, 0, z); camera.position.set(x + Math.sin(th) * Math.sin(ph) * r, Math.cos(ph) * r, z + Math.cos(th) * Math.sin(ph) * r); camera.lookAt(look); camera.updateMatrixWorld(); };
let shiftGoal = 0, heroShift = 0;
function layout() {
  const w = innerWidth, h = innerHeight; if (w !== W || h !== H) { W = w; H = h; E.resize(w, h); }
  const top = document.querySelector('header').getBoundingClientRect().bottom + 6, bot = H - $('panel').getBoundingClientRect().top + 8, free = Math.max(.35, 1 - (top + bot) / H), mid = (bot - top) / H;
  let lo = 8, hi = 70, y0, y1; E.shift = 0;
  for (let i = 0; i < 18; i++) {
    const r = (lo + hi) / 2; aim(ang.th, ang.ph, r, 0, .3); E.lens(); let mx = 0; y0 = 9; y1 = -9;
    for (const p of EDGE) { E.project(p, tmp); mx = Math.max(mx, Math.abs(tmp.x)); y0 = Math.min(y0, tmp.y); y1 = Math.max(y1, tmp.y); }
    mx < .97 && (y1 - y0) / 2 < free ? hi = r : lo = r;
  }
  rest = hi; shiftGoal = mid - (y0 + y1) / 2; heroShift = mid - .1; dirty = true;
}
function moveCamera(dt) {
  const f = follow >= 0 && !calm ? ducks[follow].position : null, k = 1 - Math.exp(-dt * (f ? 2.6 : 3.4));
  const goal = { th: ang.th, ph: ang.ph, r: rest * zoom * (f ? .74 : 1), x: f ? f.x * .62 : 0, z: f ? f.z * .62 + .1 : .3, s: shiftGoal * (f ? .8 : 1) };
  if (hero) Object.assign(goal, { th: ang.th + .08, ph: Math.min(1.35, ang.ph + .42), r: Math.max(9.4, 9.6 * H / W) * zoom, x: -1.55, z: 3.1, s: heroShift });
  let d = 0; for (const i in goal) { const e = goal[i] - cam[i]; d = Math.max(d, Math.abs(e)); cam[i] += Math.abs(e) < .0015 ? e : e * k; }
  aim(cam.th, cam.ph, cam.r, cam.x, cam.z); E.shift = cam.s; E.focus = cam.r; return d > .0015;
}
const touch = new Map(); let gap = 0, dragged = 0;
canvas.onpointerdown = e => { wake(); canvas.setPointerCapture(e.pointerId); touch.set(e.pointerId, [e.clientX, e.clientY]); gap = 0; if (touch.size === 1) dragged = 0; };
canvas.onpointermove = e => {
  const t = touch.get(e.pointerId); if (!t) return;
  const dx = e.clientX - t[0], dy = e.clientY - t[1]; touch.set(e.pointerId, [e.clientX, e.clientY]); dragged += Math.abs(dx) + Math.abs(dy);
  if (touch.size === 1) { ang.th = Math.max(-1.3, Math.min(1.3, ang.th - dx * .006)); ang.ph = Math.max(.15, Math.min(1.22, ang.ph - dy * .005)); }
  else { const [a, b] = [...touch.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) zoom = Math.max(.35, Math.min(1.25, zoom * gap / g)); gap = g; }
};
canvas.onpointerup = canvas.onpointercancel = e => {
  touch.delete(e.pointerId); gap = 0; if (dragged > 8 || e.type !== 'pointerup' || !answer) return;
  aim(cam.th, cam.ph, cam.r, cam.x, cam.z); E.lens(); let o = E.pick(e.clientX, e.clientY, [...rings.filter(r => r.visible), ...dice]); const choosing = rings.some(r => r.visible);
  while (o && o.userData.pick === undefined && o.userData.die === undefined) o = o.parent;
  if (!o) return; const bs = $('acts').children;
  if (!choosing) { if (o.userData.die !== undefined && G.live && !over() && $('mail').hidden) answer(0); }
  else answer(o.userData.pick ?? (rings[1].visible ? o.userData.die : 0));
};
canvas.addEventListener('wheel', e => { e.preventDefault(); zoom = Math.max(.35, Math.min(1.25, zoom * Math.exp(e.deltaY * .001))); }, { passive: false });
addEventListener('resize', layout);
$('sound').onclick = () => { wake(); loud = !loud; $('sound').textContent = loud ? 'Sound on' : 'Sound off'; $('sound').setAttribute('aria-pressed', loud); };
$('speed').onclick = () => { clock.fast = clock.fast === 1 ? 2 : 1; $('speed').lastChild.textContent = `${clock.fast}x`; $('speed').setAttribute('aria-pressed', clock.fast === 2); };
$('help').onclick = () => { $('rules').showModal(); $('rules').scrollTop = 0; }; $('shut').onclick = () => $('rules').close(); $('again').onclick = () => { $('rules').close(); menu(); };

/* ---------- Loop ---------- */
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const raw = now - last, dt = Math.min(raw, 60) / 1000 * clock.fast; last = now; let busy = dirty; dirty = false;
  for (const m of [...moves]) {
    m.t += dt * 1000; const t = Math.min(1, m.t / m.ms); if (!m.still) { m.fn(t); busy = true; }
    if (t === 1) { moves.delete(m); m.done(); }
  }
  if (stepBits(dt)) busy = true;
  if (moveCamera(Math.min(raw, 60) / 1000)) busy = true;
  if (busy) { tub.userData.rip.offset.x += dt * .012; tub.userData.rip.offset.y += dt * .008; E.pace(raw); }
  E.render(busy);
}
place(); layout(); Object.assign(cam, { r: rest * 1.25, s: shiftGoal });
window.ready = true; 
const store = { get(k) { try { return JSON.parse(localStorage.getItem('bathorbust.' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('bathorbust.' + k, JSON.stringify(v)); } catch { } } };
// the race is kept on this device, so a closed page can go on where it was
addEventListener('pagehide', () => store.set('race', { game: saved, humans: G.humans })); document.addEventListener('visibilitychange', () => document.hidden && store.set('race', { game: saved, humans: G.humans }));
const boot = d => { if (d?.humans) G.humans = d.humans; if (d?.game?.live) { G = d.game; place(); play(); } else menu(); };
boot(store.get('race'));
requestAnimationFrame(frame);
