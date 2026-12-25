// Lamplight Fives: the match rules, ball physics, balance and seasons run without a browser, then real fingers on the page.
// The page test uses only what a player can see, so it also runs on the published file: ARCADIA_PAGE=games.html node --test test/lamplight-fives.test.mjs
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { chromium, devices } from 'playwright'
import { Sim, tuning, PITCH, BALL_R } from '../src/games/lamplight-fives/sim.js'
import { TEAMS, squad, seeded } from '../src/games/lamplight-fives/data.js'
import { makeBot } from '../src/games/lamplight-fives/bot.js'
import { newSeason, nextGame, finishGame, schedule, standings, newCup, cupNext, cupFinish, WEEKS } from '../src/games/lamplight-fives/season.js'
import progress from '../src/games/lamplight-fives/progress.js'
import { ensure, preview, report, review, chapter, rivalOf, met, OBJECTIVES } from '../src/games/lamplight-fives/story.js'

const { L, W } = PITCH
const team = i => ({ ...TEAMS[i], squad: squad(TEAMS[i].id) })
const DT = 1 / 60
/** Play to the end. each(sim) runs after every step. */
function play(sim, bot, each) {
  for (let i = 0; i < 300000 && sim.phase !== 'over'; i++) {
    sim.step(DT, bot ? bot(sim) : undefined)
    if (each) each(sim)
    if (sim.phase === 'half') sim.nextHalf()
    sim.events.length = 0
  }
  assert.equal(sim.phase, 'over', 'the match ended')
  return sim
}

test('the ball stays in the cage and never gains speed from a bounce', () => {
  const r = seeded(42), sim = new Sim({ teams: [team(0), team(1)], random: r })
  const b = sim.ball
  for (let shot = 0; shot < 400; shot++) {
    sim.phase = 'flight-test' // no players, no goals: only the ball
    Object.assign(b, { owner: null, x: (r() * 2 - 1) * (L - 1), y: BALL_R + r() * 2, z: (r() * 2 - 1) * (W - 1), vx: (r() * 2 - 1) * 30, vy: r() * 14, vz: (r() * 2 - 1) * 30 })
    for (let i = 0; i < 360; i++) {
      const before = Math.hypot(b.vx, b.vy, b.vz)
      b.px = b.x; b.py = b.y; b.pz = b.z
      sim.flight(DT)
      assert.ok(Math.hypot(b.vx, b.vy, b.vz) <= before + 14 * DT + 1e-6, 'no speed out of nowhere')
      assert.ok(b.y >= BALL_R - 1e-6 && b.y <= PITCH.wallH + 1e-6, `height ${b.y}`)
      assert.ok(Math.abs(b.z) <= W + 1e-6, `across ${b.z}`)
      const inGoal = Math.abs(b.z) <= PITCH.goalW && b.y <= PITCH.goalH
      assert.ok(Math.abs(b.x) <= (inGoal ? L + 1.31 : L), `along ${b.x} at z ${b.z}, y ${b.y}`)
    }
    assert.ok(Math.hypot(b.vx, b.vz) < 3, 'it slows down in the end')
  }
})

test('a shot between the posts is a goal, one against the frame or the boards is not', () => {
  const fire = (tz, ty) => {
    const sim = new Sim({ teams: [team(0), team(1)], random: seeded(3) })
    sim.phase = 'live'
    for (const p of sim.players) if (p !== sim.all[0][4]) { p.x = -L + 1; p.z = (p.i - 2) * 2 } // everyone out of the way, both keepers too
    const p = sim.all[0][4]; p.x = 9; p.z = 0; sim.ball.owner = p; sim.carry()
    sim.shoot(p, tz, ty, 0.8, 0)
    const types = []
    for (let i = 0; i < 180 && sim.phase === 'live'; i++) { sim.ball.px = sim.ball.x; sim.ball.py = sim.ball.y; sim.ball.pz = sim.ball.z; sim.flight(DT); types.push(...sim.events.map(e => e.type)); sim.events.length = 0 }
    return { score: sim.score[0], types }
  }
  assert.equal(fire(0, 0.8).score, 1, 'centre of the goal')
  assert.equal(fire(1.7, 1.6).score, 1, 'top corner')
  assert.equal(fire(-1.8, 0.2).score, 1, 'bottom corner')
  const post = fire(PITCH.goalW + 0.05, 0.5); assert.equal(post.score, 0); assert.ok(post.types.includes('post'))
  const wide = fire(4, 0.5); assert.equal(wide.score, 0); assert.ok(wide.types.includes('wide'))
  assert.equal(fire(0, 3.4).score, 0, 'over the bar')
})

test('the hardest shot straight at a keeper never goes through', () => {
  for (let i = 0; i < 150; i++) {
    const r = seeded(i + 1), sim = new Sim({ teams: [team(i % 12), team((i + 5) % 12)], random: r, tune: tuning(1) })
    sim.phase = 'live'
    const p = sim.all[0][4], k = sim.all[1][0]
    for (const o of sim.players) if (o !== p && o !== k) { o.x = -10; o.z = (o.i - 2) * 3 + (o.team ? 1 : -1) }
    p.x = 4 + r() * 10; p.z = (r() - 0.5) * 6; sim.ball.owner = p; sim.carry()
    k.z = (r() - 0.5) * 1.5
    sim.shoot(p, k.z, 0.4 + r() * 1.2, 1, 0)
    for (let n = 0; n < 150 && sim.phase === 'live' && !sim.ball.owner; n++) { sim.step(DT); sim.events.length = 0 }
    assert.equal(sim.score[0], 0, `shot ${i} went through the keeper`)
  }
})

test('computer teams play whole matches that look like football, and no side of the pitch is favoured', () => {
  const wins = [0, 0], goals = []
  for (let i = 0; i < 96; i++) {
    const sim = new Sim({ teams: [team(i % 12), team(i % 12)], halfSec: 90, tune: tuning(1), random: seeded(i * 7 + 11), kick: i % 2 })
    let idle = 0, held = 0, last = -1
    play(sim, null, s => {
      // Restarts and loose balls: nothing is ever left lying, and nobody sits on the ball.
      const b = s.ball
      if (s.phase !== 'live') { idle = 0; held = 0; return }
      idle = !b.owner && Math.hypot(b.vx, b.vz) < 0.3 ? idle + DT : 0
      held = b.owner && b.id === last ? held + DT : 0; last = b.id
      assert.ok(idle < 6, 'the ball lay still for six seconds')
      assert.ok(held < 20, 'one player kept the ball for twenty seconds')
    })
    for (const t of [0, 1]) assert.equal(sim.goals.filter(g => g.team === t).length, sim.score[t])
    goals.push(sim.score[0] + sim.score[1])
    if (sim.score[0] !== sim.score[1]) wins[sim.score[0] > sim.score[1] ? 0 : 1]++
  }
  const mean = goals.reduce((a, b) => a + b) / goals.length, share = wins[0] / (wins[0] + wins[1])
  assert.ok(mean > 1.2 && mean < 8, `goals a match ${mean.toFixed(2)}`)
  assert.ok(Math.max(...goals) < 20, 'no runaway score')
  assert.ok(share > 0.38 && share < 0.62, `identical teams: the side attacking right won ${Math.round(share * 100)}% of decided matches`)
})

test('no club runs away with it and none is hopeless', () => {
  const points = Object.fromEntries(TEAMS.map(t => [t.id, 0])), played = { ...points }
  let seed = 1
  for (let a = 0; a < 12; a++) for (let b = 0; b < 12; b++) {
    if (a === b) continue
    const sim = play(new Sim({ teams: [team(a), team(b)], halfSec: 60, tune: tuning(1), random: seeded(seed++ * 13) }))
    const [x, y] = sim.score
    points[TEAMS[a].id] += x > y ? 1 : x === y ? 0.5 : 0; points[TEAMS[b].id] += y > x ? 1 : x === y ? 0.5 : 0
    played[TEAMS[a].id]++; played[TEAMS[b].id]++
  }
  for (const t of TEAMS) {
    const share = points[t.id] / played[t.id]
    assert.ok(share > 0.15 && share < 0.8, `${t.name} take ${Math.round(share * 100)}% of the points`)
  }
})

test('a clumsy first-time player wins on the base difficulty, against every club', () => {
  let won = 0, drawn = 0
  const N = 36
  for (let i = 0; i < N; i++) {
    const r = seeded(i * 13 + 5)
    const sim = play(new Sim({ teams: [team(i % 12), team((i * 5 + 3) % 12)], halfSec: 120, tune: tuning(0), human: 0, random: r }), makeBot(0, r))
    if (sim.score[0] > sim.score[1]) won++; else if (sim.score[0] === sim.score[1]) drawn++
  }
  assert.ok(won >= N * 0.85, `the clumsy bot won ${won} and drew ${drawn} of ${N}`)
})

test('harder steps are harder, and a sensible player still scores on Hard', () => {
  const run = (t, skill) => {
    let diff = 0, goals = 0
    for (let i = 0; i < 24; i++) {
      const r = seeded(i * 17 + 3)
      const sim = play(new Sim({ teams: [team(i % 12), team((i * 5 + 3) % 12)], halfSec: 120, tune: tuning(t), human: 0, random: r }), makeBot(skill, r))
      diff += sim.score[0] - sim.score[1]; goals += sim.score[0]
    }
    return { diff: diff / 24, goals: goals / 24 }
  }
  const fun = run(0, 1), hard = run(1, 1), brutal = run(2, 1)
  assert.ok(fun.diff > hard.diff + 1 && hard.diff > brutal.diff, `goal difference Fun ${fun.diff.toFixed(1)}, Hard ${hard.diff.toFixed(1)}, Brutal ${brutal.diff.toFixed(1)}`)
  assert.ok(hard.goals > 1, `goals a match on Hard ${hard.goals.toFixed(1)}`)
})

test('a tackle from behind gives a free kick, in the area a penalty, and play restarts', () => {
  let fouls = 0, pens = 0
  for (let i = 0; i < 200 && (!fouls || !pens); i++) {
    const sim = new Sim({ teams: [team(1), team(2)], random: seeded(i + 9) })
    sim.phase = 'live'
    const o = sim.all[1][4], p = sim.all[0][1], inArea = i % 2
    o.x = inArea ? -L + 3 : 0; o.z = 0; o.face = Math.PI; sim.ball.owner = o; sim.carry() // running at team 0's goal
    p.x = o.x + 1.2; p.z = 0
    sim.startTackle(p, -1, 0)
    for (let n = 0; n < 40 && sim.phase === 'live'; n++) sim.move(p, DT)
    const e = sim.events.find(x => x.type === 'foul' || x.type === 'penalty')
    if (!e) continue
    e.type === 'penalty' ? pens++ : fouls++
    assert.equal(sim.phase, 'setpiece'); assert.equal(sim.ball.owner, o)
    if (e.type === 'penalty') assert.ok(Math.abs(Math.abs(sim.ball.x) - (L - PITCH.spot)) < 1, 'on the spot')
    for (let n = 0; n < 120; n++) sim.step(DT)
    assert.equal(sim.phase === 'live' || sim.phase === 'goal', true, 'play went on')
  }
  assert.ok(fouls > 0 && pens > 0)
})

/** A sim in open play with one of team 0's players on the ball at x, z and everyone else out of the way unless placed. */
function setUp(seed, x = 0, z = 0, level = 0) {
  const sim = new Sim({ teams: [team(0), team(1)], random: seeded(seed), human: 0, tune: tuning(level) })
  sim.phase = 'live'
  sim.players.forEach((q, i) => { if (q.role !== 'GK') { q.x = -15 + i; q.z = (i % 2 ? 1 : -1) * 10 } })
  const p = sim.ctl
  p.x = x; p.z = z; p.face = 0; p.vx = p.vz = 0
  sim.ball.owner = p; sim.side = 0; sim.carry()
  return [sim, p]
}
const pad = more => ({ x: 0, z: 0, sprint: false, pass: false, shoot: false, skill: false, ...more })

test('a tap passes along the ground, a held pass is lofted to land in front of the runner', () => {
  for (const held of [false, true]) {
    const [sim, p] = setUp(5), m = sim.all[0][3]
    m.x = 8; m.z = 2
    let top = 0, kicked = -1
    for (let i = 0; i < 90; i++) {
      sim.control(p, pad({ x: 1, pass: held ? i < 30 : i < 3 }), DT); sim.readEdges(pad({ pass: held ? i < 30 : i < 3 }))
      if (!sim.ball.owner) { if (kicked < 0) kicked = i; sim.ball.px = sim.ball.x; sim.ball.pz = sim.ball.z; sim.flight(DT); top = Math.max(top, sim.ball.y) }
    }
    assert.ok(kicked >= 0, 'the ball was played')
    assert.equal(sim.ball.passTo, m)
    if (held) { assert.ok(top > 1.5, `lofted, peak ${top}`); assert.ok(kicked >= 11, 'only after holding') }
    else { assert.ok(top < 0.3, 'along the ground'); assert.ok(kicked <= 4, 'as the button comes up') }
  }
})

test('a skill move gets past a slide tackle that would otherwise win the ball', () => {
  let kept = 0, lost = 0
  for (let i = 0; i < 60; i++) for (const skill of [true, false]) {
    const [sim, p] = setUp(300 + i, 0, 0, 1), o = sim.all[1][2]
    o.x = 1.3; o.z = 0; o.def = { ...o.def, tackle: 95 }
    if (skill) { sim.control(p, pad({ z: 1, skill: true }), DT); assert.ok(p.dodge > 0); assert.equal(p.act, 'skill') }
    sim.startTackle(o, -1, 0)
    for (let n = 0; n < 30; n++) { sim.move(o, DT); if (sim.ball.owner === p) sim.carry() }
    if (skill) kept += sim.ball.owner === p ? 1 : 0
    else lost += sim.ball.owner !== p || sim.phase !== 'live' ? 1 : 0
  }
  assert.ok(kept >= 45, `kept it ${kept} times of 60 with the move`)
  assert.ok(lost >= 25, `lost it ${lost} times of 60 without`)
})

test('a soft shot curls and still arrives between the posts, and a hard one flies straight', () => {
  let inGoal = 0
  for (let i = 0; i < 40; i++) {
    const [sim, p] = setUp(700 + i, L - 9, -3)
    sim.all[1][0].x = -50 // no keeper: only the flight matters
    sim.humanShoot(p, 0.3, 0)
    const b = sim.ball, heading = Math.atan2(b.vz, b.vx)
    assert.ok(Math.abs(b.spin) > 0.2, 'it has spin')
    for (let n = 0; n < 150 && sim.phase === 'live'; n++) { b.px = b.x; b.py = b.y; b.pz = b.z; sim.flight(DT) }
    assert.ok(Math.abs(Math.atan2(b.vz, b.vx) - heading) > 0.03 || sim.phase === 'goal', 'the path bent')
    if (sim.phase === 'goal') inGoal++
    const [s2, p2] = setUp(700 + i, L - 9, -3)
    s2.humanShoot(p2, 0.9, 0)
    assert.equal(s2.ball.spin, 0)
  }
  assert.ok(inGoal >= 30, `${inGoal} of 40 curled shots went in an empty goal`)
})

test('a dropping ball can be volleyed or headed first time, and calling a press sends a team mate in', () => {
  for (const height of [0.7, 1.7]) {
    const [sim, p] = setUp(11, L - 7, 0), b = sim.ball
    Object.assign(b, { owner: null, x: p.x + 0.3, y: height, z: 0.2, vx: 0, vy: -1, vz: 0, last: sim.all[0][2] })
    p.charge = 0.5
    sim.control(p, pad({ shoot: true }), DT)
    const e = sim.events.find(x => x.type === 'first')
    assert.ok(e, 'struck first time'); assert.equal(e.head, height > 1.2)
    assert.equal(b.shot.first, height > 1.2 ? 'header' : 'volley')
    assert.ok(b.vx > 8, 'towards goal')
  }
  const [sim, p] = setUp(12), o = sim.all[1][4]
  o.x = 3; o.z = 0; sim.ball.owner = o; sim.side = 1; sim.carry()
  sim.assign()
  assert.ok(sim.all[0].some(q => q.job === 'cover') && !sim.all[0].some(q => q.job === 'press'))
  sim.control(p, pad({ skill: true }), DT); sim.assign()
  assert.ok(sim.all[0].some(q => q.job === 'press'), 'a team mate presses when called')
})

test('a level cup tie goes to next goal wins and always ends', () => {
  for (let i = 0; i < 12; i++) {
    const sim = new Sim({ teams: [team(i), team((i + 1) % 12)], halfSec: 20, tune: tuning(2), random: seeded(i + 77), decide: true })
    play(sim)
    assert.notEqual(sim.score[0], sim.score[1])
  }
})

test('a match can be put away and picked up again', () => {
  const a = new Sim({ teams: [team(2), team(3)], halfSec: 60, human: 0, random: seeded(9) }), bot = makeBot(1, seeded(4))
  for (let i = 0; i < 4200; i++) { a.step(DT, bot(a)); if (a.phase === 'half') a.nextHalf() }
  const snap = JSON.parse(JSON.stringify(a.snapshot()))
  const b = new Sim({ teams: [team(2), team(3)], halfSec: 60, human: 0, random: seeded(9) })
  b.restore(snap)
  assert.deepEqual(b.score, a.score); assert.equal(b.half, a.half); assert.equal(b.phase, 'kickoff')
  play(b, makeBot(1, seeded(5)))
})

test('a league season and a cup play through to a winner', () => {
  const weeks = schedule(5)
  assert.equal(weeks.length, WEEKS)
  for (const week of weeks) assert.equal(new Set(week.flat()).size, 12)
  const pairs = new Set(weeks.flat().map(([a, b]) => [a, b].sort().join()))
  assert.equal(pairs.size, 66, 'everyone meets everyone once')
  for (const [mine, theirs] of [[5, 0], [0, 5]]) {
    const s = newSeason('moths', 11)
    for (let i = 0; i < 20 && nextGame(s); i++) finishGame(s, [mine, theirs])
    assert.ok(s.champion); assert.equal(s.champion === 'moths', mine > theirs)
    assert.equal(standings(s).reduce((n, t) => n + t.p, 0), 132)
  }
  for (const [mine, theirs, rounds] of [[2, 1, 4], [1, 2, 1]]) {
    const c = newCup('goats', 21)
    let n = 0
    for (; n < 9 && cupNext(c); n++) { assert.ok(cupNext(c).includes('goats')); cupFinish(c, [mine, theirs]) }
    assert.equal(n, rounds); assert.ok(c.winner); assert.equal(c.winner === 'goats', mine > theirs)
  }
})

test('every league night has a story: a voice, a target, a headline, and a verdict at the end', () => {
  for (const [n, club] of TEAMS.entries()) {
    assert.equal(rivalOf(rivalOf(club.id)), club.id, 'rivals come in pairs')
    const s = newSeason(club.id, 50 + n), r = seeded(n + 1), seen = new Set()
    let derbies = 0, points = 0
    for (let w = 0; w < WEEKS; w++) {
      const pv = preview(s), game = nextGame(s)
      assert.ok(pv.from && pv.text.length > 20 && pv.text.length < 230, `week ${w + 1}: ${pv.text}`)
      assert.ok(!/undefined|NaN|\[object/.test(pv.text + pv.goalText), pv.text)
      assert.ok(OBJECTIVES[pv.goal]); seen.add(pv.goal)
      if (pv.derby) { derbies++; assert.ok(pv.goal === 'derby' || pv.goal === 'decider') }
      const mine = Math.floor(r() * 5), theirs = Math.floor(r() * 4), opp = game[0] === club.id ? game[1] : game[0]
      assert.equal(pv.opp, opp)
      finishGame(s, [mine, theirs])
      const facts = { mine, theirs, opp, goal: pv.goal, played: w % 4 !== 3, tackles: 7, special: 1, assists: 2, scorers: Array(mine).fill('Eastlake') }
      const rep = report(s, facts)
      assert.ok(rep.head.length > 10 && !/undefined|NaN/.test(rep.head), rep.head)
      assert.equal(rep.done, facts.played && met(pv.goal, facts)); assert.equal(rep.bonus, rep.done ? OBJECTIVES[pv.goal].reward : 0)
      points += rep.bonus
    }
    assert.equal(derbies, 1, 'one derby a season')
    assert.equal(preview(s), null)
    const v = review(s)
    assert.ok(v.place >= 1 && v.place <= 12 && v.text.length > 20); assert.equal(v.bonus, points)
    assert.equal(s.story.form.length, 5); assert.ok(s.story.log.length === WEEKS)
    const c = chapter(s); assert.equal(c.club, club.id); assert.equal(c.champion, s.champion === club.id)
    // The board asks for more after a good year, and an old save without a story still opens.
    const next = newSeason(club.id, 9); ensure(next, { place: v.place })
    assert.ok(next.story.target >= 1 && next.story.target <= 9)
    const old = newSeason(club.id, 3); delete old.story
    assert.ok(preview(old).text)
  }
})

test('records read an empty or old save without failing', () => {
  for (const d of [{}, { career: {} }, undefined]) for (const list of [progress.scores, progress.stats, progress.goals, progress.daily]) for (const item of list) assert.equal(typeof item.of(d), 'number')
  assert.equal(new Set(progress.goals.map(g => g.id)).size, progress.goals.length)
})

// ---- the page, with real touch events as a phone sends them
const PAGE = 'file://' + resolve(process.env.ARCADIA_PAGE || 'dist/dev.html')
let browser
before(async () => { browser = await chromium.launch() })
after(async () => { await browser.close() })

for (const [name, viewport] of [['iPhone', { width: 844, height: 390 }], ['Android', { width: 915, height: 412 }]]) {
  test(`${name} sideways: from the arcade menu to a match, played by touch`, async () => {
    const ctx = await browser.newContext({ ...devices[name === 'iPhone' ? 'iPhone 13' : 'Pixel 7'], viewport, deviceScaleFactor: 1 })
    const page = await ctx.newPage(), errors = []
    page.on('pageerror', e => errors.push(e.message))
    await page.goto(PAGE)
    await page.locator('.window', { hasText: 'Lamplight Fives' }).first().tap()
    await page.locator('.big').tap()
    await page.locator('button', { hasText: 'Quick match' }).tap()
    // Every menu button can be reached with a thumb.
    for (const b of await page.locator('.lf-screen button').all()) {
      const box = await b.boundingBox()
      assert.ok(box && Math.min(box.width, box.height) >= 36 && box.y >= 0 && box.y + box.height <= viewport.height && box.x + box.width <= viewport.width, `button ${await b.textContent()} is ${JSON.stringify(box)}`)
    }
    await page.locator('button', { hasText: 'Play match' }).tap()
    await page.locator('.lf-tag').waitFor({ state: 'visible' })
    const cdp = await ctx.newCDPSession(page)
    const touch = (type, points = []) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, id]) => ({ x, y, id })) })
    const names = () => page.evaluate(() => [...document.querySelectorAll('.tbtn')].map(b => b.textContent).join())
    const pads = await page.locator('.tbtn').all()
    assert.equal(pads.length, 4)
    const at = []
    for (const b of pads) { const r = await b.boundingBox(); assert.ok(r && Math.min(r.width, r.height) >= 44, 'buttons are thumb sized'); at.push([r.x + r.width / 2, r.y + r.height / 2]) }
    const [shoot, pass] = at, sy = viewport.height - 90
    const meter = page.locator('.lf-meter')
    if (await page.evaluate(() => !!window.__shell)) {
      // The test build: the match is stopped and stepped by hand, so nothing here depends on how fast this machine is.
      // The fingers are real touch events, as a phone sends them.
      const step = n => page.evaluate(n => __shell.step(n), n)
      const look = () => page.evaluate(() => { const s = __shell.session.instance.debug().sim, c = s.ctl; return { phase: s.phase, x: c.x, z: c.z, charge: c.charge, mine: s.ball.owner === c, loose: !s.ball.owner, passes: s.ball.id } })
      const give = team => page.evaluate(team => {
        const s = __shell.session.instance.debug().sim, p = team === 0 ? s.ctl : s.all[1][3]
        if (team === 0) { p.x = -4; p.z = 0 } // room to run and nobody near
        for (const q of s.players) { q.act = null; q.stun = 0; q.cool = 0 }
        s.ball.x = p.x; s.ball.z = p.z; s.ball.y = 0.11; s.ball.vx = s.ball.vz = s.ball.vy = 0
        s.own(p); s.lock = false
      }, team)
      await step(0)
      for (let i = 0; i < 40 && (await look()).phase !== 'live'; i++) await step(10)
      assert.equal((await look()).phase, 'live', 'the whistle goes')
      // With the ball: the buttons say Shoot and Pass, holding Shoot fills the power bar and letting go kicks it.
      await give(0); await step(2)
      assert.equal(await names(), 'Shoot,Pass,Sprint,Skill')
      await touch('touchStart', [[...shoot, 5]]); await step(12)
      assert.ok((await look()).charge > 0, 'holding Shoot winds up a shot')
      assert.ok(await meter.isVisible(), 'the power bar shows')
      await touch('touchEnd'); await step(6)
      assert.ok(!(await look()).mine, 'letting go kicks the ball')
      assert.ok(await meter.isHidden(), 'the power bar goes')
      // Stick right: the ringed player runs. A second finger taps Pass and the ball leaves.
      await give(0); await step(2)
      const from = await look()
      await touch('touchStart', [[100, sy, 1]]); await touch('touchMove', [[170, sy, 1]]); await step(30)
      const ran = await look()
      assert.ok(Math.hypot(ran.x - from.x, ran.z - from.z) > 0.5, 'the player ran with the stick')
      await give(0); await step(2)
      const had = (await look()).passes
      await touch('touchStart', [[170, sy, 1], [...pass, 2]]); await step(3)
      await touch('touchEnd'); await step(8)
      assert.ok((await look()).passes > had, 'a tap on Pass sent the ball on')
      await touch('touchStart', [[100, sy, 1]]); await touch('touchMove', [[170, sy, 1]]); await step(4)
      // The other side has it: the same buttons are now Tackle and Switch, and the held stick still steers.
      await give(1); await step(2)
      assert.equal(await names(), 'Tackle,Switch,Sprint,Press')
      const mid = await look(); await step(20); const on = await look()
      assert.ok(Math.hypot(on.x - mid.x, on.z - mid.z) > 0.3, 'renaming the buttons did not drop the stick')
      await give(0); await step(2)
      assert.equal(await names(), 'Shoot,Pass,Sprint,Skill')
      await touch('touchEnd')
    } else {
      // The published file has no test hooks and plays in real time, so only check that fingers do no harm
      // and the buttons always carry one of their two sets of names.
      await touch('touchStart', [[...shoot, 5]]); await page.waitForTimeout(400); await touch('touchEnd')
      await touch('touchStart', [[100, sy, 1]]); await touch('touchMove', [[170, sy, 1]]); await page.waitForTimeout(400)
      await touch('touchStart', [[170, sy, 1], [...pass, 2]]); await page.waitForTimeout(120); await touch('touchEnd')
      assert.ok(['Shoot,Pass,Sprint,Skill', 'Tackle,Switch,Sprint,Press'].includes(await names()))
    }
    // Pause, then leave: nothing throws and the canvas goes.
    await page.locator('.pausebtn').tap(); await page.waitForSelector('text=Paused')
    assert.deepEqual(errors, [])
    await ctx.close()
  })
}
