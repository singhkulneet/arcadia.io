// Meteor Derby's physics, drivers and balance, run without a browser, then its touch controls in a real one.
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { chromium, devices } from 'playwright'
import { Sim, seeded, ballStep, TUNE, CAR_BOX } from '../src/games/meteor-derby/sim.js'
import { ARENA, BALL_R, surface } from '../src/games/meteor-derby/arena.js'
import { Bot, skillSet } from '../src/games/meteor-derby/ai.js'
import { CARS, CLUBS, RIVAL_SKILL, MATE_SKILL } from '../src/games/meteor-derby/data.js'
import { DRILLS, Drill, drillStars } from '../src/games/meteor-derby/drills.js'
import { Tape } from '../src/games/meteor-derby/replay.js'

const S = {}
const room = o => surface(o.x, o.y, o.z, S).d
const stats = def => ({ top: def.top, accel: def.accel, turn: def.turn, thrust: def.thrust, weight: def.weight })

/** A whole match between computer drivers. `skills` gives each car's skill. */
function match(seed, cars, skills, opts = {}) {
  const random = seeded(seed)
  const sim = new Sim({ cars, seconds: opts.seconds || 180, random, assist: opts.assist || 0 })
  const bots = sim.cars.map((c, i) => new Bot(sim, c, skills(c, i), random))
  while (sim.phase !== 'over' && sim.tick < 60 * 900) { for (const b of bots) b.update(); if (opts.each) opts.each(sim); sim.step(); sim.events.length = 0 }
  return sim
}
const duel = (seed, a, b, sa = 0.5, sb = sa) => match(seed, [{ team: 0, ...a }, { team: 1, ...b }], c => c.team ? sb : sa)

test('the ball stays inside the arena and never gains speed from a bounce', () => {
  const r = seeded(3)
  for (let n = 0; n < 250; n++) {
    const b = { x: (r() - 0.5) * 80, y: 2 + r() * 15, z: (r() - 0.5) * 52, vx: (r() - 0.5) * 140, vy: (r() - 0.5) * 110, vz: (r() - 0.5) * 140 }
    for (let i = 0; i < 900; i++) {
      const before = Math.hypot(b.vx, b.vy, b.vz)
      const struck = ballStep(b, 1 / 120)
      if (struck) assert.ok(Math.hypot(b.vx, b.vy, b.vz) <= before + 1e-6, 'a bounce added speed')
      assert.ok(room(b) > BALL_R - 0.02, `ball ${n} left the arena at ${[b.x, b.y, b.z]}`)
      assert.ok(Math.hypot(b.vx, b.vy, b.vz) <= TUNE.ballMax + 1e-6)
    }
  }
  // Dropped from a height, each bounce is lower than the last.
  const b = { x: 5, y: 15, z: 3, vx: 0, vy: 0, vz: 0 }
  let peak = 15, top = 0, rising = false
  for (let i = 0; i < 2400; i++) {
    ballStep(b, 1 / 120)
    if (b.vy > 0) { rising = true; top = Math.max(top, b.y) } else if (rising) { assert.ok(top < peak, `bounced to ${top} after ${peak}`); peak = top; top = 0; rising = false }
  }
  assert.ok(b.y < BALL_R + 0.05 && Math.abs(b.vy) < 0.5, 'the ball comes to rest on the floor')
})

test('nothing passes through a wall or a car at top boost speed', () => {
  const r = seeded(8)
  for (let n = 0; n < 120; n++) {
    const sim = new Sim({ cars: [{ team: 0 }, { team: 1 }], random: seeded(n + 1) })
    sim.phase = 'play'
    const [a, o] = sim.cars
    // One car flat out at the ball from a random side, the other thrown anywhere at the highest speed a car can have.
    const ang = r() * Math.PI * 2, bx = (r() - 0.5) * 60, bz = (r() - 0.5) * 30
    sim.place(bx, BALL_R + r() * 2, bz, (r() - 0.5) * 60, 0, (r() - 0.5) * 60)
    Object.assign(a, { x: bx - Math.cos(ang) * 14, z: bz - Math.sin(ang) * 14, y: TUNE.ride, fx: Math.cos(ang), fz: Math.sin(ang), vx: Math.cos(ang) * 40, vz: Math.sin(ang) * 40, boost: 100 })
    const d = [r() - 0.5, r() - 0.5, r() - 0.5], l = Math.hypot(...d)
    Object.assign(o, { x: (r() - 0.5) * 70, y: 3 + r() * 12, z: (r() - 0.5) * 40, vx: d[0] / l * 44, vy: d[1] / l * 44, vz: d[2] / l * 44, grounded: false })
    sim.inputs[0].throttle = 1; sim.inputs[0].boost = true
    for (let i = 0; i < 240; i++) {
      sim.step(); sim.events.length = 0
      if (sim.phase !== 'play') break
      assert.ok(room(sim.ball) > BALL_R - 0.05, `the ball got out at ${[sim.ball.x, sim.ball.y, sim.ball.z]}`)
      for (const c of sim.cars) {
        assert.ok(room(c) > TUNE.ride - 0.35, `a car got out at ${[c.x, c.y, c.z]}`)
        // The ball's centre is never inside a car's body.
        const dx = sim.ball.x - c.x, dy = sim.ball.y - c.y, dz = sim.ball.z - c.z
        const rx = c.fy * c.uz - c.fz * c.uy, ry = c.fz * c.ux - c.fx * c.uz, rz = c.fx * c.uy - c.fy * c.ux
        const inside = Math.abs(dx * c.fx + dy * c.fy + dz * c.fz) < CAR_BOX.l && Math.abs(dx * c.ux + dy * c.uy + dz * c.uz) < CAR_BOX.h && Math.abs(dx * rx + dy * ry + dz * rz) < CAR_BOX.w
        assert.ok(!inside, 'the ball is inside a car')
      }
    }
  }
})

test('a car drives up the wall and across the roof, and comes back down on its wheels when it stops', () => {
  const sim = new Sim({ cars: [{ team: 0 }], practice: true })
  sim.phase = 'play'; sim.place(30, BALL_R, 0)
  const c = sim.cars[0]
  Object.assign(c, { x: 0, z: 0, fx: 0, fz: 1, boost: 100 })
  let high = 0, upsideDown = false
  for (let i = 0; i < 260; i++) { sim.inputs[0].throttle = 1; sim.inputs[0].boost = true; sim.step(); high = Math.max(high, c.y); if (c.grounded && c.uy < -0.9) upsideDown = true }
  assert.ok(high > ARENA.hy * 2 - 2, `only climbed to ${high}`)
  assert.ok(upsideDown, 'never drove on the roof')
  sim.inputs[0].throttle = 0; sim.inputs[0].boost = false
  for (let i = 0; i < 600; i++) sim.step()
  assert.ok(c.grounded && c.uy > 0.99 && c.y < 1, `did not settle on the floor: y ${c.y}, up ${c.uy}`)
})

test('a jump leaves the ground, a second jump goes higher, and a flip shoves the car forward', () => {
  const run = plan => {
    const sim = new Sim({ cars: [{ team: 0 }], practice: true }); sim.phase = 'play'; sim.place(40, BALL_R, 20)
    const c = sim.cars[0]; Object.assign(c, { x: -20, z: 0, fx: 1, fz: 0 })
    let top = 0
    for (let i = 0; i < 150; i++) { Object.assign(sim.inputs[0], { jump: false, pitch: 0, throttle: 0 }, plan(i)); sim.step(); top = Math.max(top, c.y) }
    return { top, x: c.x, flips: c.stats.flips, grounded: c.grounded }
  }
  const hop = run(i => ({ jump: i < 2 })), held = run(i => ({ jump: i < 14 })), twice = run(i => ({ jump: i < 14 || (i > 22 && i < 25) })), flip = run(i => ({ jump: i < 4 || (i > 12 && i < 15), pitch: i > 10 ? -1 : 0 }))
  assert.ok(hop.top > 2 && hop.grounded, `a tap reached ${hop.top}`)
  assert.ok(held.top > hop.top + 0.8, 'holding jump adds height')
  assert.ok(twice.top > held.top + 1.5, 'a second jump adds height')
  assert.equal(flip.flips, 1)
  assert.ok(flip.x > -20 + 6, `the flip only moved the car to ${flip.x}`)
})

test('a computer driver reaches the ball wherever it lies, and recovers from wherever it is put', () => {
  const r = seeded(21)
  const spots = [[0, 0], [ARENA.hx - 3, 0], [-(ARENA.hx - 3), 6], [ARENA.hx - 9, ARENA.hz - 9], [-(ARENA.hx - 9), -(ARENA.hz - 9)], [0, ARENA.hz - 3], [20, -(ARENA.hz - 3)], [ARENA.hx + 2, 4]]
  for (let n = 0; n < 48; n++) {
    const sim = new Sim({ cars: [{ team: n % 2, ...stats(CARS[n % CARS.length]) }], practice: true, random: seeded(n + 1) })
    sim.phase = 'play'
    const [bx, bz] = spots[n % spots.length]
    sim.place(bx, BALL_R + (n % 3 === 0 ? 6 : 0), bz)
    const c = sim.cars[0], bot = new Bot(sim, c, 0.6, sim.random)
    // Start anywhere: on the floor, hanging on a wall, upside down in the air or wedged in a goal.
    const kind = n % 4
    if (kind === 0) Object.assign(c, { x: (r() - 0.5) * 80, z: (r() - 0.5) * 50, fx: Math.cos(n), fz: Math.sin(n) })
    else if (kind === 1) Object.assign(c, { x: (r() - 0.5) * 60, y: 10, z: ARENA.hz - TUNE.ride, ux: 0, uy: 0, uz: -1, fx: 1, fy: 0, fz: 0 })
    else if (kind === 2) Object.assign(c, { x: (r() - 0.5) * 60, y: 12, z: (r() - 0.5) * 40, ux: 0, uy: -1, uz: 0, grounded: false })
    else Object.assign(c, { x: -(ARENA.hx + ARENA.goalD - 1.4), z: ARENA.goalW - 1.4, fx: -1, fz: 0 })
    let hit = false
    for (let i = 0; i < 60 * 16 && !hit; i++) { bot.update(); sim.step(); if (sim.events.some(e => e.type === 'hit')) hit = true; sim.events.length = 0; if (sim.phase !== 'play') hit = true }
    assert.ok(hit, `case ${n}: no touch in 16 seconds, car at ${[c.x, c.y, c.z].map(v => v.toFixed(1))}, ball at ${[sim.ball.x, sim.ball.y, sim.ball.z].map(v => v.toFixed(1))}`)
  }
})

test('a match runs to a result, extra time settles a draw, and the numbers add up', () => {
  for (const [size, seed] of [[1, 5], [2, 6], [3, 7]]) {
    const cars = []
    for (let i = 0; i < size; i++) cars.push({ team: 0 }, { team: 1 })
    let sawOvertime = false
    const sim = match(seed, cars, () => 0.6, { seconds: 60, each: s => { sawOvertime ||= s.overtime } })
    assert.equal(sim.phase, 'over')
    assert.notEqual(sim.score[0], sim.score[1])
    if (sawOvertime) assert.equal(Math.abs(sim.score[0] - sim.score[1]), 1)
    for (const t of [0, 1]) assert.ok(sim.cars.filter(c => c.team === t).reduce((n, c) => n + c.stats.goals, 0) <= sim.score[t])
    assert.ok(sim.cars.reduce((n, c) => n + c.stats.touches, 0) > 10)
    for (const c of sim.cars) assert.ok(room(c) > 0, 'a car ended outside the arena')
  }
})

test('neither end is favoured, no car wins more than about six in ten, and better drivers win', () => {
  const N = 80
  let left = 0
  for (let s = 1; s <= N; s++) if (duel(s, {}, {}).winner === 0) left++
  assert.ok(left > N * 0.38 && left < N * 0.62, `the left side won ${left} of ${N}`)
  for (const car of CARS.slice(1)) {
    let wins = 0
    for (let s = 1; s <= N; s++) { const mine = s % 2; const sim = mine ? duel(s, stats(CARS[0]), stats(car)) : duel(s, stats(car), stats(CARS[0])); if (sim.winner === mine) wins++ }
    assert.ok(wins > N * 0.36 && wins < N * 0.64, `${car.name} won ${wins} of ${N} against ${CARS[0].name}`)
  }
  for (const [a, b] of [[0.3, 0.05], [0.55, 0.2], [0.95, 0.55]]) {
    let wins = 0
    for (let s = 1; s <= N; s++) if (duel(s, {}, {}, s % 2 ? a : b, s % 2 ? b : a).winner === (s % 2 ? 0 : 1)) wins++
    assert.ok(wins > N * 0.56, `skill ${a} beat ${b} only ${wins} times in ${N}`)
  }
})

test('a clumsy beginner wins the first ladder matches on Fun', () => {
  // The beginner: flat out at the ball, poor aim, slow to react, weaving, never jumping or boosting.
  const clumsy = { ...skillSet(0.3), speed: 1, miss: 4, think: 0.4, dither: 0.1, jump: false, flip: 0, boost: 0, aim: 0, power: 1 }
  for (const [index, need] of [[0, 0.75], [1, 0.7], [2, 0.7]]) {
    const club = CLUBS[index], N = 50
    const cars = [{ team: 0, human: true }]
    for (let i = 1; i < club.size; i++) cars.push({ team: 0 })
    for (let i = 0; i < club.size; i++) cars.push({ team: 1, ...stats(CARS.find(c => c.id === club.car)) })
    let wins = 0
    for (let s = 1; s <= N; s++) {
      const wobble = seeded(s + 500); let lean = 0
      const sim = match(s, cars, c => c.human ? clumsy : c.team ? Math.max(0.02, RIVAL_SKILL[0] + club.edge) : MATE_SKILL[0], { assist: 1, each: sim => {
        if (sim.tick % 30 === 0) lean = (wobble() - 0.5)
        const me = sim.inputs[0]; me.steer = Math.max(-1, Math.min(1, me.steer + lean)); me.jump = false; me.boost = false
      } })
      if (sim.winner === 0) wins++
    }
    assert.ok(wins >= N * need, `the beginner beat ${club.name} ${wins} times in ${N}`)
  }
})

/** A simple way to hit a dropping ball: park under where it comes down, jump as it arrives. */
function leap(sim) {
  const c = sim.cars[0], inp = sim.inputs[0], b = sim.ball, a = sim.lookAhead()
  const tgt = a.pts.find((p, i) => i > 0 && p.y < a.pts[i - 1].y && p.y < 5.4) || a.pts[a.pts.length - 1]
  const dx = tgt.x - c.x, dz = tgt.z - c.z, d = Math.hypot(dx, dz), sp = Math.hypot(c.vx, c.vz)
  inp.steer = Math.max(-1, Math.min(1, Math.atan2(dx * -c.fz + dz * c.fx, dx * c.fx + dz * c.fz) * 2.5))
  inp.throttle = d > 1.5 ? (sp * tgt.t > d + 2 ? 0.2 : 1) : sp > 3 ? -1 : 0
  inp.boost = d > 14 && tgt.t < 1.2
  inp.jump = !c.grounded || (Math.hypot(b.x - c.x, b.z - c.z) < 3.2 && b.vy < 0 && b.y < 8.2 && b.y > 3.6)
}

test('training: every ball can be made, none is made by sitting still, and a drill ends after eight', () => {
  assert.deepEqual([0, 2, 3, 4, 5, 6, 7, 8].map(drillStars), [0, 0, 1, 1, 2, 2, 3, 3])
  for (const def of DRILLS) {
    assert.equal(def.balls.length, 8)
    const made = def.balls.map(() => false)
    for (const who of ['still', 'away', 0.3, 0.6, 0.95, 'leap']) {
      if (who === 'leap' && def.id !== 'flyer') continue
      const sim = new Sim({ cars: [{ team: 0, human: who === 'leap' }], practice: true, random: seeded(5) })
      const bot = typeof who === 'number' ? new Bot(sim, sim.cars[0], who, sim.random) : null
      const d = new Drill(sim, def)
      let steps = 0, served = 0
      while (!d.done && steps++ < 60 * 200) {
        if (bot) bot.update()
        else if (who === 'leap') leap(sim)
        else if (who === 'away' && sim.phase === 'countdown') { sim.cars[0].x = 40; sim.cars[0].z = 28 }
        if (sim.phase === 'countdown' && sim.timer > 1.39) served++
        sim.step(); d.after(sim.events); sim.events.length = 0
        assert.ok(Math.abs(sim.cars[0].x) < ARENA.hx + ARENA.goalD && Number.isFinite(sim.ball.x))
      }
      assert.ok(d.done, `${def.id} with ${who} never ended`)
      assert.equal(d.results.length, 8); assert.equal(d.made, d.results.filter(Boolean).length)
      if (typeof who === 'string' && who !== 'leap') assert.equal(d.made, 0, `${def.id}: ${d.made} made by a car that never moved (${who}): ${d.results}`)
      else d.results.forEach((ok, i) => { if (ok) made[i] = true })
    }
    assert.ok(made.every(Boolean), `${def.id}: no driver made ball ${made.indexOf(false) + 1}`)
  }
})

test('the replay tape gives back what was played, in order, and forgets at a kickoff', () => {
  const sim = new Sim({ cars: [{ team: 0 }, { team: 1 }, { team: 0 }, { team: 1 }], random: seeded(9) })
  const bots = sim.cars.map(c => new Bot(sim, c, 0.7, sim.random)), tape = new Tape(sim), kept = []
  for (let i = 0; i < 60 * 9; i++) {
    for (const b of bots) b.update()
    sim.step()
    if (sim.phase === 'play') { tape.record(sim); kept.push({ bx: sim.ball.x, by: sim.ball.y, cars: sim.cars.map(c => [c.x, c.y, c.z, c.fx, c.uy, c.grounded, c.boosting, !!c.flip]), hits: sim.events.filter(e => e.type === 'hit').length }) }
    sim.events.length = 0
  }
  assert.ok(kept.length > 250 && tape.count === 200, `kept ${kept.length}, tape ${tape.count}`)
  const out = tape.frame(), from = kept.length - tape.count, near = (a, b) => Math.abs(a - b) < 1e-3
  let hits = 0
  for (let i = 0; i < tape.count; i++) {
    const k = kept[from + i]; tape.read(i, out)
    assert.ok(near(out.ball.x, k.bx) && near(out.ball.y, k.by), `ball at step ${i}`)
    out.cars.forEach((c, n) => { const w = k.cars[n]; assert.ok(near(c.x, w[0]) && near(c.y, w[1]) && near(c.z, w[2]) && near(c.fx, w[3]) && near(c.uy, w[4]), `car ${n} at step ${i}`); assert.deepEqual([c.grounded, c.boosting, !!c.flip], w.slice(5)) })
    assert.equal(tape.eventsAt(i).filter(e => e.type === 'hit').length, k.hits); hits += k.hits
  }
  assert.ok(hits > 0, 'no touch of the ball in the kept seconds')
  // Between two steps it is half way; past either end it holds still.
  tape.read(10.5, out); assert.ok(near(out.ball.x, (kept[from + 10].bx + kept[from + 11].bx) / 2))
  tape.read(999, out); assert.ok(near(out.ball.x, kept[kept.length - 1].bx))
  tape.read(-5, out); assert.ok(near(out.ball.x, kept[from].bx))
  tape.clear(); assert.equal(tape.count, 0)
  tape.record(sim); tape.read(0, out); assert.ok(near(out.ball.x, sim.ball.x))
})

test('a powerslide brings the nose round sooner, and only a flat-out hit on a rival wrecks a car', () => {
  const bend = slide => {
    const sim = new Sim({ cars: [{ team: 0, human: true }], practice: true }); sim.phase = 'play'; sim.place(40, BALL_R, 28)
    const c = sim.cars[0], inp = sim.inputs[0]; Object.assign(c, { x: -25, z: 0, vx: 24 })
    let far = c.x, turned = 0, slid = false, ticks = 0
    for (; ticks < 150 && turned < Math.PI * 0.95; ticks++) {
      inp.throttle = 1; inp.steer = 1; inp.slide = slide
      const h = Math.atan2(c.fz, c.fx); sim.step()
      let d = Math.atan2(c.fz, c.fx) - h; if (d < -Math.PI) d += Math.PI * 2; if (d > Math.PI) d -= Math.PI * 2
      turned += Math.abs(d); far = Math.max(far, c.x); slid = slid || c.sliding
      assert.ok(room(c) > 0 && c.grounded && c.uy > 0.99, 'the car left the floor')
    }
    return { reach: far + 25, turned, slid, ticks, c, sim, inp }
  }
  const grip = bend(false), slide = bend(true)
  assert.ok(grip.turned > 2.9 && slide.turned > 2.9, 'neither car got round')
  assert.ok(slide.slid && !grip.slid)
  assert.ok(slide.ticks < grip.ticks * 0.65, `sliding took ${slide.ticks} steps to face back, gripping ${grip.ticks}`)
  assert.ok(slide.reach < grip.reach * 1.3, `sliding used ${slide.reach.toFixed(1)} of road, gripping ${grip.reach.toFixed(1)}`)
  // Let go and the car grips again within half a second.
  for (let i = 0; i < 30; i++) { slide.inp.slide = false; slide.inp.steer = 0; slide.sim.step() }
  const c = slide.c, side = Math.abs(c.vx * -c.fz + c.vz * c.fx)
  assert.ok(!c.sliding && side < 1.5, `still going sideways at ${side.toFixed(1)}`)

  const crash = (teams, speed, assist = 0, human = false) => {
    const sim = new Sim({ cars: [{ team: teams[0] }, { team: teams[1], human }], assist }); sim.phase = 'play'; sim.place(0, BALL_R, 25)
    const [a, b] = sim.cars
    Object.assign(a, { x: -12, z: 0, vx: speed, fx: 1, fz: 0 }); Object.assign(b, { x: 0, z: 0, vx: 0, fx: 0, fz: 1 })
    const seen = []
    for (let i = 0; i < 60 * 5; i++) { sim.inputs[0].throttle = i < 40 ? 1 : 0; sim.inputs[0].boost = i < 40 && speed > 30; sim.step(); for (const e of sim.events) if (e.type === 'wreck' || e.type === 'revive') seen.push({ ...e, tick: sim.tick }); sim.events.length = 0 }
    return { sim, seen }
  }
  let r = crash([0, 1], 36)
  assert.deepEqual(r.seen.map(e => [e.type, e.car]), [['wreck', 1], ['revive', 1]])
  assert.ok(Math.abs((r.seen[1].tick - r.seen[0].tick) / 60 - TUNE.wreckTime) < 0.1)
  assert.equal(r.sim.cars[0].stats.wrecks, 1); assert.equal(r.sim.cars[1].dead, 0)
  assert.ok(r.sim.cars[1].x > 30 && r.sim.cars[1].grounded, 'the wrecked car did not come back in its own half')
  assert.equal(crash([0, 1], 20).seen.length, 0, 'a bump at ordinary speed wrecked a car')
  assert.equal(crash([0, 0], 36).seen.length, 0, 'a teammate was wrecked')
  assert.equal(crash([0, 1], 36, 1, true).seen.length, 0, 'a person on Fun was wrecked')
  assert.equal(crash([0, 1], 36, 0.4, true).seen.length, 2, 'a person on Hard cannot be wrecked')
})

// ---- the real page, with real fingers
const FILE = 'file://' + resolve('dist/dev.html')
let browser
before(async () => { browser = await chromium.launch() })
after(async () => { await browser.close() })

async function open(viewport, extra = {}) {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], viewport, ...extra })
  const page = await ctx.newPage(), errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(`${FILE}#play=meteor-derby`)
  await page.waitForFunction(() => window.__shell && __shell.session && __shell.session.running)
  const cdp = await ctx.newCDPSession(page)
  const touch = (type, points = []) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, n]) => ({ x, y, id: n })) })
  const car = () => page.evaluate(() => { const c = __shell.session.instance.sim.cars[0]; return { x: c.x, y: c.y, z: c.z, boost: c.boost, grounded: c.grounded, flips: c.stats.flips, speed: Math.hypot(c.vx, c.vy, c.vz) } })
  const playing = () => page.waitForFunction(() => __shell.session.instance.sim && __shell.session.instance.sim.phase === 'play', null, { timeout: 20000 })
  return { ctx, page, errors, touch, car, playing }
}

for (const [name, viewport] of [['an iPhone held sideways', { width: 844, height: 390 }], ['a small Android held sideways', { width: 740, height: 360 }]]) {
  test(`touch on ${name}: taps start a match, the stick drives, Boost burns and Jump then a flip leave the ground`, async () => {
    const { ctx, page, errors, touch, car, playing } = await open(viewport)
    const W = viewport.width, H = viewport.height
    // Every menu button can be reached by a thumb and sits on the screen.
    for (const b of await page.locator('.md-screen button').all()) { const box = await b.boundingBox(); assert.ok(box.height >= 44 && box.x >= 0 && box.x + box.width <= W, 'a menu button is too small or off screen') }
    await page.tap('.md-screen button.go')
    // The first time, the pit chief has a word before the fixture.
    await page.waitForSelector('.md-screen h3:has-text("Odette")')
    await page.tap('.md-screen button.go')
    await page.waitForSelector('.md-quote')
    await page.tap('.md-screen button.go')
    await playing()
    const start = await car()
    await touch('touchStart', [[130, H - 110, 1]])
    await touch('touchMove', [[130, H - 180, 1]])
    await page.waitForFunction(x => Math.abs(__shell.session.instance.sim.cars[0].x - x) > 4, start.x, { timeout: 8000 })
    // A second thumb holds Boost while the first keeps driving.
    const boost = await page.locator('.tbtn', { hasText: 'Boost' }).boundingBox(), jump = await page.locator('.tbtn', { hasText: 'Jump' }).boundingBox(), slide = await page.locator('.tbtn', { hasText: 'Slide' }).boundingBox()
    assert.ok(boost && jump && slide, 'Boost, Jump and Slide buttons are on screen')
    // The buttons are round, so it is their circles that must not touch.
    const apart = (p, q) => Math.hypot(p.x + p.width / 2 - q.x - q.width / 2, p.y + p.height / 2 - q.y - q.height / 2) >= (Math.min(p.width, p.height) + Math.min(q.width, q.height)) / 2 - 1
    assert.ok(apart(boost, jump) && apart(boost, slide) && apart(jump, slide), 'touch buttons overlap')
    const gauge = await page.locator('.md-boost').boundingBox()
    assert.ok(apart(gauge, slide) && apart(gauge, boost), 'the boost gauge sits under a button')
    for (const b of [boost, jump, slide]) assert.ok(b.width >= 56 && b.x + b.width <= W && b.y + b.height <= H, 'a touch button is too small or off screen')
    const mid = b => [b.x + b.width / 2, b.y + b.height / 2]
    await touch('touchStart', [[130, H - 180, 1], [...mid(boost), 2]])
    await page.waitForFunction(b => __shell.session.instance.sim.cars[0].boost < b - 5, start.boost, { timeout: 8000 })
    await touch('touchEnd', [[...mid(boost), 2]])
    // The stick pushed across with a thumb on Slide: the back steps out.
    await page.evaluate(() => { __shell.step(1); const s = __shell.session.instance.sim; s.kickoff(); s.phase = 'play'; Object.assign(s.cars[0], { vx: 22, fx: 1, fz: 0 }) })
    await touch('touchMove', [[190, H - 150, 1]])
    await touch('touchStart', [[190, H - 150, 1], [...mid(slide), 5]])
    await page.evaluate(() => __shell.step(12))
    assert.equal(await page.evaluate(() => __shell.session.instance.sim.cars[0].sliding), true, 'Slide did nothing')
    await touch('touchEnd', [[...mid(slide), 5]])
    await page.evaluate(() => __shell.step(3))
    assert.equal(await page.evaluate(() => __shell.session.instance.sim.cars[0].sliding), false, 'the slide went on after the thumb lifted')
    await touch('touchMove', [[130, H - 180, 1]])
    // Jump, then jump again with the stick still pushed forward: a flip. The clock is stepped by hand between the real
    // touches, so a slow test machine can't land the car before the second tap.
    // By now the car could be anywhere, so it goes back to its kickoff spot first.
    await page.evaluate(() => { __shell.step(1); const s = __shell.session.instance.sim; s.kickoff(); s.phase = 'play' })
    await touch('touchStart', [[130, H - 180, 1], [...mid(jump), 3]])
    await page.evaluate(() => __shell.step(6))
    assert.equal((await car()).grounded, false, 'Jump did not leave the ground')
    await touch('touchEnd', [[...mid(jump), 3]])
    await page.evaluate(() => __shell.step(4))
    await touch('touchStart', [[130, H - 180, 1], [...mid(jump), 4]])
    await page.evaluate(() => __shell.step(4))
    assert.equal((await car()).flips, 1, 'the second tap with the stick pushed did not flip')
    await touch('touchEnd')
    // Nothing on the screen can be selected, and the camera button works by touch.
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.md-root')).userSelect || getComputedStyle(document.querySelector('.md-root')).webkitUserSelect), 'none')
    await page.tap('.md-cam')
    assert.equal(await page.evaluate(() => __shell.session.ctx.save.data.ballCam), false)
    assert.deepEqual(errors, [])
    await ctx.close()
  })
}

test('keys on a computer: a match is won, saved and counted, and the next club opens', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } })
  const page = await ctx.newPage(), errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(`${FILE}#play=meteor-derby`)
  await page.waitForFunction(() => window.__shell && __shell.session && __shell.session.running)
  await page.keyboard.press('Enter'); await page.keyboard.press('Enter'); await page.keyboard.press('Enter')
  await page.waitForFunction(() => __shell.session.instance.sim && __shell.session.instance.sim.phase === 'play', null, { timeout: 20000 })
  const x0 = await page.evaluate(() => __shell.session.instance.sim.cars[0].x)
  await page.keyboard.down('KeyW'); await page.keyboard.down('ShiftLeft')
  await page.waitForFunction(x => __shell.session.instance.sim.cars[0].x > x + 5, x0, { timeout: 8000 })
  await page.keyboard.up('KeyW'); await page.keyboard.up('ShiftLeft')
  // Hand the player a late lead, then let the clock run out with the loop stepped by hand.
  await page.evaluate(() => { const s = __shell.session.instance.sim; s.score[0] = 2; s.cars[0].stats.goals = 2; s.clock = 0.5; __shell.step(60 * 4) })
  await page.waitForSelector('.md-screen h2:has-text("You win")')
  const data = await page.evaluate(() => __shell.session.ctx.save.data)
  assert.equal(data.career.wins, 1); assert.equal(data.career.goals, 2); assert.equal(data.ladder[0], 3)
  await page.waitForSelector('.md-gift')
  await page.click('text=Next: Tin Lanterns')
  await page.waitForSelector('text=Ladder match 2')
  assert.deepEqual(errors, [])
  await ctx.close()
})

test('keys on a computer: a goal is shown again, Space skips it, and it can be switched off', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } })
  const page = await ctx.newPage(), errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(`${FILE}#play=meteor-derby`)
  await page.waitForFunction(() => window.__shell && __shell.session && __shell.session.running)
  await page.keyboard.press('Enter'); await page.keyboard.press('Enter'); await page.keyboard.press('Enter')
  await page.waitForFunction(() => __shell.session.instance.sim && __shell.session.instance.sim.phase === 'play', null, { timeout: 20000 })
  const state = () => page.evaluate(() => { const r = __shell.session.instance, s = r.sim; return { phase: s.phase, tick: s.tick, score: s.score.join(), mode: r.view.mode, badge: !document.querySelector('.md-film').hidden, shown: [r.view.ball.position, ...r.view.cars.map(c => c.pos)].map(p => p.x.toFixed(2) + ' ' + p.z.toFixed(2)).join() } })
  // Two seconds of play, then the ball is sent into the far goal.
  const score = () => page.evaluate(() => { const s = __shell.session.instance.sim; __shell.step(120); s.place(30, 2, 0, 40, 1, 0); for (let i = 0; i < 12 && s.phase === 'play'; i++) __shell.step(10) })
  await score()
  let a = await state()
  assert.equal(a.phase, 'goal'); assert.equal(a.score, '1,0'); assert.equal(a.mode, 'match')
  await page.evaluate(() => __shell.step(90))
  a = await state()
  assert.equal(a.mode, 'replay'); assert.ok(a.badge, 'no REPLAY badge')
  await page.evaluate(() => __shell.step(40))
  let b = await state()
  assert.equal(b.tick, a.tick, 'the match went on behind the replay'); assert.notEqual(b.shown, a.shown, 'the replay stood still')
  // Left alone it ends by itself and the kickoff follows.
  await page.evaluate(() => __shell.step(60 * 6))
  b = await state()
  assert.equal(b.mode, 'match'); assert.ok(!b.badge); assert.ok(b.phase === 'countdown' || b.phase === 'play', b.phase)
  // Again, and this time skip it.
  await page.evaluate(() => { const s = __shell.session.instance.sim; for (let i = 0; i < 30 && s.phase !== 'play'; i++) __shell.step(10) })
  await score()
  await page.evaluate(() => __shell.step(90))
  assert.equal((await state()).mode, 'replay')
  await page.keyboard.down('Space'); await page.evaluate(() => __shell.step(2)); await page.keyboard.up('Space')
  b = await state()
  assert.equal(b.mode, 'match'); assert.equal(b.score, '2,0')
  await page.evaluate(() => __shell.step(60))
  assert.equal((await state()).phase, 'countdown')
  // Switched off in the pause menu's setting: no replay.
  await page.evaluate(() => { const s = __shell.session.instance.sim; __shell.session.ctx.save.data.replays = false; for (let i = 0; i < 30 && s.phase !== 'play'; i++) __shell.step(10) })
  await score()
  await page.evaluate(() => __shell.step(90))
  b = await state()
  assert.equal(b.mode, 'match'); assert.equal(b.score, '3,0')
  assert.deepEqual(errors, [])
  await ctx.close()
})

test('touch on an iPhone: Training opens from the menu, a drill counts a goal, ends after eight balls and keeps the best', async () => {
  const { ctx, page, errors, playing } = await open({ width: 844, height: 390 })
  await page.tap('text=Training')
  await page.waitForSelector('text=Not tried')
  await page.tap('button:has-text("Striker")')
  await playing()
  // The first ball is helped over the line; the rest are left to run out of time.
  await page.evaluate(() => { const r = __shell.session.instance, s = r.sim; s.place(40, 2, 0, 40, 1, 0); __shell.step(40) })
  assert.equal(await page.textContent('.md-side strong'), '1')
  await page.evaluate(() => { const r = __shell.session.instance; for (let i = 0; i < 80 && r.gate.phase() !== 'over'; i++) __shell.step(120) })
  await page.waitForSelector('.md-screen h2:has-text("Striker")')
  assert.match(await page.textContent('.md-score'), /1 of 8/)
  assert.equal(await page.evaluate(() => __shell.session.ctx.save.data.drills.striker), 1)
  await page.tap('text=Training menu')
  await page.waitForSelector('text=Best 1 of 8')
  await page.tap('button:has-text("Free play")')
  assert.deepEqual(await page.evaluate(() => { __shell.step(240); const s = __shell.session.instance.sim; return [s.practice, s.phase, s.tag || ''] }), [true, 'play', ''])
  assert.deepEqual(errors, [])
  await ctx.close()
})

test('keys on a computer: the story is told once, and the cup is entered, advanced through and lost', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } })
  const page = await ctx.newPage(), errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(`${FILE}#play=meteor-derby`)
  await page.waitForFunction(() => window.__shell && __shell.session && __shell.session.running)
  const data = () => page.evaluate(() => __shell.session.ctx.save.data)
  // Closed until four clubs are beaten.
  await page.click('button:has-text("Meteor Cup")')
  await page.waitForSelector('text=You have 0')
  await page.click('button:text-is("Back")')
  // The opening scene shows once.
  await page.click('.md-screen button.go'); await page.waitForSelector('text=A van, a car, a ladder')
  await page.click('.md-screen button.go'); await page.waitForSelector('text=Ladder match 1')
  assert.equal((await data()).story & 1, 1)
  await page.click('button:text-is("Back")'); await page.click('.md-screen button.go'); await page.waitForSelector('text=Ladder match 1')
  // Four wins on the ladder open the cup, and a new league brings a new scene.
  await page.evaluate(() => { const d = __shell.session.ctx.save.data; for (let i = 0; i < 4; i++) d.ladder[i] = 1 })
  await page.click('button:text-is("Back")'); await page.click('.md-screen button.go')
  await page.waitForSelector('text=Up to the Lantern League')
  await page.click('.md-screen button.go'); await page.waitForSelector('text=Lantern League · Ladder match 5')
  await page.click('button:text-is("Back")')
  await page.click('button:has-text("Meteor Cup")'); await page.click('text=Enter the cup')
  let d = await data()
  assert.equal(d.cup.round, 0); assert.equal(new Set(d.cup.clubs).size, 3); assert.ok(d.cup.clubs.every(c => c >= 0 && c <= 4))
  const play = async win => {
    await page.click('.md-screen button.go')
    await page.evaluate(win => { const s = __shell.session.instance.sim; __shell.step(200); s.score[win ? 0 : 1] = 2; s.clock = 0.5; __shell.step(60 * 4) }, win)
    await page.waitForSelector('.md-score')
  }
  await play(true)
  await page.waitForSelector('text=Through to the semi-final'); await page.waitForSelector('.md-quote')
  assert.equal((await data()).cup.round, 1)
  await page.click('text=On to the next round'); await page.waitForSelector('text=Play the semi-final')
  await play(true); await page.click('text=On to the next round')
  await play(true)
  await page.waitForSelector('text=The Meteor Cup is yours')
  d = await data()
  assert.equal(d.cup, null); assert.equal(d.cups, 1); assert.equal(d.career.cupWins, 1)
  // Enter again and lose: out at once.
  await page.click('.md-screen button:has-text("Meteor Cup")'); await page.click('text=Enter the cup')
  await play(false)
  await page.waitForSelector('text=Out of the cup')
  assert.equal((await data()).cup, null)
  assert.deepEqual(errors, [])
  await ctx.close()
})
