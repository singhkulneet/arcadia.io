// Iron Circuit's fight rules, run headless: nothing gets stuck, the roster is fair, the new techniques work,
// and somebody mashing buttons can still win on the easiest setting.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Sim, IDLE_PAD, HALF } from '../src/games/iron-circuit/sim.js'
import { AI } from '../src/games/iron-circuit/ai.js'
import { FIGHTERS, ROSTER, NORMALS, fighterById } from '../src/games/iron-circuit/fighters.js'

const seeded = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647

function play(sim, padA, padB, limit = 36000) {
  let n = 0, events = {}, held = [0, 0]
  while (sim.phase !== 'over' && n++ < limit) {
    sim.step(padA(), padB())
    for (const e of sim.events.splice(0)) events[e.type] = (events[e.type] || 0) + 1
    for (const f of sim.f) {
      assert.ok([f.x, f.y, f.hp, f.meter, f.guard].every(Number.isFinite), 'numbers stay numbers')
      assert.ok(Math.abs(f.x) <= HALF, 'nobody leaves the arena')
      held[f.i] = ['thrown', 'splat', 'dizzy'].includes(f.state) && !sim.hitstop && !sim.freeze && sim.phase === 'fight' ? held[f.i] + 1 : 0
      assert.ok(held[f.i] < 130, `${f.def.id} stuck ${f.state}`)
    }
  }
  return { n, events, over: sim.phase === 'over', winner: sim.f[0].wins > sim.f[1].wins ? 0 : sim.f[1].wins > sim.f[0].wins ? 1 : null }
}

test('computer against computer: matches end, the roster is fair, and every technique comes up', () => {
  const rand = seeded(11), wins = {}, played = {}, seen = {}
  for (let r = 0; r < 8; r++) for (const a of ROSTER) for (const b of ROSTER) {
    if (a === b) continue
    const sim = new Sim(a, b), x = new AI(1, 0, rand), y = new AI(1, 0, rand)
    const out = play(sim, () => x.pad(sim, 0), () => y.pad(sim, 1))
    assert.ok(out.over, `${a.id} v ${b.id} ends`)
    for (const k in out.events) seen[k] = (seen[k] || 0) + out.events[k]
    played[a.id] = (played[a.id] || 0) + 1; played[b.id] = (played[b.id] || 0) + 1
    if (out.winner !== null) { const w = out.winner ? b : a; wins[w.id] = (wins[w.id] || 0) + 1 }
  }
  for (const f of ROSTER) { const rate = wins[f.id] / played[f.id]; assert.ok(rate > 0.3 && rate < 0.68, `${f.id} wins ${(rate * 100).toFixed(0)}%`) }
  for (const k of ['parry', 'splat', 'ex', 'super', 'throw']) assert.ok(seen[k] > 0, `${k} happens`)
})

test('the boss fights to the end against everyone', () => {
  const rand = seeded(5)
  let bossWins = 0
  for (let r = 0; r < 6; r++) for (const a of ROSTER) {
    const sim = new Sim(a, fighterById('voss')), x = new AI(1, 0, rand), y = new AI(1, 0, rand)
    const out = play(sim, () => x.pad(sim, 0), () => y.pad(sim, 1))
    assert.ok(out.over)
    if (out.winner === 1) bossWins++
  }
  assert.ok(bossWins > 9 && bossWins < 32, `boss wins ${bossWins} of 36`)
})

function ready(a = 'juno', b = 'brann', opts) {
  const sim = new Sim(fighterById(a), fighterById(b), opts)
  while (sim.phase !== 'fight') sim.step(IDLE_PAD, IDLE_PAD)
  sim.f[0].x = -0.4; sim.f[1].x = 0.4
  return sim
}
const run = (sim, n, a = IDLE_PAD, b = IDLE_PAD) => { for (let i = 0; i < n; i++) sim.step(a, b) }

test('a guard tapped just before the hit parries it, and a held one does not', () => {
  const late = ready()
  late.step({ ...IDLE_PAD, punch: true }, IDLE_PAD)
  run(late, NORMALS.punch1.st - 3)
  run(late, 6, IDLE_PAD, { ...IDLE_PAD, block: true })
  assert.equal(late.f[1].parries, 1)
  assert.equal(late.f[1].hp, late.f[1].maxHp)
  assert.equal(late.f[0].state, 'hit', 'the attacker is left open')
  const held = ready()
  run(held, 20, IDLE_PAD, { ...IDLE_PAD, block: true })
  held.step({ ...IDLE_PAD, punch: true }, { ...IDLE_PAD, block: true })
  run(held, 10, IDLE_PAD, { ...IDLE_PAD, block: true })
  assert.equal(held.f[1].parries, 0)
  assert.equal(held.f[1].state, 'blockstun')
})

test('blocking forever breaks the guard, which then comes back', () => {
  const sim = ready(), guard = { ...IDLE_PAD, block: true }
  run(sim, 12, IDLE_PAD, guard)
  let broke = false
  for (let i = 0; i < 1500 && !broke; i++) {
    if (sim.f[0].neutral) { sim.f[0].x = sim.f[1].x - 0.8 }
    sim.step(i % 30 < 2 ? { ...IDLE_PAD, kick: true } : IDLE_PAD, guard)
    broke = sim.f[1].state === 'dizzy'
  }
  assert.ok(broke)
  run(sim, 140)
  assert.equal(sim.f[1].guard, 100)
})

test('half a bar buys a powered-up special; a heavy hit at the wall pins', () => {
  const sim = ready('juno', 'brann')
  sim.f[0].meter = 60; sim.f[0].x = -3; sim.f[1].x = 3
  run(sim, 2, { ...IDLE_PAD, super: true })
  assert.equal(sim.f[0].move.name, 'EX Spark Jab')
  assert.equal(Math.round(sim.f[0].meter), 10)
  const wall = ready()
  wall.f[1].x = HALF - 0.4; wall.f[0].x = HALF - 1.4
  run(wall, 2, { ...IDLE_PAD, kick: true }); run(wall, 14)
  assert.equal(wall.f[1].state, 'splat')
  run(wall, 120)
  assert.equal(wall.f[1].state, 'idle')
})

test('survival starts on the health it was given', () => {
  const sim = ready('juno', 'brann', { optsA: { startHp: 0.4 }, rounds: 1 })
  assert.equal(sim.f[0].hp, Math.round(sim.f[0].maxHp * 0.4))
  assert.equal(sim.need, 1)
})

test('easy start: walking forward and mashing beats the easiest computer', () => {
  const rand = seeded(3)
  let won = 0
  for (let i = 0; i < 24; i++) {
    const a = ROSTER[i % 6], b = ROSTER[(i + 1 + (i % 4)) % 6]
    const sim = new Sim(a, b, { optsA: { dealt: 1.2, taken: 0.6, easyGuard: true, buffer: 15 }, optsB: { hpScale: 0.88, buffer: 10 }, time: 90 })
    const cpu = new AI(0, 0, rand)
    let t = 0
    const clumsy = () => { t++; const me = sim.f[0], foe = sim.f[1]; return { ...IDLE_PAD, x: Math.abs(foe.x - me.x) > 1 ? Math.sign(foe.x - me.x) : 0, punch: t % 14 < 4, special: t % 90 < 4, super: t % 200 < 4 } }
    if (play(sim, clumsy, () => cpu.pad(sim, 1)).winner === 0) won++
  }
  assert.ok(won >= 18, `won ${won} of 24`)
})
