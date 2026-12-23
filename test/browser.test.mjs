// Runs the real pages in Chromium. Needs `npm run dev` first (npm test does it).
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { readFile } from 'node:fs/promises'
import { resolve, extname } from 'node:path'
import { chromium } from 'playwright'
import { FakeGitHub } from './fake-github.mjs'

const FILE = 'file://' + resolve('dist/dev.html')
let browser, server, site, release = ''
before(async () => {
  browser = await chromium.launch()
  server = http.createServer(async (q, r) => {
    const p = new URL(q.url, 'http://x').pathname
    try { const f = p === '/' ? '/index.html' : p, raw = await readFile('dist/site' + f), b = release && /index|sw/.test(f) ? raw.toString().replace('<title>Arcadia', '<title>' + release).replace(/const CACHE = 'arcadia-/, `$&${release}`) : raw; r.setHeader('content-type', { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json' }[extname(f)]); r.end(b) } catch (e) { r.statusCode = 404; r.end() }
  }).listen(0)
  site = `http://localhost:${server.address().port}/`
})
after(async () => { await browser.close(); server.close() })

async function open(url, opts = {}, hub) {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 700 }, ...opts })
  const errors = [], outside = []
  if (hub) await ctx.route('https://api.github.com/**', async r => {
    const q = r.request(), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { ...cors, 'access-control-allow-headers': 'authorization, accept, x-github-api-version, content-type' } })
    const a = hub.handle(q.method(), q.url(), await q.allHeaders(), q.postData()); return r.fulfill({ ...a, headers: cors })
  })
  const page = await ctx.newPage()
  page.on('pageerror', e => errors.push(e.message))
  page.on('request', q => { if (/^https?:/.test(q.url()) && !q.url().startsWith(site) && !hub) outside.push(q.url()) })
  await page.goto(url)
  return { ctx, page, errors, outside }
}
const pick = page => page.click('.window:last-child[aria-pressed=false]', { timeout: 1500 }).catch(() => {}) // pressing the selected window would start it
const collect = (page, n) => page.evaluate(n => { const s = __shell.session; s.ctx.save.data.dots += n; s.ctx.save.commit() }, n)
async function playSandbox(page) { await pick(page); await page.click('.big'); await page.waitForFunction(() => window.__shell.session && window.__shell.session.running) }

test('the file opens from disk with no network, plays, autosaves and continues after a restart', async () => {
  const { ctx, page, errors, outside } = await open(FILE, { offline: true })
  await page.waitForSelector('text=Ready for airplane mode')
  await playSandbox(page)
  await page.keyboard.down('ArrowRight'); await page.waitForTimeout(900); await page.keyboard.up('ArrowRight')
  assert.ok(await page.evaluate(() => __shell.session.ctx.save.data.dots) >= 1, 'keyboard moves the player')
  await page.keyboard.press('Escape')
  await page.waitForSelector('text=Paused')
  assert.equal(await page.evaluate(() => __shell.session.raf), 0, 'no drawing while paused')
  await page.click('text=Save to a slot'); await page.click('.slot:nth-child(3) >> text=Save here')
  await page.click('text=Close'); await page.click('text=Back to menu')
  assert.equal(await page.evaluate(() => document.querySelectorAll('canvas').length), 0)
  await page.reload()
  assert.match(await page.textContent('.big'), /Continue.*dots collected/)
  await page.click('.big'); await page.waitForFunction(() => window.__shell.session && window.__shell.session.running)
  assert.ok(await page.evaluate(() => __shell.session.ctx.save.data.dots) >= 1)
  assert.deepEqual(errors, []); assert.deepEqual(outside, [])
  await ctx.close()
})

test('the web version opens again with the internet off', async () => {
  const { ctx, page, errors } = await open(site)
  await page.waitForSelector('text=Ready for airplane mode')
  await ctx.setOffline(true); server.closeAllConnections()
  const again = await ctx.newPage()
  await again.goto(site + '?from=icon')
  await playSandbox(again)
  assert.deepEqual(errors, [])
  await ctx.close()
})

test('Refresh loads a newly published version, and says so when there is none', async () => {
  const { ctx, page, errors } = await open(site)
  await page.waitForSelector('text=Ready for airplane mode')
  await page.click('.refresh'); await page.waitForSelector('text=You have the newest version')
  release = 'v2'
  await page.click('.refresh'); await page.waitForSelector('text=Updated to the newest version')
  assert.equal(await page.title(), 'v2')
  await ctx.setOffline(true); await page.click('.refresh'); await page.waitForSelector('text=/You.re offline/')
  release = ''
  assert.deepEqual(errors, []); await ctx.close()
})

test('every finished game starts, runs, and gives its canvas back', async () => {
  const { ctx, page, errors, outside } = await open(FILE, { viewport: { width: 480, height: 270 }, offline: true })
  for (let i = 0; i < 5; i++) {
    const tile = page.locator('.window').nth(i)
    if (await tile.evaluate(e => e.classList.contains('soon'))) continue
    const name = await tile.getAttribute('aria-label')
    if (await tile.getAttribute('aria-pressed') === 'false') await tile.click()
    await page.click('.big')
    await page.waitForFunction(() => window.__shell.session && window.__shell.session.running, null, { timeout: 60000 })
    await page.evaluate(() => __shell.step(30))
    await page.keyboard.press('Escape'); await page.click('text=Back to menu')
    assert.equal(await page.evaluate(() => document.querySelectorAll('#stage canvas').length), 0, name)
    assert.deepEqual(errors, [], name)
  }
  assert.deepEqual(outside, []); await ctx.close()
})

test('touch buttons and stick drive the game', async () => {
  const { ctx, page } = await open(FILE, { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true })
  await page.tap('.window:last-child'); await page.tap('.big'); await page.waitForFunction(() => window.__shell.session && window.__shell.session.running)
  const cdp = await ctx.newCDPSession(page)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 90, y: 300, id: 0 }] })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 160, y: 300, id: 0 }] })
  await page.waitForTimeout(80)
  assert.ok(await page.evaluate(() => __shell.input.axis('x')) > 0.9)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 160, y: 300, id: 0 }, { x: 780, y: 325, id: 1 }] })
  await page.waitForTimeout(80)
  assert.equal(await page.evaluate(() => __shell.input.down('dash') && __shell.input.axis('x') > 0.9), true, 'both thumbs at once')
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await page.waitForTimeout(80)
  assert.equal(await page.evaluate(() => __shell.input.axis('x')), 0)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 500, y: 150, id: 0 }] })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 560, y: 150, id: 0 }] })
  await page.waitForTimeout(80)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  assert.ok(Math.abs(await page.evaluate(() => __shell.session.canvas.getContext('2d').looked) - 60) < 16, 'dragging the free right side looks around')
  await page.tap('.pausebtn'); await page.waitForSelector('text=Paused')
  await ctx.close()
})

test('two devices sync, and a conflict asks which save to keep', async () => {
  const hub = new FakeGitHub()
  const a = await open(FILE, {}, hub), b = await open(FILE, {}, hub)
  const connect = async p => {
    await p.click('header >> text=Settings'); await p.fill('[placeholder*=arcadia-saves]', 'me/arcadia-saves'); await p.fill('[type=password]', hub.token)
    await p.click('button:text-is("Connect")'); await p.waitForSelector('text=Saves sync to me/arcadia-saves'); await p.click('text=Close')
  }
  await playSandbox(a.page); await collect(a.page, 5); await a.page.keyboard.press('Escape'); await a.page.click('text=Back to menu')
  await connect(a.page); await connect(b.page)
  await pick(b.page)
  assert.match(await b.page.textContent('.big'), /5 dots/)
  await playSandbox(a.page); await collect(a.page, 0); const before = hub.commits.length
  await collect(a.page, 1); await a.page.waitForSelector('.toast:text-is("Saved")')
  const t = Date.now(); while (hub.commits.length === before && Date.now() - t < 18000) await a.page.waitForTimeout(200)
  assert.ok(hub.commits.length > before, 'a checkpoint reaches GitHub while the game is still running')
  await collect(a.page, -1); await a.page.keyboard.press('Escape'); await a.page.click('text=Back to menu'); await a.page.waitForSelector('text=Saves synced')
  await b.page.evaluate(() => window.dispatchEvent(new Event('online'))); await b.page.waitForTimeout(500)
  const leave = async (p, n) => { await playSandbox(p); await collect(p, n); await p.keyboard.press('Escape'); await p.click('text=Back to menu') }
  await b.ctx.route('https://api.github.com/**', r => r.abort())
  await leave(b.page, 1)
  await leave(a.page, 2); await a.page.waitForSelector('text=Saves synced')
  await b.ctx.unroute('https://api.github.com/**'); await b.ctx.route('https://api.github.com/**', async r => { const q = r.request(), h = { 'access-control-allow-origin': '*' }; r.fulfill({ ...hub.handle(q.method(), q.url(), await q.allHeaders(), q.postData()), headers: h }) })
  await b.page.evaluate(() => window.dispatchEvent(new Event('online')))
  await b.page.waitForSelector('text=Which save do you want to keep?')
  if (process.env.SHOTS) await b.page.screenshot({ path: '/tmp/conflict.png' })
  await b.page.click('text=/Keep both, put/')
  await b.page.waitForSelector('text=Saves synced')
  assert.match(await b.page.textContent('.big'), /6 dots/)
  await b.page.click('text=Saves >> visible=true >> nth=-1')
  await b.page.waitForSelector('text=7 dots')
  if (process.env.SHOTS) await b.page.screenshot({ path: '/tmp/saves.png' })
  assert.deepEqual([...a.errors, ...b.errors], [])
  await a.ctx.close(); await b.ctx.close()
})

test('a save can be exported and imported on another device', async () => {
  const a = await open(FILE), b = await open(FILE)
  await playSandbox(a.page); await collect(a.page, 42); await a.page.keyboard.press('Escape'); await a.page.click('text=Back to menu')
  await a.page.click('.actions >> text=Saves')
  const [dl] = await Promise.all([a.page.waitForEvent('download'), a.page.click('text=Export')])
  const path = await dl.path()
  await pick(b.page); await b.page.click('.actions >> text=Saves')
  const [fc] = await Promise.all([b.page.waitForEvent('filechooser'), b.page.click('text=Import a save file')])
  await fc.setFiles({ name: dl.suggestedFilename(), mimeType: 'application/json', buffer: await readFile(path) })
  await b.page.click('.small >> text=/^Slot 2$/')
  await b.page.waitForSelector('.slot:nth-child(3) >> text=42 dots')
  await a.ctx.close(); await b.ctx.close()
})
