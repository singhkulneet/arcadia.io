// The whole fight: movement, ragdolls, weapons and hazards. No DOM, so it also runs headless in Node.
import { WEAPONS, DROP_TABLE, ARENAS, PERKS } from './data.js'

const GRAV = 2200
// How long each boss move is announced before anything can hurt.
export const BOSS_TELL = { barrage: 0.7, charge: 0.75, quake: 0.55, vanish: 0.6, storm: 0.75, copy: 0.7, strike: 0.6, erase: 0.6 }
// The Editor works through everything the others do, and two tricks of his own.
const EDIT = ['strike', 'charge', 'barrage', 'vanish', 'erase', 'storm']
export const PARRY = 0.2 // seconds after raising a guard in which a blow is turned aside
const clamp = (v, a, b) => v < a ? a : v > b ? b : v
const lerp = (a, b, t) => a + (b - a) * t

// Skeleton point indexes
export const HEAD = 0, NECK = 1, HIP = 2, EL = 3, HL = 4, ER = 5, HR = 6, KL = 7, FL = 8, KR = 9, FR = 10
const BONES = [[HEAD, NECK, 13], [NECK, HIP, 28], [NECK, EL, 17], [EL, HL, 17], [NECK, ER, 17], [ER, HR, 17], [HIP, KL, 20], [KL, FL, 20], [HIP, KR, 20], [KR, FR, 20]]
// Soft braces keep a limp body from folding into a knot.
const BRACES = [[HEAD, HIP, 34, 41], [NECK, FL, 30, 68], [NECK, FR, 30, 68], [HIP, HL, 8, 60], [HIP, HR, 8, 60], [FL, FR, 6, 60]]

export function makeRng(seed = 1) {
  let s = (seed >>> 0) || 1
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296 }
}

export class World {
  /** opts: arena id, seed, drops (seconds between weapon drops, 0 = none), assist (0..1), friendlyFire */
  constructor(arenaId, opts = {}) {
    this.arenaId = arenaId
    this.arena = ARENAS[arenaId]
    this.rng = makeRng(opts.seed || 7)
    this.opts = opts
    this.t = 0
    this.events = []
    this.fighters = []
    this.items = []      // weapons lying around or thrown
    this.shots = []
    this.nextId = 1
    this.dropIn = opts.drops ? 2.5 : Infinity
    this.plats = this.arena.platforms.map(p => ({ ...p, bx: p.x, by: p.y, dx: 0, dy: 0, shake: 0, gone: 0, fall: 0, belt: p.belt || 0, blinkT: p.blink ? p.blink[1] : 0 }))
    this.press = { next: 6, warn: 0, t: -1, x: 800, w: 210, top: 430, y: 430, floor: 720, hit: new Set() }
    this.strikes = []    // red lines across the page: { y, warn, on, team, hit }
    this.strikeIn = 7
    this.sweeper = { next: 11, x: 0, dir: 1, y: 0, on: false, warn: 0 }
    this.ball = { a: 0.9, x: 800, y: 0, px: 800, py: 0, ax: 800, ay: -220, len: 500 }
    this.wind = 0
    this.gust = { next: 7, left: 0, dir: 1 }
    this.perks = []      // bottles waiting to be picked up
    this.perkIn = opts.perks ? opts.perks * 0.7 : Infinity
    this.books = []      // falling in the library
    this.bookIn = 6
  }

  emit(type, data) { this.events.push({ type, ...data }) }

  addFighter(o) {
    const size = o.size || 1
    const f = {
      id: this.nextId++, team: o.team, color: o.color, hat: o.hat || 0, name: o.name || '', human: !!o.human, boss: o.boss || '',
      size, maxHp: o.hp || 100, hp: o.hp || 100, x: o.x, y: o.y, vx: 0, vy: 0, facing: o.x < this.arena.w / 2 ? 1 : -1,
      weapon: 'fists', ammo: 0, uses: 0,
      input: blank(), prev: blank(), ai: null,
      grounded: false, on: null, wall: 0, jumps: 1, coyote: 0, buffer: 0,
      attack: null, combo: 0, cool: 0, down: 0, dead: false, deadFor: 0, stagger: 0, hurt: 0, flash: 0, invuln: o.invuln ?? 0.8,
      duck: 0, drop: 0, phase: this.rng() * 6, squash: 0, lastHitBy: null, kos: 0,
      meter: 0, shield: 0, haste: 0, guard: 0, guardCool: 0, guardWear: 0, flung: null, splat: false, bowled: new Set(), dashT: 0, dashCool: 0, dashDir: 0, tapDir: 0, tapAt: -9, flicked: false, chain: 0, chainAt: -9,
      move: o.move || '', sp: o.move ? { name: '', t: 0, next: 3.2, step: 0, dir: 1 } : null, summoned: false, fade: 0,
      pts: [],
    }
    for (let i = 0; i < 11; i++) f.pts.push({ x: o.x, y: o.y - 40 * size, px: o.x, py: o.y - 40 * size })
    if (o.weapon && o.weapon !== 'fists') this.give(f, o.weapon)
    this.pose(f, 1)
    this.fighters.push(f)
    return f
  }

  give(f, weapon, state) {
    const w = WEAPONS[weapon]
    f.weapon = weapon
    f.ammo = state ? state.ammo : w.ammo || 0
    f.uses = state ? state.uses : w.uses || 0
  }

  spawnItem(weapon, x, y, o = {}) {
    const w = WEAPONS[weapon]
    const item = { id: this.nextId++, weapon, x, y, vx: o.vx || 0, vy: o.vy || 0, angle: o.angle ?? 0, spin: o.spin || 0, ammo: o.ammo ?? (w.ammo || 0), uses: o.uses ?? (w.uses || 0), owner: o.owner || null, team: o.team ?? -1, hot: !!o.hot, age: 0, rest: false, fuse: o.fuse || 0, hit: new Set(), stuck: null }
    this.items.push(item)
    return item
  }

  // ---------------- step
  step(dt) {
    this.t += dt
    this.stepPlatforms(dt)
    this.stepHazards(dt)
    for (const f of this.fighters) this.stepFighter(f, dt)
    this.separate(dt)
    for (const f of this.fighters) if (f.attack) this.stepAttack(f, dt)
    this.stepItems(dt)
    this.stepShots(dt)
    this.stepPerks(dt)
    if ((this.dropIn -= dt) <= 0) {
      this.dropIn = this.opts.drops * (0.7 + this.rng() * 0.6)
      if (this.items.filter(i => !i.hot).length < 3) this.dropWeapon()
    }
  }

  dropWeapon(weapon) {
    const solid = this.plats.filter(p => !p.gone && !p.bounce)
    const p = solid[Math.floor(this.rng() * solid.length)]
    if (!p) return
    const w = weapon || DROP_TABLE[Math.floor(this.rng() * DROP_TABLE.length)]
    const item = this.spawnItem(w, p.x + 30 + this.rng() * (p.w - 60), -60, { spin: 3 })
    item.chute = true
    this.emit('drop', { x: item.x })
  }

  stepPlatforms(dt) {
    for (const p of this.plats) {
      const ox = p.x, oy = p.y
      if (p.gone > 0) {
        p.fall += 900 * dt; p.y += p.fall * dt
        if ((p.gone -= dt) <= 0) { p.gone = 0; p.fall = 0; p.x = p.bx; p.y = p.by; p.shake = 0; this.emit('restore', { x: p.x + p.w / 2, y: p.y }) }
        p.dx = p.dy = 0
        continue
      }
      if (p.move) {
        const k = Math.sin(this.t * Math.PI * 2 / p.move.t)
        p.x = p.bx + p.move.x * k; p.y = p.by + p.move.y * k
      }
      p.dx = p.x - ox; p.dy = p.y - oy
      if (p.blink && p.shake <= 0 && (p.blinkT -= dt) <= 0) { p.blinkT = p.blink[0]; p.shake = 1.3; this.emit('crack', { x: p.x + p.w / 2, y: p.y }) }
      if (p.shake > 0 && (p.shake -= dt) <= 0) { p.gone = 5; p.fall = 40; this.emit('crumble', { x: p.x + p.w / 2, y: p.y, w: p.w }) }
    }
  }

  stepHazards(dt) {
    const a = this.arena
    if (a.hazard === 'sweeper') {
      const s = this.sweeper
      if (s.on) {
        s.x += s.dir * 620 * dt
        for (const f of this.fighters) if (!f.dead && !f.hitBySweep && Math.abs(f.x - s.x) < 55 && f.y > s.y - 40 && f.y - 70 * f.size < s.y + 60) {
          f.hitBySweep = true
          this.damage(f, 22, s.dir * 700, -420, null, f.x, f.y - 40)
        }
        if (s.x < -200 || s.x > a.w + 200) { s.on = false; s.next = 10 + this.rng() * 6 }
      } else if (s.warn > 0) {
        if ((s.warn -= dt) <= 0) { s.on = true; for (const f of this.fighters) f.hitBySweep = false; this.emit('sweep', {}) }
      } else if ((s.next -= dt) <= 0) {
        s.warn = 1.6; s.dir = this.rng() < 0.5 ? 1 : -1; s.x = s.dir > 0 ? -180 : a.w + 180
        s.y = this.rng() < 0.5 ? 660 : 480
        this.emit('warn', { x: s.dir > 0 ? 80 : a.w - 80, y: s.y })
      }
    }
    if (a.hazard === 'ball') {
      const b = this.ball
      b.a = 0.95 * Math.cos(this.t * 1.35)
      b.px = b.x; b.py = b.y
      b.x = b.ax + Math.sin(b.a) * b.len; b.y = b.ay + Math.cos(b.a) * b.len
      const vx = (b.x - b.px) / dt, speed = Math.abs(vx)
      if (speed > 150) for (const f of this.fighters) if (!f.dead && !(f.ballCool > this.t)) {
        const cy = f.y - 40 * f.size
        if (Math.hypot(f.x - b.x, cy - b.y) < 44 + 18 * f.size) { f.ballCool = this.t + 1; this.damage(f, 26, vx * 1.3, -380, null, f.x, cy) }
      }
    }
    if (a.hazard === 'books') {
      if ((this.bookIn -= dt) <= 0) {
        this.bookIn = 4.5 + this.rng() * 4
        const live = this.fighters.filter(f => !f.dead)
        const aim = live.length && this.rng() < 0.6 ? live[Math.floor(this.rng() * live.length)].x : 200 + this.rng() * 1200
        this.books.push({ x: clamp(aim, 120, a.w - 120), y: -120, vy: 0, wait: 1.15, spin: 0, hit: new Set() })
      }
      for (let n = this.books.length - 1; n >= 0; n--) {
        const b = this.books[n]
        if (b.wait > 0) { b.wait -= dt; continue }
        const old = b.y
        b.vy = Math.min(900, b.vy + 1500 * dt); b.y += b.vy * dt; b.spin += dt * 4
        for (const f of this.fighters) if (!f.dead && !b.hit.has(f.id) && Math.abs(f.x - b.x) < 34 + 12 * f.size && b.y > f.y - 80 * f.size && old < f.y) { b.hit.add(f.id); this.damage(f, 20, (f.x < b.x ? -1 : 1) * 260, 120, null, f.x, f.y - 60 * f.size) }
        const floor = this.plats.find(p => !p.gone && !p.thin && b.x > p.x && b.x < p.x + p.w && old <= p.y && b.y >= p.y)
        if (floor || b.y > a.h + 100) { if (floor) this.emit('thud', { x: b.x, y: floor.y }); this.books.splice(n, 1) }
      }
    }
    if (a.hazard === 'press') {
      // A stamping press over the middle belt: a red lamp, then it comes down.
      const s = this.press
      if (s.t >= 0) {
        const before = s.t
        s.t += dt
        s.y = lerp(s.top, s.floor, s.t < 0.12 ? s.t / 0.12 : s.t < 0.6 ? 1 : Math.max(0, 1 - (s.t - 0.6) / 0.7))
        if (before < 0.12 && s.t >= 0.12) this.emit('stamp', { x: s.x, y: s.floor })
        if (s.t < 0.6) for (const f of this.fighters) if (!f.dead && !s.hit.has(f.id) && Math.abs(f.x - s.x) < s.w / 2 + 10 * f.size && f.y > s.top && f.y - 76 * f.size < s.y) {
          s.hit.add(f.id)
          this.damage(f, 34, (f.x < s.x ? -1 : 1) * 560, -240, null, f.x, f.y - 60 * f.size, true)
        }
        if (s.t >= 1.3) { s.t = -1; s.y = s.top; s.next = 7 + this.rng() * 4 }
      } else if (s.warn > 0) { if ((s.warn -= dt) <= 0) { s.t = 0; s.hit.clear() } }
      else if ((s.next -= dt) <= 0) { s.warn = 1.4; this.emit('presswarn', { x: s.x, y: s.top }) }
    }
    if (a.hazard === 'strike' && (this.strikeIn -= dt) <= 0) {
      this.strikeIn = 6 + this.rng() * 4
      const live = this.fighters.filter(f => !f.dead)
      const who = live[Math.floor(this.rng() * live.length)], g = who && this.groundBelow(who.x, who.y - 30, 500)
      if (g) this.strike(g.y, -1)
    }
    for (let n = this.strikes.length - 1; n >= 0; n--) {
      const s = this.strikes[n]
      if (s.warn > 0) { if ((s.warn -= dt) <= 0) { s.on = 0.3; this.emit('strike', { y: s.y - 40 }) } continue }
      // The line runs at chest height of whoever stands on that level. Being in the air above it is safe.
      const line = s.y - 40
      for (const f of this.fighters) if (!f.dead && f.team !== s.team && !s.hit.has(f.id) && f.y > line + 2 && f.y - 78 * f.size < line && f.y < s.y + 60) {
        s.hit.add(f.id)
        this.damage(f, 22, (f.x < 800 ? 1 : -1) * 120, -520, null, f.x, line, true)
      }
      if ((s.on -= dt) <= 0) this.strikes.splice(n, 1)
    }
    if (a.wind) {
      const g = this.gust
      if (g.left > 0) { g.left -= dt; this.wind = g.dir * a.wind * Math.sin(Math.PI * clamp(1 - g.left / 2.6, 0, 1)) }
      else { this.wind = 0; if ((g.next -= dt) <= 0) { g.left = 2.6; g.next = 6 + this.rng() * 5; g.dir = this.rng() < 0.5 ? 1 : -1; this.emit('gust', { dir: g.dir }) } }
    }
  }

  /** A strike-through across the whole page at one level, after a warning. team: who it spares. */
  strike(y, team, warn = 1.3) {
    if (this.strikes.some(s => Math.abs(s.y - y) < 30)) return
    this.strikes.push({ y, warn, on: 0, team, hit: new Set() })
    this.emit('strikewarn', { y: y - 40 })
  }

  // ---------------- bottles
  stepPerks(dt) {
    if ((this.perkIn -= dt) <= 0) {
      this.perkIn = this.opts.perks * (0.7 + this.rng() * 0.6)
      if (this.perks.length < 2) this.dropPerk()
    }
    for (let n = this.perks.length - 1; n >= 0; n--) {
      const k = this.perks[n]
      k.age += dt
      if (!k.rest) {
        const old = k.y
        k.y += 150 * dt
        for (const p of this.plats) if (!p.gone && !p.bounce && k.x > p.x && k.x < p.x + p.w && old <= p.y && k.y >= p.y) { k.y = p.y; k.rest = p; break }
      } else if (k.rest.gone) k.rest = null
      else { k.x += k.rest.dx + k.rest.belt * dt; k.y += k.rest.dy; if (k.x < k.rest.x || k.x > k.rest.x + k.rest.w) k.rest = null }
      let taker = null
      for (const f of this.fighters) if (!f.dead && f.down <= 0 && (f.human || (this.opts.perksForAll && !f.boss)) && Math.abs(f.x - k.x) < 34 && k.y > f.y - 86 && k.y < f.y + 20) { taker = f; break }
      if (taker) this.takePerk(taker, k)
      if (taker || k.age > 16 || k.y > this.arena.h + 100) this.perks.splice(n, 1)
    }
  }

  dropPerk(kind) {
    const solid = this.plats.filter(p => !p.gone && !p.bounce && !p.move)
    const p = solid[Math.floor(this.rng() * solid.length)]
    if (!p) return
    if (!kind) {
      let roll = this.rng() * Object.values(PERKS).reduce((s, k) => s + k.weight, 0)
      for (const [id, k] of Object.entries(PERKS)) if ((roll -= k.weight) <= 0) { kind = id; break }
    }
    this.perks.push({ kind, x: p.x + 30 + this.rng() * (p.w - 60), y: -30, age: 0, rest: null })
  }

  takePerk(f, k) {
    if (k.kind === 'health') f.hp = Math.min(f.maxHp, f.hp + f.maxHp * 0.35)
    else if (k.kind === 'haste') f.haste = 9
    else if (k.kind === 'shield') f.shield = 45
    else f.meter = Math.min(100, f.meter + 65)
    this.emit('perk', { x: k.x, y: k.y - 30, kind: k.kind, f: f.id })
  }

  /** The special move: a ring of ink that throws everyone nearby and swats shots out of the air. */
  burst(f) {
    f.meter = 0; f.down = 0; f.hurt = 0; f.stagger = 0; f.attack = null; f.invuln = Math.max(f.invuln, 0.7)
    const x = f.x, y = f.y - 40 * f.size, r = 250
    this.emit('burst', { x, y, r, color: f.color, f: f.id })
    for (const o of this.fighters) {
      if (o === f || o.dead || (o.team === f.team && !this.opts.friendlyFire)) continue
      const dx = o.x - x, dy = o.y - 40 * o.size - y, d = Math.hypot(dx, dy)
      if (d > r + 16 * o.size) continue
      this.damage(o, o.boss ? 46 : 32, (dx < 0 ? -1 : 1) * 820, -520, f, o.x, o.y - 40 * o.size, true, true)
    }
    for (let n = this.shots.length - 1; n >= 0; n--) if (this.shots[n].team !== f.team && Math.hypot(this.shots[n].x - x, this.shots[n].y - y) < r) this.shots.splice(n, 1)
  }

  // ---------------- fighters
  stepFighter(f, dt) {
    if (f.sp) this.stepBoss(f, dt)
    const i = f.input, was = f.prev
    const jumpP = i.jump && !was.jump, attackP = i.attack && !was.attack, throwP = i.throw && !was.throw
    f.prev = { ...i }
    f.haste = Math.max(0, f.haste - dt); f.dashCool = Math.max(0, f.dashCool - dt); f.slow = Math.max(0, (f.slow || 0) - dt)
    if (i.burst && !was.burst && f.human && !f.dead && f.meter >= 100) this.burst(f)
    f.invuln = Math.max(0, f.invuln - dt); f.flash = Math.max(0, f.flash - dt); f.hurt = Math.max(0, f.hurt - dt)
    f.stagger = Math.max(0, f.stagger - 22 * dt); f.cool = Math.max(0, f.cool - dt); f.squash = Math.max(0, f.squash - dt * 5)
    f.drop = Math.max(0, f.drop - dt)
    if (f.dead) { f.deadFor += dt; this.ragdoll(f, dt); return }
    if (f.down > 0) {
      f.down -= dt
      this.ragdoll(f, dt)
      const hip = f.pts[HIP]
      const was = Math.hypot(f.vx, f.vy)
      f.x = hip.x; f.y = hip.y + 30 * f.size; f.vx = (hip.x - hip.px) / dt; f.vy = (hip.y - hip.py) / dt
      if (this.outside(f.x, f.y)) return this.fellOut(f)
      if (f.flung) { this.crash(f, was, hip); if (f.dead) return }
      if (f.down <= 0) {
        // Stand up where the hips came to rest. If still flying, keep tumbling a little.
        if (!f.touching && f.vy > 200) { f.down = 0.12; return }
        const g = this.groundBelow(f.x, f.y - 40 * f.size, 80 * f.size)
        if (g) f.y = g.y
        f.vx *= 0.3; f.vy = 0; f.attack = null; f.stagger = 0; f.invuln = Math.max(f.invuln, 0.35)
        f.flung = null; f.splat = false
        // A boss gets up angry: whoever is still standing over it is thrown back.
        if (f.boss && !f.human && f.touching) this.slam(f, f.x, f.y, 150)
      }
      return
    }

    const big = f.size > 1.2
    const speed = (big ? 265 : 340) * (f.weapon === 'hammer' ? 0.88 : 1) * (f.speedScale || 1) * (f.haste > 0 ? 1.32 : 1) * (f.slow > 0 ? 0.5 : 1)
    let move = clamp(i.x, -1, 1)
    if (Math.abs(move) < 0.2) move = 0
    const acting = f.attack && f.attack.name !== 'kick' && f.attack.name !== 'dive'
    // Two quick flicks the same way is a dash: a short burst that nothing can touch.
    if (f.human) {
      if (Math.abs(i.x) < 0.35) f.flicked = false
      else if (Math.abs(i.x) > 0.7 && !f.flicked) {
        const dir = Math.sign(i.x)
        f.flicked = true
        if (f.tapDir === dir && this.t - f.tapAt < 0.28 && f.dashCool <= 0 && !(f.attack && f.attack.name === 'kick')) {
          f.dashT = 0.16; f.dashDir = dir; f.dashCool = 0.75; f.facing = dir; f.invuln = Math.max(f.invuln, 0.2); f.tapAt = -9
          this.emit('dash', { x: f.x, y: f.y - 36, dir, color: f.color })
        } else { f.tapDir = dir; f.tapAt = this.t }
      }
    }
    // Holding down on the ground is a guard. It can turn to face either way but not walk.
    const duck = f.grounded && i.y > 0.6 && Math.abs(i.x) < 0.55
    if (duck) { if (move && !f.attack) f.facing = Math.sign(move); move = 0 }
    f.duck = lerp(f.duck, duck ? 1 : 0, 0.3)
    f.guardCool = Math.max(0, f.guardCool - dt); f.guardWear = Math.max(0, f.guardWear - 14 * dt)
    if (duck && !f.attack) { if (!f.guard && f.guardCool > 0) f.guard = PARRY; f.guard += dt }
    else { if (f.guard) f.guardCool = 0.4; f.guard = 0 }
    if (f.dashT > 0) {
      f.dashT -= dt; f.vx = f.dashDir * 780; f.vy = Math.min(f.vy, 0)
      if (f.dashT <= 0) f.vx = f.dashDir * speed
    } else if (f.attack && f.attack.name === 'kick') {
      // committed: keeps its launch speed
    } else if (f.attack && f.attack.name === 'dive') {
      // hangs for a moment, then comes straight down
      f.vx *= 1 - 6 * dt
      if (f.attack.t >= f.attack.wind) f.vy = 1150
    } else {
      const target = move * speed * (acting && f.grounded ? 0.45 : 1) * (duck ? 0 : 1) + (f.pull || 0)
      const rate = f.grounded ? (move ? 3400 : 3000) : (move ? 1900 : 300)
      // Knockback isn't cancelled at once: steering wins it back over time.
      const limit = rate * dt * (f.hurt > 0 ? 0.25 : 1)
      f.vx += clamp(target - f.vx, -limit, limit)
      if (move && !acting) f.facing = Math.sign(move)
    }
    f.pull = 0
    if (f.on && f.on.gone) f.on = null

    if (f.grounded) { f.coyote = 0.09; f.jumps = 1 } else f.coyote -= dt
    f.buffer = jumpP ? 0.12 : f.buffer - dt
    if (f.buffer > 0) {
      if (i.y > 0.6 && f.on && f.on.thin && !f.on.bounce) { f.drop = 0.25; f.buffer = 0; f.grounded = false }
      else if (f.coyote > 0) { this.jump(f, 830); this.emit('jump', { x: f.x, y: f.y }) }
      else if (f.wall) { this.jump(f, 780); f.vx = -f.wall * 430; f.facing = -f.wall; this.emit('jump', { x: f.x, y: f.y }) }
      else if (f.jumps > 0) { f.jumps--; this.jump(f, 720); this.emit('jump2', { x: f.x, y: f.y }) }
    }
    // Let go early for a short hop.
    if (!i.jump && f.vy < -380 && f.jumping) f.vy += 2600 * dt

    if (f.dashT <= 0) f.vy += GRAV * dt * (f.attack && f.attack.name === 'dive' && f.attack.t < f.attack.wind ? 0.15 : 1)
    if (f.weapon === 'umbrella' && i.jump && f.vy > 110) f.vy = 110 // open it and drift down
    if (f.wall && f.vy > 130 && move === f.wall) f.vy = 130
    f.vy = Math.min(f.vy, 1150)
    if (!f.grounded) f.vx += this.wind * dt

    if (attackP && !f.attack && f.cool <= 0) this.startAttack(f, i)
    else if (i.attack && !f.attack && f.cool <= 0 && WEAPONS[f.weapon].auto) this.startAttack(f, i)
    if (throwP && !f.attack) this.throwOrKick(f, i)

    this.move(f, dt)
    f.phase += Math.abs(f.vx) * dt * 0.042
    if (this.outside(f.x, f.y)) return this.fellOut(f)

    // Walk over a weapon to take it.
    if (f.weapon === 'fists' && !big && !f.attack) for (const it of this.items) {
      if (it.hot || it.age < 0.25) continue
      if (Math.abs(it.x - f.x) < 30 && it.y > f.y - 80 && it.y < f.y + 14) {
        this.give(f, it.weapon, it); this.items.splice(this.items.indexOf(it), 1)
        this.emit('pickup', { x: f.x, y: f.y - 50, weapon: f.weapon, f: f.id })
        break
      }
    }
    this.pose(f, dt)
  }

  // ---------------- bosses: one signature move each, always announced before it lands
  stepBoss(f, dt) {
    const sp = f.sp
    f.fade = Math.max(0, f.fade - dt * 3)
    if (f.dead || f.down > 0) { if (sp.name) { sp.name = ''; sp.next = 2.5 } return }
    const foes = this.fighters.filter(o => !o.dead && o.team !== f.team)
    let target = null, near = 1e9
    for (const o of foes) { const d = Math.hypot(o.x - f.x, o.y - f.y); if (d < near) { near = d; target = o } }
    if (!f.raged && f.hp < f.maxHp * 0.4) { f.raged = true; this.emit('enrage', { x: f.x, y: f.y - 100 * f.size, f: f.id, name: f.boss }) }
    if (!sp.name) {
      // Half way down, the Smudge King calls for help, once.
      if ((f.move === 'vanish' || f.move === 'edit') && !f.summoned && f.hp < f.maxHp * 0.5) { f.summoned = true; this.emit('summon', { x: f.x, y: f.y, team: f.team, by: f.id, n: 2, kind: f.move === 'edit' ? 'red' : 'smudge' }) }
      if ((sp.next -= dt) > 0 || !target) return
      const ground = this.groundBelow(target.x, target.y - 30, 400)
      let name = f.move
      if (name === 'copy' && this.fighters.filter(o => !o.dead && o.team === f.team && o !== f).length >= 2) name = 'charge'
      if (name === 'edit') { name = EDIT[(f.cycle = (f.cycle || 0) + 1) % EDIT.length]; if (name === 'erase' && !(ground && ground.thin && !ground.gone && ground.shake <= 0)) name = 'strike' }
      const steady = !!ground && !ground.crumble && !ground.blink
      const ok = f.grounded && !f.attack && (name === 'storm' ? near < 620 : name === 'barrage' ? near < 900 : name === 'copy' || name === 'erase' ? true : name === 'strike' ? !!ground : steady)
      if (!ok) { sp.next = 0.4; if (f.move === 'edit') f.cycle-- ; return }
      sp.name = name; sp.t = 0; sp.step = 0; sp.dir = Math.sign(target.x - f.x) || f.facing; sp.hit = new Set(); sp.tx = target.x; sp.ground = ground
      f.facing = sp.dir
      this.emit('tell', { x: f.x, y: f.y - 96 * f.size, f: f.id, move: name })
      return
    }
    // Committed: the move plays out whatever the computer wanted to press.
    const i = f.input
    i.x = 0; i.y = 0; i.jump = false; i.attack = false; i.throw = false
    f.cool = Math.max(f.cool, 0.12)
    sp.t += dt
    const tell = BOSS_TELL[sp.name], t = sp.t - tell
    const done = rest => { sp.name = ''; sp.next = (4.2 + (f.rest ?? 0.5) * 3) * (f.hp < f.maxHp * 0.4 ? 0.65 : 1) * (f.move === 'edit' ? 0.6 : 1); f.cool = rest }
    if (t < 0) { if (sp.name !== 'quake' && target) f.facing = sp.dir = Math.sign(target.x - f.x) || sp.dir; return }
    if (sp.name === 'barrage') {
      // A fan of staples, low to high.
      while (sp.step < 5 && t >= sp.step * 0.1) {
        const sh = this.shoulder(f), w = WEAPONS.stapler
        const aim = target ? clamp(Math.atan2((target.y - 45 * target.size) - sh.y, (target.x - sh.x) * sp.dir), -0.7, 0.7) : 0
        const ang = aim + (sp.step - 2) * 0.13, dx = Math.cos(ang) * sp.dir, dy = Math.sin(ang)
        this.shots.push({ x: sh.x + dx * 50 * f.size, y: sh.y + dy * 50 * f.size, px: sh.x, py: sh.y, vx: dx * 900, vy: dy * 900, g: 140, dmg: w.dmg, kb: w.kb, team: f.team, owner: f, life: 1.3, homing: 0, weapon: 'stapler' })
        this.emit('shot', { x: sh.x + dx * 50, y: sh.y + dy * 50, weapon: 'stapler', dx, dy })
        sp.step++
      }
      if (t > 0.6) done(0.5)
    } else if (sp.name === 'charge') {
      // Straight across the floor behind the point of whatever he holds. Stops at an edge; wide open afterwards.
      const edge = !this.groundBelow(f.x + sp.dir * 60, f.y - 30, 120)
      if (t > 0.55 || edge || !f.grounded) { f.vx *= 0.2; return done(1) }
      f.vx = sp.dir * 860; f.facing = sp.dir
      // The line that hurts runs at chest height of an ordinary fighter, whatever the size of the boss.
      this.sweepHit(f, { name: 'charge', body: true, angle: -0.25, hit: sp.hit }, [{ x: f.x, y: f.y - 48 }, { x: f.x + sp.dir * (50 + 40 * f.size), y: f.y - 48 }], 20, 760)
    } else if (sp.name === 'quake') {
      // Up, over, and down on top of where you were standing.
      if (sp.step === 0) {
        const g = sp.ground, tx = clamp(sp.tx, g.x + 40, g.x + g.w - 40)
        sp.step = 1; sp.vx = clamp((tx - f.x) / 1.02, -560, 560)
        this.jump(f, 1090); f.jumping = false
        this.emit('jump', { x: f.x, y: f.y })
      } else if (f.grounded && t > 0.2) {
        for (const k of [-1, 1]) this.books.push({ x: clamp(f.x + k * (190 + this.rng() * 120), 60, this.arena.w - 60), y: -120, vy: 0, wait: 0.8 + this.rng() * 0.3, spin: 0, hit: new Set(), rubble: true })
        return done(0.8)
      } else { f.vx = sp.vx; if (f.y < sp.ground.y - 30) f.drop = 0.05 } // falls past ledges on the way to yours
    } else if (sp.name === 'vanish') {
      // Gone in a puff, back behind you, already swinging.
      if (sp.step === 0) {
        sp.step = 1
        const g = target && this.groundBelow(target.x, target.y - 30, 400)
        if (!g) return done(0.3)
        this.emit('poof', { x: f.x, y: f.y - 50 * f.size, color: f.color })
        const side = -(target.facing || 1)
        f.x = clamp(target.x + side * 95, g.x + 30, g.x + g.w - 30); f.y = g.y; f.vx = 0; f.vy = 0; f.grounded = true; f.on = g
        f.facing = Math.sign(target.x - f.x) || 1; f.fade = 1; f.invuln = Math.max(f.invuln, 0.25)
        this.pose(f, 1)
        this.emit('poof', { x: f.x, y: f.y - 50 * f.size, color: f.color })
      } else if (t > 0.32) {
        done(0)
        this.startAttack(f, blank())
        if (f.attack) f.cool = 0.7
      }
    } else if (sp.name === 'copy') {
      this.emit('summon', { x: f.x, y: f.y, team: f.team, by: f.id, n: 2, kind: 'copy' })
      done(0.6)
    } else if (sp.name === 'strike') {
      // A red line through the level you stand on. A second one follows when he is furious.
      this.strike(sp.ground.y, f.team, 0.9)
      if (f.raged) { const other = this.plats.filter(p => !p.gone && Math.abs(p.y - sp.ground.y) > 60); if (other.length) this.strike(other[Math.floor(this.rng() * other.length)].y, f.team, 1.5) }
      done(0.5)
    } else if (sp.name === 'erase') {
      const g = sp.ground
      if (g && !g.gone && g.shake <= 0) { g.shake = 1; this.emit('crack', { x: g.x + g.w / 2, y: g.y }) }
      done(0.5)
    } else if (sp.name === 'storm') {
      // Spins and drags everyone in, then lets go of a ring of paper.
      if (t < 1.1) {
        for (const o of foes) { const dx = f.x - o.x, d = Math.abs(dx); if (d < 560 && d > 40) o.pull = Math.sign(dx) * 190 }
      } else {
        const x = f.x, y = f.y - 44, w = WEAPONS.plane
        for (let k = 0; k < 9; k++) {
          const ang = -Math.PI * (k / 8), dx = Math.cos(ang), dy = Math.sin(ang) * 0.9 - 0.03
          this.shots.push({ x: x + dx * 60, y: y + dy * 60, px: x, py: y, vx: dx * 540, vy: dy * 540, g: 260, dmg: w.dmg * 0.8, kb: w.kb, team: f.team, owner: f, life: 1.6, homing: 0, weapon: 'plane' })
        }
        this.emit('gale', { x, y })
        done(0.7)
      }
    }
  }

  jump(f, v) { f.vy = -v * (f.size > 1.2 ? 1.08 : 1) * (f.slow > 0 ? 0.8 : 1); f.grounded = false; f.coyote = 0; f.buffer = 0; f.jumping = true; f.on = null; f.squash = 0.6 }

  outside(x, y) { return y > this.arena.h + 190 || x < -260 || x > this.arena.w + 260 }

  fellOut(f) {
    // Forgiving modes throw a person back onto the page instead of ending the round.
    if (f.human && this.opts.assist >= 1 && f.hp > 20) {
      const p = this.plats.filter(p => !p.gone && !p.thin).sort((a, b) => Math.abs(a.x + a.w / 2 - f.x) - Math.abs(b.x + b.w / 2 - f.x))[0]
      f.hp -= 15; f.x = clamp(f.x, p.x + 40, p.x + p.w - 40); f.y = p.y - 260; f.vx = 0; f.vy = -200; f.down = 0; f.invuln = 1.6; f.jumps = 1; f.attack = null
      this.pose(f, 1)
      this.emit('rescue', { x: f.x, y: f.y })
      return
    }
    this.kill(f, true)
  }

  move(f, dt) {
    const hw = 13 * f.size, ht = 76 * f.size * (1 - f.duck * 0.3)
    if (f.grounded && f.on) { f.x += f.on.dx + f.on.belt * dt; f.y += f.on.dy }
    f.wall = 0
    let nx = f.x + f.vx * dt
    for (const p of this.plats) {
      if (p.thin || p.gone || f.y <= p.y + 2 || f.y - ht >= p.y + p.h) continue
      if (nx + hw > p.x && nx - hw < p.x + p.w) {
        // A ledge just above the feet is stepped onto rather than blocking.
        if (f.y - p.y < 22 && f.vy >= -50) { f.y = p.y; nx = f.x < p.x + p.w / 2 ? Math.max(nx, p.x - hw * 0.7 + 2) : Math.min(nx, p.x + p.w + hw * 0.7 - 2); continue } // far enough onto it to stand there
        if (f.x < p.x + p.w / 2) { nx = p.x - hw; if (!f.grounded) f.wall = 1 } else { nx = p.x + p.w + hw; if (!f.grounded) f.wall = -1 }
        f.vx = 0
      }
    }
    f.x = nx
    const old = f.y
    let ny = f.y + f.vy * dt, on = null
    for (const p of this.plats) {
      if (p.gone || f.x + hw * 0.7 < p.x || f.x - hw * 0.7 > p.x + p.w) continue
      if (p.thin && f.drop > 0) continue
      if (f.vy >= -1 && old <= p.y - p.dy + 6 && ny + (f.grounded ? 8 : 0) >= p.y) { if (!on || p.y < on.y) on = p }
      else if (!p.thin && f.vy < 0 && old - ht >= p.y + p.h - 4 && ny - ht < p.y + p.h) { ny = p.y + p.h + ht; f.vy = 0 }
    }
    if (on) {
      if (on.bounce) { if (f.attack && f.attack.name === 'dive') f.attack = null; ny = on.y; f.vy = -1250; f.jumps = 1; f.jumping = false; on = null; this.emit('boing', { x: f.x, y: ny }) }
      else {
        const dive = f.attack && f.attack.name === 'dive'
        if (!f.grounded && f.vy > 500) { f.squash = 1; this.emit('land', { x: f.x, y: on.y, v: f.vy }); if (dive || (f.boss && !f.human && f.hurt <= 0)) this.slam(f, f.x, on.y, dive ? 135 : f.sp && f.sp.name === 'quake' ? 235 : 165) }
        if (dive) { f.attack = null; f.cool = Math.max(f.cool, 0.3) }
        ny = on.y; f.vy = 0; f.jumping = false
        if (on.crumble && on.shake <= 0) { on.shake = 1.1; this.emit('crack', { x: f.x, y: on.y }) }
      }
    }
    f.y = ny
    f.grounded = !!on
    f.on = on
  }

  /** A heavy landing: anyone standing close is bounced. Jumping avoids it. */
  slam(f, x, y, r = 165) {
    this.emit('slam', { x, y, r })
    for (const o of this.fighters) if (!o.dead && o !== f && (o.team !== f.team || this.opts.friendlyFire) && o.grounded && Math.abs(o.x - x) < r && Math.abs(o.y - y) < 40) this.damage(o, 13, (o.x < x ? -1 : 1) * 430, -520, f, o.x, o.y - 10, false, false, true)
  }

  /** Living bodies don't stack inside each other. */
  separate(dt) {
    const list = this.fighters.filter(f => !f.dead && f.down <= 0)
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j]
      const dx = b.x - a.x, min = 15 * (a.size + b.size)
      if (Math.abs(dx) < min && Math.abs(b.y - a.y) < 55) {
        const push = (min - Math.abs(dx)) * 6 * dt * (dx < 0 ? -1 : 1), ma = a.size * a.size, mb = b.size * b.size
        a.x -= push * mb / (ma + mb) * 2; b.x += push * ma / (ma + mb) * 2
      }
    }
  }

  // ---------------- attacks
  aimAngle(f, range = 700, cone = 0.85) {
    let best = null, score = 1e9
    for (const o of this.fighters) {
      if (o.dead || o.team === f.team) continue
      const dx = o.x - f.x, dy = (o.y - 45 * o.size) - (f.y - 55 * f.size), d = Math.hypot(dx, dy)
      if (d > range) continue
      const a = Math.atan2(dy, dx * f.facing)
      if (Math.abs(a) < cone && d < score) { score = d; best = a }
    }
    return best
  }

  startAttack(f, i) {
    const w = WEAPONS[f.weapon]
    if ((w.kind === 'shot' || w.kind === 'beam' || w.kind === 'boomerang') && f.ammo <= 0) { this.throwOrKick(f, i); return }
    if (w.kind === 'bomb' || w.kind === 'boomerang') { this.throwOrKick(f, i); return }
    if (f.weapon === 'fists' && !f.grounded && i.y > 0.55) {
      // Down and Hit in the air: a dive that lands as a shockwave.
      f.attack = { name: 'dive', t: 0, wind: 0.12, active: 3, rec: 0, angle: 1.2, hit: new Set() }
      f.vy = Math.min(f.vy, -160); f.jumping = false
      this.emit('dive', { x: f.x, y: f.y - 40 * f.size, color: f.color })
      return
    }
    f.combo = (f.combo + 1) % 3
    let angle = 0
    if (i.y < -0.55) angle = -1.15
    else if (i.y > 0.55 && !f.grounded) angle = 1.15
    else if (w.kind === 'shot' || w.kind === 'beam') angle = this.aimAngle(f, 800, 0.8) ?? 0
    else angle = clamp(this.aimAngle(f, 130, 1.1) ?? 0, -0.8, 0.8)
    const k = f.size > 1.2 ? 1.5 : 1
    const quick = f.haste > 0 ? 0.72 : 1
    f.attack = { name: f.weapon, t: 0, wind: w.wind * k * quick, active: w.active * (f.size > 1.2 ? 1.2 : 1), rec: w.rec * k * quick, angle, hit: new Set(), fired: false }
  }

  stepAttack(f, dt) {
    const a = f.attack
    if (f.down > 0 || f.dead) { f.attack = null; return }
    a.t += dt
    const active = a.t >= a.wind && a.t < a.wind + a.active
    if (a.name === 'dive') {
      if (active) this.sweepHit(f, a, [f.pts[HIP], { x: f.x, y: f.y + 14 * f.size }], 15, 480)
      if (a.t > 1.6) f.attack = null
      return
    }
    if (a.name === 'kick') {
      if (active) this.sweepHit(f, a, [f.pts[HIP], f.pts[FR]], 17, 520)
      if (a.t >= a.wind + a.active + a.rec || (a.t > a.wind + 0.1 && f.grounded && a.t >= a.wind + a.active)) { f.attack = null; f.cool = Math.max(f.cool, f.rest || 0) }
      return
    }
    const w = WEAPONS[a.name]
    if (w.kind === 'shot') {
      if (a.t >= a.wind && !a.fired) {
        a.fired = true
        const sh = this.shoulder(f), ang = a.angle + (w.spread ? (this.rng() - 0.5) * w.spread * 2 : 0)
        const dx = Math.cos(ang) * f.facing, dy = Math.sin(ang), reach = (30 + w.len) * f.size
        this.shots.push({ x: sh.x + dx * reach, y: sh.y + dy * reach, px: sh.x, py: sh.y, vx: dx * w.speed, vy: dy * w.speed, g: w.gravity, dmg: w.dmg, kb: w.kb, team: f.team, owner: f, life: w.life || 1.1, homing: w.homing || 0, weapon: a.name, slow: w.slow || 0, bounce: w.bounce || 0 })
        f.ammo--
        f.vx -= dx * 40
        this.emit('shot', { x: sh.x + dx * reach, y: sh.y + dy * reach, weapon: a.name, dx, dy })
      }
    } else if (w.kind === 'beam') {
      // Charges for a moment, then one straight line through everyone in the way. Walls stop it.
      if (a.t >= a.wind && !a.fired) {
        a.fired = true
        const sh = this.shoulder(f), dx = Math.cos(a.angle) * f.facing, dy = Math.sin(a.angle)
        let len = 40
        for (; len < w.range; len += 16) { const x = sh.x + dx * len, y = sh.y + dy * len; if (this.plats.some(p => !p.thin && !p.gone && x > p.x && x < p.x + p.w && y > p.y && y < p.y + p.h)) break }
        const x2 = sh.x + dx * len, y2 = sh.y + dy * len
        for (const o of this.fighters) {
          if (o === f || o.dead || (o.team === f.team && !this.opts.friendlyFire)) continue
          const hit = this.bodyHit(o, sh.x, sh.y, x2, y2, 8)
          if (hit) this.damage(o, w.dmg, dx * w.kb, dy * w.kb - w.kb * 0.3, f, hit.x, hit.y, true)
        }
        f.ammo--; f.vx -= dx * 120
        this.emit('beam', { x: sh.x + dx * 40 * f.size, y: sh.y + dy * 40 * f.size, x2, y2, color: w.color })
      }
    } else if (active) {
      if (!a.sounded) { a.sounded = true; this.emit('swing', { x: f.x, y: f.y - 50, heavy: !!w.heavy }) }
      const hand = f.pts[HR], sh = this.shoulder(f)
      let tx = hand.x, ty = hand.y
      if (w.len) { const d = Math.hypot(hand.x - sh.x, hand.y - sh.y) || 1; tx += (hand.x - sh.x) / d * w.len * f.size; ty += (hand.y - sh.y) / d * w.len * f.size }
      this.sweepHit(f, a, [sh, { x: tx, y: ty }], w.dmg, w.kb)
    }
    // Computer fighters catch their breath between blows.
    if (a.t >= a.wind + a.active + a.rec) { f.attack = null; f.cool = Math.max(f.cool, w.auto ? (f.rest || 0) * 0.15 : f.rest || 0) }
  }

  sweepHit(f, a, [p, q], dmg, kb) {
    const reach = 7 * f.size
    for (const o of this.fighters) {
      if (o === f || o.dead || a.hit.has(o.id) || (o.team === f.team && !this.opts.friendlyFire)) continue
      const hit = this.bodyHit(o, p.x, p.y, q.x, q.y, reach)
      if (!hit) continue
      a.hit.add(o.id)
      const ang = a.name === 'kick' ? 0 : a.angle
      const body = a.name === 'kick' || a.name === 'dive' || !!a.body
      const finisher = a.name === 'fists' && f.combo === 0
      const power = (finisher ? 1.7 : 1) * (f.size > 1.2 ? 1.35 : 1)
      const dx = Math.cos(ang) * f.facing, dy = Math.sin(ang)
      this.damage(o, dmg * (finisher ? 1.4 : 1) * (f.size > 1.2 ? 1.2 : 1), dx * kb * power, dy * kb * power - kb * 0.45, f, hit.x, hit.y, finisher || body)
      if (!body && a.name !== 'fists' && --f.uses <= 0) { this.emit('snap', { x: q.x, y: q.y, weapon: f.weapon }); f.weapon = 'fists'; a.name = 'fists' }
    }
    // Swinging at things in flight bats them back.
    for (const s of this.shots) if (s.team !== f.team && segDist(s.x, s.y, p.x, p.y, q.x, q.y) < 16) { s.vx *= -1.1; s.vy -= 80; s.team = f.team; s.owner = f; this.emit('clink', { x: s.x, y: s.y }) }
    for (const it of this.items) if (it.hot && it.team !== f.team && segDist(it.x, it.y, p.x, p.y, q.x, q.y) < 22) { it.vx = f.facing * Math.max(600, Math.abs(it.vx)); it.vy = -220; it.team = f.team; it.owner = f; it.hit.clear(); this.emit('clink', { x: it.x, y: it.y }) }
  }

  bodyHit(o, x1, y1, x2, y2, extra) {
    const p = o.pts, s = o.size
    if (segDist(p[HEAD].x, p[HEAD].y, x1, y1, x2, y2) < 11 * s + extra) return p[HEAD]
    for (const [a, b, r] of [[NECK, HIP, 11], [HIP, FL, 7], [HIP, FR, 7]]) {
      for (let k = 0; k <= 1; k += 0.5) {
        const x = lerp(p[a].x, p[b].x, k), y = lerp(p[a].y, p[b].y, k)
        if (segDist(x, y, x1, y1, x2, y2) < r * s + extra) return { x, y }
      }
    }
    return null
  }

  /** floor: knocks down whatever the damage. special: the Ink Burst. raw: can't be guarded (blasts, shockwaves). */
  damage(o, dmg, kx, ky, by, x, y, floor, special, raw) {
    if (o.dead || o.invuln > 0) return
    if (by) dmg *= by.power || 1
    if (o.guard > 0 && by && by !== o && !special && !raw && o.down <= 0) {
      const heavy = by.attack && by.attack.name !== 'kick' && by.attack.name !== 'dive' && WEAPONS[by.attack.name].heavy
      if (o.guard < PARRY) {
        // Guarded at the last moment: nothing lands, and a fighter in reach is left wide open.
        o.invuln = Math.max(o.invuln, 0.25); o.meter = Math.min(100, o.meter + 20); o.guard = PARRY
        if (by.attack && !by.dead && Math.hypot(by.x - o.x, by.y - o.y) < 190 * Math.max(by.size, 1)) { by.attack = null; by.cool = Math.max(by.cool, by.boss ? 0.6 : 0.9); by.hurt = 0.3; by.vx = Math.sign(by.x - o.x || -o.facing) * 260; by.stagger += 12 }
        if (by.sp && by.sp.name === 'charge' && !by.dead) { by.sp.name = ''; by.sp.next = 3; by.cool = 1.3; by.hurt = 0.4; by.vx = Math.sign(by.x - o.x || 1) * 320 }
        this.emit('parry', { x, y, f: o.id, by: by.id, color: o.color })
        return
      }
      o.guardWear += dmg * (heavy ? 2.5 : 1)
      if (o.guardWear < 42) {
        o.hp = Math.max(1, o.hp - dmg * (o.armor || 1) * 0.2); o.vx += kx * 0.15 / (o.size * o.size); o.flash = 0.06; o.lastHitBy = by
        this.emit('guard', { x, y, f: o.id })
        return
      }
      o.guardWear = 0; o.guard = 0; o.guardCool = 1; floor = true
      this.emit('guardbreak', { x, y, f: o.id })
    }
    dmg *= o.armor || 1
    if (o.shield > 0) {
      o.shield = Math.max(0, o.shield - dmg); o.invuln = 0.15
      this.emit('block', { x, y, broke: o.shield === 0 })
      return
    }
    // Trading blows charges the special.
    if (by && !special) { if (by.human) by.meter = Math.min(100, by.meter + dmg * 0.85); if (o.human) o.meter = Math.min(100, o.meter + dmg * 0.6) }
    if (by && by.human && by !== o) { by.chain = this.t - by.chainAt < 1.7 ? by.chain + 1 : 1; by.chainAt = this.t }
    const heft = 1 / (o.size * o.size)
    o.hp -= dmg
    o.stagger += dmg
    o.flash = 0.12; o.hurt = 0.22
    o.lastHitBy = by
    o.vx += kx * heft; o.vy = Math.min(o.vy, 0) + ky * heft
    o.grounded = false; o.on = null
    this.emit('hit', { x, y, dmg, color: o.color, big: dmg >= 16, dx: kx, f: o.id, by: by ? by.id : 0, chain: by && by.human ? by.chain : 0 })
    if (o.hp <= 0) return this.kill(o, false, kx, ky, x, y)
    const need = o.boss ? 80 : 32
    if (o.down > 0) this.limp(o, kx * heft, ky * heft, x, y)
    else if (o.stagger >= need || (floor && !o.boss) || (dmg >= 22 && !o.boss)) {
      o.down = (o.boss ? 0.6 : 0.55) + Math.min(0.5, dmg / 90); o.stagger = 0; o.attack = null; o.guard = 0
      o.flung = by || null; o.splat = false; o.bowled.clear()
      this.limp(o, o.vx, o.vy, x, y)
      // A hard enough blow knocks the weapon loose.
      if (o.weapon !== 'fists' && !o.boss && dmg >= 24 && this.rng() < 0.6) this.release(o, kx * 0.4, -420)
    }
  }

  /** A body thrown by a blow: it hurts to meet a wall at speed, and it bowls over whoever stands in the way. */
  crash(f, was, hip) {
    const by = f.flung, now = Math.hypot(f.vx, f.vy)
    if (!f.splat && (f.touching || f.bumped) && was > 820 && now < was * 0.6 && f.invuln <= 0) {
      f.splat = true
      const dmg = clamp((was - 700) / 45, 4, 15) * (f.armor || 1)
      f.hp -= dmg; f.flash = 0.12
      if (by.human) by.meter = Math.min(100, by.meter + dmg * 0.85)
      this.emit('crunch', { x: hip.x, y: hip.y, dmg, color: f.color, f: f.id })
      if (f.hp <= 0) return this.kill(f, false, 0, 0, hip.x, hip.y)
    }
    if (now > 620) for (const o of this.fighters) {
      if (o === f || o === by || o.dead || o.down > 0 || o.invuln > 0 || f.bowled.has(o.id) || o.team === by.team || (o.human && o.team === f.team)) continue
      if (Math.abs(o.x - hip.x) > 17 * (o.size + f.size) || hip.y < o.y - 84 * o.size || hip.y > o.y + 12) continue
      f.bowled.add(o.id)
      this.emit('bowl', { x: o.x, y: o.y - 40 * o.size })
      this.damage(o, 8, f.vx * 0.45, -300, by, o.x, o.y - 40 * o.size, true, false, true)
    }
  }

  release(f, vx, vy) {
    if (f.weapon === 'fists') return
    const sh = this.shoulder(f)
    this.spawnItem(f.weapon, sh.x, sh.y, { vx, vy, spin: (this.rng() - 0.5) * 16, ammo: f.ammo, uses: f.uses })
    f.weapon = 'fists'
  }

  kill(o, fell, kx = 0, ky = 0, x, y) {
    if (o.dead) return
    o.dead = true; o.hp = 0; o.attack = null
    this.release(o, kx * 0.3, -380)
    if (o.down <= 0) this.limp(o, o.vx + kx * 0.3, o.vy - 120, x ?? o.x, y ?? o.y - 40)
    o.down = 0
    if (o.lastHitBy && o.lastHitBy !== o) o.lastHitBy.kos++
    this.emit('ko', { x: clamp(o.x, 0, this.arena.w), y: clamp(o.y - 40, 0, this.arena.h), color: o.color, fell, f: o.id, boss: o.boss, team: o.team, by: o.lastHitBy ? o.lastHitBy.id : 0 })
  }

  throwOrKick(f, i) {
    if (f.weapon === 'fists') {
      if (f.cool > 0 || (f.kickUsed && !f.grounded)) return
      f.attack = { name: 'kick', t: 0, wind: 0.07, active: 0.24, rec: 0.16, angle: 0, hit: new Set() }
      f.vx = f.facing * (f.size > 1.2 ? 470 : 610); f.vy = f.grounded ? -360 : -190; f.grounded = false; f.on = null; f.cool = 0.55
      this.emit('swing', { x: f.x, y: f.y - 30, heavy: false })
      return
    }
    const w = WEAPONS[f.weapon], sh = this.shoulder(f)
    let ang = i.y < -0.55 ? -1.2 : i.y > 0.55 ? 0.9 : this.aimAngle(f, 650, 0.9) ?? -0.08
    const dx = Math.cos(ang) * f.facing, dy = Math.sin(ang)
    const speed = w.kind === 'bomb' ? 820 : w.heavy ? 800 : 1080
    const it = this.spawnItem(f.weapon, sh.x + dx * 24, sh.y + dy * 24, {
      vx: dx * speed, vy: dy * speed - (w.kind === 'bomb' ? 260 : 90), angle: Math.atan2(dy, dx), spin: w.sticks ? 0 : f.facing * 18,
      ammo: f.ammo, uses: f.uses, owner: f, team: f.team, hot: true, fuse: w.fuse || 0,
    })
    if (w.kind === 'boomerang' && f.ammo > 0) { it.back = 0.42; it.vy = dy * speed; it.spin = f.facing * 26 }
    f.weapon = 'fists'
    f.attack = { name: 'fists', t: 0.1, wind: 0, active: 0, rec: 0.3, angle: ang, hit: new Set() }
    f.cool = 0.2
    this.emit('throw', { x: sh.x, y: sh.y })
  }

  // ---------------- loose weapons and shots
  stepItems(dt) {
    for (let n = this.items.length - 1; n >= 0; n--) {
      const it = this.items[n], w = WEAPONS[it.weapon]
      it.age += dt
      if (it.fuse > 0 && (it.fuse -= dt) <= 0) { this.items.splice(n, 1); this.explode(it.x, it.y, w, it.owner, it.team); continue }
      if (it.back !== undefined) {
        // Out, then home to the hand that threw it.
        it.back -= dt
        const o = it.owner
        if (it.back < 0 && o && !o.dead) {
          const dx = o.x - it.x, dy = o.y - 50 * o.size - it.y, d = Math.hypot(dx, dy) || 1
          it.vx += dx / d * 3600 * dt; it.vy += dy / d * 3600 * dt
          it.vx *= 1 - 1.6 * dt; it.vy *= 1 - 1.6 * dt
          if (it.back < -0.15 && d < 36 && o.down <= 0) {
            if (o.weapon === 'fists') { this.give(o, it.weapon, { ammo: it.ammo - 1, uses: 0 }); this.items.splice(n, 1); continue }
          }
          if (it.back < -2) { delete it.back; it.hot = false }
          if (!it.hitReset && it.back < 0) { it.hitReset = true; it.hit.clear() }
        } else if (it.back < 0) delete it.back
      }
      if (it.stuck) { const on = it.stuck; it.x += on.dx + on.belt * dt; it.y += on.dy; if (on.gone || it.x < on.x || it.x > on.x + on.w) { it.stuck = null; it.rest = false } }
      if (!it.rest) {
        const ox = it.x, oy = it.y
        const g = it.back !== undefined ? 0 : it.chute && it.vy > 170 ? 0 : GRAV * (w.sticks && it.hot ? 0.35 : 0.75)
        it.vy += g * dt
        if (it.chute) it.vy = Math.min(it.vy, 170)
        if (!it.chute) it.vx += this.wind * dt * 0.6
        it.x += it.vx * dt; it.y += it.vy * dt
        it.angle += it.spin * dt
        if (w.sticks && it.hot) it.angle = Math.atan2(it.vy, it.vx)
        if (it.back === undefined) for (const p of this.plats) {
          if (p.gone || it.x < p.x || it.x > p.x + p.w) continue
          const top = p.y - 5
          if (oy <= top + 2 && it.y > top) {
            it.y = top
            if (p.bounce) { it.vy = -900; continue }
            if (w.sticks && it.hot && it.vy > 250) { it.rest = true; it.stuck = p; it.hot = false; this.emit('stick', { x: it.x, y: it.y }) }
            else if (Math.abs(it.vy) < 200) { it.rest = true; it.stuck = p; it.vx = it.vy = it.spin = 0; it.angle = it.vx < 0 ? Math.PI : 0; it.hot = it.fuse > 0; it.chute = false }
            else { it.vy *= -0.38; it.vx *= 0.6; it.spin *= 0.5; it.hot = it.fuse > 0; this.emit('clink', { x: it.x, y: it.y }) }
            break
          }
          if (!p.thin && it.y > p.y && it.y < p.y + p.h) { it.x = ox; it.vx *= -0.4; if (w.sticks && it.hot) { it.rest = true; it.stuck = p; it.hot = false; this.emit('stick', { x: it.x, y: it.y }) } break }
        }
      }
      if (it.hot && (Math.hypot(it.vx, it.vy) > 320)) for (const o of this.fighters) {
        if (o.dead || o === it.owner || it.hit.has(o.id) || (o.team === it.team && !this.opts.friendlyFire)) continue
        const hit = this.bodyHit(o, it.x - it.vx * dt, it.y - it.vy * dt, it.x, it.y, 10)
        if (!hit) continue
        it.hit.add(o.id)
        if (w.kind === 'bomb') { it.fuse = 0.001; break }
        this.damage(o, w.throwDmg || 14, Math.sign(it.vx) * (w.kb * 0.9 + 120), -260, it.owner, hit.x, hit.y, !!w.heavy)
        if (it.back === undefined) { it.vx *= -0.22; it.vy = -260; it.spin = 12; it.hot = false }
      }
      if (this.outside(it.x, it.y) || (it.rest && !it.hot && it.age > 22)) this.items.splice(n, 1)
    }
  }

  explode(x, y, w, owner, team) {
    this.emit('boom', { x, y, r: w.radius })
    for (const o of this.fighters) {
      if (o.dead) continue
      const dx = o.x - x, dy = o.y - 40 * o.size - y, d = Math.hypot(dx, dy)
      if (d > w.radius + 15 * o.size) continue
      const k = 1 - d / (w.radius * 1.7)
      // The thrower and friends are shoved but barely hurt.
      const friend = o === owner || (o.team === team && !this.opts.friendlyFire)
      this.damage(o, w.dmg * k * (friend ? 0.2 : 1), (dx / (d || 1)) * w.kb * k, -w.kb * 0.7 * k, friend ? null : owner, o.x, o.y - 40, true, false, true)
    }
    for (const p of this.plats) if (p.crumble && !p.gone && x > p.x - 80 && x < p.x + p.w + 80 && Math.abs(y - p.y) < 90 && p.shake <= 0) p.shake = 0.15
  }

  stepShots(dt) {
    for (let n = this.shots.length - 1; n >= 0; n--) {
      const s = this.shots[n]
      s.px = s.x; s.py = s.y
      if (s.homing) {
        let best = null, near = 560
        for (const o of this.fighters) if (!o.dead && o.team !== s.team) { const d = Math.hypot(o.x - s.x, o.y - 45 * o.size - s.y); if (d < near) { near = d; best = o } }
        if (best) {
          const at = Math.atan2(s.vy, s.vx), want = Math.atan2(best.y - 45 * best.size - s.y, best.x - s.x)
          const turn = clamp(Math.atan2(Math.sin(want - at), Math.cos(want - at)), -s.homing * dt, s.homing * dt), v = Math.hypot(s.vx, s.vy)
          s.vx = Math.cos(at + turn) * v; s.vy = Math.sin(at + turn) * v
        }
      }
      s.vy += s.g * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt
      let gone = s.life <= 0
      for (const o of this.fighters) {
        if (o.dead || (o.team === s.team && !this.opts.friendlyFire) || o === s.owner) continue
        const hit = this.bodyHit(o, s.px, s.py, s.x, s.y, 3)
        if (hit) { const hp = o.hp; this.damage(o, s.dmg, Math.sign(s.vx) * s.kb, -s.kb * 0.35, s.owner, hit.x, hit.y); if (s.slow && o.hp < hp && !o.dead) { o.slow = s.slow; this.emit('glued', { x: o.x, y: o.y, f: o.id }) } gone = true; break }
      }
      if (!gone) for (const p of this.plats) if (!p.thin && !p.gone && s.x > p.x && s.x < p.x + p.w && s.y > p.y && s.y < p.y + p.h) {
        if (s.bounce > 0) {
          // Rubber: comes back off whichever face it met.
          s.bounce--
          if (s.py <= p.y || s.py >= p.y + p.h) s.vy = -s.vy * 0.9; else s.vx = -s.vx
          s.x = s.px; s.y = s.py
          this.emit('clink', { x: s.x, y: s.y })
        } else { gone = true; this.emit('splat', { x: s.x, y: s.y, weapon: s.weapon }) }
        break
      }
      if (gone) this.shots.splice(n, 1)
    }
  }

  // ---------------- bodies
  shoulder(f) { const n = f.pts[NECK], h = f.pts[HIP]; return { x: lerp(n.x, h.x, 0.12), y: lerp(n.y, h.y, 0.12) } }

  groundBelow(x, y, depth) {
    let best = null
    for (const p of this.plats) if (!p.gone && x >= p.x && x <= p.x + p.w && p.y >= y && p.y <= y + depth && (!best || p.y < best.y)) best = p
    return best
  }

  /** Where a standing body wants its joints this frame; joints ease toward it, which gives follow-through. */
  pose(f, dt) {
    const s = f.size, d = f.facing
    const a = f.attack
    const speed = Math.abs(f.vx)
    const run = f.grounded ? clamp(speed / 300, 0, 1) : 0
    const c = f.phase
    const breathe = Math.sin(this.t * 3 + f.id) * (1 - run)
    const sq = f.squash * 6 + f.duck * 14
    const bob = run * Math.abs(Math.cos(c)) * 3
    let lean = f.grounded ? clamp(f.vx / 340, -1, 1) * 7 : clamp(f.vx / 500, -1, 1) * 5
    if (f.hurt > 0 || f.stagger > 18) lean -= d * 6
    if (a && a.name !== 'kick') lean += d * (a.t < a.wind ? -4 : 6)
    const hip = [lean * 0.2, -37.5 + sq - bob + breathe * 0.5]
    const neck = [lean, hip[1] - 28 + f.duck * 5 + breathe * 0.6]
    const head = [neck[0] + lean * 0.25 + d * 1.5, neck[1] - 13]
    let footL, footR
    if (f.grounded) {
      const step = ph => [Math.sin(ph) * 22 * run * Math.sign(f.vx || d), -Math.max(0, Math.cos(ph)) * 16 * run]
      const L = step(c), R = step(c + Math.PI)
      footL = [-11 * d * (1 - run) + L[0] - f.duck * 6 * d, L[1]]; footR = [11 * d * (1 - run) + R[0] + f.duck * 6 * d, R[1]]
    } else if (f.wall) { footL = [f.wall * 12, -14]; footR = [f.wall * 13, -2] }
    else {
      const up = f.vy < 0
      footL = [-d * (up ? 4 : 13), up ? -16 : -4]; footR = [d * (up ? 13 : 9), up ? -6 : -10]
    }
    const sh = [lerp(neck[0], hip[0], 0.12), lerp(neck[1], hip[1], 0.12)]
    const swing = Math.sin(c) * 14 * run
    let handL = [sh[0] - d * 7 + swing * d, sh[1] + 25 - run * 6 + breathe], handR = [sh[0] + d * 9 - swing * d, sh[1] + 24 - run * 6 + breathe]
    if (!f.grounded) { handL = [sh[0] - d * 24, sh[1] - 2]; handR = [sh[0] + d * 24, sh[1] + 2] }
    const w = WEAPONS[f.weapon]
    if (f.weapon === 'fists') { if (!run && f.grounded) { handL = [sh[0] + d * 14, sh[1] + 2 + breathe]; handR = [sh[0] + d * 21, sh[1] + 6 + breathe] } }
    else if (w.kind === 'shot' || w.kind === 'beam') handR = [sh[0] + d * 26, sh[1] + 4]
    else if (w.heavy) handR = [sh[0] - d * 4, sh[1] - 16]
    else handR = [sh[0] + d * 20, sh[1] + 8 + breathe]

    let quick = 0
    const sp = f.sp && f.sp.name ? f.sp : null
    if (sp) {
      const telling = sp.t < BOSS_TELL[sp.name], k = clamp(sp.t / BOSS_TELL[sp.name], 0, 1)
      if (sp.name === 'charge') { handR = telling ? [sh[0] - d * 16, sh[1] + 2] : [sh[0] + d * 33, sh[1] + 6]; handL = [sh[0] + d * (telling ? -8 : 18), sh[1] + 10]; neck[0] += d * (telling ? -9 : 12); head[0] += d * (telling ? -11 : 15) }
      else if (sp.name === 'barrage') { handR = [sh[0] + d * 30, sh[1] - 2]; handL = [sh[0] + d * 22, sh[1] + 5]; neck[0] -= d * 5 * k }
      else if (sp.name === 'quake' && telling) { hip[1] += 12 * k; neck[1] += 16 * k; head[1] += 17 * k; handL = [sh[0] - d * 20, sh[1] + 30]; handR = [sh[0] + d * 20, sh[1] + 30] }
      else if (sp.name === 'quake') { handL = [sh[0] - d * 18, sh[1] - 26]; handR = [sh[0] + d * 18, sh[1] - 26] }
      else if (sp.name === 'vanish') { handL = [sh[0] - d * 6, sh[1] - 8]; handR = [sh[0] + d * 6, sh[1] - 8] }
      else if (sp.name === 'storm') { const a2 = this.t * (telling ? 9 : 24); handL = [sh[0] + Math.cos(a2) * 30, sh[1] - 6 + Math.sin(a2) * 8]; handR = [sh[0] - Math.cos(a2) * 30, sh[1] - 6 - Math.sin(a2) * 8] }
      quick = 0.5
    }
    // The page is won: arms up.
    if (f.cheer && f.grounded && !a) { const up = Math.abs(Math.sin(this.t * 9 + f.id)); handL = [sh[0] - d * 15, sh[1] - 24 - up * 8]; handR = [sh[0] + d * 15, sh[1] - 24 - (1 - up) * 8]; hip[1] -= up * 3; quick = 0.4 }
    if (f.guard > 0 && !a) { handL = [sh[0] + d * 15, sh[1] - 9]; handR = [sh[0] + d * 19, sh[1] + 1]; quick = 0.5 }
    if (a && a.name === 'dive') {
      const go = a.t >= a.wind
      footR = [d * 3, go ? 6 : -22]; footL = [-d * 3, go ? 2 : -26]; handL = [sh[0] - d * 16, sh[1] - 22]; handR = [sh[0] + d * 16, sh[1] - 22]; quick = 0.7
    } else if (a && a.name === 'kick') {
      footR = [d * 36, -34]; footL = [-d * 12, -8]; handL = [sh[0] - d * 22, sh[1] - 6]; handR = [sh[0] - d * 16, sh[1] + 14]
      hip[0] = d * 4; neck[0] = -d * 14; head[0] = -d * 18; quick = 0.7
    } else if (a) {
      const aw = WEAPONS[a.name]
      const k = clamp((a.t - a.wind) / (a.active || 0.01), 0, 1)
      const at = (ang, r) => [sh[0] + Math.cos(ang) * d * r, sh[1] + Math.sin(ang) * r]
      const winding = a.t < a.wind
      if (a.name === 'fists') {
        const reach = winding ? 6 : a.t < a.wind + a.active ? 34 : 24
        const h = at(a.angle, reach)
        if (f.combo === 0) { handR = at(a.angle - (winding ? 0.9 : 0), winding ? 12 : 34); handL = at(a.angle, winding ? 10 : 28) }
        else if (f.combo === 1) { handL = h; handR = at(a.angle + 0.5, 12) }
        else { handR = h; handL = at(a.angle + 0.5, 12) }
      } else if (aw.kind === 'thrust') { handR = at(a.angle, winding ? 6 : 34); handL = at(a.angle + 0.35, winding ? 4 : 16) }
      else if (aw.kind === 'shot' || aw.kind === 'beam') { handR = at(a.angle - (a.fired ? 0.12 : 0), a.fired && a.t < a.wind + 0.07 ? 24 : 30); handL = at(a.angle + 0.25, 16) }
      else if (aw.kind === 'melee') {
        const ang = winding ? aw.from : lerp(aw.from, aw.to, k)
        handR = at(ang + a.angle * 0.8, 30)
        if (aw.heavy) handL = at(ang + a.angle * 0.8, 22)
      }
      quick = winding ? 0.35 : 0.8
    }

    const targets = []
    targets[HEAD] = head; targets[NECK] = neck; targets[HIP] = hip
    targets[HL] = handL; targets[HR] = handR; targets[FL] = footL; targets[FR] = footR
    targets[EL] = ik(sh, handL, 17, 17, d); targets[ER] = ik(sh, handR, 17, 17, d)
    targets[KL] = ik(hip, footL, 20, 20, -d); targets[KR] = ik(hip, footR, 20, 20, -d)
    const snap = dt >= 1
    const rate = snap ? 1 : clamp((f.invuln > 0 && f.hurt <= 0 ? 0.45 : 0.42) + quick * 0.5, 0, 1)
    for (let i = 0; i < 11; i++) {
      const p = f.pts[i]
      const tx = f.x + targets[i][0] * s, ty = f.y + targets[i][1] * s
      p.px = p.x; p.py = p.y
      if (snap) { p.x = tx; p.y = ty; p.px = tx; p.py = ty; continue }
      // Carry the joint with the body, then ease the rest of the way.
      p.x += f.vx * dt; p.y += f.vy * dt
      p.x += (tx - p.x) * rate; p.y += (ty - p.y) * rate
    }
  }

  /** Go limp, keeping momentum; the point of impact gets thrown hardest, which makes the tumble. */
  limp(f, vx, vy, hx, hy) {
    const dt = 1 / 60
    f.pts.forEach((p, i) => {
      const near = Math.max(0, 1 - Math.hypot(p.x - hx, p.y - hy) / (60 * f.size))
      const k = 0.75 + near * 0.8
      const jx = (this.rng() - 0.5) * 140, jy = (this.rng() - 0.5) * 140
      p.px = p.x - (vx * k + jx) * dt
      p.py = p.y - (vy * k + jy - (i === HEAD ? 60 : 0)) * dt
    })
  }

  ragdoll(f, dt) {
    const s = f.size
    if (f.dead && f.deadFor > 4) return
    f.touching = false; f.bumped = false
    for (const p of f.pts) {
      let vx = (p.x - p.px) * 0.995, vy = (p.y - p.py) * 0.995
      const v = Math.hypot(vx, vy)
      if (v > 26) { vx *= 26 / v; vy *= 26 / v }
      p.px = p.x; p.py = p.y
      p.x += vx + this.wind * dt * dt * 0.5; p.y += vy + GRAV * 0.8 * dt * dt
    }
    for (let k = 0; k < 4; k++) {
      for (const [a, b, len] of BONES) link(f.pts[a], f.pts[b], len * s, len * s)
      for (const [a, b, min, max] of BRACES) link(f.pts[a], f.pts[b], min * s, max * s)
      for (let i = 0; i < 11; i++) {
        const p = f.pts[i], r = (i === HEAD ? 10 : 4) * s
        for (const q of this.plats) {
          if (q.gone || p.x < q.x - r || p.x > q.x + q.w + r || p.y < q.y - r || p.y > q.y + q.h + r) continue
          const above = p.py <= q.y - q.dy + 8
          if (q.thin && !above) continue
          if (q.bounce) { p.py = p.y + 16; p.y = q.y - r; f.touching = true; continue }
          const up = p.y - (q.y - r), left = p.x - (q.x - r), right = q.x + q.w + r - p.x, under = q.y + q.h + r - p.y
          if (above || (up <= left && up <= right && up <= under)) {
            p.y = q.y - r; f.touching = true
            p.px = p.x - (p.x - p.px) * 0.7 - q.dx - q.belt * dt * 0.3; if (p.py > p.y) p.py = p.y + (p.py - p.y) * 0.25
          } else if (left <= right && left <= under) { p.x = q.x - r; p.px = p.x + (p.px - p.x) * -0.3; f.bumped = true }
          else if (right <= under) { p.x = q.x + q.w + r; p.px = p.x + (p.px - p.x) * -0.3; f.bumped = true }
          else { p.y = q.y + q.h + r; p.py = p.y; f.bumped = true }
        }
      }
    }
  }
}

export const blank = () => ({ x: 0, y: 0, jump: false, attack: false, throw: false, burst: false })

function link(a, b, min, max) {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.001
  const want = d < min ? min : d > max ? max : d
  if (want === d) return
  const k = (d - want) / d * 0.5
  a.x += dx * k; a.y += dy * k; b.x -= dx * k; b.y -= dy * k
}

/** Middle joint of a two-bone limb; bend picks which side it pokes out. */
function ik(a, b, l1, l2, bend) {
  let dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 0.001
  const max = l1 + l2 - 0.5
  if (d > max) { b[0] = a[0] + dx * max / d; b[1] = a[1] + dy * max / d; dx = b[0] - a[0]; dy = b[1] - a[1]; d = max }
  const along = (d * d + l1 * l1 - l2 * l2) / (2 * d), off = Math.sqrt(Math.max(0, l1 * l1 - along * along))
  return [a[0] + dx / d * along - dy / d * off * bend, a[1] + dy / d * along + dx / d * off * bend]
}

export function segDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy
  const t = l ? clamp(((px - x1) * dx + (py - y1) * dy) / l, 0, 1) : 0
  return Math.hypot(px - x1 - dx * t, py - y1 - dy * t)
}
