// Builds a fighter: one skinned mesh over a small skeleton, cel shaded, with an ink outline and a rim light.
// Model space: faces +X, up +Y, the fighter's left (lead side) is -Z. Feet on y = 0, about 1.8 tall.
import * as THREE from 'three'

export const BONES = ['root', 'hips', 'spine', 'chest', 'neck', 'head',
  'aS', 'aE', 'aH', 'bS', 'bE', 'bH', 'lH', 'lK', 'lF', 'rH', 'rK', 'rF', 't1', 't2', 't3']
const B = Object.fromEntries(BONES.map((n, i) => [n, i]))
const PARENT = { hips: 'root', spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck',
  aS: 'chest', aE: 'aS', aH: 'aE', bS: 'chest', bE: 'bS', bH: 'bE',
  lH: 'hips', lK: 'lH', lF: 'lK', rH: 'hips', rK: 'rH', rF: 'rK', t2: 't1', t3: 't2' }

function bindPositions(build, tail) {
  const sw = 0.215 * build.shoulder
  const p = { root: [0, 0, 0], hips: [0, 0.99, 0], spine: [0, 1.12, 0], chest: [0, 1.31, 0], neck: [0, 1.56, 0], head: [0.01, 1.63, 0] }
  for (const [k, z] of [['a', -1], ['b', 1]]) Object.assign(p, { [k + 'S']: [0, 1.49, z * sw], [k + 'E']: [0, 1.19, z * (sw + 0.035)], [k + 'H']: [0, 0.91, z * (sw + 0.05)] })
  for (const [k, z] of [['l', -1], ['r', 1]]) Object.assign(p, { [k + 'H']: [0, 0.95, z * 0.11], [k + 'K']: [0, 0.51, z * 0.115], [k + 'F']: [0, 0.09, z * 0.12] })
  const t = tail === 'pony' ? { p: 'head', at: [-0.13, 1.78, 0], d: [-0.03, -0.17, 0] } : tail === 'coat' ? { p: 'hips', at: [-0.13, 1.02, 0], d: [-0.02, -0.22, 0] } : { p: 'neck', at: [-0.1, 1.55, 0], d: [-0.05, -0.18, 0] }
  for (let i = 0; i < 3; i++) p['t' + (i + 1)] = t.at.map((v, j) => v + t.d[j] * i)
  return { p, tailParent: t.p, tailStep: t.d }
}

class Builder {
  constructor() { this.pos = []; this.col = []; this.si = []; this.sw = []; this.idx = []; this.c = new THREE.Color() }
  vertex(x, y, z, color, a, b, wb) {
    this.pos.push(x, y, z)
    this.c.set(color)
    this.col.push(this.c.r, this.c.g, this.c.b)
    this.si.push(a, b ?? a, 0, 0)
    this.sw.push(1 - (wb || 0), wb || 0, 0, 0)
    return this.pos.length / 3 - 1
  }
  /** rings: [{x,y,z, rx, rz, a, b, w, c, sq}] from bottom to top; consecutive rings are joined. */
  loft(rings, sides = 14) {
    const starts = rings.map(r => {
      const start = this.pos.length / 3
      for (let i = 0; i < sides; i++) {
        const t = i / sides * Math.PI * 2
        let cx = Math.cos(t), cz = Math.sin(t)
        const e = r.sq || 1
        cx = Math.sign(cx) * Math.abs(cx) ** e; cz = Math.sign(cz) * Math.abs(cz) ** e
        this.vertex((r.x || 0) + cx * r.rx, r.y, (r.z || 0) + cz * r.rz, r.c, r.a, r.b, r.w)
      }
      return start
    })
    const up = rings[rings.length - 1].y > rings[0].y
    const quad = (a, b, c, d) => up ? this.idx.push(a, c, b, b, c, d) : this.idx.push(a, b, c, b, d, c)
    for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides
      quad(starts[r] + i, starts[r] + j, starts[r + 1] + i, starts[r + 1] + j)
    }
    for (const [ri, flip] of [[0, false], [rings.length - 1, true]]) {
      const r = rings[ri], centre = this.vertex(r.x || 0, r.y, r.z || 0, r.c, r.a, r.b, r.w)
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides
        if (flip === up) this.idx.push(centre, starts[ri] + j, starts[ri] + i)
        else this.idx.push(centre, starts[ri] + i, starts[ri] + j)
      }
    }
  }
  /** Any three.js geometry, placed by position/scale/rotation and stuck to one bone. */
  add(geo, bone, color, [x, y, z], scale = [1, 1, 1], rot = [0, 0, 0]) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...scale))
    geo.applyMatrix4(m)
    const p = geo.attributes.position, start = this.pos.length / 3
    for (let i = 0; i < p.count; i++) this.vertex(p.getX(i), p.getY(i), p.getZ(i), color, B[bone])
    const n = geo.index ? geo.index.count : p.count
    for (let i = 0; i < n; i++) this.idx.push(start + (geo.index ? geo.index.getX(i) : i))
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

const sphere = (r, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h)
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z, 2, 2, 2)
const cone = (r, h, s = 8) => new THREE.ConeGeometry(r, h, s)
const torus = (r, t) => new THREE.TorusGeometry(r, t, 6, 20)

function body(look, P) {
  const g = new Builder()
  const { build } = look
  const m = build.muscle
  const skin = look.skin
  const top = look.top ?? skin
  const bare = look.topStyle === 'bare'
  const torsoCol = bare ? skin : top
  // torso
  const W = build.shoulder, K = build.chest
  const ring = (y, rx, rz, bone, c, extra = {}) => ({ y, rx, rz, a: B[bone], c, sq: 0.85, ...extra })
  g.loft([
    ring(0.87, 0.085, 0.11, 'hips', look.pants),
    ring(0.93, 0.125, 0.165 * build.hip, 'hips', look.pants),
    ring(1.02, 0.12, 0.155 * build.hip, 'hips', look.pants),
    ring(1.05, 0.11, 0.14 * build.waist, 'hips', torsoCol, { b: B.spine, w: 0.35 }),
    ring(1.14, 0.1 * K, 0.135 * build.waist, 'spine', torsoCol),
    ring(1.24, 0.12 * K, 0.165 * W, 'spine', torsoCol, { b: B.chest, w: 0.5, x: 0.005 }),
    ring(1.34, 0.145 * K, 0.195 * W, 'chest', torsoCol, { x: 0.012 }),
    ring(1.43, 0.14 * K, 0.215 * W, 'chest', torsoCol, { x: 0.008 }),
    ring(1.5, 0.11 * K, 0.19 * W, 'chest', top === skin || look.topStyle === 'tank' ? skin : torsoCol),
    ring(1.55, 0.07, 0.11 * W, 'chest', look.topStyle === 'jacket' || look.topStyle === 'armor' ? top : skin, { b: B.neck, w: 0.4 }),
  ], 18)
  if (bare) for (const z of [-1, 1]) g.add(sphere(0.085), 'chest', skin, [0.07 * K, 1.39, z * 0.085 * W], [0.75, 0.75, 1.1])
  // neck and head
  g.loft([{ y: 1.5, rx: 0.062 * m, rz: 0.066 * m, a: B.chest, b: B.neck, w: 0.6, c: skin }, { y: 1.66, x: 0.012, rx: 0.052, rz: 0.055, a: B.head, c: skin }], 12)
  g.add(sphere(0.112, 20, 16), 'head', skin, [0.012, 1.735, 0], [1, 1.12, 0.93])
  g.add(sphere(0.075, 14, 10), 'head', skin, [0.045, 1.685, 0], [1, 0.82, 1.05]) // jaw
  g.add(sphere(0.022, 8, 6), 'head', skin, [0.125, 1.728, 0], [1, 1.2, 0.8])     // nose
  for (const z of [-1, 1]) {
    g.add(sphere(0.022, 8, 6), 'head', skin, [0.0, 1.73, z * 0.108], [0.8, 1.2, 0.5])
    g.add(sphere(0.02, 10, 8), 'head', '#f4f4f0', [0.108, 1.752, z * 0.04], [0.5, 0.62, 1])
    g.add(sphere(0.01, 8, 6), 'head', look.eyes || '#241a14', [0.12, 1.752, z * 0.038], [0.6, 1, 1])
    g.add(box(0.02, 0.012, 0.05), 'head', look.brow || look.hair, [0.111, 1.778, z * 0.042], [1, 1, 1], [z * 0.22, 0, 0])
  }
  g.add(box(0.012, 0.01, 0.044), 'head', '#7a3b36', [0.112, 1.69, 0])
  hair(g, look)
  // arms
  for (const [k, z] of [['a', -1], ['b', 1]]) {
    const S = P[k + 'S'], E = P[k + 'E'], H = P[k + 'H']
    const s = B[k + 'S'], e = B[k + 'E'], h = B[k + 'H']
    const sleeve = look.sleeves ? top : skin
    const fore = look.sleeves === 'long' ? top : look.wraps || skin
    const at = (from, to, t) => ({ y: from[1] + (to[1] - from[1]) * t, z: from[2] + (to[2] - from[2]) * t, x: 0 })
    const r = (from, to, t, rad, bone, c, extra) => ({ ...at(from, to, t), rx: rad * m, rz: rad * m * 0.95, a: bone, c, ...extra })
    g.loft([
      r(S, E, -0.05, 0.075, s, sleeve, { b: B.chest, w: 0.35 }),
      r(S, E, 0.18, 0.076, s, sleeve),
      r(S, E, 0.45, 0.072, s, sleeve),
      r(S, E, 0.72, 0.058, s, skin),
      r(S, E, 0.93, 0.05, s, skin, { b: e, w: 0.3 }),
      r(E, H, 0.04, 0.051, s, fore, { b: e, w: 0.7 }),
      r(E, H, 0.25, 0.058, e, fore),
      r(E, H, 0.62, 0.046, e, fore),
      r(E, H, 0.96, 0.036, e, fore, { b: h, w: 0.5 }),
    ], 12)
    g.add(sphere(0.088 * m), k + 'S', sleeve, [0, S[1] - 0.012, S[2]], [1.02, 1.08, 1])
    const gl = build.glove
    const glove = look.gloves || skin
    g.add(sphere(0.062, 12, 10), k + 'H', glove, [0.008, H[1] - 0.055, H[2]], [1.05 * gl, 1.1 * gl, 0.92 * gl])
    g.add(sphere(0.026, 8, 6), k + 'H', glove, [0.045 * gl, H[1] - 0.035, H[2] - z * 0.035], [1, 1.3, 1])
    if (look.cuffs) g.add(torus(0.046 * m, 0.014), k + 'H', look.cuffs, [0, H[1] + 0.015, H[2]], [1, 1, 1.6], [Math.PI / 2, 0, 0])
    if (look.pauldrons) g.add(sphere(0.115, 14, 8), k + 'S', look.pauldrons, [0, S[1] + 0.035, S[2] + z * 0.02], [1.05, 0.75, 1.1])
    if (look.gauntlets) {
      g.add(new THREE.CylinderGeometry(0.085, 0.07, 0.23, 10), k + 'E', look.gauntlets, [0, H[1] + 0.09, H[2]])
      g.add(torus(0.086, 0.014), k + 'E', look.accent, [0, H[1] + 0.13, H[2]], [1, 1, 1], [Math.PI / 2, 0, 0])
      g.add(box(0.035, 0.2, 0.035), k + 'E', '#c9d3de', [-0.085, H[1] + 0.14, H[2]])
    }
  }
  // legs
  const loose = look.pantStyle === 'loose' ? 1.28 : 1
  const shorts = look.pantStyle === 'shorts'
  for (const [k] of [['l'], ['r']]) {
    const H = P[k + 'H'], Kn = P[k + 'K'], F = P[k + 'F']
    const h = B[k + 'H'], kn = B[k + 'K'], f = B[k + 'F']
    const L = build.leg
    const at = (from, to, t) => ({ y: from[1] + (to[1] - from[1]) * t, z: from[2] + (to[2] - from[2]) * t, x: 0 })
    const lower = shorts ? skin : look.pants
    const r = (from, to, t, rad, bone, c, extra) => ({ ...at(from, to, t), rx: rad * L, rz: rad * L * 0.93, a: bone, c, ...extra })
    g.loft([
      r(H, Kn, -0.1, 0.1, h, look.pants, { b: B.hips, w: 0.5 }),
      r(H, Kn, 0.15, 0.104, h, look.pants),
      r(H, Kn, 0.55, 0.086 * loose, h, look.pants),
      r(H, Kn, 0.78, 0.07 * loose, h, look.pants),
      r(H, Kn, 0.83, 0.066 * loose, h, lower),
      r(H, Kn, 0.98, 0.061 * loose, h, lower, { b: kn, w: 0.45 }),
      r(Kn, F, 0.08, 0.062 * loose, h, lower, { b: kn, w: 0.8 }),
      r(Kn, F, 0.3, 0.07 * loose, kn, lower),
      r(Kn, F, 0.6, 0.056 * loose, kn, lower),
      r(Kn, F, 0.66, 0.056 * (loose > 1 ? 1.25 : 1), kn, look.boots),
      r(Kn, F, 1.02, 0.046, kn, look.boots, { b: f, w: 0.6 }),
    ], 12)
    g.add(sphere(0.07, 14, 10), k + 'F', look.boots, [0.055, F[1] - 0.033, F[2]], [1.75, 0.78, 1])
    g.add(box(0.235, 0.028, 0.125), k + 'F', look.sole || '#181820', [0.055, F[1] - 0.075, F[2]])
    if (look.knees) g.add(sphere(0.058, 10, 8), k + 'K', look.knees, [0.045, Kn[1], Kn[2]], [0.8, 1.2, 1])
    if (look.stripe) g.add(box(0.015, 0.36, 0.015), k + 'H', look.accent, [0, H[1] - 0.2, H[2] * 1.92])
  }
  // belt, collar and trim
  g.add(torus(0.131, 0.022), 'hips', look.belt, [0, 1.035, 0], [0.95, 1.14 * build.waist, 1], [Math.PI / 2, 0, 0])
  g.add(box(0.04, 0.055, 0.075), 'hips', look.accent, [0.13, 1.035, 0])
  if (look.topStyle === 'jacket' || look.topStyle === 'armor') {
    g.add(torus(0.083, 0.024), 'chest', look.accent, [0, 1.545, 0], [1, 1.2, 1], [Math.PI / 2, 0.25, 0])
    g.add(box(0.02, 0.3, 0.028), 'chest', look.accent, [0.158 * K, 1.36, 0], [1, 1, 1], [0, 0, 0.06])
  }
  if (look.topStyle === 'armor') g.add(sphere(0.12, 14, 10), 'chest', look.pauldrons || look.accent, [0.075, 1.38, 0], [0.75, 0.9, 1.25 * W])
  if (look.topStyle === 'gi') for (const z of [-1, 1]) g.add(box(0.022, 0.34, 0.04), 'chest', look.accent, [0.148 * K, 1.34, z * 0.055], [1, 1, 1], [z * 0.34, 0, 0])
  if (look.staff) {
    const H = P.bH
    g.add(new THREE.CylinderGeometry(0.022, 0.022, 1.7, 8), 'bH', look.staff, [0.02, H[1] - 0.055, H[2]], [1, 1, 1], [0, 0, Math.PI / 2])
    for (const x of [-0.84, 0.88]) {
      g.add(sphere(0.045, 10, 8), 'bH', look.accent, [x, H[1] - 0.055, H[2]], [1.5, 1, 1])
      g.add(torus(0.032, 0.011), 'bH', look.belt, [x * 0.9, H[1] - 0.055, H[2]], [1, 1, 1], [0, Math.PI / 2, 0])
    }
  }
  return g
}

function hair(g, look) {
  const c = look.hair, s = look.hairStyle
  const cap = (sy = 1) => g.add(new THREE.SphereGeometry(0.122, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), 'head', c, [-0.004, 1.748, 0], [1.02, 1.1 * sy, 0.98], [0, 0, 0.32])
  if (s === 'spikes') {
    cap()
    for (let i = 0; i < 9; i++) {
      const a = -0.5 + i * 0.27, z = ((i % 3) - 1) * 0.055
      g.add(cone(0.038, 0.14, 6), 'head', c, [0.05 - Math.sin(a) * 0.13, 1.83 + Math.cos(a) * 0.055, z], [1, 1, 1], [z * 3, 0, a * 0.9 - 0.1])
    }
  } else if (s === 'pony') {
    cap()
    g.add(sphere(0.06), 'head', c, [-0.105, 1.79, 0])
    g.add(torus(0.035, 0.014), 'head', look.accent, [-0.125, 1.785, 0], [1, 1, 1], [0, Math.PI / 2, 0])
    g.add(sphere(0.05, 10, 8), 'head', c, [0.085, 1.815, 0.03], [1, 0.55, 1.6])
  } else if (s === 'crop') {
    cap(0.93)
    g.add(sphere(0.085), 'head', c, [0.035, 1.665, 0], [1.02, 0.85, 1.12]) // beard
  } else if (s === 'mohawk') {
    for (let i = 0; i < 8; i++) {
      const a = -0.55 + i * 0.3
      g.add(box(0.05, 0.11, 0.035), 'head', c, [0.012 - Math.sin(a) * 0.125, 1.755 + Math.cos(a) * 0.13, 0], [1, 1, 1], [0, 0, a])
    }
  } else if (s === 'bob') {
    cap(1.08)
    for (const z of [-1, 1]) g.add(sphere(0.06), 'head', c, [-0.03, 1.715, z * 0.092], [1.25, 1.55, 0.6])
    g.add(sphere(0.085), 'head', c, [-0.07, 1.72, 0], [0.8, 1.2, 1.1])
  } else if (s === 'bun') {
    cap(1.02)
    g.add(sphere(0.062), 'head', c, [-0.075, 1.875, 0], [1.05, 0.95, 1.05])
    g.add(torus(0.04, 0.012), 'head', look.accent, [-0.062, 1.84, 0], [1, 1, 1], [Math.PI / 2, 0, 0.5])
    g.add(sphere(0.05, 10, 8), 'head', c, [0.08, 1.81, 0], [1, 0.5, 1.8])
  } else if (s === 'afro') {
    g.add(sphere(0.158, 18, 12), 'head', c, [-0.06, 1.835, 0], [1.0, 0.92, 1.1])
    g.add(torus(0.124, 0.013), 'head', look.accent, [-0.004, 1.79, 0], [1, 1.02, 1], [Math.PI / 2, 0.3, 0]) // headband
  } else if (s === 'hood') {
    g.add(new THREE.SphereGeometry(0.148, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), 'head', look.top, [-0.022, 1.748, 0], [1.05, 1.1, 1.02], [0, 0, 0.55])
    g.add(cone(0.085, 0.18, 10), 'head', look.top, [-0.16, 1.8, 0], [1, 1, 1], [0, 0, 1.9])
    g.add(sphere(0.092), 'head', look.accent, [0.05, 1.69, 0], [0.95, 0.72, 1.03]) // mask
  }
}

function tailGeometry(look, P, tailStep) {
  const g = new Builder()
  if (!look.tail) return g
  const color = look.tail === 'pony' ? look.hair : look.tail === 'coat' ? look.top : look.accent
  const wide = look.tail === 'coat' ? 0.17 : look.tail === 'pony' ? 0.05 : 0.07
  const thick = look.tail === 'pony' ? 0.045 : 0.012
  const rings = []
  for (let i = 0; i <= 6; i++) {
    const t = i / 2, seg = Math.min(2, Math.floor(t)), f = t - seg
    const taper = look.tail === 'coat' ? 1 - i * 0.03 : 1 - (i / 6) ** 2 * 0.8
    rings.push({
      x: P.t1[0] + tailStep[0] * t, y: P.t1[1] + tailStep[1] * t, rx: thick * taper, rz: wide * taper,
      a: B['t' + (seg + 1)], b: B['t' + Math.min(3, seg + 2)], w: f > 0.5 ? 0.5 : 0, c: color, sq: 0.6,
    })
  }
  g.loft(rings, 10)
  return g
}

let ramp = null
function toonRamp() {
  if (ramp) return ramp
  const data = new Uint8Array([70, 70, 135, 205, 255, 255])
  ramp = new THREE.DataTexture(data, data.length, 1, THREE.RedFormat)
  ramp.minFilter = ramp.magFilter = THREE.LinearFilter
  ramp.needsUpdate = true
  return ramp
}

function material(shared) {
  const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp() })
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, shared)
    sh.fragmentShader = 'uniform vec3 rimColor;\nuniform vec3 flashColor;\nuniform float flash;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `
      float facing = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
      float rim = smoothstep(0.52, 0.9, 1.0 - facing) * clamp(normal.x * 0.6 + normal.y * 0.5 + 0.45, 0.0, 1.0);
      outgoingLight += rimColor * rim * 0.85;
      outgoingLight = mix(outgoingLight, flashColor, flash);
      #include <opaque_fragment>`)
  }
  return m
}

function outlineMaterial() {
  const m = new THREE.MeshBasicMaterial({ color: '#0b0812', side: THREE.BackSide })
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = vec3(position) + normalize(normal) * 0.0085;')
  }
  return m
}

/** A posable fighter. */
export class Model {
  constructor(look, { outline = true } = {}) {
    const { p: P, tailParent, tailStep } = bindPositions(look.build, look.tail)
    const bones = BONES.map(n => { const b = new THREE.Bone(); b.name = n; return b })
    BONES.forEach((n, i) => {
      const parent = n === 't1' ? tailParent : PARENT[n]
      if (!parent) { bones[i].position.set(...P[n]); return }
      bones[i].position.set(P[n][0] - P[parent][0], P[n][1] - P[parent][1], P[n][2] - P[parent][2])
      bones[B[parent]].add(bones[i])
    })
    this.bones = Object.fromEntries(BONES.map((n, i) => [n, bones[i]]))
    this.bindHips = P.hips[1]
    this.uniforms = { rimColor: { value: new THREE.Color('#9fd8ff') }, flashColor: { value: new THREE.Color('#ffffff') }, flash: { value: 0 } }

    const main = body(look, P), tail = tailGeometry(look, P, tailStep)
    const base = main.pos.length / 3
    for (const k of ['pos', 'col', 'si', 'sw']) main[k].push(...tail[k])
    main.idx.push(...tail.idx.map(i => i + base))
    this.geometry = main.geometry()

    this.group = new THREE.Group()
    this.mesh = new THREE.SkinnedMesh(this.geometry, material(this.uniforms))
    this.mesh.add(bones[0])
    this.group.add(this.mesh)
    this.group.updateMatrixWorld(true)
    const skeleton = new THREE.Skeleton(bones)
    this.mesh.bind(skeleton)
    this.mesh.frustumCulled = false
    this.mesh.castShadow = true
    this.outline = null
    if (outline) {
      this.outline = new THREE.SkinnedMesh(this.geometry, outlineMaterial())
      this.outline.bind(skeleton, this.mesh.bindMatrix)
      this.outline.frustumCulled = false
      this.group.add(this.outline)
    }
    this.skeleton = skeleton
  }
  /** A faint upside-down copy under the floor, for polished and wet arenas. It shares the skeleton, so it costs one draw. */
  addReflection(scene) {
    const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, depthTest: false, side: THREE.BackSide, opacity: 0.16 })
    const r = this.mirror = new THREE.SkinnedMesh(this.geometry, m)
    r.bindMode = THREE.DetachedBindMode // skinned in world space, then flipped by its own scale
    r.bind(this.skeleton, new THREE.Matrix4())
    r.scale.y = -1
    r.frustumCulled = false
    r.renderOrder = -1
    scene.add(r)
  }
  dispose() {
    if (this.mirror) { this.mirror.removeFromParent(); this.mirror.material.dispose() }
    this.geometry.dispose()
    this.mesh.material.dispose()
    if (this.outline) this.outline.material.dispose()
    this.skeleton.dispose()
    this.group.removeFromParent()
  }
}
