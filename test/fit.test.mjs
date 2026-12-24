// Every shell menu at every screen size: nothing off the screen, under the notch or cut off. Needs `npm run dev` first (npm test does it).
import { test, describe, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { chromium } from 'playwright'
import { misfits, openAt, SCREENS } from './fit.mjs'

const FILE = 'file://' + resolve('dist/dev.html')
let browser
before(async () => { browser = await chromium.launch() })
after(async () => { await browser.close() })

describe('everything fits', { concurrency: 4 }, () => { for (const name of Object.keys(SCREENS)) test(name, async () => {
  const { ctx, page, inset } = await openAt(browser, FILE, name), bad = []
  page.setDefaultTimeout(8000)
  const look = async where => {
    await page.waitForTimeout(60)
    if (process.env.SHOTS) await page.screenshot({ path: `/tmp/fit-${name}-${where}.png`.replaceAll(' ', '_') })
    for (const x of await page.evaluate(misfits, { inset })) bad.push(`${where}: ${x}`)
  }
  const sheet = async (where, open) => { await page.click(open); await page.waitForSelector('.sheet'); await look(where); await page.keyboard.press('Escape') }
  await page.evaluate(() => {
    const data = { tour: 7, best: [], wins: 1234, fights: 2345, kos: 98765 }, long = 'Tour 7/10, 1234 wins, 98765 knockouts'
    for (const slot of ['auto', '1', '2']) __shell.S.writeSave('ruckus-isles', slot, { data: { ...data, kos: slot === 'auto' ? 98766 : 98765 }, summary: long, name: slot === 'auto' ? '' : 'A name as long as they can get', playSeconds: 360000, step: 5, difficulty: 'hard' })
  })
  await page.reload(); await look('menu')
  await page.click('[data-id=ruckus-isles].window'); await page.click('.heart'); await look('chosen game')
  for (const what of ['.info [aria-label=Harder]', '[data-id=ruckus-isles].window']) assert.ok(await page.evaluate(what => { const e = document.querySelector(what), r = e.getBoundingClientRect(), p = e.closest('.info, .windows').getBoundingClientRect(); return r.bottom <= p.bottom + 1 && r.top >= p.top - 1 }, what), `${what} shows without scrolling`)
  await sheet('saves', '.actions >> text=Saves')
  await page.click('.actions >> text=New game'); await look('question'); await page.keyboard.press('Escape')
  await page.click(await page.isVisible('.info .line') ? '.info .line' : 'button[aria-label=Progress]'); await look('game progress')
  await page.evaluate(() => document.querySelectorAll('.gamebox').forEach(d => { d.open = true })); await look('all progress'); await page.keyboard.press('Escape')
  await sheet('settings', 'button[aria-label=Settings]'); await sheet('sync', '[aria-label^="Sync."]'); await sheet('offline', '.sign >> nth=0'); await sheet('changes', '.menu > .version button')
  await page.evaluate(() => __shell.openInstall()); await look('install'); await page.keyboard.press('Escape')
  await page.click('.window:last-child'); await page.click('.big'); await page.waitForFunction(() => __shell.session && __shell.session.running)
  await page.keyboard.press('Escape'); await page.waitForSelector('.pause'); await look('pause'); if (await page.locator('.pause summary').count()) { await page.click('.pause summary'); await look('pause with controls') }
  // Back in the menu with no game chosen, the button that carries on with the last game is there at every size.
  await page.evaluate(() => { __shell.S.writeSave(__shell.session.game.id, 'auto', { data: __shell.session.game.newSave(), summary: 'A long line about how far you got in this game so far', name: '', playSeconds: 60 }) })
  await page.reload(); await page.waitForSelector('.idle .primary'); await look('carry on')
  assert.deepEqual(bad, []); await ctx.close()
}) })
