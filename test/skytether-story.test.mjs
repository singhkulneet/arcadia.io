// Skytether: every chapter of the story can be played from its first scene to its last, in the real page.
// The walk-through stands the hero where each step wants them and clears each fight, so it checks the script, not the player.
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { chromium } from 'playwright'
import { CHAPTERS } from '../src/games/skytether/story.js'

let browser, page
const errors = []
before(async () => {
  browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  page = await browser.newPage({ viewport: { width: 960, height: 540 } })
  page.on('pageerror', e => errors.push(e.message))
  await page.goto('file://' + resolve('dist/dev.html') + '#play=skytether&quality=saver')
  await page.waitForFunction(() => window.__shell?.session?.instance?.debug, null, { timeout: 60000 })
  await page.evaluate(() => window.__shell.session.stopLoop())
})
after(async () => { await browser.close() })

// Runs inside the page: plays chapter i with a helping hand and reports how far it got.
const walk = i => {
  const S = window.__shell, d = S.session.instance.debug, D = d.director.state, h = d.hero
  const seen = []
  d.screens.close(); d.director.startChapter(i, 0)
  for (let n = 0; n < 400; n++) {
    if (d.cine.active) { d.cine.skip(); S.step(2); continue }
    if (d.screens.open) return { done: true, seen }
    const st = D.stepData
    if (!st) { S.step(30); continue }
    const tag = D.step + ':' + st.type
    if (seen[seen.length - 1] !== tag) seen.push(tag)
    if (st.type === 'go') d.teleport(D.site)
    else if (st.type === 'rings') { const p = st.points[D.idx]; d.teleport({ x: p[0], y: p[2] - 1, z: p[1] }) }
    else if (st.type === 'fight' || st.type === 'boss') {
      if (Math.hypot(h.x - D.site.x, h.y - D.site.y, h.z - D.site.z) > 20) d.teleport(D.site)
      for (const e of d.combat.alive()) d.combat.damage(e, 1e6, { force: true })
    } else if (st.type === 'rescue') { const f = d.director.events.falling; if (f && f.state === 'falling') d.teleport(f); else d.teleport({ x: h.x, y: d.city.floorAt(h.x, h.z, h.y + 1), z: h.z }) }
    else if (st.type === 'van') { const v = d.director.events.van; if (!v.riding && !v.stopped) d.teleport({ x: v.x, y: 2.8, z: v.z }); else d.director.events.hitVan() }
    else if (st.type === 'chase') d.teleport({ x: D.chase.x, y: D.chase.y - 1, z: D.chase.z })
    S.step(25)
  }
  return { done: false, seen, at: D.step, type: D.stepData && D.stepData.type, objective: D.objective }
}

for (let i = 0; i < CHAPTERS.length; i++) {
  test(`chapter ${i + 1}, ${CHAPTERS[i].title}: every step can be finished`, async () => {
    const r = await page.evaluate(walk, i)
    assert.ok(r.done, `stuck at ${JSON.stringify(r)}`)
    assert.equal(r.seen.length, CHAPTERS[i].steps.length, `steps seen: ${r.seen.join(' ')}`)
    assert.deepEqual(errors, [])
  })
}

test('after the last chapter the story is marked finished and a finished ten-chapter save carries on', async () => {
  const d = await page.evaluate(() => { const d = window.__shell.session.instance.debug.data; return { finished: d.finished, done: d.completed.length, ch: d.ch, credits: d.credits } })
  assert.equal(d.finished, true); assert.equal(d.done, CHAPTERS.length); assert.ok(d.credits > 2000)
})
