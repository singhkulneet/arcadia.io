// Draws the match: camera, players, ball and the showy bits. Reads the simulation, never changes it.
import * as THREE from 'three'
import { createRenderer, applyView } from '../../core/gfx.js'
import { buildGround, LAMPS } from './ground.js'
import { Footballer } from './rig.js'
import { PITCH, BALL_R } from './sim.js'
import { kits, seeded } from './data.js'
import { Night } from './night.js'

const { L, W } = PITCH
const MAX_BITS = 420

function ballTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128
  const g = c.getContext('2d'), r = seeded(3)
  g.fillStyle = '#f6f6f2'; g.fillRect(0, 0, 256, 128)
  // Scattered five-sided patches, in the league's amber and navy.
  for (let i = 0; i < 14; i++) {
    const x = (i % 7) * 36.6 + 18 + (Math.floor(i / 7) ? 18 : 0), y = Math.floor(i / 7) ? 92 : 36, rad = 12 + r() * 2
    g.fillStyle = i % 3 ? '#16203f' : '#f2a81d'
    g.beginPath(); for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283 + i; g[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rad * 1.5, y + Math.sin(a) * rad) } g.closePath(); g.fill()
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
}
function glowTexture(inner, outer) {
  const c = document.createElement('canvas'); c.width = c.height = 64
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  gr.addColorStop(0, inner); gr.addColorStop(1, outer)
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(c)
}

export class View {
  constructor(ctx) {
    this.ctx = ctx
    this.renderer = createRenderer(ctx)
    this.renderer.shadowMap.enabled = false
    this.scene = new THREE.Scene()
    this.scene.background = new THREE.Color('#04050c')
    this.scene.fog = new THREE.Fog('#0a0d1c', 60, 150)
    this.camera = new THREE.PerspectiveCamera(30, 1.8, 0.5, 260)
    this.cam = new THREE.Vector3(0, 0, 0); this.camDist = 1; this.look = new THREE.Vector3()
    this.scene.add(new THREE.HemisphereLight('#c9d6ff', '#3b3327', 1.25))
    const key = new THREE.DirectionalLight('#ffe9c4', 2.1); key.position.set(-6, 14, -9)
    const rim = new THREE.DirectionalLight('#8fb6ff', 1.3); rim.position.set(8, 9, 14)
    this.scene.add(key, rim)
    this.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })
    // A thin bright edge, so dark kits stay readable at night.
    this.material.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n float edge = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0);\n totalEmissiveRadiance += diffuseColor.rgb * edge * 0.5 + vec3(0.07, 0.06, 0.04) * edge;')
    }
    this.players = new Map()

    this.ballMap = ballTexture()
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 18, 12), new THREE.MeshStandardMaterial({ map: this.ballMap, roughness: 0.45, emissive: '#2a2a2a' }))
    this.scene.add(this.ball)
    this.spin = new THREE.Vector3(); this.axis = new THREE.Vector3(); this.quat = new THREE.Quaternion()

    this.shadowMap = glowTexture('rgba(0,0,0,.5)', 'rgba(0,0,0,0)')
    this.flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
    this.shadows = new THREE.InstancedMesh(this.flat, new THREE.MeshBasicMaterial({ map: this.shadowMap, transparent: true, depthWrite: false }), 11 * 6)
    this.shadows.frustumCulled = false; this.shadows.renderOrder = 1
    this.long = new THREE.InstancedMesh(this.flat, new THREE.MeshBasicMaterial({ map: this.shadowMap, transparent: true, depthWrite: false, opacity: 0.34 }), 10 * 4)
    this.long.frustumCulled = false; this.long.renderOrder = 1
    this.scene.add(this.shadows, this.long)

    const ring = (inner, outer, color, opacity) => {
      const m = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false }))
      m.renderOrder = 1; this.scene.add(m); return m
    }
    this.marker = ring(0.48, 0.6, '#ffd23f', 0.95)
    this.target = ring(0.42, 0.5, '#ffffff', 0.7)
    this.arrow = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.26, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: '#ffd23f', toneMapped: false }))
    this.scene.add(this.arrow)

    this.spark = glowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)')
    this.bits = []
    const pg = new THREE.BufferGeometry()
    pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_BITS * 3), 3))
    pg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(MAX_BITS * 3), 3))
    this.points = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.3, map: this.spark, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false }))
    this.points.frustumCulled = false; this.points.renderOrder = 5
    this.scene.add(this.points)

    this.exposure = this.renderer.toneMappingExposure; this.sweep = 0
    this.excite = 0; this.shake = 0; this.zoom = 0; this.focus = null; this.time = 0; this.cut = -1; this.passHint = null
    this.v = new THREE.Vector3(); this.m = new THREE.Matrix4(); this.q2 = new THREE.Quaternion(); this.s = new THREE.Vector3()
  }

  /** New teams or a new night: rebuild the ground and the players. host is whose ground it is. */
  setMatch(home, away, host = home) {
    this.clearPlayers()
    if (this.ground) { this.scene.remove(this.ground.root); this.ground.dispose() }
    this.ground = buildGround(host, host === home ? away : home, this.ctx.quality)
    this.scene.add(this.ground.root)
    this.weather(host)
    this.teams = [home, away]; this.kits = kits(home, away); this.host = host
    this.bits = []; this.cut = -1; this.builtAt = this.ctx.quality.level
    this.setQuality(this.ctx.quality)
  }

  /** The night at this ground: its weather, the lamp light and how far you can see. */
  weather(host) {
    if (this.night) this.night.dispose()
    this.night = new Night(this.scene, host, this.ctx.quality)
    this.scene.fog.near = this.night.fog[0]; this.scene.fog.far = this.night.fog[1]
  }

  clearPlayers() {
    for (const p of this.players.values()) { this.scene.remove(p.group, p.mesh); p.dispose() }
    this.players.clear()
  }

  rig(p) {
    let r = this.players.get(p)
    if (!r) {
      const kit = this.kits[p.team], mine = p.role === 'GK' ? kit.keeper : kit
      r = new Footballer(p.def, mine, this.material, this.ctx.quality.level >= 2 ? 12 : 8, p.role === 'GK' ? '#14161f' : kit.text)
      this.players.set(p, r)
      this.scene.add(r.group, r.mesh)
    }
    return r
  }

  burst(x, y, z, n, colors, speed, life, gravity = 7, up = 1) {
    const count = Math.round(n * this.ctx.quality.particles)
    for (let i = 0; i < count && this.bits.length < MAX_BITS; i++) {
      const a = Math.random() * 6.283, e = Math.random() * 1.4, sp = speed * (0.35 + Math.random() * 0.65)
      this.bits.push({ x, y, z, vx: Math.cos(a) * Math.cos(e) * sp, vy: Math.sin(e) * sp * up, vz: Math.sin(a) * Math.cos(e) * sp, life: life * (0.6 + Math.random() * 0.4), max: life, g: gravity, c: new THREE.Color(colors[i % colors.length]) })
    }
  }

  /** Something happened in the match that should be seen. */
  event(e, sim) {
    const b = sim.ball, still = this.ctx.settings.reducedMotion
    switch (e.type) {
      case 'goal': {
        const t = this.teams[e.team]
        this.excite = 1; this.zoom = 1; this.focus = e.p && !e.own ? e.p : null
        if (!still) this.shake = 0.5
        this.ground.netKick(e.team === 0 ? 1 : -1, 3.2)
        this.burst(b.x, 1.2, b.z, 60, [t.main, t.trim, t.alt, '#ffffff'], 8, 2.2, 5)
        for (const x of [-8, 0, 8]) this.burst(x * (e.team === 0 ? 1 : -1) + (e.team === 0 ? 6 : -6), 5.5, -W - 1, 34, [t.main, t.trim, '#ffe9b8'], 5, 3, 2.2, 0.4)
        break
      }
      case 'post': this.burst(b.x, b.y, b.z, 16, ['#ffffff', '#ffe9a8'], 5, 0.5); if (!still) this.shake = 0.3; this.excite = Math.max(this.excite, 0.6); break
      case 'save': if (e.shot) { this.burst(b.x, b.y, b.z, 12, ['#ffffff', '#c7f03a'], 4, 0.45); this.excite = Math.max(this.excite, 0.55) } break
      case 'wide': this.ground.netKick(0, 0); this.excite = Math.max(this.excite, 0.3); break
      case 'slide': this.burst(e.p.x, 0.1, e.p.z, 14, ['#3fae5c', '#2a7d40', '#d8e8c8'], 3.5, 0.5, 9); break
      case 'tackle': this.burst(b.x, 0.2, b.z, 10, ['#3fae5c', '#ffffff'], 4, 0.4, 9); break
      case 'kick': if (e.kind === 'shot') this.burst(b.x, 0.1, b.z, 8, ['#3fae5c', '#d8e8c8'], 3, 0.35, 9); break
      case 'wall': if (e.speed > 8) this.burst(b.x, b.y, b.z, 6, ['#cfd8ea'], 2.5, 0.3); break
    }
  }

  setQuality(q) {
    this.renderer.shadowMap.enabled = false
    if (this.ground && this.teams && Math.abs((this.builtAt ?? q.level) - q.level) >= 2) {
      // A big change in detail: rebuild the scenery at the new level. Small steps keep what is there.
      const [home, away] = this.teams
      this.scene.remove(this.ground.root); this.ground.dispose()
      this.ground = buildGround(this.host, this.host === away ? home : away, q)
      this.scene.add(this.ground.root); this.builtAt = q.level
      this.weather(this.host)
    }
  }

  resize(view) {
    applyView(this.renderer, this.camera, view)
    // Keep the same width of pitch in view on any screen shape.
    const half = 25 * Math.PI / 180
    this.camera.fov = Math.max(24, Math.min(52, 2 * Math.atan(Math.tan(half) / this.camera.aspect) * 180 / Math.PI))
    this.camera.updateProjectionMatrix()
  }

  render(sim, alpha, dt, o = {}) {
    this.time += dt
    const still = this.ctx.settings.reducedMotion
    this.excite = Math.max(0, this.excite - dt * 0.35)
    this.shake = Math.max(0, this.shake - dt * 1.6)
    let bx = 0, by = BALL_R, bz = 0
    const list = sim ? sim.players : o.five || []
    const snap = sim && sim.cut !== this.cut
    if (sim) this.cut = sim.cut
    let si = 0, li = 0
    const shadow = (x, z, sx, sz, ang, long) => {
      this.q2.setFromAxisAngle(this.axis.set(0, 1, 0), ang)
      this.m.compose(this.v.set(x, long ? 0.01 : 0.014, z), this.q2, this.s.set(sx, 1, sz))
      if (long) this.long.setMatrixAt(li++, this.m); else this.shadows.setMatrixAt(si++, this.m)
    }
    const lamps = this.ctx.quality.level >= 2 ? 4 : this.ctx.quality.level >= 1 ? 2 : 0
    for (const p of list) {
      const r = this.rig(p)
      const x = sim ? p.px + (p.x - p.px) * alpha : p.x, z = sim ? p.pz + (p.z - p.pz) * alpha : p.z
      if (snap) r.pose = {}
      r.animate(p, dt, { has: sim && sim.ball.owner === p, x, z, time: this.time, menu: !sim })
      shadow(x, z, 0.8, 0.8, 0)
      // Under several lamps everyone throws several long, faint shadows.
      for (let i = 0; i < lamps; i++) {
        const lx = LAMPS[[0, 2, 3, 4][i]][0], lz = LAMPS[[0, 2, 3, 4][i]][1]
        const dx = x - lx, dz = z - lz, d = Math.hypot(dx, dz) || 1, len = Math.min(3.2, 0.8 + d * 0.1)
        if (li < 40) shadow(x + dx / d * len * 0.46, z + dz / d * len * 0.46, len, 0.42, -Math.atan2(dz, dx), true)
      }
    }
    if (sim) {
      const b = sim.ball
      bx = b.px + (b.x - b.px) * alpha; by = b.py + (b.y - b.py) * alpha; bz = b.pz + (b.z - b.pz) * alpha
      this.ball.visible = true
      this.ball.position.set(bx, by, bz)
      // Roll with the motion.
      const speed = Math.hypot(b.vx, b.vz)
      if (speed > 0.2) { this.axis.set(b.vz, 0, -b.vx).normalize(); this.quat.setFromAxisAngle(this.axis, speed * dt / BALL_R * 0.6); this.ball.quaternion.premultiply(this.quat) }
      const s = 0.5 + Math.min(1.2, by * 0.25)
      shadow(bx, bz, s, s, 0)
      if (!b.owner && speed > 17 && this.bits.length < MAX_BITS && this.ctx.quality.particles > 0.4) this.bits.push({ x: bx, y: by, z: bz, vx: 0, vy: 0, vz: 0, life: 0.22, max: 0.22, g: 0, c: new THREE.Color('#fff3c8') })
      // The ring under the player's footballer and the mate a pass would go to.
      const c = sim.ctl && sim.phase !== 'goal' && !this.replay ? sim.ctl : null
      this.marker.visible = this.arrow.visible = !!c
      if (c) {
        const x = c.px + (c.x - c.px) * alpha, z = c.pz + (c.z - c.pz) * alpha
        this.marker.position.set(x, 0.03, z); this.marker.material.opacity = 0.75 + Math.sin(this.time * 6) * 0.2
        this.arrow.position.set(x, 2.25 + Math.sin(this.time * 5) * 0.06, z)
      }
      const h = this.replay ? null : this.passHint
      this.target.visible = !!h
      if (h) this.target.position.set(h.px + (h.x - h.px) * alpha, 0.03, h.pz + (h.z - h.pz) * alpha)
    } else { this.ball.visible = this.marker.visible = this.arrow.visible = this.target.visible = false }
    this.shadows.count = si; this.long.count = li
    this.shadows.instanceMatrix.needsUpdate = this.long.instanceMatrix.needsUpdate = true

    // Bits in the air.
    const pos = this.points.geometry.attributes.position, colr = this.points.geometry.attributes.color
    let n = 0
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const p = this.bits[i]
      p.life -= dt
      if (p.life <= 0) { this.bits.splice(i, 1); continue }
      p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt
      if (p.y < 0.03) { p.y = 0.03; p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6 }
      const f = Math.min(1, p.life / p.max * 2)
      pos.setXYZ(n, p.x, p.y, p.z); colr.setXYZ(n, p.c.r * f, p.c.g * f, p.c.b * f); n++
    }
    this.points.geometry.setDrawRange(0, n)
    pos.needsUpdate = colr.needsUpdate = true

    // Camera: a raised seat on the near touchline that follows the ball.
    const cam = this.camera
    if (!sim) {
      const a = still ? 0.6 : this.time * 0.06 + 0.6
      cam.position.set(Math.sin(a) * 9 + 2, 2.4, Math.cos(a) * 3 + 7.5)
      this.look.set(2.5, 1.15, 0)
      cam.lookAt(this.look)
    } else if (this.replay) {
      // Low and close, from the corner by the goal the ball is heading for.
      const end = this.replay, k = snap ? 1 : 1 - Math.exp(-dt * 3)
      this.cam.x += (bx - this.cam.x) * k; this.cam.z += (bz - this.cam.z) * k
      cam.position.set(Math.max(-L + 7, Math.min(L - 7, this.cam.x - end * 9)) - end * 3, 2.6, this.cam.z * 0.5 + 5.5)
      this.look.set(this.cam.x + end * 1.5, 0.8 + by * 0.4, this.cam.z * 0.8)
      cam.lookAt(this.look)
    } else {
      this.zoom = Math.max(0, this.zoom - dt * (sim.phase === 'goal' ? 0.12 : 1.5))
      const f = this.focus && sim.phase === 'goal' ? this.focus : null
      const z = still ? 0 : Math.min(1, this.zoom * 1.4)
      let tx = Math.max(-L + 8, Math.min(L - 8, bx * 0.86)), tz = bz * 0.5
      if (f) { tx += (f.x - tx) * z * 0.8; tz += (f.z - tz) * z * 0.8 }
      const k = snap ? 1 : 1 - Math.exp(-dt * 4.5)
      this.cam.x += (tx - this.cam.x) * k; this.cam.z += (tz - this.cam.z) * k
      const dist = 1 - z * 0.45
      this.camDist += (dist - this.camDist) * (snap ? 1 : 1 - Math.exp(-dt * 3))
      const sh = this.shake * this.shake * 0.5
      // Before the first whistle the camera comes down from high over the corner.
      this.sweep = still ? 0 : Math.max(0, this.sweep - dt)
      const sw = this.sweep * this.sweep * 0.4
      cam.position.set(this.cam.x + (Math.random() - 0.5) * sh + sw * 12, 9.6 * this.camDist + 1.2 + (Math.random() - 0.5) * sh + sw * 7, this.cam.z + 19 * this.camDist + 2 + sw * 9)
      this.look.set(this.cam.x, 0.9, this.cam.z - 2.2)
      cam.lookAt(this.look)
    }
    this.ground.update(this.time, still ? this.excite * 0.3 : this.excite, dt)
    this.night.update(this.time, dt, this.excite, this.cam.x, still)
    // The lamps seem to flare when the place erupts.
    this.renderer.toneMappingExposure = this.exposure * (1 + (still ? 0 : this.excite * 0.1))
    this.renderer.render(this.scene, cam)
  }

  /** Where a spot in the world lands on the screen, in CSS pixels. */
  project(x, y, z, view) {
    this.v.set(x, y, z).project(this.camera)
    return [(this.v.x + 1) / 2 * view.w, (1 - this.v.y) / 2 * view.h]
  }

  dispose() {
    this.clearPlayers()
    if (this.ground) this.ground.dispose()
    if (this.night) this.night.dispose()
    for (const m of [this.marker, this.target, this.arrow, this.points, this.ball]) { m.geometry.dispose(); m.material.dispose() }
    this.shadows.dispose(); this.shadows.material.dispose(); this.long.dispose(); this.long.material.dispose(); this.flat.dispose(); this.shadowMap.dispose(); this.spark.dispose(); this.ballMap.dispose(); this.material.dispose()
    this.renderer.dispose()
  }
}
