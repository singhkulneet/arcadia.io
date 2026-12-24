// Real touch events on the two-player games, the way a phone sends them. Needs `npm run dev` first (npm test does it).
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { chromium, devices } from 'playwright'

const FILE = 'file://' + resolve('dist/dev.html')
let browser
before(async () => { browser = await chromium.launch() })
after(async () => { await browser.close() })

async function play(id, viewport, button) {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], viewport })
  const page = await ctx.newPage(), errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(`${FILE}#play=${id}`)
  await page.waitForFunction(() => window.__shell && __shell.session && __shell.session.running)
  await page.tap(`button:has-text("${button}")`)
  const cdp = await ctx.newCDPSession(page)
  const touch = (type, points = []) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, n]) => ({ x, y, id: n })) })
  const held = () => page.evaluate(() => [0, 1].map(p => __shell.session.instance.kit.pointersOf(p).length))
  const playing = () => page.waitForFunction(() => __shell.session.instance.kit.phase === 'play', null, { timeout: 8000 })
  return { ctx, page, errors, touch, held, playing }
}

const WIDE = { width: 844, height: 390 }, TALL = { width: 390, height: 844 }

for (const id of ['glide-rink', 'flick-footy', 'tread-duel', 'rope-tug', 'snap-signal']) {
  test(`${id} hears a finger at each end`, async () => {
    const { ctx, errors, touch, held, playing } = await play(id, WIDE, 'Two players')
    await playing()
    await touch('touchStart', [[200, 200, 1], [640, 200, 2]])
    await new Promise(r => setTimeout(r, 200))
    assert.deepEqual(await held(), [1, 1])
    await touch('touchEnd')
    assert.deepEqual(errors, [])
    await ctx.close()
  })
}

for (const [name, viewport, from, to] of [['sideways', WIDE, [150, 280], [150, 220]], ['upright', TALL, [120, 640], [180, 640]]]) {
  test(`Tread Duel drives and fires by touch, held ${name}, with the thumb down from the countdown`, async () => {
    const { ctx, page, errors, touch, playing } = await play('tread-duel', viewport, 'Play the computer')
    const tank = () => page.evaluate(() => { const t = __shell.session.instance.game.tanks()[0]; return [t.x, t.y] })
    const start = await tank()
    await touch('touchStart', [[...from, 1]])
    await touch('touchMove', [[...to, 1]])
    await playing()
    await new Promise(r => setTimeout(r, 500))
    const moved = await tank()
    assert.ok(Math.hypot(moved[0] - start[0], moved[1] - start[1]) > 40, `the tank stayed at ${moved}`)
    // A second finger shoots while the first keeps steering.
    await touch('touchStart', [[...to, 1], [viewport.width / 2, viewport.height / 2, 2]])
    await page.waitForFunction(() => __shell.session.instance.game.tanks()[0].reload > 0, null, { timeout: 2000 })
    await touch('touchEnd')
    assert.deepEqual(errors, [])
    await ctx.close()
  })
}
