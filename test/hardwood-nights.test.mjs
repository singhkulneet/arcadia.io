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
