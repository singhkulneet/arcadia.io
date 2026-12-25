// What stands in and lies on the street: traffic lights that the traffic obeys, things a car can knock flying, and tyre marks.
import * as THREE from 'three'
import { paint, boxAt } from './geo.js'
import { NX, NZ, ROAD, WALK, BLOCK, WEST, NORTH, roadX, roadZ } from './map.js'
import { rng, dist } from './util.js'

const CYCLE = 22, GREEN = 8.5, AMBER = 2.5 // seconds: east-west goes, warns, then north-south does the same
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]]
const o = new THREE.Object3D(), color = new THREE.Color()
const KINDS = {
  hydrant: { r: 0.3, mass: 0.5, geo: () => paint([[new THREE.CylinderGeometry(0.16, 0.19, 0.6, 6, 1, true).translate(0, 0.3, 0), 0xc8382c], [new THREE.SphereGeometry(0.16, 6, 3, 0, 6.3, 0, 1.6).translate(0, 0.6, 0), 0xc8382c], [boxAt(0.5, 0.12, 0.12, 0, 0.42, 0), 0xd9d2c0]]) },
  bin: { r: 0.36, mass: 0.2, geo: () => paint([[new THREE.CylinderGeometry(0.3, 0.25, 0.85, 7, 1, true).translate(0, 0.43, 0), 0x2f5d46], [new THREE.CylinderGeometry(0.32, 0.32, 0.07, 7).translate(0, 0.88, 0), 0x1f3d2e]]) },
  cone: { r: 0.25, mass: 0.08, geo: () => paint([[new THREE.ConeGeometry(0.2, 0.62, 6, 1, true).translate(0, 0.33, 0), 0xf26a1b], [boxAt(0.42, 0.04, 0.42, 0, 0.02, 0), 0xf26a1b], [new THREE.CylinderGeometry(0.105, 0.135, 0.1, 6, 1, true).translate(0, 0.36, 0), 0xf4f4f4]]) },
  box: { r: 0.4, mass: 0.25, geo: () => paint([[boxAt(0.5, 1.0, 0.42, 0, 0.62, 0), 0x2d5f9a], [boxAt(0.4, 0.12, 0.3, 0, 0.06, 0), 0x22252b], [boxAt(0.36, 0.3, 0.02, 0, 0.82, 0.215), 0xe9e4d2]]) },
  table: { r: 0.5, mass: 0.2, geo: () => paint([[new THREE.CylinderGeometry(0.5, 0.5, 0.05, 8).translate(0, 0.75, 0), 0xe9e4d2], [new THREE.ConeGeometry(0.95, 0.4, 8, 1, true).translate(0, 2.0, 0), 0xe8603c], [new THREE.CylinderGeometry(0.035, 0.035, 2.1, 4, 1, true).translate(0, 1.05, 0), 0x55585e]]) },
  mast: { r: 0.22, mass: 1.6, geo: () => paint([[new THREE.CylinderGeometry(0.09, 0.12, 5.3, 5, 1, true).translate(0, 2.65, 0), 0x2b3038], [boxAt(0.42, 1.3, 0.36, 0, 4.6, 0), 0x16181c], [boxAt(0.5, 0.06, 0.5, 0, 5.28, 0), 0x16181c]]) },
}

export function createStreet(scene, map) {
  const r = rng(515)
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true })
  const things = [] // { kind, x, z, h, y, vx, vy, vz, tilt, spin, home, loose }
  const add = (kind, x, z, h = r() * 6.28, extra) => things.push({ kind, x, z, h, y: 0, vx: 0, vy: 0, vz: 0, tilt: 0, ax: 0, spin: 0, loose: false, rest: false, hx: x, hz: z, hh: h, ...extra })

  // ---- traffic lights: a mast at the far right corner of every approach ----
  const bulbs = { 0: [], 1: [] }
  for (let i = 0; i <= NX; i++) for (let j = 0; j <= NZ; j++) for (let d = 0; d < 4; d++) {
    const [di, dj] = DIRS[d], ni = i - di, nj = j - dj
    if (ni < 0 || ni > NX || nj < 0 || nj > NZ) continue // nobody arrives from off the map
    const x = roadX(i) + di * (ROAD + 0.9) - dj * (ROAD + 0.9), z = roadZ(j) + dj * (ROAD + 0.9) + di * (ROAD + 0.9)
    const t = { axis: d % 2, fx: -di * 0.2, fz: -dj * 0.2 }
    add('mast', x, z, Math.atan2(-di, -dj), t)
    bulbs[d % 2].push(things[things.length - 1])
  }
  // The city is cut into regions, so only the street furniture that is near and in view gets drawn.
  const REGION = 420, regionOf = t => Math.floor((t.hx - WEST) / REGION) + ':' + Math.floor((t.hz - NORTH) / REGION)
  const regional = []
  const regionMeshes = (list, geometry, material, cast, each = 1) => {
    const groups = new Map()
    for (const t of list) { const k = regionOf(t); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(t) }
    const out = []
    for (const [k, members] of groups) {
      const mesh = new THREE.InstancedMesh(geometry, material, members.length * each)
      const [rx, rz] = k.split(':').map(Number)
      mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(WEST + (rx + 0.5) * REGION, 3, NORTH + (rz + 0.5) * REGION), REGION * 0.71 + 45) // room for what gets knocked about
      mesh.castShadow = !!cast
      mesh.userData.members = members
      scene.add(mesh); regional.push(mesh); out.push(mesh)
    }
    return out
  }
  const bulbGeo = new THREE.OctahedronGeometry(0.15, 0)
  // three bulbs to a mast, all in one mesh per region: the colours are per bulb and only change with the lights
  const LAMPS = [['red', 5.0, new THREE.Color(0xff3524)], ['amber', 4.6, new THREE.Color(0xffb020)], ['green', 4.2, new THREE.Color(0x35ff6a)]]
  const bulbMeshes = regionMeshes([...bulbs[0], ...bulbs[1]], bulbGeo, new THREE.MeshBasicMaterial(), false, 3)
  const placeBulbs = () => {
    for (const mesh of bulbMeshes) {
      mesh.userData.members.forEach((t, n) => LAMPS.forEach(([, y], k) => {
        o.position.set(t.x + t.fx, t.loose ? -9 : y, t.z + t.fz); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); mesh.setMatrixAt(n * 3 + k, o.matrix)
      }))
      mesh.instanceMatrix.needsUpdate = true
    }
  }
  let shown = ''
  const colourBulbs = states => {
    if (states.join() === shown) return
    shown = states.join()
    for (const mesh of bulbMeshes) {
      mesh.userData.members.forEach((t, n) => LAMPS.forEach(([name, , on], k) => mesh.setColorAt(n * 3 + k, color.copy(on).multiplyScalar(states[t.axis] === name ? 1 : 0.12))))
      mesh.instanceColor.needsUpdate = true
    }
  }

  // ---- things on the pavement ----
  for (const b of map.blocks) {
    const beach = b.district === 'The Boardwalk', glass = b.district === 'Glassline'
    // along the south and west pavements, clear of doors and corners
    for (let k = 0; k < 5; k++) {
      const t = 12 + r() * (BLOCK - 2 * (ROAD + WALK) - 24)
      const south = r() < 0.5
      const x = south ? b.x0 + t : b.x0 - WALK + 0.9, z = south ? b.z1 + WALK - 0.9 : b.z0 + t
      const roll = r()
      if (roll < 0.26) add('hydrant', x, z)
      else if (roll < 0.6) add('bin', x, z)
      else if (roll < 0.78) add('box', x, z, south ? Math.PI : Math.PI / 2)
      else if ((beach || glass) && roll < 0.95) add('table', south ? x : b.x0 - 0.8, south ? b.z1 + 0.8 : z)
    }
    // roadworks now and then: a row of cones along the kerb
    if (r() < 0.16) { const x0 = b.x0 + 20 + r() * 20; for (let k = 0; k < 5; k++) add('cone', x0 + k * 2.2, b.z1 + WALK + 0.7) }
  }

  for (const kind of Object.keys(KINDS)) {
    const geometry = KINDS[kind].geo()
    for (const mesh of regionMeshes(things.filter(t => t.kind === kind), geometry, mat, kind === 'mast' || kind === 'table')) mesh.userData.members.forEach((t, n) => { t.mesh = mesh; t.n = n })
  }
  const put = t => {
    o.position.set(t.x, t.y, t.z); o.rotation.set(Math.cos(t.ax) * t.tilt, t.h, -Math.sin(t.ax) * t.tilt, 'YXZ'); o.scale.setScalar(1); o.updateMatrix()
    t.mesh.setMatrixAt(t.n, o.matrix); t.mesh.instanceMatrix.needsUpdate = true
  }
  things.forEach(put)
  placeBulbs()

  // a coarse grid so a car only looks at what is beside it
  const CELL = 30, grid = new Map()
  const key = (x, z) => Math.floor(x / CELL) + ':' + Math.floor(z / CELL)
  for (const t of things) { const k = key(t.x, t.z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(t) }
  const loose = new Set()

  // ---- tyre marks ----
  const MARKS = 420
  const marks = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.24, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x0a0a0b, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1.5 }), MARKS)
  marks.frustumCulled = false; marks.count = 0
  scene.add(marks)
  let markAt = 0

  return {
    things,
    /** axis 0 is east-west travel, 1 north-south. Returns 'green', 'amber' or 'red'. */
    light(axis, time) {
      const t = (time + (axis ? CYCLE / 2 : 0)) % CYCLE
      return t < GREEN ? 'green' : t < GREEN + AMBER ? 'amber' : 'red'
    },
    /** A stripe of rubber between two points on the road. */
    mark(ax, az, bx, bz) {
      const len = dist(ax, az, bx, bz)
      if (len < 0.05 || len > 4) return
      o.position.set((ax + bx) / 2, 0.05, (az + bz) / 2); o.rotation.set(0, Math.atan2(bx - ax, bz - az), 0); o.scale.set(1, 1, len + 0.08); o.updateMatrix()
      marks.setMatrixAt(markAt % MARKS, o.matrix); markAt++
      marks.count = Math.min(MARKS, markAt); marks.instanceMatrix.needsUpdate = true
    },
    /** Cars knock things over; what was hit and how hard comes back through hit(thing, car, speed). */
    update(dt, time, cars, hit) {
      for (const c of cars) {
        const v = Math.hypot(c.vx, c.vz)
        if (v < 1.5) continue
        const reach = c.spec.len / 2 - c.spec.wid / 2
        for (let gx = -1; gx <= 1; gx++) for (let gz = -1; gz <= 1; gz++) {
          const cell = grid.get(key(c.x + gx * CELL * 0.5, c.z + gz * CELL * 0.5))
          if (!cell) continue
          for (const t of cell) {
            if (t.loose && t.rest === false && t.y > 0.5) continue
            const K = KINDS[t.kind]
            let touching = false
            for (const end of [-1, 0, 1]) if (dist(c.x + Math.sin(c.h) * reach * end, c.z + Math.cos(c.h) * reach * end, t.x, t.z) < c.spec.wid / 2 + K.r) { touching = true; break }
            if (!touching) continue
            // heavy things take a real knock to shift, and take some speed off the car
            if (!t.loose && v < 1.5 + K.mass * 6.5) { const d = dist(c.x, c.z, t.x, t.z) || 1; c.x += ((c.x - t.x) / d) * 0.08; c.z += ((c.z - t.z) / d) * 0.08; c.vx *= 0.9; c.vz *= 0.9; continue }
            const first = !t.loose
            t.loose = true; t.rest = false; loose.add(t)
            const slow = Math.min(0.3, (K.mass * 0.35) / c.spec.mass)
            const d = dist(c.x, c.z, t.x, t.z) || 1, side = ((t.x - c.x) / d) * 3, sidez = ((t.z - c.z) / d) * 3
            t.vx = c.vx * 1.05 + side; t.vz = c.vz * 1.05 + sidez; t.vy = 3 + v * 0.22 * (1 - K.mass * 0.3)
            t.ax = Math.atan2(t.vx, t.vz) - t.h; t.spin = 4 + v * 0.3
            if (first) { c.vx *= 1 - slow; c.vz *= 1 - slow; if (t.kind === 'mast') placeBulbs(); hit(t, c, v) }
          }
        }
      }
      for (const t of loose) {
        if (t.rest) { if ((t.away = (t.away || 0) + dt) > 90 && t.far) { Object.assign(t, { x: t.hx, z: t.hz, h: t.hh, y: 0, tilt: 0, loose: false, rest: false, away: 0 }); loose.delete(t); put(t); if (t.kind === 'mast') placeBulbs() } continue }
        t.vy -= 22 * dt
        t.x += t.vx * dt; t.y += t.vy * dt; t.z += t.vz * dt
        t.tilt = Math.min(Math.PI / 2, t.tilt + t.spin * dt)
        const p = { x: t.x, z: t.z }, n = map.collide(p, 0.3)
        if (n) { t.x = p.x; t.z = p.z; const into = t.vx * n.x + t.vz * n.z; if (into < 0) { t.vx -= n.x * into * 1.5; t.vz -= n.z * into * 1.5 } }
        const floor = t.tilt > 1 ? KINDS[t.kind].r * 0.6 : 0
        if (t.y <= floor) {
          t.y = floor
          if (Math.abs(t.vy) > 2.5) { t.vy = -t.vy * 0.35; t.vx *= 0.7; t.vz *= 0.7 } else { t.vy = 0; t.vx *= 1 - Math.min(1, dt * 5); t.vz *= 1 - Math.min(1, dt * 5); t.tilt = Math.PI / 2 }
          if (Math.hypot(t.vx, t.vz) < 0.3 && t.vy === 0) { t.rest = true; t.away = 0 }
        }
        put(t)
      }
      // the lights change together across the city
      colourBulbs([this.light(0, time), this.light(1, time)])
    },
    /** Hides the regions lost in the haze. The renderer leaves out the ones behind the camera. */
    follow(at, far) { for (const m of regional) { const b = m.boundingSphere; m.visible = Math.hypot(b.center.x - at.x, b.center.z - at.z) - b.radius < far } },
    /** Things put back where they stood once the player is far away. */
    tidy(x, z) { for (const t of loose) t.far = dist(t.x, t.z, x, z) > 160 && dist(t.hx, t.hz, x, z) > 160 },
    /** Blocks a walker: returns true and moves them if they are inside something still standing. */
    push(p, radius) {
      const cell = grid.get(key(p.x, p.z))
      if (!cell) return false
      let hit = false
      for (const t of cell) {
        if (t.loose) continue
        const need = radius + KINDS[t.kind].r * 0.8, d = dist(p.x, p.z, t.x, t.z)
        if (d < need && d > 0.001) { p.x += ((p.x - t.x) / d) * (need - d); p.z += ((p.z - t.z) / d) * (need - d); hit = true }
      }
      return hit
    },
  }
}
