// Skytether: Kite, a masked courier, swings across Port Verity on two tethers of light.
import { buildCity, HALF, PITCH, STREET } from './city.js'
import { createView, Ribbon } from './render.js'
import { Crowd, HeroModel, Rig, pose, POSE_KEYS } from './rig.js'
import { createHero, stepHero, tick, setMode, findPerch, jumpOff, lineDash } from './move.js'
import { createCamera, updateCamera, placeCamera } from './camera.js'
import { createCombat } from './combat.js'
import { createDirector } from './missions.js'
import { createHud } from './hud.js'
import { createScreens } from './screens.js'
import { createSound } from './sound.js'
import { createCine } from './cine.js'
import { TYPES } from './combat.js'
import { CHAPTERS, EPILOGUE, COATS } from './story.js'
import { CSS } from './style.js'
import { clamp, lerp, wrap, v3 } from './util.js'

const newSave = () => ({ mode: 'roam', ch: 0, step: 0, completed: [], credits: 0, up: {}, sparks: [], trials: {}, crimes: 0, rescues: 0, best: 0, coat: 'teal', sky: 'auto', pos: null, finished: false })

const controls = {
  sets: {
    play: {
      actions: {
        jump: { keys: ['Space'], pad: ['A'], label: 'Jump / slingshot' },
        swing: { keys: ['ShiftLeft', 'ShiftRight', 'Mouse2'], pad: ['RT', 'RB'], label: 'Swing (hold)' },
        strike: { keys: ['KeyJ', 'Mouse0'], pad: ['X'], label: 'Strike / Pulse' },
        dodge: { keys: ['KeyK', 'KeyQ'], pad: ['B'], label: 'Dodge / dive' },
        tether: { keys: ['KeyE', 'KeyL'], pad: ['Y', 'LT'], label: 'Yank / zip' },
      },
      axes: {
        moveX: { neg: ['KeyA', 'ArrowLeft'], pos: ['KeyD', 'ArrowRight'], pad: 'LX' },
        moveY: { neg: ['KeyW', 'ArrowUp'], pos: ['KeyS', 'ArrowDown'], pad: 'LY' },
        lookX: { neg: ['KeyZ'], pos: ['KeyX'], pad: 'RX' },
        lookY: { pad: 'RY' },
      },
      mouse: true,
      touch: {
        look: true,
        left: { type: 'stick', x: 'moveX', y: 'moveY' },
        right: [
          { action: 'swing', label: 'Swing', size: 'l' },
          { action: 'jump', label: 'Jump' },
          { action: 'strike', label: 'Strike' },
          { action: 'dodge', label: 'Dodge', size: 's' },
          { action: 'tether', label: 'Tether', size: 's' },
        ],
      },
    },
    menu: { ui: true },
  },
  start: 'menu',
}

async function create(ctx) {
  const save = ctx.save
  const data = save.data
  const style = document.createElement('style'); style.textContent = CSS; ctx.ui.append(style)
  const city = buildCity()
  const view = createView(ctx, city)
  const { scene, camera } = view
  const crowd = new Crowd(scene, view.materials.body(), 72)
  const heroMat = view.materials.body()
  const model = new HeroModel(scene, heroMat)
  const sound = createSound(ctx.audio)

  const mods = { power: 0, armor: 0, speed: 1, gust: 0, flow: 1, twin: false }
  function upgraded() {
    const u = data.up
    Object.assign(mods, { power: u.power || 0, armor: (u.armor || 0) * 0.14, speed: 1 + (u.speed || 0) * 0.07, gust: u.gust || 0, flow: 1 + (u.flow || 0) * 0.35, twin: !!u.twin })
  }
  upgraded()
  // the story grew past chapter ten: a save that ended there carries on into the new chapters
  if (data.completed.includes('lights-up') && data.ch === 9 && !data.completed.includes('night-shift')) { data.ch = 10; data.step = 0 }

  const start = data.pos || (() => { const r = city.roofNear(-152, 114, 18); return [r.x, r.y, r.z] })()
  const hero = createHero(start[0], Math.max(start[1], city.floorAt(start[0], start[2], start[1] + 1)), start[2])
  const cam = createCamera(Math.atan2(-hero.x, -hero.z))
  const combat = createCombat(view, city, crowd, ctx.difficulty, mods)
  const hud = createHud(ctx, city)
  let screens = null, director = null, pending = null
  const seen = new Set()
  const cine = createCine(ctx, { city, crowd, onOpen() { hud.visible(false) }, onClose() { hud.visible(true) } })

  const api = {
    city, view, combat, save, difficulty: ctx.difficulty, crowd,
    say: lines => hud.say(lines), hint: k => hud.hint(k), toast: ctx.toast,
    cue(name, at) {
      if (name === 'ring') sound.ring()
      else if (name === 'step') ctx.audio.play('confirm')
      else if (name === 'fight') ctx.audio.play('countdown')
      else if (name === 'spark' || name === 'catch') { ctx.audio.play(name === 'spark' ? 'coin' : 'power'); view.particles.emit(at.x, at.y, at.z, { n: 30, speed: 9, color: [1, 0.8, 0.3], size: 0.6, life: 0.8 }) }
    },
    checkpoint() { data.pos = [+hero.safe.x.toFixed(1), +hero.safe.y.toFixed(1), +hero.safe.z.toFixed(1)]; save.commit() },
    complete(ch, pay, next) {
      ctx.audio.play('win'); combat.hero.hp = combat.hero.max
      // every chapter closes on a short scene; the last one runs on into the epilogue
      const lines = [...(ch.outro || []), ...(next == null ? EPILOGUE : [])]
      if (lines.length) pending = { lines, wait: 0, done: () => screens.complete(ch, pay, next) }
      else screens.complete(ch, pay, next)
    },
    // a story scene; it starts once the hero has their feet under them
    scene(lines, o = {}) { if (!seen.has(lines)) pending = { lines, boss: o.boss, wait: 0 } },
  }
  director = createDirector(api)

  function startScene() {
    const { lines, boss, done } = pending
    pending = null; seen.add(lines)
    const h = hero, floor = city.floorAt(h.x, h.z, h.y + 0.5)
    const focus = { x: h.x, y: h.y, z: h.z, yaw: boss ? Math.atan2(boss.x - h.x, boss.z - h.z) : h.yaw }
    let other = null
    const actors = []
    if (boss) other = { x: boss.x, y: boss.y, z: boss.z, big: (TYPES[boss.type].scale || 1) - 1 }
    else if (lines.some(l => l[0] === 'O') && h.y - floor < 1) {
      // Odette stands beside the hero, on whichever side has floor
      for (const side of [1, -1]) {
        const x = h.x + Math.cos(focus.yaw) * 1.9 * side, z = h.z - Math.sin(focus.yaw) * 1.9 * side
        if (Math.abs(city.floorAt(x, z, h.y + 0.5) - h.y) > 0.6) continue
        other = { x, y: h.y, z }; actors.push({ who: 'O', x, y: h.y, z, yaw: Math.atan2(h.x - x, h.z - z) })
        break
      }
    }
    if (h.mode === 'ground') { h.vx = h.vz = 0; h.charge = 0 }
    h.px = h.x; h.py = h.y; h.pz = h.z; h.pyaw = h.yaw
    cine.play(lines, { focus, other, actors, done })
  }

  function applyCoat() {
    const c = COATS.find(c => c.id === data.coat && c.need(data)) || COATS[0]
    model.dress(c); scarf.mat.uniforms.uColor.value.set(...c.scarf)
  }

  function teleport(p) {
    if (director.events.van?.riding) director.events.leaveVan()
    Object.assign(hero, { x: p.x, y: p.y + 0.05, z: p.z, px: p.x, py: p.y, pz: p.z, vx: 0, vy: 0, vz: 0, anchor: null, zip: null, charge: 0 })
    setMode(hero, 'ground'); cam.first = true; chain.length = 0
    Object.assign(hero.safe, { x: p.x, y: p.y, z: p.z })
  }

  screens = createScreens(ctx, {
    save, upgraded, restyle: () => applyCoat(),
    onOpen() { hud.visible(false) },
    onClose() { hud.visible(true) },
    story(i, step) {
      pending = null; fx.snap = true
      combat.hero.hp = combat.hero.max
      director.startChapter(i, step)
      const p = director.startPoint()
      if (p) { teleport(p); cam.yaw = Math.atan2(-p.x, -p.z) }
      hud.banner(CHAPTERS[i].title, `Chapter ${i + 1}`)
    },
    roam() { pending = null; fx.snap = true; combat.hero.hp = combat.hero.max; director.startRoam(); hud.banner('Port Verity', 'Free roam') },
  })

  // ---- visuals that follow the hero
  const tethers = [new Ribbon(scene, 16, [0.3, 0.98, 0.92]), new Ribbon(scene, 16, [0.3, 0.98, 0.92])]
  const trails = [new Ribbon(scene, 9, [0.35, 0.85, 1], { opacity: 0.35 }), new Ribbon(scene, 9, [1, 0.62, 0.25], { opacity: 0.35 })]
  const scarf = new Ribbon(scene, 12, [1, 0.42, 0.12], { additive: false })
  const trailPts = [[], []], chain = []
  const hands = [v3(), v3()]
  const handPos = i => {
    const p = model.rig.bones[i ? 'foreL' : 'foreR'].matrixWorld.elements
    const o = hands[i]
    o.x = p[12] - p[4] * 0.34; o.y = p[13] - p[5] * 0.34; o.z = p[14] - p[6] * 0.34
    return o
  }

  const walkers = Array.from({ length: 40 }, (_, i) => ({ rig: new Rig(), axis: i % 2, line: 0, s: 0, dir: i % 3 ? 1 : -1, off: 0, x: 0, z: 0, phase: i, speed: 1.3 + (i % 5) * 0.18, live: false, colors: { coat: [[0.75, 0.35, 0.3], [0.3, 0.5, 0.65], [0.85, 0.7, 0.4], [0.45, 0.55, 0.4], [0.55, 0.45, 0.65], [0.85, 0.85, 0.82]][i % 6], head: [[0.85, 0.62, 0.48], [0.55, 0.38, 0.28], [0.95, 0.76, 0.6]][i % 3], legs: [0.28, 0.28, 0.36] } }))
  function placeWalker(w) {
    const snap = n => -HALF + PITCH * clamp(Math.round((n + HALF) / PITCH), 0, 9)
    const along = w.axis ? hero.x : hero.z, across = w.axis ? hero.z : hero.x
    w.line = snap(across + (Math.random() - 0.5) * PITCH * 2)
    w.off = (Math.random() < 0.5 ? -1 : 1) * (STREET / 2 + 1.2 + Math.random() * 1.2)
    w.s = clamp(along + (Math.random() - 0.5) * 150, -HALF, HALF)
    w.live = true
  }

  const fx = { hurt: 0, hitstop: 0, down: 0, stepAt: 0, saveAt: 0, rush: 0, finisher: 0, foe: null, trick: 0, trickCool: 0, roll: 0, snap: true, sky: 'evening' }
  applyCoat()
  let time = 0

  function burst(x, y, z, color, n = 14, speed = 9, size = 0.45) { view.particles.emit(x, y, z, { n, speed, color, size, life: 0.35, gravity: 6 }) }
  const dust = (x, y, z, n) => view.particles.emit(x, y + 0.15, z, { n, speed: 5, color: [0.55, 0.45, 0.45], size: 0.9, life: 0.6, alpha: 0.5, vy: 0.6 })

  function moveEvents() {
    for (const e of hero.events) {
      if (e.type === 'swing') { sound.tether(); if (!e.anchor.sky) burst(e.anchor.x, e.anchor.y, e.anchor.z, [0.4, 1, 0.9], 10, 6); ctx.input.rumble(0.2, 25) }
      else if (e.type === 'release') { sound.release(e.perfect); if (e.perfect) { combat.hero.flow = Math.min(100, combat.hero.flow + 6 * mods.flow); burst(hero.x, hero.y + 1, hero.z, [1, 0.75, 0.3], 12, 5) } }
      else if (e.type === 'jump' || e.type === 'vault') ctx.audio.play('jump', { volume: 0.5 })
      else if (e.type === 'sling' || e.type === 'launch') { sound.release(true); ctx.audio.play('jump'); dust(hero.x, hero.y, hero.z, 14); cam.shake = 0.35 }
      else if (e.type === 'dash') { sound.tether(); ctx.audio.play('whoosh', { rate: 1.3 }); burst(hero.x, hero.y + 1, hero.z, [0.4, 1, 0.9], 14, 8); ctx.input.rumble(0.3, 40) }
      else if (e.type === 'corner') { ctx.audio.play('whoosh', { volume: 0.5 }); combat.hero.flow = Math.min(100, combat.hero.flow + 4 * mods.flow) }
      else if (e.type === 'gust') { ctx.audio.play('whoosh'); burst(hero.x, hero.y, hero.z, [0.6, 0.9, 1], 16, 7) }
      else if (e.type === 'wall' || e.type === 'perch') { sound.step(); dust(hero.x, hero.y + 0.6, hero.z, 5) }
      else if (e.type === 'splash') { ctx.audio.play('land'); ctx.toast('Fished out of the harbor.') }
      else if (e.type === 'land') {
        ctx.audio.play('land', { volume: clamp(e.impact / 30, 0.2, 1) })
        if (e.impact > 14) { dust(hero.x, hero.y, hero.z, 16); cam.shake = Math.min(0.7, e.impact / 60) }
        if (e.dive) {
          ctx.audio.play('bighit'); combat.events.push({ type: 'pulse', x: hero.x, y: hero.y, z: hero.z, small: true })
          for (const en of combat.alive()) if (Math.hypot(en.x - hero.x, en.z - hero.z) < 8 && Math.abs(en.y - hero.y) < 4) combat.damage(en, 30, { from: hero, heavy: true, launch: true, force: true })
        }
      }
    }
    hero.events.length = 0
  }

  const rings = []
  function fightEvents() {
    const h = combat.hero
    for (const e of combat.events) {
      if (e.type === 'hit') { burst(e.x, e.y, e.z, [1, 0.85, 0.5], e.heavy ? 26 : 14, e.heavy ? 14 : 9); ctx.audio.play(e.heavy ? 'bighit' : 'hit'); fx.hitstop = ctx.settings.reducedMotion ? 0 : e.heavy ? 0.085 : 0.045; cam.shake = Math.max(cam.shake, e.heavy ? 0.5 : 0.25); ctx.input.rumble(e.heavy ? 0.8 : 0.4, e.heavy ? 90 : 40) }
      else if (e.type === 'block') { burst(e.x, e.y, e.z, [0.6, 0.75, 1], 10, 7); sound.block() }
      else if (e.type === 'ko') { burst(e.x, e.y, e.z, [0.4, 1, 0.9], 22, 10); if (e.enemy.d.flies) { ctx.audio.play('explode', { volume: 0.5 }); burst(e.x, e.y, e.z, [1, 0.5, 0.2], 30, 12, 0.9) } }
      else if (e.type === 'hurt') { fx.hurt = 0.7; ctx.audio.play('hit', { rate: 0.7 }); cam.shake = 0.6; ctx.input.rumble(1, 140) }
      else if (e.type === 'down') { fx.down = 2.4; ctx.audio.play('lose'); hud.banner('Knocked out', 'Back up in a moment') }
      else if (e.type === 'perfect') { sound.perfect(); hud.banner('', 'Perfect dodge', 0.9) }
      else if (e.type === 'dodge') ctx.audio.play('whoosh', { volume: 0.4, rate: 1.5 })
      else if (e.type === 'swipe') sound.swipe()
      else if (e.type === 'shot') sound.shot(clamp((e.x - hero.x) / 30, -1, 1) * -Math.cos(cam.yaw))
      else if (e.type === 'tell') sound.tell()
      else if (e.type === 'yank') sound.zap()
      else if (e.type === 'stagger') burst(e.x, e.y, e.z, [0.4, 1, 0.9], 14, 6)
      else if (e.type === 'bind') { sound.bind(); burst(e.x, e.y + 1, e.z, [0.4, 1, 0.9], 20, 5); if (e.quiet) hud.banner('', 'Quiet takedown', 0.9) }
      else if (e.type === 'shock') { ctx.audio.play('land'); dust(e.x, e.y, e.z, 30); cam.shake = 0.45 }
      else if (e.type === 'pulse') { ctx.audio.play(e.small ? 'bighit' : 'explode', { volume: 0.7 }); rings.push({ x: e.x, y: e.y, z: e.z, r: 1, max: e.small ? 8 : 14 }); burst(e.x, e.y + 1, e.z, [0.4, 1, 0.9], e.small ? 30 : 70, 22, 0.8); cam.shake = 0.6 }
      else if (e.type === 'boom') { ctx.audio.play('explode', { volume: 0.8 }); burst(e.x, e.y, e.z, [1, 0.6, 0.2], 46, 17, 1.1); burst(e.x, e.y, e.z, [0.4, 1, 0.95], 24, 10, 0.7); rings.push({ x: e.x, y: e.y - 0.5, z: e.z, r: 1, max: 7 }); cam.shake = Math.max(cam.shake, 0.55); ctx.input.rumble(0.8, 110) }
      else if (e.type === 'finisher') { if (!ctx.settings.reducedMotion) { fx.finisher = 1.3; fx.foe = e.enemy; combat.slowmo(1.3) } sound.perfect() }
      else if (e.type === 'phase') {
        const first = e.enemy.phase === 1
        hud.say([e.enemy.type === 'custodian' ? ['C', first ? 'Threat persists. Releasing the flock.' : 'Promise not recognised. Promise not recognised.'] : ['A', first ? "Enough. Drones!" : "You will NOT switch off my city!"]])
        ctx.audio.play('power')
      }
    }
    combat.events.length = 0
  }

  // ---- one fixed step
  function update(dt) {
    time += dt
    const input = ctx.input
    const drag = { x: input.drag('lookX'), y: input.drag('lookY') }
    if (screens.open) return
    if (cine.active) { cine.update(dt); hero.px = hero.x; hero.py = hero.y; hero.pz = hero.z; hero.pyaw = hero.yaw; return }
    if (pending && ((pending.wait += dt) > 2.5 || hero.mode === 'ground' || hero.mode === 'perch')) { startScene(); return }
    if (fx.hitstop > 0) { fx.hitstop -= dt; if (input.pressed('strike')) combat.hero.queued = true; cam.px = cam.x; cam.py = cam.y; cam.pz = cam.z; cam.ptx = cam.tx; cam.pty = cam.ty; cam.ptz = cam.tz; hero.px = hero.x; hero.py = hero.y; hero.pz = hero.z; return }

    const ax = input.axis('moveX'), ay = input.axis('moveY'), mag = Math.min(1, Math.hypot(ax, ay))
    const fwd = -ay, right = ax, sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw)
    let dx = sy * fwd - cy * right, dz = cy * fwd + sy * right
    const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l
    const c = {
      dx, dz, moving: mag > 0.12, mag: Math.min(1, mag * 1.15), fx: sy, fz: cy, assist: ctx.difficulty.assist, mods,
      jump: input.pressed('jump'), jumpHeld: input.down('jump'), jumpUp: input.released('jump'),
      swing: input.pressed('swing'), swingHeld: input.down('swing'),
      strike: input.pressed('strike'), strikeHeld: input.down('strike'),
      dodge: input.pressed('dodge'), dodgeHeld: input.down('dodge'), tether: input.pressed('tether'),
    }
    if (c.strike) hud.skip()
    const van = director.events.van
    const riding = van && van.riding && hero.mode !== 'down' && hero.mode !== 'hurt'
    if (van && van.riding && !riding) director.events.leaveVan()
    // a tap of dodge with nothing to dodge and plenty of air is a trick
    fx.trickCool -= dt; fx.trick = Math.max(0, fx.trick - dt)
    if (!riding && c.dodge && hero.mode === 'air' && fx.trickCool <= 0 && hero.y - city.floorAt(hero.x, hero.z, hero.y) > 9 && !combat.enemies.some(e => e.hp > 0 && Math.hypot(e.x - hero.x, e.z - hero.z) < 26)) {
      fx.trick = 0.55; fx.trickCool = 0.9; hero.flipT = 0.55; hero.vy += 4; c.dodge = false
      combat.hero.flow = Math.min(100, combat.hero.flow + 8 * mods.flow); sound.release(true)
      burst(hero.x, hero.y + 1, hero.z, [1, 0.75, 0.3], 16, 7)
    }
    if (riding) {
      tick(hero, dt)
      if (c.jump) { director.events.leaveVan(); jumpOff(hero, 16, 6, c.moving ? c.dx : c.fx, c.moving ? c.dz : c.fz); hero.flipT = 0.55; sound.release(true) }
      else if (c.strike && director.events.hitVan()) { ctx.audio.play('bighit'); cam.shake = 0.5; fx.hitstop = 0.05; ctx.input.rumble(0.7, 80) }
    }
    const used = riding ? {} : combat.control(hero, c, dt)
    if (used.jump) { c.jump = false; c.jumpUp = false }
    if (used.swing) c.swing = c.swingHeld = false
    if (used.dodge) c.dodge = c.dodgeHeld = false
    if (!riding && c.tether && !used.tether && hero.mode !== 'zip') {
      const cp = Math.cos(cam.pitch)
      let ux = sy * cp, uy = -Math.sin(cam.pitch) + 0.22, uz = cy * cp
      const n = Math.hypot(ux, uy, uz); ux /= n; uy /= n; uz /= n
      const spot = findPerch(hero, city, ux, uy, uz)
      if (spot) { hero.zip = spot; hero.anchor = null; setMode(hero, 'zip'); sound.tether(); sound.release(false) }
      else { const fl = Math.hypot(ux, uz) || 1; lineDash(hero, c.moving ? c.dx * fl : ux, Math.max(uy, 0), c.moving ? c.dz * fl : uz) }
    }

    if (!riding) {
      if (hero.mode === 'attack' || hero.mode === 'dodge' || hero.mode === 'hurt' || hero.mode === 'down') { tick(hero, dt); combat.stepHeroCombat(hero, c, dt) }
      else stepHero(hero, c, city, dt)
    }
    moveEvents()
    combat.step(hero, dt)
    fightEvents()
    director.step(hero, dt)
    const top = director.events.van?.riding && director.events.roofOfVan()
    if (top) {
      // carried along on the roof
      if (hero.mode !== 'ground') { setMode(hero, 'ground'); hero.anchor = null; hero.zip = null; hero.landT = 0.2 }
      hero.vx = (top.x - hero.x) / dt; hero.vz = (top.z - hero.z) / dt; const k = Math.hypot(hero.vx, hero.vz); if (k > 24) { hero.vx *= 24 / k; hero.vz *= 24 / k }
      hero.vy = 0; hero.x = top.x; hero.y = top.y; hero.z = top.z; hero.yaw = top.yaw; hero.fallFrom = top.y
    }
    if (combat.hero.best > (data.best || 0)) data.best = combat.hero.best
    fx.finisher = Math.max(0, fx.finisher - dt)

    if (fx.down > 0 && (fx.down -= dt) <= 0) {
      combat.hero.hp = combat.hero.max
      const p = director.startPoint() || hero.safe
      teleport(p); director.retry()
    }
    for (let i = rings.length - 1; i >= 0; i--) { rings[i].r += 30 * dt; if (rings[i].r > rings[i].max) rings.splice(i, 1) }
    if (hero.mode === 'ground') { const s = Math.floor(hero.stride / Math.PI); if (s !== fx.stepAt && Math.hypot(hero.vx, hero.vz) > 3) sound.step(); fx.stepAt = s }

    // camera
    let look = { x: drag.x * 0.0062, y: drag.y * 0.005 }
    if (!drag.x && !drag.y) look = { x: input.axis('lookX') * 2.7 * dt, y: input.axis('lookY') * 1.8 * dt }
    let focus = null, best = 22
    for (const e of combat.enemies) if (e.hp > 0 && (e.alerted || e.d.boss)) { const d = Math.hypot(e.x - hero.x, e.z - hero.z); if (d < best && Math.abs(e.y - hero.y) < 14) { best = d; focus = e } }
    updateCamera(cam, hero, city, look, hero.mode === 'ground' || hero.mode === 'attack' || hero.mode === 'dodge' || hero.mode === 'hurt' ? focus : null, dt, ctx.settings.reducedMotion)

    // free roam progress is kept as you go
    if ((fx.saveAt += dt) > 20 && hero.mode === 'ground' && director.state.mode === 'roam') { fx.saveAt = 0; api.checkpoint() }
  }

  // ---- pose and draw
  const mirrorKeys = p => ({ ...p, aLx: p.aRx, aRx: p.aLx, aLz: p.aRz, aRz: p.aLz, eL: p.eR, eR: p.eL, lLx: p.lRx, lRx: p.lLx, lLz: p.lRz, lRz: p.lLz, kL: p.kR, kR: p.kL, twist: -(p.twist || 0), spin: -(p.spin || 0), roll: -(p.roll || 0) })

  function heroPose(dt) {
    const h = hero, sp = Math.hypot(h.vx, h.vz), a = combat.hero.attack
    let p, rate = 15
    if (screens.open) p = pose('perch', time)
    else if (director.events.van?.riding) p = pose(director.events.van.hop > 0 ? 'slam' : 'guard', 0, 1 - Math.max(0, director.events.van.hop) / 0.3)
    else if (h.mode === 'ground') {
      if (h.charge > 0.15) p = pose('land')
      else if (h.landT > 0) p = pose('land')
      else if (sp > 1.2) p = pose('run', h.stride, clamp(sp / 15, 0, 1))
      else p = pose(combat.enemies.some(e => e.hp > 0 && Math.hypot(e.x - h.x, e.z - h.z) < 14) ? 'guard' : 'idle', time)
    } else if (h.mode === 'air') {
      if (h.flipT > 0) { p = pose('flip', 0, clamp(1 - h.flipT / 0.55, 0, 1)); rate = 40 }
      else if (h.vy < -30 || (ctx.input.down('dodge') && h.vy < 0)) p = pose('dive')
      else if (h.vy < -9) p = pose('fall', time)
      else { p = pose('jump'); if (h.side < 0) p = mirrorKeys(p) }
    } else if (h.mode === 'swing') {
      p = pose('swing', time, clamp(h.vy / 25, -1, 1))
      if (h.side < 0) p = mirrorKeys(p)
      rate = 11
    } else if (h.mode === 'wall') {
      // along the wall it is a run, tipped away from the glass; up the wall it is a scramble
      if (Math.abs(h.wallRun) > 7) { p = { ...pose('run', h.stride * 1.2, 1), roll: Math.sign(h.wallRun) * 0.6 } }
      else p = pose('wall', h.y * 1.5 + h.stride * 2)
      rate = 20
    }
    else if (h.mode === 'zip') p = pose('zip')
    else if (h.mode === 'perch') { p = pose('perch', time); rate = 22 }
    else if (h.mode === 'dodge') { p = pose('flip', 0, clamp(h.t / 0.4, 0, 1)); rate = 45 }
    else if (h.mode === 'hurt') { p = pose('hurt'); rate = 25 }
    else if (h.mode === 'down') p = pose('down')
    else if (a) {
      const dur = a.kind === 'upper' ? 0.46 : 0.3
      p = a.kind === 'yank' || a.kind === 'bind' || a.kind === 'hurl' ? pose('throw') : a.kind === 'slam' ? pose(a.t < 0.16 ? 'raise' : 'slam', 0, clamp(a.t * 3, 0, 1)) : a.kind === 'pulse' ? pose(a.t < 0.18 ? 'raise' : 'slam', 0, (a.t - 0.18) / 0.2)
        : !a.reached && a.travel > 0.05 ? pose('zip') : pose(a.kind, time, clamp(a.t / dur, 0, 1))
      rate = 34
    } else p = pose('idle', time)
    model.rig.apply(p, dt, rate)
  }

  function drawHero(x, y, z, yaw, dt) {
    const r = model.rig.root
    r.position.set(x, y, z); r.rotation.set(0, yaw + (fx.trick > 0 ? (1 - fx.trick / 0.55) * Math.PI * 2 : 0), 0)
    heroPose(dt)
    r.updateMatrixWorld(true)
    heroMat.uniforms.uFlash.value = hero.iframes > 0.45 && combat.hero.noHit < 0.25 ? 0.8 : 0
    const floor = city.floorAt(x, z, y + 0.3)
    if (y - floor < 30) view.shadows.add(x, floor, z, clamp(0.75 - (y - floor) * 0.015, 0.25, 0.75))

    // tethers
    const h = hero
    let used = [false, false]
    const line = (i, end, k, sag) => {
      const from = handPos(i), pts = []
      for (let j = 0; j < 16; j++) { const u = j / 15 * k; pts.push(v3(lerp(from.x, end.x, u), lerp(from.y, end.y, u) - Math.sin(u * Math.PI) * sag + Math.sin(u * 26 - time * 30) * 0.12 * Math.max(0, 1 - h.t * 5), lerp(from.z, end.z, u))) }
      tethers[i].set(pts, camera, 0.13); used[i] = true
    }
    if (h.mode === 'swing' && h.anchor) {
      line(h.side > 0 ? 0 : 1, h.anchor, clamp(h.t / 0.09, 0, 1), 0.25)
      view.particles.emit(h.anchor.x, h.anchor.y, h.anchor.z, { n: 1, color: [0.4, 1, 0.9], size: h.anchor.sky ? 2.2 : 1.2, life: 0.12 })
    }
    if (h.mode === 'zip' && h.zip) { line(0, h.zip, clamp(h.t / 0.1, 0, 1), 0); line(1, h.zip, clamp(h.t / 0.1, 0, 1), 0) }
    if (h.mode === 'ground' && h.charge > 0.2) {
      const k = clamp((h.charge - 0.2) / 0.8, 0, 1)
      for (const i of [0, 1]) { const s = i ? 1 : -1; line(i, v3(x - Math.sin(yaw) * 2 + Math.cos(yaw) * s * (1.5 + k), y, z - Math.cos(yaw) * 2 - Math.sin(yaw) * s * (1.5 + k)), 1, 0) }
      view.particles.emit(x, y + 0.4, z, { n: 1, speed: 3, color: k >= 1 ? [1, 0.8, 0.3] : [0.4, 1, 0.9], size: 0.5, life: 0.35, vy: 2 })
    }
    for (const i of [0, 1]) if (!used[i]) tethers[i].hide()

    // speed trails from the gauntlets
    const fast = Math.hypot(h.vx, h.vy, h.vz)
    trails.forEach((t, i) => {
      const list = trailPts[i], p = handPos(i)
      list.unshift(v3(p.x, p.y, p.z)); if (list.length > 9) list.pop()
      const k = clamp((fast - 20) / 20, 0, 1)
      if (k > 0 && view.quality.level >= 1) t.set(list, camera, u => 0.16 * (1 - u), u => (1 - u) * k); else t.hide()
    })

    // the scarf is a little chain that trails behind
    const m = model.rig.bones.torso.matrixWorld.elements
    const neck = v3(m[12] + m[4] * 0.57 - m[8] * 0.11, m[13] + m[5] * 0.57 - m[9] * 0.11, m[14] + m[6] * 0.57 - m[10] * 0.11)
    if (!chain.length || Math.hypot(chain[0].x - neck.x, chain[0].z - neck.z) > 12) { chain.length = 0; for (let i = 0; i < 12; i++) chain.push({ x: neck.x, y: neck.y - i * 0.1, z: neck.z, px: neck.x, py: neck.y - i * 0.1, pz: neck.z }) }
    const sdt = Math.min(dt, 1 / 30)
    Object.assign(chain[0], neck)
    for (let i = 1; i < chain.length; i++) {
      const c = chain[i], drag = 0.9
      const vx = (c.x - c.px) * drag, vy = (c.y - c.py) * drag, vz = (c.z - c.pz) * drag
      c.px = c.x; c.py = c.y; c.pz = c.z
      const flutter = Math.sin(time * 17 - i * 0.9) * (0.6 + fast * 0.12)
      c.x += vx + (-Math.sin(yaw) * 3 + Math.cos(yaw) * flutter) * sdt * sdt * 6
      c.y += vy - 9 * sdt * sdt
      c.z += vz + (-Math.cos(yaw) * 3 - Math.sin(yaw) * flutter) * sdt * sdt * 6
    }
    for (let i = 1; i < chain.length; i++) {
      const a = chain[i - 1], c = chain[i], ex = c.x - a.x, ey = c.y - a.y, ez = c.z - a.z, l = Math.hypot(ex, ey, ez) || 1, k = 0.12 / l
      c.x = a.x + ex * k; c.y = a.y + ey * k; c.z = a.z + ez * k
    }
    scarf.set(chain, camera, u => 0.17 * (1 - u * 0.55), 1)
  }

  function render(alpha, frameDt) {
    const dt = Math.min(0.05, frameDt || 1 / 60)
    const h = hero, a = screens.open ? 1 : alpha
    const x = lerp(h.px, h.x, a), y = lerp(h.py, h.y, a), z = lerp(h.pz, h.z, a), yaw = h.pyaw + wrap(h.yaw - h.pyaw) * a
    view.shadows.clear(); view.rings.clear(); crowd.begin()

    if (screens.open) {
      // a slow orbit behind the menu
      time += dt
      const r = 7, an = time * 0.07 + 2.2
      camera.position.set(x + Math.sin(an) * r, y + 2.6, z + Math.cos(an) * r)
      camera.lookAt(x - Math.cos(an) * 2.6, y + 1.3, z + Math.sin(an) * 2.6)
      if (camera.fov !== 58) { camera.fov = 58; camera.updateProjectionMatrix() }
    } else if (cine.active) cine.draw(camera, time, dt)
    else if (fx.finisher > 0 && fx.foe) {
      // the last blow, from close in
      const e = fx.foe, mx = (e.x + x) / 2, my = (e.y + y) / 2 + 1.2, mz = (e.z + z) / 2
      const an = Math.atan2(x - e.x, z - e.z) + 1.25 + (1.3 - fx.finisher) * 0.7, r = 4.8
      let dx = Math.sin(an) * r, dz = Math.cos(an) * r
      const k = Math.max(0.3, Math.min(1, (city.ray(mx, my, mz, dx / r, 0.15, dz / r, r) - 0.4) / r)); dx *= k; dz *= k
      camera.position.set(mx + dx, my + 0.8, mz + dz); camera.lookAt(mx, my, mz)
      if (camera.fov !== 52) { camera.fov = 52; camera.updateProjectionMatrix() }
    } else {
      placeCamera(cam, camera, alpha, time, ctx.settings.reducedMotion)
      // lean into the arc of a swing
      const want = hero.mode === 'swing' && !ctx.settings.reducedMotion ? hero.side * clamp(Math.hypot(hero.vx, hero.vz) / 40, 0, 1) * 0.09 : 0
      fx.roll += (want - fx.roll) * Math.min(1, dt * 3)
      if (Math.abs(fx.roll) > 0.002) camera.rotateZ(fx.roll)
    }
    camera.updateMatrixWorld()

    drawHero(x, y, z, yaw, dt)
    combat.draw(hero, camera, time, dt, handPos)
    director.draw(hero, time, dt, cine.active)
    for (const r of rings) view.rings.add(r.x, r.y + 0.3, r.z, r.r, [0.3, 1, 0.9])
    if (hero.mode === 'air' || hero.mode === 'swing') { const f = city.floorAt(x, z, y); if (y - f > 6 && y - f < 60) view.rings.add(x, f, z, 0.45, [0.35, 0.55, 0.7]) }

    const count = view.quality.level >= 3 ? walkers.length : view.quality.level === 2 ? 26 : view.quality.level === 1 ? 10 : 0
    for (let i = 0; i < count; i++) {
      const w = walkers[i]
      if (!w.live) placeWalker(w)
      w.s += w.dir * w.speed * dt
      w.x = w.axis ? w.s : w.line + w.off; w.z = w.axis ? w.line + w.off : w.s
      if (Math.hypot(w.x - x, w.z - z) > 110 || Math.abs(w.s) > HALF) { placeWalker(w); continue }
      if (Math.hypot(w.x - camera.position.x, w.z - camera.position.z) > 90) continue
      w.phase += w.speed * dt * 3.4
      w.rig.apply(pose('run', w.phase, 0), dt, 30)
      w.rig.root.position.set(w.x, 0.18, w.z); w.rig.root.rotation.y = w.axis ? (w.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : (w.dir > 0 ? 0 : Math.PI)
      w.rig.root.scale.setScalar(0.94)
      view.shadows.add(w.x, 0.18, w.z, 0.45)
      crowd.add(w.rig, w.colors)
    }
    director.events.draw(time, dt)
    crowd.end()
    // streaks of air at speed
    if (!screens.open && !cine.active && fx.rush > 0.15 && view.quality.level >= 2) {
      view.particles.emit(x + hero.vx * 0.5 + (Math.random() - 0.5) * 16, y + hero.vy * 0.4 + (Math.random() - 0.3) * 9, z + hero.vz * 0.5 + (Math.random() - 0.5) * 16, { n: 1, color: [0.8, 0.9, 1], size: 0.22, life: 0.45, speed: 0.2, alpha: fx.rush })
    }

    fx.hurt = Math.max(0, fx.hurt - dt * 1.6)
    const fast = Math.hypot(hero.vx, hero.vy, hero.vz)
    fx.rush += (((screens.open || ctx.settings.reducedMotion) ? 0 : clamp((fast - 24) / 28, 0, 1)) - fx.rush) * Math.min(1, dt * 5)
    const low = combat.hero.hp < 30 ? 0.2 : 0
    const chapter = director.state.mode === 'story' ? CHAPTERS[director.state.chapter] : null
    fx.sky = data.sky && data.sky !== 'auto' ? data.sky : chapter ? chapter.sky : ['evening', 'night', 'rain'][Math.floor(time / 150) % 3]
    view.draw(time, dt, { power: director.state.power, rush: fx.rush, hurt: ctx.settings.reducedMotion ? low : Math.max(low, fx.hurt), slow: combat.slow ? 1 : 0,
      night: fx.sky === 'night' ? 1 : 0, storm: fx.sky === 'rain' ? 1 : 0, snap: fx.snap, calm: ctx.settings.reducedMotion, thunder: () => sound.thunder() })
    fx.snap = false
    sound.rain(!screens.open && fx.sky === 'rain' ? 1 : 0)

    if (!cine.active) hud.update(dt, { streak: combat.hero.streak, hp: combat.hero.hp, max: combat.hero.max, flow: combat.hero.flow, objective: director.state.objective, boss: director.state.boss && director.state.boss.hp > 0 ? director.state.boss : null })
    if (!screens.open && !cine.active) {
      const sparksOn = director.state.mode === 'roam' && !director.state.trial
      hud.draw(dt, camera, ctx.view, hero, cam.yaw, director.state.marker, combat.enemies, sparksOn ? director.trialSpots.map(p => [p.x, p.z]) : [])
    }

    sound.wind(screens.open ? 0 : fast)
    const boss = director.state.boss && director.state.boss.hp > 0
    const fighting = combat.enemies.some(e => e.hp > 0 && e.alerted && Math.hypot(e.x - hero.x, e.z - hero.z) < 40)
    sound.music(boss ? 'boss' : fighting ? 'fight' : 'explore')
    ctx.audio.intensity(screens.open ? 0.55 : fighting ? 1 : 0.6 + clamp(fast / 60, 0, 0.4))
  }

  screens.title()

  return {
    update, render,
    resize: v => view.resize(v),
    setQuality: q => view.setQuality(q),
    beforeSave() { data.pos = [+hero.safe.x.toFixed(1), +hero.safe.y.toFixed(1), +hero.safe.z.toFixed(1)] },
    pauseItems() {
      if (screens.open || cine.active) return []
      const items = [{ label: 'Courier board', run: () => screens.title() }, { label: 'Retry checkpoint', run() { combat.hero.hp = combat.hero.max; fx.down = 0; const p = director.startPoint(); if (p) teleport(p); director.retry() } }]
      return items
    },
    destroy() { sound.destroy(); director.destroy(); view.destroy() },
    // for tests
    debug: { hero, city, combat, director, screens, cam, view, teleport, cine, fx, data },
  }
}

export default {
  id: 'skytether',
  saveVersion: 1,
  newSave,
  describe(d) {
    const c = CHAPTERS[d.ch]
    return d.finished ? `Story complete, ${d.sparks.length} sparks` : d.completed.length || d.step ? `Chapter ${d.ch + 1}: ${c.title}` : 'First delivery'
  },
  controls,
  create,
}
