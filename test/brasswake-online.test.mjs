// Brasswake online: two browsers join by trading links, then play one match on two devices. The host is the referee;
// each device moves and fires its own soldier. Run on a clean line and on a slow, lossy one. Needs `npm run dev` first.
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
const live = page => page.waitForFunction(() => { const k = __shell.session.instance.peek(); return k.m && k.m.phase === 'live' }, null, { timeout: 45000 })
const who = (page, i) => dbg(page, i => { const p = __shell.session.instance.peek().m.players[i]; return { x: p.x, y: p.y, z: p.z, yaw: p.yaw, hp: p.hp, alive: p.alive, kills: p.kills, team: p.team, pay: p.pay } }, i)
const near = (a, b, d, what) => assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < d, `${what}: ${Math.hypot(a.x - b.x, a.z - b.z).toFixed(2)} m apart`)

async function joinUp(rough) {
  const a = await device({ viewport: { width: 1100, height: 650 } }), b = await device({ ...devices['Pixel 7'], viewport: { width: 915, height: 412 } })
  const host = await a.open('#play=brasswake'); await running(host)
  await host.click('button:has-text("Online with a friend")'); await host.click('button:has-text("Host a match")')
  await host.click('button:has-text("Copy link")', { timeout: 15000 })
  const invite = (await dbg(host, () => __copied)).pop()
  assert.match(invite, /#join=brasswake\.1[\w-]{40,}$/)
  const guest = await b.open(hashOf(invite)); await running(guest) // the invite link opens the game and goes straight to joining
  await guest.tap('button:has-text("Copy link")', { timeout: 20000 })
  const reply = (await dbg(guest, () => __copied)).pop()
  const tab = await a.open(hashOf(reply)); await tab.waitForSelector('text=Code received')
  await host.waitForSelector('text=Online lobby', { timeout: 45000 }); await guest.waitForSelector('text=Online lobby', { timeout: 45000 })
  if (rough) for (const p of [host, guest]) await dbg(p, r => { __shell.session.instance.peek().online.link.rough = r }, rough)
  return { a, b, host, guest }
}

for (const [name, rough, slack] of [['a clean line', null, 1.2], ['a slow, lossy line (120 ms each way, 10% lost)', { lag: 120, jitter: 30, loss: 0.1 }, 2.5]]) {
  test(`online deathmatch on ${name}: both devices see the same match, the friend's shots count, and it ends for both`, { timeout: 240000 }, async t => {
    const { host, guest, a, b } = await joinUp(rough)
    t.after(async () => { await a.ctx.close().catch(() => {}); await b.ctx.close().catch(() => {}) })
    await host.waitForSelector('text=They carry')
    await host.click('button:has-text("Dry Dock")'); await guest.waitForSelector('text=Team Deathmatch on Dry Dock')
    await host.click('button:has-text("Start match")')
    await live(host); await live(guest)
    assert.equal(await dbg(guest, () => __shell.session.instance.peek().me.i), 1)
    assert.equal(await dbg(host, () => __shell.session.instance.peek().m.players.length), await dbg(guest, () => __shell.session.instance.peek().m.players.length))
    // The computer soldiers stand still for this, so the test is about the two devices.
    await dbg(host, () => { const m = __shell.session.instance.peek().m; for (const p of m.players) if (p.i > 1) { p.ctrl = 'remote'; p.tx = p.x; p.ty = p.y; p.tz = p.z; p.tyaw = p.yaw; p.tpitch = 0; p.vx = p.vz = 0 } })
    // Each walks on their own device, and the other device sees it.
    const h0 = await who(host, 0), g0 = await who(guest, 1)
    await host.keyboard.down('KeyW')
    const cdp = await b.ctx.newCDPSession(guest)
    const touch = (type, points = []) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, n]) => ({ x, y, id: n })) })
    await touch('touchStart', [[120, 300, 1]]); await touch('touchMove', [[120, 240, 1]])
    await host.waitForTimeout(900)
    await host.keyboard.up('KeyW'); await touch('touchEnd')
    await host.waitForTimeout(700)
    const h1 = await who(host, 0), g1 = await who(guest, 1)
    assert.ok(Math.hypot(h1.x - h0.x, h1.z - h0.z) > 1.5, 'the host did not walk'); assert.ok(Math.hypot(g1.x - g0.x, g1.z - g0.z) > 1, 'the friend did not walk')
    near(await who(guest, 0), h1, slack, 'the host, as the friend sees them')
    near(await who(host, 1), g1, slack, 'the friend, as the host sees them')
    // The host stands a rival in front of the friend; the friend's sights are on it and the gun fires by itself.
    const target = await dbg(host, () => {
      const m = __shell.session.instance.peek().m, f = m.players[1], t = m.players.find(p => p.i > 1 && p.team !== f.team), nodes = m.world.nav.nodes.filter(n => n.ok && Math.abs(n.y - f.y) < 0.1)
      const open = (x, z) => nodes.some(n => Math.abs(n.x - x) < 0.5 && Math.abs(n.z - z) < 0.5)
      const spot = nodes.filter(n => { const d = Math.hypot(n.x - f.x, n.z - f.z); if (d < 3 || d > 7) return false; for (let k = 1; k < 12; k++) if (!open(f.x + (n.x - f.x) * k / 12, f.z + (n.z - f.z) * k / 12)) return false; return true })[0]
      t.tx = t.x = spot.x; t.tz = t.z = spot.z; t.ty = t.y = spot.y; t.hp = t.maxHp
      return t.i
    })
    const spot = await who(host, target)
    await guest.waitForFunction(([i, x, z]) => { const t = __shell.session.instance.peek().m.players[i]; return Math.hypot(t.x - x, t.z - z) < 0.3 }, [target, spot.x, spot.z], { timeout: 8000 })
    await dbg(guest, i => { const k = __shell.session.instance.peek(), t = k.m.players[i], me = k.me; me.yaw = Math.atan2(-(t.x - me.x), -(t.z - me.z)); me.pitch = 0 }, target)
    const fire = await guest.locator('.bw-pad > *', { hasText: 'FIRE' }).boundingBox()
    await touch('touchStart', [[fire.x + fire.width / 2, fire.y + fire.height / 2, 2]])
    await host.waitForFunction(i => !__shell.session.instance.peek().m.players[i].alive || __shell.session.instance.peek().m.players[i].deaths > 0, target, { timeout: 15000 }).catch(async () => {
      const g = await dbg(guest, i => { const k = __shell.session.instance.peek(), t = k.m.players[i], me = k.me; return { shots: me.stats.shots, ammo: me.guns[me.cur].ammo, me: [me.x, me.y, me.z, me.yaw, me.pitch, me.alive], t: [t.x, t.y, t.z, t.alive, t.hp], client: k.m.client, phase: k.m.phase } }, target)
      const h = await dbg(host, i => { const k = __shell.session.instance.peek(), t = k.m.players[i], f = k.m.players[1]; return { t: [t.x, t.y, t.z, t.alive, t.hp, t.prot], f: [f.x, f.y, f.z, f.yaw, f.alive, f.spawns], hits: f.stats.hits } }, target)
      assert.fail('the friend never killed the rival: ' + JSON.stringify({ g, h }))
    })
    await touch('touchEnd')
    await guest.waitForFunction(() => __shell.session.instance.peek().me.kills >= 1, null, { timeout: 8000 })
    assert.ok((await who(host, 1)).kills >= 1, 'the host did not count the friend\'s kill')
    assert.ok(await dbg(host, () => __shell.session.instance.peek().m.score[0] >= 1))
    // The host is hurt on their own device and the friend sees the health go.
    await dbg(host, () => { const k = __shell.session.instance.peek(); k.me.hp = 40; k.me.hurtT = k.m.t })
    await guest.waitForFunction(() => __shell.session.instance.peek().m.players[0].hp <= 60, null, { timeout: 8000 })
    // The match ends for both and both land back in the lobby.
    await dbg(host, () => { const m = __shell.session.instance.peek().m; m.score[0] = m.limit })
    await host.waitForSelector('text=Victory', { timeout: 20000 }); await guest.waitForSelector('text=Victory', { timeout: 20000 })
    await host.click('button:has-text("Play again")'); await guest.tap('button:has-text("Play again")')
    await host.waitForSelector('text=Online lobby'); await guest.waitForSelector('text=Online lobby')
    assert.deepEqual(a.errors, []); assert.deepEqual(b.errors, [])
  })
}

test('online Deadwake: the friend sees the same dead, earns pay for hits and buys a gun from the host\'s shop', { timeout: 240000 }, async t => {
  const { host, guest, a, b } = await joinUp(null)
  t.after(async () => { await a.ctx.close().catch(() => {}); await b.ctx.close().catch(() => {}) })
  await host.waitForSelector('text=They carry')
  await host.click('button:has-text("Deadwake")'); await guest.waitForSelector('text=against the dead')
  await host.click('button:has-text("Start match")')
  await live(host); await live(guest)
  await host.waitForFunction(() => __shell.session.instance.peek().m.zombies.filter(z => z.alive).length >= 3, null, { timeout: 30000 })
  await guest.waitForFunction(() => __shell.session.instance.peek().m.zombies.filter(z => z.alive).length >= 3, null, { timeout: 10000 })
  const far = await dbg(host, () => { const m = __shell.session.instance.peek().m; return m.zombies.filter(z => z.alive).map(z => [z.id, z.x, z.z]) })
  const seen = await dbg(guest, () => { const m = __shell.session.instance.peek().m; return Object.fromEntries(m.zombies.map(z => [z.id, [z.x, z.z]])) })
  let matched = 0
  for (const [id, x, z] of far) if (seen[id] && Math.hypot(seen[id][0] - x, seen[id][1] - z) < 2.5) matched++
  assert.ok(matched >= Math.min(3, far.length - 1), `only ${matched} of ${far.length} of the dead are in the same place on both devices`)
  // a claim from the friend's device hurts one of the dead, and the pay for it comes back
  const pay0 = (await who(guest, 1)).pay
  await dbg(guest, () => { const k = __shell.session.instance.peek(), z = k.m.zombies.find(z => z.alive); k.m.events.push({ type: 'claim', kind: 'z', id: z.id, dmg: 5000, head: true, w: 'sparrow' }) })
  await guest.waitForFunction(p => __shell.session.instance.peek().me.pay > p, pay0, { timeout: 8000 })
  assert.ok((await who(host, 1)).kills >= 1)
  // the friend walks up to a shop board on the wall and buys
  await dbg(host, () => { const m = __shell.session.instance.peek().m; m.players[1].pay = 5000 })
  await guest.waitForFunction(() => __shell.session.instance.peek().me.pay >= 5000, null, { timeout: 8000 })
  const shop = await dbg(guest, () => { const k = __shell.session.instance.peek(), b = k.m.map.buys[0], n = k.m.world.nav.nodes.filter(n => n.ok && Math.abs(n.y - (b.y || 0)) < 0.5).sort((p, q) => Math.hypot(p.x - b.x, p.z - b.z) - Math.hypot(q.x - b.x, q.z - b.z))[0]; Object.assign(k.me, { x: n.x, y: n.y, z: n.z }); return b.w })
  await guest.waitForSelector('.bw-use:not([hidden])', { timeout: 8000 })
  await guest.tap('.bw-use')
  await guest.waitForFunction(w => __shell.session.instance.peek().me.guns.some(g => g.id === w), shop, { timeout: 8000 })
  assert.ok((await who(guest, 1)).pay < 5000)
  assert.deepEqual(a.errors, []); assert.deepEqual(b.errors, [])
})
