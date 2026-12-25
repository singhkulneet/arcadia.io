// Neon Apex with real touch events, the way a phone sends them: through the menus, then steering, drifting and
// boosting with thumbs, and letting go. Needs `npm run dev` first (npm test does it).
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { chromium, devices } from 'playwright'

const FILE = 'file://' + resolve('dist/dev.html')
let browser
before(async () => { browser = await chromium.launch() })
after(async () => { await browser.close() })

for (const [name, device, viewport] of [['iPhone', 'iPhone 13', { width: 844, height: 390 }], ['Android', 'Pixel 7', { width: 915, height: 412 }]]) {
  test(`${name}: taps reach a race, thumbs steer, drift and boost, and letting go lets go`, async () => {
    const ctx = await browser.newContext({ ...devices[device], viewport, deviceScaleFactor: 1 })   // one pixel per point keeps the software renderer quick
    const page = await ctx.newPage(), errors = []
    page.on('pageerror', e => errors.push(e.message))
    await page.goto(`${FILE}#play=neon-apex`)
    await page.waitForFunction(() => window.__shell && __shell.session && __shell.session.running)
    // The same taps a first-time player makes: the big button, past the opening scene, Start.
    await page.tap('.na-screen button.go')
    for (let i = 0; i < 6 && await page.locator('.na-screen button:has-text("Skip scene")').count(); i++) await page.tap('.na-screen button:has-text("Skip scene")')
    for (let i = 0; i < 4 && !(await page.locator('.na-screen button:has-text("Start")').count()); i++) await page.tap('.na-screen button.go')
    await page.tap('.na-screen button:has-text("Start")')
    const car = () => page.evaluate(() => { const r = __shell.session.instance.debug.race, p = r.player; return { time: r.time, speed: p.speed, steer: __shell.input.axis('steer'), drifting: p.drifting, boosting: p.boosting, nitro: p.nitro } })
    await page.waitForFunction(() => { const r = __shell.session.instance.debug.race; return r && r.time > 1.2 }, null, { timeout: 60000 })
    // The accelerator is automatic on a touchscreen.
    assert.ok((await car()).speed > 8, 'the car did not set off by itself')

    const cdp = await ctx.newCDPSession(page)
    const touch = (type, points = []) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, n]) => ({ x, y, id: n })) })
    const centre = async label => { const b = await page.locator(`.tbtn:has-text("${label}")`).first().boundingBox(); assert.ok(b, `no ${label} button`); return [b.x + b.width / 2, b.y + b.height / 2] }
    const wait = ms => new Promise(r => setTimeout(r, ms))
    for (const label of ['Drift', 'Nitro', 'Item', 'Brake']) { const [x, y] = await centre(label); assert.ok(x > viewport.width / 2 && x < viewport.width && y > 0 && y < viewport.height, `${label} is off the screen`) }

    // Left thumb down and dragged right: the car steers right. A second thumb holds Drift.
    const lx = viewport.width * 0.2, ly = viewport.height * 0.7
    await touch('touchStart', [[lx, ly, 1]])
    await touch('touchMove', [[lx + 70, ly, 1]])
    await page.waitForFunction(() => __shell.input.axis('steer') > 0.3, null, { timeout: 3000 })
    await page.waitForFunction(() => __shell.session.instance.debug.race.player.speed > 16, null, { timeout: 30000 })
    const drift = await centre('Drift')
    await touch('touchStart', [[lx + 70, ly, 1], [...drift, 2]])
    await page.waitForFunction(() => __shell.session.instance.debug.race.player.drifting, null, { timeout: 3000 })
    // The drift thumb lifts while the steering thumb stays: the drift ends, the steering holds.
    await touch('touchEnd', [[...drift, 2]])
    await page.waitForFunction(() => !__shell.session.instance.debug.race.player.drifting, null, { timeout: 2000 })
    assert.ok((await car()).steer > 0.3, 'steering was dropped with the other thumb')
    // Everything lifts: the wheel centres.
    await touch('touchEnd')
    await wait(300)
    assert.equal((await car()).steer, 0, 'the steering stayed over after the thumb lifted')

    // Nitro: held it burns, released it stops.
    const nitro = await centre('Nitro'), before = (await car()).nitro
    await touch('touchStart', [[...nitro, 3]])
    await page.waitForFunction(() => __shell.session.instance.debug.race.player.boosting, null, { timeout: 3000 })
    await wait(300)
    await touch('touchEnd')
    await page.waitForFunction(() => !__shell.session.instance.debug.race.player.boosting, null, { timeout: 2000 })
    assert.ok((await car()).nitro < before, 'nitro did not burn')

    // Brake slows the car, and lets go.
    const brake = await centre('Brake'), fast = (await car()).speed
    await touch('touchStart', [[...brake, 4]])
    await page.waitForFunction(v => __shell.session.instance.debug.race.player.speed < v - 3, fast, { timeout: 8000 })
    await touch('touchEnd')
    const slow = (await car()).speed
    await page.waitForFunction(v => __shell.session.instance.debug.race.player.speed > v + 2, slow, { timeout: 8000 })
    assert.deepEqual(errors, [])
    await ctx.close()
  })
}
