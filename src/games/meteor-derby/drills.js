// Training: three drills of eight balls each, run on top of a practice Sim. Pure numbers, so tests can try every ball.
import { ARENA, BALL_R } from './arena.js'
import { TUNE } from './sim.js'

const R = BALL_R, GOAL = ARENA.hx

/** A shot at your goal from a spot on the floor: aimed at `toZ` on the goal line, at `speed` along the floor with `loft` upwards. */
function shot(x, z, toZ, speed, loft = 0) {
  const dx = -(GOAL + 3) - x, dz = toZ - z, l = Math.hypot(dx, dz)
  return [x, R, z, dx / l * speed, loft, dz / l * speed]
}

/**
 * Each ball: `car` is where you start, [x, z] with an optional facing [fx, fz]; `ball` is [x, y, z, vx, vy, vz];
 * `secs` is how long you get once it is live.
 */
export const DRILLS = [
  { id: 'striker', name: 'Striker', count: 'GOALS', text: 'Put each ball in the far goal before the clock runs out.',
    tip: 'Line the car up behind the ball and boost through it.',
    balls: [
      { car: [14, 0], ball: [30, R, 0, 0, 0, 0], secs: 8 },
      { car: [10, -5], ball: [28, R, 9, 0, 0, 0], secs: 8 },
      { car: [4, 2], ball: [20, R, 5, 6, 0, 0], secs: 8 },
      { car: [8, 0], ball: [30, R, -15, 0, 0, 7], secs: 9 },
      { car: [6, 0], ball: [36, R, -6, -9, 0, 2], secs: 9 },
      { car: [6, 3], ball: [27, 7, 7, 0, 2, -3], secs: 9 },
      { car: [12, 5], ball: [37, R, -25, -2, 6, 12], secs: 10 },
      { car: [-22, 0], ball: [8, R, -12, 0, 0, 0], secs: 10 },
    ] },
  { id: 'keeper', name: 'Keeper', count: 'SAVES', text: 'Shots at your goal. Get a touch on each and keep it out.',
    tip: 'Watch the ring on the floor. Jump for the high ones.',
    balls: [
      { car: [-40, -6], ball: shot(-4, 0, 2, 26), secs: 5.5 },
      { car: [-40, 5], ball: shot(-6, 10, -4, 27), secs: 5.5 },
      { car: [-40, -4], ball: shot(-2, -14, 5, 28), secs: 5.5 },
      { car: [-40, -5], ball: shot(-8, 6, 3, 24, 7), secs: 5 },
      { car: [-38, 4], ball: shot(-10, -18, -5, 27), secs: 5 },
      { car: [-36, -3], ball: shot(-6, 16, -6, 27, 8), secs: 5 },
      { car: [-36, -4], ball: shot(-10, 2, 6, 29, 3), secs: 5 },
      { car: [-37, 0], ball: shot(-12, -10, -5.5, 29, 6), secs: 5 },
    ] },
  { id: 'flyer', name: 'Flyer', count: 'HITS', text: 'Balls thrown high. Leave the ground and hit each before it settles.',
    tip: 'Drive to the ring, then jump as the ball drops. Hold Jump to go higher.',
    balls: [
      { car: [-8, 0], ball: [5, R, 0, 0, 22, 0], secs: 7 },
      { car: [-8, 0], ball: [8, R, 4, 0, 23, 0], secs: 7 },
      { car: [-10, -3], ball: [6, R, -5, 1.5, 23, 0], secs: 7 },
      { car: [-10, 0], ball: [2, R, 8, 3, 23, -1], secs: 7 },
      { car: [-12, 4], ball: [0, R, -6, 5, 24, 1], secs: 7 },
      { car: [-12, 0], ball: [14, R, 10, -2, 24, -2], secs: 7.5 },
      { car: [-14, -6], ball: [-4, R, 6, 7, 25, 0], secs: 7.5 },
      { car: [-16, 0], ball: [18, R, -10, -3, 26, 3], secs: 8 },
    ] },
]
export const drillStars = made => made >= 7 ? 3 : made >= 5 ? 2 : made >= 3 ? 1 : 0

/** Runs one drill. Call `after(events)` once after every sim.step, before the events are emptied. */
export class Drill {
  constructor(sim, def) {
    this.sim = sim; this.def = def
    this.index = -1; this.made = 0; this.results = []
    this.state = 'live'; this.t = 0; this.touched = -1
    sim.tag = 'Drill'
    this.serve()
  }

  get total() { return this.def.balls.length }
  get done() { return this.state === 'done' }
  /** Seconds left on the ball in play. */
  get left() { return this.state === 'live' ? Math.max(0, this.def.balls[this.index].secs - this.t) : 0 }

  /** Puts the next ball down and the car on its mark. */
  serve() {
    const { sim } = this, spec = this.def.balls[++this.index], c = sim.cars[0]
    const [x, z, fx = 1, fz = 0] = spec.car, l = Math.hypot(fx, fz) || 1
    Object.assign(c, { x, y: TUNE.ride, z, vx: 0, vy: 0, vz: 0, fx: fx / l, fy: 0, fz: fz / l, ux: 0, uy: 1, uz: 0,
      grounded: true, boost: 60, boosting: false, flip: null, flipT: 0, airJumps: 0, jumpT: 0, pitchRate: 0, yawRate: 0, steer: 0, hitCool: 0, air: 0 })
    sim.place(...spec.ball)
    sim.touches.length = 0
    for (const p of sim.pads) p.wait = 0
    sim.phase = 'countdown'; sim.timer = 1.4
    sim.events.push({ type: 'kickoff' })
    this.state = 'live'; this.t = 0; this.touched = -1
  }

  /** Returns 'made' or 'missed' on the step a ball is settled, 'done' when the last one is cleared away, else null. */
  after(events) {
    const { sim, def } = this
    if (this.state === 'done') return null
    if (this.state === 'between') {
      if ((this.t -= 1 / 60) > 0) return null
      if (this.index + 1 >= this.total) { this.state = 'done'; return 'done' }
      this.serve()
      return null
    }
    if (sim.phase === 'countdown') return null
    this.t += 1 / 60
    let out = null
    for (const e of events) {
      if (e.type === 'goal') out = e.team === 0 ? 'made' : 'missed'
      else if (e.type === 'hit' && e.car === 0) {
        if (def.id === 'flyer' && e.off && sim.ball.y > 3.3) out = out || 'made'
        if (this.touched < 0) this.touched = this.t
      }
    }
    if (!out && def.id === 'keeper' && this.touched >= 0 && this.t - this.touched > 0.6) {
      // Touched and no longer heading in: that's a save.
      const ahead = sim.lookAhead()
      if (ahead.goal !== 1) out = 'made'
    }
    if (!out && this.t >= def.balls[this.index].secs) out = def.id === 'keeper' ? 'made' : 'missed'
    if (!out) return null
    if (out === 'made') this.made++
    this.results.push(out === 'made')
    this.state = 'between'; this.t = 1.15
    return out
  }
}
