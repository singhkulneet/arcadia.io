// Turns a track definition into evenly spaced samples and answers position queries. Reusable city code.
import { clamp, wrapAngle } from './core.js';
const STEP = 4;

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

export function buildTrack(def) {
  const n = def.r.length;
  const ctrl = def.r.map((r, i) => {
    const a = (i / n) * Math.PI * 2;
    return [Math.sin(a) * r * 1.15, def.h[i], Math.cos(a) * r];
  });
  // Dense polyline, then resample to equal arc length.
  const dense = [];
  for (let i = 0; i < n; i++) {
    const a = ctrl[(i + n - 1) % n], b = ctrl[i], c = ctrl[(i + 1) % n], d = ctrl[(i + 2) % n];
    for (let k = 0; k < 40; k++) {
      const t = k / 40;
      dense.push([catmull(a[0], b[0], c[0], d[0], t), Math.max(0, catmull(a[1], b[1], c[1], d[1], t)), catmull(a[2], b[2], c[2], d[2], t)]);
    }
  }
  dense.push(dense[0]);
  const cum = [0];
  for (let i = 1; i < dense.length; i++) cum.push(cum[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][2] - dense[i - 1][2]));
  const length = cum[cum.length - 1];
  const count = Math.round(length / STEP);
  const ds = length / count;
  const pts = [];
  let j = 0;
  for (let i = 0; i < count; i++) {
    const s = i * ds;
    while (cum[j + 1] < s) j++;
    const f = (s - cum[j]) / (cum[j + 1] - cum[j] || 1);
    const a = dense[j], b = dense[j + 1];
    pts.push({ x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, z: a[2] + (b[2] - a[2]) * f });
  }
  for (let i = 0; i < count; i++) {
    const p = pts[i], q = pts[(i + 1) % count], o = pts[(i + count - 1) % count];
    let tx = q.x - o.x, tz = q.z - o.z;
    const l = Math.hypot(tx, tz) || 1;
    p.tx = tx / l; p.tz = tz / l;
    p.rx = -p.tz; p.rz = p.tx;           // unit vector to the driver's right
    p.h = Math.atan2(p.tx, p.tz);
    p.slope = (q.y - o.y) / (2 * ds);
    p.s = i * ds;
  }
  // Signed curvature (positive = right-hand bend), lightly smoothed.
  const raw = pts.map((p, i) => -wrapAngle(pts[(i + 1) % count].h - pts[(i + count - 1) % count].h) / (2 * ds));
  for (let i = 0; i < count; i++) {
    let sum = 0;
    for (let k = -3; k <= 3; k++) sum += raw[(i + k + count) % count];
    pts[i].k = sum / 7;
  }
  // Racing line: lean to the inside of bends, set up from the outside.
  let line = pts.map((p, i) => {
    const ahead = pts[(i + 12) % count].k;
    return clamp(p.k * 260 - (ahead - p.k) * 130, -1, 1) * def.width * 0.55;
  });
  for (let pass = 0; pass < 6; pass++) line = line.map((v, i) => (line[(i + count - 2) % count] + v + line[(i + 2) % count]) / 3);
  pts.forEach((p, i) => (p.line = line[i]));

  const track = { def, pts, count, ds, length, half: def.width };

  // Nearest sample to (x,z), searching around a hint index (or everywhere when hint < 0).
  track.locate = function (x, z, hint) {
    let best = 0, bd = 1e18;
    const from = hint < 0 ? 0 : -10, to = hint < 0 ? count - 1 : 10;
    for (let k = from; k <= to; k++) {
      const i = hint < 0 ? k : (hint + k + count) % count;
      const dx = x - pts[i].x, dz = z - pts[i].z, d = dx * dx + dz * dz;
      if (d < bd) { bd = d; best = i; }
    }
    const p = pts[best];
    const along = (x - p.x) * p.tx + (z - p.z) * p.tz;
    const lat = (x - p.x) * p.rx + (z - p.z) * p.rz;
    return { i: best, s: (p.s + along + length) % length, lat, y: p.y + p.slope * along, p };
  };
  // World position at distance s along the track, lat metres to the right.
  track.at = function (s, lat) {
    s = ((s % length) + length) % length;
    const i = Math.floor(s / ds) % count, p = pts[i], along = s - p.s;
    return { x: p.x + p.tx * along + p.rx * lat, y: p.y + p.slope * along, z: p.z + p.tz * along + p.rz * lat, h: p.h, i };
  };
  return track;
}
