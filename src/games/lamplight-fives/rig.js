// A footballer: one skinned mesh over a small skeleton, built and posed in code.
// Model space: faces +X, up +Y, the right foot is +Z. Feet on y = 0, 1.9 tall before scaling.
import * as THREE from 'three'

const BONES = ['root', 'hips', 'spine', 'chest', 'neck', 'head', 'lS', 'lE', 'lH', 'rS', 'rE', 'rH', 'lT', 'lK', 'lF', 'rT', 'rK', 'rF']
const B = Object.fromEntries(BONES.map((n, i) => [n, i]))
const PARENT = { hips: 'root', spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', lS: 'chest', lE: 'lS', lH: 'lE', rS: 'chest', rE: 'rS', rH: 'rE', lT: 'hips', lK: 'lT', lF: 'lK', rT: 'hips', rK: 'rT', rF: 'rK' }
const AT = { root: [0, 0, 0], hips: [0, 1.0, 0], spine: [0, 1.13, 0], chest: [0, 1.34, 0], neck: [0, 1.6, 0], head: [0.01, 1.68, 0] }
for (const [k, z] of [['l', -1], ['r', 1]]) Object.assign(AT, { [k + 'S']: [0, 1.53, z * 0.24], [k + 'E']: [0, 1.22, z * 0.27], [k + 'H']: [0, 0.93, z * 0.285], [k + 'T']: [0, 0.97, z * 0.115], [k + 'K']: [0, 0.53, z * 0.12], [k + 'F']: [0, 0.1, z * 0.125] })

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
  /** rings from bottom to top: [y, rx, rz, color or (i, sides) => color, bone, otherBone, weight, x, z]. */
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

/** kit: { shirt, second, shorts, socks, trim, pattern }. def: skin, hair, style, band, role. */
function body(def, kit, sides) {
  const m = new Builder(), skin = def.skin, { shirt, second, shorts, socks, trim, pattern } = kit
  const ball = (r, w = sides, h = Math.max(5, sides - 5)) => new THREE.SphereGeometry(r, w, h)
  const stripes = (i, n) => Math.floor((i + 0.5) / (n / 6)) % 2 ? second : shirt
  const halves = (i, n) => i < n / 2 ? shirt : second
  const paint = pattern === 'stripes' ? stripes : pattern === 'halves' ? halves : shirt
  const hoop = n => pattern === 'hoops' && n % 2 ? second : paint
  // Shorts, then the shirt up to the collar.
  const rings = [
    [0.9, 0.105, 0.16, shorts, 'hips'], [1.0, 0.12, 0.17, shorts, 'hips'], [1.06, 0.118, 0.165, shorts, 'hips', 'spine', 0.3],
    [1.065, 0.122, 0.17, hoop(0), 'hips', 'spine', 0.4],
  ]
  const steps = [[1.14, 0.112, 0.162, 'spine', null, 0], [1.22, 0.112, 0.168, 'spine', 'chest', 0.3], [1.3, 0.122, 0.182, 'spine', 'chest', 0.6], [1.38, 0.132, 0.2, 'chest', null, 0], [1.46, 0.136, 0.212, 'chest', null, 0], [1.54, 0.11, 0.205, 'chest', null, 0]]
  steps.forEach(([y, rx, rz, a, b, w], n) => {
    rings.push([y, rx, rz, hoop(n), a, b, w])
    if (pattern === 'hoops' && n < steps.length - 1) rings.push([y + 0.002, rx, rz, hoop(n + 1), a, b, w])
  })
  rings.push([1.585, 0.085, 0.125, trim, 'chest'], [1.61, 0.06, 0.068, skin, 'chest', 'neck', 0.5])
  m.loft(rings, sides)
  m.loft([[1.56, 0.058, 0.06, skin, 'neck'], [1.7, 0.055, 0.057, skin, 'neck', 'head', 0.7]], sides)
  m.add(ball(0.116), 'head', skin, 0.01, 1.785, 0, 1, 1.14, 0.93)
  for (const z of [-0.04, 0.04]) m.add(new THREE.BoxGeometry(0.012, 0.016, 0.026), 'head', '#140d0a', 0.122, 1.8, z)
  m.add(new THREE.BoxGeometry(0.02, 0.04, 0.026), 'head', skin, 0.124, 1.765, 0)
  if (def.style === 0) m.add(ball(0.12), 'head', def.hair, -0.014, 1.822, 0, 1, 0.92, 0.97)
  else if (def.style === 1) m.add(ball(0.138), 'head', def.hair, -0.025, 1.84, 0, 1, 0.9, 1)
  else if (def.style === 2) m.add(new THREE.CylinderGeometry(0.104, 0.11, 0.1, sides), 'head', def.hair, -0.015, 1.885, 0)
  else m.add(ball(0.118), 'head', def.hair, -0.008, 1.8, 0, 1, 1.1, 0.95)
  if (def.band) m.add(new THREE.TorusGeometry(0.115, 0.013, 4, sides).rotateX(Math.PI / 2), 'head', trim, 0.008, 1.838, 0, 1.02, 1, 0.96)
  const keeper = def.role === 'GK'
  for (const [k, z] of [['l', -1], ['r', 1]]) {
    const S = k + 'S', E = k + 'E', H = k + 'H', T = k + 'T', K = k + 'K', F = k + 'F'
    const sleeve = pattern === 'halves' ? (z < 0 ? second : shirt) : shirt, arm = keeper ? shirt : skin
    m.add(ball(0.074), S, sleeve, 0, 1.525, z * 0.232)
    // Sleeve with a cuff, then the bare arm (a keeper's sleeves run to the gloves).
    m.loft([[1.33, 0.056, 0.055, trim, S, null, 0, 0, z * 0.262], [1.345, 0.057, 0.056, sleeve, S, null, 0, 0, z * 0.26], [1.52, 0.064, 0.062, sleeve, S, null, 0, 0, z * 0.24]], sides - 2)
    m.loft([[1.21, 0.043, 0.043, arm, E, S, 0.5, 0, z * 0.272], [1.34, 0.05, 0.049, arm, S, null, 0, 0, z * 0.262]], sides - 2)
    m.loft([[0.95, 0.03, 0.032, arm, E, null, 0, 0, z * 0.284], [1.1, 0.045, 0.044, arm, E, null, 0, 0, z * 0.278], [1.22, 0.043, 0.043, arm, E, S, 0.5, 0, z * 0.272]], sides - 2)
    if (keeper) m.add(ball(0.072, 8, 6), H, '#f4f4ef', 0.005, 0.86, z * 0.285, 0.75, 1.3, 1)
    else m.add(ball(0.048, 8, 6), H, skin, 0.005, 0.875, z * 0.285, 0.6, 1.35, 1)
    // Shorts leg, thigh, knee, sock and boot.
    m.loft([[0.68, 0.088, 0.086, trim, T, null, 0, 0, z * 0.118], [0.7, 0.088, 0.086, shorts, T, null, 0, 0, z * 0.117], [0.97, 0.102, 0.1, shorts, T, 'hips', 0.35, 0, z * 0.105]], sides)
    m.loft([[0.52, 0.052, 0.052, skin, K, T, 0.5, 0, z * 0.12], [0.6, 0.064, 0.062, skin, T, null, 0, 0, z * 0.118], [0.8, 0.078, 0.075, skin, T, null, 0, 0, z * 0.116]], sides - 2)
    m.loft([[0.1, 0.04, 0.04, socks, K, null, 0, 0, z * 0.125], [0.3, 0.056, 0.052, socks, K, null, 0, -0.006, z * 0.123], [0.43, 0.058, 0.054, socks, K, null, 0, -0.008, z * 0.122], [0.455, 0.06, 0.056, trim, K, null, 0, -0.006, z * 0.122], [0.48, 0.056, 0.054, socks, K, T, 0.3, 0, z * 0.121], [0.53, 0.052, 0.052, skin, K, T, 0.5, 0, z * 0.12]], sides - 2)
    m.add(ball(0.078, sides, 6), F, def.boot || '#16171c', 0.05, 0.07, z * 0.125, 1.75, 0.85, 0.85)
    m.add(new THREE.BoxGeometry(0.27, 0.028, 0.12), F, '#e9e9e4', 0.05, 0.016, z * 0.125)
  }
  return m.geometry()
}

function numberTexture(num, last, color) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128
  const g = c.getContext('2d')
  g.textAlign = 'center'; g.textBaseline = 'middle'
  g.fillStyle = color
  g.font = '900 74px system-ui, sans-serif'
  g.fillText(String(num), 64, 80)
  if (last) { g.font = '800 20px system-ui, sans-serif'; g.fillText(last.toUpperCase().slice(0, 12), 64, 24, 122) }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

const KEYS = ['lean', 'twist', 'roll', 'hip', 'spread', 'nod', 'lSf', 'lSo', 'lEl', 'rSf', 'rSo', 'rEl', 'lTh', 'lKn', 'rTh', 'rKn']
const POSE = {}

export class Footballer {
  constructor(def, kit, material, detail, textColor) {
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
    this.geo = body(def, kit, detail)
    this.skeleton = new THREE.Skeleton(this.bones)
    this.mesh = new THREE.SkinnedMesh(this.geo, material)
    this.mesh.bindMode = THREE.DetachedBindMode
    this.mesh.bind(this.skeleton, new THREE.Matrix4())
    this.mesh.frustumCulled = false
    this.tex = numberTexture(def.num, detail >= 12 ? def.last.split('-')[0] : '', textColor)
    this.plate = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, toneMapped: false }))
    this.plate.position.set(-0.142, 0.1, 0); this.plate.rotation.y = -Math.PI / 2
    this.b.chest.add(this.plate)
    this.scale = def.height / 1.9
    this.group.scale.setScalar(this.scale)
    this.pose = {}
    this.cycle = Math.random() * 6
    this.air = 0
  }

  dispose() { this.geo.dispose(); this.tex.dispose(); this.plate.geometry.dispose(); this.plate.material.dispose(); this.skeleton.dispose() }

  /** p: the simulated player. o: { has, held, x, z, time, menu }. */
  animate(p, dt, o) {
    const speed = Math.hypot(p.vx, p.vz)
    this.cycle += dt * (2 + speed * 1.7)
    const t = POSE
    for (const k of KEYS) t[k] = 0
    const run = Math.min(1, speed / 5), fast = Math.max(0, Math.min(1, (speed - 5) / 3)), s = Math.sin(this.cycle), c = Math.cos(this.cycle)
    t.lean = 0.05 + run * 0.16 + fast * 0.14
    t.lTh = s * (0.7 + fast * 0.25) * run + 0.05; t.rTh = -s * (0.7 + fast * 0.25) * run + 0.05
    t.lKn = -0.1 - run * (0.3 + Math.max(0, c) * (0.95 + fast * 0.4)); t.rKn = -0.1 - run * (0.3 + Math.max(0, -c) * (0.95 + fast * 0.4))
    t.lSf = -s * 0.75 * run + 0.04; t.rSf = s * 0.75 * run + 0.04
    t.lEl = 0.3 + run * 0.95; t.rEl = 0.3 + run * 0.95
    t.lSo = t.rSo = 0.12 + (o.has ? 0.22 : 0)
    t.hip = -Math.abs(c) * 0.035 * run + Math.sin(this.cycle * 0.5) * 0.006 * (1 - run)
    let rate = 16, y = 0, turn = 0
    const k = p.act ? Math.min(1, p.t / (p.dur || 1)) : 0
    if (p.role === 'GK' && !p.act && !o.menu) {
      // Ready: knees bent, hands out.
      t.lTh += 0.4; t.rTh += 0.4; t.lKn -= 0.75; t.rKn -= 0.75; t.hip -= 0.07; t.lean = 0.28; t.spread = 0.16
      t.lSo = t.rSo = 0.75; t.lSf = t.rSf = 0.5; t.lEl = t.rEl = 0.6
    }
    if (p.charge > 0 && !p.act) {
      // Winding up to shoot.
      const w = Math.min(1, p.charge)
      t.rTh = -0.5 * w - 0.1; t.rKn = -0.5 - w * 0.9; t.lSo = 0.5 + w * 0.5; t.rSo = 0.35; t.twist = 0.25 * w; t.lean += 0.08
    }
    if (p.act === 'kick') {
      const w = p.kickPow || 0.5, swing = Math.sin(Math.min(1, k * 1.25) * Math.PI)
      t.rTh = 0.5 + (0.5 + w * 0.6) * swing; t.rKn = -0.15 - (1 - swing) * 0.35; t.lTh = -0.25 * swing; t.lKn = -0.25
      t.lean = 0.02 - w * 0.2 * swing; t.twist = -0.35 * swing * w; t.lSf = 0.5 * swing; t.lSo = 0.6 + w * 0.5; t.rSf = -0.6 * swing; t.rSo = 0.3
      rate = 30
    } else if (p.act === 'tackle') {
      const down = Math.min(1, p.t / 0.12), up = Math.max(0, (p.t - 0.44) / 0.18)
      const a = down * (1 - up)
      t.lean = -0.95 * a; t.hip = -0.62 * a; t.rTh = 1.35 * a; t.rKn = -0.08; t.lTh = 0.5 * a; t.lKn = -1.7 * a
      t.lSf = -0.9 * a; t.rSf = -0.5 * a; t.lSo = 0.5; t.rSo = 0.7; t.lEl = 0.3; t.rEl = 0.3; t.twist = 0.2 * a
      rate = 32
    } else if (p.act === 'dive') {
      const a = Math.min(1, p.t / 0.16), side = p.diveDir * Math.cos(p.face) >= 0 ? 1 : -1
      t.roll = side * 1.25 * a; t.lSf = t.rSf = 2.75; t.lEl = t.rEl = 0.08; t.lSo = t.rSo = 0.1; t.lean = 0.05
      t.lTh = 0.15; t.rTh = -0.1; t.lKn = -0.5; t.rKn = -0.25; t.spread = 0.1
      y = Math.max(0, Math.min(1.1, (p.diveY || 0.5) - 0.55)) * Math.sin(Math.min(1, p.t / 0.5) * Math.PI) * 0.9 - 0.62 * Math.min(1, p.t / 0.45) * a * 0.9
      rate = 34
    } else if (p.act === 'skill') {
      // A spin on the ball: all the way round, arms out for balance.
      turn = k * Math.PI * 2; t.lean = 0.2; t.lSo = t.rSo = 0.9; t.lEl = t.rEl = 0.4; t.lTh = 0.5; t.lKn = -0.7; t.twist = 0.3
      rate = 30
    } else if (p.act === 'head') {
      const up = Math.sin(Math.min(1, k * 1.3) * Math.PI)
      y = up * 0.55; t.nod = k < 0.4 ? -0.35 : 0.55; t.lean = k < 0.4 ? -0.2 : 0.3; t.lSo = t.rSo = 0.8; t.lSf = t.rSf = -0.4; t.lKn = t.rKn = -0.5 * up
      rate = 30
    } else if (p.act === 'hold') {
      t.lSf = t.rSf = 1.0; t.lEl = t.rEl = 1.25; t.lSo = t.rSo = -0.12; t.lean = 0.05
    } else if (p.act === 'throw') {
      const sw = Math.sin(k * Math.PI)
      t.rSf = 2.9 - k * 2.3; t.rEl = 0.4 * sw; t.lSf = 0.6; t.lSo = 0.5; t.twist = 0.4 - k * 0.8; t.lean = 0.1 + k * 0.2; t.lTh = 0.4; t.lKn = -0.3
      rate = 28
    } else if (p.act === 'cheer') {
      const hop = Math.abs(Math.sin(o.time * 7 + this.cycle))
      y = hop * 0.28; t.lSf = t.rSf = 2.75 + Math.sin(o.time * 9) * 0.2; t.lEl = t.rEl = 0.3; t.lSo = t.rSo = 0.35; t.lean = -0.08
      t.lKn = t.rKn = -0.4 * (1 - hop); t.lTh = t.rTh = 0.2 * (1 - hop)
    } else if (p.act === 'sad') {
      t.nod = 0.5; t.lean = 0.16; t.lSo = t.rSo = 0.5; t.lEl = t.rEl = 1.5; t.lSf = t.rSf = -0.2
      rate = 5
    }
    if (p.stun > 0 && !p.act) {
      t.lean = 0.5; t.lTh = 0.9; t.lKn = -0.5; t.rTh = -0.3; t.rKn = -1.0; t.hip = -0.16; t.lSo = t.rSo = 1.2; t.lSf = 0.9; t.rSf = 0.5; t.twist = 0.4
      rate = 14
    }
    const q = this.pose, ease = 1 - Math.exp(-dt * rate)
    for (const key of KEYS) q[key] = q[key] === undefined ? t[key] : q[key] + (t[key] - q[key]) * ease
    this.air += (y - this.air) * Math.min(1, dt * 18)
    const b = this.b
    b.root.rotation.x = q.roll
    b.root.position.y = Math.abs(q.roll) * 0.35
    b.hips.position.y = 1 + q.hip
    b.spine.rotation.set(0, q.twist * 0.4, -q.lean * 0.55)
    b.chest.rotation.set(0, q.twist * 0.6, -q.lean * 0.45)
    b.head.rotation.z = q.lean * 0.7 - q.nod
    for (const [k2, side] of [['l', -1], ['r', 1]]) {
      b[k2 + 'S'].rotation.set(-side * q[k2 + 'So'], 0, q[k2 + 'Sf'])
      b[k2 + 'E'].rotation.z = q[k2 + 'El']
      b[k2 + 'T'].rotation.set(-side * q.spread, 0, q[k2 + 'Th'])
      b[k2 + 'K'].rotation.z = q[k2 + 'Kn']
      b[k2 + 'F'].rotation.set(side * q.spread, 0, -(q[k2 + 'Th'] + q[k2 + 'Kn']) * 0.8)
    }
    this.group.position.set(o.x, Math.max(0, this.air) * this.scale, o.z)
    this.group.rotation.y = -(o.face ?? p.face) - turn
    this.group.updateMatrixWorld(true)
  }
}
