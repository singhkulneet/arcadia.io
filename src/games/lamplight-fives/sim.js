// Lamplight Fives: the match itself. No drawing and no browser in here, so node can play whole games in tests.
// x runs goal to goal, z across, y up, in metres. Team 0 attacks +x. The cage walls keep the ball in play.

export const PITCH = { L: 19, W: 12, goalW: 2.1, goalH: 2.05, area: 5.5, spot: 6.5, wallH: 6 }
export const BALL_R = 0.12
const { L, W } = PITCH
const G = 14

// Fun, Hard, Brutal. The shell blends the steps between.
export const TUNING = [
  { cpuSpeed: 0.86, cpuThink: 0.5, cpuShotErr: 0.17, cpuPassErr: 0.1, cpuTackleRate: 0.35, cpuTackleWin: 0.55, cpuPress: 0, cpuKeepReact: 0.4, cpuKeepReach: 0.78, cpuRange: 10,
    cpuSkill: 0, cpuLob: 0.15, myKeepReact: 0.15, myKeepReach: 1.1, myShotErr: 0.03, myTackleWin: 1.35, mateTackle: 0.7, autoTackle: 1, aimAssist: 1 },
  { cpuSpeed: 0.99, cpuThink: 0.27, cpuShotErr: 0.07, cpuPassErr: 0.045, cpuTackleRate: 1.3, cpuTackleWin: 1, cpuPress: 7, cpuKeepReact: 0.24, cpuKeepReach: 1.04, cpuRange: 13,
    cpuSkill: 0.5, cpuLob: 0.3, myKeepReact: 0.22, myKeepReach: 1, myShotErr: 0.055, myTackleWin: 1, mateTackle: 0.7, autoTackle: 0, aimAssist: 0.45 },
  { cpuSpeed: 1.02, cpuThink: 0.18, cpuShotErr: 0.05, cpuPassErr: 0.02, cpuTackleRate: 1.5, cpuTackleWin: 1.2, cpuPress: 12, cpuKeepReact: 0.17, cpuKeepReach: 1.12, cpuRange: 15,
    cpuSkill: 0.9, cpuLob: 0.3, myKeepReact: 0.24, myKeepReach: 0.97, myShotErr: 0.075, myTackleWin: 0.85, mateTackle: 0.6, autoTackle: 0, aimAssist: 0 },
]
/** t 0..2, for tests and old shells. */
export function tuning(t) {
  const a = TUNING[Math.min(1, Math.floor(t))], b = TUNING[Math.min(2, Math.floor(t) + 1)], k = Math.min(2, t) - Math.min(1, Math.floor(t)), out = {}
  for (const key in a) out[key] = a[key] + (b[key] - a[key]) * k
  return out
}

export const IDLE = { x: 0, z: 0, sprint: false, pass: false, shoot: false, skill: false }
export const dirOf = team => team === 0 ? 1 : -1
const clamp = (v, a, b) => v < a ? a : v > b ? b : v
const hyp = Math.hypot

/** Distance from point p to the segment a-b, on the ground. */
function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, len = dx * dx + dz * dz
  const t = len > 1e-9 ? clamp(((px - ax) * dx + (pz - az) * dz) / len, 0, 1) : 0
  return hyp(px - ax - dx * t, pz - az - dz * t)
}

// Where each role stands at a kick-off, for a team attacking +x.
const KICKOFF = { GK: [-L + 0.7, 0], AN: [-9, 0], LW: [-3.2, -6], RW: [-3.2, 6], PV: [-3.6, 0] }
const newStats = () => ({ shots: 0, onTarget: 0, saves: 0, tackles: 0, passes: 0, fouls: 0, poss: 0 })

export class Sim {
  /** teams: two of { ...club, squad: [five players, keeper first] }. human: 0 or null. decide: a drawn game goes to next goal wins. */
  constructor({ teams, halfSec = 120, tune = tuning(0), human = null, random = Math.random, decide = false, kick = 0, grip = 1 }) {
    this.grip = grip // how much the turf slows a rolling ball: under 1 on a wet night, over 1 in snow
    this.teams = teams; this.tune = tune; this.human = human; this.rand = random; this.decide = decide
    this.halfSec = halfSec; this.half = 1; this.clock = halfSec; this.time = 0
    this.score = [0, 0]; this.stats = [newStats(), newStats()]; this.goals = []; this.events = []
    this.sudden = false; this.suddenT = 0; this.firstKick = kick
    this.all = [[], []]; this.players = []
    for (const team of [0, 1]) teams[team].squad.forEach((def, i) => {
      const p = { team, i, def, role: def.role, x: 0, z: 0, vx: 0, vz: 0, px: 0, pz: 0, face: 0, act: null, t: 0, dur: 0, stamina: 1, tired: false, cool: 0, stun: 0, tackleCd: 0,
        thinkT: 0, plan: null, job: 'shape', tx: 0, tz: 0, run: false, spot: null, spotT: 0, mark: null, charge: 0, holdT: 0, reactT: 0, seen: -1, idleT: 0, diveDir: 0, diveY: 0, kickPow: 0, dodge: 0, skillCd: 0, tried: -1,
        stats: { goals: 0, shots: 0, assists: 0, tackles: 0, saves: 0, passes: 0 } }
      this.all[team].push(p); this.players.push(p)
    })
    this.swapped = this.all[1].concat(this.all[0])
    this.ball = { x: 0, y: BALL_R, z: 0, vx: 0, vy: 0, vz: 0, px: 0, py: BALL_R, pz: 0, owner: null, held: false, last: null, prev: null, prevT: 0, shot: null, passTo: null, id: 0, slowT: 0, spin: 0, back: false }
    this.ctl = human == null ? null : this.all[human][4]
    this.side = kick; this.brainT = 0; this.buf = null; this.lock = false; this.was = { pass: false, shoot: false, skill: false }; this.passT = -1; this.pressCall = 0; this.stick = { x: 0, z: 0 }
    this.kickoff(kick)
  }

  /** The numbers a side plays by: the computer's, or the ones that help the player's team. */
  P(team) {
    const t = this.tune
    if (team === this.human) return { speed: 1, think: 0.3, shotErr: t.myShotErr, passErr: 0.03, tackleRate: t.mateTackle, tackleWin: t.myTackleWin, press: 0, keepReact: t.myKeepReact, keepReach: t.myKeepReach, range: 11, skill: 0, lob: 0.3 }
    return { speed: t.cpuSpeed, think: t.cpuThink, shotErr: t.cpuShotErr, passErr: t.cpuPassErr, tackleRate: t.cpuTackleRate, tackleWin: t.cpuTackleWin, press: t.cpuPress, keepReact: t.cpuKeepReact, keepReach: t.cpuKeepReach, range: t.cpuRange, skill: t.cpuSkill || 0, lob: t.cpuLob || 0 }
  }

  emit(type, more) { this.events.push({ type, ...more }) }
  gauss() { return (this.rand() + this.rand() + this.rand() - 1.5) * 1.15 }
  topSpeed(p) { return (4.7 + p.def.pace * 0.028) * this.P(p.team).speed }

  // ---- restarts
  kickoff(team) {
    const b = this.ball
    for (const p of this.players) {
      const d = dirOf(p.team), [x, z] = KICKOFF[p.role]
      p.x = x * d; p.z = z * d; p.vx = p.vz = 0; p.face = d > 0 ? 0 : Math.PI
      p.act = null; p.stun = 0; p.cool = 0; p.charge = 0; p.dodge = 0; p.plan = null; p.thinkT = 0.5 + this.rand() * 0.3; p.spot = null; p.job = 'shape'; p.tx = p.x; p.tz = p.z
      p.px = p.x; p.pz = p.z
    }
    const taker = this.all[team][4]
    taker.x = -0.45 * dirOf(team); taker.z = 0; taker.px = taker.x; taker.tx = taker.x
    Object.assign(b, { vx: 0, vy: 0, vz: 0, y: BALL_R, owner: taker, held: false, last: taker, prev: null, shot: null, passTo: null, slowT: 0 })
    this.carry(); b.px = b.x; b.py = b.y; b.pz = b.z
    this.side = team; this.phase = 'kickoff'; this.wait = 1.5; this.buf = null; this.passT = -1; b.spin = 0; b.back = false; this.cut = (this.cut || 0) + 1
    if (team === this.human) this.ctl = taker
    else if (this.human != null) this.ctl = this.all[this.human][4]
    this.emit('kickoff', { team })
  }

  /** A free kick where the foul was, or a penalty from the spot. */
  setPiece(taker, fouler, penalty) {
    const b = this.ball, d = dirOf(taker.team)
    if (penalty) { taker.x = (L - PITCH.spot) * d - 0.45 * d; taker.z = 0; taker.face = d > 0 ? 0 : Math.PI }
    taker.vx = taker.vz = 0; taker.stun = 0; taker.act = null; taker.charge = 0
    Object.assign(b, { owner: taker, held: false, vx: 0, vy: 0, vz: 0, last: taker, prev: null, shot: null, passTo: null })
    this.carry()
    this.side = taker.team; this.phase = 'setpiece'; this.wait = 1.5; this.penalty = !!penalty; this.buf = null
    if (taker.team === this.human) this.ctl = taker
    let n = 0
    for (const p of this.players) {
      p.plan = null; p.thinkT = 0.25 + this.rand() * 0.2; p.tx = p.x; p.tz = p.z
      if (p === taker || p.role === 'GK') continue
      if (penalty) { n++; p.tx = b.x - d * (5 + (n % 2)); p.tz = (n % 2 ? 1 : -1) * (2 + n * 1.1) } // everyone waits behind the ball
      else if (p.team !== taker.team) {
        const dx = p.x - b.x, dz = p.z - b.z, dist = hyp(dx, dz) || 1
        if (dist < 4.2) { p.tx = clamp(b.x + dx / dist * 4.2, -L + 0.5, L - 0.5); p.tz = clamp(b.z + dz / dist * 4.2, -W + 0.5, W - 0.5) }
      }
    }
    this.stats[fouler.team].fouls++
    this.emit(penalty ? 'penalty' : 'foul', { p: fouler, taker })
  }

  nextHalf() {
    if (this.phase !== 'half') return
    this.half = 2; this.clock = this.halfSec
    this.kickoff(1 - this.firstKick)
  }

  // ---- one step
  step(dt, input = IDLE) {
    this.time += dt
    const b = this.ball
    b.px = b.x; b.py = b.y; b.pz = b.z
    for (const p of this.players) { p.px = p.x; p.pz = p.z; p.cool -= dt; p.tackleCd -= dt; p.skillCd -= dt; if (p.dodge > 0) p.dodge -= dt; if (p.stun > 0) p.stun -= dt }
    if (this.phase === 'over' || this.phase === 'half') return
    if (this.phase === 'kickoff' || this.phase === 'setpiece') {
      for (const p of this.players) { if (p !== b.owner) this.walk(p, dt, 9) }
      this.carry()
      this.readEdges(input)
      if ((this.wait -= dt) <= 0) { this.phase = 'live'; this.emit('whistle', {}) }
      return
    }
    if (this.phase === 'goal') {
      for (const p of this.players) { p.vx *= 0.9; p.vz *= 0.9; p.t += dt }
      this.flight(dt)
      if ((this.wait -= dt) <= 0) {
        if (this.sudden) { this.phase = 'over'; this.emit('final', {}) } else this.kickoff(1 - this.lastGoal)
      }
      return
    }
    // live
    if (this.sudden) this.suddenT += dt
    else this.clock -= dt
    this.pressCall -= dt
    this.stats[this.side].poss += dt
    if ((this.brainT -= dt) <= 0) { this.brainT = 0.15; this.assign() }
    // Take turns at going first, so neither side gets the first touch every time.
    const order = (this.turn = !this.turn) ? this.players : this.swapped
    for (const p of order) {
      if (p.role === 'GK') this.keeper(p, dt)
      else if (p === this.ctl) this.control(p, input, dt)
      else this.job(p, dt)
    }
    this.readEdges(input)
    for (const p of order) this.move(p, dt)
    this.apart()
    if (b.owner) this.carry()
    else { this.flight(dt); if (this.phase === 'live') this.pickup() }
    if (this.phase !== 'live') return
    if (!this.sudden && this.clock <= 0) {
      this.clock = 0
      if (this.half === 1) { this.phase = 'half'; this.emit('half', {}) }
      else if (this.decide && this.score[0] === this.score[1]) {
        this.sudden = true; this.suddenT = 0; this.emit('sudden', {}); this.kickoff(this.firstKick)
      } else { this.phase = 'over'; this.emit('final', {}) }
    }
  }

  readEdges(input) { this.was.pass = !!input.pass; this.was.shoot = !!input.shoot; this.was.skill = !!input.skill; if (!input.shoot) this.lock = false }

  // ---- who does what
  assign() {
    const b = this.ball, owner = b.owner
    const side = owner ? owner.team : this.side
    this.side = side
    for (const team of [0, 1]) {
      const out = this.all[team].slice(1), P = this.P(team)
      const bx = b.x + b.vx * 0.3, bz = b.z + b.vz * 0.3
      const byBall = out.slice().sort((p, q) => hyp(p.x - bx, p.z - bz) / this.topSpeed(p) - hyp(q.x - bx, q.z - bz) / this.topSpeed(q))
      for (const p of out) { p.job = 'shape'; p.mark = null }
      if (side === team) {
        for (const p of out) p.job = p === owner ? 'carry' : 'support'
        if (!owner) (b.passTo && b.passTo.team === team && b.passTo.role !== 'GK' ? b.passTo : byBall[0]).job = 'fetch'
        continue
      }
      // Without the ball: one closes down, one may cover, the rest pick up a runner each.
      const free = byBall.filter(p => p !== this.ctl)
      const mine = team === this.human
      const loose = !owner || owner.role === 'GK' && b.held
      if (loose) { if (!owner && (!mine || hyp(this.ctl.x - bx, this.ctl.z - bz) > 6)) free[0].job = 'fetch' }
      else if (mine) free[0].job = this.pressCall > 0 ? 'press' : 'cover' // the player closes down; a team mate jockeys just behind, or goes in when called
      else {
        free[0].job = 'press'
        if (P.press > 0 && free[1] && hyp(free[1].x - b.x, free[1].z - b.z) < P.press) free[1].job = 'cover'
      }
      const d = dirOf(team), gx = -L * d
      const runners = this.all[1 - team].slice(1).filter(a => a !== owner).sort((p, q) => Math.abs(p.x - gx) - Math.abs(q.x - gx))
      const markers = free.filter(p => p.job === 'shape')
      for (const a of runners) {
        let best = null, bd = 1e9
        for (const m of markers) { if (m.mark) continue; const dd = hyp(m.x - a.x, m.z - a.z); if (dd < bd) { bd = dd; best = m } }
        if (best) { best.mark = a; best.job = 'mark' }
      }
    }
  }

  nearestOpp(team, x, z, skipKeeper = true) {
    let best = 1e9, who = null
    for (const o of this.all[1 - team]) { if (skipKeeper && o.role === 'GK') continue; const d = hyp(o.x - x, o.z - z); if (d < best) { best = d; who = o } }
    this.nearWho = who
    return best
  }
  /** How close the nearest opponent stands to the line from a to b. */
  lane(team, ax, az, bx, bz, keeperToo = false) {
    let best = 1e9
    for (const o of this.all[1 - team]) { if (o.role === 'GK' && !keeperToo) continue; const d = segDist(o.x, o.z, ax, az, bx, bz); if (d < best) best = d }
    return best
  }

  job(p, dt) {
    const b = this.ball, d = dirOf(p.team), P = this.P(p.team), gx = -L * d
    p.run = false
    switch (p.job) {
      case 'carry':
        if (b.owner === p) return this.carrier(p, dt, P)
        p.tx = b.x; p.tz = b.z // just played it: follow the ball until the next look around
        break
      case 'fetch': {
        const t = Math.min(0.7, hyp(p.x - b.x, p.z - b.z) / 9)
        p.tx = b.x + b.vx * t; p.tz = b.z + b.vz * t; p.run = true
        // A ball dropping near goal can be met first time.
        if (!b.owner && b.y > 0.45 && b.y < 2.2 && p.cool <= 0 && !p.act && p.stun <= 0 && b.last && b.last.team === p.team && b.last !== p && hyp(b.x - p.x, b.z - p.z) < 0.95 && hyp(L * d - p.x, p.z) < 10) {
          if (p.tried !== b.id) { p.tried = b.id; p.meet = this.rand() < 0.3 + P.lob * 0.5 }
          if (p.meet) return this.firstTime(p, 0.6)
        }
        break
      }
      case 'support': {
        if ((p.spotT -= dt) <= 0 || !p.spot) { p.spotT = 0.35 + this.rand() * 0.2; p.spot = this.supportSpot(p) }
        p.tx = p.spot[0]; p.tz = p.spot[1]; p.run = hyp(p.tx - p.x, p.tz - p.z) > 5
        break
      }
      case 'press': case 'cover': {
        const o = b.owner
        if (p.job === 'press' || p.team === this.human) {
          const ox = o ? o.x + o.vx * 0.2 : b.x, oz = o ? o.z + o.vz * 0.2 : b.z
          const gd = hyp(gx - ox, -oz) || 1, back = p.job === 'press' ? 0.5 : 1.7
          p.tx = ox + (gx - ox) / gd * back; p.tz = oz + (-oz) / gd * back
          const dist = hyp(p.x - b.x, p.z - b.z)
          p.run = dist > 2.5
          if (o && o.team !== p.team && !b.held && dist < 1.5 && p.tackleCd <= 0 && this.rand() < P.tackleRate * (p.team === this.human && p.job === 'press' ? 0.5 : 1) * dt) {
            const tl = hyp(b.x - p.x, b.z - p.z) || 1, behind = ((b.x - p.x) * Math.cos(o.face) + (b.z - p.z) * Math.sin(o.face)) / tl > 0.5
            if (!behind || this.rand() < 0.03) this.startTackle(p, b.x - p.x, b.z - p.z)
          } else if (o && o.team !== p.team && !b.held && !(o.dodge > 0) && dist < 0.7 && !p.act && p.stun <= 0 && this.rand() < P.tackleRate * 0.7 * dt) this.poke(p, o)
        } else {
          const gd = hyp(gx - b.x, b.z) || 1
          p.tx = b.x + (gx - b.x) / gd * 3.6; p.tz = b.z - b.z / gd * 3.6; p.run = true
        }
        break
      }
      case 'mark': {
        const a = p.mark, ax = a.x + a.vx * 0.2, az = a.z + a.vz * 0.2
        p.tx = ax + (gx - ax) * 0.24 + (b.x - ax) * 0.1; p.tz = az + (0 - az) * 0.2 + (b.z - az) * 0.1
        p.run = hyp(p.tx - p.x, p.tz - p.z) > 4
        break
      }
      default: {
        const [x, z] = KICKOFF[p.role]
        p.tx = clamp(x * d + b.x * 0.5, -L + 3, L - 3); p.tz = z * d * 0.8 + b.z * 0.2
      }
    }
    this.steer(p)
  }

  /** Turn "go to tx, tz" into a wanted velocity. */
  steer(p, top) {
    const dx = p.tx - p.x, dz = p.tz - p.z, dist = hyp(dx, dz)
    let v = (top || this.topSpeed(p)) * (p.run && !p.tired ? 1.28 : 0.92)
    if (dist < 1.2) v *= dist / 1.2
    p.wx = dist > 0.02 ? dx / dist * v : 0; p.wz = dist > 0.02 ? dz / dist * v : 0
    p.sprinting = p.run && !p.tired && dist > 1.2
  }
  walk(p, dt, speed) { p.run = false; this.steer(p, speed); p.sprinting = false; this.move(p, dt) }

  supportSpot(p) {
    const b = this.ball, d = dirOf(p.team), adv = b.x * d, bz = b.z * d
    let ax, az
    if (p.role === 'AN') { ax = clamp(adv - 7, -L + 5, L - 12); az = bz * 0.3 }
    else if (p.role === 'PV') { ax = clamp(adv + 7.5, 0, L - 3.2); az = clamp(-bz * 0.4, -4, 4) }
    else { ax = clamp(adv + 2.5, -L + 6, L - 3.5); az = (p.role === 'LW' ? -6.8 : 6.8) + bz * 0.12 }
    const owner = b.owner && b.owner.team === p.team ? b.owner : null, fx = owner ? owner.x : b.x, fz = owner ? owner.z : b.z
    let best = null, bs = -1e9
    for (let i = 0; i < 6; i++) {
      const ang = this.rand() * 6.283, rad = i ? 0.8 + this.rand() * 2.6 : 0
      const x = clamp((ax + Math.cos(ang) * rad) * d, -L + 1, L - 1), z = clamp((az + Math.sin(ang) * rad) * d, -W + 1, W - 1)
      const s = Math.min(this.nearestOpp(p.team, x, z), 5) * 0.5 + Math.min(this.lane(p.team, fx, fz, x, z), 2.5) * 0.8 - rad * 0.25 - (hyp(x - fx, z - fz) < 4 ? 1.5 : 0)
        - (p.spot ? hyp(x - p.spot[0], z - p.spot[1]) * 0.12 : 0)
      if (s > bs) { bs = s; best = [x, z] }
    }
    return best
  }

  // ---- the computer on the ball
  carrier(p, dt, P) {
    const b = this.ball, d = dirOf(p.team), gx = L * d
    if ((p.thinkT -= dt) <= 0 || !p.plan) {
      p.thinkT = P.think * (0.7 + this.rand() * 0.6)
      const dG = hyp(gx - p.x, p.z), nd = this.nearestOpp(p.team, p.x, p.z), near = this.nearWho
      // Hounded for a while: get rid of it.
      p.pressT = nd < 1.4 ? (p.pressT || 0) + P.think : 0
      const hurry = Math.min(1, p.pressT * 0.35)
      if (dG < P.range) {
        const open = this.lane(p.team, p.x, p.z, gx, 0), angle = Math.abs(p.z) / Math.max(1, Math.abs(gx - p.x))
        const q = (1 - dG / P.range) * 0.7 + Math.min(open, 1.5) / 1.5 * 0.35 - Math.min(1, angle * 0.25) * 0.3 + (nd < 1.6 ? 0.1 : 0) + hurry * 0.3 - (open < 0.6 ? 0.7 : 0) + (this.penalty ? 2 : 0)
        if (q > 0.4 + this.rand() * 0.25) {
          const k = this.all[1 - p.team][0]
          const tz = (k.z >= 0 ? -1 : 1) * (PITCH.goalW - 0.45) * (0.55 + this.rand() * 0.45)
          return this.shoot(p, tz, 0.3 + this.rand() * 1.2, 0.55 + this.rand() * 0.45, P.shotErr, this.rand() < 0.3 ? -(Math.sign(tz) || 1) * d * 0.3 : 0)
        }
      }
      this.penalty = false
      if (P.skill > 0 && near && nd < 1.4 && p.skillCd <= 0 && !p.tired && (near.x - p.x) * d > 0.2 && this.rand() < P.skill * 0.3) {
        // Past the tackler on the open side, then on towards goal.
        const side = (near.z - p.z) > 0 ? -1 : 1
        this.startSkill(p, d * 0.8, side * 0.6); p.skillCd = 3.5
        p.plan = { dx: d * 0.9, dz: side * 0.25, sprint: true }; p.thinkT = 0.3
        return this.steer(p)
      }
      let best = null, bs = -1e9
      for (const m of this.all[p.team]) {
        if (m === p || m.role === 'GK') continue
        const dist = hyp(m.x - p.x, m.z - p.z), lane = this.lane(p.team, p.x, p.z, m.x, m.z), open = this.nearestOpp(p.team, m.x, m.z)
        const prog = (m.x - p.x) * d
        const s = prog * 0.05 + Math.min(open, 5) * 0.06 + (lane > 1.1 ? 0.1 : -0.6) + this.rand() * 0.15 + (nd < 2.2 ? 0.35 : prog < -3 ? -0.2 : 0) + hurry - (dist < 3 ? 0.3 : 0) - (dist > 17 ? 0.3 : 0)
        if (s > bs) { bs = s; best = m }
      }
      const ds = 0.5 + Math.min(nd, 5) * 0.07
      // Out wide and deep: look for a head in front of goal.
      if (Math.abs(p.z) > 4.5 && (gx - p.x) * d < 8 && this.rand() < 0.15 + P.lob * 0.5) {
        const m = this.all[p.team].find(q => q !== p && q.role !== 'GK' && hyp(gx - q.x, q.z) < 7 && Math.abs(q.z) < 3.5)
        if (m) return this.through(p, m, P.passErr + 0.02)
      }
      if (best && bs > ds) {
        const ahead = (best.x - p.x) * d, tight = this.lane(p.team, p.x, p.z, best.x, best.z) < 1.5
        if (ahead > 5 && hyp(gx - best.x, best.z) < 15 && this.nearestOpp(p.team, best.x + d * 3, best.z) > 2.5 && this.rand() < P.lob * (tight ? 0.8 : 0.2)) return this.through(p, best, P.passErr + 0.02)
        return this.pass(p, best, P.passErr)
      }
      // Run at goal, leaning away from whoever is closest.
      let dx = gx - d * 3 - p.x, dz = -p.z * 0.6
      const len = hyp(dx, dz) || 1; dx /= len; dz /= len
      if (near && nd < 3.5) {
        const ox = near.x - p.x, oz = near.z - p.z, ahead = ox * dx + oz * dz
        if (ahead > -0.5) { const s = (-dz * ox + dx * oz) > 0 ? -1 : 1, k = (1 - nd / 3.5) * 1.5, ex = -dz * s * k, ez = dx * s * k; dx += ex; dz += ez }
      }
      if (Math.abs(p.z) > W - 2 && dz * p.z > 0) dz = -dz * 0.5
      const l2 = hyp(dx, dz) || 1
      p.plan = { dx: dx / l2, dz: dz / l2, sprint: nd > 3 }
    }
    p.tx = p.x + p.plan.dx * 5; p.tz = p.z + p.plan.dz * 5; p.run = p.plan.sprint
    this.steer(p)
  }

  // ---- kicks
  kick(p, dx, dz, speed, vy, kind, fromY) {
    const b = this.ball, len = hyp(dx, dz) || 1
    dx /= len; dz /= len
    const fromHands = b.held
    b.owner = null; b.held = false
    b.x = clamp(p.x + dx * 0.5, -L + BALL_R, L - BALL_R); b.z = clamp(p.z + dz * 0.5, -W + BALL_R, W - BALL_R); b.y = fromHands ? 1.2 : fromY || BALL_R
    b.vx = dx * speed; b.vz = dz * speed; b.vy = vy
    b.px = b.x; b.py = b.y; b.pz = b.z
    b.id++; b.slowT = 0; b.spin = 0; b.back = false
    if (b.last && b.last !== p && b.last.team === p.team) { b.prev = b.last; b.prevT = this.time }
    b.last = p
    p.cool = 0.4; p.act = fromHands ? 'throw' : 'kick'; p.t = 0; p.dur = 0.34; p.kickPow = clamp(speed / 28, 0.2, 1); p.face = Math.atan2(dz, dx); p.charge = 0; p.plan = null
    this.emit('kick', { p, kind, speed })
  }

  pass(p, m, err = 0.03) {
    const dist0 = hyp(m.x - p.x, m.z - p.z), speed = clamp(7.5 + dist0 * 0.8, 9, 20), t = dist0 / speed * 0.85
    let dx = m.x + m.vx * t - p.x, dz = m.z + m.vz * t - p.z
    const a = this.gauss() * err * (1.5 - p.def.pass / 100), c = Math.cos(a), s = Math.sin(a)
    ;[dx, dz] = [dx * c - dz * s, dx * s + dz * c]
    this.kick(p, dx, dz, speed, this.ball.held ? 2.6 : 0, 'pass')
    this.ball.passTo = m; this.ball.shot = null
    this.stats[p.team].passes++; p.stats.passes++
    if (p.team === this.human && m.role !== 'GK') { this.ctl = m; m.charge = 0 }
  }

  /** tz, ty: where on the goal line to aim. power 0..1. */
  shoot(p, tz, ty, power, err, curl = 0, y0 = BALL_R) {
    const b = this.ball, d = dirOf(p.team), gx = L * d
    let dx = gx - b.x, dz = tz - b.z
    const dist = hyp(dx, dz) || 1, speed = 15 + power * 12 + p.def.shot * 0.035, T = dist / speed
    const a = this.gauss() * err * (1.55 - p.def.shot / 100), c = Math.cos(a), s = Math.sin(a)
    ;[dx, dz] = [dx * c - dz * s, dx * s + dz * c]
    // A curled shot starts outside its target and comes back in.
    if (curl) { const turn = -curl * T * 0.42, c2 = Math.cos(turn), s2 = Math.sin(turn); [dx, dz] = [dx * c2 - dz * s2, dx * s2 + dz * c2] }
    const vy = Math.max(y0 > 0.5 ? -6 : 0, ((ty - y0) / T + 0.5 * G * T) * (1 + this.gauss() * err * 1.5))
    this.kick(p, dx, dz, speed, vy, 'shot', y0)
    b.spin = curl
    b.shot = { team: p.team, by: p, dist: hyp(gx - p.x, p.z), on: false, curl: Math.abs(curl) > 0.2 }
    b.passTo = null
    this.stats[p.team].shots++; p.stats.shots++
    this.penalty = false
  }

  /** A lofted ball into the space ahead of a team mate, for them to run on to. */
  through(p, m, err = 0.04) {
    const b = this.ball, d = dirOf(p.team)
    // From out wide to someone in front of goal it is a cross, dropped on their head. Otherwise it leads them.
    const cross = Math.abs(p.z) > 3.5 && hyp(L * d - m.x, m.z) < 8
    const lead = cross ? 0.6 : clamp(m.vx * d > 1 ? 5 : 3.5, 0, Math.max(0, L - 2.6 - m.x * d))
    const tx = m.x + d * lead + m.vx * 0.4, tz = clamp(m.z + m.vz * 0.4 - Math.sign(m.z) * Math.min(1.5, Math.abs(m.z) * 0.2), -W + 1, W - 1)
    let dx = tx - p.x, dz = tz - p.z
    const dist = hyp(dx, dz) || 1, T = clamp(dist / 12, 0.6, 1.25)
    const a = this.gauss() * err * (1.5 - p.def.pass / 100), c = Math.cos(a), s = Math.sin(a)
    ;[dx, dz] = [dx * c - dz * s, dx * s + dz * c]
    this.kick(p, dx, dz, dist / T * 1.08, 0.5 * G * T, 'lob')
    b.passTo = m; b.shot = null; b.back = true
    this.stats[p.team].passes++; p.stats.passes++
    if (p.team === this.human && m.role !== 'GK') { this.ctl = m; m.charge = 0 }
  }

  /** Meet a ball in the air with a volley or a header, without bringing it down first. */
  firstTime(p, power, sz = 0) {
    const b = this.ball, head = b.y > 1.2, P = this.P(p.team), mine = p.team === this.human
    const keeper = this.all[1 - p.team][0], wide = PITCH.goalW - 0.5
    const tz = Math.abs(sz) > 0.35 ? Math.sign(sz) * wide : (keeper.z >= 0 ? -1 : 1) * wide * (mine ? Math.max(0.5, this.tune.aimAssist) : 0.5 + this.rand() * 0.5)
    const y0 = b.y
    b.x = p.x; b.z = p.z
    this.shoot(p, tz, head ? 0.5 : 0.4 + power * 0.9, head ? 0.25 : 0.5 + power * 0.5, P.shotErr * (head ? 1.5 : 1.9) + 0.02, 0, y0)
    p.act = head ? 'head' : 'kick'; p.dur = head ? 0.5 : 0.34
    b.shot.first = head ? 'header' : 'volley'
    this.emit('first', { p, head })
  }

  /** A quick step away from a tackler. For a moment a slide will not win the ball. */
  startSkill(p, sx, sz) {
    let dx = sx, dz = sz
    if (hyp(dx, dz) < 0.3) {
      // No direction given: go past whoever is nearest, on the open side.
      this.nearestOpp(p.team, p.x, p.z)
      const near = this.nearWho, fx = Math.cos(p.face), fz = Math.sin(p.face)
      const side = near && -fz * (near.x - p.x) + fx * (near.z - p.z) > 0 ? -1 : 1
      dx = fx * 0.7 - fz * side; dz = fz * 0.7 + fx * side
    }
    const len = hyp(dx, dz) || 1, v = this.topSpeed(p) * 1.5
    p.vx = dx / len * v; p.vz = dz / len * v; p.face = Math.atan2(dz, dx)
    p.dodge = 0.45; p.skillCd = 1.3; p.stamina = Math.max(0, p.stamina - 0.14); p.charge = 0
    p.act = 'skill'; p.t = 0; p.dur = 0.42
    this.emit('skill', { p })
  }

  // ---- the player's own footballer
  control(p, input, dt) {
    const b = this.ball, t = this.tune
    const len = hyp(input.x, input.z), k = len > 1 ? 1 / len : 1
    const sx = input.x * k, sz = input.z * k
    this.stick.x = sx; this.stick.z = sz
    const top = this.topSpeed(p) * (input.sprint && !p.tired ? 1.28 : 1)
    p.wx = sx * top; p.wz = sz * top; p.sprinting = !!input.sprint && !p.tired && len > 0.3
    const passDown = input.pass && !this.was.pass, passUp = !input.pass && this.was.pass, shootDown = input.shoot && !this.was.shoot, shootUp = !input.shoot && this.was.shoot
    const skillDown = input.skill && !this.was.skill
    if (this.buf && (this.buf.t -= dt) <= 0) this.buf = null
    if (b.owner === p) {
      if (this.buf) { const q = this.buf; this.buf = null; this.passT = -1; return q.pass ? this.humanPass(p, q.x, q.z) : this.humanShoot(p, q.power, sz) }
      // A tap passes along the ground as the button comes up. Held a moment longer, it is lofted over the top.
      if (passDown) this.passT = 0
      else if (this.passT >= 0 && input.pass && (this.passT += dt) >= 0.2) { this.passT = -1; return this.humanLob(p, sx, sz) }
      else if (this.passT >= 0 && passUp) { this.passT = -1; return this.humanPass(p, sx, sz) }
      else if (!input.pass) this.passT = -1
      if (skillDown && p.skillCd <= 0 && !p.tired && !p.act) return this.startSkill(p, sx, sz)
      if (input.shoot && !this.lock) { p.charge = Math.min(1.2, p.charge + dt / 0.8); if (p.charge >= 1.2) return this.humanShoot(p, 1, sz) }
      if (shootUp && p.charge > 0) return this.humanShoot(p, Math.min(1, p.charge), sz)
      return
    }
    this.passT = -1
    const ours = b.owner ? b.owner.team === p.team : this.side === p.team
    if (ours) {
      // A dropping ball, hit before it lands: hold or tap Shoot as it arrives.
      const power = this.buf && !this.buf.pass ? this.buf.power : input.shoot && !this.lock || shootUp ? p.charge : 0
      if (!b.owner && power > 0.1 && b.y > 0.45 && b.y < 2.3 && b.vy < 3 && p.cool <= 0 && !p.act && p.stun <= 0 && hyp(b.x - p.x, b.z - p.z) < 0.95 && hyp(L * dirOf(p.team) - p.x, p.z) < 14) {
        this.buf = null; this.lock = true
        return this.firstTime(p, Math.min(1, power), sz)
      }
      // The ball is on its way: a press now is played the moment it arrives.
      if (passDown) {
        const keeper = this.all[p.team][0]
        if (b.owner === keeper && b.held) keeper.holdT = 0
        else this.buf = { pass: true, t: 0.5, x: sx, z: sz }
      }
      if (input.shoot && !this.lock) p.charge = Math.min(1, p.charge + dt / 0.8)
      if (shootUp && p.charge > 0) { this.buf = { power: p.charge, t: 0.55 }; p.charge = 0 }
      return
    }
    p.charge = 0
    if (input.skill) this.pressCall = 0.35
    if (passDown) return this.switchPlayer()
    const o = b.owner, bd = hyp(b.x - p.x, b.z - p.z)
    if (shootDown && p.tackleCd <= 0 && !p.act) {
      this.lock = true
      return len > 0.3 && bd > 2.2 ? this.startTackle(p, sx, sz) : this.startTackle(p, b.x - p.x, b.z - p.z)
    }
    // On the easy steps a tackle goes in by itself when you run into the ball.
    if (t.autoTackle > 0.5 && o && o.team !== p.team && !b.held && bd < 1.15 && p.tackleCd <= 0 && !p.act && (bd < 0.8 || sx * (b.x - p.x) + sz * (b.z - p.z) > 0)) {
      const behind = (b.x - p.x) * Math.cos(o.face) + (b.z - p.z) * Math.sin(o.face) > 0.8
      if (!behind) this.startTackle(p, b.x - p.x, b.z - p.z)
    }
  }

  /** The team mate a pass would go to with the stick held this way, or null. */
  passTarget(p, sx, sz) {
    let dx = sx, dz = sz
    if (hyp(dx, dz) < 0.3) { dx = Math.cos(p.face); dz = Math.sin(p.face) }
    const len = hyp(dx, dz); dx /= len; dz /= len
    let best = null, bs = 0.15
    for (const m of this.all[p.team]) {
      if (m === p) continue
      const mx = m.x - p.x, mz = m.z - p.z, dist = hyp(mx, mz) || 1, cos = (mx * dx + mz * dz) / dist
      if (m.role === 'GK' && cos < 0.8) continue
      const s = cos - Math.abs(dist - 8) * 0.025 + Math.min(this.lane(p.team, p.x, p.z, m.x, m.z), 2) * 0.08
      if (s > bs) { bs = s; best = m }
    }
    return best
  }

  humanPass(p, sx, sz) {
    const best = this.passTarget(p, sx, sz)
    if (best) return this.pass(p, best, 0.03)
    let dx = sx, dz = sz
    if (hyp(dx, dz) < 0.3) { dx = Math.cos(p.face); dz = Math.sin(p.face) }
    this.kick(p, dx, dz, 13, 0, 'pass') // nobody that way: knock it on
    this.ball.shot = null
  }

  humanLob(p, sx, sz) {
    const best = this.passTarget(p, sx, sz)
    if (best && best.role !== 'GK') return this.through(p, best, 0.03)
    let dx = sx, dz = sz
    if (hyp(dx, dz) < 0.3) { dx = Math.cos(p.face); dz = Math.sin(p.face) }
    this.kick(p, dx, dz, 11, 6.5, 'lob') // nobody that way: chip it forward
    this.ball.shot = null; this.ball.back = true
  }

  humanShoot(p, power, sz) {
    const t = this.tune, keeper = this.all[1 - p.team][0], d = dirOf(p.team), wide = PITCH.goalW - 0.42
    const auto = (keeper.z * d >= 0 ? -1 : 1) * wide * d
    const tz = Math.abs(sz) > 0.35 ? Math.sign(sz) * wide : auto * t.aimAssist
    const speed = hyp(p.vx, p.vz) / 8
    // A gentle shot is placed: it bends in towards the far side of the goal.
    const curl = power < 0.55 ? -(Math.sign(tz) || 1) * d * (0.2 + (0.55 - power) * 0.6) : 0
    this.shoot(p, tz, 0.25 + power * power * 1.45 + (power > 0.97 ? 0.45 : 0), power, t.myShotErr * (1 + speed * 0.4), curl)
  }

  switchPlayer() {
    const b = this.ball
    let best = null, bd = 1e9
    for (const m of this.all[this.human]) {
      if (m === this.ctl || m.role === 'GK') continue
      const dd = hyp(m.x - b.x - b.vx * 0.3, m.z - b.z - b.vz * 0.3)
      if (dd < bd) { bd = dd; best = m }
    }
    if (best) { this.ctl.charge = 0; this.ctl = best; this.emit('switch', { p: best }) }
  }

  // ---- tackles
  /** Toe it away from a dribbler without going to ground. */
  poke(p, o) {
    // It runs on the way the tackler is facing, away from the dribbler.
    const b = this.ball, dx = Math.cos(p.face) + dirOf(p.team) * 0.6, dz = Math.sin(p.face), len = hyp(dx, dz) || 1
    o.stun = 0.3; o.charge = 0; o.cool = 0.5
    this.stats[p.team].tackles++; p.stats.tackles++
    b.owner = null; b.vx = dx / len * 5 + (this.rand() - 0.5) * 3; b.vz = dz / len * 5 + (this.rand() - 0.5) * 3; b.vy = 1.5
    b.last = p; b.shot = null; b.passTo = null; b.id++; p.cool = 0.15
    this.emit('tackle', { p, from: o, poke: true })
  }

  startTackle(p, dx, dz) {
    const len = hyp(dx, dz) || 1
    p.act = 'tackle'; p.t = 0; p.dur = 0.62; p.tdx = dx / len; p.tdz = dz / len; p.hit = false; p.tackleCd = p === this.ctl ? 0.9 : 1.7; p.face = Math.atan2(dz, dx); p.plan = null
    this.emit('slide', { p })
  }

  tackling(p, dt) {
    const b = this.ball, v = 9.5 * Math.max(0, 1 - p.t / 0.4)
    p.vx = p.tdx * v; p.vz = p.tdz * v
    if (p.hit || p.t > 0.36 || b.held || this.phase !== 'live') return
    const dist = hyp(b.x - p.x, b.z - p.z), o = b.owner
    if (dist > 0.85 || b.y > 0.7) return
    if (!o) { p.hit = true; if (p.cool <= 0) this.own(p); return }
    if (o.team === p.team) return
    p.hit = true
    const behind = p.tdx * Math.cos(o.face) + p.tdz * Math.sin(o.face) > 0.55 && (o.x - p.x) * Math.cos(o.face) + (o.z - p.z) * Math.sin(o.face) > 0
    const skill = (o.def.pace + o.def.pass) / 2
    const win = clamp((0.46 + (p.def.tackle - skill) / 100 * 0.8) * this.P(p.team).tackleWin, 0.1, 0.95) * (o.dodge > 0 ? 0.2 : 1)
    const r = this.rand()
    if (r < win && !(behind && this.rand() < 0.55)) {
      o.stun = 0.45; o.charge = 0
      this.stats[p.team].tackles++; p.stats.tackles++
      this.emit('tackle', { p, from: o })
      if (this.rand() < 0.65) this.own(p)
      else { b.owner = null; b.vx = p.tdx * 6 + (this.rand() - 0.5) * 4; b.vz = p.tdz * 6 + (this.rand() - 0.5) * 4; b.vy = 2; b.last = p; b.shot = null; b.passTo = null; b.id++; o.cool = 0.5; p.cool = 0.25 }
    } else if (o.dodge > 0) { p.stun = 0.6; this.emit('beat', { p: o, from: p }) }
    else if (behind ? this.rand() < 0.5 : this.rand() < 0.03) {
      const own = dirOf(p.team), inArea = hyp(o.x - -L * own, o.z) < PITCH.area
      p.stun = 0.5
      this.setPiece(o, p, inArea)
    } else p.stun = 0.25
  }

  // ---- keepers
  keeper(k, dt) {
    const b = this.ball, d = dirOf(k.team), gx = -L * d, P = this.P(k.team), keep = k.def.keep || 60
    const fade = this.sudden ? Math.max(0.4, 1 - this.suddenT / 80) : 1
    const reach = P.keepReach * fade
    k.sprinting = false
    if (b.owner === k) {
      k.wx = k.wz = 0; k.act = b.held ? 'hold' : k.act
      if ((k.holdT -= dt) <= 0) this.distribute(k)
      return
    }
    if (k.act === 'hold') k.act = null
    const free = !b.owner
    let threat = false
    const toward = -b.vx * d
    if (free && toward > 4 && this.phase === 'live') {
      // A good keeper reads the bend on a curled shot.
      let t = (k.x - b.x) / b.vx, vz = b.vz
      if (b.spin && t > 0 && t < 1.5) { const a = b.spin * t * 0.42, c = Math.cos(a), s = Math.sin(a), vx = b.vx * c - b.vz * s; vz = b.vx * s + b.vz * c; if (vx * b.vx > 0) t = (k.x - b.x) / vx }
      if (t > 0 && t < 1.5) {
        const zP = b.z + vz * t
        let yP = b.y + b.vy * t - 0.5 * G * t * t
        if (yP < BALL_R) yP = Math.min(0.8, BALL_R + (BALL_R - yP) * 0.35)
        if (Math.abs(zP) < PITCH.goalW + 1.1 && yP < PITCH.goalH + 0.9) {
          threat = true
          if (k.seen !== b.id) { k.seen = b.id; k.reactT = P.keepReact * (1.3 - keep / 200) }
          if ((k.reactT -= dt) <= 0) {
            const top = (5.4 + keep * 0.04) * reach
            const go = clamp((zP - k.z) / Math.max(t, 0.05), -top, top)
            k.wx = 0; k.wz = go; k.vz = go; k.vx *= 0.8
            if (Math.abs(zP - k.z) > 0.8 || k.act === 'dive') { if (k.act !== 'dive') { k.act = 'dive'; k.t = 0; k.dur = 0.7; k.diveDir = Math.sign(zP - k.z) || 1 } k.diveY = yP }
          } else { k.wx = k.wz = 0 }
        }
      }
    }
    if (!threat) {
      if (k.act === 'dive' && k.t > k.dur) k.act = null
      const dist = hyp(b.x - gx, b.z)
      k.tx = gx + d * clamp(dist * 0.09, 0.6, 1.7); k.tz = clamp(b.z * 0.3, -(PITCH.goalW - 0.5), PITCH.goalW - 0.5)
      k.run = false
      // Come and claim a slow ball in the area if nobody will beat the keeper to it.
      if (free && hyp(b.vx, b.vz) < 7 && dist < PITCH.area) {
        const mine = hyp(k.x - b.x, k.z - b.z)
        if (this.nearestOpp(k.team, b.x, b.z) > mine + 0.6 && !this.all[k.team].some(m => m !== k && hyp(m.x - b.x, m.z - b.z) < mine - 1)) { k.tx = b.x; k.tz = b.z; k.run = true }
      }
      if (k.act !== 'dive') this.steer(k, 4.6 * (k.run ? 1.1 : 1))
      else { k.wx = 0; k.wz = 0 }
    }
    if (free && k.cool <= 0 && this.phase === 'live') {
      const diving = k.act === 'dive'
      const flat = segDist(k.x, k.z, b.px, b.pz, b.x, b.z), high = Math.max(0, b.y - (diving ? 2.45 : 2.25) * (0.85 + reach * 0.15))
      const R = (0.5 + (diving ? 0.3 : 0.12)) * (0.75 + reach * 0.25)
      if (hyp(flat, high) < R) return this.save(k, keep)
    } else if (b.owner && b.owner.team !== k.team && hyp(k.x - b.x, k.z - b.z) < 0.9 && this.rand() < 5 * reach * dt) {
      // Smother it at the dribbler's feet.
      b.owner.stun = 0.4; b.owner.charge = 0
      this.claim(k); k.stats.saves++; this.stats[k.team].saves++
      this.emit('save', { p: k, caught: true, smother: true })
    }
  }

  claim(k) {
    const b = this.ball
    if (b.last && b.last.team === k.team && b.last !== k) { b.prev = b.last; b.prevT = this.time }
    b.owner = k; b.held = true; b.last = k; b.shot = null; b.passTo = null; b.vx = b.vy = b.vz = 0
    k.holdT = 0.9; k.act = 'hold'; k.t = 0; this.side = k.team
  }

  save(k, keep) {
    const b = this.ball, d = dirOf(k.team), speed = hyp(b.vx, b.vy, b.vz)
    const shot = b.shot && b.shot.team !== k.team ? b.shot : null
    if (shot) { if (!shot.on) { shot.on = true; this.stats[shot.team].onTarget++ } k.stats.saves++; this.stats[k.team].saves++ }
    if (speed < 12 + keep * 0.09 || this.rand() < 0.3) {
      this.claim(k)
      if (shot || speed > 6) this.emit('save', { p: k, caught: true, shot: !!shot })
      return
    }
    const side = Math.sign(b.z - k.z) || (this.rand() < 0.5 ? 1 : -1)
    b.vx = d * (3 + this.rand() * 4); b.vz = b.vz * 0.3 + side * (3 + this.rand() * 4); b.vy = 2 + this.rand() * 3
    b.x = k.x + d * 0.5; b.last = k; b.shot = null; b.passTo = null; b.id++
    k.cool = 0.5
    this.emit('save', { p: k, caught: false, shot: !!shot })
  }

  distribute(k) {
    let best = null, bs = -1e9
    const want = this.human === k.team && hyp(this.stick.x, this.stick.z) > 0.4 ? this.stick : null
    for (const m of this.all[k.team]) {
      if (m === k) continue
      const dist = hyp(m.x - k.x, m.z - k.z)
      let s = Math.min(this.nearestOpp(k.team, m.x, m.z), 6) + Math.min(this.lane(k.team, k.x, k.z, m.x, m.z), 2) * 1.5 - Math.abs(dist - 9) * 0.15 + (m === this.ctl ? 1 : 0)
      if (want) s += ((m.x - k.x) * want.x + (m.z - k.z) * want.z) / (dist || 1) * 4
      if (s > bs) { bs = s; best = m }
    }
    this.pass(k, best, 0.03)
  }

  // ---- bodies
  move(p, dt) {
    if (p.act) {
      p.t += dt
      if (p.act === 'tackle') this.tackling(p, dt)
      if (p.act !== 'hold' && p.act !== 'dive' && p.t >= p.dur) p.act = null
    }
    const b = this.ball
    if (p.act === 'tackle') { /* sliding: velocity already set */ }
    else {
      let wx = p.wx || 0, wz = p.wz || 0
      if (p.stun > 0) { wx = 0; wz = 0 }
      if (b.owner === p && !b.held) { wx *= 0.9; wz *= 0.9 }
      if (p.act === 'kick') { wx *= 0.6; wz *= 0.6 }
      const k = Math.min(1, (p.role === 'GK' ? 16 : 9) * dt)
      p.vx += (wx - p.vx) * k; p.vz += (wz - p.vz) * k
    }
    p.x = clamp(p.x + p.vx * dt, -L + 0.3, L - 0.3); p.z = clamp(p.z + p.vz * dt, -W + 0.3, W - 0.3)
    if (p.sprinting) { p.stamina = Math.max(0, p.stamina - dt * 0.2); if (p.stamina <= 0) p.tired = true }
    else { p.stamina = Math.min(1, p.stamina + dt * 0.11); if (p.stamina > 0.3) p.tired = false }
    const speed = hyp(p.vx, p.vz)
    if (p.act === 'tackle' || p.act === 'kick' || p.act === 'throw') return
    let want = p.face
    if (p.role === 'GK' && p !== b.owner) want = Math.atan2(b.z - p.z, b.x - p.x)
    else if (speed > 0.7) want = Math.atan2(p.vz, p.vx)
    else if (b.owner !== p) want = Math.atan2(b.z - p.z, b.x - p.x)
    let da = want - p.face
    while (da > Math.PI) da -= 2 * Math.PI
    while (da < -Math.PI) da += 2 * Math.PI
    p.face += da * Math.min(1, 12 * dt)
  }

  apart() {
    const ps = this.players
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i], c = ps[j], dx = c.x - a.x, dz = c.z - a.z, dist = hyp(dx, dz)
      if (dist >= 0.56 || dist < 1e-4) continue
      const push = (0.56 - dist) / 2, nx = dx / dist, nz = dz / dist
      a.x -= nx * push; a.z -= nz * push; c.x += nx * push; c.z += nz * push
    }
  }

  // ---- the ball
  carry() {
    const b = this.ball, p = b.owner
    const c = Math.cos(p.face), s = Math.sin(p.face)
    if (b.held) { b.x = p.x + c * 0.3; b.z = p.z + s * 0.3; b.y = 1.15 }
    else { const off = 0.42 + hyp(p.vx, p.vz) * (p.sprinting ? 0.055 : 0.04); b.x = p.x + c * off; b.z = p.z + s * off; b.y = BALL_R }
    b.x = clamp(b.x, -L + BALL_R, L - BALL_R); b.z = clamp(b.z, -W + BALL_R, W - BALL_R)
    b.vx = p.vx; b.vz = p.vz; b.vy = 0
  }

  flight(dt) {
    const b = this.ball, r = BALL_R
    b.vy -= G * dt
    if (b.spin) {
      // Spin bends the path sideways and dies away.
      const a = b.spin * dt, c = Math.cos(a), s = Math.sin(a), vx = b.vx
      b.vx = vx * c - b.vz * s; b.vz = vx * s + b.vz * c
      b.spin *= 1 - 0.8 * dt
      if (Math.abs(b.spin) < 0.02) b.spin = 0
    }
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt
    const drag = 1 - 0.22 * dt
    b.vx *= drag; b.vz *= drag
    if (b.y <= r) {
      b.y = r
      if (b.vy < -2) { b.vy = -b.vy * 0.5; if (b.vy > 2.5) this.emit('bounce', { speed: b.vy }); if (b.back) { b.back = false; b.vx *= 0.62; b.vz *= 0.62 } b.spin *= 0.5 } else b.vy = 0
      const speed = hyp(b.vx, b.vz)
      if (speed > 0) { const k = Math.max(0, speed - (1.9 + speed * 0.3) * this.grip * dt) / speed; b.vx *= k; b.vz *= k }
    }
    if (b.y > PITCH.wallH) { b.y = PITCH.wallH; b.vy = -Math.abs(b.vy) * 0.3 }
    const inGoal = Math.abs(b.x) > L - r
    if (inGoal && Math.abs(b.px) > L - r && Math.abs(b.pz) < PITCH.goalW && b.py < PITCH.goalH) {
      // Already past the line between the posts: the net holds it.
      const side = Math.sign(b.x)
      if (Math.abs(b.z) > PITCH.goalW - r) { b.z = Math.sign(b.z) * (PITCH.goalW - r); b.vz *= -0.2 }
      if (b.y > PITCH.goalH - r) { b.y = PITCH.goalH - r; b.vy = -Math.abs(b.vy) * 0.2 }
      if (Math.abs(b.x) > L + 1.3) { b.x = side * (L + 1.3); b.vx *= -0.12; b.vz *= 0.5 }
      if (this.phase === 'live' && Math.abs(b.x) > L + r) this.goal(side > 0 ? 0 : 1)
      else if (this.phase === 'goal') { b.vx *= 1 - 3 * dt; b.vz *= 1 - 3 * dt }
    } else if (inGoal) {
      const side = Math.sign(b.x), mouth = Math.abs(b.z) < PITCH.goalW - r * 0.6 && b.y < PITCH.goalH - r * 0.6
      if (!mouth) {
        const speed = Math.abs(b.vx)
        b.x = side * (L - r); b.vx = -b.vx * 0.5; b.spin = 0
        const frame = Math.abs(b.z) < PITCH.goalW + 0.16 && b.y < PITCH.goalH + 0.16
        if (frame) {
          this.emit('post', { speed })
          if (b.shot) b.shot = null
        } else {
          if (b.shot) { this.emit('wide', { p: b.shot.by, speed }); b.shot = null }
          else if (speed > 4) this.emit('wall', { speed })
        }
      }
    }
    if (Math.abs(b.z) > W - r && !(Math.abs(b.x) > L)) {
      const speed = Math.abs(b.vz)
      b.z = Math.sign(b.z) * (W - r); b.vz = -b.vz * 0.65; b.vx *= 0.94; b.spin = 0
      if (speed > 4) this.emit('wall', { speed })
    }
  }

  goal(team) {
    const b = this.ball
    const last = b.last, own = !!last && last.team !== team && !(b.shot && b.shot.team === team)
    const p = own ? last : b.shot && b.shot.team === team ? b.shot.by : last
    const shot = b.shot && b.shot.team === team ? b.shot : null
    if (shot && !shot.on) this.stats[team].onTarget++
    this.score[team]++
    let assist = null
    if (!own && p) {
      p.stats.goals++
      if (b.prev && b.prev !== p && b.prev.team === team && this.time - b.prevT < 8) { assist = b.prev; assist.stats.assists++ }
    }
    const sec = this.sudden ? this.halfSec * 2 + this.suddenT : (this.half - 1) * this.halfSec + (this.halfSec - this.clock)
    const late = this.sudden || this.half === 2 && this.clock < 15
    this.goals.push({ team, name: p ? p.def.last : '', own, sec: Math.round(sec) })
    this.lastGoal = team; this.phase = 'goal'; this.wait = 3.4
    b.shot = null; b.passTo = null
    for (const q of this.players) { q.act = q.team === team ? 'cheer' : 'sad'; q.t = 0; q.dur = 9; q.charge = 0 }
    this.emit('goal', { team, p, own, assist, late, dist: shot ? shot.dist : 3, first: shot ? shot.first : null, curl: !!(shot && shot.curl) })
  }

  /** A free ball next to a player: taken, or knocked away if it is moving too fast to tame. */
  pickup() {
    const b = this.ball
    if (b.y > 1.05) return
    let best = null, bd = 1e9
    for (const p of this.players) {
      if (p.role === 'GK' || p.cool > 0 || p.stun > 0 || p.act === 'tackle') continue
      const reach = p === b.passTo ? 0.85 : b.shot && b.shot.team !== p.team ? 0.48 : 0.62
      const dist = segDist(p.x, p.z, b.px, b.pz, b.x, b.z)
      if (dist < reach && dist < bd) { bd = dist; best = p }
    }
    if (!best) return
    const p = best, speed = hyp(b.vx - p.vx, b.vz - p.vz)
    let limit = p === b.passTo ? 26 : 14 + p.def.pass * 0.05
    if (b.shot && b.shot.team !== p.team) limit = 9
    if (speed <= limit) return this.own(p)
    // Too hot: it comes off the player.
    let nx = b.x - p.x, nz = b.z - p.z
    const len = hyp(nx, nz) || 1; nx /= len; nz /= len
    const dot = b.vx * nx + b.vz * nz
    b.vx = (b.vx - 2 * dot * nx) * 0.4 + (this.rand() - 0.5) * 2; b.vz = (b.vz - 2 * dot * nz) * 0.4 + (this.rand() - 0.5) * 2; b.vy = 1.5 + this.rand() * 2.5
    b.x = p.x + nx * 0.66; b.z = p.z + nz * 0.66
    if (b.shot && b.shot.team !== p.team) this.emit('block', { p })
    if (b.last && b.last !== p && b.last.team === p.team) { b.prev = b.last; b.prevT = this.time }
    b.last = p; b.shot = null; b.passTo = null; b.id++
    p.cool = 0.3
  }

  own(p) {
    const b = this.ball, from = b.last
    if (from && from !== p && from.team === p.team) { b.prev = from; b.prevT = this.time } else if (from && from.team !== p.team) b.prev = null
    b.owner = p; b.held = false; b.last = p; b.passTo = null; b.shot = null; b.vy = 0; this.penalty = false
    p.thinkT = this.P(p.team).think * (0.4 + this.rand() * 0.4); p.plan = null; p.job = 'carry'
    const turned = this.side !== p.team
    this.side = p.team
    if (this.human != null) {
      if (p.team === this.human) { this.ctl.charge = this.ctl === p ? this.ctl.charge : 0; this.ctl = p; if (this.was.shoot && turned) this.lock = true }
      else if (turned) {
        // Hand the player whoever is best placed to win it back.
        let best = this.ctl, bd = hyp(this.ctl.x - b.x, this.ctl.z - b.z)
        if (bd > 7) { for (const m of this.all[this.human]) { if (m.role === 'GK') continue; const dd = hyp(m.x - b.x, m.z - b.z); if (dd < bd - 3) { bd = dd; best = m } } this.ctl = best }
      }
    }
    this.emit('take', { p, from, turned })
  }

  // ---- putting a game away
  snapshot() {
    return { score: this.score.slice(), half: this.half, clock: Math.ceil(this.clock), stats: this.stats.map(s => ({ ...s })), goals: this.goals.map(g => ({ ...g })),
      players: this.players.map(p => ({ ...p.stats })), sudden: this.sudden, firstKick: this.firstKick }
  }
  restore(s) {
    this.score = s.score.slice(); this.half = s.half; this.clock = Math.min(this.halfSec, s.clock); this.stats = s.stats.map(x => ({ ...newStats(), ...x })); this.goals = s.goals.map(g => ({ ...g }))
    s.players.forEach((st, i) => { if (this.players[i]) Object.assign(this.players[i].stats, st) })
    this.sudden = !!s.sudden; this.firstKick = s.firstKick || 0
    this.events.length = 0
    this.kickoff(this.half === 2 ? 1 - this.firstKick : this.firstKick)
  }
}
