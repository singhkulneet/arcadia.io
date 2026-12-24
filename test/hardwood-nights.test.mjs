// Hardwood Nights' rules and season, run without a browser.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Sim } from '../src/games/hardwood-nights/sim.js'
import { TEAMS, roster, seeded } from '../src/games/hardwood-nights/data.js'
import { newSeason, nextGame, finishGame, schedule, standings } from '../src/games/hardwood-nights/season.js'

const team = i => ({ ...TEAMS[i], roster: roster(TEAMS[i].id) })
function play(sim) {
  for (let i = 0; i < 100000 && sim.phase !== 'over'; i++) {
    sim.step(1 / 60)
    if (sim.phase === 'break') sim.nextQuarter()
    sim.events.length = 0
  }
}

test('a game between two computer teams finishes with sensible numbers', () => {
  const sim = new Sim({ teams: [team(0), team(1)], quarterSec: 120, human: null, random: seeded(4) })
  play(sim)
  assert.equal(sim.phase, 'over')
  assert.notEqual(sim.score[0], sim.score[1])
  for (const t of [0, 1]) {
    assert.ok(sim.score[t] > 12 && sim.score[t] < 90, `score ${sim.score[t]}`)
    assert.equal(sim.all[t].reduce((n, p) => n + p.stats.pts, 0), sim.score[t])
  }
})

test('a game can be put away and picked up again', () => {
  const a = new Sim({ teams: [team(2), team(3)], quarterSec: 60, human: 0, random: seeded(9) })
  for (let i = 0; i < 2400; i++) a.step(1 / 60)
  const snap = JSON.parse(JSON.stringify(a.snapshot()))
  const b = new Sim({ teams: [team(2), team(3)], quarterSec: 60, human: 0, random: seeded(9) })
  b.restore(snap)
  assert.deepEqual(b.score, a.score)
  assert.equal(b.quarter, a.quarter)
  play(b)
  assert.equal(b.phase, 'over')
})

test('a season plays through to a champion', () => {
  assert.equal(schedule(1, 5).length, 7)
  for (const week of schedule(2, 5)) assert.equal(new Set(week.flat()).size, 8)
  for (const [mine, theirs] of [[40, 20], [20, 40]]) {
    const s = newSeason('owls', 1, 11)
    for (let i = 0; i < 20 && nextGame(s); i++) finishGame(s, [mine, theirs])
    assert.ok(s.champion)
    assert.equal(s.champion === 'owls', mine > theirs)
    assert.equal(standings(s).reduce((n, t) => n + t.w, 0), 28)
  }
})

/** A game in open play with the ball in our point guard's hands and everyone well apart. */
function open(seed = 2) {
  const sim = new Sim({ teams: [team(0), team(1)], quarterSec: 120, human: 0, random: seeded(seed) })
  for (let t = 0; t < 2; t++) sim.court[t].forEach((p, i) => Object.assign(p, { x: -8 + i * 3, z: t ? 4 : -4, act: null, y: 0, vx: 0, vz: 0, vy: 0 }))
  sim.phase = 'live'
  sim.give(sim.court[0][0])
  return sim
}
const press = (sim, input, frames = 1) => { for (let i = 0; i < frames; i++) sim.step(1 / 60, { x: 0, z: 0, ...input }) }

test('a tap on Shoot is a pump fake and keeps the ball', () => {
  const sim = open(), p = sim.controlled
  press(sim, { shootPressed: true, shootDown: true })
  press(sim, {})
  assert.equal(p.act, 'fake')
  assert.equal(sim.ball.holder, p)
})

test('holding Pass turns it into a lob', () => {
  const sim = open()
  press(sim, { pass: true, passDown: true })
  press(sim, { passDown: true }, 14)
  assert.equal(sim.ball.kind, 'lob')
})

test('on defence Switch takes the marked player and Block leaves the floor', () => {
  const sim = open()
  sim.give(sim.court[1][0])
  const marked = sim.switchTarget()
  press(sim, { pass: true })
  assert.equal(sim.controlled, marked)
  press(sim, { shootPressed: true, shootDown: true }, 2)
  assert.equal(sim.controlled.act, 'block')
  assert.ok(sim.controlled.y > 0)
})

test('each direction on the stick gives its own dribble move', () => {
  for (const [input, turbo, styles] of [[{ x: -1, z: 0 }, false, ['stepback']], [{ x: 0, z: 0 }, false, ['hesi']], [{ x: 0, z: -1 }, false, ['crossover', 'between', 'behind', 'inout']], [{ x: 1, z: 0 }, true, ['spin']]]) {
    const sim = open(), p = sim.controlled
    Object.assign(p, { x: 0, z: 0 })
    sim.dribbleMove(p, input.x, input.z, turbo)
    assert.ok(styles.includes(p.style), `${p.style} for ${JSON.stringify(input)}`)
  }
})

test('a lob to a dunker cutting to the rim ends in an alley-oop', () => {
  const sim = open(), from = sim.controlled, to = sim.court[0][4]
  Object.assign(from, { x: 5, z: 2 })
  Object.assign(to, { x: 9.5, z: -0.5 })
  for (const q of sim.court[1]) Object.assign(q, { x: -10, z: 6 })
  to.def = { ...to.def, dnk: 90 }
  sim.passTo(from, to)
  press(sim, { passDown: true }, 14)
  const seen = []
  for (let i = 0; i < 180; i++) { sim.step(1 / 60); seen.push(...sim.events.splice(0).map(e => e.type)) }
  assert.ok(seen.includes('alley'), seen.join(' '))
  assert.ok(seen.includes('shot'))
})

test('letting go of the stick on defence stops your player', () => {
  const stick = x => ({ x, z: 0, turbo: false, shootDown: false, shootPressed: false, pass: false, passDown: false, move: false })
  let tried = 0
  for (let seed = 1; seed < 12; seed++) {
    const sim = new Sim({ teams: [team(0), team(1)], quarterSec: 120, human: 0, random: seeded(seed) })
    for (let n = 0; n < 4000 && !(sim.phase === 'live' && sim.ball.holder && sim.ball.holder.team === 1 && sim.clock < 110); n++) sim.step(1 / 60, stick(0))
    for (let i = 0; i < 50; i++) sim.step(1 / 60, stick(1))
    const p = sim.controlled
    for (let i = 0; i < 20; i++) sim.step(1 / 60, stick(0)) // room to brake
    const from = { x: p.x, z: p.z }
    for (let i = 0; i < 90 && sim.phase === 'live' && sim.controlled === p && sim.possession === 1; i++) sim.step(1 / 60, stick(0))
    assert.ok(Math.hypot(p.x - from.x, p.z - from.z) < 0.6, `seed ${seed}: drifted ${Math.hypot(p.x - from.x, p.z - from.z).toFixed(1)} m`); tried++
  }
  assert.ok(tried > 8)
})
