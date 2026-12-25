// Draws the game: camera, players, ball and the showy bits. Reads the simulation, never changes it.
import * as THREE from 'three'
import { createRenderer, applyView } from '../../core/gfx.js'
import { buildArena } from './arena.js'
import { Player } from './rig.js'
import { COURT, rimOf } from './sim.js'
import { seeded } from './data.js'

const BALL_R = 0.125

function ballTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128
  const g = c.getContext('2d'), r = seeded(3)
  g.fillStyle = '#e2741f'; g.fillRect(0, 0, 256, 128)
  for (let i = 0; i < 1400; i++) { g.fillStyle = r() < 0.5 ? 'rgba(90,35,0,.25)' : 'rgba(255,190,120,.25)'; g.fillRect(r() * 256, r() * 128, 2, 2) }
  g.strokeStyle = '#2a1204'; g.lineWidth = 3.5
  g.beginPath(); g.moveTo(0, 64); g.lineTo(256, 64)
  for (const x of [0, 128, 256]) { g.moveTo(x, 0); g.lineTo(x, 128) }
  g.stroke()
  for (const x of [64, 192]) { g.beginPath(); g.ellipse(x, 64, 32, 62, 0, 0, 7); g.stroke() }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function glowTexture(inner, outer) {
  const c = document.createElement('canvas'); c.width = c.height = 64
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  gr.addColorStop(0, inner); gr.addColorStop(1, outer)
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(c)
}

export function kitFor(team, home) {
  return home
    ? { jersey: team.main, shorts: team.main, trim: team.alt, shoe: team.trim, number: '#ffffff', numberEdge: team.alt }
    : { jersey: '#eef0f6', shorts: '#eef0f6', trim: team.main, shoe: team.main, number: team.main, numberEdge: '#14182a' }
}

export class View {
  constructor(ctx) {
    this.ctx = ctx
    this.renderer = createRenderer(ctx)
    this.scene = new THREE.Scene()
    this.scene.background = new THREE.Color('#06070f')
    this.scene.fog = new THREE.Fog('#06070f', 34, 62)
    this.camera = new THREE.PerspectiveCamera(32, 1.8, 0.5, 120)
    this.cam = new THREE.Vector3(0, 0, 0)
    this.scene.add(new THREE.HemisphereLight('#dfe8ff', '#4a2f22', 1.15))
    const key = new THREE.DirectionalLight('#fff1da', 1.9); key.position.set(-5, 14, 9)
    const rim = new THREE.DirectionalLight('#7fb4ff', 1.5); rim.position.set(6, 7, -12)
    this.scene.add(key, rim)
    this.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68 })
    // A thin bright edge, so dark kits stay readable against a dark crowd.
    this.material.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n float edge = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0);\n totalEmissiveRadiance += diffuseColor.rgb * edge * 0.55 + vec3(0.05, 0.07, 0.11) * edge;')
    }
    this.players = new Map()

    this.ballMap = ballTexture()
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 20, 14), new THREE.MeshStandardMaterial({ map: this.ballMap, roughness: 0.6, emissive: '#000000' }))
    this.ballMirror = new THREE.Mesh(this.ball.geometry, this.ball.material)
    this.scene.add(this.ball, this.ballMirror)

    this.shadowMap = glowTexture('rgba(0,0,0,.55)', 'rgba(0,0,0,0)')
    const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
    this.flat = flat
    this.shadows = new THREE.InstancedMesh(flat, new THREE.MeshBasicMaterial({ map: this.shadowMap, transparent: true, depthWrite: false }), 11)
    this.shadows.frustumCulled = false
    this.scene.add(this.shadows)

    const ring = (inner, outer, color, opacity) => {
      const m = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false }))
      this.scene.add(m); return m
    }
    this.marker = ring(0.48, 0.66, '#ffd23f', 0.95)
    this.next = ring(0.46, 0.54, '#38e0ff', 0.8)
    this.target = ring(0.44, 0.5, '#ffffff', 0.6)
    this.arrow = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.36, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: '#ffd23f', toneMapped: false }))
    this.scene.add(this.arrow)

    this.spark = glowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)')
    this.bits = []
    const pg = new THREE.BufferGeometry()
    pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(360 * 3), 3))
    pg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(360 * 3), 3))
    this.points = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.16, map: this.spark, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false }))
    this.points.frustumCulled = false
    this.scene.add(this.points)
    this.flashList = []
    const fg = new THREE.BufferGeometry()
    fg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(90 * 3), 3))
    this.flashPoints = new THREE.Points(fg, new THREE.PointsMaterial({ size: 0.9, map: this.spark, color: '#ffffff', transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }))
    this.flashPoints.frustumCulled = false
    this.scene.add(this.flashPoints)

    this.excite = 0
    this.shake = 0
    this.zoom = 0
    this.netPull = [0, 0]
    this.cheer = [0, 0]
    this.time = 0
    this.orbit = 0
    this.v = new THREE.Vector3()
    this.m = new THREE.Matrix4()
  }

  /** New teams or a new night: rebuild the building and the players. */
  setMatch(home, away) {
    this.clearPlayers()
    if (this.arena) { this.scene.remove(this.arena.root); this.arena.dispose() }
    this.arena = buildArena(home, away, this.ctx.quality)
    this.scene.add(this.arena.root)
    this.arena.shout(`GO ${home.name.toUpperCase()}`)
    this.teams = [home, away]
    this.bits = []
    this.flashList.length = 0
    this.setQuality(this.ctx.quality)
  }

  /** A road game: the same two teams in the other side's building. */
  setVenue(host) {
    this.scene.remove(this.arena.root); this.arena.dispose()
    this.arena = buildArena(host, this.teams[0], this.ctx.quality, this.teams)
    this.scene.add(this.arena.root)
    this.arena.shout(`GO ${host.name.toUpperCase()}`)
    this.setQuality(this.ctx.quality)
  }

  clearPlayers() {
    for (const p of this.players.values()) { this.scene.remove(p.group, p.mesh, p.mirror); p.dispose() }
    this.players.clear()
  }

  rig(p) {
    let r = this.players.get(p)
    if (!r) {
      r = new Player(p.def, kitFor(this.teams[p.team], p.team === 0), this.material, this.ctx.quality.level >= 2 ? 12 : 8)
      this.players.set(p, r)
      this.scene.add(r.group, r.mesh, r.mirror)
    }
    return r
  }

  burst(x, y, z, n, colors, speed, life, gravity = 6) {
    const count = Math.round(n * this.ctx.quality.particles)
    for (let i = 0; i < count && this.bits.length < 360; i++) {
      const a = Math.random() * 6.283, u = Math.random() * 2 - 1, k = Math.sqrt(1 - u * u), s = speed * (0.35 + Math.random() * 0.65)
      this.bits.push({ x, y, z, vx: Math.cos(a) * k * s, vy: Math.abs(u) * s, vz: Math.sin(a) * k * s, life: life * (0.6 + Math.random() * 0.4), gravity, c: new THREE.Color(colors[i % colors.length]) })
    }
  }

  confetti(team) {
    const t = this.teams[team]
    for (let i = 0; i < 8; i++) this.burst(this.cam.x - 8 + i * 2.3, 7, -3 + (i % 3) * 2, 34, [t.main, t.trim, '#ffffff', '#ffd23f'], 3, 3.2, 1.4)
  }

  /** Things the simulation said happened. */
  event(e, sim) {
    const calm = this.ctx.settings.reducedMotion
    if (e.type === 'score') {
      const d = rimOf(e.p.team), side = d.x > 0 ? 1 : 0
      this.netPull[side] = 1
      const t = this.teams[e.p.team]
      const home = e.p.team === 0
      this.excite = Math.max(this.excite, home ? (e.points === 3 || e.kind === 'dunk' ? 1 : 0.65) : 0.25)
      if (e.kind === 'dunk') { this.burst(d.x, COURT.rimY, 0, 60, [t.main, '#ffd23f', '#ffffff'], 5, 0.9); if (!calm) { this.shake = 0.45; this.zoom = 1; this.flashes(home ? 40 : 14) } }
      else if (e.points === 3 || e.perfect) this.burst(d.x, COURT.rimY - 0.3, 0, 30, [t.main, t.trim, '#ffffff'], 2.6, 0.8)
      this.cheer[e.p.team] = 1.1
      this.arena.shout(e.kind === 'dunk' ? 'SLAM!' : e.points === 3 ? 'THREE!' : `GO ${this.teams[0].name.toUpperCase()}`)
    } else if (e.type === 'block') { this.excite = Math.max(this.excite, 0.7); this.burst(sim.ball.x, sim.ball.y, sim.ball.z, 18, ['#ffffff', '#9fd4ff'], 4, 0.4); if (!calm) this.shake = 0.25 }
    else if (e.type === 'steal') this.excite = Math.max(this.excite, 0.45)
    else if (e.type === 'rim') this.netPull[sim.ball.x > 0 ? 1 : 0] = 0.25
    else if (e.type === 'final') { this.excite = 1.4; this.confetti(sim.score[0] > sim.score[1] ? 0 : 1); if (!calm) this.flashes(60) }
    else if (e.type === 'hot' && !calm) this.flashes(24)
    else if (e.type === 'leap' && e.p.act === 'dunk' && !calm) this.zoom = 0.8
  }

  resize(view) {
    applyView(this.renderer, this.camera, view)
    const aspect = view.w / view.h
    // Keep about nine and a half metres either side of the ball on screen, whatever the shape of it.
    this.fov = THREE.MathUtils.clamp(2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(25)) / aspect)), 22, 62)
    this.camera.fov = this.fov
    this.camera.updateProjectionMatrix()
  }

  setQuality(q) {
    this.renderer.shadowMap.enabled = false
    const shine = q.reflections
    this.shine = shine
    if (this.arena) this.arena.floor.material.opacity = shine ? 0.82 : 1
    this.ballMirror.visible = shine
    for (const p of this.players.values()) p.mirror.visible = shine
  }

  /** sim may be null (menus with no game): the camera drifts round the empty floor. */
  render(sim, alpha, dt, { menu, five, replay } = {}) {
    this.time += dt
    const calm = this.ctx.settings.reducedMotion
    this.excite = Math.max(0, this.excite - dt * 0.45)
    this.arena.people.uniforms.time.value = this.time
    this.arena.people.uniforms.excite.value = this.excite
    // A replay is a recorded frame: copies of the players and the ball, each copy naming the player it was taken from.
    const list = replay ? replay.frame.players : sim ? sim.onCourt() : five || []
    const b = replay ? replay.frame.ball : sim ? sim.ball : null
    const shown = new Set(list.map(p => p.src || p))
    for (const [p, r] of this.players) { const on = shown.has(p); r.group.visible = r.mesh.visible = on; r.mirror.visible = on && this.shine }
    const ahead = sim && !replay ? alpha / 60 : 0
    let i = 0
    this.cheer[0] -= dt; this.cheer[1] -= dt
    for (const p of list) {
      const who = p.src || p, r = this.rig(who)
      const x = p.x + p.vx * ahead, z = p.z + p.vz * ahead
      r.mesh.visible = r.group.visible = true; r.mirror.visible = this.shine
      r.animate(p, dt, {
        x, z, y: p.y, has: !!b && b.holder === who && (replay ? replay.frame.live : sim.phase !== 'tip'),
        guard: replay ? replay.frame.live && replay.frame.possession !== p.team : !!sim && sim.phase === 'live' && sim.possession !== p.team, ball: b, cheer: replay ? 0 : this.cheer[p.team],
      })
      // A hot hand smokes.
      if (who.streak >= 3 && b && b.holder === who && Math.random() < 0.25) this.burst(b.x, b.y, b.z, 1, ['#ffb13f', '#ff5a1f'], 0.5, 0.45, -2)
      const s = 0.95 - Math.min(0.5, p.y * 0.35)
      this.shadows.setMatrixAt(i++, this.m.makeScale(s, 1, s).setPosition(x, 0.012, z))
    }
    if (b) {
      this.ball.visible = true
      this.ball.position.set(b.x, b.y, b.z)
      this.ball.rotation.z -= dt * (b.state === 'held' ? 4 : -(b.vx || 1) * 2)
      this.ball.rotation.x += dt * (b.vz || 0) * 2
      const s = 0.34 - Math.min(0.2, b.y * 0.04)
      this.shadows.setMatrixAt(i++, this.m.makeScale(s, 1, s).setPosition(b.x, 0.014, b.z))
      // A perfect release glows all the way in.
      const hot = b.state === 'shot' && b.perfect
      this.ball.material.emissive.set(hot ? '#a85a00' : '#000000')
      if (hot && Math.random() < 0.8) this.burst(b.x, b.y, b.z, 3, ['#ffd23f', '#ff7a1f'], 0.4, 0.35, -1)
    } else this.ball.visible = false
    this.ballMirror.position.set(this.ball.position.x, -this.ball.position.y, this.ball.position.z)
    this.ballMirror.rotation.copy(this.ball.rotation)
    this.ballMirror.visible = this.shine && this.ball.visible
    this.shadows.count = i
    this.shadows.instanceMatrix.needsUpdate = true

    const c = sim && sim.controlled && !menu && !replay && sim.phase !== 'over' ? sim.controlled : null
    this.marker.visible = this.arrow.visible = !!c
    this.target.visible = false
    this.next.visible = false
    if (c && this.switchHint) { this.next.visible = true; this.next.position.set(this.switchHint.x, 0.022, this.switchHint.z) }
    if (c) {
      const x = c.x + c.vx * ahead, z = c.z + c.vz * ahead
      this.marker.position.set(x, 0.02, z)
      this.arrow.position.set(x, c.def.height + c.y + 0.55 + Math.sin(this.time * 5) * 0.05, z)
      this.arrow.rotation.y = this.time * 2
      if (b.holder === c && this.passHint) { this.target.visible = true; this.target.position.set(this.passHint.x, 0.02, this.passHint.z) }
    }

    for (let s = 0; s < 2; s++) {
      const net = this.arena.hoops[s].net
      this.netPull[s] = Math.max(0, this.netPull[s] - dt * 1.8)
      const k = this.netPull[s]
      net.scale.set(1 - k * 0.2 * Math.sin(k * 14), 1 + k * 0.55 * Math.abs(Math.sin(k * 11)), 1 - k * 0.2 * Math.sin(k * 14))
    }
    this.stepBits(dt)
    if (replay) this.watch(replay, dt, calm)
    else this.follow(sim, dt, menu, calm)
    this.renderer.render(this.scene, this.camera)
  }

  stepBits(dt) {
    const pos = this.points.geometry.attributes.position, col = this.points.geometry.attributes.color
    let n = 0
    for (const s of this.bits) {
      s.life -= dt
      if (s.life <= 0) continue
      s.vy -= s.gravity * dt
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt
      if (s.gravity < 2 && s.gravity > 0) { s.vx *= 0.98; s.vz *= 0.98; if (s.vy < -1.6) s.vy = -1.6 }
      pos.setXYZ(n, s.x, s.y, s.z); col.setXYZ(n, s.c.r, s.c.g, s.c.b)
      this.bits[n++] = s
    }
    this.bits.length = n
    this.points.geometry.setDrawRange(0, n)
    pos.needsUpdate = col.needsUpdate = true
    this.points.visible = n > 0
    // Camera flashes each wait their turn, then show for an instant.
    const at = this.flashPoints.geometry.attributes.position
    let lit = 0, kept = 0
    for (const f of this.flashList) {
      f.life -= dt
      if (f.life <= 0) continue
      if (f.life < 0.07) at.setXYZ(lit++, f.x, f.y, f.z)
      this.flashList[kept++] = f
    }
    this.flashList.length = kept
    this.flashPoints.geometry.setDrawRange(0, lit)
    at.needsUpdate = true
    this.flashPoints.visible = lit > 0
  }

  follow(sim, dt, menu, calm) {
    const cam = this.camera
    if (!sim || menu) {
      this.orbit += dt * (calm ? 0 : 0.06)
      cam.position.set(Math.sin(this.orbit) * 8, 6.4, 15.5)
      cam.lookAt(Math.sin(this.orbit) * 3, 2, -2)
      this.cam.set(0, 0, 0)
      return
    }
    const b = sim.ball
    const lead = sim.phase === 'live' && sim.possession != null ? (sim.possession === 0 ? 1.8 : -1.8) : 0
    let want = THREE.MathUtils.clamp((b.x || 0) + lead, -8.2, 8.2)
    let depth = (b.z || 0) * 0.25
    if (sim.phase === 'ft') want = THREE.MathUtils.clamp(sim.ft.p.x, -8.6, 8.6)
    this.cam.x += (want - this.cam.x) * Math.min(1, dt * 3.2)
    this.cam.z += (depth - this.cam.z) * Math.min(1, dt * 2.5)
    this.zoom = Math.max(0, this.zoom - dt * 0.75)
    this.shake = Math.max(0, this.shake - dt * 1.6)
    const z = Math.min(1, this.zoom), sh = calm ? 0 : this.shake * this.shake * 0.5
    cam.position.set(this.cam.x * (1 - z * 0.05) + (Math.random() - 0.5) * sh, 8 - z * 1.6 + (Math.random() - 0.5) * sh, 15.6 - z * 2.4 + this.cam.z * 0.5)
    cam.lookAt(this.cam.x * (1 - z * 0.02), 0.8 + z * 0.6, this.cam.z - 1.3)
  }

  /** The replay camera: down at floor level beside the basket, turning with the ball. */
  watch(replay, dt, calm) {
    const cam = this.camera, b = replay.frame.ball, rx = replay.rim.x, d = Math.sign(rx)
    const k = calm ? 0.5 : replay.k
    const want = this.v.set(b.x * 0.55 + rx * 0.45, Math.max(1.5, b.y * 0.62 + 0.6), b.z * 0.6)
    if (replay.fresh) { this.look = (this.look || new THREE.Vector3()).copy(want); replay.fresh = false }
    this.look.lerp(want, Math.min(1, dt * 5))
    cam.position.set(rx - d * (7.4 - k * 2.2), 2.5 + k * 0.5, 7.2 + k * 1.2)
    cam.lookAt(this.look)
  }

  /** Camera flashes in the stands. */
  flashes(n) {
    const count = Math.round(n * this.ctx.quality.particles)
    for (let i = 0; i < count && this.flashList.length < 90; i++) {
      const far = Math.random() < 0.7, row = Math.random() * 5
      const x = far ? (Math.random() - 0.5) * 34 : (Math.random() < 0.5 ? -1 : 1) * (COURT.hx + 4.4 + row * 0.85)
      const z = far ? -(COURT.hz + 3.8 + row * 0.85) : (Math.random() - 0.6) * 16
      this.flashList.push({ x, y: 1.25 + row * 0.55, z: z + 0.3, life: 0.08 + Math.random() * 1.1 })
    }
  }

  /** Screen position in CSS pixels of a point in the world. */
  project(x, y, z, view) {
    this.v.set(x, y, z).project(this.camera)
    return { x: (this.v.x + 1) / 2 * view.w, y: (1 - this.v.y) / 2 * view.h, on: Math.abs(this.v.x) < 1.05 && this.v.z < 1 }
  }

  dispose() {
    this.clearPlayers()
    if (this.arena) this.arena.dispose()
    this.material.dispose()
    this.ball.geometry.dispose(); this.ball.material.dispose(); this.ballMap.dispose()
    for (const m of [this.marker, this.next, this.target, this.arrow, this.shadows, this.points, this.flashPoints]) { m.geometry.dispose(); m.material.dispose() }
    this.shadows.dispose(); this.flat.dispose(); this.shadowMap.dispose(); this.spark.dispose()
    this.renderer.dispose()
  }
}
