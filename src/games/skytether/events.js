// Two emergencies that need a courier more than the police: somebody falling, and a van that will not stop.
import * as THREE from 'three'
import { Rig, pose } from './rig.js'
import { carGeometry } from './render.js'
import { HALF, PITCH } from './city.js'
import { clamp, wrap } from './util.js'

export function createEvents(api) {
  const { city, view, difficulty, crowd } = api
  const falls = []                                   // people in the air
  const civRig = new Rig()
  const van = new THREE.InstancedMesh(carGeometry(), view.materials.body(), 1)
  const tint = new THREE.Color().setRGB(0.5, 0.12, 0.16, THREE.LinearSRGBColorSpace)
  van.setColorAt(0, tint); van.frustumCulled = false; van.visible = false; view.scene.add(van)
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), sc = new THREE.Vector3(1.35, 1.7, 1.35)
  let chase = null

  // ---- falling people
  function fall(x, z, height) {
    falls.length = 0
    falls.push({ x, y: height, z, top: height, state: 'falling', t: 0, done: false })
    return falls[0]
  }
  /** Where to drop someone near a point: off the edge of the tallest roof around. */
  function fallSite(x, z) {
    const roof = city.roofs.filter(r => !r.spire && Math.hypot(r.x - x, r.z - z) < 110).sort((a, b) => b.y - a.y)[0] || city.roofNear(x, z)
    return { x: roof.x1 + 5, z: roof.z, y: clamp(roof.y + 6, 55, 130), roof }
  }
  /** Returns 'caught', 'saved', 'missed' or null. */
  function stepFall(h, dt) {
    const f = falls[0]
    if (!f) return null
    f.t += dt
    const floor = city.floorAt(f.x, f.z, f.y)
    if (f.state === 'falling') {
      const speed = Math.min(difficulty.mix([7, 10, 14]), 3 + f.t * 7)
      f.y -= speed * dt
      if (Math.hypot(h.x - f.x, h.y + 0.8 - f.y, h.z - f.z) < difficulty.mix([5.5, 4, 3])) { f.state = 'carried'; return 'caught' }
      if (f.y <= floor + 1) { f.y = f.top; f.t = 0; return 'missed' }
    } else if (f.state === 'carried') {
      f.x = h.x - Math.sin(h.yaw) * 0.1; f.y = h.y + 0.25; f.z = h.z - Math.cos(h.yaw) * 0.1
      if (h.mode === 'ground' || h.mode === 'perch') { f.state = 'safe'; f.x = h.x + Math.cos(h.yaw) * 1.2; f.z = h.z - Math.sin(h.yaw) * 1.2; f.y = h.y; f.t = 0; return 'saved' }
    } else if (f.t > 6) falls.length = 0
    return null
  }

  // ---- the runaway van: it follows a loop of streets until someone lands on it and opens the engine up
  function startVan(x, z) {
    const snap = n => -HALF + PITCH * clamp(Math.round((n + HALF) / PITCH), 2, 7)
    const cx = snap(x), cz = snap(z), w = PITCH * 2
    const loop = [[cx - w, cz - w], [cx + w, cz - w], [cx + w, cz + w], [cx - w, cz + w]]
    chase = { loop, leg: 0, at: 0, x: loop[0][0], y: 0, z: loop[0][1], yaw: Math.PI / 2, hits: 0, need: Math.round(difficulty.mix([3, 4, 5])), riding: false, stopped: false, t: 0, hop: 0, cool: 0 }
    return chase
  }
  function stepVan(h, dt) {
    const c = chase
    if (!c) return null
    c.t += dt; c.hop -= dt; c.cool -= dt
    let speed = difficulty.mix([13, 17, 21]) * (c.riding ? 0.85 : 1)
    const d = Math.hypot(h.x - c.x, h.z - c.z)
    if (!c.riding && d > 70) speed *= 0.55                // never so far gone that it is hopeless
    if (c.stopped) speed = 0
    const a = c.loop[c.leg], b = c.loop[(c.leg + 1) % 4], len = Math.hypot(b[0] - a[0], b[1] - a[1])
    c.at += speed * dt
    if (c.at >= len) { c.at -= len; c.leg = (c.leg + 1) % 4 }
    const a2 = c.loop[c.leg], b2 = c.loop[(c.leg + 1) % 4], l2 = Math.hypot(b2[0] - a2[0], b2[1] - a2[1])
    const dx = (b2[0] - a2[0]) / l2, dz = (b2[1] - a2[1]) / l2
    c.x = a2[0] + dx * c.at; c.z = a2[1] + dz * c.at
    c.yaw += wrap(Math.atan2(dx, dz) - c.yaw) * Math.min(1, dt * 7)
    if (!c.stopped && Math.random() < dt * (8 + c.hits * 12)) view.particles.emit(c.x - dx * 3, 1, c.z - dz * 3, { n: 1, color: [0.5, 0.42, 0.45], size: 1.4 + c.hits * 0.4, life: 0.9, alpha: 0.4, vy: 1.6, speed: 1 })
    // a landing on the roof
    if (!c.riding && !c.stopped && c.cool <= 0 && d < difficulty.mix([5, 3.8, 3]) && h.y < difficulty.mix([8, 6, 5]) && h.mode !== 'hurt' && h.mode !== 'down') { c.riding = true; return 'board' }
    return null
  }
  /** One blow to the engine. */
  function hitVan() {
    const c = chase
    if (!c || !c.riding || c.stopped || c.hop > 0.12) return null
    c.hits++; c.hop = 0.3
    view.particles.emit(c.x, 2.6, c.z, { n: 26, speed: 11, color: [1, 0.7, 0.25], size: 0.55, life: 0.45, gravity: 12 })
    if (c.hits >= c.need) { c.stopped = true; c.riding = false; return 'stopped' }
    return 'hit'
  }
  function leaveVan() { if (chase) { chase.riding = false; chase.cool = 0.9 } }
  const roofOfVan = () => chase && { x: chase.x, y: 2.75 + Math.max(0, chase.hop) * 0.4, z: chase.z, yaw: chase.yaw }

  function clear() { falls.length = 0; chase = null; van.visible = false }

  function draw(t, dt) {
    const f = falls[0]
    if (f) {
      const air = f.state !== 'safe'
      civRig.apply(f.state === 'falling' ? pose('air', t * 0.5) : f.state === 'carried' ? pose('perch', t) : pose('raise', t), dt, 14)
      civRig.root.position.set(f.x, f.y, f.z); civRig.root.rotation.set(0, t * (f.state === 'falling' ? 1.4 : 0), 0); civRig.root.scale.setScalar(0.95)
      crowd.add(civRig, { coat: [1, 0.85, 0.2], head: [0.9, 0.68, 0.52], legs: [0.25, 0.3, 0.55] })
      if (f.state === 'falling') view.rings.add(f.x, city.floorAt(f.x, f.z, f.y), f.z, 3 + Math.sin(t * 6) * 0.3, [1, 0.8, 0.2])
      if (air && f.state === 'falling') view.particles.emit(f.x, f.y + 1.6, f.z, { n: 1, color: [1, 0.85, 0.3], size: 0.8, life: 0.5 })
    }
    van.visible = !!chase
    if (chase) {
      q.setFromAxisAngle(up, chase.yaw)
      van.setMatrixAt(0, m.compose(p.set(chase.x, 0.02 + Math.abs(Math.sin(t * 19)) * (chase.stopped ? 0 : 0.05), chase.z), q, sc))
      van.instanceMatrix.needsUpdate = true
      view.shadows.add(chase.x, 0, chase.z, 2.9)
    }
  }

  return {
    fall, fallSite, stepFall, startVan, stepVan, hitVan, leaveVan, roofOfVan, clear, draw,
    get falling() { return falls[0] || null }, get van() { return chase },
    destroy() { van.geometry.dispose(); van.material.dispose(); van.dispose() },
  }
}
