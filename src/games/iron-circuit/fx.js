// Sparks, flashes, shock rings, limb trails, projectiles and drifting weather.
import * as THREE from 'three'

export const ELEMENT = {
  volt: ['#fff6a0', '#35d6ff'], frost: ['#eaffff', '#5fc8ff'], fire: ['#ffe08a', '#ff4a1f'],
  wind: ['#e8fff4', '#47e8a0'], shade: ['#f0d8ff', '#8b3dff'], steam: ['#fff0d8', '#ff8a2a'], gold: ['#fff6c8', '#ffb400'], tide: ['#e4fdff', '#18b6c9'], beat: ['#ffe9f6', '#ff3fa0'], plain: ['#ffffff', '#ffc24a'],
}

const MAX = 700

function texture(paint) {
  const c = document.createElement('canvas'); c.width = c.height = 128
  paint(c.getContext('2d'))
  return new THREE.CanvasTexture(c)
}
const radial = (g, stops) => {
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [at, a] of stops) gr.addColorStop(at, `rgba(255,255,255,${a})`)
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128)
}

class Points {
  constructor(max, additive) {
    this.max = max
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 3); this.size = new Float32Array(max); this.alpha = new Float32Array(max)
    this.data = Array.from({ length: max }, () => ({ life: 0 }))
    this.next = 0
    const g = this.geometry = new THREE.BufferGeometry()
    for (const [n, a, k] of [['position', this.pos, 3], ['color', this.col, 3], ['size', this.size, 1], ['alpha', this.alpha, 1]]) g.setAttribute(n, new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage))
    this.material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, vertexColors: true, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { scale: { value: 600 } },
      vertexShader: `attribute float size; attribute float alpha; uniform float scale; varying vec3 vC; varying float vA;
        void main(){ vC = color; vA = alpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 vC; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard;
        gl_FragColor = vec4(vC, vA * smoothstep(1.0, ${additive ? '0.15' : '0.7'}, d)); }`,
    })
    this.object = new THREE.Points(g, this.material)
    this.object.frustumCulled = false
  }
  spawn(o) {
    const i = this.next; this.next = (i + 1) % this.max
    Object.assign(this.data[i], { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, life: 0.5, size: 0.08, shrink: 1, color: null }, o)
    const d = this.data[i]
    d.max = d.life
    this.col.set([d.color.r, d.color.g, d.color.b], i * 3)
  }
  update(dt) {
    for (let i = 0; i < this.max; i++) {
      const d = this.data[i]
      if (d.life <= 0) { this.alpha[i] = 0; this.size[i] = 0; continue }
      d.life -= dt
      const k = 1 - d.drag * dt
      d.vx *= k; d.vy = d.vy * k - d.g * dt; d.vz *= k
      d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt
      if (d.y < 0.02 && d.g > 0) { d.y = 0.02; d.vy *= -0.4 }
      const t = Math.max(0, d.life / d.max)
      this.pos.set([d.x, d.y, d.z], i * 3)
      this.size[i] = d.size * (1 - d.shrink * (1 - t))
      this.alpha[i] = Math.min(1, t * 2)
    }
    for (const k in this.geometry.attributes) this.geometry.attributes[k].needsUpdate = true
  }
  dispose() { this.geometry.dispose(); this.material.dispose() }
}

const TRAIL = 12
class Trail {
  constructor() {
    this.pts = []
    this.pos = new Float32Array(TRAIL * 2 * 3); this.col = new Float32Array(TRAIL * 2 * 3)
    const g = this.geometry = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage))
    const idx = []
    for (let i = 0; i + 1 < TRAIL; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
    g.setIndex(idx)
    this.material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    this.object = new THREE.Mesh(g, this.material)
    this.object.frustumCulled = false
    this.color = new THREE.Color()
  }
  /** a: the striking end, b: a point further up the limb. Call each update; pass null to let it fade. */
  push(a, b) {
    if (a) this.pts.unshift([a.x, a.y, a.z, b.x, b.y, b.z]); else this.pts.pop()
    if (this.pts.length > TRAIL) this.pts.length = TRAIL
    this.object.visible = this.pts.length > 1
    if (!this.object.visible) return
    for (let i = 0; i < TRAIL; i++) {
      const p = this.pts[Math.min(i, this.pts.length - 1)], k = Math.max(0, 1 - i / Math.max(1, this.pts.length - 1)) ** 1.6 * 0.75
      this.pos.set(p, i * 6)
      this.col.set([this.color.r * k, this.color.g * k, this.color.b * k, this.color.r * k * 0.15, this.color.g * k * 0.15, this.color.b * k * 0.15], i * 6)
    }
    this.geometry.attributes.position.needsUpdate = this.geometry.attributes.color.needsUpdate = true
  }
  dispose() { this.geometry.dispose(); this.material.dispose() }
}

export class FX {
  constructor(scene, amount) {
    this.scene = scene
    this.amount = amount
    this.tex = {
      glow: texture(g => radial(g, [[0, 1], [0.25, 0.7], [1, 0]])),
      ring: texture(g => radial(g, [[0, 0], [0.66, 0], [0.82, 1], [1, 0]])),
      star: texture(g => {
        g.translate(64, 64); g.fillStyle = '#fff'
        for (let i = 0; i < 10; i++) { const len = i % 2 ? 40 : 63; g.rotate(Math.PI * 2 / 10 + (i % 3) * 0.07); g.beginPath(); g.moveTo(-5, 0); g.lineTo(0, -len); g.lineTo(5, 0); g.fill() }
        g.translate(-64, -64); radial(g, [[0, 1], [0.3, 0.5], [0.55, 0]])
      }),
    }
    this.sparks = new Points(MAX, true)
    this.solids = new Points(240, false)
    scene.add(this.sparks.object, this.solids.object)
    this.sprites = Array.from({ length: 26 }, () => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex.glow, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }))
      s.visible = false; s.renderOrder = 5; scene.add(s)
      return { s, life: 0 }
    })
    this.trails = [new Trail(), new Trail()]
    for (const t of this.trails) scene.add(t.object)
    this.balls = []
    this.beamMesh = new THREE.Group()
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 12, 1, true); cyl.rotateZ(Math.PI / 2); cyl.translate(0.5, 0, 0)
    const bm = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false })
    this.beamCore = new THREE.Mesh(cyl, bm('#ffd9a0', 0.7)); this.beamOuter = new THREE.Mesh(cyl, bm('#ff6a10', 0.34))
    this.beamMesh.add(this.beamCore, this.beamOuter); this.beamMesh.visible = false
    scene.add(this.beamMesh)
    this.moteConf = null
    this.colors = new Map()
  }

  color(hex) { let c = this.colors.get(hex); if (!c) this.colors.set(hex, c = new THREE.Color(hex)); return c }

  setScale(px) { this.sparks.material.uniforms.scale.value = this.solids.material.uniforms.scale.value = px }

  flash(kind, x, y, z, color, size, life, grow = 1.6, spin = 0) {
    const e = this.sprites.find(e => e.life <= 0) || this.sprites[0]
    Object.assign(e, { life, max: life, size, grow })
    e.s.material.map = this.tex[kind]; e.s.material.color.set(color); e.s.material.rotation = spin
    e.s.position.set(x, y, z); e.s.scale.setScalar(size); e.s.visible = true
  }

  burst(x, y, color, n, speed, { z = 0.25, g = 9, life = 0.45, size = 0.09, dir = 0, up = 0 } = {}) {
    n = Math.ceil(n * this.amount)
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random() * 0.7)
      this.sparks.spawn({ x, y, z, vx: Math.cos(a) * v + dir * speed * 0.55, vy: Math.sin(a) * v + up, vz: (Math.random() - 0.5) * v * 0.5, g, drag: 3, life: life * (0.5 + Math.random()), size: size * (0.6 + Math.random()), color: this.color(color) })
    }
  }

  hit({ x, y, blocked, big, element, face }) {
    const [a, b] = ELEMENT[element] || ELEMENT.plain
    if (blocked) {
      this.flash('ring', x, y, 0.5, '#8fd0ff', 0.5, 0.18, 2.2)
      this.flash('glow', x, y, 0.5, '#4f8cff', 0.9, 0.12, 1.2)
      this.burst(x, y, '#bfe4ff', 9, 3.2, { dir: face, life: 0.25, size: 0.06 })
      return
    }
    this.flash('star', x, y, 0.55, a, big ? 1.25 : 0.8, big ? 0.17 : 0.12, 1.5, Math.random() * 6)
    this.flash('glow', x, y, 0.5, b, big ? 1.8 : 1.0, 0.14, 1.2)
    if (big) this.flash('ring', x, y, 0.5, b, 0.6, 0.28, 3.4)
    this.burst(x, y, a, big ? 22 : 11, big ? 6.5 : 4.5, { dir: face })
    this.burst(x, y, b, big ? 26 : 10, big ? 5 : 3.5, { dir: face, size: 0.12, life: 0.55 })
  }

  dust(x, n = 10) {
    for (let i = 0; i < Math.ceil(n * this.amount); i++) this.solids.spawn({ x: x + (Math.random() - 0.5) * 0.5, y: 0.06, z: (Math.random() - 0.5) * 0.6, vx: (Math.random() - 0.5) * 2.2, vy: Math.random() * 0.7, drag: 4, life: 0.35 + Math.random() * 0.25, size: 0.14 + Math.random() * 0.14, shrink: 0.2, color: this.color('#b9aec0') })
  }

  /** One twinkle of the ring of stars over a dazed fighter. */
  star(x, y, z) { this.sparks.spawn({ x, y, z, life: 0.16, size: 0.13, color: this.color('#ffe766') }) }

  /** Fireworks for a champion. */
  firework(x, y) {
    const c = ['#ff5fae', '#4fe4ff', '#ffd23f', '#8dff9a', '#c58bff'][Math.floor(Math.random() * 5)]
    this.flash('glow', x, y, -2, c, 1.6, 0.25, 1.4)
    this.burst(x, y, c, 46, 4.5, { z: -2, g: 2.2, life: 1.1, size: 0.13 })
  }

  /** Aura rising off a fighter whose meter is full or who is winding up a super. */
  aura(x, y, element, strength = 1) {
    if (Math.random() > 0.55 * strength * this.amount) return
    const [a, b] = ELEMENT[element] || ELEMENT.plain
    this.sparks.spawn({ x: x + (Math.random() - 0.5) * 0.65, y: y + Math.random() * 1.5, z: (Math.random() - 0.5) * 0.5, vy: 0.8 + Math.random(), life: 0.5, size: 0.07 + Math.random() * 0.08 * strength, color: this.color(Math.random() < 0.5 ? a : b) })
  }

  projectiles(list, alpha) {
    while (this.balls.length < list.length) {
      const g = new THREE.Group()
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }))
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex.glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))
      const ring = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex.ring, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))
      g.add(core, halo, ring); this.scene.add(g)
      this.balls.push({ g, core, halo, ring })
    }
    this.balls.forEach((ball, i) => {
      const p = list[i]
      ball.g.visible = !!p
      if (!p) return
      const [a, b] = ELEMENT[p.element] || ELEMENT.plain
      ball.g.position.set(p.x + p.vx / 60 * alpha, p.y, 0.05)
      ball.core.material.color.set(a); ball.core.scale.set(p.r * 0.65, p.r * (p.wave ? 0.9 : 0.6), p.r * 0.6); ball.core.rotation.x += 0.3; ball.core.rotation.z += 0.21
      ball.halo.material.color.set(b); ball.halo.scale.setScalar(p.r * 5.5)
      ball.ring.material.color.set(a); ball.ring.scale.set(p.r * 2.2, p.r * 3.4, 1)
    })
  }

  trailOfProjectile(p) {
    const [a, b] = ELEMENT[p.element] || ELEMENT.plain
    for (let i = 0; i < 2; i++) this.sparks.spawn({ x: p.x - p.vx * 0.012 * Math.random(), y: p.y + (Math.random() - 0.5) * p.r, z: (Math.random() - 0.5) * p.r, vx: -p.vx * 0.12, vy: p.wave ? 1 + Math.random() : (Math.random() - 0.5) * 1.2, g: p.wave ? 4 : 0, life: 0.28, size: p.r * 0.8, color: this.color(i ? a : b) })
  }

  beam(on, x, y, face, element, t) {
    this.beamMesh.visible = on
    if (!on) return
    const [a, b] = ELEMENT[element] || ELEMENT.plain
    this.beamCore.material.color.set(a); this.beamOuter.material.color.set(b)
    const w = 0.15 + Math.sin(t * 40) * 0.03, len = 11
    this.beamMesh.position.set(x, y, 0.1)
    this.beamMesh.rotation.y = face > 0 ? 0 : Math.PI
    this.beamCore.scale.set(len, w, w); this.beamOuter.scale.set(len, w * 2.1, w * 2.1)
    this.flash('glow', x, y, 0.4, b, 1.3, 0.05, 1)
    this.burst(x + face * Math.random() * 6, y + (Math.random() - 0.5) * 0.5, a, 3, 2.5, { g: 0, life: 0.3, dir: face })
  }

  weather(conf, dt) {
    if (!this.moteConf) this.moteConf = { list: [] }
    const list = this.moteConf.list, want = Math.floor(conf.n * this.amount)
    while (list.length < want) {
      const solid = conf.solid
      list.push({ x: (Math.random() - 0.5) * 16, y: Math.random() * 6, z: Math.random() * 6 - 4, p: Math.random() * 6, solid })
    }
    const points = this.weatherPoints || this.makeWeather(conf)
    const pos = points.geometry.attributes.position.array
    for (let i = 0; i < want; i++) {
      const m = list[i]
      m.p += dt
      m.x += (conf.vx + Math.sin(m.p * 1.7) * 0.25) * dt; m.y += conf.vy * dt
      if (m.y < 0) m.y += 6; if (m.y > 6) m.y -= 6
      if (m.x < -8) m.x += 16; if (m.x > 8) m.x -= 16
      pos.set([m.x, m.y, m.z], i * 3)
    }
    points.geometry.attributes.position.needsUpdate = true
    points.geometry.setDrawRange(0, want)
  }

  makeWeather(conf) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(400 * 3), 3).setUsage(THREE.DynamicDrawUsage))
    const m = new THREE.PointsMaterial({ color: conf.color, size: conf.size, map: this.tex.glow, transparent: true, depthWrite: false, blending: conf.solid ? THREE.NormalBlending : THREE.AdditiveBlending, opacity: 0.85 })
    this.weatherPoints = new THREE.Points(g, m)
    this.weatherPoints.frustumCulled = false
    this.scene.add(this.weatherPoints)
    return this.weatherPoints
  }

  clearWeather() {
    if (this.weatherPoints) { this.scene.remove(this.weatherPoints); this.weatherPoints.geometry.dispose(); this.weatherPoints.material.dispose(); this.weatherPoints = null }
    this.moteConf = null
  }

  clear() {
    for (const e of this.sprites) { e.life = 0; e.s.visible = false }
    for (const d of this.sparks.data) d.life = 0
    for (const d of this.solids.data) d.life = 0
    for (const t of this.trails) { t.pts.length = 0; t.object.visible = false }
    this.beamMesh.visible = false
    for (const b of this.balls) b.g.visible = false
  }

  update(dt) {
    this.sparks.update(dt); this.solids.update(dt)
    for (const e of this.sprites) {
      if (e.life <= 0) continue
      e.life -= dt
      const t = Math.max(0, e.life / e.max)
      e.s.scale.setScalar(e.size * (1 + (e.grow - 1) * (1 - t)))
      e.s.material.opacity = Math.min(1, t * 1.6)
      if (e.life <= 0) e.s.visible = false
    }
  }

  dispose() {
    this.clearWeather()
    this.sparks.dispose(); this.solids.dispose()
    for (const t of this.trails) t.dispose()
    for (const e of this.sprites) e.s.material.dispose()
    for (const b of this.balls) { b.core.geometry.dispose(); b.core.material.dispose(); b.halo.material.dispose(); b.ring.material.dispose() }
    this.beamCore.geometry.dispose(); this.beamCore.material.dispose(); this.beamOuter.material.dispose()
    for (const t of Object.values(this.tex)) t.dispose()
  }
}
