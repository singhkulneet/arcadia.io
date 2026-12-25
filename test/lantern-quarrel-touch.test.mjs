// Lantern Quarrel played with real touch events, the way a phone sends them. Needs `npm run dev` first (npm test does it).
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { chromium, devices } from 'playwright'

const FILE = 'file://' + resolve('dist/dev.html')
let browser
before(async () => { browser = await chromium.launch() })
after(async () => { await browser.close() })
const sleep = ms => new Promise(r => setTimeout(r, ms))

test('the story starts by thumb, and the stick and all three buttons do what they say', async () => {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], viewport: { width: 844, height: 390 } })
  const page = await ctx.newPage(), errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(`${FILE}#play=lantern-quarrel`)
  await page.waitForFunction(() => window.__shell && __shell.session && __shell.session.running)
  const phase = () => page.evaluate(() => __shell.session.instance.gate.phase())
  const me = () => page.evaluate(() => { const p = __shell.session.instance.gate.sim().players[0]; return { x: p.x, vx: p.vx, vy: p.vy, duck: p.duck, ground: p.ground, drawing: p.drawing, arrows: p.arrows.length, boost: p.boost } })
  await page.tap('.lq-actions .primary')
  // the first stage opens with three lines of talk: Next, Next, Begin
  assert.equal(await phase(), 'menu')
  assert.ok(await page.isVisible('.lq-talk'))
  for (let i = 0; i < 3; i++) { await page.tap('.lq-scene .primary'); await sleep(120) }
  assert.equal(await phase(), 'play')
  await page.evaluate(() => { __shell.session.instance.gate.sim().players[0].safe = 99 })
  await sleep(700)

  const cdp = await ctx.newCDPSession(page)
  const touch = (type, points = []) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, n]) => ({ x, y, id: n })) })
  const mid = async sel => { const b = await page.locator(sel).first().boundingBox(); assert.ok(b, sel); return [b.x + b.width / 2, b.y + b.height / 2] }
  const stick = await mid('.touch .tzone'), button = name => mid(`.touch .tbtn:has-text("${name}")`)
  const [shoot, jump, dash] = [await button('Shoot'), await button('Jump'), await button('Dash')]

  // straight down crouches; letting go stands up and stays put
  await touch('touchStart', [[...stick, 1]]); await touch('touchMove', [[stick[0], stick[1] + 55, 1]])
  await sleep(250)
  assert.ok((await me()).duck, 'pulling the stick down did not crouch')
  await touch('touchEnd')
  await sleep(250)
  let p = await me()
  assert.ok(!p.duck && Math.abs(p.vx) < 5, `still crouching or moving after letting go: ${JSON.stringify(p)}`)

  // right runs; dash then jump, with the stick still held, makes the long leap
  await touch('touchStart', [[...stick, 1]]); await touch('touchMove', [[stick[0] + 55, stick[1], 1]])
  await sleep(250)
  assert.ok((await me()).vx > 150, 'pushing the stick right did not run')
  const held = [stick[0] + 55, stick[1], 1]
  // The jump has to come within a third of a second of the dash, which a busy machine can miss, so it may try again.
  let leapt = false
  for (let tries = 0; tries < 4 && !leapt; tries++) {
    await page.waitForFunction(() => { const p = __shell.session.instance.gate.sim().players[0]; return p.ground && p.dashRest <= 0 }, null, { timeout: 4000 })
    await touch('touchStart', [held, [...dash, 2]]); await touch('touchEnd', [[...dash, 2]])
    await touch('touchStart', [held, [...jump, 3]])
    leapt = await page.waitForFunction(() => __shell.session.instance.gate.sim().players[0].boost > 0, null, { timeout: 700 }).then(() => true, () => false)
    await touch('touchEnd', [[...jump, 3]])
  }
  assert.ok(leapt, 'dash then jump did not make the long leap')
  await touch('touchEnd')
  await page.waitForFunction(() => { const p = __shell.session.instance.gate.sim().players[0]; return p.ground && Math.abs(p.vx) < 5 }, null, { timeout: 4000 })

  // hold Shoot to draw, let go to loose
  const before = (await me()).arrows
  await touch('touchStart', [[...shoot, 4]]); await sleep(250)
  assert.ok((await me()).drawing, 'holding Shoot did not draw the bow')
  await touch('touchEnd'); await sleep(150)
  p = await me()
  assert.ok(!p.drawing && p.arrows === before - 1, `letting go of Shoot did not loose: ${JSON.stringify(p)}`)
  assert.deepEqual(errors, [])
  await ctx.close()
})
