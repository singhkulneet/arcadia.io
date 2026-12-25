// What kind of night it is at each ground: rain, snow, mist, embers from the chimneys or a clear sky,
// plus the things every lamplit cage has: pools of light on the turf, moths at the lamps and cameras flashing in the crowd.
import * as THREE from 'three'
import { PITCH } from './sim.js'
import { LAMPS } from './ground.js'

const { L, W } = PITCH
export const NIGHTS = { lamplighters: 'clear', herons: 'mist', rivets: 'rain', moths: 'clear', goats: 'snow', hounds: 'rain', kites: 'clear', coppers: 'mist', bargemen: 'rain', sparks: 'embers', larks: 'snow', ferns: 'mist' }
export const NIGHT_NAMES = { clear: 'a clear night', mist: 'mist off the water', rain: 'rain, and a quick pitch', snow: 'snow, and a slow pitch', embers: 'embers on the wind' }
/** How much the turf holds the ball up: a wet pitch is quick, a white one is slow. */
export const GRIP = { clear: 1, mist: 1, rain: 0.72, snow: 1.3, embers: 1 }
export const nightOf = team => NIGHTS[team.id] || 'clear'

function dot(inner, outer) {
  const c = document.createElement('canvas'); c.width = c.height = 64
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  gr.addColorStop(0, inner); gr.addColorStop(1, outer)
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(c)
}

export class Night {
  constructor(scene, host, quality) {
    this.scene = scene; this.kind = nightOf(host); this.trash = []; this.root = new THREE.Group()
    scene.add(this.root)
    const keep = o => { this.trash.push(o); return o }
    const amount = quality.particles, detail = quality.level
    const soft = keep(dot('rgba(255,255,255,1)', 'rgba(255,255,255,0)'))

    // Warm pools on the turf under each lamp, in one mesh.
    const pos = [], uv = [], idx = []
    LAMPS.forEach(([x, z], i) => {
      const cx = x * 0.72, cz = z * 0.62, s = 8.5, n = i * 4
      pos.push(cx - s, 0.022, cz - s, cx + s, 0.022, cz - s, cx + s, 0.022, cz + s, cx - s, 0.022, cz + s)
      uv.push(0, 0, 1, 0, 1, 1, 0, 1); idx.push(n, n + 2, n + 1, n, n + 3, n + 2)
    })
    const pg = keep(new THREE.BufferGeometry())
    pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); pg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); pg.setIndex(idx)
    const pools = new THREE.Mesh(pg, keep(new THREE.MeshBasicMaterial({ map: soft, color: '#ffcf8a', transparent: true, opacity: this.kind === 'mist' ? 0.2 : this.kind === 'rain' ? 0.24 : 0.13, depthWrite: false, blending: THREE.AdditiveBlending })))
    pools.renderOrder = 1; this.root.add(pools)

    const points = (n, size, color, opacity, additive) => {
      const g = keep(new THREE.BufferGeometry())
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
      const p = new THREE.Points(g, keep(new THREE.PointsMaterial({ map: soft, size, color, transparent: true, opacity, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: !additive })))
      p.frustumCulled = false; p.renderOrder = 6; this.root.add(p)
      return p
    }
    // Moths round the lamp heads. More of them on a clear night.
    this.mothN = detail >= 1 ? (this.kind === 'clear' ? 9 : this.kind === 'rain' || this.kind === 'snow' ? 0 : 5) * LAMPS.length : 0
    if (this.mothN) { this.moths = points(this.mothN, 0.16, '#fff3d6', 0.9, true); this.seeds = Array.from({ length: this.mothN }, () => [Math.random() * 6.283, 0.5 + Math.random() * 1.6, 1.5 + Math.random() * 2.5, Math.random() * 6.283]) }
    // Cameras in the crowd, only seen when something happens.
    this.flashN = detail >= 1 ? 26 : 0
    if (this.flashN) { this.flashes = points(this.flashN, 1.1, '#ffffff', 1, true); this.flashes.visible = false }

    // The weather itself, in a box that follows the play.
    this.box = { x: 24, y: 11, z0: -W - 6, z1: W + 6 }
    const fall = (n, make) => Array.from({ length: n }, () => make(Math.random))
    if (this.kind === 'rain' && amount > 0.2) {
      this.dropN = Math.round(420 * amount)
      this.drops = fall(this.dropN, r => ({ x: (r() * 2 - 1) * this.box.x, y: r() * this.box.y, z: this.box.z0 + r() * (this.box.z1 - this.box.z0), v: 17 + r() * 7 }))
      const g = keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.dropN * 6), 3))
      this.rain = new THREE.LineSegments(g, keep(new THREE.LineBasicMaterial({ color: '#cfdcf7', transparent: true, opacity: 0.5, depthWrite: false })))
      this.rain.frustumCulled = false; this.rain.renderOrder = 6; this.root.add(this.rain)
      // Drops landing on the pitch.
      this.splashN = Math.round(70 * amount); this.splashes = points(this.splashN, 0.22, '#e6efff', 0.55, true)
    } else if (this.kind === 'snow' && amount > 0.2) {
      this.flakeN = Math.round(520 * amount)
      this.flakeData = fall(this.flakeN, r => ({ x: (r() * 2 - 1) * this.box.x, y: r() * this.box.y, z: this.box.z0 + r() * (this.box.z1 - this.box.z0), v: 1.2 + r() * 1.3, a: r() * 6.283 }))
      this.flakes = points(this.flakeN, 0.26, '#ffffff', 0.95, false)
      // It is settling: a patchy white over the turf and the street.
      const c = document.createElement('canvas'); c.width = c.height = 256
      const g = c.getContext('2d')
      for (let i = 0; i < 520; i++) { const x = Math.random() * 256, y = Math.random() * 256, rad = 6 + Math.random() * 26, gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(255,255,255,.2)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2) }
      const frostMap = keep(new THREE.CanvasTexture(c)); frostMap.wrapS = frostMap.wrapT = THREE.RepeatWrapping; frostMap.repeat.set(3, 2)
      const frost = new THREE.Mesh(keep(new THREE.PlaneGeometry(L * 2 + 14, W * 2 + 12).rotateX(-Math.PI / 2).translate(0, 0.018, 0)), keep(new THREE.MeshBasicMaterial({ map: frostMap, transparent: true, opacity: 0.55, depthWrite: false })))
      frost.renderOrder = 1; this.root.add(frost)
    } else if (this.kind === 'embers' && amount > 0.2) {
      this.flakeN = Math.round(110 * amount)
      this.flakeData = fall(this.flakeN, r => ({ x: (r() * 2 - 1) * this.box.x, y: r() * this.box.y, z: this.box.z0 + r() * (this.box.z1 - this.box.z0), v: -(0.7 + r() * 1.2), a: r() * 6.283 }))
      this.flakes = points(this.flakeN, 0.17, '#ff9a3d', 0.95, true)
    } else if (this.kind === 'mist' && detail >= 1) {
      this.banks = []
      const mat = keep(new THREE.SpriteMaterial({ map: soft, color: '#b8c6dc', transparent: true, opacity: 0.085, depthWrite: false }))
      for (let i = 0; i < 7; i++) {
        const s = new THREE.Sprite(mat); s.scale.set(26 + Math.random() * 14, 5 + Math.random() * 3, 1); s.renderOrder = 6
        s.position.set((Math.random() * 2 - 1) * 26, 1.4 + Math.random() * 2.5, -W - 2 + Math.random() * 8 - (i % 2) * 6)
        this.banks.push({ s, v: (Math.random() < 0.5 ? -1 : 1) * (0.3 + Math.random() * 0.5) }); this.root.add(s)
      }
    }
    // Mist and snow close the town in; rain dims it a little.
    this.fog = this.kind === 'mist' ? [28, 78] : this.kind === 'snow' ? [42, 110] : this.kind === 'rain' ? [48, 125] : [60, 150]
  }

  update(time, dt, excite, cx, still) {
    const b = this.box
    if (this.moths) {
      const p = this.moths.geometry.attributes.position, per = this.mothN / LAMPS.length
      for (let i = 0; i < this.mothN; i++) {
        const [x, z] = LAMPS[Math.floor(i / per)], s = this.seeds[i], a = s[0] + time * s[2] * (still ? 0.2 : 1)
        p.setXYZ(i, x * 0.95 + Math.cos(a) * s[1], 8.5 + Math.sin(a * 1.7 + s[3]) * 0.7 - s[1] * 0.3, z * 0.94 + Math.sin(a) * s[1])
      }
      p.needsUpdate = true
    }
    if (this.flashes) {
      const on = excite > 0.45 && !still
      this.flashes.visible = on
      if (on) {
        const p = this.flashes.geometry.attributes.position
        for (let i = 0; i < this.flashN; i++) {
          if (Math.random() < excite * 0.5) p.setXYZ(i, cx + (Math.random() * 2 - 1) * 20, 1.6 + Math.random() * 3.6, -W - 3 - Math.random() * 6)
          else p.setXYZ(i, 0, -50, 0)
        }
        p.needsUpdate = true
      }
    }
    if (this.rain) {
      const p = this.rain.geometry.attributes.position
      this.drops.forEach((d, i) => {
        d.y -= d.v * dt; d.x -= 2.2 * dt
        if (d.y < 0) { d.y = ((d.y % b.y) + b.y) % b.y; d.x = cx + (Math.random() * 2 - 1) * b.x }
        p.setXYZ(i * 2, d.x, d.y, d.z); p.setXYZ(i * 2 + 1, d.x + 0.1, d.y + 0.8, d.z)
      })
      p.needsUpdate = true
      const sp = this.splashes.geometry.attributes.position
      for (let i = 0; i < this.splashN; i++) if (Math.random() < 0.25) sp.setXYZ(i, cx + (Math.random() * 2 - 1) * 22, 0.04, (Math.random() * 2 - 1) * W)
      sp.needsUpdate = true
    }
    if (this.flakes) {
      const p = this.flakes.geometry.attributes.position, up = this.kind === 'embers'
      this.flakeData.forEach((d, i) => {
        d.y -= d.v * dt; d.a += dt * (up ? 2.2 : 1.1); d.x += Math.sin(d.a) * dt * (up ? 0.9 : 0.5) + (up ? 0.6 : -0.3) * dt
        if (d.y < 0 || d.y > b.y) { d.y = up ? 0 : b.y - Math.random(); d.x = cx + (Math.random() * 2 - 1) * b.x }
        p.setXYZ(i, d.x, d.y, d.z)
      })
      p.needsUpdate = true
      if (up) this.flakes.material.opacity = 0.75 + Math.sin(time * 9) * 0.2
    }
    if (this.banks && !still) for (const k of this.banks) { k.s.position.x += k.v * dt; if (Math.abs(k.s.position.x) > 34) k.v = -k.v }
  }

  dispose() {
    this.scene.remove(this.root)
    for (const o of this.trash) o.dispose()
  }
}
