// Runs the real pages in Chromium. Needs `npm run dev` first (npm test does it).
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { readFile, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve, extname } from 'node:path'
import { chromium, devices } from 'playwright'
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
  const { firstVisit, ...rest } = opts
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 700 }, ...rest })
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
  if (!firstVisit && url === site) await page.click('text=Play here for now')
  return { ctx, page, errors, outside }
}
const pick = page => page.click('.window:last-child[aria-pressed=false]', { timeout: 1500 }).catch(() => {}) // pressing the chosen game again would put it away
const collect = (page, n) => page.evaluate(n => { const s = __shell.session; s.ctx.save.data.dots += n; s.ctx.save.commit() }, n)
async function playSandbox(page) { await pick(page); await page.click('.big'); await page.waitForFunction(() => window.__shell.session && window.__shell.session.running) }

test('the file opens from disk with no network, plays, autosaves and continues after a restart', async () => {
  const { ctx, page, errors, outside } = await open(FILE, { offline: true })
  await page.waitForSelector('.sign >> text=Ready for airplane mode')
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
  assert.equal(await page.locator('.big').count(), 0, 'nothing is chosen at first')
  await pick(page); assert.match(await page.textContent('.big'), /Continue.*dots collected/)
  await page.click('.big'); await page.waitForFunction(() => window.__shell.session && window.__shell.session.running)
  assert.ok(await page.evaluate(() => __shell.session.ctx.save.data.dots) >= 1)
  assert.deepEqual(errors, []); assert.deepEqual(outside, [])
  await ctx.close()
})

test('the web version opens again with the internet off', async () => {
  const { ctx, page, errors } = await open(site)
  await page.waitForSelector('.sign >> text=Ready for airplane mode')
  await ctx.setOffline(true); server.closeAllConnections()
  const again = await ctx.newPage()
  await again.goto(site + '?from=icon')
  await playSandbox(again)
  assert.deepEqual(errors, [])
  await ctx.close()
})

test('every game starts after the app is closed and opened again with no internet', async () => {
  const dir = await mkdtemp(tmpdir() + '/arcadia-'), size = { viewport: { width: 1200, height: 700 } }
  const own = http.createServer((q, r) => server.emit('request', q, r)).listen(0), url = `http://localhost:${own.address().port}/`
  let app = await chromium.launchPersistentContext(dir, size), page = app.pages()[0]
  await page.goto(url); await page.waitForSelector('.sign >> text=Ready for airplane mode')
  await app.close(); own.closeAllConnections(); await new Promise(done => own.close(done)) // the website is gone from here on
  for (let visit = 0; visit < 2; visit++) {
    app = await chromium.launchPersistentContext(dir, size); page = app.pages()[0]
    const errors = []; page.on('pageerror', e => errors.push(e.message))
    await page.goto(url); await page.waitForSelector('.sign >> text=Ready for airplane mode')
    const n = await page.locator('.window:not(.soon)').count()
    await page.click('.sign'); await page.waitForSelector(`text=All ${n} games are on this device`)
    assert.equal(await page.locator('.sheet td.good').count(), n); await page.keyboard.press('Escape')
    await page.setViewportSize({ width: 480, height: 270 })
    for (let i = 0; visit && i < n; i++) {
      const tile = page.locator('.window:not(.soon)').nth(i)
      if (await tile.getAttribute('aria-pressed') === 'false') await tile.click()
      await page.click('.big'); await page.waitForFunction(() => window.__shell.session && window.__shell.session.running, null, { timeout: 60000 })
      await page.keyboard.press('Escape'); await page.click('.pause >> text=Back to menu')
    }
    assert.deepEqual(errors, []); await app.close()
  }
  await rm(dir, { recursive: true, force: true })
})

test('a damaged offline copy is noticed, and the airplane button downloads it again', async () => {
  const { ctx, page, errors } = await open(site)
  await page.waitForSelector('.sign >> text=Ready for airplane mode')
  const cut = () => page.evaluate(async () => { const c = await caches.open((await caches.keys())[0]), t = await (await c.match('./')).text(); await c.put('./', new Response(t.slice(0, t.length / 2), { headers: { 'content-type': 'text/html' } })) })
  await cut()
  await page.click('.sign'); await page.waitForSelector('text=/^0 of \\d+ games are on this device/')
  await page.click('text=Download every game'); await page.waitForSelector('text=/^All \\d+ games are on this device/')
  await ctx.setOffline(true); await page.reload(); await page.waitForSelector('.sign >> text=Ready for airplane mode')
  assert.deepEqual(errors, []); await ctx.close()
})

test('Refresh loads a newly published version, and says so when there is none', async () => {
  const { ctx, page, errors } = await open(site)
  await page.waitForSelector('.sign >> text=Ready for airplane mode')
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
  for (let i = 0, n = await page.locator('.window').count(); i < n; i++) {
    const tile = page.locator('.window').nth(i)
    if (await tile.evaluate(e => e.classList.contains('soon'))) continue
    const name = await tile.getAttribute('aria-label')
    if (await tile.getAttribute('aria-pressed') === 'false') await tile.click()
    await page.click('.big')
    await page.waitForFunction(() => window.__shell.session && window.__shell.session.running, null, { timeout: 60000 })
    await page.evaluate(() => __shell.step(30))
    await page.keyboard.press('Escape'); for (let k = 0; k < 5; k++) await page.click('.pause [aria-label=Harder]', { timeout: 5000 })
    await page.click('text=Resume'); await page.evaluate(() => __shell.step(30)); assert.deepEqual(errors, [], name + ' after a change of difficulty')
    await page.keyboard.press('Escape'); await page.click('.pause >> text=Back to menu', { timeout: 5000 }).catch(e => { throw new Error(`${name}: ${e.message}`) })
    assert.equal(await page.evaluate(() => document.querySelectorAll('#stage canvas').length), 0, name)
    assert.deepEqual(errors, [], name)
  }
  assert.deepEqual(outside, []); await ctx.close()
})

test('every menu, and every menu inside a game, shows the version', async () => {
  const { ctx, page } = await open(FILE, { viewport: { width: 640, height: 360 } })
  const real = /Version 1\.\w+ · \S+ · \w+ \d+, \d{4}/
  assert.match(await page.textContent('.menu > .version'), real)
  await pick(page)
  for (const [open, sheet] of [['button[aria-label=Settings]', '[aria-label=Settings]'], ['button[aria-label=Progress]', '[aria-label=Progress]'], ['[aria-label^="Sync."]', '[aria-label=Sync]'], ['.actions >> text=Saves', '[aria-label$=saves]']]) {
    await page.click(open); assert.match(await page.textContent(`.sheet${sheet} .version`), real); await page.keyboard.press('Escape')
  }
  await page.click('.window >> nth=0'); await page.click('.big'); await page.waitForFunction(() => window.__shell.session && window.__shell.session.running, null, { timeout: 60000 })
  assert.equal(await page.isVisible('#stage > .version'), true, 'on a game\'s title menu')
  await page.keyboard.press('Escape'); assert.match(await page.textContent('.pause .version'), real)
  await page.click('text=Back to menu'); await pick(page); await page.click('.big'); await page.waitForFunction(() => window.__shell.session && window.__shell.session.running)
  assert.equal(await page.isVisible('#stage > .version'), false, 'not over the play')
  await ctx.close()
})

test('the list can be narrowed, and a long list still works', async () => {
  const { ctx, page, errors } = await open(FILE + '#many')
  const count = () => page.locator('.window').count(), all = await count()
  await page.click('.chips >> text=Fighting')
  assert.ok(await count() > 1 && await count() < all)
  await page.click('.chips >> text=All'); assert.equal(await count(), all)
  await page.locator('.window').nth(all - 1).click()
  assert.equal(await page.locator('.window').nth(all - 1).getAttribute('aria-pressed'), 'true')
  assert.deepEqual(errors, []); await ctx.close()
})

test('code hidden in a tampered save does not run', async () => {
  const { ctx, page } = await open(FILE)
  const evil = '<img src=x onerror="window.pwned=1"><svg onload="window.pwned=1"></svg>'
  await page.evaluate(evil => {
    const data = { cash: evil, car: 'kestrel', owned: { kestrel: true }, up: {}, paint: {}, glow: {}, done: {}, best: {} }
    __shell.S.writeSave('neon-apex', 'auto', { data, summary: evil, name: evil })
    __shell.S.writeSave('neon-apex', '1', { data, summary: evil, name: evil })
  }, evil)
  await page.reload()
  await page.dblclick('[data-id=neon-apex].window'); await page.waitForFunction(() => window.__shell.session && window.__shell.session.running, null, { timeout: 60000 })
  await page.keyboard.press('Escape'); await page.click('text=Save to a slot'); await page.waitForTimeout(200)
  assert.equal(await page.evaluate(() => window.pwned), undefined)
  // The page's own policy is what stops it, so check that directly too.
  assert.equal(await page.evaluate(async evil => { document.body.insertAdjacentHTML('beforeend', evil); await new Promise(r => setTimeout(r, 200)); return window.pwned }, evil), undefined)
  await ctx.close()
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
  await page.evaluate(() => { const s = __shell.session; s.stopLoop(); const c = s.canvas, f = (t, id, x) => c.dispatchEvent(new PointerEvent(t, { pointerId: id, clientX: x, clientY: 9, bubbles: true })); f('pointerdown', 71, 10); f('pointerdown', 72, 700); f('pointerup', 72, 700); s.step() })
  assert.deepEqual(await page.evaluate(() => __shell.input.touches.map(t => [t.x, t.fresh, t.up])), [[10, true, false], [700, true, true]], 'two fingers at once, and a tap too quick to miss')
  await page.evaluate(() => __shell.session.step()); assert.equal(await page.evaluate(() => __shell.input.touches.length), 1)
  assert.deepEqual(await page.evaluate(() => { const s = __shell.session; s.canvas.dispatchEvent(new PointerEvent('pointerup', { pointerId: 71, bubbles: true })); const seen = []; for (let i = 0; i < 2; i++) { s.step(); seen.push(__shell.input.touches.map(t => t.up)) } return seen }), [[true], []], 'a release is reported once')
  await page.evaluate(() => __shell.session.startLoop())
  await page.tap('.pausebtn'); await page.waitForSelector('text=Paused')
  await ctx.close()
})

test('two devices sync, and a conflict asks which save to keep', async () => {
  const hub = new FakeGitHub()
  const a = await open(FILE, {}, hub), b = await open(FILE, {}, hub)
  const connect = async p => {
    await p.click('[aria-label^="Sync."]'); await p.fill('[placeholder*=arcadia-saves]', 'me/arcadia-saves'); await p.fill('[type=password]', hub.token)
    await p.click('button:text-is("Connect")'); await p.waitForSelector('text=Last synced just now'); await p.click('text=Close')
  }
  await playSandbox(a.page); await collect(a.page, 5); await a.page.keyboard.press('Escape'); await a.page.click('text=Back to menu')
  await connect(a.page); await connect(b.page)
  await pick(b.page)
  assert.match(await b.page.textContent('.big'), /5 dots/)
  await playSandbox(a.page); await collect(a.page, 0); const before = hub.commits.length
  await collect(a.page, 1); await a.page.waitForSelector('.toast:text-is("Saved")')
  const t = Date.now(); while (hub.commits.length === before && Date.now() - t < 18000) await a.page.waitForTimeout(200)
  assert.ok(hub.commits.length > before, 'a checkpoint reaches GitHub while the game is still running')
  await collect(a.page, -1); await a.page.keyboard.press('Escape'); await a.page.click('text=Back to menu'); await a.page.waitForSelector('.sign >> text=/Last synced/')
  await b.page.evaluate(() => window.dispatchEvent(new Event('online'))); await b.page.waitForTimeout(500)
  const leave = async (p, n) => { await playSandbox(p); await collect(p, n); await p.keyboard.press('Escape'); await p.click('text=Back to menu') }
  await b.ctx.route('https://api.github.com/**', r => r.abort())
  await leave(b.page, 1)
  await leave(a.page, 2); await a.page.waitForSelector('.sign >> text=/Last synced/')
  await b.ctx.unroute('https://api.github.com/**'); await b.ctx.route('https://api.github.com/**', async r => { const q = r.request(), h = { 'access-control-allow-origin': '*' }; r.fulfill({ ...hub.handle(q.method(), q.url(), await q.allHeaders(), q.postData()), headers: h }) })
  await b.page.evaluate(() => window.dispatchEvent(new Event('online')))
  await b.page.waitForSelector('text=Which save do you want to keep?')
  if (process.env.SHOTS) await b.page.screenshot({ path: '/tmp/conflict.png' })
  await b.page.click('text=/Keep both, put/')
  await b.page.waitForSelector('.sign >> text=/Last synced/')
  await pick(b.page); assert.match(await b.page.textContent('.big'), /6 dots/)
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

test('on Android, Back closes one thing at a time and the game turns the screen', async () => {
  const { ctx, page, errors } = await open(site, { ...devices['Pixel 7'], viewport: { width: 412, height: 839 } })
  await page.evaluate(() => { window.locks = []; ScreenOrientation.prototype.lock = async o => { locks.push(o) }; ScreenOrientation.prototype.unlock = () => { locks.push('free') } })
  const back = async () => { await page.evaluate(() => history.back()); await page.waitForTimeout(250) }
  await page.waitForSelector('.sign'); await page.tap('button[aria-label=Settings]'); await page.waitForSelector('[aria-label=Settings]')
  await page.tap('text=Offline and storage'); await page.waitForSelector('[aria-label="Offline and storage"]')
  await back(); assert.equal(await page.locator('.sheet').count(), 1, 'the top panel closes')
  await back(); assert.equal(await page.locator('.sheet').count(), 0, 'then the one under it')
  await page.waitForTimeout(200); assert.equal(await page.evaluate(() => history.state), null, 'Back in the menu leaves Arcadia')
  await page.tap('.window >> nth=0'); await page.waitForTimeout(100); await back(); assert.equal(await page.locator('.big').count(), 0, 'Back puts the chosen game away')
  await page.waitForTimeout(200); await page.tap('.window >> nth=0'); await page.locator('.big').tap(); await page.waitForFunction(() => window.__shell.session && window.__shell.session.running, null, { timeout: 60000 })
  await page.waitForTimeout(300)
  assert.deepEqual(await page.evaluate(() => [locks[0], !!document.fullscreenElement]), ['landscape', true])
  await back(); await page.waitForSelector('text=Paused')
  await page.tap('text=Back to menu'); await page.waitForTimeout(400)
  assert.deepEqual(await page.evaluate(() => [locks.at(-1), !!document.fullscreenElement, history.state, !!__shell.session]), ['free', false, { back: 8 }, false], 'the game is still chosen, so Back puts that away first')
  assert.deepEqual(errors, []); await ctx.close()
})

test('a first visit shows how to install on that device, once, and the menu keeps the steps', async () => {
  const inside = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 300.0'
  for (const [device, words] of [[devices['Pixel 7'], /Chrome’s menu/], [devices['iPhone 14'], /Add to Home Screen/], [{ ...devices['iPhone 14'], userAgent: inside }, /Copy the link/], [{}, /On your computer/]]) {
    const { ctx, page, errors } = await open(site, { ...device, firstVisit: true })
    const guide = page.locator('[aria-label="Install Arcadia"]')
    assert.match(await guide.innerText(), words)
    await page.evaluate(() => { const e = new Event('beforeinstallprompt'); e.prompt = () => { window.asked = true }; e.userChoice = Promise.resolve({}); window.dispatchEvent(e) })
    if (words.source.includes('Chrome’s')) { await page.click('button:text-is("Install") >> nth=-1'); assert.equal(await page.evaluate(() => window.asked), true) }
    await page.click('text=Play here for now'); await page.reload(); await page.waitForSelector('.sign')
    assert.equal(await guide.count(), 0, 'only the first time')
    await page.click('.menu > .version >> text=Install'); assert.equal(await guide.count(), 1)
    assert.deepEqual(errors, []); await ctx.close()
  }
})

test('a chosen game can be put away again, and nothing can be selected as text', async () => {
  const { ctx, page, errors } = await open(FILE, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  const tile = page.locator('.window').nth(0), panel = page.locator('.info')
  assert.equal(await panel.isVisible(), false, 'only games at first')
  await tile.tap(); assert.equal(await panel.isVisible(), true)
  await tile.tap(); assert.equal(await panel.isVisible(), false, 'the same game again')
  await tile.tap(); await page.tap('.tools [aria-label=Close]'); assert.equal(await panel.isVisible(), false, 'the close button')
  await tile.tap(); await page.keyboard.press('Escape'); assert.equal(await panel.isVisible(), false, 'Escape')
  await tile.tap()
  assert.deepEqual(await page.evaluate(() => {
    const stopped = (el, type) => !el.dispatchEvent(new Event(type, { bubbles: true, cancelable: true })), about = document.querySelector('.about p')
    const field = document.body.appendChild(document.createElement('input'))
    getSelection().selectAllChildren(document.querySelector('.menu'))
    return [stopped(about, 'selectstart'), stopped(about, 'contextmenu'), stopped(field, 'selectstart'), getSelection().toString().trim()]
  }), [true, true, false, ''])
  assert.deepEqual(errors, []); await ctx.close()
})

test('favorites, difficulty during a game, achievements and time are kept', async () => {
  const { ctx, page, errors } = await open(FILE)
  await pick(page); await page.click('[aria-label="Add to favorites"]')
  await page.click('.chips >> text=Favorites'); assert.equal(await page.locator('.window').count(), 1)
  for (let i = 0; i < 2; i++) await page.click('.info [aria-label=Harder]')
  assert.match(await page.textContent('.dhead'), /3 · Fun/)
  await page.click('.big'); await page.waitForFunction(() => window.__shell.session && window.__shell.session.running)
  assert.equal(await page.evaluate(() => __shell.session.difficulty.step), 3)
  await collect(page, 1); await page.waitForSelector('.toast.news >> text=Achievement: Dot')
  await page.keyboard.press('Escape')
  for (let i = 0; i < 4; i++) await page.click('.pause [aria-label=Harder]')
  await page.click('text=Resume')
  assert.deepEqual(await page.evaluate(() => { const d = __shell.session.difficulty; return [d.step, d.level, d.mix([0, 10, 20])] }), [7, 1, 15])
  await page.evaluate(() => { __shell.step(180); __shell.session.startLoop() })
  await page.keyboard.press('Escape'); await page.click('text=Back to menu')
  assert.match(await page.textContent('.info .line'), /1 of 2 achievements/)
  await page.click('.info [aria-label=Easier]'); await page.click('.big'); await page.waitForFunction(() => window.__shell.session && window.__shell.session.running)
  assert.equal(await page.evaluate(() => __shell.session.difficulty.step), 6, 'the choice in the menu counts when continuing')
  await page.keyboard.press('Escape'); await page.click('text=Back to menu'); await page.reload()
  assert.equal(await page.evaluate(() => { const t = Object.values(__shell.profile.dev)[0].sandbox; return t >= 2 && t < 40 ? 'ok' : JSON.stringify(__shell.profile) }), 'ok')
  await page.click('.chips >> text=Recent'); assert.equal(await page.locator('.window').count(), 1)
  await page.click('button[aria-label=Progress]'); await page.waitForSelector('.gamebox >> text=Sandbox')
  assert.deepEqual(errors, []); await ctx.close()
})
