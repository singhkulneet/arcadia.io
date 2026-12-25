// A basketball player: one skinned mesh over a small skeleton, built and posed in code.
// Model space: faces +X, up +Y, the player's right hand is +Z. Feet on y = 0, 1.9 tall before scaling.
import * as THREE from 'three'

const BONES = ['root', 'hips', 'spine', 'chest', 'neck', 'head', 'lS', 'lE', 'lH', 'rS', 'rE', 'rH', 'lT', 'lK', 'lF', 'rT', 'rK', 'rF']
const B = Object.fromEntries(BONES.map((n, i) => [n, i]))
const PARENT = { hips: 'root', spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', lS: 'chest', lE: 'lS', lH: 'lE', rS: 'chest', rE: 'rS', rH: 'rE', lT: 'hips', lK: 'lT', lF: 'lK', rT: 'hips', rK: 'rT', rF: 'rK' }
const AT = { root: [0, 0, 0], hips: [0, 1.0, 0], spine: [0, 1.13, 0], chest: [0, 1.34, 0], neck: [0, 1.6, 0], head: [0.01, 1.68, 0] }
for (const [k, z] of [['l', -1], ['r', 1]]) Object.assign(AT, { [k + 'S']: [0, 1.53, z * 0.25], [k + 'E']: [0, 1.2, z * 0.285], [k + 'H']: [0, 0.9, z * 0.3], [k + 'T']: [0, 0.97, z * 0.12], [k + 'K']: [0, 0.53, z * 0.125], [k + 'F']: [0, 0.1, z * 0.13] })

class Builder {
  constructor() { this.pos = []; this.col = []; this.si = []; this.sw = []; this.idx = []; this.c = new THREE.Color() }
  vertex(x, y, z, color, a, b, wb) {
    this.pos.push(x, y, z)
    this.c.set(color)
    this.col.push(this.c.r, this.c.g, this.c.b)
    this.si.push(B[a], B[b || a], 0, 0)
    this.sw.push(1 - (wb || 0), wb || 0, 0, 0)
    return this.pos.length / 3 - 1
  }
  /** rings from bottom to top: [y, rx, rz, color, bone, otherBone, weight, x, z]. Consecutive rings are joined. */
  loft(rings, sides) {
    const starts = rings.map(([y, rx, rz, c, a, b, w, x = 0, z = 0]) => {
      const start = this.pos.length / 3
      for (let i = 0; i < sides; i++) {
        const t = i / sides * Math.PI * 2
        this.vertex(x + Math.cos(t) * rx, y, z + Math.sin(t) * rz, typeof c === 'function' ? c(i, sides) : c, a, b, w)
      }
      return start
    })
    for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides, a = starts[r] + i, b = starts[r] + j, c = starts[r + 1] + i, d = starts[r + 1] + j
      this.idx.push(a, c, b, b, c, d)
    }
    for (const [ri, top] of [[0, false], [rings.length - 1, true]]) {
      const [y, , , c, a, b, w, x = 0, z = 0] = rings[ri], centre = this.vertex(x, y, z, typeof c === 'function' ? c(0, sides) : c, a, b, w)
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides
        this.idx.push(centre, starts[ri] + (top ? j : i), starts[ri] + (top ? i : j))
      }
    }
  }
  add(geo, bone, color, x, y, z, sx = 1, sy = 1, sz = 1) {
    geo.scale(sx, sy, sz); geo.translate(x, y, z)
    const p = geo.attributes.position, start = this.pos.length / 3
    for (let i = 0; i < p.count; i++) this.vertex(p.getX(i), p.getY(i), p.getZ(i), color, bone)
    if (geo.index) for (let i = 0; i < geo.index.count; i++) this.idx.push(start + geo.index.getX(i))
    else for (let i = 0; i < p.count; i++) this.idx.push(start + i)
    geo.dispose()
  }
  geometry() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3))
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4))
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4))
    g.setIndex(this.idx)
    g.computeVertexNormals()
    return g
  }
}

const lcg = seed => { let s = seed % 2147483647 || 1; s = (s * 48271) % 2147483647; return () => (s = (s * 16807) % 2147483647) / 2147483647 }

/** kit: { jersey, shorts, trim, shoe }, def: the player's skin, hair, style and band. */
function body(def, kit, sides) {
  const m = new Builder(), skin = def.skin, { jersey, shorts, trim } = kit
  const ball = (r, w = sides, h = Math.max(5, sides - 4)) => new THREE.SphereGeometry(r, w, h)
  const wide = 0.94 + (def.height - 1.83) * 0.35
  // What a player wears beyond the kit is his own, and always the same for him.
  const own = lcg(def.num * 131 + Math.round(def.height * 1000))
  const extra = { sleeve: own() < 0.24 ? (own() < 0.5 ? -1 : 1) : 0, wrist: own() < 0.42 ? (own() < 0.5 ? -1 : 1) : 0, knee: own() < 0.3 ? (own() < 0.5 ? -1 : 1) : 0, beard: own() < 0.34, low: own() < 0.35, dark: own() < 0.5 }
  const gear = extra.dark ? '#16181f' : '#f3f3f0'
  // A stripe down each side: the vertices at the hips' widest points take the trim colour.
  const striped = base => (i, n) => (i === Math.round(n / 4) || i === Math.round(n * 3 / 4) ? trim : base)
  const shade = new THREE.Color(skin).multiplyScalar(0.62).getStyle()
  // Torso: shorts, waistband, jersey with a collar line.
  m.loft([
    [0.9, 0.11, 0.17 * wide, striped(shorts), 'hips'], [1.02, 0.125, 0.18 * wide, striped(shorts), 'hips'], [1.07, 0.122, 0.172 * wide, trim, 'hips', 'spine', 0.3],
    [1.09, 0.118, 0.165 * wide, striped(jersey), 'hips', 'spine', 0.5], [1.18, 0.108, 0.158 * wide, striped(jersey), 'spine'], [1.32, 0.13, 0.19 * wide, striped(jersey), 'spine', 'chest', 0.6],
    [1.46, 0.145, 0.228 * wide, striped(jersey), 'chest'], [1.56, 0.11, 0.215 * wide, jersey, 'chest'], [1.6, 0.085, 0.13, trim, 'chest'], [1.62, 0.062, 0.07, skin, 'chest', 'neck', 0.5],
  ], sides)
  m.loft([[1.56, 0.062, 0.064, skin, 'neck'], [1.7, 0.058, 0.06, skin, 'neck', 'head', 0.7]], sides)
  m.add(ball(0.118), 'head', skin, 0.01, 1.785, 0, 1, 1.14, 0.93)
  // A face: eyes under brows, a nose, a mouth, ears, and for some a beard.
  for (const z of [-0.04, 0.04]) {
    m.add(new THREE.BoxGeometry(0.012, 0.016, 0.026), 'head', '#140d0a', 0.124, 1.8, z)
    m.add(new THREE.BoxGeometry(0.012, 0.008, 0.036), 'head', def.style === 3 ? shade : def.hair, 0.123, 1.818, z)
    m.add(ball(0.026, 6, 4), 'head', skin, 0.012, 1.785, z * 2.85, 0.6, 1.2, 0.5)
  }
  m.add(new THREE.BoxGeometry(0.02, 0.04, 0.026), 'head', skin, 0.126, 1.765, 0)
  m.add(new THREE.BoxGeometry(0.01, 0.008, 0.046), 'head', shade, 0.118, 1.728, 0)
  if (extra.beard) m.add(ball(0.1, 8, 5), 'head', def.hair, 0.03, 1.712, 0, 0.98, 0.62, 0.92)
  if (def.style === 0) m.add(ball(0.122), 'head', def.hair, -0.014, 1.822, 0, 1, 0.92, 0.97)
  else if (def.style === 1) m.add(ball(0.142), 'head', def.hair, -0.025, 1.845, 0, 1, 0.9, 1)
  else if (def.style === 2) m.add(new THREE.CylinderGeometry(0.108, 0.114, 0.11, sides), 'head', def.hair, -0.015, 1.89, 0)
  if (def.band) m.add(new THREE.TorusGeometry(0.117, 0.014, 4, sides).rotateX(Math.PI / 2), 'head', trim, 0.008, 1.838, 0, 1.02, 1, 0.96)
  for (const [k, z] of [['l', -1], ['r', 1]]) {
    const S = k + 'S', E = k + 'E', H = k + 'H', T = k + 'T', K = k + 'K', F = k + 'F'
    m.add(ball(0.078), S, skin, 0, 1.52, z * 0.243 * wide)
    // An arm sleeve covers the whole arm; a wristband is just the cuff.
    const arm = extra.sleeve === z ? gear : skin, cuff = extra.wrist === z ? trim : arm
    m.loft([[1.19, 0.047, 0.047, arm, E, S, 0.5, 0, z * 0.285], [1.36, 0.06, 0.058, arm, S, null, 0, 0, z * 0.268], [1.5, 0.066, 0.064, arm, S, null, 0, 0, z * 0.25], [1.52, 0.066, 0.064, skin, S, null, 0, 0, z * 0.248]], sides - 2)
    m.loft([[0.9, 0.031, 0.034, cuff, E, null, 0, 0, z * 0.3], [0.945, 0.032, 0.035, cuff, E, null, 0, 0, z * 0.298], [0.95, 0.031, 0.034, arm, E, null, 0, 0, z * 0.298], [1.11, 0.052, 0.05, arm, E, null, 0, 0, z * 0.29], [1.21, 0.047, 0.047, arm, E, S, 0.5, 0, z * 0.285]], sides - 2)
    m.add(ball(0.052, 8, 6), H, skin, 0.005, 0.845, z * 0.3, 0.6, 1.35, 1)
    // Shorts leg, thigh, shin, sock and shoe.
    const outer = i => (z > 0 ? i === Math.round(sides / 4) : i === Math.round(sides * 3 / 4))
    const leg = (i, n) => (outer(i) ? trim : shorts)
    m.loft([[0.66, 0.092, 0.09, trim, T, null, 0, 0, z * 0.123], [0.69, 0.092, 0.09, leg, T, null, 0, 0, z * 0.122], [0.97, 0.108, 0.105, leg, T, 'hips', 0.35, 0, z * 0.11]], sides)
    // A knee sleeve, long or short socks.
    const knee = extra.knee === z ? gear : skin, sock = extra.low ? 0.17 : 0.27
    m.loft([[0.52, 0.057, 0.057, knee, K, T, 0.5, 0, z * 0.125], [0.6, 0.066, 0.064, knee, T, null, 0, 0, z * 0.124], [0.66, 0.072, 0.07, skin, T, null, 0, 0, z * 0.123], [0.8, 0.082, 0.078, skin, T, null, 0, 0, z * 0.121]], sides - 2)
    m.loft([[0.1, 0.04, 0.04, '#f3f3f0', K, null, 0, 0, z * 0.13], [sock - 0.01, 0.048, 0.046, '#f3f3f0', K, null, 0, 0, z * 0.129], [sock, 0.048, 0.046, skin, K, null, 0, 0, z * 0.129], [0.4, 0.066, 0.06, skin, K, null, 0, -0.008, z * 0.127], [0.45, 0.062, 0.058, knee, K, null, 0, -0.004, z * 0.126], [0.53, 0.057, 0.057, knee, K, T, 0.5, 0, z * 0.125]], sides - 2)
    m.add(ball(0.08, sides, 6), F, kit.shoe, 0.05, 0.072, z * 0.13, 1.7, 0.85, 0.85)
    m.add(new THREE.BoxGeometry(0.27, 0.03, 0.13), F, trim, 0.05, 0.018, z * 0.13)
  }
  return m.geometry()
}

function numberTexture(num, last, color, trim) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128
  const g = c.getContext('2d')
  g.textAlign = 'center'; g.textBaseline = 'middle'
  g.fillStyle = color; g.strokeStyle = trim; g.lineWidth = 5
  g.font = '900 72px system-ui, sans-serif'
  g.strokeText(String(num), 64, 76); g.fillText(String(num), 64, 76)
  if (last) { g.font = '800 22px system-ui, sans-serif'; g.fillText(last.toUpperCase(), 64, 22, 120) }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

export class Player {
  constructor(def, kit, material, detail) {
    this.def = def
    this.bones = BONES.map(name => { const b = new THREE.Bone(); b.name = name; return b })
    this.b = Object.fromEntries(this.bones.map(b => [b.name, b]))
    for (const n of BONES) {
      const p = PARENT[n], at = AT[n], from = p ? AT[p] : [0, 0, 0]
      this.b[n].position.set(at[0] - from[0], at[1] - from[1], at[2] - from[2])
      if (p) this.b[p].add(this.b[n])
    }
    this.group = new THREE.Group()
    this.group.add(this.b.root)
    this.group.updateMatrixWorld(true)
    const geo = body(def, kit, detail)
    this.skeleton = new THREE.Skeleton(this.bones)
    const identity = new THREE.Matrix4()
    const skin = () => {
      const mesh = new THREE.SkinnedMesh(geo, material)
      mesh.bindMode = THREE.DetachedBindMode // the bones place it in the world, so a second copy can be mirrored
      mesh.bind(this.skeleton, identity)
      mesh.frustumCulled = false
      return mesh
    }
    this.mesh = skin()
    this.mirror = skin()
    this.mirror.scale.y = -1
    this.geo = geo
    this.textures = []
    this.planes = []
    for (const [x, turn, name, size] of [[0.152, Math.PI / 2, false, 0.2], [-0.158, -Math.PI / 2, true, 0.3]]) {
      const tex = numberTexture(def.num, name ? def.last : '', kit.number, kit.numberEdge)
      this.textures.push(tex)
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }))
      plane.position.set(x, 0.1, 0); plane.rotation.y = turn
      this.b.chest.add(plane)
      this.planes.push(plane)
    }
    this.scale = def.height / 1.9
    this.group.scale.setScalar(this.scale)
    this.pose = {}
    this.hold = [0, 0]
    this.cycle = Math.random() * 6
    this.idle = Math.random() * 6
    this.land = 0; this.air = false; this.look = 0; this.up = 0
  }

  dispose() {
    this.geo.dispose()
    for (const t of this.textures) t.dispose()
    for (const p of this.planes) { p.geometry.dispose(); p.material.dispose() }
    this.skeleton.dispose()
  }

  /** p: the simulated player. has: holds the ball. guard: is defending. ball: the ball. */
  animate(p, dt, { has, guard, ball, x, z, y, cheer }) {
    const speed = Math.hypot(p.vx, p.vz)
    // How much of the movement is forwards and how much sideways, seen from the way the player faces.
    const fx = Math.cos(p.face), fz = Math.sin(p.face)
    const ahead = speed > 0.05 ? (p.vx * fx + p.vz * fz) / speed : 1, side = speed > 0.05 ? (p.vz * fx - p.vx * fz) / speed : 0
    const run = Math.min(1, speed / 4.5)
    // Stride length grows with speed, so feet keep up with the floor instead of skating over it.
    const stride = guard ? 0.9 : 1.2 + run * 1.1
    this.cycle += dt * (speed < 0.15 ? 2.2 : speed / stride * Math.PI * 2) * (ahead < -0.3 ? -1 : 1)
    const t = POSE
    for (const k of KEYS) t[k] = 0
    const s = Math.sin(this.cycle), c = Math.cos(this.cycle)
    const straight = Math.min(1, Math.abs(ahead)), across = Math.min(1, Math.abs(side))
    const back = ahead < -0.3 ? 1 : 0
    t.lean = 0.07 + run * (back ? -0.05 : 0.22 * straight)
    const swing = run * (0.25 + straight * 0.55) * (back ? 0.6 : 1)
    t.lTh = s * swing + 0.06; t.rTh = -s * swing + 0.06
    t.lKn = -0.12 - run * (0.25 + Math.max(0, c) * 1.1 * straight); t.rKn = -0.12 - run * (0.25 + Math.max(0, -c) * 1.1 * straight)
    // Moving sideways is a shuffle: the legs open and close instead of swinging through.
    t.spread = across * run * (0.12 + s * 0.14)
    t.lSf = -s * 0.7 * run * straight + 0.05; t.rSf = s * 0.7 * run * straight + 0.05
    t.lEl = 0.35 + run * 0.9; t.rEl = 0.35 + run * 0.9
    t.lSo = t.rSo = 0.1
    t.hip = -Math.abs(c) * 0.05 * run + Math.sin(this.cycle * 0.5) * 0.008 * (1 - run)
    t.twist = s * 0.14 * run * straight
    // Standing still is never quite still: weight shifts from foot to foot, the shoulders breathe.
    this.idle += dt * (0.8 + (this.def.num % 5) * 0.07)
    const rest = (1 - run) * (y === 0 ? 1 : 0), sway = Math.sin(this.idle), breath = Math.sin(this.idle * 2.3)
    t.twist += sway * 0.07 * rest; t.spread += 0.035 * rest; t.lSo += (0.05 + breath * 0.025) * rest; t.rSo += (0.05 + breath * 0.025) * rest
    t.lTh += sway * 0.05 * rest; t.rTh -= sway * 0.05 * rest; t.lKn -= Math.max(0, sway) * 0.1 * rest; t.rKn -= Math.max(0, -sway) * 0.1 * rest
    // Coming down from a jump the knees take it.
    if (this.air && y === 0) this.land = 1
    this.air = y > 0.02
    this.land = Math.max(0, this.land - dt * 4.5)
    let rate = 16
    if (guard && !p.act && y === 0) {
      // Low stance, arms wide.
      const low = 0.55 - run * 0.25
      t.lTh += low; t.rTh += low; t.lKn -= low * 1.8; t.rKn -= low * 1.8; t.hip -= low * low * 0.42
      t.lean = 0.3; t.lSo = t.rSo = 1.15; t.lSf = t.rSf = 0.35; t.lEl = t.rEl = 0.7; t.spread += 0.2 * (1 - run * 0.7)
      if (p.handsUp) { t.rSf = 2.7; t.rEl = 0.2; t.rSo = 0.25; t.lean = 0.14 }
    }
    if (has && !p.act) {
      // Dribble: low and balanced, the free arm out to shield the ball.
      if (p.hand > 0) { t.lSf = 0.5; t.lEl = 1.25; t.lSo = 0.45 } else { t.rSf = 0.5; t.rEl = 1.25; t.rSo = 0.45 }
      t.lean += 0.14; t.lTh += 0.18; t.rTh += 0.18; t.lKn -= 0.34; t.rKn -= 0.34; t.hip -= 0.04
    }
    const k = p.act ? Math.min(1, p.t / p.dur) : 0
    if (p.act === 'shoot' || p.act === 'ft') {
      const lift = Math.min(1, p.t / 0.42), flick = p.released ? 1 : 0
      const dip = p.act === 'ft' ? Math.max(0, 1 - Math.abs(p.t - 0.25) * 4) : Math.max(0, 1 - p.t * 7)
      t.lean = 0.02; t.spread = 0.04
      t.rSf = 0.7 + lift * 1.85 + flick * 0.15; t.rEl = 1.9 - lift * 0.7 - flick * 1.1; t.rSo = 0.12
      t.lSf = 0.7 + lift * 1.65 - flick * 0.5; t.lEl = 1.5 - lift * 0.6; t.lSo = 0.22
      t.rHa = flick * 1.1
      t.lTh = t.rTh = 0.1 + dip * 0.6; t.lKn = t.rKn = -0.15 - dip * 1.1 - (y > 0 ? 0.25 : 0); t.hip = -dip * 0.14
      rate = 26
    } else if (p.act === 'layup' || p.act === 'dunk') {
      const up = Math.min(1, k / 0.56), after = k > 0.56
      t.lean = p.act === 'dunk' ? 0.05 - up * 0.2 : 0.1
      t.rSf = 0.8 + up * 2.1; t.rEl = 1.3 - up * 1.1; t.rSo = 0.15
      t.lSf = p.act === 'dunk' ? 0.8 + up * 1.9 : 0.5; t.lEl = 0.8 - up * 0.5; t.lSo = p.act === 'dunk' ? 0.2 : 0.7
      t.lTh = 1.15; t.lKn = -1.6; t.rTh = -0.2; t.rKn = p.act === 'dunk' ? -1.2 : -0.5
      if (after) { t.rSf = 1.5; t.lSf = p.act === 'dunk' ? 1.5 : 0.4; t.rEl = 0.5; t.lTh = 0.35; t.lKn = -0.6 }
      rate = 24
    } else if (p.act === 'fake') {
      // Everything a shot has except the jump.
      const up = Math.sin(k * Math.PI)
      t.lSf = t.rSf = 0.7 + up * 1.4; t.lEl = t.rEl = 1.7 - up * 0.5; t.lSo = t.rSo = 0.18
      t.lTh = t.rTh = 0.55 - up * 0.4; t.lKn = t.rKn = -0.95 + up * 0.7; t.hip = -0.12 * (1 - up); t.lean = 0.12
      rate = 28
    } else if (p.act === 'block') {
      t.rSf = 2.95; t.rEl = 0.1; t.rSo = 0.2; t.lSf = 2.6; t.lEl = 0.25; t.lSo = 0.3; t.lean = 0.02
      t.lTh = 0.15; t.rTh = -0.1; t.lKn = -0.4; t.rKn = -0.2; rate = 24
    } else if (p.act === 'pass') {
      const push = Math.min(1, k * 2.2)
      t.lSf = t.rSf = 0.7 + push * 0.8; t.lEl = t.rEl = 1.8 - push * 1.65; t.lSo = t.rSo = 0.15; t.lean = 0.12 + push * 0.14
      t.rTh += 0.35 * push; t.rKn -= 0.3 * push; rate = 30
    } else if (p.act === 'steal') {
      const jab = Math.sin(k * Math.PI)
      t.lean = 0.3 + jab * 0.25; t.rSf = 0.6 + jab * 0.9; t.rEl = 0.6 - jab * 0.45; t.rSo = 0.2; t.twist = -jab * 0.4
      t.lTh = 0.5; t.lKn = -0.7; t.rKn = -0.5; t.hip = -0.1; rate = 26
    } else if (p.act === 'move') {
      const bump = Math.sin(k * Math.PI), way = p.hand || 1
      t.lean = 0.42; t.hip = -0.16; t.lTh += 0.45; t.rTh += 0.45; t.lKn -= 0.9; t.rKn -= 0.9
      t.lSo = t.rSo = 0.6; t.lSf = t.rSf = 0.3; t.lEl = t.rEl = 0.8
      if (p.style === 'spin') { t.spin = -way * k * Math.PI * 2; t.hip = -0.14 }
      else if (p.style === 'stepback') { t.lean = -0.02; t.lTh = 0.95; t.lKn = -0.7; t.rTh = -0.35 * bump; t.rKn = -0.8; t.hip = -0.14 }
      else if (p.style === 'hesi') { if (k < 0.45) { t.lean = 0.02; t.hip = -0.03; t.lTh = 0.2; t.rTh = 0; t.lKn = -0.3; t.rKn = -0.15 } else t.lean = 0.52 }
      else if (p.style === 'between') { t.lTh = 0.85; t.rTh = -0.35; t.lKn = -0.9; t.rKn = -0.8; t.hip = -0.24; t.spread = 0.12 }
      else { t.twist = way * bump * 0.55; t.spread = 0.24 * bump }
      rate = 30
    } else if (p.act === 'stumble') {
      t.lean = -0.25; t.lTh = 0.9; t.lKn = -0.4; t.rTh = -0.4; t.rKn = -1.1; t.hip = -0.22; t.lSo = t.rSo = 1.4; t.lSf = -0.4; t.rSf = 0.8; t.twist = 0.5
      rate = 14
    }
    if (cheer > 0 && !p.act && !has) {
      t.rSf = 2.7 + Math.sin(this.cycle * 2) * 0.25; t.rEl = 0.5; t.lSf = 0.4; t.lEl = 1.4; t.lean = -0.05
    }
    if (p.act === 'layup' && p.style === 'floater' && k < 0.6) { t.lSf = 0.6; t.lEl = 1.1 }
    if (p.act === 'layup' && p.style === 'euro' && k < 0.5) t.twist = Math.sin(k * 2 * Math.PI) * 0.6
    if (p.act === 'dunk' && p.style === 'two') { t.lSf = t.rSf; t.lEl = t.rEl }
    if (this.land > 0 && !p.act) { const d = this.land * this.land; t.lTh += d * 0.5; t.rTh += d * 0.5; t.lKn -= d * 0.95; t.rKn -= d * 0.95; t.hip -= d * 0.13; t.lean += d * 0.12 }
    const q = this.pose, ease = 1 - Math.exp(-dt * rate)
    for (const key of KEYS) q[key] = q[key] === undefined || (key === 'spin') ? t[key] : q[key] + (t[key] - q[key]) * ease
    const b = this.b
    b.hips.position.y = 1 + q.hip
    b.spine.rotation.set(0, q.twist * 0.4, -q.lean * 0.55)
    b.chest.rotation.set(0, q.twist * 0.6, -q.lean * 0.45)
    // Eyes on the ball: the head turns towards it as far as a neck allows, and tips up for a ball in the air.
    let look = 0, up = 0
    if (ball && !q.spin) {
      const dx = ball.x - x, dz = ball.z - z, far = Math.hypot(dx, dz)
      if (far > 0.6) { look = Math.atan2(dz, dx) - p.face; look = Math.atan2(Math.sin(look), Math.cos(look)); look = Math.max(-1.1, Math.min(1.1, look)); up = Math.max(-0.2, Math.min(0.5, Math.atan2(ball.y - 1.7 - y, far))) }
    }
    this.look += (look - this.look) * Math.min(1, dt * 8); this.up += (up - this.up) * Math.min(1, dt * 8)
    b.head.rotation.set(0, -this.look * 0.8, q.lean * 0.7 + this.up * 0.6)
    b.neck.rotation.y = -this.look * 0.2
    for (const [k2, side] of [['l', -1], ['r', 1]]) {
      b[k2 + 'S'].rotation.set(-side * q[k2 + 'So'], 0, q[k2 + 'Sf'])
      b[k2 + 'E'].rotation.z = q[k2 + 'El']
      b[k2 + 'H'].rotation.z = q[k2 + 'Ha']
      b[k2 + 'T'].rotation.set(-side * q.spread, 0, q[k2 + 'Th'])
      b[k2 + 'K'].rotation.z = q[k2 + 'Kn']
      b[k2 + 'F'].rotation.set(side * q.spread, 0, -(q[k2 + 'Th'] + q[k2 + 'Kn']))
    }
    this.group.position.set(x, y, z)
    // Turn the shortest way, so a sudden change of facing doesn't pop.
    this.group.rotation.y = -p.face + q.spin
    this.group.updateMatrixWorld(true)
    if (ball) this.reachFor(p, dt, ball, has, guard)
    this.mirror.updateMatrixWorld()
  }

  /** Puts the hands on the ball: dribbling, shooting, catching, stealing and blocking all reach for where it really is. */
  reachFor(p, dt, ball, has, guard) {
    let left = false, right = false, lift = 0
    const k = p.act ? p.t / p.dur : 0, me = p.src || p
    const near = Math.hypot(ball.x - p.x, ball.z - p.z)
    if (has) {
      if (!p.act) { if (p.hand > 0) right = true; else left = true; lift = 0.13 }
      else if (p.act === 'move') { if ((k < 0.45 ? p.from : p.hand) > 0) right = true; else left = true; lift = 0.13; if (p.style === 'between' || p.style === 'behind') left = right = k > 0.3 && k < 0.6 ? true : left || false }
      else if (p.act === 'shoot' || p.act === 'ft') { right = !p.released; left = !p.released && p.t < 0.45 }
      else if (p.act === 'fake' || p.act === 'pass') left = right = true
      else if (p.act === 'dunk' || p.act === 'layup') { if (p.released) {} else if (p.style === 'two' || k < 0.25) left = right = true; else if (p.hand > 0) right = true; else left = true }
    } else if (ball.state === 'pass' && ball.target === me && near < 2.6) left = right = true
    else if (ball.state === 'loose' && near < 1.3) left = right = true
    else if (p.act === 'steal' && near < 2) right = true
    else if (p.act === 'block' && near < 1.6 && ball.y > 1.8) right = true
    this.reach(-1, left, dt, ball, lift)
    this.reach(1, right, dt, ball, lift)
  }

  reach(side, on, dt, ball, lift) {
    const i = side < 0 ? 0 : 1
    const w = this.hold[i] = Math.max(0, Math.min(1, this.hold[i] + (on ? dt * 14 : -dt * 7)))
    if (w <= 0) return
    const S = this.b[side < 0 ? 'lS' : 'rS'], E = this.b[side < 0 ? 'lE' : 'rE']
    // Both hands sit either side of the ball; a dribbling hand sits on top of it.
    AIM.set(ball.x, ball.y + lift, ball.z)
    this.b.chest.worldToLocal(AIM).sub(S.position)
    if (!lift) AIM.z += side * 0.09
    const d = Math.max(0.16, Math.min(UPPER + FORE - 0.005, AIM.length()))
    AIM.normalize()
    // The elbow points back and out.
    POLE.set(-1, -0.5, side * 0.8)
    POLE.addScaledVector(AIM, -POLE.dot(AIM)).normalize()
    const a = Math.acos(Math.max(-1, Math.min(1, (UPPER * UPPER + d * d - FORE * FORE) / (2 * UPPER * d))))
    U.copy(AIM).multiplyScalar(Math.cos(a)).addScaledVector(POLE, Math.sin(a))
    F.copy(AIM).multiplyScalar(d).addScaledVector(U, -UPPER).normalize()
    Z.crossVectors(U, F)
    if (Z.lengthSq() < 1e-6) Z.set(0, 0, 1)
    Z.normalize(); Y.copy(U).negate(); X.crossVectors(Y, Z)
    TURN.setFromRotationMatrix(BASIS.makeBasis(X, Y, Z))
    S.quaternion.slerp(TURN, w)
    E.rotation.z += (Math.acos(Math.max(-1, Math.min(1, U.dot(F)))) - E.rotation.z) * w
    S.updateMatrixWorld(true)
  }
}

const UPPER = 0.33, FORE = 0.35
const AIM = new THREE.Vector3(), POLE = new THREE.Vector3(), U = new THREE.Vector3(), F = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3()
const TURN = new THREE.Quaternion(), BASIS = new THREE.Matrix4()
const KEYS = ['lean', 'twist', 'spin', 'hip', 'spread', 'lSf', 'lSo', 'lEl', 'lHa', 'rSf', 'rSo', 'rEl', 'rHa', 'lTh', 'lKn', 'rTh', 'rKn']
const POSE = {}
