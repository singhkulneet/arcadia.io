// Saltwater City: the story data holds together, cars handle sensibly, and the whole story can be played through
// in a real browser, with real touches for the controls a phone player uses first.
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { chromium, devices } from 'playwright'
import game from '../src/games/saltwater-city/index.js'
import { STORY, CAST, CHAPTERS, PEOPLE, NEWS, ENDINGS, FIRST_EDITION, SECOND_EDITION } from '../src/games/saltwater-city/story.js'
import { buildMap, PLACES, WEST, EAST, NORTH, SHORE, roadX, roadZ, NX, NZ } from '../src/games/saltwater-city/map.js'
import { makeCar, drive, hitWalls } from '../src/games/saltwater-city/cars.js'
import { VEHICLES, WEAPONS } from '../src/games/saltwater-city/data.js'
import { SCENARIOS } from '../src/games/saltwater-city/scenarios.js'

const TYPES = new Set([...SCENARIOS, 'go', 'car', 'deliver', 'kill', 'survive', 'destroy', 'chase', 'grab', 'choice', 'lose', 'route'])
const ids = STORY.map(s => s.id)

test('every job has known steps, places, speakers and weapons', () => {
  assert.equal(new Set(ids).size, STORY.length, 'job ids are unique')
  const place = (at, where) => {
    if (at == null) return
    if (typeof at === 'string') return assert.ok(PLACES[at] || at === 'car', `${where}: no place called ${at}`)
    if (Array.isArray(at)) return assert.ok(at[0] >= 0 && at[0] <= NX && at[1] >= 0 && at[1] <= NZ, `${where}: block ${at} is off the map`)
    assert.ok(at.x > WEST && at.x < EAST && at.z > NORTH && at.z < SHORE, `${where}: point is off the map`)
  }
  const lines = (list, where) => { for (const [who, text] of list || []) assert.ok(who in CAST && text, `${where}: ${who} is not in the cast`) }
  let chapter = 0
  for (const s of STORY) {
    assert.ok(s.chapter >= chapter && s.chapter < CHAPTERS.length, `${s.id}: chapters run in order`)
    chapter = s.chapter
    assert.ok(PLACES[s.giver], `${s.id}: giver`)
    assert.ok(s.intro.length >= 2 && s.outro.length && s.steps.length, s.id)
    lines(s.intro, s.id); lines(s.outro, s.id); lines(s.call, s.id)
    for (const st of s.steps) {
      assert.ok(TYPES.has(st.type), `${s.id}: unknown step ${st.type}`)
      assert.ok(st.text || st.type === 'scene', `${s.id}: a ${st.type} step says what to do`)
      place(st.at, s.id); place(st.from, s.id)
      for (const p of [...(st.route || []), ...(st.points || [])]) place(p, s.id)
      lines(st.lines, s.id); lines(st.say, s.id)
      for (const b of st.banter || []) lines([[b[1], b[2]]], s.id)
      for (const o of st.options || []) { assert.ok(o.id && o.label, s.id); lines(o.lines, s.id) }
      for (const w of st.weapons || []) assert.ok(WEAPONS[w], `${s.id}: weapon ${w}`)
      if (st.car) assert.ok(VEHICLES[st.car], `${s.id}: vehicle ${st.car}`)
      if (st.boss) lines(st.boss.phases, s.id)
    }
    if (s.gift) assert.ok(WEAPONS[s.gift])
  }
  for (const [after] of [...PEOPLE, ...NEWS]) assert.ok(!after || ids.includes(after), `${after} is a job`)
  const last = STORY[STORY.length - 1].steps.find(s => s.type === 'choice')
  for (const o of last.options) { assert.ok(ENDINGS[o.id], `an ending for ${o.id}`); lines(ENDINGS[o.id], 'ending') }
})

test('old saves carry on from the same point in the longer story', () => {
  for (const id of [...FIRST_EDITION, ...SECOND_EDITION]) assert.ok(ids.includes(id), id)
  assert.equal(game.saveVersion, 3)
  SECOND_EDITION.forEach((id, k) => { if (k) assert.equal(game.migrate({ story: k }, 2).story, ids.indexOf(id)) })
  FIRST_EDITION.forEach((id, k) => { if (k) assert.equal(game.migrate({ story: k }, 1).story, ids.indexOf(id)) })
  assert.equal(game.migrate({ story: 20 }, 2).story, STORY.length)
  assert.equal(game.migrate({ story: 14 }, 1).story, STORY.length)
  assert.equal(game.migrate({ story: 0 }, 2).story, 0)
  const fresh = game.newSave()
  assert.equal(game.describe(fresh), `Job 1/${STORY.length} · $150`)
})

test('the map keeps people and cars out of buildings and gives routes along streets', () => {
  const map = buildMap()
  for (const id of Object.keys(PLACES)) for (const kind of ['walk', 'road']) {
    const p = map.place(id, kind), q = { ...p }
    assert.equal(map.collide(q, 0.4), null, `${id} ${kind} spot is inside something`)
  }
  for (let n = 0; n < 400; n++) {
    const p = { x: WEST + ((n * 97) % (EAST - WEST)), z: NORTH + ((n * 61) % (SHORE - NORTH)) }
    map.collide(p, 0.4)
    let inside = false
    map.near(p.x, p.z, 2, b => { if (p.x > b.x0 + 0.01 && p.x < b.x1 - 0.01 && p.z > b.z0 + 0.01 && p.z < b.z1 - 0.01) inside = true })
    assert.ok(!inside, `point ${n} was left inside a building`)
  }
  const r = map.route(roadX(1) + 20, roadZ(8) + 3, roadX(12) + 10, roadZ(2) - 3)
  for (let i = 1; i < r.length - 1; i++) assert.ok(Math.abs(r[i].x - r[i + 1].x) < 1 || Math.abs(r[i].z - r[i + 1].z) < 1 || i === r.length - 2, 'route legs follow the grid')
})

test('every vehicle pulls away, reaches a top speed, turns and stops', () => {
  const map = buildMap()
  const W = { map, crash() {} }
  for (const type of Object.keys(VEHICLES)) {
    const spec = VEHICLES[type]
    // a long straight road, driving east
    const c = makeCar(type, roadX(1), roadZ(5) + 3.4, Math.PI / 2)
    const step = inp => { drive(c, { steer: 0, throttle: 0, brake: 0, hand: false, ...inp }, 1 / 60, W); hitWalls(c, W); assert.ok(Number.isFinite(c.x + c.z + c.h + c.speed), `${type} went missing`) }
    for (let i = 0; i < 180; i++) step({ throttle: 1 })
    assert.ok(c.speed > spec.top * 0.35, `${type} only reached ${c.speed.toFixed(1)} m/s in three seconds`)
    for (let i = 0; i < 900; i++) { step({ throttle: 1 }); if (c.x > roadX(NX) - 60) c.x -= 400 }
    assert.ok(c.speed > spec.top * 0.9 && c.speed <= spec.top * 1.02, `${type} top speed ${c.speed.toFixed(1)} of ${spec.top}`)
    const h0 = c.h
    c.x = 0; c.z = roadZ(NZ) + 30 // open sand, room to turn
    for (let i = 0; i < 60; i++) step({ throttle: 0.4, steer: 1 })
    assert.ok(Math.abs(c.h - h0) > 0.5, `${type} barely turns`)
    c.x = roadX(1); c.z = roadZ(5) + 3.4; c.h = Math.PI / 2; c.vx = spec.top; c.vz = 0
    let n = 0
    while (Math.abs(c.speed) > 0.6 && n++ < 600) { step({ brake: 1 }); if (c.speed < 0) break }
    assert.ok(n < 200, `${type} takes ${(n / 60).toFixed(1)} s to stop`)
  }
})

// ---- in a real browser ----
const FILE = 'file://' + resolve('dist/dev.html')
let browser
before(async () => { browser = await chromium.launch() })
after(async () => { await browser.close() })

async function open(context = { viewport: { width: 1280, height: 720 } }, hash = '#play=saltwater-city&quality=low') {
  const ctx = await browser.newContext(context)
  const page = await ctx.newPage(), errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  await page.goto(FILE + hash)
  await page.waitForFunction(() => window.__shell?.session?.instance?.debug, null, { timeout: 60000 }).catch(async e => { throw new Error(`The game did not start: ${errors.join(' | ') || e.message} ${await page.evaluate(() => document.body.innerText.slice(0, 300)).catch(() => '')}`) })
  return { ctx, page, errors }
}

/** Plays whatever the current job asks for, by the shortest means: it proves each job can start, run and finish. */
function bot() {
  const s = window.__shell.session, d = s.instance.debug, W = d.W, M = d.missions, p = W.player, save = s.saveApi.data
  const near = (o, r = 0.5) => { W.teleport(o.x + r, o.z); p.vx = p.vz = 0 }
  const kill = list => { for (const f of list || []) if (!f.dead) { f.hp = 0; f.dead = true; f.deadT = 0 } }
  p.hp = 100
  if (d.cine.active) { d.cine.end(); return 'scene' }
  const panel = document.querySelector('.sw-panel')
  if (panel) {
    const title = panel.querySelector('h2')?.textContent
    if (title === 'Job failed') throw new Error(`Job ${save.story} failed at step ${window.__lastStep}: ${document.querySelector('.sw-banner small')?.textContent}`)
    panel.querySelector('button').click()
    return 'panel'
  }
  if (!M.active) {
    const m = M.markers().find(m => m.kind === 'story')
    if (!m) return 'done'
    W.setWanted(0)
    near(m, 0)
    M.start(m)
    return 'start'
  }
  const step = M.step, data = M.data
  window.__lastStep = step.type
  switch (step.type) {
    case 'go': case 'route': near(M.target(), 0); break
    case 'car': if (p.car !== data.car) d.enter(data.car); break
    case 'deliver': {
      const t = M.target(), c = data.car
      if (p.car !== c) d.enter(c)
      if (step.hot) { if (!data.armed || Math.hypot(c.x - t.x, c.z - t.z) > 80) { c.x = t.x - 60; c.z = t.z; c.h = Math.PI / 2; c.vx = 24; c.vz = 0 } return 'hot' }
      c.x = t.x; c.z = t.z; c.vx = c.vz = 0
      break
    }
    case 'kill': case 'survive': kill(data.foes); break
    case 'sneak': kill(data.foes); near(data.goal, 0); break
    case 'plant': {
      const t = M.target()
      if (t) near(t, 0); else near({ x: data.center.x + 80, z: data.center.z + 40 }, 0)
      break
    }
    case 'tail': case 'escort': {
      const c = data.car
      kill((data.hunters || []).map(e => (e.hp = 0, e)))
      if (Math.hypot(p.x - c.x, p.z - c.z) > 55 || Math.hypot(p.x - c.x, p.z - c.z) < 28) near({ x: c.x - Math.sin(c.h) * 38, z: c.z - Math.cos(c.h) * 38 }, 0)
      break
    }
    case 'footchase': near(data.runner, 0.8); break
    case 'snipe': kill(data.foes); break
    case 'gunner': for (const e of data.hunters) { e.hp = 0; e.dead = true; e.deadT = 0 } break
    case 'join': near(data.ally, 1); break
    case 'chase': { const c = data.car; if (!data.started) near({ x: c.x + 20, z: c.z }, 0); else c.hp = c.maxHp * 0.2; break }
    case 'grab': near(data.spot, 0); break
    case 'lose': W.setWanted(0); break
    case 'destroy': kill(data.cars); break
  }
  return step.type
}

test('all twenty-four jobs can be started, played and finished, on each ending', { timeout: 600000 }, async () => {
  for (const pickLast of [false, true]) {
    const { ctx, page, errors } = await open()
    // the second run takes up the story at the first choice, and picks the other answer each time
    if (pickLast) await page.evaluate(at => { window.__shell.session.saveApi.data.story = at }, ids.indexOf('interest'))
    await page.evaluate(() => window.__shell.step(30))
    const seen = new Set()
    let state = ''
    for (let i = 0; i < 4000 && state !== 'done'; i++) {
      state = await page.evaluate(`(${bot})()`)
      seen.add(state)
      if (state === 'panel' && pickLast) await page.evaluate(() => { const b = document.querySelectorAll('.sw-panel button'); if (b.length) b[b.length - 1].click() })
      await page.evaluate(state => { window.__shell.press('gas', state === 'hot'); window.__shell.step(/tail|escort|gunner|survive/.test(state) ? 90 : 20) }, state)
    }
    const end = await page.evaluate(() => { const d = window.__shell.session.saveApi.data; return { story: d.story, done: d.done, ending: d.ending, sal: d.sal, money: d.money, rang: d.rang } })
    assert.deepEqual(errors, [])
    assert.equal(end.story, STORY.length, `stopped at job ${end.story + 1} (${STORY[end.story]?.id}) doing ${state}`)
    assert.ok(end.done && end.ending && end.sal, JSON.stringify(end))
    if (!pickLast) for (const t of ['escort', 'deliver', 'hot', 'gunner', 'snipe', 'tail', 'footchase', 'plant', 'sneak', 'chase']) assert.ok(seen.has(t), `the run never met a ${t} step`)
    if (!pickLast) assert.ok(end.money > 100000, `the story paid $${end.money}`)
    await ctx.close()
  }
})

test('the bomb car goes off when it slows, and shrimp do not survive a wall', { timeout: 120000 }, async () => {
  const { ctx, page, errors } = await open()
  const fail = await page.evaluate(async () => {
    const s = window.__shell.session, d = s.instance.debug, W = d.W, M = d.missions, save = s.saveApi.data
    const run = id => { save.story = M.constructor ? save.story : 0; const k = [...Array(40).keys()].find(i => { save.story = i; const m = M.markers().find(m => m.kind === 'story'); return m && m.id === id }); const m = M.markers().find(m => m.kind === 'story'); W.teleport(m.x, m.z); M.start(m); d.cine.end(); return k }
    const out = {}
    // hot seat: get going, then stop
    run('hotseat')
    d.enter(M.data.car); window.__shell.step(2)
    const c = M.data.car
    c.x = 0; c.z = 490; c.h = Math.PI / 2; c.vx = 25; c.vz = 0
    window.__shell.step(30)
    out.armed = M.data.armed
    c.vx = c.vz = 0
    for (let i = 0; i < 60 && M.active; i++) window.__shell.step(10)
    out.hotFailed = !M.active
    out.carGone = c.dead
    document.querySelector('.sw-panel button')?.click()
    W.reset()
    // live bait: hit things
    run('bait')
    d.enter(M.data.car); window.__shell.step(2)
    for (let i = 0; i < 200 && M.active; i++) { M.data.car.hp -= 4; window.__shell.step(2) }
    out.baitFailed = !M.active
    return out
  })
  assert.deepEqual(errors, [])
  assert.deepEqual(fail, { armed: true, hotFailed: true, carGone: true, baitFailed: true })
  await ctx.close()
})

test('traffic waits at red lights, street things get knocked over, and the police set roadblocks and search', { timeout: 180000 }, async () => {
  const { ctx, page, errors } = await open()
  const out = await page.evaluate(() => {
    const s = window.__shell.session, d = s.instance.debug, W = d.W, save = s.saveApi.data
    // steps without drawing: hundreds of frames drawn in one go stall the graphics process for the next page
    const step = n => { s.stopLoop(); for (let i = 0; i < n; i++) s.step() }
    const out = {}
    d.ui.hush()
    // --- lights: nobody drives over the line on red, and some cars are seen waiting ---
    let ran = 0, waited = 0
    const red = [0, 0], phase = [0, 0] // how long each way has been red, and which red this is
    const B = 90, centre = v => Math.round(v / B) * B
    for (let k = 0; k < 420; k++) {
      step(10)
      W.player.hp = 100
      for (const axis of [0, 1]) { if (W.light(axis) === 'red') red[axis]++; else if (red[axis]) { red[axis] = 0; phase[axis]++ } }
      for (const c of W.cars) {
        if (c.mode !== 'traffic') continue
        const ew = Math.abs(Math.sin(c.h)) > 0.7, axis = ew ? 0 : 1
        const along = ew ? c.x : c.z, to = (ew ? Math.sin(c.h) : Math.cos(c.h)) > 0 ? Math.ceil(along / B) * B : Math.floor(along / B) * B, gap = Math.abs(to - along) // the crossing ahead
        if (Math.abs((ew ? c.z : c.x) - centre(ew ? c.z : c.x)) > 7 || c.ai.path[0].slow !== undefined) continue // mid-turn
        if (red[axis] < 12) continue // two seconds in: anyone who crossed on amber is clear by now
        if (gap > 10.5 && gap < 19 && c.speed < 0.3) waited++
        // running the light: behind the line during this red, then over it. (Clearing the crossing after being held up in it is fine.)
        if (gap > 10.8) c.__held = axis + ':' + phase[axis]
        else if (gap > 7 && gap < 9.5 && c.speed > 3 && c.__held === axis + ':' + phase[axis]) { ran++; (out.who = out.who || []).push({ x: Math.round(c.x), z: Math.round(c.z), h: +c.h.toFixed(2), v: +c.speed.toFixed(1), gap: +gap.toFixed(1), red: red[axis], ghost: +c.ai.ghost.toFixed(1), wait: +c.ai.wait.toFixed(1), p0: c.ai.path[0] }) }
      }
    }
    out.ran = ran; out.waited = waited > 5
    // --- props ---
    const car = W.cars.find(c => c.mode === 'parked' && c.type !== 'bike')
    d.enter(car)
    const ram = (kind, speed) => {
      const t = d.street.things.filter(t => t.kind === kind && !t.loose).sort((a, b) => Math.hypot(a.x - car.x, a.z - car.z) - Math.hypot(b.x - car.x, b.z - car.z))[0]
      car.x = t.x - 6; car.z = t.z; car.h = Math.PI / 2; car.vx = speed; car.vz = 0; car.hp = car.maxHp
      for (let k = 0; k < 30 && !t.loose; k++) { car.vx = speed; car.vz = 0; car.z = t.z; step(1) }
      car.vx = car.vz = 0
      return t
    }
    out.mastStands = !ram('mast', 3).loose
    out.mastFalls = ram('mast', 22).loose
    const h = ram('hydrant', 14)
    out.hydrant = h.loose
    step(240)
    out.settles = h.rest && h.y < 0.5 && Number.isFinite(h.x + h.z)
    if (!out.settles) out.why = JSON.stringify(h)
    W.setWanted(0)
    // --- roadblock ---
    car.x = -90 * 3; car.z = 0; car.h = Math.PI / 2; car.vx = 22; car.vz = 0; car.hp = car.maxHp
    step(1)
    W.setWanted(3)
    out.block = d.roadblock()
    const blockers = W.cars.filter(c => c.block)
    out.blockers = blockers.length
    out.ahead = blockers.every(c => c.x - car.x > 100 && c.x - car.x < 240 && Math.abs(c.z) < 7)
    // --- search: out of sight, they look where you were and then give up ---
    W.teleport(540, -400); step(2)
    W.setWanted(2); W.seenAt = { x: -400, z: 300 }; W.unseen = 3 // they lost sight a moment ago
    for (const c of W.cars) if (c.mode === 'police') { c.x = -380; c.z = 270 }
    W.people = W.people.filter(p => p.kind !== 'cop')
    let lost = false
    for (let k = 0; k < 120 && !lost; k++) { W.player.hp = 100; if (W.unseen === 0 && k > 2) break; step(30); lost = W.wanted === 0 }
    out.lost = lost
    out.cleared = W.cars.every(c => !c.block)
    // --- street events ---
    save.story = 8; W.setWanted(0); W.teleport(-45, 2); step(5)
    let money = save.money
    out.mugging = d.events.start('mugging')
    step(30)
    const thief = d.events.current.people[1]
    W.teleport(thief.x + 0.6, thief.z); step(3)
    out.bagBack = save.money > money
    step(400)
    const c2 = W.cars.find(c => c.mode === 'parked' && c.type !== 'bike' && c.type !== 'taxi' && !c.dead)
    d.enter(c2); step(2)
    money = save.money
    out.ride = d.events.start('ride')
    const rider = d.events.current.people[0]
    c2.x = rider.x + 3; c2.z = rider.z + 3; c2.vx = c2.vz = 0; step(4)
    const to = d.events.current && d.events.current.to
    out.pickedUp = !!to
    if (to) { c2.x = to.x; c2.z = to.z; c2.vx = c2.vz = 0; step(4) }
    out.paid = save.money > money
    // --- a car for Pim ---
    d.events.end(); W.setWanted(0)
    money = save.money
    const spot = W.map.place('garage', 'yard')
    c2.x = spot.x; c2.z = spot.z; c2.vx = c2.vz = 0; step(3)
    out.sold = save.money > money && save.exports.length === 1 && !W.player.car && !W.cars.includes(c2)
    for (let k = 0; k < 300 && !out.ambush; k++) out.ambush = d.events.start('ambush')
    const foe = d.events.current.car
    step(60)
    out.hunts = foe.mode === 'ram'
    foe.hp = 0; foe.dead = true; step(3)
    out.reward = W.pickups.some(p => p.type === 'cash') && !d.events.current
    return out
  })
  assert.deepEqual(errors, [])
  assert.deepEqual(out, { ran: 0, waited: true, mastStands: true, mastFalls: true, hydrant: true, settles: true, block: true, blockers: 2, ahead: true, lost: true, cleared: true, mugging: true, bagBack: true, ride: true, pickedUp: true, paid: true, sold: true, ambush: true, hunts: true, reward: true })
  await ctx.close()
})

test('on a phone, real touches walk, attack, get into a car and drive it', { timeout: 120000 }, async () => {
  const { ctx, page, errors } = await open({ ...devices['iPhone 13'], viewport: { width: 844, height: 390 } })
  const cdp = await ctx.newCDPSession(page)
  const finger = (type, pts = []) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i + 1 })) })
  const state = () => page.evaluate(() => { const d = window.__shell.session.instance.debug, p = d.W.player; return { x: p.x, z: p.z, car: !!p.car, speed: p.car ? p.car.speed : 0, punch: p.punch, cx: p.car?.x, cz: p.car?.z, set: window.__shell.input.set && Object.keys(window.__shell.input.set.actions || {}).join() } })
  const pad = label => page.evaluate(label => { const b = [...document.querySelectorAll('.tbtn')].find(b => b.textContent.trim() === label && b.getBoundingClientRect().width > 0); if (!b) return null; const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] }, label)
  await page.evaluate(() => { const d = window.__shell.session.instance.debug; d.ui.hush(); const c = d.W.cars.find(c => c.mode === 'parked' && c.type !== 'bike'); d.W.teleport(c.x + c.spec.wid / 2 + 2.2, c.z); window.__car = c })
  await page.waitForTimeout(300)
  const a = await state()
  // push the stick up and hold it
  await finger('touchStart', [[120, 270]]); await finger('touchMove', [[120, 215]])
  await page.waitForTimeout(700)
  await finger('touchEnd')
  await page.waitForTimeout(250)
  const b = await state()
  assert.ok(Math.hypot(b.x - a.x, b.z - a.z) > 1.2, `the stick moved the player ${Math.hypot(b.x - a.x, b.z - a.z).toFixed(2)} m`)
  const b2 = await page.evaluate(async () => { await new Promise(r => setTimeout(r, 400)); const p = window.__shell.session.instance.debug.W.player; return { x: p.x, z: p.z } })
  assert.ok(Math.hypot(b2.x - b.x, b2.z - b.z) < 0.6, 'the player stops when the thumb lifts')
  const attack = await pad('Attack')
  assert.ok(attack, 'an Attack button is on screen')
  await finger('touchStart', [attack]); await page.waitForTimeout(60)
  const hit = await state()
  await finger('touchEnd')
  assert.ok(hit.punch > 0, 'Attack throws a punch')
  // back beside the car, then Use to get in
  await page.evaluate(() => { const d = window.__shell.session.instance.debug, c = window.__car; d.W.teleport(c.x - Math.cos(c.h) * (c.spec.wid / 2 + 0.9), c.z + Math.sin(c.h) * (c.spec.wid / 2 + 0.9)) })
  await page.waitForTimeout(200)
  const use = await pad('Use')
  await finger('touchStart', [use]); await page.waitForTimeout(80); await finger('touchEnd')
  await page.waitForTimeout(300)
  const c = await state()
  assert.ok(c.car, 'Use gets into the car beside you')
  const gas = await pad('Gas')
  assert.ok(gas, 'a Gas button appears once driving')
  await finger('touchStart', [gas]); await page.waitForTimeout(1500)
  const e = await state()
  await finger('touchEnd')
  assert.ok(e.speed > 3, `Gas got the car to ${e.speed.toFixed(1)} m/s`)
  assert.deepEqual(errors, [])
  await ctx.close()
})
