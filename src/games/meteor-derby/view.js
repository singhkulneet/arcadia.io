// Draws a match: cars, ball, boost, sparks and the camera, on top of the stadium.
import * as THREE from 'three'
import { createRenderer, applyView } from '../../core/gfx.js'
import { ARENA, BALL_R, surface } from './arena.js'
import { TUNE, PADS } from './sim.js'
import { buildStadium } from './stadium.js'
import { carParts, disposeCars, wheelGeometry, hubTexture, ballTextures, ballGeometry, dotTexture } from './models.js'

const V = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), C = new THREE.Color()
const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1), WHITE = new THREE.Color('#ffffff'), Q2 = new THREE.Quaternion()
const S = { d: 0, nx: 0, ny: 0, nz: 0 }
const MAXP = 1100
const TAIL = 20
const GLITTER = ['#ffd76a', '#ffffff', '#ff7a5c', '#8dffb0', '#9fdcff']

/** A driver's name on a small plate, drawn once. */
function nameTexture(name, color) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64
  const g = c.getContext('2d')
  g.font = '800 34px system-ui, -apple-system, "Segoe UI", sans-serif'
  const w = Math.min(236, g.measureText(name).width + 44), x = (256 - w) / 2
  const box = (bx, bw, r) => { g.beginPath(); if (g.roundRect) g.roundRect(bx, 8, bw, 48, r); else g.rect(bx, 8, bw, 48); g.fill() }   // older phones have no rounded boxes
  g.fillStyle = 'rgba(8,10,20,.72)'; box(x, w, 14)
  g.fillStyle = color; box(x, 12, [14, 0, 0, 14])
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, 128 + 6, 33, 200)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
}

const SPARK_VERT = 'attribute float size; attribute vec4 tint; uniform float scale; varying vec4 vTint; void main(){ vTint = tint; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * scale / max(0.5, -mv.z); gl_Position = projectionMatrix * mv; }'
const SPARK_FRAG = 'varying vec4 vTint; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.1, d); gl_FragColor = vec4(vTint.rgb * a * vTint.a, 1.0); }'

const NEAR = new THREE.Vector3()
/** The car closest to the ball, so a replay keeps the scorer in the picture. */
function v0(cars, sim, ball) {
  let best = Infinity
  NEAR.copy(ball)
  for (const c of cars) { const d = c.pos.distanceToSquared(ball); if (d < best) { best = d; NEAR.copy(c.pos) } }
  return best < 900 ? NEAR : NEAR.copy(ball)
}

export class View {
  constructor(ctx) {
    this.ctx = ctx
    this.quality = ctx.quality
    this.renderer = createRenderer(ctx)
    this.renderer.toneMappingExposure = 0.95
    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.3, 1200)
    this.camPos = new THREE.Vector3(0, 12, 40); this.camLook = new THREE.Vector3(0, 2, 0); this.camUp = new THREE.Vector3(0, 1, 0); this.camDir = new THREE.Vector3(1, 0, 0)
    this.time = 0; this.shake = 0; this.excite = 0; this.flash = null; this.orbit = 0
    this.ballCam = true; this.focus = 0; this.mode = 'menu'
    this.cars = []; this.stadium = null; this.trash = []
    const keep = x => { this.trash.push(x); return x }
    this.dot = keep(dotTexture())

    // Ball
    const tex = ballTextures(); keep(tex.map); keep(tex.glow)
    this.ballMat = keep(new THREE.MeshStandardMaterial({ map: tex.map, emissiveMap: tex.glow, emissive: new THREE.Color('#bfe9ff'), emissiveIntensity: 1.4, roughness: 0.5, metalness: 0.4 }))
    this.ball = new THREE.Mesh(keep(ballGeometry()), this.ballMat)
    this.ball.castShadow = true
    this.ballGlow = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: this.dot, color: '#9fdcff', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.5 })))
    this.ballGlow.scale.setScalar(BALL_R * 4.6)
    this.ballTint = new THREE.Color('#bfe9ff'); this.ballWant = new THREE.Color('#bfe9ff')
    // Where the ball will land: a ring on the floor, and a thin beam up to it when it's high.
    this.ring = new THREE.Mesh(keep(new THREE.RingGeometry(BALL_R * 0.82, BALL_R * 1.08, 28)), keep(new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending })))
    this.ring.rotation.x = -Math.PI / 2; this.ring.renderOrder = 2
    this.beam = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.09, 0.09, 1, 6, 1, true)), keep(new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending })))
    // The comet tail behind a fast ball: a ribbon turned to face the camera.
    const tg = keep(new THREE.BufferGeometry()), ti = []
    this.tailPos = new Float32Array(TAIL * 6); this.tailCol = new Float32Array(TAIL * 6)
    for (let i = 0; i < TAIL - 1; i++) ti.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
    tg.setAttribute('position', new THREE.BufferAttribute(this.tailPos, 3).setUsage(THREE.DynamicDrawUsage))
    tg.setAttribute('color', new THREE.BufferAttribute(this.tailCol, 3).setUsage(THREE.DynamicDrawUsage))
    tg.setIndex(ti)
    this.tail = new THREE.Mesh(tg, keep(new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, side: THREE.DoubleSide, fog: false })))
    this.tail.frustumCulled = false; this.tail.renderOrder = 6; this.tail.visible = false
    this.tailPts = Array.from({ length: TAIL }, () => new THREE.Vector3()); this.tailOn = 0
    this.scene.add(this.ball, this.ballGlow, this.ring, this.beam, this.tail)

    // Boost pads
    const padGeo = keep(new THREE.CylinderGeometry(1, 1, 0.08, 18)), padMat = keep(new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, map: this.dot }))
    this.pads = new THREE.InstancedMesh(padGeo, padMat, PADS.length); this.pads.renderOrder = 2
    this.orbs = new THREE.InstancedMesh(keep(new THREE.IcosahedronGeometry(0.75, 1)), keep(new THREE.MeshBasicMaterial({ color: '#ffd76a' })), PADS.filter(p => p.big).length)
    this.padLevel = PADS.map(() => 1)
    this.scene.add(this.pads, this.orbs)

    // Wheels for every car in one batch, and soft shadows for when real ones are off.
    this.hub = keep(hubTexture())
    const tyre = keep(new THREE.MeshStandardMaterial({ color: '#111216', roughness: 0.85 })), face = keep(new THREE.MeshStandardMaterial({ map: this.hub, roughness: 0.4, metalness: 0.6 }))
    this.wheels = new THREE.InstancedMesh(keep(wheelGeometry()), [tyre, face, face], 24)
    this.wheels.castShadow = true; this.wheels.frustumCulled = false; this.wheels.count = 0
    this.blobs = new THREE.InstancedMesh(keep(new THREE.PlaneGeometry(1, 1)), keep(new THREE.MeshBasicMaterial({ map: this.dot, color: '#000', transparent: true, opacity: 0.55, depthWrite: false })), 7)
    this.blobs.renderOrder = 1; this.blobs.frustumCulled = false
    this.scene.add(this.wheels, this.blobs)

    // Sparks, flame and smoke: one cloud of points.
    const pg = keep(new THREE.BufferGeometry())
    this.pPos = new Float32Array(MAXP * 3); this.pTint = new Float32Array(MAXP * 4); this.pSize = new Float32Array(MAXP)
    this.pVel = new Float32Array(MAXP * 3); this.pLife = new Float32Array(MAXP); this.pMax = new Float32Array(MAXP); this.pCol = new Float32Array(MAXP * 3); this.pBase = new Float32Array(MAXP); this.pGrav = new Float32Array(MAXP)
    pg.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3).setUsage(THREE.DynamicDrawUsage))
    pg.setAttribute('tint', new THREE.BufferAttribute(this.pTint, 4).setUsage(THREE.DynamicDrawUsage))
    pg.setAttribute('size', new THREE.BufferAttribute(this.pSize, 1).setUsage(THREE.DynamicDrawUsage))
    this.sparkMat = keep(new THREE.ShaderMaterial({ vertexShader: SPARK_VERT, fragmentShader: SPARK_FRAG, uniforms: { scale: { value: 400 } }, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }))
    this.sparks = new THREE.Points(pg, this.sparkMat); this.sparks.frustumCulled = false; this.sparks.renderOrder = 8
    this.pNext = 0
    this.scene.add(this.sparks)

    // The shock ring of a goal.
    this.wave = new THREE.Mesh(keep(new THREE.RingGeometry(0.86, 1, 48)), keep(new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })))
    this.wave.visible = false; this.waveT = 0; this.wave.renderOrder = 7
    this.scene.add(this.wave)
    this.lamps = []
    this.flameGeo = keep(new THREE.ConeGeometry(0.34, 2.4, 10, 1, true)); this.flameGeo.rotateZ(Math.PI / 2); this.flameGeo.translate(-1.2, 0, 0)
    this.glowGeo = keep(new THREE.PlaneGeometry(4.6, 3)); this.glowGeo.rotateX(-Math.PI / 2)
    this.markGeo = keep(new THREE.ConeGeometry(0.42, 0.8, 4)); this.markGeo.rotateX(Math.PI)
    this.glassMat = keep(new THREE.MeshStandardMaterial({ color: '#0d1420', roughness: 0.08, metalness: 0.9 }))
    this.trimMat = keep(new THREE.MeshStandardMaterial({ color: '#17191f', roughness: 0.6, metalness: 0.4 }))
    this.pmrem = new THREE.PMREMGenerator(this.renderer)
    // A lamp that rides with the camera in the menus, so the car on show is never a silhouette.
    this.fill = new THREE.DirectionalLight('#ffffff', 0)
    this.scene.add(this.fill, this.fill.target)
  }

  /** Builds the stadium for a theme and the two sides' colours. */
  setArena(theme, colors) {
    const key = theme.id + colors.join() + (this.quality.level >= 2)
    if (this.arenaKey === key) return
    this.arenaKey = key
    if (this.stadium) { this.scene.remove(this.stadium.group); this.stadium.dispose() }
    for (const l of this.lamps) { this.scene.remove(l); l.material.dispose() }
    this.lamps = []
    const st = this.stadium = buildStadium(theme, colors, this.quality)
    this.scene.add(st.group)
    this.scene.fog = st.fog; this.scene.background = st.background
    for (const [x, y, z, size = 60, color = theme.sun] of st.glows) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.dot, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.75, fog: false }))
      s.position.set(x, y, z); s.scale.setScalar(size); this.scene.add(s); this.lamps.push(s)
    }
    // Reflections come from the sky itself, blurred once.
    if (this.env) this.env.dispose()
    const probe = new THREE.Scene(), skyMesh = st.group.children[0]
    probe.add(skyMesh)
    this.env = this.pmrem.fromScene(probe, 0.04, 1, 1000)
    st.group.add(skyMesh)
    this.scene.environment = this.env.texture
    this.scene.environmentIntensity = theme.id === 'canopy' ? 0.7 : 1.3
    this.theme = theme; this.colors = colors
    this.applyQuality()
  }

  /** list: [{ def, paint, accent, hot, cool, human }] in the same order as the sim's cars. */
  setCars(list) {
    for (const c of this.cars) { this.scene.remove(c.group, c.marker); if (c.tag) this.scene.remove(c.tag); for (const m of c.mats) m.dispose() }
    this.cars = list.map(spec => {
      const parts = carParts(spec.def), group = new THREE.Group(), tilt = new THREE.Group()
      const accent = new THREE.Color(spec.accent)
      const paint = new THREE.MeshStandardMaterial({ color: spec.paint.color, metalness: spec.paint.metal, roughness: spec.paint.rough, emissive: spec.paint.glow ? spec.paint.color : '#000', emissiveIntensity: spec.paint.glow || 0 })
      const glow = new THREE.MeshBasicMaterial({ color: accent.clone().multiplyScalar(1.9) })
      const flame = new THREE.MeshBasicMaterial({ color: spec.cool, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.9, side: THREE.DoubleSide })
      const core = new THREE.MeshBasicMaterial({ color: spec.hot, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.9 })
      const under = new THREE.MeshBasicMaterial({ map: this.dot, color: accent, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.75 })
      const mark = new THREE.MeshBasicMaterial({ color: accent.clone().multiplyScalar(1.5), fog: false })
      const body = new THREE.Mesh(parts.body, paint), glass = new THREE.Mesh(parts.glass, this.glassMat), trim = new THREE.Mesh(parts.trim, this.trimMat), strips = new THREE.Mesh(parts.glow, glow)
      body.castShadow = true; glass.castShadow = true
      const f1 = new THREE.Mesh(this.flameGeo, flame), f2 = new THREE.Mesh(this.flameGeo, core)
      f1.position.set(parts.tail - 0.3, -0.12, 0); f2.position.copy(f1.position); f2.scale.set(0.6, 0.5, 0.5)
      f1.visible = f2.visible = false
      const ug = new THREE.Mesh(this.glowGeo, under); ug.position.y = -0.74; ug.renderOrder = 2
      const marker = new THREE.Mesh(this.markGeo, mark); marker.visible = !spec.human
      tilt.add(body, glass, trim, strips, f1, f2)
      group.add(tilt, ug)
      this.scene.add(group, marker)
      const mats = [paint, glow, flame, core, under, mark]
      let tag = null
      if (spec.name && !spec.human) {
        const map = nameTexture(spec.name, spec.accent), tm = new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false })
        tag = new THREE.Sprite(tm); tag.renderOrder = 9; tag.center.set(0.5, 0)
        mats.push(map, tm)
        this.scene.add(tag)
      }
      return { spec, parts, group, tilt, f1, f2, marker, tag, mats, q: new THREE.Quaternion(), pos: new THREE.Vector3(), lean: 0, squat: 0, burn: 0, fresh: true, hot: new THREE.Color(spec.hot), cool: new THREE.Color(spec.cool), accent }
    })
    this.wheels.count = this.cars.length * 4
  }

  spark(x, y, z, vx, vy, vz, color, size, life, grav = 0) {
    const i = this.pNext; this.pNext = (i + 1) % this.pCount
    this.pPos[i * 3] = x; this.pPos[i * 3 + 1] = y; this.pPos[i * 3 + 2] = z
    this.pVel[i * 3] = vx; this.pVel[i * 3 + 1] = vy; this.pVel[i * 3 + 2] = vz
    this.pCol[i * 3] = color.r; this.pCol[i * 3 + 1] = color.g; this.pCol[i * 3 + 2] = color.b
    this.pLife[i] = this.pMax[i] = life; this.pBase[i] = size; this.pGrav[i] = grav
  }
  burst(x, y, z, color, n, speed, size, life, grav = 12) {
    n = Math.ceil(n * this.quality.particles)
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, b = Math.acos(Math.random() * 2 - 1), s = speed * (0.35 + Math.random() * 0.65)
      this.spark(x, y, z, Math.sin(b) * Math.cos(a) * s, Math.abs(Math.cos(b)) * s, Math.sin(b) * Math.sin(a) * s, color, size * (0.6 + Math.random() * 0.8), life * (0.5 + Math.random() * 0.7), grav)
    }
  }

  /** Things that happened in the sim this step. */
  events(list, sim) {
    for (const e of list) {
      if (e.type === 'hit') {
        const c = this.cars[e.car]
        this.burst(e.x, e.y, e.z, C.copy(c.accent).lerp(WHITE, 0.5), 6 + e.power * 0.7, 6 + e.power * 0.35, 1.2, 0.45)
        this.ballWant.copy(c.accent).lerp(WHITE, 0.35)
        if (sim.cars[e.car].human) this.shake = Math.max(this.shake, Math.min(0.5, e.power / 70))
      } else if (e.type === 'bounce' && e.power > 9) this.burst(e.x, e.y - 1, e.z, C.set('#cfe6ff'), 5, 5, 0.9, 0.35)
      else if (e.type === 'bump') { this.burst(e.x, e.y, e.z, C.set('#ffd9a0'), 10, 9, 1, 0.4); if (sim.cars[e.a].human || sim.cars[e.b].human) this.shake = Math.max(this.shake, 0.3) }
      else if (e.type === 'wreck') {
        this.burst(e.x, e.y + 0.4, e.z, C.set('#ff8a2a'), 60, 20, 2.6, 0.9, 10); this.burst(e.x, e.y + 0.4, e.z, C.copy(this.cars[e.car].accent), 36, 13, 1.8, 0.8, 14); this.burst(e.x, e.y + 0.6, e.z, WHITE, 16, 7, 3.4, 0.3, 0)
        if (sim.cars[e.car].human || sim.cars[e.by].human) this.shake = Math.max(this.shake, 0.8)
      } else if (e.type === 'revive') this.cars[e.car].fresh = true
      else if (e.type === 'land') { const c = sim.cars[e.car]; this.burst(c.x, c.y - 0.6, c.z, C.set('#c9c2b3'), 6, 4, 1.4, 0.5, 2) }
      else if (e.type === 'jump') { const c = sim.cars[e.car]; this.burst(c.x, c.y - 0.5, c.z, C.set(e.second ? '#bfe9ff' : '#c9c2b3'), e.second ? 10 : 5, 4, 1.1, 0.35, 2) }
      else if (e.type === 'dodge') { const c = sim.cars[e.car]; this.burst(c.x, c.y, c.z, C.copy(this.cars[e.car].accent), 12, 7, 1.1, 0.4, 2) }
      else if (e.type === 'pad') { const c = sim.cars[e.car]; this.burst(e.pad.x, 0.8, e.pad.z, C.set(e.pad.big ? '#ffd76a' : '#ffe9a8'), e.pad.big ? 26 : 9, e.pad.big ? 11 : 6, 1.3, 0.55, -3); if (c.human) this.pulse = 1 }
      else if (e.type === 'goal') {
        const color = new THREE.Color(this.colors[e.team])
        this.burst(e.x, e.y, e.z, color, 170, 34, 2.4, 1.6, 9)
        this.burst(e.x, e.y, e.z, WHITE, 80, 20, 1.6, 1.1, 4)
        this.wave.position.set(e.x, Math.max(1, e.y), e.z); this.wave.material.color.copy(color); this.wave.visible = true; this.waveT = 0
        this.wave.lookAt(e.x - Math.sign(e.x), Math.max(1, e.y), e.z)
        // Glitter comes down over the end where it went in.
        const end = Math.sign(e.x), n = Math.ceil(70 * this.quality.particles)
        for (let i = 0; i < n; i++) this.spark(end * (ARENA.hx - Math.random() * 26), 11 + Math.random() * 6, (Math.random() - 0.5) * 44, (Math.random() - 0.5) * 3, -1 - Math.random() * 3, (Math.random() - 0.5) * 3, i % 3 ? C.set(GLITTER[i % GLITTER.length]) : color, 1.5 + Math.random(), 1.8 + Math.random() * 1.4, 4)
        this.shake = 1; this.excite = 1
        this.flash = { side: e.team === 0 ? 1 : 0, amount: 1 }
      } else if (e.type === 'save') this.excite = Math.max(this.excite, 0.5)
      else if (e.type === 'kickoff') { this.ballWant.set('#bfe9ff'); for (const c of this.cars) c.fresh = true }
    }
  }

  /** Places everything between the last two steps. `prev` holds positions from before the latest step. */
  sync(sim, prev, alpha, dt) {
    const t = this.time += dt
    const lerp = (a, b) => a + (b - a) * alpha
    const b = sim.ball, pb = prev.ball
    const bx = lerp(pb.x, b.x), by = lerp(pb.y, b.y), bz = lerp(pb.z, b.z)
    const hide = sim.phase === 'goal'
    this.ball.visible = this.ballGlow.visible = !hide
    this.ball.position.set(bx, by, bz); this.ballGlow.position.set(bx, by, bz)
    const speed = Math.hypot(b.vx, b.vy, b.vz)
    if (speed > 0.2 && !hide) { V.set(b.vz, 0, -b.vx); const l = V.length(); if (l > 0.01) { Q.setFromAxisAngle(V.divideScalar(l), l * dt / BALL_R); this.ball.quaternion.premultiply(Q) } }
    this.ballTint.lerp(this.ballWant, Math.min(1, dt * 6))
    this.ballMat.emissive.copy(this.ballTint); this.ballMat.emissiveIntensity = 1.3 + Math.min(1.6, speed / 22) + Math.sin(t * 5) * 0.12
    this.ballGlow.material.color.copy(this.ballTint); this.ballGlow.material.opacity = 0.16 + Math.min(0.4, speed / 70)
    if (speed > 24 && !hide && Math.random() < this.quality.particles) this.spark(bx, by, bz, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, this.ballTint, 2.6, 0.4)
    // Landing ring
    const over = Math.abs(bx) < ARENA.hx - ARENA.r + 5 && Math.abs(bz) < ARENA.hz - ARENA.r + 2 && !hide
    this.ring.visible = over; this.beam.visible = over && by > 4.5
    if (over) {
      const k = 1 + Math.min(2.2, (by - BALL_R) / 7)
      this.ring.position.set(bx, 0.06, bz); this.ring.scale.setScalar(k); this.ring.material.opacity = 0.75 / k + 0.12
      this.ring.material.color.copy(this.ballTint)
      if (this.beam.visible) { this.beam.position.set(bx, by / 2, bz); this.beam.scale.set(1, by, 1) }
    }

    // Comet tail: each point chases the one before it, so the ribbon bends through the air behind the ball.
    const pts = this.tailPts, tp = this.tailPos, tc = this.tailCol
    if (hide || pts[0].distanceToSquared(this.ball.position) > 64) for (const p of pts) p.copy(this.ball.position)
    pts[0].copy(this.ball.position)
    const follow = 1 - Math.exp(-dt * 34)
    for (let i = 1; i < TAIL; i++) pts[i].lerp(pts[i - 1], follow)
    this.tailOn += ((hide ? 0 : Math.max(0, Math.min(1, (speed - 13) / 20))) - this.tailOn) * Math.min(1, dt * 6)
    this.tail.visible = this.tailOn > 0.03
    if (this.tail.visible) {
      for (let i = 0; i < TAIL; i++) {
        const p = pts[i], k = 1 - i / (TAIL - 1)
        V.subVectors(pts[Math.max(0, i - 1)], pts[Math.min(TAIL - 1, i + 1)])
        V2.subVectors(this.camPos, p)
        V3.crossVectors(V, V2)
        const l = V3.length()
        if (l > 1e-5) V3.multiplyScalar(BALL_R * 0.85 * (0.25 + 0.75 * k) / l); else V3.set(0, 0, 0)
        tp[i * 6] = p.x + V3.x; tp[i * 6 + 1] = p.y + V3.y; tp[i * 6 + 2] = p.z + V3.z
        tp[i * 6 + 3] = p.x - V3.x; tp[i * 6 + 4] = p.y - V3.y; tp[i * 6 + 5] = p.z - V3.z
        const a = this.tailOn * 0.55 * k * k
        tc[i * 6] = tc[i * 6 + 3] = this.ballTint.r * a; tc[i * 6 + 1] = tc[i * 6 + 4] = this.ballTint.g * a; tc[i * 6 + 2] = tc[i * 6 + 5] = this.ballTint.b * a
      }
      this.tail.geometry.attributes.position.needsUpdate = this.tail.geometry.attributes.color.needsUpdate = true
    }

    // Cars
    let w = 0, blob = 0
    const shadowsOff = !this.quality.shadows
    for (let i = 0; i < this.cars.length; i++) {
      const v = this.cars[i], c = sim.cars[i], p = prev.cars[i]
      v.pos.set(lerp(p.x, c.x), lerp(p.y, c.y), lerp(p.z, c.z))
      V.set(c.fx, c.fy, c.fz); V2.set(c.ux, c.uy, c.uz); V3.crossVectors(V, V2)
      M.makeBasis(V, V2, V3); Q.setFromRotationMatrix(M)
      if (v.fresh) { v.q.copy(Q); v.fresh = false } else v.q.slerp(Q, Math.min(1, dt * (c.grounded ? 22 : 30)))
      v.group.position.copy(v.pos); v.group.quaternion.copy(v.q)
      const gone = c.dead > 0
      v.group.visible = !gone
      // Body language: lean in bends, squat under power, tumble in a flip.
      const vf = c.vx * c.fx + c.vy * c.fy + c.vz * c.fz
      const wantLean = c.grounded ? -c.steer * Math.min(1, Math.abs(vf) / 24) * 0.13 : 0
      v.lean += (wantLean - v.lean) * Math.min(1, dt * 9)
      v.squat += (((c.boosting ? 0.07 : 0) + (c.grounded ? 0 : -0.03)) - v.squat) * Math.min(1, dt * 8)
      v.tilt.rotation.set(v.lean, 0, v.squat)
      if (c.flip) {
        const turn = Math.min(1, c.flipT / (TUNE.flipTime * 0.85)), ease = turn * turn * (3 - 2 * turn) * Math.PI * 2
        v.tilt.quaternion.setFromAxisAngle(V.set(c.flip.side, 0, -c.flip.fwd).normalize(), -ease)
      }
      v.tilt.position.y = Math.sin(t * 31 + i) * 0.006 * Math.min(1, Math.abs(vf) / 10)
      // Flame
      v.burn += ((c.boosting && !gone ? 1 : 0) - v.burn) * Math.min(1, dt * 16)
      const on = v.burn > 0.03
      v.f1.visible = v.f2.visible = on
      if (on) {
        const fl = 0.8 + Math.random() * 0.4
        v.f1.scale.set(v.burn * fl * 1.15, v.burn, v.burn); v.f2.scale.set(v.burn * fl * 0.7, v.burn * 0.5, v.burn * 0.5)
        if (c.boosting) {
          const n = this.quality.particles > 0.6 ? 2 : 1
          for (let k = 0; k < n; k++) {
            V.set(v.parts.tail - 0.5, -0.12, 0).applyQuaternion(v.q).add(v.pos)
            const back = 9 + Math.random() * 6
            this.spark(V.x, V.y, V.z, c.vx - c.fx * back + (Math.random() - 0.5) * 2.5, c.vy - c.fy * back + (Math.random() - 0.5) * 2.5, c.vz - c.fz * back + (Math.random() - 0.5) * 2.5, Math.random() < 0.4 ? v.hot : v.cool, 2.2, 0.42)
          }
        }
      }
      // Smoke off the back tyres in a powerslide, dust in hard bends.
      if (c.sliding && !gone && Math.random() < this.quality.particles) for (const side of [-1, 1]) { V.set(-1.2, -0.7, side * 0.95).applyQuaternion(v.q).add(v.pos); this.spark(V.x, V.y, V.z, c.vx * 0.25 + (Math.random() - 0.5) * 2, 1.2 + Math.random(), c.vz * 0.25 + (Math.random() - 0.5) * 2, C.set('#77736b'), 4.2, 0.6, -1.5) }
      else if (c.grounded && Math.abs(c.steer) > 0.75 && Math.abs(vf) > 17 && Math.random() < 0.5 * this.quality.particles) { V.set(-1.2, -0.7, (Math.random() - 0.5) * 2).applyQuaternion(v.q).add(v.pos); this.spark(V.x, V.y, V.z, c.vx * 0.2, 1.5, c.vz * 0.2, C.set('#8a8578'), 3, 0.5, -1) }
      // Flat out: thin white streaks off the back wheels.
      if (c.grounded && vf > 33 && Math.random() < this.quality.particles) for (const side of [-1, 1]) { V.set(-1.3, -0.55, side * 0.95).applyQuaternion(v.q).add(v.pos); this.spark(V.x, V.y, V.z, c.vx * 0.55, c.vy * 0.55, c.vz * 0.55, WHITE, 1.1, 0.22) }
      v.marker.visible = !v.spec.human && !gone
      if (v.tag) {
        const far = this.camPos.distanceTo(v.pos), k = Math.max(0.75, Math.min(3.4, far * 0.042))
        v.tag.visible = far > 5 && !gone
        v.tag.position.set(v.pos.x, v.pos.y + 3.3, v.pos.z); v.tag.scale.set(3.6 * k, 0.9 * k, 1)
        v.tag.material.opacity = far > 70 ? 0.55 : 0.95
      }
      v.marker.position.set(v.pos.x, v.pos.y + 2.6 + Math.sin(t * 4 + i) * 0.12, v.pos.z); v.marker.rotation.y = t * 2
      // Wheels
      for (const wh of v.parts.wheels) {
        V.set(wh.x, wh.y + (c.grounded ? 0 : -0.09), wh.z).applyQuaternion(v.q).add(v.pos)
        Q.copy(v.q)
        if (wh.front) Q.multiply(Q2.setFromAxisAngle(V2.set(0, 1, 0), -c.steer * 0.42))
        Q.multiply(Q2.setFromAxisAngle(Z, -c.wheel))
        M.compose(V, Q, gone ? V3.set(0, 0, 0) : V3.set(wh.r, wh.r, 1))
        this.wheels.setMatrixAt(w++, M)
      }
      if (shadowsOff && !gone && c.y < 9 && Math.abs(c.x) < ARENA.hx) { const k = 1 + c.y * 0.12; M.compose(V.set(v.pos.x, 0.05, v.pos.z), Q.setFromAxisAngle(X, -Math.PI / 2), V3.set(5.2 * k, 5.2 * k, 1)); this.blobs.setMatrixAt(blob++, M) }
    }
    if (shadowsOff && !hide && Math.abs(bx) < ARENA.hx) { const k = 1 + by * 0.1; M.compose(V.set(bx, 0.05, bz), Q.setFromAxisAngle(X, -Math.PI / 2), V3.set(4.6 * k, 4.6 * k, 1)); this.blobs.setMatrixAt(blob++, M) }
    this.wheels.instanceMatrix.needsUpdate = true
    this.blobs.count = blob; this.blobs.instanceMatrix.needsUpdate = true

    // Pads fade out when taken and swell back.
    let orb = 0
    for (let i = 0; i < sim.pads.length; i++) {
      const p = sim.pads[i], want = p.wait > 0 ? 0.12 : 1
      this.padLevel[i] += (want - this.padLevel[i]) * Math.min(1, dt * 6)
      const k = this.padLevel[i], size = (p.big ? 3.6 : 2) * (1 + Math.sin(t * 3 + i) * 0.05)
      M.compose(V.set(p.x, 0.07, p.z), Q.identity(), V3.set(size, 1, size)); this.pads.setMatrixAt(i, M)
      this.pads.setColorAt(i, C.set(p.big ? '#ffb42e' : '#ffe08a').multiplyScalar(k * (p.big ? 1.1 : 0.8)))
      if (p.big) { M.compose(V.set(p.x, 1.5 + Math.sin(t * 2 + i) * 0.2, p.z), Q.setFromAxisAngle(V2.set(0, 1, 0), t + i), V3.setScalar(k > 0.5 ? k : 0.001)); this.orbs.setMatrixAt(orb++, M) }
    }
    this.pads.instanceMatrix.needsUpdate = true; this.pads.instanceColor.needsUpdate = true; this.orbs.instanceMatrix.needsUpdate = true
  }

  /** A car alone on the centre spot, for the menus and the garage. */
  showcase(dt) {
    this.time += dt
    this.ball.visible = this.ballGlow.visible = this.ring.visible = this.beam.visible = this.tail.visible = false
    this.blobs.count = 0
    let w = 0
    this.cars.forEach((v, i) => {
      v.pos.set(i * 5.5 - (this.cars.length - 1) * 2.75, TUNE.ride, 0)
      v.q.setFromAxisAngle(V.set(0, 1, 0), 0.5)
      v.group.position.copy(v.pos); v.group.quaternion.copy(v.q); v.tilt.rotation.set(0, 0, 0)
      v.f1.visible = v.f2.visible = false; v.marker.visible = false; if (v.tag) v.tag.visible = false
      for (const wh of v.parts.wheels) { V.set(wh.x, wh.y, wh.z).applyQuaternion(v.q).add(v.pos); M.compose(V, v.q, V3.set(wh.r, wh.r, 1)); this.wheels.setMatrixAt(w++, M) }
    })
    this.wheels.instanceMatrix.needsUpdate = true
    for (let i = 0; i < PADS.length; i++) { const p = PADS[i]; M.compose(V.set(p.x, 0.07, p.z), Q.identity(), V3.set(p.big ? 3.6 : 2, 1, p.big ? 3.6 : 2)); this.pads.setMatrixAt(i, M); this.pads.setColorAt(i, C.set(p.big ? '#ffb42e' : '#ffe08a')) }
    this.pads.instanceMatrix.needsUpdate = true; this.pads.instanceColor.needsUpdate = true
  }

  /** Moves the camera and draws. */
  draw(dt, sim) {
    const cam = this.camera, calm = this.ctx.settings.reducedMotion
    let fov = 62
    if (this.mode === 'menu' || !sim) {
      this.orbit += dt * 0.16
      const rad = this.close ? 8.5 : 12, h = this.close ? 2.6 : 3.6
      V.set(Math.cos(this.orbit) * rad, h, Math.sin(this.orbit) * rad)
      this.camPos.lerp(V, Math.min(1, dt * 3)); this.camLook.lerp(V2.set(0, 0.9, 0), Math.min(1, dt * 4)); this.camUp.set(0, 1, 0)
      fov = 46
      this.fill.intensity = 2.4; this.fill.position.copy(this.camPos).add(V3.set(0, 4, 0)); this.fill.target.position.set(0, 0.5, 0)
    } else {
      this.fill.intensity = 0
      const v = this.cars[this.focus], c = sim.cars[this.focus], b = this.ball.position
      const speed = Math.hypot(c.vx, c.vy, c.vz)
      const wall = 1 - Math.max(0, Math.min(1, (c.uy - 0.3) / 0.6))
      if (this.mode === 'replay') {
        // A camera on the touchline near the goal, turning to follow the ball and closing in as it comes.
        const f = this.film
        V.set(f.x * (ARENA.hx - 17), 6, f.side * (ARENA.hz - 9))
        V2.copy(b).lerp(v0(this.cars, sim, b), 0.12); V2.y = Math.max(1.2, V2.y * 0.85)
        const far = V.distanceTo(V2)
        fov = Math.max(20, Math.min(52, Math.atan(11 / Math.max(6, far)) * 114.6))
      } else if (sim.phase === 'over') {
        this.orbit += dt * 0.5
        V.set(v.pos.x + Math.cos(this.orbit) * 10, v.pos.y + 4, v.pos.z + Math.sin(this.orbit) * 10); V2.copy(v.pos)
      } else if (this.ballCam && sim.phase !== 'goal') {
        V3.set(b.x - v.pos.x, 0, b.z - v.pos.z)
        const far = V3.length()
        if (far > 2.5) this.camDir.lerp(V3.divideScalar(far), Math.min(1, dt * 7)).normalize()
        const lift = Math.max(0, Math.min(1, (b.y - v.pos.y) / 14))
        V.copy(v.pos).addScaledVector(this.camDir, -(9.6 - lift * 1.2)).add(V2.set(0, 3.6 - lift * 0.7 + wall * 1.5, 0))
        V2.copy(v.pos).lerp(b, Math.min(0.35, 6 / Math.max(far, 1))); V2.y += 1.5 + lift * 1.1   // the car stays in the picture when the ball is overhead
      } else {
        V3.set(c.fx, c.fy * 0.4, c.fz).normalize()
        this.camDir.lerp(V3, Math.min(1, dt * 5)).normalize()
        V.copy(v.pos).addScaledVector(this.camDir, -9.2).add(V2.set(c.ux * wall * 3, 3.4 * (1 - wall) + c.uy * wall * 3, c.uz * wall * 3))
        V2.copy(v.pos).addScaledVector(this.camDir, 7); V2.y += 1.4
      }
      if (this.mode !== 'replay' && sim.phase === 'countdown' && sim.kickoffs === 1 && !sim.practice && !calm) {
        // Before the first kickoff the camera sweeps in from high over the pitch.
        let k = Math.max(0, Math.min(1, (sim.timer - 0.7) / 2.2)); k = k * k * (3 - 2 * k)
        const a = Math.atan2(v.pos.z, v.pos.x) + k * 1.3
        V.lerp(V3.set(Math.cos(a) * 36, 12, Math.sin(a) * 22), k); V2.lerp(V3.set(0, 2, 0), k * 0.85)
      }
      surface(V.x, V.y, V.z, S)
      if (S.d < 1.2) V.addScaledVector(V3.set(S.nx, S.ny, S.nz), 1.2 - S.d)   // keep the camera inside the glass
      if (V.y < 1) V.y = 1
      if (this.cut) { this.camPos.copy(V); this.camLook.copy(V2); this.camUp.set(0, 1, 0); this.cut = false }
      this.camPos.lerp(V, Math.min(1, dt * 9)); this.camLook.lerp(V2, Math.min(1, dt * 11))
      this.camUp.lerp(V3.set(0, 1, 0), Math.min(1, dt * 5)).normalize()
      if (this.mode !== 'replay') fov = 62 + (calm ? 0 : Math.min(11, Math.max(0, speed - 22) * 0.8))
    }
    const aspect = this.ctx.view.w / this.ctx.view.h
    if (aspect < 1.25) fov += (1.25 - aspect) * 34
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 5); cam.updateProjectionMatrix() }
    cam.position.copy(this.camPos)
    if (this.shake > 0.01 && !calm) { const s = this.shake * 0.45; cam.position.x += (Math.random() - 0.5) * s; cam.position.y += (Math.random() - 0.5) * s; cam.position.z += (Math.random() - 0.5) * s }
    this.shake *= Math.exp(-dt * 6)
    cam.up.copy(this.camUp); cam.lookAt(this.camLook)
    // In the menus the car stands to the right of the buttons.
    const shift = this.mode === 'menu' && aspect > 1.2 ? 0.2 : 0
    if (shift !== this.shift) { this.shift = shift; const { w, h } = this.ctx.view; if (shift) cam.setViewOffset(w, h, -w * shift, 0, w, h); else cam.clearViewOffset() }

    // Sparks
    const n = this.pCount, pos = this.pPos, vel = this.pVel, tint = this.pTint
    for (let i = 0; i < n; i++) {
      if (this.pLife[i] <= 0) { this.pSize[i] = 0; continue }
      this.pLife[i] -= dt
      const k = Math.max(0, this.pLife[i] / this.pMax[i])
      vel[i * 3 + 1] -= this.pGrav[i] * dt
      pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt
      if (pos[i * 3 + 1] < 0.1 && this.pGrav[i] > 0) { pos[i * 3 + 1] = 0.1; vel[i * 3 + 1] *= -0.4 }
      tint[i * 4] = this.pCol[i * 3]; tint[i * 4 + 1] = this.pCol[i * 3 + 1]; tint[i * 4 + 2] = this.pCol[i * 3 + 2]; tint[i * 4 + 3] = k
      this.pSize[i] = this.pBase[i] * (0.5 + 0.5 * k)
    }
    const g = this.sparks.geometry
    g.attributes.position.needsUpdate = g.attributes.tint.needsUpdate = g.attributes.size.needsUpdate = true
    if (this.wave.visible) { this.waveT += dt; const k = this.waveT / 0.9; this.wave.scale.setScalar(1 + k * 46); this.wave.material.opacity = Math.max(0, 0.9 * (1 - k)); if (k >= 1) this.wave.visible = false }
    this.excite *= Math.exp(-dt * 0.45)
    if (this.flash) { this.flash.amount *= Math.exp(-dt * 1.2); if (this.flash.amount < 0.02) this.flash = null }
    if (this.stadium) this.stadium.tick(this.time, calm ? this.excite * 0.3 : this.excite, calm ? null : this.flash)
    this.renderer.render(this.scene, cam)
  }

  applyQuality() {
    const q = this.quality
    this.pCount = Math.floor(MAXP * Math.max(0.3, q.particles))
    this.renderer.shadowMap.enabled = q.shadows
    if (this.stadium) this.stadium.setShadows(q.shadows, q.level >= 3 ? 2048 : 1024)
    this.blobs.visible = !q.shadows
    this.sparkMat.uniforms.scale.value = this.ctx.view.h * this.ctx.view.dpr * 0.4
  }
  setQuality(q) { this.quality = q; this.applyQuality(); this.resize(this.ctx.view) }
  resize(view) { this.shift = null; this.camera.clearViewOffset(); applyView(this.renderer, this.camera, view); this.sparkMat.uniforms.scale.value = view.h * view.dpr * 0.4 }

  destroy() {
    for (const c of this.cars) for (const m of c.mats) m.dispose()
    for (const l of this.lamps) l.material.dispose()
    if (this.stadium) this.stadium.dispose()
    if (this.env) this.env.dispose()
    this.pmrem.dispose()
    for (const x of this.trash) x.dispose()
    for (const m of this.wheels.material) m.dispose()
    disposeCars()
    this.renderer.dispose()
  }
}
