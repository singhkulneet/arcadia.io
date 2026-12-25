// Last Straw's two finding games, played through with real taps on a phone held both ways. Needs `npm run dev` first (npm test does it).
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { chromium, devices } from 'playwright'

const FILE = 'file://' + resolve('dist/dev.html')
let browser
before(async () => { browser = await chromium.launch() })
after(async () => { await browser.close() })

const ALL = ['fuse', 'clock', 'pour', 'spark', 'catch', 'echo', 'bluff', 'straw', 'count', 'odd']

async function round(id, viewport, playTurn) {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], viewport })
  const page = await ctx.newPage(), errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(`${FILE}#play=last-straw`)
  await page.waitForFunction(() => window.__shell && __shell.session && __shell.session.running)
  await page.evaluate(off => { const d = __shell.session.saveApi.data; d.off = off; d.count = 2 }, ALL.filter(x => x !== id))
  await page.tap('button.start')
  await page.tap('button:has-text("Everyone ready")')
  for (let turn = 0; turn < 2; turn++) {
    await page.tap('button:has-text("I’ve got it")')
    await page.tap('button:has-text("Start")')
    await page.waitForFunction(() => [...document.querySelectorAll('.ls .grid button')].every(b => b.textContent !== '?'))
    for (const b of await page.$$('.ls .grid button')) { // every tile is on the screen and big enough for a finger
      const r = await b.boundingBox()
      assert.ok(r.width >= 36 && r.height >= 36, `a tile is ${r.width} by ${r.height}`)
      assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.width <= viewport.width && r.y + r.height <= viewport.height, 'a tile is off the screen')
    }
    await playTurn(page, turn)
  }
  await page.waitForSelector('button:has-text("Next round")', { timeout: 8000 })
  const out = await page.evaluate(() => ({ rounds: __shell.session.saveApi.data.rounds, straws: __shell.session.saveApi.data.match.straws, text: document.querySelector('.ls .card').textContent }))
  assert.equal(out.rounds, 1); assert.deepEqual(errors, [])
  await ctx.close()
  return out
}
const tiles = page => page.$$eval('.ls .grid button', bs => bs.map(b => b.textContent))

for (const [name, viewport] of [['sideways', { width: 844, height: 390 }], ['upright', { width: 390, height: 844 }]]) {
  test(`Count Me In, phone ${name}: the numbers go in order, and a wrong tap by the second player costs them the round`, async () => {
    const out = await round('count', viewport, async (page, turn) => {
      const text = await tiles(page), buttons = await page.$$('.ls .grid button')
      if (turn === 1) await buttons[text.indexOf('5')].tap() // out of order: a second added
      for (let v = 1; v <= text.length; v++) await buttons[text.indexOf(String(v))].tap()
    })
    assert.deepEqual(out.straws, [0, 1]); assert.match(out.text, /comes up short/)
  })

  test(`Odd One Out, phone ${name}: three boards each, and a wrong tap by the first player costs them the round`, async () => {
    const out = await round('odd', viewport, async (page, turn) => {
      for (let board = 0; board < 3; board++) {
        await page.waitForFunction(n => document.querySelector('.ls .side p').textContent.includes(`Board ${n}`) || n === 1, board + 1)
        const text = await tiles(page), buttons = await page.$$('.ls .grid button')
        const odd = text.findIndex(t => text.filter(x => x === t).length === 1)
        assert.ok(odd >= 0, `no odd tile in ${text.join('')}`)
        if (turn === 0 && board === 0) await buttons[(odd + 1) % text.length].tap()
        await buttons[odd].tap()
      }
    })
    assert.deepEqual(out.straws, [1, 0])
  })
}
