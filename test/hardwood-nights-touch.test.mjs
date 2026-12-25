// Hardwood Nights with real fingers, as a phone sends them: the stick must steer and let go, on offence and on defence,
// and the buttons must do what their labels say. Needs `npm run dev` first (npm test does it).
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { chromium, devices } from 'playwright'

let browser
before(async () => { browser = await chromium.launch() })
after(async () => { await browser.close() })

async function game() {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 })
  const page = await ctx.newPage(), errors = []
  page.setDefaultTimeout(20000)
  page.on('pageerror', e => errors.push(e.message))
  await page.goto('file://' + resolve('dist/dev.html') + '#play=hardwood-nights&quality=saver')
  await page.waitForFunction(() => window.__shell && __shell.session && __shell.session.running && __shell.session.instance)
  await page.evaluate(() => __shell.session.instance.debug().startMatch({ mode: 'quick', home: 'beacons', away: 'forge', quarter: 5 }))
  await page.waitForFunction(() => __shell.session.instance.debug().sim.phase === 'live')
  const cdp = await ctx.newCDPSession(page), on = new Map()
  const send = type => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...on].map(([id, [x, y]]) => ({ id, x, y })) })
  const g = {
    page, errors, close: () => ctx.close(),
    down: (id, x, y) => { on.set(id, [x, y]); return send('touchStart') },
    move: (id, x, y) => { on.set(id, [x, y]); return send('touchMove') },
    up: id => { const [x, y] = on.get(id); on.delete(id); return cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: on.size ? [{ id, x, y }] : [] }) },
    lose: on => page.evaluate(on => {
      window.dropEnds = window.dropEnds || (e => e.stopImmediatePropagation())
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) window[on ? 'addEventListener' : 'removeEventListener'](t, window.dropEnds, true)
    }, on),
    /** Puts the ball in the hands of a point guard, everyone else out of the way, and gives it a moment to settle. */
    give: team => page.evaluate(team => {
      const s = __shell.session.instance.debug().sim
      s.phase = 'live'; s.clock = 200; s.shotClock = 24
      s.court.forEach((five, t) => five.forEach((p, i) => Object.assign(p, { x: (t ? 1 : -1) * (2 + i * 1.5), z: (i - 2) * 2.5, y: 0, vx: 0, vz: 0, vy: 0, act: null })))
      s.give(s.court[team][0])
      s.pickAt = s.time + 60
    }, team),
    me: () => page.evaluate(() => { const s = __shell.session.instance.debug().sim, p = s.controlled; return { id: p.def.id, x: p.x, z: p.z, speed: Math.hypot(p.vx, p.vz), act: p.act, y: p.y, has: s.ball.holder === p, phase: s.phase, possession: s.possession } }),
    labels: () => page.locator('.tbtn').allTextContents(),
    button: async n => { const b = await page.locator('.tbtn').nth(n).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2] },
    // Waits in game time, so a slow machine that drops frames sees the same game.
    wait: ms => page.evaluate(() => __shell.session.instance.debug().sim.time).then(t => page.waitForFunction(until => __shell.session.instance.debug().sim.time >= until, t + ms / 1000)),
  }
  return g
}

for (const [side, team] of [['offence', 0], ['defence', 1]]) {
  test(`on ${side} the stick moves your player and letting go stops them`, async () => {
    const g = await game()
    await g.give(team)
    await g.wait(120)
    await g.down(1, 120, 280); await g.move(1, 120, 210) // up the screen
    // Until you steer, a pass may still hand you a nearer defender, so note who it is once the stick counts.
    await g.wait(60)
    const from = await g.me()
    await g.wait(500)
    const moving = await g.me()
    assert.equal(moving.id, from.id, 'still the same player')
    assert.ok(moving.speed > 2 && moving.z < from.z - 0.5, `moved up the floor at ${moving.speed.toFixed(1)} m/s`)
    await g.up(1)
    await g.wait(450)
    const a = await g.me()
    await g.wait(1500)
    const b = await g.me()
    if (b.id === a.id && b.phase === 'live') {
      assert.ok(b.speed < 0.3, `stands still after letting go (${b.speed.toFixed(2)} m/s)`)
      assert.ok(Math.hypot(b.x - a.x, b.z - a.z) < 0.5, `drifted ${Math.hypot(b.x - a.x, b.z - a.z).toFixed(2)} m`)
    }
    assert.deepEqual(g.errors, [])
    await g.close()
  })
}

test('a lost finger release never leaves your player running', async () => {
  const g = await game()
  await g.give(1)
  await g.wait(120)
  await g.lose(true)
  await g.down(1, 120, 280); await g.move(1, 190, 280)
  await g.wait(400)
  assert.ok((await g.me()).speed > 2)
  await g.up(1)
  await g.lose(false)
  await g.wait(500)
  const a = await g.me()
  await g.wait(1200)
  const b = await g.me()
  if (b.id === a.id && b.phase === 'live') assert.ok(b.speed < 0.3 && Math.hypot(b.x - a.x, b.z - a.z) < 0.5, `still running at ${b.speed.toFixed(2)} m/s`)
  await g.close()
})

test('the buttons say what they do, and do it', async () => {
  const g = await game()
  await g.give(0)
  await g.wait(200)
  assert.deepEqual((await g.labels()).slice(0, 3), ['Shoot', 'Pass', 'Moves'])
  // Pass: the ball goes to a team-mate, who becomes your player.
  const before = await g.me()
  await g.down(1, ...await g.button(1)); await g.wait(60); await g.up(1)
  await g.wait(900)
  const after = await g.me()
  assert.notEqual(after.id, before.id, 'the pass went to someone else')
  // Defence: the labels change, Switch changes player, Block jumps.
  await g.give(1)
  await g.wait(200)
  assert.deepEqual((await g.labels()).slice(0, 3), ['Block', 'Switch', 'Steal'])
  const mine = await g.me()
  await g.down(1, ...await g.button(1)); await g.wait(60); await g.up(1)
  await g.wait(150)
  assert.notEqual((await g.me()).id, mine.id, 'Switch took another player')
  await g.give(1)
  await g.wait(150)
  await g.down(1, ...await g.button(0)); await g.wait(120)
  const up = await g.me()
  await g.up(1)
  assert.ok(up.act === 'block' || up.y > 0, 'Block left the floor')
  assert.deepEqual(g.errors, [])
  await g.close()
})

test('your dunk is shown again in slow motion, the game waits, and any button skips it', async () => {
  const g = await game()
  const dunk = () => g.page.evaluate(() => {
    const s = __shell.session.instance.debug().sim, p = s.court[0][2], random = s.random
    __shell.step(130) // some play on the tape
    s.phase = 'live'; s.clock = 200
    p.def = { ...p.def, dnk: 99 }
    s.court[1].forEach((q, i) => Object.assign(q, { x: 2 + i, z: 4 - i, act: null }))
    Object.assign(p, { x: 8.6, z: 0.4, vx: 4, vz: 0, y: 0, act: null })
    s.give(p); s.pickAt = s.time + 60
    s.random = () => 0.01; s.shootStart(p, true); s.random = random
    return p.act
  })
  const state = n => g.page.evaluate(n => { __shell.step(n); const s = __shell.session.instance.debug().sim; return { time: s.time, score: s.score[0], replay: !document.querySelector('.hn-replay').hidden } }, n)
  assert.equal(await dunk(), 'dunk')
  const a = await state(100)
  assert.ok(a.score >= 2 && a.replay, 'the replay is on after the dunk')
  const b = await state(60)
  assert.ok(b.replay && b.time === a.time, 'the game waits while it plays')
  const c = await state(260)
  assert.ok(!c.replay && c.time > b.time, 'then play carries on')
  // Again, skipped with a button. Replays are spaced out, so let some game time pass first.
  await g.page.evaluate(() => { const s = __shell.session.instance.debug().sim; s.time += 30 })
  assert.equal(await dunk(), 'dunk')
  assert.ok((await state(100)).replay)
  await g.page.evaluate(() => { __shell.press('pass', true); __shell.step(2); __shell.press('pass', false) })
  assert.ok(!(await state(2)).replay, 'a button skipped it')
  assert.deepEqual(g.errors, [])
  await g.close()
})
