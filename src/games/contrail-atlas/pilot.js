// A computer pilot. It flies the same stick as a person: used by the tests, by the aeroplane behind the menus,
// and by the autopilot button. No DOM, no three.js.
import { G } from './sim.js'
const D = Math.PI / 180
const clamp = (v, a, b) => v < a ? a : v > b ? b : v
const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a }

export class Pilot {
  constructor(flight) { this.f = flight; this.mode = 'idle'; this.int = 0; this.route = []; this.done = false }

  takeoff(climbTo = 300) { this.mode = 'takeoff'; this.climbTo = this.f.y + climbTo; this.rwy = this.f.world.runwayAt(this.f.x, this.f.z, 30); this.done = false; return this }
  /** Fly through points in turn: [{ x, z, alt, speed? }]. */
  fly(points, loop = false) { this.mode = 'route'; this.route = points.slice(); this.loop = loop; this.at = 0; this.done = false; return this }
  /** Keep a heading (radians) and a height. */
  keep(heading, alt, speed) { this.mode = 'keep'; this.heading = heading; this.alt = alt; this.speed = speed; this.done = false; return this }
  land(airport) {
    const f = this.f, a = airport, d = Math.min(a.approach.dist, 9000)
    this.mode = 'land'; this.airport = a; this.stage = 'join'; this.done = false
    const fix = this.fix = { x: a.x - a.dx * (a.half + d), z: a.z - a.dz * (a.half + d), alt: a.elev + 15 + d * Math.tan(a.approach.glide * D) }
    const along = (f.x - fix.x) * a.dx + (f.z - fix.z) * a.dz, across = (f.x - fix.x) * -a.dz + (f.z - fix.z) * a.dx
    this.join = []
    const toEnd = (a.x - a.dx * a.half - f.x) * a.dx + (a.z - a.dz * a.half - f.z) * a.dz
    if (toEnd > 600 && Math.abs(across) < 350 + toEnd * 0.08 && Math.cos(f.heading - a.rad) > 0.85) this.stage = 'final' // already lined up
    else if (along > -800 && Math.hypot(along, across) > 2500) { // beside or past the way in: go round the outside
      const side = across >= 0 ? 1 : -1
      this.join.push({ x: fix.x - a.dz * 3500 * side - a.dx * 1500, z: fix.z + a.dx * 3500 * side - a.dz * 1500, alt: fix.alt + 150 })
      this.join.push({ x: fix.x - a.dx * 3000, z: fix.z - a.dz * 3000, alt: fix.alt + 60 })
    }
    return this
  }

  steer(bankWant) { // bank in radians, right positive
    const f = this.f, hold = f.aid.level > 0.45
    f.input.roll = hold ? clamp(bankWant / (45 * D), -1, 1) : clamp(2.2 * (bankWant - f.bank) / Math.max(0.6, f.plane.rollRate), -1, 1)
  }
  climb(gammaWant, gain = 7) { const f = this.f; f.input.pitch = clamp(gain * (gammaWant - f.gamma) - f.w.q * 0.6, -1, 1); if (Math.abs(f.input.pitch) < 0.07) f.input.pitch = f.input.pitch < 0 ? -0.07 : 0.07 }
  power(speedWant) { const f = this.f, e = speedWant - f.ias; this.int = clamp(this.int + e * 0.0009, -0.3, 0.5); f.input.throttle = clamp(0.45 + e * 0.07 + this.int + Math.sin(Math.max(0, f.gamma)) * 2.5, 0, 1) }
  toward(x, z, bankMax = 28) {
    const f = this.f, brg = Math.atan2(x - f.x, -(z - f.z)), track = f.gs > 5 ? Math.atan2(f.vx, -f.vz) : f.heading
    const err = wrap(brg - track), d = Math.hypot(x - f.x, z - f.z), turn = f.gs * f.gs / (G * Math.tan(bankMax * D))
    if (this.wide) { if (d > turn * 2.6 || Math.abs(err) < 0.5) this.wide = false } else if (d < turn * 1.8 && Math.abs(err) > 1.0) this.wide = true
    this.steer(this.wide ? 0 : clamp(err * 1.5, -bankMax * D, bankMax * D)) // too close to turn onto it: fly on, then come back
  }
  level(alt) {
    const f = this.f, slow = f.ias < f.vs0 * 1.25
    let g = clamp((alt - f.y) / Math.max(f.tas * 10, 300), -0.11, 0.14)
    if (slow) g = Math.min(g, (f.ias - f.vs0 * 1.12) * 0.02)
    // don't fly into a hill: look ahead and go over
    const t = 14, px = f.x + f.vx * t, pz = f.z + f.vz * t, need = Math.max(f.world.surface(px, pz), f.world.surface(f.x + f.vx * t * 0.5, f.z + f.vz * t * 0.5)) + 160
    if (f.y + f.vy * t < need) g = Math.max(g, clamp((need - f.y) / (f.tas * t), 0, 0.2))
    this.climb(g)
  }

  update() {
    const f = this.f, i = f.input, P = f.plane
    if (f.crashed) return
    i.yaw = 0; i.brake = 0
    const cruise = Math.min(P.vne * 0.8, f.vs0 * 2.3)
    if (this.mode === 'takeoff') {
      i.throttle = 1
      if (f.onGround) {
        const a = this.rwy && this.rwy.airport, hd = a ? a.rad + (Math.cos(f.heading - a.rad) < 0 ? Math.PI : 0) : f.heading
        this.hd = hd
        let across = 0; if (a) across = ((f.x - a.x) * -a.dz + (f.z - a.z) * a.dx) * (Math.cos(f.heading - a.rad) < 0 ? -1 : 1)
        i.roll = clamp(wrap(hd - f.heading) * 3 - across * 0.02, -1, 1)
        i.pitch = f.ias > f.vs1 * 1.08 ? 0.7 : 0
      } else {
        this.steer(clamp(wrap((this.hd ?? f.heading) - f.heading) * 1.5, -0.3, 0.3)); this.climb(clamp(0.05 + (f.ias - f.vs0 * 1.3) * 0.012, 0.02, 0.2))
        if (f.y >= this.climbTo) { this.done = true; this.keep(f.heading, f.y, cruise) }
      }
    } else if (this.mode === 'route') {
      const p = this.route[this.at]
      if (!p) { this.done = true; this.keep(f.heading, f.y, cruise); return }
      this.toward(p.x, p.z); this.level(p.alt); this.power(p.speed || cruise)
      const d = Math.hypot(p.x - f.x, p.z - f.z)
      if (d < (p.r || 220) || (d < 900 && (p.x - f.x) * f.vx + (p.z - f.z) * f.vz < 0)) { this.at++; if (this.loop && this.at >= this.route.length) this.at = 0 }
    } else if (this.mode === 'keep') {
      const track = f.gs > 5 ? Math.atan2(f.vx, -f.vz) : f.heading
      this.steer(clamp(wrap(this.heading - track) * 1.5, -25 * D, 25 * D)); this.level(this.alt); this.power(this.speed || cruise)
    } else if (this.mode === 'land') this.landing()
  }

  landing() {
    const f = this.f, i = f.input, P = f.plane, a = this.airport, gl = a.approach.glide * D
    const vapp = f.vs1 * (1.3 + (gl > 4.5 * D ? 0.05 : 0))
    const px = f.x - a.x, pz = f.z - a.z, along = px * a.dx + pz * a.dz, across = px * -a.dz + pz * a.dx
    const aim = Math.min(260, a.length * 0.22), toAim = -a.half + aim - along // metres still to run to the aiming point
    if (f.onGround) { // roll out along the middle
      i.throttle = 0; i.pitch = 0; i.brake = 1
      i.roll = clamp(wrap(a.rad - f.heading) * 3 - across * 0.03, -1, 1)
      if (f.gs < 0.5) this.done = true
      return
    }
    if (this.stage === 'join') {
      const p = this.join[0] || this.fix
      this.toward(p.x, p.z); this.level(p.alt); this.power(Math.max(vapp * 1.15, Math.min(f.vs0 * 1.7, P.vne * 0.6)))
      const d = Math.hypot(p.x - f.x, p.z - f.z)
      if (d < 700) { if (this.join.length) this.join.shift(); else this.stage = 'final' }
      if (!this.join.length && toAim > 0 && toAim < a.approach.dist + a.half && Math.abs(across) < 400 && Math.abs(wrap(a.rad - f.heading)) < 0.5) this.stage = 'final'
      return
    }
    i.gear = true; if (!P.noFlaps) i.flaps = toAim < 5000 ? 2 : 1
    // sideways: aim at a point on the centre line ahead
    const look = clamp(toAim * 0.3, 250, 1500), track = f.gs > 5 ? Math.atan2(f.vx, -f.vz) : f.heading
    const want = a.rad - Math.atan2(across, look)
    this.steer(clamp(wrap(want - track) * 1.9, -25 * D, 25 * D))
    const wheels = f.y - P.gearH - a.elev, pathAlt = Math.max(0, toAim) * Math.tan(gl)
    const flareAt = 4 + P.gearH * 1.6 + f.gs * 0.05
    if (wheels < flareAt && toAim < 600) { // round out and let it settle
      i.throttle = 0
      const sinkWant = -0.5 - 1.2 * clamp(wheels / flareAt, 0, 1)
      this.climb(Math.asin(clamp(sinkWant / Math.max(f.tas, 15), -0.2, 0.2)), 12)
      this.steer(clamp(wrap(a.rad - track) * 1.5 - across * 0.004, -8 * D, 8 * D))
      return
    }
    this.climb(-gl + clamp((pathAlt - wheels) / Math.max(f.tas * 5, 120), -0.09, 0.09), 9)
    this.power(vapp)
    i.brake = f.ias > vapp + 5 ? clamp((f.ias - vapp - 5) / 8, 0, 1) : 0
    if (toAim < -a.length * 0.5) { this.stage = 'join'; this.land(a) } // missed it: go round
  }
}
void G
