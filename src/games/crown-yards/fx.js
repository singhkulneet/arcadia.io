// Small moving things: turf kicked up by a tackle, camera flashes in the stands, confetti, the ball itself and the replay tape.
import * as THREE from 'three'

const rnd = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647

/** A football with pointed ends, white stripes and laces, long axis along z. */
export function makeFootball() {
  const pts = []
  for (let i = 0; i <= 12; i++) { const t = i / 12, y = (t - 0.5) * 0.56; pts.push(new THREE.Vector2(Math.max(0.004, 0.17 * Math.pow(Math.sin(t * Math.PI), 0.75)), y)) }
  const geo = new THREE.LatheGeometry(pts, 14).rotateX(Math.PI / 2)
  const c = document.createElement('canvas'); c.width = 128; c.height = 64
  const g = c.getContext('2d')
  g.fillStyle = '#8a4a22'; g.fillRect(0, 0, 128, 64)
  for (let i = 0; i < 500; i++) { g.fillStyle = i % 2 ? 'rgba(255,220,180,.06)' : 'rgba(40,10,0,.1)'; g.fillRect((i * 37) % 128, (i * 53) % 64, 2, 2) }
  g.fillStyle = '#f4efe2'; g.fillRect(0, 8, 128, 4); g.fillRect(0, 52, 128, 4)
  g.fillRect(60, 22, 3, 20); for (let y = 24; y < 42; y += 4) g.fillRect(55, y, 13, 1.6)
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, roughness: 0.55, emissive: '#2a1204', emissiveIntensity: 0.6 }))
  const axis = new THREE.Vector3(0, 0, 1), dir = new THREE.Vector3(), spin = new THREE.Quaternion()
  return {
    mesh,
    /** A spiral: the nose follows the way the ball is going and it turns about its length. */
    spiral(vx, vy, vz, angle) {
      if (dir.set(vx, vy, vz).lengthSq() < 1e-8) return
      mesh.quaternion.setFromUnitVectors(axis, dir.normalize()).multiply(spin.setFromAxisAngle(axis, angle))
    },
    tumble(angle, yaw = 0) { mesh.rotation.set(angle, yaw, 0) },
    rest(yaw = 0) { mesh.rotation.set(0, yaw, 0) },
    dispose() { geo.dispose(); map.dispose(); mesh.material.dispose() },
  }
}

export function makeFx(scene, level) {
  const group = new THREE.Group(); scene.add(group)
  const r = rnd(77)
  // ---- bits of turf or snow
  const N = level >= 2 ? 220 : 110
  const pos = new Float32Array(N * 3).fill(-999), vel = new Float32Array(N * 3), life = new Float32Array(N)
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  const mat = new THREE.PointsMaterial({ color: '#1f4d23', size: 0.11, transparent: true, opacity: 0.9, depthWrite: false })
  const bits = new THREE.Points(geo, mat); bits.frustumCulled = false; group.add(bits)
  let next = 0, busy = 0

  // ---- flashes in the stands
  const F = 36, fpos = new Float32Array(F * 3).fill(-999)
  const fgeo = new THREE.BufferGeometry(); fgeo.setAttribute('position', new THREE.BufferAttribute(fpos, 3))
  const fmat = new THREE.PointsMaterial({ color: '#ffffff', size: 1.3, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })
  const flashes = new THREE.Points(fgeo, fmat); flashes.frustumCulled = false; group.add(flashes)
  let flashClock = 0

  // ---- confetti
  const C = level >= 2 ? 360 : 160, cpos = new Float32Array(C * 3), ccol = new Float32Array(C * 3), cseed = new Float32Array(C)
  const cgeo = new THREE.BufferGeometry(); cgeo.setAttribute('position', new THREE.BufferAttribute(cpos, 3)); cgeo.setAttribute('color', new THREE.BufferAttribute(ccol, 3))
  const confetti = new THREE.Points(cgeo, new THREE.PointsMaterial({ size: 0.28, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false }))
  confetti.frustumCulled = false; confetti.visible = false; group.add(confetti)
  let party = 0

  return {
    ground(snowy) { mat.color.set(snowy ? '#f2f6ff' : '#1f4d23') },
    /** n bits thrown up from the turf at x, y (yards). */
    burst(x, y, n, speed = 3) {
      for (let k = 0; k < Math.min(n, N); k++) {
        const i = next++ % N, a = r() * Math.PI * 2, s = (0.3 + r()) * speed
        pos[i * 3] = x + (r() - 0.5) * 0.5; pos[i * 3 + 1] = 0.08; pos[i * 3 + 2] = -y + (r() - 0.5) * 0.5
        vel[i * 3] = Math.cos(a) * s * 0.5; vel[i * 3 + 1] = 1.5 + r() * speed; vel[i * 3 + 2] = Math.sin(a) * s * 0.5
        life[i] = 0.5 + r() * 0.5
      }
      busy = 1.2
    },
    confetti(colors, x, y) {
      const col = new THREE.Color()
      for (let i = 0; i < C; i++) {
        cpos[i * 3] = x + (r() - 0.5) * 50; cpos[i * 3 + 1] = 4 + r() * 22; cpos[i * 3 + 2] = -y + (r() - 0.5) * 50
        col.set(colors[i % colors.length]); ccol[i * 3] = col.r; ccol[i * 3 + 1] = col.g; ccol[i * 3 + 2] = col.b
        cseed[i] = r() * 6.3
      }
      cgeo.attributes.color.needsUpdate = true
      confetti.visible = true; party = 9
    },
    stop() { confetti.visible = false; party = 0 },
    update(dt, time, excite, still) {
      if (busy > 0) {
        busy -= dt
        for (let i = 0; i < N; i++) {
          if (life[i] <= 0) continue
          life[i] -= dt
          vel[i * 3 + 1] -= 10.7 * dt
          pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt
          if (pos[i * 3 + 1] < 0.03 || life[i] <= 0) { life[i] = 0; pos[i * 3 + 1] = -999 }
        }
        geo.attributes.position.needsUpdate = true
      }
      // A few cameras go off around the ground when something happens. Not shown at all with reduced motion.
      flashClock -= dt
      const on = !still && excite > 0.55
      if (on && flashClock <= 0) {
        flashClock = 0.07
        for (let i = 0; i < F; i++) {
          if (r() > 0.25) { fpos[i * 3 + 1] = -999; continue }
          const side = r() < 0.7, far = r() < 0.5 ? -1 : 1
          fpos[i * 3] = side ? far * (40 + r() * 9) : (r() - 0.5) * 70
          fpos[i * 3 + 1] = 3 + r() * 11
          fpos[i * 3 + 2] = side ? -125 + r() * 150 : far > 0 ? 30 + r() * 6 : -130 - r() * 6
        }
        fgeo.attributes.position.needsUpdate = true
      }
      fmat.opacity = on ? Math.min(1, (excite - 0.55) * 2.4) : 0
      if (party > 0) {
        party -= dt
        for (let i = 0; i < C; i++) {
          cpos[i * 3 + 1] -= dt * (1.6 + (i % 5) * 0.25)
          cpos[i * 3] += Math.sin(time * 2 + cseed[i]) * dt * 0.8
          if (cpos[i * 3 + 1] < 0) cpos[i * 3 + 1] += 24
        }
        cgeo.attributes.position.needsUpdate = true
        if (party <= 0) confetti.visible = false
      }
    },
    dispose() { for (const o of [bits, flashes, confetti]) { o.geometry.dispose(); o.material.dispose() } scene.remove(group) },
  }
}

// ---- the replay tape: the last few seconds of a play, kept as numbers
const FIELDS = ['x', 'y', 'vx', 'vy', 'face', 't', 'phase', 'jump', 'arm', 'juke', 'jdir', 'hold']
export function makeTape(seconds = 7) {
  const max = Math.round(seconds * 60)
  let frames = []
  const proxies = Array.from({ length: 22 }, () => ({}))
  const ball = { x: 0, y: 0, z: 0, spin: false }
  return {
    clear() { frames = [] },
    get length() { return frames.length },
    record(play, holdsOf) {
      const f = { p: [], b: [play.ball.x, play.ball.y, play.ball.z, play.ball.flight ? (play.ball.flight.kick ? 2 : 1) : 0, play.ball.flight ? play.ball.flight.to : -1] }
      for (const q of play.players) f.p.push([q.x, q.y, q.vx, q.vy, q.face, q.t, q.phase, q.jump || 0, q.arm || 0, q.juke || 0, q.jdir || 0, q.hold || 0, q.state, !!q.foe, holdsOf(q), q.role, q.team, q.i])
      frames.push(f)
      if (frames.length > max) frames.shift()
    },
    /** The players and ball at frame k (may be a fraction): returns { players, ball, alpha } ready for squads.pose. */
    at(k) {
      const i = Math.max(1, Math.min(frames.length - 1, Math.floor(k) + 1)), a = frames[i], b = frames[i - 1], alpha = Math.max(0, Math.min(1, k - Math.floor(k)))
      for (let n = 0; n < 22; n++) {
        const q = proxies[n], now = a.p[n], was = b.p[n] || now
        if (!now) { q.gone = true; continue }
        q.gone = false
        FIELDS.forEach((key, j) => { q[key] = now[j] })
        q.px = was[0]; q.py = was[1]
        q.state = now[12]; q.foe = now[13]; q.holds = now[14]; q.role = now[15]; q.team = now[16]; q.i = now[17]
      }
      ball.px = b.b[0]; ball.py = b.b[1]; ball.pz = b.b[2]; ball.x = a.b[0]; ball.y = a.b[1]; ball.z = a.b[2]; ball.air = a.b[3]; ball.to = a.b[4]
      return { players: proxies, ball, alpha }
    },
  }
}
