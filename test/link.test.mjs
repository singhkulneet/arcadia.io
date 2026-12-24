// Joining two browsers by trading codes, the way two friends would: an invite link one way, a reply link back,
// opened in a second tab of the host's browser. Needs `npm run dev` first (npm test does it).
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
const running = page => page.waitForFunction(() => window.__shell && __shell.session && __shell.session.running && __shell.session.instance, null, { timeout: 20000 })
const hashOf = url => url.slice(url.indexOf('#'))
const phase = page => page.evaluate(() => __shell.session.instance.phase())

test('two devices join by trading an invite link and a reply link, then see each other move', { timeout: 90000 }, async () => {
  const a = await device({ ...devices['iPhone 13'], viewport: { width: 844, height: 390 } }), b = await device({ viewport: { width: 1100, height: 700 } })
  const host = await a.open('#play=link-test'); await running(host)
  await host.tap('text=Host: make an invite')
  await host.tap('text=Copy link', { timeout: 15000 })
  const invite = (await host.evaluate(() => __copied)).pop()
  assert.match(invite, /#join=link-test\.1[\w-]{40,}$/)
  assert.ok(invite.length < 900, `the invite link is ${invite.length} characters, too long to text`)

  const guest = await b.open(hashOf(invite)); await running(guest) // tapping the link opens the game by itself
  await guest.click('text=Copy link', { timeout: 15000 })
  const reply = (await guest.evaluate(() => __copied)).pop()
  assert.match(reply, /#reply=1[\w-]{40,}$/)

  const tab = await a.open(hashOf(reply)) // the host taps the reply link: a second tab, which hands the code to the first
  await tab.waitForSelector('text=Code received')
  await host.waitForFunction(() => __shell.session.instance.phase() === 'play', null, { timeout: 20000 })
  await guest.waitForFunction(() => __shell.session.instance.phase() === 'play', null, { timeout: 20000 })

  const before = await host.evaluate(() => __shell.session.instance.them.tx)
  await guest.keyboard.down('ArrowLeft'); await guest.waitForTimeout(700); await guest.keyboard.up('ArrowLeft')
  await host.waitForFunction(x => __shell.session.instance.them.tx < x - 0.2, before, { timeout: 5000 })
  await host.waitForFunction(() => __shell.session.instance.net.rate > 20, null, { timeout: 5000 }) // the fast lane is flowing
  assert.equal(await host.evaluate(() => __shell.session.ctx.save.data.links), 1)

  await guest.click('text=Leave')
  await host.waitForSelector('text=Link lost', { timeout: 15000 })
  assert.equal(await phase(host), 'menu')
  assert.deepEqual(a.errors, []); assert.deepEqual(b.errors, [])
  await a.ctx.close(); await b.ctx.close()
})

test('a pasted reply code works too, and a wrong or cut-off code is refused with a plain message', { timeout: 90000 }, async () => {
  const a = await device({ viewport: { width: 1100, height: 700 } }), b = await device({ viewport: { width: 1100, height: 700 } })
  const host = await a.open('#play=link-test'); await running(host)
  await host.click('text=Host: make an invite'); await host.click('text=Copy link', { timeout: 15000 })
  const invite = (await host.evaluate(() => __copied)).pop()
  const guest = await b.open('#play=link-test'); await running(guest)
  await guest.click('text=Join with a code')
  await guest.fill('input', 'hello'); await guest.click('button:has-text("Join")')
  await guest.waitForSelector('text=not a code from this game')
  await guest.fill('input', invite.slice(0, invite.length - 30)); await guest.click('button:has-text("Join")')
  await guest.waitForSelector('text=cut short')
  await guest.fill('input', invite); await guest.click('button:has-text("Join")') // the whole link, pasted
  await guest.click('text=Copy link', { timeout: 15000 })
  const reply = (await guest.evaluate(() => __copied)).pop()
  await host.fill('input', '<img src=x onerror=alert(1)>'); await host.click('button:has-text("Connect")')
  await host.waitForSelector('text=not a code from this game')
  assert.equal(await host.locator('img').count(), 0, 'typed text is never turned into markup')
  await host.fill('input', hashOf(reply).replace('#reply=', '')); await host.click('button:has-text("Connect")')
  await host.waitForFunction(() => __shell.session.instance.phase() === 'play', null, { timeout: 20000 })
  await guest.waitForFunction(() => __shell.session.instance.phase() === 'play', null, { timeout: 20000 })
  assert.deepEqual(a.errors, []); assert.deepEqual(b.errors, [])
  await a.ctx.close(); await b.ctx.close()
})
