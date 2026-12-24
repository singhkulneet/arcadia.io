// Crown Yards: whole games and a whole season played by the computer, with no screen.
import test from 'node:test'
import assert from 'node:assert/strict'
import { TEAMS, PLAYS, DEFENSES, teamOf } from '../src/games/crown-yards/data.js'
import { Play } from '../src/games/crown-yards/sim.js'
import * as R from '../src/games/crown-yards/rules.js'

let seed = 3
const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const run = p => { p.snap(); for (let i = 0; i < 60 * 40 && !p.done; i++) p.step(1 / 60, null); assert.ok(p.done, 'every play ends'); return p.done }

function playGame(m, level) {
  let turns = 0
  while (!m.over) {
    assert.ok(++turns < 600, 'the game ends')
    if (m.clock <= 0 && m.phase !== 'try' && R.endQuarter(m)) continue
    const team = i => teamOf(m.teams[i])
    if (m.phase === 'kickoff') {
      const to = R.kickLanding('kickoff', 35, 0, rng()), receiving = 1 - m.kicker
      if (to.touchback) { R.takeOver(m, null); continue }
      m.poss = receiving
      const p = new Play({ kind: 'return', los: Math.max(1, to.land), from: to.from, hang: to.hang, user: null, level, rng, offTeam: team(receiving), defTeam: team(1 - receiving) })
      const r = run(p)
      R.applyReturn(m, r, p.time)
      continue
    }
    if (m.phase === 'try') { R.applyFieldGoal(m, rng() < 0.9); continue }
    const call = R.cpuOffense(m, rng)
    if (call === 'fg') { R.applyFieldGoal(m, R.fieldGoal(m.ball, 0, 0.9, rng).good); continue }
    if (call === 'punt') {
      const to = R.kickLanding('punt', m.ball, 0, 0.6)
      m.kicker = m.poss
      R.takeOver(m, to.touchback ? null : to.land + 6)
      R.runClock(m, 8)
      continue
    }
    const p = new Play({ los: m.ball, toGo: m.toGo, off: call, def: R.cpuDefense(m, level, rng), user: null, level, rng, offTeam: team(m.poss), defTeam: team(1 - m.poss) })
    R.applyPlay(m, run(p), { los: p.los, offPlay: call, playTime: p.time })
    assert.ok(m.ball >= 1 && m.ball <= 99 && m.down >= 1 && m.down <= 4, 'ball and down stay in range')
  }
  return m
}

test('crown yards: computer games finish with sensible scores at every difficulty', () => {
  for (const level of [0, 1, 2]) {
    let points = 0
    for (let i = 0; i < 6; i++) {
      const m = playGame(R.newMatch({ home: TEAMS[i].id, away: TEAMS[i + 1].id, quarter: 120 }, rng), level)
      points += m.score[0] + m.score[1]
    }
    assert.ok(points / 6 > 6 && points / 6 < 80, `level ${level}: ${points / 6} points a game`)
  }
})

test('crown yards: a season runs to one champion', () => {
  const s = R.newSeason('ott', 60)
  for (let i = 0; i < 12 && !s.done; i++) R.finishWeek(s, R.myGame(s) ? 14 : null, 7, rng)
  assert.ok(s.done && s.champion)
  assert.equal(R.standings(s).reduce((n, t) => n + t.w + t.t / 2, 0), 28)
})

test('crown yards: every play and defence can be lined up and run', () => {
  for (const off of PLAYS) for (const def of DEFENSES) for (const flip of [false, true])
    run(new Play({ los: 97, off, def, flip, user: null, rng, offTeam: TEAMS[0], defTeam: TEAMS[1] }))
})
