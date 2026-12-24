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
const running = page => page.waitForFunction(() => window.__shell && __shell.session && __shell.session.running && __shell.session.instance, null, { timeout: 45000 })
const hashOf = url => url.slice(url.indexOf('#'))
const state = page => page.evaluate(() => { const i = __shell.session.instance, l = i.link(); return l ? `${i.phase()} conn=${l.pc.connectionState} ice=${l.pc.iceConnectionState} sig=${l.pc.signalingState} sure=${l.sure && l.sure.readyState} fast=${l.fast && l.fast.readyState}` : i.phase() + ' no link' })
const joined = async (host, guest) => { for (const p of [host, guest]) await p.waitForFunction(() => __shell.session.instance.phase() === 'play', null, { timeout: 45000 }).catch(async () => { throw new Error(`never joined. host: ${await state(host)}; guest: ${await state(guest)}`) }) }
const phase = page => page.evaluate(() => __shell.session.instance.phase())

test('two devices join by trading an invite link and a reply link, then see each other move', { timeout: 150000 }, async () => {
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
  await joined(host, guest)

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

test('a pasted reply code works too, and a wrong or cut-off code is refused with a plain message', { timeout: 150000 }, async () => {
  const a = await device({ viewport: { width: 1100, height: 700 } }), b = await device({ viewport: { width: 1100, height: 700 } })
  const host = await a.open('#play=link-test'); await running(host)
  await host.click('text=Host: make an invite'); await host.click('text=Copy link', { timeout: 15000 })
  const invite = (await host.evaluate(() => __copied)).pop()
  const guest = await b.open('#play=link-test'); await running(guest)
  await guest.click('text=Join with a code')
  await guest.fill('input', 'hello'); await guest.click('button:has-text("Join")')
  await guest.waitForSelector('text=not a code from this game')
  await guest.fill('input', invite.slice(0, invite.length - 30)); await guest.click('button:has-text("Join")')
  await guest.waitForSelector('text=That code was cut short')
  await guest.fill('input', invite); await guest.click('button:has-text("Join")') // the whole link, pasted
  await guest.click('text=Copy link', { timeout: 15000 }).catch(async e => { throw new Error('the reply never came up; the screen said: ' + await guest.evaluate(() => __shell.session.ui.innerText.replace(/\s+/g, ' ').slice(-300))) })
  const reply = (await guest.evaluate(() => __copied)).pop()
  await host.fill('input', '<img src=x onerror=alert(1)>'); await host.click('button:has-text("Connect")')
  await host.waitForSelector('text=not a code from this game')
  assert.equal(await host.locator('img').count(), 0, 'typed text is never turned into markup')
  await host.fill('input', hashOf(reply).replace('#reply=', '')); await host.click('button:has-text("Connect")')
  await joined(host, guest)
  assert.deepEqual(a.errors, []); assert.deepEqual(b.errors, [])
  await a.ctx.close(); await b.ctx.close()
})

test('a code survives any fingerprint, including bytes that look like line breaks', async () => {
  const page = await (await browser.newContext()).newPage()
  await page.goto(FILE + '#play=link-test'); await running(page)
  const bad = await page.evaluate(async () => {
    const { pack, unpack } = __shell.link, out = []
    for (let b = 0; b < 256; b++) {
      const fp = Array.from({ length: 32 }, (_, i) => ((i % 3 ? b : (b * 7 + i) & 255)).toString(16).padStart(2, '0').toUpperCase()).join(':')
      const sdp = `v=0\r\na=ice-ufrag:Ab+/\r\na=ice-pwd:abcdefghijklmnopqrstuv+/\r\na=fingerprint:sha-256 ${fp}\r\na=candidate:1 1 udp 2122260223 192.168.1.${b} 5${String(b).padStart(4, '0')} typ host\r\na=candidate:2 1 udp 1686052607 203.0.113.7 61000 typ srflx raddr 0.0.0.0 rport 0\r\n`
      try { const back = unpack(pack(sdp), 'answer').sdp; if (!back.includes(`a=fingerprint:sha-256 ${fp}\r\n`) || !back.includes(`192.168.1.${b} 5${String(b).padStart(4, '0')} typ host`) || !back.includes('203.0.113.7 61000 typ srflx')) out.push(b) } catch (e) { out.push(b + ' ' + e.message) }
    }
    return out
  })
  assert.deepEqual(bad, [])
  await page.context().close()
})
