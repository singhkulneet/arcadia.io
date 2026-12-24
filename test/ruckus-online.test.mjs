// Ruckus Isles online: two browsers join by trading links, pick fighters, fight, and must end up seeing the same match,
// on a clean line and on a slow, lossy one. Needs `npm run dev` first (npm test does it).
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { chromium, devices } from 'playwright'

const FILE = 'file://' + resolve('dist/dev.html')
let browser
before(async () => { browser = await chromium.launch() })
after(async () => { await browser.close() })

async function device(opts) {
  const ctx = await browser.newContext(opts), errors = []
  await ctx.addInitScript(() => { window.__copied = []; try { Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }) } catch (e) {} navigator.clipboard.writeText = async t => { window.__copied.push(t) } })
  const open = async hash => { const page = await ctx.newPage(); page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) }); await page.goto(FILE + hash); return page }
  return { ctx, errors, open }
}
const running = page => page.waitForFunction(() => window.__shell && __shell.session && __shell.session.running && __shell.session.instance, null, { timeout: 30000 })
const hashOf = url => url.slice(url.indexOf('#'))
const dbg = (page, f, arg) => page.evaluate(f, arg)
const phaseIs = (page, p) => page.waitForFunction(p => __shell.session.instance.debug.phase === p, p, { timeout: 45000 })
const where = page => dbg(page, () => __shell.session.instance.debug.match.fighters.map(f => [f.x, f.y, f.damage, f.stocks]))

async function joinUp(rough) {
  const a = await device({ viewport: { width: 1100, height: 650 } }), b = await device({ ...devices['Pixel 7'], viewport: { width: 915, height: 412 } })
  const host = await a.open('#play=ruckus-isles'); await running(host)
  await host.click('button:has-text("Play online")'); await host.click('button:has-text("Host a match")')
  await host.click('button:has-text("Copy link")', { timeout: 15000 })
  const invite = (await dbg(host, () => __copied)).pop()
  assert.match(invite, /#join=ruckus-isles\.1[\w-]{40,}$/)
  const guest = await b.open(hashOf(invite)); await running(guest) // the invite link opens the game and goes straight to joining
  await guest.tap('button:has-text("Copy link")', { timeout: 20000 })
  const reply = (await dbg(guest, () => __copied)).pop()
  const tab = await a.open(hashOf(reply)); await tab.waitForSelector('text=Code received')
  await host.waitForSelector('text=Online lobby', { timeout: 45000 }); await guest.waitForSelector('text=Online lobby', { timeout: 45000 })
  if (rough) for (const p of [host, guest]) await dbg(p, r => { __shell.session.instance.debug.net.link.rough = r }, rough)
  return { a, b, host, guest }
}

async function fight({ host, guest }) {
  await guest.tap('.ri-roster button:has-text("Gruff")')
  await host.waitForSelector('.ri-seat:has-text("Gruff")')
  await host.click('.ri-roster button:has-text("Zibby")')
  await guest.waitForSelector('.ri-seat:has-text("Zibby")')
  await host.click('button:has-text("Items: On")') // off, so the test is about the two fighters
  await guest.waitForSelector('text=items off')
  await host.click('button:has-text("Start match")')
  await phaseIs(host, 'fight'); await phaseIs(guest, 'fight')
  assert.deepEqual(await dbg(guest, () => __shell.session.instance.debug.match.fighters.map(f => f.def.id)), ['zibby', 'gruff'])
}

for (const [name, rough, slack] of [['a clean line', null, 0.6], ['a slow, lossy line (120 ms each way, 10% lost)', { lag: 120, jitter: 30, loss: 0.1 }, 0.9]]) {
  test(`online fight on ${name}: both devices see the same match, and it ends for both`, { timeout: 240000 }, async () => {
    const g = await joinUp(rough), { host, guest, a, b } = g
    await fight(g)
    const start = await where(host)
    // Each player walks, jumps and swings on their own device.
    await host.keyboard.down('ArrowRight'); await guest.touchscreen.tap(820, 330)
    await host.waitForTimeout(500); await host.keyboard.press('Space'); await host.keyboard.press('KeyJ')
    await host.waitForTimeout(700); await host.keyboard.up('ArrowRight')
    await dbg(guest, () => { __shell.press('jump', true); setTimeout(() => __shell.press('jump', false), 120) })
    await host.waitForTimeout(2500) // everyone lands and stands still, and the line catches up
    const h = await where(host), q = await where(guest)
    assert.ok(Math.abs(h[0][0] - start[0][0]) > 1, 'the host walked')
    for (const i of [0, 1]) {
      assert.ok(Math.abs(h[i][0] - q[i][0]) < slack && Math.abs(h[i][1] - q[i][1]) < slack, `fighter ${i} is at ${h[i].slice(0, 2)} for the host and ${q[i].slice(0, 2)} for the friend`)
      assert.equal(h[i][2], q[i][2], 'same damage on both devices'); assert.equal(h[i][3], q[i][3], 'same lives on both devices')
    }
    // The referee decides the end: the friend's fighter is thrown out for good.
    await dbg(host, () => { const f = __shell.session.instance.debug.match.fighters[1]; f.stocks = 1; f.x = 60; f.y = 5; f.vx = 0; f.kx = 0 })
    await host.waitForSelector('text=You win!', { timeout: 30000 }); await guest.waitForSelector('text=Knocked out', { timeout: 30000 })
    // And again, from the lobby.
    await host.click('button:has-text("Back to the lobby")'); await guest.tap('button:has-text("Back to the lobby")')
    await host.click('button:has-text("Start match")')
    await phaseIs(host, 'fight'); await phaseIs(guest, 'fight')
    // Leaving tells the other side.
    await dbg(guest, () => __shell.session.instance.debug.net.leave())
    await host.waitForSelector('text=Link lost', { timeout: 20000 })
    assert.deepEqual(a.errors, []); assert.deepEqual(b.errors, [])
    await a.ctx.close(); await b.ctx.close()
  })
}
