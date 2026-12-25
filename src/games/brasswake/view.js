// Brasswake's picture: the map, soldiers, the gun in your hands and every flash, puff and tracer. three.js only; no rules here.
import * as THREE from 'three'
import { createRenderer, applyView } from '../../core/gfx.js'
import { makeTextures, buildMap, buildGround, buildParts, buildGun, buildKnife, buildArm, Mesher } from './build3d.js'
import { weapon, PLAYER, KNIFE, ZTYPES, PERKS, POWERUPS } from './data.js'
import { fixtures } from './world.js'

const CAP = 56, PARTS = 700, TRACERS = 40, DECALS = 72
const V = () => new THREE.Vector3(), M = () => new THREE.Matrix4()
const E = new THREE.Euler(0, 0, 0, 'YXZ'), Q = new THREE.Quaternion(), P = V(), S = V(), L = M(), ID = M()
const R0 = M(), A0 = M(), B0 = M(), C0 = M(), D0 = M(), F0 = M()
const v1 = V(), v2 = V(), v3 = V(), col = new THREE.Color()
function mul(out, parent, x, y, z, rx = 0, ry = 0, rz = 0, s = 1, sy = s, sz = s) { E.set(rx, ry, rz); Q.setFromEuler(E); P.set(x, y, z); S.set(s, sy, sz); L.compose(P, Q, S); return out.multiplyMatrices(parent, L) }
const lerp = (a, b, t) => a + (b - a) * t
const ease = t => t * t * (3 - 2 * t)

const ALLY = { cloth: '#57788f', helm: '#2f95dd' }, FOE = { cloth: '#94583f', helm: '#e2492c' }
const ZCOL = { shambler: ['#5f6a55', '#93a886'], sprinter: ['#6f4a44', '#b09a86'], bloater: ['#7d7a3e', '#b9c06a'], brute: ['#3d3f47', '#7d8a84'] }

const SKY_V = 'varying vec3 d; void main(){ d = normalize(position); vec4 p = modelViewMatrix * vec4(position, 0.0); gl_Position = (projectionMatrix * vec4(p.xyz, 1.0)).xyww; }'
const SKY_F = `varying vec3 d; uniform vec3 top, mid, low, sunDir, sunCol; uniform float night;
float h(vec3 p){ return fract(sin(dot(floor(p), vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
void main(){ float y = d.y; vec3 c = y > 0.0 ? mix(mid, top, pow(clamp(y * 1.5, 0.0, 1.0), 0.7)) : low; c = mix(low, c, smoothstep(-0.02, 0.22, y));
float s = max(dot(normalize(d), sunDir), 0.0); c += sunCol * (pow(s, 600.0) * 3.0 + pow(s, 24.0) * 0.35 + pow(s, 4.0) * 0.12);
if (night > 0.5) { float st = h(d * 260.0); c += vec3(step(0.9972, st)) * smoothstep(0.05, 0.4, y) * 0.9; }
gl_FragColor = vec4(c, 1.0); }`
const PT_V = 'attribute vec4 tint; attribute float size; varying vec4 c; uniform float scale; void main(){ c = tint; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = min(380.0, size * scale / max(0.1, -mv.z)); gl_Position = projectionMatrix * mv; }'
const PT_F = 'varying vec4 c; uniform sampler2D map; void main(){ float a = texture2D(map, gl_PointCoord).a; float o = abs(c.a); gl_FragColor = vec4(c.rgb * a * o, c.a > 0.0 ? a * o : 0.0); }'

export class View {
  constructor(ctx) {
    this.ctx = ctx
    const r = this.renderer = createRenderer(ctx)
    r.autoClear = false; r.shadowMap.type = THREE.PCFShadowMap; r.toneMappingExposure = 1
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(72, 1, 0.07, 420); this.camera.rotation.order = 'YXZ'
    this.gunScene = new THREE.Scene(); this.gunCam = new THREE.PerspectiveCamera(52, 1, 0.01, 6)
    this.tex = makeTextures(); this.level = ctx.quality.level; this.q = ctx.quality
    this.mats = new Map(); this.world = null; this.t = 0; this.shake = 0; this.eyeY = 0; this.kick = 0; this.sway = { x: 0, y: 0 }; this.land = 0
    this.corpses = []; this.guns = new Map(); this.curGun = null; this.flashT = 0; this.beamT = 0; this.hitDist = 30
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 14), new THREE.ShaderMaterial({ vertexShader: SKY_V, fragmentShader: SKY_F, side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false, uniforms: { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sunDir: { value: V() }, sunCol: { value: new THREE.Color() }, night: { value: 0 } } }))
    this.sky.frustumCulled = false; this.sky.renderOrder = -10; this.scene.add(this.sky)
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1); this.sun = new THREE.DirectionalLight(0xffffff, 2); this.scene.add(this.hemi, this.sun, this.sun.target)
    this.flash = new THREE.PointLight(0xffc880, 0, 16, 1.6); this.scene.add(this.flash)
    this.torch = new THREE.SpotLight(0xdfe8ff, 0, 34, 0.5, 0.6, 1.2); this.scene.add(this.torch, this.torch.target)
    this.gunHemi = new THREE.HemisphereLight(0xffffff, 0x555555, 1.1); this.gunSun = new THREE.DirectionalLight(0xffffff, 1.6); this.gunSun.position.set(-0.6, 1, 0.5); this.gunScene.add(this.gunHemi, this.gunSun)
    this.scene.fog = new THREE.FogExp2(0xffffff, 0.01)

    // soldiers and the dead: every body part is one draw call, however many there are
    this.partGeo = buildParts(); this.inst = {}
    this.bodyMat = new THREE.MeshLambertMaterial({ vertexColors: true })
    for (const k in this.partGeo) { const im = new THREE.InstancedMesh(this.partGeo[k], this.bodyMat, CAP); im.frustumCulled = false; im.castShadow = true; im.count = 0; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.setColorAt(0, col.set('#fff')); this.inst[k] = im; this.scene.add(im) }

    // particles: dust, sparks, smoke, blood and fire in one cloud of points
    const pg = this.pGeo = new THREE.BufferGeometry()
    this.pPos = new Float32Array(PARTS * 3); this.pTint = new Float32Array(PARTS * 4); this.pSize = new Float32Array(PARTS)
    pg.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3).setUsage(THREE.DynamicDrawUsage)); pg.setAttribute('tint', new THREE.BufferAttribute(this.pTint, 4).setUsage(THREE.DynamicDrawUsage)); pg.setAttribute('size', new THREE.BufferAttribute(this.pSize, 1).setUsage(THREE.DynamicDrawUsage))
    this.pMat = new THREE.ShaderMaterial({ vertexShader: PT_V, fragmentShader: PT_F, uniforms: { map: { value: this.tex.dot }, scale: { value: 600 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor })
    this.points = new THREE.Points(pg, this.pMat); this.points.frustumCulled = false; this.points.renderOrder = 5; this.scene.add(this.points)
    this.ps = []; for (let i = 0; i < PARTS; i++) this.ps.push({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 1, grow: 0, r: 1, g: 1, b: 1, a: 1, grav: 0, drag: 0 })
    this.pNext = 0

    this.tracers = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), TRACERS)
    this.tracers.frustumCulled = false; this.tracers.count = 0; this.tracers.setColorAt(0, col.set('#fff')); this.scene.add(this.tracers); this.tr = []
    this.decals = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.2, 0.2), new THREE.MeshBasicMaterial({ map: this.tex.hole, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), DECALS)
    this.decals.frustumCulled = false; this.decals.count = 0; this.scene.add(this.decals); this.dNext = 0
    this.marks = new THREE.InstancedMesh(new THREE.ConeGeometry(0.11, 0.2, 4), new THREE.MeshBasicMaterial({ color: 0x4ab8ff, fog: false, depthTest: false, transparent: true, opacity: 0.85 }), 12)
    this.marks.frustumCulled = false; this.marks.count = 0; this.marks.renderOrder = 6; this.scene.add(this.marks)

    // things that fly or lie about
    this.shellMeshes = []
    const fragGeo = new THREE.SphereGeometry(0.07, 8, 6), rocketGeo = new THREE.ConeGeometry(0.06, 0.4, 8); rocketGeo.rotateX(-Math.PI / 2)
    this.smallMat = new THREE.MeshLambertMaterial({ color: 0x39452f })
    for (let i = 0; i < 10; i++) { const a = new THREE.Mesh(fragGeo, this.smallMat), b = new THREE.Mesh(rocketGeo, this.smallMat); a.visible = b.visible = false; this.scene.add(a, b); this.shellMeshes.push([a, b]) }
    this.dropGeo = new THREE.OctahedronGeometry(0.28); this.dropMeshes = []
    for (let i = 0; i < 5; i++) { const d = new THREE.Mesh(this.dropGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false })); d.visible = false; this.scene.add(d); this.dropMeshes.push(d) }

    // the gun in hand
    this.gunRoot = new THREE.Group(); this.gunScene.add(this.gunRoot)
    this.gunMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.12 }); this.glowMat = new THREE.MeshBasicMaterial({ vertexColors: true })
    this.armMat = new THREE.MeshLambertMaterial({ vertexColors: true, color: ALLY.cloth })
    this.gunMesh = new THREE.Mesh(new THREE.BufferGeometry(), this.gunMat); this.gunGlow = new THREE.Mesh(new THREE.BufferGeometry(), this.glowMat)
    const armGeo = this.armGeo = buildArm(); this.armL = new THREE.Mesh(armGeo, this.armMat); this.armR = new THREE.Mesh(armGeo, this.armMat)
    this.knife = new THREE.Mesh(buildKnife(), this.gunMat); this.knife.visible = false
    this.muzzle = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.26), new THREE.MeshBasicMaterial({ map: this.tex.flash, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false })); this.muzzle.visible = false
    this.beam = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 1), new THREE.MeshBasicMaterial({ color: 0x7fd8ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })); this.beam.visible = false
    this.gunRoot.add(this.gunMesh, this.gunGlow, this.armL, this.armR, this.muzzle, this.beam); this.gunScene.add(this.knife)
    this.setQuality(ctx.quality)
  }

  mat(name) {
    const fine = this.level >= 2, key = name + (fine ? 'f' : 'c')
    if (this.mats.has(key)) return this.mats.get(key)
    let m
    if (name === 'leaf') m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })
    else if (fine) m = new THREE.MeshStandardMaterial({ map: this.tex[name], vertexColors: true, roughness: name === 'metal' || name === 'container' || name === 'panel' ? 0.55 : 0.94, metalness: name === 'metal' || name === 'container' ? 0.35 : 0 })
    else m = new THREE.MeshLambertMaterial({ map: this.tex[name], vertexColors: true })
    this.mats.set(key, m); return m
  }

  /** Builds a map. mood 'night' is for Deadwake. */
  setMap(map, mode) {
    this.clearWorld()
    const night = mode === 'zom', g = this.world = new THREE.Group(); this.map = map; this.night = night; this.mode = mode
    const fx = night ? fixtures(map) : []
    const built = buildMap(map)
    this.worldMeshes = []
    for (const k in built.geos) { const m = new THREE.Mesh(built.geos[k], this.mat(k)); m.userData.mat = k; m.castShadow = true; m.receiveShadow = true; g.add(m); this.worldMeshes.push(m) }
    const ground = new THREE.Mesh(buildGround(map), this.mat(map.ground)); ground.userData.mat = map.ground; ground.receiveShadow = true; g.add(ground); this.worldMeshes.push(ground)
    // lamps: a post, a bulb and a soft halo
    const lm = new Mesher(), bulbs = new Mesher(), sph = new THREE.SphereGeometry(0.5, 8, 6), steel = new THREE.Color('#3a3f45')
    this.halos = []
    for (const l of map.lamps) { lm.box({ x0: l.x - 0.05, x1: l.x + 0.05, z0: l.z - 0.05, z1: l.z + 0.05, y0: 0, y1: l.y }, steel, 2, 1); lm.box({ x0: l.x - 0.22, x1: l.x + 0.22, z0: l.z - 0.22, z1: l.z + 0.22, y0: l.y, y1: l.y + 0.06 }, steel, 2, 1); bulbs.geo(sph, new THREE.Matrix4().makeTranslation(l.x, l.y - 0.08, l.z).scale(v1.set(0.26, 0.2, 0.26)), new THREE.Color(l.color)); this.halos.push(l) }
    for (const b of built.glow) { const c = new THREE.Color(b.glow === 1 ? '#ff9a3c' : '#7fd0ff'); if (b.glow === 1) this.halos.push({ x: (b.x0 + b.x1) / 2, y: b.y1 + 0.25, z: (b.z0 + b.z1) / 2, color: '#ff8a30', fire: true }); else bulbs.box({ x0: b.x0 - 0.01, x1: b.x1 + 0.01, z0: b.z0 - 0.01, z1: b.z1 + 0.01, y0: b.y0 + (b.y1 - b.y0) * 0.55, y1: b.y0 + (b.y1 - b.y0) * 0.7 }, c, 1, 1, false) }
    sph.dispose()
    if (map.lamps.length) { const a = new THREE.Mesh(lm.build(), this.mat('metal')); a.userData.mat = 'metal'; this.worldMeshes.push(a); g.add(a) }
    this.basic = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })
    if (bulbs.p.length) g.add(new THREE.Mesh(bulbs.build(), this.basic))

    // Deadwake: guns on boards, the crate, the bench and the perk machines
    this.props = []
    if (night) {
      const pm = new Mesher(), gm = new Mesher(), dark = new THREE.Color('#23262b')
      for (const f of fx) {
        const c = f.kind === 'perk' ? new THREE.Color(PERKS.find(p => p.id === f.id).color) : f.kind === 'crate' ? new THREE.Color('#58d0c0') : new THREE.Color('#ff9a3c')
        pm.box(f, f.kind === 'crate' ? new THREE.Color('#4a5a52') : dark, 1.2, 0.8)
        const h = f.y1 - f.y0
        gm.box({ x0: f.x0 - 0.015, x1: f.x1 + 0.015, z0: f.z0 - 0.015, z1: f.z1 + 0.015, y0: f.y0 + h * 0.7, y1: f.y0 + h * 0.82 }, c, 1, 1, false)
        if (f.kind !== 'crate') gm.box({ x0: f.x - 0.2, x1: f.x + 0.2, z0: f.z - 0.2, z1: f.z + 0.2, y0: f.y1, y1: f.y1 + 0.08 }, c, 1, 1, false)
        this.halos.push({ x: f.x, y: f.y1 + 0.3, z: f.z, color: '#' + c.getHexString(), soft: true })
      }
      for (const b of map.buys) {
        const yaw = Math.atan2(-b.x, -b.z), w = weapon(b.w), gun = this.gunModel(w)
        const board = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.62, 0.05), this.mat('wood')); board.position.set(b.x, 1.35, b.z); board.rotation.y = yaw; g.add(board)
        const mesh = new THREE.Mesh(gun.geo, this.gunMat); mesh.position.set(b.x + Math.sin(yaw) * 0.06 + Math.cos(yaw) * w.len * 0.35, 1.33, b.z + Math.cos(yaw) * 0.06 - Math.sin(yaw) * w.len * 0.35); mesh.rotation.y = yaw + Math.PI / 2; mesh.scale.setScalar(1.25); g.add(mesh)
        const rim = new THREE.Mesh(new THREE.BoxGeometry(1.33, 0.7, 0.03), new THREE.MeshBasicMaterial({ color: 0xffe08a, fog: false })); rim.position.copy(board.position); rim.rotation.y = yaw; g.add(rim)
        this.halos.push({ x: b.x, y: 1.9, z: b.z, color: '#ffe08a', soft: true })
      }
      const a = new THREE.Mesh(pm.build(), this.mat('metal')); a.castShadow = true; a.userData.mat = 'metal'; this.worldMeshes.push(a); g.add(a, new THREE.Mesh(gm.build(), this.basic))
    }
    // flags
    this.flagMeshes = []
    if (mode === 'ctf') for (const [i, f] of map.flags.entries()) {
      const c = new THREE.Color(i === 0 ? ALLY.helm : FOE.helm), grp = new THREE.Group()
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.4, 6), new THREE.MeshLambertMaterial({ color: 0xd8d8d8 })); pole.position.y = 1.2
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.7, 6, 2), new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide, emissive: c, emissiveIntensity: 0.25 })); cloth.position.set(0.55, 2.02, 0)
      grp.add(pole, cloth); g.add(grp)
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.3, 28), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.set(f.x, f.y + 0.03, f.z); g.add(ring)
      this.flagMeshes.push({ grp, cloth, base: cloth.geometry.attributes.position.array.slice() })
    }
    this.scene.add(g)
    // sky and light
    const s = map.sky, u = this.sky.material.uniforms, dim = night ? 0.16 : 1
    u.top.value.set(s.top).multiplyScalar(night ? 0.1 : 1); u.mid.value.set(s.mid).multiplyScalar(night ? 0.14 : 1); u.low.value.set(s.low).multiplyScalar(night ? 0.2 : 1)
    if (night) { u.top.value.lerp(col.set('#0a1024'), 0.6); u.mid.value.lerp(col.set('#162238'), 0.6); u.low.value.lerp(col.set('#22303f'), 0.6) }
    u.sunDir.value.set(...s.sun).normalize(); u.sunCol.value.set(night ? '#bcd0ff' : s.sunColor).multiplyScalar(night ? 0.5 : 1); u.night.value = night ? 1 : 0
    this.sun.color.set(night ? '#8fa8e0' : s.sunColor); this.sun.intensity = s.light * (night ? 0.22 : 1); this.sun.position.copy(u.sunDir.value).multiplyScalar(70); this.sun.target.position.set(0, 0, 0)
    this.hemi.color.set(s.amb[0]); this.hemi.groundColor.set(s.amb[1]); this.hemi.intensity = s.amb[2] * (night ? 0.55 : 1.7)
    this.scene.fog.color.set(s.fog[0]).multiplyScalar(dim); if (night) this.scene.fog.color.lerp(col.set('#1a2634'), 0.7)
    this.fogBase = s.fog[1] * (night ? 1.9 : 1)
    this.gunHemi.intensity = night ? 1.0 : 1.9; this.gunSun.intensity = night ? 1.2 : 2.4; this.gunSun.color.copy(this.sun.color); this.gunHemi.color.set(s.amb[0])
    this.torch.intensity = night && this.level >= 1 ? 60 : 0
    const sc = this.sun.shadow.camera, ext = Math.max(map.hx, map.hz) + 4; sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 10; sc.far = 150; sc.updateProjectionMatrix(); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.04
    // weather drifts in a box that follows the camera
    this.weather = map.sky.weather; this.wx = []
    const n = Math.round((this.weather === 'snow' ? 260 : 110) * this.q.particles)
    for (let i = 0; i < n; i++) this.wx.push({ x: Math.random() * 30 - 15, y: Math.random() * 12, z: Math.random() * 30 - 15, p: Math.random() * 6 })
    this.corpses.length = 0; this.tr.length = 0; this.decals.count = 0; this.dNext = 0; for (const p of this.ps) p.life = 0
    this.setQuality(this.q)
  }

  clearWorld() {
    if (!this.world) return
    this.scene.remove(this.world)
    this.world.traverse(o => { if (o.geometry && !this.isShared(o.geometry)) o.geometry.dispose(); if (o.material && !this.isSharedMat(o.material)) o.material.dispose() })
    this.world = null
  }
  isShared(g) { for (const m of this.guns.values()) if (m.geo === g) return true; return false }
  isSharedMat(m) { if (m === this.gunMat) return true; for (const x of this.mats.values()) if (x === m) return true; return false }

  gunModel(w) { if (!this.guns.has(w.id)) this.guns.set(w.id, buildGun(w)); return this.guns.get(w.id) }

  setQuality(q) {
    const was = this.level
    this.q = q; this.level = q.level
    const sh = !!q.shadows && q.level >= 2
    if (this.renderer.shadowMap.enabled !== sh) { this.renderer.shadowMap.enabled = sh; for (const m of this.mats.values()) m.needsUpdate = true; this.bodyMat.needsUpdate = true }
    this.sun.castShadow = sh; const size = q.level >= 3 ? 2048 : 1024
    if (this.sun.shadow.mapSize.x !== size) { this.sun.shadow.mapSize.set(size, size); if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null } }
    if (this.worldMeshes && (was >= 2) !== (this.level >= 2)) for (const m of this.worldMeshes) m.material = this.mat(m.userData.mat)
    this.camera.far = 160 + 260 * q.drawDistance; this.scene.fog.density = (this.fogBase || 0.01) * (1.35 - 0.35 * q.drawDistance)
    this.torch.intensity = this.night && this.level >= 1 ? 60 : 0
    applyView(this.renderer, this.camera, this.ctx.view)
  }
  resize(view) {
    applyView(this.renderer, this.camera, view)
    this.gunCam.aspect = view.w / view.h; this.gunCam.fov = view.w < view.h ? 70 : 52; this.gunCam.updateProjectionMatrix()
    this.pMat.uniforms.scale.value = view.h * view.dpr * 0.9; this.aspect = view.w / view.h
  }

  // ---- particles

  puff(x, y, z, o) {
    const p = this.ps[this.pNext]; this.pNext = (this.pNext + 1) % PARTS
    p.x = x; p.y = y; p.z = z; p.vx = o.vx || 0; p.vy = o.vy || 0; p.vz = o.vz || 0; p.life = p.max = o.life || 0.5; p.s = o.s || 0.2; p.grow = o.grow || 0; p.r = o.r; p.g = o.g; p.b = o.b; p.a = o.a ?? 1; p.grav = o.grav || 0; p.drag = o.drag || 0
  }
  burst(x, y, z, n, o) { n = Math.max(1, Math.round(n * this.q.particles)); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, u = Math.random() * 2 - 1, k = Math.sqrt(1 - u * u), sp = (o.speed || 1) * (0.3 + Math.random() * 0.7); this.puff(x, y, z, { ...o, vx: (o.vx || 0) + Math.cos(a) * k * sp, vy: (o.vy || 0) + Math.abs(u) * sp * (o.up ?? 1), vz: (o.vz || 0) + Math.sin(a) * k * sp, life: (o.life || 0.5) * (0.6 + Math.random() * 0.6), s: (o.s || 0.2) * (0.6 + Math.random() * 0.7) }) } }

  stepParticles(dt) {
    const pos = this.pPos, tint = this.pTint, size = this.pSize
    let n = 0
    for (const p of this.ps) {
      if (p.life <= 0) continue
      p.life -= dt; if (p.life <= 0) continue
      p.vy -= p.grav * dt; const d = Math.max(0, 1 - p.drag * dt); p.vx *= d; p.vy *= d; p.vz *= d
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt
      if (p.y < 0.02 && p.grav > 0) { p.y = 0.02; p.vy = 0; p.vx *= 0.5; p.vz *= 0.5 }
      p.s += p.grow * dt
      const k = p.life / p.max, fade = Math.min(1, k * 2.5) * Math.min(1, (1 - k) * 12 + 0.3)
      pos[n * 3] = p.x; pos[n * 3 + 1] = p.y; pos[n * 3 + 2] = p.z; size[n] = p.s
      tint[n * 4] = p.r; tint[n * 4 + 1] = p.g; tint[n * 4 + 2] = p.b; tint[n * 4 + 3] = p.a * fade || (p.a < 0 ? -0.001 : 0.001)
      n++
    }
    // weather and lamp halos ride in the same cloud
    const cam = this.camera.position
    if (this.wx) for (const w of this.wx) {
      const snow = this.weather === 'snow'
      w.y -= dt * (snow ? 1.4 : -0.05); w.x += dt * (snow ? 0.8 : 0.5) + Math.sin(this.t + w.p) * dt * 0.3; w.z += Math.cos(this.t * 0.7 + w.p) * dt * 0.3
      if (w.y < 0) w.y += 12; if (w.y > 12) w.y -= 12; if (w.x > 15) w.x -= 30
      if (n >= PARTS) break
      pos[n * 3] = cam.x + w.x; pos[n * 3 + 1] = Math.max(0.05, cam.y - 4 + w.y); pos[n * 3 + 2] = cam.z + w.z; size[n] = snow ? 0.07 : this.weather === 'spores' ? 0.05 : 0.04
      const c = snow ? 1 : this.weather === 'spores' ? 0.9 : 0.8, al = snow ? 0.8 : 0.35
      tint[n * 4] = c; tint[n * 4 + 1] = c; tint[n * 4 + 2] = snow ? 1 : 0.6; tint[n * 4 + 3] = this.night ? -al * 0.5 : al; n++
    }
    if (this.halos && this.level >= 1) for (const h of this.halos) {
      if (n >= PARTS) break
      col.set(h.color); const f = h.fire ? 0.8 + Math.sin(this.t * 13 + h.x) * 0.2 : 1, k = (this.night ? 0.5 : 0.22) * f * (h.soft ? 0.5 : 1)
      pos[n * 3] = h.x; pos[n * 3 + 1] = h.y - (h.fire || h.soft ? 0 : 0.1); pos[n * 3 + 2] = h.z; size[n] = h.fire ? 1.6 : h.soft ? 1.5 : 2.3
      tint[n * 4] = col.r * k; tint[n * 4 + 1] = col.g * k; tint[n * 4 + 2] = col.b * k; tint[n * 4 + 3] = -1; n++
      if (h.fire && Math.random() < 0.5) this.puff(h.x + (Math.random() - 0.5) * 0.4, h.y - 0.2, h.z + (Math.random() - 0.5) * 0.4, { vy: 1.2 + Math.random(), life: 0.6, s: 0.4, grow: -0.4, r: 1, g: 0.5, b: 0.12, a: -1 })
    }
    this.pGeo.setDrawRange(0, n)
    this.pGeo.attributes.position.needsUpdate = true; this.pGeo.attributes.tint.needsUpdate = true; this.pGeo.attributes.size.needsUpdate = true
  }

  tracer(ax, ay, az, bx, by, bz, beam) {
    if (this.tr.length >= TRACERS) this.tr.shift(); let len = Math.hypot(bx - ax, by - ay, bz - az)
    // a shot that lands on you stops short of your face, so that it is a streak and not a white wedge across the screen
    const c = this.camera.position; if (!beam && len > 4 && Math.hypot(bx - c.x, by - c.y, bz - c.z) < 2) { const k = (len - 3) / len; bx = ax + (bx - ax) * k; by = ay + (by - ay) * k; bz = az + (bz - az) * k; len -= 3 }
    if (len > 80 && !beam) { const k = 80 / len; bx = ax + (bx - ax) * k; by = ay + (by - ay) * k; bz = az + (bz - az) * k; len = 80 } this.tr.push({ ax, ay, az, bx, by, bz, len, t: 0, beam })
  }
  decal(x, y, z, ax, sign) {
    const i = this.dNext; this.dNext = (this.dNext + 1) % DECALS; this.decals.count = Math.max(this.decals.count, i + 1)
    E.set(ax === 1 ? -sign * Math.PI / 2 : 0, ax === 0 ? sign * Math.PI / 2 : sign < 0 && ax === 2 ? Math.PI : 0, Math.random() * 6); Q.setFromEuler(E)
    P.set(x + (ax === 0 ? sign * 0.012 : 0), y + (ax === 1 ? sign * 0.012 : 0), z + (ax === 2 ? sign * 0.012 : 0)); const s = 0.7 + Math.random() * 0.6; S.set(s, s, s)
    this.decals.setMatrixAt(i, L.compose(P, Q, S)); this.decals.instanceMatrix.needsUpdate = true
  }

  explosion(x, y, z, r) {
    this.burst(x, y + 0.3, z, 16, { speed: r * 1.6, life: 0.45, s: r * 0.6, grow: r * 0.9, r: 1, g: 0.55, b: 0.14, a: -1, drag: 3 })
    this.burst(x, y + 0.3, z, 14, { speed: r * 1.1, life: 1.5, s: r * 0.55, grow: r * 0.5, r: 0.16, g: 0.15, b: 0.14, a: 0.7, drag: 2.2, vy: 1.5 })
    this.burst(x, y + 0.2, z, 18, { speed: r * 4, life: 0.7, s: 0.09, r: 1, g: 0.8, b: 0.3, a: -1, grav: 14, up: 1.4 })
    this.burst(x, y + 0.1, z, 10, { speed: r * 1.6, life: 0.9, s: 0.5, grow: 0.8, r: 0.5, g: 0.45, b: 0.38, a: 0.55, drag: 2.5, up: 0.3 })
    this.puff(x, y + 0.4, z, { life: 0.14, s: r * 2.6, r: 1, g: 0.9, b: 0.7, a: -1 })
    this.flash.position.set(x, y + 1, z); this.flash.color.set(0xffb060); this.flash.intensity = 260; this.flash.distance = r * 5
    const d = this.camera.position.distanceTo(v1.set(x, y, z)); if (!this.ctx.settings.reducedMotion) this.shake = Math.max(this.shake, Math.min(1, r * 2.2 / (d + 2)))
  }

  /** One thing that happened in the match, turned into something to see. */
  on(e, m, me) {
    if (e.type === 'shot') {
      const p = m.players[e.p], mine = p === me, w = weapon(e.w)
      const from = mine ? this.muzzleWorld(v2) : v2.set(p.x - Math.sin(p.yaw) * 0.5 + Math.cos(p.yaw) * 0.12, p.y + 1.36, p.z - Math.cos(p.yaw) * 0.5 - Math.sin(p.yaw) * 0.12)
      if (e.first !== false) {
        if (mine) { this.flashT = w.beam ? 0.03 : 0.05; this.muzzle.rotation.z = Math.random() * 6; this.kick = Math.min(1, this.kick + w.kick * 9) }
        else if (!w.beam) this.puff(from.x, from.y, from.z, { life: 0.05, s: 0.7, r: 1, g: 0.8, b: 0.4, a: -1 })
        if (!w.beam && (mine || this.level >= 1)) { this.flash.position.copy(from); this.flash.color.set(0xffc070); this.flash.intensity = mine ? 22 : 12; this.flash.distance = 11 }
        if (mine && !w.beam && this.level >= 1 && Math.random() < 0.6) this.puff(from.x, from.y, from.z, { vx: -Math.sin(p.yaw) * 1.2, vy: 0.5, vz: -Math.cos(p.yaw) * 1.2, life: 0.5, s: 0.1, grow: 0.5, r: 0.75, g: 0.75, b: 0.75, a: 0.16 })
        if (mine && !w.beam && !e.launch && this.level >= 2) this.puff(from.x, from.y, from.z, { vx: Math.cos(p.yaw) * 2, vy: 1.6, vz: -Math.sin(p.yaw) * 2, life: 0.7, s: 0.03, r: 0.9, g: 0.7, b: 0.25, a: 1, grav: 12 })
      }
      if (e.launch) return
      if (mine && e.first !== false) this.hitDist = Math.hypot(e.x - from.x, e.y - from.y, e.z - from.z)
      if (w.beam) { if (mine) this.beamT = 0.05; else this.tracer(from.x, from.y, from.z, e.x, e.y, e.z, true) } else if (w.pellets === 1 || Math.random() < 0.5) this.tracer(from.x, from.y, from.z, e.x, e.y, e.z, false)
      if (e.hit === 'wall') {
        const c = this.night ? 0.35 : 0.75
        this.burst(e.x, e.y, e.z, 3, { speed: 1.3, life: 0.5, s: 0.22, grow: 0.5, r: c, g: c * 0.95, b: c * 0.85, a: 0.5, drag: 3 })
        if (Math.random() < 0.6) this.burst(e.x, e.y, e.z, 2, { speed: 4, life: 0.25, s: 0.05, r: 1, g: 0.8, b: 0.4, a: -1, grav: 10 })
        if (w.pellets === 1 || Math.random() < 0.4) this.decal(e.x, e.y, e.z, e.ax, e.sign)
      } else if (e.hit === 'p' || e.hit === 'z') this.burst(e.x, e.y, e.z, e.head ? 7 : 4, { speed: 2.2, life: 0.45, s: 0.16, grow: 0.3, r: e.hit === 'z' ? 0.3 : 0.55, g: 0.03, b: 0.03, a: 0.9, grav: 7 })
    } else if (e.type === 'boom') this.explosion(e.x, e.y, e.z, e.r)
    else if (e.type === 'kill') { const p = m.players[e.p]; this.corpses.push({ x: e.x, y: e.y, z: e.z, yaw: p.yaw, t: 0, pal: this.pal(p, me), dx: e.dx, dz: e.dz, i: p.i, mine: p === me }); if (this.corpses.length > 10) this.corpses.shift() }
    else if (e.type === 'zdie') { if (e.head) this.burst(e.x, e.y + 1.55, e.z, 12, { speed: 3, life: 0.6, s: 0.2, r: 0.35, g: 0.04, b: 0.03, a: 0.95, grav: 9 }) }
    else if (e.type === 'zrise') this.burst(e.x, 0.1, e.z, 10, { speed: 1.6, life: 0.9, s: 0.4, grow: 0.5, r: 0.3, g: 0.26, b: 0.2, a: 0.6, drag: 2 })
    else if (e.type === 'power') this.burst(e.x, e.y + 0.8, e.z, 20, { speed: 5, life: 0.6, s: 0.2, r: 1, g: 0.9, b: 0.4, a: -1, drag: 3 })
    else if (e.type === 'buy' || e.type === 'wind' || e.type === 'revive') { const p = m.players[e.p]; this.burst(p.x, p.y + 1, p.z, 14, { speed: 2.5, life: 0.7, s: 0.14, r: 0.5, g: 1, b: 0.7, a: -1, drag: 2, vy: 1 }) }
    else if (e.type === 'hurt' && m.players[e.p] === me && !this.ctx.settings.reducedMotion) this.shake = Math.max(this.shake, Math.min(0.5, e.dmg / 90))
    else if (e.type === 'land' && m.players[e.p] === me) this.land = Math.min(0.12, e.v * 0.012)
    else if (e.type === 'clink' && this.level >= 2) this.burst(e.x, e.y, e.z, 2, { speed: 2, life: 0.2, s: 0.04, r: 1, g: 0.9, b: 0.5, a: -1 })
  }

  /** A mortar round on its way down: a ring of dust where it will land. */
  incoming(x, y, z) { for (let k = 0; k < 10; k++) { const a = k * 0.628; this.puff(x + Math.cos(a) * 2.2, y + 0.15, z + Math.sin(a) * 2.2, { vy: 0.3, life: 1.1, s: 0.5, grow: 0.3, r: 1, g: 0.5, b: 0.3, a: 0.5 }) } }
  muzzleWorld(out) {
    const c = this.camera, a = this.adsNow || 0
    out.set(lerp(0.12, 0, a), lerp(-0.1, -0.05, a), -0.7).applyQuaternion(c.quaternion).add(c.position)
    return out
  }
  pal(p, me) { return !me || (this.teams ? p.team === me.team : p === me) ? ALLY : FOE }

  // ---- bodies

  put(kind, m, c) { const im = this.inst[kind], i = im.count; if (i >= CAP) return; im.setMatrixAt(i, m); im.setColorAt(i, c); im.count = i + 1 }

  soldier(x, y, z, yaw, pitch, stride, speed, pal, o = {}) {
    const fall = o.fall || 0, amp = Math.min(1, speed / 4.2) * 0.75, sw = Math.sin(stride * Math.PI) * amp, bob = Math.abs(Math.cos(stride * Math.PI)) * 0.04 * amp
    mul(R0, ID, x, y + (o.sink || 0), z, 0, yaw, 0)
    if (fall) { const back = o.back ?? 1; mul(R0, R0, 0, 0.12 * fall, 0, back * fall * 1.5, 0, (o.twist || 0) * fall) }
    if (o.down) mul(R0, R0, 0, 0.14, 0.3, 1.45, 0, 0.2)
    const cloth = col.set(pal.cloth); if (o.shade) cloth.multiplyScalar(o.shade)
    const run = o.run ? 0.5 : 0
    mul(A0, R0, 0, 0.95 + bob, 0, pitch * 0.35 - 0.1 * amp - run * 0.25, 0, 0)
    this.put('torso', A0, cloth)
    mul(B0, A0, 0, 0.6, 0, pitch * 0.5 + run * 0.2, 0, 0); this.put('head', B0, v3.set(1, 1, 1) && col.set('#ffffff')); this.put('helmet', B0, col.set(pal.helm))
    col.set(pal.cloth); if (o.shade) col.multiplyScalar(o.shade)
    const ap = pitch * 0.65 * (1 - fall) * (1 - run) - run * 0.7
    mul(C0, A0, 0.24, 0.5, 0, 1.12 + ap - fall, 0.34, 0); this.put('upper', C0, col); mul(D0, C0, 0, -0.3, 0, 0.5, 0, 0); this.put('fore', D0, col)
    mul(C0, A0, -0.24, 0.5, 0, 1.3 + ap - fall, -0.62, 0); this.put('upper', C0, col); mul(D0, C0, 0, -0.3, 0, 0.22, 0, 0); this.put('fore', D0, col)
    if (!o.nogun) { mul(F0, A0, 0.1, 0.4, -0.43, pitch * 0.65 * (1 - run) - run * 0.8 - fall * 0.8, run * 0.5, 0); this.put('gun', F0, v3 && col.set('#ffffff')) }
    col.set(pal.cloth).multiplyScalar(0.82 * (o.shade || 1))
    for (const s of [1, -1]) { const a = sw * s; mul(C0, R0, 0.11 * s, 0.95 + bob, 0, a, 0, 0); this.put('thigh', C0, col); mul(D0, C0, 0, -0.44, 0, -Math.max(0, -a) * 1.3 - 0.08 - Math.max(0, a) * 0.3, 0, 0); this.put('shin', D0, col) }
    if (o.flag) this.flagAt = { x: x + Math.sin(yaw) * 0.22, y: y + 0.55, z: z + Math.cos(yaw) * 0.22, held: true, team: o.flag - 1 }
  }

  zombie(q, x, y, z, t) {
    const T = ZTYPES[q.type], c = ZCOL[q.type], s = q.scale, dead = !q.alive, fall = dead ? ease(Math.min(1, q.dead / 0.45)) : 0
    const rise = q.rise > 0 ? -1.7 * ease(Math.min(1, q.rise / 1.3)) : 0, sink = dead && q.dead > 4 ? -(q.dead - 4) * 0.5 : 0
    const walk = q.moving && !dead ? 1 : 0.15, ph = q.phase * (2 + T.speed * 1.4), sw = Math.sin(ph) * 0.5 * walk
    mul(R0, ID, x, y + rise * s + sink, z, 0, q.yaw, 0, s)
    if (fall) mul(R0, R0, 0, 0.1 * fall, 0, ((q.id & 1) ? 1.5 : -1.5) * fall, 0, 0)
    const fat = q.type === 'bloater' ? 1.35 : 1
    col.set(c[0]).multiplyScalar(0.85 + (q.id % 5) * 0.06); const cloth = col.clone()
    mul(A0, R0, 0, 0.93, 0, -0.32 + Math.sin(ph * 0.5) * 0.06 - (q.flinch > 0 ? -0.3 : 0), Math.sin(ph * 0.5) * 0.12, 0, fat, 1, fat)
    this.put('ztorso', A0, cloth)
    mul(B0, A0, 0, 0.6, -0.02, 0.25 + Math.sin(ph * 0.7) * 0.12, 0, Math.sin(ph * 0.4) * 0.25, 1 / fat, 1, 1 / fat); this.put('zhead', B0, col.set(c[1]))
    const swing = q.swing > 0 ? Math.sin((0.36 - q.swing) / 0.36 * Math.PI) * 0.9 : 0
    col.set(c[1]).multiplyScalar(0.9)
    for (const sd of [1, -1]) { mul(C0, A0, 0.25 * sd, 0.5, 0, 1.55 + Math.sin(ph + sd) * 0.2 + swing * (sd > 0 ? 1 : 0.6) - fall * 1.2, 0.12 * sd, 0, 1 / fat, 1, 1 / fat); this.put('upper', C0, col); mul(D0, C0, 0, -0.3, 0, 0.3 - swing * 0.5, 0, 0); this.put('fore', D0, col) }
    cloth.multiplyScalar(0.7)
    for (const sd of [1, -1]) { const a = sw * sd; mul(C0, R0, 0.11 * sd, 0.93, 0, a, 0, 0); this.put('thigh', C0, cloth); mul(D0, C0, 0, -0.44, 0, -Math.max(0, -a) * 1.2 - 0.15, 0, 0); this.put('shin', D0, cloth) }
  }

  /**
   * s: { m: match or null, me: the person's soldier or null, alpha, dt, orbit: seconds for the menu's fly-round, aim: { yaw, pitch } }
   */
  render(s) {
    const dt = Math.min(0.05, s.dt || 0.016), m = s.m, me = s.me, cam = this.camera, a = s.alpha ?? 1
    this.t += dt; this.teams = m ? m.teams : true
    for (const k in this.inst) this.inst[k].count = 0
    this.marks.count = 0; this.flagAt = null
    let fov = this.aspect < 1 ? 92 : 74, showGun = false

    if (!m || !me) { // menus: fly slowly round the map
      const t = (s.orbit || 0) * 0.07, map = this.map, r = map ? Math.max(map.hx, map.hz) * 0.78 : 20
      cam.position.set(Math.cos(t) * r, 7 + Math.sin(t * 1.7) * 1.5, Math.sin(t) * r * 0.8); cam.lookAt(0, 1.5, 0)
    } else if (me.alive) {
      const x = lerp(me.px ?? me.x, me.x, a), y = lerp(me.py ?? me.y, me.y, a), z = lerp(me.pz ?? me.z, me.z, a)
      if (Math.abs(y - this.eyeY) > 1.5) this.eyeY = y; else this.eyeY += (y - this.eyeY) * Math.min(1, dt * 16)
      this.land = Math.max(0, this.land - dt * 0.5)
      const sp = Math.hypot(me.vx, me.vz), bob = me.ground ? Math.sin(me.stride * Math.PI * 2) * 0.012 * Math.min(1, sp / 4) : 0
      cam.position.set(x, this.eyeY + (me.down ? 0.45 : PLAYER.eye) + bob - this.land, z)
      const sh = this.shake; this.shake = Math.max(0, sh - dt * 2.2)
      cam.rotation.set((s.aim ? s.aim.pitch : me.pitch) + me.punch * 0.45 + (Math.random() - 0.5) * sh * 0.05, (s.aim ? s.aim.yaw : me.yaw) + (Math.random() - 0.5) * sh * 0.05, (Math.random() - 0.5) * sh * 0.06 + (me.down ? 0.5 : 0))
      const w = weapon(me.guns[me.cur].id), zoom = lerp(1, w.zoom, ease(me.ads))
      fov = 2 * Math.atan(Math.tan(fov * Math.PI / 360) / zoom) * 180 / Math.PI
      showGun = !me.down
    } else { // fallen: rise above the body and look down at it
      const c = this.corpses.find(c => c.mine) || { x: me.x, y: me.y, z: me.z, yaw: me.yaw, t: 9 }
      const k = ease(Math.min(1, c.t / 1.4))
      cam.position.set(c.x + Math.sin(c.yaw) * (1 + 2.6 * k), c.y + 1.2 + 2.2 * k, c.z + Math.cos(c.yaw) * (1 + 2.6 * k)); cam.lookAt(c.x, c.y + 0.4, c.z)
    }
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix() }
    cam.updateMatrixWorld()
    this.sky.position.copy(cam.position); this.sky.scale.setScalar(cam.far * 0.9)
    if (this.torch.intensity) { this.torch.position.copy(cam.position); v1.set(0, 0, -1).applyQuaternion(cam.quaternion); this.torch.target.position.copy(cam.position).addScaledVector(v1, 10) }

    if (m) {
      for (const p of m.players) {
        if (!p.alive || p === me) continue
        const x = lerp(p.px ?? p.x, p.x, a), y = lerp(p.py ?? p.y, p.y, a), z = lerp(p.pz ?? p.z, p.z, a), pal = this.pal(p, me)
        this.soldier(x, y, z, p.yaw, p.pitch, p.stride, Math.hypot(p.vx, p.vz), pal, { run: p.sprinting, down: p.down, flag: p.flag >= 0 ? p.flag + 1 : 0, shade: 0.92 + (p.i % 4) * 0.05 })
        if (pal === ALLY && me && this.marks.count < 12) { mul(L, ID, x, y + 2.18 + Math.sin(this.t * 3 + p.i) * 0.03, z, Math.PI, this.t * 1.5, 0); this.marks.setMatrixAt(this.marks.count++, L) }
      }
      for (let i = this.corpses.length - 1; i >= 0; i--) {
        const c = this.corpses[i]; c.t += dt
        if (c.t > 6) { this.corpses.splice(i, 1); continue }
        const f = ease(Math.min(1, c.t / 0.5)), fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), back = (c.dx * fx + c.dz * fz) > 0 ? -1 : 1
        this.soldier(c.x + c.dx * f * 0.4, c.y, c.z + c.dz * f * 0.4, c.yaw, 0, 0, 0, c.pal, { fall: f, back, twist: (c.i % 3 - 1) * 0.3, sink: c.t > 4.5 ? -(c.t - 4.5) * 0.4 : 0, nogun: false })
      }
      for (const q of m.zombies) this.zombie(q, lerp(q.px ?? q.x, q.x, a), lerp(q.py ?? q.y, q.y, a), lerp(q.pz ?? q.z, q.z, a))
      // grenades and rockets
      this.shellMeshes.forEach(([f, r], i) => {
        const sh = m.shells[i]; f.visible = r.visible = false
        if (!sh) return
        const o = sh.kind === 'rocket' ? r : f; o.visible = true; o.position.set(sh.x, sh.y, sh.z)
        if (sh.kind === 'rocket') { o.lookAt(sh.x + sh.vx, sh.y + sh.vy, sh.z + sh.vz); this.puff(sh.x, sh.y, sh.z, { life: 0.7, s: 0.3, grow: 0.9, r: 0.6, g: 0.6, b: 0.6, a: 0.5 }); this.puff(sh.x, sh.y, sh.z, { life: 0.1, s: 0.5, r: 1, g: 0.6, b: 0.2, a: -1 }) }
        else if (sh.kind === 'shell' && Math.random() < 0.6) this.puff(sh.x, sh.y, sh.z, { life: 0.4, s: 0.14, grow: 0.3, r: 0.7, g: 0.7, b: 0.7, a: 0.35 })
      })
      this.dropMeshes.forEach((d, i) => { const dr = m.drops[i]; d.visible = !!dr; if (!dr) return; d.position.set(dr.x, dr.y + 0.9 + Math.sin(this.t * 3) * 0.12, dr.z); d.rotation.y = this.t * 2.4; d.material.color.set(POWERUPS.find(p => p.id === dr.kind).color); d.visible = dr.t > 5 || Math.sin(this.t * 14) > 0; this.puff(dr.x, d.position.y, dr.z, { life: 0.05, s: 1.6, r: d.material.color.r * 0.5, g: d.material.color.g * 0.5, b: d.material.color.b * 0.5, a: -1 }) })
      // flags
      this.flagMeshes.forEach((f, i) => {
        const fl = m.flags[i]; if (!fl) return
        const held = fl.state === 'held', c = held ? m.players[fl.carrier] : null
        if (held && c === me) f.grp.visible = false
        else { f.grp.visible = true; if (held) { f.grp.position.set(lerp(c.px ?? c.x, c.x, a) + Math.sin(c.yaw) * 0.25, lerp(c.py ?? c.y, c.y, a) + 0.4, lerp(c.pz ?? c.z, c.z, a) + Math.cos(c.yaw) * 0.25); f.grp.rotation.y = c.yaw + Math.PI / 2 } else { f.grp.position.set(fl.x, fl.y, fl.z); f.grp.rotation.y = 0.6 } }
        const arr = f.cloth.geometry.attributes.position.array
        for (let k = 0; k < arr.length; k += 3) { const u = (f.base[k] + 0.55) / 1.1; arr[k + 2] = Math.sin(u * 5 - this.t * 6 + i) * 0.09 * u }
        f.cloth.geometry.attributes.position.needsUpdate = true
      })
    }
    for (const k in this.inst) { const im = this.inst[k]; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true }
    this.marks.instanceMatrix.needsUpdate = true

    // tracers
    let n = 0
    for (let i = this.tr.length - 1; i >= 0; i--) {
      const t = this.tr[i]; t.t += dt
      // a streak that crosses the map in a blink and is gone: never longer than 80 m or a tenth of a second
      const speed = t.beam ? 1e6 : 650, head = Math.min(t.len, t.t * speed), tail = t.beam ? 0 : Math.max(0, t.t * speed - 6)
      if ((!t.beam && (tail >= t.len - 0.01 || t.t > 0.13)) || (t.beam && t.t > 0.05)) { this.tr.splice(i, 1); continue }
      const k0 = tail / (t.len || 1), k1 = head / (t.len || 1), x0 = lerp(t.ax, t.bx, k0), y0 = lerp(t.ay, t.by, k0), z0 = lerp(t.az, t.bz, k0), x1 = lerp(t.ax, t.bx, k1), y1 = lerp(t.ay, t.by, k1), z1 = lerp(t.az, t.bz, k1)
      v1.set(x0, y0, z0); v2.set(x1, y1, z1); L.lookAt(v1, v2, cam.up); Q.setFromRotationMatrix(L)
      P.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); const wd = t.beam ? 0.035 : Math.min(0.05, 0.014 + P.distanceTo(cam.position) * 0.001); S.set(wd, wd, Math.max(0.05, head - tail))
      this.tracers.setMatrixAt(n, L.compose(P, Q, S)); this.tracers.setColorAt(n, t.beam ? col.set('#6fd0ff') : col.set('#ffd890')); n++
    }
    this.tracers.count = n; this.tracers.instanceMatrix.needsUpdate = true; if (this.tracers.instanceColor) this.tracers.instanceColor.needsUpdate = true
    this.flash.intensity *= Math.max(0, 1 - dt * 22); if (this.flash.intensity < 0.3) this.flash.intensity = 0
    this.stepParticles(dt)

    const r = this.renderer
    r.clear(); r.render(this.scene, cam)
    if (showGun) { this.drawGun(me, dt, s); r.clearDepth(); r.render(this.gunScene, this.gunCam) }
  }

  drawGun(me, dt, s) {
    const g = me.guns[me.cur], w = weapon(g.id), model = this.gunModel(w)
    if (this.curGun !== w.id) { this.curGun = w.id; this.gunMesh.geometry = model.geo; this.gunGlow.visible = !!model.glow; if (model.glow) this.gunGlow.geometry = model.glow }
    const pal = ALLY; this.armMat.color.set(pal.cloth)
    const ads = ease(me.ads), sp = Math.hypot(me.vx, me.vz), mv = Math.min(1, sp / 4.5)
    this.adsNow = ads
    // sway: the gun lags behind a turning head
    const look = s.look || { x: 0, y: 0 }
    this.sway.x += (-look.x * 0.9 - this.sway.x) * Math.min(1, dt * 9); this.sway.y += (look.y * 0.9 - this.sway.y) * Math.min(1, dt * 9)
    const sx = Math.max(-0.05, Math.min(0.05, this.sway.x)) * (1 - ads * 0.8), sy = Math.max(-0.04, Math.min(0.04, this.sway.y)) * (1 - ads * 0.8)
    const bobx = Math.sin(me.stride * Math.PI) * 0.012 * mv * (1 - ads * 0.85), boby = Math.abs(Math.cos(me.stride * Math.PI)) * 0.012 * mv * (1 - ads * 0.85) + Math.sin(this.t * 1.7) * 0.002
    this.kick = Math.max(0, this.kick - dt * 7); const k = this.kick
    const total = w.reload * (me.perks.quick ? 0.5 : 1), rl = me.reloadT > 0 ? Math.sin(Math.min(1, 1 - me.reloadT / total) * Math.PI) : 0
    const sw = me.swapT > 0 ? me.swapT / 0.38 : 0, run = this.runK = lerp(this.runK || 0, me.sprinting ? 1 : 0, Math.min(1, dt * 10))
    const melee = me.meleeT > 0 ? 1 - me.meleeT / KNIFE.time : -1
    const scoped = model.scope && ads > 0.92
    const R = this.gunRoot
    R.visible = !scoped; const gs = lerp(0.64, 0.8, ads); R.scale.setScalar(gs)
    R.position.set(lerp(0.115, 0, ads) + sx + bobx - run * 0.05 + (melee >= 0 ? 0.06 : 0), lerp(-0.115, -model.sight * 0.8, ads) + sy - boby - rl * 0.1 - sw * 0.25 - run * 0.03 - (melee >= 0 ? 0.12 : 0), lerp(-0.34, -0.26 - Math.max(0, 0.3 - w.len) * 0.3, ads) + k * 0.045)
    R.rotation.set(k * 0.09 - rl * 0.5 + sy * 1.2 - run * 0.15, sx * 1.6 + run * 0.6 + rl * 0.25, rl * 0.45 + run * 0.15 - sx * 2, 'YXZ')
    const pistol = w.cls === 'pistol'
    this.armR.position.set(0.004, -0.075, 0.03); this.armR.rotation.set(0.42, 0.34, 0, 'YXZ')
    this.armL.position.set(pistol ? 0.012 : 0, pistol ? -0.085 : -0.03, pistol ? 0.035 : -Math.min(0.34, w.len * 0.5) + rl * 0.16); this.armL.rotation.set(pistol ? 0.4 : 0.3 + rl * 0.5, pistol ? -0.5 : -0.85, 0, 'YXZ')
    this.flashT -= dt; this.muzzle.visible = this.flashT > 0 && !scoped
    if (this.muzzle.visible) { this.muzzle.position.set(0, 0.04, model.muzzle - 0.07); const sc = (w.cls === 'pistol' || w.cls === 'smg' ? 0.7 : w.cls === 'shotgun' || w.cls === 'sniper' ? 1.5 : 1) * (0.8 + Math.random() * 0.5); this.muzzle.scale.setScalar(sc) }
    this.beamT -= dt; this.beam.visible = this.beamT > 0
    if (this.beam.visible) { const len = Math.min(60, this.hitDist); this.beam.scale.set(1 + Math.random(), 1 + Math.random(), len); this.beam.position.set(0, 0.04, model.muzzle - len / 2) }
    // knife: a quick swipe across the view
    this.knife.visible = melee >= 0
    if (melee >= 0) { const q = ease(Math.min(1, melee * 2.2)); this.knife.position.set(lerp(0.3, -0.16, q), lerp(-0.12, -0.06, q), -0.34 + Math.sin(q * Math.PI) * -0.12); this.knife.rotation.set(0.3, 0.9 - q * 1.4, -1.2 + q * 0.6) }
  }

  /** Where a point in the world lands on the screen: { x, y } from 0 to 1, and whether it is in front. */
  project(x, y, z, out = {}) { v1.set(x, y, z).project(this.camera); out.x = v1.x * 0.5 + 0.5; out.y = 0.5 - v1.y * 0.5; out.front = v1.z < 1; return out }

  destroy() {
    this.clearWorld()
    this.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()) })
    this.gunScene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose() })
    for (const g of this.guns.values()) { g.geo.dispose(); if (g.glow) g.glow.dispose() }
    for (const k in this.tex) this.tex[k].dispose()
    for (const m of this.mats.values()) m.dispose()
    this.renderer.dispose()
  }
}
