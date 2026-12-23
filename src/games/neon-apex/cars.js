// Original car bodies, lofted from a few cross sections. Local +z is forward, +x is left, y = 0 is the road.
import { Mesh, MAT } from './mesh.js';

const DARK = [0.03, 0.03, 0.045], TYRE = [0.02, 0.02, 0.025], RIM = [0.55, 0.6, 0.7], GLASS = [0.04, 0.07, 0.11];
const WHITE = [1, 1, 1], HEAD = [1.0, 0.95, 0.8], TAIL = [1.0, 0.08, 0.1];

function loft(m, rings, colors, mats) {
  for (let i = 0; i < rings.length - 1; i++) {
    const a = rings[i], b = rings[i + 1];
    for (let k = 0; k < a.length - 1; k++) m.quad(a[k], a[k + 1], b[k + 1], b[k], colors[k], mats[k]);
  }
}

function wheel(m, x, z, r, w, side) {
  const N = 10;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2, b = ((i + 1) / N) * Math.PI * 2;
    const p = (ang, xx, rr) => [xx, r + Math.sin(ang) * rr, z + Math.cos(ang) * rr];
    const xo = x + side * w / 2, xi = x - side * w / 2;
    const q = [p(a, xi, r), p(b, xi, r), p(b, xo, r), p(a, xo, r)];
    if (side > 0) m.quad(q[0], q[1], q[2], q[3], TYRE, MAT.LIT); else m.quad(q[3], q[2], q[1], q[0], TYRE, MAT.LIT);
    const hub = [xo + side * 0.01, r, z];
    const rim = i % 2 ? RIM : DARK;
    if (side > 0) m.tri(hub, p(b, xo + side * 0.005, r * 0.66), p(a, xo + side * 0.005, r * 0.66), rim, MAT.LIT);
    else m.tri(hub, p(a, xo + side * 0.005, r * 0.66), p(b, xo + side * 0.005, r * 0.66), rim, MAT.LIT);
    const o = [p(a, xo, r * 0.66), p(b, xo, r * 0.66), p(b, xo, r), p(a, xo, r)];
    if (side > 0) m.quad(o[3], o[2], o[1], o[0], TYRE, MAT.LIT); else m.quad(o[0], o[1], o[2], o[3], TYRE, MAT.LIT);
  }
}

export function buildCar(body, opts = {}) {
  const m = new Mesh();
  const hl = body.len / 2, hw = body.wid / 2;
  const paint = WHITE, P = opts.fixedColor ? MAT.LIT : MAT.PAINT;
  const col = opts.fixedColor || paint;
  // z, half width, floor, shoulder, deck
  const sec = [
    [-hl, hw * 0.82, 0.42, body.tail * 0.8, body.tail * 0.86],
    [-hl * 0.86, hw * 0.98, 0.26, body.tail * 0.86, body.tail],
    [-hl * 0.52, hw * 1.04, 0.24, body.tail * 0.9, body.tail],
    [-hl * 0.05, hw * 0.9, 0.22, body.tail * 0.82, body.tail * 0.93],
    [hl * 0.45, hw * 1.02, 0.24, body.nose * 0.98, body.nose * 1.08],
    [hl * 0.82, hw * 0.94, 0.26, body.nose * 0.82, body.nose * 0.9],
    [hl, hw * 0.72, 0.3, body.nose * 0.62, body.nose * 0.66]
  ];
  const ring = ([z, w, f, s, d]) => [[-w * 0.9, f, z], [-w, s * 0.62, z], [-w * 0.93, s, z], [-w * 0.6, d, z],
    [w * 0.6, d, z], [w * 0.93, s, z], [w, s * 0.62, z], [w * 0.9, f, z]].reverse();
  const rings = sec.map(ring);
  loft(m, rings, [DARK, col, col, col, col, col, DARK], [MAT.LIT, P, P, P, P, P, MAT.LIT]);
  // End caps
  for (const [r, flip] of [[rings[0], false], [rings[rings.length - 1], true]]) {
    for (let k = 1; k < r.length - 1; k++) {
      if (flip) m.tri(r[0], r[k + 1], r[k], DARK, MAT.LIT); else m.tri(r[0], r[k], r[k + 1], DARK, MAT.LIT);
    }
  }
  // Cabin: windscreen, roof, rear glass
  const c = body.cab, deck = body.tail * 0.94;
  const cab = (z, w, y) => [[w, y, z], [-w, y, z]];
  const rear = cab(c - 1.35, hw * 0.74, deck), rt = cab(c - 0.6, hw * 0.55, body.roof), ft = cab(c + 0.25, hw * 0.57, body.roof), front = cab(c + 1.25, hw * 0.78, body.nose * 1.06);
  m.quad(rear[0], rear[1], rt[1], rt[0], GLASS, MAT.GLASS);
  m.quad(rt[0], rt[1], ft[1], ft[0], col, P);
  m.quad(ft[0], ft[1], front[1], front[0], GLASS, MAT.GLASS);
  m.quad(rear[0], rt[0], ft[0], front[0], GLASS, MAT.GLASS);
  m.quad(front[1], ft[1], rt[1], rear[1], GLASS, MAT.GLASS);
  // Lights, splitter, diffuser
  for (const s of [-1, 1]) {
    m.box(s * hw * 0.5, body.nose * 0.5, hl - 0.04, 0, 0.42, 0.11, 0.12, HEAD, MAT.GLOW);
    m.box(s * hw * 0.52, body.tail * 0.66, -hl - 0.02, 0, 0.5, 0.11, 0.1, TAIL, MAT.TAIL);
    m.box(s * hw * 0.42, 0.28, -hl + 0.05, 0, 0.2, 0.12, 0.18, RIM, MAT.LIT);
    if (body.spoiler > 0.15) m.box(s * hw * 0.55, body.tail * 0.95, -hl * 0.82, 0, 0.1, body.spoiler, 0.14, DARK, MAT.LIT);
  }
  m.box(0, body.tail * 0.66 + 0.03, -hl - 0.01, 0, hw * 0.6, 0.04, 0.08, TAIL, MAT.TAIL);
  if (body.spoiler > 0) m.box(0, body.tail * 0.95 + (body.spoiler > 0.15 ? body.spoiler : 0), -hl * 0.84, 0, body.wid * 0.92, 0.06, 0.36, col, P);
  m.box(0, 0.2, hl - 0.2, 0, body.wid * 0.9, 0.07, 0.45, DARK, MAT.LIT);
  if (opts.police) {
    m.box(0.35, body.roof, c - 0.15, 0, 0.55, 0.14, 0.3, [1, 0.1, 0.15], MAT.GLOW);
    m.box(-0.35, body.roof, c - 0.15, 0, 0.55, 0.14, 0.3, [0.15, 0.35, 1], MAT.GLOW);
  }
  for (const s of [-1, 1]) {
    wheel(m, s * (hw - 0.08), hl * 0.6, 0.39, 0.3, s);
    wheel(m, s * (hw - 0.06), -hl * 0.6, 0.4, 0.34, s);
  }
  return m;
}
