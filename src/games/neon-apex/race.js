// Rival and police AI and race rules. No DOM, no drawing.
import { clamp, wrapAngle, rng } from './core.js';
import { TRACKS, CREWS, DRIVERS, ROSTER, PAINTS, DIFFICULTY, DIFFICULTIES, carStats } from './data.js';
import { buildTrack } from './track.js';
import { CAR_R, makeCar, stepCar, collide } from './drive.js';

// Highest speed an AI with this car can carry at every sample, including braking distance.
function speedPlan(track, stats, skill) {
  const n = track.count, plan = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const k = Math.abs(track.pts[i].k) + 1e-5;
    plan[i] = Math.min(stats.speed * Math.min(1.02, 0.9 + skill * 0.1), (stats.turn * 0.9 * skill) / k);
  }
  for (let pass = 0; pass < 2; pass++) for (let i = n - 1; i >= 0; i--) {
    const next = plan[(i + 1) % n];
    plan[i] = Math.min(plan[i], Math.sqrt(next * next + 2 * 22 * skill * track.ds));
  }
  return plan;
}

function steerTo(car, tx, tz) {
  const want = Math.atan2(tx - car.x, tz - car.z);
  return clamp(-wrapAngle(want - car.h) * 2.8, -1, 1);
}

function rivalInput(car, race, dt) {
  const tr = race.track, d = race.diff, player = race.player;
  const look = 10 + Math.abs(car.speed) * 0.32;
  const ti = tr.pts[(car.idx + Math.round(look / tr.ds)) % tr.count];
  let lat = ti.line * (0.55 + 0.45 * Math.min(1, d.skill)) + car.laneBias;
  const gap = car.prog - player.prog;     // positive when this rival is ahead
  const me = car.me, mild = 0.55 + 0.45 * Math.min(1, d.block + 0.3);     // personalities are gentler on the easy settings
  // Harder rivals, and gatekeepers on any setting, move across to block the player right behind them.
  const block = Math.max(d.block, (me.block || 0) * 0.6 * mild);
  if (block && gap > 3 && gap < 22 && !player.finished) lat += (player.lat - lat) * 0.75 * block;
  // A bruiser alongside leans in and squeezes you towards the wall, but stops short of pinning you on it.
  if (me.aggro && Math.abs(gap) < 5 && Math.abs(player.lat - car.lat) < 6 && Math.abs(player.lat) < tr.half - 3.2 && !player.finished && player.wreck <= 0) {
    lat = car.lat + (player.lat - car.lat) * 0.6 * me.aggro * mild;
    car.squeezing = true;
  } else car.squeezing = false;
  // A shadow hunts the tow from whoever is just ahead.
  if (me.draft) for (const o of race.cars) {
    const ahead = o.prog - car.prog;
    if (o !== car && o.kind !== 'traffic' && ahead > 7 && ahead < 24 && Math.abs(o.lat - car.lat) < 6) { lat = o.lat; break; }
  }
  // Go around slower cars directly ahead.
  for (const o of race.cars) {
    if (o === car) continue;
    const ahead = o.prog - car.prog;
    const sideways = o.lat - car.lat;
    if (ahead > 0 && ahead < 16 && Math.abs(sideways) < 2.8 && o.speed < car.speed + 1 && !(d.block > 0.9 && o === player)) lat = o.lat + (o.lat > 0 ? -4 : 4);
  }
  // Rivals go out of their way for pickups and pads, some more than others.
  if (car.keen > 0.35) {
    let want = null, near = 60;
    const reach = f => { const d = (f.s - car.s + tr.length) % tr.length; if (d < near && Math.abs(f.lat - car.lat) < 7) { near = d; want = f.lat; } };
    for (const f of race.features) if (f.type === 'pad' || f.kind === 'kick') reach(f);
    if (!car.item) for (const pod of race.pods) if (pod.cool <= 0) reach(pod);
    if (want !== null) lat = want;
  }
  lat = clamp(lat, -tr.half + 2, tr.half - 2);
  // Running out of road: aim back towards the middle before the wall does it for them.
  if (Math.abs(car.lat) > tr.half - 3) lat = car.lat * 0.3;
  // A rival that holds a long bend leaves it with a turbo, the way a drifting player does.
  if (Math.abs(tr.pts[car.idx].k) > 0.008 && car.speed > 25) { car.bendT = (car.bendT || 0) + dt; car.sliding = car.bendT > (me.show ? 0.2 : 0.5) && car.speed > 30; }
  else if (car.bendT) { if (car.bendT > 0.7) car.turbo = Math.max(car.turbo, d.skill > 1 ? 1.2 : 0.8); car.bendT = 0; car.sliding = false; }
  const tx = ti.x + ti.rx * lat, tz = ti.z + ti.rz * lat;
  let scale = 1;
  if (gap > 25) scale -= d.rubberAhead * clamp((gap - 25) / 120, 0, 1);
  if (gap < -20) scale += d.rubberBehind * clamp((-gap - 20) / 140, 0, 1);
  car.speedScale = scale * car.pace;
  let target = car.plan[(car.idx + 2) % tr.count] * scale * car.pace;
  // Late brakers sometimes leave it too late: in too fast, out wide, and a gap opens for whoever is behind.
  if (me.brave && !car.finished) {
    car.errIn -= dt;
    const braking = car.plan[(car.idx + 14) % tr.count] < car.speed - 5;
    if (car.errIn <= 0 && braking && car.wide <= 0) {
      car.errIn = (16 + race.rand() * 22) / me.brave / (0.6 + 0.4 * mild); car.wide = 1.1;
      car.wideDir = -Math.sign(tr.pts[(car.idx + 14) % tr.count].k) || 1;
      if (Math.abs(gap) < 60) race.events.push({ type: 'wide', name: car.name, ahead: gap > 0 });
    }
  }
  if (car.wide > 0) { car.wide -= dt; target *= 1.16; lat = clamp(lat + car.wideDir * 5, -tr.half + 2, tr.half - 2); }
  const inp = { steer: steerTo(car, tx, tz), throttle: 1, brake: 0, drift: false, nitro: false };
  if (car.speed > target + 2) { inp.throttle = 0; inp.brake = clamp((car.speed - target) / 10, 0.2, 1); }
  else if (car.speed > target) inp.throttle = 0.3;
  if (d.aiNitro && Math.abs(ti.k) < 0.0025 && car.nitro > (car.boosting ? 0.02 : 0.45) && (d.skill > 1 || gap < 10)) inp.nitro = true;
  // Out of a spin and behind: a short shove so one hit does not end their race.
  // Off the line: rockets jump the start, closers are still waking up, and closers find more on the last lap.
  if (me.start && race.time < 2.5) { if (me.start < 0) inp.throttle *= 0.8; else if (race.time < 1.1) car.turbo = Math.max(car.turbo, 0.3); }
  if (me.close && car.prog > (race.laps - 1) * tr.length && race.laps < 50) car.speedScale *= 1 + me.close;
  if (car.wreck > 0) car.shaken = true; else if (car.shaken) { car.shaken = false; if (gap < 0) car.turbo = Math.max(car.turbo, 1.2); }
  car.nitro = Math.min(1, car.nitro + dt * 0.045 * d.skill);
  return inp;
}

function copInput(cop, race, dt) {
  const tr = race.track, p = race.player;
  const gap = p.prog - cop.prog;
  const near = Math.abs(gap) < 30;
  let tx, tz;
  // A boxer gets in front and slows down in your lane instead of ramming from behind.
  if (cop.boxer && near && gap > -9 && gap < 10) { const ti = tr.pts[(cop.idx + 7) % tr.count], lat = clamp(p.lat + (cop.lat > p.lat ? 4.2 : -4.2), -tr.half + 2, tr.half - 2); tx = ti.x + ti.rx * lat; tz = ti.z + ti.rz * lat; }
  else if (cop.boxer && gap <= -9 && gap > -30) { const ti = tr.pts[(cop.idx + 5) % tr.count]; tx = ti.x + ti.rx * p.lat; tz = ti.z + ti.rz * p.lat; }
  else if (near && gap > -6) { tx = p.x + p.vx * 0.25; tz = p.z + p.vz * 0.25; }
  else {
    const ti = tr.pts[(cop.idx + 7) % tr.count];
    tx = ti.x + ti.rx * ti.line; tz = ti.z + ti.rz * ti.line;
  }
  const target = gap < -12 ? Math.max(12, p.speed - 14) : Math.min(cop.plan[(cop.idx + 2) % tr.count] + (near ? 12 : 0), cop.stats.speed * 1.3);
  cop.speedScale = race.diff.copSpeed * (gap > 60 ? 1.22 : cop.boxer && gap > -9 && gap < 12 ? 1.1 : 1) * (cop.inter ? 1.05 : 1);
  cop.ramCool = Math.max(0, (cop.ramCool || 0) - dt);
  const inp = { steer: steerTo(cop, tx, tz), throttle: 1, brake: 0, drift: false, nitro: false };
  if (cop.speed > target + 2) { inp.throttle = 0; inp.brake = 0.7; }
  // A cop that falls far behind rejoins from a side street.
  if (gap > 120 || gap < -90) {
    const ahead = race.rand() < 0.45;
    const off = ahead ? 150 : -55, v = ahead ? Math.max(12, p.speed * 0.45) : p.speed * 1.05;
    const at = tr.at(p.s + off, ahead ? (race.rand() - 0.5) * 12 : cop.laneBias || 0);
    Object.assign(cop, { x: at.x, z: at.z, y: at.y, h: at.h, idx: at.i, s: ((p.s + off) % tr.length + tr.length) % tr.length, prog: p.prog + off,
      vx: Math.sin(at.h) * v, vz: Math.cos(at.h) * v });
    if (ahead) race.events.push({ type: 'rejoin' });
  }
  return inp;
}

export function makeRace(event, diffId, playerStats, opts) {
  const def = TRACKS.find(t => t.id === event.track);
  const track = buildTrack(def);
  const diff = diffId.mix ? diffId.mix(DIFFICULTIES) : DIFFICULTY[diffId] || DIFFICULTY.fun;
  const rand = rng((def.seed * 997 + event.id.length * 31 + (opts.seed || 0)) >>> 0);
  const race = {
    event, track, diff, type: event.type, laps: event.laps, time: -3.2, over: false, result: null,
    cars: [], rivals: [], cops: [], traffic: [], events: [],
    drift: { score: 0, chain: 0, mult: 1, hold: 0 }, integrity: 1, bestLap: Infinity, endIn: 0, rand,
    style: 0, takedowns: 0, launch: false, features: [], knockIn: diff.knockout + 6, target: Math.round((event.target || 0) * diff.targetScale / 100) * 100
  };
  const crew = CREWS.find(c => c.id === event.crew) || CREWS[0];
  const grid = k => ({ s: -6 - Math.floor(k / 2) * 9, lat: k % 2 ? 3.6 : -3.6 });
  const rivalCount = event.type === 'circuit' || event.type === 'knockout' ? 5 : event.type === 'duel' ? 1 : 0;
  // A cup keeps the same drivers from race to race.
  const names = event.field || DRIVERS.slice().sort(() => rand() - 0.5);
  const tiers = [['kestrel', 'kestrel', 'mako'], ['mako', 'lumen', 'kestrel'], ['lumen', 'vanta', 'mako'], ['vanta', 'vanta', 'lumen']][event.level];
  for (let k = 0; k < rivalCount; k++) {
    const boss = event.type === 'duel';
    // A named field can include the crew bosses, in their own cars and colours.
    const guest = !boss && CREWS.find(c => c.boss === names[k]);
    const id = boss ? crew.car : guest ? guest.car : tiers[k % tiers.length];
    const me = (!boss && ROSTER[names[k]]) || {};
    const stats = carStats(id, { engine: Math.min(3, event.level), tyres: Math.min(3, event.level), nitro: event.level });
    stats.speed *= me.straight || 1; stats.turn *= me.corner || 1;
    // Early rivals are slower than the car's full potential.
    stats.speed *= [0.95, 0.96, 0.98, 1.0][event.level] * (boss ? 1.02 : 1);
    stats.speed *= diff.rivalPower;
    stats.accel *= diff.rivalPower;
    const g = grid(k);
    const car = makeCar(track, stats, g.s, g.lat, {
      name: boss ? crew.boss : names[k], kind: 'rival',
      paint: boss ? crew.color : guest ? guest.color : me.paint ?? PAINTS[(k + 1) % PAINTS.length], glow: guest ? guest.color : crew.color,
      laneBias: (rand() - 0.5) * 3, pace: boss ? (diff.id === 'fun' ? 0.975 : 1.03) : 0.975 + (rivalCount - k) * 0.012 + rand() * (me.steady ? 0.004 : 0.02), mass: me.aggro ? 1.12 : 1,
      keen: me.keen ?? rand(), me, errIn: 6 + rand() * 20, wide: 0, grudge: !boss && names[k] === opts.nemesis
    });
    // The very first race is a welcome: on the gentle settings its field is a touch slower.
    if (event.ease) car.pace *= 1 - (1 - event.ease) * clamp(diff.assist / 0.7, 0, 1);
    car.plan = speedPlan(track, stats, diff.skill);
    race.rivals.push(car);
  }
  const g = grid(rivalCount > 1 ? rivalCount : 1);
  race.player = makeCar(track, playerStats, g.s, g.lat, { name: 'You', kind: 'player', paint: opts.paint, glow: opts.glow, mass: 1.1 });

  if (event.type === 'pursuit') {
    const stats = carStats('lumen', { engine: event.level });
    stats.speed = playerStats.speed * 0.97; stats.accel = playerStats.accel * 1.05;
    for (let k = 0; k < diff.cops; k++) {
      const cop = makeCar(track, stats, -34 - k * 22, k % 2 ? 4 : -4, { name: 'Harbor Police', kind: 'cop', paint: 0xf4f6ff, glow: 0x2244ff, mass: 1.3, laneBias: k % 2 ? 4 : -4 });
      cop.plan = speedPlan(track, stats, 1.0);
      race.cops.push(cop);
    }
    race.copStats = stats;
    race.heat = 1; race.heatT = 0; race.blocks = []; race.spikes = []; race.blockIn = 4; race.blockNo = 0;
    race.heatMax = Math.min(5, diff.heatMax + (event.level || 0));
  }
  // Civilian traffic keeps to its lane; skimming past it refills nitro.
  const trafficCount = { pursuit: 14, duel: 9, trap: 7, dash: 12, circuit: diff.id === 'fun' ? 5 : 8 }[event.type] || 0;
  const civ = { speed: 30, accel: 8, turn: 1.6, grip: 9, nitro: 1, body: { len: 4.3, wid: 1.9, roof: 1.55, nose: 0.85, tail: 1.05, spoiler: 0, cab: -0.2 } };
  for (let k = 0; k < trafficCount; k++) {
    const s = 160 + (k / trafficCount) * (track.length - 220) + rand() * 30;
    const lane = [-6, -2, 2, 6][Math.floor(rand() * 4)];
    race.traffic.push(makeCar(track, civ, s, lane, { kind: 'traffic', lane, cruise: 17 + rand() * 9, paint: [0x8a93a6, 0x5a6275, 0xb9a58a, 0x3f5f7a][k % 4], glow: 0, mass: 1.2 }));
  }
  race.cars = [race.player, ...race.rivals, ...race.cops, ...race.traffic];
  race.features = placeFeatures(track, rng(def.seed * 131));
  // Items belong to pack racing. Duels, drifting and police runs stay pure driving.
  race.items = (event.type === 'circuit' || event.type === 'knockout') && event.items !== false;
  race.pods = race.items ? placePods(track, race.features) : [];
  race.mines = []; race.drones = []; race.pulses = [];
  if (event.type === 'trap' || event.type === 'dash') placeGates(race, playerStats);
  return race;
}

// Speed cameras sit on the four straightest stretches; checkpoints are spread evenly round the lap.
function placeGates(race, stats) {
  const { track, event, diff } = race, n = track.count;
  let at = [];
  if (event.type === 'trap') {
    const order = [];
    for (let i = 20; i < n - 20; i += 4) { let worst = 0; for (let k = -25; k <= 4; k++) worst = Math.max(worst, Math.abs(track.pts[(i + k + n) % n].k)); order.push({ s: track.pts[i].s, worst }); }
    order.sort((a, b) => a.worst - b.worst);
    for (const c of order) { if (at.length < 4 && !at.some(s => Math.min(Math.abs(s - c.s), track.length - Math.abs(s - c.s)) < track.length / 7)) at.push(c.s); }
  } else for (let k = 0; k < 5; k++) at.push(track.length * (k + 0.6) / 5);
  at.sort((a, b) => a - b);
  race.gates = at.map(s => { const a = track.at(s, -track.half + 0.5), b = track.at(s, track.half - 0.5); return { s, ax: a.x, az: a.z, bx: b.x, bz: b.z, y: a.y }; });
  race.gate = 0;                 // how many gates the player has been through
  race.trapScore = 0;
  // The clock allows a pace that the cars of this level can hold, more generously on the gentle settings.
  const [id, up] = REF[event.level || 0];
  race.pace = paceOf(track, carStats(id, up)) * 0.96 / diff.clock;
  race.clock = 8 + gateProg(race, 0) / race.pace;
}
// The lap speed a steady driver holds in a car typical of each event level, allowing for braking into bends
// and pulling out of them. Twisty courses come out slower, so the checkpoint clock suits every course.
const REF = [['kestrel', {}], ['mako', { engine: 1, tyres: 1 }], ['lumen', { engine: 2, tyres: 2 }], ['vanta', { engine: 2, tyres: 2 }]];
export function paceOf(track, stats) {
  const n = track.count, v = new Float32Array(n);
  for (let i = 0; i < n; i++) v[i] = Math.min(stats.speed, (stats.turn * 0.8) / (Math.abs(track.pts[i].k) + 1e-5));
  for (let pass = 0; pass < 2; pass++) for (let i = n - 1; i >= 0; i--) { const next = v[(i + 1) % n]; v[i] = Math.min(v[i], Math.sqrt(next * next + 2 * 24 * track.ds)); }
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) { const prev = v[(i + n - 1) % n]; v[i] = Math.min(v[i], Math.sqrt(prev * prev + 2 * stats.accel * 0.45 * track.ds)); }
  let time = 0;
  for (let i = 0; i < n; i++) time += track.ds / v[i];
  return track.length / time;
}
// How far the player must have driven to reach gate number k, counting on through the laps.
function gateProg(race, k) {
  const n = race.gates.length;
  return Math.floor(k / n) * race.track.length + race.gates[k % n].s;
}
function stepGates(race, dt) {
  const p = race.player, total = Math.ceil(race.laps) * race.gates.length;
  if (race.type === 'dash') {
    race.clock -= dt;
    if (race.clock <= 0) { race.clock = 0; endRace(race, false, 'Out of time'); return; }
  }
  while (race.gate < total && p.prog >= gateProg(race, race.gate)) {
    race.gate++;
    if (race.type === 'trap') {
      const kmh = Math.round(Math.abs(p.speed) * 3.6);
      race.trapScore += kmh; addStyle(race, kmh > 250 ? 150 : 50);
      race.events.push({ type: 'camera', kmh });
    } else {
      const next = race.gate < total ? gateProg(race, race.gate) : race.laps * race.track.length;
      const more = (next - gateProg(race, race.gate - 1)) / race.pace;
      race.clock += more;
      race.events.push({ type: 'gate', more });
    }
  }
}

// Three kinds of ramp on the straighter stretches, and boost pads between them.
export function placeFeatures(track, rand) {
  const n = track.count, out = [];
  const straight = i => { let worst = 0; for (let k = -8; k <= 30; k++) worst = Math.max(worst, Math.abs(track.pts[(i + k + n) % n].k)); return worst; };
  const apart = (s, d) => !out.some(f => Math.min(Math.abs(f.s - s), track.length - Math.abs(f.s - s)) < d);
  const order = [];
  for (let i = 40; i < n - 40; i += 5) order.push({ i, k: straight(i) });
  order.sort((a, b) => a.k - b.k);
  const ramps = [
    { type: 'ramp', kind: 'big', lat: 0, w: 8, up: 1.9, len: 9 },
    { type: 'ramp', kind: 'roll', lat: track.half * 0.5, w: 4, up: 1.5, len: 6 },
    { type: 'ramp', kind: 'kick', lat: -track.half * 0.45, w: 6, up: 0.7, len: 4 }
  ];
  for (const c of order) {
    if (out.length >= ramps.length) break;
    const s = track.pts[c.i].s;
    if (apart(s, 190)) out.push(Object.assign({ s }, ramps[out.length]));
  }
  let pads = 0;
  for (let t = 0; t < 200 && pads < 5; t++) {
    const i = 30 + Math.floor(rand() * (n - 60)), s = track.pts[i].s;
    if (Math.abs(track.pts[i].k) > 0.008 || !apart(s, 100)) continue;
    out.push({ type: 'pad', s, lat: (rand() - 0.5) * track.half * 1.1, w: 4 }); pads++;
  }
  return out;
}

// Pickup pods hang in rows of four at two points of the lap, clear of ramps.
function placePods(track, features) {
  const out = [];
  for (const share of [0.3, 0.72]) {
    let s = share * track.length;
    for (let t = 0; t < 30 && features.some(f => Math.abs(f.s - s) < 55); t++) s += 12;
    for (const k of [-1.5, -0.5, 0.5, 1.5]) out.push({ s, lat: k * track.half * 0.42, cool: 0 });
  }
  return out;
}

function addStyle(race, points) { race.style += points; }

// Ramps and pads under a car.
function touchFeatures(race, car) {
  if (car.air > 0 || car.wreck > 0 || car.speed < 14) return;
  for (const f of race.features) {
    const ds = car.s - f.s;
    if (ds < (f.type === 'pad' ? -5 : -2) || ds > (f.type === 'pad' ? 5 : 3) || Math.abs(car.lat - f.lat) > f.w / 2 + 0.6) continue;
    if (f.type === 'ramp') {
      car.vy = f.kind === 'big' ? 5.5 + car.speed * 0.11 : f.kind === 'roll' ? 6 + car.speed * 0.07 : 3 + car.speed * 0.045;
      // A roll ramp flips the car exactly once before it lands.
      if (f.kind === 'roll') car.rollSpin = (Math.PI * 2) / ((2 * car.vy) / 24);
      if (car === race.player) race.events.push({ type: 'jump', kind: f.kind });
    } else if (car.turbo < 0.5) {
      car.turbo = 0.9;
      car.nitro = Math.min(1, car.nitro + 0.1);
      if (car === race.player) race.events.push({ type: 'pad' });
    }
  }
}

// What a pod gives depends on position: leaders get defence, the chasing pack gets ways forward.
function rollItem(race, car) {
  const field = [race.player, ...race.rivals];
  const ahead = field.filter(c => c !== car && c.prog > car.prog).length;
  const back = field.length > 1 ? ahead / (field.length - 1) : 0;
  const table = back < 0.25 ? { shield: 4, mine: 4, charge: 1.5, pulse: 1 } : back < 0.65 ? { charge: 3, drone: 3, pulse: 2, mine: 1.5, shield: 1.5 } : { charge: 4.5, drone: 3, pulse: 2.5, shield: 1 };
  let roll = race.rand() * Object.values(table).reduce((a, b) => a + b, 0);
  for (const [id, w] of Object.entries(table)) if ((roll -= w) <= 0) return id;
  return 'charge';
}

// A spin of whole turns, so the car comes out of it pointing the way it went in and can simply drive on.
// (stepCar turns a wrecked car by spin * wreck each second, which adds up to spin * secs^2 / 2.)
function spinOut(car, secs, turns, dir) {
  car.wreck = secs;
  car.spin = dir * turns * 4 * Math.PI / (secs * secs);
}

// An item hit: a short spin and lost speed, unless a barrier soaks it.
function zap(race, car, from) {
  if (car.immune > 0 || car.wreck > 0) return;
  if (car.shield > 0) { car.shield = 0; car.immune = 1; if (car === race.player) race.events.push({ type: 'blocked' }); return; }
  const player = car === race.player;
  spinOut(car, !player ? 0.7 : race.diff.id === 'fun' ? 0.65 : 0.95, 1, race.rand() < 0.5 ? -1 : 1);
  car.immune = player ? 4 : 2.5;
  car.vx *= 0.6; car.vz *= 0.6; car.drifting = false; car.driftTime = 0; car.turbo = 0;
  if (player) race.events.push({ type: 'zapped' });
  else if (from === race.player) { addStyle(race, 250); race.events.push({ type: 'hitrival', name: car.name }); }
}

export function useItem(race, car) {
  const id = car.item;
  if (!id || car.wreck > 0) return;
  car.item = null;
  const player = car === race.player;
  if (id === 'charge') car.turbo = Math.max(car.turbo, 2.6);
  else if (id === 'shield') car.shield = 9;
  else if (id === 'mine') {
    const x = car.x - Math.sin(car.h) * 4.5, z = car.z - Math.cos(car.h) * 4.5;
    race.mines.push({ x, y: car.y - car.air, z, owner: car, arm: 0.5, life: 30 });
  } else if (id === 'pulse') {
    for (const o of race.cars) if (o !== car && Math.hypot(o.x - car.x, o.z - car.z) < 17) zap(race, o, car);
    race.pulses.push({ car, t: 0 });
  } else if (id === 'drone') {
    let target = null;
    for (const o of [race.player, ...race.rivals]) {
      const gap = o.prog - car.prog;
      if (o !== car && gap > 0 && gap < 260 && (!target || o.prog < target.prog)) target = o;
    }
    race.drones.push({ prog: car.prog + 3, lat: car.lat, owner: car, target, life: 4.5, speed: Math.max(80, car.speed + 40) });
    if (target === race.player) race.events.push({ type: 'incoming' });
  }
  if (player) race.events.push({ type: 'used', item: id });
}

// Does this rival want to fire what it holds?
function wantsItem(race, car) {
  const p = race.player, ahead = p.prog - car.prog;
  if (car.item === 'drone') return race.cars.some(o => o.kind !== 'traffic' && o !== car && o.prog > car.prog && o.prog - car.prog < 200);
  if (car.item === 'pulse') return race.cars.some(o => o !== car && o.kind !== 'traffic' && Math.hypot(o.x - car.x, o.z - car.z) < 13);
  if (car.item === 'mine') return (ahead < -4 && ahead > -45) || car.itemWait < -6;
  return true;
}

function stepItems(race, dt, pressed) {
  const { track, player: p } = race;
  for (const pod of race.pods) {
    if (pod.cool > 0) { pod.cool -= dt; continue; }
    for (const c of [p, ...race.rivals]) {
      let ds = c.s - pod.s;
      if (ds > track.length / 2) ds -= track.length;
      if (ds < -2.5 || ds > 2.5 || Math.abs(c.lat - pod.lat) > 2.2 || c.air > 2) continue;
      pod.cool = 3;
      if (!c.item) {
        c.item = rollItem(race, c);
        if (c.me && c.me.clean && c.item !== 'shield') c.item = 'charge';
        c.itemWait = c === p ? 0.5 : race.diff.hesitate * (0.5 + race.rand()) * (c.me && c.me.quick ? 0.35 : 1);
        if (c === p) race.events.push({ type: 'pickup' });
      }
      break;
    }
  }
  p.itemWait -= dt;
  if (pressed && p.itemWait <= 0 && !p.finished) useItem(race, p);
  for (const c of race.rivals) if (c.item && (c.itemWait -= dt) <= 0 && !c.finished && wantsItem(race, c)) useItem(race, c);

  for (let i = race.mines.length - 1; i >= 0; i--) {
    const m = race.mines[i];
    m.arm -= dt; m.life -= dt;
    const hit = m.arm <= 0 && race.cars.find(c => c.air < 1 && Math.hypot(c.x - m.x, c.z - m.z) < 2.3);
    if (hit) { zap(race, hit, m.owner); race.events.push({ type: 'boom', x: m.x, y: m.y, z: m.z }); }
    if (hit || m.life <= 0) race.mines.splice(i, 1);
  }
  for (let i = race.drones.length - 1; i >= 0; i--) {
    const d = race.drones[i], t = d.target;
    d.life -= dt; d.prog += d.speed * dt;
    if (t) d.lat += (t.lat - d.lat) * Math.min(1, dt * 3);
    const at = track.at(d.prog, d.lat);
    d.x = at.x; d.y = at.y + 1.4; d.z = at.z; d.h = at.h;
    const hit = t && d.prog >= t.prog - 1.5;
    if (hit) { zap(race, t, d.owner); race.events.push({ type: 'boom', x: t.x, y: t.y, z: t.z }); }
    if (hit || d.life <= 0) race.drones.splice(i, 1);
  }
  for (let i = race.pulses.length - 1; i >= 0; i--) if ((race.pulses[i].t += dt) > 0.45) race.pulses.splice(i, 1);
}

// ---- Police heat: the longer a chase runs, the more they send ----
function spawnCop(race, inter) {
  const { track, player: p } = race, k = race.cops.length;
  const stats = Object.assign({}, race.copStats);
  if (inter) { stats.speed *= 1.04; stats.accel *= 1.15; stats.body = { len: 4.7, wid: 2.1, roof: 1.2, nose: 0.6, tail: 0.9, spoiler: 0.2, cab: -0.1 }; }
  const cop = makeCar(track, stats, p.s - 70 - k * 8, k % 2 ? 4 : -4, { name: inter ? 'Interceptor' : 'Harbor Police', kind: 'cop', paint: inter ? 0x10131c : 0xf4f6ff, glow: 0x2244ff,
    mass: inter ? 1.5 : 1.3, laneBias: k % 2 ? 4 : -4, inter, boxer: !inter });
  cop.prog = p.prog - 70 - k * 8;
  cop.vx = Math.sin(cop.h) * p.speed; cop.vz = Math.cos(cop.h) * p.speed;
  cop.plan = speedPlan(track, stats, 1.0);
  race.cops.push(cop); race.cars.push(cop);
}
// A clear stretch ahead of the player for a roadblock or a spike strip: away from ramps and not in a tight bend.
function clearSpot(race, ahead) {
  const { track, player: p } = race;
  for (let t = 0; t < 8; t++) {
    const s = (p.s + ahead + t * 40) % track.length, i = Math.floor(s / track.ds) % track.count;
    const bendy = Math.abs(track.pts[i].k) > 0.007;
    const busy = race.features.some(f => { const d = Math.abs(f.s - s); return Math.min(d, track.length - d) < 45; });
    if (!bendy && !busy) return { s, off: ahead + t * 40 };
  }
  return null;
}
function roadblock(race) {
  const { track, player: p, diff } = race, spot = clearSpot(race, 240);
  if (!spot) return false;
  const half = track.half, side = race.rand() < 0.5 ? -1 : 1, gapAt = side * (half - 1.2 - diff.gap / 2);
  for (let lat = -half + 2.6; lat <= half - 2.5; lat += 4.9) {
    if (Math.abs(lat - gapAt) < diff.gap / 2 + 2.4) continue;
    const car = makeCar(track, race.copStats, spot.s, lat, { name: 'Roadblock', kind: 'block', paint: 0xf4f6ff, glow: 0x2244ff, mass: 2.4 });
    car.h = wrapAngle(car.h + Math.PI / 2 * (lat > 0 ? 1 : -1)); car.prog = p.prog + spot.off; car.lights = true;
    race.blocks.push(car); race.cars.push(car);
  }
  race.events.push({ type: 'roadblock', side });
  return true;
}
function spikeStrip(race) {
  const { track, player: p } = race, spot = clearSpot(race, 210);
  if (!spot) return false;
  const half = track.half, side = race.rand() < 0.5 ? -1 : 1;      // the open lane is on this side
  const from = side > 0 ? -half + 0.6 : -half * 0.12, to = side > 0 ? half * 0.12 : half - 0.6;
  const a = track.at(spot.s, from), b = track.at(spot.s, to);
  race.spikes.push({ s: spot.s, prog: p.prog + spot.off, from, to, ax: a.x, az: a.z, bx: b.x, bz: b.z, y: a.y });
  race.events.push({ type: 'spikes', side });
  return true;
}
function stepHeat(race, dt) {
  const { player: p, diff, track } = race;
  if (race.time > 3 && race.heat < race.heatMax && (race.heatT += dt) >= diff.heat) {
    race.heatT = 0; race.heat++;
    if (race.heat === 2 || race.heat === 4) spawnCop(race, race.heat === 4);
    addStyle(race, 200 * race.heat);
    race.events.push({ type: 'heat', level: race.heat });
  }
  // From heat 3 the road ahead gets closed; at heat 5 every other closure is a spike strip.
  if (race.heat >= 3 && !race.blocks.length && !race.spikes.length && (race.blockIn -= dt) <= 0) {
    const left = race.laps * track.length - p.prog;
    if (left > 420 && p.speed > 20) {
      const spikes = race.heat >= 5 && race.blockNo % 2 === 1;
      if (spikes ? spikeStrip(race) : roadblock(race)) { race.blockNo++; race.blockIn = 30 - race.heat * 3.5; } else race.blockIn = 3;
    }
  }
  for (let i = race.blocks.length - 1; i >= 0; i--) {
    const b = race.blocks[i];
    if (p.prog - b.prog > 90) { race.blocks.splice(i, 1); race.cars.splice(race.cars.indexOf(b), 1); }
  }
  for (let i = race.spikes.length - 1; i >= 0; i--) {
    const k = race.spikes[i], d = p.prog - k.prog;
    if (d > -1.6 && d < 1.6 && p.lat > k.from && p.lat < k.to && p.air < 0.3 && p.immune <= 0 && p.wreck <= 0) {
      spinOut(p, 0.8, 1, race.rand() < 0.5 ? -1 : 1);
      p.vx *= 0.55; p.vz *= 0.55; p.immune = 3; p.drifting = false; p.turbo = 0;
      race.integrity -= diff.ram * 1.3;
      race.events.push({ type: 'spiked' });
    }
    if (d > 70) race.spikes.splice(i, 1);
  }
}

// Ramming something hard while boosting knocks it out of control.
function takedown(race, victim, force) {
  const p = race.player;
  if (victim.wreck > 0 || !(p.boosting || p.turbo > 0) || force < 3.5 || p.speed < 25 || p.speed < victim.speed + 3) return false;
  if (victim.shield > 0) { victim.shield = 0; return false; }
  spinOut(victim, 1.9, 2, race.rand() < 0.5 ? -1 : 1);
  victim.vx += Math.sin(p.h) * 6; victim.vz += Math.cos(p.h) * 6; victim.vy = 4.5;
  p.nitro = Math.min(1, p.nitro + 0.3);
  race.takedowns++; addStyle(race, 500);
  if (race.type === 'pursuit') race.heatT += 5;       // wrecking their cars gets attention
  if (race.type === 'pursuit' && victim.kind === 'cop') race.integrity = Math.min(1, race.integrity + 0.12);
  race.events.push({ type: 'takedown', cop: victim.kind === 'cop' });
  return true;
}

// Knockout: every few seconds whoever is running last is out.
function knockout(race, dt) {
  const p = race.player;
  race.knockIn -= dt;
  if (race.knockIn > 0) return;
  race.knockIn = race.diff.knockout;
  const field = [p, ...race.rivals].sort((a, b) => a.prog - b.prog);
  const out = field[0];
  if (out === p) { endRace(race, false, 'Knocked out'); return; }
  race.rivals.splice(race.rivals.indexOf(out), 1);
  race.cars.splice(race.cars.indexOf(out), 1);
  race.events.push({ type: 'out', name: out.name, left: race.rivals.length + 1 });
  if (!race.rivals.length) endRace(race, true, 'Last one standing');
}

function finishCar(race, car) {
  car.finished = true;
  car.time = race.time;
}

export function position(race) {
  const p = race.player;
  let pos = 1;
  for (const r of race.rivals) {
    if (r.finished ? !p.finished || r.time < p.time : !p.finished && r.prog > p.prog) pos++;
  }
  return pos;
}

function endRace(race, win, reason) {
  if (race.over) return;
  race.over = true;
  race.endIn = win ? 3.4 : 2.4;
  // Finishers in the order they crossed the line, then everyone else by distance covered.
  const order = [race.player, ...race.rivals].sort((a, b) => (a.time - b.time) || (b.prog - a.prog)).map(c => c.name);
  // The same order with gaps to the winner, for the results screen.
  const field = [race.player, ...race.rivals].sort((a, b) => (a.time - b.time) || (b.prog - a.prog));
  const table = field.map(c => ({ name: c.name, gap: c.finished ? c.time - field[0].time : null, behind: Math.max(0, Math.round(field[0].prog - c.prog)) }));
  race.result = { win, reason, order, table, place: position(race), time: race.time, score: race.type === 'trap' ? race.trapScore : Math.round(race.drift.score + race.drift.chain * race.drift.mult), clock: race.clock, bestLap: race.bestLap, style: race.style, takedowns: race.takedowns };
  race.events.push({ type: win ? 'win' : 'lose', reason });
}

export function stepRace(race, input, dt) {
  const { track, player: p, diff } = race;
  const before = race.time;
  race.time += dt;
  for (let t = -3; t <= 0; t++) if (before < t && race.time >= t) race.events.push({ type: 'count', n: -t });
  const green = race.time >= 0;
  const env = { wall: diff.wall };
  const idle = { steer: 0, throttle: 0, brake: 0, drift: false, nitro: false };

  // Tapping nitro as the lights turn green gives a flying start.
  const tapped = input.nitro && !race.nitroHeld;
  race.nitroHeld = input.nitro;
  if (tapped && !race.launch && race.time > -0.35 && race.time < 0.45) {
    race.launch = true; p.turbo = 1.5; p.vx = Math.sin(p.h) * 14; p.vz = Math.cos(p.h) * 14; addStyle(race, 300);
    race.events.push({ type: 'launch' });
  }

  let pin = input;
  if (p.finished || race.over) {
    const ti = track.pts[(p.idx + 8) % track.count];
    pin = { steer: steerTo(p, ti.x, ti.z), throttle: p.speed < 30 ? 0.6 : 0, brake: p.speed > 34 ? 0.3 : 0, drift: false, nitro: false };
  } else if (diff.assist > 0) {
    // Gentle help away from walls in forgiving modes.
    const edge = Math.abs(p.lat) / (track.half - CAR_R);
    const ti = track.pts[(p.idx + 7) % track.count];
    const want = steerTo(p, ti.x + ti.rx * p.lat * 0.5, ti.z + ti.rz * p.lat * 0.5);
    const w = diff.assist * (Math.abs(input.steer) < 0.1 ? 0.75 : clamp((edge - 0.55) * 1.6, 0, 0.6)) * (p.drifting ? 0.35 : 1);
    pin = Object.assign({}, input, { steer: input.steer + (want - input.steer) * w });
  }
  // On the gentle settings an item hit costs you a moment, not the race: the car comes out of the spin with a shove.
  if (p.wreck > 0) p.shaken = true;
  else if (p.shaken) { p.shaken = false; if (diff.assist > 0) p.turbo = Math.max(p.turbo, 2 * diff.assist); }
  if (green && !race.over) slipstream(race, dt);
  if (green) stepCar(p, pin, track, dt, env);

  for (const r of race.rivals) {
    if (!green) continue;
    const inp = rivalInput(r, race, dt);
    if (r.finished) { inp.throttle = r.speed < 28 ? 0.5 : 0; inp.brake = r.speed > 32 ? 0.4 : 0; inp.nitro = false; }
    stepCar(r, inp, track, dt, { wall: 0.3 });
    // A rival spun to face backwards turns itself round; walls alone would leave it driving the wrong way.
    const road = track.pts[r.idx].h, off = wrapAngle(road - r.h);
    if (r.wreck <= 0 && Math.abs(off) > 1.6) r.h = wrapAngle(r.h + off * Math.min(1, dt * 5));
    // Through a long bend a rival hangs the tail out, as a drifting player does. Only the pose: its path is unchanged.
    if (r.sliding && r.wreck <= 0 && !r.air) r.yawOff += (-Math.sign(track.pts[r.idx].k) * (r.me.show ? 0.44 : 0.3) - r.yawOff) * Math.min(1, dt * 16);
  }
  if (race.blocks) for (const b of race.blocks) stepCar(b, Object.assign({}, idle, { brake: 1 }), track, dt, { wall: 0.2 });
  for (const c of race.cops) if (green) stepCar(c, race.over && !race.result.win ? Object.assign({}, idle, { brake: 0.6 }) : copInput(c, race, dt), track, dt, { wall: 0.2 });
  for (const t of race.traffic) {
    const ti = track.pts[(t.idx + 4) % track.count];
    stepCar(t, { steer: steerTo(t, ti.x + ti.rx * t.lane, ti.z + ti.rz * t.lane), throttle: t.speed < t.cruise ? 0.7 : 0, brake: 0, drift: false, nitro: false }, track, dt, { wall: 0.2 });
  }

  if (green) for (const c of race.cars) if (c.kind !== 'traffic') touchFeatures(race, c);
  const fire = input.item && !race.itemHeld;
  race.itemHeld = input.item;
  if (green && !race.over && race.items) stepItems(race, dt, fire);
  for (const h of collide(race.cars)) {
    if (h.a !== p && h.b !== p) continue;
    const other = h.a === p ? h.b : h.a;
    if (!race.over && takedown(race, other, h.force)) continue;
    p.hit = Math.max(p.hit, h.force * (diff.id === 'fun' ? 0.7 : 1));
    if (other.kind === 'block' && !race.over && h.force > 5 && !(other.ramCool > 0)) {
      other.ramCool = 1.5;
      race.integrity -= diff.ram * clamp(h.force / 14, 0.6, 2.2);
      race.events.push({ type: 'ram' });
    }
    if (other.kind === 'cop' && !race.over && other.wreck <= 0 && h.force > 2 && !(other.ramCool > 0)) {
      other.ramCool = 1.2;
      race.integrity -= diff.ram * clamp(h.force / 8, 0.5, 1.6);
      race.events.push({ type: 'ram' });
    }
  }

  if (green && !race.over) {
    // Laps
    for (const c of [p, ...race.rivals]) {
      if (c.finished) continue;
      const lap = Math.floor(c.prog / track.length);
      if (lap > c.lap) {
        const lapTime = race.time - c.lapStart;
        c.lap = lap; c.lapStart = race.time;
        if (c === p && Number.isInteger(lap)) { race.bestLap = Math.min(race.bestLap, lapTime); race.events.push({ type: 'lap', lap, time: lapTime }); }
      }
      if (c.prog >= race.laps * track.length) finishCar(race, c);
    }
    if (p.landed) {
      if (p.landed > 0.3) {
        const roll = p.rolled;
        addStyle(race, Math.round(p.landed * 400) + (roll ? 600 : 0));
        p.nitro = Math.min(1, p.nitro + p.landed * 0.2 + (roll ? 0.3 : 0));
        if (roll) p.turbo = Math.max(p.turbo, 1);
        race.events.push({ type: 'land', air: p.landed, roll });
      }
      p.landed = 0; p.rolled = false;
    }
    if (p.fired) { addStyle(race, p.fired * 100); race.events.push({ type: 'turbo', tier: p.fired }); p.fired = 0; }
    // Nitro from drifting, near misses and slipstream.
    const sliding = p.drifting && Math.abs(p.slip) > 0.14 && p.speed > 14;
    if (sliding) p.nitro = Math.min(1, p.nitro + dt * 0.16);
    if (!p.boosting) p.nitro = Math.min(1, p.nitro + dt * diff.nitroRegen);
    for (const o of race.cars) {
      if (o === p) continue;
      const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz);
      if (o.kind === 'traffic') {
        if (d < 4.6 && !o.nearDone && p.speed - o.speed > 15 && p.hit < 1) { o.nearDone = true; p.nitro = Math.min(1, p.nitro + 0.14); addStyle(race, 150); race.events.push({ type: 'near' }); }
        if (d > 30) o.nearDone = false;
      } else if (d < 18 && d > 4 && p.speed > 30) {
        const ahead = (dx * Math.sin(p.h) + dz * Math.cos(p.h)) / d;
        if (ahead > 0.965) p.nitro = Math.min(1, p.nitro + dt * 0.08);
      }
    }
    // Drift scoring: points build in a chain that a wall hit throws away.
    const dr = race.drift;
    if (p.hit > 6 && dr.chain > 0) { dr.chain = 0; dr.mult = 1; dr.hold = 0; race.events.push({ type: 'chainlost' }); }
    else if (sliding) {
      dr.chain += Math.abs(p.slip) * p.speed * dt * 13;
      dr.hold = 1.1; dr.mult = Math.min(5, dr.mult + dt * 0.35);
    } else if (dr.hold > 0) {
      dr.hold -= dt;
      if (dr.hold <= 0 && dr.chain > 0) { const pts = Math.round(dr.chain * dr.mult); dr.score += pts; dr.chain = 0; dr.mult = 1; race.events.push({ type: 'bank', pts }); }
    }

    if (race.gates) stepGates(race, dt);
    if (race.over) { /* the clock ran out */ }
    else if (race.type === 'knockout') knockout(race, dt);
    else if (race.type === 'pursuit') {
      stepHeat(race, dt);
      for (const b of race.blocks) b.ramCool = Math.max(0, (b.ramCool || 0) - dt);
      const pinned = p.speed < 7 && race.time > 4 && race.cops.some(c => c.wreck <= 0 && Math.hypot(c.x - p.x, c.z - p.z) < 9);
      if (pinned) race.integrity -= dt * diff.ram * 2.6;
      if (race.integrity <= 0) { race.integrity = 0; endRace(race, false, 'Busted'); }
      else if (p.finished) endRace(race, true, 'Escaped');
    } else if (p.finished) {
      if (race.type === 'trial') endRace(race, true, 'Time trial');
      else if (race.type === 'trap') endRace(race, race.trapScore >= race.target, 'Run complete');
      else if (race.type === 'dash') endRace(race, true, 'In time');
      else if (race.type === 'drift') {
        race.drift.score += Math.round(race.drift.chain * race.drift.mult); race.drift.chain = 0; race.drift.mult = 1;
        endRace(race, race.drift.score >= race.target, 'Run complete');
      } else {
        const place = position(race);
        endRace(race, race.type === 'duel' ? place === 1 : place <= (race.event.quick || diff.id === 'fun' ? 3 : 1), 'Finished');
      }
    } else if (race.type === 'duel' && race.rivals[0].finished && race.time - race.rivals[0].time > 12) {
      endRace(race, false, 'Left behind');
    }
  }
  if (race.over) race.endIn -= dt;
  p.hitNow = p.hit; p.hit = 0;
}

// Sit close behind another car for a moment and the gap in the air slings you forward.
function slipstream(race, dt) {
  for (const c of [race.player, ...race.rivals]) {
    let tucked = false;
    if (c.speed > 35 && !c.air && !c.wreck) {
      const fx = Math.sin(c.h), fz = Math.cos(c.h);
      for (const o of race.cars) {
        if (o === c || o.air) continue;
        const dx = o.x - c.x, dz = o.z - c.z, ahead = dx * fx + dz * fz;
        if (ahead > 4 && ahead < 22 && Math.abs(dz * fx - dx * fz) < 2.2) { tucked = true; break; }
      }
    }
    c.draft = tucked ? (c.draft || 0) + dt : Math.max(0, (c.draft || 0) - dt * 2);
    if (c.draft > 1.3) {
      c.draft = 0; c.turbo = Math.max(c.turbo, 1.1);
      if (c === race.player) race.events.push({ type: 'slip' });
    }
  }
}

// Put the player back on the road centre.
export function resetPlayer(race) {
  const p = race.player, at = race.track.at(p.s, 0);
  Object.assign(p, { x: at.x, y: at.y, z: at.z, h: at.h, idx: at.i, lat: 0, vx: Math.sin(at.h) * 12, vz: Math.cos(at.h) * 12, drifting: false });
}
