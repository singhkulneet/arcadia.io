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
        this.vertex(x + Math.cos(t) * rx, y, z + Math.sin(t) * rz, c, a, b, w)
      }
      return start
    })
    for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides, a = starts[r] + i, b = starts[r] + j, c = starts[r + 1] + i, d = starts[r + 1] + j
      this.idx.push(a, c, b, b, c, d)
    }
    for (const [ri, top] of [[0, false], [rings.length - 1, true]]) {
      const [y, , , c, a, b, w, x = 0, z = 0] = rings[ri], centre = this.vertex(x, y, z, c, a, b, w)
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

/** kit: { jersey, shorts, trim, shoe }, def: the player's skin, hair, style and band. */
function body(def, kit, sides) {
  const m = new Builder(), skin = def.skin, { jersey, shorts, trim } = kit
  const ball = (r, w = sides, h = Math.max(5, sides - 4)) => new THREE.SphereGeometry(r, w, h)
  const wide = 0.94 + (def.height - 1.83) * 0.35
  // Torso: shorts, waistband, jersey with a collar line.
  m.loft([
    [0.9, 0.11, 0.17 * wide, shorts, 'hips'], [1.02, 0.125, 0.18 * wide, shorts, 'hips'], [1.07, 0.122, 0.172 * wide, trim, 'hips', 'spine', 0.3],
    [1.09, 0.118, 0.165 * wide, jersey, 'hips', 'spine', 0.5], [1.18, 0.108, 0.158 * wide, jersey, 'spine'], [1.32, 0.13, 0.19 * wide, jersey, 'spine', 'chest', 0.6],
    [1.46, 0.145, 0.228 * wide, jersey, 'chest'], [1.56, 0.11, 0.215 * wide, jersey, 'chest'], [1.6, 0.085, 0.13, trim, 'chest'], [1.62, 0.062, 0.07, skin, 'chest', 'neck', 0.5],
  ], sides)
  m.loft([[1.56, 0.062, 0.064, skin, 'neck'], [1.7, 0.058, 0.06, skin, 'neck', 'head', 0.7]], sides)
  m.add(ball(0.118), 'head', skin, 0.01, 1.785, 0, 1, 1.14, 0.93)
  for (const z of [-0.04, 0.04]) m.add(new THREE.BoxGeometry(0.012, 0.016, 0.026), 'head', '#140d0a', 0.124, 1.8, z)
  m.add(new THREE.BoxGeometry(0.02, 0.04, 0.026), 'head', skin, 0.126, 1.765, 0)
  if (def.style === 0) m.add(ball(0.122), 'head', def.hair, -0.014, 1.822, 0, 1, 0.92, 0.97)
  else if (def.style === 1) m.add(ball(0.142), 'head', def.hair, -0.025, 1.845, 0, 1, 0.9, 1)
  else if (def.style === 2) m.add(new THREE.CylinderGeometry(0.108, 0.114, 0.11, sides), 'head', def.hair, -0.015, 1.89, 0)
  if (def.band) m.add(new THREE.TorusGeometry(0.117, 0.014, 4, sides).rotateX(Math.PI / 2), 'head', trim, 0.008, 1.838, 0, 1.02, 1, 0.96)
  for (const [k, z] of [['l', -1], ['r', 1]]) {
    const S = k + 'S', E = k + 'E', H = k + 'H', T = k + 'T', K = k + 'K', F = k + 'F'
    m.add(ball(0.078), S, skin, 0, 1.52, z * 0.243 * wide)
    m.loft([[1.19, 0.047, 0.047, skin, E, S, 0.5, 0, z * 0.285], [1.36, 0.06, 0.058, skin, S, null, 0, 0, z * 0.268], [1.52, 0.066, 0.064, skin, S, null, 0, 0, z * 0.248]], sides - 2)
    m.loft([[0.9, 0.03, 0.033, trim, E, null, 0, 0, z * 0.3], [0.95, 0.031, 0.034, skin, E, null, 0, 0, z * 0.298], [1.11, 0.052, 0.05, skin, E, null, 0, 0, z * 0.29], [1.21, 0.047, 0.047, skin, E, S, 0.5, 0, z * 0.285]], sides - 2)
    m.add(ball(0.052, 8, 6), H, skin, 0.005, 0.845, z * 0.3, 0.6, 1.35, 1)
    // Shorts leg, thigh, shin, sock and shoe.
    m.loft([[0.66, 0.092, 0.09, trim, T, null, 0, 0, z * 0.123], [0.69, 0.092, 0.09, shorts, T, null, 0, 0, z * 0.122], [0.97, 0.108, 0.105, shorts, T, 'hips', 0.35, 0, z * 0.11]], sides)
    m.loft([[0.52, 0.055, 0.055, skin, K, T, 0.5, 0, z * 0.125], [0.66, 0.072, 0.07, skin, T, null, 0, 0, z * 0.123], [0.8, 0.082, 0.078, skin, T, null, 0, 0, z * 0.121]], sides - 2)
    m.loft([[0.1, 0.04, 0.04, '#f3f3f0', K, null, 0, 0, z * 0.13], [0.25, 0.048, 0.046, '#f3f3f0', K, null, 0, 0, z * 0.129], [0.26, 0.048, 0.046, skin, K, null, 0, 0, z * 0.129], [0.4, 0.066, 0.06, skin, K, null, 0, -0.008, z * 0.127], [0.53, 0.055, 0.055, skin, K, T, 0.5, 0, z * 0.125]], sides - 2)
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
    this.cycle = Math.random() * 6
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
    this.cycle += dt * (2.2 + speed * 1.75)
    const t = POSE
    for (const k of KEYS) t[k] = 0
    const run = Math.min(1, speed / 4.5), s = Math.sin(this.cycle), c = Math.cos(this.cycle)
    // Standing and running.
    t.lean = 0.07 + run * 0.2
    t.lTh = s * 0.75 * run + 0.06; t.rTh = -s * 0.75 * run + 0.06
    t.lKn = -0.12 - run * (0.35 + Math.max(0, c) * 0.9); t.rKn = -0.12 - run * (0.35 + Math.max(0, -c) * 0.9)
    t.lSf = -s * 0.7 * run + 0.05; t.rSf = s * 0.7 * run + 0.05
    t.lEl = 0.35 + run * 0.8; t.rEl = 0.35 + run * 0.8
    t.lSo = t.rSo = 0.1
    t.hip = -Math.abs(c) * 0.04 * run + Math.sin(this.cycle * 0.5) * 0.008 * (1 - run)
    let rate = 16
    if (guard && !p.act && y === 0) {
      // Low stance, arms wide.
      const low = 0.55 - run * 0.25
      t.lTh += low; t.rTh += low; t.lKn -= low * 1.8; t.rKn -= low * 1.8; t.hip -= low * low * 0.42
      t.lean = 0.3; t.lSo = t.rSo = 1.15; t.lSf = t.rSf = 0.35; t.lEl = t.rEl = 0.7; t.spread = 0.2 * (1 - run * 0.7)
    }
    if (has && !p.act) {
      // Dribble: the right hand rides the ball.
      const h = Math.max(0, Math.min(1, (ball.y - 0.12) / 0.82))
      t.rSf = 0.2 + h * 0.32; t.rEl = 0.2 + h * 1.15; t.rSo = 0.22
      t.lSf = 0.35; t.lEl = 1.1; t.lSo = 0.35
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
      t.lean = 0.42; t.hip = -0.16; t.lTh += 0.45; t.rTh += 0.45; t.lKn -= 0.9; t.rKn -= 0.9
      t.spin = p.spin ? k * Math.PI * 2 : 0; t.rSf = 0.2; t.rEl = 0.5; t.rSo = 0.6; t.lSo = 0.7; t.twist = p.spin ? 0 : Math.sin(k * Math.PI) * 0.5
      rate = 30
    } else if (p.act === 'stumble') {
      t.lean = -0.25; t.lTh = 0.9; t.lKn = -0.4; t.rTh = -0.4; t.rKn = -1.1; t.hip = -0.22; t.lSo = t.rSo = 1.4; t.lSf = -0.4; t.rSf = 0.8; t.twist = 0.5
      rate = 14
    }
    if (cheer > 0 && !p.act && !has) {
      t.rSf = 2.7 + Math.sin(this.cycle * 2) * 0.25; t.rEl = 0.5; t.lSf = 0.4; t.lEl = 1.4; t.lean = -0.05
    }
    const q = this.pose, ease = 1 - Math.exp(-dt * rate)
    for (const key of KEYS) q[key] = q[key] === undefined || (key === 'spin') ? t[key] : q[key] + (t[key] - q[key]) * ease
    const b = this.b
    b.hips.position.y = 1 + q.hip
    b.spine.rotation.set(0, q.twist * 0.4, -q.lean * 0.55)
    b.chest.rotation.set(0, q.twist * 0.6, -q.lean * 0.45)
    b.head.rotation.z = q.lean * 0.7
    for (const [k2, side] of [['l', -1], ['r', 1]]) {
      b[k2 + 'S'].rotation.set(-side * q[k2 + 'So'], 0, q[k2 + 'Sf'])
      b[k2 + 'E'].rotation.z = q[k2 + 'El']
      b[k2 + 'H'].rotation.z = q[k2 + 'Ha']
      b[k2 + 'T'].rotation.set(-side * q.spread, 0, q[k2 + 'Th'])
      b[k2 + 'K'].rotation.z = q[k2 + 'Kn']
      b[k2 + 'F'].rotation.set(side * q.spread, 0, -(q[k2 + 'Th'] + q[k2 + 'Kn']))
    }
    this.group.position.set(x, y, z)
    this.group.rotation.y = -p.face + q.spin
    this.group.updateMatrixWorld(true)
    this.mirror.updateMatrixWorld()
  }
}

const KEYS = ['lean', 'twist', 'spin', 'hip', 'spread', 'lSf', 'lSo', 'lEl', 'lHa', 'rSf', 'rSo', 'rEl', 'rHa', 'lTh', 'lKn', 'rTh', 'rKn']
const POSE = {}
