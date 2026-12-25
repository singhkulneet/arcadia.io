// Crown Yards on a phone, with real touch events: the buttons change with the moment, letting go stops the player, and both ways out work.
// Needs `npm run dev` first (npm test does it).
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { chromium, devices } from 'playwright'

const FILE = 'file://' + resolve('dist/dev.html')
let browser
before(async () => { browser = await chromium.launch() })
after(async () => { await browser.close() })

async function open() {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], viewport: { width: 844, height: 390 } })
  const page = await ctx.newPage(), errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  await page.goto(`${FILE}#play=crown-yards`)
  await page.waitForFunction(() => window.__shell && __shell.session && __shell.session.running)
  const cdp = await ctx.newCDPSession(page)
  const touch = (type, points = []) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, n]) => ({ x, y, id: n })) })
  const set = () => page.evaluate(() => __shell.session.controlsName)
  const buttons = () => page.evaluate(() => [...__shell.session.touchRoot.querySelectorAll('.tbtn')].filter(e => e.checkVisibility()).map(e => e.textContent))
  const state = want => page.waitForFunction(w => __shell.session.instance.peek().state === w, want, { timeout: 15000 })
  /** Starts a quick game with the ball where the test wants it. */
  const kickOff = async change => {
    await page.tap('button:has-text("Quick game")'); await page.tap('button:has-text("Kick off")')
    await page.evaluate(c => Object.assign(__shell.session.instance.peek().match, { phase: 'play', ball: 40, down: 1, toGo: 10 }, c), change)
    await state('call')
  }
  const sleep = ms => page.waitForTimeout(ms)
  /** Stops the clock and plays n sixtieths of a second, so the test doesn't depend on how fast this machine draws. */
  const step = n => page.evaluate(n => __shell.step(n), n)
  return { ctx, page, errors, touch, set, buttons, state, kickOff, sleep, step }
}

test('crown yards: on offense the buttons follow the play, from the snap to the throw to the catch to the run', async () => {
  const { ctx, page, errors, touch, set, buttons, state, kickOff, step } = await open()
  await kickOff({ poss: 0 })
  assert.ok(await page.locator('.cy-play.tip').count() === 1, 'the coach marks one play')
  await page.tap('button:has-text("Deep passes")'); await page.tap('button:has-text("Four Rockets")')
  await state('presnap')
  assert.deepEqual(await buttons(), ['Snap', 'Plays'])
  await page.tap('.tbtn:has-text("Snap")')
  await state('live'); await step(50)
  assert.equal(await set(), 'pass')
  assert.deepEqual(await buttons(), ['A', 'B', 'X', 'Y', 'Z', 'Toss'])
  // throw by tapping the receiver himself, not his button
  const at = await page.evaluate(() => { const r = [...document.querySelectorAll('.cy-tag')].find(e => !e.hidden && e.textContent === 'A').getBoundingClientRect(); return [r.x + 13, r.y + 36] })
  await touch('touchStart', [[...at, 1]]); await step(3); await touch('touchEnd'); await step(3)
  assert.ok(await page.evaluate(() => !!__shell.session.instance.peek().play.ball.flight), 'a tap on the receiver throws to him')
  assert.equal(await page.evaluate(() => __shell.session.instance.peek().play.ball.flight.to), 7)
  assert.equal(await set(), 'chase')
  assert.deepEqual(await buttons(), ['Catch', 'Sprint'])
  const box = await page.locator('.tbtn:has-text("Catch")').boundingBox()
  await touch('touchStart', [[box.x + box.width / 2, box.y + box.height / 2, 2]]); await step(2); await touch('touchEnd')
  assert.ok(await page.evaluate(() => __shell.session.instance.peek().play.control.grab > 0), 'the Catch button makes the receiver go up for it')
  for (let i = 0; i < 40 && await page.evaluate(() => __shell.session.instance.peek().state) === 'live'; i++) await step(30)
  assert.equal(await page.evaluate(() => __shell.session.instance.peek().state), 'whistle')
  assert.deepEqual(errors, [])
  await ctx.close()
})

test('crown yards: a runner goes where the stick says and stops when the thumb lifts, even if the release is lost', async () => {
  const { ctx, page, errors, touch, set, buttons, state, kickOff, step } = await open()
  const sleep = ms => step(Math.round(ms * 0.06))
  await kickOff({ poss: 0 })
  await page.tap('button:has-text("Runs")'); await page.tap('button:has-text("Toss Wide")')
  await state('presnap'); await page.tap('.tbtn:has-text("Snap")'); await state('live')
  for (let i = 0; i < 30 && !await page.evaluate(() => { const p = __shell.session.instance.peek().play; return p.ball.holder && p.ball.holder.i === 1 }); i++) await step(4)
  await step(2)
  assert.equal(await set(), 'run')
  assert.deepEqual(await buttons(), ['Juke', 'Sprint', 'Stiff arm', 'Dive'])
  // freeze the defense so the run lasts, then push the stick left and back
  await page.evaluate(() => { for (const q of __shell.session.instance.peek().play.players) if (q.team === 1) { q.state = 'down'; q.hold = 99 } })
  const runner = () => page.evaluate(() => { const h = __shell.session.instance.peek().play.ball.holder; return h && { x: h.x, y: h.y, v: Math.hypot(h.vx, h.vy) } })
  const a = await runner()
  await touch('touchStart', [[120, 300, 1]]); await touch('touchMove', [[60, 330, 1]])
  await sleep(700)
  const b = await runner()
  assert.ok(b.x < a.x - 1.5 && b.v > 3, `the runner follows the thumb (${a.x.toFixed(1)} to ${b.x.toFixed(1)})`)
  await touch('touchEnd')
  await sleep(700)
  const c = await runner()
  assert.ok(c.v < 0.5, `letting go stops him (speed ${c.v.toFixed(2)})`)
  // a second thumb gets a fresh stick
  await touch('touchStart', [[120, 300, 2]]); await touch('touchMove', [[120, 240, 2]])
  await sleep(600)
  const d = await runner()
  assert.ok(d.y > c.y + 1.5, 'and the next push moves him again')
  await touch('touchEnd')
  assert.deepEqual(errors, [])
  await ctx.close()
})

test('crown yards: on defense the buttons are Tackle, Sprint and Swap, Tackle works without the stick, and kicks get a Kick button', async () => {
  const { ctx, page, errors, touch, set, buttons, state, kickOff, sleep, step } = await open()
  await kickOff({ poss: 1 })
  await page.tap('.cy-play.tip')
  await state('presnap')
  assert.deepEqual(await buttons(), ['Swap'])
  await state('live'); await step(2)
  assert.equal(await set(), 'defend')
  const names = await buttons()
  assert.ok(/Tackle|Swat/.test(names[0]) && /Sprint|Rush/.test(names[1]) && names[2] === 'Swap', names.join())
  await step(15)
  const big = await page.locator('.tbtn').first().boundingBox()
  await touch('touchStart', [[big.x + big.width / 2, big.y + big.height / 2, 1]]); await step(2); await touch('touchEnd')
  assert.ok(await page.evaluate(() => { const c = __shell.session.instance.peek().play.control; return c.state === 'dive' || c.jump > 0 || c.cool > 0 }), 'the big button dives or jumps straight away')
  // fourth down for the person next: the kick has its own button and its own words
  for (let i = 0; i < 80 && await page.evaluate(() => __shell.session.instance.peek().state) !== 'whistle'; i++) await step(15)
  await page.evaluate(() => Object.assign(__shell.session.instance.peek().match, { poss: 0, phase: 'play', ball: 75, down: 4, toGo: 8, clock: 100 }))
  await page.evaluate(() => __shell.session.startLoop())
  await state('call')
  await page.tap('button:has-text("Field goal")')
  await state('kick')
  assert.equal(await set(), 'kick')
  await sleep(200)
  assert.deepEqual(await buttons(), ['Aim'])
  await page.tap('.tbtn'); await sleep(200)
  assert.deepEqual(await buttons(), ['Kick!'])
  assert.deepEqual(errors, [])
  await ctx.close()
})

test('crown yards: both ways out work by touch', async () => {
  const { ctx, page, errors, state, kickOff, sleep } = await open()
  // from the title
  await page.tap('button:has-text("Back to menu")')
  await page.waitForFunction(() => !__shell.session, null, { timeout: 5000 })
  assert.equal(await page.locator('canvas').count(), 0, 'the game is gone')
  // from the middle of a game: pause, leave the game, then leave Crown Yards
  await page.evaluate(() => __shell.start('crown-yards', null))
  await page.waitForFunction(() => __shell.session && __shell.session.running)
  await kickOff({ poss: 0 })
  await page.tap('.pausebtn')
  await page.tap('button:has-text("Leave this game")')
  await sleep(300)
  await page.tap('button:has-text("Resume")').catch(() => {})
  await page.waitForSelector('button:has-text("Back to the game")')
  await page.tap('.cy-card button:has-text("Back to menu")')
  await page.waitForFunction(() => !__shell.session, null, { timeout: 5000 })
  assert.deepEqual(errors, [])
  await ctx.close()
})
