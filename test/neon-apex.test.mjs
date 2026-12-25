import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRace, stepRace } from '../src/games/neon-apex/race.js';
import { EVENTS, TRACKS, DRIVERS, carStats } from '../src/games/neon-apex/data.js';
import { cleanSave, newSave, settle } from '../src/games/neon-apex/screens.js';
import { createRecorder, ghostAt, GHOST_MAX } from '../src/games/neon-apex/ghost.js';
import { score, CUPS, SCENES, PEOPLE } from '../src/games/neon-apex/story.js';
import { wrapAngle, clamp } from '../src/games/neon-apex/core.js';

// A simple driver that follows the racing line and lifts for bends.
function drive(event, max = 60 * 400, each) {
  const car = carStats('mako', { engine: 1, tyres: 1, nitro: 1 });
  const race = makeRace(event, 'fun', car, { paint: 0, glow: 0, seed: 1 });
  for (let n = 0; n < max && !race.over; n++) {
    const p = race.player, tr = race.track;
    const ti = tr.pts[(p.idx + Math.round((10 + p.speed * 0.3) / tr.ds)) % tr.count];
    const steer = clamp(-wrapAngle(Math.atan2(ti.x + ti.rx * ti.line - p.x, ti.z + ti.rz * ti.line - p.z) - p.h) * 2.8, -1, 1);
    let top = 99;
    for (let k = 0; k < 30; k++) { const q = tr.pts[(p.idx + k) % tr.count], v = (car.turn * 0.82) / (Math.abs(q.k) + 1e-5); top = Math.min(top, Math.sqrt(v * v + 48 * k * tr.ds)); }
    stepRace(race, { steer, throttle: p.speed > top ? 0 : 1, brake: p.speed > top + 3 ? 0.8 : 0, drift: false, nitro: false }, 1 / 60);
    each?.(race);
    race.events.length = 0;
  }
  return race;
}

test('every course can be finished in a time trial', () => {
  for (const t of TRACKS) {
    const race = drive({ id: 'tt-' + t.id, type: 'trial', track: t.id, laps: 2, level: 1, quick: true });
    assert.equal(race.over, true, t.id);
    assert.ok(race.bestLap > 10 && race.bestLap < 200, `${t.id} lap ${race.bestLap}`);
    assert.equal(race.rivals.length, 0);
  }
});

test('a cup keeps its drivers and adds up points', () => {
  const field = DRIVERS.slice(0, 5), table = {};
  for (const track of CUPS[0].tracks) {
    const race = drive({ id: 'cup', type: 'circuit', track, laps: 1, level: 0, quick: true, field });
    assert.equal(race.over, true, track);
    assert.deepEqual([...race.result.order].sort(), [...field, 'You'].sort());
    score(table, race.result.order);
  }
  assert.equal(Object.values(table).reduce((a, b) => a + b, 0), 3 * 28);
});

test('the ghost plays back the path that was recorded', () => {
  const rec = createRecorder();
  for (let t = 0; t < 10; t += 1 / 60) rec.sample(t, { x: t * 30, y: 0, z: -t * 2, h: 3.1 + t * 0.02 });
  const ghost = rec.take(10), at = ghostAt(ghost, 5.1);
  assert.ok(Math.abs(at.x - 153) < 1 && Math.abs(at.z + 10.2) < 1);
  assert.equal(ghostAt(ghost, 11), null);
  for (let t = 0; t < 1000; t += 0.2) rec.sample(t, { x: 0, y: 0, z: 0, h: 0 });
  assert.ok(rec.take(1).d.length <= GHOST_MAX);
});

test('a time trial is practice, not a win', () => {
  const save = newSave();
  settle(save, { type: 'trial', track: 'dock', cash: 500 }, { win: true, score: 0, style: 0, bestLap: 40 }, { reward: 1, level: 0 });
  assert.equal(save.wins, 0);
  assert.equal(save.races, 1);
});

test('a tampered save cannot put markup or junk into the menus', () => {
  const x = '<img src=x onerror=alert(1)>';
  const save = cleanSave({ cash: x, car: x, up: { kestrel: { engine: x } }, seen: { [x]: true, 'pre-t1': true }, cups: { coast: x },
    ghost: { dock: { t: x, d: [] }, mile: { t: 30, d: [1, 2, 3, x] } } });
  assert.ok(!JSON.stringify(save).includes('<'));
  assert.deepEqual(save.ghost, {});
  assert.deepEqual(save.seen, { 'pre-t1': true });
});

test('every scene belongs to a real event and a real speaker', () => {
  for (const [id, lines] of Object.entries(SCENES)) {
    assert.ok(EVENTS.some(e => e.id === id.split('-')[1]), id);
    for (const [who] of lines) assert.ok(PEOPLE[who], who);
  }
});

// ---- Driving model ----
import { makeCar, stepCar, CAR_R } from '../src/games/neon-apex/drive.js';
import { buildTrack } from '../src/games/neon-apex/track.js';
import { CARS } from '../src/games/neon-apex/data.js';
import { rng } from '../src/games/neon-apex/core.js';

test('no car leaves the road, gains speed from a wall or breaks its springs, however it is driven', () => {
  for (const def of TRACKS) {
    const track = buildTrack(def);
    for (const c of CARS) {
      const stats = carStats(c.id, { engine: 3, tyres: 3, nitro: 3 }), rand = rng(def.seed + c.price + 3);
      const car = makeCar(track, stats, 20, 0, {});
      let inp = { steer: 0, throttle: 1, brake: 0, drift: false, nitro: true }, top = 0;
      for (let n = 0; n < 60 * 90; n++) {
        if (n % 40 === 0) inp = { steer: rand() * 2 - 1, throttle: rand() < 0.85 ? 1 : 0, brake: rand() < 0.1 ? 1 : 0, drift: rand() < 0.4, nitro: rand() < 0.5 };
        car.nitro = 1;
        const before = Math.hypot(car.vx, car.vz);
        stepCar(car, inp, track, 1 / 60, { wall: 1 });
        const now = Math.hypot(car.vx, car.vz);
        top = Math.max(top, now);
        assert.ok(Number.isFinite(car.x + car.z + car.h + car.speed + car.dive + car.roll + car.sus), `${def.id} ${c.id} not a number`);
        assert.ok(Math.abs(car.lat) <= track.half - CAR_R + 0.01, `${def.id} ${c.id} off the road at ${car.lat}`);
        assert.ok(now <= before + stats.accel * 3.3 / 60 + 0.05, `${def.id} ${c.id} jumped from ${before} to ${now}`);
        assert.ok(Math.abs(car.dive) < 0.09 && Math.abs(car.roll) < 0.2 && Math.abs(car.sus) <= 0.16, `${def.id} ${c.id} body pose`);
      }
      assert.ok(top < stats.speed * 1.3, `${def.id} ${c.id} reached ${top}`);
    }
  }
});

test('a hard turn costs speed that a drift keeps', () => {
  const track = buildTrack(TRACKS[0]), stats = carStats('kestrel');
  const run = (steer, drift) => {
    const car = makeCar(track, stats, 20, 0, {});
    car.vx = Math.sin(car.h) * 50; car.vz = Math.cos(car.h) * 50;
    for (let n = 0; n < 24; n++) stepCar(car, { steer, throttle: 1, brake: 0, drift, nitro: false }, track, 1 / 60, { wall: 0 });
    assert.equal(car.scrape, 0, 'reached a wall, so the comparison means nothing');
    return car.speed;
  };
  const straight = run(0, false), turning = run(1, false), drifting = run(1, true);
  assert.ok(turning < straight - 0.5, `turning ${turning} against straight ${straight}`);
  assert.ok(drifting > turning + 0.3, `drifting ${drifting} against turning ${turning}`);
});

// A beginner: follows the road roughly, wanders, never drifts, boosts or uses an item.
function beginner(event, seed) {
  const car = carStats('kestrel'), rand = rng(seed * 7 + 1);
  const race = makeRace(event, 'fun', car, { paint: 0, glow: 0, seed });
  let wobble = 0;
  for (let n = 0; n < 60 * 400 && !race.over; n++) {
    const p = race.player, tr = race.track;
    if (n % 30 === 0) wobble = (rand() - 0.5) * 0.5;
    const ti = tr.pts[(p.idx + Math.round((10 + p.speed * 0.3) / tr.ds)) % tr.count];
    const steer = clamp(-wrapAngle(Math.atan2(ti.x - p.x, ti.z - p.z) - p.h) * 2.8 + wobble, -1, 1);
    let top = 99;
    for (let k = 0; k < 30; k++) { const q = tr.pts[(p.idx + k) % tr.count], v = (car.turn * 0.8) / (Math.abs(q.k) + 1e-5); top = Math.min(top, Math.sqrt(v * v + 48 * k * tr.ds)); }
    stepRace(race, { steer, throttle: 1, brake: p.speed > top + 3 ? 0.8 : 0, drift: false, nitro: false }, 1 / 60);
    race.events.length = 0;
  }
  return race;
}

test('a beginner in the first car nearly always wins the opening race on Fun', () => {
  let wins = 0;
  for (let seed = 1; seed <= 20; seed++) { const race = beginner(EVENTS[0], seed); assert.ok(race.over); if (race.result.win) wins++; }
  assert.ok(wins >= 17, `won ${wins} of 20`);
});

test('the results list every driver once, winner first, with gaps that grow', () => {
  const race = drive(EVENTS[0]);
  const t = race.result.table;
  assert.equal(t.length, 6);
  assert.equal(new Set(t.map(r => r.name)).size, 6);
  assert.equal(t[0].gap, 0);
  const gaps = t.filter(r => r.gap !== null).map(r => r.gap);
  assert.deepEqual(gaps, [...gaps].sort((a, b) => a - b));
});

// ---- The regulars ----
import { ROSTER, RANKS, rankOf, FLAMES } from '../src/games/neon-apex/data.js';
import { STYLE_RADIO, RADIO, INES } from '../src/games/neon-apex/story.js';
import { nemesisOf } from '../src/games/neon-apex/screens.js';

test('every regular has a style, a story and something to say', () => {
  for (const d of DRIVERS) {
    const r = ROSTER[d];
    assert.ok(r && r.bio.length > 20 && STYLE_RADIO[r.style], d);
    assert.ok(!/[<>&]/.test(r.bio + r.style), d);
  }
  for (const set of [...Object.values(STYLE_RADIO), ...Object.values(RADIO)]) for (const lines of Object.values(set)) assert.ok(lines.length && lines.every(l => typeof l === 'string'));
  for (const lines of Object.values(INES)) assert.ok(lines.length);
  assert.equal(FLAMES.length, RANKS.length);
});

test('no regular dominates the others', () => {
  const wins = {}, starts = {}, places = {};
  for (const t of TRACKS) for (let seed = 1; seed <= 12; seed++) {
    const car = carStats('kestrel');
    const race = makeRace({ id: 'bal' + seed, type: 'circuit', track: t.id, laps: 1, level: 1, quick: true }, 'fun', car, { paint: 0, glow: 0, seed });
    for (let n = 0; n < 60 * 200 && !race.over; n++) {
      const p = race.player, tr = race.track, ti = tr.pts[(p.idx + 8) % tr.count];
      stepRace(race, { steer: clamp(-wrapAngle(Math.atan2(ti.x - p.x, ti.z - p.z) - p.h) * 2.8, -1, 1), throttle: p.speed < 30 ? 1 : 0, brake: 0, drift: false, nitro: false }, 1 / 60);
      race.events.length = 0;
      if (race.rivals.every(r => r.finished)) break;
    }
    const order = race.rivals.slice().sort((a, b) => (a.time - b.time) || (b.prog - a.prog)).map(r => r.name);
    assert.ok(race.rivals.every(r => r.finished), `${t.id} seed ${seed}: a rival never finished`);
    order.forEach((name, i) => { starts[name] = (starts[name] || 0) + 1; places[name] = (places[name] || 0) + i + 1; });
    wins[order[0]] = (wins[order[0]] || 0) + 1;
  }
  for (const d of DRIVERS) {
    assert.ok(starts[d] > 10, d);
    assert.ok((wins[d] || 0) / starts[d] < 0.5, `${d} won ${wins[d]} of ${starts[d]}`);
    assert.ok(places[d] / starts[d] > 1.8 && places[d] / starts[d] < 4.2, `${d} averages ${places[d] / starts[d]}`);
  }
});

test('a spin-out leaves the car pointing the way it was going', () => {
  const race = makeRace({ id: 'spin', type: 'circuit', track: 'mile', laps: 3, level: 0, quick: true }, 'hard', carStats('kestrel'), { paint: 0, glow: 0, seed: 3 });
  const p = race.player, auto = () => { const tr = race.track, ti = tr.pts[(p.idx + 8) % tr.count]; return { steer: clamp(-wrapAngle(Math.atan2(ti.x - p.x, ti.z - p.z) - p.h) * 2.8, -1, 1), throttle: 1, brake: 0, drift: false, nitro: false }; };
  for (let n = 0; n < 60 * 9; n++) stepRace(race, auto(), 1 / 60);
  race.mines.push({ x: p.x + Math.sin(p.h) * 3, y: p.y, z: p.z + Math.cos(p.h) * 3, owner: race.rivals[0], arm: 0, life: 5 });
  let spun = false;
  for (let n = 0; n < 60 * 3; n++) {
    stepRace(race, auto(), 1 / 60);
    if (p.wreck > 0) spun = true;
    else if (spun) { assert.ok(Math.abs(wrapAngle(p.h - race.track.pts[p.idx].h)) < 0.5, 'came out of the spin facing ' + wrapAngle(p.h - race.track.pts[p.idx].h)); return; }
  }
  assert.fail('the mine never went off');
});

test('head-to-head records, grudges and reputation', () => {
  const save = newSave(), event = { id: 'q', type: 'circuit', track: 'dock', cash: 1000, level: 0, quick: true }, diff = { reward: 1, level: 0 };
  const lost = () => ({ win: false, reason: 'Finished', score: 0, style: 0, bestLap: 40, table: [{ name: 'Pax' }, { name: 'You' }, { name: 'Nilo' }] });
  settle(save, event, lost(), diff); settle(save, event, lost(), diff);
  assert.deepEqual(save.vs, { Pax: [0, 2], Nilo: [2, 0] });
  assert.equal(nemesisOf(save), 'Pax');
  const win = { win: true, reason: 'Finished', score: 0, style: 1000, bestLap: 40, table: [{ name: 'You' }, { name: 'Pax' }] };
  const before = save.cash, pay = settle(save, event, win, diff);
  assert.equal(win.grudge, 'Pax');
  assert.equal(save.cash - before, pay);
  assert.ok(pay >= 1000 + 600 && win.rep > 100 && save.rep >= win.rep);
  assert.equal(nemesisOf(save), null);
  assert.equal(rankOf(0), 0); assert.equal(rankOf(1e9), RANKS.length - 1);
  const junk = cleanSave({ rep: '<b>', flame: 6, vs: { Pax: ['<i>', -4], '<img>': [1, 1], Nilo: 'x' } });
  assert.equal(junk.rep, 0); assert.equal(junk.flame, 0);
  assert.deepEqual(junk.vs, { Pax: [0, 0] });
});

// ---- Police chases ----
// Where a driver who can see would aim: the open part of a roadblock, or the clear lane beside a spike strip.
function dodge(race) {
  const p = race.player, half = race.track.half;
  const ahead = race.blocks.filter(b => b.prog - p.prog > -3 && b.prog - p.prog < 170 && b.wreck <= 0);
  if (ahead.length) {
    const edges = [-half, ...ahead.map(b => b.lat).sort((a, b) => a - b), half];
    let best = 0, at = 0;
    for (let i = 0; i < edges.length - 1; i++) { const w = edges[i + 1] - edges[i]; if (w > best) { best = w; at = (edges[i] + edges[i + 1]) / 2; } }
    return clamp(at, -half + 2.2, half - 2.2);
  }
  const k = race.spikes.find(k => k.prog - p.prog > -3 && k.prog - p.prog < 150);
  return k ? (k.from < -half + 1 ? (k.to + half) / 2 : (k.from - half) / 2) : null;
}
function chase(event, diff, seed, { clumsy = false, blind = false, carId = 'kestrel', each } = {}) {
  const car = carStats(carId), rand = rng(seed * 7 + 1);
  const race = makeRace(event, diff, car, { paint: 0, glow: 0, seed });
  let wobble = 0;
  for (let n = 0; n < 60 * 400 && !race.over; n++) {
    const p = race.player, tr = race.track;
    if (n % 30 === 0) wobble = clumsy ? (rand() - 0.5) * 0.5 : 0;
    const ti = tr.pts[(p.idx + Math.round((10 + p.speed * 0.3) / tr.ds)) % tr.count];
    const aim = blind ? null : dodge(race), lat = aim === null ? (clumsy ? 0 : ti.line) : aim;
    const steer = clamp(-wrapAngle(Math.atan2(ti.x + ti.rx * lat - p.x, ti.z + ti.rz * lat - p.z) - p.h) * 2.8 + wobble, -1, 1);
    let top = 99;
    for (let k = 0; k < 30; k++) { const q = tr.pts[(p.idx + k) % tr.count], v = (car.turn * 0.8) / (Math.abs(q.k) + 1e-5); top = Math.min(top, Math.sqrt(v * v + 48 * k * tr.ds)); }
    stepRace(race, { steer, throttle: 1, brake: p.speed > top + 3 ? 0.8 : 0, drift: false, nitro: !clumsy && Math.abs(ti.k) < 0.0025 && p.nitro > 0.3 }, 1 / 60);
    each?.(race);
    race.events.length = 0;
  }
  return race;
}

test('a chase heats up, and every roadblock and spike strip leaves a way through', () => {
  for (const track of TRACKS) {
    let blocks = 0, strips = 0, top = 1, most = 0;
    const event = { id: 'heat-' + track.id, type: 'pursuit', track: track.id, laps: 4, level: 2 };
    const race = chase(event, 'brutal', 5, { carId: 'vanta', each(race) {
      const half = race.track.half;
      race.integrity = 1;                                  // this run is about what gets built, not about surviving it
      top = Math.max(top, race.heat); most = Math.max(most, race.cars.length);
      for (const e of race.events) {
        if (e.type === 'roadblock') {
          blocks++;
          const edges = [-half, ...race.blocks.map(b => b.lat).sort((a, b) => a - b), half];
          let gap = 0;
          for (let i = 0; i < edges.length - 1; i++) gap = Math.max(gap, edges[i + 1] - edges[i] - (i ? 2.4 : 0) - (i < edges.length - 2 ? 2.4 : 0));
          assert.ok(gap >= 6.5, `${track.id}: a roadblock with only ${gap.toFixed(1)} m open`);
          for (const b of race.blocks) assert.ok(Math.abs(b.lat) < half - 1, `${track.id}: a roadblock car off the road`);
        }
        if (e.type === 'spikes') {
          strips++;
          const k = race.spikes[race.spikes.length - 1];
          assert.ok(2 * half - (k.to - k.from) >= 8, `${track.id}: a spike strip across nearly the whole road`);
        }
      }
    } });
    assert.ok(race.over, track.id + ' chase never ended');
    assert.equal(top, 5, track.id + ' heat');
    assert.ok(blocks >= 2 && strips >= 1, `${track.id}: ${blocks} roadblocks, ${strips} spike strips`);
    assert.ok(most <= 14 + 4 + 2 + 5, `${track.id}: ${most} cars on the road at once`);
    assert.equal(race.blocks.length <= 5, true);
  }
});

test('the first police chase can be escaped on Fun by a beginner, even one who never sees a roadblock', () => {
  const first = EVENTS.find(e => e.type === 'pursuit');
  let seeing = 0, blindWins = 0;
  for (let seed = 1; seed <= 12; seed++) {
    if (chase(first, 'fun', seed, { clumsy: true }).result.win) seeing++;
    if (chase(first, 'fun', seed, { clumsy: true, blind: true }).result.win) blindWins++;
  }
  assert.ok(seeing >= 11, `seeing beginner escaped ${seeing} of 12`);
  assert.ok(blindWins >= 9, `blind beginner escaped ${blindWins} of 12`);
});

test('a careful driver can escape every chase on Hard, and Brutal is possible', () => {
  for (const e of EVENTS.filter(e => e.type === 'pursuit')) {
    let hard = 0, brutal = 0;
    for (let seed = 1; seed <= 10; seed++) {
      if (chase(e, 'hard', seed, { carId: 'mako' }).result.win) hard++;
      if (chase(e, 'brutal', seed, { carId: 'lumen' }).result.win) brutal++;
    }
    assert.ok(hard >= 7, `${e.id} on Hard: ${hard} of 10`);
    assert.ok(brutal >= 2, `${e.id} on Brutal: ${brutal} of 10`);
  }
});

// ---- Speed traps, checkpoint dashes and the last chapter ----
import { CREWS } from '../src/games/neon-apex/data.js';
import progress from '../src/games/neon-apex/progress.js';

test('speed traps: four cameras a lap away from tight bends, and the total is what the cameras saw', () => {
  for (const t of TRACKS) {
    let seen = 0, n = 0;
    const event = { id: 'trap-' + t.id, type: 'trap', track: t.id, laps: 2, level: 0, target: 1000, quick: true };
    const car = carStats('kestrel'), race = makeRace(event, 'fun', car, { paint: 0, glow: 0, seed: 1 });
    assert.equal(race.gates.length, 4, t.id);
    for (const g of race.gates) assert.ok(Math.abs(race.track.pts[Math.floor(g.s / race.track.ds) % race.track.count].k) < 0.012, `${t.id}: a camera in a tight bend`);
    assert.equal(race.rivals.length, 0);
    for (let k = 0; k < 60 * 300 && !race.over; k++) {
      const p = race.player, tr = race.track, ti = tr.pts[(p.idx + Math.round((10 + p.speed * 0.3) / tr.ds)) % tr.count];
      let top = 99;
      for (let j = 0; j < 30; j++) { const q = tr.pts[(p.idx + j) % tr.count], v = (car.turn * 0.8) / (Math.abs(q.k) + 1e-5); top = Math.min(top, Math.sqrt(v * v + 48 * j * tr.ds)); }
      stepRace(race, { steer: clamp(-wrapAngle(Math.atan2(ti.x - p.x, ti.z - p.z) - p.h) * 2.8, -1, 1), throttle: 1, brake: p.speed > top + 3 ? 0.8 : 0, drift: false, nitro: false }, 1 / 60);
      for (const e of race.events) if (e.type === 'camera') { seen += e.kmh; n++; }
      race.events.length = 0;
    }
    assert.ok(race.over && race.result.win, t.id);
    assert.equal(n, 8, t.id);
    assert.equal(race.result.score, seen);
    assert.ok(seen > 1300 && seen < 2100, `${t.id}: the first car totals ${seen}`);
  }
});

test('checkpoint dash: a beginner in a car of the right class gets home on Fun on every course, and a parked car does not', () => {
  const cars = [['kestrel', {}], ['mako', { engine: 1, tyres: 1 }], ['lumen', { engine: 2, tyres: 2 }], ['vanta', { engine: 2, tyres: 2 }]];
  for (const t of TRACKS) for (let level = 0; level < 4; level++) {
    const event = { id: `dash-${t.id}-${level}`, type: 'dash', track: t.id, laps: 2, level, quick: true }, car = carStats(...cars[level]), rand = rng(level + 5);
    const race = makeRace(event, 'fun', car, { paint: 0, glow: 0, seed: 2 });
    assert.equal(race.gates.length, 5);
    let wobble = 0, bonuses = 0;
    for (let n = 0; n < 60 * 300 && !race.over; n++) {
      const p = race.player, tr = race.track;
      if (n % 30 === 0) wobble = (rand() - 0.5) * 0.5;
      const ti = tr.pts[(p.idx + Math.round((10 + p.speed * 0.3) / tr.ds)) % tr.count];
      let top = 199;
      for (let j = 0; j < 30; j++) { const q = tr.pts[(p.idx + j) % tr.count], v = (car.turn * 0.8) / (Math.abs(q.k) + 1e-5); top = Math.min(top, Math.sqrt(v * v + 48 * j * tr.ds)); }
      stepRace(race, { steer: clamp(-wrapAngle(Math.atan2(ti.x - p.x, ti.z - p.z) - p.h) * 2.8 + wobble, -1, 1), throttle: 1, brake: p.speed > top + 3 ? 0.8 : 0, drift: false, nitro: false }, 1 / 60);
      for (const e of race.events) if (e.type === 'gate') bonuses++;
      race.events.length = 0;
    }
    assert.ok(race.over && race.result.win, `${t.id} level ${level}: ${race.result && race.result.reason}`);
    assert.equal(bonuses, 10, t.id);
    assert.ok(race.result.clock > 5 && race.result.clock < 47, `${t.id} level ${level}: ${race.result.clock.toFixed(1)} s left`);
  }
  const race = makeRace({ id: 'dash-idle', type: 'dash', track: 'dock', laps: 2, level: 0, quick: true }, 'fun', carStats('kestrel'), { paint: 0, glow: 0, seed: 2 });
  for (let n = 0; n < 60 * 60 && !race.over; n++) stepRace(race, { steer: 0, throttle: 0, brake: 1, drift: false, nitro: false }, 1 / 60);
  assert.equal(race.result.reason, 'Out of time');
  assert.equal(race.result.win, false);
});

test('the career holds together: crews, event types, the guest field and the star count', () => {
  const types = ['circuit', 'duel', 'drift', 'pursuit', 'knockout', 'trap', 'dash'];
  for (const e of EVENTS) {
    assert.ok(CREWS.some(c => c.id === e.crew), e.id);
    assert.ok(types.includes(e.type), e.id);
    assert.ok(TRACKS.some(t => t.id === e.track), e.id);
  }
  assert.equal(new Set(EVENTS.map(e => e.id)).size, EVENTS.length);
  assert.equal(progress.stars.max, EVENTS.length * 3);
  for (const c of CREWS) assert.ok(CARS.some(x => x.id === c.car) && EVENTS.some(e => e.crew === c.id && e.type === 'duel'), c.id);
  const guests = EVENTS.find(e => e.field);
  const race = makeRace(guests, 'fun', carStats('vanta'), { paint: 0, glow: 0, seed: 1 });
  assert.deepEqual(race.rivals.map(r => r.name), guests.field);
  for (const c of CREWS.slice(0, 3)) { const r = race.rivals.find(r => r.name === c.boss); assert.equal(r.paint, c.color); assert.equal(r.stats.id, c.car); }
});

test('the last chapter can be won on Fun in a strong car', () => {
  for (const e of EVENTS.filter(e => e.crew === 'port' && e.type !== 'pursuit')) {
    let wins = 0;
    for (let seed = 1; seed <= 4; seed++) {
      const car = carStats('vanta', { engine: 3, tyres: 3, nitro: 3 }), race = makeRace(e, 'fun', car, { paint: 0, glow: 0, seed });
      for (let n = 0; n < 60 * 400 && !race.over; n++) {
        const p = race.player, tr = race.track, ti = tr.pts[(p.idx + Math.round((10 + p.speed * 0.3) / tr.ds)) % tr.count];
        let top = 199;
        for (let j = 0; j < 30; j++) { const q = tr.pts[(p.idx + j) % tr.count], v = (car.turn * 0.82) / (Math.abs(q.k) + 1e-5); top = Math.min(top, Math.sqrt(v * v + 48 * j * tr.ds)); }
        const bend = Math.abs(tr.pts[(p.idx + 5) % tr.count].k);
        stepRace(race, { steer: clamp(-wrapAngle(Math.atan2(ti.x + ti.rx * ti.line - p.x, ti.z + ti.rz * ti.line - p.z) - p.h) * 2.8, -1, 1), throttle: p.speed > top ? 0 : 1, brake: p.speed > top + 3 ? 0.8 : 0,
          drift: bend > 0.006 && p.speed > 20, nitro: Math.abs(ti.k) < 0.0025 && p.nitro > 0.3, item: !!p.item && n % 120 === 0 }, 1 / 60);
        race.events.length = 0;
      }
      if (race.over && race.result.win) wins++;
    }
    assert.ok(wins >= 3, `${e.id}: won ${wins} of 4`);
  }
});
