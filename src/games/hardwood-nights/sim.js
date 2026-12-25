// The game of basketball: rules, ball flight and player movement. No drawing and no sound here; those read `events`.
import { step as think } from './ai.js'

export const COURT = { hx: 14, hz: 7.5, rimX: 12.42, rimY: 3.05, rimR: 0.23, three: 6.75, corner: 6.6, key: 2.45, ft: 8.2 }
export const G = 9.8
export const SHOT_CLOCK = 24
const clamp = (v, a, b) => v < a ? a : v > b ? b : v
// Let go of Shoot sooner than this and it's a pump fake rather than a shot.
const FAKE = 0.2
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
/** +1 or -1: which end a team scores at. The home side (0) always attacks to the right. */
export const dirOf = team => team === 0 ? 1 : -1
export const rimOf = team => ({ x: COURT.rimX * dirOf(team), z: 0 })
export const rimDist = (p, team) => Math.hypot(p.x - COURT.rimX * dirOf(team), p.z)
export function isThree(p, team) {
  const dz = Math.abs(p.z)
  if (dz >= COURT.corner && Math.abs(p.x) > COURT.hx - 3 && Math.sign(p.x) === dirOf(team)) return true
  return rimDist(p, team) > COURT.three
}

// Everything difficulty changes, as Fun, Hard and Brutal. The shell can blend between the rows.
export const TUNING = [
  { cpuShot: 0.76, youShot: 1.22, green: 0.085, react: 0.6, cpuSpeed: 0.91, cpuSteal: 0.35, cpuBlock: 0.45, youSteal: 1.5, cpuTiming: 0.16 },
  { cpuShot: 0.97, youShot: 1.03, green: 0.055, react: 0.32, cpuSpeed: 0.99, cpuSteal: 1, cpuBlock: 1, youSteal: 1.05, cpuTiming: 0.1 },
  { cpuShot: 1.12, youShot: 0.95, green: 0.035, react: 0.14, cpuSpeed: 1.04, cpuSteal: 1.7, cpuBlock: 1.45, youSteal: 0.85, cpuTiming: 0.05 },
]

/** For a plain number: 0 is Fun, 1 is Brutal. */
export function tuning(t) {
  const [a, b] = t < 0.5 ? [TUNING[0], TUNING[1]] : [TUNING[1], TUNING[2]], k = t < 0.5 ? t * 2 : t * 2 - 1
  return Object.fromEntries(Object.keys(a).map(key => [key, a[key] + (b[key] - a[key]) * k]))
}

export const IDLE = { x: 0, z: 0, turbo: false, shootDown: false, shootPressed: false, pass: false, passDown: false, move: false }

const makePlayer = (def, team) => ({
  def, team, x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0, face: dirOf(team) > 0 ? 0 : Math.PI,
  act: null, t: 0, dur: 0, cool: 0, hand: 1, style: '', stamina: 1, fouls: 0, out: false, ai: {},
  streak: 0, stats: { pts: 0, reb: 0, ast: 0, stl: 0, blk: 0, tov: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0, dnk: 0, sec: 0 },
})

// Three makes in a row and a shooter is hot: a wider green window and a little more on every shot, until a miss.
export const HOT_AT = 3
/** How a release reads back to the shooter. */
export const timingWord = (off, early) => off < 0.06 ? `Slightly ${early ? 'early' : 'late'}` : off < 0.16 ? (early ? 'Early' : 'Late') : `Very ${early ? 'early' : 'late'}`
export const coverWord = c => c < 0.12 ? 'Wide open' : c < 0.38 ? 'Open' : c < 0.72 ? 'Contested' : 'Smothered'

export class Sim {
  /** teams: [{ id, name, roster }], home first. human: the team a person controls, or null. */
  constructor({ teams, quarterSec = 120, difficulty = 0, tune = null, human = 0, random = Math.random, autoSub = true }) {
    Object.assign(this, { teams, quarterSec, human, random, autoSub })
    this.tune = tune || tuning(difficulty)
    this.all = teams.map((t, i) => t.roster.map(def => makePlayer(def, i)))
    this.court = this.all.map(list => list.slice(0, 5))
    this.score = [0, 0]
    this.byQuarter = [[0], [0]]
    this.teamFouls = [0, 0]
    this.events = []
    this.quarter = 1
    this.clock = quarterSec
    this.shotClock = SHOT_CLOCK
    this.time = 0
    this.ball = { x: 0, y: 1.2, z: 0, vx: 0, vy: 0, vz: 0, state: 'dead', holder: null, from: null }
    this.controlled = null
    this.meter = null      // the shot timing bar of whoever a person is shooting with
    this.passHeld = 0
    this.run = [0, 0]
    this.wantSubs = []
    this.pick = null       // a screen being set for the ball handler: see ai.js
    this.pickAt = 0
    this.tipoff()
  }

  emit(type, data) { this.events.push({ type, ...data }) }
  get overtime() { return this.quarter > 4 }
  other(team) { return 1 - team }
  onCourt() { return this.court[0].concat(this.court[1]) }

  // ---- stoppages
  setSpot(p, x, z) { Object.assign(p, { x, z, y: 0, vx: 0, vz: 0, vy: 0, act: null, t: 0, handsUp: false, run: null, screen: false }) }

  tipoff() {
    const spots = [[-0.7, 0.0], [-3, -3], [-3, 3], [-1.6, -1.6], [-6, 0]]
    const order = [4, 0, 1, 2, 3]
    for (let team = 0; team < 2; team++) order.forEach((slot, i) => {
      const p = this.court[team][slot], d = dirOf(team)
      this.setSpot(p, spots[i][0] * d, spots[i][1])
    })
    Object.assign(this.ball, { x: 0, y: 1.6, z: 0, vx: 0, vy: 0, vz: 0, state: 'dead', holder: null })
    this.phase = 'tip'; this.wait = 1.6
    if (this.human != null) this.control(this.court[this.human][4])
  }

  /** Hands the ball to `team` after a basket, a whistle or a violation. `at` is where play restarts. */
  inbound(team, at, { wait = 1.1, fresh = true } = {}) {
    this.phase = 'dead'; this.wait = wait
    this.meter = null
    this.possession = team
    if (fresh) this.shotClock = SHOT_CLOCK
    else this.shotClock = Math.max(this.shotClock, 14)
    const pg = this.court[team].reduce((a, b) => b.def.hnd > a.def.hnd ? b : a)
    this.spot = { p: pg, x: clamp(at.x, -13.3, 13.3), z: clamp(at.z, -6.9, 6.9) }
    this.ball.state = 'dead'; this.ball.holder = null
    for (const p of this.onCourt()) { if (p.act !== 'celebrate') p.act = null }
    this.makeSubs()
  }

  give(p, how) {
    const b = this.ball, was = this.possession
    Object.assign(b, { state: 'held', holder: p, vx: 0, vy: 0, vz: 0 })
    this.possession = p.team
    // On a change of possession the computer runs your player back until you take the stick again.
    if (was !== p.team) { this.shotClock = SHOT_CLOCK; this.assistBy = null; this.hands = 0; for (const q of this.onCourt()) q.ai = {} }
    p.ai.held = 0
    p.gotAt = this.time
    p.ai.think = 0.25 + this.random() * 0.3
    if (p.team === this.human) this.control(p)
    else if (this.human != null && (was === this.human || how === 'rebound')) this.control(this.nearest(this.human, p))
    if (how) this.emit('grab', { p, how })
  }

  control(p) { if (this.controlled !== p) { this.controlled = p; this.hands = 0; this.emit('control', { p }) } }
  nearest(team, at, skip) {
    let best = null, d = 1e9
    for (const p of this.court[team]) { const k = dist(p, at); if (k < d && p !== skip) { d = k; best = p } }
    return best
  }

  turnover(p, type) {
    const team = p ? p.team : this.possession
    if (p) p.stats.tov++
    this.emit(type, { p })
    this.inbound(this.other(team), { x: this.ball.x, z: this.ball.z > 0 ? 6.9 : -6.9 })
  }

  // ---- substitutions
  /** Swaps bench player `inP` for `outP` at the next dead ball (straight away if play is stopped). */
  requestSub(outP, inP) {
    this.wantSubs = this.wantSubs.filter(s => s[0] !== outP && s[1] !== inP)
    this.wantSubs.push([outP, inP])
    if (this.phase !== 'live') this.makeSubs()
  }
  swap(outP, inP) {
    const five = this.court[outP.team], i = five.indexOf(outP)
    if (i < 0 || five.includes(inP) || inP.out) return false
    five[i] = inP
    this.setSpot(inP, outP.x, outP.z)
    inP.ai = {}
    if (this.controlled === outP) this.control(inP)
    if (this.ball.holder === outP) this.ball.holder = inP
    if (this.spot && this.spot.p === outP) this.spot.p = inP
    this.emit('sub', { inP, outP })
    return true
  }
  makeSubs() {
    for (const [o, i] of this.wantSubs) this.swap(o, i)
    this.wantSubs = []
    for (let team = 0; team < 2; team++) {
      const auto = team !== this.human || this.autoSub
      for (const p of [...this.court[team]]) {
        const must = p.out
        const tired = auto && p.stamina < 0.45
        // Fresh legs off the bench, or the starter back once rested.
        const bench = this.all[team].filter(q => !this.court[team].includes(q) && !q.out)
        if (!bench.length) continue
        const rank = q => (q.def.pos === p.def.pos ? 2 : 0) + q.stamina + (q.def.slot < 5 ? 0.5 : 0) - Math.abs(q.def.height - p.def.height)
        const next = bench.sort((a, b) => rank(b) - rank(a))[0]
        const back = auto && p.def.slot >= 5 && next.def.slot < 5 && next.def.pos === p.def.pos && next.stamina > 0.85
        if (must || back || (tired && next.stamina > p.stamina + 0.3)) this.swap(p, next)
      }
    }
  }

  // ---- keeping a game to finish later
  snapshot() {
    return {
      quarter: this.quarter, clock: Math.round(this.clock * 10) / 10, score: [...this.score], byQuarter: this.byQuarter.map(q => [...q]),
      fouls: [...this.teamFouls], possession: this.possession || 0, rest: this.phase === 'break',
      five: this.court.map((five, t) => five.map(p => this.all[t].indexOf(p))),
      players: this.all.map(list => list.map(p => ({ ...p.stats, sec: Math.round(p.stats.sec), stamina: Math.round(p.stamina * 100) / 100, pf: p.fouls }))),
    }
  }

  restore(s) {
    Object.assign(this, { quarter: s.quarter, clock: s.clock, score: [...s.score], byQuarter: s.byQuarter.map(q => [...q]), teamFouls: [...s.fouls], possession: s.possession })
    this.all.forEach((list, t) => list.forEach((p, i) => {
      const from = s.players[t][i]
      for (const k in p.stats) p.stats[k] = +from[k] || 0
      p.stamina = +from.stamina; p.fouls = +from.pf || 0; p.out = p.fouls >= 6
    }))
    this.court = s.five.map((five, t) => five.map(i => this.all[t][i]))
    this.court.forEach((five, t) => five.forEach((p, i) => this.setSpot(p, -dirOf(t) * (1.5 + i * 1.6), (i - 2) * 2.4)))
    if (this.human != null) this.controlled = this.court[this.human][0]
    if (s.rest || this.clock <= 0) { this.phase = 'break'; return }
    this.inbound(s.possession, { x: -dirOf(s.possession) * 1.5, z: -6.9 }, { wait: 1.4 })
  }

  // ---- the frame
  step(dt, input = IDLE) {
    if (this.phase === 'over' || this.phase === 'break') return
    this.time += dt
    if (this.phase === 'tip') return this.stepTip(dt)
    if (this.phase === 'dead') return this.stepDead(dt)
    if (this.phase === 'ft') return this.stepFreeThrow(dt, input)
    this.clock = Math.max(0, this.clock - dt)
    const b = this.ball
    if (b.state === 'held') {
      this.shotClock -= dt
      if (this.shotClock <= 0 && !['shoot', 'layup', 'dunk'].includes(b.holder.act)) return this.turnover(b.holder, 'clock')
    }
    this.stepHuman(dt, input)
    think(this, dt)
    for (const p of this.onCourt()) this.stepPlayer(p, dt)
    this.separate()
    this.stepBall(dt)
    for (const list of this.court) for (const p of list) p.stats.sec += dt
    if (this.phase === 'live' && this.clock <= 0 && !this.shotInAir()) this.endQuarter()
  }

  shotInAir() {
    const h = this.ball.holder
    return this.ball.state === 'shot' || (this.ball.state === 'held' && ['shoot', 'layup', 'dunk'].includes(h.act) && !h.released)
  }

  stepTip(dt) {
    this.wait -= dt
    const b = this.ball
    if (this.wait < 0.7 && this.wait + dt >= 0.7) {
      this.emit('whistle')
      b.vy = 5.2
      for (const list of this.court) this.jump(list[4], 'block', 0.7, 3.2)
    }
    if (this.wait < 0.7) { b.y += b.vy * dt; b.vy -= G * dt }
    for (const p of this.onCourt()) this.stepPlayer(p, dt)
    if (this.wait > 0) return
    const [a, c] = [this.court[0][4], this.court[1][4]]
    const edge = a.def.reb + a.def.height * 100 - c.def.reb - c.def.height * 100
    const team = this.random() < clamp(0.5 + edge / 120 + (this.human === 0 ? 0.12 : 0), 0.15, 0.85) ? 0 : 1
    this.phase = 'live'
    this.passTo(this.court[team][4], this.court[team][0], true)
    this.possession = team
  }

  stepDead(dt) {
    this.wait -= dt
    const { p, x, z } = this.spot, b = this.ball
    think(this, dt)
    for (const q of this.onCourt()) this.stepPlayer(q, dt)
    this.separate()
    const k = Math.min(1, dt * 5)
    b.x += (p.x + 0.25 - b.x) * k; b.y += (1.05 - b.y) * k; b.z += (p.z - b.z) * k
    if (this.wait > 0) return
    if (this.clock <= 0) return this.endQuarter()
    this.setSpot(p, x, z)
    // Nobody starts a possession on top of the ball handler.
    for (const q of this.court[this.other(p.team)]) if (dist(q, p) < 1.6) { q.x = clamp(p.x + dirOf(p.team) * 2, -13.5, 13.5) }
    this.phase = 'live'
    this.give(p)
  }

  endQuarter() {
    this.meter = null
    const tied = this.score[0] === this.score[1]
    this.emit('horn', { quarter: this.quarter })
    this.ball.state = 'dead'; this.ball.holder = null
    for (const p of this.onCourt()) { p.act = null; p.y = p.vy = p.vx = p.vz = 0 }
    if (this.quarter >= 4 && !tied) { this.phase = 'over'; this.emit('final'); return }
    this.phase = 'break'
  }

  nextQuarter() {
    if (this.phase !== 'break') return
    const rest = this.quarter === 2 ? 0.5 : 0.3
    for (const list of this.all) for (const p of list) p.stamina = Math.min(1, p.stamina + rest + (this.court[p.team].includes(p) ? 0 : 0.3))
    this.quarter++
    this.clock = this.quarter > 4 ? Math.round(this.quarterSec / 2) : this.quarterSec
    this.teamFouls = [0, 0]
    this.byQuarter[0].push(0); this.byQuarter[1].push(0)
    this.makeSubs()
    if (this.quarter > 4) return this.tipoff()
    const team = this.quarter % 2
    const d = dirOf(team)
    this.court[0].concat(this.court[1]).forEach((p, i) => this.setSpot(p, -dirOf(p.team) * (1.5 + (i % 5) * 1.6), ((i % 5) - 2) * 2.4))
    this.inbound(team, { x: -d * 1.5, z: -6.9 }, { wait: 1 })
  }

  // ---- the person's player
  stepHuman(dt, input) {
    if (this.human == null) return
    const p = this.controlled, b = this.ball
    if (!p || !this.court[this.human].includes(p)) return this.control(this.nearest(this.human, b))
    const has = b.holder === p && b.state === 'held'
    // Letting go of the stick stops your player. Once you have steered them they are yours until you switch or the ball moves on.
    if (Math.hypot(input.x, input.z) > 0.2) this.hands = 1
    if (has || this.hands > 0) p.want = { x: input.x, z: input.z, turbo: input.turbo }
    if (p.act === 'shoot' && has && !p.released) {
      // A quick tap is a pump fake; holding and letting go shoots.
      if (!input.shootDown) p.t < FAKE ? this.fake(p) : this.release(p)
      return
    }
    // On defence, holding the button keeps a hand up in the shooter's face.
    p.handsUp = !has && input.shootDown
    if (input.shootPressed) {
      if (has) this.shootStart(p, input.turbo)
      else if (!p.act && p.y === 0) this.block(p)
    }
    if (input.pass) {
      if (has && (!p.act || p.act === 'fake')) this.passTo(p, this.passTarget(p, input))
      else if (b.holder && b.holder.team === this.human && b.holder !== p) this.control(b.holder)
      else if (!has) this.switchPlayer(input)
    }
    // Keep Pass held to turn it into a lob, which a dunker near the rim finishes in the air.
    this.passHeld = input.passDown ? this.passHeld + dt : 0
    if (this.passHeld > 0.16 && b.state === 'pass' && !b.tip && b.age < 0.3 && b.kind !== 'lob' && b.last.team === this.human) this.lob()
    if (input.move) {
      if (has) p.act === 'layup' ? this.euroStep(p, input) : this.dribbleMove(p, input.x, input.z, input.turbo)
      else this.steal(p)
    }
  }

  /** Who Switch would hand you next: the best placed team-mate to the ball, or the one the stick points at. */
  switchTarget(input = IDLE) {
    const b = this.ball, cur = this.controlled
    if (!cur) return null
    const aim = Math.hypot(input.x, input.z) > 0.4
    let best = null, score = 1e9
    for (const q of this.court[this.human]) {
      if (q === cur) continue
      // Being between the ball and your basket counts for more than just being close.
      const rim = rimOf(this.other(this.human))
      let s = dist(q, b) + Math.hypot(q.x - rim.x, q.z - rim.z) * 0.15
      if (aim) { const dx = q.x - cur.x, dz = q.z - cur.z, l = Math.hypot(dx, dz) || 1; s -= 7 * (dx * input.x + dz * input.z) / l }
      if (s < score) { score = s; best = q }
    }
    return best
  }

  switchPlayer(input) {
    const q = this.switchTarget(input)
    if (q) { this.control(q); this.choseAt = this.time; this.emit('switch', { p: q }) }
  }

  passTarget(p, input) {
    const aim = Math.hypot(input.x, input.z) > 0.3
    let best = null, score = -1e9
    for (const q of this.court[p.team]) {
      if (q === p) continue
      const dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz) || 1
      const open = Math.min(3, dist(q, this.nearest(this.other(p.team), q)))
      const s = aim ? 8 * (dx * input.x + dz * input.z) / (l * Math.hypot(input.x, input.z)) - l * 0.12 + open * 0.3 : open * 2 - rimDist(q, p.team) * 0.25 - l * 0.1
      if (s > score) { score = s; best = q }
    }
    return best
  }

  // ---- what a player can do
  begin(p, act, dur) { p.act = act; p.t = 0; p.dur = dur; p.released = false }
  jumpPower(p) { return 3.1 + p.def.dnk / 100 * 0.6 }
  jump(p, act, dur, power) { this.begin(p, act, dur); p.vy = power }

  shootStart(p, turbo) {
    if (p.act && p.act !== 'fake' && p.act !== 'move') return
    const d = rimDist(p, p.team), rim = rimOf(p.team), dir = dirOf(p.team)
    const speed = Math.hypot(p.vx, p.vz)
    const heading = speed > 0.1 ? ((rim.x - p.x) * p.vx + (rim.z - p.z) * p.vz) / (speed * (d || 1)) : 0
    const toward = speed > 1.2 && heading > 0.45
    p.face = Math.atan2(rim.z - p.z, rim.x - p.x)
    if (d < 1.7 || (d < (turbo ? 4.4 : 3.6) && toward)) {
      const crowd = dist(p, this.nearest(this.other(p.team), p)) < 1.3
      const can = p.def.dnk > 58 && p.stamina > 0.25 && d > 0.5
      const dunk = can && this.random() < (p.def.dnk - 45) / 40 + (turbo ? 0.35 : -0.1)
      const floater = !dunk && d > 2.4 && crowd
      // Coming along the baseline, carry it under the rim and finish on the far side.
      const reverse = !dunk && !floater && Math.abs(p.z) > 1 && (rim.x - p.x) * dir < 0.9
      this.begin(p, dunk ? 'dunk' : 'layup', dunk ? 0.8 : floater ? 0.62 : 0.72)
      p.style = dunk ? (p.def.dnk > 74 && this.random() < 0.45 ? 'tomahawk' : this.random() < 0.5 ? 'two' : 'one') : floater ? 'floater' : reverse ? 'reverse' : 'layup'
      const side = dunk ? 0.42 : floater ? Math.min(d - 0.3, 2.1) : 0.7
      p.leap = { x0: p.x, z0: p.z, x1: rim.x - dir * side, z1: clamp(p.z, -0.55, 0.55), h: dunk ? 1.2 : floater ? 0.55 : 0.75 }
      if (reverse) Object.assign(p.leap, { x1: rim.x + dir * 0.25, z1: -Math.sign(p.z) * 0.75 })
      p.face = Math.atan2(rim.z - p.z, rim.x - p.x)
      this.emit('leap', { p })
    } else {
      this.jump(p, 'shoot', 0.95, 2.9)
      // Going away from the basket makes it a fadeaway: harder to block, a little harder to hit.
      p.style = speed > 1.5 && heading < -0.4 ? 'fade' : 'set'
      p.moving = speed
      const keep = p.style === 'fade' ? 0.45 : 0.22
      p.vx *= keep; p.vz *= keep
      if (p === this.controlled) this.meter = { v: 0, green: this.greenFor(p), at: 0.72, result: null, shown: 0 }
      this.emit('leap', { p })
    }
  }

  fake(p) {
    this.begin(p, 'fake', 0.38)
    p.y = 0; p.vy = 0
    if (p === this.controlled) this.meter = null
    this.emit('fake', { p })
    // Defenders near enough may leave their feet for it.
    for (const q of this.court[this.other(p.team)]) {
      if (q.act || q.y > 0 || dist(p, q) > 1.9 || q === this.controlled && this.hands > 0) continue
      if (this.random() < 0.75 - this.tune.react - q.def.def / 500 + (p.team === this.human ? 0.3 : 0)) this.jump(q, 'block', 0.62, this.jumpPower(q))
    }
  }

  /** Jumping on defence: turn to the shooter and go up at the ball. */
  block(p) {
    const h = this.ball.holder
    this.jump(p, 'block', 0.66, this.jumpPower(p))
    const at = h && h.team !== p.team ? h : this.ball
    const d = dist(p, at)
    if (d < 2.8 && d > 0.5) { p.face = Math.atan2(at.z - p.z, at.x - p.x); const v = Math.min(3.4, (d - 0.5) * 3); p.vx = (at.x - p.x) / d * v; p.vz = (at.z - p.z) / d * v }
    this.emit('jump', { p })
  }

  /** Move during a layup: step across to the other side of the rim in mid-air. */
  euroStep(p, input) {
    const L = p.leap
    if (p.released || p.t / p.dur > 0.4 || L.stepped) return
    const side = Math.abs(input.z) > 0.3 ? Math.sign(input.z) : p.z > 0 ? -1 : 1
    L.stepped = true
    L.z1 = clamp(L.z1 + side * 1.1, -1.2, 1.2)
    p.hand = side * dirOf(p.team) > 0 ? 1 : -1
    p.style = 'euro'; p.dur += 0.08
    this.emit('move', { p })
  }

  greenFor(p) {
    const skill = isThree(p, p.team) ? p.def.thr : p.def.mid
    return this.tune.green * (0.6 + skill / 140) * (1 - Math.min(0.4, this.contest(p) * 0.4)) * (p.streak >= HOT_AT ? 1.25 : 1)
  }

  /** 0 when nobody is near, 1 with a hand in the shooter's face. */
  contest(p) {
    let c = 0
    for (const q of this.court[this.other(p.team)]) {
      const d = dist(p, q)
      if (d > 2.2) continue
      const rim = rimOf(p.team)
      const front = ((q.x - p.x) * (rim.x - p.x) + (q.z - p.z) * (rim.z - p.z)) / ((d || 1) * (rimDist(p, p.team) || 1))
      const k = (1 - clamp((d - 0.6) / 1.6, 0, 1)) * (0.65 + 0.35 * Math.max(0, front)) * (q.y > 0.15 ? 1.25 : 0.85) * (0.6 + q.def.def / 200)
      c = Math.max(c, q.handsUp ? k * 1.22 : k)
    }
    return Math.min(1, c)
  }

  /** Chance of a jump shot or close shot going in, before the release timing. */
  odds(p) {
    const d = rimDist(p, p.team), three = isThree(p, p.team), s = p.def
    let k
    if (three) k = 0.2 + s.thr / 100 * 0.27 - Math.max(0, d - 7.4) * 0.09
    else if (d > 3) k = 0.28 + s.mid / 100 * 0.3 - Math.max(0, d - 5) * 0.025
    else k = 0.38 + s.ins / 100 * 0.34
    return clamp(k * (0.85 + 0.15 * p.stamina), 0.01, 0.95)
  }

  release(p) {
    if (p.released || this.ball.holder !== p) return
    p.released = true
    const at = 0.72
    let timing = clamp(p.t / 0.75, 0, 1) - at
    if (p !== this.controlled) timing = (this.random() - 0.5) * 2 * this.tune.cpuTiming * (1.3 - p.def.mid / 200)
    const green = p === this.controlled && this.meter ? this.meter.green : this.tune.green
    const off = Math.abs(timing)
    const contest = this.contest(p)
    const side = p.team === this.human ? this.tune.youShot : this.human == null ? 1 : this.tune.cpuShot
    const fade = p.style === 'fade'
    let k = (this.odds(p) + (p.streak >= HOT_AT ? 0.04 : 0)) * side * (1 - contest * (fade ? 0.36 : 0.52)) * (fade ? 0.93 : 1 - Math.min(0.18, (p.moving || 0) * 0.04))
    const perfect = off <= green
    if (perfect) k = Math.min(0.97, k * 1.55 + 0.12 * (1 - contest))
    else k *= clamp(1.12 - (off - green) * 2.6, 0.2, 1.05)
    if (this.meter && p === this.controlled) Object.assign(this.meter, { result: perfect ? 'green' : timing < 0 ? 'early' : 'late', shown: 1.25, word: perfect ? 'PERFECT' : timingWord(off - green, timing < 0), cover: coverWord(contest) })
    // Let go far too soon or far too late and it doesn't reach the rim at all.
    const air = p === this.controlled && !perfect && off - green > 0.22 && rimDist(p, p.team) > 3.5
    this.launch(p, air ? 0 : k, { perfect, contest, foulRisk: contest > 0.55 ? 0.09 * contest : 0, air })
  }

  /** Sends the ball at the rim. A blocker or a foul can still change what happens. */
  launch(p, k, { perfect, contest, foulRisk, kind = 'jump', air = false }) {
    const b = this.ball, rim = rimOf(p.team), team = p.team
    const points = kind === 'jump' && isThree(p, team) ? 3 : 2
    const from = { x: p.x + Math.cos(p.face) * 0.28, y: p.def.height + p.y + 0.35, z: p.z + Math.sin(p.face) * 0.28 }
    for (const q of this.court[this.other(team)]) {
      const mine = q === this.controlled
      if (dist(p, q) > (kind === 'jump' ? 1.15 : 1.35) + (mine ? 0.45 : 0) || q.y < (mine ? 0.08 : 0.18) || q.act !== 'block') continue
      const side = q.team === this.human ? 1 : this.tune.cpuBlock
      const reach = q.def.height + q.y - (p.def.height + p.y)
      const chance = clamp((0.08 + (mine ? 0.14 : 0) + q.def.blk / 400 + reach * 0.45) * (kind === 'dunk' ? 0.45 : perfect ? 0.45 : 1) * (p.style === 'fade' || p.style === 'floater' ? 0.55 : 1) * side, 0, 0.8)
      if (this.random() < chance) {
        const dx = from.x - rim.x, l = Math.abs(dx) || 1
        Object.assign(b, from, { state: 'loose', holder: null, vx: dx / l * (2 + this.random() * 3), vy: 1 + this.random() * 2, vz: (this.random() - 0.5) * 5, last: q, lock: 0.25, live: true })
        q.stats.blk++; p.stats.fga++; if (points === 3) p.stats.tpa++
        this.emit('block', { p: q, on: p })
        this.meter = null
        return
      }
      if (q.team !== team && this.random() < foulRisk) p.fouledBy = q
    }
    if (!p.fouledBy && foulRisk && this.random() < foulRisk * 0.5) {
      const q = this.nearest(this.other(team), p)
      if (dist(p, q) < 1) p.fouledBy = q
    }
    const fouled = p.fouledBy
    p.fouledBy = null
    if (fouled) k *= 0.55
    const make = this.random() < k
    const d = Math.hypot(rim.x - from.x, rim.z - from.z)
    let tx = rim.x, ty = COURT.rimY + 0.02, tz = rim.z
    const dir = dirOf(team)
    // Where on the iron a miss lands decides which way it comes off. `legs` are touches on the way: glass, or a bounce on the rim.
    let hit = null
    const legs = []
    if (air && !make) {
      // Short and wide of everything.
      const back = 0.55 + this.random() * 0.5, l = d || 1
      tx = rim.x + (from.x - rim.x) / l * back; tz = rim.z + (from.z - rim.z) / l * back + (this.random() - 0.5) * 0.5; ty = COURT.rimY - 0.55
    } else if (!make) {
      const a = this.random() * Math.PI * 2, r = COURT.rimR * (0.95 + this.random() * 0.5)
      tx += Math.cos(a) * r; tz += Math.sin(a) * r; ty += 0.05
      hit = { a, d }
    } else if (kind === 'layup' && p.style !== 'floater' && Math.abs(from.x - rim.x) > 0.2) {
      // Off the glass and in.
      legs.push({ x: rim.x, y: ty, z: rim.z, T: 0.17 })
      tx = rim.x + dir * 0.36; ty = COURT.rimY + 0.42; tz = clamp(from.z * 0.35, -0.3, 0.3)
    } else if (kind === 'jump' && !perfect && this.random() < 0.24) {
      // In off the iron: one bounce on the rim before it drops.
      const a = this.random() * Math.PI * 2
      legs.push({ x: rim.x, y: ty, z: rim.z, T: 0.34, sound: true })
      tx += Math.cos(a) * COURT.rimR * 0.85; tz += Math.sin(a) * COURT.rimR * 0.85; ty += 0.04
    }
    const T = (kind === 'jump' ? 0.62 + d * 0.062 : kind === 'dunk' ? 0.08 : p.style === 'floater' ? 0.72 : 0.34) - (legs.length && kind === 'layup' ? 0.12 : 0)
    Object.assign(b, from, {
      state: 'shot', holder: null, T, age: 0, make, points, kind, perfect, shooter: p, fouled, assist: this.assistBy && this.assistBy !== p && this.assistBy.team === team && this.time - this.assistAt < 4 ? this.assistBy : null,
      vx: (tx - from.x) / T, vz: (tz - from.z) / T, vy: (ty - from.y + 0.5 * G * T * T) / T,
      tx, ty, tz, buzzer: this.clock <= 0.6, last: p, hit, legs, air: air && !make, rattled: false,
    })
    p.stats.fga++; if (points === 3) p.stats.tpa++
    this.emit('shot', { p, make, points, kind, perfect })
    if (fouled) this.whistleFoul(fouled)
    // Crash the glass.
    for (const q of this.onCourt()) q.ai.spot = null
  }

  whistleFoul(by) {
    by.fouls++; this.teamFouls[by.team]++
    this.emit('foul', { p: by })
    if (by.fouls >= 6 && this.all[by.team].filter(q => !q.out).length > 5) { by.out = true; this.emit('fouledout', { p: by }) }
  }

  addPoints(p, n) {
    this.score[p.team] += n
    this.byQuarter[p.team][this.byQuarter[p.team].length - 1] += n
    p.stats.pts += n
    this.run[p.team] += n; this.run[this.other(p.team)] = 0
    if (this.run[p.team] >= 8) { this.emit('run', { team: p.team }); this.run[p.team] = 0 }
  }

  passTo(from, to, tip) {
    if (!to) return
    const b = this.ball
    const d = dist(from, to)
    // Through traffic up close goes off the floor; long ones go over the top.
    let kind = 'chest'
    if (!tip) {
      const dx = to.x - from.x, dz = to.z - from.z, len2 = dx * dx + dz * dz || 1
      const traffic = this.court[this.other(from.team)].some(q => { const k = ((q.x - from.x) * dx + (q.z - from.z) * dz) / len2; return k > 0.15 && k < 0.85 && Math.hypot(from.x + dx * k - q.x, from.z + dz * k - q.z) < 0.8 })
      if (d > 10) kind = 'over'
      else if (traffic && d < 7.5) kind = 'bounce'
    }
    const T = Math.max(0.18, d / (tip ? 8 : (kind === 'over' ? 11 : 12.5) + from.def.pas / 22))
    const y0 = tip ? b.y : from.y + from.def.height * (kind === 'over' ? 0.95 : 0.62)
    const x0 = tip ? b.x : from.x + (to.x - from.x) / (d || 1) * 0.35, z0 = tip ? b.z : from.z + (to.z - from.z) / (d || 1) * 0.35
    const tx = clamp(to.x + to.vx * T * 0.7, -13.8, 13.8), tz = clamp(to.z + to.vz * T * 0.7, -7.3, 7.3)
    // A bounce pass is aimed at the floor a little over half way.
    const t1 = kind === 'bounce' ? T * 0.58 : T, y1 = kind === 'bounce' ? 0.12 : 1.25
    Object.assign(b, { x: x0, y: y0, z: z0, state: 'pass', holder: null, target: to, last: from, age: 0, T, tried: new Set(), tip, kind, bounced: false,
      vx: (tx - x0) / T, vz: (tz - z0) / T, vy: (y1 - y0 + 0.5 * G * t1 * t1) / t1 })
    this.passHeld = 0
    if (!tip) { this.begin(from, 'pass', 0.3); from.style = kind; from.face = Math.atan2(to.z - from.z, to.x - from.x); this.emit('pass', { p: from }) }
    if (to.team === this.human) this.control(to)
    // Stay with the ball on defence: if your player is nowhere near the catch, take the one who is.
    // Not while you are steering, and not just after you picked a player yourself: then the choice is yours.
    else if (!tip && this.human != null && !this.hands && this.time - (this.choseAt || -9) > 3 && dist(this.controlled, to) > 5) this.control(this.nearest(this.human, to))
    to.ai.expect = true
  }

  /** Turns the pass in the air into a high one. */
  lob() {
    const b = this.ball, to = b.target, rim = rimOf(to.team)
    const alley = rimDist(to, to.team) < 5.5 && to.def.dnk > 55
    const tx = alley ? rim.x - dirOf(to.team) * 1 : clamp(to.x + to.vx * 0.4, -13.8, 13.8), tz = alley ? clamp(to.z, -1, 1) : clamp(to.z + to.vz * 0.4, -7.3, 7.3)
    const T = alley ? 0.75 : Math.max(0.7, b.T * 1.5), y1 = alley ? 2.9 : 1.6
    Object.assign(b, { kind: 'lob', alley, age: 0, T, vx: (tx - b.x) / T, vz: (tz - b.z) / T, vy: (y1 - b.y + 0.5 * G * T * T) / T })
    b.tried = new Set(this.court[this.other(to.team)].filter(q => dist(q, b) < 3))
    if (alley) to.run = { x: tx - dirOf(to.team) * 0.2, z: tz }
  }

  /** The other half of an alley-oop: catch it and put it down in one go. */
  finishLob(to) {
    const rim = rimOf(to.team), dir = dirOf(to.team)
    this.begin(to, 'dunk', 0.62)
    to.style = 'two'
    to.leap = { x0: to.x, z0: to.z, x1: rim.x - dir * 0.42, z1: clamp(to.z, -0.4, 0.4), h: 1.25 }
    to.t = 0.62 * 0.3
    to.face = Math.atan2(rim.z - to.z, rim.x - to.x)
    this.emit('alley', { p: to })
    this.emit('leap', { p: to })
  }

  /** The stick, read against where the rim is, picks the move. */
  dribbleMove(p, mx, mz, turbo) {
    if ((p.act && p.act !== 'fake') || p.cool > 0 || p.stamina < 0.1) return
    const push = Math.hypot(mx, mz)
    const rim = rimOf(p.team)
    let fx = rim.x - p.x, fz = rim.z - p.z
    const l = Math.hypot(fx, fz) || 1
    fx /= l; fz /= l
    const along = push > 0.3 ? (mx * fx + mz * fz) / push : 0
    const across = push > 0.3 ? (mz * fx - mx * fz) / push : 0 // positive is to the handler's right
    const side = across > 0 ? 1 : -1
    let style, dx, dz, speed = 5.4, dur = 0.42
    if (turbo && push > 0.3) { style = 'spin'; dx = mx / push; dz = mz / push; speed = 5.6; dur = 0.5 }
    else if (push > 0.3 && along < -0.55) { style = 'stepback'; dx = -fx; dz = -fz; speed = 6.2; dur = 0.4 }
    else if (push > 0.3 && Math.abs(across) > 0.5) {
      style = p.hand === side ? 'inout' : ['crossover', 'between', 'behind'][Math.floor(this.random() * 3)]
      dx = mx / push; dz = mz / push
    } else { style = 'hesi'; dx = fx; dz = fz; speed = 6.4; dur = 0.55 }
    this.begin(p, 'move', dur); p.cool = dur + 0.2; p.stamina = Math.max(0, p.stamina - 0.045)
    p.style = style
    p.from = p.hand
    if (['crossover', 'between', 'behind'].includes(style)) p.hand = side
    if (style === 'spin') p.hand = -p.hand
    p.burst = { x: dx * speed, z: dz * speed }
    p.face = Math.atan2(fz, fx)
    this.emit('move', { p })
    const q = this.nearest(this.other(p.team), p)
    const chance = 0.14 + (p.def.hnd - q.def.def) / 170 + (p.team === this.human ? (this.tune.youShot - 1) : 0) + (this.time - (p.lastMove || -9) < 1.3 ? 0.14 : 0)
    p.lastMove = this.time
    if (dist(p, q) < 1.7 && !q.act && this.random() < chance) { this.begin(q, 'stumble', 0.75); this.emit('stumble', { p: q }) }
  }

  steal(q) {
    if (q.act || q.cool > 0) return
    this.begin(q, 'steal', 0.36); q.cool = 0.7
    const p = this.ball.holder
    const mine = q === this.controlled
    if (!p || p.team === q.team || dist(p, q) > (mine ? 1.9 : 1.35)) return
    const d = dist(p, q) || 1
    q.face = Math.atan2(p.z - q.z, p.x - q.x)
    // Lunge at the ball.
    if (d > 0.7) { q.vx = (p.x - q.x) / d * 3.6; q.vz = (p.z - q.z) / d * 3.6 }
    if (['shoot', 'dunk', 'layup'].includes(p.act)) return
    const side = q.team === this.human ? this.tune.youSteal : this.human == null ? 1 : this.tune.cpuSteal
    // Reach for the hand the ball is in and it comes loose far more often than through the body.
    const open = (this.ball.x - p.x) * (q.x - p.x) + (this.ball.z - p.z) * (q.z - p.z) > 0 ? 1.35 : 0.8
    const chance = clamp((0.11 + (q.def.stl - p.def.hnd) / 250 + (mine ? 0.05 : 0)) * side * open * (p.act === 'move' ? 0.5 : 1), 0.02, 0.5)
    const r = this.random()
    if (r < chance) {
      q.stats.stl++; p.stats.tov++
      this.emit('steal', { p: q })
      this.assistBy = null
      if (this.random() < 0.55) this.give(q)
      else {
        // Poked loose: a scramble, with the thief closest to it.
        const b = this.ball
        Object.assign(b, { state: 'loose', holder: null, live: false, last: q, lock: 0.16, vx: (q.x - p.x) / d * 2.6 + (this.random() - 0.5) * 2, vz: (q.z - p.z) / d * 2.6 + (this.random() - 0.5) * 2, vy: 1.6 })
      }
    } else if (r > 1 - (q.team === this.human ? 0.055 : 0.05)) {
      this.whistleFoul(q)
      if (this.teamFouls[q.team] > 4) this.freeThrows(p, 2)
      else this.inbound(p.team, { x: p.x, z: p.z > 0 ? 6.9 : -6.9 }, { fresh: false, wait: 1.5 })
    }
  }

  // ---- free throws
  freeThrows(p, n) {
    this.phase = 'ft'
    this.meter = null
    this.ft = { p, left: n, total: n, wait: 1.5, stage: 'set', t: 0 }
    const rim = rimOf(p.team), d = dirOf(p.team)
    this.setSpot(p, rim.x - d * 4.2, 0)
    p.face = d > 0 ? 0 : Math.PI
    const lane = [[1.2, 2.7], [1.2, -2.7], [2.5, 2.7], [2.5, -2.7], [3.7, 2.7], [8, 4], [8, -4], [8.5, 1.5], [8.5, -1.5]]
    const rest = this.court[this.other(p.team)].concat(this.court[p.team].filter(q => q !== p))
    rest.forEach((q, i) => { this.setSpot(q, rim.x - d * lane[i][0], lane[i][1]); q.face = Math.atan2(-q.z, rim.x - q.x) })
    Object.assign(this.ball, { state: 'held', holder: p })
    this.possession = p.team
    if (p.team === this.human) this.control(p)
    this.emit('ftset', { p, n })
  }

  stepFreeThrow(dt, input) {
    const f = this.ft, p = f.p, b = this.ball, mine = p.team === this.human
    for (const q of this.onCourt()) this.stepPlayer(q, dt)
    if (f.stage === 'set') {
      f.wait -= dt
      this.holdBall(p)
      if (f.wait > 0) return
      if (mine) {
        if (!input.shootPressed) return
        this.meter = { v: 0, green: this.tune.green * (0.7 + p.def.mid / 130), at: 0.72, result: null, shown: 0 }
      }
      f.stage = 'aim'; f.t = 0
      this.begin(p, 'ft', 1.1)
    } else if (f.stage === 'aim') {
      f.t += dt
      this.holdBall(p)
      if (this.meter) this.meter.v = Math.min(1, f.t / 0.75)
      if (mine ? (input.shootDown && f.t < 0.75) : f.t < 0.54) return
      const skill = 0.45 + p.def.mid / 200
      let k = skill
      if (mine) {
        const off = Math.abs(clamp(f.t / 0.75, 0, 1) - 0.72)
        const perfect = off <= this.meter.green
        k = perfect ? 0.98 : clamp(skill + 0.15 - (off - this.meter.green) * 2.2, 0.15, 0.93)
        Object.assign(this.meter, { result: perfect ? 'green' : f.t / 0.75 < 0.72 ? 'early' : 'late', shown: 1, word: perfect ? 'PERFECT' : timingWord(off - this.meter.green, f.t / 0.75 < 0.72), cover: '' })
      }
      const make = this.random() < k, rim = rimOf(p.team)
      const from = { x: p.x + Math.cos(p.face) * 0.25, y: p.def.height + 0.4, z: p.z }
      const tx = rim.x + (make ? 0 : (this.random() - 0.5) * 0.5), tz = make ? 0 : (this.random() < 0.5 ? -1 : 1) * 0.24, T = 0.9
      Object.assign(b, from, { state: 'ft', holder: null, age: 0, T, make, shooter: p, last: p, vx: (tx - from.x) / T, vz: (tz - from.z) / T, vy: (COURT.rimY - from.y + 0.5 * G * T * T) / T })
      f.stage = 'flight'; f.left--; p.released = true
      p.stats.fta++
      this.emit('ftshot', { p, make })
    } else {
      b.age += dt
      b.x += b.vx * dt; b.z += b.vz * dt; b.y += b.vy * dt - 0.5 * G * dt * dt; b.vy -= G * dt
      if (b.age < b.T) return
      if (b.make) { this.addPoints(p, 1); p.stats.ftm++; this.emit('ftmade', { p }) } else this.emit('rim', { speed: 3 })
      if (f.left > 0) { f.stage = 'set'; f.wait = 0.9; Object.assign(b, { state: 'held', holder: p, vx: 0, vy: 0, vz: 0 }); this.meter = null; return }
      this.meter = null
      if (b.make) this.inbound(this.other(p.team), { x: COURT.hx * 0.9 * dirOf(p.team), z: 1.5 })
      else {
        this.phase = 'live'
        this.shotClock = 14
        this.bounceOff(p.team)
      }
    }
  }

  /** A miss comes off the rim. `hit` is where on the iron it landed and from how far; without it (a free throw) it just drops out. */
  bounceOff(team, hit) {
    const b = this.ball, rim = rimOf(team), dir = dirOf(team)
    // Away from the middle of the hoop where it struck, and always back towards the floor rather than out of bounds.
    let a = (this.random() - 0.5) * 2.6 + (dir > 0 ? Math.PI : 0), v = 1.2 + this.random() * 2.6, x = rim.x, z = rim.z
    if (hit) {
      let ox = Math.cos(hit.a), oz = Math.sin(hit.a)
      x += ox * COURT.rimR; z += oz * COURT.rimR
      // The back of the rim and the glass behind it send it out long; the front drops it short.
      const back = ox * dir > 0
      if (back) ox = -ox * 0.8
      ox -= dir * 0.55
      oz += (this.random() - 0.5) * 0.7
      a = Math.atan2(oz, ox)
      // Long shots make long rebounds.
      v = 0.9 + hit.d * 0.24 * (back ? 1.15 : 0.7) + this.random() * 1.3
    }
    Object.assign(b, { x, y: COURT.rimY + 0.12, z, state: 'loose', holder: null, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 1.8 + this.random() * 1.9, lock: 0.3, live: true })
    this.emit('rim', { speed: v + 2 })
  }

  // ---- movement
  stepPlayer(p, dt) {
    if (p.cool > 0) p.cool -= dt
    if (p.act) {
      p.t += dt
      if (p.act === 'dunk' || p.act === 'layup') return this.stepLeap(p, dt)
      if (p.act === 'shoot') {
        if (p === this.controlled && this.meter && !p.released) this.meter.v = Math.min(1, p.t / 0.75)
        const holding = this.ball.holder === p
        if (holding && !p.released && (p === this.controlled ? p.t >= 0.75 : p.t >= 0.54)) this.release(p)
      }
      if (p.act && p.t >= p.dur) p.act = null
    }
    const air = p.y > 0 || p.vy > 0
    if (air) {
      p.y += p.vy * dt; p.vy -= G * dt * 0.9
      if (p.y <= 0) { p.y = 0; p.vy = 0; this.emit('land', { p }) }
    }
    const want = p.want || IDLE
    let mx = want.x, mz = want.z
    const l = Math.hypot(mx, mz)
    if (l > 1) { mx /= l; mz /= l }
    const has = this.ball.holder === p
    const turbo = want.turbo && p.stamina > 0.05 && l > 0.3
    let top = (3.4 + p.def.spd / 100 * 2.4) * (0.82 + 0.18 * p.stamina) * (turbo ? 1.28 : 1) * (has ? 0.91 : 1)
    if (p.team !== this.human && this.human != null) top *= this.tune.cpuSpeed
    if (p.act === 'stumble' || p.act === 'pass' || p.act === 'ft') top *= 0.15
    else if (p.act === 'steal' || p.act === 'shoot' || p.act === 'fake') top *= 0.25
    else if (p.handsUp) top *= 0.7
    if (p.act === 'move') {
      // Each move has its own rhythm: a hesitation stalls and then goes, a step back stops dead.
      const k = p.t / p.dur
      const pace = p.style === 'hesi' ? (k < 0.45 ? 0.12 : 1) : p.style === 'stepback' ? (k < 0.65 ? 1 : 0.15) : p.style === 'inout' ? (k < 0.3 ? 0.3 : 0.9) : 1 - k * 0.45
      const ease = Math.min(1, dt * 16)
      p.vx += (p.burst.x * pace - p.vx) * ease; p.vz += (p.burst.z * pace - p.vz) * ease
    } else if (!air) {
      // Legs have only so much push: getting going takes a few steps, and turning round means stopping first.
      const dx = mx * top - p.vx, dz = mz * top - p.vz, need = Math.hypot(dx, dz)
      const slowing = mx * p.vx + mz * p.vz <= 0
      const max = (slowing ? 26 : 13 + p.def.spd / 14) * (p === this.controlled ? 1.2 : 1) * dt
      const k = need > max ? max / need : 1
      p.vx += dx * k; p.vz += dz * k
    }
    p.x = clamp(p.x + p.vx * dt, -13.8, 13.8); p.z = clamp(p.z + p.vz * dt, -7.3, 7.3)
    const speed = Math.hypot(p.vx, p.vz)
    p.stamina = clamp(p.stamina + dt * (turbo ? -0.075 : speed > 3 ? -0.0035 : 0.022), 0, 1)
    if (!p.act) {
      let aim = null
      // A defender slides facing the ball; only a flat-out sprint turns them away from it.
      const guarding = p.ai.guard || (p === this.controlled && this.possession !== p.team && this.ball.state === 'held' && !want.turbo)
      if (speed > (guarding ? 5 : 1.4)) aim = Math.atan2(p.vz, p.vx)
      else if (has) { const r = rimOf(p.team); aim = Math.atan2(r.z - p.z, r.x - p.x) }
      else aim = Math.atan2(this.ball.z - p.z, this.ball.x - p.x)
      let d = aim - p.face; d = Math.atan2(Math.sin(d), Math.cos(d))
      p.face += clamp(d * Math.min(1, dt * 12), -10 * dt, 10 * dt)
    }
  }

  stepLeap(p, dt) {
    const L = p.leap, k = Math.min(1, p.t / p.dur)
    const e = k < 0.75 ? (1 - Math.cos(k / 0.75 * Math.PI * 0.72)) / (1 - Math.cos(Math.PI * 0.72)) : 1
    p.x = L.x0 + (L.x1 - L.x0) * e; p.z = L.z0 + (L.z1 - L.z0) * e
    p.y = Math.max(0, Math.sin(Math.min(1, k * 1.04) * Math.PI) * L.h)
    p.vx = (L.x1 - L.x0) / p.dur * 0.4; p.vz = 0; p.vy = 0
    if (!p.released && k >= 0.56 && this.ball.holder === p) {
      p.released = true
      const dunk = p.act === 'dunk', contest = this.contest(p)
      const side = p.team === this.human ? this.tune.youShot : this.human == null ? 1 : this.tune.cpuShot
      const base = dunk ? 0.96 - contest * 0.22 : (0.5 + p.def.ins / 100 * 0.42) * (1 - contest * 0.42)
      const tough = p.style === 'floater' ? 0.85 : p.style === 'euro' || p.style === 'reverse' ? 1.06 : 1
      this.launch(p, clamp(base * side * tough, 0.05, 0.98), { contest: p.style === 'euro' ? contest * 0.6 : contest, foulRisk: contest > 0.35 ? 0.2 * contest : 0, kind: p.act, perfect: false })
    }
    if (k >= 1) { p.act = null; p.y = 0; p.vx = p.vz = 0; this.emit('land', { p }) }
  }

  separate() {
    const all = this.onCourt()
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j]
      if (a.act === 'dunk' || a.act === 'layup' || b.act === 'dunk' || b.act === 'layup') continue
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz)
      // A set screen is a wall for the other side: wider than a body, and it doesn't give.
      const wall = a.team !== b.team && (a.screen || b.screen)
      const size = wall ? 0.86 : 0.62
      if (d >= size || d === 0) continue
      const push = (size - d) / 2 / d
      // The ball handler is harder to shove, so a defender can't bulldoze them out of position.
      let wa = this.ball.holder === a ? 0.5 : 1, wb = this.ball.holder === b ? 0.5 : 1
      if (wall) { wa = a.screen ? 0 : 2; wb = b.screen ? 0 : 2 }
      a.x -= dx * push * wa; a.z -= dz * push * wa; b.x += dx * push * wb; b.z += dz * push * wb
      // A shove never puts anyone through the edge of the floor.
      for (const p of [a, b]) { p.x = clamp(p.x, -13.8, 13.8); p.z = clamp(p.z, -7.3, 7.3) }
    }
  }

  /** The ball relative to its holder: forward and to the right of the way they face. */
  holdBall(p) {
    const b = this.ball, h = p.def.height
    let f = 0.36, r = 0.3, y
    if (p.act === 'shoot' || p.act === 'ft') {
      const k = clamp(p.t / 0.5, 0, 1)
      f = 0.26 + 0.04 * k; r = 0.16 * (1 - k * 0.6); y = p.y + h * (0.6 + 0.52 * k)
    } else if (p.act === 'dunk' || p.act === 'layup') {
      const k = clamp(p.t / p.dur / 0.56, 0, 1)
      const hand = p.style === 'two' ? 0 : p.hand
      f = 0.3 + 0.1 * k; r = hand * 0.24
      if (p.style === 'tomahawk') f = 0.35 - Math.sin(k * Math.PI) * 0.75
      y = p.y + 1 + k * (p.act === 'dunk' ? 1.5 : p.style === 'floater' ? 1.55 : 1.35)
    } else if (p.act === 'fake') {
      const k = Math.sin(clamp(p.t / p.dur, 0, 1) * Math.PI)
      f = 0.27; r = 0.14; y = h * (0.6 + 0.4 * k)
    } else if (p.act === 'pass') { f = 0.3; r = 0.1; y = h * 0.64 }
    else if (this.phase === 'ft') {
      // Bouncing at the line while getting ready.
      f = 0.4; r = 0.15; y = 0.12 + Math.abs(Math.cos(this.time * 5.5)) * 0.85
    } else {
      p.bounce = (p.bounce || 0) + (1 / 60) * (1.9 + Math.hypot(p.vx, p.vz) * 0.22)
      let k = Math.abs(Math.cos(p.bounce * Math.PI))
      r = 0.3 * p.hand
      let top = 0.82
      if (p.act === 'move') {
        const t = clamp(p.t / p.dur, 0, 1), from = 0.3 * (p.from || p.hand)
        const swap = clamp((t - 0.15) / 0.5, 0, 1), dip = 1 - Math.sin(swap * Math.PI)
        r = from + (0.3 * p.hand - from) * swap
        if (p.style === 'crossover') { f = 0.45; k = dip }
        else if (p.style === 'between') { f = 0.05; k = dip * 0.8; top = 0.6 }
        else if (p.style === 'behind') { f = 0.36 - Math.sin(swap * Math.PI) * 0.72; k = 0.55 + dip * 0.2 }
        else if (p.style === 'spin') { f = 0.05; k = 0.8 }
        else if (p.style === 'inout') { r = from - Math.sin(t * Math.PI) * from * 1.1; f = 0.45 }
        else if (p.style === 'hesi' && t < 0.45) { f = 0.3; k = 1; top = 0.95 }
        else if (p.style === 'stepback') { f = 0.3; top = 0.6 }
      }
      y = 0.12 + Math.pow(k, 0.8) * top
    }
    const c = Math.cos(p.face), sn = Math.sin(p.face)
    b.x = p.x + c * f - sn * r; b.z = p.z + sn * f + c * r; b.y = y
  }

  stepBall(dt) {
    const b = this.ball
    if (this.phase !== 'live') return
    if (this.meter && this.meter.shown) { this.meter.shown -= dt * 0.9; if (this.meter.shown <= 0) this.meter = null }
    if (b.state === 'held') {
      const was = b.y
      this.holdBall(b.holder)
      if (!b.holder.act && b.y < 0.2 && was >= 0.2) this.emit('dribble', { p: b.holder })
      return
    }
    b.x += b.vx * dt; b.z += b.vz * dt; b.y += b.vy * dt - 0.5 * G * dt * dt; b.vy -= G * dt
    if (b.state === 'pass') return this.stepPass(dt)
    if (b.state === 'shot') return this.stepShot(dt)
    // Loose.
    b.lock -= dt
    if (b.y < 0.12) {
      b.y = 0.12
      if (b.vy < -0.8) this.emit('bounce', { speed: -b.vy })
      b.vy = Math.abs(b.vy) > 0.7 ? -b.vy * 0.68 : 0
      b.vx *= 0.82; b.vz *= 0.82
    }
    for (const d of [1, -1]) {
      // The backboard.
      const x = d * (COURT.rimX + 0.4)
      if (b.y > 2.9 && b.y < 4 && Math.abs(b.z) < 0.9 && (b.x - x) * d > -0.12 && (b.x - x) * d < 0.2 && b.vx * d > 0) b.vx = -b.vx * 0.55
    }
    if (Math.abs(b.x) > COURT.hx || Math.abs(b.z) > COURT.hz) {
      const team = b.last ? b.last.team : this.possession
      this.emit('oob')
      return this.inbound(this.other(team), { x: b.x, z: b.z > 0 ? 6.9 : -6.9 })
    }
    if (b.lock > 0) return
    let best = null, score = -1
    for (const p of this.onCourt()) {
      if (p.act === 'stumble' || p.act === 'pass') continue
      const d = dist(p, b)
      const reach = p.def.height + 0.45 + p.y
      if (d > 0.75 + (p === this.controlled ? 0.2 : 0) || b.y > reach) continue
      const s = p.def.reb / 100 + (0.9 - d) + p.y * 0.5 + this.random() * 0.6 + (p === this.controlled ? 0.3 : 0)
      if (s > score) { score = s; best = p }
    }
    if (best) {
      const rebound = b.live
      b.live = false
      if (rebound) {
        best.stats.reb++
        if (b.shooterTeam === best.team) this.shotClock = 14
        else this.shotClock = SHOT_CLOCK
      }
      best.act = null
      this.possessionBefore = this.possession
      if (this.possession === best.team && rebound) this.shotClock = Math.max(this.shotClock, 14)
      this.assistBy = null
      this.give(best, rebound ? 'rebound' : 'loose')
    }
  }

  stepPass(dt) {
    const b = this.ball, to = b.target
    b.age += dt
    if (!b.tip) for (const q of this.court[this.other(b.last.team)]) {
      if (b.tried.has(q) || Math.hypot(q.x - b.x, q.z - b.z) > 0.66 || b.y > q.def.height + 0.3 + q.y) continue
      b.tried.add(q)
      const side = (q.team === this.human ? this.tune.youSteal * (q === this.controlled ? 1.8 : 1.2) : this.human == null ? 1 : this.tune.cpuSteal) * (b.kind === 'bounce' ? 0.6 : 1)
      if (this.random() < clamp((0.1 + (q.def.stl - b.last.def.pas) / 220) * side, 0.02, 0.5)) {
        q.stats.stl++; b.last.stats.tov++
        this.emit('steal', { p: q })
        this.assistBy = null
        return this.give(q)
      }
    }
    // Steer onto the receiver for the last stretch, so a pass to a running teammate arrives.
    if (b.kind === 'bounce' && !b.bounced && b.y <= 0.13 && b.vy < 0) {
      const rest = Math.max(0.1, b.T - b.age)
      Object.assign(b, { bounced: true, y: 0.12, vy: (1.15 - 0.12 + 0.5 * G * rest * rest) / rest })
      this.emit('bounce', { speed: 3 })
    }
    const left = Math.max(0.05, b.T - b.age)
    if (left < 0.3 && !b.alley && (b.kind !== 'bounce' || b.bounced) && this.court[to.team].includes(to)) { b.vx += ((to.x - b.x) / left - b.vx) * 0.25; b.vz += ((to.z - b.z) / left - b.vz) * 0.25 }
    if (b.age >= b.T * (b.alley ? 0.75 : 0.9) && Math.hypot(to.x - b.x, to.z - b.z) < (b.alley ? 1.7 : 0.8)) {
      to.ai.expect = false
      const passer = b.tip ? null : b.last
      if (to.act && to.act !== 'move') to.act = null
      this.give(to)
      this.assistBy = passer; this.assistAt = this.time
      to.run = null
      this.emit('catch', { p: to })
      if (b.alley) this.finishLob(to)
      return
    }
    if (b.age > b.T + 0.25 || (b.y < 0.15 && !(b.kind === 'bounce' && !b.bounced))) Object.assign(b, { state: 'loose', lock: 0, live: false, vx: b.vx * 0.5, vz: b.vz * 0.5 })
  }

  stepShot(dt) {
    const b = this.ball, p = b.shooter
    b.age += dt
    if (b.age < b.T) return
    if (b.legs && b.legs.length) {
      // A touch on the way in: start the next stretch from exactly where this one was aimed.
      const leg = b.legs.shift()
      Object.assign(b, { x: b.tx, y: b.ty, z: b.tz, age: 0, T: leg.T, tx: leg.x, ty: leg.y, tz: leg.z })
      b.vx = (leg.x - b.x) / leg.T; b.vz = (leg.z - b.z) / leg.T; b.vy = (leg.y - b.y + 0.5 * G * leg.T * leg.T) / leg.T
      if (leg.sound) b.rattled = true
      this.emit(leg.sound ? 'rim' : 'glass', { speed: 2.5 })
      return
    }
    b.shooterTeam = p.team
    if (!b.make && !b.fouled) p.streak = 0
    if (b.make) {
      this.addPoints(p, b.points); p.stats.fgm++
      p.streak++
      if (p.streak === HOT_AT) this.emit('hot', { p })
      if (b.points === 3) p.stats.tpm++
      if (b.kind === 'dunk') p.stats.dnk++
      if (b.assist) b.assist.stats.ast++
      Object.assign(b, { x: b.tx, z: b.tz, y: COURT.rimY - 0.1, state: 'dead', vx: 0, vy: 0, vz: 0 })
      this.emit('score', { p, points: b.points, kind: b.kind, perfect: b.perfect, buzzer: b.buzzer, andOne: !!b.fouled, rattle: b.rattled, hot: p.streak >= HOT_AT })
      if (b.fouled) this.freeThrows(p, 1)
      else this.inbound(this.other(p.team), { x: COURT.rimX * 1.05 * dirOf(p.team), z: 1.2 }, { wait: 1.25 })
    } else if (b.fouled) {
      this.emit('miss', { p })
      this.freeThrows(p, b.points)
    } else if (b.air) {
      // Nothing but air: the ball carries on and anyone can run it down.
      this.emit('airball', { p })
      Object.assign(b, { state: 'loose', holder: null, lock: 0.12, live: true, vx: b.vx * 0.8, vz: b.vz * 0.8 })
    } else {
      this.emit('miss', { p })
      this.shotClock = 14
      this.bounceOff(p.team, b.hit)
      b.shooterTeam = p.team
    }
  }
}
