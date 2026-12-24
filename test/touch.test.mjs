// The on-screen stick and buttons, with real fingers as a phone sends them. A finger's end can go missing on a phone,
// and nothing may stay pressed when it does. Needs `npm run dev` first (npm test does it).
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { chromium, devices } from 'playwright'

let browser
before(async () => { browser = await chromium.launch() })
after(async () => { await browser.close() })

/** A running game with fingers: down(id, x, y), move(id, x, y), up(id). Reads the stick's axis and held actions. */
async function play(game = 'sandbox') {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 })
  const page = await ctx.newPage(), errors = []
  page.setDefaultTimeout(10000)
  page.on('pageerror', e => errors.push(e.message))
  await page.goto('file://' + resolve('dist/dev.html') + `#play=${game}&quality=saver`)
  await page.waitForFunction(() => window.__shell && __shell.session && __shell.session.running)
  const cdp = await ctx.newCDPSession(page), on = new Map()
  const send = type => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...on].map(([id, [x, y]]) => ({ id, x, y })) })
  return {
    page, errors, close: () => ctx.close(),
    down: (id, x, y) => { on.set(id, [x, y]); return send('touchStart') },
    move: (id, x, y) => { on.set(id, [x, y]); return send('touchMove') },
    up: id => { const [x, y] = on.get(id); on.delete(id); return cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: on.size ? [{ id, x, y }] : [] }) }, // names the finger that lifts
    axes: () => page.evaluate(() => Object.values(__shell.input.touchAxes).map(v => Math.round(v * 100) / 100 || 0)),
    held: () => page.evaluate(() => [...__shell.input.touchDown].filter(([, n]) => n > 0).map(([a]) => a)),
    button: async n => { const b = await page.locator('.tbtn').nth(n).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2] },
    /** Loses the end of every finger lifted from now on, the way a phone sometimes does. */
    lose: on => page.evaluate(on => {
      window.dropEnds = window.dropEnds || (e => e.stopImmediatePropagation())
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) window[on ? 'addEventListener' : 'removeEventListener'](t, window.dropEnds, true)
    }, on),
  }
}
const still = axes => axes.every(v => v === 0)
const right = axes => axes.some(v => v > 0.9)

test('the stick lets go when its finger lifts, whatever the other fingers do', async () => {
  const g = await play(), b = await g.button(0)
  await g.down(1, 120, 280); await g.move(1, 200, 280); assert.ok(right(await g.axes()))
  await g.down(2, ...b); assert.equal((await g.held()).length, 1)
  await g.up(1); assert.ok(still(await g.axes()), 'the stick is back in the middle'); assert.equal((await g.held()).length, 1, 'the button is still held')
  await g.down(3, 120, 280); await g.move(3, 200, 280); await g.up(2); assert.ok(right(await g.axes())); assert.deepEqual(await g.held(), [])
  await g.up(3); assert.ok(still(await g.axes())); assert.deepEqual(g.errors, []); await g.close()
})

test('a lost release never leaves the stick or a button stuck', async () => {
  const g = await play(), b = await g.button(0)
  await g.lose(true)
  await g.down(1, 120, 280); await g.move(1, 200, 280); await g.down(2, ...b); await g.up(1)
  assert.ok(still(await g.axes()), 'the stick let go'); assert.equal((await g.held()).length, 1)
  await g.up(2); assert.deepEqual(await g.held(), [], 'the button let go')
  await g.lose(false)
  await g.down(3, 150, 250); await g.move(3, 230, 250); assert.ok(right(await g.axes()), 'a new thumb steers at once')
  await g.up(3); assert.ok(still(await g.axes())); await g.close()
})

test('a second finger on the stick side takes over when the first one lifts', async () => {
  const g = await play()
  await g.down(1, 120, 280); await g.move(1, 200, 280); await g.down(2, 60, 200); assert.ok(right(await g.axes()), 'the first finger keeps the stick')
  await g.up(1); assert.ok(still(await g.axes())); await g.move(2, 140, 200); assert.ok(right(await g.axes()))
  await g.up(2); assert.ok(still(await g.axes())); await g.close()
})

test('changing the controls under a held thumb keeps the stick working', async () => {
  const g = await play()
  await g.down(1, 120, 280); await g.move(1, 200, 280)
  await g.page.evaluate(() => __shell.session.setControls(__shell.session.controlsName))
  assert.ok(right(await g.axes()), 'still steering without lifting')
  await g.up(1); assert.ok(still(await g.axes())); await g.close()
})

test('pausing with a thumb on the stick lets go, and it works after', async () => {
  const g = await play()
  await g.down(1, 120, 280); await g.move(1, 200, 280); await g.page.evaluate(() => __shell.input.onPause()); await g.page.waitForSelector('.pause')
  assert.ok(still(await g.axes())); await g.up(1)
  await g.page.click('.pause button >> text=Resume'); await g.page.waitForFunction(() => __shell.session.running); assert.ok(still(await g.axes()))
  await g.down(2, 120, 280); await g.move(2, 200, 280); assert.ok(right(await g.axes())); await g.up(2); assert.ok(still(await g.axes())); await g.close()
})

for (const [game, set, x] of [['ruckus-isles', 'fight', 'x'], ['hardwood-nights', 'play', 'moveX']]) {
  test(`${game}: the stick and buttons let go when a release is lost and a label changes`, async () => {
    const g = await play(game)
    await g.page.evaluate(set => { __shell.session.stopLoop(); __shell.session.setControls(set) }, set)
    const b = await g.button(0), axis = () => g.page.evaluate(x => { __shell.input.sample(); return __shell.input.axis(x) }, x)
    for (let i = 0; i < 4; i++) {
      await g.lose(true)
      await g.down(1, 120, 280); await g.move(1, i % 2 ? 40 : 200, 280); assert.ok(Math.abs(await axis()) > 0.9, `push ${i + 1} steers`)
      await g.down(2, ...b); assert.equal((await g.held()).length, 1)
      await g.page.evaluate(() => { document.querySelector('.tbtn').textContent = 'Other' })
      if (i > 1) { await g.up(2); assert.deepEqual(await g.held(), []); await g.up(1) } else { await g.up(1); assert.equal(await axis(), 0, 'the stick let go'); await g.up(2) }
      assert.equal(await axis(), 0); assert.deepEqual(await g.held(), []); await g.lose(false)
    }
    assert.deepEqual(g.errors, []); await g.close()
  })
}
