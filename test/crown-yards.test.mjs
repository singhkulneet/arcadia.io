// Crown Yards: whole games and a whole season played by the computer, with no screen.
// Reach (every route and every part of the field), physics (bounds, speed, bounces), balance (club against club) and an easy start.
import test from 'node:test'
import assert from 'node:assert/strict'
import { TEAMS, PLAYS, DEFENSES, TARGETS, OFFENSE, HALF_W, teamOf, roster } from '../src/games/crown-yards/data.js'
import { Play } from '../src/games/crown-yards/sim.js'
import * as R from '../src/games/crown-yards/rules.js'
import { callOf } from '../src/games/crown-yards/calls.js'

let seed = 3
const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const run = (p, each) => { p.snap(); for (let i = 0; i < 60 * 40 && !p.done; i++) { p.step(1 / 60, null); if (each) each(p) } assert.ok(p.done, 'every play ends'); return p.done }

/** A clumsy person: taps a receiver at some point without reading the field, pushes the stick roughly forward when running, mashes buttons. */
function clumsy() {
  let mx = 0, my = 0, n = 0
  const at = 0.7 + rng() * 1.6, MODE = process.env.CLUMSY || 'rough'
  return p => {
    if (n++ % 30 === 0) { mx = rng() * 1.6 - 0.8; my = 0.2 + rng() * 0.8 }
    const h = p.ball.holder, running = h && h === p.control && (h.i !== 0 || p.thrown), steer = MODE === 'wild' || MODE === 'rough' && running
    return { mx: steer ? mx : 0, my: steer ? my : 0, sprint: rng() < 0.5, juke: rng() < 0.02, arm: rng() < 0.02, dive: MODE === 'wild' && rng() < 0.004, grab: rng() < 0.05, manual: steer, throwTo: p.time > at && !p.thrown ? Math.floor(rng() * 5) : null, bullet: rng() < 0.3 }
  }
}

/** Plays a game. With `bot`, team 0 is a clumsy person on Fun who takes the coach's pick every down. */
function playGame(m, level, bot = false) {
  let turns = 0
  while (!m.over) {
    assert.ok(++turns < 700, 'the game ends')
    if (m.clock <= 0 && m.phase !== 'try' && R.endQuarter(m)) continue
    const team = i => teamOf(m.teams[i])
    if (m.phase === 'kickoff') {
      const to = R.kickLanding('kickoff', 35, 0, rng()), receiving = 1 - m.kicker
      if (to.touchback) { R.takeOver(m, null); continue }
      m.poss = receiving
      const p = new Play({ kind: 'return', los: Math.max(1, to.land), from: to.from, hang: to.hang, user: bot ? (receiving ? 'def' : 'off') : null, level, rng, offTeam: team(receiving), defTeam: team(1 - receiving) })
      const hands = bot && clumsy()
      p.snap(); for (let i = 0; i < 2400 && !p.done; i++) p.step(1 / 60, hands ? hands(p) : null)
      assert.ok(p.done, 'every return ends')
      R.applyReturn(m, p.done, p.time)
      continue
    }
    const mine = bot && m.poss === 0
    if (m.phase === 'try') { R.applyFieldGoal(m, mine ? R.fieldGoal(85, rng() - 0.5, 0.4 + rng() * 0.6, rng).good : rng() < 0.9); continue }
    let call = R.cpuOffense(m, rng)
    if (call === 'fg') { R.applyFieldGoal(m, R.fieldGoal(m.ball, mine ? (rng() - 0.5) * 0.9 : 0, mine ? 0.5 + rng() * 0.5 : 0.9, rng).good); continue }
    if (call === 'punt') {
      const to = R.kickLanding('punt', m.ball, 0, 0.6)
      m.kicker = m.poss
      R.takeOver(m, to.touchback ? null : to.land + 6)
      R.runClock(m, 8)
      continue
    }
    const [so, sd] = R.suggest(m)
    if (mine) call = PLAYS.find(q => q.id === so)
    const def = bot && m.poss === 1 ? DEFENSES.find(d => d.id === sd) : R.cpuDefense(m, level, rng)
    assert.ok(call && def, 'the coach always has a call')
    const p = new Play({ los: m.ball, toGo: m.toGo, off: call, def, user: bot ? (mine ? 'off' : 'def') : null, level, rng, offTeam: team(m.poss), defTeam: team(1 - m.poss) })
    const hands = mine && clumsy()
    p.snap(); for (let i = 0; i < 2400 && !p.done; i++) p.step(1 / 60, hands ? hands(p) : bot ? { mx: 0, my: 0 } : null)
    assert.ok(p.done, 'every play ends')
    R.applyPlay(m, p.done, { los: p.los, offPlay: call, playTime: p.time })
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
      const box = m.box[0].p
      assert.ok(box.att >= box.cmp && box.yds >= -40, 'the box score adds up')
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

test('crown yards: every play and defence can be lined up and run, and every result can be called', () => {
  for (const off of PLAYS) for (const def of DEFENSES) for (const flip of [false, true]) {
    const p = new Play({ los: 97, off, def, flip, user: null, rng, offTeam: TEAMS[0], defTeam: TEAMS[1] })
    const r = run(p)
    const m = R.newMatch({ home: 'her', away: 'fox', quarter: 120 }, rng)
    m.poss = 0; R.firstDown(m, 97)
    const out = R.applyPlay(m, r, { los: 97, offPlay: off, playTime: p.time })
    const line = callOf(r, out, off, roster('her'), roster('fox'), seed)
    assert.ok(line && !/undefined|null|NaN/.test(line + out.text), `${off.id}: "${out.text}" / "${line}"`)
  }
})

test('crown yards reach: every route can be run to its end and every receiver can be thrown to', () => {
  const empty = { id: 'none', man: false, deep: 3 }
  for (const off of PLAYS.filter(p => p.type === 'pass')) for (const flip of [false, true]) {
    const p = new Play({ los: 20, off, def: empty, flip, user: 'off', level: 0, rng, offTeam: TEAMS[0], defTeam: TEAMS[1] })
    p.snap()
    for (let i = 0; i < 60 * 7; i++) p.step(1 / 60, { mx: 0, my: 0 })
    for (const i of TARGETS) {
      const w = p.players[i]
      if (w.job.type !== 'route') continue
      const end = w.job.pts[w.job.pts.length - 1]
      assert.ok(Math.abs(end.x) <= HALF_W && end.y <= 110, `${off.id}: a route ends on the field`)
      const start = flip ? -1 : 1, run = Math.hypot(w.x - OFFENSE[i][1] * start, w.y - (20 + OFFENSE[i][2]))
      assert.ok(w.job.k >= w.job.pts.length || w.foe || Math.hypot(w.x - end.x, w.y - end.y) < 12 || run > w.speed * 7 * 0.6, `${off.id}: receiver ${i} gets along his route (${w.x.toFixed(1)}, ${w.y.toFixed(1)} of ${end.x.toFixed(1)}, ${end.y.toFixed(1)})`)
    }
  }
  // each of the five buttons puts the ball in the air toward its man
  for (let k = 0; k < 5; k++) {
    const p = new Play({ los: 20, off: PLAYS.find(q => q.id === 'cross'), def: DEFENSES[0], user: 'off', level: 0, rng, offTeam: TEAMS[0], defTeam: TEAMS[1] })
    p.snap()
    for (let i = 0; i < 70; i++) p.step(1 / 60, { mx: 0, my: 0 })
    p.step(1 / 60, { mx: 0, my: 0, throwTo: k })
    assert.ok(p.ball.flight && p.ball.flight.to === TARGETS[k], `button ${k} throws`)
    assert.equal(p.control, p.players[TARGETS[k]], 'and the person gets the receiver')
  }
})

test('crown yards reach: a runner can get to every part of the field and is ruled out past the sideline', () => {
  for (const [mx, my, want] of [[0, 1, 'td'], [1, 0.2, 'out'], [-1, 0.2, 'out']]) {
    const p = new Play({ los: 50, off: PLAYS.find(q => q.id === 'dive'), def: DEFENSES[0], user: 'off', level: 0, rng, offTeam: TEAMS[0], defTeam: TEAMS[1] })
    p.snap()
    for (let i = 0; i < 2400 && !p.done; i++) {
      p.step(1 / 60, { mx, my, sprint: true, manual: true })
      if (p.time > 0.6 && p.ball.holder) for (const q of p.players) if (q.team === 1) { q.x = q.px = -20 * mx || 20; q.y = q.py = 5 } // clear the way
    }
    assert.equal(p.done && p.done.type, want)
  }
})

test('crown yards physics: nobody leaves the stadium or outruns their legs, and a loose ball only loses energy', () => {
  let drops = 0
  for (let n = 0; n < 160; n++) {
    const off = PLAYS[n % PLAYS.length], def = DEFENSES[n % DEFENSES.length]
    const p = new Play({ los: 5 + (n * 13) % 90, off, def, flip: n % 2 === 0, user: null, level: n % 3, rng, grip: n % 5 ? 1 : 0.84, offTeam: TEAMS[n % 8], defTeam: TEAMS[(n + 1) % 8] })
    let energy = Infinity
    const check = p => {
      for (const q of p.players) {
        assert.ok(Number.isFinite(q.x) && Number.isFinite(q.y), 'positions stay numbers')
        assert.ok(Math.abs(q.x) <= HALF_W + 4.01 && q.y >= -11.01 && q.y <= 111.01, 'players stay inside the walls')
        assert.ok(Math.hypot(q.vx, q.vy) <= q.speed * 1.08 + 3.2, `${q.role} runs at a human speed (${Math.hypot(q.vx, q.vy).toFixed(1)})`)
      }
      const b = p.ball
      assert.ok(Number.isFinite(b.x + b.y + b.z) && b.z >= 0 && b.z < 40, 'the ball stays in the world')
      if (b.loose) {
        const e = 10.7 * b.z + (b.loose.vx ** 2 + b.loose.vy ** 2 + b.loose.vz ** 2) / 2
        assert.ok(e <= energy + 0.2, `a bounce never adds energy (${e.toFixed(2)} after ${energy.toFixed(2)})`)
        energy = e; drops++
      }
    }
    run(p, check)
    for (let i = 0; i < 240; i++) { p.step(1 / 60, null); check(p) } // and after the whistle
    if (p.ball.loose) assert.ok(Math.hypot(p.ball.loose.vx, p.ball.loose.vy) < 3, 'a dropped ball settles')
  }
  assert.ok(drops > 50, 'some passes hit the ground')
})

test('crown yards physics: a tackle carries the runner the way the weight was moving', () => {
  const forward = [], back = []
  for (let n = 0; n < 400; n++) {
    const p = new Play({ los: 40, off: PLAYS[n % 5], def: DEFENSES[n % DEFENSES.length], user: null, level: 1, rng, offTeam: TEAMS[2], defTeam: TEAMS[5] })
    let hit = null
    run(p, p => { const h = p.ball.holder; if (!hit && h && h.state === 'fall') hit = { y: h.y, vy: h.vy } })
    if (!hit || p.done.type !== 'tackle') continue
    const slide = p.done.y - hit.y
    assert.ok(Math.abs(slide) < 2.5, `a tackle moves the spot a little, not a lot (${slide.toFixed(2)})`)
    ;(hit.vy > 1 ? forward : hit.vy < -1 ? back : []).push(slide)
  }
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length
  assert.ok(forward.length > 30 && mean(forward) > 0.15, 'falling forward gains ground')
  if (back.length > 5) assert.ok(mean(back) < 0, 'being driven back loses it')
})

test('crown yards balance: over a few hundred games no club wins much more than six in ten', () => {
  const wins = Object.fromEntries(TEAMS.map(t => [t.id, 0])), played = { ...wins }
  let games = 0
  for (let round = 0; round < (+process.env.ROUNDS || 10); round++) for (let a = 0; a < TEAMS.length; a++) for (let b = a + 1; b < TEAMS.length; b++) {
    const home = round % 2 ? TEAMS[a].id : TEAMS[b].id, away = round % 2 ? TEAMS[b].id : TEAMS[a].id
    const m = playGame(R.newMatch({ home, away, quarter: 60 }, rng), 1)
    played[home]++; played[away]++; games++
    if (m.score[0] !== m.score[1]) wins[m.score[0] > m.score[1] ? home : away]++
    else { wins[home] += 0.5; wins[away] += 0.5 }
  }
  assert.ok(games >= 160)
  if (process.env.PRINT) console.log(TEAMS.map(t => `${t.id} ${(wins[t.id] / played[t.id] * 100).toFixed(0)}%`).join(', '))
  for (const t of TEAMS) {
    const share = wins[t.id] / played[t.id]
    assert.ok(share < 0.68 && share > 0.3, `${t.name} win ${(share * 100).toFixed(0)}% of ${played[t.id]}`)
  }
})

test('crown yards easy start: a clumsy first-timer on Fun, taking the coach\'s pick every down, holds their own', () => {
  let mine = 0, theirs = 0, wins = 0
  const n = 24
  for (let i = 0; i < n; i++) {
    const m = playGame(R.newMatch({ home: TEAMS[i % 8].id, away: TEAMS[(i + 3) % 8].id, quarter: 120 }, rng), 0, true)
    mine += m.score[0]; theirs += m.score[1]
    if (m.score[0] >= m.score[1]) wins++
  }
  if (process.env.PRINT) console.log(`clumsy: ${(mine / n).toFixed(1)} to ${(theirs / n).toFixed(1)}, ${wins} of ${n}`)
  assert.ok(mine / n >= 7, `the clumsy player scores (${(mine / n).toFixed(1)} a game against ${(theirs / n).toFixed(1)})`)
  assert.ok(wins / n >= 0.3, `and wins or ties often enough (${wins} of ${n})`)
})

test('crown yards: wind moves a kick, the coach has a pick for every down, and kneeling runs the clock', () => {
  const still = R.fieldGoal(70, 0, 1, () => 0.5, 0), blown = R.fieldGoal(70, 0, 1, () => 0.5, 14)
  assert.ok(still.good && Math.abs(still.x) < 0.01 && blown.x > 3.1 && !blown.good)
  for (let down = 1; down <= 4; down++) for (const toGo of [1, 2, 5, 9, 15]) for (const ball of [5, 40, 70, 96]) {
    const [o, d] = R.suggest({ down, toGo: Math.min(toGo, 100 - ball), ball })
    assert.ok(PLAYS.some(p => p.id === o) && DEFENSES.some(q => q.id === d), `${down} and ${toGo} at ${ball}`)
  }
  const m = R.newMatch({ home: 'her', away: 'fox', quarter: 120 }, rng)
  m.q = 4; m.clock = 30; m.poss = 0; m.score = [10, 7]; R.firstDown(m, 50)
  assert.ok(R.canKneel(m))
  R.kneel(m); R.kneel(m)
  assert.ok(m.clock <= 0 && m.down === 3 && m.ball === 48)
})

test('crown yards career: every week has a briefing, results move the owner\'s trust, and the offseason builds the club', async () => {
  const T = await import('../src/games/crown-yards/story.js')
  for (const club of TEAMS) {
    const career = T.newCareer()
    let s = T.ensure(R.newSeason(club.id, 120), career)
    for (let year = 1; year <= 3; year++) {
      const seen = new Set()
      for (let i = 0; i < 12 && !s.done; i++) {
        const b = T.brief(s, career)
        assert.ok(b.headline && b.lines.length >= 2 && b.scout && b.goal.text, 'a full briefing')
        for (const l of b.lines) assert.ok(T.CAST[l.who] && l.text && !/undefined|NaN|null/.test(l.text + b.headline + b.scout + b.goal.text), l.text)
        seen.add(b.headline)
        const g = R.myGame(s), other = g.a === s.team ? g.b : g.a
        const m = R.newMatch({ home: s.team, away: other, quarter: 120, season: true }, rng)
        const win = rng() < 0.6
        m.score = win ? [21, 10] : [7, 17]; m.tds = win ? 3 : 1; m.stats[0] = { pass: 150, rush: 60, to: win ? 0 : 2 }
        m.box[0].p = { att: 12, cmp: 8, yds: 150, td: 2, int: 0 }; m.box[0].c[7] = [5, 90, 1]; m.box[0].r[1] = [9, 60, 1]; m.box[0].d[5] = [6, 1, 0]
        const before = career.trust
        const res = T.afterGame(s, career, m, R.gameBall(m, [roster(s.team), roster(other)]))
        assert.ok(res.headline && !/undefined|NaN/.test(res.headline))
        assert.ok(win ? career.trust >= before : career.trust <= before + 8, 'trust follows results')
        R.finishWeek(s, m.score[0], m.score[1], rng)
      }
      assert.ok(s.done && seen.size >= 5, 'the story changes from week to week')
      const sum = T.closeSeason(s, career)
      assert.ok(sum.awards.length && sum.word && sum.points >= 1 && sum.points <= 3 && !/undefined|NaN/.test(sum.awards.join() + sum.word))
      const had = career.points
      for (const k of ['pass', 'run', 'def']) T.upgrade(career, s.team, k)
      const t = T.fielded(s.team, career, 'run')
      assert.ok(t.run <= 6 && t.pass <= 6 && t.def <= 6 && career.points >= 0 && career.points < had)
      career.year++
      s = T.ensure(R.newSeason(club.id, 120), career)
      assert.equal(s.year, year + 1)
    }
    assert.equal(career.history.length, 3)
  }
  // a season saved before the career existed carries on
  const old = R.newSeason('sta', 60)
  R.finishWeek(old, 14, 7, rng)
  const c = T.newCareer()
  assert.ok(T.brief(T.ensure(old, c), c).headline)
})

test('crown yards replay: the tape keeps the last seconds of a play and can be read at any point', async () => {
  const { makeTape } = await import('../src/games/crown-yards/fx.js')
  const tape = makeTape(6)
  const p = new Play({ los: 30, off: PLAYS.find(q => q.id === 'deep'), def: DEFENSES[0], user: null, level: 1, rng, offTeam: TEAMS[0], defTeam: TEAMS[1] })
  p.snap()
  for (let i = 0; i < 900; i++) { p.step(1 / 60, null); tape.record(p, q => p.ball.holder === q) }
  assert.equal(tape.length, 360, 'only six seconds are kept')
  for (let k = 0; k < tape.length - 1; k += 0.5) {
    const f = tape.at(k)
    assert.ok(f.alpha >= 0 && f.alpha <= 1 && Number.isFinite(f.ball.x + f.ball.y + f.ball.z + f.ball.px))
    for (const q of f.players) assert.ok(Number.isFinite(q.x + q.y + q.px + q.py + q.face) && typeof q.state === 'string' && Math.hypot(q.x - q.px, q.y - q.py) < 1, 'players move smoothly from frame to frame')
  }
})
