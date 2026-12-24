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
