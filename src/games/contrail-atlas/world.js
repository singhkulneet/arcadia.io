// The ground of one place: real heights unpacked and smoothed into two grids (a detailed square and a wide coarse one),
// with a level shelf under each runway. No DOM and no three.js here: the flight model and the tests read it in node.
import { INNER_KM, OUTER_KM } from './places.js'

export const M_IN = 1024, M_OUT = 512
const RAD = Math.PI / 180
const clamp = (v, a, b) => v < a ? a : v > b ? b : v
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }

async function inflate(b64) {
  const raw = atob(b64), bytes = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

async function unpack(part) {
  const { n, lo, step } = part, bytes = await inflate(part.data), h = new Float32Array(n * n), q = new Int32Array(n * n), lake = new Uint8Array(n * n)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i, zz = bytes[k] | (bytes[n * n + k] << 8), r = zz & 1 ? -(zz + 1) / 2 : zz / 2
    const a = i ? q[k - 1] : 0, b = j ? q[k - n] : 0, c = i && j ? q[k - n - 1] : 0
    q[k] = r + (i && j ? a + b - c : i ? a : b)
    h[k] = lo + q[k] * step
    lake[k] = (bytes[n * n * 2 + (k >> 3)] >> (k & 7)) & 1
  }
  return { n, h, lake }
}

// Catmull-Rom weights
const cr = (t, w) => { const t2 = t * t, t3 = t2 * t; w[0] = -0.5 * t3 + t2 - 0.5 * t; w[1] = 1.5 * t3 - 2.5 * t2 + 1; w[2] = -1.5 * t3 + 2 * t2 + 0.5 * t; w[3] = 0.5 * t3 - 0.5 * t2 }
/** Smoothly enlarges an n by n grid to m by m. */
function enlarge(src, n, m, cubic = true) {
  const tmp = new Float32Array(n * m), out = new Float32Array(m * m), w = [0, 0, 0, 0]
  for (let i = 0; i < m; i++) {
    const f = i / (m - 1) * (n - 1), i0 = Math.min(n - 2, Math.floor(f)), t = f - i0
    if (cubic) cr(t, w); else { w[0] = 0; w[1] = 1 - t; w[2] = t; w[3] = 0 }
    const a = Math.max(0, i0 - 1), b = i0, c = i0 + 1, d = Math.min(n - 1, i0 + 2)
    for (let j = 0; j < n; j++) tmp[j * m + i] = src[j * n + a] * w[0] + src[j * n + b] * w[1] + src[j * n + c] * w[2] + src[j * n + d] * w[3]
  }
  for (let j = 0; j < m; j++) {
    const f = j / (m - 1) * (n - 1), j0 = Math.min(n - 2, Math.floor(f)), t = f - j0
    if (cubic) cr(t, w); else { w[0] = 0; w[1] = 1 - t; w[2] = t; w[3] = 0 }
    const a = Math.max(0, j0 - 1) * m, b = j0 * m, c = (j0 + 1) * m, d = Math.min(n - 1, j0 + 2) * m, o = j * m
    for (let i = 0; i < m; i++) out[o + i] = tmp[a + i] * w[0] + tmp[b + i] * w[1] + tmp[c + i] * w[2] + tmp[d + i] * w[3]
  }
  return out
}

// Repeatable lattice noise, for rock detail finer than the data.
const hash = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
function noise(x, y, s) {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy)
  const a = hash(x0, y0, s), b = hash(x0 + 1, y0, s), c = hash(x0, y0 + 1, s), d = hash(x0 + 1, y0 + 1, s)
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v
}

export class World {
  constructor(place) {
    this.place = place
    this.size = INNER_KM * 1000; this.outerSize = OUTER_KM * 1000
    this.kLat = 111320; this.kLon = 111320 * Math.cos(place.lat * RAD)
  }

  /** Metres east and south of the middle of the place. */
  local(lat, lon) { return { x: (lon - this.place.lon) * this.kLon, z: -(lat - this.place.lat) * this.kLat } }

  async load(land) {
    const inner = await unpack(land.inner), outer = await unpack(land.outer)
    const hi = this.hi = enlarge(inner.h, inner.n, M_IN), lo = this.lo = enlarge(outer.h, outer.n, M_OUT)
    const lake = this.lake = enlarge(Float32Array.from(inner.lake), inner.n, M_IN, false)
    // Rock and ridge detail where the land is steep, none on water, shores and plains.
    const cell = this.size / (M_IN - 1), seed = Math.abs(Math.round(this.place.lat * 100)) + 7
    let top = -1e9
    for (let j = 1; j < M_IN - 1; j++) for (let i = 1; i < M_IN - 1; i++) {
      const k = j * M_IN + i, h = hi[k]
      if (h > top) top = h
      if (h < 4 || lake[k] > 0.02) continue
      const slope = Math.hypot(hi[k + 1] - hi[k - 1], hi[k + M_IN] - hi[k - M_IN]) / (2 * cell)
      const amp = Math.min(55, 2 + slope * 150) * smooth(4, 40, h)
      const x = i * cell, y = j * cell
      const r1 = 1 - Math.abs(noise(x / 900, y / 900, seed) * 2 - 1), r2 = 1 - Math.abs(noise(x / 420, y / 420, seed + 1) * 2 - 1), r3 = noise(x / 210, y / 210, seed + 2)
      this._d = this._d || new Float32Array(M_IN * M_IN)
      this._d[k] = amp * ((r1 - 0.6) * 1 + (r2 - 0.6) * 0.5 + (r3 - 0.5) * 0.3)
    }
    if (this._d) { for (let k = 0; k < hi.length; k++) hi[k] += this._d[k]; this._d = null }
    this.top = top
    for (let k = 0; k < lo.length; k++) if (lo[k] > this.top) this.top = Math.max(this.top, lo[k])

    this.airports = this.place.airports.map(a => this.shelf(a))
    this.cities = this.place.cities.map(c => ({ ...this.local(c.lat, c.lon), r: c.r, tall: c.tall, n: c.n }))
    return this
  }

  /** Levels the ground under a runway and works out a clear way in. */
  shelf(def) {
    const { x, z } = this.local(def.lat, def.lon), hd = def.heading * RAD, dx = Math.sin(hd), dz = -Math.cos(hd)
    const half = def.length / 2, width = def.length > 2600 ? 60 : def.length > 1200 ? 45 : 24
    const flat = def.shelf ? 70 : 420, blend = def.shelf ? 420 : 2300
    const elev = Math.max(4, this.ground(x, z))
    const cell = this.size / (M_IN - 1), reach = half + blend + 200, hi = this.hi
    const i0 = Math.max(0, Math.floor((x - reach + this.size / 2) / cell)), i1 = Math.min(M_IN - 1, Math.ceil((x + reach + this.size / 2) / cell))
    const j0 = Math.max(0, Math.floor((z - reach + this.size / 2) / cell)), j1 = Math.min(M_IN - 1, Math.ceil((z + reach + this.size / 2) / cell))
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = i * cell - this.size / 2 - x, pz = j * cell - this.size / 2 - z
      const along = clamp(px * dx + pz * dz, -half - 150, half + 150), d = Math.hypot(px - along * dx, pz - along * dz)
      const w = 1 - smooth(flat, blend, d)
      if (w <= 0) continue
      const k = j * M_IN + i
      hi[k] += (elev - hi[k]) * w; this.lake[k] *= 1 - w
    }
    const a = { ...def, x, z, elev, dx, dz, half, width, rad: hd, flat }
    // The way in: straight along the runway heading, as long and as shallow as the hills allow.
    let best = null
    for (const glide of [3, 4, 5, 6.5]) {
      let far = 0
      for (let d = 400; d <= 13000; d += 200) { const px = x - dx * (half + d), pz = z - dz * (half + d); if (elev + 15 + d * Math.tan(glide * RAD) - this.ground(px, pz) < Math.min(110, 8 + d * 0.03)) break; far = d }
      if (!best || far > best.dist + 1500) best = { dist: far, glide }
      if (far >= 9000) break
    }
    a.approach = best
    // Which way to take off: the landing direction, unless a mountain stands there and the other way is open.
    const clear = s => { for (let d = 200; d <= 9000; d += 200) { const px = x + dx * s * (half + d), pz = z + dz * s * (half + d); if (elev + 20 + d * 0.06 - this.ground(px, pz) < 30) return d } return 9000 }
    a.departReverse = clear(1) < 9000 && clear(-1) > clear(1)
    return a
  }

  /** Height of the land or sea bed, metres above sea level. */
  ground(x, z) {
    const s = this.size, e = Math.max(Math.abs(x), Math.abs(z)), w = e >= s / 2 - 500 ? 0 : e <= s / 2 - 4500 ? 1 : 1 - smooth(s / 2 - 4500, s / 2 - 500, e)
    let h = 0
    if (w < 1) h = sample(this.lo, M_OUT, x / this.outerSize + 0.5, z / this.outerSize + 0.5) * (1 - w)
    if (w > 0) h += sample(this.hi, M_IN, x / s + 0.5, z / s + 0.5) * w
    return h
  }
  /** Where the wheels would stand: the land, or the water surface. */
  surface(x, z) { return Math.max(0, this.ground(x, z)) }
  water(x, z) {
    if (this.ground(x, z) < 0) return true
    const s = this.size
    return Math.abs(x) < s / 2 && Math.abs(z) < s / 2 && sample(this.lake, M_IN, x / s + 0.5, z / s + 0.5) > 0.5
  }
  /** How steep: 1 is level, 0 a cliff. */
  level(x, z) { const d = 30, gx = (this.ground(x + d, z) - this.ground(x - d, z)) / (2 * d), gz = (this.ground(x, z + d) - this.ground(x, z - d)) / (2 * d); return 1 / Math.sqrt(1 + gx * gx + gz * gz) }

  /** Which runway a point is on, if any: { airport, along (from the landing end), across }. */
  runwayAt(x, z, slack = 0) {
    for (const a of this.airports) {
      const px = x - a.x, pz = z - a.z, along = px * a.dx + pz * a.dz, across = px * -a.dz + pz * a.dx
      if (Math.abs(along) <= a.half + slack && Math.abs(across) <= a.width / 2 + slack) return { airport: a, along, across }
    }
    return null
  }
  /** On the level ground of an airport at all. */
  fieldAt(x, z) { for (const a of this.airports) { const px = x - a.x, pz = z - a.z, along = clamp(px * a.dx + pz * a.dz, -a.half, a.half); if (Math.hypot(px - along * a.dx, pz - along * a.dz) < a.flat) return a } return null }
}

function sample(g, m, u, v) {
  const fx = clamp(u, 0, 1) * (m - 1), fy = clamp(v, 0, 1) * (m - 1), x0 = Math.min(m - 2, Math.floor(fx)), y0 = Math.min(m - 2, Math.floor(fy)), tx = fx - x0, ty = fy - y0, k = y0 * m + x0
  return (g[k] * (1 - tx) + g[k + 1] * tx) * (1 - ty) + (g[k + m] * (1 - tx) + g[k + m + 1] * tx) * ty
}

const cache = new Map()
export async function loadWorld(place, land) {
  if (cache.has(place.id)) return cache.get(place.id)
  const w = await new World(place).load(land)
  cache.clear(); cache.set(place.id, w) // one at a time: each is several megabytes
  return w
}
