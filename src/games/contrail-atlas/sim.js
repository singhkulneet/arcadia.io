// The flight model. One aeroplane in the air of one place: lift, drag, thrust and weight move it, and the stick asks for
// an angle of attack rather than moving surfaces directly, so it flies the same on a thumb stick and on keys.
// No DOM and no three.js: the tests fly it in node.
export const STEP = 1 / 60
export const G = 9.81, KT = 1.94384, FT = 3.28084
const D = Math.PI / 180
const clamp = (v, a, b) => v < a ? a : v > b ? b : v
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a }

export function seeded(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296 } }
export const density = y => 1.225 * Math.exp(-Math.max(0, y) / 8500)

/** Slowest level flight, metres a second at sea level. flap 0 to 1. */
export function stallSpeed(P, flap = 0) { if (P.noFlaps) flap = 0; const cl = P.CLa * (P.aStall - 2 * D * flap - P.aL0) + P.flapCL * flap; return Math.sqrt(2 * P.mass * G / (1.225 * P.S * cl)) }

function rot(q, x, y, z, o) { // rotate a vector by a quaternion [x, y, z, w]
  const qx = q[0], qy = q[1], qz = q[2], qw = q[3]
  const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x)
  o[0] = x + qw * tx + qy * tz - qz * ty; o[1] = y + qw * ty + qz * tx - qx * tz; o[2] = z + qw * tz + qx * ty - qy * tx
  return o
}
/** Heading clockwise from north, pitch up, bank right wing down. North is -z, east +x, up +y. */
export function attitude(heading, pitch, bank, q = [0, 0, 0, 1]) {
  const a = -heading / 2, b = pitch / 2, c = -bank / 2
  const ya = Math.sin(a), wa = Math.cos(a), xb = Math.sin(b), wb = Math.cos(b), zc = Math.sin(c), wc = Math.cos(c)
  // Ry(a) * Rx(b)
  const x1 = wa * xb, y1 = ya * wb, z1 = -ya * xb, w1 = wa * wb
  // * Rz(c)
  q[0] = x1 * wc + y1 * zc; q[1] = y1 * wc - x1 * zc; q[2] = z1 * wc + w1 * zc; q[3] = w1 * wc - z1 * zc
  return q
}

export class Flight {
  /**
   * world: a World. plane: an entry of PLANES. aid: { level } from 1 (everything helps) to 0 (nothing does), read live.
   * wind: { from (degrees), speed (m/s), gust (0 to 1) }.
   */
  constructor({ world, plane, aid = { level: 1 }, wind = null, random = seeded(1), auto = true }) {
    this.world = world; this.plane = plane; this.aid = aid; this.random = random; this.auto = auto
    this.wind = wind || { from: 0, speed: 0, gust: 0 }
    this.input = { pitch: 0, roll: 0, yaw: 0, throttle: 0, brake: 0, flaps: 0, gear: true }
    this.q = [0, 0, 0, 1]; this.w = { p: 0, q: 0, r: 0 }
    this.f = [0, 0, -1]; this.u = [0, 1, 0]; this.r = [1, 0, 0]
    this.x = 0; this.y = 0; this.z = 0; this.vx = 0; this.vy = 0; this.vz = 0
    this.events = []; this.phase = [random() * 9, random() * 9, random() * 9]
    this.vs0 = stallSpeed(plane, 0); this.vs1 = stallSpeed(plane, plane.noFlaps ? 0 : 1)
    this.reset()
  }

  reset() {
    Object.assign(this, { time: 0, power: 0, gear: 1, flap: 0, spoiler: 0, onGround: false, crashed: null, stalled: false, hold: 0, holding: false,
      ias: 0, tas: 0, alpha: 0, beta: 0, gload: 1, agl: 0, vs: 0, heading: 0, pitch: 0, bank: 0, gamma: 0, airTime: 0, groundTime: 0, wx: 0, wy: 0, wz: 0, shake: 0 })
    this.w.p = this.w.q = this.w.r = 0
  }

  /** At the start of a runway, ready to go. */
  onRunway(a, reverse = a.departReverse) {
    this.reset()
    const s = reverse ? -1 : 1, back = a.half - Math.min(60, a.half * 0.15)
    this.x = a.x - a.dx * back * s; this.z = a.z - a.dz * back * s
    this.y = this.world.surface(this.x, this.z) + this.plane.gearH
    attitude(a.rad + (reverse ? Math.PI : 0), 0, 0, this.q)
    this.vx = this.vy = this.vz = 0; this.onGround = true; this.input.gear = true; this.input.flaps = this.plane.noFlaps ? 0 : 1; this.flap = this.input.flaps / 2
    this.input.throttle = 0; this.input.brake = 0
    this.derive(); return this
  }
  /** Flying. speed is true airspeed; alt is above sea level. */
  inAir({ x, z, alt, heading, speed, gamma = 0 }) {
    this.reset()
    this.x = x; this.z = z; this.y = Math.max(alt, this.world.surface(x, z) + 60)
    attitude(heading, gamma + 3 * D, 0, this.q)
    this.vx = Math.sin(heading) * Math.cos(gamma) * speed; this.vz = -Math.cos(heading) * Math.cos(gamma) * speed; this.vy = Math.sin(gamma) * speed
    this.power = this.input.throttle = 0.6; this.gear = this.plane.retract ? 0 : 1; this.input.gear = !this.plane.retract; this.input.flaps = 0
    this.hold = gamma; this.holding = true
    this.derive(); return this
  }
  /** On the way in to a runway, `dist` metres from its near end (or as far out as the hills allow). */
  onFinal(a, dist = 1e9) {
    const d = Math.min(dist, a.approach.dist), gl = a.approach.glide * D
    this.inAir({ x: a.x - a.dx * (a.half + d), z: a.z - a.dz * (a.half + d), alt: a.elev + 15 + d * Math.tan(gl), heading: a.rad, speed: this.vs1 * 1.45, gamma: -gl })
    this.input.gear = true; this.gear = 1; this.input.flaps = this.plane.noFlaps ? 0 : 1; this.flap = 0.5; this.power = this.input.throttle = 0.35
    return this
  }

  windAt() {
    const w = this.wind, a = w.from * D, t = this.time, p = this.phase
    const g = (w.gust + (this.rough || 0)) * (0.35 + 0.65 * smooth(0, 300, this.agl + 60)) // rough: bumps from being inside cloud
    const gust = Math.sin(t * 0.83 + p[0]) * 0.5 + Math.sin(t * 2.1 + p[1]) * 0.3 + Math.sin(t * 4.7 + p[2]) * 0.2
    const sp = w.speed * (1 + 0.35 * gust * w.gust) * (0.55 + 0.45 * smooth(0, 400, this.agl))
    this.wx = -Math.sin(a) * sp + Math.sin(t * 1.7 + p[1]) * g * 2.2
    this.wz = Math.cos(a) * sp + Math.sin(t * 1.3 + p[2]) * g * 2.2
    this.wy = (Math.sin(t * 2.9 + p[0]) * 0.6 + Math.sin(t * 6.1 + p[1]) * 0.4) * g * 1.6
  }

  /** Gear and flaps for people who would rather not think about them. */
  autoConfig() {
    const P = this.plane, i = this.input
    if (this.onGround) { i.gear = true; if (!P.noFlaps && this.groundTime < 0.2 && this.ias < 10) i.flaps = 1; return }
    const climbing = this.vs > 1
    if (P.retract) {
      if (i.gear && this.agl > 60 && (climbing || this.agl > 420) && this.ias > this.vs0 * 1.25) i.gear = false
      else if (!i.gear && !climbing && this.agl < 360 && this.ias < this.vs0 * 2.1) i.gear = true
    }
    if (!P.noFlaps) {
      if (this.ias > this.vs0 * 1.75 || ((climbing || this.agl > 650) && this.agl > 150 && this.ias > this.vs0 * 1.4)) i.flaps = 0
      else if (!climbing && i.throttle < 0.7 && this.agl < 260 && this.ias < this.vs0 * 1.5) i.flaps = 2
      else if (!climbing && i.throttle < 0.7 && this.agl < 600 && this.ias < this.vs0 * 1.7 && i.flaps < 1) i.flaps = 1
      else if (i.flaps === 2 && i.throttle > 0.9 && this.agl > 15) i.flaps = 1 // going around
    }
  }

  derive() {
    const f = rot(this.q, 0, 0, -1, this.f), u = rot(this.q, 0, 1, 0, this.u), r = rot(this.q, 1, 0, 0, this.r)
    this.heading = Math.atan2(f[0], -f[2]); this.pitch = Math.asin(clamp(f[1], -1, 1)); this.bank = Math.atan2(-r[1], u[1])
    const gnd = this.world.surface(this.x, this.z)
    this.agl = this.y - gnd - this.plane.gearH; this.vs = this.vy
    const ax = this.vx - this.wx, ay = this.vy - this.wy, az = this.vz - this.wz, V = Math.hypot(ax, ay, az)
    this.tas = V; this.ias = V * Math.sqrt(density(this.y) / 1.225)
    this.gs = Math.hypot(this.vx, this.vz)
    this.gamma = V > 1 ? Math.asin(clamp(ay / V, -1, 1)) : 0
  }

  crash(why) {
    if (this.crashed) return
    this.crashed = why; this.events.push({ type: 'crash', why, speed: Math.hypot(this.vx, this.vy, this.vz) })
    this.power = 0
  }

  step() {
    const dt = STEP, P = this.plane, inp = this.input, lvl = clamp(this.aid.level, 0, 1)
    const hold = lvl > 0.45, protect = lvl > 0.2
    this.time += dt
    if (this.crashed) { // slide to a stop where it fell
      const k = Math.exp(-2.5 * dt); this.vx *= k; this.vz *= k; this.vy = 0
      this.x += this.vx * dt; this.z += this.vz * dt; this.y = Math.max(this.world.surface(this.x, this.z) + P.gearH * 0.4, this.y - 6 * dt)
      this.derive(); return
    }
    if (this.auto && (lvl > 0.45 || (this.autoAlways && lvl > 0.2))) this.autoConfig()

    // ---- systems
    const thr = clamp(inp.throttle, 0, 1), spool = P.engine === 'jet' ? 0.35 : 0.9
    this.power += clamp(thr - this.power, -dt * spool * 1.3, dt * spool)
    this.gear += clamp((P.retract && !inp.gear && !this.onGround ? 0 : 1) - this.gear, -dt / 3.5, dt / 3.5)
    const fl = P.noFlaps ? 0 : inp.flaps / 2
    this.flap += clamp(fl - this.flap, -dt * 0.22, dt * 0.22)
    this.spoiler += clamp((this.onGround ? (thr < 0.3 ? 1 : 0) : clamp(inp.brake, 0, 1)) - this.spoiler, -dt * 2.5, dt * 2.5)

    // ---- air
    this.windAt()
    const rho = density(this.y), m = P.mass, W = m * G
    const f = this.f, u = this.u, r = this.r
    const ax = this.vx - this.wx, ay = this.vy - this.wy, az = this.vz - this.wz
    const V = Math.max(0.01, Math.hypot(ax, ay, az)), vxn = ax / V, vyn = ay / V, vzn = az / V
    const vf = ax * f[0] + ay * f[1] + az * f[2], vu = ax * u[0] + ay * u[1] + az * u[2], vr = ax * r[0] + ay * r[1] + az * r[2]
    const alpha = V > 2 ? Math.atan2(-vu, Math.max(0.01, vf)) : 0, beta = V > 2 ? Math.asin(clamp(vr / V, -1, 1)) : 0
    const qbar = 0.5 * rho * V * V, qS = qbar * P.S
    const aS = P.aStall - 2 * D * this.flap, flapCL = P.flapCL * this.flap
    const lin = P.CLa * (alpha - P.aL0) + flapCL
    const sig = alpha >= 0 ? smooth(aS, aS + 7 * D, alpha) : smooth(aS * 0.8, aS * 0.8 + 7 * D, -alpha)
    const CL = lin * (1 - sig) + sig * 0.85 * Math.sin(2 * alpha)
    const AR = P.span * P.span / P.S, mach = V / 320
    // close to the ground the wing's wake is cut short: less drag, and the aeroplane floats
    const ge = 1 - 0.55 * Math.exp(-((Math.max(0, this.agl) / (0.22 * P.span)) ** 2))
    const CD = P.CD0 + CL * CL / (Math.PI * P.e * AR) * ge + P.flapCD * this.flap * this.flap + P.gearCD * this.gear + P.brakeCD * this.spoiler + sig * 1.1 * Math.sin(alpha) * Math.sin(alpha) + 0.4 * beta * beta + (mach > 0.78 ? (mach - 0.78) * (mach - 0.78) * 2.2 : 0)
    // lift acts square to the air, in the plane of the wings' up
    let lx = r[1] * vzn - r[2] * vyn, ly = r[2] * vxn - r[0] * vzn, lz = r[0] * vyn - r[1] * vxn
    const ll = Math.hypot(lx, ly, lz) || 1; lx /= ll; ly /= ll; lz /= ll
    const L = qS * CL, Dg = qS * CD, Y = -qS * 1.1 * beta
    const lapse = P.engine === 'jet' ? Math.pow(rho / 1.225, 0.7) * (1 - 0.25 * mach) : Math.pow(rho / 1.225, 0.75)
    const idle = 0.04 + 0.96 * this.power
    const T = (P.engine === 'jet' ? P.thrust : Math.min(P.staticT, P.eta * P.power / Math.max(V, 1))) * lapse * (this.power < 0.02 ? 0.02 : idle)
    let Fx = L * lx - Dg * vxn + Y * r[0] + T * f[0], Fy = L * ly - Dg * vyn + Y * r[1] + T * f[1] - W, Fz = L * lz - Dg * vzn + Y * r[2] + T * f[2]
    this.alpha = alpha; this.beta = beta; this.thrust = T
    const wasStalled = this.stalled
    this.stalled = !this.onGround && alpha > aS + 1 * D && V > 3
    if (this.stalled && !wasStalled) this.events.push({ type: 'stall' })

    const qref = 0.5 * 1.225 * (this.vs0 * 1.25) ** 2, au = qbar / qref, auth = 1.3 * au / (0.3 + au)
    const gnd = this.world.surface(this.x, this.z)

    if (this.onGround) {
      // ---- rolling on the wheels
      this.groundTime += dt; this.airTime = 0
      const rw = this.world.runwayAt(this.x, this.z), paved = !!rw || !!this.world.fieldAt(this.x, this.z)
      const hx = Math.sin(this.heading), hz = -Math.cos(this.heading)
      let fwd = this.vx * hx + this.vz * hz, side = this.vx * -hz + this.vz * hx
      const N = Math.max(0, W - L * ly), grip = N / W
      const rollMu = paved ? (rw ? 0.018 : 0.035) : 0.09, brakeMu = (paved ? 0.42 : 0.3) * clamp(inp.brake, 0, 1)
      let acc = (T - Dg) / m
      const drag = (rollMu + brakeMu) * G * grip
      if (Math.abs(fwd) < 0.3 && acc < drag + 0.05 && inp.brake > 0.1) { fwd = 0; acc = 0 } else acc -= Math.sign(fwd || 1) * drag
      fwd += acc * dt
      if (fwd < 0 && T < 100) fwd = Math.min(0, fwd + drag * dt)
      side *= Math.exp(-9 * grip * dt)
      // steering: the nose wheel when slow, the rudder when fast
      const steer = clamp(inp.roll + inp.yaw, -1, 1)
      const yawRate = steer * Math.min(Math.abs(fwd) * 0.09, 3.2 / Math.max(6, Math.abs(fwd))) * (0.4 + 0.6 * grip) + (grip < 0.6 ? beta * 0.6 * auth : 0)
      // nose up for take-off
      let pull = clamp(inp.pitch, 0, 1)
      const vLift = Math.sqrt(2 * W / (rho * P.S * (P.CLa * (9 * D - P.aL0) + flapCL)))
      if (hold && thr > 0.5 && V > vLift * 1.04) pull = Math.max(pull, 0.75)
      const want = pull * 10.5 * D * Math.min(1, auth * 1.25), rate = (want - this.pitch) * 2.2
      const pitch = clamp(this.pitch + clamp(rate, -0.25, 0.16) * dt, 0, 13 * D), heading = this.heading + yawRate * dt
      attitude(heading, pitch, this.bank * Math.exp(-8 * dt), this.q)
      const nhx = Math.sin(heading), nhz = -Math.cos(heading)
      this.vx = nhx * fwd - nhz * side; this.vz = nhz * fwd + nhx * side
      this.x += this.vx * dt; this.z += this.vz * dt
      const g2 = this.world.surface(this.x, this.z)
      this.vy = 0; this.y = g2 + P.gearH
      this.w.p = this.w.q = this.w.r = 0
      this.gload = 1; this.shake = paved ? Math.min(0.25, Math.abs(fwd) / 250) : Math.min(1, Math.abs(fwd) / 25)
      if (!paved && Math.abs(fwd) > 12) { if (this.world.water(this.x, this.z)) this.crash('water'); else if (this.world.level(this.x, this.z) < 0.955) this.crash('terrain') }
      else if (this.world.water(this.x, this.z) && !paved) this.crash('water')
      // lift beats weight: flying
      if (L * ly > W * 1.01 && pitch > 2 * D && fwd > 5) { this.onGround = false; this.vy = 0.6; this.y += 0.05; this.hold = 4 * D; this.holding = false; this.events.push({ type: 'liftoff', ias: this.ias }) }
      else if (this.groundTime > 0.5 && Math.abs(fwd) < 0.4 && !this.still) { this.still = true; this.events.push({ type: 'stopped', runway: rw, field: this.world.fieldAt(this.x, this.z) }) }
      if (Math.abs(fwd) > 2) this.still = false
      this.derive(); return
    }

    // ---- flying: the stick asks for an angle of attack between the trim angle and the limit
    this.airTime += dt; this.groundTime = 0; this.shake = this.stalled ? 0.6 : Math.min(0.5, Math.hypot(this.wy) * 0.2)
    const cb = Math.max(0.42, Math.abs(Math.cos(this.bank))), cg = Math.cos(this.gamma)
    let n = cg
    if (hold) {
      const active = Math.abs(inp.pitch) > 0.06
      if (active) this.holding = false
      else if (!this.holding) { this.holding = true; this.hold = Math.abs(this.gamma) < 1.3 * D ? 0 : this.gamma }
      // too slow to keep climbing like this: let the path sink until the speed comes back
      const slow = stallSpeed(P, this.flap) * 1.2 - this.ias
      if (this.holding && slow > 0 && this.agl > 25) this.hold = Math.max(-6 * D, this.hold - clamp(slow * 0.012, 0, 0.05) * dt)
      n = cg / cb + (this.holding ? clamp((this.hold - this.gamma) * 5, -0.6, 0.6) : 0)
      // near the ground with the wheels down, round out the descent
      if (lvl > 0.6 && this.gear > 0.9 && this.agl < 14 && this.vy < -1.6 && !active) n += clamp((-1.6 - this.vy) * 0.22, 0, 0.7) * smooth(14, 4, this.agl)
    }
    const a1 = l => (l * W / Math.max(qS, 1) - flapCL) / P.CLa + P.aL0
    const upper0 = Math.min(protect ? aS - 1.5 * D : aS + 6 * D, a1(hold ? Math.min(P.gMax, 2.6) : P.gMax))
    // on the easiest levels the stick held right back asks for a good climbing speed, not the edge of the stall
    let upper = upper0
    if (lvl > 0.6) { const easy = ((P.CLa * (aS - P.aL0) + flapCL) / 1.45 - flapCL) / P.CLa + P.aL0; upper = Math.min(upper0, easy + (upper0 - easy) * smooth(30, 10, this.agl)) }
    const lower = Math.max(-aS * 0.7, a1(hold ? -0.3 : -P.gMax * 0.45))
    const trim = clamp(a1(n), lower, upper)
    let stick = clamp(inp.pitch, -1, 1)
    if (hold) { if (stick > 0) stick *= 1 - smooth(32 * D, 48 * D, this.pitch); else stick *= 1 - smooth(32 * D, 48 * D, -this.pitch) }
    let aCmd = stick >= 0 ? trim + stick * (upper - trim) : trim + stick * (trim - lower)
    if (this.stalled && !protect) aCmd = Math.min(aCmd, aS - 5 * D)
    const aL = L / m
    const qPath = (aL - G * u[1]) / Math.max(V, 12)
    const qT = clamp(4 * (aCmd - alpha) + qPath, -P.pitchRate, P.pitchRate) * Math.min(1, auth)
    let pT
    if (hold && Math.abs(this.pitch) < 65 * D) pT = clamp(3 * (clamp(inp.roll, -1, 1) * 45 * D - this.bank), -P.rollRate, P.rollRate) * auth
    else pT = clamp(inp.roll, -1, 1) * P.rollRate * auth
    if (this.stalled && !protect) pT += Math.sin(this.time * 3 + this.phase[0]) * 0.5
    const rT = (clamp(inp.yaw, -1, 1) * 0.3 + 2.6 * beta) * auth + aL * Math.sin(this.bank) * Math.cos(this.bank) / Math.max(V, 12)
    const k = 1 - Math.exp(-dt / 0.11)
    this.w.p += (pT - this.w.p) * k; this.w.q += (qT - this.w.q) * k; this.w.r += (rT - this.w.r) * k
    // turn the body by its rates: pitch about +x, yaw about -y, roll about -z
    const q = this.q, ox = this.w.q * dt * 0.5, oy = -this.w.r * dt * 0.5, oz = -this.w.p * dt * 0.5
    const nx = q[0] + q[3] * ox + q[1] * oz - q[2] * oy, ny = q[1] + q[3] * oy + q[2] * ox - q[0] * oz, nz = q[2] + q[3] * oz + q[0] * oy - q[1] * ox, nw = q[3] - q[0] * ox - q[1] * oy - q[2] * oz
    const nl = Math.hypot(nx, ny, nz, nw); q[0] = nx / nl; q[1] = ny / nl; q[2] = nz / nl; q[3] = nw / nl

    const vyBefore = this.vy
    this.vx += Fx / m * dt; this.vy += Fy / m * dt; this.vz += Fz / m * dt
    this.x += this.vx * dt; this.y += this.vy * dt; this.z += this.vz * dt
    this.gload = aL / G
    void vyBefore

    // ---- meeting the ground
    const g2 = this.world.surface(this.x, this.z), clear = this.y - g2 - P.gearH * (this.gear > 0.5 ? 1 : 0.45)
    if (clear <= 0) {
      this.derive()
      const sink = -this.vy, rw = this.world.runwayAt(this.x, this.z), field = rw ? rw.airport : this.world.fieldAt(this.x, this.z)
      const limit = 4.2 + 4.3 * lvl
      const slopeOk = field || this.world.level(this.x, this.z) > 0.972
      if (this.world.water(this.x, this.z) && !field) this.crash('water')
      else if (!slopeOk) this.crash('terrain')
      else if (this.gear < 0.9) this.crash('gear')
      else if (sink > limit) this.crash('hard')
      else if (Math.abs(this.bank) > 22 * D || this.pitch < -9 * D || this.pitch > 24 * D) this.crash('attitude')
      else {
        this.onGround = true; this.still = false; this.y = g2 + P.gearH; this.vy = 0
        attitude(this.heading, clamp(this.pitch, 0, 12 * D), 0, this.q)
        const trackErr = wrap(Math.atan2(this.vx, -this.vz) - (rw ? rw.airport.rad : this.heading))
        this.events.push({ type: 'touchdown', sink, runway: rw, field, ias: this.ias, across: rw ? rw.across : 0, along: rw ? rw.along + rw.airport.half : 0, reverse: rw ? Math.abs(trackErr) > Math.PI / 2 : false })
      }
    }
    this.derive()
  }
}
