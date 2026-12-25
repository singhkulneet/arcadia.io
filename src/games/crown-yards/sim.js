// One snap, from the line to the whistle. No drawing, no sound, no DOM: it runs in Node for balance tests.
// The offense always moves toward +y. y 0..100 runs goal line to goal line.
import { OFFENSE, TARGETS, HALF_W } from './data.js'

const clamp = (v, a, b) => v < a ? a : v > b ? b : v
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)

/** How the computer's side plays at each difficulty; `mine` is the edge given to the person's side. */
export const SKILL = [
  { cpu: 0.9, react: 0.42, catchD: 0.6, pick: 0.45, mine: 1.05, error: 1.5, read: 0.6 },
  { cpu: 0.98, react: 0.28, catchD: 0.85, pick: 0.8, mine: 1, error: 1, read: 0.82 },
  { cpu: 1.05, react: 0.16, catchD: 1.05, pick: 1.15, mine: 0.98, error: 0.75, read: 1 },
]

/** Heavier men win a collision and carry a tackle their way. */
const MASS = { C: 1.35, LG: 1.35, RG: 1.35, LT: 1.35, RT: 1.35, DT: 1.35, DE: 1.25, TE: 1.12, LB: 1.1, MLB: 1.12, RB: 1.02, QB: 0.98, S: 0.95, CB: 0.9, WR: 0.9, WR1: 0.9, WR2: 0.9, SL: 0.88 }
const GRAVITY = 10.7 // yards per second squared

function man(team, role, i, x, y) {
  return { team, role, i, x, y, px: x, py: y, vx: 0, vy: 0, face: team ? Math.PI : 0, speed: 7, acc: 22, state: 'set', t: 0, phase: i * 1.3, foe: null, shed: 0, cool: 0 }
}

export class Play {
  /**
   * o: { los, off: offense play | null, def: defense call, flip, user: 'off'|'def'|null, level, offTeam, defTeam, rng, kind: 'scrimmage'|'return', from }
   */
  constructor(o) {
    this.o = o
    this.rng = o.rng || Math.random
    this.kind = o.kind || 'scrimmage'
    this.skill = o.skill || SKILL[o.level || 0]
    this.user = o.user
    this.los = o.los
    this.time = 0
    this.live = false
    this.done = null
    this.after = 0
    this.events = []
    this.thrown = false
    this.intercepted = false
    this.players = []
    this.ball = { x: o.x || 0, y: o.los, z: 0.3, holder: null, flight: null }
    this.control = null
    this.kind === 'return' ? this.setupReturn() : this.setup()
    const boost = side => (this.user === (side ? 'def' : 'off') ? this.skill.mine : this.user ? this.skill.cpu : 1)
    // grip: 1 on a dry field, less in rain and snow, where cuts are slower and the ball is harder to hold
    this.grip = o.grip || 1
    for (const p of this.players) { p.speed *= boost(p.team) * (0.97 + this.rng() * 0.06); p.acc *= this.grip; p.mass = MASS[p.role] || 1 }
  }

  setup() {
    const { off, def, offTeam, defTeam } = this.o, flip = this.o.flip ? -1 : 1
    this.flip = flip
    const speeds = { QB: 6.4, RB: 7.6 + offTeam.run * 0.14, C: 5, LG: 5, RG: 5, LT: 5.2, RT: 5.2, WR1: 8 + offTeam.pass * 0.1, WR2: 8 + offTeam.pass * 0.1, SL: 7.8, TE: 6.7 }
    OFFENSE.forEach(([role, x, y], i) => {
      const p = man(0, role, i, x * flip, this.los + y)
      p.speed = speeds[role]
      this.players.push(p)
    })
    const L = this.los, box = def.box
    const front = [['DE', -4.4, 0.9], ['DT', -1.4, 0.8], ['DT', 1.4, 0.8], ['DE', 4.4, 0.9]]
    const lbs = [['LB', -5, box ? 2.6 : 4.6], ['MLB', 0, box ? 2.8 : 5], ['LB', 5.6, box ? 2.6 : 4.6]]
    const dbs = [['CB', -19 * flip, 0], ['CB', 19 * flip, 0], ['S', -9, 0], ['S', 9, 0]]
    front.forEach(([r, x, y]) => this.players.push(man(1, r, this.players.length, x, L + y)))
    lbs.forEach(([r, x, y]) => this.players.push(man(1, r, this.players.length, x, L + y)))
    dbs.forEach(([r, x], k) => {
      let y = k < 2 ? (def.man ? 2.2 : 5.5) : 12
      if (k >= 2 && def.deep === 1) y = k === 2 ? 14 : 6
      if (def.deep === 3) y += k < 2 ? 4 : 6
      if (def.deep === 4) y = k < 2 ? 7.5 : 14
      const q = man(1, r, this.players.length, k === 3 && def.deep === 1 ? 7 * flip : x, Math.min(108, L + y))
      this.players.push(q)
    })
    const ds = { DE: 6.3, DT: 5.4, LB: 7, MLB: 7, CB: 7.7, S: 7.6 }
    for (const p of this.players.slice(11)) p.speed = ds[p.role] + defTeam.def * 0.08

    // Defensive jobs
    const d = this.players.slice(11)
    const rushers = [0, 1, 2, 3]
    rushers.push(...def.send || [])
    d.forEach((p, k) => { if (rushers.includes(k)) p.job = { type: 'rush' } })
    if (def.man) {
      const cover = { 7: 7, 8: 8, 4: flip === 1 ? 9 : 10, 6: flip === 1 ? 10 : 9, 5: 1 } // defender index -> offense index
      const loose = []
      for (const k in cover) if (!d[k].job) d[k].job = { type: 'man', who: cover[k] }; else loose.push(cover[k])
      // whoever a blitzer leaves behind is picked up by a safety
      for (const who of loose) { const free = [d[9], d[10]].find(p => !p.job); if (free) free.job = { type: 'man', who } }
      if (def.box && !d[9].job) { d[9].job = { type: 'man', who: 9 }; d[4].job = { type: 'man', who: 1 }; d[5].job = { type: 'zone', x: 0, y: L + 4 } }
    }
    if (def.press) for (const k of [7, 8]) { const w = this.players[k === 7 ? 7 : 8]; w.jam = 0.45 + this.rng() * 0.5; d[k].y = d[k].py = L + 1; d[k].x = d[k].px = w.x }
    const zones = { 4: [-10, 6], 5: [0, 8], 6: [10, 6], 7: [-18 * flip, 7], 8: [18 * flip, 7], 9: [-10, 18], 10: [10, 18] }
    if (def.deep === 3) Object.assign(zones, { 5: [0, 13], 7: [-17 * flip, 20], 8: [17 * flip, 20], 9: [-4, 24], 10: [8, 14] })
    if (def.deep === 1) zones[9] = [0, 17]
    if (def.deep === 4) Object.assign(zones, { 7: [-18 * flip, 17], 8: [18 * flip, 17], 9: [-7, 19], 10: [7, 19] })
    if (def.short) Object.assign(zones, { 4: [-9, 4], 5: [0, 5], 6: [9, 4], 7: [-17 * flip, 4], 8: [17 * flip, 4] })
    d.forEach((p, k) => { if (!p.job) p.job = { type: 'zone', x: zones[k][0], y: Math.min(108, L + zones[k][1]) } })

    // Offensive jobs: five linemen take the closest rushers, leftovers come free
    const taken = new Set()
    for (const i of [2, 3, 4, 5, 6]) {
      const b = this.players[i]
      let best = null
      for (const q of this.players.slice(11)) if (q.job.type === 'rush' && !taken.has(q) && (!best || dist(b, q) < dist(b, best))) best = q
      b.job = { type: 'block', who: best }
      if (best) taken.add(best)
    }
    if (off.type === 'run') { // whoever has no rusher climbs to a linebacker; the tight end takes another
      const backers = this.players.slice(15, 18)
      for (const i of [2, 3, 4, 5, 6, 10]) {
        const b = this.players[i]
        if (b.job && b.job.who) continue
        const q = backers.filter(q => !taken.has(q)).sort((u, v) => dist(b, u) - dist(b, v))[0]
        if (q) { taken.add(q); this.players[i].job = { type: 'block', who: q } }
      }
    }
    for (const i of TARGETS) {
      if (i === 10 && off.type === 'run' && this.players[10].job) continue
      const p = this.players[i]
      const route = off.routes[i]
      if (route) {
        const side = Math.sign(OFFENSE[i][1]) || 1
        p.job = { type: 'route', k: 0, pts: route.map(([rx, ry]) => ({ x: clamp(p.x + rx * flip, -HALF_W + 1.2, HALF_W - 1.2), y: Math.min(109, p.y + ry) })), side }
      } else p.job = { type: 'block', who: null }
    }
    if (off.type === 'run' && !off.keeper) this.players[1].job = { type: 'handoff', hole: off.hole * flip, wait: off.wait || 0.35, feint: (off.feint || 0) * flip }
    this.players[0].job = { type: 'qb', drop: off.screen ? 8 : 6.8 }
    if (off.keeper) { this.players[0].job.hole = off.hole * flip; this.players[0].speed = 6.5 + offTeam.run * 0.1 }
    if (off.sneak) { const qb = this.players[0]; qb.y = qb.py = L - 1.7; qb.speed = 5.3 } // under the centre, in a crowd
    this.ball.holder = null
    this.control = this.user === 'off' ? this.players[0] : this.user === 'def' ? this.players[15] : null
  }

  /** A kickoff or punt coming down: offense is the receiving team, `from` is where the kick left, `los` where it lands. */
  setupReturn() {
    const { offTeam, defTeam, from, hang } = this.o, L = this.los
    const x0 = this.o.x || 0
    const add = (team, role, x, y, speed) => { const p = man(team, role, this.players.length, x, y); p.speed = speed; this.players.push(p); return p }
    const r = add(0, 'RB', x0, L, 8.3 + offTeam.run * 0.1)
    r.job = { type: 'catch' }
    for (let k = 0; k < 10; k++) {
      const p = add(0, 'WR', -18 + (k % 5) * 9 + (k > 4 ? 4 : 0), Math.min(98, L + (k > 4 ? 20 : 11)), 6.8)
      p.job = { type: 'block', who: null }
    }
    for (let k = 0; k < 11; k++) {
      const p = add(1, 'S', -23 + k * 4.6, Math.min(105, from - 1 - (k % 2)), 7.2 + defTeam.def * 0.08)
      p.job = { type: 'pursue' }
      p.face = Math.PI
    }
    this.ball = { x: x0, y: from, z: 1, holder: null, flight: { sx: x0 * 0.3, sy: from, tx: x0, ty: L, t: 0, T: hang, h: 9 + hang * 2, kick: true } }
    this.live = true
    this.control = this.user === 'off' ? r : this.user === 'def' ? this.players[16] : null
    this.thrown = true
  }

  emit(type, extra) { this.events.push({ type, ...extra }) }

  snap() {
    if (this.live || this.done) return
    this.live = true
    this.ball.holder = this.players[0]
    for (const p of this.players) p.state = 'run'
    if (this.o.off && this.o.off.keeper) this.thrown = true // no throwing: it's a run from the start
    this.emit('snap')
  }

  /** The defender the user drives: the one nearest the ball. */
  switchDefender() {
    if (this.user !== 'def') return
    const at = this.ball.flight ? { x: this.ball.flight.tx, y: this.ball.flight.ty } : this.ball.holder || this.ball
    const list = this.players.filter(p => p.team === 1 && p !== this.control && p.state !== 'down').sort((a, b) => dist(a, at) - dist(b, at))
    if (list[0]) this.control = list[0]
  }

  steer(p, tx, ty, speed = p.speed, arrive = 0) {
    const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy)
    if (d < 0.15) { p.wx = 0; p.wy = 0; return true }
    const s = arrive && d < arrive ? speed * d / arrive : speed
    p.wx = dx / d * s; p.wy = dy / d * s
    return false
  }

  /** input: { mx, my (world frame, -1..1), sprint, juke, dive, throwTo, bullet, away } */
  step(dt, input) {
    const b = this.ball, P = this.players
    for (const p of P) { p.px = p.x; p.py = p.y }
    b.px = b.x; b.py = b.y; b.pz = b.z
    if (!this.live) {
      for (const p of P) p.t += dt
      return
    }
    this.time += dt
    if (this.done) this.after += dt
    const holder = b.holder
    for (const p of P) {
      p.t += dt; p.cool -= dt
      p.wx = 0; p.wy = 0
      if (p.state === 'down' || p.state === 'dive' || p.state === 'stumble' || p.state === 'fall') continue
      if (!this.done) this.think(p, holder)
    }
    if (input && this.control && !this.done) this.drive(this.control, input, dt)
    this.blocks(dt)
    for (const p of P) this.move(p, dt)
    this.shove()
    if (b.flight) this.fly(dt)
    else if (b.holder) {
      const h = b.holder
      b.x = h.x + Math.sin(h.face) * 0.35; b.y = h.y + Math.cos(h.face) * 0.35; b.z = h.state === 'down' ? 0.2 : h.state === 'fall' ? 0.75 : 1.15
    } else if (b.loose) this.bounce(dt)
    if (!this.done) this.judge()
  }

  think(p, holder) {
    const b = this.ball, job = p.job
    // Once someone is running with it, everyone plays the runner.
    const running = holder && (this.kind === 'return' || holder.team === 1 || holder.i === 1 && this.o.off.type === 'run' || this.thrown && !(this.o.off.keeper && this.time < 0.5) || holder.y > this.los + 0.4)
    if (holder === p) {
      if (job.type === 'qb' && !running) return this.quarterback(p)
      if (p !== this.control) this.carry(p)
      return
    }
    if (p.team === 0) {
      if (this.intercepted) return void this.steer(p, holder.x, holder.y + 1)
      switch (job.type) {
        case 'route': {
          if (b.flight && !b.flight.kick && b.flight.to === p.i) return void this.steer(p, b.flight.tx, b.flight.ty, p.speed * 1.04)
          if (running && holder.team === 0) return void this.findBlock(p, holder)
          if (p.jam > 0 && this.time < p.jam) return void this.steer(p, p.x, p.y + 1, 2.5)
          const to = job.pts[job.k]
          if (!to) { p.wx = p.wy = 0; if (this.time > 3) this.steer(p, p.x - Math.sign(p.x) * 3, p.y + (this.rng() - 0.5), 3); return }
          if (this.steer(p, to.x, to.y) || Math.hypot(to.x - p.x, to.y - p.y) < 0.6) job.k++
          return
        }
        case 'handoff': {
          const qb = this.players[0]
          if (b.holder === qb) {
            if (job.feint && this.time < 0.55) return void this.steer(p, qb.x + job.feint, qb.y - 0.3)
            if (job.wait > 0.5 && this.time < job.wait) return void this.steer(p, p.x, p.y, 2) // a draw: look like a blocker
            this.steer(p, qb.x + 0.5, qb.y)
            if (this.time > job.wait && dist(p, qb) < 1.3 || this.time > job.wait + 0.75) { b.holder = p; this.thrown = false; this.emit('handoff'); if (this.user === 'off') this.control = p }
          }
          return
        }
        case 'qb': return void (holder && holder.i === 1 ? this.steer(p, p.x, p.y, 2) : this.findBlock(p, holder))
        case 'block': {
          if (p.foe) return
          if (running || !job.who) return void this.findBlock(p, holder)
          const q = job.who, qb = this.players[0]
          // Stay between the rusher and the quarterback.
          return void this.steer(p, q.x + (qb.x - q.x) * 0.3, q.y + (qb.y - q.y) * 0.3)
        }
        case 'catch': return
      }
      return
    }
    // Defense
    if (p.foe) return
    if (this.o.off && this.o.off.fake && !this.thrown && this.time < 1.3 && (p.role === 'LB' || p.role === 'MLB' || p.role === 'S') && job.type !== 'rush') return void this.steer(p, p.x * 0.8, this.los + 1.5, p.speed * 0.6)
    if (b.flight) {
      const f = b.flight
      if (f.kick) return void (this.time > 0.15 && this.steer(p, f.tx + (p.i % 5 - 2) * 2.6, f.ty + 1))
      if (f.t > this.skill.react) return void this.steer(p, f.tx, f.ty)
    }
    if (holder && holder.team === 1) return void this.steer(p, holder.x, holder.y - 3)
    // The secondary takes longer to see that a handoff is a run.
    const slow = !this.thrown && holder && holder.i === 1 && holder.y < this.los && (p.role === 'S' || p.role === 'CB') ? 1 : 0
    if (running && this.time > this.skill.react + slow) return void this.pursue(p, holder)
    if (job.type === 'pursue') return holder ? this.pursue(p, holder) : undefined
    if (job.type === 'rush') { const qb = b.holder || this.players[0]; return void this.steer(p, qb.x, qb.y) }
    if (job.type === 'man') {
      const w = this.players[job.who]
      if (this.time < this.skill.react) return void this.steer(p, p.x, p.y + 2, 3)
      const deeper = job.who === 7 || job.who === 8 ? 2.1 : 1.5
      return void this.steer(p, w.x + w.vx * 0.04, w.y + w.vy * 0.04 + deeper, p.speed, 1.5)
    }
    // Zone: sit in the spot, lean toward whoever comes through it
    let near = null
    for (const i of TARGETS) { const w = this.players[i]; if (Math.hypot(w.x - job.x, w.y - job.y) < 9 && (!near || dist(w, p) < dist(near, p))) near = w }
    if (near) this.steer(p, near.x * 0.75 + job.x * 0.25, near.y + near.vy * 0.3 + 1.2, p.speed * 0.95, 1.5)
    else this.steer(p, job.x, job.y, p.speed * 0.8, 2)
  }

  pursue(p, t) {
    const d = dist(p, t)
    if (p.team === 1 && p !== this.control && d < 2.3 && d > 0.9 && p.cool <= 0 && p.state === 'run' && dist(p, t) > (p.was || 99) && this.rng() < 0.3 * this.skill.read) {
      const lx = t.x + t.vx * 0.2 - p.x, ly = t.y + t.vy * 0.2 - p.y, m = Math.hypot(lx, ly) || 1
      p.state = 'dive'; p.t = 0; p.hold = 0.45; p.vx = lx / m * (p.speed + 2.5); p.vy = ly / m * (p.speed + 2.5); p.face = Math.atan2(lx, ly)
      return
    }
    const lead = clamp(d / (p.speed + 2), 0, 1.2)
    p.was = d
    this.steer(p, t.x + t.vx * lead, t.y + t.vy * lead)
  }

  findBlock(p, holder) {
    if (p.foe) return
    let best = null, score = 1e9
    for (const q of this.players) {
      if (q.team === p.team || q.foe || q.state === 'down' || q.cool > 0.4) continue
      const s = dist(p, q) + (holder ? dist(q, holder) * 0.6 : 0)
      if (s < score && dist(p, q) < 16) { score = s; best = q }
    }
    if (best) this.steer(p, holder ? best.x + (holder.x - best.x) * 0.15 : best.x, holder ? best.y + (holder.y - best.y) * 0.15 : best.y)
    else if (holder) this.steer(p, p.x, holder.y + 8, p.speed * 0.6)
  }

  blocks(dt) {
    for (const p of this.players) {
      if (p.team !== 0) continue
      if (p.foe) {
        const q = p.foe
        p.shed -= dt * (q === this.control && this.sprinting ? 1.7 : 1)
        if (p.shed <= 0 || p.state !== 'run' || q.state !== 'run' || dist(p, q) > 2.2) {
          if (p.shed <= 0) { p.cool = 1.2; q.cool = 1.6; p.state = 'stumble'; p.t = 0; p.hold = 0.5 }
          p.foe = q.foe = null
          continue
        }
        // Grappling: the pair drifts toward where the defender wants to go.
        const push = q.role === 'DT' || q.role === 'DE' ? 0.22 : 0.15
        const drive = this.o.off && this.o.off.type === 'run' && !(this.o.off.wait > this.time) ? 1.5 : 0 // run blocks move people back
        const open = drive ? Math.sign(q.x - (this.players[1].job.hole || this.players[0].job.hole || 0) || (q.x < p.x ? -1 : 1)) * 1.3 : 0
        p.wx = q.wx = q.wx * push + open; p.wy = q.wy = q.wy * push + drive
        continue
      }
      if (p.state !== 'run' || p === this.ball.holder || p.cool > 0) continue
      const can = p.job.type === 'block' || p.job.type === 'route' && this.ball.holder && this.ball.holder !== p && (this.thrown || this.ball.holder.y > this.los + 1) || p.job.type === 'qb' && this.thrown
      if (!can) continue
      for (const q of this.players) {
        if (q.team !== 1 || q.foe || q.state !== 'run' || q.cool > 0 || dist(p, q) > (this.o.off && this.o.off.type === 'run' ? 1.7 : 1.15)) continue
        p.foe = q; q.foe = p
        const line = p.i >= 2 && p.i <= 6 && this.kind === 'scrimmage'
        p.shed = (line ? 1.3 + this.rng() * 2.6 : 0.2 + this.rng() * 0.5)
        if (this.user === 'def') p.shed *= q === this.control ? 0.6 : 1
        if (this.user === 'off') p.shed *= 1.15 * this.skill.mine
        break
      }
    }
  }

  drive(p, input, dt) {
    if (p.state !== 'run') return
    const mag = Math.hypot(input.mx, input.my)
    const holder = this.ball.holder === p
    this.sprinting = !!input.sprint
    const top = p.speed * (input.sprint ? 1.08 : 0.94)
    // Until the stick is touched the player does their job by themselves. After that, letting go means stop.
    if (mag > 0.12) { const k = Math.min(1, mag) / mag; p.wx = input.mx * k * top; p.wy = input.my * k * top }
    else if (input.manual) { p.wx = 0; p.wy = 0 }
    else if (holder && this.kind === 'scrimmage' && p.i === 0 && !this.thrown && p.y < this.los) this.steer(p, p.x, this.los - p.job.drop, 4.5, 2) // the quarterback drops back
    else if (holder && (p.i !== 0 || this.thrown || this.kind === 'return')) this.carry(p)
    if (input.juke && holder && p.cool <= 0) {
      const dir = Math.abs(input.mx) > 0.2 ? Math.sign(input.mx) : p.x > 0 ? -1 : 1
      p.x = clamp(p.x + dir * 0.9, -HALF_W - 1, HALF_W + 1); p.juke = 0.45; p.jdir = dir; p.cool = 1
      this.emit('juke')
    }
    if (input.arm && holder && p.cool <= 0) { p.arm = 0.55; p.cool = 1; this.emit('juke') }
    // Going up for a catch: press as the ball arrives.
    if (input.grab && this.user === 'off' && !holder && this.ball.flight && !this.ball.flight.kick && p.cool <= 0) { p.grab = 0.5; p.jump = 0.5; p.cool = 0.75; this.emit('dive') }
    const jumpBall = this.user === 'def' && !holder && this.ball.flight && !this.ball.flight.kick
    if (input.dive && jumpBall) { if (p.cool <= 0) { p.jump = 0.7; p.cool = 0.9; this.emit('dive') } }
    else if (input.dive && p.cool <= 0) {
      const dx = mag > 0.2 ? input.mx / mag : Math.sin(p.face), dy = mag > 0.2 ? input.my / mag : Math.cos(p.face)
      p.state = 'dive'; p.t = 0; p.hold = 0.5; p.vx = dx * (p.speed + 2.5); p.vy = dy * (p.speed + 2.5); p.face = Math.atan2(dx, dy)
      this.emit('dive')
    }
    if (holder && !this.thrown && p.i === 0 && p.y < this.los + 0.3 && this.kind === 'scrimmage' && this.o.off.type === 'pass') {
      if (input.throwTo != null) this.throwTo(p, TARGETS[input.throwTo], input.bullet)
      else if (input.away && this.time > 0.6) this.throwAway(p)
    }
  }

  quarterback(p) {
    const job = p.job
    if (this.o.off.type === 'run') return void this.steer(p, p.x, p.y - 1, 3)
    if (p === this.control) return
    if (p.y > this.los - job.drop) this.steer(p, p.x, this.los - job.drop, 4.5, 1.5)
    const rush = this.players.slice(11).reduce((m, q) => q.foe ? m : Math.min(m, dist(q, p)), 99)
    if (rush < 3 && this.time > 0.8) this.steer(p, p.x + (p.x < 0 ? 4 : -4), p.y - 0.5, p.speed)
    if (job.look == null) job.look = 1.1 + this.rng() * 0.9 + (this.o.off.group === 'deep' ? 0.6 : 0) - (this.o.off.id === 'quick' || this.o.off.id === 'slants' ? 0.4 : 0)
    if (this.time < job.look && !(rush < 2.2 && this.time > 0.9)) return
    let best = null, score = -1e9
    for (const i of TARGETS) {
      const w = this.players[i]
      const open = this.openness(w)
      const past = this.o.toGo && w.y - this.los >= this.o.toGo - 2 ? 1.6 : 0 // past the sticks is worth more
      const s = Math.min(open, 6) + Math.min(w.y - this.los, 18) * 0.2 + past + (this.rng() - 0.5) * 6 * (1.2 - this.skill.read)
      if (s > score && open > 0.5) { score = s; best = i }
    }
    if (best != null && (score > 2.6 || this.time > job.look + 1.2 || rush < 2)) this.throwTo(p, best, score < 3.5)
    else if (this.time > job.look + 1.8 || rush < 1.6) {
      if (this.rng() < 0.5) this.throwAway(p)
      else { job.type = 'scramble'; this.thrown = true } // tuck it and run
    }
  }

  openness(w) {
    let m = 99
    for (const q of this.players) if (q.team === 1 && q.state !== 'down') m = Math.min(m, dist(q, w))
    return m
  }

  /** Where receiver w will be `t` seconds from now, following the route. */
  predict(w, t) {
    let x = w.x, y = w.y
    if (w.job.type !== 'route') return { x: x + w.vx * t * 0.5, y: y + w.vy * t * 0.5 }
    let k = w.job.k, left = w.speed * 0.95 * t
    while (left > 0 && k < w.job.pts.length) {
      const p = w.job.pts[k], d = Math.hypot(p.x - x, p.y - y)
      if (d > left) return { x: x + (p.x - x) / d * left, y: y + (p.y - y) / d * left }
      x = p.x; y = p.y; left -= d; k++
    }
    return { x, y }
  }

  throwTo(qb, i, bullet) {
    const w = this.players[i]
    const speed = bullet ? 25 : 19
    let T = dist(qb, w) / speed, aim
    for (let k = 0; k < 3; k++) { aim = this.predict(w, T); T = Math.max(0.25, Math.hypot(aim.x - qb.x, aim.y - qb.y) / speed) }
    const d = Math.hypot(aim.x - qb.x, aim.y - qb.y)
    let rush = 99
    for (const q of this.players) if (q.team === 1) rush = Math.min(rush, dist(q, qb))
    const moving = Math.hypot(qb.vx, qb.vy) / qb.speed
    let err = 0.15 + d * 0.016 + moving * 0.7 + (rush < 2.5 ? 0.9 : 0)
    err *= this.user === 'off' ? this.skill.error * 0.75 : this.user === 'def' ? 1.45 - this.skill.read * 0.55 : 1
    err *= 1.18 - this.o.offTeam.pass * 0.06
    const a = this.rng() * Math.PI * 2, r = this.rng() * err
    this.ball.holder = null
    this.ball.flight = { sx: qb.x, sy: qb.y, tx: clamp(aim.x + Math.cos(a) * r, -HALF_W - 3, HALF_W + 3), ty: aim.y + Math.sin(a) * r, t: 0, T, h: bullet ? 0.5 + d * 0.04 : 1.5 + d * 0.16, to: i, bullet }
    this.thrown = true
    this.target = i; this.air = true
    qb.state = 'throw'; qb.t = 0; qb.face = Math.atan2(aim.x - qb.x, aim.y - qb.y)
    if (this.user === 'off') this.control = w
    this.emit('throw', { deep: d > 22 })
  }

  throwAway(qb) {
    const side = qb.x < 0 ? -1 : 1
    this.ball.holder = null
    this.ball.flight = { sx: qb.x, sy: qb.y, tx: side * (HALF_W + 6), ty: this.los + 6, t: 0, T: 0.9, h: 3, to: -1 }
    this.thrown = true; this.air = true
    qb.state = 'throw'; qb.t = 0
    this.emit('throw', {})
  }

  fly(dt) {
    const b = this.ball, f = b.flight
    f.t += dt
    const k = Math.min(1, f.t / f.T)
    b.x = f.sx + (f.tx - f.sx) * k; b.y = f.sy + (f.ty - f.sy) * k
    b.z = 1.7 - 0.6 * k + Math.sin(k * Math.PI) * f.h
    if (this.done) { if (k >= 1) { b.z = 0.2; b.flight = null } return }
    // A defender in the throwing lane can get a hand on a low ball.
    if (!f.kick && !f.tipped && k > 0.2 && k < 0.82 && b.z < 2.7) {
      for (const q of this.players) if (q.team === 1 && q.state === 'run' && !q.foe && Math.hypot(q.x - b.x, q.y - b.y) < 0.8) {
        f.tipped = true
        if (this.rng() < 0.22 * this.skill.catchD * (this.user === 'def' && q === this.control ? 2 : 1)) { this.drop(f, -0.12, 0.25, 3.2); this.tackler = q; this.emit('swat'); return this.end('incomplete', { why: 'batted' }) }
        break
      }
    }
    if (k < 1) return
    if (f.kick) {
      const r = this.players[0]
      b.flight = null; b.holder = r; this.emit('catch', { kick: true })
      if (this.user === 'off') this.control = r
      return
    }
    this.drop(f, 0.3, 0.3, 2.4)
    if (Math.abs(f.tx) > HALF_W || f.ty > 110) return this.end('incomplete', { why: f.to < 0 ? 'away' : 'out' })
    const near = team => this.players.filter(p => p.team === team && p.state !== 'down' && (team === 1 || TARGETS.includes(p.i)))
      .map(p => ({ p, d: Math.hypot(p.x - f.tx, p.y - f.ty) })).sort((a, b) => a.d - b.d)[0]
    const rec = near(0), def = near(1)
    const grab = this.user === 'off' && rec && rec.p === this.control && rec.p.grab > 0
    const reach = grab ? 2.9 : 2.3
    const userCatch = this.user === 'off' ? 1.06 : 1
    const wet = (1 - this.grip) * 0.3
    if (rec && rec.d < reach) {
      const swat = this.user === 'def' && def && def.p === this.control && def.p.jump > 0 && def.d < 2.6
      let chance = 0.97 - Math.max(0, rec.d - 0.7) * 0.28 - Math.max(0, Math.hypot(f.tx - f.sx, f.ty - f.sy) - 18) * 0.011
      if (def && def.d < 2) chance -= (2 - def.d) * 0.2 * this.skill.catchD * (this.user === 'def' ? 1.15 : 1) * (grab ? 0.5 : 1)
      chance += (grab ? 0.08 : 0) - wet
      if (f.bullet && dist(rec.p, { x: f.sx, y: f.sy }) < 6) chance -= 0.08
      if (swat) chance -= 0.45
      if (swat && def.d < 1.6 && this.rng() < 0.18) return this.pickOff(def.p)
      if (def && def.d < rec.d && def.d < 1.2 && this.rng() < 0.11 * this.skill.pick * (this.user === 'def' && def.p === this.control ? 2 : 1)) return this.pickOff(def.p)
      if (this.rng() < chance * userCatch) {
        b.holder = rec.p; b.loose = null; rec.p.state = 'run'; rec.p.gather = 0.45; rec.p.vx *= 0.5; rec.p.vy *= 0.5
        if (this.user === 'off') this.control = rec.p
        this.emit('catch', { yards: rec.p.y - this.los, contested: def && def.d < 1.6 })
        return
      }
      return this.end('incomplete', { why: swat || def && def.d < 1.5 ? 'broken' : 'dropped' })
    }
    if (def && def.d < 1.4 && this.rng() < 0.4 * this.skill.pick) return this.pickOff(def.p)
    this.end('incomplete', { why: 'short' })
  }

  /** The ball comes loose from a flight and bounces: kx, ky scale the throw's speed, vz is the pop upward. */
  drop(f, kx, ky, vz) {
    const b = this.ball
    b.flight = null
    b.loose = { vx: (f.tx - f.sx) / f.T * kx, vy: (f.ty - f.sy) / f.T * ky, vz }
  }

  bounce(dt) {
    const b = this.ball, l = b.loose
    l.vz -= GRAVITY * dt
    b.x += l.vx * dt; b.y += l.vy * dt; b.z += l.vz * dt
    if (b.z < 0.16) {
      b.z = 0.16
      l.vz = l.vz < -1.2 ? -l.vz * 0.42 : 0
      l.vx *= l.vz ? 0.62 : 0.9; l.vy *= l.vz ? 0.62 : 0.9
      if (!l.vz && Math.hypot(l.vx, l.vy) < 0.3) b.loose = null
    }
  }

  pickOff(p) {
    this.ball.holder = p; this.ball.loose = null
    this.picker = p.i
    this.intercepted = true
    this.thrown = true
    for (const q of this.players) q.foe = null
    if (this.user === 'def') this.control = p
    else if (this.user === 'off') this.control = this.players[0]
    this.emit('interception')
  }

  carry(p) {
    const dir = p.team === 1 ? -1 : 1
    let tx = p.x * 0.97, ty = p.y + dir * 6
    if (p.job && p.job.hole != null && (p.job.type === 'handoff' || this.o.off.keeper) && p.y < this.los + 1) {
      const wide = Math.abs(p.job.hole) > 4 && Math.abs(p.x - p.job.hole) > 2.5
      tx = p.job.hole; ty = this.los + (wide ? -0.5 : 4) // head for the corner, then turn up
    }
    let dx = tx - p.x, dy = ty - p.y
    const d0 = Math.hypot(dx, dy) || 1
    dx /= d0; dy /= d0
    let threat = null
    for (const q of this.players) {
      if (q.team === p.team || q.state === 'down' || q.state === 'stumble') continue
      const ex = q.x - p.x, ey = q.y - p.y, d = Math.hypot(ex, ey)
      if (d < 6 && ey * dir > -1.5) {
        const w = (q.foe ? 0.35 : 1) * (6 - d) / 6
        dx -= ex / d * w * 1.5; dy -= ey / d * w * 0.5
        if (!q.foe && (!threat || d < dist(p, threat))) threat = q
      }
    }
    if (p.x > HALF_W - 4) dx -= (p.x - (HALF_W - 4)) * 0.4
    if (p.x < -HALF_W + 4) dx -= (p.x + HALF_W - 4) * 0.4
    const least = p.job && p.job.hole != null && Math.abs(p.job.hole) > 4 && p.y < this.los - 1 ? -0.4 : 0.25
    if (dy * dir < least) dy = least * dir
    const m = Math.hypot(dx, dy)
    p.wx = dx / m * p.speed; p.wy = dy / m * p.speed
    if (threat && dist(p, threat) < 1.9 && p.cool <= 0 && this.rng() < 0.014 * this.skill.read) {
      p.jdir = threat.x > p.x ? -1 : 1; p.x += p.jdir * 0.8; p.juke = 0.4; p.cool = 1.4; this.emit('juke')
    }
  }

  move(p, dt) {
    if (p.juke > 0) p.juke -= dt
    if (p.arm > 0) p.arm -= dt
    if (p.jump > 0) p.jump -= dt
    if (p.grab > 0) p.grab -= dt
    if (p.state === 'fall') {
      // Wrapped up and going down: momentum carries the pile a little further.
      p.vx *= 0.93; p.vy *= 0.93
      if (p.t > p.hold) p.state = 'down', p.t = 0, p.hold = 99
    } else if (p.state === 'dive') {
      p.vx *= 0.93; p.vy *= 0.93
      if (p.t > p.hold) p.state = 'down', p.t = 0, p.hold = this.ball.holder === p ? 99 : 0.9
    } else if (p.state === 'stumble' || p.state === 'down') {
      p.vx *= 0.85; p.vy *= 0.85
      if (p.t > p.hold) p.state = 'run', p.t = 0
    } else {
      if (p.state === 'throw' && p.t > 0.45) p.state = 'run'
      if (p === this.ball.holder && this.thrown !== null && p.i !== 0) { const k = p.gather > 0 ? 0.5 : p.job && p.job.type === 'handoff' && p.y < this.los + 2 ? 1 : 0.91; p.wx = (p.wx || 0) * k; p.wy = (p.wy || 0) * k; p.gather -= dt }
      const ax = (p.wx || 0) - p.vx, ay = (p.wy || 0) - p.vy, a = Math.hypot(ax, ay), m = p.acc * dt
      if (a > m) { p.vx += ax / a * m; p.vy += ay / a * m } else { p.vx += ax; p.vy += ay }
    }
    p.x += p.vx * dt; p.y += p.vy * dt
    p.x = clamp(p.x, -HALF_W - 4, HALF_W + 4); p.y = clamp(p.y, -11, 111)
    const sp = Math.hypot(p.vx, p.vy)
    p.phase += sp * dt * 1.9
    if (p.state === 'run') {
      const look = p.foe ? Math.atan2(p.foe.x - p.x, p.foe.y - p.y) : sp > 0.8 ? Math.atan2(p.vx, p.vy) : p.i === 0 && p.team === 0 && !this.thrown ? 0 : null
      if (look != null) { let d = look - p.face; d = Math.atan2(Math.sin(d), Math.cos(d)); p.face += d * Math.min(1, dt * 14) }
    }
  }

  shove() {
    const P = this.players
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const a = P[i], b = P[j]
      if (a.state === 'down' || b.state === 'down') continue
      // Runners slip past their own blockers.
      if (a.team === b.team && (a === this.ball.holder || b === this.ball.holder)) continue
      const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy
      if (d2 > 0.64 || d2 < 1e-6) continue
      const d = Math.sqrt(d2), k = (0.8 - d) / d, wa = b.mass / (a.mass + b.mass) // the lighter man gives more ground
      a.x -= dx * k * wa; a.y -= dy * k * wa; b.x += dx * k * (1 - wa); b.y += dy * k * (1 - wa)
    }
    for (const p of P) { p.x = clamp(p.x, -HALF_W - 4, HALF_W + 4); p.y = clamp(p.y, -11, 111) } // a shove never puts anyone through the wall
  }

  judge() {
    const h = this.ball.holder
    if (!h) return
    const spot = this.ball.y
    const dir = h.team === 1 ? -1 : 1
    // Scoring and the sidelines
    if (dir === 1 && this.ball.y >= 100) return this.end('td', { team: 0, y: 100 })
    if (dir === -1 && this.ball.y <= 0) return this.end('td', { team: 1, y: 0 })
    if (Math.abs(h.x) > HALF_W) return this.end('out', { y: spot, x: h.x })
    if (h.state === 'down') {
      const t = this.tk || {}
      if (t.fumble) return this.end('fumble', { y: spot, x: h.x, lost: t.lost })
      return this.end('tackle', { y: spot, x: h.x, sack: !!t.sack && spot < this.los })
    }
    if (h.state === 'fall') return
    for (const q of this.players) {
      if (q.team === h.team || q.state === 'down' || q.state === 'stumble' || q.cool > 0 || q.foe) continue
      const d = dist(q, h), diving = q.state === 'dive'
      if (d > (diving ? 1.45 : 1.1)) continue
      // A tackle attempt: jukes and fresh speed break it.
      let miss = 0.04
      if (h.juke > 0) miss += 0.42
      if (h.i === 1 && h.team === 0 && this.kind === 'scrimmage' && spot < this.los + 3) miss += 0.24 // a back runs through arm tackles
      if (h === this.control) miss += 0.05 * (2 - (this.o.level || 0))
      if (diving) miss -= 0.03
      if (h.arm > 0) miss += 0.42
      if (h.i === 0 && h.team === 0 && !this.thrown) miss = 0.08
      if (this.o.off && this.o.off.sneak && h.i === 0 && h.team === 0 && spot < this.los + 1.2) miss = 0.32 // the pile leans forward
      if (this.user === 'def' && q === this.control) miss -= 0.12
      if (h.state === 'dive') miss = 0
      if (this.rng() < miss) {
        q.state = 'stumble'; q.t = 0; q.hold = 0.6; q.cool = 1.1
        this.emit('broken')
        continue
      }
      const hard = Math.hypot(q.vx - h.vx, q.vy - h.vy) > 10.5
      // The two of them go down together, moving the way the heavier and faster one was going.
      const mh = h.mass, mq = q.mass * (diving ? 1.15 : 1)
      const kx = (h.vx * mh + q.vx * mq) / (mh + mq) * 0.8, ky = (h.vy * mh + q.vy * mq) / (mh + mq) * 0.8
      if (h.state === 'dive') { h.state = 'down'; h.t = 0; h.hold = 99 }
      else { h.state = 'fall'; h.t = 0; h.hold = hard ? 0.18 : 0.3; h.vx = kx; h.vy = ky }
      q.state = 'down'; q.t = 0; q.hold = 99; q.vx = kx; q.vy = ky
      this.tackler = q
      this.emit(hard ? 'bighit' : 'tackle', { x: h.x, y: h.y })
      const sack = h.i === 0 && h.team === 0 && this.kind === 'scrimmage' && !this.thrown && spot < this.los
      // Big hits can knock it loose, rarely. A wet ball is harder to hold.
      this.tk = { sack }
      if (hard && this.kind === 'scrimmage' && !this.intercepted && this.rng() < 0.035 * (1 + (1 - this.grip) * 5)) { this.tk.fumble = true; this.tk.lost = this.rng() < 0.6 }
      return
    }
    if (this.time > 25) this.end('tackle', { y: spot, x: h.x })
  }

  end(type, info = {}) {
    if (this.done) return
    const h = this.ball.holder
    this.done = {
      type, ...info, intercepted: this.intercepted, caught: this.thrown && !!h && h.i !== 0,
      // who did what, as indexes into the two line-ups, for the box score and the call of the play
      carrier: h ? h.i : null, air: !!this.air, target: this.target == null ? null : this.target, tackler: this.tackler ? this.tackler.i : null, picker: this.picker == null ? null : this.picker,
    }
    if (type === 'incomplete') this.done.y = this.los
    this.emit('whistle', { result: this.done })
  }
}
