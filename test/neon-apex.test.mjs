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

test('a beginner in the first car wins the opening race on Fun', () => {
  for (let seed = 1; seed <= 10; seed++) {
    const race = beginner(EVENTS[0], seed);
    assert.ok(race.over && race.result.win, `seed ${seed}: ${race.result && race.result.place}`);
  }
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
