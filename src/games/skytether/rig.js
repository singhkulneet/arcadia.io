// Characters built from a few smooth shapes on a small skeleton, posed by code.
import * as THREE from 'three'

// ---- shapes (position, normal, col, glow)
function make(p, n, col, glow) {
  const g = new THREE.BufferGeometry(), count = p.length / 3
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3))
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n), 3))
  const c = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) c.set(col, i * 3)
  g.setAttribute('col', new THREE.BufferAttribute(c, 3))
  g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(count).fill(glow), 1))
  return g
}

export function merge(list) {
  const out = new THREE.BufferGeometry()
  for (const name of ['position', 'normal', 'col', 'glow']) {
    const size = list[0].attributes[name].itemSize
    const all = new Float32Array(list.reduce((n, g) => n + g.attributes[name].array.length, 0))
    let at = 0
    for (const g of list) { all.set(g.attributes[name].array, at); at += g.attributes[name].array.length }
    out.setAttribute(name, new THREE.BufferAttribute(all, size))
  }
  list.forEach(g => g.dispose())
  return out
}

/** A box centred at (x, y, z); taper narrows the top. */
export function block(x, y, z, w, h, d, col, glow = 0, taper = 1) {
  const P = []
  for (const sy of [-1, 1]) for (const sz of [-1, 1]) for (const sx of [-1, 1]) {
    const t = sy > 0 ? taper : 1
    P.push([x + sx * w / 2 * t, y + sy * h / 2, z + sz * d / 2 * t])
  }
  const faces = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]
  const p = [], n = []
  for (const f of faces) {
    const [a, b, c] = f.map(i => P[i])
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    let nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0]
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l
    for (const i of [0, 1, 2, 0, 2, 3]) { p.push(...P[f[i]]); n.push(nx, ny, nz) }
  }
  return make(p, n, col, glow)
}

/** A smooth tube through rings [y, rx, rz, zOffset], closed at both ends. */
export function tube(rings, col, glow = 0, sides = 10, xo = 0) {
  const p = [], n = []
  const pt = (r, k) => { const a = (k / sides) * Math.PI * 2; return [xo + Math.cos(a) * r[1], r[0], (r[3] || 0) + Math.sin(a) * r[2]] }
  const nm = (i, k) => {
    const a = (k / sides) * Math.PI * 2, r = rings[i], lo = rings[Math.max(0, i - 1)], hi = rings[Math.min(rings.length - 1, i + 1)]
    const slope = ((lo[1] + lo[2]) - (hi[1] + hi[2])) / 2 / Math.max(0.02, Math.abs(hi[0] - lo[0]))
    const dir = Math.sign(hi[0] - lo[0]) || 1
    const v = [Math.cos(a) / r[1], slope * dir / ((r[1] + r[2]) / 2), Math.sin(a) / r[2]]
    const l = Math.hypot(...v) || 1
    return v.map(x => x / l)
  }
  const up = rings[rings.length - 1][0] > rings[0][0]
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < sides; k++) {
    const q = [[i, k], [i + 1, k], [i + 1, k + 1], [i, k + 1]]
    const order = up ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]
    for (const j of order) { const [a, b] = q[j]; p.push(...pt(rings[a], b)); n.push(...nm(a, b)) }
  }
  for (const [i, ny] of [[0, up ? -1 : 1], [rings.length - 1, up ? 1 : -1]]) {
    const r = rings[i], mid = [xo, r[0], r[3] || 0]
    for (let k = 0; k < sides; k++) {
      const a = pt(r, k), b = pt(r, k + 1)
      for (const v of ny > 0 ? [mid, b, a] : [mid, a, b]) { p.push(...v); n.push(0, ny, 0) }
    }
  }
  return make(p, n, col, glow)
}

const ball = (x, y, z, r, col, glow = 0) => tube([[y - r, r * 0.3, r * 0.3, z], [y - r * 0.7, r * 0.72, r * 0.72, z], [y, r, r, z], [y + r * 0.7, r * 0.72, r * 0.72, z], [y + r, r * 0.3, r * 0.3, z]], col, glow, 10, x)

export const PARTS = ['hips', 'torso', 'head', 'upperL', 'foreL', 'upperR', 'foreR', 'thighL', 'shinL', 'thighR', 'shinR']

// ---- the hero: Kite. Long teal courier coat, amber visor, hooded mask, satchel, two tether gauntlets.
export function heroParts(style) {
  const coat = style?.coat || [0.05, 0.45, 0.47], coatDark = style?.dark || [0.03, 0.24, 0.3], suit = [0.13, 0.14, 0.22], amber = style?.visor || [1, 0.68, 0.16], cream = [0.92, 0.86, 0.72], glove = [0.85, 0.36, 0.14], boot = [0.2, 0.12, 0.1], tether = [0.35, 1, 0.95]
  const upper = () => merge([tube([[0.04, 0.085, 0.085], [-0.06, 0.082, 0.082], [-0.3, 0.062, 0.062]], coat), tube([[-0.19, 0.076, 0.076], [-0.23, 0.074, 0.074]], cream)])
  const fore = () => merge([tube([[0.01, 0.062, 0.062], [-0.12, 0.066, 0.066], [-0.28, 0.046, 0.046]], suit), tube([[-0.1, 0.082, 0.082], [-0.25, 0.066, 0.066]], glove), tube([[-0.17, 0.087, 0.087], [-0.19, 0.087, 0.087]], tether, 1), ball(0, -0.34, 0.005, 0.058, glove)])
  const thigh = () => merge([tube([[0.03, 0.105, 0.11], [-0.18, 0.092, 0.095], [-0.45, 0.066, 0.068]], suit)])
  const shin = () => merge([tube([[0.02, 0.066, 0.07], [-0.14, 0.072, 0.078], [-0.34, 0.052, 0.054]], suit), tube([[-0.24, 0.07, 0.074], [-0.44, 0.066, 0.07]], boot), block(0, -0.47, 0.05, 0.13, 0.09, 0.27, boot, 0, 0.85), block(0, -0.515, 0.05, 0.14, 0.025, 0.28, amber), tube([[-0.25, 0.076, 0.08], [-0.27, 0.076, 0.08]], amber)])
  return {
    hips: merge([tube([[-0.1, 0.1, 0.08], [0, 0.155, 0.11], [0.13, 0.135, 0.095]], suit), tube([[0.07, 0.15, 0.11], [0.13, 0.148, 0.108]], amber),
      block(0, -0.14, -0.125, 0.3, 0.34, 0.035, coat, 0, 1.0), block(0, -0.31, -0.126, 0.31, 0.03, 0.04, cream)]),
    torso: merge([tube([[0.08, 0.14, 0.1], [0.22, 0.155, 0.112], [0.42, 0.215, 0.135], [0.54, 0.2, 0.115], [0.62, 0.07, 0.065]], coat),
      block(0, 0.3, 0.125, 0.05, 0.4, 0.02, cream), block(0, 0.44, 0.137, 0.075, 0.075, 0.02, tether, 1),
      block(0.1, 0.34, 0.12, 0.045, 0.56, 0.02, boot), block(0.17, 0.12, -0.11, 0.22, 0.2, 0.1, [0.55, 0.3, 0.14], 0, 0.9), block(0.17, 0.18, -0.165, 0.2, 0.05, 0.02, amber),
      tube([[0.55, 0.13, 0.12], [0.63, 0.085, 0.09]], glove)]),
    head: merge([tube([[0.0, 0.05, 0.05], [0.08, 0.055, 0.055]], suit),
      tube([[0.05, 0.07, 0.075, 0.015], [0.11, 0.103, 0.11], [0.2, 0.112, 0.12], [0.28, 0.088, 0.096], [0.315, 0.04, 0.045]], coatDark, 0, 12),
      block(0, 0.175, 0.106, 0.17, 0.052, 0.03, amber, 1), block(0.092, 0.175, 0.072, 0.02, 0.045, 0.07, amber, 1), block(-0.092, 0.175, 0.072, 0.02, 0.045, 0.07, amber, 1),
      block(0, 0.095, 0.092, 0.11, 0.07, 0.035, cream, 0, 0.8), tube([[0.24, 0.06, 0.13, -0.02], [0.33, 0.02, 0.07, -0.03]], coat)]),
    upperL: upper(), upperR: upper(), foreL: fore(), foreR: fore(), thighL: thigh(), thighR: thigh(), shinL: shin(), shinR: shin(),
  }
}

// ---- everyone else: white-ish so each instance can be tinted; glowing goggles stay as they are.
export function crowdParts() {
  const w = [1, 1, 1], dk = [0.45, 0.45, 0.5], eye = [1, 0.35, 0.3]
  const upper = () => merge([tube([[0.03, 0.09, 0.09], [-0.3, 0.064, 0.064]], w, 0, 8)])
  const fore = () => merge([tube([[0, 0.064, 0.064], [-0.28, 0.05, 0.05]], w, 0, 8), tube([[-0.28, 0.055, 0.055], [-0.38, 0.045, 0.045]], dk, 0, 8)])
  const thigh = () => merge([tube([[0.02, 0.108, 0.112], [-0.45, 0.07, 0.072]], dk, 0, 8)])
  const shin = () => merge([tube([[0.02, 0.07, 0.072], [-0.42, 0.058, 0.06]], dk, 0, 8), block(0, -0.47, 0.05, 0.14, 0.1, 0.27, [0.25, 0.22, 0.2])])
  return {
    hips: merge([tube([[-0.1, 0.11, 0.085], [0.13, 0.15, 0.105]], dk, 0, 8)]),
    torso: merge([tube([[0.08, 0.15, 0.11], [0.4, 0.225, 0.145], [0.55, 0.21, 0.12], [0.62, 0.07, 0.07]], w, 0, 8), block(0, 0.12, 0, 0.33, 0.07, 0.24, dk)]),
    head: merge([tube([[0.03, 0.06, 0.06], [0.12, 0.11, 0.115], [0.24, 0.1, 0.108], [0.3, 0.045, 0.05]], w, 0, 8), block(0, 0.18, 0.108, 0.15, 0.035, 0.02, eye, 1)]),
    upperL: upper(), upperR: upper(), foreL: fore(), foreR: fore(), thighL: thigh(), thighR: thigh(), shinL: shin(), shinR: shin(),
  }
}

// ---- skeleton
const BONES = {
  hips: [null, 0, 0.99, 0], torso: ['hips', 0, 0.04, 0], head: ['torso', 0, 0.6, 0],
  upperL: ['torso', 0.245, 0.5, 0], foreL: ['upperL', 0, -0.3, 0], upperR: ['torso', -0.245, 0.5, 0], foreR: ['upperR', 0, -0.3, 0],
  thighL: ['hips', 0.1, -0.03, 0], shinL: ['thighL', 0, -0.45, 0], thighR: ['hips', -0.1, -0.03, 0], shinR: ['thighR', 0, -0.45, 0],
}

export class Rig {
  constructor() {
    this.root = new THREE.Object3D()
    this.root.rotation.order = 'YXZ'
    this.bones = {}
    for (const name of PARTS) {
      const [parent, x, y, z] = BONES[name]
      const b = new THREE.Object3D(); b.position.set(x, y, z)
      ;(parent ? this.bones[parent] : this.root).add(b)
      this.bones[name] = b
    }
    this.pose = {}
    for (const k of POSE_KEYS) this.pose[k] = 0
  }
  /** Ease toward a target pose. rate is per second; larger is snappier. */
  apply(target, dt, rate = 16) {
    const k = 1 - Math.exp(-rate * dt), p = this.pose
    for (const key of POSE_KEYS) {
      let d = (target[key] || 0) - p[key]
      if (key === 'flip' || key === 'spin') d = Math.atan2(Math.sin(d), Math.cos(d))
      p[key] += d * k
    }
    const b = this.bones
    b.hips.position.y = 0.99 + p.lift
    b.hips.rotation.set(p.lean + p.flip, p.spin, p.roll)
    b.torso.rotation.set(p.bend, p.twist, 0)
    b.head.rotation.set(p.nod, p.look, 0)
    b.upperL.rotation.set(p.aLx, 0, p.aLz); b.foreL.rotation.set(p.eL, 0, 0)
    b.upperR.rotation.set(p.aRx, 0, -p.aRz); b.foreR.rotation.set(p.eR, 0, 0)
    b.thighL.rotation.set(p.lLx, 0, p.lLz); b.shinL.rotation.set(p.kL, 0, 0)
    b.thighR.rotation.set(p.lRx, 0, -p.lRz); b.shinR.rotation.set(p.kR, 0, 0)
  }
  update() { this.root.updateMatrixWorld(true) }
}

export const POSE_KEYS = ['lift', 'lean', 'flip', 'spin', 'roll', 'bend', 'twist', 'nod', 'look', 'aLx', 'aLz', 'eL', 'aRx', 'aRz', 'eR', 'lLx', 'lLz', 'kL', 'lRx', 'lRz', 'kR']

// Negative x swings a limb forward; knees bend positive, elbows negative; z spreads away from the body.
export function pose(name, t = 0, amt = 0) {
  const s = Math.sin, c = Math.cos
  switch (name) {
    case 'idle': return { lift: s(t * 2) * 0.008, bend: 0.03 + s(t * 2) * 0.012, aLx: 0.02, aLz: 0.14, eL: -0.18, aRx: 0.02, aRz: 0.14, eR: -0.18, lLz: 0.07, lRz: 0.07, look: s(t * 0.43) * 0.35, lLx: -0.03, kL: 0.06 }
    case 'guard': return { lift: -0.09 + s(t * 7) * 0.012, lean: 0.12, bend: 0.12, twist: 0.3, aLx: -0.9, aLz: 0.2, eL: -1.7, aRx: -0.55, aRz: 0.22, eR: -1.9, lLx: -0.5, kL: 0.65, lRx: 0.22, kR: 0.45, lLz: 0.1, lRz: 0.14 }
    case 'run': { // t is the stride phase, amt 0..1 is how fast
      const sw = 0.55 + amt * 0.55, a = s(t), b = c(t)
      return { lift: Math.abs(c(t)) * 0.09 * (0.4 + amt) - 0.06, lean: 0.08 + amt * 0.3, bend: 0.06, twist: a * 0.16, look: -a * 0.12,
        aLx: a * sw * 1.05, aLz: 0.12, eL: -0.9 - amt * 0.5, aRx: -a * sw * 1.05, aRz: 0.12, eR: -0.9 - amt * 0.5,
        lLx: -a * sw - amt * 0.2, kL: 0.2 + Math.max(0, b) * (1.1 + amt * 0.9), lRx: a * sw - amt * 0.2, kR: 0.2 + Math.max(0, -b) * (1.1 + amt * 0.9) }
    }
    case 'jump': return { lean: 0.1, aLx: -2.3, aLz: 0.3, eL: -0.5, aRx: 0.4, aRz: 0.4, eR: -0.8, lLx: -1.2, kL: 1.7, lRx: 0.15, kR: 0.5, nod: -0.1 }
    case 'fall': return { lean: 0.2, bend: 0.05, aLx: -0.5 + s(t * 9) * 0.12, aLz: 1.15, eL: -0.45, aRx: -0.5 - s(t * 9) * 0.12, aRz: 1.15, eR: -0.45, lLx: -0.55, kL: 0.9, lRx: 0.1, kR: 0.65, nod: -0.25 }
    case 'swing': return { lean: amt * 0.55, bend: -0.12 + amt * 0.2, roll: s(t * 1.7) * 0.06, aRx: -2.95, aRz: 0.12, eR: -0.12, aLx: 0.6 - amt, aLz: 0.55, eL: -0.5, lLx: -0.3 - amt * 0.9, kL: 0.35 + Math.max(0, -amt) * 1.3, lRx: 0.2 - amt * 0.9, kR: 0.9 + Math.max(0, -amt) * 0.8, nod: -0.2 - amt * 0.3 }
    case 'swing2': return { lean: amt * 0.5, aRx: -2.9, aRz: 0.3, eR: -0.15, aLx: -2.9, aLz: 0.3, eL: -0.15, lLx: -0.9 - amt * 0.4, kL: 1.5, lRx: -0.75 - amt * 0.4, kR: 1.3, nod: -0.2 }
    case 'dive': return { lean: 2.5, aLx: 0.35, aLz: 0.16, eL: -0.05, aRx: 0.35, aRz: 0.16, eR: -0.05, lLx: 0.05, kL: 0.08, lRx: 0.18, kR: 0.3, nod: -1.1 }
    case 'glide': return { lean: 1.25, aLx: -0.4, aLz: 1.45, eL: -0.15, aRx: -0.4, aRz: 1.45, eR: -0.15, lLx: 0.1, kL: 0.25, lRx: 0.2, kR: 0.4, nod: -0.7 }
    case 'wall': { const a = s(t); return { lean: 0.35, bend: -0.05, aLx: -1.6 - a * 1.0, aLz: 0.35, eL: -0.6, aRx: -1.6 + a * 1.0, aRz: 0.35, eR: -0.6, lLx: -1.0 + a * 0.7, kL: 1.2 - a * 0.4, lRx: -1.0 - a * 0.7, kR: 1.2 + a * 0.4, lLz: 0.2, lRz: 0.2, nod: -0.5 } }
    case 'perch': return { lift: -0.5, lean: 0.35, bend: 0.25, nod: -0.4, aLx: -0.7, aLz: 0.3, eL: -0.5, aRx: -0.25, aRz: 0.45, eR: -1.1, lLx: -1.85, kL: 2.25, lRx: -1.0, kR: 2.3, lLz: 0.35, lRz: 0.3, look: s(t * 0.5) * 0.5 }
    case 'zip': return { lean: 1.1, aRx: -2.6, aLx: -2.6, aRz: 0.08, aLz: 0.08, eL: -0.1, eR: -0.1, lLx: 0.1, kL: 0.9, lRx: 0.3, kR: 0.6, nod: -0.7 }
    case 'land': return { lift: -0.42, lean: 0.35, bend: 0.3, aLx: -0.5, aLz: 0.8, eL: -0.6, aRx: -0.9, aRz: 0.3, eR: -0.4, lLx: -1.4, kL: 2.0, lRx: -0.3, kR: 1.7, lLz: 0.25, lRz: 0.2 }
    // strikes: amt runs 0..1 through wind-up, hit and follow-through
    case 'punchL': { const k = amt < 0.3 ? -amt / 0.3 * 0.4 : Math.min(1, (amt - 0.3) / 0.15); return { lean: 0.16, twist: -0.7 * k, aLx: -0.7 - 0.95 * k, aLz: 0.06, eL: -1.9 + 1.8 * Math.max(0, k), aRx: -0.6, aRz: 0.25, eR: -1.9, lLx: -0.6, kL: 0.7, lRx: 0.45, kR: 0.4, lift: -0.08 } }
    case 'punchR': { const k = amt < 0.3 ? -amt / 0.3 * 0.4 : Math.min(1, (amt - 0.3) / 0.15); return { lean: 0.16, twist: 0.75 * k, aRx: -0.7 - 0.95 * k, aRz: 0.06, eR: -1.9 + 1.8 * Math.max(0, k), aLx: -0.6, aLz: 0.25, eL: -1.9, lRx: -0.6, kR: 0.7, lLx: 0.45, kL: 0.4, lift: -0.08 } }
    case 'kick': { const k = amt < 0.3 ? 0 : Math.min(1, (amt - 0.3) / 0.18); return { lean: -0.35 * k, spin: -0.9 * k, roll: -0.2 * k, lRx: -0.4 - 1.55 * k, kR: 1.7 - 1.65 * k, lRz: 0.35 * k, lLx: 0.1, kL: 0.3, aLx: -1.0, aLz: 0.9, eL: -0.8, aRx: 0.7, aRz: 0.7, eR: -0.4 } }
    case 'upper': { const k = Math.min(1, amt / 0.45); return { flip: -k * 6.283, lift: 0.1, aLx: -1.2, aLz: 0.9, eL: -0.6, aRx: -1.2, aRz: 0.9, eR: -0.6, lRx: -2.2 * Math.sin(k * 3.14), kR: 0.2, lLx: -0.5, kL: 1.4 } }
    case 'slam': { const k = Math.min(1, amt / 0.35); return { lean: -0.3 + k, aLx: -3.0 + 2.4 * k, aLz: 0.2, eL: -0.3, aRx: -3.0 + 2.4 * k, aRz: 0.2, eR: -0.3, lLx: -1.1, kL: 1.8, lRx: -0.4, kR: 1.5 } }
    case 'flip': return { flip: amt * 6.283, lift: 0.05, lLx: -1.8, kL: 2.2, lRx: -1.7, kR: 2.1, aLx: -1.0, aLz: 0.5, eL: -1.3, aRx: -1.0, aRz: 0.5, eR: -1.3, bend: 0.4 }
    case 'throw': return { twist: 0.5, lean: -0.05, aLx: -1.55, aLz: 0.05, eL: -0.1, aRx: 0.5, aRz: 0.4, eR: -1.5, lLx: -0.55, kL: 0.5, lRx: 0.45, kR: 0.35 }
    case 'aim': return { twist: -0.3, aRx: -1.55, aRz: 0.05, eR: -0.05, aLx: -1.25, aLz: -0.25, eL: -0.9, lLx: -0.3, kL: 0.35, lRx: 0.25, kR: 0.2 }
    case 'windup': return { twist: 0.8, lean: -0.1, aRx: 0.9, aRz: 0.5, eR: -1.8, aLx: -1.2, aLz: 0.2, eL: -0.8, lLx: -0.5, kL: 0.6, lRx: 0.4, kR: 0.5, lift: -0.1 }
    case 'swipe': return { twist: -0.85, lean: 0.35, aRx: -1.7, aRz: -0.1, eR: -0.15, aLx: 0.3, aLz: 0.5, eL: -1.0, lLx: -0.8, kL: 0.9, lRx: 0.6, kR: 0.4, lift: -0.14 }
    case 'raise': return { lean: -0.15, aLx: -2.9, aRx: -2.9, aLz: 0.35, aRz: 0.35, eL: -0.6, eR: -0.6, lLz: 0.2, lRz: 0.2, kL: 0.3, kR: 0.3 }
    case 'hurt': return { lean: -0.4, bend: -0.2, nod: -0.4, aLx: -0.7, aLz: 1.0, eL: -0.9, aRx: -0.3, aRz: 0.9, eR: -0.7, lLx: -0.5, kL: 0.9, lRx: 0.3, kR: 0.5 }
    case 'dazed': return { lift: -0.14, lean: 0.25 + s(t * 2.4) * 0.12, roll: s(t * 1.9) * 0.14, nod: 0.45, aLx: 0.1, aLz: 0.2, eL: -0.2, aRx: 0.1, aRz: 0.2, eR: -0.2, lLx: -0.35, kL: 0.65, lRx: -0.1, kR: 0.5, lLz: 0.15, lRz: 0.15 }
    case 'air': return { lean: -0.9, flip: t * 3, aLx: -2.2, aLz: 0.8, eL: -0.4, aRx: -0.6, aRz: 1.2, eR: -0.5, lLx: -1.0, kL: 1.0, lRx: 0.2, kR: 0.7 }
    case 'down': return { lift: -0.86, lean: -1.52, aLz: 0.9, aRz: 1.1, aLx: -0.2, lLx: -0.15, kL: 0.3, lRz: 0.15, nod: -0.1 }
    default: return {}
  }
}

/** Many people from eleven instanced meshes. */
export class Crowd {
  constructor(scene, material, max = 48) {
    const parts = crowdParts()
    this.meshes = PARTS.map(n => {
      const m = new THREE.InstancedMesh(parts[n], material, max)
      m.frustumCulled = false; m.count = 0
      m.setColorAt(0, new THREE.Color(1, 1, 1))
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      scene.add(m)
      return m
    })
    this.max = max; this.n = 0
    this.color = new THREE.Color()
  }
  begin() { this.n = 0 }
  /** colors: {coat, skin, legs}; flash brightens the whole figure for a hit. */
  add(rig, colors, flash = false) {
    if (this.n >= this.max) return
    rig.update()
    for (let i = 0; i < PARTS.length; i++) {
      const name = PARTS[i]
      this.meshes[i].setMatrixAt(this.n, rig.bones[name].matrixWorld)
      const c = name === 'head' ? colors.head : name.startsWith('thigh') || name.startsWith('shin') || name === 'hips' ? colors.legs : colors.coat
      const add = flash ? 4 : 0
      this.meshes[i].setColorAt(this.n, this.color.setRGB(c[0] + add, c[1] + add, c[2] + add, THREE.LinearSRGBColorSpace))
    }
    this.n++
  }
  end() {
    for (const m of this.meshes) { m.count = this.n; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true }
  }
}

export class HeroModel {
  constructor(scene, material) {
    this.rig = new Rig()
    const parts = heroParts()
    this.meshes = PARTS.map(n => {
      const m = new THREE.Mesh(parts[n], material); m.frustumCulled = false
      this.rig.bones[n].add(m)
      return m
    })
    this.rig.root.scale.setScalar(1.04)
    scene.add(this.rig.root)
  }
  dress(style) {
    const parts = heroParts(style)
    PARTS.forEach((n, i) => { this.meshes[i].geometry.dispose(); this.meshes[i].geometry = parts[n] })
  }
}
