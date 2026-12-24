// Meteor Derby's physics, drivers and balance, run without a browser, then its touch controls in a real one.
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { chromium, devices } from 'playwright'
import { Sim, seeded, ballStep, TUNE, CAR_BOX } from '../src/games/meteor-derby/sim.js'
import { ARENA, BALL_R, surface } from '../src/games/meteor-derby/arena.js'
import { Bot, skillSet } from '../src/games/meteor-derby/ai.js'
import { CARS, CLUBS, RIVAL_SKILL, MATE_SKILL } from '../src/games/meteor-derby/data.js'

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
    await page.tap('.md-screen button.go')
    await playing()
    const start = await car()
    await touch('touchStart', [[130, H - 110, 1]])
    await touch('touchMove', [[130, H - 180, 1]])
    await page.waitForFunction(x => Math.abs(__shell.session.instance.sim.cars[0].x - x) > 4, start.x, { timeout: 8000 })
    // A second thumb holds Boost while the first keeps driving.
    const boost = await page.locator('.tbtn', { hasText: 'Boost' }).boundingBox(), jump = await page.locator('.tbtn', { hasText: 'Jump' }).boundingBox()
    assert.ok(boost && jump, 'Boost and Jump buttons are on screen')
    for (const b of [boost, jump]) assert.ok(b.width >= 56 && b.x + b.width <= W && b.y + b.height <= H, 'a touch button is too small or off screen')
    const mid = b => [b.x + b.width / 2, b.y + b.height / 2]
    await touch('touchStart', [[130, H - 180, 1], [...mid(boost), 2]])
    await page.waitForFunction(b => __shell.session.instance.sim.cars[0].boost < b - 5, start.boost, { timeout: 8000 })
    await touch('touchEnd', [[...mid(boost), 2]])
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
  await page.keyboard.press('Enter'); await page.keyboard.press('Enter')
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
