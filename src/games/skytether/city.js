// Port Verity: a harbor city of blocks and towers. Layout, mesh data, collision and a baked sun-shadow height map.
import { rng, rgb, clamp } from './util.js'

export const BLOCK = 54, STREET = 22, PITCH = BLOCK + STREET, N = 9
export const HALF = (N * PITCH) / 2          // street centre lines run from -HALF to HALF
export const SHORE = HALF + 16               // land ends here, water beyond
export const SUN = (() => { const v = [-0.55, 0.52, 0.66]; const l = Math.hypot(...v); return v.map(n => n / l) })()

export const MAT = { CONCRETE: 0, GLASS: 1, BRICK: 2, NEON: 3, ROOF: 4, STREET: 5, WALK: 6, SIGN: 7, METAL: 8, LEAF: 9 }
const CELL = 38

const PALETTE = {
  glass: [0x2b4a66, 0x35606b, 0x4a4466, 0x66503f, 0x2f5578],
  brick: [0x9a4f3b, 0x7d3f38, 0xa86a45, 0x6d5349, 0xb08a62],
  concrete: [0xc7bba6, 0xa9a6a0, 0x8f9aa0, 0xd8c6a2, 0x86878f],
  neon: [0xff5d73, 0x37e2d5, 0xffb23f, 0x9d7bff, 0x6ee05a],
}

class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = [] } // i = info: mat, seed, u, v
  quad(a, b, c, d, n, col, mat, seed, uv) {
    const q = [a, b, c, d]
    for (const k of [0, 1, 2, 0, 2, 3]) {
      this.p.push(q[k][0], q[k][1], q[k][2]); this.n.push(n[0], n[1], n[2]); this.c.push(col[0], col[1], col[2])
      this.i.push(mat, seed, uv ? uv[k][0] : 0, uv ? uv[k][1] : 0)
    }
  }
  // Axis-aligned box. Side faces get u along the wall and v = height above the ground, in metres.
  box(x0, y0, z0, x1, y1, z1, col, mat, seed = 0, top = col, topMat = MAT.ROOF) {
    const w = x1 - x0, d = z1 - z0
    const side = (a, b, c, e, n, len) => this.quad(a, b, c, e, n, col, mat, seed, [[0, y0], [len, y0], [len, y1], [0, y1]])
    side([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], w)
    side([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], w)
    side([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], d)
    side([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], d)
    this.quad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0], top, topMat, seed, [[0, 0], [0, d], [w, d], [w, 0]])
  }
  cylinder(cx, cz, r, y0, y1, col, mat, sides = 8, cone = 0) {
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2, b = ((k + 1) / sides) * Math.PI * 2, m = (a + b) / 2
      const p = (t, y) => [cx + Math.cos(t) * r, y, cz + Math.sin(t) * r]
      this.quad(p(b, y0), p(a, y0), p(a, y1), p(b, y1), [Math.cos(m), 0, Math.sin(m)], col, mat, 0, [[0, y0], [r, y0], [r, y1], [0, y1]])
      this.quad(p(a, y1), [cx, y1 + cone, cz], [cx, y1 + cone, cz], p(b, y1), [Math.cos(m) * 0.5, 0.86, Math.sin(m) * 0.5], col, mat, 0)
    }
  }
  arrays() {
    return { position: new Float32Array(this.p), normal: new Float32Array(this.n), color: new Float32Array(this.c), info: new Float32Array(this.i) }
  }
}

export const SPIRE = [[70, 26], [60, 21], [50, 17], [30, 11]]   // [height, half width] of each tier
export const cellCentre = i => -HALF + PITCH / 2 + i * PITCH

export function buildCity() {
  const rand = rng(20261223)
  const pick = list => rgb(list[Math.floor(rand() * list.length)])
  const chunks = []                    // 3x3 groups of blocks, so whole areas can be culled
  for (let i = 0; i < 9; i++) chunks.push(new Builder())
  const solids = [], roofs = [], lamps = [], signs = []
  const grid = new Map()
  const key = (i, j) => i * 1000 + j
  function solid(x0, y0, z0, x1, y1, z1, tag) {
    const s = { x0, y0, z0, x1, y1, z1, tag, stamp: 0 }
    solids.push(s)
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++)
      for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
        const k = key(i, j); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(s)
      }
    return s
  }

  // What makes a roof look used: gardens, skylights, pipe runs, solar panels and landing pads. Nothing here is solid,
  // and it draws from its own dice, so the layout of the city (and everything placed on it) stays exactly as it was.
  const deco = rng(90210)
  function dress(b, x0, z0, x1, z1, y) {
    const w = x1 - x0, d = z1 - z0, steel = [0.42, 0.44, 0.48], dark = [0.2, 0.21, 0.24]
    const kind = deco()
    if (y > 88 && w > 18 && d > 18) {                       // a landing pad on the tall ones
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2
      b.cylinder(cx, cz, 6.2, y, y + 0.1, [0.95, 0.75, 0.2], MAT.NEON, 20)
      b.cylinder(cx, cz, 5.7, y, y + 0.14, [0.24, 0.25, 0.29], MAT.METAL, 20)
      for (const [ax, az, bx, bz] of [[-1.6, -2.2, -1, 2.2], [1, -2.2, 1.6, 2.2], [-1, -0.3, 1, 0.3]]) b.box(cx + ax, y + 0.14, cz + az, cx + bx, y + 0.2, cz + bz, [0.92, 0.92, 0.88], MAT.CONCRETE, 0, [0.92, 0.92, 0.88], MAT.CONCRETE)
      return
    }
    if (kind < 0.24) {                                      // a roof garden with planters
      const gx0 = x0 + w * 0.08, gx1 = x0 + w * (0.45 + deco() * 0.3), gz0 = z0 + d * 0.1, gz1 = z0 + d * (0.5 + deco() * 0.35)
      b.box(gx0, y, gz0, gx1, y + 0.22, gz1, [0.36, 0.3, 0.26], MAT.CONCRETE, 0, rgb(0x4f7d45), MAT.LEAF)
      for (let k = 0; k < 5; k++) {
        const tx = gx0 + 1 + deco() * Math.max(0.1, gx1 - gx0 - 2), tz = gz0 + 1 + deco() * Math.max(0.1, gz1 - gz0 - 2), r = 0.5 + deco() * 0.5
        b.cylinder(tx, tz, r, y + 0.22, y + 0.5, rgb(deco() < 0.3 ? 0xd9833f : 0x3f7a4a), MAT.LEAF, 6, r * 1.3)
      }
    } else if (kind < 0.5) {                                // solar panels in rows
      const rows = Math.min(4, Math.floor(d / 5)), cols = Math.min(5, Math.floor(w / 4.5))
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
        const px = x0 + 1.5 + i * 4.2, pz = z0 + 1.5 + j * 4.6
        if (px + 3.4 > x1 || pz + 2 > z1) continue
        b.box(px, y, pz, px + 3.4, y + 0.3, pz + 2, dark, MAT.METAL, 0, [0.1, 0.16, 0.34], MAT.METAL)
        b.box(px + 0.1, y + 0.3, pz + 0.95, px + 3.3, y + 0.33, pz + 1.05, steel, MAT.METAL, 0, steel, MAT.METAL)
      }
    } else if (kind < 0.74) {                               // skylights, lit from below
      const n = 2 + Math.floor(deco() * 3), along = w > d
      for (let k = 0; k < n; k++) {
        const u = (k + 0.5) / n, cx = along ? x0 + w * u : x0 + w * 0.5, cz = along ? z0 + d * 0.5 : z0 + d * u
        const hw = along ? Math.min(2, w / n * 0.3) : Math.min(4, w * 0.25), hd = along ? Math.min(4, d * 0.25) : Math.min(2, d / n * 0.3)
        b.box(cx - hw - 0.2, y, cz - hd - 0.2, cx + hw + 0.2, y + 0.4, cz + hd + 0.2, steel, MAT.METAL, 0, steel, MAT.METAL)
        b.box(cx - hw, y + 0.4, cz - hd, cx + hw, y + 0.46, cz + hd, [0.75, 0.62, 0.38], MAT.NEON, 0, [0.75, 0.62, 0.38], MAT.NEON)
      }
    }
    // pipe runs and vents along one edge, on most roofs
    if (deco() < 0.7) {
      const pz = z1 - 0.9 - deco() * 1.5
      b.box(x0 + 0.5, y + 0.25, pz - 0.14, x1 - 0.5, y + 0.53, pz + 0.14, steel, MAT.METAL, 0, steel, MAT.METAL)
      b.box(x0 + 0.5, y + 0.25, pz - 0.6, x1 - 2.5, y + 0.45, pz - 0.4, [0.55, 0.36, 0.26], MAT.METAL, 0, [0.55, 0.36, 0.26], MAT.METAL)
      for (let px = x0 + 1; px < x1 - 1; px += 5) b.box(px - 0.1, y, pz - 0.7, px + 0.1, y + 0.25, pz + 0.2, dark, MAT.METAL)
      for (let k = Math.floor(deco() * 3); k > 0; k--) { const vx = x0 + 1 + deco() * (w - 2); b.cylinder(vx, pz - 1.6, 0.38, y, y + 0.8, steel, MAT.METAL, 8, 0.25) }
    }
  }

  // A building tier: walls, parapet and whatever stands on the roof.
  function tier(b, x0, z0, x1, z1, y0, y1, style, col, seed, last) {
    const roofCol = [0.3, 0.29, 0.31]
    b.box(x0, y0, z0, x1, y1, z1, col, style, seed, roofCol)
    solid(x0, y0, z0, x1, y1, z1, 'wall')
    const trim = col.map(c => Math.min(1, c * 0.5 + 0.28))
    const t = 0.5, ph = 0.7
    for (const [a, c, d, e] of [[x0 - 0.2, z0 - 0.2, x1 + 0.2, z0 + t], [x0 - 0.2, z1 - t, x1 + 0.2, z1 + 0.2], [x0 - 0.2, z0 + t, x0 + t, z1 - t], [x1 - t, z0 + t, x1 + 0.2, z1 - t]])
      b.box(a, y1 - 0.35, c, d, y1 + ph * 0.5, e, trim, MAT.CONCRETE, 0, trim, MAT.CONCRETE)
    // Ledges every few floors give the walls depth and scale.
    if (style !== MAT.GLASS) for (let y = y0 + 8; y < y1 - 4; y += 11 + (seed % 3) * 3) b.box(x0 - 0.35, y, z0 - 0.35, x1 + 0.35, y + 0.4, z1 + 0.35, trim, MAT.CONCRETE, 0, trim, MAT.CONCRETE)
    else {
      for (const [px, pz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) b.box(px - 0.35, y0, pz - 0.35, px + 0.35, y1 + 0.6, pz + 0.35, trim, MAT.METAL, 0, trim, MAT.METAL)
    }
    if (!last) return
    const w = x1 - x0, d = z1 - z0
    const at = (m) => [x0 + m + rand() * Math.max(0.1, w - m * 2), z0 + m + rand() * Math.max(0.1, d - m * 2)]
    if (w > 10 && d > 10) {
      const r = rand()
      if (r < 0.28 && y1 < 90) { // wooden water tank on legs
        const [cx, cz] = at(4)
        for (const [lx, lz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) b.box(cx + lx - 0.15, y1, cz + lz - 0.15, cx + lx + 0.15, y1 + 2.4, cz + lz + 0.15, [0.22, 0.2, 0.2], MAT.METAL)
        b.cylinder(cx, cz, 2.3, y1 + 2.4, y1 + 6, rgb(0x8a5a38), MAT.BRICK, 10, 1.4)
        solid(cx - 2, y1 + 2.4, cz - 2, cx + 2, y1 + 6, cz + 2, 'prop')
      } else if (r < 0.55) { // stair head
        const [cx, cz] = at(4)
        b.box(cx - 2, y1, cz - 1.6, cx + 2, y1 + 2.8, cz + 1.6, col, MAT.CONCRETE, 0, roofCol)
        solid(cx - 2, y1, cz - 1.6, cx + 2, y1 + 2.8, cz + 1.6, 'prop')
      }
      for (let k = Math.floor(rand() * 4); k > 0; k--) { // air conditioners
        const [cx, cz] = at(2)
        b.box(cx - 0.9, y1, cz - 0.7, cx + 0.9, y1 + 0.9, cz + 0.7, [0.62, 0.64, 0.66], MAT.METAL, 0, [0.3, 0.32, 0.34], MAT.METAL)
      }
      if (rand() < 0.2 || y1 > 100) { // antenna with a red lamp
        const [cx, cz] = at(3), ah = 6 + rand() * 10
        b.box(cx - 0.12, y1, cz - 0.12, cx + 0.12, y1 + ah, cz + 0.12, [0.3, 0.3, 0.32], MAT.METAL)
        b.box(cx - 0.3, y1 + ah, cz - 0.3, cx + 0.3, y1 + ah + 0.5, cz + 0.3, [1, 0.2, 0.2], MAT.NEON)
      }
      if (rand() < 0.14 && y1 < 80 && w > 14) { // billboard
        const c = pick(PALETTE.neon), bz = z0 + 1.6, bw = Math.min(12, w - 4), bx = x0 + 2
        b.box(bx + 1, y1, bz - 0.15, bx + 1.3, y1 + 2.5, bz + 0.15, [0.2, 0.2, 0.22], MAT.METAL)
        b.box(bx + bw - 1.3, y1, bz - 0.15, bx + bw - 1, y1 + 2.5, bz + 0.15, [0.2, 0.2, 0.22], MAT.METAL)
        solid(bx, y1, bz - 0.2, bx + bw, y1 + 8, bz + 0.2, 'prop')
        for (const [zz, n, a, c2] of [[bz - 0.2, [0, 0, -1], bx + bw, bx], [bz + 0.2, [0, 0, 1], bx, bx + bw]])
          b.quad([a, y1 + 2.5, zz], [c2, y1 + 2.5, zz], [c2, y1 + 8, zz], [a, y1 + 8, zz], n, c, MAT.SIGN, Math.floor(rand() * 97), [[0, 0], [1, 0], [1, 1], [0, 1]])
      }
      dress(b, x0 + 1.2, z0 + 1.2, x1 - 1.2, z1 - 1.2, y1)
    }
  }

  function building(b, x0, z0, x1, z1, height) {
    const seed = Math.floor(rand() * 997)
    const style = height > 62 ? (rand() < 0.75 ? MAT.GLASS : MAT.CONCRETE) : (rand() < 0.55 ? MAT.BRICK : rand() < 0.5 ? MAT.CONCRETE : MAT.GLASS)
    const col = pick(style === MAT.GLASS ? PALETTE.glass : style === MAT.BRICK ? PALETTE.brick : PALETTE.concrete)
    const w = x1 - x0, d = z1 - z0
    let top = { x0, z0, x1, z1, y: height }
    if (height > 45 && w > 16 && d > 16 && rand() < 0.65) { // setbacks
      const a = height * (0.45 + rand() * 0.25), inset = 2.5 + rand() * 3
      tier(b, x0, z0, x1, z1, 0, a, style, col, seed, false)
      top = { x0: x0 + inset, z0: z0 + inset, x1: x1 - inset, z1: z1 - inset, y: height }
      tier(b, top.x0, top.z0, top.x1, top.z1, a, height, style, col, seed + 1, true)
    } else tier(b, x0, z0, x1, z1, 0, height, style, col, seed, true)
    roofs.push({ x: (top.x0 + top.x1) / 2, z: (top.z0 + top.z1) / 2, y: top.y, ...{ x0: top.x0, z0: top.z0, x1: top.x1, z1: top.z1 } })
    // Shop fronts and vertical neon signs on the street side.
    if (rand() < 0.5) {
      const c = pick(PALETTE.neon)
      b.box(x0 + 1, 3.4, z0 - 0.35, x1 - 1, 3.9, z0 - 0.05, c, MAT.NEON)
      lamps.push({ x: (x0 + x1) / 2, y: 3, z: z0 - 1, c })
    }
    if (rand() < 0.3 && height > 20) {
      const c = pick(PALETTE.neon), sx = x1 + 0.1, sz = z0 + 3 + rand() * (d - 6)
      b.box(sx, 6, sz - 0.25, sx + 1.4, 6 + Math.min(14, height - 8), sz + 0.25, c.map(v => v * 0.35), MAT.METAL)
      for (let y = 7; y < 6 + Math.min(14, height - 8) - 1; y += 2.2) b.box(sx + 0.2, y, sz - 0.3, sx + 1.2, y + 1.2 * (0.5 + rand() * 0.5), sz + 0.3, c, MAT.NEON)
    }
  }

  const mid = (N - 1) / 2
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const b = chunks[Math.floor(i / 3) * 3 + Math.floor(j / 3)]
    const cx = cellCentre(i), cz = cellCentre(j), h = BLOCK / 2
    const x0 = cx - h, x1 = cx + h, z0 = cz - h, z1 = cz + h
    b.box(x0 - 3, 0, z0 - 3, x1 + 3, 0.18, z1 + 3, [0.5, 0.48, 0.47], MAT.WALK, 0, [0.5, 0.48, 0.47], MAT.WALK)
    // street lamps on two corners
    for (const [lx, lz] of [[x0 - 2, z0 - 2], [x1 + 2, z1 + 2]]) {
      b.box(lx - 0.12, 0, lz - 0.12, lx + 0.12, 6, lz + 0.12, [0.16, 0.17, 0.2], MAT.METAL)
      b.box(lx - 0.4, 6, lz - 0.4, lx + 0.4, 6.3, lz + 0.4, [1, 0.85, 0.55], MAT.NEON)
      lamps.push({ x: lx, y: 6, z: lz, c: [1, 0.75, 0.4] })
    }
    const d = Math.hypot(i - mid, j - mid)

    if (i === mid && j === mid) {                       // The Spire, the Halcyon Grid tower
      const col = rgb(0x26374d), trim = rgb(0xe8c48a)
      let y = 0, w = 0
      for (const [h2, hw] of SPIRE) {
        w = hw
        b.box(cx - w, y, cz - w, cx + w, y + h2, cz + w, col, MAT.GLASS, 7, [0.3, 0.3, 0.33])
        solid(cx - w, y, cz - w, cx + w, y + h2, cz + w, 'wall')
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(cx + sx * w - 0.6, y, cz + sz * w - 0.6, cx + sx * w + 0.6, y + h2 + 2, cz + sz * w + 0.6, trim, MAT.METAL, 0, trim, MAT.METAL)
        y += h2
        b.box(cx - w - 0.6, y - 1.2, cz - w - 0.6, cx + w + 0.6, y - 0.6, cz + w + 0.6, rgb(0x37e2d5), MAT.NEON, 0, trim, MAT.METAL)
      }
      b.cylinder(cx, cz, 1.6, y, y + 34, [0.55, 0.57, 0.62], MAT.METAL, 8, 4)
      for (let k = 6; k < 34; k += 7) b.cylinder(cx, cz, 2.6, y + k, y + k + 0.6, rgb(0x37e2d5), MAT.NEON, 8)
      solid(cx - 1.4, y, cz - 1.4, cx + 1.4, y + 34, cz + 1.4, 'prop')
      roofs.push({ x: cx + 3, z: cz + 3, y, x0: cx - w - 3, z0: cz - w - 3, x1: cx + w + 3, z1: cz + w + 3, spire: true })
      continue
    }
    if ((i === 2 && j === 6) || (i === 6 && j === 2)) { // parks
      b.box(x0, 0.18, z0, x1, 0.5, z1, rgb(0x4f7d45), MAT.LEAF, 0, rgb(0x4f7d45), MAT.LEAF)
      for (let k = 0; k < 26; k++) {
        const tx = x0 + 4 + rand() * (BLOCK - 8), tz = z0 + 4 + rand() * (BLOCK - 8), r = 1.6 + rand() * 1.6
        b.box(tx - 0.2, 0.5, tz - 0.2, tx + 0.2, 2.6, tz + 0.2, rgb(0x5c4030), MAT.CONCRETE)
        b.cylinder(tx, tz, r, 2.4, 3.4, rgb(rand() < 0.3 ? 0xd9833f : 0x3f7a4a), MAT.LEAF, 7, r * 1.4)
      }
      continue
    }
    const base = d < 1.6 ? 95 : d < 2.7 ? 62 : d < 3.8 ? 40 : 26
    const industrial = i >= N - 2 && j <= 1
    const height = () => industrial ? 10 + rand() * 10 : clamp(base * (0.65 + rand() * 0.75), 14, 150)
    const r = rand(), gap = 4
    if (industrial) {
      building(b, x0, z0, x1, cz - gap / 2, height()); building(b, x0, cz + gap / 2, x1, z1, height())
    } else if (r < 0.2) building(b, x0 + 3, z0 + 3, x1 - 3, z1 - 3, height() * 1.15)
    else if (r < 0.55) {
      const sx = cx + (rand() - 0.5) * 14
      building(b, x0, z0, sx - gap / 2, z1, height()); building(b, sx + gap / 2, z0, x1, z1, height())
    } else {
      const sx = cx + (rand() - 0.5) * 12, sz = cz + (rand() - 0.5) * 12
      building(b, x0, z0, sx - gap / 2, sz - gap / 2, height()); building(b, sx + gap / 2, z0, x1, sz - gap / 2, height())
      building(b, x0, sz + gap / 2, sx - gap / 2, z1, height()); building(b, sx + gap / 2, sz + gap / 2, x1, z1, height())
    }
  }

  // ---- ground, quay and harbor cranes
  const g = new Builder()
  g.quad([-SHORE, 0, -SHORE], [-SHORE, 0, SHORE], [SHORE, 0, SHORE], [SHORE, 0, -SHORE], [0, 1, 0], [0.2, 0.2, 0.23], MAT.STREET, 0)
  for (const s of [-1, 1]) {
    g.box(-SHORE, -4, s * SHORE - 1, SHORE, 0.6, s * SHORE + 1, [0.42, 0.4, 0.38], MAT.CONCRETE, 0, [0.5, 0.47, 0.44], MAT.CONCRETE)
    g.box(s * SHORE - 1, -4, -SHORE, s * SHORE + 1, 0.6, SHORE, [0.42, 0.4, 0.38], MAT.CONCRETE, 0, [0.5, 0.47, 0.44], MAT.CONCRETE)
  }
  for (let k = 0; k < 4; k++) { // cranes on the east quay
    const x = SHORE - 7, z = -HALF + 60 + k * 120, c = rgb(k % 2 ? 0xd9672f : 0xe0b23a)
    for (const dz of [-7, 7]) { g.box(x - 1, 0, z + dz - 1, x + 1, 46, z + dz + 1, c, MAT.METAL); solid(x - 1, 0, z + dz - 1, x + 1, 46, z + dz + 1, 'prop') }
    g.box(x - 2, 46, z - 9, x + 2, 50, z + 9, c, MAT.METAL); solid(x - 2, 46, z - 9, x + 2, 50, z + 9, 'prop')
    g.box(x - 2, 48, z - 1.2, x + 40, 50, z + 1.2, c, MAT.METAL); solid(x, 48, z - 1.2, x + 40, 50, z + 1.2, 'prop')
  }

  // ---- queries
  let stamp = 0
  const found = []
  /** Solids whose footprint may touch the square of half-size r around (x, z). The array is reused. */
  function near(x, z, r) {
    found.length = 0; stamp++
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++)
      for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) {
        const list = grid.get(key(i, j))
        if (list) for (const s of list) if (s.stamp !== stamp) { s.stamp = stamp; found.push(s) }
      }
    return found
  }
  /** Highest surface at (x, z) no higher than y. */
  function floorAt(x, z, y = 1e9) {
    let f = Math.abs(x) <= SHORE && Math.abs(z) <= SHORE ? 0 : -3
    for (const s of near(x, z, 0.1)) if (x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1 && s.y1 <= y + 0.6 && s.y1 > f) f = s.y1
    return f
  }
  /** Distance along a ray to the first solid, or max. */
  function ray(ox, oy, oz, dx, dy, dz, max) {
    let best = max
    for (const s of near(ox + dx * max / 2, oz + dz * max / 2, max / 2 + 2)) {
      let t0 = 0, t1 = best
      for (const [o, d, lo, hi] of [[ox, dx, s.x0, s.x1], [oy, dy, s.y0, s.y1], [oz, dz, s.z0, s.z1]]) {
        if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) { t1 = -1; break } continue }
        let a = (lo - o) / d, b = (hi - o) / d
        if (a > b) { const t = a; a = b; b = t }
        if (a > t0) t0 = a
        if (b < t1) t1 = b
        if (t0 > t1) break
      }
      if (t0 <= t1 && t0 < best) best = t0
    }
    return best
  }
  /** The roof closest to a point, optionally with a minimum size. */
  function roofNear(x, z, minSize = 14) {
    let best = null, bd = 1e9
    for (const r of roofs) {
      if (r.spire || Math.min(r.x1 - r.x0, r.z1 - r.z0) < minSize) continue
      const d = (r.x - x) ** 2 + (r.z - z) ** 2
      if (d < bd) { bd = d; best = r }
    }
    return best
  }

  return { chunks: chunks.map(c => c.arrays()), ground: g.arrays(), solids, roofs, lamps, signs, near, floorAt, ray, roofNear, spire: roofs.find(r => r.spire), shadow: bakeShadow(solids) }
}

/**
 * For every point of the city: the height below which the sun is blocked. One sweep from the sun side,
 * so the long evening shadows across streets and walls cost a single texture read at run time.
 */
export const SHADOW_SIZE = 768, SHADOW_SPAN = SHORE * 2 + 40
function bakeShadow(solids) {
  const n = SHADOW_SIZE, cell = SHADOW_SPAN / n, org = -SHADOW_SPAN / 2
  const height = new Float32Array(n * n)
  for (const s of solids) {
    const i0 = Math.max(0, Math.round((s.x0 - org) / cell)), i1 = Math.min(n, Math.round((s.x1 - org) / cell))
    const j0 = Math.max(0, Math.round((s.z0 - org) / cell)), j1 = Math.min(n, Math.round((s.z1 - org) / cell))
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) if (s.y1 > height[j * n + i]) height[j * n + i] = s.y1
  }
  const [sx, sy, sz] = SUN                        // sun is toward -x, +z
  const ox = sx / sz, step = Math.hypot(ox, 1) * cell, drop = step * sy / Math.hypot(sx, sz)
  const sh = new Float32Array(n * n)
  for (let j = n - 2; j >= 0; j--) for (let i = 0; i < n; i++) {
    const fi = i + ox, a = Math.max(0, Math.floor(fi)), t = clamp(fi - a, 0, 1), up = (j + 1) * n
    const b = Math.min(n - 1, a + 1)
    const v0 = Math.max(height[up + a], sh[up + a]), v1 = Math.max(height[up + b], sh[up + b])
    sh[j * n + i] = Math.max(0, v0 + (v1 - v0) * t - drop)
  }
  const data = new Uint8Array(n * n)
  for (let k = 0; k < n * n; k++) data[k] = Math.min(255, Math.round(sh[k]))
  return {
    data,
    /** 1 in sunlight, 0 in shade. */
    lit(x, y, z) {
      const i = Math.floor((x - org) / cell), j = Math.floor((z - org) / cell)
      if (i < 0 || j < 0 || i >= n || j >= n) return 1
      return clamp((y - data[j * n + i] + 1.5) / 3, 0, 1)
    },
  }
}
