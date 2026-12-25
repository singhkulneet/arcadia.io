// The four small classics. Needs `npm run dev` first (npm test does it).
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const FILE = 'file://' + resolve('dist/dev.html')
let browser
before(async () => { browser = await chromium.launch() })
after(async () => { await browser.close() })

async function start(id) {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(`${FILE}#play=${id}`)
  await page.waitForFunction(() => window.__shell.session && window.__shell.session.running)
  await page.click('.gameui button.primary')
  return { page, errors }
}

for (const id of ['shardfall', 'glowtail', 'keystone', 'relay-run']) {
  test(`${id} plays from the keyboard without errors`, async () => {
    const { page, errors } = await start(id)
    for (const key of ['Space', 'ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'Space']) { await page.keyboard.press(key); await page.evaluate(() => __shell.step(20)) }
    await page.waitForTimeout(300)
    assert.deepEqual(errors, []); await page.close()
  })
}

test('glowtail: closing a loop around a moth catches it and sheds some tail', async () => {
  const { page, errors } = await start('glowtail')
  const out = await page.evaluate(() => {
    const dev = __shell.session.canvas.dev
    // a ring round (10,5) with one gap, the head about to close it
    const ring = [[9, 5], [9, 6], [10, 6], [11, 6], [11, 5], [11, 4], [10, 4], [10, 3]]
    dev.set(ring, [[10, 5]], 'up')
    __shell.step(12) // head moves to (9,4)
    return dev.get()
  })
  assert.equal(out.moths, 1); assert.ok(out.score >= 100); assert.equal(out.length, 5)
  assert.deepEqual(errors, []); await page.close()
})

test('shardfall: every panel is twelve wide and has something to break', async () => {
  const src = await readFile('src/games/shardfall/index.js', 'utf8')
  const levels = Function(`return ${src.slice(src.indexOf('const LEVELS = ') + 15, src.indexOf('\nfunction layout'))}`)()
  assert.equal(levels.length, 18)
  for (const [i, rows] of levels.entries()) {
    for (const row of rows) assert.match(row, /^[.123spb]{12}$/, `panel ${i + 1}`)
    assert.match(rows.join(''), /[123pb]/)
  }
})

test('keystone: a piece can be held once, then swapped back', async () => {
  const { page, errors } = await start('keystone')
  const shot = () => page.evaluate(() => __shell.session.canvas.toDataURL())
  await page.evaluate(() => __shell.step(150))
  const before = await shot()
  await page.keyboard.down('KeyC'); await page.evaluate(() => __shell.step(1)); await page.keyboard.up('KeyC')
  await page.evaluate(() => __shell.step(1))
  assert.notEqual(await shot(), before)
  assert.deepEqual(errors, []); await page.close()
})

test('shardfall: a clumsy player clears the first panel on Fun, and the ball stays in the frame and under its top speed', async () => {
  const { page, errors } = await start('shardfall')
  const out = await page.evaluate(() => {
    const d = __shell.session.canvas.dev; d.bot(0.5)
    let fastest = 0, outside = 0
    for (let n = 0; n < 600 && d.get().level === 0 && d.get().playing; n++) {
      __shell.step(60)
      for (const b of d.get().balls) { fastest = Math.max(fastest, b.v); if (b.x < 0 || b.x > 640 || b.y < 0) outside++ }
    }
    return { ...d.get(), fastest, outside }
  })
  assert.equal(out.level, 1, 'panel 1 was not cleared'); assert.ok(out.lives >= 3, `only ${out.lives} lives left`)
  assert.equal(out.outside, 0); assert.ok(out.fastest <= out.cap + 1, `ball reached ${out.fastest}`)
  assert.deepEqual(errors, []); await page.close()
})

test('shardfall: the warden on panel 6 can be struck and shattered', async () => {
  const { page, errors } = await start('shardfall')
  const out = await page.evaluate(() => {
    const d = __shell.session.canvas.dev; d.begin(5); d.bot(0.3)
    const first = d.get().warden
    for (let n = 0; n < 900 && d.get().warden && d.get().playing; n++) __shell.step(60)
    return { first, ...d.get() }
  })
  assert.ok(out.first && out.first.hp >= 5); assert.equal(out.warden, null); assert.equal(out.wardens, 1)
  assert.deepEqual(errors, []); await page.close()
})

test('keystone: a sloppy player gets past level 1 of the endless well on Fun', async () => {
  const { page, errors } = await start('keystone')
  const out = await page.evaluate(() => {
    const d = __shell.session.canvas.dev; d.bot(0.3)
    for (let n = 0; n < 2000 && d.get().playing && d.get().level < 1; n++) __shell.step(30)
    return d.get()
  })
  assert.ok(out.level >= 1, 'never reached level 2'); assert.ok(out.playing)
  assert.deepEqual(errors, []); await page.close()
})

test('keystone: every excavation site starts with its relics buried, and the first and the last can be dug out', async () => {
  const { page, errors } = await start('keystone')
  const out = await page.evaluate(() => {
    const d = __shell.session.canvas.dev, sites = []
    for (let s = 0; s < 12; s++) { d.begin(0, s); sites.push([d.get().relics, d.get().rubble]) }
    const play = (s, sloppy) => { d.begin(0, s); d.bot(sloppy); for (let n = 0; n < 1500 && d.get().playing; n++) __shell.step(30); d.bot(-1); return d.get() }
    return { sites, first: play(0, 0.3), last: play(11, 0.05) }
  })
  for (const [relics, rubble] of out.sites) { assert.ok(relics >= 2 && relics <= 5); assert.ok(rubble >= 15) }
  assert.equal(out.first.relics, 0); assert.ok(out.first.stars[0] >= 1); assert.equal(out.first.menu, true)
  assert.equal(out.last.relics, 0); assert.equal(out.last.dug, 12)
  assert.deepEqual(errors, []); await page.close()
})

test('glowtail: heading for the dew is enough to wake the first garden on Fun', async () => {
  const { page, errors } = await start('glowtail')
  const out = await page.evaluate(() => {
    const d = __shell.session.canvas.dev; d.bot(true)
    for (let n = 0; n < 900 && d.get().playing; n++) __shell.step(30)
    return d.get()
  })
  assert.equal(out.garden, 1); assert.equal(out.lit, 1); assert.ok(out.lives >= 1)
  assert.deepEqual(errors, []); await page.close()
})

test('glowtail: a beetle costs a life when bumped, pays when boxed in, and an ember berry burns through thorn and beetle', async () => {
  const { page, errors } = await start('glowtail')
  const out = await page.evaluate(() => {
    const d = __shell.session.canvas.dev, row = [[5, 5], [4, 5], [3, 5], [2, 5], [1, 5]]
    d.begin(0)
    const lives = d.get().lives
    d.set(row, [], 'right', { beetles: [[7, 5]] }); __shell.step(30)
    const bumped = d.get()
    d.begin(0)
    d.set([[9, 5], [9, 6], [10, 6], [11, 6], [11, 5], [11, 4], [10, 4], [10, 3]], [], 'up', { beetles: [[10, 5]] }); __shell.step(12)
    const boxed = d.get()
    d.begin(0)
    d.set(row, [], 'right', { thorns: [[7, 5]], beetles: [[9, 5]], berry: ['ember', 6, 5] }); __shell.step(60)
    return { lives, bumped, boxed, burnt: d.get() }
  })
  assert.equal(out.bumped.lives, out.lives - 1)
  assert.equal(out.boxed.boxed, 1); assert.ok(out.boxed.score >= 300); assert.equal(out.boxed.lives, out.lives)
  assert.equal(out.burnt.thorns, 0); assert.equal(out.burnt.beetles, 0); assert.equal(out.burnt.lives, out.lives); assert.ok(out.burnt.score >= 170)
  assert.deepEqual(errors, []); await page.close()
})
