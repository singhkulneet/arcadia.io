// Fights: the crews and drones of Port Verity, the three bosses, and what Kite's hands and tethers do to them.
import * as THREE from 'three'
import { clamp, damp, wrap, lerp, v3 } from './util.js'
import { Rig, pose, merge, block, tube } from './rig.js'
import { setMode, collide } from './move.js'
import { Ribbon } from './render.js'

export const TYPES = {
  thug:   { name: 'Crew',      hp: 46,  speed: 6,   reach: 2.2, dmg: 9,  scale: 1,    coat: [0.62, 0.17, 0.2],  head: [0.85, 0.62, 0.48], legs: [0.3, 0.26, 0.3] },
  gunner: { name: 'Sparker',   hp: 34,  speed: 4.6, reach: 24,  dmg: 8,  scale: 0.98, coat: [0.5, 0.25, 0.66],  head: [0.32, 0.3, 0.42],  legs: [0.3, 0.22, 0.4] },
  shield: { name: 'Bulwark',   hp: 70,  speed: 4.2, reach: 2.4, dmg: 11, scale: 1.08, coat: [0.18, 0.36, 0.6],  head: [0.7, 0.75, 0.85],  legs: [0.2, 0.28, 0.45] },
  heavy:  { name: 'Hauler',    hp: 175, speed: 3.6, reach: 3.4, dmg: 19, scale: 1.45, coat: [0.85, 0.48, 0.12], head: [0.55, 0.4, 0.32],  legs: [0.34, 0.26, 0.2] },
  drone:  { name: 'Drone',     hp: 26,  speed: 8,   reach: 24,  dmg: 7,  scale: 1,    flies: true },
  brakk:  { name: 'Foreman Brakk', hp: 900, speed: 4.6, reach: 4.2, dmg: 22, scale: 2.15, boss: true, coat: [0.95, 0.66, 0.08], head: [0.5, 0.36, 0.3], legs: [0.22, 0.2, 0.22] },
  magpie: { name: 'Magpie',    hp: 640, speed: 13,  reach: 30,  dmg: 9,  scale: 1.15, boss: true, flies: true, wings: true, coat: [0.08, 0.09, 0.14], head: [0.9, 0.92, 0.95], legs: [0.85, 0.87, 0.95] },
  custodian: { name: 'The Custodian', hp: 1100, speed: 14, reach: 30, dmg: 10, scale: 1.5, boss: true, flies: true, wings: true, phases: true, coat: [0.82, 0.88, 0.94], head: [0.15, 0.85, 0.8], legs: [0.45, 0.52, 0.64] },
  ashe:   { name: 'Director Ashe', hp: 1250, speed: 7.5, reach: 3.4, dmg: 18, scale: 1.35, boss: true, phases: true, coat: [0.92, 0.9, 0.82], head: [0.75, 0.56, 0.46], legs: [0.8, 0.66, 0.34] },
}

const MODE = [
  { tell: 0.95, tokens: 1, dmg: 0.5, rest: 2.3, window: 0.4,  reach: 20, hp: 0.8 },
  { tell: 0.66, tokens: 2, dmg: 1,   rest: 1.45, window: 0.27, reach: 15, hp: 1 },
  { tell: 0.48, tokens: 3, dmg: 1.6, rest: 0.85, window: 0.18, reach: 12, hp: 1.15 },
]

// A charged canister: yank one and it flies at whoever is nearest.
function barrelGeometry() {
  return merge([
    tube([[0, 0.34, 0.34], [0.1, 0.46, 0.46], [0.9, 0.46, 0.46], [1.0, 0.34, 0.34]], [0.38, 0.3, 0.34], 0, 12),
    tube([[0.28, 0.485, 0.485], [0.4, 0.485, 0.485]], [1, 0.55, 0.15], 1, 12), tube([[0.62, 0.485, 0.485], [0.74, 0.485, 0.485]], [1, 0.55, 0.15], 1, 12),
    tube([[1.0, 0.14, 0.14], [1.16, 0.1, 0.1]], [0.35, 1, 0.95], 1, 8),
  ])
}

function droneGeometry() {
  const body = [0.34, 0.36, 0.44], rotor = [0.7, 0.74, 0.8]
  return merge([
    tube([[-0.22, 0.18, 0.18], [-0.08, 0.42, 0.42], [0.1, 0.4, 0.4], [0.24, 0.14, 0.14]], body, 0, 10),
    block(0, 0, 0.42, 0.22, 0.12, 0.06, [1, 0.3, 0.25], 1),
    block(0, 0.05, 0, 1.6, 0.07, 0.12, body), block(0, 0.05, 0, 0.12, 0.07, 1.6, body),
    ...[[0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]].flatMap(([x, z]) => [tube([[0.1, 0.34, 0.34], [0.12, 0.34, 0.34]], rotor, 0, 10, x).translate(0, 0, z), tube([[0.0, 0.07, 0.07], [0.14, 0.05, 0.05]], [0.35, 1, 0.95], 1, 6, x).translate(0, 0, z)]),
  ])
}

export function createCombat(view, city, crowd, difficulty, mods) {
  const M = difficulty.mix(MODE)
  const enemies = [], bolts = [], shocks = [], events = [], drones = []
  const droneMesh = new THREE.InstancedMesh(droneGeometry(), view.materials.body(), 24)
  droneMesh.frustumCulled = false; droneMesh.count = 0; droneMesh.setColorAt(0, new THREE.Color(1, 1, 1)); view.scene.add(droneMesh)
  const tethers = [new Ribbon(view.scene, 12, [0.3, 0.95, 0.9]), new Ribbon(view.scene, 12, [0.3, 0.95, 0.9])]
  const boltTrails = Array.from({ length: 24 }, () => new Ribbon(view.scene, 3, [1, 0.35, 0.55]))
  const wings = [new Ribbon(view.scene, 6, [0.07, 0.08, 0.13], { additive: false }), new Ribbon(view.scene, 6, [0.07, 0.08, 0.13], { additive: false })]
  const wraps = Array.from({ length: 8 }, () => new Ribbon(view.scene, 40, [0.3, 0.95, 0.9]))
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(), vp = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), col = new THREE.Color()
  const hero = { hp: 100, max: 100, flow: 0, combo: 0, comboT: 0, attack: null, queued: false, hurtT: 0, noHit: 9, strikeHeld: 0, dodgeT: 0, dodgeKind: 0 }
  let slow = 0, clock = 0
  const barrels = []
  const barrelMesh = new THREE.InstancedMesh(barrelGeometry(), view.materials.body(), 8)
  barrelMesh.frustumCulled = false; barrelMesh.count = 0; barrelMesh.setColorAt(0, new THREE.Color(1, 1, 1)); view.scene.add(barrelMesh)
  hero.streak = 0; hero.streakT = 0; hero.best = 0

  function setBarrels(home, n = 3) {
    barrels.length = 0
    const w = home.x1 - home.x0, d = home.z1 - home.z0
    for (let i = 0; i < n; i++) {
      const x = home.x0 + w * [0.15, 0.85, 0.3, 0.75][i % 4], z = home.z0 + d * [0.25, 0.4, 0.8, 0.85][i % 4]
      barrels.push({ x, y: city.floorAt(x, z, home.y + 1), z, vx: 0, vy: 0, vz: 0, state: 'idle', t: 0, barrel: true, at: null })
    }
  }

  function explode(b) {
    b.state = 'gone'
    emit('boom', { x: b.x, y: b.y + 0.5, z: b.z })
    for (const e of enemies) if (alive(e) && Math.hypot(e.x - b.x, e.z - b.z) < 6.5 && Math.abs(centre(e) - b.y) < 7) {
      damage(e, (e.d.boss ? 110 : 75) * (1 + 0.2 * mods.power), { from: b, heavy: true, launch: true, force: true })
      if (alive(e) && !e.d.flies && e.type !== 'ashe') { e.stun = 2.6; e.state = 'dazed'; e.t = 0; e.disarmed = true }
    }
  }

  function hurl(b) {
    let best = null, bd = 34
    for (const e of enemies) if (alive(e)) { const d = Math.hypot(e.x - b.x, e.z - b.z); if (d < bd) { bd = d; best = e } }
    b.state = 'thrown'; b.t = 0; b.at = best
    if (!best) { b.vy = 8 }
  }

  function stepBarrels(dt) {
    for (const b of barrels) {
      if (b.state !== 'thrown') continue
      b.t += dt
      const a = b.at
      if (a && alive(a)) {
        const ex = a.x - b.x, ey = centre(a) - b.y, ez = a.z - b.z, l = Math.hypot(ex, ey, ez) || 1
        b.vx = ex / l * 32; b.vz = ez / l * 32; b.vy = ey / l * 32 + Math.max(0, l - 4) * 0.5 * (b.t < 0.2 ? 1 : 0)
        if (l < 1.6) { explode(b); continue }
      } else b.vy -= 25 * dt
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt
      if (b.t > 1.4 || city.floorAt(b.x, b.z, b.y + 0.6) > b.y) explode(b)
    }
  }

  const emit = (type, data) => events.push({ type, ...data })

  function spawn(type, x, y, z, home, extra = {}) {
    const d = TYPES[type]
    const e = {
      type, d, x, y: d.flies ? y + 6 : y, z, vx: 0, vy: 0, vz: 0, yaw: Math.random() * 6, hp: d.hp * M.hp, max: d.hp * M.hp,
      state: 'idle', t: Math.random(), cd: 0.8 + Math.random() * M.rest, stun: 0, flash: 0, gone: 0, alerted: false,
      home: home || { x0: x - 14, x1: x + 14, z0: z - 14, z1: z + 14, y }, rig: d.flies && !d.boss ? null : new Rig(),
      seed: Math.random() * 100, angle: Math.random() * 6.28, move: 0, phase: 0, hits: 0, ...extra,
    }
    if (e.rig) e.rig.root.scale.setScalar(d.scale)
    enemies.push(e)
    return e
  }

  const alive = e => e.hp > 0
  const centre = e => e.d.flies ? e.y : e.y + 1.1 * e.d.scale

  /** The enemy the player most likely means: close, and in the direction they push or look. */
  function target(h, dx, dz, range) {
    let best = null, score = 1e9
    for (const e of enemies) {
      if (!alive(e) || e.state === 'bound') continue
      const ex = e.x - h.x, ey = centre(e) - (h.y + 1), ez = e.z - h.z, l = Math.hypot(ex, ey, ez)
      if (l > range + e.d.scale) continue
      const dot = (ex * dx + ez * dz) / (Math.hypot(ex, ez) || 1)
      const s = l * (1.6 - dot * 0.8) - (e === hero.last ? 3 : 0)
      if (s < score) { score = s; best = e }
    }
    return best
  }

  function threatened(h, window) {
    for (const e of enemies) if (alive(e) && e.state === 'windup' && e.tell - e.t < window + 0.14 && Math.hypot(e.x - h.x, e.z - h.z) < e.d.reach + 5) return e
    for (const b of bolts) if (Math.hypot(b.x - h.x, b.y - h.y - 1, b.z - h.z) < 7) return b
    for (const s of shocks) if (Math.abs(Math.hypot(s.x - h.x, s.z - h.z) - s.r) < 5) return s
    return null
  }

  function damage(e, amount, o = {}) {
    if (!alive(e)) return
    const h = o.from
    // A shield turns blows from the front until it is torn away.
    if (e.type === 'shield' && !e.disarmed && e.stun <= 0 && h && !o.force) {
      const front = Math.sin(e.yaw) * (h.x - e.x) + Math.cos(e.yaw) * (h.z - e.z)
      if (front > 0) {
        emit('block', { x: e.x, y: centre(e), z: e.z })
        e.blocks = (e.blocks || 0) + 1                  // a guard hammered often enough gives way, except on Brutal
        if (e.blocks >= difficulty.mix([3, 7, 1e9])) { e.disarmed = true; e.stun = 2.5; e.state = 'dazed'; e.t = 0; emit('stagger', { x: e.x, y: centre(e), z: e.z }) }
        return
      }
    }
    if (e.d.boss && e.stun <= 0) amount *= difficulty.level === 0 ? 0.85 : 0.55
    e.hp -= amount; e.flash = 0.12; e.alerted = true
    hero.streak++; hero.streakT = 3.6; hero.best = Math.max(hero.best, hero.streak)
    emit('hit', { x: e.x, y: centre(e), z: e.z, heavy: !!o.heavy })
    if (e.hp <= 0) return defeat(e, o)
    const big = e.d.boss || e.type === 'heavy'
    if (e.d.flies) return
    if (o.launch && !big) { e.state = 'air'; e.vy = 10; e.t = 0 }
    else if (!big) { if (e.state !== 'air') { e.state = 'hurt'; e.t = 0 } else e.vy = 4.5 }
    if (h && !big) { const a = Math.atan2(e.x - h.x, e.z - h.z); e.vx = Math.sin(a) * (o.heavy ? 9 : 2.5); e.vz = Math.cos(a) * (o.heavy ? 9 : 2.5) }
  }

  function defeat(e, o = {}) {
    e.hp = 0; e.gone = 0; e.stun = 0
    if (e.state !== 'bound') { e.state = 'ko'; e.vy = e.d.flies ? 0 : 6; const h = o.from; if (h) { const a = Math.atan2(e.x - h.x, e.z - h.z); e.vx = Math.sin(a) * 7; e.vz = Math.cos(a) * 7 } }
    emit('ko', { x: e.x, y: centre(e), z: e.z, enemy: e })
    if (o.from && !enemies.some(alive)) emit('finisher', { enemy: e })
  }

  function hurtHero(h, amount, fx, fz) {
    if (h.iframes > 0 || hero.hp <= 0 || h.mode === 'down') return false
    hero.hp -= amount * M.dmg * (1 - mods.armor); hero.noHit = 0; hero.combo = 0; hero.attack = null; hero.streak = 0
    h.iframes = 0.7
    emit('hurt', { amount })
    const a = Math.atan2(h.x - fx, h.z - fz)
    h.vx = Math.sin(a) * 9; h.vz = Math.cos(a) * 9; h.vy = amount > 14 ? 9 : 3; h.anchor = null
    if (hero.hp <= 0) { hero.hp = 0; setMode(h, 'down'); emit('down', {}) }
    else setMode(h, 'hurt')
    return true
  }

  // ---- what the player does
  function startAttack(h, kind, t, extra = {}) {
    hero.attack = { kind, target: t, t: 0, hit: false, reached: false, air: !!t && (h.y > (t.home.y + 1.2) || t.state === 'air'), ...extra }
    hero.queued = false
    setMode(h, 'attack'); h.anchor = null
  }

  function strike(h, c) {
    // from high up, a strike becomes a ground slam onto whoever is below
    if ((h.mode === 'air' || h.mode === 'swing' || h.mode === 'wall') && h.y - city.floorAt(h.x, h.z, h.y) > 5.5) {
      let best = null, bd = 18
      for (const e of enemies) if (alive(e) && !e.d.flies && e.y < h.y - 4) { const d = Math.hypot(e.x - h.x, e.z - h.z); if (d < bd) { bd = d; best = e } }
      if (best) { startAttack(h, 'slam', best); h.iframes = Math.max(h.iframes, 0.6); emit('swipe', {}); return }
    }
    if (hero.comboT <= 0) hero.combo = 0
    const t = target(h, c.moving ? c.dx : c.fx, c.moving ? c.dz : c.fz, M.reach)
    const step = hero.combo % 4
    startAttack(h, ['punchL', 'punchR', 'kick', 'upper'][step], t, { step })
    hero.combo++; hero.comboT = 1.3
    if (t) hero.last = t
    else { h.vx = (c.moving ? c.dx : c.fx) * 5; h.vz = (c.moving ? c.dz : c.fz) * 5 }
    emit('swipe', {})
  }

  /** Tether button with an enemy in reach: tie up the dazed, otherwise yank. Returns false to leave it for zipping. */
  function tether(h, c) {
    const dx = c.moving ? c.dx : c.fx, dz = c.moving ? c.dz : c.fz
    const t = target(h, dx, dz, 30)
    // a canister that lines up better than any enemy is what the player means
    const score = o => { const ex = o.x - h.x, ez = o.z - h.z, l = Math.hypot(ex, ez) || 1; return l * (1.6 - (ex * dx + ez * dz) / l * 0.8) }
    const b = barrels.filter(b => b.state === 'idle' && Math.hypot(b.x - h.x, b.z - h.z) < 22 && Math.abs(b.y - h.y) < 10).sort((a, b) => score(a) - score(b))[0]
    if (b && enemies.some(alive) && (!t || (score(b) < score(t) * 0.75 && t.stun <= 0 && t.state !== 'windup' && t.state !== 'swoop' && t.state !== 'overload'))) {
      startAttack(h, 'hurl', null, { barrel: b })
      emit('yank', { to: b })
      return true
    }
    if (!t) return false
    const ex = t.x - h.x, ez = t.z - h.z
    if ((ex * c.fx + ez * c.fz) / (Math.hypot(ex, ez) || 1) < 0.1 && Math.hypot(ex, ez) > 12) return false
    // somebody who has not seen you, taken from above, is strung up without a sound
    const quiet = !t.alerted && !t.d.boss && !t.d.flies && t.type !== 'heavy' && h.y > t.y + 3
    startAttack(h, quiet || (t.stun > 0 && !t.d.boss) ? 'bind' : 'yank', t, { quiet })
    hero.last = t
    emit('yank', { to: t })
    return true
  }

  function yankEffect(h, t, strong) {
    const big = t.type === 'heavy' || t.type === 'brakk' || t.type === 'ashe'
    t.alerted = true
    if (big && t.stun <= 0 && !(t.state === 'windup' && t.attackKind === 'slam') && t.state !== 'overload') { emit('block', { x: t.x, y: centre(t), z: t.z }); return }
    if (t.d.flies) {
      if (t.d.wings) {
        // The moment to clip a flyer's wings is the swoop. On Fun a tether at any time still brings it down, briefly and not twice running.
        const swooping = t.state === 'swoop' || (t.state === 'windup' && t.attackKind === 'swoop')
        if (!swooping && (difficulty.level > 0 || clock < (t.yankAt || 0))) { emit('block', { x: t.x, y: centre(t), z: t.z }); return }
        t.state = 'fallen'; t.t = 0; t.stun = swooping ? 4.2 : 2; t.vy = -2; t.yankAt = clock + 7; emit('stagger', { x: t.x, y: t.y, z: t.z }); return
      }
      t.stun = 3; t.state = 'air'; t.vy = -6; t.rigDown = true; return
    }
    t.stun = big ? 3.4 : strong ? 4 : 3
    t.state = 'dazed'; t.t = 0; t.disarmed = true
    if (!big) { const l = Math.hypot(h.x - t.x, h.z - t.z) || 1, pull = Math.max(0, l - 2.6); t.vx = (h.x - t.x) / l * pull * 5; t.vz = (h.z - t.z) / l * pull * 5 }
    emit('stagger', { x: t.x, y: centre(t), z: t.z })
  }

  function dodge(h, c) {
    const threat = threatened(h, M.window)
    hero.dodgeT = 0.44; hero.dodgeKind = h.y - city.floorAt(h.x, h.z, h.y) > 1 ? 1 : 0
    let dx = c.moving ? c.dx : -c.fx, dz = c.moving ? c.dz : -c.fz
    h.vx = dx * 17; h.vz = dz * 17
    if (hero.dodgeKind) h.vy = Math.max(h.vy, 6)
    h.iframes = Math.max(h.iframes, 0.4)
    hero.attack = null
    setMode(h, 'dodge'); h.anchor = null
    emit('dodge', {})
    if (threat) { slow = difficulty.level === 0 ? 1.1 : 0.7; hero.flow = Math.min(100, hero.flow + 18 * mods.flow); h.iframes = 0.75; emit('perfect', {}) }
  }

  function pulse(h) {
    hero.flow = 0
    startAttack(h, 'pulse', null)
    h.iframes = 0.9; h.vx = h.vz = 0
  }

  /** Before movement: turns button presses into moves. Returns which buttons were used up. */
  function control(h, c, dt) {
    const used = {}
    if (h.mode === 'down' || h.mode === 'hurt') return { strike: true, tether: true, dodge: true, jump: true, swing: true }
    const fighting = enemies.some(e => alive(e) && Math.hypot(e.x - h.x, e.z - h.z) < 26)
    hero.strikeHeld = c.strikeHeld ? hero.strikeHeld + dt : 0
    if (hero.strikeHeld > 0.42 && hero.flow >= 100 && h.mode !== 'zip') { pulse(h); hero.strikeHeld = 0; used.strike = true }
    else if (c.strike && h.mode !== 'zip') {
      if (h.mode === 'attack' && hero.attack && !hero.attack.hit) hero.queued = true
      else strike(h, c)
    }
    if (c.tether && h.mode !== 'zip') used.tether = tether(h, c)
    const grounded = h.mode === 'ground' || h.mode === 'perch'
    if (c.dodge && (grounded || h.mode === 'attack' || (h.mode === 'air' && (fighting && threatened(h, M.window))))) { dodge(h, c); used.dodge = true }
    if (c.jump && (h.mode === 'attack' || h.mode === 'dodge')) { hero.attack = null; setMode(h, 'air'); h.vy = 12; used.jump = true }
    if (c.swing && (h.mode === 'attack' || h.mode === 'dodge')) { hero.attack = null; setMode(h, 'air') }
    return used
  }

  // Drive the hero during attacks, dodges and being knocked about.
  function stepHeroCombat(h, c, dt) {
    const floor = city.floorAt(h.x, h.z, h.y)
    if (h.mode === 'attack') {
      const a = hero.attack
      if (!a) { setMode(h, h.y > floor + 0.1 ? 'air' : 'ground'); return }
      const t = a.target && alive(a.target) ? a.target : null
      let close = !t
      if (a.kind === 'punchL' || a.kind === 'punchR' || a.kind === 'kick' || a.kind === 'upper') {
        if (t && !a.reached) {
          const ex = t.x - h.x, ey = centre(t) - (h.y + 1), ez = t.z - h.z, l = Math.hypot(ex, ey, ez), stop = 1.3 + 0.6 * t.d.scale
          h.yaw = Math.atan2(ex, ez)
          if (l > stop) {
            const sp = Math.min(46, l * 14 + 8)
            h.vx = ex / l * sp; h.vy = ey / l * sp; h.vz = ez / l * sp
            a.t = Math.min(a.t, 0.02); a.travel = (a.travel || 0) + dt
            if (a.travel > 0.7) a.reached = true
          } else { a.reached = true; h.vx *= 0.1; h.vz *= 0.1; h.vy = 0 }
          close = a.reached
        } else {
          close = true
          h.vx *= 0.82; h.vz *= 0.82; h.vy = a.air ? Math.max(h.vy - 8 * dt, -1) : h.vy - 29 * dt
        }
        if (close) a.t += dt
        const dur = a.kind === 'upper' ? 0.46 : 0.3
        if (!a.hit && a.t > dur * 0.42) {
          a.hit = true
          if (t && Math.hypot(t.x - h.x, centre(t) - h.y - 1, t.z - h.z) < 2.6 + t.d.scale) {
            const base = [13, 13, 18, 28][a.step] * (1 + 0.28 * mods.power)
            damage(t, base * (t.stun > 0 ? 1.5 : 1), { from: h, heavy: a.step >= 2, launch: a.step === 3 })
            hero.flow = Math.min(100, hero.flow + 7 * mods.flow)
            if (a.step === 3 && t.state === 'air' && difficulty.level < 2) h.vy = 9
          }
        }
        if (a.t > dur * (hero.queued ? 0.66 : 1)) {
          if (hero.queued) strike(h, c)
          else { hero.attack = null; setMode(h, h.y > floor + 0.2 ? 'air' : 'ground') }
        }
      } else if (a.kind === 'slam') {
        a.t += dt
        const e = a.target
        if (e && a.t < 0.7) { h.vx = (e.x - h.x) * 5; h.vz = (e.z - h.z) * 5; h.yaw = Math.atan2(e.x - h.x, e.z - h.z) }
        h.vy = a.t < 0.1 ? 4 : -60
        const sp = Math.hypot(h.vx, h.vz); if (sp > 30) { h.vx *= 30 / sp; h.vz *= 30 / sp }
        h.iframes = Math.max(h.iframes, 0.2)
        if (!a.hit && (h.y - floor < 0.3 || a.t > 1.2)) {
          a.hit = true
          emit('pulse', { x: h.x, y: h.y, z: h.z, small: true })
          for (const o of enemies) if (alive(o) && Math.hypot(o.x - h.x, o.z - h.z) < 7.5 && Math.abs(o.y - h.y) < 4) damage(o, (o.d.boss ? 55 : 40) * (1 + 0.28 * mods.power), { from: h, heavy: true, launch: true, force: true })
          hero.attack = null; h.vx = h.vz = 0; h.vy = 0; h.landT = 0.3; setMode(h, 'ground')
        }
      } else { // yank, hurl, bind, pulse
        a.t += dt; h.vx *= 0.85; h.vz *= 0.85; h.vy = h.y > floor + 0.2 ? Math.max(h.vy - 10 * dt, -2) : 0
        if (t) h.yaw = Math.atan2(t.x - h.x, t.z - h.z)
        if (a.kind === 'hurl') {
          h.yaw = Math.atan2(a.barrel.x - h.x, a.barrel.z - h.z)
          if (!a.hit && a.t > 0.14) { a.hit = true; hurl(a.barrel) }
        } else if (a.kind === 'pulse' && !a.hit && a.t > 0.18) {
          a.hit = true
          emit('pulse', { x: h.x, y: h.y, z: h.z })
          for (const e of enemies) if (alive(e) && Math.hypot(e.x - h.x, e.z - h.z) < 13 && Math.abs(e.y - h.y) < 9) {
            damage(e, e.d.boss ? 80 : 65, { from: h, heavy: true, force: true, launch: true })
            if (alive(e) && !e.d.flies) { e.stun = 3; e.state = 'dazed'; e.t = 0 }
          }
        } else if ((a.kind === 'yank' || a.kind === 'bind') && !a.hit && a.t > 0.12) {
          a.hit = true
          if (t) {
            if (a.kind === 'bind') { t.state = 'bound'; t.hp = 0; t.gone = 0; hero.flow = Math.min(100, hero.flow + 10 * mods.flow); emit('bind', { x: t.x, y: t.y, z: t.z, enemy: t, quiet: a.quiet }); if (a.quiet) hero.flow = Math.min(100, hero.flow + 10 * mods.flow); emit('ko', { x: t.x, y: centre(t), z: t.z, enemy: t }) }
            else {
              yankEffect(h, t, false)
              if (mods.twin) { const o = enemies.find(e => e !== t && alive(e) && !e.d.boss && Math.hypot(e.x - t.x, e.z - t.z) < 9); if (o) yankEffect(h, o, false) }
            }
          }
        }
        if (a.t > (a.kind === 'pulse' ? 0.55 : 0.34)) { hero.attack = null; setMode(h, h.y > floor + 0.2 ? 'air' : 'ground') }
      }
    } else if (h.mode === 'dodge') {
      h.vx *= Math.exp(-2.6 * dt); h.vz *= Math.exp(-2.6 * dt)
      h.vy = hero.dodgeKind ? h.vy - 24 * dt : 0
      if (h.t > hero.dodgeT) setMode(h, h.y > floor + 0.2 ? 'air' : 'ground')
    } else if (h.mode === 'hurt' || h.mode === 'down') {
      h.vx *= Math.exp(-3 * dt); h.vz *= Math.exp(-3 * dt)
      h.vy -= 29 * dt
      if (h.mode === 'hurt' && h.t > 0.34) setMode(h, h.y > floor + 0.2 ? 'air' : 'ground')
    } else return
    const prev = h.y
    h.x += h.vx * dt; h.y += h.vy * dt; h.z += h.vz * dt
    collide(h, city, prev)
    const under = city.floorAt(h.x, h.z, prev)
    if (h.y < under) { h.y = under; h.vy = 0; if (h.mode === 'dodge') hero.dodgeKind = 0 }
    else if (h.mode === 'dodge' && !hero.dodgeKind && h.y > under + 0.5) hero.dodgeKind = 1
  }

  // ---- what they do
  function beginAttack(e, kind, tell) {
    e.state = 'windup'; e.t = 0; e.attackKind = kind; e.tell = tell
    emit('tell', { enemy: e })
  }

  function fire(e, h, spread = 0, speed = 26 + difficulty.t * 7) {
    const ox = e.x, oy = e.d.flies ? e.y - 0.2 : e.y + 1.35 * e.d.scale, oz = e.z
    const lead = difficulty.t * 0.35, l = Math.hypot(h.x - ox, h.y + 1 - oy, h.z - oz), tt = l / speed * lead
    let ax = h.x + h.vx * tt - ox, ay = h.y + 1 - oy + h.vy * tt * 0.4, az = h.z + h.vz * tt - oz
    const yaw = Math.atan2(ax, az) + spread, flat = Math.hypot(ax, az), k = speed / Math.hypot(flat, ay)
    bolts.push({ x: ox, y: oy, z: oz, vx: Math.sin(yaw) * flat * k, vy: ay * k, vz: Math.cos(yaw) * flat * k, life: 2.2, dmg: e.d.dmg })
    emit('shot', { x: ox, y: oy, z: oz })
  }

  function shock(e, max, dmg) { shocks.push({ x: e.x, y: e.home.y, z: e.z, r: 1.5, speed: 13 + difficulty.t * 3, max, dmg, hit: false }); emit('shock', { x: e.x, y: e.home.y, z: e.z }) }

  /** A boss with phases calls in drones as it weakens. */
  function phases(e) {
    if (!e.d.phases || e.phase >= 2 || e.hp >= e.max * (e.phase === 0 ? 0.66 : 0.33)) return
    e.phase++; emit('phase', { enemy: e })
    for (let i = 0; i < 1 + difficulty.level + (e.phase > 1 ? 1 : 0); i++) spawn('drone', e.x + i * 3 - 3, e.home.y, e.z + 4, e.home, { alerted: true, summoned: true })
  }

  function stepEnemy(e, h, dt, tokens) {
    const d = e.d
    e.t += dt; e.flash -= dt; e.cd -= dt; e.stun -= dt
    const ex = h.x - e.x, ez = h.z - e.z, flat = Math.hypot(ex, ez) || 0.001, up = h.y - e.home.y
    const face = (rate = 8) => { e.yaw += wrap(Math.atan2(ex, ez) - e.yaw) * damp(rate, dt) }
    if (!alive(e)) {
      e.gone += dt
      if (e.state !== 'bound') { e.vy -= 24 * dt; e.x += e.vx * dt; e.y += e.vy * dt; e.z += e.vz * dt; e.vx *= 0.96; e.vz *= 0.96; const fl = city.floorAt(e.x, e.z, e.home.y + 1); if (e.y < fl) { e.y = fl; e.vy = 0; e.vx *= 0.8; e.vz *= 0.8 } }
      else { e.y = Math.max(e.home.y, e.y - 14 * dt) }
      return
    }
    if (!e.alerted) {
      e.alerted = flat < 24 && Math.abs(up) < 14 && e.t > 0.4
      e.move = 0
      if (!e.alerted) { e.yaw += Math.sin(clock * 0.4 + e.seed) * dt * 0.5; return }
    }
    const rest = () => M.rest * (0.7 + Math.random() * 0.6)
    let wx = 0, wz = 0

    if (d.flies) {
      if (e.state === 'fallen' || e.state === 'air') { // yanked out of the sky
        e.vy -= 20 * dt; e.y = Math.max(e.home.y, e.y + e.vy * dt)
        if (e.y <= e.home.y) e.vy = 0
        if (e.stun <= 0) { e.state = 'idle'; e.cd = rest() }
      } else {
        const boss = !!d.wings
        e.angle += dt * (boss ? 0.8 : 0.45) * (e.seed > 50 ? 1 : -1)
        const rad = boss ? 13 : 9
        let tx = h.x + Math.cos(e.angle) * rad, tz = h.z + Math.sin(e.angle) * rad, ty = Math.max(e.home.y + (boss ? 7 : 4), h.y + 3.5 + Math.sin(clock * 2 + e.seed))
        if (e.state === 'swoop') { tx = h.x; tz = h.z; ty = h.y + 1.6 }
        const k = e.state === 'windup' ? 0.6 : e.state === 'swoop' ? 2.6 : 1.4
        e.vx += ((tx - e.x) * k - e.vx) * damp(3, dt); e.vy += ((ty - e.y) * k - e.vy) * damp(3, dt); e.vz += ((tz - e.z) * k - e.vz) * damp(3, dt)
        const sp = Math.hypot(e.vx, e.vy, e.vz), cap = d.speed * (e.state === 'swoop' ? 2 : 1)
        if (sp > cap) { e.vx *= cap / sp; e.vy *= cap / sp; e.vz *= cap / sp }
        e.x += e.vx * dt; e.y += e.vy * dt; e.z += e.vz * dt
        face(5)
        if (e.state === 'idle' && e.cd <= 0 && flat < 34 && tokens.shot > 0) {
          tokens.shot--
          if (boss && ++e.hits % 3 === 0) beginAttack(e, 'swoop', M.tell + 0.25)
          else beginAttack(e, 'shot', M.tell)
        } else if (e.state === 'windup' && e.t >= e.tell) {
          if (e.attackKind === 'swoop') { e.state = 'swoop'; e.t = 0; e.landed = false }
          else {
            const n = boss ? 3 + difficulty.level + e.phase * 2 : 1
            for (let i = 0; i < n; i++) fire(e, h, (i - (n - 1) / 2) * 0.13)
            e.state = 'idle'; e.cd = rest() + (boss ? 0 : 1)
          }
        } else if (e.state === 'swoop') {
          if (!e.landed && Math.hypot(e.x - h.x, e.y - h.y - 1, e.z - h.z) < 2.6) e.landed = hurtHero(h, d.dmg * 1.6, e.x, e.z)
          if (e.t > 1.5) { e.state = 'idle'; e.cd = rest() }
        }
      }
      phases(e)
      return
    }

    // ---- on foot
    const big = d.boss || e.type === 'heavy'
    if (e.state === 'air') {
      e.vy -= 20 * dt; e.y += e.vy * dt
      if (e.y <= e.home.y) { e.y = e.home.y; e.vy = 0; e.state = e.stun > 0 ? 'dazed' : 'hurt'; e.t = 0 }
    } else if (e.state === 'hurt') {
      if (e.t > 0.42) { e.state = 'idle'; e.cd = Math.max(e.cd, 0.5) }
    } else if (e.state === 'dazed') {
      if (e.stun <= 0) { e.state = 'idle'; e.cd = rest(); e.disarmed = e.type === 'gunner' ? false : e.disarmed }
    } else if (e.state === 'idle') {
      const ranged = e.type === 'gunner'
      const side = difficulty.level ? Math.sin(e.seed) * 2.2 : Math.sin(e.seed) * 0.8
      const want = ranged ? 13 : e.cd < 0.6 ? d.reach * 0.75 : d.reach + 2.5
      const ang = Math.atan2(-ex, -ez) + (flat < 12 && !ranged ? side * 0.5 : 0)
      const tx = h.x + Math.sin(ang) * want, tz = h.z + Math.cos(ang) * want
      const gx = tx - e.x, gz = tz - e.z, gl = Math.hypot(gx, gz)
      if (gl > 0.7) { const sp = d.speed * (e.type === 'ashe' && e.phase > 0 ? 1.35 : 1); wx = gx / gl * sp; wz = gz / gl * sp }
      face()
      const inReach = flat < d.reach && up < 2.4 && up > -2
      if (e.cd <= 0) {
        if (ranged) { if (flat < d.reach && tokens.shot > 0) { tokens.shot--; beginAttack(e, 'shot', M.tell + 0.3) } }
        else if (e.type === 'brakk') {
          if (tokens.melee > 0) {
            e.hits++
            if (e.hits % 3 === 0 || (!inReach && flat < 18)) beginAttack(e, e.hits % 2 ? 'charge' : 'slam', M.tell + 0.45)
            else if (inReach) beginAttack(e, 'swipe', M.tell + 0.15)
          }
        } else if (e.type === 'ashe') {
          if (tokens.melee > 0) {
            e.hits++
            const k = e.hits % (4 - Math.min(1, e.phase))
            if (k === 0) beginAttack(e, 'overload', M.tell + 0.7)
            else if (k === 2) beginAttack(e, 'volley', M.tell + 0.3)
            else if (flat < 16) beginAttack(e, inReach ? 'swipe' : 'charge', M.tell)
          }
        } else if (inReach && tokens.melee > 0) { tokens.melee--; beginAttack(e, 'swipe', M.tell) }
      }
    } else if (e.state === 'windup') {
      if (e.t < e.tell * 0.7) face(10)
      if (e.t >= e.tell) {
        e.state = 'strike'; e.t = 0; e.landed = false
        if (e.attackKind === 'shot') { fire(e, h); e.cd = rest() + 0.6 }
        else if (e.attackKind === 'volley') { for (let i = -2 - e.phase; i <= 2 + e.phase; i++) fire(e, h, i * 0.16); e.cd = rest() }
        else if (e.attackKind === 'slam' || e.attackKind === 'overload') { shock(e, 17 + e.phase * 4, d.dmg * 0.8); e.cd = rest() + 0.6 }
        else e.cd = rest()
      }
    } else if (e.state === 'strike') {
      if (e.attackKind === 'charge') {
        const sp = 17 + difficulty.t * 3
        wx = Math.sin(e.yaw) * sp; wz = Math.cos(e.yaw) * sp
        if (!e.landed && flat < 2.6 * d.scale * 0.8 && up < 2.5) { e.landed = true; hurtHero(h, d.dmg, e.x, e.z) }
        const wall = e.x <= e.home.x0 + 1 || e.x >= e.home.x1 - 1 || e.z <= e.home.z0 + 1 || e.z >= e.home.z1 - 1
        if (wall && e.t > 0.2) { e.state = 'dazed'; e.stun = 2.8; e.t = 0; emit('shock', { x: e.x, y: e.y, z: e.z }) }
        else if (e.t > 0.9) { e.state = 'idle' }
      } else if (e.attackKind === 'swipe') {
        if (!e.landed && e.t > 0.06) {
          e.landed = true
          const dot = (ex * Math.sin(e.yaw) + ez * Math.cos(e.yaw)) / flat
          if (flat < d.reach + 0.5 && up < 2.4 && up > -2 && dot > 0.3) hurtHero(h, d.dmg, e.x, e.z)
        }
        if (e.t < 0.1) { wx = Math.sin(e.yaw) * 6; wz = Math.cos(e.yaw) * 6 }
        if (e.t > 0.42) e.state = 'idle'
      } else if (e.attackKind === 'overload') { // Ashe's suit vents and stalls: the opening
        e.state = 'overload'; e.t = 0
      } else if (e.t > (big ? 1.0 : 0.45)) e.state = 'idle'
    } else if (e.state === 'overload') {
      if (e.t > 2.6) { e.state = 'idle'; e.cd = rest() * 0.5 }
    }

    phases(e)

    // don't stand inside one another
    for (const o of enemies) if (o !== e && alive(o) && !o.d.flies) {
      const ox = e.x - o.x, oz = e.z - o.z, l = Math.hypot(ox, oz), min = 0.55 * (d.scale + o.d.scale)
      if (l < min && l > 0.001) { wx += ox / l * (min - l) * 8; wz += oz / l * (min - l) * 8 }
    }
    const decay = Math.exp(-6 * dt)
    e.vx *= decay; e.vz *= decay
    e.x = clamp(e.x + (wx + e.vx) * dt, e.home.x0 + 0.6, e.home.x1 - 0.6)
    e.z = clamp(e.z + (wz + e.vz) * dt, e.home.z0 + 0.6, e.home.z1 - 0.6)
    if (e.state !== 'air') e.y = city.floorAt(e.x, e.z, e.home.y + 2.5)
    e.move = Math.hypot(wx, wz)
  }

  function step(h, dt) {
    clock += dt
    const scale = slow > 0 ? 0.35 : 1
    slow -= dt
    hero.comboT -= dt; hero.noHit += dt
    if (hero.streakT > 0 && (hero.streakT -= dt) <= 0) hero.streak = 0
    if (hero.hp > 0 && h.mode !== 'down') {
      const [rate, wait] = difficulty.mix([[10, 2.2], [3.5, 5], [1.2, 8]])
      if (hero.noHit > wait) hero.hp = Math.min(hero.max, hero.hp + rate * dt)
    }
    const edt = dt * scale
    const tokens = { melee: M.tokens, shot: M.tokens }
    for (const e of enemies) if (alive(e) && (e.state === 'windup' || e.state === 'strike')) tokens[e.attackKind === 'shot' ? 'shot' : 'melee']--
    for (const e of enemies) stepEnemy(e, h, edt, tokens)
    stepBarrels(edt)
    for (let i = enemies.length - 1; i >= 0; i--) if (!alive(enemies[i]) && enemies[i].gone > (enemies[i].state === 'bound' ? 14 : 4)) enemies.splice(i, 1)
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i]
      b.life -= edt; b.x += b.vx * edt; b.y += b.vy * edt; b.z += b.vz * edt
      if (Math.hypot(b.x - h.x, b.y - h.y - 1, b.z - h.z) < 1.1 && hurtHero(h, b.dmg, b.x - b.vx, b.z - b.vz)) b.life = 0
      if (city.floorAt(b.x, b.z, b.y + 0.5) > b.y) b.life = 0
      for (const k of barrels) if (k.state === 'idle' && Math.hypot(b.x - k.x, b.y - k.y - 0.5, b.z - k.z) < 0.8) { b.life = 0; explode(k) }
      if (b.life <= 0) bolts.splice(i, 1)
    }
    for (let i = shocks.length - 1; i >= 0; i--) {
      const s = shocks[i]
      s.r += s.speed * edt
      if (!s.hit && Math.abs(Math.hypot(h.x - s.x, h.z - s.z) - s.r) < 1 && h.y - s.y < 1.3 && h.y - s.y > -2) s.hit = hurtHero(h, s.dmg, s.x, s.z)
      if (s.r > s.max) shocks.splice(i, 1)
    }
  }

  // ---- picture
  function draw(h, camera, t, dt, hand) {
    let nd = 0, nw = 0
    const mag = enemies.find(e => e.d.wings && e.hp > 0)
    wings.forEach((w, i) => {
      if (!mag) return w.hide()
      const s = i ? 1 : -1, span = mag.d.scale / 1.15, rx = Math.cos(mag.yaw) * s * span, rz = -Math.sin(mag.yaw) * s * span, down = mag.state === 'fallen', beat = down ? -0.9 : Math.sin(t * 5) * 0.45
      const pts = Array.from({ length: 6 }, (_, k) => { const u = k / 5, out = 0.3 + u * 3.1; return v3(mag.x + rx * out * Math.cos(beat * u) - Math.sin(mag.yaw) * u * u * 1.2, mag.y + 1.7 + Math.sin(beat) * u * 1.8, mag.z + rz * out * Math.cos(beat * u) - Math.cos(mag.yaw) * u * u * 1.2) })
      w.set(pts, camera, u => 1.25 * (1 - u * 0.85), 0.96)
    })
    for (const e of enemies) {
      const a = e.state === 'bound' ? clamp(1 - (e.gone - 13), 0, 1) : clamp(1 - (e.gone - 3.3) * 1.5, 0, 1)
      if (a <= 0) continue
      if (e.state === 'windup') {
        const k = e.t / e.tell
        view.rings.add(e.x, e.d.flies ? e.home.y : e.y, e.z, (e.attackKind === 'slam' || e.attackKind === 'overload' ? 5 : 1.5 * e.d.scale) * (1.5 - k * 0.6), k > 0.72 ? [1, 0.15, 0.1] : [1, 0.75, 0.2])
      }
      if (e.stun > 0 || e.state === 'overload') view.rings.add(e.x, e.y + 2.2 * e.d.scale, e.z, 0.5 + Math.sin(t * 9) * 0.08, [0.3, 1, 0.9])
      if (!e.rig) {
        const spin = alive(e) ? 0 : e.gone * 9
        eu.set(e.vz * 0.02 + spin, e.yaw, -e.vx * 0.02 + spin * 0.6); q.setFromEuler(eu)
        droneMesh.setMatrixAt(nd, m4.compose(vp.set(e.x, e.y, e.z), q, one.setScalar(a)))
        droneMesh.setColorAt(nd, col.setRGB(e.flash > 0 ? 5 : 1, e.flash > 0 ? 5 : 1, e.flash > 0 ? 5 : 1.1, THREE.LinearSRGBColorSpace))
        nd++
        continue
      }
      view.shadows.add(e.x, city.floorAt(e.x, e.z, e.y + 0.5), e.z, 0.6 * e.d.scale)
      const r = e.rig
      let p
      if (!alive(e)) p = e.state === 'bound' ? pose('dazed', t) : pose('down')
      else if (e.state === 'windup') p = pose(e.attackKind === 'shot' || e.attackKind === 'volley' ? 'aim' : e.attackKind === 'slam' || e.attackKind === 'overload' ? 'raise' : 'windup', t)
      else if (e.state === 'strike') p = pose(e.attackKind === 'shot' || e.attackKind === 'volley' ? 'aim' : e.attackKind === 'slam' ? 'slam' : e.attackKind === 'charge' ? 'run' : 'swipe', t * 16, e.attackKind === 'slam' ? 1 : 1)
      else if (e.state === 'hurt') p = pose('hurt')
      else if (e.state === 'air') p = pose('air', t)
      else if (e.state === 'dazed' || e.state === 'overload') p = pose('dazed', t + e.seed)
      else if (e.state === 'fallen') p = pose('down')
      else if (e.d.wings) p = pose('glide')
      else if (e.move > 0.8) { e.stride = (e.stride || 0) + e.move * dt * 1.6 / e.d.scale; p = pose('run', e.stride, clamp((e.move - 3) / 8, 0, 1)) }
      else p = pose(e.alerted ? 'guard' : 'idle', t + e.seed)
      r.apply(p, dt, e.state === 'strike' ? 28 : 12)
      r.root.position.set(e.x, e.y, e.z); r.root.rotation.set(0, e.yaw, 0)
      r.root.scale.setScalar(e.d.scale * (0.3 + 0.7 * a))
      crowd.add(r, e.d, e.flash > (e.hp > 0 ? 0 : 0.08))
      if (e.state === 'bound' && nw < wraps.length) { // tether loops
        const pts = []
        for (let i = 0; i < 40; i++) { const k = i / 39, an = k * 22; pts.push({ x: e.x + Math.cos(an) * 0.34 * e.d.scale, y: e.y + 0.15 + k * 1.5 * e.d.scale, z: e.z + Math.sin(an) * 0.34 * e.d.scale }) }
        wraps[nw++].set(pts, camera, 0.07, a * 0.9)
      }
    }
    let nb = 0
    for (const b of barrels) {
      if (b.state === 'gone') continue
      eu.set(b.state === 'thrown' ? b.t * 11 : 0, 0, b.state === 'thrown' ? b.t * 7 : 0); q.setFromEuler(eu)
      barrelMesh.setMatrixAt(nb, m4.compose(vp.set(b.x, b.y, b.z), q, one.setScalar(1)))
      barrelMesh.setColorAt(nb, col.setRGB(1, 1, 1, THREE.LinearSRGBColorSpace))
      if (b.state === 'idle') view.shadows.add(b.x, b.y, b.z, 0.7)
      nb++
    }
    barrelMesh.count = nb; barrelMesh.instanceMatrix.needsUpdate = true; barrelMesh.instanceColor.needsUpdate = true
    droneMesh.count = nd; droneMesh.instanceMatrix.needsUpdate = true; droneMesh.instanceColor.needsUpdate = true
    for (let i = nw; i < wraps.length; i++) wraps[i].hide()
    boltTrails.forEach((r, i) => {
      const b = bolts[i]
      if (!b) return r.hide()
      r.set([v3(b.x - b.vx * 0.07, b.y - b.vy * 0.07, b.z - b.vz * 0.07), v3(b.x - b.vx * 0.03, b.y - b.vy * 0.03, b.z - b.vz * 0.03), v3(b.x, b.y, b.z)], camera, u => 0.12 + u * 0.3, u => u)
    })
    for (const s of shocks) view.rings.add(s.x, s.y, s.z, s.r, [1, 0.5, 0.2])
    // lines to a yanked or bound enemy
    const a = hero.attack
    if (a && ((a.target && (a.kind === 'yank' || a.kind === 'bind' || (!a.reached && a.travel > 0.06))) || (a.kind === 'hurl' && a.barrel.state !== 'gone'))) {
      const e = a.target, end = a.barrel ? v3(a.barrel.x, a.barrel.y + 0.5, a.barrel.z) : v3(e.x, centre(e), e.z), k = a.kind === 'yank' || a.kind === 'bind' || a.kind === 'hurl' ? clamp(a.t / 0.12, 0, 1) : 1
      tethers.forEach((r, i) => {
        const from = hand(i)
        const pts = []
        for (let j = 0; j < 12; j++) { const u = j / 11 * k; pts.push(v3(lerp(from.x, end.x, u), lerp(from.y, end.y, u) + Math.sin(u * 3.14) * 0.15, lerp(from.z, end.z, u))) }
        r.set(pts, camera, 0.11)
      })
    } else tethers.forEach(r => r.hide())
  }

  function clear() { enemies.length = 0; bolts.length = 0; shocks.length = 0; barrels.length = 0; hero.attack = null; slow = 0 }

  return { enemies, bolts, shocks, events, hero, spawn, barrels, setBarrels, slowmo: s => { slow = Math.max(slow, s) }, control, stepHeroCombat, step, draw, clear, damage, alive: () => enemies.filter(alive), get slow() { return slow > 0 } }
}
