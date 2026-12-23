// Builds Vesper Harbor around a track: road, barriers, towers, signs, lamps. Reusable city code.
import { Mesh, MAT } from './mesh.js';
import { rng, hex } from './core.js';

const CHUNK = 40;
const scale = (c, s) => [c[0] * s, c[1] * s, c[2] * s];

// The straightest flat stretch gets a tunnel, away from the start line and any ramps.
function findTunnel(track, features) {
  const { pts, count } = track, LEN = 40;
  let best = null, score = 0.011;
  for (let i = 60; i < count - LEN - 30; i += 4) {
    let bend = 0, high = 0;
    for (let k = 0; k < LEN; k++) { bend = Math.max(bend, Math.abs(pts[i + k].k)); high = Math.max(high, pts[i + k].y); }
    if (high > 1.2 || bend >= score) continue;
    if (features.some(f => f.type === 'ramp' && f.s > pts[i].s - 90 && f.s < pts[i + LEN].s + 30)) continue;
    score = bend; best = { from: i, to: i + LEN, s0: pts[i].s, s1: pts[i + LEN].s };
  }
  return best;
}

export function buildCity(track, opts = {}) {
  const features = opts.features || [];
  const tunnel = findTunnel(track, features);
  const inTunnel = (i, pad = 0) => !!tunnel && i >= tunnel.from - pad && i <= tunnel.to + pad;
  const def = track.def, rand = rng(def.seed * 7919);
  const neon = def.neon.map(hex);
  const solid = new Mesh(), road = new Mesh(), ground = new Mesh();
  const chunks = [], lamps = [], pools = [];
  const { pts, count, ds, half } = track;
  const P = (i, lat, y) => { const p = pts[((i % count) + count) % count]; return [p.x + p.rx * lat, p.y + y, p.z + p.rz * lat]; };
  const clear = (x, z, r) => {
    for (let i = 0; i < count; i += 2) {
      const dx = pts[i].x - x, dz = pts[i].z - z, m = half + r + 1.5;
      if (dx * dx + dz * dz < m * m) return false;
    }
    return true;
  };

  function sign(x, y, z, h, w, ht, color) {
    solid.box(x, y, z, h, 0.3, ht, w, [0.02, 0.02, 0.03], MAT.LIT);
    const fx = Math.sin(h), fz = Math.cos(h), rx = -fz, rz = fx;
    // Abstract neon lettering: rows of bars, different on every sign, on both faces.
    for (const face of [-0.18, 0.18]) {
      const rows = 2 + Math.floor(rand() * 3);
      for (let r = 0; r < rows; r++) {
        let a = -w / 2 + 0.4;
        while (a < w / 2 - 0.6) {
          const len = 0.3 + rand() * 1.4, end = Math.min(a + len, w / 2 - 0.4);
          const yy = y + 0.4 + (r * (ht - 0.8)) / rows, hh = ((ht - 0.8) / rows) * 0.55;
          const q = (aa, b) => [x + fx * aa + rx * face, b, z + fz * aa + rz * face];
          solid.quad(q(a, yy), q(end, yy), q(end, yy + hh * (rand() < 0.3 ? 0.35 : 1)), q(a, yy + hh), color, MAT.GLOW);
          a = end + 0.3;
        }
      }
    }
  }

  function tower(x, z, base, h, w, len, height, tint) {
    const dark = [0.035, 0.04, 0.065];
    solid.box(x, -0.2, z, h, w, height + base, len, tint, MAT.WINDOWS, { top: dark });
    let top = base + height - 0.2;
    const fx = Math.sin(h), fz = Math.cos(h), rx = -fz, rz = fx;
    // ledges, awning and corner light strips break up the flat walls
    solid.box(x, base + 3.6, z, h, w + 0.5, 0.28, len + 0.5, dark, MAT.LIT);
    if (rand() < 0.55) solid.box(x, top - 0.5, z, h, w + 0.4, 0.5, len + 0.4, [0.08, 0.09, 0.13], MAT.LIT);
    if (rand() < 0.22) {
      const c = neon[Math.floor(rand() * neon.length)];
      for (const a of [-1, 1]) for (const b of [-1, 1]) solid.box(x + rx * a * w / 2 + fx * b * len / 2, base + 4, z + rz * a * w / 2 + fz * b * len / 2, h, 0.18, height - 5, 0.18, c, MAT.GLOW);
    }
    for (let k = 0; k < 3; k++) {
      if (rand() < 0.5) continue;
      const a = (rand() - 0.5) * (w - 2.5), b = (rand() - 0.5) * (len - 2.5);
      solid.box(x + rx * a + fx * b, top, z + rz * a + fz * b, h, 1 + rand() * 1.6, 0.6 + rand() * 1.4, 1 + rand() * 1.6, [0.07, 0.075, 0.1], MAT.LIT);
    }
    if (rand() < 0.35) {
      const th = 4 + rand() * 14 * def.tall;
      solid.box(x, top, z, h, w * 0.62, th, len * 0.62, tint, MAT.WINDOWS, { top: dark });
      top += th;
    }
    if (rand() < 0.4) {
      const c = neon[Math.floor(rand() * neon.length)];
      solid.box(x, top, z, h, w * 0.64, 0.35, len * 0.64, c, MAT.GLOW);
    }
    if (rand() < 0.18) {
      solid.box(x, top, z, h, 0.25, 7 + rand() * 8, 0.25, dark, MAT.LIT);
      solid.box(x, top + 11, z, h, 0.6, 0.6, 0.6, [1, 0.15, 0.2], MAT.GLOW);
    }
  }

  // Animated advertising screen facing the road.
  function screen(x, y, z, h, w, ht, color) {
    const fx = Math.sin(h), fz = Math.cos(h), rx = -fz, rz = fx;
    solid.box(x, y - 0.2, z, h, 0.3, ht + 0.4, w + 0.4, [0.02, 0.02, 0.03], MAT.LIT);
    for (const face of [-0.18, 0.18]) {
      const q = (a, b) => [x + fx * a + rx * face, b, z + fz * a + rz * face];
      const u = face < 0 ? [0, 1] : [1, 0];
      solid.quad(q(-w / 2, y), q(w / 2, y), q(w / 2, y + ht), q(-w / 2, y + ht), color, MAT.SCREEN, [[u[0], 0], [u[1], 0], [u[1], 1], [u[0], 1]]);
    }
  }

  for (let c0 = 0; c0 < count; c0 += CHUNK) {
    const chunk = { road0: road.count, solid0: solid.count, ground0: ground.count };
    const c1 = Math.min(count, c0 + CHUNK);
    for (let i = c0; i < c1; i++) {
      const p = pts[i], q = pts[(i + 1) % count];
      const v0 = p.s, v1 = i + 1 === count ? track.length : q.s;
      road.base = p.y; solid.base = p.y; ground.base = p.y;
      road.quad(P(i, -half, 0), P(i, half, 0), P(i + 1, half, 0), P(i + 1, -half, 0), [0.05, 0.052, 0.07], MAT.ROAD,
        [[-half, v0], [half, v0], [half, v1], [-half, v1]]);
      const stripe = neon[Math.floor(i / 60) % neon.length];
      const high = p.y > 1.5;
      for (const side of [-1, 1]) {
        const l = side * half, o = side * (half + 0.5);
        const wq = (a, b, c, d, col, mat) => (side > 0 ? solid.quad(a, b, c, d, col, mat) : solid.quad(d, c, b, a, col, mat));
        wq(P(i, l, 0), P(i, l, 0.9), P(i + 1, l, 0.9), P(i + 1, l, 0), [0.09, 0.095, 0.13], MAT.LIT);
        wq(P(i, l, 0.9), P(i, o, 0.9), P(i + 1, o, 0.9), P(i + 1, l, 0.9), [0.13, 0.14, 0.18], MAT.LIT);
        const turn = Math.abs(p.k) > 0.009 && Math.sign(p.k) === -side;
        if (turn) {   // chevrons on the outside of sharp bends
          if (i % 3 === 0) wq(P(i, l * 0.999, 0.15), P(i, l * 0.999, 0.82), P(i + 1, l * 0.999, 0.5), P(i + 1, l * 0.999, 0.3), [1, 0.75, 0.1], MAT.GLOW);
        } else wq(P(i, l * 0.999, 0.62), P(i, l * 0.999, 0.74), P(i + 1, l * 0.999, 0.74), P(i + 1, l * 0.999, 0.62), stripe, MAT.GLOW);
        const wide = high ? half + 2.5 : half + 34;
        const g = [P(i, o, -0.03), P(i, side * wide, -0.03), P(i + 1, side * wide, -0.03), P(i + 1, o, -0.03)];
        if (side > 0) ground.quad(g[0], g[1], g[2], g[3], [0.04, 0.042, 0.058], MAT.GROUND);
        else ground.quad(g[3], g[2], g[1], g[0], [0.04, 0.042, 0.058], MAT.GROUND);
        if (high) {
          wq(P(i, side * wide, -1.4), P(i, side * wide, 0), P(i + 1, side * wide, 0), P(i + 1, side * wide, -1.4), [0.07, 0.07, 0.1], MAT.LIT);
          wq(P(i, side * (wide + 0.02), -1.25), P(i, side * (wide + 0.02), -1.1), P(i + 1, side * (wide + 0.02), -1.1), P(i + 1, side * (wide + 0.02), -1.25), stripe, MAT.GLOW);
        }
      }
      if (high && i % 8 === 0) solid.box(p.x, -0.2, p.z, p.h, 3, p.y - 1.2, 2.2, [0.09, 0.09, 0.12], MAT.LIT);

      // Street lamps alternate sides every 32 m.
      if (i % 8 === 4 && !inTunnel(i, 2)) {
        const side = (i / 8 | 0) % 2 ? 1 : -1;
        const base = P(i, side * (half + 1), 0), head = P(i, side * (half - 1.2), 7.4);
        solid.box(base[0], p.y, base[2], p.h, 0.22, 7.4, 0.22, [0.1, 0.1, 0.14], MAT.LIT);
        solid.box((base[0] + head[0]) / 2, p.y + 7.3, (base[2] + head[2]) / 2, p.h, 2.4, 0.16, 0.2, [0.1, 0.1, 0.14], MAT.LIT);
        const c = neon[(i / 64 | 0) % neon.length];
        const warm = [0.55 + c[0] * 0.45, 0.55 + c[1] * 0.45, 0.55 + c[2] * 0.45];
        solid.box(head[0], head[1] - 0.2, head[2], p.h, 0.9, 0.18, 0.5, warm, MAT.GLOW);
        lamps.push({ x: head[0], y: head[1] - 0.2, z: head[2], c: warm });
        const g = P(i, side * (half - 4), 0.05);
        pools.push({ x: g[0], y: g[1], z: g[2], c: scale(warm, 0.16) });
      }
      // Gantries with a strip of light across the road.
      if (i % 90 === 45 && !inTunnel(i, 6)) {
        const c = neon[(i / 90 | 0) % neon.length];
        for (const side of [-1, 1]) { const b = P(i, side * (half + 0.8), 0); solid.box(b[0], p.y, b[2], p.h, 0.5, 8.6, 0.5, [0.1, 0.1, 0.15], MAT.LIT); }
        solid.box(p.x, p.y + 8.4, p.z, p.h, half * 2 + 2.4, 0.5, 0.5, [0.08, 0.08, 0.12], MAT.LIT);
        solid.box(p.x, p.y + 8.1, p.z, p.h, half * 2 + 1.6, 0.16, 0.2, c, MAT.GLOW);
      }
    }
    // Tunnel: walls, roof, light rings and strips.
    for (let i = c0; i < c1; i++) {
      if (!inTunnel(i) || i === tunnel.to) continue;
      const p = pts[i], c = neon[((i - tunnel.from) / 8 | 0) % neon.length];
      solid.base = p.y;
      const W = half + 0.6, H = 7.4;
      for (const side of [-1, 1]) {
        const wq = (a, b, cc, d, col, mat) => (side > 0 ? solid.quad(a, b, cc, d, col, mat) : solid.quad(d, cc, b, a, col, mat));
        wq(P(i, side * W, 0.9), P(i, side * W, H), P(i + 1, side * W, H), P(i + 1, side * W, 0.9), [0.06, 0.065, 0.1], MAT.LIT);
        wq(P(i, side * (W - 0.03), 3.3), P(i, side * (W - 0.03), 3.55), P(i + 1, side * (W - 0.03), 3.55), P(i + 1, side * (W - 0.03), 3.3), c, MAT.GLOW);
      }
      solid.quad(P(i, -W, H), P(i + 1, -W, H), P(i + 1, W, H), P(i, W, H), [0.035, 0.04, 0.065], MAT.LIT);
      if (i % 4 === 0) {
        const q = pts[i];
        solid.box(q.x, q.y + H - 0.16, q.z, q.h, W * 2, 0.14, 0.35, c, MAT.GLOW);
        for (const side of [-1, 1]) { const e = P(i, side * (W - 0.2), 0); solid.box(e[0], p.y + 0.9, e[2], p.h, 0.14, H - 1, 0.35, c, MAT.GLOW); }
      }
      if (i === tunnel.from || i === tunnel.to - 1) {   // portals
        const q = pts[i === tunnel.from ? i : i + 1];
        for (const side of [-1, 1]) { const e = P(i === tunnel.from ? i : i + 1, side * (W + 3), 0); solid.box(e[0], q.y, e[2], q.h, 6, H + 3, 1.2, [0.09, 0.095, 0.13], MAT.LIT); }
        solid.box(q.x, q.y + H, q.z, q.h, W * 2 + 12, 3, 1.2, [0.09, 0.095, 0.13], MAT.LIT);
        solid.box(q.x, q.y + H + 0.3, q.z, q.h, W * 2, 0.2, 1.3, neon[0], MAT.GLOW);
      }
    }

    // Towers: a near row that lines the street and a sparse tall row behind it.
    for (const side of [-1, 1]) {
      for (let i = c0; i < c1; i += 5) {
        const p = pts[i]; solid.base = p.y;
        for (const far of [0, 1]) {
          if (!far && inTunnel(i, 4)) continue;
          if (rand() > (far ? 0.4 : 0.8)) continue;
          const w = 8 + rand() * 9, len = 9 + rand() * 9;
          const lat = side * (half + (far ? 34 + rand() * 45 : 4 + rand() * 6) + w / 2);
          const q = P(i, lat, 0);
          if (!clear(q[0], q[2], Math.hypot(w, len) / 2)) continue;
          const height = (far ? 25 + rand() * 60 : 7 + rand() * 22) * def.tall + 5;
          const tint = scale(neon[Math.floor(rand() * neon.length)], 0.35);
          const mix = rand() < 0.5 ? [0.85, 0.7, 0.45] : [0.45, 0.65, 0.9];
          tower(q[0], q[2], p.y, p.h, w, len, height, [mix[0] * 0.7 + tint[0], mix[1] * 0.7 + tint[1], mix[2] * 0.7 + tint[2]]);
          if (!far && rand() < 0.3) {
            const s = P(i, lat - side * (w / 2 + 0.4), 0);
            sign(s[0], p.y + 4 + rand() * 5, s[2], p.h, 4 + rand() * 6, 2 + rand() * 3, neon[Math.floor(rand() * neon.length)]);
          } else if (!far && height > 14 && rand() < 0.22) {
            const s = P(i, lat - side * (w / 2 + 0.4), 0);
            screen(s[0], p.y + 5.5 + rand() * 3, s[2], p.h, 7 + rand() * 4, 4 + rand() * 2, neon[Math.floor(rand() * neon.length)]);
          }
        }
      }
    }
    const mid = pts[Math.min(count - 1, c0 + CHUNK / 2)];
    Object.assign(chunk, { x: mid.x, y: mid.y, z: mid.z, r: (CHUNK * ds) / 2 + 100,
      roadN: road.count - chunk.road0, solidN: solid.count - chunk.solid0, groundN: ground.count - chunk.ground0 });
    chunks.push(chunk);
  }

  // Jump ramps and boost pads, in their own draw range.
  const extra = { solid0: solid.count };
  for (const f of features) {
    const at = (ds2, lat, y) => { const q = track.at(f.s + ds2, lat); return [q.x, q.y + y, q.z]; };
    solid.base = track.at(f.s, 0).y;
    const l = f.lat - f.w / 2, r = f.lat + f.w / 2;
    if (f.type === 'ramp') {
      const H = 1.25;
      solid.quad(at(-4, l, 0.02), at(-4, r, 0.02), at(1.5, r, H), at(1.5, l, H), [0.13, 0.14, 0.2], MAT.LIT);
      solid.quad(at(1.5, l, H), at(1.5, r, H), at(1.5, r, 0), at(1.5, l, 0), [0.07, 0.07, 0.1], MAT.LIT);
      for (const x of [l, r]) {
        solid.tri(at(-4, x, 0), at(1.5, x, H), at(1.5, x, 0), [0.09, 0.095, 0.13], MAT.LIT);
        solid.quad(at(-4, x, 0.06), at(1.5, x, H + 0.04), at(1.5, x, H + 0.18), at(-4, x, 0.2), [1, 0.75, 0.1], MAT.GLOW);
      }
      solid.quad(at(1.5, l, H - 0.02), at(1.5, r, H - 0.02), at(1.5, r, H + 0.14), at(1.5, l, H + 0.14), [1, 0.75, 0.1], MAT.GLOW);
      for (let k = 0; k < 3; k++) {
        const z = -3.2 + k * 1.4, y = ((z + 4) / 5.5) * H + 0.04, y2 = y + (0.7 / 5.5) * H;
        for (const side of [-1, 1]) solid.quad(at(z, f.lat + side * f.w * 0.34, y), at(z + 0.7, f.lat, y2), at(z + 1.15, f.lat, y2 + 0.1), at(z + 0.45, f.lat + side * f.w * 0.34, y + 0.1), [1, 0.75, 0.1], MAT.GLOW);
      }
    } else {
      solid.quad(at(-5, l, 0.03), at(-5, r, 0.03), at(5, r, 0.03), at(5, l, 0.03), [0.2, 1, 0.9], MAT.SCREEN, [[2, 0], [3, 0], [3, 1.6], [2, 1.6]]);
    }
  }
  extra.n = solid.count - extra.solid0;

  // Start line: chequered strip and banner.
  const p0 = pts[0];
  road.base = solid.base = p0.y;
  const start = { road0: road.count, solid0: solid.count, ground0: ground.count };
  const cell = (half * 2) / 16;
  for (let a = 0; a < 16; a++) for (let b = 0; b < 2; b++) {
    if ((a + b) % 2) continue;
    const q = (l, s) => [p0.x + p0.rx * l + p0.tx * s, p0.y + 0.03, p0.z + p0.rz * l + p0.tz * s];
    solid.quad(q(-half + a * cell, b * 1.2), q(-half + (a + 1) * cell, b * 1.2), q(-half + (a + 1) * cell, (b + 1) * 1.2), q(-half + a * cell, (b + 1) * 1.2), [0.85, 0.85, 0.9], MAT.LIT);
  }
  for (const side of [-1, 1]) { const b = P(0, side * (half + 0.8), 0); solid.box(b[0], p0.y, b[2], p0.h, 0.8, 10, 0.8, [0.1, 0.1, 0.15], MAT.LIT); }
  sign(p0.x, p0.y + 7.6, p0.z, p0.h + Math.PI / 2, half * 2, 2.4, neon[0]);

  // Dark ground under everything, for elevated sections and gaps.
  ground.base = 0;
  const R = 1100;
  const base = { ground0: ground.count };
  ground.quad([-R, -0.25, -R], [-R, -0.25, R], [R, -0.25, R], [R, -0.25, -R], [0.022, 0.024, 0.038], MAT.GROUND);
  Object.assign(start, { x: p0.x, y: p0.y, z: p0.z, r: 40, roadN: 0, solidN: solid.count - start.solid0, groundN: 0 });
  chunks.push(start);
  if (extra.n) chunks.push({ road0: 0, solid0: extra.solid0, ground0: 0, roadN: 0, solidN: extra.n, groundN: 0, x: 0, y: 0, z: 0, r: 5000 });
  chunks.push({ road0: 0, solid0: 0, roadN: 0, solidN: 0, ground0: base.ground0, groundN: ground.count - base.ground0, x: 0, y: 0, z: 0, r: 5000 });
  return { road, solid, ground, chunks, lamps, pools, tunnel };
}
