// Roadside scenery for the courses outside the city: palms, pines, leafy trees, rocks, cacti, windmills.
import { MAT } from './mesh.js';

const TRUNK = [0.3, 0.2, 0.13];

// A round or pointed stack of faces: radius r at the bottom, top at the top.
export function prism(m, cx, y0, cz, r, top, height, col, sides = 7, spin = 0) {
  const at = (i, rr, y) => { const a = spin + (i / sides) * Math.PI * 2; return [cx + Math.cos(a) * rr, y0 + y, cz + Math.sin(a) * rr]; };
  for (let i = 0; i < sides; i++) {
    if (top > 0.01) {
      m.quad(at(i, r, 0), at(i, top, height), at(i + 1, top, height), at(i + 1, r, 0), col, MAT.LIT);
      m.tri([cx, y0 + height, cz], at(i + 1, top, height), at(i, top, height), col, MAT.LIT);
    } else m.tri(at(i, r, 0), [cx, y0 + height, cz], at(i + 1, r, 0), col, MAT.LIT);
  }
}

const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

export function palm(m, x, y, z, rand) {
  const h = 6 + rand() * 4, lean = (rand() - 0.5) * 1.6;
  for (let i = 0; i < 4; i++) prism(m, x + lean * (i / 4) ** 2, y + (h * i) / 4, z, 0.34 - i * 0.04, 0.3 - i * 0.04, h / 4 + 0.05, shade(TRUNK, 1.1 - (i % 2) * 0.2), 6);
  const cx = x + lean, cy = y + h;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + rand() * 0.5, dx = Math.cos(a), dz = Math.sin(a), green = shade([0.18, 0.46, 0.22], 0.8 + rand() * 0.4);
    const mid = [cx + dx * 1.7, cy + 0.5, cz0(z, dz, 1.7)], end = [cx + dx * 3.4, cy - 0.9, cz0(z, dz, 3.4)];
    const sx = -dz * 0.55, sz = dx * 0.55;
    m.tri([cx, cy, z], [mid[0] + sx, mid[1], mid[2] + sz], [mid[0] - sx, mid[1], mid[2] - sz], green, MAT.LIT);
    m.tri([mid[0] + sx, mid[1], mid[2] + sz], end, [mid[0] - sx, mid[1], mid[2] - sz], shade(green, 0.85), MAT.LIT);
  }
}
const cz0 = (z, dz, d) => z + dz * d;

export function pine(m, x, y, z, rand, snowy) {
  const h = 5 + rand() * 7;
  prism(m, x, y, z, 0.32, 0.25, h * 0.25, TRUNK, 5);
  const green = shade([0.08, 0.27, 0.2], 0.8 + rand() * 0.5);
  for (let i = 0; i < 3; i++) {
    const r = h * (0.27 - i * 0.055), base = y + h * (0.18 + i * 0.23);
    prism(m, x, base, z, r, 0, h * 0.4, green, 7, i);
    if (snowy) prism(m, x, base + h * 0.19, z, r * 0.6, 0, h * 0.215, [0.86, 0.9, 0.97], 7, i);
  }
}

export function leafy(m, x, y, z, rand) {
  const h = 2.4 + rand() * 2, r = 1.6 + rand() * 1.8;
  prism(m, x, y, z, 0.35, 0.28, h, TRUNK, 5);
  const base = rand() < 0.18 ? [0.86, 0.5, 0.62] : rand() < 0.25 ? [0.62, 0.62, 0.18] : [0.22, 0.52, 0.2];
  const green = shade(base, 0.8 + rand() * 0.35);
  prism(m, x, y + h - 0.3, z, r * 0.7, r, r * 0.7, shade(green, 0.82), 8);
  prism(m, x, y + h - 0.3 + r * 0.7, z, r, r * 0.55, r * 0.7, green, 8);
  prism(m, x, y + h - 0.3 + r * 1.4, z, r * 0.55, 0, r * 0.5, shade(green, 1.15), 8);
}

export function boulder(m, x, y, z, rand, col, size, snowy) {
  const s = size * (0.6 + rand() * 0.8), spin = rand() * 3;
  prism(m, x, y - 0.2, z, s, s * 0.82, s * 0.6, shade(col, 0.85), 6, spin);
  prism(m, x, y - 0.2 + s * 0.6, z, s * 0.82, s * 0.3, s * 0.45, snowy ? [0.85, 0.89, 0.97] : col, 6, spin);
}

export function cactus(m, x, y, z, rand) {
  const h = 2.5 + rand() * 3, green = shade([0.24, 0.45, 0.25], 0.85 + rand() * 0.3);
  prism(m, x, y, z, 0.38, 0.34, h, green, 8);
  prism(m, x, y + h, z, 0.34, 0, 0.3, green, 8);
  for (const side of [-1, 1]) {
    if (rand() < 0.35) continue;
    const a = y + h * (0.35 + rand() * 0.25);
    m.box(x + side * 0.55, a, z, 0, 0.8, 0.35, 0.35, green, MAT.LIT);
    prism(m, x + side * 0.9, a, z, 0.2, 0.18, h * 0.35, green, 7);
    prism(m, x + side * 0.9, a + h * 0.35, z, 0.18, 0, 0.2, green, 7);
  }
}

// Flat-topped rock towers in bands of colour.
export function mesa(m, x, y, z, rand, radius, height) {
  const bands = [[0.66, 0.28, 0.16], [0.79, 0.42, 0.22], [0.58, 0.23, 0.15], [0.86, 0.55, 0.31]];
  let r = radius, at = y - 0.5;
  const spin = rand() * 3, n = 3 + Math.floor(rand() * 3);
  for (let i = 0; i < n; i++) {
    const h = (height / n) * (0.8 + rand() * 0.4), top = r * (0.8 + rand() * 0.12);
    prism(m, x, at, z, r, top, h, bands[(i + Math.floor(spin)) % 4], 8, spin);
    at += h; r = top * (0.9 + rand() * 0.1);
  }
}

export function windmill(m, x, y, z, h, rand) {
  const height = 14 + rand() * 8, white = [0.9, 0.9, 0.86];
  prism(m, x, y, z, 1.6, 0.8, height, white, 8);
  prism(m, x, y + height, z, 1.0, 0, 1.6, [0.75, 0.25, 0.18], 8);
  const fx = Math.sin(h), fz = Math.cos(h), rx = -fz, rz = fx, hy = y + height - 0.6, turn = rand() * 2;
  for (let i = 0; i < 4; i++) {
    const a = turn + (i * Math.PI) / 2, ca = Math.cos(a), sa = Math.sin(a);
    const p = (along, across) => { const u = ca * along - sa * across, v = sa * along + ca * across; return [x + rx * u - fx * 1.4, hy + v, z + rz * u - fz * 1.4]; };
    m.quad(p(0.8, -0.1), p(7.5, -0.1), p(7.5, 1.3), p(0.8, 0.25), [0.92, 0.9, 0.82], MAT.LIT);
  }
}
