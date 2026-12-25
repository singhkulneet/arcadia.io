// The fight itself: fixed 60 Hz, no rendering or sound. Everything the screen should show comes out as events.
import { NORMALS } from './fighters.js'
import { placeBox, overlaps, contactPoint, guardStops, applyDamage, METER_MAX, GUARD_MAX, EX_COST, exMove, cleanMove, DAZE_MAX } from './combat.js'

export const HALF = 7          // the walls
export const APART = 6.6       // fighters can't be further apart than this
const G = 26, DT = 1 / 60
export const IDLE_PAD = Object.freeze({ x: 0, y: 0, punch: false, kick: false, special: false, block: false, grab: false, super: false })
const BUTTONS = ['punch', 'kick', 'special', 'grab', 'super']

// Stick motions, written as the digits of a number pad for someone facing right: 2 is down, 6 toward the rival, 4 away.
// Each is followed by Punch or Kick. They do the same specials as the Special button, a little harder.
const MOTIONS = [
  { id: 'super', seq: [2, 3, 6, 2, 3, 6], within: 60, punch: 'super', kick: 'super' },
  { id: 'dp', seq: [6, 2, 3], within: 32, punch: 'd', kick: 'd' },
  { id: 'qcf', seq: [2, 3, 6], within: 30, punch: 'n', kick: 'f' },
  { id: 'qcb', seq: [2, 1, 4], within: 30, punch: 'b', kick: 'b' },
]
const SECTOR = [6, 3, 2, 1, 4, 7, 8, 9] // clockwise on screen from "toward", since down is positive
const LEVEL = { 9: 6, 7: 4 } // a thumb that overshoots upward at the end of a roll still finished it
/** The newest motion that ends on the stick's latest direction, if it was finished a moment ago. */
export function readMotion(dirs, now) {
  let end = dirs.length - 1
  if (end >= 0 && dirs[end].c === 5 && now - dirs[end].t <= 7) end-- // let go of the stick just before the button
  if (end < 0 || now - dirs[end].t > 18) return null // thumbs on glass are slower than a stick
  for (const m of MOTIONS) {
    let k = m.seq.length - 1, i = end
    if ((LEVEL[dirs[i].c] || dirs[i].c) !== m.seq[k]) continue
    if (k === 0) return m
    for (k--, i--; i >= 0; i--) if (dirs[i].c === m.seq[k]) { if (k === 0) break; k-- }
    if (i >= 0 && k === 0 && dirs[end].t - dirs[i].t <= m.within) return m
  }
  return null
}

class Fighter {
  constructor(def, i, opts) {
    this.def = def; this.i = i
    this.maxHp = Math.round(def.hp * (opts.hpScale || 1))
    this.opts = opts // { dealt, taken, easyGuard, buffer, autoMeter }
    this.meter = 0
    this.wins = 0
    this.parries = 0
    this.reset(i ? 1.7 : -1.7, i ? -1 : 1)
  }
  reset(x, face) {
    Object.assign(this, { x, y: 0, vx: 0, vy: 0, face, hp: Math.max(1, Math.round(this.maxHp * (this.opts.startHp || 1))), guard: GUARD_MAX, parryT: 0, parryWait: 0, splatted: false, beat: 0, lastSpecial: '', lastSpecialT: -999, state: 'idle', t: 0, move: null, moveName: '', stun: 0, combo: 0, comboDmg: 0, juggles: 0, hitCount: 0, connected: false, inv: 0, frozen: 0, flash: 0, airUsed: false, prev: IDLE_PAD, buf: {}, motion: {}, dirs: [], daze: 0, dazeT: 0, dazePending: false, dazeLock: 0, techT: 0, techDmg: 0, quick: false, tapDir: 0, tapAge: 99, grabbed: null, crouching: false, hitKind: 'hitMid', lastHit: -99, spawned: false })
  }
  set(state, t = 0) { this.state = state; this.t = t; if (state !== 'attack') { this.move = null; this.moveName = '' } }
  get grounded() { return this.y <= 0.0001 }
  get neutral() { return ['idle', 'walk', 'crouch', 'block'].includes(this.state) }
  hurtbox() {
    if (this.state === 'down' || this.state === 'getup' || this.state === 'thrown') return null
    const w = 0.3 * this.def.scale
    const low = this.state === 'crouch' || (this.state === 'block' && this.crouching) || (this.move && this.move.low)
    const h = (low ? 1.15 : 1.78) * this.def.scale
    if (!this.grounded) return { x0: this.x - w - 0.05, x1: this.x + w + 0.05, y0: this.y + 0.15, y1: this.y + 1.65 }
    return { x0: this.x - w, x1: this.x + w, y0: 0, y1: h }
  }
}

export class Sim {
  constructor(defA, defB, { optsA = {}, optsB = {}, rounds = 2, time = 60, training = false } = {}) {
    this.f = [new Fighter(defA, 0, optsA), new Fighter(defB, 1, optsB)]
    this.need = rounds
    this.time = time
    this.training = training
    this.round = 0
    this.tick = 0
    this.projectiles = []
    this.events = []
    this.nextRound()
  }

  nextRound() {
    this.round++
    this.f[0].reset(-1.7, 1); this.f[1].reset(1.7, -1)
    this.projectiles = []
    this.clock = this.time * 60
    this.phase = this.training ? 'fight' : 'intro'
    this.phaseT = 0
    this.hitstop = 0
    this.freeze = 0
    this.freezer = null
    this.winner = null
    this.firstHit = false
    this.emit('round', { n: this.round })
  }

  emit(type, data = {}) { this.events.push({ type, ...data }) }

  /** pads: two { x, y, punch, kick, special, block, grab, super } objects. */
  step(padA, padB) {
    const pads = [padA, padB]
    this.tick++
    for (const f of this.f) {
      const p = pads[f.i]
      // Remember where the stick has been, for the special-move motions.
      const c = Math.hypot(p.x, p.y) < 0.4 ? 5 : SECTOR[(Math.round(Math.atan2(p.y, p.x * f.face) / (Math.PI / 4)) + 8) % 8] // by angle, so a half-tilted thumb still counts
      const d = f.dirs
      if (!d.length || d[d.length - 1].c !== c) { d.push({ c, t: this.tick }); if (d.length > 10) d.shift() }
      // Buttons are remembered for a few frames, so a press slightly early still comes out.
      // A fresh press of Block, just before a hit lands, is a parry. Mashing it doesn't work: it needs a rest.
      if (f.parryT > 0) f.parryT--
      if (f.parryWait > 0) f.parryWait--
      if (p.block && !f.prev.block) { if (f.parryWait <= 0) f.parryT = f.opts.parryWindow || 8; f.parryWait = 24 }
      for (const b of BUTTONS) {
        if (f.buf[b] > 0) f.buf[b]--
        if (p[b] && !f.prev[b]) {
          f.buf[b] = f.opts.buffer || 9
          if (b === 'punch' || b === 'kick') f.motion[b] = readMotion(d, this.tick)
        }
      }
      // Pressing Grab in the first instant of being thrown breaks the hold.
      if (f.techT > 0) { f.techT--; if (f.state === 'thrown' && f.buf.grab > 0) this.breakThrow(this.f[1 - f.i], f) }
    }
    this.phaseT++
    if (this.phase === 'intro') {
      if (this.phaseT === 40) this.emit('ready')
      if (this.phaseT >= 100) { this.phase = 'fight'; this.phaseT = 0; this.emit('go') }
      for (const f of this.f) f.prev = pads[f.i]
      return
    }
    if (this.freeze > 0) { // a super is winding up: the world holds still
      this.freeze--
      for (const f of this.f) f.prev = pads[f.i]
      return
    }
    if (this.hitstop > 0) {
      this.hitstop--
      for (const f of this.f) f.prev = pads[f.i]
      return
    }
    const fighting = this.phase === 'fight'
    for (const f of this.f) this.stepFighter(f, fighting ? pads[f.i] : IDLE_PAD, this.f[1 - f.i])
    this.pushApart()
    if (fighting) this.resolveHits()
    this.stepProjectiles(fighting)
    for (const f of this.f) { f.prev = pads[f.i]; if (f.flash > 0) f.flash--; if (f.inv > 0) f.inv-- }

    if (fighting) {
      if (this.training) {
        for (const f of this.f) if (f.neutral && this.f[1 - f.i].neutral) { f.hp = Math.min(f.maxHp, f.hp + 12) }
        this.f[0].meter = Math.min(METER_MAX, this.f[0].meter + 0.6)
        for (const f of this.f) f.hp = Math.max(1, f.hp)
      } else {
        this.clock--
        const [a, b] = this.f
        if (a.hp <= 0 || b.hp <= 0) this.endRound(a.hp <= 0 && b.hp <= 0 ? null : a.hp <= 0 ? 1 : 0, true)
        else if (this.clock <= 0) {
          const ra = a.hp / a.maxHp, rb = b.hp / b.maxHp
          this.endRound(Math.abs(ra - rb) < 0.001 ? null : ra > rb ? 0 : 1, false)
        }
      }
    } else if (this.phase === 'ko') {
      if (this.phaseT === 70 && this.winner !== null) {
        const w = this.f[this.winner]
        if (w.grounded) w.set('win')
        const l = this.f[1 - this.winner]
        if (l.hp > 0 && l.grounded) l.set('lose')
      }
      if (this.phaseT > 190) {
        if (this.f.some(f => f.wins >= this.need) || this.round >= this.need * 2 + 1) {
          this.phase = 'over'
          this.emit('over', { winner: this.f[0].wins === this.f[1].wins ? null : this.f[0].wins > this.f[1].wins ? 0 : 1 })
        } else this.nextRound()
      }
    }
  }

  endRound(winner, ko) {
    this.phase = 'ko'; this.phaseT = 0; this.winner = winner
    if (winner !== null) this.f[winner].wins++
    const perfect = winner !== null && this.f[winner].hp >= this.f[winner].maxHp
    this.emit(ko ? 'ko' : 'timeup', { winner, perfect })
    for (const f of this.f) if (f.hp <= 0 && f.state !== 'down' && f.state !== 'thrown') { f.set('airhit'); f.vy = Math.max(f.vy, 6.5); f.vx = -f.face * 3.5; f.y = Math.max(f.y, 0.02) }
  }

  /** Start an attack if the pad asks for one and the fighter is allowed to. */
  tryAttack(f, pad, foe, cancelFrom, motionOnly) {
    const fwd = pad.x * f.face > 0.45, back = pad.x * f.face < -0.45, down = pad.y > 0.5
    const air = !f.grounded
    const want = []
    if (f.buf.super > 0 && f.meter >= METER_MAX && !air) want.push(['super', f.def.super, 'super'])
    else if (f.buf.super > 0 && f.meter >= EX_COST && !air) { // half a bar: a powered-up special
      const k = down ? 'd' : fwd ? 'f' : back ? 'b' : 'n'
      want.push([k, exMove(f.def.specials[k]), 'super'])
    }
    if (f.buf.special > 0 && !air) {
      const k = down ? 'd' : fwd ? 'f' : back ? 'b' : 'n'
      want.push([k, f.def.specials[k], 'special'])
    }
    // A stick motion finished with Punch or Kick: the same special, done the hard way and a little stronger.
    if (!air) for (const b of ['punch', 'kick']) {
      const mo = f.buf[b] > 0 && f.motion[b]
      if (!mo) continue
      let k = mo[b]
      if (k === 'super') { if (f.meter >= METER_MAX) { want.unshift(['super', f.def.super, b]); continue } k = b === 'punch' ? 'n' : 'f' }
      want.push([k, cleanMove(f.def.specials[k]), b])
    }
    if (f.buf.grab > 0 && !air) want.push(['grab', NORMALS.grab, 'grab'])
    if (f.buf.kick > 0) {
      const k = air ? 'airKick' : down ? 'sweep' : fwd ? 'overhead' : back ? 'highKick' : 'kick'
      want.push([k, NORMALS[k], 'kick'])
    }
    if (f.buf.punch > 0) {
      let k = air ? 'airPunch' : down ? 'launcher' : 'punch1'
      if (cancelFrom === 'punch1' && !down) k = 'punch2'
      if (cancelFrom === 'punch2' && !down) k = 'punch3'
      want.push([k, NORMALS[k], 'punch'])
    }
    for (const [name, move, button] of want) {
      if (motionOnly && !move.clean && !(move.super && button !== 'super')) continue
      if (cancelFrom) {
        const cur = f.move
        if (move.lvl <= cur.lvl || move.grab && !move.super) continue
      }
      this.startMove(f, name, move, foe)
      f.buf[button] = 0
      return true
    }
    return false
  }

  /** True for a moment when the stick reached "up" by rolling round from below: a special-move motion that overshot, not a jump. */
  rolling(f) {
    const d = f.dirs, last = d[d.length - 1]
    if (!last || !LEVEL[last.c] || this.tick - last.t > 10) return false
    const low = last.c === 9 ? 3 : 1
    return d.some(e => e.c === low && last.t - e.t <= 16)
  }

  startMove(f, name, move, foe) {
    f.set('attack')
    f.move = move; f.moveName = name; f.hitCount = 0; f.connected = false; f.lastHit = -99; f.spawned = false
    if (move.lunge && !move.special) f.vx = f.face * move.lunge * 0.6
    else if (f.grounded) f.vx = 0
    f.motion.punch = f.motion.kick = null
    if (move.clean) this.emit('clean', { i: f.i, name: move.name })
    // The drummer: a special different from the last one, played soon after it, builds the beat. Repeating one drops it.
    if (f.def.rhythm && move.special && !move.super) {
      f.beat = f.lastSpecial && f.lastSpecial !== name && this.tick - f.lastSpecialT < 300 ? Math.min(3, f.beat + 1) : 0
      f.lastSpecial = name; f.lastSpecialT = this.tick
      if (f.beat) this.emit('beat', { i: f.i, n: f.beat })
    }
    if (move.inv) f.inv = move.inv
    if (move.ex) { f.meter -= EX_COST; this.emit('ex', { i: f.i, name: move.name }) }
    if (move.super) {
      f.meter = 0
      this.freeze = 48; this.freezer = f
      f.inv = move.st + 4
      this.emit('super', { i: f.i, name: move.name })
    } else this.emit('swing', { i: f.i, move })
    if (foe && f.grounded) f.face = foe.x > f.x ? 1 : -1
  }

  stepFighter(f, pad, foe) {
    f.t++
    if (f.frozen > 0) f.frozen--
    const toFoe = foe.x > f.x ? 1 : -1
    const def = f.def
    const fwd = pad.x * f.face > 0.45, back = pad.x * f.face < -0.45, down = pad.y > 0.5, up = pad.y < -0.5

    // Double tap a direction to dash.
    const dir = pad.x > 0.6 ? 1 : pad.x < -0.6 ? -1 : 0
    const was = f.prev.x > 0.6 ? 1 : f.prev.x < -0.6 ? -1 : 0
    let dash = 0
    f.tapAge++
    if (down) f.tapDir = 0 // a roll through down is a special-move motion, not a double tap
    else if (dir && dir !== was) {
      if (dir === f.tapDir && f.tapAge < 14) dash = dir
      f.tapDir = dir; f.tapAge = 0
    }

    switch (f.state) {
      case 'idle': case 'walk': case 'crouch': case 'block': {
        f.combo = 0; f.juggles = 0; f.splatted = false
        if (f.state !== 'block' && f.guard < GUARD_MAX) f.guard = Math.min(GUARD_MAX, f.guard + 0.3)
        f.face = toFoe
        if (this.tryAttack(f, pad, foe)) break
        const threatened = foe.state === 'attack' && Math.abs(foe.x - f.x) < 2.4 || this.projectiles.some(p => p.owner !== f.i && Math.abs(p.x - f.x) < 1.8)
        if (pad.block || (back && threatened && !up)) {
          if (f.state !== 'block') f.set('block')
          f.crouching = down
          f.vx *= 0.7
          break
        }
        if (up && !this.rolling(f)) { f.set('prejump'); f.jumpDir = fwd ? 1 : back ? -1 : 0; break }
        if (dash) { this.emit('dash', { i: f.i }); if (dash === f.face) { f.set('dash'); f.vx = f.face * def.walk * 3.1 } else { f.set('backdash'); f.vx = -f.face * def.walk * 2.9; f.inv = 8 } break }
        if (down) { if (f.state !== 'crouch') f.set('crouch'); f.vx *= 0.6; break }
        if (fwd || back) {
          if (f.state !== 'walk') f.set('walk')
          f.vx = f.face * (fwd ? def.walk : -def.walk * 0.82)
        } else { if (f.state !== 'idle') f.set('idle'); f.vx *= 0.6 }
        break
      }
      case 'prejump':
        f.vx *= 0.5
        if ((f.motion.punch && f.buf.punch > 0 || f.motion.kick && f.buf.kick > 0) && this.tryAttack(f, pad, foe, null, true)) break // the roll drifted upward: the special still comes out
        if (f.t >= 4) { f.set('air'); f.vy = def.jump; f.vx = f.face * f.jumpDir * (def.walk + 0.7); f.y = 0.01; f.airUsed = false; this.emit('jump', { i: f.i }) }
        break
      case 'air':
        if (!f.airUsed && this.tryAttack(f, pad, foe)) f.airUsed = true
        break
      case 'dash': case 'backdash':
        f.vx *= 0.9
        if (f.t > 6 && f.state === 'dash' && this.tryAttack(f, pad, foe)) break
        if (f.t >= (f.state === 'dash' ? 16 : 20)) f.set('idle')
        break
      case 'land':
        f.vx *= 0.6
        if (f.t >= 4) f.set('idle')
        break
      case 'attack': this.stepAttack(f, pad, foe); break
      case 'hit':
        f.vx *= 0.86
        if (--f.stun <= 0) { if (f.dazePending && f.hp > 0) this.daze(f); else f.set('idle') }
        break
      case 'blockstun':
        f.vx *= 0.84
        if (--f.stun <= 0) f.set('block')
        break
      case 'down':
        f.vx *= 0.8
        if (f.t >= (f.hp <= 0 ? 1e9 : f.quick ? 14 : 34)) { f.set('getup'); f.inv = 26 }
        break
      case 'getup':
        f.vx = 0
        if (f.t >= (f.quick ? 12 : 18)) { if (f.dazePending && f.hp > 0) this.daze(f); else { f.set('idle'); f.inv = 6 } }
        break
      case 'thrown': break // moved by the thrower
      case 'dizzy': // guard broken
        f.vx *= 0.85
        if (--f.stun <= 0) { f.set('idle'); f.guard = GUARD_MAX }
        break
      case 'splat': // stuck to the wall for a moment, open to one more hit
        f.vx = 0; f.vy = 0
        if (--f.stun <= 0) { f.set('airhit'); f.vx = -Math.sign(f.x) * 1.4; f.vy = 1.5; f.y = Math.max(f.y, 0.02) }
        return
      case 'win': case 'lose': f.vx *= 0.8; break
    }

    // Dizziness fades once the blows stop.
    if (f.dazeLock > 0) f.dazeLock--
    if (f.dazeT > 0) f.dazeT--; else if (f.daze > 0 && !f.dazePending) f.daze = Math.max(0, f.daze - 0.7)

    // physics
    if (f.state === 'thrown') return
    if (!f.grounded || f.vy > 0) {
      const floaty = f.state === 'attack' && f.move.kind === 'rise' && f.t < f.move.st + 4 ? 0.3 : 1
      f.vy -= G * DT * floaty
      f.y += f.vy * DT
      if (f.y <= 0) {
        f.y = 0; f.vy = 0
        if (f.state === 'airhit') {
          // Holding Block or up on landing rolls straight back to the feet.
          f.set('down'); f.vx *= 0.4
          f.quick = f.hp > 0 && this.phase === 'fight' && (pad.block || up)
          this.emit('thud', { x: f.x })
          if (f.quick) { f.vx = -f.face * 2.2; this.emit('quickrise', { i: f.i, x: f.x }) }
        }
        else if (f.state === 'air') { f.set('land'); this.emit('land', { x: f.x }) }
        else if (f.state === 'attack' && f.move.air) { f.set('land'); this.emit('land', { x: f.x }) }
        else if (f.state === 'attack' && f.move.kind === 'dive') { f.t = Math.max(f.t, f.move.st + f.move.ac); f.vx = 0; this.emit('thud', { x: f.x }) }
      }
    }
    f.x += f.vx * DT
    const limit = HALF - 0.35
    if (f.x < -limit) f.x = -limit
    if (f.x > limit) f.x = limit
  }

  stepAttack(f, pad, foe) {
    const m = f.move, t = f.t
    const active = t > m.st && t <= m.st + m.ac
    // Cancel into something stronger once the hit has connected, or chain punches.
    if (f.connected && t > m.st + 1 && !m.super && !m.air) {
      if (this.tryAttack(f, pad, foe, f.moveName)) return
    }
    if (m.lunge && m.special) f.vx = active ? f.face * m.lunge : f.vx * 0.7
    else if (f.grounded && m.kind !== 'rise') f.vx *= 0.82
    // Rushes stop at the opponent instead of sliding through.
    if (m.lunge && (f.connected || Math.abs(foe.x - f.x) < 0.6) && foe.state !== 'down') f.vx = 0

    switch (m.kind) {
      case 'rise':
        if (t === m.st) { f.vy = m.rise; f.y = 0.02; f.vx = f.face * 1.6 }
        break
      case 'dive':
        if (t === 2) { f.vy = 8.4; f.y = 0.02; f.vx = f.face * (m.forward ? 2.5 : 0.8) }
        if (t === m.st) { f.vy = -5; f.vx = f.face * (m.forward || 5) }
        break
      case 'tele':
        if (t === 4) { this.emit('vanish', { i: f.i, x: f.x }); f.inv = m.st }
        if (t === m.st - 2) {
          const side = foe.x > f.x ? 1 : -1
          f.x = Math.max(-HALF + 0.35, Math.min(HALF - 0.35, foe.x + side * 0.95))
          if (Math.abs(f.x - foe.x) < 0.5) f.x = foe.x - side * 0.95
          f.face = foe.x > f.x ? 1 : -1
          this.emit('vanish', { i: f.i, x: f.x })
        }
        break
      case 'proj': case 'wave':
        if (t === m.st && !f.spawned) {
          f.spawned = true
          const p = m.proj
          if (this.projectiles.filter(q => q.owner === f.i).length < 2) {
            this.projectiles.push({ owner: f.i, move: m, x: f.x + f.face * 0.8, y: p.y, vx: f.face * p.speed, vy: p.vy || 0, g: p.gravity || 0, r: p.r, life: p.life, hits: p.hits || 1, wait: 0, wave: m.kind === 'wave', element: f.def.element })
            this.emit('shoot', { i: f.i })
          }
        }
        break
      case 'beam':
        if (t === m.st) this.emit('beam', { i: f.i, frames: m.ac })
        break
      case 'burst':
        if (t === m.st) this.emit('burst', { i: f.i, x: f.x, move: m })
        break
      case 'flurry':
        if (m.blink && active && (t - m.st) % m.every === 1) {
          const side = ((t - m.st) / m.every) % 2 < 1 ? -1 : 1
          this.emit('vanish', { i: f.i, x: f.x })
          f.x = Math.max(-HALF + 0.35, Math.min(HALF - 0.35, foe.x + side * 0.85))
          f.face = foe.x > f.x ? 1 : -1
        }
        break
    }
    if (t >= m.st + m.ac + m.rc && f.grounded) f.set('idle')
    else if (t >= m.st + m.ac + m.rc && !m.air && m.kind !== 'dive') { f.set('air'); f.airUsed = true }
  }

  resolveHits() {
    const found = []
    for (const f of this.f) {
      const m = f.move
      if (f.state !== 'attack' || !m.box || m.kind === 'proj' || m.kind === 'wave') continue
      if (!(f.t > m.st && f.t <= m.st + m.ac)) continue
      if (m.kind === 'counter') continue
      if (f.hitCount >= (m.hits || 1) || f.t - f.lastHit < (m.every || 99)) continue
      const foe = this.f[1 - f.i]
      const hurt = foe.hurtbox()
      if (!hurt || foe.inv > 0) continue
      const reach = (f.def.reach && !m.special ? f.def.reach : 0)
      const b = m.box
      const box = placeBox([b[0] * f.def.scale, b[1] * f.def.scale + reach, b[2], b[3] * f.def.scale], f.x, f.y, f.face)
      if (!overlaps(box, hurt)) continue
      if (m.grab && (!foe.grounded || ['hit', 'blockstun', 'prejump', 'airhit'].includes(foe.state))) continue
      found.push([f, foe, m, contactPoint(box, hurt)])
    }
    for (const [f, foe, m, at] of found) {
      if (m.grab && (f.state !== 'attack' || foe.state === 'thrown')) continue // both reached at once
      f.lastHit = f.t
      f.hitCount++
      this.contact(f, foe, m, at, { last: f.hitCount >= (m.hits || 1) })
    }
  }

  contact(f, foe, m, at, { last = true, projectile = false } = {}) {
    // A counter stance turns the hit around.
    const fm = foe.move
    if (!m.grab && !m.super && foe.state === 'attack' && fm.kind === 'counter' && foe.t > fm.st && foe.t <= fm.st + fm.ac) {
      this.emit('counter', { i: foe.i, x: foe.x, y: 1.3 })
      if (!projectile) {
        foe.x = Math.max(-HALF + 0.35, Math.min(HALF - 0.35, f.x - f.face * 0.85))
        foe.face = f.x > foe.x ? 1 : -1
      }
      foe.move = { ...fm, kind: 'strike', st: 4, ac: 6, rc: 18, anim: ['counter', fm.anim[1]] }
      foe.t = 0; foe.hitCount = 0; foe.lastHit = -99; foe.inv = 20
      return
    }
    // Parry: the hit is turned away and the attacker is left open.
    if (!m.grab && !m.super && foe.parryT > 0 && foe.grounded && ['idle', 'walk', 'crouch', 'block', 'blockstun'].includes(foe.state) && (f.x - foe.x) * foe.face > -0.2) {
      foe.parryT = 0; foe.parryWait = 0; foe.parries++
      foe.meter = Math.min(METER_MAX, foe.meter + 14)
      foe.guard = Math.min(GUARD_MAX, foe.guard + 20)
      foe.set('idle'); foe.inv = 8
      this.hitstop = 12
      this.emit('parry', { i: foe.i, x: at.x, y: at.y })
      if (!projectile) { f.set('hit'); f.stun = 26; f.hitKind = 'hitHigh'; f.vx = -f.face * 2.4 }
      return
    }
    const armored = foe.state === 'attack' && fm.armor && foe.t <= fm.st + fm.ac && !m.grab && !m.super
    const guarding = (foe.state === 'block' || foe.state === 'blockstun' || (foe.opts.autoGuard && foe.neutral)) && foe.grounded
    const blocked = !m.grab && guarding && guardStops(m.h, foe.crouching, foe.opts.easyGuard) && (f.x - foe.x) * foe.face > -0.2
    const comboing = foe.state === 'hit' || foe.state === 'airhit'
    foe.combo = comboing ? foe.combo + 1 : 1
    if (!comboing) foe.comboDmg = 0
    const finisher = last && m.finisher ? m.finisher : 1
    // Catching someone in the middle of their own attack hurts more.
    const counterHit = !blocked && !armored && !m.grab && foe.state === 'attack' && fm.kind !== 'throwing' && foe.t <= fm.st + fm.ac
    const dmg = applyDamage(f, foe, { dmg: m.dmg * finisher * (counterHit ? 1.2 : 1), chip: m.chip }, { blocked, hits: m.super ? 1 : foe.combo, dealt: (f.opts.dealt || 1) * (f.def.power || 1) * (m.special && f.beat ? 1 + 0.1 * f.beat : 1), taken: foe.opts.taken, noMeter: m.super })
    f.connected = true
    foe.comboDmg += blocked ? 0 : dmg
    if (!blocked && !this.firstHit && !this.training) { this.firstHit = true; f.meter = Math.min(METER_MAX, f.meter + 8); this.emit('first', { i: f.i }) }
    if (counterHit) this.emit('counterhit', { i: f.i, x: at.x, y: at.y })
    if (!blocked && !m.super && !m.grab && foe.dazeLock <= 0 && foe.state !== 'dizzy') {
      foe.daze = Math.min(DAZE_MAX, foe.daze + dmg * 0.22 * (foe.opts.dazeTaken ?? 1)); foe.dazeT = 100
      if (foe.daze >= DAZE_MAX) foe.dazePending = true
    }
    const dirX = projectile ? Math.sign(at.vx || f.face) : (m.kind === 'burst' ? Math.sign(foe.x - f.x) || f.face : f.face)
    this.emit('hit', { x: at.x, y: at.y, blocked, big: !!m.big || m.dmg > 75, dmg, element: m.special ? f.def.element : null, from: f.i, to: foe.i, combo: foe.combo, total: foe.comboDmg, move: m, face: dirX })
    this.hitstop = blocked ? 5 : m.super ? (last ? 16 : 3) : m.big ? 10 : 7

    if (blocked) {
      foe.combo = 0
      foe.set('blockstun'); foe.stun = m.bs
      foe.vx = dirX * (m.push + 0.8)
      this.pushBack(f, foe, dirX, m.push, projectile)
      foe.guard -= (m.dmg * (m.special ? 0.3 : 0.2)) * (foe.opts.easyGuard ? 0.5 : 1)
      if (foe.guard <= 0) {
        foe.guard = 0
        foe.set('dizzy'); foe.stun = 80; foe.vx = dirX * 1.5
        this.hitstop = 14
        this.emit('guardbreak', { i: foe.i, x: foe.x })
      }
      return
    }
    foe.flash = 5
    if (armored && foe.hp > 0) return
    foe.face = -dirX || foe.face
    if (foe.state === 'dizzy') foe.guard = GUARD_MAX
    if (m.freeze) { foe.frozen = m.super ? 80 : 30 }
    if (m.grab) { this.startThrow(f, foe, m, dmg); return }
    const air = !foe.grounded
    // A heavy blow near the wall pins the victim to it.
    const heavy = m.knockdown || (m.big && m.push >= 4) || m.wall
    if (heavy && !foe.splatted && foe.hp > 0 && !m.super && foe.x * dirX > HALF - 1.25) {
      foe.splatted = true
      foe.set('splat'); foe.stun = 30; foe.vx = foe.vy = 0
      foe.x = dirX * (HALF - 0.38); foe.y = 0.55
      this.hitstop = 12
      this.emit('splat', { x: foe.x, side: dirX })
      return
    }
    if (m.launch || air || m.knockdown || foe.hp <= 0 || (m.pop && foe.combo > 1)) {
      foe.juggles++
      foe.set('airhit')
      foe.vy = m.launch || (m.knockdown ? 4.6 : m.pop || 5.2)
      if (m.hits > 1 && !last) foe.vy = Math.max(3.6, foe.vy * 0.5)
      if (air && !m.launch) foe.vy = Math.max(3.2, 6 - foe.juggles * 0.6)
      foe.vx = dirX * (m.knockdown ? 2.6 : m.launch ? 0.9 : 1.8)
      if (last && m.super) { foe.vy = 9; foe.vx = dirX * 5 }
      foe.y = Math.max(foe.y, 0.02)
      if (foe.juggles > 6) foe.inv = 120 // no endless juggles
    } else {
      foe.set('hit'); foe.stun = m.hs + (counterHit ? 6 : 0)
      foe.hitKind = at.y > 1.35 ? 'hitHigh' : at.y < 0.6 ? 'hitLow' : 'hitMid'
      foe.vx = dirX * (m.hits > 1 && !last ? 0.8 : m.push)
      if (m.pull && Math.abs(foe.x - f.x) > 1) foe.vx = -dirX * Math.min(m.pull, (Math.abs(foe.x - f.x) - 0.95) * 8.4) // the undertow drags them in, to arm's length
      else this.pushBack(f, foe, dirX, m.push, projectile)
    }
  }

  /** Against a wall the attacker is pushed back instead. */
  pushBack(f, foe, dirX, push, projectile) {
    if (!projectile && Math.abs(foe.x) > HALF - 0.55) f.vx = -dirX * push * 0.9
  }

  /** Too many blows in a row: the fighter reels, wide open, for a moment. */
  daze(f) {
    f.dazePending = false; f.daze = 0; f.dazeLock = 420
    f.set('dizzy'); f.stun = 72
    this.emit('dazed', { i: f.i, x: f.x })
  }

  /** The victim pressed Grab in time: both are shoved apart and no damage is done. */
  breakThrow(f, v) {
    f.grabbed = null
    v.hp = Math.min(v.maxHp, v.hp + v.techDmg); v.techT = 0; v.techDmg = 0
    v.buf.grab = 0; v.combo = 0; v.comboDmg = 0
    const side = v.x >= f.x ? 1 : -1
    for (const [who, dir] of [[f, -side], [v, side]]) { who.set('hit'); who.stun = 14; who.hitKind = 'hitMid'; who.vx = dir * 4.2; who.y = 0; who.vy = 0; who.inv = 0; who.face = -dir }
    this.hitstop = 8
    this.emit('tech', { i: v.i, x: (f.x + v.x) / 2 })
  }

  startThrow(f, foe, m, dmg = 0) {
    if (!m.special && foe.hp > 0) {
      foe.techDmg = dmg
      if (foe.buf.grab > 0) { this.breakThrow(f, foe); return }
      foe.techT = 8
    }
    f.move = { ...m, kind: 'throwing', st: 0, ac: 0, rc: m.super ? 70 : 42, anim: ['grab', 'heave'], grab: false }
    f.t = 0; f.inv = 50
    foe.set('thrown'); foe.inv = 60
    foe.y = 0; foe.vx = foe.vy = 0
    f.grabbed = foe
    this.emit('throw', { i: f.i })
  }

  pushApart() {
    const [a, b] = this.f
    // Carry a thrown fighter over the thrower's head, then slam.
    for (const f of this.f) {
      const v = f.grabbed
      if (!v) continue
      if (f.state !== 'attack' || v.state !== 'thrown') { // interrupted: let the victim go
        f.grabbed = null
        if (v.state === 'thrown') { v.set('airhit'); v.vy = 2; v.y = Math.max(v.y, 0.02); v.inv = 30 }
        continue
      }
      const dur = f.move.rc, k = Math.min(1, f.t / (dur * 0.72))
      v.x = Math.max(-HALF + 0.35, Math.min(HALF - 0.35, f.x + f.face * (0.7 - 1.7 * k * k)))
      v.y = Math.sin(k * Math.PI) * 1.25
      v.face = -f.face
      if (k >= 1) {
        f.grabbed = null
        v.set('down'); v.quick = false; v.y = 0; v.vx = -f.face * 1.5
        this.emit('slam', { x: v.x, element: f.def.element, big: !!f.move.super })
        this.hitstop = f.move.super ? 14 : 8
      }
    }
    if (a.state === 'thrown' || b.state === 'thrown') return
    if (a.state === 'down' || b.state === 'down') return
    const gap = b.x - a.x, min = 0.56 * (a.def.scale + b.def.scale) / 2
    const vertical = Math.abs(a.y - b.y)
    const dashThrough = f => f.state === 'attack' && f.move.kind === 'tele'
    if (Math.abs(gap) < min && vertical < 1.2 && !dashThrough(a) && !dashThrough(b)) {
      const s = gap === 0 ? 1 : Math.sign(gap), push = (min - Math.abs(gap)) / 2
      a.x -= s * push; b.x += s * push
      for (const f of this.f) {
        const o = this.f[1 - f.i]
        const over = Math.abs(f.x) - (HALF - 0.35)
        if (over > 0) { const d = Math.sign(f.x) * over; f.x -= d; o.x -= d }
      }
    }
    const far = Math.abs(b.x - a.x)
    if (far > APART) {
      const s = Math.sign(b.x - a.x), extra = (far - APART) / 2
      a.x += s * extra; b.x -= s * extra
    }
  }

  stepProjectiles(live) {
    const list = this.projectiles
    for (const p of list) {
      p.life--
      p.x += p.vx * DT
      p.vy -= p.g * DT
      p.y += p.vy * DT
      if (p.wait > 0) p.wait--
      if (Math.abs(p.x) > HALF + 0.5 || (p.g && p.y < 0.05)) { p.life = 0; if (p.g) this.emit('splash', { x: p.x, y: 0.1, element: p.element }) }
      if (!live || p.life <= 0 || p.wait > 0) continue
      const box = { x0: p.x - p.r, x1: p.x + p.r, y0: p.y - p.r, y1: p.y + p.r }
      for (const q of list) {
        if (q === p || q.owner === p.owner || q.life <= 0) continue
        if (Math.abs(q.x - p.x) < p.r + q.r && Math.abs(q.y - p.y) < p.r + q.r) { p.life = q.life = 0; this.emit('splash', { x: p.x, y: p.y, element: p.element }) }
      }
      const foe = this.f[1 - p.owner], owner = this.f[p.owner]
      if (p.life <= 0) continue
      const fm = foe.move
      if (foe.state === 'attack' && fm.reflect && foe.t > fm.st && foe.t <= fm.st + fm.ac && Math.abs(foe.x - p.x) < 1.4) {
        p.owner = foe.i; p.vx = -p.vx * 1.15; p.life = 90; p.wait = 8; this.emit('counter', { i: foe.i, x: p.x, y: p.y })
        continue
      }
      const hurt = foe.hurtbox()
      if (!hurt || foe.inv > 0 || !overlaps(box, hurt)) continue
      p.hits--
      if (p.hits <= 0) p.life = 0; else p.wait = p.move.every || 8
      this.contact(owner, foe, p.move, { ...contactPoint(box, hurt), vx: p.vx }, { last: p.hits <= 0, projectile: true })
    }
    this.projectiles = list.filter(p => p.life > 0)
  }
}
