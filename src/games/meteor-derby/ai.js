// The computer's drivers. Each reads the match and fills in the same inputs a person would give.
import { ARENA, BALL_R } from './arena.js'
import { TUNE } from './sim.js'

const { hx, hz, goalW, goalD } = ARENA
const clamp = (v, a, b) => v < a ? a : v > b ? b : v

/** Everything a driver can do, from one number: 0 is a learner, 1 is the best there is. */
export function skillSet(s) {
  s = clamp(s, 0, 1)
  return {
    s, speed: 0.4 + 0.6 * Math.min(1, s * 1.25) ** 0.7, miss: 0.25 + 6 * (1 - s) ** 1.7, think: 0.5 - 0.42 * s, dither: 0.42 * (1 - s) ** 3,
    power: 0.5 + 0.5 * Math.min(1, s / 0.45),
    aim: Math.max(0, s - 0.45) * 0.9, jump: s > 0.3, flip: s > 0.5 ? (s - 0.5) * 1.6 : 0, boost: clamp((s - 0.12) / 0.55, 0, 1), late: 0.15,
  }
}

export class Bot {
  constructor(sim, car, skill, random) {
    this.sim = sim; this.car = car; this.random = random
    this.skill = typeof skill === 'number' ? skillSet(skill) : skill
    this.wait = 0; this.plan = null; this.seq = null; this.stuck = 0; this.back = 0; this.mark = { x: car.x, z: car.z, t: 0 }
    this.lastPhase = ''
    car.aim = this.skill.aim; car.power = this.skill.power
  }

  role() {
    const { sim, car } = this, b = sim.ball, dir = car.team === 0 ? 1 : -1
    const mates = sim.cars.filter(c => c.team === car.team)
    if (mates.length === 1) return 'chase'
    const cost = c => Math.hypot(c.x - b.x, c.z - b.z) / 28 + ((c.x - b.x) * dir > 1 ? 0.9 : 0) + c.i * 0.001
    const order = mates.slice().sort((p, q) => cost(p) - cost(q))
    const rank = order.indexOf(car)
    if (rank === 0) return 'chase'
    // Whoever is nearest their own goal among the rest minds it.
    const rest = order.slice(1).sort((p, q) => p.x * dir - q.x * dir)
    return rest[0] === car ? 'keep' : 'support'
  }

  think() {
    const { sim, car, skill, random } = this, b = sim.ball, dir = car.team === 0 ? 1 : -1
    if (random() < skill.dither) { this.plan = { mode: 'dither', tx: car.x + car.fx * 12, tz: car.z + car.fz * 12, by: 0, at: 0 }; return }
    let role = this.role()
    const ahead = sim.lookAhead()
    const threat = ahead.goal >= 0 && ahead.goal !== car.team
    const ownX = -dir * hx
    if (role === 'keep' && (threat || Math.abs(b.x - ownX) < 24 && Math.hypot(car.x - b.x, car.z - b.z) < 22)) role = 'chase'
    if (role === 'support' && Math.hypot(car.x - b.x, car.z - b.z) < 11) role = 'chase'
    if (role === 'keep') {
      this.plan = { mode: 'keep', tx: ownX + dir * 6, tz: clamp(b.z * 0.3, -6, 6), by: 0, at: 0 }
      return
    }
    if (role === 'support') {
      if (car.boost < 35) {
        let best = null, bd = 1e9
        for (const p of sim.pads) { if (p.wait > 0 || (p.x - b.x) * dir > 4) continue; const d = Math.hypot(p.x - car.x, p.z - car.z) * (p.big ? 0.6 : 1); if (d < bd) { bd = d; best = p } }
        if (best) { this.plan = { mode: 'pad', tx: best.x, tz: best.z, by: 0, at: 0 }; return }
      }
      this.plan = { mode: 'support', tx: clamp(b.x - dir * 20, -hx + 10, hx - 10), tz: clamp(-b.z * 0.45, -hz + 8, hz - 8), by: 0, at: 0 }
      return
    }
    // Chase: find the first place the ball can be met.
    const reach = skill.jump ? 4.7 : 3.2
    const pace = Math.max(13, TUNE.top * car.top * skill.speed * 0.85)
    let hit = null
    const now = { x: b.x, y: b.y, z: b.z, t: 0 }
    for (const p of [now, ...ahead.pts]) {
      if (p.y > reach || Math.abs(p.x) > hx - 0.5) continue
      const dx = p.x - car.x, dz = p.z - car.z, d = Math.hypot(dx, dz)
      const turn = Math.abs(Math.atan2(dx * (car.fy * car.uz - car.fz * car.uy) + dz * (car.fx * car.uy - car.fy * car.ux), dx * car.fx + dz * car.fz))
      if ((d - 3) / pace + turn * 0.3 <= p.t + 0.05) { hit = p; break }
    }
    if (!hit) hit = ahead.pts[ahead.pts.length - 1] || now
    // Beaten to it in our own half: a good driver drops back between the ball and the goal instead of chasing its tail.
    if (skill.s > 0.4 && (hit.x - ownX) * dir < hx) {
      let rival = 1e9
      for (const o of sim.cars) if (o.team !== car.team && (o.x - hit.x) * dir > -2) rival = Math.min(rival, Math.hypot(o.x - hit.x, o.z - hit.z))
      const mine = Math.hypot(car.x - hit.x, car.z - hit.z)
      if (rival + 7 < mine && (car.x - hit.x) * dir > -3) {
        const k = 0.5
        this.plan = { mode: 'shadow', tx: clamp(hit.x + (ownX + dir * 4 - hit.x) * k, -hx + 6, hx - 6), tz: hit.z * (1 - k), by: 0, at: 0 }
        return
      }
    }
    // Aim through the ball at the goal; deep in defence, just clear it up the nearer wing.
    // Good drivers look for the lane with no opponent in it: either corner of the goal, or out to a wing.
    let gx = dir * (hx + 3) - hit.x, gz = (random() - 0.5) * 8 - hit.z
    if ((hit.x - ownX) * dir < 20) { gx = dir * 30; gz = (hit.z >= 0 ? 1 : -1) * 16 + (random() - 0.5) * 8 }
    else if (skill.s > 0.4) {
      let best = -1e9
      for (const [ax, az, bonus] of [[dir * (hx + 3) - hit.x, -hit.z, 4], [dir * (hx + 3) - hit.x, 6 - hit.z, 4.3], [dir * (hx + 3) - hit.x, -6 - hit.z, 4.3], [dir * 20, 14, 0], [dir * 20, -14, 0]]) {
        const al = Math.hypot(ax, az), ux = ax / al, uz = az / al
        let clear = 6
        for (const o of sim.cars) {
          if (o.team === car.team) continue
          const along = (o.x - hit.x) * ux + (o.z - hit.z) * uz
          if (along < 0 || along > 26) continue
          clear = Math.min(clear, Math.abs((o.x - hit.x) * uz - (o.z - hit.z) * ux))
        }
        const score = clear + bonus + random() * 0.5
        if (score > best) { best = score; gx = ax; gz = az; car.aimZ = bonus ? az + hit.z : hit.z + az * 2 }
      }
    }
    const gl = Math.hypot(gx, gz) || 1; gx /= gl; gz /= gl
    const tox = hit.x - car.x, toz = hit.z - car.z, tl = Math.hypot(tox, toz) || 1
    const lined = (tox * gx + toz * gz) / tl
    const miss = (random() - 0.5) * 2 * skill.miss
    let tx, tz, mode = 'chase'
    if (lined < 0.25 && tl > 4) {
      // On the wrong side of it: swing round behind.
      const side = (-gz * (car.x - hit.x) + gx * (car.z - hit.z)) >= 0 ? 1 : -1
      tx = hit.x - gx * 8 - gz * 5.5 * side; tz = hit.z - gz * 8 + gx * 5.5 * side; mode = 'round'
      // No room to get behind it (it's against a wall or in a corner): any touch beats circling, so hit it from here,
      // unless that would put it in our own net.
      const mouth = Math.abs(hit.z) < goalW + 3 && (hit.x - ownX) * dir < 16
      if (!mouth && (Math.abs(tx) > hx - ARENA.r + 1 || Math.abs(tz) > hz - ARENA.r + 1)) { tx = hit.x - tox / tl * 1.5; tz = hit.z - toz / tl * 1.5; mode = 'poke' }
    } else { tx = hit.x - gx * (BALL_R + 1.2) - gz * miss; tz = hit.z - gz * (BALL_R + 1.2) + gx * miss }
    // Close enough and lined up: hit it hard. Otherwise keep it close and walk it up the field.
    const shoot = mode === 'chase' && lined > 0.8 && Math.hypot(dir * hx - hit.x, hit.z) < 30 + 14 * skill.s
    const deep = Math.abs(tz) < goalW - 1.6 ? hx + goalD - 2 : hx - 2      // a driver may go into a goal to dig the ball out
    this.plan = { mode, shoot, tx: clamp(tx, -deep, deep), tz: clamp(tz, -hz + 2, hz - 2), by: hit.y, at: sim.tick + hit.t * 60, bx: hit.x, bz: hit.z }
  }

  /** Call once a step, before sim.step(). */
  update() {
    const { sim, car, skill, random } = this, inp = sim.inputs[car.i], b = sim.ball
    inp.throttle = 0; inp.steer = 0; inp.pitch = 0; inp.boost = false; inp.jump = false
    if (car.dead > 0) return
    if (sim.phase !== this.lastPhase) {
      this.lastPhase = sim.phase
      if (sim.phase === 'play') { this.wait = skill.late * (0.5 + random()); this.plan = null; this.seq = null }
    }
    if (sim.phase === 'countdown' || sim.phase === 'over') return
    if (sim.phase === 'goal') { inp.throttle = 0.3; return }
    this.wait -= 1 / 60
    if (this.wait <= 0 || !this.plan) { if (this.wait <= 0 || this.plan) this.think(); if (!this.plan) return; this.wait = skill.think * (0.7 + 0.6 * random()) }
    const p = this.plan
    // A flip in progress: tap, let go, tap again leaning forward.
    if (this.seq) {
      const n = this.seq.n++
      inp.throttle = 1
      if (n < 3) inp.jump = true
      else if (n >= 8 && n < 11) { inp.jump = true; inp.pitch = -1 }
      else if (n > 40 || (n > 12 && car.grounded)) this.seq = null
      return
    }
    const rx = car.fy * car.uz - car.fz * car.uy, rz = car.fx * car.uy - car.fy * car.ux
    let dx = p.tx - car.x, dz = p.tz - car.z
    const dist = Math.hypot(dx, dz), dir = car.team === 0 ? 1 : -1
    // Never drive through the ball from the side that would knock it towards our own goal: go round it.
    const ox = b.x - car.x, oz = b.z - car.z, along = (ox * dx + oz * dz) / (dist || 1)
    if (p.mode !== 'poke' && ox * dir < -0.5 && along > 0 && along < dist + 2 && along < 16 && b.y < 5) {
      const off = (ox * dz - oz * dx) / (dist || 1)       // which side of our path the ball is on
      if (Math.abs(off) < 5) {
        const s = off >= 0 ? -1 : 1, px = -dz / (dist || 1), pz = dx / (dist || 1)
        dx = ox + px * 6.5 * s; dz = oz + pz * 6.5 * s
      }
    }
    const ang = Math.atan2(dx * rx + dz * rz, dx * car.fx + dz * car.fz)
    const speed = Math.hypot(car.vx, car.vy, car.vz)
    // Backing out when wedged.
    if (sim.tick - this.mark.t > 60) {
      const moved = Math.hypot(car.x - this.mark.x, car.z - this.mark.z)
      this.stuck = moved < 1.2 && p.mode !== 'keep' ? this.stuck + 1 : 0
      if (this.stuck >= 2) { this.back = 45; this.stuck = 0 }
      this.mark = { x: car.x, z: car.z, t: sim.tick }
    }
    if (this.back > 0) { this.back--; inp.throttle = -1; inp.steer = ang > 0 ? -1 : 1; return }
    inp.steer = clamp(ang * 2.4, -1, 1)
    if (!car.grounded) { inp.throttle = 1; return }
    if (p.mode === 'shadow') { inp.throttle = dist < 3 ? 0.2 : skill.speed; if (dist > 14 && Math.abs(ang) < 0.2 && car.boost > 20) inp.boost = true; return }
    if (p.mode === 'keep' || p.mode === 'support' || p.mode === 'dither') {
      inp.throttle = dist < 3.5 ? 0 : dist < 10 ? 0.5 : skill.speed
      if (p.mode === 'dither') inp.throttle = 0.35
      if (Math.abs(ang) > 1.3 && dist > 3.5) inp.throttle = Math.min(inp.throttle, 0.45)
      return
    }
    let th = skill.speed
    if (Math.abs(ang) > 1.2) th = Math.min(th, 0.5)
    const left = (p.at - sim.tick) / 60
    if (p.mode === 'chase' && left > dist / Math.max(speed, 9) + 0.4) th = Math.min(th, 0.3)   // early: don't overrun it
    const bd = Math.hypot(b.x - car.x, b.z - car.z)
    let rival = 1e9
    for (const o of sim.cars) if (o.team !== car.team) rival = Math.min(rival, Math.hypot(o.x - b.x, o.z - b.z))
    const race = rival < bd + 9
    if (p.mode === 'poke') th = Math.min(th, 0.7)
    if (p.mode === 'chase' && !p.shoot && !race && bd < 15) th = Math.min(th, 0.62)
    inp.throttle = th
    const far = p.shoot ? 8 : p.mode === 'round' ? 16 : 34 - 14 * skill.boost
    if (skill.boost > 0 && Math.abs(ang) < 0.18 && car.boost > 4 && car.uy > 0.9 && (dist > far || (race && dist > 10)) && random() < 0.2 + skill.boost) inp.boost = true
    if (p.mode === 'chase') {
      if (skill.jump && p.by > 3 && left < 0.22 + (p.by - 3) * 0.09 && dist < 6) inp.jump = true
      else if (skill.flip && p.shoot && bd < 7 && bd > 4.2 && b.y < 2.8 && speed > 12 && Math.abs(ang) < 0.2 && random() < skill.flip * 0.3) this.seq = { n: 0 }
    }
  }
}
