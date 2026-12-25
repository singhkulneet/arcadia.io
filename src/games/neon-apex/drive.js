// Arcade car physics and car-to-car collisions. Reusable driving code.
import { clamp, damp, wrapAngle } from './core.js';
export const CAR_R = 1.15, HALF_LEN = 1.2;
const SCRUB = 4.5;      // m/s^2 lost at full lock and top speed

export function makeCar(track, stats, s, lat, opts) {
  const p = track.at(s, lat);
  return Object.assign({
    stats, x: p.x, y: p.y, z: p.z, h: p.h, vx: 0, vz: 0, speed: 0, idx: p.i,
    lat, s: ((s % track.length) + track.length) % track.length, prog: s > track.length / 2 ? s - track.length : s,
    steer: 0, drifting: false, slip: 0, nitro: 0.5, boosting: false, pitch: 0, roll: 0,
    lap: 0, finished: false, time: Infinity, stuck: 0, scrape: 0, hit: 0, lapStart: 0,
    air: 0, vy: 0, airTime: 0, landed: 0, turbo: 0, driftTime: 0, turboTier: 0, wreck: 0, spin: 0, wheel: 0,
    driftDir: 0, yawOff: 0, rollSpin: 0, airRoll: 0, shield: 0, immune: 0, item: null, itemWait: 0,
    dive: 0, sus: 0, susV: 0, load: 0
  }, opts);
}

// inp: {steer -1..1, throttle 0..1, brake 0..1, drift bool, nitro bool}
export function stepCar(car, inp, track, dt, env) {
  const st = car.stats;
  let fx = Math.sin(car.h), fz = Math.cos(car.h), rx = -fz, rz = fx;
  let vf = car.vx * fx + car.vz * fz, vl = car.vx * rx + car.vz * rz;

  // A wrecked car spins with no control; an airborne one keeps its line.
  const flying = car.air > 0 || car.vy > 0;
  if (car.wreck > 0) {
    car.wreck = Math.max(0, car.wreck - dt);
    car.h = wrapAngle(car.h + car.spin * car.wreck * dt);
    inp = { steer: 0, throttle: 0, brake: 0.25, drift: false, nitro: false };
    fx = Math.sin(car.h); fz = Math.cos(car.h); rx = -fz; rz = fx;
    vf = car.vx * fx + car.vz * fz; vl = car.vx * rx + car.vz * rz;
  }
  const vfIn = vf, hIn = car.h;
  car.boosting = !!inp.nitro && car.nitro > 0.01 && vf > 5;
  if (car.boosting) car.nitro = Math.max(0, car.nitro - dt * 0.28 / st.nitro);
  car.turbo = Math.max(0, car.turbo - dt);
  const vmax = st.speed * (car.boosting ? 1.24 : car.turbo > 0 ? 1.16 : 1) * (car.speedScale || 1);
  if (car.turbo > 0 && vf > 3 && vf < vmax) vf += st.accel * 1.1 * dt;

  const thr = inp.throttle;
  if (thr > 0 && vf < vmax) vf += thr * st.accel * Math.max(0.12, 1 - Math.pow(Math.max(0, vf) / vmax, 2)) * dt;
  if (car.boosting && vf < vmax) vf += st.accel * 0.95 * dt;
  if (vf > vmax) vf = damp(vf, vmax, 1.2, dt);
  if (inp.brake > 0) {
    if (vf > 1) vf -= 34 * inp.brake * dt * (inp.drift ? 0.35 : 1);
    else if (vf > -14) vf -= 10 * inp.brake * dt;
  }
  vf -= vf * (thr > 0 ? 0.012 : 0.22) * dt;
  vf -= car.pitch ? Math.sin(-car.pitch) * -6 * dt : 0;

  car.steer = damp(car.steer, clamp(inp.steer, -1, 1), 11, dt);
  car.shield = Math.max(0, car.shield - dt); car.immune = Math.max(0, car.immune - dt);
  // Holding a drift charges a turbo that fires when the car straightens out.
  if (car.drifting && Math.abs(car.slip) > 0.14) car.driftTime += dt;
  car.turboTier = car.driftTime > 2.1 ? 2 : car.driftTime > 0.9 ? 1 : 0;
  if (!car.drifting && car.driftTime > 0) {
    if (car.turboTier) { car.turbo = Math.max(car.turbo, car.turboTier * 0.7); car.fired = car.turboTier; }
    car.driftTime = 0; car.turboTier = 0;
  }
  // Drift direction comes from the stick, or from the bend ahead if the stick is centred.
  if (!car.drifting && inp.drift && vf > 14 && !flying && car.wreck <= 0) {
    const bend = track.pts[(car.idx + 5) % track.count].k;
    const dir = Math.abs(inp.steer) > 0.2 ? Math.sign(inp.steer) : Math.abs(bend) > 0.004 ? Math.sign(bend) : 0;
    if (dir) { car.drifting = true; car.driftDir = dir; }
  }
  if (car.drifting && (!inp.drift || vf < 10 || car.wreck > 0)) car.drifting = false;

  if (car.drifting) {
    // A drift follows the road by itself; the stick tightens or widens the line. car.h is the direction
    // of travel, and the sideways pose is only drawn (car.yawOff), so it cannot snap into a wall.
    const ahead = track.pts[(car.idx + 3) % track.count];
    const err = wrapAngle(car.h - ahead.h);
    let rate = ahead.k * vf + err * 2.4 - car.lat * 0.05 + car.steer * 0.8;    // positive turns right
    const margin = track.half - CAR_R - Math.abs(car.lat);
    const outward = -Math.sin(err) * Math.sign(car.lat) > -0.03;
    if (margin < 2.5 && outward) rate -= Math.sign(car.lat) * (2.5 - margin) * 0.75;
    const most = st.turn * 1.3;
    car.h = wrapAngle(car.h - clamp(rate, -most, most) * dt);
    const need = Math.abs(ahead.k) * vf;
    if (need > st.turn * 1.05) vf -= (vf - (st.turn * 1.05) / Math.abs(ahead.k)) * 1.8 * dt;   // eases off into hairpins
  } else {
    const spd = Math.abs(vf);
    const yaw = st.turn * clamp(spd / 13, 0, 1) * (1 - 0.3 * clamp(spd / st.speed, 0, 1));
    car.h = wrapAngle(car.h - car.steer * yaw * dt * (vf < -0.5 ? -1 : 1) * (flying ? 0.25 : 1));
    // Tyres scrub speed in a hard turn, so a tight bend is quicker braked for or drifted than simply steered.
    if (!flying && spd > 20) vf -= car.steer * car.steer * clamp(spd / st.speed, 0, 1) * SCRUB * dt;
  }
  const pose = car.drifting ? -car.driftDir * (0.42 + 0.16 * car.driftDir * car.steer) : 0;
  car.yawOff = damp(car.yawOff, pose, car.drifting ? 7 : 9, dt);

  // Re-express velocity in the new heading so that slip appears, then let the tyres kill it.
  const wx = fx * vf + rx * vl, wz = fz * vf + rz * vl;
  fx = Math.sin(car.h); fz = Math.cos(car.h); rx = -fz; rz = fx;
  vf = wx * fx + wz * fz; vl = wx * rx + wz * rz;
  const grip = car.wreck > 0 ? 1.2 : flying ? 0.4 : car.drifting ? 10 : st.grip;
  const nl = vl * Math.exp(-grip * dt);
  // Gripping tyres turn the car's motion without changing how fast it goes. (Handing back a fixed share of the
  // sideways speed, as this once did, made weaving on a straight faster than driving along it.)
  if (vf > 0 && car.wreck <= 0) {
    if (Math.abs(vl) < vf * 0.4) vf = Math.sqrt(vf * vf + vl * vl - nl * nl);
    else if (vf < vmax) vf += (Math.abs(vl) - Math.abs(nl)) * 0.3;        // thrown sideways: most of it is lost
  }
  vl = nl;
  car.slip = Math.atan2(vl, Math.abs(vf) + 0.01) + car.yawOff;

  car.vx = fx * vf + rx * vl; car.vz = fz * vf + rz * vl;
  car.x += car.vx * dt; car.z += car.vz * dt;
  car.speed = vf;

  const loc = track.locate(car.x, car.z, car.idx);
  car.idx = loc.i; car.lat = loc.lat;
  let delta = loc.s - car.s;
  if (delta > track.length / 2) delta -= track.length;
  if (delta < -track.length / 2) delta += track.length;
  car.s = loc.s; car.prog += delta;

  // Walls
  car.scrape = Math.max(0, car.scrape - dt * 4);
  const lim = track.half - CAR_R;
  if (Math.abs(car.lat) > lim) {
    const side = Math.sign(car.lat), p = loc.p;
    const over = Math.abs(car.lat) - lim;
    car.x -= p.rx * side * over; car.z -= p.rz * side * over;
    car.lat = side * lim;
    const out = (car.vx * p.rx + car.vz * p.rz) * side;
    if (out > 0) {
      car.vx -= p.rx * side * out * 1.35; car.vz -= p.rz * side * out * 1.35;
      const pen = clamp(1 - out * 0.022 * env.wall, 0.45, 1);
      car.vx *= pen; car.vz *= pen;
      car.hit = Math.max(car.hit, out);
      car.scrape = 1;
      // Swing the nose back along the wall so the car does not stick.
      const align = wrapAngle(p.h - car.h);
      const along = Math.abs(align) < Math.PI / 2 ? align : wrapAngle(align - Math.PI);
      car.h = wrapAngle(car.h + along * clamp(0.25 + out * 0.03, 0, 0.7));
      car.drifting = false;
      if (out > 5) { car.driftTime = 0; car.turbo = 0; }
    }
  }
  if (car.air > 0 || car.vy > 0) {
    car.vy -= 24 * dt; car.air += car.vy * dt; car.airTime += dt;
    car.airRoll += car.rollSpin * dt;
    if (car.air <= 0) { car.susV = Math.max(-3.2, car.vy * 0.3); car.landed = car.airTime; car.air = 0; car.vy = 0; car.airTime = 0; car.rolled = car.rollSpin !== 0; car.rollSpin = 0; car.airRoll = 0; }
  }
  car.wheel = (car.wheel + (vf * dt) / 0.4) % (Math.PI * 2);
  car.y = loc.y + car.air;
  const dirDot = Math.sin(car.h) * loc.p.tx + Math.cos(car.h) * loc.p.tz;
  car.pitch = -Math.atan(loc.p.slope * dirDot) - clamp(car.vy * 0.018, -0.16, 0.16);
  // What the body does on its springs. Only drawn: the nose dips under braking, lifts under power, the car
  // leans out of a turn and squats when it lands.
  const turnRate = -wrapAngle(car.h - hIn) / dt, grounded = car.air <= 0;
  car.load = grounded ? clamp(turnRate * vf / 30, -1.2, 1.2) : 0;                    // sideways force, about 1 at the limit
  car.dive = damp(car.dive, grounded ? clamp(-(vf - vfIn) / dt * 0.0026, -0.05, 0.075) : 0, 7, dt);
  car.roll = damp(car.roll, -car.load * 0.06 + car.slip * 0.05, 7, dt);
  car.susV += (-car.sus * 170 - car.susV * 13) * dt; car.sus = clamp(car.sus + car.susV * dt, -0.16, 0.1);
  car.wrongWay = dirDot < -0.3 && vf > 5;
}

// Each car is two circles (front and rear).
export function collide(cars) {
  const hits = [];
  for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
    const a = cars[i], b = cars[j];
    if (Math.abs(a.x - b.x) > 8 || Math.abs(a.z - b.z) > 8 || Math.abs(a.air - b.air) > 1.2) continue;
    let worst = 0, nx = 0, nz = 0;
    for (let u = -1; u <= 1; u += 2) for (let v = -1; v <= 1; v += 2) {
      const dx = (b.x + Math.sin(b.h) * HALF_LEN * v) - (a.x + Math.sin(a.h) * HALF_LEN * u);
      const dz = (b.z + Math.cos(b.h) * HALF_LEN * v) - (a.z + Math.cos(a.h) * HALF_LEN * u);
      const d = Math.hypot(dx, dz), pen = CAR_R * 2 - d;
      if (pen > worst && d > 0.001) { worst = pen; nx = dx / d; nz = dz / d; }
    }
    if (!worst) continue;
    const ma = a.mass || 1, mb = b.mass || 1, wa = mb / (ma + mb), wb = ma / (ma + mb);
    a.x -= nx * worst * wa; a.z -= nz * worst * wa; b.x += nx * worst * wb; b.z += nz * worst * wb;
    const rel = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
    if (rel < 0) {
      const imp = -rel * 1.25;
      a.vx -= nx * imp * wa; a.vz -= nz * imp * wa; b.vx += nx * imp * wb; b.vz += nz * imp * wb;
      hits.push({ a, b, force: -rel });
    }
  }
  return hits;
}

