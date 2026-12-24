// The solid world: boxes to bump into, rays for bullets and eyes, and a walking map for computer players. Pure maths, runs in node.
const EPS = 1e-4

/** Turns a map into flat arrays and a walking graph. */
export function buildWorld(map, zombies = false) {
  const solid = map.boxes.filter(b => b.solid)
  if (zombies) for (const f of fixtures(map)) solid.push(f)
  const n = solid.length, B = new Float32Array(n * 6)
  solid.forEach((b, i) => B.set([b.x0, b.y0, b.z0, b.x1, b.y1, b.z1], i * 6))
  const w = { map, B, n, hx: map.hx, hz: map.hz, hit: { t: 0, ax: 0, sign: 0, box: -1 } }
  w.nav = buildNav(w, map.spawns[0][0])
  w.zspawns = map.zspawns.filter(p => { if (blocked(w, p.x, 0, p.z, 0.4, 1.8)) return false; const i = nodeAt(w.nav, p.x, 0, p.z); return i >= 0 && Math.hypot(w.nav.nodes[i].x - p.x, w.nav.nodes[i].z - p.z) < 1.2 })
  return w
}

/** What only Deadwake puts on a map: the supply crate, the overclock bench and the perk machines. */
export function fixtures(map) {
  const at = (p, w, d, h, kind, extra) => ({ x0: p.x - w / 2, x1: p.x + w / 2, z0: p.z - d / 2, z1: p.z + d / 2, y0: p.y || 0, y1: (p.y || 0) + h, x: p.x, y: p.y || 0, z: p.z, kind, solid: true, ...extra })
  return [at(map.crate, 1.6, 0.9, 0.9, 'crate'), at(map.bench, 1.6, 0.9, 1, 'bench'), ...map.perks.map(p => at(p, 0.9, 0.9, 2, 'perk', { id: p.id }))]
}

/** Does an upright box of half-width r and height h, feet at x y z, touch anything? */
export function blocked(w, x, y, z, r, h) {
  if (y < -EPS || x - r < -w.hx || x + r > w.hx || z - r < -w.hz || z + r > w.hz) return true
  const B = w.B, x0 = x - r, x1 = x + r, z0 = z - r, z1 = z + r, y0 = y + EPS, y1 = y + h
  for (let i = 0, e = w.n * 6; i < e; i += 6) if (x1 > B[i] && x0 < B[i + 3] && z1 > B[i + 2] && z0 < B[i + 5] && y1 > B[i + 1] && y0 < B[i + 4]) return true
  return false
}
/** The highest top under those feet that is no higher than y + up, or 0 for the ground. */
export function floorUnder(w, x, y, z, r, up = 0) {
  const B = w.B, x0 = x - r, x1 = x + r, z0 = z - r, z1 = z + r
  let top = 0
  for (let i = 0, e = w.n * 6; i < e; i += 6) if (x1 > B[i] && x0 < B[i + 3] && z1 > B[i + 2] && z0 < B[i + 5] && B[i + 4] <= y + up + EPS && B[i + 4] > top) top = B[i + 4]
  return top
}

/**
 * Moves a body by dx dy dz, one axis at a time, climbing steps no taller than `step` when it stands on something.
 * Sets e.ground, and returns true if a wall stopped it.
 */
export function moveBody(w, e, dx, dy, dz, r, h, step) {
  let bumped = false
  const side = (nx, nz) => {
    if (!blocked(w, nx, e.y, nz, r, h)) { e.x = nx; e.z = nz; return }
    if (step && e.ground) { // a kerb or a stair: stand on it if there is room
      const top = floorUnder(w, nx, e.y, nz, r, step)
      if (top > e.y && !blocked(w, nx, top, nz, r, h)) { e.x = nx; e.y = top; e.z = nz; return }
    }
    const hx = (e.x + nx) / 2, hz = (e.z + nz) / 2 // get as close as half the step
    if (!blocked(w, hx, e.y, hz, r, h)) { e.x = hx; e.z = hz }
    bumped = true
  }
  if (dx) side(e.x + dx, e.z)
  if (dz) side(e.x, e.z + dz)
  if (dy > 0) {
    if (blocked(w, e.x, e.y + dy, e.z, r, h)) e.vy = Math.min(0, e.vy || 0); else e.y += dy
    e.ground = false
  } else {
    const ny = e.y + dy
    if (ny <= 0 || blocked(w, e.x, ny, e.z, r, h)) { e.y = Math.max(0, floorUnder(w, e.x, e.y, e.z, r, 0)); e.ground = true }
    else { e.y = ny; e.ground = false }
  }
  return bumped
}

/** How far a ray travels before a wall, up to max. Fills w.hit with the face it struck. */
export function rayWorld(w, ox, oy, oz, dx, dy, dz, max) {
  const B = w.B, hit = w.hit
  let best = max; hit.box = -1; hit.ax = 1; hit.sign = 1
  const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9)
  for (let i = 0, e = w.n * 6; i < e; i += 6) {
    let t0 = (B[i] - ox) * ix, t1 = (B[i + 3] - ox) * ix, ax = 0
    if (t0 > t1) { const s = t0; t0 = t1; t1 = s }
    let a = (B[i + 1] - oy) * iy, b = (B[i + 4] - oy) * iy
    if (a > b) { const s = a; a = b; b = s }
    if (a > t0) { t0 = a; ax = 1 } if (b < t1) t1 = b
    if (t0 > t1) continue
    a = (B[i + 2] - oz) * iz; b = (B[i + 5] - oz) * iz
    if (a > b) { const s = a; a = b; b = s }
    if (a > t0) { t0 = a; ax = 2 } if (b < t1) t1 = b
    if (t0 > t1 || t1 < 0 || t0 >= best || t0 < 0) continue
    best = t0; hit.box = i / 6; hit.ax = ax
  }
  if (dy < 0) { const t = -oy / dy; if (t >= 0 && t < best) { best = t; hit.box = -2; hit.ax = 1 } } // the ground
  // the fence around the map
  if (dx > 0) { const t = (w.hx - ox) * ix; if (t < best) { best = t; hit.box = -3; hit.ax = 0 } } else if (dx < 0) { const t = (-w.hx - ox) * ix; if (t < best) { best = t; hit.box = -3; hit.ax = 0 } }
  if (dz > 0) { const t = (w.hz - oz) * iz; if (t < best) { best = t; hit.box = -3; hit.ax = 2 } } else if (dz < 0) { const t = (-w.hz - oz) * iz; if (t < best) { best = t; hit.box = -3; hit.ax = 2 } }
  hit.t = best; hit.sign = (hit.ax === 0 ? dx : hit.ax === 1 ? dy : dz) > 0 ? -1 : 1
  return best
}
/** Can a point see another? */
export function clear(w, ax, ay, az, bx, by, bz) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, d = Math.hypot(dx, dy, dz)
  if (d < 0.01) return true
  return rayWorld(w, ax, ay, az, dx / d, dy / d, dz / d, d) >= d - 0.02
}

// ---- walking map: one node per square metre of floor, on every level

const R = 0.34, H = 1.7, UP = 0.56, DROP = 3.6
function buildNav(w, home) {
  const nx = Math.floor(w.hx * 2), nz = Math.floor(w.hz * 2), cells = new Array(nx * nz), nodes = []
  const B = w.B
  for (let cz = 0; cz < nz; cz++) for (let cx = 0; cx < nx; cx++) {
    const x = -w.hx + cx + 0.5, z = -w.hz + cz + 0.5, tops = [0], list = []
    for (let i = 0, e = w.n * 6; i < e; i += 6) if (x + R > B[i] && x - R < B[i + 3] && z + R > B[i + 2] && z - R < B[i + 5]) tops.push(B[i + 4])
    for (const y of [...new Set(tops)].sort((a, b) => a - b)) if (!blocked(w, x, y, z, R, H)) { list.push(nodes.length); nodes.push({ i: nodes.length, x, y, z, cx, cz, nb: [], from: [] }) }
    cells[cz * nx + cx] = list
  }
  const near = (cx, cz, y, up, down) => { if (cx < 0 || cz < 0 || cx >= nx || cz >= nz) return -1; let best = -1; for (const i of cells[cz * nx + cx]) { const d = nodes[i].y - y; if (d <= up && -d <= down && (best < 0 || Math.abs(d) < Math.abs(nodes[best].y - y))) best = i } return best }
  for (const a of nodes) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dz) continue
    const j = near(a.cx + dx, a.cz + dz, a.y, UP, DROP)
    if (j < 0) continue
    const b = nodes[j], top = Math.max(a.y, b.y)
    if (dx && dz) { // cutting a corner needs both squares beside it, on the level
      if (near(a.cx + dx, a.cz, a.y, 0.3, 0.3) < 0 || near(a.cx, a.cz + dz, a.y, 0.3, 0.3) < 0 || Math.abs(b.y - a.y) > 0.3) continue
    }
    // nothing thin in between: walk it in quarters at the higher of the two floors
    let ok = true
    for (const t of [0.25, 0.5, 0.75]) { const px = a.x + (b.x - a.x) * t, pz = a.z + (b.z - a.z) * t; if (blocked(w, px, floorUnder(w, px, top, pz, R, 0.01), pz, R, H)) { ok = false; break } }
    if (!ok) continue
    a.nb.push(j); b.from.push(a.i)
  }
  // keep only floor that can be walked to from a spawn and walked back from
  const nav0 = { nx, nz, cells, nodes, hx: w.hx, hz: w.hz }
  const start = nodeAt(nav0, home.x, 0, home.z), out = new Uint8Array(nodes.length), back = new Uint8Array(nodes.length)
  for (const [seen, key] of [[out, 'nb'], [back, 'from']]) { const q = [start]; seen[start] = 1; for (let h = 0; h < q.length; h++) for (const j of nodes[q[h]][key]) if (!seen[j]) { seen[j] = 1; q.push(j) } }
  for (let c = 0; c < cells.length; c++) cells[c] = cells[c].filter(i => out[i] && back[i])
  for (const n of nodes) { n.ok = !!(out[n.i] && back[n.i]); n.nb = n.nb.filter(j => out[j] && back[j]); n.from = n.from.filter(j => out[j] && back[j]) }
  return { nx, nz, cells, nodes, traps: nodes.filter(n => out[n.i] && !back[n.i]).length, hx: w.hx, hz: w.hz, stamp: new Int32Array(nodes.length), g: new Float32Array(nodes.length), came: new Int32Array(nodes.length), gen: 0 }
}

/** The node under a point, or the nearest one. */
export function nodeAt(nav, x, y, z) {
  const cx = Math.max(0, Math.min(nav.nx - 1, Math.floor(x + nav.hx))), cz = Math.max(0, Math.min(nav.nz - 1, Math.floor(z + nav.hz)))
  let best = -1, bd = 1e9
  for (let r = 0; r < 4 && best < 0; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue
    const ax = cx + dx, az = cz + dz
    if (ax < 0 || az < 0 || ax >= nav.nx || az >= nav.nz) continue
    for (const i of nav.cells[az * nav.nx + ax]) { const n = nav.nodes[i], d = Math.abs(n.x - x) + Math.abs(n.z - z) + Math.abs(n.y - y) * 2.5; if (d < bd) { bd = d; best = i } }
  }
  return best
}

/** Shortest way from node a to node b as a list of nodes, a first. Empty if there is none. `avoid(node)` may add cost. */
export function findPath(nav, a, b, avoid) {
  if (a < 0 || b < 0) return []
  if (a === b) return [a]
  const { nodes, stamp, g, came } = nav, gen = ++nav.gen, goal = nodes[b]
  const heap = [], f = []
  const push = (i, fv) => { let k = heap.length; heap.push(i); f.push(fv); while (k > 0) { const p = (k - 1) >> 1; if (f[p] <= fv) break; heap[k] = heap[p]; f[k] = f[p]; k = p } heap[k] = i; f[k] = fv }
  const pop = () => { const top = heap[0], li = heap.pop(), lf = f.pop(); if (heap.length) { let k = 0; for (;;) { let c = k * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && f[c + 1] < f[c]) c++; if (f[c] >= lf) break; heap[k] = heap[c]; f[k] = f[c]; k = c } heap[k] = li; f[k] = lf } return top }
  stamp[a] = gen; g[a] = 0; came[a] = -1; push(a, 0)
  let guard = 0
  while (heap.length && guard++ < 20000) {
    const i = pop()
    if (i === b) { const out = []; for (let k = b; k >= 0; k = came[k]) out.push(k); return out.reverse() }
    const n = nodes[i]
    for (const j of n.nb) {
      const m = nodes[j], cost = g[i] + Math.hypot(m.x - n.x, m.z - n.z) + Math.abs(m.y - n.y) + (avoid ? avoid(m) : 0)
      if (stamp[j] === gen && g[j] <= cost) continue
      stamp[j] = gen; g[j] = cost; came[j] = i
      push(j, cost + Math.hypot(goal.x - m.x, goal.z - m.z) + Math.abs(goal.y - m.y))
    }
  }
  return []
}

/** Steps to the nearest of some nodes, for every node, walking the right way along one-way drops. */
export function flowTo(nav, sources, out) {
  const { nodes } = nav
  out = out || new Int16Array(nodes.length)
  out.fill(32767)
  let q = []
  for (const s of sources) if (s >= 0) { out[s] = 0; q.push(s) }
  for (let head = 0; head < q.length; head++) { const i = q[head], d = out[i] + 1; for (const j of nodes[i].from) if (out[j] > d) { out[j] = d; q.push(j) } }
  return out
}
