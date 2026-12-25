// Keeps the last few seconds of play so a goal can be shown again. Fixed memory, nothing allocated while playing.
const KEEP = 200            // steps: a little over three seconds
const PER = 18              // numbers kept for each car
const SHOWN = { hit: 1, bounce: 1, bump: 1, jump: 1, dodge: 1, land: 1, wreck: 1 }

const blank = () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, fx: 1, fy: 0, fz: 0, ux: 0, uy: 1, uz: 0, steer: 0, wheel: 0, flipT: 0, flip: null, grounded: true, boosting: false, sliding: false, dead: 0, human: false, hold: { fwd: 0, side: 0 } })

export class Tape {
  constructor(sim) {
    this.cars = sim.cars.length
    this.size = 6 + this.cars * PER
    this.data = new Float32Array(KEEP * this.size)
    this.events = Array.from({ length: KEEP }, () => [])
    this.count = 0; this.head = 0
    this.humans = sim.cars.map(c => c.human)
    this.pads = sim.pads
  }

  clear() { this.count = 0; this.head = 0 }

  /** Call after a step of live play, before the events are emptied. */
  record(sim) {
    const d = this.data, at = this.head * this.size, b = sim.ball
    d[at] = b.x; d[at + 1] = b.y; d[at + 2] = b.z; d[at + 3] = b.vx; d[at + 4] = b.vy; d[at + 5] = b.vz
    for (let i = 0; i < this.cars; i++) {
      const c = sim.cars[i], o = at + 6 + i * PER
      d[o] = c.x; d[o + 1] = c.y; d[o + 2] = c.z; d[o + 3] = c.vx; d[o + 4] = c.vy; d[o + 5] = c.vz
      d[o + 6] = c.fx; d[o + 7] = c.fy; d[o + 8] = c.fz; d[o + 9] = c.ux; d[o + 10] = c.uy; d[o + 11] = c.uz
      d[o + 12] = c.steer; d[o + 13] = c.wheel % 6.2832; d[o + 14] = c.flipT
      d[o + 15] = c.flip ? c.flip.fwd : 0; d[o + 16] = c.flip ? c.flip.side : 0
      d[o + 17] = (c.grounded ? 1 : 0) + (c.boosting ? 2 : 0) + (c.flip ? 4 : 0) + (c.sliding ? 8 : 0) + (c.dead > 0 ? 16 : 0)
    }
    const list = this.events[this.head]; list.length = 0
    for (const e of sim.events) if (SHOWN[e.type]) list.push(e)
    this.head = (this.head + 1) % KEEP
    if (this.count < KEEP) this.count++
  }

  /** A sim-shaped object for view.sync and view.draw to read. */
  frame() { return { phase: 'play', ball: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }, cars: this.humans.map(h => Object.assign(blank(), { human: h })), pads: this.pads } }

  /** What happened on kept step `i` (0 is the oldest). */
  eventsAt(i) { return this.events[(this.head - this.count + i + KEEP * 2) % KEEP] }

  /** Fills `out` with the picture at `pos`, which may fall between two kept steps. */
  read(pos, out) {
    pos = Math.max(0, Math.min(this.count - 1, pos))
    const i = Math.floor(pos), k = pos - i, d = this.data
    const a = ((this.head - this.count + i + KEEP * 2) % KEEP) * this.size
    const b = i + 1 < this.count ? ((this.head - this.count + i + 1 + KEEP * 2) % KEEP) * this.size : a
    const mix = n => d[a + n] + (d[b + n] - d[a + n]) * k
    const ball = out.ball
    ball.x = mix(0); ball.y = mix(1); ball.z = mix(2); ball.vx = d[a + 3]; ball.vy = d[a + 4]; ball.vz = d[a + 5]
    for (let n = 0; n < this.cars; n++) {
      const c = out.cars[n], o = 6 + n * PER
      c.x = mix(o); c.y = mix(o + 1); c.z = mix(o + 2); c.vx = d[a + o + 3]; c.vy = d[a + o + 4]; c.vz = d[a + o + 5]
      c.fx = d[a + o + 6]; c.fy = d[a + o + 7]; c.fz = d[a + o + 8]; c.ux = d[a + o + 9]; c.uy = d[a + o + 10]; c.uz = d[a + o + 11]
      c.steer = d[a + o + 12]; c.wheel = d[a + o + 13]; c.flipT = d[a + o + 14]
      const flags = d[a + o + 17]
      c.grounded = (flags & 1) > 0; c.boosting = (flags & 2) > 0; c.sliding = (flags & 8) > 0; c.dead = flags & 16 ? 1 : 0
      if (flags & 4) { c.hold.fwd = d[a + o + 15]; c.hold.side = d[a + o + 16]; c.flip = c.hold } else c.flip = null
    }
    return out
  }
}
