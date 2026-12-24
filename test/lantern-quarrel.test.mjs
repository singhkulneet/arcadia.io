// Lantern Quarrel's rules and computer archers, run without a browser.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Sim, noCommand } from '../src/games/lantern-quarrel/sim.js'
import { Bot, buildNav } from '../src/games/lantern-quarrel/ai.js'
import { ARENAS, COLS, ROWS } from '../src/games/lantern-quarrel/data.js'
import { STAGES, starsFor, unlocked, nextStage } from '../src/games/lantern-quarrel/story.js'

const seats = n => Array.from({ length: n }, (_, i) => ({ archer: i, team: i }))
const seeded = (s = 1) => () => (s = (s * 16807) % 2147483647) / 2147483647
function run(sim, commands, frames) { for (let i = 0; i < frames; i++) sim.step(typeof commands === 'function' ? commands(i) : commands) }

test('every arena is the right size with room to spawn', () => {
  for (const a of ARENAS) {
    assert.equal(a.map.length, ROWS, a.id)
    for (const row of a.map) assert.equal(row.length, COLS, a.id)
    assert.ok(new Sim({ arena: a, seats: seats(4) }).spawns.length >= 4, a.id)
  }
})

test('shooting uses an arrow, dashing into one catches it, and a ward takes one hit', () => {
  const sim = new Sim({ arena: ARENAS[0], seats: seats(2), charms: false, random: seeded() })
  run(sim, [], 90)
  const [a, b] = sim.players
  run(sim, [{ ...noCommand(), loose: true }], 20)
  run(sim, [{ ...noCommand(), looseReleased: true }], 1)
  assert.equal(a.arrows.length, 2)
  const arrow = sim.arrows[0]
  Object.assign(arrow, { x: b.x - 30, y: b.y, vx: 900, vy: 0, age: 1, state: 'fly' })
  sim.step([noCommand(), { ...noCommand(), x: -1, dashPressed: true }])
  run(sim, [], 4)
  assert.ok(b.alive)
  assert.equal(b.arrows.length, 4)
  b.safe = 0; b.ward = true
  sim.hurt(b, a.seat, 'arrow')
  assert.ok(b.alive && !b.ward)
  b.safe = 0
  sim.hurt(b, a.seat, 'arrow')
  assert.ok(!b.alive)
  run(sim, [], 120)
  assert.equal(sim.ended, true)
  assert.deepEqual(sim.scores, [1, 0])
})

test('computer archers finish rounds and get through the first waves in every arena', () => {
  for (const arena of ARENAS) {
    const sim = new Sim({ arena, level: 1, seats: seats(4).map(s => ({ ...s, bot: true })), random: seeded(5) })
    const nav = buildNav(sim.solid), bots = sim.players.map(p => new Bot(p.seat, 1, seeded(p.seat + 9)))
    let rounds = 0
    for (let i = 0; i < 60 * 240 && rounds < 3; i++) {
      sim.step(bots.map(b => b.think(sim, nav, 1 / 60)))
      sim.events.length = 0
      if (sim.ended) { rounds++; sim.newRound() }
    }
    assert.equal(rounds, 3, arena.id)
    const watch = new Sim({ arena, mode: 'vigil', seats: [{ archer: 0, team: 0, bot: true }, { archer: 1, team: 0, bot: true }], random: seeded(3) })
    const helpers = watch.players.map(p => new Bot(p.seat, 2, seeded(p.seat + 2)))
    for (let i = 0; i < 60 * 240 && !watch.ended && watch.wave < 3; i++) { watch.step(helpers.map(b => b.think(watch, nav, 1 / 60))); watch.events.length = 0 }
    assert.ok(watch.wave >= 2, `${arena.id} reached wave ${watch.wave}`)
  }
})

test('a quick tap of jump clears a four-row ledge', () => {
  const sim = new Sim({ arena: ARENAS[0], seats: seats(1), charms: false, random: seeded() })
  run(sim, [], 90)
  const p = sim.players[0], floor = p.y
  let top = floor
  run(sim, i => [{ ...noCommand(), jumpPressed: i === 0, jump: i === 0 }], 1)
  for (let i = 0; i < 40; i++) { sim.step([noCommand()]); top = Math.min(top, p.y) }
  assert.ok(floor - top > 4 * 40, `rose ${floor - top}`)
})

const trial = (stage, level, seed) => new Sim({ arena: ARENAS.find(a => a.id === stage.arena), mode: 'vigil', level, ward: level === 0, quest: stage, seats: [{ archer: 0, team: 0 }], random: seeded(seed) })

test('the story unlocks in order and scores up to three stars', () => {
  assert.equal(STAGES.length, 12)
  assert.ok(unlocked({}, 0) && !unlocked({}, 1) && unlocked({ 'first-light': 1 }, 1))
  assert.equal(nextStage({ 'first-light': 3 }), 1)
  assert.equal(starsFor(STAGES[0], { falls: 0, time: 10 }), 3)
  assert.equal(starsFor(STAGES[0], { falls: 2, time: 999 }), 1)
})

test('a gentle first try gets through the story monsters, and both bosses can be beaten', () => {
  for (const stage of STAGES.filter(s => s.type !== 'duel')) {
    let won = false
    for (let k = 0; k < 6 && !won; k++) {
      const sim = trial(stage, 0, k * 77 + 3), bot = new Bot(0, 1, seeded(k + 5)), nav = buildNav(sim.solid)
      for (let i = 0; i < 60 * 400 && !sim.ended; i++) {
        sim.step([bot.think(sim, nav, 1 / 60)])
        won ||= sim.events.some(e => e.type === 'victory')
        sim.events.length = 0
      }
    }
    assert.ok(won, stage.id)
  }
})
