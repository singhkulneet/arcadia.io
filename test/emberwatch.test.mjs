// Emberwatch without a browser: the maps make sense, the new rules hold, and a plain builder gets through on Fun.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Watch, pathAt } from '../src/games/emberwatch/sim.js'
import { MAPS, TOWERS, COLS, ROWS, FOX_LEVELS, makeWave, RULES } from '../src/games/emberwatch/data.js'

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

function play(map, d) {
  const w = new Watch({ map: map.id, d })
  const reach = (x, y, r) => [...w.road].filter(c => { const [a, b] = c.split(',').map(Number); return Math.hypot(a - x, b - y) <= r }).length
  const plan = ['brazier', 'brazier', 'bell', 'kiln', 'brazier', 'coil', 'lens', 'kiln']
  let next = 0
  const spend = () => {
    for (;;) {
      const up = w.towers.filter(t => w.nextUpgrade(t)).sort((a, b) => a.level - b.level)[0]
      if (next < 30 && (w.towers.length < 3 + w.wave / 2 || !up)) {
        const type = plan[next % plan.length]
        if (w.embers < TOWERS[type].cost) return
        let best = null, score = -1
        for (let x = 0; x < COLS; x++) for (let y = 0; y < ROWS; y++) if (w.canBuild(x, y) && reach(x, y, TOWERS[type].range) > score) { best = [x, y]; score = reach(x, y, TOWERS[type].range) }
        w.build(type, ...best); next++
      } else if (!up || !w.upgrade(up, 0)) return
    }
  }
  const mid = pathAt(w.paths[0], w.paths[0].length / 2)
  w.sendFox(mid.x, mid.y); spend(); w.callWave()
  for (let t = 0; t < 3600 && !w.over; t++) { for (let i = 0; i < 60; i++) w.step(1 / 60); spend(); w.events.length = 0 }
  return w
}
test('a plain builder holds every map on Fun', () => {
  for (const m of MAPS) { const w = play(m, 0); assert.equal(w.over, 'won', `${m.id} lost on wave ${w.wave}`) }
})
