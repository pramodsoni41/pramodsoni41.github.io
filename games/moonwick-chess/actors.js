// Characters, built from simple shapes. This file holds the garden cast; other casts add themselves with Cast.theme (see theme-*.js).
// Every character is a list of coloured shapes. Each has moving parts (body, head, arms, wings, feet),
// and keeps the list of shapes it was made from so that it can break into exactly those pieces.
{
  THREE.ColorManagement.legacyMode = false; THREE.ColorManagement.enabled = true; // colours are written as sRGB and lit in linear light
  const T = THREE, geo = {
    S: new T.SphereGeometry(1, 20, 14), s: new T.SphereGeometry(1, 10, 7), C: new T.CylinderGeometry(1, 1, 1, 18), K: new T.ConeGeometry(1, 1, 18),
    B: new T.BoxGeometry(1, 1, 1), T: new T.TorusGeometry(1, .22, 7, 20), U: new T.CylinderGeometry(.72, 1, 1, 18), D: new T.DodecahedronGeometry(1),
    H: new T.SphereGeometry(1, 22, 9, 0, Math.PI * 2, 0, Math.PI * .55), O: new T.OctahedronGeometry(1), R: new T.TorusGeometry(1, .48, 14, 28)
  };
  const DARK = '#2b1a2e';

  // Shape list for a character: [part, shape, colour, x, y, z, sx, sy, sz, rx, ry, rz], positions relative to the part's hinge.
  function pen(c) {
    const L = [], H = { body: [0, .1, 0] };
    const p = (part, g, col, x, yy, z, sx, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => L.push([part, g, col, x, yy, z, sx, sy, sz, rx, ry, rz]);
    const eyes = (part, yy, z, gap, r) => { for (const s of [-1, 1]) { p(part, 's', DARK, s * gap, yy, z, r, r * 1.25, r * .6); p(part, 's', '#ffffff', s * gap + r * .3, yy + r * .5, z + r * .5, r * .36); p(part, 's', c.blush, s * gap * 1.65, yy - r * 1.5, z - r * .55, r * .95, r * .55, r * .4); } };
    const feet = (gap, r, col) => { H.footL = [gap, .07, .03]; H.footR = [-gap, .07, .03]; for (const f of ['footL', 'footR']) p(f, 'S', col, 0, 0, .03, r, r * .7, r * 1.35); };
    const base = r => { p('stand', 'C', c.deep, 0, .02, 0, r, .04, r); p('stand', 'T', c.trim, 0, .035, 0, r * .96, r * .96, .06, Math.PI / 2); H.stand = [0, 0, 0]; };
    // Rotation that points a cone or cylinder along a direction
    const aim = (x, yy, z) => { const e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(x, yy, z).normalize())); return [e.x, e.y, e.z]; };
    const crown = (yy, z, r) => { H.crown = [0, yy, z]; p('crown', 'C', c.trim, 0, .03, 0, r, .08, r); for (let i = 0; i < 6; i++) { const a = i * 1.047; p('crown', 'K', c.trim, Math.sin(a) * r * .85, .12, Math.cos(a) * r * .85, .035, .12, .035); p('crown', 's', c.sec, Math.sin(a) * r * .85, .19, Math.cos(a) * r * .85, .025); } };
    return { L, H, p, eyes, feet, base, aim, crown, DARK };
  }
  function garden(y, c, { L, H, p, eyes, feet, base }) {
    if (y === 1) { // Sproutling: a mushroom-capped apprentice with a wooden mallet
      base(.27); feet(.09, .08, c.deep);
      p('body', 'S', c.main, 0, .14, 0, .18, .2, .17); p('body', 'T', c.sec, 0, .25, 0, .13, .13, .16, Math.PI / 2);
      H.head = [0, .36, 0]; p('head', 'S', c.face, 0, .08, 0, .17, .15, .16); eyes('head', .08, .15, .065, .026);
      p('head', 'H', c.sec, 0, .13, 0, .29, .23, .29); p('head', 'C', c.cloth, 0, .115, 0, .25, .025, .25);
      [[0, .345, .06, .06], [.17, .26, .11, .05], [-.16, .27, .12, .045], [.05, .25, -.22, .055], [-.2, .24, -.09, .04]].forEach(q => p('head', 's', c.main, q[0], q[1], q[2], q[3]));
      H.armR = [-.17, .33, .02]; p('armR', 'S', c.main, -.03, -.05, .03, .05, .08, .05); p('armR', 'C', '#9a6038', -.05, .06, .1, .018, .32, .018); p('armR', 'C', '#c98a52', -.05, .23, .1, .065, .17, .065, 0, 0, Math.PI / 2); p('armR', 'C', c.trim, -.05, .23, .1, .068, .03, .068, 0, 0, Math.PI / 2);
      H.armL = [.17, .33, .02]; p('armL', 'S', c.main, .03, -.05, .03, .05, .08, .05);
    } else if (y === 2) { // Bramble hare: a leaping hare with a thorn lance
      base(.33); feet(.13, .11, c.main);
      p('body', 'S', c.main, 0, .22, -.02, .23, .27, .22); p('body', 'S', c.sec, 0, .25, .03, .21, .2, .2); p('body', 'S', '#ffffff', 0, .16, -.25, .09);
      p('body', 'O', c.trim, 0, .28, .235, .06, .08, .03);
      H.head = [0, .55, .04]; p('head', 'S', c.main, 0, .12, .02, .2, .18, .2); p('head', 'S', c.face, 0, .07, .15, .11, .085, .1); p('head', 's', c.blush, 0, .11, .25, .03, .022, .02); eyes('head', .15, .19, .1, .032);
      for (const s of [-1, 1]) { p('head', 'S', c.main, s * .09, .43, -.04, .058, .23, .04, -.12, 0, -s * .14); p('head', 'S', c.blush, s * .092, .43, 0, .033, .17, .022, -.12, 0, -s * .14); }
      p('head', 'T', c.trim, 0, .22, 0, .165, .165, .13, Math.PI / 2 - .15);
      H.armR = [-.23, .42, .03]; p('armR', 'S', c.main, -.02, -.06, .04, .06, .1, .06); p('armR', 'C', '#7a4a34', -.04, -.02, .2, .022, .8, .022, Math.PI / 2); p('armR', 'K', c.trim, -.04, -.02, .7, .06, .24, .06, Math.PI / 2); p('armR', 'K', c.sec, -.04, -.02, .53, .09, .12, .09, -Math.PI / 2);
      H.armL = [.23, .42, .03]; p('armL', 'S', c.main, .02, -.06, .04, .06, .1, .06); p('armL', 'C', c.sec, .07, -.08, .1, .15, .04, .15, 0, 0, Math.PI / 2); p('armL', 's', c.trim, .1, -.08, .1, .05);
    } else if (y === 3) { // Wax sage: a living candle that throws its own flame
      base(.3); p('body', 'U', c.main, 0, .24, 0, .23, .5, .23); p('body', 'S', c.main, 0, 0, 0, .27, .07, .27);
      [[.17, .36, .12, .12], [-.19, .33, .07, .15], [.08, .38, -.18, .13], [-.09, .37, .18, .08]].forEach(q => p('body', 's', c.cloth, q[0], q[1], q[2], .045, q[3], .045));
      p('body', 'T', c.sec, 0, .45, 0, .19, .19, .3, Math.PI / 2); p('body', 'B', c.sec, .08, .33, .2, .09, .24, .025, -.12);
      H.head = [0, .58, 0]; p('head', 'S', c.main, 0, .13, 0, .18, .2, .17); eyes('head', .14, .16, .07, .028); p('head', 'S', '#ffffff', 0, .015, .13, .1, .12, .06); p('head', 'T', c.trim, .07, .14, .175, .05, .05, .03);
      p('head', 'C', c.cloth, 0, .3, 0, .14, .06, .14); p('head', 'C', DARK, 0, .36, 0, .012, .08, .012);
      H.flame = [0, .98, 0]; p('flame', 'S', '#ff9a2e', 0, .07, 0, .065, .1, .065); p('flame', 'K', '#ffb13d', 0, .17, 0, .05, .13, .05); p('flame', 'S', '#fff3b8', 0, .055, .025, .036, .055, .05);
      H.armR = [-.21, .5, .03]; p('armR', 'S', c.sec, -.03, -.07, .04, .06, .11, .06); p('armR', 'C', '#9a6038', -.06, .02, .12, .02, .74, .02); p('armR', 'O', c.glow, -.06, .46, .12, .07, .1, .07);
      H.armL = [.21, .5, .03]; p('armL', 'S', c.sec, .03, -.07, .04, .06, .11, .06);
    } else if (y === 4) { // Kettle golem: a teapot on stout legs
      base(.35); feet(.16, .12, c.deep);
      p('body', 'S', c.main, 0, .34, 0, .34, .32, .32); p('body', 'T', c.sec, 0, .34, 0, .335, .33, .25, Math.PI / 2); eyes('body', .4, .3, .115, .038); p('body', 's', DARK, 0, .315, .325, .035, .022, .02);
      for (let i = 0; i < 6; i++) { const a = i * 1.047 + .52; p('body', 's', c.trim, Math.sin(a) * .325, .2, Math.cos(a) * .305, .035); }
      p('body', 'C', c.sec, -.37, .4, 0, .065, .3, .065, 0, 0, .75); p('body', 'C', c.trim, -.475, .51, 0, .08, .05, .08, 0, 0, .75); p('body', 'T', c.sec, .38, .36, 0, .14, .16, .2);
      H.head = [0, .63, 0]; p('head', 'S', c.sec, 0, .01, 0, .22, .085, .22); p('head', 'T', c.trim, 0, 0, 0, .215, .215, .12, Math.PI / 2); p('head', 'S', c.trim, 0, .13, 0, .065);
      H.armR = [-.28, .24, .16]; p('armR', 'S', c.deep, 0, -.03, .07, .1); H.armL = [.28, .24, .16]; p('armL', 'S', c.deep, 0, -.03, .07, .1);
    } else if (y === 5) { // Moth empress: velvet wings, a fluffy ruff and a star wand
      base(.33); p('body', 'K', c.sec, 0, .26, 0, .29, .62, .29); p('body', 'T', c.trim, 0, .03, 0, .27, .27, .2, Math.PI / 2); p('body', 'S', c.main, 0, .42, 0, .14, .17, .13);
      for (let i = 0; i < 9; i++) { const a = i * .698; p('body', 's', '#ffffff', Math.sin(a) * .13, .57, Math.cos(a) * .12, .075, .06, .075); }
      H.head = [0, .72, 0]; p('head', 'S', c.face, 0, .13, 0, .175, .17, .165); p('head', 'S', c.main, 0, .19, -.04, .185, .15, .165); eyes('head', .12, .155, .072, .033);
      for (const s of [-1, 1]) { p('head', 'C', c.trim, s * .1, .4, .02, .012, .26, .012, .1, 0, -s * .42); p('head', 's', c.glow, s * .155, .53, .035, .04); }
      for (let i = 0; i < 5; i++) { const a = (i - 2) * .52; p('head', 'O', c.trim, Math.sin(a) * .14, .345, Math.cos(a) * .1, .035, .075 + (i === 2 ? .03 : 0), .035); }
      for (const [w, s] of [['wingL', 1], ['wingR', -1]]) { H[w] = [s * .08, .55, -.11]; p(w, 'S', c.main, s * .27, .16, 0, .27, .23, .025, 0, 0, s * .5); p(w, 'S', c.sec, s * .29, .18, .012, .16, .13, .025, 0, 0, s * .5); p(w, 's', c.trim, s * .31, .19, .028, .065, .065, .02); p(w, 'S', c.main, s * .2, -.13, 0, .19, .15, .022, 0, 0, -s * .5); p(w, 's', c.glow, s * .21, -.14, .015, .06, .06, .018); }
      H.armR = [-.15, .55, .05]; p('armR', 'S', c.face, -.03, -.05, .05, .04, .09, .04); p('armR', 'C', c.trim, -.05, .06, .13, .015, .42, .015); p('armR', 'O', c.glow, -.05, .32, .13, .09, .09, .035); p('armR', 'O', c.glow, -.05, .32, .13, .06, .06, .04, 0, 0, .785);
      H.armL = [.15, .55, .05]; p('armL', 'S', c.face, .03, -.05, .05, .04, .09, .04);
    } else { // Toad regent: round, regal, and heavy with a sceptre
      base(.35); feet(.17, .12, c.main);
      p('body', 'S', c.main, 0, .3, 0, .29, .32, .26); p('body', 'S', c.face, 0, .27, .07, .22, .25, .21); p('body', 'U', c.deep, 0, .28, -.09, .31, .54, .25); p('body', 'T', '#ffffff', 0, .52, -.01, .21, .2, .3, Math.PI / 2);
      p('body', 's', c.trim, 0, .47, .22, .05);
      H.head = [0, .64, 0]; p('head', 'S', c.main, 0, .14, 0, .27, .18, .22); p('head', 'S', c.face, 0, .09, .05, .23, .11, .185); p('head', 'S', DARK, 0, .085, .222, .1, .012, .02);
      for (const s of [-1, 1]) { p('head', 'S', c.main, s * .15, .29, .06, .09); p('head', 's', '#fff7e0', s * .15, .3, .115, .068, .068, .045); p('head', 's', DARK, s * .15, .3, .155, .035, .045, .02); p('head', 's', c.blush, s * .2, .11, .19, .035, .022, .02); }
      H.crown = [0, .95, -.03]; p('crown', 'C', c.trim, 0, .03, 0, .13, .08, .13); for (let i = 0; i < 6; i++) { const a = i * 1.047; p('crown', 'K', c.trim, Math.sin(a) * .11, .12, Math.cos(a) * .11, .035, .12, .035); p('crown', 's', c.sec, Math.sin(a) * .11, .19, Math.cos(a) * .11, .025); } p('crown', 's', c.sec, 0, .035, .13, .035);
      H.armR = [-.29, .48, .03]; p('armR', 'S', c.main, -.03, -.08, .04, .07, .12, .07); p('armR', 'C', c.trim, -.05, .04, .14, .028, .64, .028); p('armR', 'D', c.sec, -.05, .42, .14, .115); p('armR', 'T', c.trim, -.05, .42, .14, .115, .115, .15, Math.PI / 2);
      H.armL = [.29, .48, .03]; p('armL', 'S', c.main, .03, -.08, .04, .07, .12, .07);
    }
  }

  const m4 = new T.Matrix4(), q4 = new T.Quaternion(), e4 = new T.Euler();
  const matrix = (q, off) => m4.compose(new T.Vector3(q[3] + off[0], q[4] + off[1], q[5] + off[2]), q4.setFromEuler(e4.set(q[9], q[10], q[11])), new T.Vector3(q[6], q[7], q[8])).clone();
  // Join shapes into one coloured geometry so a whole character costs only a few draw calls
  function join(list, off = [0, 0, 0]) {
    const pos = [], nor = [], col = [], idx = [], v = new T.Vector3(), nm = new T.Matrix3(), k = new T.Color();
    for (const q of list) {
      const g = geo[q[1]], M = matrix(q, off), start = pos.length / 3, P = g.attributes.position, N = g.attributes.normal; nm.getNormalMatrix(M); k.set(q[2]);
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); col.push(k.r, k.g, k.b); }
      if (g.index) for (const i of g.index.array) idx.push(start + i); else for (let i = 0; i < P.count; i++) idx.push(start + i);
    }
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); out.setAttribute('color', new T.Float32BufferAttribute(col, 3)); out.setIndex(idx);
    return out;
  }

  const solid = new T.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .04 });
  const faint = new T.MeshStandardMaterial({ vertexColors: true, roughness: .6, transparent: true, opacity: .13, depthWrite: false });
  // Casts. SIDES and NAMES always describe the one in use
  const themes = {}, SIDES = [], NAMES = []; let now = null;
  function theme(t) { themes[t.id] = t; if (!now) use(t.id); }
  function use(id) { now = themes[id] || themes.garden; SIDES.splice(0, 2, ...now.sides); NAMES.splice(0, 7, '', ...now.names); return now; }
  const cache = {};
  function kit(q) {
    const id = now.id + q; if (cache[id]) return cache[id];
    const pn = pen(SIDES[q >> 3]), { L, H } = pn, parts = {}; now.plan(q & 7, SIDES[q >> 3], pn);
    for (const part in H) parts[part] = join(L.filter(s => s[0] === part));
    let high = 0; for (const n in parts) if (n !== 'stand') { parts[n].computeBoundingBox(); high = Math.max(high, H[n][1] + parts[n].boundingBox.max.y); }
    return cache[id] = { L, H, parts, bits: null, high };
  }

  class Actor {
    constructor(q) {
      this.q = q; this.type = q & 7; this.fly = now.fly.includes(this.type); this.heavy = this.type === 4; this.side = q >> 3; this.kit = kit(q); this.t = Math.random() * 9; this.pose = {}; this.walk = 0; this.calm = 1;
      this.root = new T.Group(); this.rig = new T.Group(); this.root.add(this.rig); this.part = {};
      for (const n in this.kit.parts) {
        const m = this.part[n] = new T.Mesh(this.kit.parts[n], solid), h = this.kit.H[n]; m.castShadow = true; m.receiveShadow = true;
        // Everything above the hips leans with the body
        const own = n === 'body' || n === 'stand' || n.startsWith('foot'); m.position.set(h[0], h[1] - (own ? 0 : .1), h[2]);
        (own ? this.rig : this.part.body).add(m);
      }
      this.home = this.side ? 0 : Math.PI; this.root.rotation.y = this.home;
      this.sway = Object.keys(this.part).filter(n => /^w\d/.test(n)); this.rest = {}; for (const n in this.part) this.rest[n] = this.part[n].position.clone();
    }
    // Swap in a private material (to flash or scorch), or the see-through one, or the shared one
    skin(kind) { const m = kind === 'own' ? (this.own = this.own || solid.clone()) : kind === 'faint' ? faint : solid; if (this.mat === m) return m; this.mat = m; this.rig.traverse(o => { if (o.isMesh) { o.material = m; o.castShadow = kind !== 'faint'; } }); return m; }
    update(dt) {
      this.t += dt; const P = this.part, t = this.t, k = this.calm, po = this.pose, g = (n, d = 0) => po[n] === undefined ? d : po[n];
      const br = Math.sin(t * 2.2) * k;
      P.body.scale.set(1 - br * .012, 1 + br * .02, 1 - br * .012);
      P.body.rotation.set(g('lean'), g('twist'), g('tilt') + Math.sin(t * 9) * .09 * this.walk);
      if (P.head) { P.head.rotation.set(g('nod') + Math.sin(t * 1.3) * .04 * k, Math.sin(t * .7) * .16 * k + g('look'), Math.sin(t * .9) * .05 * k); P.head.position.y = this.rest.head.y + g('lid'); P.head.position.x = this.rest.head.x + g('slide'); }
      if (P.jaw) P.jaw.rotation.x = g('jaw') + Math.max(0, br) * .06;
      if (P.armR) P.armR.rotation.set(g('armX') + br * .05, g('armY'), g('armZ')); if (P.armL) P.armL.rotation.set(g('armLX') - br * .05, 0, g('armLZ'));
      const fl = g('flap', .5); if (P.wingL) { const w = Math.sin(t * (3 + fl * 14)) * (.16 + fl * .3); P.wingL.rotation.y = -w - .1; P.wingR.rotation.y = w + .1; }
      if (P.flame) { P.flame.scale.set(1 + Math.sin(t * 13) * .1, 1 + Math.sin(t * 17) * .16, 1).multiplyScalar(g('fire', 1)); P.flame.rotation.z = Math.sin(t * 7) * .13; }
      if (P.footL) { const s = Math.sin(t * 16) * this.walk; P.footL.position.z = this.rest.footL.z + s * .1; P.footR.position.z = this.rest.footR.z - s * .1; P.footL.position.y = this.rest.footL.y + Math.max(0, s) * .08; P.footR.position.y = this.rest.footR.y + Math.max(0, -s) * .08; }
      // Tentacles sway, haloes turn, spring fists reach out, and shy creatures tuck themselves in
      for (const n of this.sway) { const i = +n.slice(1), w = g('wob', 1); P[n].rotation.set(Math.sin(t * (2 + w) + i * 1.3) * .16 * w, 0, Math.cos(t * (1.7 + w) + i * 1.9) * .16 * w); }
      if (P.spin) P.spin.rotation.y = t * (1.4 + g('whirl') * 14);
      if (P.fist) { const r = g('reach'); P.fist.position.z = this.rest.fist.z + r; P.coil.scale.z = Math.max(.1, 1 + r / .1); }
      const tuck = Math.max(.001, 1 - g('tuck')); for (const n of ['head', 'armR', 'armL', 'footL', 'footR', 'crown']) if (P[n] && (n !== 'head' || this.type === 4)) P[n].scale.setScalar(tuck);
      this.rig.scale.set(g('sx', 1), g('sy', 1), g('sx', 1));
    }
    // The shapes it is made of, as loose meshes at their current place in the world
    shatter(skip) {
      this.root.updateMatrixWorld(true); const out = [], mat = this.mat || solid, K = this.kit;
      K.bits = K.bits || K.L.map(s => { const g = join([[s[0], s[1], s[2], 0, 0, 0, s[6], s[7], s[8], 0, 0, 0]]); g.computeBoundingSphere(); return g; });
      K.L.forEach((s, i) => {
        if (s[0] === skip) return;
        const m = new T.Mesh(K.bits[i], mat), W = this.part[s[0]].matrixWorld.clone().multiply(new T.Matrix4().compose(new T.Vector3(s[3], s[4], s[5]), new T.Quaternion().setFromEuler(new T.Euler(s[9], s[10], s[11])), new T.Vector3(1, 1, 1)));
        W.decompose(m.position, m.quaternion, m.scale); m.scale.clampScalar(.2, 1.1); m.castShadow = K.bits[i].boundingSphere.radius > .06; m.userData.r = Math.min(.12, K.bits[i].boundingSphere.radius * .6); out.push(m);
      });
      return out;
    }
  }
  window.Cast = { Actor, SIDES, NAMES, themes, theme, use, get now() { return now; }, join, geo, solid, CHESS: ['', 'pawn', 'knight', 'bishop', 'rook', 'queen', 'king'] };
  theme({
    id: 'garden', name: 'Moonwick garden', line: 'Mallets, lances, fireballs and one very angry teapot.', names: ['Sproutling', 'Bramble hare', 'Wax sage', 'Kettle golem', 'Moth empress', 'Toad regent'], fly: [5], plan: garden, breaks: 'smash',
    sides: [
    { name: 'Dawnberry', main: '#fff0d8', sec: '#f2664f', deep: '#b93a3f', trim: '#f4b942', face: '#ffe3c2', blush: '#ff9a86', cloth: '#ffd0a6', glow: '#ffb13d' },
    { name: 'Duskfern', main: '#5a4a94', sec: '#28a99b', deep: '#2c2458', trim: '#cfe3ef', face: '#c8b8f0', blush: '#ee8fc4', cloth: '#3b2f70', glow: '#7dffe0' }
    ],
    ui: ['#123f45', '#0c2e35', '#f2664f', '#f4b942'], sky: ['#f99e80', '#8f5473', '#144552', '#0a2636'], light: ['#ffe6d6', '#5b7f86', '#fff0d2', '#ff9d8a'],
    tiles: [['#f6e3c0', '#f1dab2', '#f8e8ca'], ['#4f9184', '#478578', '#569a8c']], frame: ['#8d5341', '#7a4637', '#f4b942'], ground: ['#77a35a', '#5e8a4c', '#8c5a4b', '#734539', '#9a6654'], motes: ['#ffe89a', .075, 0]
  });
}
