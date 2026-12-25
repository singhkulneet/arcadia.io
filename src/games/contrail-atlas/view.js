// The picture: sky, land, clouds, towns, the aeroplane and the camera that follows it.
import * as THREE from 'three'
import { createRenderer, applyView } from '../../core/gfx.js'
import { skyUniforms, setSky, createSkyDome, noiseTexture, TIMES, WEATHER } from './sky.js'
import { Terrain } from './terrain.js'
import { Clouds } from './clouds.js'
import { Life } from './life.js'
import { Effects } from './effects.js'
import { Scenery } from './scenery.js'
import { buildCraft } from './craft.js'
import { STEP } from './sim.js'

export const CAMERAS = [['chase', 'Chase'], ['cockpit', 'Cockpit'], ['wing', 'Wing'], ['flyby', 'Fly-by']]
const clamp = (v, a, b) => v < a ? a : v > b ? b : v

export class View {
  constructor(ctx) {
    this.ctx = ctx
    const r = this.renderer = createRenderer(ctx, { antialias: ctx.quality.level >= 1 && ctx.view.dpr <= 2 })
    r.shadowMap.enabled = false
    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(58, 1, 1, 420000)
    this.sky = skyUniforms(); this.noise = noiseTexture()
    this.dome = createSkyDome(this.sky); this.scene.add(this.dome)
    this.terrain = new Terrain(this.sky, this.noise, ctx.quality); this.scene.add(this.terrain.group)
    this.clouds = new Clouds(this.sky, this.noise, ctx.quality); this.scene.add(this.clouds.group)
    this.scenery = new Scenery(this.sky, this.noise); this.scene.add(this.scenery.group)
    this.life = new Life(this.sky); this.scene.add(this.life.group)
    this.effects = new Effects(this.sky); this.scene.add(this.effects.group)
    this.sunLight = new THREE.DirectionalLight(0xffffff, 1); this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1)
    this.scene.add(this.sunLight, this.sunLight.target, this.hemi)
    this.pmrem = new THREE.PMREMGenerator(r); this.envScene = new THREE.Scene(); this.envScene.add(new THREE.Mesh(this.dome.geometry, this.dome.material))
    this.time = TIMES[2]; this.weather = WEATHER[1]; this.clock = 0
    this.shadow = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -20 }))
    this.shadow.renderOrder = -3; this.scene.add(this.shadow)
    // rings to fly through
    this.ringGeo = new THREE.TorusGeometry(1, 0.03, 8, 48); this.rings = []
    this.ringMat = [0xffd75a, 0x7fe3ff, 0x9dffb0].map(c => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }))
    this.mode = 'chase'; this.orbit = { yaw: 0, pitch: 0, idle: 9 }; this.fwd = new THREE.Vector3(0, 0, -1); this.flybyAt = null
    this.eye = new THREE.Vector3(); this.look = new THREE.Vector3(); this.pos = new THREE.Vector3(); this.quat = new THREE.Quaternion(); this.up = new THREE.Vector3(0, 1, 0)
    this.setSky(this.time, this.weather)
  }

  setSky(time, weather) {
    this.time = time; this.weather = weather
    const s = this.state = setSky(this.sky, time, weather)
    this.sunLight.color.setRGB(...s.sun.map(v => v / 2.1)); this.sunLight.intensity = 2.1 * Math.PI
    this.hemi.color.copy(this.sky.uAmbient.value); this.hemi.groundColor.copy(this.sky.uAmbient.value).multiplyScalar(0.45); this.hemi.intensity = Math.PI
    this.renderer.toneMappingExposure = 1.0 + 0.9 * s.night
    if (this.env) this.env.dispose()
    this.env = this.pmrem.fromScene(this.envScene, 0, 0.1, 10); this.scene.environment = this.env.texture; this.scene.environmentIntensity = 0.9
    if (this.world) { this.terrain.bakeShade(this.sky.uLight.value); this.layClouds() }
  }

  setWorld(world) {
    this.world = world; this.terrain.setWorld(world); this.terrain.bakeShade(this.sky.uLight.value)
    this.scenery.build(world, this.ctx.quality); this.life.build(world, this.ctx.quality)
    this.layClouds(); this.flybyAt = null
  }
  /** High above a floor of cloud, with the land put away: the crossing between two places. */
  setCruise(alt) { const on = alt != null; this.cruising = on; this.terrain.group.visible = this.scenery.group.visible = this.life.group.visible = !on; this.clouds.setDeck(on ? alt - 900 : null); if (on) this.clouds.lay({ cover: 0.55, base: alt - 1000, seed: 5, dark: 0, high: 0.5 }); else if (this.world) this.layClouds() }
  layClouds() { const w = this.weather, a = this.world.airports[0]; this.clouds.lay({ cover: w.cloud, base: a.elev + (w.dark ? 900 : 1500) + Math.min(1800, Math.max(0, this.world.top - a.elev) * 0.25), seed: Math.round(a.x) + 11, dark: w.dark || 0, high: w.high }) }

  setPlane(P) {
    if (this.craft) { this.scene.remove(this.craft.group); this.craft.dispose() }
    this.craft = buildCraft(P); this.scene.add(this.craft.group); this.shadow.geometry = this.craft.shadowGeo; this.plane = P
  }

  /** Rings: [{ x, y, z, r, kind: 0 next, 1 later, 2 guide }], each facing the one before. */
  setRings(list) {
    for (const m of this.rings) this.scene.remove(m)
    this.rings = list.map((g, i) => {
      const m = new THREE.Mesh(this.ringGeo, this.ringMat[g.kind]); m.position.set(g.x, g.y, g.z); m.scale.setScalar(g.r)
      const p = list[i - 1] || g.from || { x: g.x, y: g.y, z: g.z + 1 }; m.lookAt(p.x, g.flat ? g.y : p.y, p.z)
      m.userData.kind = g.kind; this.scene.add(m); return m
    })
  }

  resize(view) { applyView(this.renderer, this.camera, view); this.baseFov = this.camera.fov = view.portrait ? 80 : 58; this.camera.updateProjectionMatrix() }
  setQuality(q) { this.terrain.setQuality(q); this.clouds.setQuality(q); if (this.world) { this.scenery.build(this.world, q); this.life.build(this.world, q) } }
  nextCamera() { const i = CAMERAS.findIndex(c => c[0] === this.mode); this.mode = CAMERAS[(i + 1) % CAMERAS.length][0]; this.orbit.yaw = this.orbit.pitch = 0; this.flybyAt = null; return CAMERAS.find(c => c[0] === this.mode)[1] }

  /** Drag the view round the aeroplane. It drifts back after a moment. */
  lookBy(dx, dy) { if (!dx && !dy) return; this.orbit.yaw -= dx * 0.006; this.orbit.pitch = clamp(this.orbit.pitch + dy * 0.005, -1.2, 1.3); this.orbit.idle = 0 }

  /** Place the aeroplane and the camera for a flight. alpha: how far between two steps this frame falls. */
  follow(f, alpha, dt, still = false) {
    const back = (1 - alpha) * STEP, c = this.craft, o = this.orbit
    this.pos.set(f.x - f.vx * back, f.y - f.vy * back, f.z - f.vz * back); this.quat.set(f.q[0], f.q[1], f.q[2], f.q[3])
    c.group.position.copy(this.pos); c.group.quaternion.copy(this.quat)
    o.idle += dt
    if (o.idle > 2.5 && this.mode !== 'wing' && !still) { const k = Math.exp(-dt * 2.5); o.yaw *= k; o.pitch *= k }
    const size = c.size, fx = f.f[0], fy = f.f[1], fz = f.f[2]
    // a forward direction that follows the aeroplane a little late, so turns can be seen
    const want = new THREE.Vector3(fx, fy * 0.45, fz).normalize(); this.fwd.lerp(want, 1 - Math.exp(-dt * 3.2)).normalize()
    let near = 1
    c.group.visible = true
    if (this.mode === 'cockpit') {
      this.eye.copy(c.eye).applyQuaternion(this.quat).add(this.pos)
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-o.pitch * 0.8 - 0.06, o.yaw, 0, 'YXZ'))
      this.camera.position.copy(this.eye); this.camera.quaternion.copy(this.quat).multiply(q); near = 0.25
    } else {
      if (this.mode === 'flyby') {
        if (!this.flybyAt || this.flybyAt.distanceTo(this.pos) > Math.max(700, f.tas * 9)) { const side = this.flybyAt && Math.random() < 0.5 ? -1 : 1; this.flybyAt = new THREE.Vector3(f.x + f.vx * 5 - f.f[2] * size * 2.2 * side, 0, f.z + f.vz * 5 + f.f[0] * size * 2.2 * side); this.flybyAt.y = Math.max(f.y + f.vy * 5 - size * 0.5, this.world.surface(this.flybyAt.x, this.flybyAt.z) + 2.5) }
        this.eye.copy(this.flybyAt); this.look.copy(this.pos)
      } else {
        const wing = this.mode === 'wing', dist = (size * (wing ? 1.25 : 1.75) + 5) * (this.zoom || 1), yaw = o.yaw + (wing ? 1.15 : 0), pitch = o.pitch + (wing ? 0.1 : 0.2)
        const dir = this.fwd.clone().multiplyScalar(-1); dir.y = 0; dir.normalize(); dir.applyAxisAngle(this.up, yaw)
        this.eye.copy(this.pos).addScaledVector(dir, dist * Math.cos(pitch)); this.eye.y += dist * Math.sin(pitch) - this.fwd.y * dist * 0.55
        this.look.copy(this.pos).addScaledVector(this.fwd, o.idle > 2.5 && !wing ? size * 1.2 : 0); this.look.y += size * 0.12
      }
      const floor = this.cruising ? -1e9 : this.world.surface(this.eye.x, this.eye.z) + 1.6; if (this.eye.y < floor) this.eye.y = floor
      this.camera.position.copy(this.eye); this.camera.lookAt(this.look)
      if (this.mode === 'flyby') { const d = this.eye.distanceTo(this.pos); this.camera.fov = clamp(2 * Math.atan(size * 2.2 / d) * 57.3, 9, 58); this.camera.updateProjectionMatrix() } else if (this.camera.fov !== this.baseFov) { this.camera.fov = this.baseFov; this.camera.updateProjectionMatrix() }
    }
    if (f.shake > 0.02 && !this.ctx.settings.reducedMotion && !still) { const s = f.shake * 0.05; this.camera.position.x += (Math.random() - 0.5) * s; this.camera.position.y += (Math.random() - 0.5) * s }
    if (this.camera.near !== near) { this.camera.near = near; this.camera.updateProjectionMatrix() }
    const camDist = this.camera.position.distanceTo(this.pos)
    c.pose(f, dt, this.clock, this.state.night, camDist)
    // the shadow on the ground, along the light
    const L = this.sky.uLight.value, g = this.world.surface(f.x, f.z), h = f.y - g
    const sh = this.shadow; sh.visible = L.y > 0.08 && h < 900 && !this.cruising
    if (sh.visible) { const t = h / L.y, sx = f.x - L.x * t, sz = f.z - L.z * t; sh.position.set(sx, this.world.surface(sx, sz) + 0.12, sz); sh.rotation.y = -f.heading; sh.material.opacity = 0.5 * (1 - h / 900) * (1 - this.state.night * 0.7) * Math.min(1, this.sky.uSunCol.value.r) }
  }

  draw(dt, gateIndex = -1) {
    this.clock += dt
    this.sky.uTime.value = this.clock
    this.drift = this.drift || new THREE.Vector2(); this.drift.x += dt * 14; this.drift.y += dt * 6
    this.sky.uDrift.value.copy(this.drift)
    const c = this.camera
    c.updateMatrixWorld()
    this.terrain.update(c.position)
    this.clouds.update(c.position, dt)
    this.scenery.update(c.position, this.ctx.view.dpr * this.ctx.view.h / 720); this.life.update(this.ctx.view.dpr * this.ctx.view.h / 720, this.state.night)
    const pulse = 1 + 0.06 * Math.sin(this.clock * 5)
    this.rings.forEach((m, i) => { if (m.userData.kind === 2) return; m.visible = i >= gateIndex && i < gateIndex + 4; m.material = this.ringMat[i === gateIndex ? 0 : 1]; if (i === gateIndex) m.scale.setScalar(m.userData.r0 = (m.userData.r0 || m.scale.x)) ; m.scale.setScalar((m.userData.base = m.userData.base || m.scale.x) * (i === gateIndex ? pulse : 1)) })
    this.sunLight.position.copy(this.sky.uLight.value).multiplyScalar(1000).add(c.position); this.sunLight.target.position.copy(c.position); this.sunLight.target.updateMatrixWorld()
    this.renderer.render(this.scene, c)
  }

  destroy() {
    if (this.craft) this.craft.dispose(); if (this.env) this.env.dispose(); this.pmrem.dispose()
    this.clouds.dispose(); this.scenery.dispose(); this.life.dispose(); this.effects.dispose(); this.terrain.dispose(); this.noise.dispose(); this.dome.geometry.dispose(); this.dome.material.dispose()
    this.ringGeo.dispose(); this.ringMat.forEach(m => m.dispose()); this.shadow.material.dispose(); this.renderer.dispose()
  }
}
