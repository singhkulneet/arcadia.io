// The city plan: road grid, blocks, buildings, collision, line of sight and routes. No rendering here.
import { rng, pick, clamp } from './util.js'

export const BLOCK = 90, NX = 14, NZ = 10            // blocks across and down
export const ROAD = 7, WALK = 3.5, EDGE = ROAD + WALK   // half road width, sidewalk, block inset
export const roadX = i => (i - NX / 2) * BLOCK
export const roadZ = j => (j - NZ / 2) * BLOCK
export const WEST = roadX(0) - 55, EAST = roadX(NX) + 45, NORTH = roadZ(0) - 45, SHORE = roadZ(NZ) + 78
export const LANE = 3.4

export function district(i, j) {
  if (j >= NZ - 1) return 'The Boardwalk'
  if (i <= 2) return 'Old Harbor'
  if (j <= 1) return 'Sundown Heights'
  if (i >= 11) return 'The Flats'
  if (i >= 5 && i <= 8 && j >= 2 && j <= 5) return 'Glassline'
  return 'Palm Ward'
}

/** Blocks with a fixed purpose. kind: building keeps a landmark building, lot and park stay open. */
export const PLACES = {
  bar:      { i: 1,  j: 8, name: 'The Dry Dock', sign: 'THE DRY DOCK', icon: 'R', color: 0x7a3b2e },
  home:     { i: 3,  j: 8, name: 'Dez’s flat', sign: 'SEAGLASS APTS', icon: 'H', color: 0x3f8f7a },
  guns:     { i: 5,  j: 7, name: 'Liberty Pawn & Ammo', sign: 'LIBERTY PAWN · GUNS', icon: 'G', color: 0x8a6d2f },
  hospital: { i: 4,  j: 4, name: 'St. Brine Hospital', sign: 'ST. BRINE · WE BILL FAST', icon: '+', color: 0xd9dde2 },
  police:   { i: 9,  j: 3, name: 'Precinct 9', sign: 'SCPD PRECINCT 9', icon: 'P', color: 0x3c4d6e },
  spray1:   { i: 10, j: 7, name: 'Shine & Forget', sign: 'SHINE & FORGET', icon: 'S', color: 0x2e6c8c, lot: true },
  spray2:   { i: 3,  j: 2, name: 'No Questions Auto Body', sign: 'NO QUESTIONS AUTOBODY', icon: 'S', color: 0x2e6c8c, lot: true },
  tower:    { i: 7,  j: 3, name: 'Vale Tower', sign: 'VALE SHORES', icon: 'V', color: 0xcfd8e6 },
  sal:      { i: 12, j: 6, name: 'Sal’s Easy Money', sign: 'SAL’S EASY MONEY', icon: '$', color: 0x5c6b2c },
  garage:   { i: 2,  j: 6, name: 'Pim’s garage', sign: 'PIM’S PARTS', icon: 'M', color: 0x6a4a86, lot: true },
  docks:    { i: 0,  j: 5, name: 'Pier 6 yard', icon: '', lot: true, yard: true },
  depot:    { i: 12, j: 2, name: 'Brinx-ish depot', icon: '', lot: true, yard: true },
  site:     { i: 9,  j: 7, name: 'Vale construction site', icon: '', lot: true, yard: true },
  scrap:    { i: 13, j: 8, name: 'Marsh scrapyard', icon: '', lot: true, yard: true },
  cannery:  { i: 1,  j: 2, name: 'Old cannery', icon: '', lot: true, yard: true },
  court:    { i: 12, j: 4, name: 'Flats court', icon: '', lot: true },
  park:     { i: 6,  j: 6, name: 'Founders Park', icon: '', park: true },
  park2:    { i: 10, j: 1, name: 'Heights green', icon: '', park: true },
}
/** Buildings the player can buy. They pay out on a timer. */
export const PROPERTIES = [
  { id: 'carwash', name: 'Suds Brothers Carwash', price: 6000, pays: 300, i: 8, j: 8 },
  { id: 'arcade', name: 'Quarter Tide Arcade', price: 15000, pays: 850, i: 5, j: 8 },
  { id: 'club', name: 'Club Undertow', price: 40000, pays: 2500, i: 7, j: 6 },
]

const SHOPS = ['NOODLE HEAVEN', 'PAWN & PRAY', 'TACO TIDE', '24H LIQUOR', 'BAIT + VAPE', 'DISCOUNT LAWYERS', 'KRAB SHACK', 'SUNBURN CO', 'PAYDAY NOW', 'GULL DONUTS', 'MATTRESS WAR', 'PHONE FIXX', 'BIG DEBT BANK', 'MERCY TATTOO', 'CRYPTO KEVIN', 'SURF OR DIE', 'CLINIC? MAYBE', 'DOLLAR ABYSS', 'HOTEL MIRAGE', 'LUCKY EEL', 'VINYL GRAVE', 'PROTEIN PIT', 'GOD & GUMBO', 'FAMILY VALUES XXL']

export function buildMap(seed = 7) {
  const r = rng(seed)
  const blocks = [], signs = [], trees = [], lamps = [], crates = [], parking = []
  const special = {}
  for (const [id, p] of Object.entries(PLACES)) special[p.i + ',' + p.j] = { id, ...p }
  for (const p of PROPERTIES) special[p.i + ',' + p.j] = { id: p.id, name: p.name, sign: p.name.toUpperCase(), color: 0xb0588a }

  for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
    const x0 = roadX(i) + EDGE, x1 = roadX(i + 1) - EDGE, z0 = roadZ(j) + EDGE, z1 = roadZ(j + 1) - EDGE
    const d = district(i, j), sp = special[i + ',' + j]
    const block = { i, j, x0, x1, z0, z1, district: d, boxes: [], ground: 'paved', special: sp }
    blocks.push(block)
    const W = x1 - x0
    const add = (bx0, bz0, bx1, bz1, h, style, tint) => block.boxes.push({ x0: bx0, z0: bz0, x1: bx1, z1: bz1, h, style, tint })
    const sign = (b, text, hue) => signs.push({ x: (b.x0 + b.x1) / 2, z: b.z1 + 0.25, y: 4.3, w: Math.min(16, (b.x1 - b.x0) * 0.8), h: 2, text, hue, face: 0 })

    if (sp && sp.park) {
      block.ground = 'grass'
      for (let k = 0; k < 40; k++) {
        const x = x0 + 4 + r() * (W - 8), z = z0 + 4 + r() * (W - 8)
        if (Math.abs(x - (x0 + x1) / 2) > 6 && Math.abs(z - (z0 + z1) / 2) > 6) trees.push({ x, z, s: 0.8 + r() * 0.7, palm: r() < 0.35 })
      }
    } else if (sp && sp.lot) {
      block.ground = 'lot'
      // A yard has a shed at the back and stacks of containers to fight around.
      add(x0 + 2, z0 + 2, x0 + 30, z0 + 16, 7, 4, sp.color || 0x6d7178)
      if (sp.sign) sign(block.boxes[0], sp.sign, 30)
      if (sp.yard) for (let k = 0; k < 11; k++) {
        const cx = x0 + 8 + (k % 4) * 17 + r() * 4, cz = z0 + 26 + Math.floor(k / 4) * 15 + r() * 3
        const tall = r() < 0.3 ? 5 : 2.5
        const along = r() < 0.5
        const box = { x0: cx, z0: cz, x1: cx + (along ? 7 : 2.8), z1: cz + (along ? 2.8 : 7), h: tall, style: 6, tint: pick([0x9c3d2e, 0x2e5f8a, 0x3f7a4a, 0xb4862c, 0x777c84], r) }
        block.boxes.push(box); crates.push(box)
      }
    } else if (sp && sp.id === 'tower') {
      add(x0 + 14, z0 + 10, x1 - 14, z1 - 18, 150, 0, 0x8fa9c9)
      add(x0 + 24, z0 + 18, x1 - 24, z1 - 26, 178, 0, 0xa9c2e0)
      sign({ x0: x0 + 14, x1: x1 - 14, z1: z1 - 18 }, sp.sign, 210)
    } else if (sp) {
      add(x0 + 10, z0 + 24, x1 - 10, z1 - 4, sp.id === 'hospital' ? 26 : 9, sp.id === 'hospital' ? 3 : 2, sp.color)
      sign(block.boxes[0], sp.sign, sp.id === 'police' ? 215 : 20)
      add(x0 + 2, z0 + 2, x1 - 2, z0 + 18, 12 + r() * 14, 1, 0x8b6a5a)
    } else if (d === 'Glassline') {
      const two = r() < 0.55, mid = (x0 + x1) / 2
      const tint = () => pick([0x7f9bb8, 0x9bb0c4, 0x64808f, 0xb8c2cc, 0x8c7f9e], r)
      if (two) { add(x0 + 2, z0 + 2, mid - 4, z1 - 2, 40 + r() * 75, 0, tint()); add(mid + 4, z0 + 2, x1 - 2, z1 - 2, 28 + r() * 60, r() < 0.4 ? 3 : 0, tint()) }
      else add(x0 + 5, z0 + 5, x1 - 5, z1 - 5, 55 + r() * 80, 0, tint())
      for (const b of block.boxes) if (r() < 0.6) sign(b, pick(SHOPS, r), r() * 360)
    } else {
      const harbor = d === 'Old Harbor', hills = d === 'Sundown Heights', beach = d === 'The Boardwalk', flats = d === 'The Flats'
      if (hills) block.ground = 'grass'
      const half = W / 2
      for (const [qx, qz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        if (!hills && !harbor && r() < 0.08) continue
        const gap = hills ? 8 : 2.6
        const bx0 = x0 + qx * half + gap * r() + 1, bx1 = x0 + (qx + 1) * half - gap * r() - 1
        const bz0 = z0 + qz * half + gap * r() + 1, bz1 = z0 + (qz + 1) * half - gap * r() - 1
        const h = harbor ? 7 + r() * 6 : hills ? 6 + r() * 4 : beach ? 6 + r() * 9 : flats ? 12 + r() * 12 : 8 + r() * 20
        const style = harbor ? 4 : hills ? 5 : beach ? 3 : flats ? 1 : pick([1, 2, 2, 3], r)
        const tint = harbor ? pick([0x7d8288, 0x8a5a48, 0x5f7070], r) : hills ? pick([0xf0ebe0, 0xe8d7c0, 0xd9e2e4], r)
          : beach ? pick([0xf2a7a0, 0x8fd3c8, 0xf4d58d, 0xb7a6e0, 0xf7f1e3], r) : flats ? pick([0x9a5b46, 0x86604f, 0x70564a], r)
            : pick([0xd9b98c, 0xc97f63, 0xa8b8a0, 0xd8d0c0, 0x9d8fa8], r)
        add(bx0, bz0, bx1, bz1, h, style, tint)
        const b = block.boxes[block.boxes.length - 1]
        if (qz === 1 && !hills && r() < (harbor ? 0.3 : 0.7)) sign(b, pick(SHOPS, r), r() * 360)
        if (hills) for (let k = 0; k < 3; k++) trees.push({ x: bx0 - 2 + r() * 3, z: bz0 + r() * (bz1 - bz0), s: 0.7 + r() * 0.6, palm: r() < 0.5 })
      }
    }
    // Street trees and lamps along the sidewalks.
    for (let k = 0; k < 4; k++) {
      const t = 12 + k * 18
      if ((d === 'The Boardwalk' || d === 'Sundown Heights' || d === 'Palm Ward') && r() < 0.7) {
        trees.push({ x: x0 - 2.2, z: z0 + t, s: 0.9 + r() * 0.4, palm: d !== 'Palm Ward' || r() < 0.5 })
      }
      if (k % 2 === 0) {
        lamps.push({ x: x0 - 2.8, z: z0 + t + 8, dx: -1, dz: 0 }, { x: x1 + 2.8, z: z0 + t + 8, dx: 1, dz: 0 })
        lamps.push({ x: x0 + t + 8, z: z0 - 2.8, dx: 0, dz: -1 }, { x: x0 + t + 8, z: z1 + 2.8, dx: 0, dz: 1 })
      }
    }
    if (r() < 0.5) parking.push({ x: x0 + 14 + r() * 50, z: z1 + WALK + 1.6, h: r() < 0.5 ? Math.PI / 2 : -Math.PI / 2 })
  }
  // Palms along the beach.
  for (let x = WEST + 20; x < EAST; x += 17) trees.push({ x: x + r() * 6, z: roadZ(NZ) + 14 + r() * 26, s: 1 + r() * 0.6, palm: true })

  const blockAt = (i, j) => (i >= 0 && i < NX && j >= 0 && j < NZ ? blocks[i * NZ + j] : null)

  /** Calls f for every building box near a point. */
  function near(x, z, radius, f) {
    const i0 = Math.floor((x - radius) / BLOCK + NX / 2), i1 = Math.floor((x + radius) / BLOCK + NX / 2)
    const j0 = Math.floor((z - radius) / BLOCK + NZ / 2), j1 = Math.floor((z + radius) / BLOCK + NZ / 2)
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const b = blockAt(i, j)
      if (b) for (const box of b.boxes) f(box)
    }
  }

  /** Pushes a circle out of buildings and the city edge. Returns the contact normal, or null. */
  function collide(o, radius) {
    let hit = null
    near(o.x, o.z, radius + 1, b => {
      const cx = clamp(o.x, b.x0, b.x1), cz = clamp(o.z, b.z0, b.z1)
      let dx = o.x - cx, dz = o.z - cz
      const d2 = dx * dx + dz * dz
      if (d2 >= radius * radius) return
      let d = Math.sqrt(d2), push
      if (d > 1e-4) { dx /= d; dz /= d; push = radius - d }
      else { // centre is inside the box: leave by the nearest face
        const faces = [[o.x - b.x0, -1, 0], [b.x1 - o.x, 1, 0], [o.z - b.z0, 0, -1], [b.z1 - o.z, 0, 1]]
        faces.sort((a, c) => a[0] - c[0]);[push, dx, dz] = faces[0]; push += radius
      }
      o.x += dx * push; o.z += dz * push
      hit = { x: dx, z: dz }
    })
    if (o.x < WEST + radius) { o.x = WEST + radius; hit = { x: 1, z: 0 } }
    if (o.x > EAST - radius) { o.x = EAST - radius; hit = { x: -1, z: 0 } }
    if (o.z < NORTH + radius) { o.z = NORTH + radius; hit = { x: 0, z: 1 } }
    if (o.z > SHORE - radius) { o.z = SHORE - radius; hit = { x: 0, z: -1 } }
    return hit
  }

  /** Distance along a flat ray (unit dx,dz) to the first building, or max. Boxes lower than y are passed over. */
  function ray(x, z, dx, dz, max, y = 1.4) {
    let best = max
    const step = 40
    for (let s = 0; s < best + step; s += step) {
      const t = Math.min(s, max)
      near(x + dx * t, z + dz * t, step * 0.6, b => {
        if (b.h < y) return
        let t0 = 0, t1 = best
        for (const [o, d, lo, hi] of [[x, dx, b.x0, b.x1], [z, dz, b.z0, b.z1]]) {
          if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) return; continue }
          let a = (lo - o) / d, c = (hi - o) / d
          if (a > c) { const q = a; a = c; c = q }
          t0 = Math.max(t0, a); t1 = Math.min(t1, c)
          if (t0 > t1) return
        }
        best = t0
      })
      if (s >= max) break
    }
    return best
  }
  const sees = (ax, az, bx, bz) => {
    const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz)
    return d < 0.5 || ray(ax, az, dx / d, dz / d, d) >= d - 0.01
  }

  /** Nearest intersection to a point. */
  const nodeAt = (x, z) => ({ i: clamp(Math.round(x / BLOCK + NX / 2), 0, NX), j: clamp(Math.round(z / BLOCK + NZ / 2), 0, NZ) })

  /** Street route between two points, as a list of points. */
  function route(ax, az, bx, bz) {
    const a = nodeAt(ax, az), b = nodeAt(bx, bz)
    const pts = [{ x: ax, z: az }]
    let { i, j } = a
    pts.push({ x: roadX(i), z: roadZ(j) })
    while (i !== b.i || j !== b.j) { // the grid is complete, so walking the longer side first is a shortest path
      if (Math.abs(b.i - i) >= Math.abs(b.j - j)) i += Math.sign(b.i - i); else j += Math.sign(b.j - j)
      pts.push({ x: roadX(i), z: roadZ(j) })
    }
    pts.push({ x: bx, z: bz })
    // Already part-way along the first or last street: don't send anyone back to the corner behind them.
    const between = (p, m, n) => (Math.abs(m.z - n.z) < 1 ? Math.abs(p.z - m.z) < EDGE && (p.x - m.x) * (p.x - n.x) < 0 : Math.abs(p.x - m.x) < EDGE && (p.z - m.z) * (p.z - n.z) < 0)
    if (pts.length >= 4 && between(pts[0], pts[1], pts[2])) pts.splice(1, 1)
    const n = pts.length
    if (n >= 4 && between(pts[n - 1], pts[n - 2], pts[n - 3])) pts.splice(n - 2, 1)
    return pts
  }

  /** A spot on the sidewalk or road at the south side of a block. */
  const spot = (i, j, kind = 'walk', along = 0.5) => {
    const x = roadX(i) + BLOCK * along
    const z = kind === 'road' ? roadZ(j + 1) - LANE : kind === 'yard' ? roadZ(j + 1) - BLOCK * 0.3 : roadZ(j + 1) - ROAD - WALK * 0.55
    return { x, z }
  }
  const place = (id, kind, along) => { const p = PLACES[id] || PROPERTIES.find(q => q.id === id); return spot(p.i, p.j, kind, along) }

  return { blocks, signs, trees, lamps, crates, parking, blockAt, near, collide, ray, sees, nodeAt, route, spot, place }
}
