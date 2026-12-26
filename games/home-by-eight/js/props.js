'use strict';
/* Coconut palm. */
var Props = (() => {
  const { T, Builder, rng, lerp } = E, PI = Math.PI;
  function palmGeo(seed) {
    const r = rng(seed), pos = [], col = [], b = new Builder();
    const lx = (r() - .5) * 1.6, lz = (r() - .5) * 1.6, H = 5.2 + r() * 1.4, spine = t => new T.Vector3(lx * t * t, H * t, lz * t * t);
    const tube = new T.TubeGeometry(new T.CatmullRomCurve3([0, .3, .6, 1].map(spine)), 26, .17, 9), tp = tube.attributes.position, v = new T.Vector3();
    for (let i = 0; i < tp.count; i++) { v.fromBufferAttribute(tp, i); const a = spine(E.clamp(v.y / H)), k = 1.35 - .5 * v.y / H + Math.sin(v.y * 16) * .06; tp.setXYZ(i, a.x + (v.x - a.x) * k, v.y, a.z + (v.z - a.z) * k); }
    tube.computeVertexNormals(); b.add(tube, [0, 0, 0], [0, 0, 0], 1, 0x6d5a45);
    const top = spine(1), N = 13;
    for (let f = 0; f < N; f++) {
      const a = f / N * PI * 2 + r() * .4, up = .2 + r() * .75 - (f % 3) * .28, L = 2.5 + r() * .8, dx = Math.cos(a), dz = Math.sin(a), sx = -dz, sz = dx;
      const at = t => [top.x + dx * L * t * (1 - .12 * t), top.y + .1 + L * (up * t - (.75 + up * .55) * t * t), top.z + dz * L * t * (1 - .12 * t)];
      const g = lerp(.75, 1.25, r()), dry = r() < .16;
      for (let i = 1; i < 22; i++) {
        const t = i / 22, p = at(t), q = at(Math.min(1, t + .16)), w = Math.sin(Math.pow(t, .55) * PI) * .62 + .06, wd = .065;
        for (const s of [-1, 1]) {
          const tip = [q[0] + sx * w * s, q[1] - w * .38, q[2] + sz * w * s], n = at(t + wd * .7);
          pos.push(...p, ...n, ...tip); const e = lerp(.7, 1.35, t) * g, cc = dry ? [.33 * e, .22 * e, .08 * e] : [.085 * e, .17 * e, .03 * e]; col.push(...cc, ...cc, cc[0] * 1.7, cc[1] * 1.5, cc[2] * 1.2);
        }
      }
    }
    const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); lg.setAttribute('color', new T.Float32BufferAttribute(col, 3)); lg.computeVertexNormals();
    const n = lg.attributes.normal; for (let i = 0; i < n.count; i++) if (n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
    b.add(lg); for (let i = 0; i < 4; i++) b.sph(.14, [top.x + Math.cos(i * 1.7) * .2, top.y - .12, top.z + Math.sin(i * 1.7) * .2], 1, 0x4a3520);
    return b.build();
  }
  return { palmGeo };
})();
