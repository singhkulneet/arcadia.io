// Things on the road for items: the pickup beacon, the dropped mine and the seeker drone.
import { Mesh, MAT } from './mesh.js';

const ring = (n, r, y, turn = 0) => Array.from({ length: n }, (_, i) => {
  const a = i / n * Math.PI * 2 + turn;
  return [Math.cos(a) * r, y, Math.sin(a) * r];
});
function band(m, a, b, col, mat) {
  for (let i = 0; i < a.length; i++) { const j = (i + 1) % a.length; m.quad(a[i], a[j], b[j], b[i], col, mat); }
}

// A floating six-sided crystal inside a thin hoop, standing clear of the road.
export function buildPod() {
  const m = new Mesh();
  const mid = ring(6, 0.55, 0), top = [0, 0.95, 0], bottom = [0, -0.95, 0];
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6;
    m.tri(mid[i], top, mid[j], i % 2 ? [1, 0.66, 0.1] : [1, 0.86, 0.35], MAT.GLOW);
    m.tri(mid[j], bottom, mid[i], i % 2 ? [0.95, 0.4, 0.08] : [1, 0.55, 0.12], MAT.GLOW);
  }
  band(m, ring(12, 0.95, -0.09), ring(12, 0.95, 0.09), [0.12, 0.75, 0.7], MAT.GLOW);
  return m;
}

export function buildMine() {
  const m = new Mesh();
  const low = ring(8, 1.0, 0.05), high = ring(8, 0.65, 0.42);
  band(m, low, high, [0.16, 0.17, 0.22], MAT.LIT);
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8;
    m.tri(high[i], [0, 0.55, 0], high[j], [0.75, 0.2, 1], MAT.GLOW);
  }
  for (const p of ring(4, 1.05, 0.05)) m.box(p[0], 0.05, p[2], 0, 0.22, 0.55, 0.22, [0.9, 0.5, 1], MAT.GLOW, { taper: 0.2 });
  return m;
}

export function buildDrone() {
  const m = new Mesh();
  const nose = [0, 0, 1.1], tail = [0, 0, -0.6];
  const side = [[-0.45, 0, -0.3], [0, 0.3, -0.3], [0.45, 0, -0.3], [0, -0.3, -0.3]];
  for (let i = 0; i < 4; i++) {
    const a = side[i], b = side[(i + 1) % 4];
    m.tri(a, b, nose, i < 2 ? [1, 0.25, 0.2] : [0.6, 0.1, 0.12], MAT.GLOW);
    m.tri(b, a, tail, [0.2, 0.22, 0.28], MAT.LIT);
  }
  for (const s of [-1, 1]) m.tri([s * 0.35, 0, -0.1], [s * 1.0, 0.05, -0.7], [s * 0.2, 0, -0.55], [0.85, 0.87, 0.95], MAT.LIT);
  return m;
}

// Two swept wings; scaling them is not needed, the flock just banks and bobs.
export function buildBird() {
  const m = new Mesh(), col = [0.16, 0.18, 0.24];
  for (const s of [-1, 1]) {
    m.tri([0, 0, 0.35], [s * 0.7, 0.22, 0], [0, 0, -0.15], col, MAT.LIT);
    m.tri([s * 0.7, 0.22, 0], [s * 1.35, 0.05, -0.35], [0, 0, -0.15], col, MAT.LIT);
  }
  return m;
}
