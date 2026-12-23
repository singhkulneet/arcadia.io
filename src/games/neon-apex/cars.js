// Original car bodies, lofted and smooth-shaded. Local +z is forward, +x is left, y = 0 is the road.
import { Mesh, MAT } from './mesh.js';

const DARK = [0.025, 0.025, 0.04], TRIM = [0.06, 0.065, 0.085], TYRE = [0.018, 0.018, 0.022], RIM = [0.62, 0.66, 0.76],
  GLASS = [0.035, 0.065, 0.11], WHITE = [1, 1, 1], HEAD = [1.0, 0.96, 0.82], TAIL = [1.0, 0.07, 0.1], CHROME = [0.5, 0.53, 0.6], CALIPER = [0.9, 0.15, 0.1];

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// Smooth curve through the key sections, `steps` pieces between each pair.
function refine(keys, steps) {
  const out = [];
  const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  for (let i = 0; i < keys.length - 1; i++) {
    const p = keys[Math.max(0, i - 1)], q = keys[i], r = keys[i + 1], s = keys[Math.min(keys.length - 1, i + 2)];
    for (let k = 0; k < steps; k++) out.push(q.map((_, j) => cr(p[j], q[j], r[j], s[j], k / steps)));
  }
  out.push(keys[keys.length - 1]);
  return out;
}

// Joins rings (lists of points ordered around the car). Normals blend along the length and stay
// crisp across it, which keeps sharp character lines on smooth panels.
function skin(m, rings, colors, mats) {
  const n = rings.length, segs = rings[0].length - 1;
  const normal = (i, k, which) => {
    const along = sub(rings[Math.min(n - 1, i + 1)][which], rings[Math.max(0, i - 1)][which]);
    const across = sub(rings[i][k + 1], rings[i][k]);
    return norm(cross(across, along));
  };
  for (let k = 0; k < segs; k++) {
    let prevA = normal(0, k, k), prevB = normal(0, k, k + 1);
    for (let i = 0; i < n - 1; i++) {
      const nextA = normal(i + 1, k, k), nextB = normal(i + 1, k, k + 1);
      const a = rings[i][k], b = rings[i][k + 1], c = rings[i + 1][k + 1], d = rings[i + 1][k];
      const col = colors[k], mat = mats[k];
      m.v(a, prevA, col, mat); m.v(b, prevB, col, mat); m.v(c, nextB, col, mat);
      m.v(a, prevA, col, mat); m.v(c, nextB, col, mat); m.v(d, nextA, col, mat);
      prevA = nextA; prevB = nextB;
    }
  }
}

// A wheel centred on the origin, axle along x, outer face towards +side.
export function buildWheel(radius = 0.4, width = 0.32, side = 1) {
  const m = new Mesh(), N = 20;
  const p = (a, x, r) => [x, Math.sin(a) * r, Math.cos(a) * r];
  const out = side * width / 2, inn = -out;
  const quad = (q, col, mat, flip) => (flip ? m.quad(q[3], q[2], q[1], q[0], col, mat) : m.quad(q[0], q[1], q[2], q[3], col, mat));
  const flip = side < 0;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2, b = ((i + 1) / N) * Math.PI * 2;
    quad([p(a, inn, radius), p(b, inn, radius), p(b, out, radius), p(a, out, radius)], TYRE, MAT.LIT, flip);
    quad([p(a, out, radius), p(b, out, radius), p(b, out, radius * 0.74), p(a, out, radius * 0.74)], TYRE, MAT.LIT, flip);
    quad([p(a, out * 1.02, radius * 0.74), p(b, out * 1.02, radius * 0.74), p(b, out * 0.95, radius * 0.63), p(a, out * 0.95, radius * 0.63)], CHROME, MAT.LIT, flip);
    // dark barrel behind the spokes
    quad([p(a, out * 0.45, radius * 0.63), p(b, out * 0.45, radius * 0.63), p(b, out * 0.45, 0), p(a, out * 0.45, 0)], DARK, MAT.LIT, flip);
  }
  for (let s = 0; s < 5; s++) {   // five split spokes
    const a = (s / 5) * Math.PI * 2;
    for (const off of [-0.17, 0.17]) {
      quad([p(a - 0.11, out * 0.9, 0.06), p(a + 0.11, out * 0.9, 0.06), p(a + off + 0.055, out * 0.98, radius * 0.65), p(a + off - 0.055, out * 0.98, radius * 0.65)], RIM, MAT.LIT, !flip);
    }
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, b = ((i + 1) / 8) * Math.PI * 2, hub = [out * 1.02, 0, 0];
    if (flip) m.tri(hub, p(a, out * 0.95, 0.09), p(b, out * 0.95, 0.09), CHROME, MAT.LIT); else m.tri(hub, p(b, out * 0.95, 0.09), p(a, out * 0.95, 0.09), CHROME, MAT.LIT);
  }
  return m;
}

// Where the four wheels sit, in car space.
export function wheelSpots(body) {
  const hl = body.len / 2, hw = body.wid / 2;
  return [[hw - 0.1, 0.4, hl * 0.61, true], [-(hw - 0.1), 0.4, hl * 0.61, true], [hw - 0.08, 0.41, -hl * 0.6, false], [-(hw - 0.08), 0.41, -hl * 0.6, false]];
}

// opts.wheels adds fixed wheels (used at a distance and in reflections).
export function buildCar(body, opts = {}) {
  const m = new Mesh();
  const hl = body.len / 2, hw = body.wid / 2;
  const P = opts.fixedColor ? MAT.LIT : MAT.PAINT, col = opts.fixedColor || WHITE;
  const nose = body.nose, tail = body.tail;
  // z, half width, floor, waist height, deck height
  const keys = [
    [-hl, hw * 0.80, 0.44, tail * 0.74, tail * 0.84],
    [-hl * 0.9, hw * 0.97, 0.30, tail * 0.80, tail * 0.99],
    [-hl * 0.6, hw * 1.05, 0.27, tail * 0.84, tail * 1.02],
    [-hl * 0.22, hw * 0.93, 0.21, tail * 0.74, tail * 0.95],
    [hl * 0.15, hw * 0.92, 0.21, tail * 0.70, (tail + nose) * 0.47],
    [hl * 0.56, hw * 1.04, 0.24, nose * 0.90, nose * 1.08],
    [hl * 0.85, hw * 0.95, 0.27, nose * 0.76, nose * 0.90],
    [hl, hw * 0.70, 0.32, nose * 0.56, nose * 0.66]
  ];
  const half = ([z, w, f, s, d]) => [[w * 0.86, f, z], [w * 0.99, f + 0.1, z], [w * 0.95, s * 0.66, z], [w, s * 0.9, z],
    [w * 0.93, s + (d - s) * 0.45, z], [w * 0.72, d * 0.99, z], [w * 0.4, d, z], [0, d * 1.025, z]];
  // Ring runs from the right-hand floor (-x) over the deck to the left (+x).
  const ring = k => { const h = half(k); return [...h.map(p => [-p[0], p[1], p[2]]), ...h.slice(0, -1).reverse()]; };
  const rings = refine(keys, 4).map(ring);
  const sideCols = [DARK, TRIM, col, col, col, col, col], sideMats = [MAT.LIT, MAT.LIT, P, P, P, P, P];
  skin(m, rings, [...sideCols, ...sideCols.slice().reverse()], [...sideMats, ...sideMats.slice().reverse()]);
  for (const [r, front] of [[rings[0], false], [rings[rings.length - 1], true]]) {
    const c = [0, (r[0][1] + r[7][1]) / 2, r[0][2]];
    for (let k = 0; k < r.length; k++) {
      const a = r[k], b = r[(k + 1) % r.length];
      if (front) m.tri(c, a, b, DARK, MAT.LIT); else m.tri(c, b, a, DARK, MAT.LIT);
    }
  }
  // Greenhouse: z, half width at base, half width at roof, roof height
  const c = body.cab, base = tail * 0.9;
  const cabKeys = [[c - 1.45, hw * 0.72, hw * 0.55, tail * 1.0], [c - 0.95, hw * 0.78, hw * 0.55, body.roof * 0.93],
    [c - 0.35, hw * 0.8, hw * 0.55, body.roof], [c + 0.3, hw * 0.8, hw * 0.55, body.roof * 0.98], [c + 0.85, hw * 0.79, hw * 0.6, body.roof * 0.86], [c + 1.45, hw * 0.74, hw * 0.66, nose * 1.03]];
  const cabRing = ([z, wb, wr, y]) => {
    const mid = base + (y - base) * 0.6;
    const h = [[wb, base, z], [wb * 0.93, mid, z], [wr, y * 0.985, z], [wr * 0.6, y, z], [0, y * 1.012, z]];
    return [...h.map(p => [-p[0], p[1], p[2]]), ...h.slice(0, -1).reverse()];
  };
  const cab = refine(cabKeys, 4).map(cabRing);
  const roofZone = i => i >= 6 && i < 14;
  // Roof panel painted, windows glass: paint the roof strip only over the middle of the cabin.
  for (let i = 0; i < cab.length - 1; i++) {
    const paint = roofZone(i) ? [GLASS, GLASS, col, col] : [GLASS, GLASS, GLASS, GLASS];
    const mats = roofZone(i) ? [MAT.GLASS, MAT.GLASS, P, P] : [MAT.GLASS, MAT.GLASS, MAT.GLASS, MAT.GLASS];
    skin(m, [cab[i], cab[i + 1]], [...paint, ...paint.slice().reverse()], [...mats, ...mats.slice().reverse()]);
  }
  for (const s of [-1, 1]) {
    // pillars and roof edge
    for (let i = 0; i < cab.length - 1; i++) {
      const k = s < 0 ? 2 : 6, a = cab[i][k], b = cab[i + 1][k];
      m.quad([a[0] * 1.012, a[1] - 0.035, a[2]], [a[0] * 1.012, a[1] + 0.02, a[2]], [b[0] * 1.012, b[1] + 0.02, b[2]], [b[0] * 1.012, b[1] - 0.035, b[2]], col, P);
    }
    // mirrors, side skirts, vents
    m.box(s * (hw * 0.93), base + 0.02, c + 0.95, 0, 0.3, 0.14, 0.2, col, P);
    m.box(s * (hw * 0.95), 0.2, 0, 0, 0.14, 0.13, body.len * 0.42, TRIM, MAT.LIT);
    for (let v = 0; v < 3; v++) m.box(s * (hw * 0.965), 0.46 + v * 0.085, -hl * 0.3, 0, 0.04, 0.035, 0.42 - v * 0.07, DARK, MAT.LIT);
    // headlights: a slim blade and a lens below it
    m.box(s * hw * 0.48, nose * 0.62, hl - 0.07, s * 0.12, 0.46, 0.055, 0.14, HEAD, MAT.GLOW);
    m.box(s * hw * 0.55, nose * 0.46, hl - 0.04, s * 0.1, 0.2, 0.08, 0.08, HEAD, MAT.GLOW);
    m.box(s * hw * 0.56, tail * 0.68, -hl - 0.02, 0, 0.44, 0.075, 0.08, TAIL, MAT.TAIL);
    m.box(s * hw * 0.4, 0.34, -hl + 0.02, 0, 0.22, 0.14, 0.14, CHROME, MAT.LIT);
    m.box(s * hw * 0.4, 0.37, -hl - 0.06, 0, 0.14, 0.08, 0.02, DARK, MAT.LIT);
    if (body.spoiler > 0.15) m.box(s * hw * 0.55, tail * 0.98, -hl * 0.82, 0, 0.07, body.spoiler, 0.16, DARK, MAT.LIT);
  }
  m.box(0, tail * 0.7, -hl - 0.015, 0, hw * 0.7, 0.028, 0.05, TAIL, MAT.TAIL);
  m.box(0, tail * 0.5, -hl - 0.02, 0, 0.52, 0.16, 0.03, [0.75, 0.78, 0.85], MAT.LIT);
  m.box(0, 0.3, hl - 0.1, 0, body.wid * 0.5, 0.2, 0.1, DARK, MAT.LIT);
  m.box(0, 0.2, hl - 0.22, 0, body.wid * 0.9, 0.05, 0.5, TRIM, MAT.LIT);
  for (let k = -2; k <= 2; k++) m.box(k * 0.22, 0.24, -hl + 0.12, 0, 0.03, 0.17, 0.3, TRIM, MAT.LIT);
  if (body.spoiler > 0) {
    const y = tail * 0.98 + (body.spoiler > 0.15 ? body.spoiler : 0);
    m.box(0, y, -hl * 0.84, 0, body.wid * 0.9, 0.04, 0.34, col, P);
    for (const s of [-1, 1]) m.box(s * body.wid * 0.455, y - 0.08, -hl * 0.84, 0, 0.035, 0.16, 0.4, DARK, MAT.LIT);
  }
  if (opts.police) {
    m.box(0, body.roof, c - 0.15, 0, 1.0, 0.05, 0.3, DARK, MAT.LIT);
    m.box(0.3, body.roof + 0.05, c - 0.15, 0, 0.4, 0.11, 0.24, [1, 0.1, 0.15], MAT.GLOW);
    m.box(-0.3, body.roof + 0.05, c - 0.15, 0, 0.4, 0.11, 0.24, [0.15, 0.35, 1], MAT.GLOW);
  }
  // wheel wells and calipers
  for (const [x, y, z] of wheelSpots(body)) {
    const s = Math.sign(x);
    m.box(x - s * 0.19, y - 0.3, z, 0, 0.1, 0.72, 0.92, DARK, MAT.LIT);
    m.box(x, y + 0.04, z + 0.19, 0, 0.1, 0.17, 0.1, CALIPER, MAT.LIT);
  }
  if (opts.wheels) {
    for (const [x, y, z] of wheelSpots(body)) {
      const w = buildWheel(0.4, 0.32, Math.sign(x)).d;
      for (let i = 0; i < w.length; i += 13) m.v([w[i] + x, w[i + 1] + y, w[i + 2] + z], [w[i + 3], w[i + 4], w[i + 5]], [w[i + 6], w[i + 7], w[i + 8]], w[i + 9]);
    }
  }
  return m;
}
