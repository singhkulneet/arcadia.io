// The two-player games against the computer: how skill is read, and the rival ladder. Needs `npm run dev` first (npm test does it).
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { chromium } from 'playwright'
import { atSkill, rivalSkill, RUNGS } from '../src/games/_duel/kit.js'

const FILE = 'file://' + resolve('dist/dev.html')
let browser
before(async () => { browser = await chromium.launch() })
after(async () => { await browser.close() })

test('the computer reads its tuning at any skill: rows at whole steps, blends between, whole numbers kept whole', () => {
  const rows = [{ speed: 1.5, tries: 14, bank: false, name: 'a' }, { speed: 2, tries: 60, bank: false, name: 'b' }, { speed: 4, tries: 220, bank: true, name: 'c' }]
  for (const i of [0, 1, 2]) assert.deepEqual(atSkill(rows, i), rows[i])
  assert.deepEqual(atSkill(rows, 0.5), { speed: 1.75, tries: 37, bank: false, name: 'a' })
  assert.deepEqual(atSkill(rows, 1.5), { speed: 3, tries: 140, bank: false, name: 'b' })
  assert.ok(Math.abs(atSkill([0, 0.25, 0.45], 1.2) - 0.29) < 1e-9)
  assert.equal(atSkill([1, 3, 9], 0.4), 2)
})

test('each rival is better than the last, the first is as gentle as Fun allows, and none goes past Brutal', () => {
  for (const t of [0, 0.5, 1, 1.5, 2]) {
    let last = -1
    for (let r = 0; r < RUNGS; r++) { const s = rivalSkill(t, r); assert.ok(s > last && s >= 0 && s <= 2, `difficulty ${t}, rival ${r}: ${s}`); last = s }
  }
  assert.equal(rivalSkill(0, 0), 0); assert.ok(rivalSkill(0, RUNGS - 1) < 1); assert.equal(rivalSkill(2, RUNGS - 1), 2)
})

for (const id of ['glide-rink', 'flick-footy', 'tread-duel', 'rope-tug', 'snap-signal']) {
  test(`${id}: the ladder starts from the main button, moves up a rival with each win and gives a cup after five`, async () => {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } }), errors = []
    page.on('pageerror', e => errors.push(e.message))
    await page.goto(`${FILE}#play=${id}`)
    await page.waitForFunction(() => window.__shell.session && window.__shell.session.running)
    const first = await page.textContent('.gameui button.primary')
    assert.match(first, /^Rival 1 of 5: /)
    await page.click('.gameui button.primary')
    const win = () => page.evaluate(() => {
      const { kit } = __shell.session.instance
      for (let n = 0; n < 4000 && kit.phase !== 'over'; n++) { __shell.step(5); if (kit.phase === 'play') kit.score(0) }
      return { phase: kit.phase, ladder: kit.ladder, skill: kit.skill, rung: __shell.session.saveApi.data.rung, cups: __shell.session.saveApi.data.cups, wins: __shell.session.saveApi.data.cpuWins[0] }
    })
    let skill = -1
    for (let r = 1; r <= 5; r++) {
      const s = await win()
      assert.equal(s.phase, 'over'); assert.equal(s.ladder, true); assert.equal(s.wins, r)
      assert.deepEqual([s.rung, s.cups], r < 5 ? [r, 0] : [0, 1])
      const label = await page.textContent('.gameui button.primary')
      assert.match(label, r < 5 ? /^Next: / : /^Defend the cup$/)
      if (r < 5) { assert.ok(s.skill > skill, 'the next rival is no better'); skill = s.skill }
      await page.click('.gameui button.primary')
    }
    assert.deepEqual(errors, []); await page.close()
  })
}
