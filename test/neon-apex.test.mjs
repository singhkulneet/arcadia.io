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
