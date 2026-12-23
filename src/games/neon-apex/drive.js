// Arcade car physics and car-to-car collisions. Reusable driving code.
import { clamp, damp, wrapAngle } from './core.js';
export const CAR_R = 1.15, HALF_LEN = 1.2;

export function makeCar(track, stats, s, lat, opts) {
  const p = track.at(s, lat);
  return Object.assign({
    stats, x: p.x, y: p.y, z: p.z, h: p.h, vx: 0, vz: 0, speed: 0, idx: p.i,
    lat, s: ((s % track.length) + track.length) % track.length, prog: s > track.length / 2 ? s - track.length : s,
    steer: 0, drifting: false, slip: 0, nitro: 0.5, boosting: false, pitch: 0, roll: 0,
    lap: 0, finished: false, time: Infinity, stuck: 0, scrape: 0, hit: 0, lapStart: 0
  }, opts);
}

// inp: {steer -1..1, throttle 0..1, brake 0..1, drift bool, nitro bool}
export function stepCar(car, inp, track, dt, env) {
  const st = car.stats;
  let fx = Math.sin(car.h), fz = Math.cos(car.h), rx = -fz, rz = fx;
  let vf = car.vx * fx + car.vz * fz, vl = car.vx * rx + car.vz * rz;

  car.boosting = !!inp.nitro && car.nitro > 0.01 && vf > 5;
  if (car.boosting) car.nitro = Math.max(0, car.nitro - dt * 0.28 / st.nitro);
  const vmax = st.speed * (car.boosting ? 1.24 : 1) * (car.speedScale || 1);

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
  if (!car.drifting && inp.drift && Math.abs(inp.steer) > 0.2 && vf > 16) car.drifting = true;
  if (car.drifting && (vf < 10 || (!inp.drift && Math.abs(Math.atan2(vl, Math.abs(vf))) < 0.12))) car.drifting = false;

  const spd = Math.abs(vf);
  let yaw = st.turn * clamp(spd / 13, 0, 1) * (1 - 0.3 * clamp(spd / st.speed, 0, 1));
  if (car.drifting) yaw *= inp.drift ? 1.32 : 1.0;
  car.h = wrapAngle(car.h - car.steer * yaw * dt * (vf < -0.5 ? -1 : 1));

  // Re-express velocity in the new heading so that slip appears, then let the tyres kill it.
  const wx = fx * vf + rx * vl, wz = fz * vf + rz * vl;
  fx = Math.sin(car.h); fz = Math.cos(car.h); rx = -fz; rz = fx;
  vf = wx * fx + wz * fz; vl = wx * rx + wz * rz;
  const grip = car.drifting ? (inp.drift ? 2.3 : 4.5) : st.grip;
  const nl = vl * Math.exp(-grip * dt);
  if (vf > 0 && vf < vmax) vf += (Math.abs(vl) - Math.abs(nl)) * (car.drifting ? 0.55 : 0.3);
  vl = nl;
  car.slip = Math.atan2(vl, Math.abs(vf) + 0.01);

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
    }
  }
  car.y = loc.y;
  const dirDot = Math.sin(car.h) * loc.p.tx + Math.cos(car.h) * loc.p.tz;
  car.pitch = -Math.atan(loc.p.slope * dirDot);
  car.roll = damp(car.roll, car.steer * clamp(car.speed / 60, 0, 1) * 0.05 + car.slip * 0.06, 8, dt);
  car.wrongWay = dirDot < -0.3 && vf > 5;
}

// Each car is two circles (front and rear).
export function collide(cars) {
  const hits = [];
  for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
    const a = cars[i], b = cars[j];
    if (Math.abs(a.x - b.x) > 8 || Math.abs(a.z - b.z) > 8) continue;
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

