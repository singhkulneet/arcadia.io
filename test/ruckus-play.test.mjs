// Ruckus Isles as a person plays it on a phone: through the story screens by tapping, then a real fight with real fingers.
// Needs `npm run dev` first (npm test does it).
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { chromium, devices } from 'playwright'

let browser
before(async () => { browser = await chromium.launch() })
after(async () => { await browser.close() })

async function phone() {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 })
  const page = await ctx.newPage(), errors = []
  page.setDefaultTimeout(15000)
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  await page.goto('file://' + resolve('dist/dev.html') + '#play=ruckus-isles&quality=saver')
  await page.waitForFunction(() => window.__shell && __shell.session && __shell.session.running && __shell.session.instance, null, { timeout: 45000 })
  const cdp = await ctx.newCDPSession(page), on = new Map()
  const send = type => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...on].map(([id, [x, y]]) => ({ id, x, y })) })
  return {
    page, errors, close: () => ctx.close(),
    down: (id, x, y) => { on.set(id, [x, y]); return send('touchStart') },
    move: (id, x, y) => { on.set(id, [x, y]); return send('touchMove') },
    up: id => { const [x, y] = on.get(id); on.delete(id); return cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: on.size ? [{ id, x, y }] : [] }) },
    me: () => page.evaluate(() => { const f = __shell.session.instance.debug.match.fighters[0]; return { x: f.x, vx: f.vx, state: f.state, grounded: f.grounded } }),
    phase: () => page.evaluate(() => __shell.session.instance.debug.phase),
    lose: on => page.evaluate(on => {
      window.dropEnds = window.dropEnds || (e => e.stopImmediatePropagation())
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) window[on ? 'addEventListener' : 'removeEventListener'](t, window.dropEnds, true)
    }, on),
  }
}

test('touch: the story opens the first tour match, and the stick moves and stops the fighter even when a release is lost', { timeout: 120000 }, async () => {
  const g = await phone(), { page } = g
  await page.tap('button:has-text("Isle Tour")')
  await page.tap('button:has-text("First flight")')
  await page.tap('button:has-text("Start match")')
  // The story: a chapter card and one line at a time.
  await page.waitForSelector('.ri-chapter:has-text("First flight")')
  const first = await page.textContent('.ri-line p')
  await page.tap('button:has-text("Next")')
  assert.notEqual(await page.textContent('.ri-line p'), first, 'Next shows the next line')
  await page.tap('button:has-text("Next")'); await page.tap('button:has-text("Next")')
  assert.match(await page.textContent('.ri-line p'), /\(you\)/, 'your own fighter has the last word')
  await page.tap('button:has-text("Fight")')
  await page.waitForFunction(() => __shell.session.instance.debug.phase === 'fight')
  // Keep the rival out of it so only the thumb moves us.
  await page.evaluate(() => { const m = __shell.session.instance.debug.match; m.fighters[1].stocks = 9; setInterval(() => { const r = m.fighters[1]; r.x = 7.5; r.vx = r.kx = 0; r.invuln = 99 }, 16); m.fighters[0].invuln = 9999 })
  for (let round = 0; round < 3; round++) {
    const dir = round % 2 ? -1 : 1
    await g.lose(round > 0)
    const start = (await g.me()).x
    await g.down(1, 120, 280); await g.move(1, 120 + dir * 80, 280); await page.waitForTimeout(450)
    const moved = (await g.me()).x - start
    assert.ok(moved * dir > 1, `round ${round + 1}: pushed ${dir > 0 ? 'right' : 'left'} and moved ${moved.toFixed(2)}`)
    await g.up(1); await page.waitForTimeout(350)
    const a = await g.me(); await page.waitForTimeout(250); const b = await g.me()
    assert.ok(Math.abs(b.x - a.x) < 0.05 && Math.abs(b.vx) < 0.05, `round ${round + 1}: let go and stopped (still moving ${(b.x - a.x).toFixed(2)})`)
    assert.equal(b.state, 'idle')
    await g.lose(false)
  }
  // Attack and Jump under the right thumb.
  const tapOn = async label => { const b = await page.locator('.tbtn', { hasText: label }).boundingBox(); await g.down(5, b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(60); const s = (await g.me()).state; await g.up(5); return s }
  assert.equal(await tapOn('Attack'), 'attack')
  await page.waitForTimeout(600)
  await tapOn('Jump'); await page.waitForTimeout(120)
  assert.equal((await g.me()).grounded, false, 'Jump leaves the ground')
  assert.deepEqual(g.errors, []); await g.close()
})

test('the last tour match ends with the ending, then the results with the closing line', { timeout: 120000 }, async () => {
  const g = await phone(), { page } = g
  await page.evaluate(() => __shell.session.instance.debug.startTour(15))
  await page.tap('button:has-text("Skip")')
  await page.waitForFunction(() => __shell.session.instance.debug.phase === 'fight')
  const names = await page.evaluate(() => __shell.session.instance.debug.match.fighters.map(f => [f.def.id, f.giant, f.shade]))
  assert.deepEqual(names[1], [names[0][0], true, true], 'the Hush wears your own shape')
  await page.evaluate(() => { const m = __shell.session.instance.debug.match; m.fighters[1].stocks = 1; m.fighters[1].x = 99 })
  await page.waitForSelector('.ri-chapter:has-text("Bare Summit")', { timeout: 20000 })
  for (let i = 0; i < 3; i++) await page.tap('button:has-text("Next")')
  await page.tap('button:has-text("Continue")')
  await page.waitForSelector('.ri-result:has-text("The isles ring again")')
  assert.ok(await page.locator('.ri-quote').count(), 'the closing line is on the results')
  assert.deepEqual(g.errors, []); await g.close()
})

test('touch: a chime run from the Challenges screen counts down, ends when the last chime rings and keeps the best', { timeout: 120000 }, async () => {
  const g = await phone(), { page } = g
  await page.tap('button:has-text("Challenges")')
  await page.tap('button:has-text("Meadow chimes")')
  await page.tap('button:has-text("Start")')
  await page.waitForFunction(() => __shell.session.instance.debug.phase === 'fight')
  await page.waitForSelector('.ri-count:has-text("10 chimes left")')
  // Ring nine by hand of the test, and the last one with a real tap on Attack.
  await page.evaluate(() => { const m = __shell.session.instance.debug.match, f = m.fighters[0]; m.targets.forEach((t, i) => { if (i) t.alive = false }); f.x = m.targets[0].x + 1; f.y = 0; f.facing = -1; f.vx = 0 })
  await page.waitForSelector('.ri-count:has-text("1 chime left")')
  const b = await page.locator('.tbtn', { hasText: 'Attack' }).boundingBox()
  await g.down(1, b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(80); await g.up(1)
  await page.waitForSelector('.ri-result:has-text("All ten in")', { timeout: 20000 })
  assert.match(await page.textContent('.ri-result'), /points/)
  await page.tap('button:has-text("Menu")'); await page.tap('button:has-text("Challenges")')
  assert.match(await page.textContent('button:has-text("Meadow chimes")'), /Best: \d+ points/)
  assert.deepEqual(g.errors, []); await g.close()
})

test('Echo rush counts the echoes scattered, ends with your last life and keeps the best', { timeout: 120000 }, async () => {
  const g = await phone(), { page } = g
  await page.tap('button:has-text("Challenges")')
  await page.tap('button:has-text("Echo rush")')
  await page.tap('button:has-text("Start")')
  await page.waitForFunction(() => __shell.session.instance.debug.phase === 'fight')
  const d = f => page.evaluate(f)
  assert.deepEqual(await d(() => __shell.session.instance.debug.match.fighters.map(f => [f.human, f.shade, f.frail])), [[true, false, 1], [false, true, 2.4], [false, true, 2.4], [false, true, 2.4]])
  await d(() => { const m = __shell.session.instance.debug.match; m.fighters[0].invuln = 600; m.fighters[1].x = 60; m.fighters[2].x = -60 })
  await page.waitForSelector('.ri-count:has-text("Echoes scattered: 2")')
  await d(() => { const m = __shell.session.instance.debug.match; m.fighters[0].stocks = 1; m.fighters[0].invuln = 0; m.fighters[0].x = 60 })
  await page.waitForSelector('.ri-result:has-text("2 echoes scattered")', { timeout: 20000 })
  await page.tap('button:has-text("Menu")'); await page.tap('button:has-text("Challenges")')
  assert.match(await page.textContent('button:has-text("Echo rush")'), /Best: 2 echoes/)
  assert.deepEqual(g.errors, []); await g.close()
})
