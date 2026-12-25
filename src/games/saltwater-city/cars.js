// Vehicle handling, crashes, traffic and pursuit driving.
import { VEHICLES, PAINTS } from './data.js'
import { BLOCK, NX, NZ, EDGE, LANE, roadX, roadZ } from './map.js'
import { clamp, damp, wrap, dist, pick } from './util.js'

export function makeCar(type, x, z, h, opts = {}) {
  const spec = VEHICLES[type]
  return {
    type, spec, x, z, y: 0, h, px: x, pz: z, ph: h, vx: 0, vz: 0, speed: 0, steer: 0, spin: 0, pitch: 0, roll: 0,
    color: type === 'taxi' ? 0xf2bc2b : type === 'police' ? 0x1c2a4a : type === 'armored' ? 0x8d939a : pick(PAINTS),
    hp: spec.hp, maxHp: spec.hp, mode: 'parked', driver: null, ai: null, burn: 0, dead: false, deadT: 0, braking: false, siren: false, stuck: 0, horn: 0, ...opts,
  }
}

const NO_INPUT = { steer: 0, throttle: 0, brake: 0, hand: false }

/** Arcade handling for any car that is being driven or has been knocked loose. */
export function drive(car, inp, dt, W) {
  const s = car.spec
  let fx = Math.sin(car.h), fz = Math.cos(car.h), rx = -fz, rz = fx
  let vf = car.vx * fx + car.vz * fz, vl = car.vx * rx + car.vz * rz
  const health = car.hp < car.maxHp * 0.25 ? 0.65 : 1
  const top = s.top * (car.boost || 1) * health
  if (inp.throttle > 0) {
    if (vf < -1) vf += 30 * dt
    else if (vf < top) vf += inp.throttle * s.accel * (car.boost || 1) * Math.max(0.15, 1 - (Math.max(0, vf) / top) ** 2) * dt
  }
  if (inp.brake > 0) {
    if (vf > 0.5) vf = Math.max(0, vf - 32 * inp.brake * dt)
    else if (vf > -12) vf -= 11 * inp.brake * dt
  }
  car.braking = inp.brake > 0 && vf > 1
  vf -= vf * (inp.throttle > 0 || inp.brake > 0 ? 0.015 : 0.35) * dt
  car.steer = damp(car.steer, clamp(inp.steer, -1, 1), 10, dt)
  const spd = Math.abs(vf)
  const yaw = s.turn * clamp(spd / 9, 0, 1) * (1 - 0.35 * clamp(spd / s.top, 0, 1)) * (inp.hand && spd > 8 ? 1.4 : 1)
  car.h = wrap(car.h - car.steer * yaw * dt * (vf < -0.3 ? -1 : 1))
  const wx = fx * vf + rx * vl, wz = fz * vf + rz * vl
  fx = Math.sin(car.h); fz = Math.cos(car.h); rx = -fz; rz = fx
  vf = wx * fx + wz * fz; vl = wx * rx + wz * rz
  const beach = car.z > roadZ(NZ) + 16
  // tyres let go progressively: the more the car is already sliding, the less they hold
  const slide = clamp((Math.abs(vl) - 2.5) / 9, 0, 1)
  const grip = inp.hand && spd > 6 ? 1.6 : beach ? 3.5 : s.grip * (0.92 - 0.42 * slide) * (W.wet ? 1 - 0.22 * W.wet : 1)
  const nl = vl * Math.exp(-grip * dt)
  vf += (Math.abs(vl) - Math.abs(nl)) * 0.25 * Math.sign(vf)
  vl = nl
  if (beach) vf -= vf * 0.4 * dt
  car.drift = Math.abs(vl)
  car.vx = fx * vf + rx * vl; car.vz = fz * vf + rz * vl
  car.speed = vf
  car.x += car.vx * dt; car.z += car.vz * dt
  car.roll = damp(car.roll, s.mass < 1 ? car.steer * clamp(vf / 16, -1, 1) * 0.55 : clamp(car.steer * clamp(vf / 26, -1, 1) * 0.075 + vl * 0.012, -0.14, 0.14), 7, dt)
  car.pitch = damp(car.pitch, car.braking ? 0.045 : inp.throttle > 0 && vf < s.top * 0.6 ? -0.03 * inp.throttle : 0, 5, dt)
}

/** Keeps a car out of buildings, hurting it in proportion to the impact. */
export function hitWalls(car, W) {
  const fx = Math.sin(car.h), fz = Math.cos(car.h), reach = car.spec.len / 2 - car.spec.wid / 2
  for (const end of [1, -1]) {
    const probe = { x: car.x + fx * reach * end, z: car.z + fz * reach * end }
    const ox = probe.x, oz = probe.z
    const n = W.map.collide(probe, car.spec.wid / 2 + 0.05)
    if (!n) continue
    car.x += probe.x - ox; car.z += probe.z - oz
    const into = -(car.vx * n.x + car.vz * n.z)
    if (into <= 0) continue
    car.vx += n.x * into * 1.3; car.vz += n.z * into * 1.3
    car.vx *= 0.94; car.vz *= 0.94
    const side = Math.sign(n.x * -fz + n.z * fx)
    car.h = wrap(car.h + side * end * Math.min(0.09, into * 0.006))
    if (into > 6) W.crash(car, into, car.x + fx * reach * end - n.x, car.z + fz * reach * end - n.z)
  }
}

export function collideCars(W) {
  const list = W.cars
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j]
    if (Math.abs(a.x - b.x) > 7 || Math.abs(a.z - b.z) > 7) continue
    let worst = 0, nx = 0, nz = 0
    const ra = a.spec.len / 2 - a.spec.wid / 2, rb = b.spec.len / 2 - b.spec.wid / 2, need = (a.spec.wid + b.spec.wid) / 2
    for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) {
      const dx = b.x + Math.sin(b.h) * rb * v - a.x - Math.sin(a.h) * ra * u
      const dz = b.z + Math.cos(b.h) * rb * v - a.z - Math.cos(a.h) * ra * u
      const d = Math.hypot(dx, dz), pen = need - d
      if (pen > worst && d > 0.001) { worst = pen; nx = dx / d; nz = dz / d }
    }
    if (!worst) continue
    const ma = a.spec.mass, mb = b.spec.mass, wa = mb / (ma + mb), wb = ma / (ma + mb)
    a.x -= nx * worst * wa; a.z -= nz * worst * wa; b.x += nx * worst * wb; b.z += nz * worst * wb
    const rel = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz
    if (rel >= 0) continue
    const imp = -rel * 1.2
    a.vx -= nx * imp * wa; a.vz -= nz * imp * wa; b.vx += nx * imp * wb; b.vz += nz * imp * wb
    const force = -rel
    for (const [car, other] of [[a, b], [b, a]]) {
      if (car.mode === 'parked' && force > 1.5) car.mode = 'phys'
      if (car.mode === 'traffic' && force > 2) W.disturb(car, other)
    }
    if (force > 5) {
      const x = a.x + nx * a.spec.wid / 2, z = a.z + nz * a.spec.wid / 2
      W.crash(a, force * wa * 1.6, x, z, b); W.crash(b, force * wb * 1.6, x, z, a)
    }
  }
}

// ---- traffic ----
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]]
const inGrid = (i, j) => i >= 0 && i <= NX && j >= 0 && j <= NZ

function laneStart(i, j, d) { const [di, dj] = DIRS[d]; return { x: roadX(i) + di * EDGE - dj * LANE, z: roadZ(j) + dj * EDGE + di * LANE } }
function laneEnd(i, j, d) { const [di, dj] = DIRS[d]; return { x: roadX(i + di) - di * EDGE - dj * LANE, z: roadZ(j + dj) - dj * EDGE + di * LANE } }

function extend(ai) {
  const [di, dj] = DIRS[ai.d]
  const ni = ai.i + di, nj = ai.j + dj
  const options = [0, 0, 1, 3].map(t => (ai.d + t) % 4).filter(d => inGrid(ni + DIRS[d][0], nj + DIRS[d][1]))
  const nd = options.length ? pick(options) : (ai.d + 2) % 4
  const a = laneEnd(ai.i, ai.j, ai.d), b = laneStart(ni, nj, nd)
  const corner = nd % 2 === ai.d % 2 ? { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 } : ai.d % 2 === 0 ? { x: b.x, z: a.z } : { x: a.x, z: b.z }
  ai.path.push({ ...a, stop: ai.d % 2 })
  const turning = nd !== ai.d
  for (const t of [0.33, 0.66]) {
    const u = 1 - t
    ai.path.push({ x: u * u * a.x + 2 * u * t * corner.x + t * t * b.x, z: u * u * a.z + 2 * u * t * corner.z + t * t * b.z, slow: turning })
  }
  ai.path.push(b)
  ai.i = ni; ai.j = nj; ai.d = nd
}

/** A new car driving along a random lane near a point, or null if the spot is no good. */
export function spawnTraffic(W, around, minR, maxR) {
  for (let tries = 0; tries < 8; tries++) {
    const i = Math.floor(Math.random() * (NX + 1)), j = Math.floor(Math.random() * (NZ + 1)), d = Math.floor(Math.random() * 4)
    if (!inGrid(i + DIRS[d][0], j + DIRS[d][1])) continue
    const a = laneStart(i, j, d), b = laneEnd(i, j, d), t = Math.random()
    const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t
    const away = dist(x, z, around.x, around.z)
    if (away < minR || away > maxR) continue
    if (W.cars.some(c => dist(c.x, c.z, x, z) < 12)) continue
    const type = Math.random() < 0.025 ? 'armored' : pick(['sedan', 'sedan', 'sedan', 'coupe', 'muscle', 'van', 'pickup', 'taxi', 'taxi', 'bike', 'bike'])
    const car = makeCar(type, x, z, Math.atan2(DIRS[d][0], DIRS[d][1]), { mode: 'traffic', driver: 'ai', ai: { i, j, d, path: [], wait: 0, ghost: 0, cruise: 9 + Math.random() * 4 } })
    car.ai.path.push({ ...b, stop: d % 2 })
    W.cars.push(car)
    return car
  }
  return null
}

function blocked(W, car) {
  const fx = Math.sin(car.h), fz = Math.cos(car.h)
  const look = 5 + Math.abs(car.speed) * 0.7 + car.spec.len / 2
  const inWay = (o, half) => {
    const dx = o.x - car.x, dz = o.z - car.z
    const f = dx * fx + dz * fz
    return f > 0.5 && f < look + half && Math.abs(dx * -fz + dz * fx) < 1.9
  }
  return W.cars.some(o => o !== car && inWay(o, o.spec.len / 2)) || W.people.some(p => !p.dead && !p.seated && inWay(p, 0))
}

export function updateTraffic(car, dt, W) {
  const ai = car.ai
  while (ai.path.length < 3) extend(ai)
  let next = ai.path[0]
  if (dist(car.x, car.z, next.x, next.z) < 1.6) { ai.path.shift(); next = ai.path[0] }
  const jam = ai.ghost <= 0 && blocked(W, car)
  // wait at the line on red; on amber only if there is room to stop
  const gap = next.stop === undefined || !W.light ? 99 : dist(car.x, car.z, next.x, next.z), lamp = gap < 14 ? W.light(next.stop) : 'green'
  const held = lamp === 'red' || (lamp === 'amber' && gap > 5)
  const stop = jam || (held && gap < 3.5)
  if (jam) { ai.wait += dt; if (ai.wait > 5) { ai.ghost = 2.5; ai.wait = 0 } if (ai.wait > 1.4 && Math.random() < dt * 0.5) car.horn = 0.3 } else ai.wait = 0
  ai.ghost -= dt
  const target = stop ? 0 : held ? 4.5 : next.slow ? 6 : ai.cruise // roll up to the line
  car.braking = target < car.speed - 0.5 || stop
  car.speed = car.speed < target ? Math.min(target, car.speed + 6 * dt) : Math.max(target, car.speed - 22 * dt)
  const want = Math.atan2(next.x - car.x, next.z - car.z)
  const turn = wrap(want - car.h)
  car.h = wrap(car.h + clamp(turn, -3 * dt, 3 * dt) * clamp(car.speed / 3, 0, 1))
  car.steer = clamp(-turn * 2, -1, 1)
  // follow the line itself so turns never cut a corner into a building
  const d = dist(car.x, car.z, next.x, next.z) || 1, step = Math.min(d, car.speed * dt)
  car.x += ((next.x - car.x) / d) * step; car.z += ((next.z - car.z) / d) * step
  car.vx = Math.sin(car.h) * car.speed; car.vz = Math.cos(car.h) * car.speed
}

// ---- pursuit ----
/** Drives towards a point, taking the streets when it is out of sight. */
export function driveTo(car, tx, tz, dt, W, { speed = car.spec.top, stopAt = 0 } = {}) {
  const ai = car.ai || (car.ai = {})
  ai.think = (ai.think || 0) - dt
  if (ai.think <= 0 || !ai.goal) {
    ai.think = 0.45
    const d = dist(car.x, car.z, tx, tz)
    if (d < 60 && W.map.sees(car.x, car.z, tx, tz)) ai.goal = { x: tx, z: tz }
    else {
      const route = W.map.route(car.x, car.z, tx, tz)
      let k = 1
      while (k < route.length - 1 && dist(car.x, car.z, route[k].x, route[k].z) < 14) k++
      ai.goal = route[k]
    }
  }
  const away = dist(car.x, car.z, tx, tz)
  const diff = wrap(Math.atan2(ai.goal.x - car.x, ai.goal.z - car.z) - car.h)
  const sharp = Math.abs(diff)
  let inp = { steer: clamp(-diff * 2.2, -1, 1), throttle: 1, brake: 0, hand: false }
  const goalDist = dist(car.x, car.z, ai.goal.x, ai.goal.z)
  const limit = sharp > 1 ? 9 : goalDist < 22 && goalDist < away - 5 ? 13 : speed
  if (car.speed > limit) { inp.throttle = 0; inp.brake = 0.6 }
  if (away < stopAt) { inp.throttle = 0; inp.brake = car.speed > 0.5 ? 1 : 0 }
  car.stuck = Math.abs(car.speed) < 1.5 && away > stopAt + 1 ? car.stuck + dt : Math.max(0, car.stuck - dt * 2)
  if (car.stuck > 1.6) { inp = { steer: diff > 0 ? 1 : -1, throttle: 0, brake: 1, hand: false }; if (car.stuck > 2.8) car.stuck = 0 }
  drive(car, inp, dt, W)
}

export const coast = (car, dt, W) => drive(car, NO_INPUT, dt, W)
