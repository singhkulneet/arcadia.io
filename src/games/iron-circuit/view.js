// Everything drawn: the camera, the two fighters and their animation, the stage and effects.
import * as THREE from 'three'
import { createRenderer, applyView } from '../../core/gfx.js'
import { Model } from './rig.js'
import { POSES, clonePose, mixPose, applyPose, Tail } from './anim.js'
import { buildStage } from './stages.js'
import { FX, ELEMENT } from './fx.js'
import { PALETTES } from './fighters.js'

const TAN = Math.tan(16 * Math.PI / 180) // half the vertical field of view
const smooth = k => k * k * (3 - 2 * k)
const clamp01 = k => Math.max(0, Math.min(1, k))

/** A fighter's colours in one of the unlockable palettes. */
export function lookFor(def, palette = 0) {
  const p = PALETTES[palette] || PALETTES[0]
  if (!p.hue && !p.echo) return def.look
  const c = new THREE.Color(), hsl = {}, out = { ...def.look }
  for (const k of ['top', 'pants', 'boots', 'gloves', 'belt', 'accent', 'cuffs', 'hair', 'knees', 'pauldrons', 'gauntlets', 'wraps', 'sole']) {
    if (!out[k]) continue
    c.set(out[k]).getHSL(hsl, THREE.SRGBColorSpace)
    if (p.echo) {
      const gold = k === 'accent' || k === 'belt' || k === 'cuffs'
      c.setHSL(gold ? 0.12 : 0.74, gold ? 0.9 : 0.25, gold ? 0.55 : hsl.l * 0.32 + 0.03, THREE.SRGBColorSpace)
    } else c.setHSL((hsl.h + p.hue) % 1, hsl.s, hsl.l, THREE.SRGBColorSpace)
    out[k] = '#' + c.getHexString(THREE.SRGBColorSpace)
  }
  if (p.echo) out.eyes = '#ff2a3a'
  return out
}

class Actor {
  constructor(scene, def, palette, quality, shadowTex) {
    this.def = def
    this.model = new Model(lookFor(def, palette), { outline: quality.level >= 1 })
    this.model.scale = def.scale
    this.pose = clonePose(POSES[def.stance])
    this.target = clonePose(this.pose)
    this.tail = new Tail()
    this.x = this.px = 0; this.y = this.py = 0; this.face = 1
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.6), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }))
    this.blob.rotation.x = -Math.PI / 2
    scene.add(this.model.group, this.blob)
    this.time = Math.random() * 10
    this.walk = 0
  }
  dispose() { this.model.dispose(); this.blob.geometry.dispose(); this.blob.material.dispose(); this.blob.removeFromParent() }

  /** Works out this update's pose from the fighter's state. */
  animate(f, dt, intro) {
    const def = this.def, P = this.target, guard = POSES[def.stance]
    let rate = 0.32
    this.time += dt
    const set = p => mixPose(P, p, p, 0)
    const blend = (a, b, k) => mixPose(P, a, b, smooth(clamp01(k)))
    const t = f.t
    let air = f.y > 0.01, breathe = Math.sin(this.time * 2.4), hand = 0

    if (f.speaking) { set(POSES.talk); P.a[0] += Math.sin(this.time * 4.4) * 9; P.a[1] += Math.sin(this.time * 3.1) * 14; P.h += Math.sin(this.time * 2.2) * 4; rate = 0.14 }
    else if (intro && f.state === 'idle') { blend(POSES.intro, guard, (intro - 60) / 36); rate = 0.18 }
    else switch (f.state) {
      case 'walk': {
        this.walk += dt * f.vx * f.face * 2.6
        const k = 0.5 + 0.5 * Math.sin(this.walk * Math.PI)
        blend(POSES.walkA, POSES.walkB, k)
        P.a = [...guard.a]; P.b = [...guard.b]; P.p = guard.p; P.s = guard.s
        P.x = guard.x
        break
      }
      case 'crouch': set(POSES.crouch); break
      case 'block': case 'blockstun': set(f.crouching ? POSES.blockLow : POSES.block); rate = 0.55; if (f.state === 'blockstun') P.x -= 0.06; break
      case 'prejump': blend(guard, POSES.crouch, 0.6); rate = 0.5; break
      case 'air': blend(POSES.jumpUp, POSES.jumpFall, 0.5 - f.vy / 12); rate = 0.3; break
      case 'land': blend(guard, POSES.crouch, 0.55 - t * 0.08); rate = 0.5; break
      case 'dash': set(POSES.dash); rate = 0.45; break
      case 'backdash': set(POSES.backdash); rate = 0.45; break
      case 'hit': set(POSES[f.hitKind || 'hitMid']); rate = 0.6; break
      case 'airhit': set(POSES.airHit); P.rot -= Math.min(46, t * 2.2); rate = 0.35; air = true; break
      case 'down': set(POSES.down); rate = 0.45; breathe = 0; break
      case 'getup': blend(POSES.getup, guard, (t - 8) / 10); rate = 0.3; break
      case 'thrown': set(POSES.thrown); P.rot -= t * 5; rate = 0.4; air = true; break
      case 'dizzy': set(POSES.dizzy); P.x += Math.sin(this.time * 5) * 0.09; P.tw += Math.sin(this.time * 3.6) * 14; P.h += Math.sin(this.time * 7) * 8; rate = 0.22; break
      case 'splat': set(POSES.splat); rate = 0.6; air = true; break
      case 'win': set(POSES.win); P.a[0] += Math.sin(this.time * 7) * 7; rate = 0.14; break
      case 'lose': set(POSES.lose); rate = 0.08; break
      case 'attack': {
        const m = f.move, [windup, ...strikes] = m.anim.map(n => POSES[n])
        rate = 0.62
        if (m.kind === 'throwing') { blend(windup, strikes[0], t / (m.rc * 0.6)); break }
        const end = m.st + m.ac
        if (t <= m.st) {
          const k = t / m.st
          if (k < 0.62) blend(this.pose, windup, k / 0.62 + 0.3); else blend(windup, strikes[0], (k - 0.62) / 0.38)
        } else if (t <= end) {
          const n = m.every ? Math.floor((t - m.st - 1) / m.every) : 0
          set(strikes[n % strikes.length])
          if (m.every) { const into = ((t - m.st - 1) % m.every) / m.every; if (into > 0.6) blend(strikes[n % strikes.length], windup, (into - 0.6) * 0.9) }
          if (m.spin) P.spin = (t - m.st) * 30
          if (m.kind === 'flurry' && m.anim[2] === 'spinStaff') hand = (t * 46) % 360
        } else {
          blend(strikes[strikes.length - 1], guard, (t - end - m.rc * 0.25) / (m.rc * 0.75))
          rate = 0.45
        }
        break
      }
      default: {
        set(guard)
        const style = def.idle, w = this.time
        if (style === 'bounce') { const b = Math.abs(Math.sin(w * 6)); P.l[1] -= b * 9; P.r[1] -= b * 8; P.l[1] += 6; P.r[1] += 6; P.a[0] += Math.sin(w * 6) * 3 }
        else if (style === 'dance') { P.l[0] += Math.sin(w * 3.2) * 11; P.r[0] += Math.sin(w * 3.2 + Math.PI) * 9; P.x += Math.sin(w * 3.2) * 0.04; P.tw += Math.sin(w * 3.2) * 8 }
        else if (style === 'sway') { P.x += Math.sin(w * 2) * 0.05; P.tw += Math.sin(w * 2) * 12; P.a[1] += Math.sin(w * 2.6) * 10 }
        else if (style === 'heavy') { P.s += breathe * 2.5; P.a[0] += breathe * 3; P.b[0] += breathe * 3 }
        else { P.a[0] += Math.sin(w * 2) * 4; hand = Math.sin(w * 2) * 5 }
        rate = 0.2
      }
    }
    mixPose(this.pose, this.pose, P, rate)
    this.extra = { breathe, hand, air: air || (f.state === 'attack' && (f.move.air || f.move.kind === 'rise' || f.move.kind === 'dive')), z: f.state === 'attack' ? 0.06 : 0 }
    this.px = this.x; this.py = this.y
    this.x = f.x; this.y = f.y; this.face = f.face
    if (Math.abs(this.x - this.px) > 0.6) this.px = this.x // teleports don't glide
    const u = this.model.uniforms
    u.flash.value = f.flash > 2 ? 0.42 : f.frozen > 0 ? 0.5 : 0
    u.flashColor.value.set(f.frozen > 0 && f.flash <= 2 ? '#8fdcff' : '#ffffff')
    const hidden = f.state === 'attack' && ((f.move.kind === 'tele' && t > 4 && t < f.move.st - 2) || (f.move.vanish && t < f.move.st + f.move.ac && t % 4 < 2))
    this.model.group.visible = !hidden
  }

  draw(alpha, dt) {
    const x = this.px + (this.x - this.px) * alpha, y = this.py + (this.y - this.py) * alpha
    this.tail.update(this.model, x, y, this.face, dt, this.time)
    applyPose(this.model, this.pose, x, y, this.face, this.extra || {})
    this.blob.position.set(x, 0.006, 0)
    this.blob.scale.setScalar(Math.max(0.45, 1 - y * 0.28) * this.def.scale)
  }
}

export class View {
  constructor(ctx) {
    this.ctx = ctx
    this.quality = ctx.quality
    this.renderer = createRenderer(ctx)
    this.renderer.toneMapping = THREE.NoToneMapping // the colours are hand picked
    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.3, 80)
    const c = document.createElement('canvas'); c.width = c.height = 64
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 4, 32, 32, 31)
    gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64)
    this.shadowTex = new THREE.CanvasTexture(c)
    this.fx = new FX(this.scene, ctx.quality.particles)
    this.actors = []
    this.stage = null
    this.stageId = ''
    this.cam = { x: 0, y: 1.05, d: 6, roll: 0 }
    this.shake = 0
    this.t = 0
    this.focus = null
    this.showcase = null
    // Drawn between the arena and the fighters to push the arena back while a super plays.
    this.dim = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.MeshBasicMaterial({ color: '#06030f', transparent: true, opacity: 0, depthWrite: false, fog: false }))
    this.dim.position.set(0, 6, -1.6); this.dim.visible = false
    this.scene.add(this.dim)
    this.punch = 0
  }

  setStage(id) {
    if (this.stageId === id) return
    if (this.stage) this.stage.dispose()
    this.fx.clearWeather()
    this.stageId = id
    this.stage = buildStage(id, this.scene, this.quality)
    for (const a of this.actors) a.model.uniforms.rimColor.value.set(this.stage.rim)
    this.reflect()
  }

  reflect() {
    for (const a of this.actors) if (a.model.mirror && this.stage) a.model.mirror.material.opacity = this.stage.gloss
  }

  setActors(list) {
    for (const a of this.actors) a.dispose()
    this.actors = list.map(([def, palette]) => {
      const a = new Actor(this.scene, def, palette, this.quality, this.shadowTex)
      if (this.stage) a.model.uniforms.rimColor.value.set(this.stage.rim)
      if (this.quality.reflections) a.model.addReflection(this.scene)
      return a
    })
    this.reflect()
    this.fx.clear()
  }

  resize(view) {
    applyView(this.renderer, this.camera, view)
    this.fx.setScale(view.h * view.dpr / (2 * TAN))
  }

  setQuality(q) {
    this.quality = q
    for (const a of this.actors) if (a.model.mirror) a.model.mirror.visible = q.reflections
    this.renderer.shadowMap.enabled = q.shadows
    this.fx.amount = q.particles
    if (this.stage) { this.stage.key.castShadow = q.shadows; this.scene.traverse(o => { if (o.material) o.material.needsUpdate = true }) }
  }

  kick(amount) { if (!this.ctx.settings.reducedMotion) this.shake = Math.min(0.14, Math.max(this.shake, amount)) }

  /** A quick push in of the camera, for parries and other moments. */
  zoom(amount) { if (!this.ctx.settings.reducedMotion) this.punch = Math.max(this.punch, amount) }

  /** One fixed step of animation and effects during a fight. */
  update(dt, sim) {
    this.t += dt
    const still = sim.hitstop > 0
    const frozen = sim.freeze > 0
    this.focus = frozen ? sim.freezer : null
    sim.f.forEach((f, i) => {
      const a = this.actors[i]
      if (!a) return
      if (frozen && f !== sim.freezer) return
      a.animate(f, still ? dt * 0.1 : dt, sim.phase === 'intro' ? sim.phaseT : 0)
      if (f.state === 'dizzy') { const w = this.t * 6; for (let k = 0; k < 3; k += 1) this.fx.star(f.x + Math.cos(w + k * 2.1) * 0.32, 1.95 * a.def.scale + Math.sin(w + k * 2.1) * 0.07, Math.sin(w + k * 2.1) * 0.3) }
      if (f.state === 'attack' && f.move.ex && !frozen) this.fx.aura(f.x, f.y, f.def.element, 1.6)
      if (f.meter >= 100 && !frozen) this.fx.aura(f.x, f.y, f.def.element, 0.45)
      if (frozen) for (let k = 0; k < 4; k++) this.fx.aura(f.x, f.y, f.def.element, 1.8)
      // a ribbon behind the striking limb
      const trail = this.fx.trails[i], m = f.move
      if (m && f.state === 'attack' && m.kind !== 'throwing' && f.t > m.st - 3 && f.t <= m.st + m.ac + 2 && a.model.bones[m.limb]) {
        const tip = new THREE.Vector3(), base = new THREE.Vector3()
        const limb = m.limb, root = limb.endsWith('H') ? limb[0] + 'E' : limb.endsWith('F') ? limb[0] + 'K' : limb === 'aS' ? 'chest' : 'neck'
        a.model.bones[limb].getWorldPosition(tip); a.model.bones[root].getWorldPosition(base)
        if (f.def.look.staff && limb === 'bH') { const dir = tip.clone().sub(base).normalize(); tip.addScaledVector(dir, 0.75) }
        trail.color.set(m.special ? ELEMENT[f.def.element][1] : '#cfe6ff')
        trail.push(tip, base.lerp(tip, 0.35))
      } else trail.push(null)
      if (f.state === 'dash' && f.t % 4 === 1) this.fx.dust(f.x - f.face * 0.2, 4)
    })
    for (const p of sim.projectiles) this.fx.trailOfProjectile(p)
    const beamer = sim.f.find(f => f.state === 'attack' && f.move.kind === 'beam' && f.t > f.move.st && f.t <= f.move.st + f.move.ac)
    this.fx.beam(!!beamer && !frozen, beamer ? beamer.x + beamer.face * 0.7 : 0, beamer ? 1.33 * beamer.def.scale : 0, beamer ? beamer.face : 1, beamer && beamer.def.element, this.t)
    const dim = frozen ? 0.62 : sim.f.some(f => f.state === 'attack' && f.move.super) ? 0.4 : sim.phase === 'ko' && sim.phaseT < 70 ? 0.3 : 0
    const dm = this.dim.material
    dm.opacity += (dim - dm.opacity) * 0.2
    this.dim.visible = dm.opacity > 0.02
    this.punch *= 0.9
    this.fx.update(still ? dt * 0.35 : frozen ? dt * 0.5 : dt)
    if (this.stage) { this.stage.update(dt); this.fx.weather(this.stage.motes, frozen ? 0 : dt) }

    // camera: keep both in view, lean in for supers and knockouts
    const [a, b] = sim.f
    const aspect = this.camera.aspect || 1.8
    let x = (a.x + b.x) / 2
    const spread = Math.abs(a.x - b.x) + 1.9
    const high = Math.max(a.y, b.y)
    let d = Math.max(5.4, spread / 2 / (TAN * aspect), (2.6 + high * 0.7) / 2 / TAN)
    let y = 1.08 + high * 0.28
    let rate = 0.12
    if (this.focus) { x = this.focus.x + this.focus.face * 0.35; d = 3.9; y = 1.22; rate = 0.2 }
    else if (sim.phase === 'intro' && sim.phaseT < 45) { d *= 1.18; y += 0.15 }
    else if (sim.phase === 'ko' && sim.phaseT < 90) { const loser = sim.winner === null ? null : sim.f[1 - sim.winner]; if (loser) x = (x + loser.x) / 2; d *= 0.86 }
    d *= 1 - this.punch
    const halfW = d * TAN * aspect
    x = Math.max(-7.6 + halfW, Math.min(7.6 - halfW, x))
    if (7.6 - halfW < 0) x = 0
    this.cam.x += (x - this.cam.x) * rate; this.cam.y += (y - this.cam.y) * rate; this.cam.d += (d - this.cam.d) * rate
    this.shake *= 0.86
  }

  /** Menu screens: one or two fighters standing to the right of the menu, or face to face for a story scene. */
  idle(dt, x = 1.1, speaker = -1) {
    this.t += dt
    this.dim.material.opacity = 0; this.dim.visible = false
    this.actors.forEach((a, i) => {
      const fake = { state: 'idle', speaking: i === speaker, t: 0, x: this.actors.length > 1 ? x + (i ? 0.75 : -0.75) : x, y: 0, vx: 0, face: this.actors.length > 1 ? (i ? -1 : 1) : -1, flash: 0, frozen: 0 }
      a.animate(fake, dt, 0)
      a.px = a.x
    })
    this.fx.trails.forEach(t => t.push(null))
    this.fx.beam(false)
    this.fx.update(dt)
    if (this.stage) { this.stage.update(dt); this.fx.weather(this.stage.motes, dt) }
    const aspect = this.camera.aspect || 1.8
    const d = Math.max(4.6, 4.2 / (TAN * aspect * 2))
    this.cam.x += (0 - this.cam.x) * 0.1; this.cam.y += ((x ? 1.02 : 0.88) - this.cam.y) * 0.1; this.cam.d += (d - this.cam.d) * 0.1
  }

  render(alpha, frameDt) {
    for (const a of this.actors) a.draw(alpha, frameDt)
    const s = this.shake, t = this.t * 60
    const sx = Math.sin(t * 2.3) * s, sy = Math.cos(t * 3.1) * s
    this.camera.position.set(this.cam.x + sx, this.cam.y + 0.42 + sy, this.cam.d)
    this.camera.lookAt(this.cam.x + sx, this.cam.y + sy, 0)
    if (this.stage) this.stage.follow(this.cam.x)
    this.renderer.render(this.scene, this.camera)
  }

  /** A head-and-shoulders picture of each fighter for the select cards. */
  portraits(fighters) {
    const size = 160
    const r = this.renderer, scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, 0.2, 10)
    const key = new THREE.DirectionalLight('#fff2e0', 1.9); key.position.set(2, 3, 2)
    scene.add(new THREE.HemisphereLight('#cfd8ff', '#3a2a40', 1.4), key)
    const target = new THREE.WebGLRenderTarget(size, size, { colorSpace: THREE.SRGBColorSpace, samples: 4 })
    const pixels = new Uint8Array(size * size * 4)
    const out = fighters.map(def => {
      const m = new Model(def.look)
      m.uniforms.rimColor.value.set(def.colour)
      scene.add(m.group)
      applyPose(m, POSES[def.stance], 0, 0, 1)
      const head = new THREE.Vector3()
      m.bones.head.getWorldPosition(head)
      cam.position.set(head.x + 1.55, head.y + 0.1, head.z + 1.15)
      cam.lookAt(head.x, head.y - 0.02, head.z)
      r.setRenderTarget(target); r.setClearColor(0x000000, 0); r.clear(); r.render(scene, cam)
      r.readRenderTargetPixels(target, 0, 0, size, size, pixels)
      const c = document.createElement('canvas'); c.width = c.height = size
      const g = c.getContext('2d'), img = g.createImageData(size, size)
      for (let y = 0; y < size; y++) img.data.set(pixels.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4)
      g.putImageData(img, 0, 0)
      m.dispose()
      return c.toDataURL()
    })
    r.setRenderTarget(null); r.setClearColor(0x000000, 1)
    target.dispose(); key.dispose()
    return out
  }

  dispose() {
    this.setActors([])
    if (this.stage) this.stage.dispose()
    this.fx.dispose()
    this.dim.geometry.dispose(); this.dim.material.dispose()
    this.shadowTex.dispose()
    this.renderer.dispose()
  }
}
