// The picture: renderer, static city, sky, water, street life, effects and the glow pass.
import * as THREE from 'three'
import { createRenderer } from '../../core/gfx.js'
import { makeMaterials, uniforms } from './shaders.js'
import { SHADOW_SIZE, HALF, PITCH, STREET, BLOCK, SHORE, N } from './city.js'
import { tube, block, merge } from './rig.js'
import { rng } from './util.js'

function geometry(a) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(a.position, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(a.normal, 3))
  g.setAttribute('col', new THREE.BufferAttribute(a.color, 3))
  g.setAttribute('info', new THREE.BufferAttribute(a.info, 4))
  g.computeBoundingSphere()
  return g
}

// ---------------------------------------------------------------- effects

const PART_VS = `
attribute vec4 rgba; attribute float size; varying vec4 vC; uniform float uScale;
void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*mv;
  gl_PointSize = min(96.0, size*uScale/max(1.0,-mv.z)); vC = rgba; }`
const PART_FS = `
varying vec4 vC;
void main(){ vec2 q = gl_PointCoord*2.0-1.0; float a = clamp(1.0-dot(q,q), 0.0, 1.0); gl_FragColor = vec4(vC.rgb, vC.a*a*a); }`

class Particles {
  constructor(scene, max = 900) {
    this.max = max; this.next = 0
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 4); this.size = new Float32Array(max)
    this.p = Array.from({ length: max }, () => ({ life: 0, total: 1, vx: 0, vy: 0, vz: 0, g: 0, size: 1, a: 1, drag: 0 }))
    const g = this.geo = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('rgba', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage))
    this.mat = new THREE.ShaderMaterial({ vertexShader: PART_VS, fragmentShader: PART_FS, uniforms: { uScale: { value: 600 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 5
    scene.add(this.points)
    this.scale = 1
  }
  emit(x, y, z, o) {
    const n = Math.max(1, Math.round((o.n || 1) * this.scale))
    for (let k = 0; k < n; k++) {
      const i = this.next; this.next = (i + 1) % this.max
      const p = this.p[i], sp = (o.speed || 0) * (0.35 + Math.random() * 0.65)
      const a = Math.random() * 6.283, e = Math.random() * 2 - 1, c = Math.sqrt(1 - e * e)
      p.vx = Math.cos(a) * c * sp + (o.vx || 0); p.vy = e * sp + (o.vy || 0); p.vz = Math.sin(a) * c * sp + (o.vz || 0)
      p.life = p.total = (o.life || 0.5) * (0.6 + Math.random() * 0.6)
      p.g = o.gravity || 0; p.size = o.size || 0.3; p.a = o.alpha ?? 1; p.drag = o.drag ?? 2
      const s = o.spread || 0
      this.pos[i * 3] = x + (Math.random() - 0.5) * s; this.pos[i * 3 + 1] = y + (Math.random() - 0.5) * s; this.pos[i * 3 + 2] = z + (Math.random() - 0.5) * s
      const col = o.color || [1, 0.8, 0.5]
      this.col[i * 4] = col[0]; this.col[i * 4 + 1] = col[1]; this.col[i * 4 + 2] = col[2]
    }
  }
  update(dt) {
    for (let i = 0; i < this.max; i++) {
      const p = this.p[i]
      if (p.life <= 0) { this.size[i] = 0; continue }
      p.life -= dt
      const d = Math.exp(-p.drag * dt)
      p.vx *= d; p.vz *= d; p.vy = p.vy * d - p.g * dt
      this.pos[i * 3] += p.vx * dt; this.pos[i * 3 + 1] += p.vy * dt; this.pos[i * 3 + 2] += p.vz * dt
      const k = Math.max(0, p.life / p.total)
      this.col[i * 4 + 3] = p.a * k; this.size[i] = p.size * (0.4 + 0.6 * k)
    }
    for (const a of Object.values(this.geo.attributes)) a.needsUpdate = true
  }
}

/** A camera-facing strip through a list of points: tethers, trails, the scarf, bolts. */
export class Ribbon {
  constructor(scene, max, color, { additive = true, opacity = 1 } = {}) {
    this.max = max
    this.pos = new Float32Array(max * 6); this.alpha = new Float32Array(max * 2); this.side = new Float32Array(max * 2)
    const idx = []
    for (let i = 0; i < max - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
    for (let i = 0; i < max; i++) { this.side[i * 2] = -1; this.side[i * 2 + 1] = 1 }
    const g = this.geo = new THREE.BufferGeometry()
    g.setIndex(idx)
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('side', new THREE.BufferAttribute(this.side, 1))
    this.mat = new THREE.ShaderMaterial({
      vertexShader: 'attribute float alpha; attribute float side; varying float vA, vS; void main(){ vA = alpha; vS = side; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.0); }',
      fragmentShader: additive
        ? 'uniform vec3 uColor; uniform float uOpacity; varying float vA, vS; void main(){ float c = 1.0-abs(vS); gl_FragColor = vec4(uColor*(0.6+c) + pow(c,4.0)*0.7, vA*uOpacity*smoothstep(0.0,0.6,c)); }'
        : 'uniform vec3 uColor; uniform float uOpacity; varying float vA, vS; void main(){ gl_FragColor = vec4(uColor*(0.85+0.3*step(0.0,vS)), vA*uOpacity); }',
      uniforms: { uColor: { value: new THREE.Vector3(...color) }, uOpacity: { value: opacity } },
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    })
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = additive ? 4 : 3
    this.mesh.visible = false
    scene.add(this.mesh)
  }
  /** pts: [{x,y,z}], width and alpha may be numbers or functions of 0..1. */
  set(pts, camera, width, alpha = 1) {
    const n = Math.min(pts.length, this.max)
    this.mesh.visible = n > 1
    if (n < 2) return
    const c = camera.position
    for (let i = 0; i < n; i++) {
      const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]
      const tx = b.x - a.x, ty = b.y - a.y, tz = b.z - a.z, vx = c.x - p.x, vy = c.y - p.y, vz = c.z - p.z
      let sx = ty * vz - tz * vy, sy = tz * vx - tx * vz, sz = tx * vy - ty * vx
      const l = Math.hypot(sx, sy, sz) || 1
      const u = i / (n - 1), w = (typeof width === 'function' ? width(u) : width) / 2
      sx *= w / l; sy *= w / l; sz *= w / l
      this.pos.set([p.x - sx, p.y - sy, p.z - sz, p.x + sx, p.y + sy, p.z + sz], i * 6)
      this.alpha[i * 2] = this.alpha[i * 2 + 1] = typeof alpha === 'function' ? alpha(u) : alpha
    }
    this.geo.setDrawRange(0, (n - 1) * 6)
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.alpha.needsUpdate = true
  }
  hide() { this.mesh.visible = false }
}

/** Flat discs on surfaces (contact shadows) and rings (warnings, targets). */
class Decals {
  constructor(scene, max, ring) {
    const geo = ring ? new THREE.RingGeometry(0.78, 1, 32) : new THREE.CircleGeometry(1, 20)
    geo.rotateX(-Math.PI / 2)
    this.mat = new THREE.ShaderMaterial({
      vertexShader: 'varying vec3 vC; varying vec2 vQ; void main(){ vQ = position.xz; vC = vec3(1.0); \n#ifdef USE_INSTANCING_COLOR\n vC = instanceColor; \n#endif\n gl_Position = projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.0); }',
      fragmentShader: ring ? 'varying vec3 vC; varying vec2 vQ; void main(){ gl_FragColor = vec4(vC, 0.85); }'
        : 'varying vec3 vC; varying vec2 vQ; void main(){ gl_FragColor = vec4(0.04,0.02,0.08, 0.55*(1.0-smoothstep(0.3,1.0,length(vQ)))); }',
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, blending: ring ? THREE.AdditiveBlending : THREE.NormalBlending,
    })
    this.mesh = new THREE.InstancedMesh(geo, this.mat, max)
    this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.renderOrder = 2
    if (ring) this.mesh.setColorAt(0, new THREE.Color(1, 1, 1))
    this.m = new THREE.Matrix4(); this.c = new THREE.Color()
    scene.add(this.mesh)
  }
  clear() { this.mesh.count = 0 }
  add(x, y, z, r, color) {
    const i = this.mesh.count
    if (i >= this.mesh.instanceMatrix.count) return
    this.m.makeScale(r, 1, r).setPosition(x, y + 0.06, z)
    this.mesh.setMatrixAt(i, this.m)
    if (color) this.mesh.setColorAt(i, this.c.setRGB(color[0], color[1], color[2], THREE.LinearSRGBColorSpace))
    this.mesh.count = i + 1
    this.mesh.instanceMatrix.needsUpdate = true
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true
  }
}

// ---------------------------------------------------------------- rain

function makeRain(scene, max = 1400) {
  const seed = new Float32Array(max * 6), r = rng(5)
  for (let i = 0; i < max; i++) { const a = r(), b = r(), c = r(); seed.set([a, b, c, a, b, c], i * 6) }
  const tail = new Float32Array(max * 2); for (let i = 0; i < max; i++) tail[i * 2 + 1] = 1
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(seed, 3)); g.setAttribute('tail', new THREE.BufferAttribute(tail, 1))
  const mat = new THREE.ShaderMaterial({
    vertexShader: `attribute float tail; uniform float uTime; varying float vA;
      void main(){ vec3 box = vec3(56.0, 30.0, 56.0);
        vec3 p = mod(position*box + vec3(uTime*4.0, -uTime*38.0, uTime*1.5) - cameraPosition, box) - box*0.5 + cameraPosition;
        p += vec3(-0.11, 1.05, -0.04)*tail; vA = (1.0-tail)*0.55; gl_Position = projectionMatrix*viewMatrix*vec4(p,1.0); }`,
    fragmentShader: 'uniform float uRain; varying float vA; void main(){ gl_FragColor = vec4(0.65,0.75,0.95, vA*uRain); }',
    uniforms: { uTime: { value: 0 }, uRain: { value: 0 } }, transparent: true, depthWrite: false,
  })
  const lines = new THREE.LineSegments(g, mat); lines.frustumCulled = false; lines.renderOrder = 6; lines.visible = false
  scene.add(lines)
  return {
    update(t, amount, density) {
      lines.visible = amount > 0.02
      mat.uniforms.uTime.value = t % 600; mat.uniforms.uRain.value = amount
      g.setDrawRange(0, Math.floor(max * density) * 2)
    },
  }
}

// ---------------------------------------------------------------- street life

export function carGeometry() {
  return merge([
    block(0, 0.55, 0, 1.9, 0.55, 4.3, [1, 1, 1], 0, 0.95),
    block(0, 1.05, -0.3, 1.7, 0.55, 2.2, [0.25, 0.3, 0.45], 0, 0.75),
    block(0, 1.36, -0.35, 1.3, 0.08, 1.5, [1, 1, 1], 0, 0.9),
    block(-0.65, 0.62, 2.14, 0.34, 0.14, 0.06, [1, 0.95, 0.75], 1), block(0.65, 0.62, 2.14, 0.34, 0.14, 0.06, [1, 0.95, 0.75], 1),
    block(-0.65, 0.65, -2.14, 0.4, 0.12, 0.06, [1, 0.12, 0.1], 1), block(0.65, 0.65, -2.14, 0.4, 0.12, 0.06, [1, 0.12, 0.1], 1),
    ...[[-0.92, 1.35], [0.92, 1.35], [-0.92, -1.35], [0.92, -1.35]].map(([x, z]) => block(x, 0.34, z, 0.22, 0.66, 0.66, [0.08, 0.08, 0.1], 0, 1)),
  ])
}

/** One shape placed many times, each with its own tint. */
function placeMany(scene, geo, material, list) {
  const mesh = new THREE.InstancedMesh(geo, material, list.length)
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color()
  list.forEach((o, i) => {
    q.setFromAxisAngle(up, o.yaw || 0)
    mesh.setMatrixAt(i, m.compose(p.set(o.x, o.y || 0, o.z), q, sc.setScalar(o.s || 1)))
    mesh.setColorAt(i, col.setRGB(...(o.tint || [1, 1, 1]), THREE.LinearSRGBColorSpace))
  })
  mesh.frustumCulled = false; scene.add(mesh)
  return mesh
}

const PAINTS = [[0.9, 0.3, 0.25], [0.95, 0.72, 0.2], [0.2, 0.55, 0.65], [0.85, 0.85, 0.88], [0.18, 0.2, 0.3], [0.45, 0.3, 0.6]]

/** Things that line the streets and never move: parked cars, trees, traffic lights. */
function furniture(scene, materials) {
  const r = rng(91), parked = [], trees = [], lights = []
  const edge = STREET / 2 - 1.4
  for (let i = 0; i <= N; i++) for (let j = 0; j < N; j++) {
    const line = -HALF + PITCH * i, from = -HALF + PITCH * j + STREET / 2 + 5
    for (const axis of [0, 1]) for (const side of [-1, 1]) {
      if (Math.abs(line + side * edge) > HALF + 12) continue
      for (let at = from; at < from + BLOCK - 8; at += 6.2) if (r() < 0.16) parked.push({ x: axis ? at : line + side * edge, z: axis ? line + side * edge : at, yaw: axis ? (side > 0 ? Math.PI / 2 : -Math.PI / 2) : (side > 0 ? Math.PI : 0), tint: PAINTS[Math.floor(r() * 6)] })
      for (let at = from + 4; at < from + BLOCK - 10; at += 13) if (r() < 0.3) { const off = line + side * (STREET / 2 + 0.9); if (Math.abs(off) < HALF + 6) trees.push({ x: axis ? at : off, z: axis ? off : at, s: 0.8 + r() * 0.45, yaw: r() * 6, tint: r() < 0.25 ? [1.5, 0.85, 0.4] : [0.85 + r() * 0.3, 1, 0.9] }) }
    }
    if (j > 0 && i > 0 && i < N) lights.push({ x: line + STREET / 2 - 0.4, z: -HALF + PITCH * j + STREET / 2 - 0.4, yaw: Math.PI }, { x: line - STREET / 2 + 0.4, z: -HALF + PITCH * j - STREET / 2 + 0.4 })
  }
  const tree = merge([tube([[0, 0.16, 0.16], [2.4, 0.1, 0.1]], [0.3, 0.2, 0.15], 0, 6), tube([[1.9, 0.3, 0.3], [2.6, 1.35, 1.35], [3.5, 1.15, 1.15], [4.4, 0.25, 0.25]], [0.24, 0.46, 0.3], 0, 8)])
  const light = merge([tube([[0, 0.09, 0.09], [4.8, 0.07, 0.07]], [0.2, 0.21, 0.25], 0, 6), block(0, 4.75, 1.3, 0.1, 0.1, 2.6, [0.2, 0.21, 0.25]), block(0, 4.5, 2.5, 0.34, 0.95, 0.3, [0.14, 0.14, 0.17]),
    block(0, 4.8, 2.67, 0.18, 0.18, 0.05, [1, 0.2, 0.18], 1), block(0, 4.5, 2.67, 0.18, 0.18, 0.05, [0.4, 0.3, 0.08]), block(0, 4.2, 2.67, 0.18, 0.18, 0.05, [0.08, 0.35, 0.2])])
  return [placeMany(scene, carGeometry(), materials.body(), parked), placeMany(scene, tree, materials.body(), trees), placeMany(scene, light, materials.body(), lights)]
}

/** The harbor and the sky: boats, an advertising blimp and a searchlight helicopter. */
function overhead(scene, materials) {
  const hull = merge([block(0, 0.3, 0, 4.4, 1.5, 15, [0.5, 0.2, 0.18], 0, 1), block(0, 1.6, -2.5, 3.2, 1.6, 5, [0.85, 0.84, 0.8], 0, 0.85), block(0, 1.9, -0.02, 3.3, 0.4, 0.06, [1, 0.85, 0.5], 1), block(0, 3, -3, 0.2, 2.4, 0.2, [0.3, 0.3, 0.34]), block(0, 4.3, -3, 0.3, 0.3, 0.3, [1, 0.3, 0.2], 1)])
  const boats = new THREE.InstancedMesh(hull, materials.body(), 6); boats.frustumCulled = false; scene.add(boats)
  const blimp = new THREE.Mesh(merge([
    tube([[-13, 0.4, 0.4], [-9, 3.6, 3.6], [-2, 5.2, 5.2], [6, 4.8, 4.8], [11, 2.8, 2.8], [13, 0.4, 0.4]], [0.75, 0.74, 0.8], 0, 14).rotateX(Math.PI / 2),
    block(0, -5.6, 0, 2, 1.4, 5, [0.3, 0.3, 0.36]), block(0, 0, -11.5, 0.25, 8.5, 3.4, [0.2, 0.55, 0.65]), block(0, 0, -11.5, 8.5, 0.25, 3.4, [0.2, 0.55, 0.65]),
    ...[-5.19, 5.19].flatMap(x => [block(x, 0.6, 0.4, 0.1, 1.5, 9, [0.2, 1, 0.9], 1), block(x * 0.99, -1.3, 0.4, 0.1, 0.5, 7, [1, 0.7, 0.3], 1)]),
  ]), materials.body())
  scene.add(blimp)
  const chopper = new THREE.Group()
  chopper.add(new THREE.Mesh(merge([tube([[-1, 0.5, 0.5], [-0.3, 1.3, 1.3], [0.6, 1.2, 1.2], [1.1, 0.5, 0.5]], [0.2, 0.24, 0.36], 0, 10), block(0, 0.2, -3, 0.35, 0.35, 3.6, [0.2, 0.24, 0.36]), block(0, 0.9, -4.7, 0.12, 1.4, 0.6, [0.9, 0.85, 0.8]), block(0, -0.2, 1.15, 1.4, 0.8, 0.3, [0.45, 0.6, 0.8]), block(0.9, -1.55, 0, 0.12, 0.12, 2.8, [0.15, 0.15, 0.18]), block(-0.9, -1.55, 0, 0.12, 0.12, 2.8, [0.15, 0.15, 0.18]), block(0, -1.2, 1.0, 0.4, 0.4, 0.4, [1, 0.96, 0.85], 1)]), materials.body()))
  const rotor = new THREE.Mesh(merge([block(0, 1.6, 0, 9, 0.06, 0.28, [0.25, 0.26, 0.3]), block(0, 1.6, 0, 0.28, 0.06, 9, [0.25, 0.26, 0.3])]), materials.body()); chopper.add(rotor)
  const beamMat = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.75, 0.85, 1, THREE.LinearSRGBColorSpace), transparent: true, opacity: 0.09, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 8, 70, 18, 1, true).translate(0, -35, 0), beamMat); beam.position.set(0, -1.2, 1); chopper.add(beam)
  scene.add(chopper)
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1)
  return {
    update(t, quality, dark) {
      for (let i = 0; i < 6; i++) {
        const side = i % 2 ? 1 : -1, z = ((t * (2.5 + i * 0.4) + i * 190) % 1000 - 500) * side
        p.set(side * (SHORE + 30 + i * 17), -1.4 + Math.sin(t * 1.1 + i) * 0.18, z); q.setFromAxisAngle(up, side > 0 ? 0 : Math.PI)
        boats.setMatrixAt(i, m.compose(p, q, one))
      }
      boats.instanceMatrix.needsUpdate = true
      const a = t * 0.025
      blimp.position.set(Math.cos(a) * 250, 200 + Math.sin(t * 0.2) * 3, Math.sin(a) * 250); blimp.rotation.y = -a
      chopper.visible = quality.level >= 1
      const b = -t * 0.11
      chopper.position.set(Math.cos(b) * 150 + Math.sin(t * 0.05) * 60, 165, Math.sin(b) * 150); chopper.rotation.set(0.08, -b + Math.PI, 0)
      rotor.rotation.y = t * 23
      beam.visible = dark > 0.3; beamMat.opacity = 0.11 * dark
      beam.rotation.set(Math.sin(t * 0.43) * 0.45, 0, Math.sin(t * 0.31) * 0.45)
    },
  }
}

function streetLife(scene, materials) {
  const COUNT = 220
  const r = rng(77), cars = [], carMesh = new THREE.InstancedMesh(carGeometry(), materials.body(), COUNT)
  const color = new THREE.Color(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), pos = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), big = new THREE.Vector3(1.15, 1.7, 1.45)
  for (let i = 0; i < COUNT; i++) {
    const axis = i % 2, line = -HALF + PITCH * Math.floor(r() * (N + 1)), dir = r() < 0.5 ? 1 : -1, inner = r() < 0.5
    const bus = r() < 0.07
    cars.push({ axis, line: line + dir * (axis ? -1 : 1) * (inner ? 2.4 : 6.6), dir, at: r() * HALF * 2, speed: inner ? 12 : 8.5, bus })
    carMesh.setColorAt(i, color.setRGB(...(bus ? [0.95, 0.6, 0.15] : PAINTS[Math.floor(r() * PAINTS.length)]), THREE.LinearSRGBColorSpace))
  }
  carMesh.frustumCulled = false; scene.add(carMesh)
  const still = furniture(scene, materials), air = overhead(scene, materials)
  // the elevated tram along the west quay
  const rail = []
  for (let z = -HALF; z <= HALF; z += 19) rail.push(block(-SHORE + 5, 4.5, z, 0.8, 9, 0.8, [0.35, 0.34, 0.4]))
  rail.push(block(-SHORE + 5, 9.2, 0, 3.4, 0.5, HALF * 2, [0.42, 0.4, 0.46]))
  const railMesh = new THREE.Mesh(merge(rail), materials.body()); scene.add(railMesh)
  const car = []
  for (let k = 0; k < 4; k++) {
    const z = k * 13
    car.push(block(0, 1.5, z, 2.8, 2.6, 12, [0.85, 0.85, 0.9]), block(1.42, 1.9, z, 0.04, 0.9, 10.5, [1, 0.82, 0.5], 1), block(-1.42, 1.9, z, 0.04, 0.9, 10.5, [1, 0.82, 0.5], 1), block(0, 0.7, z, 2.84, 0.4, 12.02, [0.9, 0.35, 0.3]))
  }
  const tram = new THREE.Mesh(merge(car), materials.body()); tram.position.set(-SHORE + 5, 9.3, 0); tram.frustumCulled = false; scene.add(tram)
  // flocks of pigeons
  const wing = new THREE.BufferGeometry()
  wing.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0.18, -0.55, 0.05, -0.06, 0, 0, -0.14, 0, 0, 0.18, 0, 0, -0.14, 0.55, 0.05, -0.06]), 3))
  wing.computeVertexNormals()
  wing.setAttribute('col', new THREE.BufferAttribute(new Float32Array(18).fill(0.55), 3))
  wing.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(6), 1))
  const birds = new THREE.InstancedMesh(wing, materials.body(), 48); birds.material.side = THREE.DoubleSide; birds.frustumCulled = false; scene.add(birds)
  const flocks = Array.from({ length: 6 }, () => ({ x: (r() - 0.5) * HALF * 1.6, y: 45 + r() * 70, z: (r() - 0.5) * HALF * 1.6, rad: 18 + r() * 40, w: (r() < 0.5 ? -1 : 1) * (0.15 + r() * 0.2), a: r() * 6 }))
  const flap = new THREE.Vector3()
  return {
    cars,
    update(t, dt, quality, dark = 0) {
      carMesh.count = quality.level >= 3 ? COUNT : quality.level === 2 ? 160 : quality.level === 1 ? 80 : 36
      still.forEach(mesh => { mesh.visible = quality.level >= 1 })
      air.update(t, quality, dark)
      for (let i = 0; i < carMesh.count; i++) {
        const c = cars[i]
        c.at = (c.at + c.speed * dt) % (HALF * 2)
        const s = (c.at - HALF) * c.dir
        pos.set(c.axis ? s : c.line, 0, c.axis ? c.line : s)
        q.setFromAxisAngle(up, c.axis ? (c.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : (c.dir > 0 ? 0 : Math.PI))
        carMesh.setMatrixAt(i, m.compose(pos, q, c.bus ? big : one))
      }
      carMesh.instanceMatrix.needsUpdate = true
      tram.position.z = ((t * 16) % (HALF * 2 + 60)) - HALF - 50
      birds.count = quality.level >= 1 ? 48 : 0
      for (let i = 0; i < birds.count; i++) {
        const f = flocks[i % 6], k = Math.floor(i / 6), a = f.a + t * f.w - k * 0.045
        pos.set(f.x + Math.cos(a) * (f.rad + (k % 3) * 1.6), f.y + Math.sin(t * 0.7 + i) * 1.4 + (k % 2), f.z + Math.sin(a) * (f.rad + (k % 3) * 1.6))
        q.setFromAxisAngle(up, Math.atan2(-Math.sin(a) * f.w, Math.cos(a) * f.w))
        birds.setMatrixAt(i, m.compose(pos, q, flap.set(1, 1 + 9 * Math.sin(t * 11 + i), 1)))
      }
      birds.instanceMatrix.needsUpdate = true
    },
  }
}

// ---------------------------------------------------------------- the view

const FULL_VS = 'varying vec2 vUv; void main(){ vUv = position.xy*0.5+0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }'
const BRIGHT_FS = `uniform sampler2D uTex; uniform vec2 uStep; varying vec2 vUv;
void main(){ vec3 c = vec3(0.0);
  for(int x=0;x<2;x++) for(int y=0;y<2;y++) c += texture2D(uTex, vUv + uStep*(vec2(x,y)-0.5)*2.0).rgb;
  c *= 0.25; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c*smoothstep(0.78, 1.05, l), 1.0); }`
const BLUR_FS = `uniform sampler2D uTex; uniform vec2 uStep; varying vec2 vUv;
void main(){ vec3 c = texture2D(uTex, vUv).rgb*0.227;
  c += (texture2D(uTex, vUv+uStep*1.385).rgb + texture2D(uTex, vUv-uStep*1.385).rgb)*0.316;
  c += (texture2D(uTex, vUv+uStep*3.231).rgb + texture2D(uTex, vUv-uStep*3.231).rgb)*0.0705;
  gl_FragColor = vec4(c, 1.0); }`
const FINAL_FS = `uniform sampler2D uTex, uBloom; uniform float uRush, uHurt, uSlow, uBloomOn, uTime; uniform vec2 uAspect; varying vec2 vUv;
void main(){
  vec2 d = vUv - 0.5;
  vec3 c = texture2D(uTex, vUv).rgb;
  if(uRush > 0.02){
    float k = uRush*0.045*smoothstep(0.12, 0.65, length(d));
    for(int i=1;i<4;i++) c += texture2D(uTex, vUv - d*k*float(i)*0.55).rgb;
    c *= 0.25;
    float a = atan(d.y*uAspect.y, d.x*uAspect.x);
    float streak = step(0.93, fract(sin(floor(a*70.0))*437.5 + uTime*3.1));
    c += streak*smoothstep(0.3, 0.6, length(d*uAspect))*uRush*0.14;
  }
  if(uBloomOn > 0.5) c += texture2D(uBloom, vUv).rgb*0.8;
  c = c*(1.0 + 0.06*c)/(1.0 + 0.1*c*c);             // gentle shoulder for highlights
  c = mix(vec3(dot(c, vec3(0.3,0.59,0.11))), c, 1.1 - uSlow*0.6);
  c = (c - 0.5)*1.05 + 0.5;
  c += vec3(-0.012, 0.0, 0.022)*(1.0 - dot(c, vec3(0.33)));
  c *= 1.0 - 0.42*dot(d,d)*1.6;
  c = mix(c, vec3(0.8,0.05,0.15), uHurt*smoothstep(0.15, 0.6, length(d)));
  c += vec3(0.0,0.25,0.35)*uSlow*smoothstep(0.25, 0.7, length(d));
  gl_FragColor = vec4(c, 1.0);
}`

export function createView(ctx, city) {
  const renderer = createRenderer(ctx, { antialias: false })
  renderer.toneMapping = THREE.NoToneMapping
  renderer.shadowMap.enabled = false
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(68, 1, 0.25, 2600)
  const shared = uniforms()
  const shadow = new THREE.DataTexture(city.shadow.data, SHADOW_SIZE, SHADOW_SIZE, THREE.RedFormat, THREE.UnsignedByteType)
  shadow.magFilter = shadow.minFilter = THREE.LinearFilter; shadow.needsUpdate = true
  shared.uShadow.value = shadow
  const materials = makeMaterials(shared)

  for (const c of city.chunks) scene.add(new THREE.Mesh(geometry(c), materials.city))
  scene.add(new THREE.Mesh(geometry(city.ground), materials.city))
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), materials.sky)
  sky.frustumCulled = false; sky.renderOrder = 1; scene.add(sky)
  const water = new THREE.Mesh(new THREE.PlaneGeometry(3600, 3600).rotateX(-Math.PI / 2), materials.water)
  water.position.y = -1.6; scene.add(water)

  const life = streetLife(scene, materials)
  const rain = makeRain(scene)
  const sky_ = { night: 0, rain: 0, bolt: 0, next: 6 }
  const particles = new Particles(scene)
  const shadows = new Decals(scene, 70, false), rings = new Decals(scene, 60, true)

  // ---- post
  const quad = new THREE.BufferGeometry()
  quad.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
  const postScene = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const postMat = (fs, u) => new THREE.ShaderMaterial({ vertexShader: FULL_VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false })
  const bright = postMat(BRIGHT_FS, { uTex: { value: null }, uStep: { value: new THREE.Vector2() } })
  const blur = postMat(BLUR_FS, { uTex: { value: null }, uStep: { value: new THREE.Vector2() } })
  const final = postMat(FINAL_FS, { uTex: { value: null }, uBloom: { value: null }, uRush: { value: 0 }, uHurt: { value: 0 }, uSlow: { value: 0 }, uBloomOn: { value: 1 }, uTime: shared.uTime, uAspect: { value: new THREE.Vector2(1, 1) } })
  const tri = new THREE.Mesh(quad, final); tri.frustumCulled = false; postScene.add(tri)
  let targets = null, quality = ctx.quality
  const pass = (mat, to) => { tri.material = mat; renderer.setRenderTarget(to); renderer.render(postScene, postCam) }
  const dropTargets = () => { if (targets) targets.forEach(t => t.dispose()); targets = null }

  function resize(view) {
    renderer.setPixelRatio(view.dpr); renderer.setSize(view.w, view.h, false)
    camera.aspect = view.w / view.h; camera.updateProjectionMatrix()
    final.uniforms.uAspect.value.set(view.w / Math.max(view.w, view.h), view.h / Math.max(view.w, view.h))
    const w = Math.max(2, Math.round(view.w * view.dpr)), h = Math.max(2, Math.round(view.h * view.dpr))
    particles.mat.uniforms.uScale.value = h * 0.75
    dropTargets()
    const main = new THREE.WebGLRenderTarget(w, h, { samples: quality.level >= 3 || (quality.level === 2 && view.dpr < 1.6) ? 4 : 0, depthBuffer: true, stencilBuffer: false })
    const bw = Math.max(2, w >> 2), bh = Math.max(2, h >> 2)
    targets = [main, new THREE.WebGLRenderTarget(bw, bh, { depthBuffer: false }), new THREE.WebGLRenderTarget(bw, bh, { depthBuffer: false })]
  }

  function setQuality(q) {
    quality = q
    shared.uDetail.value = q.level
    shared.uFar.value = 640 * q.drawDistance
    particles.scale = q.particles
  }
  setQuality(quality)

  return {
    renderer, scene, camera, shared, materials, particles, shadows, rings, life,
    resize, setQuality,
    get quality() { return quality },
    draw(time, dt, look) {
      shared.uTime.value = time % 3600
      shared.uPower.value = look.power
      // the weather changes over a second or two, never in one frame
      const ease = Math.min(1, dt * 1.2)
      sky_.night += ((look.night || 0) - sky_.night) * (look.snap ? 1 : ease); sky_.rain += ((look.storm || 0) - sky_.rain) * (look.snap ? 1 : ease)
      sky_.bolt = Math.max(0, sky_.bolt - dt * 3.5)
      if (sky_.rain > 0.5 && !look.calm && (sky_.next -= dt) <= 0) { sky_.bolt = 1; sky_.next = 5 + Math.random() * 11; look.thunder?.() }
      shared.uNight.value = sky_.night; shared.uRain.value = sky_.rain; shared.uBolt.value = sky_.bolt * (sky_.bolt > 0.6 || sky_.bolt < 0.4 ? 1 : 0.2)
      rain.update(time, sky_.rain, quality.level >= 2 ? 1 : quality.level === 1 ? 0.45 : 0.2)
      life.update(time, dt, quality, Math.max(sky_.night, sky_.rain, 1 - look.power))
      particles.update(dt)
      const u = final.uniforms
      u.uRush.value = quality.level >= 1 ? look.rush : 0; u.uHurt.value = look.hurt; u.uSlow.value = look.slow
      const [main, a, b] = targets
      renderer.setRenderTarget(main); renderer.render(scene, camera)
      const bloom = quality.bloom
      u.uBloomOn.value = bloom ? 1 : 0
      if (bloom) {
        bright.uniforms.uTex.value = main.texture; bright.uniforms.uStep.value.set(1 / main.width, 1 / main.height); pass(bright, a)
        blur.uniforms.uTex.value = a.texture; blur.uniforms.uStep.value.set(1.4 / a.width, 0); pass(blur, b)
        blur.uniforms.uTex.value = b.texture; blur.uniforms.uStep.value.set(0, 1.4 / a.height); pass(blur, a)
      }
      u.uTex.value = main.texture; u.uBloom.value = a.texture
      pass(final, null)
    },
    destroy() {
      dropTargets(); shadow.dispose()
      scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); if (o.isInstancedMesh) o.dispose() })
      ;[bright, blur, final].forEach(m => m.dispose()); quad.dispose()
      renderer.dispose()
    },
  }
}
