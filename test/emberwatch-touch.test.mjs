// Emberwatch with real touch events on phone-sized screens: the story, building from all eight cards, upgrading,
// sending Cinder and landing a Flare. Needs `npm run dev` first (npm test does it).
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { chromium, devices } from 'playwright'

const FILE = 'file://' + resolve('dist/dev.html')
let browser
before(async () => { browser = await chromium.launch() })
after(async () => { await browser.close() })

for (const [name, device, viewport] of [['iPhone', 'iPhone 13', { width: 844, height: 390 }], ['small iPhone', 'iPhone SE', { width: 667, height: 375 }], ['Android', 'Pixel 7', { width: 915, height: 412 }]]) {
  test(`${name}: taps tell the story, build, upgrade, send the fox and land a flare`, async () => {
    const ctx = await browser.newContext({ ...devices[device], viewport })
    const page = await ctx.newPage(), errors = []
    page.on('pageerror', e => errors.push(e.message))
    await page.goto(`${FILE}#play=emberwatch`)
    await page.waitForFunction(() => window.__shell && __shell.session && __shell.session.running)
    const state = f => page.evaluate(f)
    const button = text => page.locator('button', { hasText: text }).first()
    await button('Pine Pass').tap()
    // the first watch opens with the story, one line a tap
    let lines = 0
    while (await state(() => __shell.session.instance.gate.phase()) === 'menu') { assert.ok(++lines < 6, 'the intro ends'); await page.locator('button.go').tap() }
    assert.ok(lines >= 2, 'the story was shown')
    const at = async (x, y) => { const p = await page.evaluate(([x, y]) => { const b = __shell.session.instance.gate.box(); return [b.x + x * b.s, b.y + y * b.s] }, [x, y]); await page.touchscreen.tap(p[0], p[1]); await page.waitForTimeout(60) }
    const towers = () => state(() => __shell.session.instance.gate.watch().towers.map(t => [t.type, t.x, t.y, t.level]))

    // every card is on the screen, big enough for a thumb, and builds its tower
    await state(() => { __shell.session.instance.gate.watch().embers = 5000 })
    const spots = [[1, 2], [3, 2], [5, 3], [6, 4], [7, 4], [9, 3], [11, 3], [13, 4]].map(([x, y]) => [x + 0.5, y + 0.5]) // the middle of free patches on Pine Pass
    await at(...spots[0])
    const cards = await page.locator('.ew-card').evaluateAll(els => els.map(e => { const r = e.getBoundingClientRect(); return [r.left, r.right, r.width, r.height] }))
    assert.equal(cards.length, 8)
    for (const [l, r, w, h] of cards) assert.ok(l >= 0 && r <= viewport.width && w >= 36 && h >= 36, `card ${l | 0}..${r | 0} ${w | 0}x${h | 0}`)
    await at(...spots[0]) // a second tap on the patch closes the cards
    assert.equal(await page.locator('.ew-card').count(), 0)
    for (let i = 0; i < 8; i++) { await at(...spots[i]); await page.locator('.ew-card').nth(i).tap(); await button('Build').tap() }
    assert.deepEqual((await towers()).map(t => t[0]), ['brazier', 'kiln', 'bell', 'coil', 'lens', 'ballista', 'lantern', 'hive'])

    // tap a tower: upgrade it to a final form and then kindle it
    await at(...spots[5])
    await button('Upgrade').tap(); await button('Upgrade').tap(); await button('Skewer').tap(); await button('Kindle').tap()
    assert.deepEqual((await towers())[5], ['ballista', 9, 3, 5])
    await button('✕').tap()

    // Fox, then a tap, sends Cinder there
    await button('Fox').tap(); await at(8.5, 5.2)
    assert.deepEqual(await state(() => { const f = __shell.session.instance.gate.watch().fox; return [f.tx, f.ty].map(n => Math.round(n * 2) / 2) }), [8.5, 5])

    // start the wave, then Flare and a tap burns what is on the trail
    await button('Start wave').tap()
    await page.waitForFunction(() => __shell.session.instance.gate.watch().foes.length > 0)
    const foe = await state(() => { const e = __shell.session.instance.gate.watch().foes[0]; return [e.x, e.y] })
    await button('Flare').tap(); await at(...foe)
    assert.ok(await state(() => __shell.session.instance.gate.watch().flareWait > 0), 'the flare landed')
    assert.deepEqual(errors, [])
    await ctx.close()
  })
}
