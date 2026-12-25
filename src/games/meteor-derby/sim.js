// Meteor Derby's rules and physics: cars, the ball, boost, goals and the clock. Pure numbers, fixed steps, seeded.
import { ARENA, BALL_R, surface, goalFor } from './arena.js'

export const STEP = 1 / 60
const SUB = 2, H = STEP / SUB
export const TUNE = {
  gravity: 27, ballGravity: 21, ballBounce: 0.6, ballMax: 64, ballDrag: 0.2, ballRoll: 2.6,
  top: 24, boostTop: 37, accel: 30, boostAccel: 22, airBoost: 27, brake: 48, reverse: 15, coast: 7,
  grip: 10, turnLow: 3.3, turnHigh: 1.55, jump: 11.5, jumpHold: 26, jumpHoldTime: 0.2, airJump: 9.5, dodge: 11,
  flipTime: 0.62, flipHit: 0.45, boostBurn: 30, boostStart: 34, ride: 0.8, bodyR: 1.15, carR: 1.45,
  pitch: 5.2, yaw: 3.6, hitBounce: 0.35, punch: 0.3, punchMax: 11,
  slideGrip: 3.2, slideTurn: 1.55, wreckSpeed: 30, wreckLead: 9, wreckTime: 3,
}
export const CAR_BOX = { l: 2.0, h: 0.62, w: 1.08, lift: 0.12 }

export function seeded(seed) {
  let a = seed >>> 0 || 1
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

const { hx, hz } = ARENA
/** Boost pads on the floor: [x, z, big]. Big ones fill the tank. */
export const PADS = (() => {
  const half = [[0, 26, 1], [38, 24, 1], [0, 0, 0], [0, 13, 0], [14, 20, 0], [14, 7, 0], [26, 13, 0], [28, 0, 0], [38, 8, 0]]
  const all = []
  for (const [x, z, big] of half) for (const sx of x ? [1, -1] : [1]) for (const sz of z ? [1, -1] : [1]) all.push({ x: x * sx, z: z * sz, big: !!big })
  return all
})()

const S = { d: 0, nx: 0, ny: 0, nz: 0 }
const clamp = (v, a, b) => v < a ? a : v > b ? b : v

/** Moves a ball one small step. Returns how hard it struck a surface, or 0. Used for the real ball and for looking ahead. */
export function ballStep(b, dt) {
  b.vy -= TUNE.ballGravity * dt
  const drag = 1 - TUNE.ballDrag * dt
  b.vx *= drag; b.vy *= drag; b.vz *= drag
  const sp = Math.hypot(b.vx, b.vy, b.vz)
  if (sp > TUNE.ballMax) { const k = TUNE.ballMax / sp; b.vx *= k; b.vy *= k; b.vz *= k }
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt
  surface(b.x, b.y, b.z, S)
  let struck = 0
  if (S.d < BALL_R) {
    const push = BALL_R - S.d
    b.x += S.nx * push; b.y += S.ny * push; b.z += S.nz * push
    const vn = b.vx * S.nx + b.vy * S.ny + b.vz * S.nz
    if (vn < 0) {
      const e = vn < -2.4 ? TUNE.ballBounce : 0
      b.vx -= (1 + e) * vn * S.nx; b.vy -= (1 + e) * vn * S.ny; b.vz -= (1 + e) * vn * S.nz
      if (e) { b.vx *= 0.985; b.vy *= 0.985; b.vz *= 0.985; struck = -vn }
      else { // rolling: the surface slows it gently
        const s = Math.hypot(b.vx, b.vy, b.vz)
        if (s > 0) { const k = Math.max(0, s - TUNE.ballRoll * dt) / s; b.vx *= k; b.vy *= k; b.vz *= k }
      }
    }
  }
  return struck
}

function newCar(def, i) {
  return {
    i, team: def.team, human: !!def.human, name: def.name || '', kit: def.kit || {},
    top: def.top || 1, accel: def.accel || 1, turn: def.turn || 1, thrust: def.thrust || 1, weight: def.weight || 1,
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, fx: 1, fy: 0, fz: 0, ux: 0, uy: 1, uz: 0,
    grounded: true, boost: TUNE.boostStart, boosting: false, jumpLatch: false, jumpT: 0, airJumps: 0, flip: null, flipT: 0, air: 0,
    pitchRate: 0, yawRate: 0, steer: 0, wheel: 0, hitCool: 0, aim: 0, aimZ: 0, power: 1, sliding: false, dead: 0,
    stats: { goals: 0, assists: 0, saves: 0, shots: 0, touches: 0, aerials: 0, points: 0, pads: 0, flips: 0, airTime: 0, topSpeed: 0, wrecks: 0 },
  }
}
export const newInput = () => ({ throttle: 0, steer: 0, pitch: 0, boost: false, jump: false, slide: false })

export class Sim {
  /**
   * cars: [{ team: 0 | 1, human, name, top, accel, turn, thrust, weight }], team 0 attacks +x.
   * assist 0..1 bends a human's hits towards the goal a little.
   */
  constructor({ cars, seconds = 180, random = seeded(1), assist = 0, practice = false }) {
    this.random = random
    this.cars = cars.map(newCar)
    this.inputs = this.cars.map(newInput)
    this.ball = { x: 0, y: BALL_R, z: 0, vx: 0, vy: 0, vz: 0, spinX: 0, spinZ: 0 }
    this.pads = PADS.map(p => ({ ...p, wait: 0 }))
    this.score = [0, 0]
    this.clock = seconds; this.length = seconds; this.overtime = false; this.practice = practice
    this.assist = assist
    this.phase = 'countdown'; this.timer = 3; this.tick = 0; this.kickoffs = 0
    this.events = []
    this.touches = []          // the last cars to touch the ball, newest first: { car, t }
    this.lastGoal = null
    this.ahead = null; this.aheadAt = -99
    this.kickoff()
  }

  kickoff() {
    const b = this.ball
    b.x = 0; b.y = BALL_R; b.z = 0; b.vx = b.vy = b.vz = 0
    const per = [0, 0], n = this.cars.filter(c => c.team === 0).length
    const flip = this.random() < 0.5 ? 1 : -1
    const spots = n <= 1 ? [[30, 0]] : n === 2 ? [[28, 9], [34, -9]] : [[26, 10], [30, -10], [41, 0]]
    for (const c of this.cars) {
      const [sx, sz] = spots[per[c.team]++ % spots.length], side = c.team === 0 ? -1 : 1
      c.x = sx * side; c.z = sz * side * flip; c.y = TUNE.ride
      c.vx = c.vy = c.vz = 0
      const len = Math.hypot(c.x, c.z)
      c.fx = -c.x / len; c.fy = 0; c.fz = -c.z / len; c.ux = 0; c.uy = 1; c.uz = 0
      c.grounded = true; c.boost = TUNE.boostStart; c.flip = null; c.airJumps = 0; c.jumpT = 0; c.pitchRate = c.yawRate = 0; c.boosting = false; c.sliding = false; c.dead = 0
    }
    for (const p of this.pads) p.wait = 0
    this.touches.length = 0
    this.phase = 'countdown'; this.timer = this.kickoffs++ ? 2.4 : 3
    this.aheadAt = -99
    this.events.push({ type: 'kickoff' })
  }

  /** One sixtieth of a second. Read `events` afterwards and empty it. */
  step() {
    this.tick++
    if (this.phase === 'over') return
    if (this.phase === 'countdown') {
      const before = Math.ceil(this.timer)
      this.timer -= STEP
      if (Math.ceil(this.timer) !== before && this.timer > 0) this.events.push({ type: 'count', n: Math.ceil(this.timer) })
      if (this.timer <= 0) { this.phase = 'play'; this.events.push({ type: 'go' }) }
      for (const c of this.cars) c.boosting = false
      return
    }
    for (let s = 0; s < SUB; s++) {
      for (const c of this.cars) this.carStep(c, this.inputs[c.i], H)
      this.bumps()
      if (this.phase === 'play') {
        const struck = ballStep(this.ball, H)
        if (struck > 3) this.events.push({ type: 'bounce', power: struck, x: this.ball.x, y: this.ball.y, z: this.ball.z })
        // Take the cars in a different order each time, so neither side gets the last word when two arrive together.
        const n = this.cars.length, from = (this.tick + s) % n, back = ((this.tick >> 1) & 1) === 1
        for (let k = 0; k < n; k++) this.strike(this.cars[back ? (from + n - k) % n : (from + k) % n])
      }
    }
    for (const c of this.cars) {
      const sp = Math.hypot(c.vx, c.vy, c.vz)
      if (sp > c.stats.topSpeed) c.stats.topSpeed = sp
      if (!c.grounded) c.stats.airTime += STEP
    }
    const b = this.ball
    b.spinX += b.vx * STEP / BALL_R; b.spinZ += b.vz * STEP / BALL_R
    this.padStep()
    if (this.phase === 'goal') {
      this.timer -= STEP
      if (this.timer <= 0) {
        if (this.overtime || (this.clock <= 0 && this.score[0] !== this.score[1])) this.finish()
        else this.kickoff()
      }
      return
    }
    const side = goalFor(b.x)
    if (side >= 0) return this.goal(side)
    if (this.practice) return
    if (!this.overtime) {
      const before = Math.ceil(this.clock)
      this.clock = Math.max(0, this.clock - STEP)
      const now = Math.ceil(this.clock)
      if (now !== before && now <= 10 && now > 0) this.events.push({ type: 'tick', n: now })
      if (this.clock <= 0) {
        if (this.score[0] !== this.score[1]) this.finish()
        else { this.overtime = true; this.events.push({ type: 'overtime' }) }
      }
    } else this.clock += STEP
  }

  finish() {
    this.phase = 'over'
    this.winner = this.score[0] > this.score[1] ? 0 : 1
    this.events.push({ type: 'over', winner: this.winner })
  }

  goal(team) {
    const b = this.ball
    this.score[team]++
    const t = this.tick
    const by = this.touches.find(h => this.cars[h.car].team === team && t - h.t < 60 * 12)
    const helper = by && this.touches.find(h => h.car !== by.car && this.cars[h.car].team === team && t - h.t < 60 * 8)
    const own = !by
    if (by) { const s = this.cars[by.car].stats; s.goals++; s.points += 100 }
    if (helper) { const s = this.cars[helper.car].stats; s.assists++; s.points += 50 }
    this.lastGoal = { team, car: by ? by.car : -1, assist: helper ? helper.car : -1, own, speed: Math.hypot(b.vx, b.vy, b.vz), x: b.x, y: b.y, z: b.z, air: by ? !!by.air : false, flip: by ? !!by.flip : false }
    this.events.push({ type: 'goal', ...this.lastGoal })
    // The blast throws nearby cars clear.
    for (const c of this.cars) {
      const dx = c.x - b.x, dy = c.y - b.y + 2, dz = c.z - b.z, d = Math.hypot(dx, dy, dz)
      if (d < 26) { const k = (26 - d) * 1.5 / (d + 0.01); c.vx += dx * k; c.vy += Math.abs(dy) * k + 6; c.vz += dz * k; c.grounded = false; c.airJumps = 0 }
    }
    b.vx = b.vy = b.vz = 0
    this.phase = 'goal'; this.timer = this.practice ? 1.6 : 3.2
  }

  padStep() {
    for (const p of this.pads) {
      if (p.wait > 0) { p.wait -= STEP; if (p.wait <= 0) this.events.push({ type: 'padBack', pad: p }); continue }
      const reach = p.big ? 3.4 : 2.3
      for (const c of this.cars) {
        if (c.boost >= 100 || c.y > 3.2 || c.dead > 0) continue
        const dx = c.x - p.x, dz = c.z - p.z
        if (dx * dx + dz * dz < reach * reach) {
          c.boost = p.big ? 100 : Math.min(100, c.boost + 14)
          p.wait = p.big ? 9 : 4
          c.stats.pads++
          this.events.push({ type: 'pad', car: c.i, pad: p })
          break
        }
      }
    }
  }

  carStep(c, inp, dt) {
    if (c.dead > 0) { if ((c.dead -= dt) <= 0) this.revive(c); return }
    let rx = c.fy * c.uz - c.fz * c.uy, ry = c.fz * c.ux - c.fx * c.uz, rz = c.fx * c.uy - c.fy * c.ux
    const jumpNow = inp.jump && !c.jumpLatch
    c.jumpLatch = inp.jump
    if (c.hitCool > 0) c.hitCool -= dt
    c.steer += (clamp(inp.steer, -1, 1) - c.steer) * Math.min(1, dt * 14)
    const wantBoost = inp.boost && c.boost > 0
    if (wantBoost) c.boost = Math.max(0, c.boost - TUNE.boostBurn * dt)
    c.boosting = wantBoost

    if (c.grounded) {
      let vf = c.vx * c.fx + c.vy * c.fy + c.vz * c.fz, vl = c.vx * rx + c.vy * ry + c.vz * rz
      const th = clamp(inp.throttle, -1, 1), top = TUNE.top * c.top, boostTop = TUNE.boostTop * (0.6 + 0.4 * c.top)
      if (wantBoost) {
        if (vf < boostTop) vf = Math.min(boostTop, vf + (TUNE.boostAccel * c.thrust + TUNE.accel * c.accel * Math.max(0, 1 - vf / top)) * dt)
      } else if (th > 0.02) {
        if (vf < 0) vf += TUNE.brake * th * dt
        else if (vf < top * th) vf = Math.min(top * th, vf + TUNE.accel * c.accel * (1.15 - 0.75 * vf / top) * th * dt)
        else if (vf > top) vf = Math.max(top, vf - 5 * dt)
        else vf = Math.max(top * th, vf - TUNE.coast * dt)
      } else if (th < -0.02) {
        if (vf > 0) vf = Math.max(0, vf + TUNE.brake * th * dt)
        else vf = Math.max(-TUNE.reverse, vf + TUNE.accel * 0.7 * th * dt)
      } else vf -= Math.sign(vf) * Math.min(Math.abs(vf), TUNE.coast * dt)
      // A powerslide lets the back step out: the nose turns faster than the car changes direction.
      const sliding = c.sliding = !!inp.slide && c.uy > 0.6 && Math.abs(vf) > 5
      vl *= Math.exp(-(sliding ? TUNE.slideGrip : TUNE.grip) * dt)
      if (sliding) vf *= Math.exp(-0.3 * dt)
      const wx = c.fx * vf + rx * vl, wy = c.fy * vf + ry * vl, wz = c.fz * vf + rz * vl
      // Steering turns the nose around the surface it stands on.
      const speed = Math.abs(vf)
      const rate = (TUNE.turnLow + (TUNE.turnHigh - TUNE.turnLow) * clamp((speed - 6) / (TUNE.boostTop - 6), 0, 1)) * c.turn * clamp(speed / 4, 0, 1) * (sliding ? TUNE.slideTurn : 1)
      const a = c.steer * rate * dt * (vf < -0.5 ? -1 : 1), ca = Math.cos(a), sa = Math.sin(a)
      c.fx = c.fx * ca + rx * sa; c.fy = c.fy * ca + ry * sa; c.fz = c.fz * ca + rz * sa
      rx = c.fy * c.uz - c.fz * c.uy; ry = c.fz * c.ux - c.fx * c.uz; rz = c.fx * c.uy - c.fy * c.ux
      if (sliding) { vf = wx * c.fx + wy * c.fy + wz * c.fz; vl = wx * rx + wy * ry + wz * rz }   // the car keeps going where it was going
      c.vx = c.fx * vf + rx * vl; c.vy = c.fy * vf + ry * vl; c.vz = c.fz * vf + rz * vl
      // Gravity along the surface: nothing on the floor, a steady pull down a wall.
      const gn = TUNE.gravity * c.uy
      c.vx += gn * c.ux * dt; c.vy += (gn * c.uy - TUNE.gravity) * dt; c.vz += gn * c.uz * dt
      c.wheel += vf * dt / 0.42
      c.air = 0
      if (jumpNow) {
        c.vx += c.ux * TUNE.jump; c.vy += c.uy * TUNE.jump; c.vz += c.uz * TUNE.jump
        c.grounded = false; c.airJumps = 1; c.jumpT = TUNE.jumpHoldTime
        this.events.push({ type: 'jump', car: c.i })
      } else if (c.uy < -0.25 && speed < 9) { c.grounded = false; c.airJumps = 1; c.vx += c.ux * 3; c.vy += c.uy * 3; c.vz += c.uz * 3 } // too slow to stay on the ceiling
      else if (c.uy < 0.45 && speed < (Math.abs(th) < 0.1 && !wantBoost ? 2.5 : 6) && c.vy < 1) { c.grounded = false; c.airJumps = 1; c.vx += c.ux * 3; c.vz += c.uz * 3 } // too slow to hold a wall: let go
    } else {
      c.sliding = false
      c.air += dt
      c.vy -= TUNE.gravity * dt
      if (c.jumpT > 0) {
        c.jumpT -= dt
        if (inp.jump) { c.vx += c.ux * TUNE.jumpHold * dt; c.vy += c.uy * TUNE.jumpHold * dt; c.vz += c.uz * TUNE.jumpHold * dt } else c.jumpT = 0
      }
      if (wantBoost) { const k = TUNE.airBoost * c.thrust * dt; c.vx += c.fx * k; c.vy += c.fy * k; c.vz += c.fz * k }
      if (jumpNow && c.airJumps > 0) {
        c.airJumps--
        const fwd = -inp.pitch, side = inp.steer, m = Math.hypot(fwd, side)
        if (m < 0.35) {
          const vu = c.vx * c.ux + c.vy * c.uy + c.vz * c.uz, add = TUNE.airJump - Math.min(0, vu) * 0.6
          c.vx += c.ux * add; c.vy += c.uy * add; c.vz += c.uz * add
          this.events.push({ type: 'jump', car: c.i, second: true })
        } else {
          // A dodge: a shove along the ground in the chosen direction, and a flip for show and for power.
          let dx = c.fx * fwd + rx * side, dz = c.fz * fwd + rz * side
          const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l
          c.vx += dx * TUNE.dodge; c.vz += dz * TUNE.dodge
          c.vy = c.vy > 0 ? c.vy * 0.4 : c.vy * 0.5
          c.flip = { fwd: fwd / m, side: side / m }; c.flipT = 0
          c.stats.flips++
          this.events.push({ type: 'dodge', car: c.i })
        }
      }
      if (c.flip) { c.flipT += dt; if (c.flipT >= TUNE.flipTime) c.flip = null }
      // Tilting in the air. Left alone, the car rights itself so landings are kind.
      // On the kinder settings a person's stick tips the nose less, so driving forward into a jump doesn't dive.
      const help = c.human ? this.assist : 0
      const wantPitch = c.flip ? 0 : -clamp(inp.pitch, -1, 1) * TUNE.pitch * (1 - 0.6 * help), wantYaw = c.flip ? 0 : clamp(inp.steer, -1, 1) * TUNE.yaw
      const k = Math.min(1, dt * 11)
      c.pitchRate += (wantPitch - c.pitchRate) * k; c.yawRate += (wantYaw - c.yawRate) * k
      let a = -c.pitchRate * dt, ca = Math.cos(a), sa = Math.sin(a)
      let fx = c.fx * ca + c.ux * sa, fy = c.fy * ca + c.uy * sa, fz = c.fz * ca + c.uz * sa
      c.ux = c.ux * ca - c.fx * sa; c.uy = c.uy * ca - c.fy * sa; c.uz = c.uz * ca - c.fz * sa
      c.fx = fx; c.fy = fy; c.fz = fz
      rx = c.fy * c.uz - c.fz * c.uy; ry = c.fz * c.ux - c.fx * c.uz; rz = c.fx * c.uy - c.fy * c.ux
      a = c.yawRate * dt; ca = Math.cos(a); sa = Math.sin(a)
      c.fx = c.fx * ca + rx * sa; c.fy = c.fy * ca + ry * sa; c.fz = c.fz * ca + rz * sa
      if ((Math.abs(inp.pitch) < 0.15 || help > 0) && !wantBoost && c.air > 0.25) {
        const lv = Math.min(1, dt * 3.2 * (Math.abs(inp.pitch) < 0.15 ? 1 : 0.7 * help))
        c.ux += (0 - c.ux) * lv; c.uy += (1 - c.uy) * lv; c.uz += (0 - c.uz) * lv
      }
      this.square(c)
      const sp = Math.hypot(c.vx, c.vy, c.vz)
      if (sp > 44) { const q = 44 / sp; c.vx *= q; c.vy *= q; c.vz *= q }
    }

    c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt
    surface(c.x, c.y, c.z, S)
    if (c.grounded) {
      const facing = S.nx * c.ux + S.ny * c.uy + S.nz * c.uz
      if (facing > 0.7) {
        if (S.d > TUNE.ride + 0.7) { c.grounded = false; c.airJumps = 1 }     // drove off an edge
        else {
          const push = TUNE.ride - S.d
          c.x += S.nx * push; c.y += S.ny * push; c.z += S.nz * push
          if (facing < 0.99999) { // the surface curved: carry the speed round with it
            const sp = Math.hypot(c.vx, c.vy, c.vz)
            c.ux = S.nx; c.uy = S.ny; c.uz = S.nz
            const vn = c.vx * S.nx + c.vy * S.ny + c.vz * S.nz
            c.vx -= vn * S.nx; c.vy -= vn * S.ny; c.vz -= vn * S.nz
            const now = Math.hypot(c.vx, c.vy, c.vz)
            if (now > 0.01) { const q = sp / now; c.vx *= q; c.vy *= q; c.vz *= q }
            this.square(c, true)
          }
        }
      } else if (S.d < TUNE.bodyR) this.wall(c)          // a goal wall or post: stop against it
      else if (S.d > TUNE.ride + 0.7) { c.grounded = false; c.airJumps = 1 }
    } else if (S.d < TUNE.bodyR) {
      const vn = c.vx * S.nx + c.vy * S.ny + c.vz * S.nz
      const push = TUNE.bodyR - S.d
      if (S.ny < -0.3) { // the roof: bounce off, never stick
        c.x += S.nx * push; c.y += S.ny * push; c.z += S.nz * push
        if (vn < 0) { c.vx -= 1.3 * vn * S.nx; c.vy -= 1.3 * vn * S.ny; c.vz -= 1.3 * vn * S.nz }
      } else if (vn <= 0.5 && S.d < TUNE.ride + 0.25) {
        // Landing, always on the wheels.
        c.x += S.nx * (TUNE.ride - S.d); c.y += S.ny * (TUNE.ride - S.d); c.z += S.nz * (TUNE.ride - S.d)
        c.vx -= vn * S.nx; c.vy -= vn * S.ny; c.vz -= vn * S.nz
        c.ux = S.nx; c.uy = S.ny; c.uz = S.nz
        this.square(c, true)
        c.grounded = true; c.flip = null; c.jumpT = 0; c.pitchRate = c.yawRate = 0
        if (vn < -6) this.events.push({ type: 'land', car: c.i, power: -vn })
      }
    }
  }

  /** A wrecked car comes back in front of its own goal. */
  revive(c) {
    const side = c.team === 0 ? -1 : 1
    c.dead = 0
    c.x = side * 38; c.z = (c.i % 2 ? 1 : -1) * (8 + (c.i >> 1) * 6); c.y = TUNE.ride
    c.vx = c.vy = c.vz = 0
    c.fx = -side; c.fy = 0; c.fz = 0; c.ux = 0; c.uy = 1; c.uz = 0
    c.grounded = true; c.boost = Math.max(c.boost, TUNE.boostStart); c.flip = null; c.airJumps = 0; c.jumpT = 0; c.pitchRate = c.yawRate = 0
    this.events.push({ type: 'revive', car: c.i })
  }

  /** Against a wall that is not a ramp: slide along it. */
  wall(c) {
    const push = TUNE.bodyR - S.d
    c.x += S.nx * push; c.y += S.ny * push; c.z += S.nz * push
    const vn = c.vx * S.nx + c.vy * S.ny + c.vz * S.nz
    if (vn < 0) { c.vx -= 1.15 * vn * S.nx; c.vy -= 1.15 * vn * S.ny; c.vz -= 1.15 * vn * S.nz }
  }

  /** Keeps forward and up at right angles. With `keepUp`, up is trusted and forward is laid onto the surface. */
  square(c, keepUp) {
    if (!keepUp) { const l = Math.hypot(c.ux, c.uy, c.uz) || 1; c.ux /= l; c.uy /= l; c.uz /= l }
    let d = c.fx * c.ux + c.fy * c.uy + c.fz * c.uz
    let fx = c.fx - d * c.ux, fy = c.fy - d * c.uy, fz = c.fz - d * c.uz, l = Math.hypot(fx, fy, fz)
    if (l < 0.05) { // nose straight into the surface: point where it's moving, or anywhere flat
      d = c.vx * c.ux + c.vy * c.uy + c.vz * c.uz
      fx = c.vx - d * c.ux; fy = c.vy - d * c.uy; fz = c.vz - d * c.uz; l = Math.hypot(fx, fy, fz)
      if (l < 0.05) { fx = c.uy; fy = -c.ux; fz = 0; l = Math.hypot(fx, fy, fz); if (l < 0.05) { fx = 0; fy = 0; fz = 1; l = 1 } }
    }
    c.fx = fx / l; c.fy = fy / l; c.fz = fz / l
  }

  /** Car against ball. */
  strike(c) {
    if (c.dead > 0) return
    const b = this.ball
    const cx = c.x + c.ux * CAR_BOX.lift, cy = c.y + c.uy * CAR_BOX.lift, cz = c.z + c.uz * CAR_BOX.lift
    const dx = b.x - cx, dy = b.y - cy, dz = b.z - cz
    if (dx * dx + dy * dy + dz * dz > 25) return
    const rx = c.fy * c.uz - c.fz * c.uy, ry = c.fz * c.ux - c.fx * c.uz, rz = c.fx * c.uy - c.fy * c.ux
    const grow = c.human ? 1 + 0.12 * this.assist : 1, aim = c.human ? 0.28 * this.assist : c.aim
    const lf = clamp(dx * c.fx + dy * c.fy + dz * c.fz, -CAR_BOX.l * grow, CAR_BOX.l * grow)
    const lu = clamp(dx * c.ux + dy * c.uy + dz * c.uz, -CAR_BOX.h, CAR_BOX.h)
    const lr = clamp(dx * rx + dy * ry + dz * rz, -CAR_BOX.w * grow, CAR_BOX.w * grow)
    let nx = dx - (c.fx * lf + c.ux * lu + rx * lr), ny = dy - (c.fy * lf + c.uy * lu + ry * lr), nz = dz - (c.fz * lf + c.uz * lu + rz * lr)
    let dist = Math.hypot(nx, ny, nz)
    if (dist >= BALL_R) return
    if (dist < 1e-4) { nx = dx; ny = dy; nz = dz; dist = Math.hypot(nx, ny, nz) || 1; nx /= dist; ny /= dist; nz /= dist; dist = 0 } else { nx /= dist; ny /= dist; nz /= dist }
    const push = BALL_R - dist
    b.x += nx * push; b.y += ny * push; b.z += nz * push
    const vn = (b.vx - c.vx) * nx + (b.vy - c.vy) * ny + (b.vz - c.vz) * nz
    if (vn >= 0) return
    const flipping = !!c.flip && c.flipT < TUNE.flipHit
    const share = 3 * c.weight / (3 * c.weight + 1)
    let j = (-(1 + TUNE.hitBounce) * vn * share + Math.min(TUNE.punchMax, -vn * TUNE.punch) * (flipping ? 1.9 : 1)) * c.power
    // A human on a kind difficulty gets the hit bent a little towards the goal.
    if (aim > 0 && -vn > 8) {
      const gx = (c.team === 0 ? 1 : -1) * (hx + 3) - b.x, gz = (c.human ? 0 : c.aimZ) - b.z * (c.human ? 0.6 : 1), gl = Math.hypot(gx, gz) || 1
      const k = aim
      nx += gx / gl * k; nz += gz / gl * k
      const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l
    }
    b.vx += nx * j; b.vy += ny * j; b.vz += nz * j
    const back = (1 + TUNE.hitBounce) * vn * (1 - share) * 0.6
    c.vx += nx * back; c.vy += ny * back; c.vz += nz * back
    if (c.grounded) { const d = c.vx * c.ux + c.vy * c.uy + c.vz * c.uz; if (d < 0) { c.vx -= d * c.ux; c.vy -= d * c.uy; c.vz -= d * c.uz } }
    if (c.hitCool <= 0) {
      const power = -vn
      const before = this.practice ? null : this.lookAhead()
      const threat = before && before.goal >= 0 && before.goal !== c.team && before.goalT < 2.2
      this.aheadAt = -99
      const after = this.practice ? null : this.lookAhead()
      c.stats.touches++; c.stats.points += 2
      if (!c.grounded && c.y > 4) c.stats.aerials++
      if (threat && !(after.goal >= 0 && after.goal !== c.team)) { c.stats.saves++; c.stats.points += 50; this.events.push({ type: 'save', car: c.i }) }
      else if (after && after.goal === c.team && !(before && before.goal === c.team)) { c.stats.shots++; c.stats.points += 20; this.events.push({ type: 'shot', car: c.i }) }
      this.touches.unshift({ car: c.i, t: this.tick, air: !c.grounded && c.y > 4, flip: flipping })
      if (this.touches.length > 6) this.touches.length = 6
      this.events.push({ type: 'hit', car: c.i, power, flip: flipping, off: !c.grounded, air: !c.grounded && c.y > 4, x: b.x - nx * BALL_R, y: b.y - ny * BALL_R, z: b.z - nz * BALL_R })
      c.hitCool = 0.12
    }
    this.aheadAt = -99
  }

  /** Cars against each other: round bumpers, equal shares scaled by weight. */
  bumps() {
    const cs = this.cars, R = TUNE.carR * 2
    for (let i = 0; i < cs.length; i++) for (let k = i + 1; k < cs.length; k++) {
      const a = cs[i], b = cs[k]
      if (a.dead > 0 || b.dead > 0) continue
      let nx = b.x - a.x, ny = b.y - a.y, nz = b.z - a.z
      const d2 = nx * nx + ny * ny + nz * nz
      if (d2 >= R * R || d2 < 1e-8) continue
      const d = Math.sqrt(d2); nx /= d; ny /= d; nz /= d
      const push = (R - d) / 2
      a.x -= nx * push; a.y -= ny * push; a.z -= nz * push; b.x += nx * push; b.y += ny * push; b.z += nz * push
      const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny + (b.vz - a.vz) * nz
      if (vn >= 0) continue
      // Flat out into a rival who isn't: a wreck. They are back a few seconds later.
      if (a.team !== b.team && !this.practice && this.phase === 'play') {
        const an = a.vx * nx + a.vy * ny + a.vz * nz, bn = -(b.vx * nx + b.vy * ny + b.vz * nz)
        const hit = an > TUNE.wreckSpeed && an > bn + TUNE.wreckLead ? a : bn > TUNE.wreckSpeed && bn > an + TUNE.wreckLead ? b : null
        const victim = hit === a ? b : a
        if (hit && !(victim.human && this.assist > 0.5)) {
          victim.dead = TUNE.wreckTime; victim.boosting = victim.sliding = false; victim.flip = null
          hit.stats.wrecks++; hit.stats.points += 25
          this.events.push({ type: 'wreck', car: victim.i, by: hit.i, x: victim.x, y: victim.y, z: victim.z })
          continue
        }
      }
      const wa = a.weight, wb = b.weight, j = -(1.3) * vn / (1 / wa + 1 / wb)
      a.vx -= nx * j / wa; a.vy -= ny * j / wa; a.vz -= nz * j / wa
      b.vx += nx * j / wb; b.vy += ny * j / wb; b.vz += nz * j / wb
      if (-vn > 5) this.events.push({ type: 'bump', a: i, b: k, power: -vn, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 })
    }
  }

  /** Where the ball will be over the next three seconds if nobody touches it: points every 1/20 s, and any goal on the way. */
  lookAhead() {
    if (this.ahead && this.tick - this.aheadAt < 5) return this.ahead
    const b = { ...this.ball }, pts = []
    let goal = -1, goalT = 0
    for (let i = 1; i <= 60 && goal < 0; i++) {
      ballStep(b, 1 / 60); ballStep(b, 1 / 60); ballStep(b, 1 / 60)
      pts.push({ x: b.x, y: b.y, z: b.z, t: i / 20 })
      const g = goalFor(b.x)
      if (g >= 0) { goal = g; goalT = i / 20 }
    }
    this.aheadAt = this.tick
    return this.ahead = { pts, goal, goalT }
  }

  /** Puts the ball somewhere, for practice. */
  place(x, y, z, vx = 0, vy = 0, vz = 0) { Object.assign(this.ball, { x, y, z, vx, vy, vz }); this.aheadAt = -99 }
}
