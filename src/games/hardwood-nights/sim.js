// The game of basketball: rules, ball flight and player movement. No drawing and no sound here; those read `events`.
import { step as think } from './ai.js'

export const COURT = { hx: 14, hz: 7.5, rimX: 12.42, rimY: 3.05, rimR: 0.23, three: 6.75, corner: 6.6, key: 2.45, ft: 8.2 }
export const G = 9.8
export const SHOT_CLOCK = 24
const clamp = (v, a, b) => v < a ? a : v > b ? b : v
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
  { cpuShot: 0.8, youShot: 1.2, green: 0.085, react: 0.55, cpuSpeed: 0.91, cpuSteal: 0.35, cpuBlock: 0.45, youSteal: 1.5, cpuTiming: 0.16 },
  { cpuShot: 0.97, youShot: 1.03, green: 0.055, react: 0.32, cpuSpeed: 0.99, cpuSteal: 1, cpuBlock: 1, youSteal: 1.05, cpuTiming: 0.1 },
  { cpuShot: 1.12, youShot: 0.95, green: 0.035, react: 0.14, cpuSpeed: 1.04, cpuSteal: 1.7, cpuBlock: 1.45, youSteal: 0.85, cpuTiming: 0.05 },
]

/** For a plain number: 0 is Fun, 1 is Brutal. */
export function tuning(t) {
  const [a, b] = t < 0.5 ? [TUNING[0], TUNING[1]] : [TUNING[1], TUNING[2]], k = t < 0.5 ? t * 2 : t * 2 - 1
  return Object.fromEntries(Object.keys(a).map(key => [key, a[key] + (b[key] - a[key]) * k]))
}

export const IDLE = { x: 0, z: 0, turbo: false, shootDown: false, shootPressed: false, pass: false, move: false }

const makePlayer = (def, team) => ({
  def, team, x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0, face: dirOf(team) > 0 ? 0 : Math.PI,
  act: null, t: 0, dur: 0, cool: 0, stamina: 1, fouls: 0, out: false, ai: {},
  stats: { pts: 0, reb: 0, ast: 0, stl: 0, blk: 0, tov: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0, sec: 0 },
})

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
    this.run = [0, 0]
    this.wantSubs = []
    this.tipoff()
  }

  emit(type, data) { this.events.push({ type, ...data }) }
  get overtime() { return this.quarter > 4 }
  other(team) { return 1 - team }
  onCourt() { return this.court[0].concat(this.court[1]) }

  // ---- stoppages
  setSpot(p, x, z) { Object.assign(p, { x, z, y: 0, vx: 0, vz: 0, vy: 0, act: null, t: 0 }) }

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
    if (was !== p.team) { this.shotClock = SHOT_CLOCK; this.assistBy = null; for (const q of this.onCourt()) q.ai = {} }
    p.ai.held = 0
    p.ai.think = 0.25 + this.random() * 0.3
    if (p.team === this.human) this.control(p)
    else if (this.human != null && (was === this.human || how === 'rebound')) this.control(this.nearest(this.human, p))
    if (how) this.emit('grab', { p, how })
  }

  control(p) { if (this.controlled !== p) { this.controlled = p; this.emit('control', { p }) } }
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
    // Leave the stick alone off the ball and your player guards and chases like the others, so nobody is left standing.
    this.hands = Math.hypot(input.x, input.z) > 0.2 ? 0.35 : Math.max(0, (this.hands || 0) - dt)
    if (has || this.hands > 0) p.want = { x: input.x, z: input.z, turbo: input.turbo }
    if (p.act === 'shoot' && has && !p.released) {
      if (!input.shootDown) this.release(p)
      return
    }
    if (input.shootPressed) {
      if (has) this.shootStart(p)
      else if (!p.act && p.y === 0) this.jump(p, 'block', 0.62, this.jumpPower(p))
    }
    if (input.pass) {
      if (has && !p.act) this.passTo(p, this.passTarget(p, input))
      else if (b.holder && b.holder.team === this.human && b.holder !== p) this.control(b.holder)
      else if (!has) this.switchPlayer(input)
    }
    if (input.move) {
      if (has) this.dribbleMove(p, input.x, input.z)
      else this.steal(p)
    }
  }

  switchPlayer(input) {
    const b = this.ball, cur = this.controlled
    const aim = input.x || input.z
    let best = null, score = 1e9
    for (const q of this.court[this.human]) {
      if (q === cur) continue
      let s = dist(q, b)
      if (aim) { const dx = q.x - cur.x, dz = q.z - cur.z, l = Math.hypot(dx, dz) || 1; s -= 6 * (dx * input.x + dz * input.z) / l }
      if (s < score) { score = s; best = q }
    }
    this.control(best)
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

  shootStart(p) {
    if (p.act) return
    const d = rimDist(p, p.team), rim = rimOf(p.team)
    const speed = Math.hypot(p.vx, p.vz)
    const toward = speed > 1.2 && ((rim.x - p.x) * p.vx + (rim.z - p.z) * p.vz) / (speed * (d || 1)) > 0.45
    if (d < 1.7 || (d < 3.6 && toward)) {
      const dunk = p.def.dnk > 58 && p.stamina > 0.3 && d > 0.5 && this.random() < (p.def.dnk - 45) / 40
      this.begin(p, dunk ? 'dunk' : 'layup', dunk ? 0.78 : 0.68)
      const side = dunk ? 0.42 : 0.7
      p.leap = { x0: p.x, z0: p.z, x1: rim.x - dirOf(p.team) * side, z1: clamp(p.z, -0.55, 0.55), h: dunk ? 1.2 : 0.75 }
      p.face = Math.atan2(rim.z - p.z, rim.x - p.x)
      this.emit('leap', { p })
    } else {
      this.jump(p, 'shoot', 0.95, 2.9)
      p.face = Math.atan2(rim.z - p.z, rim.x - p.x)
      p.moving = speed
      p.vx *= 0.25; p.vz *= 0.25
      if (p === this.controlled) this.meter = { v: 0, green: this.greenFor(p), at: 0.72, result: null, shown: 0 }
      this.emit('leap', { p })
    }
  }

  greenFor(p) {
    const skill = isThree(p, p.team) ? p.def.thr : p.def.mid
    return this.tune.green * (0.6 + skill / 140) * (1 - Math.min(0.4, this.contest(p) * 0.4))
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
      c = Math.max(c, k)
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
    let k = this.odds(p) * side * (1 - contest * 0.52) * (1 - Math.min(0.18, (p.moving || 0) * 0.04))
    const perfect = off <= green
    if (perfect) k = Math.min(0.97, k * 1.55 + 0.12 * (1 - contest))
    else k *= clamp(1.12 - (off - green) * 2.6, 0.2, 1.05)
    if (this.meter && p === this.controlled) Object.assign(this.meter, { result: perfect ? 'green' : timing < 0 ? 'early' : 'late', shown: 1 })
    this.launch(p, k, { perfect, contest, foulRisk: contest > 0.55 ? 0.09 * contest : 0 })
  }

  /** Sends the ball at the rim. A blocker or a foul can still change what happens. */
  launch(p, k, { perfect, contest, foulRisk, kind = 'jump' }) {
    const b = this.ball, rim = rimOf(p.team), team = p.team
    const points = kind === 'jump' && isThree(p, team) ? 3 : 2
    const from = { x: p.x + Math.cos(p.face) * 0.28, y: p.def.height + p.y + 0.35, z: p.z + Math.sin(p.face) * 0.28 }
    for (const q of this.court[this.other(team)]) {
      if (dist(p, q) > (kind === 'jump' ? 1.15 : 1.35) || q.y < 0.18) continue
      const side = q.team === this.human ? 1 : this.tune.cpuBlock
      const reach = q.def.height + q.y - (p.def.height + p.y)
      const chance = clamp((0.08 + q.def.blk / 400 + reach * 0.45) * (kind === 'dunk' ? 0.45 : perfect ? 0.45 : 1) * side, 0, 0.75)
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
    if (!make) {
      const a = this.random() * Math.PI * 2, r = COURT.rimR * (0.95 + this.random() * 0.5)
      tx += Math.cos(a) * r; tz += Math.sin(a) * r; ty += 0.05
    }
    const T = kind === 'jump' ? 0.62 + d * 0.062 : kind === 'dunk' ? 0.08 : 0.34
    Object.assign(b, from, {
      state: 'shot', holder: null, T, age: 0, make, points, kind, perfect, shooter: p, fouled, assist: this.assistBy && this.assistBy !== p && this.assistBy.team === team && this.time - this.assistAt < 4 ? this.assistBy : null,
      vx: (tx - from.x) / T, vz: (tz - from.z) / T, vy: (ty - from.y + 0.5 * G * T * T) / T,
      tx, ty, tz, buzzer: this.clock <= 0.6, last: p,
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
    const d = dist(from, to), T = Math.max(0.16, d / (tip ? 8 : 12 + from.def.pas / 20))
    const y0 = tip ? b.y : from.y + from.def.height * 0.62
    const x0 = tip ? b.x : from.x + (to.x - from.x) / (d || 1) * 0.35, z0 = tip ? b.z : from.z + (to.z - from.z) / (d || 1) * 0.35
    const tx = clamp(to.x + to.vx * T * 0.7, -13.8, 13.8), tz = clamp(to.z + to.vz * T * 0.7, -7.3, 7.3)
    Object.assign(b, { x: x0, y: y0, z: z0, state: 'pass', holder: null, target: to, last: from, age: 0, T, tried: new Set(), tip,
      vx: (tx - x0) / T, vz: (tz - z0) / T, vy: (1.25 - y0 + 0.5 * G * T * T) / T })
    if (!tip) { this.begin(from, 'pass', 0.28); from.face = Math.atan2(to.z - from.z, to.x - from.x); this.emit('pass', { p: from }) }
    if (to.team === this.human) this.control(to)
    to.ai.expect = true
  }

  dribbleMove(p, mx, mz) {
    if (p.act || p.cool > 0 || p.stamina < 0.12) return
    const speed = Math.hypot(mx, mz)
    const rim = rimOf(p.team)
    let dx = speed > 0.3 ? mx / speed : (rim.x - p.x), dz = speed > 0.3 ? mz / speed : (rim.z - p.z)
    const l = Math.hypot(dx, dz) || 1
    dx /= l; dz /= l
    this.begin(p, 'move', 0.34); p.cool = 1; p.stamina = Math.max(0, p.stamina - 0.07)
    p.burst = { x: dx * 6.6, z: dz * 6.6 }
    p.spin = p.def.hnd > 70 && this.random() < 0.4
    this.emit('move', { p })
    const q = this.nearest(this.other(p.team), p)
    const chance = 0.2 + (p.def.hnd - q.def.def) / 160 + (p.team === this.human ? (this.tune.youShot - 1) : 0)
    if (dist(p, q) < 1.6 && !q.act && this.random() < chance) { this.begin(q, 'stumble', 0.6); this.emit('stumble', { p: q }) }
  }

  steal(q) {
    if (q.act || q.cool > 0) return
    this.begin(q, 'steal', 0.34); q.cool = 0.75
    const p = this.ball.holder
    if (!p || p.team === q.team || dist(p, q) > 1.35) return
    q.face = Math.atan2(p.z - q.z, p.x - q.x)
    if (['shoot', 'dunk', 'layup'].includes(p.act)) return
    const side = q.team === this.human ? this.tune.youSteal : this.human == null ? 1 : this.tune.cpuSteal
    const chance = clamp((0.1 + (q.def.stl - p.def.hnd) / 250) * side * (p.act === 'move' ? 0.4 : 1), 0.02, 0.45)
    const r = this.random()
    if (r < chance) {
      q.stats.stl++; p.stats.tov++
      this.emit('steal', { p: q })
      this.assistBy = null
      this.give(q)
    } else if (r > 1 - (q.team === this.human ? 0.07 : 0.06)) {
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
        Object.assign(this.meter, { result: perfect ? 'green' : f.t / 0.75 < 0.72 ? 'early' : 'late', shown: 1 })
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

  bounceOff(team) {
    const b = this.ball, rim = rimOf(team)
    const a = (this.random() - 0.5) * 2.6 + (dirOf(team) > 0 ? Math.PI : 0)
    const v = 1.2 + this.random() * 2.6
    Object.assign(b, { x: rim.x, y: COURT.rimY + 0.12, z: rim.z, state: 'loose', holder: null, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 2 + this.random() * 1.8, lock: 0.3, live: true })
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
    else if (p.act === 'steal' || p.act === 'shoot') top *= 0.35
    if (p.act === 'move') { p.vx = p.burst.x * (1 - p.t / p.dur * 0.5); p.vz = p.burst.z * (1 - p.t / p.dur * 0.5) }
    else if (!air) {
      const k = Math.min(1, dt * (p === this.controlled ? 11 : 8))
      p.vx += (mx * top - p.vx) * k; p.vz += (mz * top - p.vz) * k
    }
    p.x = clamp(p.x + p.vx * dt, -13.8, 13.8); p.z = clamp(p.z + p.vz * dt, -7.3, 7.3)
    const speed = Math.hypot(p.vx, p.vz)
    p.stamina = clamp(p.stamina + dt * (turbo ? -0.075 : speed > 3 ? -0.0035 : 0.022), 0, 1)
    if (!p.act) {
      let aim = null
      if (speed > 1.3 && !p.ai.guard) aim = Math.atan2(p.vz, p.vx)
      else if (has) { const r = rimOf(p.team); aim = Math.atan2(r.z - p.z, r.x - p.x) }
      else if (this.ball) aim = Math.atan2(this.ball.z - p.z, this.ball.x - p.x)
      if (aim != null) { let d = aim - p.face; d = Math.atan2(Math.sin(d), Math.cos(d)); p.face += d * Math.min(1, dt * 12) }
    }
  }

  stepLeap(p, dt) {
    const L = p.leap, k = Math.min(1, p.t / p.dur)
    const e = k < 0.75 ? k / 0.75 : 1
    p.x = L.x0 + (L.x1 - L.x0) * e; p.z = L.z0 + (L.z1 - L.z0) * e
    p.y = Math.max(0, Math.sin(Math.min(1, k * 1.04) * Math.PI) * L.h)
    p.vx = (L.x1 - L.x0) / p.dur * 0.4; p.vz = 0; p.vy = 0
    if (!p.released && k >= 0.56 && this.ball.holder === p) {
      p.released = true
      const dunk = p.act === 'dunk', contest = this.contest(p)
      const side = p.team === this.human ? this.tune.youShot : this.human == null ? 1 : this.tune.cpuShot
      const base = dunk ? 0.96 - contest * 0.22 : (0.5 + p.def.ins / 100 * 0.42) * (1 - contest * 0.42)
      this.launch(p, clamp(base * side, 0.05, 0.98), { contest, foulRisk: contest > 0.35 ? 0.2 * contest : 0, kind: p.act, perfect: false })
    }
    if (k >= 1) { p.act = null; p.y = 0; p.vx = p.vz = 0; this.emit('land', { p }) }
  }

  separate() {
    const all = this.onCourt()
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j]
      if (a.act === 'dunk' || a.act === 'layup' || b.act === 'dunk' || b.act === 'layup') continue
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz)
      if (d >= 0.62 || d === 0) continue
      const push = (0.62 - d) / 2 / d
      // The ball handler is harder to shove, so a defender can't bulldoze them out of position.
      const wa = this.ball.holder === a ? 0.5 : 1, wb = this.ball.holder === b ? 0.5 : 1
      a.x -= dx * push * wa; a.z -= dz * push * wa; b.x += dx * push * wb; b.z += dz * push * wb
    }
  }

  holdBall(p) {
    const b = this.ball
    const c = Math.cos(p.face), s = Math.sin(p.face)
    if (p.act === 'shoot' || p.act === 'ft') {
      const k = clamp(p.t / 0.5, 0, 1)
      b.x = p.x + c * 0.28; b.z = p.z + s * 0.28; b.y = p.y + p.def.height * (0.6 + 0.52 * k)
    } else if (p.act === 'dunk' || p.act === 'layup') {
      const k = clamp(p.t / p.dur / 0.56, 0, 1)
      b.x = p.x + c * (0.3 + 0.1 * k); b.z = p.z + s * 0.3; b.y = p.y + 1 + k * (p.act === 'dunk' ? 1.55 : 1.35)
    } else if (this.phase === 'ft') {
      // Bouncing at the line while getting ready.
      b.x = p.x + c * 0.4; b.z = p.z + 0.15; b.y = 0.12 + Math.abs(Math.cos(this.time * 5.5)) * 0.85
    } else {
      p.bounce = (p.bounce || 0) + (1 / 60) * (1.9 + Math.hypot(p.vx, p.vz) * 0.22)
      const k = Math.abs(Math.cos(p.bounce * Math.PI))
      b.x = p.x + c * 0.34 - s * 0.3; b.z = p.z + s * 0.34 + c * 0.3; b.y = 0.12 + Math.pow(k, 0.8) * 0.82
    }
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
      const side = q.team === this.human ? this.tune.youSteal * 1.3 : this.human == null ? 1 : this.tune.cpuSteal
      if (this.random() < clamp((0.1 + (q.def.stl - b.last.def.pas) / 220) * side, 0.02, 0.5)) {
        q.stats.stl++; b.last.stats.tov++
        this.emit('steal', { p: q })
        this.assistBy = null
        return this.give(q)
      }
    }
    // Steer onto the receiver for the last stretch, so a pass to a running teammate arrives.
    const left = Math.max(0.05, b.T - b.age)
    if (left < 0.3 && this.court[to.team].includes(to)) { b.vx += ((to.x - b.x) / left - b.vx) * 0.25; b.vz += ((to.z - b.z) / left - b.vz) * 0.25 }
    if (b.age >= b.T * 0.9 && Math.hypot(to.x - b.x, to.z - b.z) < 0.8) {
      to.ai.expect = false
      const passer = b.tip ? null : b.last
      if (to.act && to.act !== 'move') to.act = null
      this.give(to)
      this.assistBy = passer; this.assistAt = this.time
      this.emit('catch', { p: to })
      return
    }
    if (b.age > b.T + 0.25 || b.y < 0.15) Object.assign(b, { state: 'loose', lock: 0, live: false, vx: b.vx * 0.5, vz: b.vz * 0.5 })
  }

  stepShot(dt) {
    const b = this.ball, p = b.shooter
    b.age += dt
    if (b.age < b.T) return
    b.shooterTeam = p.team
    if (b.make) {
      this.addPoints(p, b.points); p.stats.fgm++
      if (b.points === 3) p.stats.tpm++
      if (b.assist) b.assist.stats.ast++
      Object.assign(b, { x: b.tx, z: b.tz, y: COURT.rimY - 0.1, state: 'dead', vx: 0, vy: 0, vz: 0 })
      this.emit('score', { p, points: b.points, kind: b.kind, perfect: b.perfect, buzzer: b.buzzer, andOne: !!b.fouled })
      if (b.fouled) this.freeThrows(p, 1)
      else this.inbound(this.other(p.team), { x: COURT.rimX * 1.05 * dirOf(p.team), z: 1.2 }, { wait: 1.25 })
    } else if (b.fouled) {
      this.emit('miss', { p })
      this.freeThrows(p, b.points)
    } else {
      this.emit('miss', { p })
      this.shotClock = 14
      this.bounceOff(p.team)
      b.shooterTeam = p.team
    }
  }
}
