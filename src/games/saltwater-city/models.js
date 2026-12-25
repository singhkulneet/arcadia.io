// Vehicles and people, drawn with instancing: one draw call per part however many there are.
import * as THREE from 'three'
import { paint, boxAt, glowTexture } from './geo.js'
import { VEHICLES, WEAPON_ORDER } from './data.js'

/** Side outline (z forward, y up) pushed out to the car's width. */
function profile(points, width, bevel = 0.07) {
  const s = new THREE.Shape()
  points.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y)))
  const g = new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, bevelOffset: -bevel })
  g.translate(0, 0, -(width - bevel * 2) / 2)
  g.rotateY(-Math.PI / 2)
  g.deleteAttribute('uv')
  return g
}

// lower body, glass house [z,y], roof slab [z0,z1,y]
const SHAPES = {
  bike:   { body: [[-1.0, .55], [.55, .5], [1.0, .75], [.7, 1.02], [.1, .98], [-.35, .84], [-1.05, .9]], glass: [[.62, 1.02], [.86, .86], [.7, 1.22], [.6, 1.22]], roof: [.6, .7, 1.22], axle: .78, bike: true },
  sedan:  { body: [[-2.3, .35], [2.3, .35], [2.3, .75], [2.0, .92], [.9, 1.02], [-1.5, 1.05], [-2.3, .95]], glass: [[-1.55, 1.0], [1.0, 1.0], [.35, 1.55], [-.95, 1.55]], roof: [-.98, .38, 1.55], axle: 1.45 },
  coupe:  { body: [[-2.2, .28], [2.2, .28], [2.2, .52], [1.6, .72], [.7, .85], [-1.3, .98], [-2.2, .92]], glass: [[-1.5, .9], [.8, .82], [-.05, 1.28], [-.8, 1.28]], roof: [-.82, -.03, 1.28], axle: 1.4, spoiler: true },
  muscle: { body: [[-2.45, .38], [2.45, .38], [2.45, .9], [2.2, 1.0], [.6, 1.04], [-1.6, 1.08], [-2.45, 1.0]], glass: [[-1.5, 1.02], [.55, 1.02], [.1, 1.48], [-.9, 1.48]], roof: [-.93, .13, 1.48], axle: 1.55, scoop: true },
  van:    { body: [[-2.6, .42], [2.6, .42], [2.6, 1.0], [2.25, 1.25], [1.6, 1.35], [-2.6, 1.35]], glass: [[-2.55, 1.32], [1.75, 1.32], [1.25, 2.1], [-2.55, 2.1]], roof: [-2.56, 1.28, 2.1], axle: 1.75, solidBack: true },
  pickup: { body: [[-2.55, .45], [2.55, .45], [2.55, 1.05], [2.3, 1.18], [1.1, 1.25], [-2.55, 1.2]], glass: [[-.45, 1.2], [1.15, 1.2], [.7, 1.85], [-.4, 1.85]], roof: [-.43, .73, 1.85], axle: 1.65, bed: true },
  armored:{ body: [[-2.8, .5], [2.8, .5], [2.8, 1.4], [2.3, 1.55], [-2.8, 1.55]], glass: [[1.0, 1.5], [2.25, 1.5], [1.95, 2.05], [1.0, 2.05]], roof: [.98, 1.98, 2.05], axle: 1.9, box: true },
}
SHAPES.taxi = { ...SHAPES.sedan, sign: 0xf4d35e }
SHAPES.police = { ...SHAPES.sedan, bar: true }

function vehicleGeometry(type) {
  const s = SHAPES[type], w = VEHICLES[type].wid, half = VEHICLES[type].len / 2
  if (s.bike) {
    return {
      body: paint([[profile(s.body, 0.34, 0.06), 0xffffff]]), glass: paint([[profile(s.glass, 0.3, 0.02), 0x1b2a3a]]),
      trim: paint([[boxAt(0.3, 0.3, 0.7, 0, 0.45, 0), 0x2a2c31], [boxAt(0.7, 0.05, 0.06, 0, 1.14, 0.55), 0x1a1b1e], [boxAt(0.08, 0.6, 0.08, 0, 0.72, 0.82), 0x9aa0a8], [boxAt(0.1, 0.1, 0.8, 0.2, 0.42, -0.6), 0xb8bcc4], [boxAt(0.3, 0.09, 0.62, 0, 0.9, -0.45), 0x141416]]),
      lights: paint([[boxAt(0.2, 0.16, 0.06, 0, 0.92, 0.99), 0xfff2c8], [boxAt(0.18, 0.1, 0.05, 0, 0.84, -1.06), 0xe0241c]]),
    }
  }
  const painted = [[profile(s.body, w), 0xffffff], [boxAt(w - 0.3, 0.09, s.roof[1] - s.roof[0] + 0.1, 0, s.roof[2] + 0.02, (s.roof[0] + s.roof[1]) / 2), 0xffffff]]
  if (s.solidBack) painted.push([boxAt(w - 0.12, 0.78, 3.08, 0, 1.7, -1.09), 0xffffff])
  if (s.box) painted.push([boxAt(w, 1.15, 3.7, 0, 2.05, -0.9), 0xffffff])
  if (s.scoop) painted.push([boxAt(0.7, 0.16, 0.9, 0, 1.08, 1.35), 0x333333])
  if (s.spoiler) painted.push([boxAt(w - 0.2, 0.06, 0.35, 0, 1.14, -2.05), 0x555555], [boxAt(0.1, 0.2, 0.2, 0.6, 1.02, -2.05), 0x555555], [boxAt(0.1, 0.2, 0.2, -0.6, 1.02, -2.05), 0x555555])
  if (s.bed) for (const x of [-w / 2 + 0.08, w / 2 - 0.08]) painted.push([boxAt(0.14, 0.34, 2.0, x, 1.36, -1.5), 0xffffff])
  const glass = [[profile(s.glass, w - 0.2, 0.05), 0x1b2a3a]]
  // pillars between the side windows, in the body colour
  const [g0, g1, g2, g3] = s.glass, cabin = g1[0] - g0[0]
  if (!s.box) for (const t of cabin > 3 ? [0.36, 0.7] : [0.5]) {
    const zb = g0[0] + cabin * t, lean = (g2[0] - g1[0]) * 0.5 * t
    painted.push([boxAt(w - 0.17, g2[1] - g1[1] + 0.02, 0.1, 0, (g1[1] + g2[1]) / 2, zb + lean * 0.3), 0xffffff])
  }
  const trim = [
    [boxAt(w + 0.06, 0.2, 0.22, 0, 0.45, half - 0.02), 0x23262b], [boxAt(w + 0.06, 0.2, 0.22, 0, 0.45, -half + 0.02), 0x23262b],
    [boxAt(w * 0.5, 0.18, 0.06, 0, 0.68, half + 0.01), 0x111215], [boxAt(w - 0.5, 0.1, half * 1.6, 0, 0.34, 0), 0x131416],
  ]
  for (const x of [-w / 2 - 0.07, w / 2 + 0.07]) trim.push([boxAt(0.16, 0.12, 0.2, x, s.glass[0][1] + 0.12, s.glass[1][0] - 0.15), 0x1c1e22])
  for (const z of [-s.axle, s.axle]) for (const x of [-w / 2 + 0.02, w / 2 - 0.02]) trim.push([new THREE.CylinderGeometry(0.47, 0.47, 0.06, 14, 1, false).rotateZ(Math.PI / 2).translate(x, 0.38, z), 0x0b0b0d])
  // wheel arches, door seams and handles, number plates, exhaust
  for (const z of s.box ? [-s.axle, s.axle] : [-s.axle, s.axle]) for (const side of [-1, 1])
    trim.push([new THREE.TorusGeometry(0.5, 0.055, 5, 12, Math.PI).rotateY(Math.PI / 2).translate(side * (w / 2 + 0.004), 0.38, z), 0x101114])
  for (const side of [-1, 1]) {
    const x = side * (w / 2 + 0.006), top = s.glass[0][1] - 0.02
    for (const z of [g0[0] + cabin * 0.5, g1[0] - 0.05, ...(cabin > 3 || s.box ? [] : [g0[0] + 0.1])]) trim.push([boxAt(0.016, top - 0.5, 0.025, x, (top + 0.5) / 2, z), 0x0d0e10])
    trim.push([boxAt(0.03, 0.035, 0.16, x, top - 0.14, g0[0] + cabin * 0.5 - 0.22), 0x9aa0a8], [boxAt(0.03, 0.035, 0.16, x, top - 0.14, g1[0] - 0.3), 0x9aa0a8])
    trim.push([boxAt(0.02, 0.09, half * 1.25, x, 0.46, 0), 0x17181b])
  }
  trim.push([boxAt(0.52, 0.15, 0.02, 0, 0.6, -half - 0.125), 0xe6e4d8], [boxAt(0.52, 0.15, 0.02, 0, 0.47, half + 0.125), 0xe6e4d8])
  trim.push([new THREE.CylinderGeometry(0.05, 0.05, 0.3, 8).rotateX(Math.PI / 2).translate(-w / 2 + 0.45, 0.3, -half + 0.05), 0x77797e])
  if (s.bar) for (const side of [-1, 1]) trim.push([boxAt(0.018, 0.42, 1.7, side * (w / 2 + 0.008), 0.72, 0.1), 0xe9edf2])
  if (s.sign) trim.push([boxAt(0.7, 0.22, 0.3, 0, s.roof[2] + 0.18, -0.2), s.sign])
  if (s.box) trim.push([boxAt(w + 0.02, 0.1, 3.72, 0, 1.75, -0.9), 0x2f7d5b])
  const lights = []
  for (const x of [-w / 2 + 0.33, w / 2 - 0.33]) lights.push([boxAt(0.36, 0.14, 0.05, x, 0.72, half + 0.005), 0xfff2c8], [boxAt(0.4, 0.13, 0.05, x, 0.82, -half - 0.005), 0xe0241c])
  if (s.bar) lights.push([boxAt(0.5, 0.14, 0.3, -0.36, s.roof[2] + 0.14, -0.25), 0xff2b2b], [boxAt(0.5, 0.14, 0.3, 0.36, s.roof[2] + 0.14, -0.25), 0x2b55ff])
  return { body: paint(painted), glass: paint(glass), trim: paint(trim), lights: paint(lights) }
}

const MAX_PER_TYPE = 22, MAX_PEOPLE = 56
const m = new THREE.Matrix4(), m2 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), color = new THREE.Color()

function instanced(scene, geometry, material, count, cast = true) {
  const mesh = new THREE.InstancedMesh(geometry, material, count)
  mesh.frustumCulled = false
  mesh.castShadow = cast; mesh.receiveShadow = false
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  mesh.count = 0
  for (let i = 0; i < count; i++) mesh.setColorAt(i, color.set(0xffffff))
  scene.add(mesh)
  return mesh
}

/** A simple sky and ground to reflect in paintwork and glass. */
function environment(renderer) {
  const scene = new THREE.Scene()
  const geo = new THREE.SphereGeometry(10, 24, 16)
  const col = []
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 10
    if (y > 0) color.set(0xcfe6ff).lerp(new THREE.Color(0x2b5fb0), Math.min(1, y * 1.6))
    else color.set(0x6b6258).lerp(new THREE.Color(0x222020), Math.min(1, -y * 3))
    if (y > 0.55 && Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 6) > 0.6) color.multiplyScalar(1.8)
    col.push(color.r, color.g, color.b)
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })
  scene.add(new THREE.Mesh(geo, mat))
  const pm = new THREE.PMREMGenerator(renderer)
  const tex = pm.fromScene(scene).texture
  pm.dispose(); geo.dispose(); mat.dispose()
  return tex
}

export function createModels(scene, renderer) {
  const env = environment(renderer)
  const paintMat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.45, roughness: 0.32, envMap: env })
  const glassMat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.85, roughness: 0.08, envMap: env })
  const trimMat = new THREE.MeshLambertMaterial({ vertexColors: true })
  const lightMat = new THREE.MeshBasicMaterial({ vertexColors: true })

  const cars = {}
  for (const type of Object.keys(VEHICLES)) {
    const g = vehicleGeometry(type)
    cars[type] = {
      body: instanced(scene, g.body, paintMat, MAX_PER_TYPE), glass: instanced(scene, g.glass, glassMat, MAX_PER_TYPE, false),
      trim: instanced(scene, g.trim, trimMat, MAX_PER_TYPE, false), lights: instanced(scene, g.lights, lightMat, MAX_PER_TYPE, false),
    }
  }
  const wheel = paint([
    [new THREE.CylinderGeometry(0.39, 0.39, 0.3, 16).rotateZ(Math.PI / 2), 0x141416],
    [new THREE.CylinderGeometry(0.23, 0.23, 0.32, 10).rotateZ(Math.PI / 2), 0xa9adb4],
    [boxAt(0.34, 0.07, 0.4, 0, 0, 0), 0x55585e], [boxAt(0.34, 0.4, 0.07, 0, 0, 0), 0x55585e],
  ])
  const wheels = instanced(scene, wheel, trimMat, MAX_PER_TYPE * 6)

  const headGlow = new THREE.BufferGeometry()
  const glowPos = new Float32Array(600), glowCol = new Float32Array(600)
  headGlow.setAttribute('position', new THREE.BufferAttribute(glowPos, 3).setUsage(THREE.DynamicDrawUsage))
  headGlow.setAttribute('color', new THREE.BufferAttribute(glowCol, 3).setUsage(THREE.DynamicDrawUsage))
  const glows = new THREE.Points(headGlow, new THREE.PointsMaterial({ map: glowTexture(), size: 1.7, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))
  glows.frustumCulled = false
  scene.add(glows)

  // ---- people: parts hang from their joints ----
  const skinMat = new THREE.MeshLambertMaterial({ vertexColors: true })
  const cap = (r, len, y) => new THREE.CapsuleGeometry(r, len, 4, 10).translate(0, y, 0)
  const ball = (r, sx, sy, sz, x, y, z, w = 10, h = 8) => new THREE.SphereGeometry(r, w, h).scale(sx, sy, sz).translate(x, y, z)
  const white = g => paint([[g, 0xffffff]])
  const part = (geo, n = 1) => instanced(scene, geo, skinMat, MAX_PEOPLE * n)
  const parts = {
    torso: part(paint([[cap(0.2, 0.24, 0.3).scale(1.15, 1, 0.72), 0xffffff], [new THREE.SphereGeometry(0.11, 8, 6).translate(0.2, 0.49, 0), 0xffffff], [new THREE.SphereGeometry(0.11, 8, 6).translate(-0.2, 0.49, 0), 0xffffff],
      [new THREE.CylinderGeometry(0.06, 0.07, 0.12, 10).translate(0, 0.6, 0), 0xc9b0a0], [new THREE.TorusGeometry(0.085, 0.028, 5, 12).rotateX(Math.PI / 2).translate(0, 0.555, 0), 0xdadada],
      [new THREE.CylinderGeometry(0.215, 0.215, 0.06, 12).scale(1, 1, 0.68).translate(0, 0.05, 0), 0x3a3a3a], [boxAt(0.05, 0.05, 0.02, 0, 0.05, 0.146), 0xb8b8b8]])),
    hips: part(white(boxAt(0.36, 0.2, 0.24, 0, 0, 0))),
    head: part(paint([[ball(0.14, 0.93, 1.1, 1, 0, 0, 0, 16, 12), 0xffffff], [ball(0.105, 0.95, 0.8, 0.95, 0, -0.072, 0.022), 0xffffff],
      [new THREE.ConeGeometry(0.024, 0.07, 5).rotateX(-0.5).translate(0, -0.012, 0.137), 0xdcdcdc], [ball(0.036, 0.45, 1, 0.7, 0.13, -0.005, 0, 6, 5), 0xe2e2e2], [ball(0.036, 0.45, 1, 0.7, -0.13, -0.005, 0, 6, 5), 0xe2e2e2]])),
    // eyes keep their own colours whatever the skin
    face: part(paint([[ball(0.027, 1, 0.68, 0.4, 0.05, 0.03, 0.123, 8, 6), 0xf6f4ee], [ball(0.027, 1, 0.68, 0.4, -0.05, 0.03, 0.123, 8, 6), 0xf6f4ee],
      [ball(0.0135, 1, 1, 0.45, 0.05, 0.029, 0.132, 6, 5), 0x24160e], [ball(0.0135, 1, 1, 0.45, -0.05, 0.029, 0.132, 6, 5), 0x24160e]])),
    mouth: part(paint([[boxAt(0.062, 0.012, 0.012, 0, 0, 0), 0x6e2622]])),
    brow: part(white(boxAt(0.052, 0.013, 0.018, 0.05, 0.064, 0.127))),
    brow2: part(white(boxAt(0.052, 0.013, 0.018, -0.05, 0.064, 0.127))),
    hair: part(white(new THREE.SphereGeometry(0.152, 14, 6, 0, Math.PI * 2, 0, Math.PI * 0.52).scale(0.95, 1.08, 1.02).rotateX(-0.3))),
    uarm: part(white(cap(0.075, 0.2, -0.15)), 2),
    farm: part(white(cap(0.058, 0.2, -0.13)), 2),
    hand: part(paint([[ball(0.06, 0.8, 1.15, 1, 0, -0.01, 0), 0xffffff], [ball(0.025, 1, 1.4, 1, 0, -0.01, 0.055, 6, 5), 0xffffff]]), 2),
    thigh: part(white(cap(0.095, 0.3, -0.21)), 2),
    shin: part(white(cap(0.075, 0.3, -0.2)), 2),
    shoe: part(paint([[ball(0.075, 1, 0.75, 1.9, 0, -0.43, 0.055), 0x222226], [boxAt(0.14, 0.035, 0.29, 0, -0.475, 0.05), 0xd8d4c8]]), 2),
    long: part(white(cap(0.11, 0.2, -0.13).scale(1.15, 1, 0.55).translate(0, 0, -0.08))),
    puff: part(white(new THREE.SphereGeometry(0.19, 10, 8).translate(0, 0.07, -0.04))),
    bag: part(white(boxAt(0.28, 0.34, 0.14, 0, 0.3, -0.21))),
    skirt: part(white(new THREE.CylinderGeometry(0.19, 0.27, 0.3, 10, 1, true).translate(0, -0.1, 0))),
  }
  // Guns point along the forearm (down the -y axis of the hand).
  const G = 0x26282c
  const gunGeo = {
    bat: paint([[new THREE.CylinderGeometry(0.055, 0.032, 0.82, 8).rotateX(Math.PI / 2).translate(0, 0, 0.34), 0x9a6a3a]]),
    pistol: paint([[boxAt(0.05, 0.22, 0.09, 0, -0.1, 0.02), G], [boxAt(0.045, 0.06, 0.14, 0, 0, -0.02), G]]),
    smg: paint([[boxAt(0.07, 0.36, 0.11, 0, -0.14, 0.02), G], [boxAt(0.05, 0.07, 0.2, 0, -0.14, -0.08), G]]),
    shotgun: paint([[boxAt(0.06, 0.75, 0.07, 0, -0.3, 0.02), G], [boxAt(0.08, 0.2, 0.09, 0, -0.34, 0), 0x6b442a]]),
    rifle: paint([[boxAt(0.065, 0.8, 0.1, 0, -0.28, 0.02), 0x2f3a30], [boxAt(0.05, 0.07, 0.22, 0, -0.22, -0.09), G], [boxAt(0.07, 0.2, 0.12, 0, 0.14, 0), G]]),
    rocket: paint([[new THREE.CylinderGeometry(0.09, 0.09, 1.1, 10).translate(0, -0.2, 0.06), 0x4c5a3a], [new THREE.ConeGeometry(0.12, 0.2, 10).rotateX(Math.PI).translate(0, -0.84, 0.06), 0xb8452f]]),
  }
  const guns = {}
  for (const id of WEAPON_ORDER) if (gunGeo[id]) guns[id] = instanced(scene, gunGeo[id], skinMat, 24, false)

  // soft dark patches that sit things on the ground, and the light cars throw ahead of them at night
  const blobTex = glowTexture()
  const flat = () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const shade = instanced(scene, flat(), new THREE.MeshBasicMaterial({ map: blobTex, color: 0x000000, transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, fog: false }), 150, false)
  const beams = instanced(scene, flat(), new THREE.MeshBasicMaterial({ map: blobTex, color: 0xffe2a8, transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2 }), 26, false)
  shade.renderOrder = 1; beams.renderOrder = 2
  const ground = (mesh, x, z, h, w, l, y) => { m2.compose(v.set(x, y, z), q.setFromEuler(e.set(0, h, 0)), ONE); m2.scale(v.set(w, 1, l)); push(mesh, m2) }

  const counts = new Map()
  const push = (mesh, matrix, hex) => {
    const i = counts.get(mesh) || 0
    if (i >= mesh.instanceMatrix.count) return
    mesh.setMatrixAt(i, matrix)
    if (hex !== undefined) mesh.setColorAt(i, color.set(hex))
    counts.set(mesh, i + 1)
  }
  let nGlow = 0
  const glow = (x, y, z, r, g, b) => {
    if (nGlow >= 200) return
    glowPos.set([x, y, z], nGlow * 3); glowCol.set([r, g, b], nGlow * 3); nGlow++
  }

  const all = []
  for (const c of Object.values(cars)) all.push(c.body, c.glass, c.trim, c.lights)
  all.push(wheels, shade, beams, ...Object.values(parts), ...Object.values(guns))

  // Joint chain scratch matrices.
  const root = new THREE.Matrix4(), hips = new THREE.Matrix4(), torso = new THREE.Matrix4(), joint = new THREE.Matrix4(), low = new THREE.Matrix4()
  const local = (out, parent, x, y, z, rx = 0, rz = 0) => out.multiplyMatrices(parent, m2.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, 0, rz)), ONE))

  return {
    begin() { counts.clear(); nGlow = 0 },

    car(c, x, z, h, night, time) {
      const set = cars[c.type], spec = VEHICLES[c.type], s = SHAPES[c.type]
      m.compose(v.set(x, c.y || 0, z), q.setFromEuler(e.set(c.pitch || 0, h, c.roll || 0, 'YXZ')), ONE)
      ground(shade, x, z, h, spec.wid * 1.55, spec.len * 1.45, 0.045)
      const tint = c.dead ? 0x17140f : c.color
      push(set.body, m, tint); push(set.glass, m, c.dead ? 0x222222 : 0xffffff); push(set.trim, m, 0xffffff)
      push(set.lights, m, c.dead ? 0x222222 : 0xffffff)
      for (const az of s.box ? [-s.axle, -s.axle + 0.9, s.axle] : [-s.axle, s.axle]) for (const side of s.bike ? [0] : [-1, 1]) {
        local(joint, m, side * (spec.wid / 2 - 0.1), 0.39, az)
        joint.multiply(m2.makeRotationY(az > 0 ? -c.steer * 0.45 : 0)).multiply(low.makeRotationX(c.spin || 0))
        push(wheels, joint)
      }
      if (c.dead || (c.mode === 'parked' && !c.siren)) return
      const fx = Math.sin(h), fz = Math.cos(h), rx = -fz, rz = fx, half = spec.len / 2
      if (night > 0.25 && c.driver && c.mode !== 'parked') ground(beams, x + fx * (half + 5.5), z + fz * (half + 5.5), h, s.bike ? 4 : 6.5, 13, 0.06)
      for (const side of s.bike ? [0] : [-1, 1]) {
        const ox = rx * side * (spec.wid / 2 - 0.35), oz = rz * side * (spec.wid / 2 - 0.35)
        if (night > 0.1) glow(x + ox + fx * (half + 0.1), 0.72, z + oz + fz * (half + 0.1), night, night * 0.9, night * 0.65)
        const tail = c.braking ? 1 : night * 0.55
        if (tail > 0.1) glow(x + ox - fx * (half + 0.1), 0.82, z + oz - fz * (half + 0.1), tail, 0.05, 0.03)
      }
      if (c.siren) {
        const on = Math.floor(time * 6) % 2
        glow(x + rx * (on ? 0.4 : -0.4), 1.85, z + rz * (on ? 0.4 : -0.4), on ? 0.1 : 1, 0.15, on ? 1 : 0.1)
      }
    },

    person(p, x, z, h) {
      const fall = p.fall || 0
      if (!p.seated) ground(shade, x, z, h, 0.95 + fall * 0.5, 0.95 + fall * 1.3, 0.04)
      root.compose(v.set(x, (p.y || 0) + fall * 0.16, z), q.setFromEuler(e.set(-fall * Math.PI / 2, h, 0, 'YXZ')), ONE)
      if (p.scale) root.scale(v.set(p.scale, p.scale, p.scale))
      if (p.rolling) { // a tumble around the middle of the body
        root.multiply(m2.makeTranslation(0, 0.8, 0)).multiply(m2.makeRotationX(p.rolling * Math.PI * 2)).multiply(m2.makeTranslation(0, -0.8, 0))
      }
      const gait = p.gait || 0, amp = Math.min(1, p.moving || 0)
      const swing = Math.sin(gait) * amp, run = Math.max(0, (p.moving || 0) - 1)
      const seated = p.seated ? 1 : 0
      local(hips, root, 0, 0.93 + Math.abs(Math.cos(gait)) * 0.05 * amp - 0.025 * amp - seated * 0.45, 0)
      local(torso, hips, 0, 0.02, 0, 0.06 * amp + run * 0.28 + (p.hurt || 0) * -0.3, Math.sin(gait) * 0.04 * amp)
      push(parts.hips, hips, p.pants)
      if (p.female) { low.copy(torso).scale(v.set(0.86, 0.97, 0.9)); push(parts.torso, low, p.shirt); if (p.style === 3) push(parts.skirt, hips, p.pants) }
      else push(parts.torso, torso, p.shirt)
      if (p.kind === 'ped' && p.style === 2) push(parts.bag, torso, p.hair)
      local(joint, torso, 0, 0.71, 0.01)
      push(parts.head, joint, p.skin)
      push(parts.face, joint); push(parts.brow, joint, p.hair); push(parts.brow2, joint, p.hair)
      const open = p.talk ? 1 + Math.abs(Math.sin(p.talk * 9)) * 3.2 : 1
      low.copy(joint).multiply(m2.makeTranslation(0, -0.07, 0.126)).scale(v.set(p.talk ? 0.8 : 1, open, 1))
      push(parts.mouth, low)
      local(low, joint, 0, 0.012, -0.006)
      if (!(p.style === 3 && !p.female && !p.cap)) push(parts.hair, low, p.cap || p.hair)
      if (p.female && (p.style === 1 || p.style === 0)) push(parts.long, joint, p.hair)
      else if (p.style === 2 && !p.cap) push(parts.puff, joint, p.hair)
      const gun = p.weapon && p.weapon !== 'fist' ? p.weapon : null
      const aim = p.aim || 0, punch = p.punch || 0
      for (const side of [-1, 1]) {
        const right = side < 0
        let rx = side * swing * (0.6 + run * 0.5), rz = side * 0.09, bend = -0.25 - run * 0.9
        const twoHands = gun === 'rifle' || gun === 'shotgun' || gun === 'rocket' || gun === 'smg'
        if (aim && gun && gun !== 'bat' && (right || twoHands)) {
          rx = rx * (1 - aim) - 1.5 * aim; bend = bend * (1 - aim) - 0.05
          rz = right ? 0 : -0.55 * aim
        }
        if (punch > 0 && right) {
          if (gun === 'bat') { rx = -2.6 + (1 - punch) * 2.2; bend = -0.3 } else { rx = -1.55 * Math.sin(punch * Math.PI); bend = -1.9 + 1.9 * Math.sin(punch * Math.PI) }
        }
        if (p.talk && right) { rx = -0.45 - Math.sin(p.talk * 5) * 0.2; bend = -1.2 - Math.sin(p.talk * 7.3) * 0.35 }
        if (p.surrender) { rx = -2.9; bend = -0.2 }
        if (seated) { rx = -1.0; bend = -0.5 }
        local(joint, torso, side * 0.29, 0.5, 0, rx, rz)
        push(parts.uarm, joint, p.shirt)
        local(low, joint, 0, -0.3, 0, bend)
        push(parts.farm, low, p.skin)
        local(joint, low, 0, -0.29, 0)
        push(parts.hand, joint, p.skin)
        if (right && gun && guns[gun]) push(guns[gun], joint)
      }
      for (const side of [-1, 1]) {
        let rx = -side * swing * (0.62 + run * 0.42), bend = amp * Math.max(0, Math.sin(gait + side * 1.57)) * (0.8 + run * 0.7)
        if (seated) { rx = -1.5; bend = 1.5 }
        local(joint, hips, side * 0.11, -0.04, 0, rx)
        push(parts.thigh, joint, p.pants)
        local(low, joint, 0, -0.43, 0, bend)
        push(parts.shin, low, p.pants)
        push(parts.shoe, low)
      }
    },

    end() {
      for (const mesh of all) {
        mesh.count = counts.get(mesh) || 0
        mesh.instanceMatrix.needsUpdate = true
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
        mesh.visible = mesh.count > 0
      }
      headGlow.setDrawRange(0, nGlow)
      headGlow.attributes.position.needsUpdate = headGlow.attributes.color.needsUpdate = true
    },
    env,
  }
}
