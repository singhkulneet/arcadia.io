// What makes the city feel lived in: gulls and pigeons, dogs, boats off the beach, and rain.
import * as THREE from 'three'
import { paint, boxAt } from './geo.js'
import { WEST, EAST, SHORE, roadX, roadZ, ROAD, WALK, NX, NZ, BLOCK } from './map.js'
import { clamp, dist, wrap, rng } from './util.js'

const GULLS = 22, PIGEONS = 36, DOGS = 6, BOATS = 6, DROPS = 900
const o = new THREE.Object3D(), color = new THREE.Color()

export function createLife(scene) {
  const r = rng(808), rand = (a, b) => a + r() * (b - a)
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })
  const make = (geometry, count) => {
    const m = new THREE.InstancedMesh(geometry, mat, count)
    m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    scene.add(m)
    return m
  }
  const wing = side => new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.16, side * 0.75, 0.04, -0.06, 0, 0, -0.16], 3))
  const tri = g => { g.computeVertexNormals(); return g }
  const bodies = make(paint([[boxAt(0.14, 0.12, 0.42, 0, 0, 0), 0xffffff], [boxAt(0.1, 0.1, 0.12, 0, 0.07, 0.24), 0xffffff], [boxAt(0.04, 0.03, 0.1, 0, 0.06, 0.33), 0xf2a23a]]), GULLS + PIGEONS)
  const wingsL = make(paint([[tri(wing(1)), 0xffffff]]), GULLS + PIGEONS), wingsR = make(paint([[tri(wing(-1)), 0xffffff]]), GULLS + PIGEONS)
  for (const m of [bodies, wingsL, wingsR]) for (let i = 0; i < GULLS + PIGEONS; i++) m.setColorAt(i, color.set(i < GULLS ? 0xf4f6f8 : 0x6d7079))

  const gulls = [...Array(GULLS)].map((_, i) => ({ r: rand(8, 34), a: rand(0, 6.28), w: rand(0.25, 0.6) * (i % 2 ? 1 : -1), y: rand(12, 26), p: rand(0, 6.28), k: i % 3 }))
  const pigeons = [...Array(PIGEONS)].map(() => ({ x: 0, y: 0, z: 0, h: rand(0, 6.28), vx: 0, vy: 0, vz: 0, flying: 0, p: rand(0, 6.28), placed: false }))

  const dogBody = make(paint([[boxAt(0.24, 0.24, 0.56, 0, 0.42, 0), 0xffffff], [boxAt(0.2, 0.2, 0.24, 0, 0.6, 0.34), 0xffffff], [boxAt(0.11, 0.09, 0.14, 0, 0.55, 0.51), 0xc9b8a0], [boxAt(0.06, 0.13, 0.05, 0.08, 0.74, 0.3), 0x8a7a66], [boxAt(0.06, 0.13, 0.05, -0.08, 0.74, 0.3), 0x8a7a66], [boxAt(0.05, 0.05, 0.24, 0, 0.56, -0.36), 0xffffff]]), DOGS)
  const dogLeg = make(paint([[boxAt(0.07, 0.3, 0.07, 0, -0.15, 0), 0xffffff]]), DOGS * 4)
  const dogs = [...Array(DOGS)].map(() => ({ x: 1e9, z: 1e9, h: 0, t: 0, gait: 0, speed: 0, color: [0x8a5a32, 0x2b2622, 0xd9c8a4, 0x9a9a9e][Math.floor(rand(0, 4))] }))

  const hull = new THREE.Shape()
  ;[[-4, -1.5], [2.5, -1.5], [5, 0], [2.5, 1.5], [-4, 1.5]].forEach(([x, y], i) => (i ? hull.lineTo(x, y) : hull.moveTo(x, y)))
  const hullGeo = new THREE.ExtrudeGeometry(hull, { depth: 0.9, bevelEnabled: false }).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2)
  hullGeo.deleteAttribute('uv')
  const boats = make(paint([[hullGeo, 0xffffff], [boxAt(1.8, 0.9, 2.6, 0, 1.3, -0.8), 0xdfe6ee], [boxAt(0.1, 6, 0.1, 0, 3.8, 0.8), 0x8a6a48], [tri(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 6.6, 0.8, 0, 2, 0.8, 0, 2, 4.2], 3))), 0xf6f2e6]]), BOATS)
  for (let i = 0; i < BOATS; i++) boats.setColorAt(i, color.set([0xf4f6f8, 0xd8483c, 0x2f6fb0, 0xf2c037][i % 4]))
  const fleet = [...Array(BOATS)].map((_, i) => ({ x: WEST + ((EAST - WEST) * (i + 0.5)) / BOATS, z: SHORE + rand(30, 130), h: (i % 2 ? 1 : -1) * Math.PI / 2, v: rand(1, 3.5) }))

  // Rain: short streaks that wrap around the camera, moved entirely in the shader.
  const drops = new Float32Array(DROPS * 6)
  for (let i = 0; i < DROPS; i++) { const x = rand(0, 44), y = rand(0, 26), z = rand(0, 44); drops.set([x, y, z, x + 0.06, y - 0.85, z], i * 6) }
  const rainGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(drops, 3))
  const rainU = { uTime: { value: 0 }, uAt: { value: new THREE.Vector3() }, uAlpha: { value: 0 } }
  const rain = new THREE.LineSegments(rainGeo, new THREE.ShaderMaterial({
    uniforms: rainU, transparent: true, depthWrite: false,
    vertexShader: `uniform float uTime; uniform vec3 uAt;
void main(){ vec3 box = vec3(44.0, 26.0, 44.0); vec3 p = position;
  p.y -= uTime * 24.0;
  p = mod(p - uAt + box*0.5, box) - box*0.5 + uAt;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: 'uniform float uAlpha; void main(){ gl_FragColor = vec4(0.75, 0.83, 0.95, uAlpha); }',
  }))
  rain.frustumCulled = false; rain.visible = false
  scene.add(rain)

  const bird = (i, x, y, z, h, flap, scale) => {
    o.position.set(x, y, z); o.rotation.set(0, h, 0); o.scale.setScalar(scale); o.updateMatrix(); bodies.setMatrixAt(i, o.matrix)
    o.rotation.set(0, h, flap, 'YXZ'); o.updateMatrix(); wingsL.setMatrixAt(i, o.matrix)
    o.rotation.set(0, h, -flap, 'YXZ'); o.updateMatrix(); wingsR.setMatrixAt(i, o.matrix)
  }
  const sidewalk = (x, z) => {
    const i = clamp(Math.round(x / BLOCK + NX / 2), 0, NX - 1), j = clamp(Math.round(z / BLOCK + NZ / 2), 0, NZ - 1)
    return { x: roadX(i) + ROAD + WALK * 0.5, z: roadZ(j) + ROAD + WALK * 0.5 }
  }

  return {
    /** me: the point the player is at; scare: how far birds notice; amount: quality 0.3..1 */
    update(dt, time, me, scare, night, amount, W) {
      // gulls wheel over the beach and follow you a little inland
      const n = Math.round(GULLS * amount)
      for (let i = 0; i < GULLS; i++) {
        const g = gulls[i]
        g.a += g.w * dt
        const cx = me.x + (g.k - 1) * 40, cz = Math.max(me.z + (g.k - 1) * 25, roadZ(NZ - 1))
        const x = cx + Math.cos(g.a) * g.r, z = cz + Math.sin(g.a) * g.r
        const near = me.z > roadZ(NZ - 3) && night < 0.6
        bird(i, x, i < n && near ? g.y + Math.sin(time + g.p) : -50, z, Math.atan2(-Math.sin(g.a) * g.w, Math.cos(g.a) * g.w), Math.sin(time * 4 + g.p) * 0.4, 1.3)
      }
      // pigeons peck about in little flocks and burst into the air when anything comes close
      for (let i = 0; i < PIGEONS; i++) {
        const p = pigeons[i], flock = i % 4
        if (!p.placed || dist(p.x, p.z, me.x, me.z) > 130) {
          const at = sidewalk(me.x + ((flock % 2) * 2 - 1) * (30 + flock * 9), me.z + (flock > 1 ? 45 : -45))
          Object.assign(p, { x: at.x + rand(1, 7), z: at.z + rand(-0.8, 0.8), y: 0.1, flying: 0, vx: 0, vz: 0, vy: 0, placed: true })
        }
        if (!p.flying && dist(p.x, p.z, me.x, me.z) < scare) {
          p.flying = rand(3, 6)
          const a = Math.atan2(p.x - me.x, p.z - me.z) + rand(-0.7, 0.7)
          p.vx = Math.sin(a) * rand(4, 7); p.vz = Math.cos(a) * rand(4, 7); p.vy = rand(3, 5); p.h = a
        }
        if (p.flying) {
          p.flying -= dt; p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt; p.vy -= dt * 0.7
          if (p.flying <= 0) p.placed = false
        } else if (Math.random() < dt) p.h += rand(-1.5, 1.5)
        const peck = p.flying ? 0 : Math.max(0, Math.sin(time * 5 + p.p)) * 0.05
        bird(GULLS + i, p.x, i < PIGEONS * amount ? p.y - peck : -50, p.z, p.h, p.flying ? Math.sin(time * 22 + p.p) * 0.9 : -1.35, 0.72)
      }
      for (const m of [bodies, wingsL, wingsR]) { m.count = GULLS + PIGEONS; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true }

      // dogs trot the pavements, and bolt from trouble
      for (let i = 0; i < DOGS; i++) {
        const d = dogs[i]
        if (dist(d.x, d.z, me.x, me.z) > 120) {
          const at = sidewalk(me.x + rand(-80, 80), me.z + rand(-80, 80))
          d.x = at.x + rand(4, 40); d.z = at.z; d.h = r() < 0.5 ? Math.PI / 2 : -Math.PI / 2; d.t = rand(1, 5); d.speed = 1.4
        }
        d.t -= dt
        const danger = W.wanted > 0 || W.people.some(p => p.fear > 0 && dist(p.x, p.z, d.x, d.z) < 14)
        if (d.t <= 0) { d.t = rand(1.5, 5); d.speed = r() < 0.3 ? 0 : 1.4; if (r() < 0.4) d.h = wrap(d.h + Math.PI) }
        const v = danger ? 5 : d.speed
        d.x += Math.sin(d.h) * v * dt; d.z += Math.cos(d.h) * v * dt
        if (W.map.collide(d, 0.4)) d.h = wrap(d.h + Math.PI)
        d.gait += v * dt * 6
        o.position.set(d.x, 0, d.z); o.rotation.set(0, d.h, 0); o.scale.setScalar(1); o.updateMatrix()
        dogBody.setMatrixAt(i, o.matrix); dogBody.setColorAt(i, color.set(d.color))
        const fx = Math.sin(d.h), fz = Math.cos(d.h)
        for (let k = 0; k < 4; k++) {
          const front = k < 2 ? 0.2 : -0.2, side = k % 2 ? 0.09 : -0.09
          o.position.set(d.x + fx * front - fz * side, 0.31, d.z + fz * front + fx * side)
          o.rotation.set(v ? Math.sin(d.gait + (k === 1 || k === 2 ? Math.PI : 0)) * 0.6 : 0, d.h, 0, 'YXZ'); o.updateMatrix()
          dogLeg.setMatrixAt(i * 4 + k, o.matrix); dogLeg.setColorAt(i * 4 + k, color.set(d.color))
        }
      }
      dogBody.count = DOGS; dogLeg.count = DOGS * 4
      for (const m of [dogBody, dogLeg]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true }

      for (let i = 0; i < BOATS; i++) {
        const b = fleet[i]
        b.x += Math.sin(b.h) * b.v * dt
        if (b.x > EAST + 60) b.x = WEST - 60
        if (b.x < WEST - 60) b.x = EAST + 60
        o.position.set(b.x, -0.55 + Math.sin(time * 1.3 + i) * 0.12, b.z); o.rotation.set(Math.sin(time * 0.9 + i) * 0.03, b.h, Math.sin(time * 1.1 + i * 2) * 0.05, 'YXZ'); o.updateMatrix()
        boats.setMatrixAt(i, o.matrix)
      }
      boats.count = BOATS; boats.instanceMatrix.needsUpdate = true
    },
    rain(wet, time, camera) {
      rain.visible = wet > 0.02
      rainU.uTime.value = time % 500; rainU.uAlpha.value = wet * 0.4
      rainU.uAt.value.copy(camera.position)
    },
  }
}
