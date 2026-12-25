// Brasswake's maps, rules, soldiers and balance, run without a browser, then its controls in a real one.
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { chromium, devices } from 'playwright'
import { createMatch, step, seeded, noInput, claimHit } from '../src/games/brasswake/sim.js'
import { think } from '../src/games/brasswake/ai.js'
import { buildWorld, blocked, nodeAt, findPath } from '../src/games/brasswake/world.js'
import { maps } from '../src/games/brasswake/maps.js'
import { WEAPONS, MODES, PLAYER, BOT_SKILL, MATE_SKILL, BOT_GUNS, ZOMBIE_RULES, isPrimary } from '../src/games/brasswake/data.js'

const squads = (n, gun, skill = BOT_SKILL[1], mate = skill) => [...Array(n * 2)].map((_, i) => ({ name: 'P' + i, team: i < n ? 0 : 1, rival: i >= n, skill: i < n ? mate : skill, primary: typeof gun === 'function' ? gun(i) : gun, secondary: 'sparrow' }))
/** A whole match between computer soldiers. */
function play(opts, each) {
  const m = createMatch(opts), inputs = []
  let guard = 60 * 60 * 12
  while (m.phase !== 'over' && guard-- > 0) { if (each) each(m, inputs); step(m, inputs); m.events.length = 0 }
  return m
}

test('there are plenty of guns, most of them ready from the first match', () => {
  assert.ok(WEAPONS.length >= 18, `${WEAPONS.length} guns`)
  assert.ok(WEAPONS.filter(w => w.level === 1).length >= 10, 'ten or more guns at rank 1')
  assert.equal(new Set(WEAPONS.map(w => w.id)).size, WEAPONS.length); assert.equal(new Set(WEAPONS.map(w => w.name)).size, WEAPONS.length)
  for (const cls of ['rifle', 'smg', 'shotgun', 'sniper', 'lmg', 'pistol', 'launcher']) assert.ok(WEAPONS.some(w => w.cls === cls && w.level === 1), `a ${cls} at rank 1`)
  for (const id of BOT_GUNS) assert.ok(isPrimary(WEAPONS.find(w => w.id === id)))
  assert.ok(maps().length >= 4)
  for (const k of ['tdm', 'ffa', 'ctf', 'zom']) assert.ok(MODES[k])
})

test('every spawn, flag, shop and upper floor on every map can be walked to', () => {
  for (const map of maps()) for (const zom of [false, true]) {
    const w = buildWorld(map, zom), nav = w.nav
    const at = (p, what, r = 1.6) => { const i = nodeAt(nav, p.x, p.y || 0, p.z); assert.ok(i >= 0 && Math.hypot(nav.nodes[i].x - p.x, nav.nodes[i].z - p.z) < r, `${map.name}: ${what} at ${p.x},${p.z} is not on walkable ground`); return i }
    const home = at(map.spawns[0][0], 'first spawn')
    const points = [...map.spawns[0].map(p => [p, 'spawn']), ...map.spawns[1].map(p => [p, 'spawn']), ...map.flags.map(p => [p, 'flag'])]
    if (zom) points.push(...w.zspawns.map(p => [p, 'zombie spawn']))
    for (const [p, what] of points) {
      assert.ok(!blocked(w, p.x, p.y || 0, p.z, PLAYER.radius, PLAYER.height), `${map.name}: ${what} at ${p.x},${p.z} is inside something`)
      const i = at(p, what)
      assert.ok(i === home || findPath(nav, home, i), `${map.name}: no way from the first spawn to the ${what} at ${p.x},${p.z}`)
      assert.ok(i === home || findPath(nav, i, home), `${map.name}: no way back from the ${what} at ${p.x},${p.z}`)
    }
    if (zom) {
      assert.ok(w.zspawns.length >= 6, `${map.name}: ${w.zspawns.length} zombie spawns`)
      // shops stand against walls, so the test is: a walkable spot within reach of each
      for (const p of [...map.buys, map.crate, map.bench, ...map.perks]) assert.ok(nav.nodes.some(n => n.ok && Math.hypot(n.x - p.x, n.z - p.z) < 2.2 && Math.abs(n.y - (p.y || 0)) < 1.4), `${map.name}: nothing walkable beside the shop at ${p.x},${p.z}`)
    }
    // every walkable spot can be left again, and the high ground is part of the map
    for (const n of nav.nodes) if (n.ok) assert.ok(n.nb.length > 0, `${map.name}: a dead end at ${n.x},${n.y},${n.z}`)
    assert.ok(nav.nodes.some(n => n.ok && n.y >= 0.9), `${map.name}: no upper level is reachable`)
  }
})

test('nobody walks through a wall, leaves the map or runs faster than a sprint', () => {
  for (const map of maps()) {
    const r = seeded(11), m = createMatch({ mode: 'ffa', map, seed: 5, players: [...Array(8)].map((_, i) => ({ name: 'P' + i, team: i % 2, human: true, primary: 'wasp' })) })
    const ins = m.players.map(() => noInput())
    for (let t = 0; t < 60 * 40; t++) {
      if (t % 20 === 0) for (const inp of ins) Object.assign(inp, { mx: r() * 2 - 1, mf: r() * 2 - 1, dyaw: (r() - 0.5) * 0.3, sprint: r() < 0.6, jump: r() < 0.3, fire: false })
      const was = m.players.map(p => [p.x, p.z, p.alive])
      step(m, ins); m.events.length = 0
      for (const p of m.players) {
        if (!p.alive) continue
        assert.ok(!blocked(m.world, p.x, p.y + 0.01, p.z, PLAYER.radius - 0.02, PLAYER.height - 0.05), `${map.name}: inside a wall at ${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)}`)
        assert.ok(Math.abs(p.x) <= map.hx && Math.abs(p.z) <= map.hz && p.y >= 0 && p.y < 12, `${map.name}: out of the map`)
        const [x, z, alive] = was[p.i]
        if (alive) assert.ok(Math.hypot(p.x - x, p.z - z) * 60 <= PLAYER.sprint * 1.12 + 0.01, `${map.name}: moved at ${(Math.hypot(p.x - x, p.z - z) * 60).toFixed(1)} m/s`)
      }
    }
  }
})

test('team deathmatch is fair to both sides on every map, and every match ends', () => {
  let a = 0, b = 0
  for (const map of maps()) {
    let wa = 0, wb = 0
    for (let s = 1; s <= 10; s++) {
      const m = play({ mode: 'tdm', map, seed: s * 7 + 1, players: squads(4, 'kestrel') })
      assert.equal(m.phase, 'over', `${map.name}: the match never ended`)
      assert.ok(m.t <= MODES.tdm.time + 1)
      assert.ok(m.score[0] + m.score[1] >= 20, `${map.name}: only ${m.score[0] + m.score[1]} kills`)
      if (m.winner === 0) wa++; else if (m.winner === 1) wb++
    }
    assert.ok(wa >= 2 && wb >= 2, `${map.name}: sides won ${wa} and ${wb} of 10`)
    a += wa; b += wb
  }
  assert.ok(a / (a + b) > 0.36 && a / (a + b) < 0.64, `across the maps the first side won ${a} of ${a + b}`)
})

test('no main gun rules the others, and none is useless', () => {
  // squads carrying one gun each against the all-rounder
  for (const w of WEAPONS.filter(w => isPrimary(w) && w.cls !== 'special')) {
    let won = 0, kills = 0, lost = 0
    for (let s = 1; s <= 6; s++) { const m = play({ mode: 'tdm', map: maps()[s % 4], seed: s * 13, players: squads(3, i => i < 3 ? w.id : 'kestrel') }); if (m.winner === 0) won++; kills += m.score[0]; lost += m.score[1] }
    const share = kills / (kills + lost)
    // shotguns are for doorways: computer squads that carry nothing else are allowed to lose more of the open ground
    assert.ok(share > (w.cls === 'shotgun' ? 0.22 : 0.33) && share < 0.67, `${w.name} squads took ${(share * 100).toFixed(0)}% of the kills against Kestrel squads`)
  }
})

test('capture the flag: flags are taken and brought home on every map', () => {
  for (const map of maps()) {
    let caps = 0, takes = 0
    for (let s = 1; s <= 5; s++) {
      const m = createMatch({ mode: 'ctf', map, seed: s * 31, players: squads(4, i => BOT_GUNS[i % BOT_GUNS.length]) })
      let guard = 60 * 60 * 8
      while (m.phase !== 'over' && guard-- > 0) { step(m, []); for (const e of m.events) if (e.type === 'flag' && e.what === 'take') takes++; m.events.length = 0 }
      assert.equal(m.phase, 'over'); caps += m.score[0] + m.score[1]
    }
    assert.ok(takes >= 5, `${map.name}: flags were lifted ${takes} times in 5 matches`)
    assert.ok(caps >= 2, `${map.name}: ${caps} captures in 5 matches`)
  }
})

test('Deadwake: waves grow, a squad of computer soldiers survives the first few, and it always ends', () => {
  for (const map of maps()) {
    const m = createMatch({ mode: 'zom', map, seed: 9, zrules: ZOMBIE_RULES[0], players: [{ name: 'You', team: 0, human: true, skill: MATE_SKILL }, { name: 'A', team: 0, skill: MATE_SKILL }, { name: 'B', team: 0, skill: MATE_SKILL }] })
    let guard = 60 * 60 * 30, most = 0
    while (m.phase !== 'over' && guard-- > 0) {
      const me = m.players[0]; if (!me.bot) me.bot = {}
      step(m, [me.alive ? think(m, me, 1 / 60) : noInput()]); m.events.length = 0
      most = Math.max(most, m.zombies.filter(z => z.alive).length)
    }
    assert.ok(m.z.wave >= 4, `${map.name}: the squad fell on wave ${m.z.wave}`)
    assert.ok(most <= 40, `${map.name}: ${most} zombies at once`)
    assert.ok(m.z.kills > 30)
  }
})

test('an easy start: a clumsy beginner on Fun wins most deathmatches and lasts three waves', () => {
  // The beginner reacts late, aims badly, turns slowly, never throws and often just stands there.
  const clumsy = { react: 1.1, wander: 0.15, turn: 2.6, hurt: 1, strafe: 0, head: 0, nade: 0, chase: 0.2, rivalHp: 100 }
  let wins = 0, N = 0, kd = 0
  for (const map of maps()) for (let s = 1; s <= 5; s++) {
    const players = squads(4, i => BOT_GUNS[(i + s) % BOT_GUNS.length], BOT_SKILL[0], MATE_SKILL)
    Object.assign(players[0], { human: true, skill: clumsy, primary: 'kestrel' })
    const m = createMatch({ mode: 'tdm', map, seed: s * 17 + 3, players }), me = m.players[0], r = seeded(s)
    let idle = 0, guard = 60 * 60 * 8
    while (m.phase !== 'over' && guard-- > 0) {
      let inp = noInput()
      if (me.alive) { if (!me.bot) me.bot = {}; inp = { ...think(m, me, 1 / 60) }; if (idle-- > 0) { inp.mx = 0; inp.mf = 0; inp.fire = false } else if (r() < 0.004) idle = 90 }
      step(m, [inp]); m.events.length = 0
    }
    N++; if (m.winner === 0) wins++
    kd += me.kills / Math.max(1, me.deaths)
  }
  assert.ok(wins >= N * 0.6, `the beginner's side won ${wins} of ${N}`)
  assert.ok(kd / N > 0.45, `the beginner's kills per death came to ${(kd / N).toFixed(2)}`)
  // Fun is easier than Hard, and Hard easier than Brutal, for the same squad.
  const share = skill => { let a = 0, b = 0; for (let s = 1; s <= 8; s++) { const m = play({ mode: 'tdm', map: maps()[s % 4], seed: s * 5, players: squads(4, 'kestrel', skill, MATE_SKILL) }); a += m.score[0]; b += m.score[1] } return a / (a + b) }
  const fun = share(BOT_SKILL[0]), hard = share(BOT_SKILL[1]), brutal = share(BOT_SKILL[2])
  assert.ok(fun > hard + 0.03 && hard > brutal + 0.03, `kill share on Fun, Hard, Brutal: ${fun.toFixed(2)}, ${hard.toFixed(2)}, ${brutal.toFixed(2)}`)
})

test('the campaign: ten missions on real maps, every line spoken by someone in the cast, and a held Deadwake mission is a win', async () => {
  const { MISSIONS, CAST, DEADWAKE_RADIO } = await import('../src/games/brasswake/story.js')
  assert.equal(MISSIONS.length, 10); assert.equal(new Set(MISSIONS.map(m => m.id)).size, 10)
  for (const ms of MISSIONS) {
    assert.ok(maps().some(m => m.id === ms.map) && MODES[ms.mode], ms.id)
    assert.ok(ms.brief.length >= 2 && ms.win && ms.lose && ms.place && ms.radio.start, ms.id)
    for (const [who, text] of [...ms.brief, ...Object.values(ms.radio)]) assert.ok(CAST[who] && text.length > 8 && text.length < 260, `${ms.id}: ${who}`)
    if (ms.mode === 'zom') assert.ok(ms.goalWave >= 3); else assert.ok(ms.limit > 0 && ms.time > 0 && ms.rivals >= ms.mates)
  }
  for (const l of Object.values(DEADWAKE_RADIO)) assert.ok(CAST[l[0]])
  const m = createMatch({ mode: 'zom', map: maps()[3], seed: 4, zrules: ZOMBIE_RULES[0], goalWave: 2, players: [{ name: 'You', team: 0, human: true, skill: MATE_SKILL }, { name: 'A', team: 0, skill: MATE_SKILL }, { name: 'B', team: 0, skill: MATE_SKILL }] })
  let guard = 60 * 60 * 10
  while (m.phase !== 'over' && guard-- > 0) { const me = m.players[0]; if (!me.bot) me.bot = {}; step(m, [me.alive ? think(m, me, 1 / 60) : noInput()]); m.events.length = 0 }
  assert.equal(m.winner, 0, 'three soldiers could not hold two waves on Fun'); assert.equal(m.z.wave, 2)
})

test('five kills in a row call a mortar strike that lands on the other side, and a chest-high ledge can be climbed', () => {
  const map = maps()[0], m = createMatch({ mode: 'tdm', map, seed: 3, players: squads(4, 'kestrel') })
  while (m.phase !== 'live') step(m, [])
  for (const p of m.players) p.ctrl = 'remote' // everyone stands still
  const me = m.players[0], rivals = m.players.filter(p => p.team === 1), seen = []
  me.human = true
  for (let k = 0; k < 5; k++) { const o = rivals[k % 2]; o.alive = true; o.hp = 1; o.prot = 0; claimHit(m, me, { kind: 'p', id: o.i, dmg: 50, w: 'kestrel' }); step(m, []); seen.push(...m.events.map(e => e.type)); m.events.length = 0 }
  assert.equal(me.streak, 5); assert.ok(seen.includes('strike'), 'no strike was called'); assert.ok(m.strikes.length >= 1)
  const marks = m.strikes.map(s => [s.x, s.z])
  for (const [x, z] of marks) assert.ok(m.players.filter(p => p.team === 0).every(p => Math.hypot(p.x - x, p.z - z) > 5), 'a round was aimed at the caller\'s own squad')
  let booms = 0
  for (let t = 0; t < 60 * 5; t++) { step(m, []); for (const e of m.events) if (e.type === 'boom' && e.w === 'mortar') booms++; m.events.length = 0 }
  assert.equal(booms, marks.length); assert.equal(m.strikes.length, 0)
  // climbing: find a ledge between 0.8 and 1.3 m with room on top, walk at it and jump
  let climbed = 0, tried = 0
  for (const mp of maps()) {
    const w = buildWorld(mp), nodes = w.nav.nodes
    const tops = nodes.filter(n => n.ok && n.y >= 0.8 && n.y <= 1.3)
    for (const top of tops) {
      const from = nodes.find(n => n.ok && n.y === 0 && Math.abs(n.x - top.x) + Math.abs(n.z - top.z) === 2 && (n.x === top.x || n.z === top.z) && !nodes.some(q => q.y > 0 && q.y < top.y && Math.hypot(q.x - (n.x + top.x) / 2, q.z - (n.z + top.z) / 2) < 0.9))
      if (!from || tried >= 6) continue
      tried++
      const mm = createMatch({ mode: 'ffa', map: mp, seed: 1, players: [{ name: 'a', team: 0, human: true }, { name: 'b', team: 1, human: true }] })
      while (mm.phase !== 'live') step(mm, [noInput(), noInput()])
      const p = mm.players[0]; Object.assign(p, { x: from.x, y: 0, z: from.z, yaw: Math.atan2(-(top.x - from.x), -(top.z - from.z)), vx: 0, vz: 0, ground: true })
      for (let t = 0; t < 90 && p.y < top.y - 0.01; t++) step(mm, [{ ...noInput(), mf: 1, jump: t > 8 }, noInput()])
      if (Math.abs(p.y - top.y) < 0.02 && !blocked(mm.world, p.x, p.y + 0.01, p.z, PLAYER.radius - 0.02, PLAYER.height - 0.05)) climbed++
    }
  }
  assert.ok(tried >= 2, 'no ledges found to try'); assert.ok(climbed >= tried - 1, `climbed ${climbed} of ${tried} ledges`)
})

// ---- the real page, with real fingers and keys
const FILE = 'file://' + resolve('dist/dev.html')
let browser
before(async () => { browser = await chromium.launch() })
after(async () => { await browser.close() })

async function open(viewport, phone = true) {
  const ctx = await browser.newContext(phone ? { ...devices['iPhone 13'], viewport } : { viewport })
  const page = await ctx.newPage(), errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(`${FILE}#play=brasswake`)
  await page.waitForFunction(() => window.__shell && __shell.session && __shell.session.running)
  const cdp = await ctx.newCDPSession(page)
  const touch = (type, points = []) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, n]) => ({ x, y, id: n })) })
  const me = () => page.evaluate(() => { const k = __shell.session.instance.peek(), p = k.me; return p && { x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch, shots: p.stats.shots, ads: p.ads, cur: p.cur, nades: p.nades, alive: p.alive, ammo: p.guns[p.cur].ammo } })
  // Rivals are sent away so that the test is about the controls and not about surviving.
  const live = async () => { await page.waitForFunction(() => { const k = __shell.session.instance.peek(); return k.m && k.m.phase === 'live' }, null, { timeout: 20000 }); await page.evaluate(() => { const k = __shell.session.instance.peek(); for (const p of k.m.players) if (p !== k.me) { p.alive = false; p.respawn = 1e9 } }) }
  const wait = ms => page.waitForTimeout(ms)
  return { ctx, page, errors, touch, me, live, wait }
}

for (const [name, viewport] of [['an iPhone held sideways', { width: 844, height: 390 }], ['a small Android held sideways', { width: 740, height: 360 }]]) {
  test(`touch on ${name}: a tap starts a match, the stick walks, a drag aims and every button does its job`, async () => {
    const { ctx, page, errors, touch, me, live, wait } = await open(viewport)
    const W = viewport.width, H = viewport.height
    const start = await page.locator('button', { hasText: /^Play now/ }).boundingBox()
    await touch('touchStart', [[start.x + start.width / 2, start.y + start.height / 2, 1]]); await touch('touchEnd')
    await live()
    const read = () => page.evaluate(() => [...document.querySelectorAll('.bw-pad > *')].map(e => { const r = e.getBoundingClientRect(); return { id: e.textContent, x: r.x, y: r.y, w: r.width, h: r.height } }).filter(p => p.w > 0))
    // Auto shoot is on to begin with: four buttons and no Fire. Switched off, Fire comes back.
    assert.deepEqual((await read()).map(p => p.id).sort(), ['AIM', 'JUMP', 'NADE', 'SWAP'])
    await page.evaluate(() => { const k = __shell.session.instance.peek(); k.save.opts.auto = false; k.hud.setAuto(false) })
    const pads = await read()
    assert.equal(pads.length, 5)
    for (const p of pads) assert.ok(p.w >= 44 && p.x >= 0 && p.y >= 0 && p.x + p.w <= W && p.y + p.h <= H, `the ${p.id} button is too small or off the screen`)
    for (const a of pads) for (const b of pads) if (a !== b) assert.ok(Math.hypot(a.x + a.w / 2 - b.x - b.w / 2, a.y + a.h / 2 - b.y - b.h / 2) >= (a.w + b.w) / 2 - 2, `${a.id} and ${b.id} overlap`)
    const mid = id => { const p = pads.find(p => p.id === id); return [p.x + p.w / 2, p.y + p.h / 2] }
    // the left thumb walks
    const a = await me()
    await touch('touchStart', [[110, H - 100, 1]]); await touch('touchMove', [[110, H - 170, 1]])
    await wait(700)
    const b = await me()
    assert.ok(Math.hypot(b.x - a.x, b.z - a.z) > 1, 'the stick did not move the soldier')
    // while a second finger drags the view round
    await touch('touchStart', [[110, H - 170, 1], [W * 0.6, H * 0.4, 2]])
    for (let i = 1; i <= 6; i++) { await touch('touchMove', [[110, H - 170, 1], [W * 0.6 + i * 15, H * 0.4 + i * 4, 2]]); await wait(30) }
    await touch('touchEnd', [[W * 0.6 + 90, H * 0.4 + 24, 2]])
    await wait(100)
    const c = await me()
    assert.ok(Math.abs(c.yaw - b.yaw) > 0.2 && Math.abs(c.pitch - b.pitch) > 0.03, 'dragging did not turn the view')
    await touch('touchEnd', [[110, H - 170, 1]])
    // fire holds, and a drag that starts on Fire still aims
    await touch('touchStart', [[...mid('FIRE'), 3]]); await wait(150)
    await touch('touchMove', [[mid('FIRE')[0] - 40, mid('FIRE')[1], 3]]); await wait(350)
    await touch('touchEnd')
    const d = await me()
    assert.ok(d.shots >= 3, `held Fire and ${d.shots} shots left the gun`)
    assert.ok(Math.abs(d.yaw - c.yaw) > 0.1, 'dragging from the Fire button did not aim')
    // the rest
    const tap = async id => { await touch('touchStart', [[...mid(id), 4]]); await wait(90); await touch('touchEnd'); await wait(90) }
    await tap('JUMP'); const up = await me(); assert.ok(up.y > 0.05, 'Jump did nothing')
    await tap('AIM'); await wait(400); assert.ok((await me()).ads > 0.8, 'Aim did not bring the sights up')
    await tap('AIM'); await wait(400); assert.ok((await me()).ads < 0.2, 'a second tap on Aim did not lower them')
    await tap('NADE'); await wait(200); assert.equal((await me()).nades, d.nades - 1, 'no grenade was thrown')
    await tap('SWAP'); await wait(600); assert.equal((await me()).cur, 1, 'Swap did not change guns')
    await tap('SWAP'); await wait(600)
    const ammo = await page.locator('.bw-ammo').boundingBox()
    assert.ok(ammo.x >= 0 && ammo.x + ammo.width <= W && ammo.y + ammo.height <= H)
    await touch('touchStart', [[ammo.x + ammo.width / 2, ammo.y + ammo.height / 2, 5]]); await wait(90); await touch('touchEnd')
    await page.waitForFunction(n => { const p = __shell.session.instance.peek().me; return p.guns[p.cur].ammo > n }, d.ammo, { timeout: 12000 }) // a tap on the ammo count reloads
    // auto shoot and the automatic knife: a rival put in the sights is shot with no button held, and knifed at arm's length
    const put = dist => page.evaluate(dist => { const k = __shell.session.instance.peek(), me = k.me, t = k.m.players.find(p => p.team !== me.team), nodes = k.m.world.nav.nodes.filter(n => n.ok && Math.abs(n.y - me.y) < 0.1)
      const open = (x, z) => nodes.some(n => Math.abs(n.x - x) < 0.5 && Math.abs(n.z - z) < 0.5)
      const spot = nodes.filter(n => { const d = Math.hypot(n.x - me.x, n.z - me.z); if (d < dist[0] || d > dist[1]) return false; for (let i = 1; i < 12; i++) if (!open(me.x + (n.x - me.x) * i / 12, me.z + (n.z - me.z) * i / 12)) return false; return true })[0]
      Object.assign(t, { alive: true, hp: 100000, maxHp: 100000, x: spot.x, y: spot.y, z: spot.z, ctrl: 'remote', prot: 0 }); me.yaw = Math.atan2(-(t.x - me.x), -(t.z - me.z)); me.pitch = 0; me.vx = me.vz = 0; return me.stats.shots }, dist)
    await page.evaluate(() => { const k = __shell.session.instance.peek(); k.save.opts.auto = true; k.hud.setAuto(true) })
    const shots = await put([4, 8]); await wait(700)
    assert.ok((await me()).shots >= shots + 2, 'auto shoot did not fire at a rival in the sights')
    const knife = await page.evaluate(() => __shell.session.instance.peek().me.stats.knife)
    await page.evaluate(() => { const k = __shell.session.instance.peek(), me = k.me, t = k.m.players.find(p => p.ctrl === 'remote' && p.alive); t.hp = 100; t.maxHp = 100; const d = Math.hypot(t.x - me.x, t.z - me.z); me.x = t.x - (t.x - me.x) / d * 1.3; me.z = t.z - (t.z - me.z) / d * 1.3; me.guns[me.cur].ammo = 0; me.guns[me.cur].reserve = 0 })
    await page.waitForFunction(k => __shell.session.instance.peek().me.stats.knife > k, knife, { timeout: 5000 })
    assert.equal(await page.evaluate(() => getSelection().toString()), '')
    assert.deepEqual(errors, [])
    await ctx.close()
  })
}

test('keys and mouse on a computer: a whole short match, played and finished', async () => {
  const { ctx, page, errors, me, live, wait } = await open({ width: 1280, height: 720 }, false)
  await page.locator('button', { hasText: /^Play now/ }).click()
  await live()
  const a = await me()
  await page.keyboard.down('KeyW')
  await page.waitForFunction(([x, z]) => { const p = __shell.session.instance.peek().me; return Math.hypot(p.x - x, p.z - z) > 1.5 }, [a.x, a.z], { timeout: 12000 }) // W walks
  await page.keyboard.up('KeyW')
  await page.keyboard.down('KeyJ'); await wait(400); await page.keyboard.up('KeyJ')
  assert.ok((await me()).shots >= 2, 'the fire key did not shoot')
  await page.keyboard.press('Space'); await wait(60); assert.ok((await me()).y > 0.02, 'Space did not jump')
  await page.keyboard.press('KeyQ'); await wait(600); assert.equal((await me()).cur, 1)
  // finish the match and bank it
  await page.evaluate(() => { const k = __shell.session.instance.peek(); k.m.score[0] = k.m.limit })
  await page.waitForFunction(() => __shell.session.instance.peek().state === 'menu', null, { timeout: 20000 })
  const text = await page.evaluate(() => document.body.innerText)
  assert.match(text, /Victory/i)
  assert.ok(await page.evaluate(() => __shell.session.instance.peek().save.xp > 0), 'no experience was banked')
  assert.deepEqual(errors, [])
  await ctx.close()
})

test('the campaign in the browser: briefing, a mission with radio lines, a win, and the next mission opens', async () => {
  const { ctx, page, errors, live } = await open({ width: 844, height: 390 })
  await page.locator('button', { hasText: /^Campaign/ }).tap()
  assert.equal(await page.locator('.bw-story button:not([disabled])').count(), 1)
  await page.locator('button', { hasText: /^Start the campaign/ }).tap()
  await page.waitForSelector('.bw-lines div')
  await page.locator('button', { hasText: /^Start mission/ }).tap()
  await live()
  await page.waitForSelector('.bw-radio.on', { timeout: 8000 })
  assert.match(await page.locator('.bw-radio').innerText(), /REYES/i)
  await page.evaluate(() => { const m = __shell.session.instance.peek().m; m.score[0] = m.limit })
  await page.waitForSelector('text=Mission complete', { timeout: 20000 })
  assert.equal(await page.evaluate(() => __shell.session.instance.peek().save.story.done), 1)
  await page.locator('button', { hasText: /^Next mission/ }).tap()
  await page.waitForSelector('text=2. Manifest')
  await page.locator('button', { hasText: /Back/ }).tap()
  assert.equal(await page.locator('.bw-story button:not([disabled])').count(), 2)
  assert.deepEqual(errors, [])
  await ctx.close()
})
