// Particles, bullet tracers, blood and explosions.
import * as THREE from 'three'
import { rng } from './util.js'

const MAX = 700, TRACERS = 60, STAINS = 70

function cloud(scene, additive) {
  const geo = new THREE.BufferGeometry()
  const pos = new Float32Array(MAX * 3), col = new Float32Array(MAX * 4), size = new Float32Array(MAX)
  for (const [n, a, s] of [['position', pos, 3], ['aColor', col, 4], ['aSize', size, 1]]) geo.setAttribute(n, new THREE.BufferAttribute(a, s).setUsage(THREE.DynamicDrawUsage))
  const mat = new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 500 } }, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: 'attribute vec4 aColor; attribute float aSize; varying vec4 vC; uniform float uScale; void main(){ vC = aColor; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = min(220.0, aSize * uScale / -mv.z); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec4 vC; void main(){ vec2 p = gl_PointCoord*2.0-1.0; float a = clamp(1.0 - dot(p,p), 0.0, 1.0); gl_FragColor = vec4(vC.rgb, vC.a * a * a);\n#include <colorspace_fragment>\n}',
  })
  const points = new THREE.Points(geo, mat)
  points.frustumCulled = false
  scene.add(points)
  const list = []
  const c = new THREE.Color()
  return {
    add(x, y, z, o) {
      if (list.length >= MAX) list.shift()
      c.set(o.color)
      list.push({ x, y, z, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, g: o.g || 0, drag: o.drag || 0.5, life: 0, max: o.life || 1, s0: o.size || 0.5, s1: o.grow ?? o.size ?? 0.5, a: o.alpha ?? 1, r: c.r, gr: c.g, b: c.b })
    },
    update(dt) {
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i]
        p.life += dt
        if (p.life >= p.max) { list[i] = list[list.length - 1]; list.pop(); continue }
        const k = Math.max(0, 1 - p.drag * dt)
        p.vx *= k; p.vz *= k; p.vy = p.vy * k - p.g * dt
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt
        if (p.y < 0.05) { p.y = 0.05; p.vy *= -0.3 }
      }
    },
    draw(scale) {
      mat.uniforms.uScale.value = scale
      for (let i = 0; i < list.length; i++) {
        const p = list[i], t = p.life / p.max
        pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z
        col[i * 4] = p.r; col[i * 4 + 1] = p.gr; col[i * 4 + 2] = p.b; col[i * 4 + 3] = p.a * Math.min(1, (1 - t) * 2)
        size[i] = p.s0 + (p.s1 - p.s0) * t
      }
      geo.setDrawRange(0, list.length)
      for (const k of ['position', 'aColor', 'aSize']) geo.attributes[k].needsUpdate = true
    },
  }
}

export function createFx(scene) {
  const glow = cloud(scene, true), soft = cloud(scene, false)
  const r = rng(99), rand = (a, b) => a + r() * (b - a)
  let amount = 1

  const tGeo = new THREE.BufferGeometry()
  const tPos = new Float32Array(TRACERS * 6)
  tGeo.setAttribute('position', new THREE.BufferAttribute(tPos, 3).setUsage(THREE.DynamicDrawUsage))
  const lines = new THREE.LineSegments(tGeo, new THREE.LineBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }))
  lines.frustumCulled = false
  scene.add(lines)
  const tracers = []

  const stains = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x5c0a0c, transparent: true, opacity: 0.82, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), STAINS)
  stains.frustumCulled = false; stains.count = 0
  scene.add(stains)
  const list = [], m = new THREE.Matrix4()

  const light = new THREE.PointLight(0xffa040, 0, 34, 1.6)
  scene.add(light)

  return {
    set amount(v) { amount = v },
    spark(x, y, z, n = 6) { for (let i = 0; i < n * amount; i++) glow.add(x, y, z, { color: 0xffc14d, vx: rand(-6, 6), vy: rand(0, 6), vz: rand(-6, 6), g: 14, life: rand(0.15, 0.4), size: 0.18, grow: 0.05 }) },
    dust(x, z) { soft.add(x, 0.3, z, { color: 0x9a9184, vx: rand(-1, 1), vy: rand(0.2, 0.9), vz: rand(-1, 1), life: 0.7, size: 0.5, grow: 1.6, alpha: 0.35 }) },
    smoke(x, y, z, dark = false) { soft.add(x, y, z, { color: dark ? 0x222024 : 0xb9bcc2, vx: rand(-0.6, 0.6), vy: rand(1, 2.4), vz: rand(-0.6, 0.6), life: rand(1.2, 2.2), size: 0.7, grow: 2.6, alpha: dark ? 0.7 : 0.4 }) },
    fire(x, y, z) { glow.add(x + rand(-0.4, 0.4), y, z + rand(-0.4, 0.4), { color: r() < 0.5 ? 0xff7a1f : 0xffc13a, vy: rand(1, 3), life: rand(0.25, 0.55), size: 1.1, grow: 0.2 }) },
    muzzle(x, y, z) { glow.add(x, y, z, { color: 0xffd27a, life: 0.06, size: 0.9, grow: 0.5 }); light.position.set(x, y + 0.3, z); light.intensity = Math.max(light.intensity, 14) },
    blood(x, y, z, dx, dz) { for (let i = 0; i < 9 * amount; i++) soft.add(x, y, z, { color: 0x8c0d10, vx: dx * rand(0.5, 4) + rand(-1, 1), vy: rand(-0.5, 2.5), vz: dz * rand(0.5, 4) + rand(-1, 1), g: 11, life: rand(0.25, 0.5), size: 0.16, grow: 0.1 }) },
    stain(x, z, s = 0.6) { list.push({ x, z, s: s * 0.3, to: s }); if (list.length > STAINS) list.shift() },
    tracer(ax, ay, az, bx, by, bz) { tracers.push({ ax, ay, az, bx, by, bz, t: 0.055 }); if (tracers.length > TRACERS) tracers.shift() },
    explosion(x, y, z) {
      for (let i = 0; i < 46 * amount; i++) glow.add(x, y + 0.6, z, { color: i % 3 ? 0xff8a24 : 0xffd867, vx: rand(-9, 9), vy: rand(0, 11), vz: rand(-9, 9), drag: 2.4, life: rand(0.3, 0.8), size: rand(1.4, 3), grow: 0.4 })
      for (let i = 0; i < 26 * amount; i++) soft.add(x, y + 0.8, z, { color: 0x1c1a1c, vx: rand(-4, 4), vy: rand(1, 6), vz: rand(-4, 4), drag: 1.4, life: rand(1.4, 3), size: 1.4, grow: 4.5, alpha: 0.75 })
      for (let i = 0; i < 16 * amount; i++) glow.add(x, y + 0.6, z, { color: 0xffb050, vx: rand(-16, 16), vy: rand(4, 15), vz: rand(-16, 16), g: 16, life: rand(0.5, 1.2), size: 0.3, grow: 0.1 })
      light.position.set(x, y + 3, z); light.intensity = 160
    },
    jet(x, z) { for (let i = 0; i < 2; i++) soft.add(x, 0.5, z, { color: 0xd4ecff, vx: rand(-1.2, 1.2), vy: rand(9, 13), vz: rand(-1.2, 1.2), g: 15, drag: 0.2, life: 1.5, size: 0.4, grow: 1.1, alpha: 0.55 }) },
    splash(x, z, color) { for (let i = 0; i < 12 * amount; i++) glow.add(x, 1, z, { color, vx: rand(-3, 3), vy: rand(1, 6), vz: rand(-3, 3), g: 8, life: rand(0.4, 0.9), size: 0.3, grow: 0.05 }) },
    update(dt) {
      glow.update(dt); soft.update(dt)
      for (let i = tracers.length - 1; i >= 0; i--) if ((tracers[i].t -= dt) <= 0) tracers.splice(i, 1)
      for (const s of list) s.s = Math.min(s.to, s.s + dt * 0.25)
      light.intensity *= Math.max(0, 1 - dt * 9)
    },
    draw(scale) {
      glow.draw(scale); soft.draw(scale)
      tracers.forEach((t, i) => tPos.set([t.ax, t.ay, t.az, t.bx, t.by, t.bz], i * 6))
      tGeo.setDrawRange(0, tracers.length * 2)
      tGeo.attributes.position.needsUpdate = true
      list.forEach((s, i) => { m.makeScale(s.s, 1, s.s * 0.85); m.setPosition(s.x, 0.1 + i * 0.0002, s.z); stains.setMatrixAt(i, m) })
      stains.count = list.length
      stains.instanceMatrix.needsUpdate = true
    },
  }
}
