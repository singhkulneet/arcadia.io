// Emberwatch without a browser: the maps make sense, the new rules hold, and a plain builder gets through on Fun.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Watch, pathAt } from '../src/games/emberwatch/sim.js'
import { MAPS, TOWERS, FOES, COLS, ROWS, FOX_LEVELS, makeWave, RULES, kindleCost } from '../src/games/emberwatch/data.js'
import { STORY, CAST } from '../src/games/emberwatch/story.js'

test('every trail runs square to the hearth and nothing sits on it', () => {
  for (const m of MAPS) {
    const w = new Watch({ map: m.id }), end = m.paths[0].at(-1)
    for (const p of m.paths) {
      assert.deepEqual(p.at(-1), end, m.id)
      for (let i = 1; i < p.length; i++) assert.ok(p[i][0] === p[i - 1][0] || p[i][1] === p[i - 1][1], `${m.id} has a diagonal leg`)
    }
    for (const c of [...m.rocks, ...(m.water || [])]) assert.ok(!w.road.has(c.join(',')), `${m.id} ${c} is on the trail`)
    let free = 0
    for (let x = 0; x < COLS; x++) for (let y = 0; y < ROWS; y++) if (w.canBuild(x, y)) free++
    assert.ok(free > 40, m.id)
  }
})

test('the preview matches the wave that comes', () => {
  const w = new Watch({ map: 'falls', wave: 15 })
  const want = Object.fromEntries(w.preview())
  w.callWave()
  const got = {}
  for (const q of w.queue) got[q.type] = (got[q.type] || 0) + 1
  assert.deepEqual(got, want)
  assert.ok(makeWave(16, MAPS[0], RULES[0]).some(q => q.type === 'shell'))
})

test('shells take whole hits first, and Cinder goes where sent, grows and is saved', () => {
  const w = new Watch({ map: 'pine', wave: 16 })
  const e = w.spawn('shell', 0, 3), hp = e.hp
  w.hurt(e, 9999); assert.equal(e.hp, hp); assert.equal(e.shield, 6)
  w.hurt(e, 5, { quiet: true }); assert.equal(e.shield, 6, 'burning does not chip ice')
  w.hurt(e, 1, { crack: 6 }); w.hurt(e, 9999); assert.ok(e.dead)
  w.sendFox(3.5, 1.5)
  for (let i = 0; i < 200; i++) w.step(1 / 60)
  assert.ok(Math.hypot(w.fox.x - 3.5, w.fox.y - 1.5) < 0.01)
  for (let i = 0; i < FOX_LEVELS[1]; i++) w.hurt(w.spawn('mote', 0, 3), 1e6, { by: w.fox })
  assert.equal(w.foxLevel, 2)
  const again = new Watch(w.checkpoint())
  assert.equal(again.foxLevel, 2); assert.equal(again.fox.x, 3.5)
})

test('every chapter has its story, and every foe can turn up somewhere', () => {
  for (const m of MAPS) {
    const st = STORY[m.id]
    assert.ok(st && st.title && st.intro.length >= 2 && st.intro.length <= 4 && st.outro.length >= 2, m.id)
    for (const [who, text] of [...st.intro, ...st.outro, ...Object.values(st.mid)]) assert.ok(CAST[who] && text.length > 5 && text.length < 240, `${m.id}: ${text}`)
  }
  const seen = new Set()
  for (const m of MAPS) for (let n = 1; n <= 30; n++) for (const q of makeWave(n, m, RULES[2])) seen.add(q.type)
  assert.deepEqual([...seen].sort(), Object.keys(FOES).sort())
  const last = MAPS.at(-1)
  for (const r of RULES) { assert.equal(makeWave(r.waves, last, r).filter(q => q.type === 'king').length, 1); assert.ok(!makeWave(r.waves - 5, last, r).some(q => q.type === 'king')) }
})

const run = (w, s) => { for (let i = 0; i < s * 60; i++) w.step(1 / 60) }

test('lantern light lifts towers, is lost when the lantern is sold, and keeps frost off', () => {
  const w = new Watch({ map: 'pine', embers: 5000 })
  const b = w.build('brazier', 5, 2), far = w.build('brazier', 9, 4), cd = b.s.cd, range = b.s.range
  const l = w.build('lantern', 5, 3)
  assert.ok(b.s.cd < cd && b.s.range > range && b.lit && !far.lit && far.s.cd === cd)
  w.upgrade(l); w.upgrade(l); w.upgrade(l, 0)
  assert.ok(b.s.dmg > far.s.dmg, 'the Great Beacon adds damage')
  // a Snuffer walks by: only the tower outside the light freezes
  const e = w.spawn('snuff', 0, 16); e.cast = 5; w.moveFoes(1 / 60)      // right beside the far brazier
  assert.ok(far.chill > 0, 'the tower outside the light froze')
  e.d = 5.4; w.place(e); e.cast = 5; w.moveFoes(1 / 60); assert.equal(b.chill, 0, 'the lit one did not')
  const shots = t => { let n = 0; t.wait = 0; for (let i = 0; i < 300; i++) { const c = t.count; w.aim(1 / 60); n += t.count - c } return n }
  e.d = 16; w.place(e); e.hp = e.max = 1e9; far.chill = 99; const slow = shots(far); far.chill = 0; const quick = shots(far)
  assert.ok(slow > 0 && slow * 2 < quick, `a frozen tower fires far less: ${slow} against ${quick}`)
  far.chill = 3; w.sendFox(far.cx + 0.6, far.cy); w.foes.length = 0; run(w, 3)
  assert.equal(far.chill, 0, 'Cinder thaws the tower beside it')
  w.sell(l); assert.ok(!b.lit && Math.abs(b.s.cd - cd) < 1e-9)
})

test('burrowers cannot be hit under the snow until a bell, a flare or Cinder brings them up', () => {
  const w = new Watch({ map: 'pine', embers: 5000, wave: 1 })
  const e = w.spawn('burrow', 0, 4); e.diveT = FOES.burrow.dive[0] + 0.1; w.moveFoes(1 / 60)
  assert.ok(e.under); const hp = e.hp
  w.hurt(e, 50, { pierce: true }); assert.equal(e.hp, hp)
  w.build('brazier', 3, 2); w.aim(1); assert.equal(w.shots.length, 0, 'towers do not aim at what they cannot see')
  w.build('bell', 4, 0); for (const t of w.towers) t.wait = 0; w.aim(1 / 60)
  assert.ok(!e.under && e.hp < hp, 'the bell rings it up')
  e.pulled = 0; e.stun = 0; e.diveT = FOES.burrow.dive[0] + 0.1; w.moveFoes(1 / 60); assert.ok(e.under)
  w.flareWait = 0; w.flare(e.x, e.y); assert.ok(!e.under)
})

test('a ballista bolt flies straight through a line, hits flyers double and stops at its limit', () => {
  const w = new Watch({ map: 'pine', embers: 5000, wave: 1 })
  const t = w.build('ballista', 2, 2)                       // the trail runs along y = 1 from x = -1 to 4
  const row = [1.0, 1.6, 2.2, 2.8, 3.4].map(d => { const e = w.spawn('husk', 0, d); e.f = { ...e.f, speed: 0 }; e.armor = 0; e.hp = e.max = 1000; return e })
  w.towers.length = 0; w.shots.push({ k: 'lance', x: -0.5, y: 1.5, px: -0.5, py: 1.5, vx: 15, vy: 0, left: 8, hits: 3, hit: new Set(), s: t.s, by: t })
  for (let i = 0; i < 60; i++) w.fly(1 / 60)
  assert.deepEqual(row.map(e => e.hp < 1000), [true, true, true, false, false], 'three in a row, in order, then spent')
  assert.equal(w.shots.length, 0)
  const moth = w.spawn('moth', 0, 0); moth.hp = moth.max = 1000; moth.x = 6; moth.y = 4.2
  const husk = w.spawn('husk', 0, 0); husk.armor = 0; husk.hp = husk.max = 1000; husk.x = 7; husk.y = 4
  w.shots.push({ k: 'lance', x: 5, y: 4, px: 5, py: 4, vx: 15, vy: 0, left: 4, hits: 3, hit: new Set(), s: t.s, by: t }); w.fly(1 / 60 * 12)
  assert.equal(1000 - moth.hp, 2 * (1000 - husk.hp))
})

test('blasts shove walkers back but never a boss, a flyer, or anything off the start of the trail', () => {
  const w = new Watch({ map: 'pine', wave: 1 })
  const a = w.spawn('husk', 0, 3), boss = w.spawn('titan', 0, 3), moth = w.spawn('moth', 0, 3), early = w.spawn('mote', 0, 0.1)
  for (const e of [a, boss, moth, early]) w.push(e, 0.5)
  assert.equal(a.d, 2.5); assert.equal(boss.d, 3); assert.equal(moth.d, 3); assert.equal(early.d, 0)
})

test('a final form can be kindled once more, and it is saved', () => {
  const w = new Watch({ map: 'pine', embers: 9000 })
  for (const type of Object.keys(TOWERS)) {
    const t = w.build(type, [1, 3, 5, 7, 9, 11, 13, 15][Object.keys(TOWERS).indexOf(type)], 4)
    assert.ok(t, type); w.upgrade(t); w.upgrade(t); const before = { ...t.s }
    assert.ok(w.upgrade(t, 1)); const four = { ...t.s }, cost = w.nextUpgrade(t).cost
    assert.equal(cost, kindleCost(TOWERS[type].specs[1])); assert.ok(w.upgrade(t)); assert.equal(t.level, 5); assert.equal(w.nextUpgrade(t), null)
    assert.ok(t.s.kindled && (t.s.dmg > four.dmg || t.s.income > four.income || t.s.lift[0] > four.lift[0]), type)
    w.embers = 9000
  }
  const again = new Watch(w.checkpoint())
  assert.deepEqual(again.towers.map(t => [t.level, t.spec, t.s.dmg]), w.towers.map(t => [t.level, t.spec, t.s.dmg]))
})

test('the Hush falters in thirds, and ends the watch if it reaches the hearth', () => {
  const w = new Watch({ map: 'crown', wave: 19 })
  const far = w.newTower('brazier', 0, 5); w.towers.push(far); w.refresh()
  const k = w.spawn('king', 0, 2); w.towers.push(w.newTower('kiln', 2, 1)); w.refresh(); const near = w.towers[1]
  w.hurt(k, k.max * 0.4, { pierce: true })
  assert.equal(k.stage, 1); assert.equal(k.shield, 10); assert.equal(w.foes.length, 7); assert.ok(near.chill > 0 && !far.chill)
  const hp = k.hp; w.hurt(k, 1e9); assert.equal(k.hp, hp, 'the new shell takes the hit')
  w.flareWait = 0; w.flare(k.x, k.y); assert.equal(k.shield, 0, 'a Flare melts the shell')
  const lost = new Watch({ map: 'crown', wave: 19 }, { coals: 3 }), k2 = lost.spawn('king', 0, 0); k2.d = k2.len - 0.001; lost.moveFoes(1 / 60)
  assert.equal(lost.over, 'lost', 'no keepsake saves the fire from the Hush itself')
  const saved = new Watch({ map: 'pine', wave: 1, warmth: 1 }, { coals: 2 }), m = saved.spawn('mote', 0, 0); m.d = m.len - 0.01; saved.moveFoes(1 / 60)
  assert.equal(saved.over, null); assert.equal(saved.warmth, 6); assert.ok(new Watch(saved.checkpoint(), { coals: 2 }).rekindled)
})

function play(map, d, plan = ['brazier', 'brazier', 'bell', 'kiln', 'brazier', 'coil', 'lens', 'kiln'], seed = 0) {
  let rs = seed * 7919 + 1; const rnd = () => (rs = (rs * 1103515245 + 12345) % 2147483648) / 2147483648

  const w = new Watch({ map: map.id, d })
  const reach = (x, y, r) => [...w.road].filter(c => { const [a, b] = c.split(',').map(Number); return Math.hypot(a - x, b - y) <= r }).length
  let next = 0
  const spend = () => {
    for (;;) {
      const up = w.towers.filter(t => w.nextUpgrade(t)).sort((a, b) => a.level - b.level)[0]
      if (next < 30 && (w.towers.length < 3 + w.wave / 2 || !up)) {
        const type = plan[next % plan.length]
        if (w.embers < TOWERS[type].cost) return
        let best = null, score = -1
        // a clumsy builder (seed > 0) picks any patch that can see the trail at all
        for (let x = 0; x < COLS; x++) for (let y = 0; y < ROWS; y++) if (w.canBuild(x, y)) { const sc = seed ? (reach(x, y, 2) > 2 ? rnd() : -1) : type === 'lantern' ? w.towers.filter(t => t.s.cd && Math.hypot(t.x - x, t.y - y) <= 1.8).length : reach(x, y, TOWERS[type].range || 2); if (sc > score) { best = [x, y]; score = sc } }
        w.build(type, ...best); next++
      } else if (!up || !w.upgrade(up, next % 2)) return
    }
  }
  const mid = pathAt(w.paths[0], w.paths[0].length / 2)
  w.sendFox(mid.x, mid.y); spend(); w.callWave()
  for (let t = 0; t < 3600 && !w.over; t++) { for (let i = 0; i < 60; i++) w.step(1 / 60); spend(); w.events.length = 0 }
  return w
}
const NEW = ['brazier', 'ballista', 'bell', 'kiln', 'lantern', 'coil', 'lens', 'ballista', 'hive']
test('a plain builder holds every map on Fun, with or without the new towers', () => {
  for (const m of MAPS) for (const plan of [undefined, NEW]) { const w = play(m, 0, plan); assert.equal(w.over, 'won', `${m.id} lost on wave ${w.wave}`); assert.ok(w.warmth >= w.maxWarmth * 0.5, `${m.id} was too close for Fun`) }
})

test('easy start: a clumsy builder who puts things anywhere near the trail still holds Pine Pass on Fun', () => {
  for (let seed = 1; seed <= 6; seed++) { const w = play(MAPS[0], 0, undefined, seed); assert.equal(w.over, 'won', `seed ${seed} lost on wave ${w.wave}`) }
})

test('balance: Hard and Brutal bite harder than Fun, yet the last chapter can be won on Hard', () => {
  const kept = d => MAPS.reduce((n, m) => { const w = play(m, d); return n + (w.over === 'won' ? w.warmth / w.maxWarmth : 0) }, 0)
  const fun = kept(0), hard = kept(1), brutal = kept(2)
  assert.ok(fun > hard && hard > brutal, `warmth kept: ${fun.toFixed(1)} ${hard.toFixed(1)} ${brutal.toFixed(1)} of ${MAPS.length}`)
  assert.ok(brutal > 1.5, 'Brutal is not hopeless'); assert.ok(brutal < MAPS.length * 0.7, 'Brutal is not a walk')
  assert.equal(play(MAPS.at(-1), 1, NEW).over, 'won')
})
