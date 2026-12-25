// Hardwood Nights' rules and season, run without a browser.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Sim, tuning, rimDist } from '../src/games/hardwood-nights/sim.js'
import { TEAMS, roster, seeded } from '../src/games/hardwood-nights/data.js'
import { newSeason, nextGame, finishGame, schedule, standings, seasonBoosts } from '../src/games/hardwood-nights/season.js'
import { pending, resolve, briefing, goalsFor, checkGoals, headlines, awards, cast } from '../src/games/hardwood-nights/story.js'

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

// ---- physics, reach and balance

const HOLD = { x: 0, z: 0, turbo: false, shootDown: false, shootPressed: false, pass: false, passDown: false, move: false }

/** Our point guard alone at a spot, taking a jump shot let go `at` of the way up the bar. Returns what happened. */
function shootFrom(x, z, at, seed) {
  // Small seeds start this generator off with small numbers, so spread them out.
  const sim = open(seed * 104729 + 7), p = sim.controlled
  for (const q of sim.court[1]) Object.assign(q, { x: -12, z: 6 })
  for (const q of sim.court[0]) if (q !== p) Object.assign(q, { x: -11, z: -6 })
  Object.assign(p, { x, z })
  const seen = []
  let frames = 0
  sim.step(1 / 60, { ...HOLD, shootPressed: true, shootDown: true })
  while (p.act === 'shoot' && !p.released && frames++ < 90) sim.step(1 / 60, { ...HOLD, shootDown: p.t < at * 0.75 })
  let top = 0, speed = 0
  for (let i = 0; i < 240 && !seen.some(e => ['score', 'grab', 'oob'].includes(e.type)); i++) {
    sim.step(1 / 60, HOLD)
    const b = sim.ball
    assert.ok(Number.isFinite(b.x + b.y + b.z), 'the ball is somewhere')
    assert.ok(b.y > 0.05, `the ball stays above the floor (${b.y.toFixed(2)})`)
    if (b.state === 'loose') { top = Math.max(top, b.y); speed = Math.max(speed, Math.hypot(b.vx, b.vz)) }
    seen.push(...sim.events.splice(0))
  }
  return { sim, p, seen, types: seen.map(e => e.type), top, speed }
}

test('a perfect release goes in far more often than a poor one, and a wild one hits nothing', () => {
  let green = 0, poor = 0, air = 0, wild = 0
  for (let seed = 1; seed <= 60; seed++) {
    if (shootFrom(6, 0, 0.72, seed).types.includes('score')) green++
    if (shootFrom(6, 0, 0.5, seed).types.includes('score')) poor++
    const w = shootFrom(6, 0, 0.33, seed)
    if (w.types.includes('score')) wild++
    if (w.types.includes('airball')) air++
  }
  assert.ok(green > 40, `perfect releases made ${green} of 60`)
  assert.ok(poor < green - 15, `poor releases made ${poor} of 60`)
  assert.equal(wild, 0, 'a release that early never scores')
  assert.equal(air, 60, 'and is called an airball')
})

test('a miss comes off the rim no faster than a real one, and never through the floor or stuck', () => {
  let misses = 0
  for (let seed = 1; seed <= 80; seed++) {
    const r = shootFrom(5 + (seed % 3), (seed % 5) - 2, 0.5, seed)
    if (r.types.includes('score')) continue
    misses++
    assert.ok(r.types.includes('grab') || r.types.includes('oob'), `seed ${seed}: the rebound is won or goes out (${r.types.join(' ')})`)
    assert.ok(r.top < 5.6, `seed ${seed}: bounced to ${r.top.toFixed(1)} m`)
    assert.ok(r.speed < 6, `seed ${seed}: came off at ${r.speed.toFixed(1)} m/s`)
  }
  assert.ok(misses > 20)
})

test('every basket goes through the hoop, off the glass or off the iron on the way', () => {
  const sim = new Sim({ teams: [team(4), team(6)], quarterSec: 180, human: null, random: seeded(21) })
  let scores = 0, glass = 0, rattle = 0
  for (let i = 0; i < 200000 && sim.phase !== 'over'; i++) {
    sim.step(1 / 60)
    if (sim.phase === 'break') sim.nextQuarter()
    for (const e of sim.events.splice(0)) {
      if (e.type === 'glass') glass++
      if (e.type !== 'score') continue
      scores++
      if (e.rattle) rattle++
      const b = sim.ball, d = Math.hypot(Math.abs(b.x) - 12.42, b.z)
      assert.ok(d < 0.05, `scored ${d.toFixed(2)} m from the middle of the rim`)
    }
  }
  assert.ok(scores > 30 && glass > 0 && rattle > 0, `${scores} baskets, ${glass} off the glass, ${rattle} off the iron`)
})

test('three in a row makes a shooter hot, and a miss cools them', () => {
  const made = shootFrom(4.5, 0, 0.72, 3)
  assert.ok(made.types.includes('score'))
  assert.equal(made.p.streak, 1)
  const sim = open(5), p = sim.controlled
  const cold = sim.greenFor(p)
  p.streak = 3
  assert.ok(sim.greenFor(p) > cold * 1.2, 'the green window is wider when hot')
  let missed = null
  for (let seed = 1; seed < 40 && !missed; seed++) { const r = shootFrom(7.5, 0, 0.45, seed); r.p.streak = 3; if (r.types.includes('miss')) missed = r }
  // The streak is counted when the shot lands, so replay one that missed with a hot hand.
  const again = open(7), q = again.controlled
  q.streak = 3
  for (const d of again.court[1]) Object.assign(d, { x: -12, z: 6 })
  Object.assign(q, { x: 5, z: 0 })
  again.launch(q, 0, { perfect: false, contest: 0, foulRisk: 0 })
  for (let i = 0; i < 120; i++) again.step(1 / 60, HOLD)
  assert.equal(q.streak, 0)
})

test('a set screen holds up the defender, then the screener rolls to the rim', () => {
  let set = 0, freed = 0
  for (let seed = 1; seed <= 12; seed++) {
    const sim = new Sim({ teams: [team(0), team(1)], quarterSec: 120, human: null, random: seeded(seed) })
    let before = null
    for (let i = 0; i < 6000; i++) {
      sim.step(1 / 60)
      sim.events.length = 0
      const k = sim.pick
      for (const p of sim.onCourt()) assert.ok(!p.screen || (k && k.s === p), 'nobody is left standing as a screen once the play is over')
      if (k && k.stage === 'set' && !before) { before = k; set++ }
      if (before && !sim.pick) {
        if (before.s.ai.cut > 0) freed++
        break
      }
    }
  }
  assert.ok(set >= 8, `${set} of 12 games saw a screen set`)
  assert.ok(freed >= 4, `the screener rolled in ${freed}`)
})

test('nobody gets stuck: every player keeps moving through whole games and stays on the floor', () => {
  for (const seed of [3, 8]) {
    const sim = new Sim({ teams: [team(seed % 8), team((seed + 3) % 8)], quarterSec: 120, human: null, random: seeded(seed) })
    const far = new Map(), cells = new Set()
    let quiet = 0
    for (let i = 0; i < 200000 && sim.phase !== 'over'; i++) {
      sim.step(1 / 60)
      if (sim.phase === 'break') sim.nextQuarter()
      const live = sim.phase === 'live'
      // No ball lies loose for long, and nobody holds it past the shot clock.
      quiet = live && sim.ball.state === 'loose' ? quiet + 1 : 0
      assert.ok(quiet < 60 * 8, 'a loose ball is picked up')
      for (const p of sim.onCourt()) {
        assert.ok(Number.isFinite(p.x + p.z + p.y + p.vx + p.vz), 'positions stay real numbers')
        assert.ok(Math.abs(p.x) <= 13.81 && Math.abs(p.z) <= 7.31 && p.y >= 0 && p.y < 2, `players stay on the floor (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)}, ${p.act})`)
        assert.ok(Math.hypot(p.vx, p.vz) < 9.5, `nobody runs at ${Math.hypot(p.vx, p.vz).toFixed(1)} m/s`)
        const f = far.get(p) || { x: p.x, z: p.z, d: 0 }
        f.d += Math.hypot(p.x - f.x, p.z - f.z); f.x = p.x; f.z = p.z
        far.set(p, f)
        cells.add(`${Math.round(p.x / 2)},${Math.round(p.z / 2)}`)
      }
      sim.events.length = 0
    }
    assert.equal(sim.phase, 'over')
    for (const [p, f] of far) if (p.stats.sec > 60) assert.ok(f.d / p.stats.sec > 0.8, `${p.def.last} covered ${f.d.toFixed(0)} m in ${p.stats.sec.toFixed(0)} s`)
    // Every part of the court gets used: 15 by 8 squares of two metres.
    assert.ok(cells.size > 85, `${cells.size} squares of the floor were visited`)
  }
})

test('balance: neither end of the floor is favoured and no team runs away with the league', () => {
  const wins = Array(8).fill(0), played = Array(8).fill(0)
  let home = 0, total = 0, n = 0
  // Every team hosts every other once.
  for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) {
    if (a === b) continue
    const sim = new Sim({ teams: [team(a), team(b)], quarterSec: 120, human: null, random: seeded((a * 8 + b) * 104729 + 977) })
    play(sim)
    const w = sim.score[0] > sim.score[1] ? a : b
    wins[w]++; played[a]++; played[b]++; n++
    if (w === a) home++
    total += sim.score[0] + sim.score[1]
  }
  assert.ok(home / n > 0.36 && home / n < 0.64, `the left-to-right side won ${home} of ${n}`)
  assert.ok(total / n > 55 && total / n < 105, `${(total / n).toFixed(0)} points a game`)
  // Teams are rated differently on purpose, but the best must be beatable and the worst must win sometimes.
  wins.forEach((w, i) => assert.ok(w / played[i] > 0.14 && w / played[i] < 0.86, `${TEAMS[i].name} won ${w} of ${played[i]}`))
})

/** Someone new to the game: runs at the basket, shoots when nobody is near with shaky timing, never defends on purpose. */
function clumsy(a, b, seed, difficulty) {
  const r = seeded(seed * 7 + 1)
  const sim = new Sim({ teams: [team(a), team(b)], quarterSec: 120, human: 0, tune: tuning(difficulty), random: seeded(seed) })
  let until = 0, wait = 0
  const aim = () => { until = 0.72 * 0.75 + (r() - 0.5) * 0.1 }
  for (let i = 0; i < 200000 && sim.phase !== 'over'; i++) {
    const p = sim.controlled, input = { ...HOLD }
    if (sim.phase === 'ft' && sim.ft.p.team === 0) {
      if (sim.ft.stage === 'set') { input.shootPressed = input.shootDown = true; aim() } else if (sim.ft.stage === 'aim') input.shootDown = sim.ft.t < until
    } else if (p && sim.ball.holder === p && sim.phase === 'live') {
      const far = rimDist(p, 0)
      if (p.act === 'shoot' && !p.released) input.shootDown = p.t < until
      else {
        input.x = 1; input.z = -Math.sign(p.z) * Math.min(1, Math.abs(p.z) / 3); input.turbo = far > 9
        wait -= 1 / 60
        const guarded = sim.contest(p)
        if (far < 3.4) { input.shootPressed = input.shootDown = true; until = 9 }
        else if ((far < 7.6 && guarded < 0.35 && r() < 0.05) || sim.shotClock < 3) { input.shootPressed = input.shootDown = true; aim() }
        else if (guarded > 0.6 && wait <= 0 && r() < 0.04) { input.pass = true; wait = 1 }
      }
    }
    sim.step(1 / 60, input)
    if (sim.phase === 'break') sim.nextQuarter()
    sim.events.length = 0
  }
  return sim
}

test('easy start: a clumsy newcomer wins more often than not on Fun, and Brutal is far harder', () => {
  let fun = 0, margin = 0, brutal = 0
  const games = 24
  for (let g = 0; g < games; g++) {
    const s = clumsy(g % 8, (g + 3) % 8, g * 7919 + 31, 0)
    if (s.score[0] > s.score[1]) fun++
    margin += s.score[0] - s.score[1]
    assert.ok(s.score[0] >= 14, `the newcomer scored ${s.score[0]}`)
  }
  for (let g = 0; g < 8; g++) { const s = clumsy(g % 8, (g + 3) % 8, g * 7919 + 31, 1); if (s.score[0] > s.score[1]) brutal++ }
  assert.ok(fun >= games * 0.55, `won ${fun} of ${games} on Fun`)
  assert.ok(margin > 0, `average margin ${(margin / games).toFixed(1)}`)
  assert.ok(brutal <= 2, `won ${brutal} of 8 on Brutal`)
})

// ---- the story of a season

const clean = (text, where) => { assert.ok(typeof text === 'string' && text.length > 3, `${where}: empty`); assert.ok(!/[{}]|undefined|NaN|null/.test(text), `${where}: "${text}"`) }

/** Plays a season out with fixed scores, having every conversation on the way. Returns what was seen. */
function story(teamId, mine, theirs, { rounds = 1, year = 1, before = null, pick = 0 } = {}) {
  const s = newSeason(teamId, rounds, 23)
  Object.assign(s, { year, before })
  const seen = []
  const talk = () => {
    for (let i = 0; i < 12; i++) {
      const sc = pending(s)
      if (!sc) return
      assert.ok(!seen.includes(sc.id), `${sc.id} came up twice`)
      seen.push(sc.id)
      clean(sc.title, sc.id)
      assert.ok(sc.lines.length >= 2, `${sc.id} has something to say`)
      for (const l of sc.lines) { clean(l.who, sc.id); clean(l.text, sc.id) }
      for (const c of sc.choices) { clean(c.label, sc.id); clean(c.note, sc.id); clean(c.reply.text, sc.id) }
      resolve(s, sc, sc.choices[pick % (sc.choices.length || 1)] || null)
    }
    assert.fail('the conversations never end')
  }
  talk()
  for (let i = 0; i < 30 && nextGame(s); i++) {
    const b = briefing(s, 2)
    for (const t of [b.label, b.where, b.stake, b.scout, b.star.name, b.by]) clean(t, 'briefing')
    assert.equal(b.goals.length, 3)
    assert.equal(new Set(b.goals.map(g => g.key)).size, 3, 'three different goals')
    for (const g of b.goals) clean(g.text, 'goal')
    assert.deepEqual(goalsFor(s, 2), b.goals, 'the same game always asks for the same things')
    finishGame(s, [mine, theirs], [{ id: `${teamId}-0`, pts: 12, reb: 3, ast: 4, stl: 1, blk: 0 }])
    for (const h of headlines(s, s.results, [{ id: `${teamId}-0`, pts: 12 }])) clean(h, 'headline')
    talk()
  }
  return { s, seen }
}

test('a winning season tells its story from day one to the title, with the coach\'s decisions taking effect', () => {
  const { s, seen } = story('owls', 40, 20)
  assert.equal(s.champion, 'owls')
  for (const id of ['y1:open', 'y1:first', 'rookie', 'y1:streak', 'y1:mid', 'y1:clinch', 'y1:final', 'y1:end']) assert.ok(seen.includes(id), `${id} was told (${seen.join(' ')})`)
  assert.ok(seen.some(id => id.startsWith('y1:rival')), 'the rival came up')
  assert.equal(seen[0], 'y1:open')
  assert.equal(seen.at(-1), 'y1:end')
  // The first choice of each decision trains a player.
  const c = cast(s)
  assert.ok(s.boosts[c.rook.id].thr >= 3 && s.boosts[c.cap.id].spd >= 3)
  const a = awards(s)
  assert.equal(a.finish, 'champion')
  assert.equal(a.five.length, 5)
  clean(a.mvp.name, 'mvp'); clean(a.teamMvp.line, 'team mvp')
  // Beating the rival is worth a point on top of the three for a win.
  assert.equal(s.points, 9 * 3 + 1)
})

test('a losing season has its own story, and so do the years after', () => {
  const lost = story('beacons', 20, 40, { pick: 2 })
  assert.notEqual(lost.s.champion, 'beacons')
  for (const id of ['y1:open', 'y1:first', 'y1:skid', 'y1:end']) assert.ok(lost.seen.includes(id), `${id} was told (${lost.seen.join(' ')})`)
  assert.ok(!lost.seen.includes('y1:clinch'))
  assert.equal(awards(lost.s).finish, 'league')
  assert.equal(lost.s.points, 7 + 2, 'a point a loss, and two from telling the rookie to wait')
  for (const before of ['champion', 'final', 'league']) {
    const next = story('mantas', 40, 20, { year: 2, before, rounds: 2 })
    assert.ok(next.seen.includes('y2:open') && !next.seen.includes('rookie'))
  }
})

test('the rest of the league improves each year, and the goals can be judged from a box score', () => {
  const s = newSeason('yetis', 1, 5)
  assert.equal(seasonBoosts(s), s.boosts)
  s.year = 3
  const b = seasonBoosts(s)
  assert.equal(b['forge-0'].def, 2)
  assert.equal(b['yetis-0'], undefined)
  assert.ok(roster('forge', b)[0].def > roster('forge')[0].def)
  const sim = new Sim({ teams: [team(5), team(1)], quarterSec: 60, human: null, random: seeded(77) })
  play(sim)
  const marks = checkGoals(goalsFor(s, 1), sim, s)
  assert.equal(marks.length, 3)
  for (const m of marks) { assert.equal(typeof m.done, 'boolean'); assert.ok(Number.isFinite(m.value)); clean(m.text, 'goal') }
})
