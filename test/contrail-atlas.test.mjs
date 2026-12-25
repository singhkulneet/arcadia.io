// Contrail Atlas: the land, the aeroplanes and the flights, run without a browser; then touch and keys in a real one.
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { chromium, devices } from 'playwright'
import { PLACES, placeById } from '../src/games/contrail-atlas/places.js'
import { PLANES, planeById } from '../src/games/contrail-atlas/hangar.js'
import { World } from '../src/games/contrail-atlas/world.js'
import { Flight, KT, seeded, stallSpeed } from '../src/games/contrail-atlas/sim.js'
import { Pilot } from '../src/games/contrail-atlas/pilot.js'
import { MISSIONS, Mission, startAir, landingScore, between } from '../src/games/contrail-atlas/missions.js'
import progress from '../src/games/contrail-atlas/progress.js'

const worlds = {}
const world = async id => worlds[id] || (worlds[id] = await new World(placeById(id)).load((await import(`../src/games/contrail-atlas/land/${id}.js`)).default))

/** The way through the rings, with extra points that keep clear of high ground between them. */
function route(w, f, gates) {
  const pts = []; let x = f.x, z = f.z
  gates.forEach((g, gi) => {
    const d = Math.hypot(g.x - x, g.z - z), n = Math.max(1, Math.round(d / 1500))
    for (let i = 1; i < n; i++) {
      let top = 0
      for (let k = -1; k <= 3; k++) { const t = Math.min(1, Math.max(0, (i + k * 0.5) / n)); top = Math.max(top, w.surface(x + (g.x - x) * t, z + (g.z - z) * t)) }
      if (top + 300 > g.y) pts.push({ x: x + (g.x - x) * i / n, z: z + (g.z - z) * i / n, alt: top + 300, r: 500, gate: gi })
    }
    pts.push({ x: g.x, z: g.z, alt: g.y, r: g.r * 0.5, gate: gi }); x = g.x; z = g.z
  })
  return pts
}

/** The autopilot flies a whole flight, the way a careful person would. */
async function fly(def, planeId, level = 1) {
  let w = await world(def.place)
  const P = planeById(planeId || def.plane || def.best || 'finch'), a = w.airports[0]
  let f = new Flight({ world: w, plane: P, aid: { level } })
  if (def.start === 'runway') f.onRunway(a); else if (def.start === 'final') f.onFinal(a, def.dist)
  const m = new Mission(def, w, f)
  if (def.start === 'air') startAir(f, m, a)
  let bot = new Pilot(f), did = -1
  for (let i = 0; i < 60 * 1500 && !m.done && !m.failed; i++) {
    if (m.step !== did) {
      did = m.step; const s = m.current
      if (s.t === 'takeoff') bot.takeoff(600)
      else if (s.t === 'climb') { if (bot.mode !== 'takeoff') bot.keep(f.heading, a.elev + s.agl + 100) }
      else if (s.t === 'gates') bot.fly(route(w, f, m.gates))
      else if (s.t === 'land') bot.land(m.airport)
      else if (s.t === 'cruise') { w = await world(def.to); f = new Flight({ world: w, plane: P, aid: { level } }); f.onFinal(w.airports[0]); bot = new Pilot(f); m.enter(w, f); m.next(); did = -1; continue }
    }
    if (m.current && m.current.t === 'gates') {
      while (bot.route[bot.at] && bot.route[bot.at].gate < m.gate) bot.at++
      if (!bot.route[bot.at] || bot.route[bot.at].gate > m.gate) bot.at = bot.route.findLastIndex(p => p.gate === m.gate)
    }
    bot.update(); f.step(); m.update(1 / 60); f.events.length = 0
  }
  return m
}

test('every place loads real land: heights are believable and each runway sits on level ground', async () => {
  for (const p of PLACES) {
    const w = await world(p.id), a = w.airports[0]
    assert.ok(w.top > a.elev, `${p.id} has no high ground`)
    const ends = [-1, 1].map(s => w.surface(a.x + a.dx * a.half * s * 0.95, a.z + a.dz * a.half * s * 0.95))
    assert.ok(Math.abs(ends[0] - ends[1]) < 3, `${p.id}: the runway is not level`)
    assert.ok(a.approach.glide >= 2.5 && a.approach.glide <= 8, `${p.id}: no way in`)
  }
  const ev = await world('everest'), alps = await world('alps'), sf = await world('sf')
  assert.ok(ev.top > 8000 && ev.top < 8900, 'the highest mountain is the wrong height')
  assert.ok(alps.top > 3800 && alps.top < 4900)
  assert.ok(ev.airports[0].elev > 2600 && ev.airports[0].elev < 3000)
  assert.ok(sf.airports[0].elev < 30)
})

test('every aeroplane takes off inside its runway, climbs, and stalls slower with flaps', async () => {
  const w = await world('sf'), a = w.airports[0]
  let last = 0
  for (const P of PLANES) {
    assert.ok(P.need >= last, 'aeroplanes unlock in order'); last = P.need
    assert.ok(P.noFlaps || stallSpeed(P, 1) < stallSpeed(P, 0), `${P.id}: flaps do nothing`)
    const f = new Flight({ world: w, plane: P, aid: { level: 1 } }); f.onRunway(a)
    const x0 = f.x, z0 = f.z, bot = new Pilot(f).takeoff(300); let roll = 0
    for (let i = 0; i < 60 * 120 && bot.mode === 'takeoff' && !f.crashed; i++) { bot.update(); f.step(); f.events.length = 0; if (f.onGround) roll = Math.hypot(f.x - x0, f.z - z0) }
    assert.equal(f.crashed, null, `${P.id} crashed on take-off`)
    assert.ok(f.y >= a.elev + 290, `${P.id} never climbed 300 m`)
    assert.ok(roll < P.runway, `${P.id} used ${Math.round(roll)} m of runway, more than the ${P.runway} m it says it needs`)
  }
  assert.equal(PLANES[0].need, 0)
  assert.ok(PLANES.at(-1).need <= MISSIONS.length * 3 * 0.5, 'the last aeroplane needs too many stars')
})

test('left alone with the stick let go, an aeroplane in the air keeps flying on the easy levels', async () => {
  const w = await world('sf')
  for (const P of PLANES) {
    const f = new Flight({ world: w, plane: P, aid: { level: 1 } })
    f.inAir({ x: 0, z: 0, alt: 1500, heading: 1, speed: f.vs0 * 1.7 }); f.input.throttle = 0.65
    let low = 1e9
    for (let i = 0; i < 60 * 90; i++) { f.step(); f.events.length = 0; low = Math.min(low, f.y) }
    assert.equal(f.crashed, null); assert.ok(low > 1200 && Math.abs(f.bank) < 0.2, `${P.id} wandered off: lowest ${Math.round(low)} m, bank ${f.bank.toFixed(2)}`)
  }
})

test('the autopilot finishes every one of the fifty flights on Fun, and every landing earns three stars', async () => {
  assert.equal(MISSIONS.length, 50)
  const jobs = MISSIONS.filter(m => m.group === 'career')
  assert.equal(jobs.length, 10); assert.ok(jobs.every(j => j.plane && j.time && j.weather && j.story.before.length && j.story.after.length), 'a job is missing its aeroplane, hour, weather or story')
  assert.equal(progress.stars.max, MISSIONS.length * 3)
  for (const def of MISSIONS) {
    const m = await fly(def)
    assert.ok(m.done, `${def.id} did not finish: ${m.failed || 'ran out of time'} at step ${m.step}, ring ${m.gate} of ${m.gates.length}`)
    assert.equal(m.result.stars, 3, `${def.id}: the autopilot only earned ${m.result.stars}`)
    if (m.result.landing) assert.ok(m.result.landing.sink < 2, `${def.id}: a hard landing`)
    if (def.group === 'school' && !m.result.landing) assert.ok(m.time < 300, `${def.id} takes ${Math.round(m.time)} s, too long for a lesson`)
    if (def.group === 'sights') assert.ok(m.time < 720, `${def.id} takes ${Math.round(m.time)} s`)
  }
})

test('the landing flights can also be flown on Hard and Brutal, and in the other aeroplanes that fit', async () => {
  for (const level of [0.4, 0]) for (const id of ['land-sf', 'land-alps', 'land-everest']) {
    const m = await fly(MISSIONS.find(x => x.id === id), null, level)
    assert.ok(m.done, `${id} at help ${level}: ${m.failed}`)
  }
  for (const P of PLANES) {
    const m = await fly(MISSIONS.find(x => x.id === 'land-sf'), P.id)
    assert.ok(m.done && m.result.stars >= 2, `${P.id} at San Francisco: ${m.failed || m.result.stars + ' stars'}`)
  }
})

test('a clumsy beginner passes the first lesson and gets down in one piece on Fun', async () => {
  const w = await world('sf'), a = w.airports[0]
  for (let seed = 1; seed <= 12; seed++) {
    // lesson one: full power, then haul back far too hard and saw at the stick
    const r = seeded(seed * 977), f = new Flight({ world: w, plane: planeById('finch'), aid: { level: 1 } }); f.onRunway(a)
    const m = new Mission(MISSIONS[0], w, f)
    let hold = 0, roll = 0
    for (let i = 0; i < 60 * 240 && !m.done && !m.failed; i++) {
      if (--hold <= 0) { hold = 20 + r() * 50; roll = (r() - 0.5) * 1.2 }
      f.input.throttle = 1; f.input.roll = roll; f.input.pitch = f.ias > f.vs1 * 1.1 ? 0.5 + r() * 0.5 : 0
      f.step(); m.update(1 / 60); f.events.length = 0
    }
    assert.ok(m.done, `seed ${seed}: the beginner did not make it: ${m.failed || 'never reached the height'}`)
    // lesson three: lined up already; hold a little back stick and chop the power late, with no flare to speak of
    const g = new Flight({ world: w, plane: planeById('finch'), aid: { level: 1 } }); g.onFinal(a, 4500)
    const n = new Mission(MISSIONS[2], w, g)
    for (let i = 0; i < 60 * 400 && !n.done && !n.failed; i++) {
      if (--hold <= 0) { hold = 20 + r() * 40; roll = (r() - 0.5) * 0.3 }
      const across = (g.x - a.x) * -a.dz + (g.z - a.z) * a.dx
      g.input.roll = Math.max(-1, Math.min(1, -across / 60 - g.bank * 1.5 + roll)); g.input.throttle = g.agl > 12 ? (g.ias < g.vs1 * 1.25 ? 0.7 : 0.25) : 0
      const want = -Math.atan2(g.agl, Math.max(50, Math.hypot(a.x - a.dx * (a.half - 200) - g.x, a.z - a.dz * (a.half - 200) - g.z)))
      g.input.pitch = g.onGround ? 0 : g.agl < 8 ? 0.35 : Math.max(-0.6, Math.min(0.6, (want - g.gamma) * 6 + (r() - 0.5) * 0.3)); g.input.brake = g.onGround ? 1 : 0
      g.step(); n.update(1 / 60); g.events.length = 0
    }
    assert.ok(n.done, `seed ${seed}: the beginner's landing: ${n.failed || 'never stopped'}`)
  }
})

test('a soft landing on the centre line scores more than a hard or crooked one, and misuse breaks the aeroplane', async () => {
  const w = await world('sf'), a = w.airports[0], rw = { airport: a }
  const soft = landingScore({ runway: rw, sink: 0.8, across: 1, along: 300 }), hard = landingScore({ runway: rw, sink: 3.4, across: 1, along: 300 })
  const wide = landingScore({ runway: rw, sink: 0.8, across: a.width * 0.45, along: 300 }), long = landingScore({ runway: rw, sink: 0.8, across: 1, along: a.length * 0.8 })
  assert.ok(soft.score >= 90 && hard.score < soft.score - 20 && wide.score < soft.score && long.score < soft.score)
  assert.ok(landingScore({ sink: 1, field: true }).score < 50)
  // flown into the ground nose first, any level breaks it
  for (const level of [1, 0]) {
    const f = new Flight({ world: w, plane: planeById('finch'), aid: { level } })
    f.inAir({ x: a.x, z: a.z, alt: a.elev + 150, heading: a.rad, speed: 60, gamma: -0.6 })
    for (let i = 0; i < 60 * 20 && !f.crashed; i++) { f.input.pitch = -1; f.step(); f.events.length = 0 }
    assert.ok(f.crashed, 'a dive into the ground did not end the flight')
  }
  assert.ok(between(placeById('sf'), placeById('nyc')).km > 3900 && between(placeById('sf'), placeById('nyc')).km < 4300)
})

test('assisted controls keep the bank gentle; full control rolls right over, and the rudder swings the nose', async () => {
  const w = await world('sf')
  const roll = level => { const f = new Flight({ world: w, plane: planeById('zest'), aid: { level } }); f.inAir({ x: 0, z: 0, alt: 1500, heading: 0, speed: 70 }); f.input.throttle = 0.8; let most = 0; for (let i = 0; i < 60 * 3; i++) { f.input.roll = 1; f.step(); f.events.length = 0; most = Math.max(most, Math.abs(f.bank)) } return most }
  assert.ok(roll(1) < 0.95, 'assisted flight banked past its limit')
  assert.ok(roll(0.44) > 2.2, 'full control did not roll past the vertical')
  const f = new Flight({ world: w, plane: planeById('finch'), aid: { level: 1 } }); f.inAir({ x: 0, z: 0, alt: 1500, heading: 0, speed: 55 }); f.input.throttle = 0.7
  for (let i = 0; i < 60 * 4; i++) { f.input.yaw = 1; f.step(); f.events.length = 0 }
  assert.ok(f.heading > 0.05 && f.heading < 3, `right rudder should turn the nose right, heading is ${f.heading.toFixed(2)}`)
  assert.equal(PLANES.length, 13); assert.ok(PLANES.every(p => p.need === 0), 'every aeroplane is unlocked')
  assert.equal(new Set(PLANES.map(p => p.name)).size, 13)
})

// ---------------------------------------------------------------- in a browser
const FILE = 'file://' + resolve('dist/dev.html')
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader']
let browser
before(async () => { browser = await chromium.launch({ args: GL }) })
after(async () => { await browser.close() })

const state = page => page.evaluate(() => { const g = __shell.session.instance, f = g.flight; return { mode: g.mode, thr: f.input.throttle, ias: f.ias, agl: f.agl, ground: f.onGround, bank: f.bank, cam: g.view.mode, crashed: f.crashed, step: g.mission && g.mission.step } })
const flying = page => page.waitForFunction(() => __shell.session.instance.mode === 'flight', null, { timeout: 30000 })

for (const [name, viewport] of [['an iPhone held sideways', { width: 844, height: 390 }], ['a small Android held sideways', { width: 740, height: 360 }], ['an iPhone held upright', { width: 390, height: 844 }]]) {
  test(`touch on ${name}: taps start the lesson, Power + opens the throttle, the stick lifts off and banks, View changes the camera`, async () => {
    const ctx = await browser.newContext({ ...devices['iPhone 13'], viewport })
    const page = await ctx.newPage(), errors = []
    page.on('pageerror', e => errors.push(e.message))
    await page.goto(`${FILE}#play=contrail-atlas`)
    await page.waitForFunction(() => window.__shell && __shell.session && __shell.session.running, null, { timeout: 60000 })
    const cdp = await ctx.newCDPSession(page), W = viewport.width, H = viewport.height
    const touch = (type, points = []) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, n]) => ({ x, y, id: n })) })
    for (const b of await page.locator('.ca-screen button').all()) { const box = await b.boundingBox(); assert.ok(box.height >= 40 && box.x >= 0 && box.x + box.width <= W, 'a menu button is too small or off screen') }
    await page.tap('.ca-screen button.go')
    await page.tap('.ca-screen button.go')
    await flying(page)
    await page.evaluate(() => __shell.session.stopLoop()) // from here the clock is stepped by hand, so a slow machine can't change the result
    const power = await page.locator('.tbtn', { hasText: 'Power +' }).boundingBox(), less = await page.locator('.tbtn', { hasText: 'Power −' }).boundingBox(), brake = await page.locator('.tbtn', { hasText: 'Brake' }).boundingBox()
    for (const b of [power, less, brake]) assert.ok(b && b.width >= 48 && b.x >= 0 && b.x + b.width <= W && b.y + b.height <= H, 'a touch button is missing, too small or off screen')
    const mid = b => [b.x + b.width / 2, b.y + b.height / 2]
    await touch('touchStart', [[...mid(power), 1]])
    await page.evaluate(() => __shell.step(150))
    assert.ok((await state(page)).thr > 0.95, 'holding Power + did not open the throttle')
    await touch('touchEnd', [[...mid(power), 1]])
    await page.evaluate(() => __shell.step(60 * 7))
    let s = await state(page)
    assert.ok(s.ias * 1.944 > 25 && s.ground, `after the run it should be fast and still on the runway, not ${Math.round(s.ias * 1.944)} knots`)
    // the left thumb pulls the stick down: nose up
    const sx = 110, sy = H - 110
    await touch('touchStart', [[sx, sy, 2]]); await touch('touchMove', [[sx, sy + 45, 2]])
    await page.evaluate(() => __shell.step(60 * 6))
    s = await state(page)
    assert.ok(!s.ground && s.agl > 5, 'pulling the stick down did not lift off')
    await touch('touchMove', [[sx + 55, sy + 12, 2]])
    await page.evaluate(() => __shell.step(90))
    assert.ok((await state(page)).bank > 0.12, 'pushing the stick right did not bank right')
    // a second thumb takes the power off while the first keeps flying
    await touch('touchStart', [[sx + 55, sy + 12, 2], [...mid(less), 3]])
    await page.evaluate(() => __shell.step(60))
    assert.ok((await state(page)).thr < 0.8, 'Power − did nothing with the stick held')
    await touch('touchEnd', [[...mid(less), 3]]); await touch('touchEnd', [[sx + 55, sy + 12, 2]])
    // the two small rudder buttons are there, on screen, and yaw the aeroplane
    const yaw = await page.locator('.tbtn', { hasText: 'Yaw ►' }).boundingBox(), yawL = await page.locator('.tbtn', { hasText: '◄ Yaw' }).boundingBox()
    for (const b of [yaw, yawL]) assert.ok(b && b.width >= 44 && b.x >= 0 && b.x + b.width <= W && b.y + b.height <= H, 'a rudder button is missing, too small or off screen')
    await touch('touchStart', [[...mid(yaw), 5]]); await page.evaluate(() => __shell.step(20))
    assert.ok(await page.evaluate(() => __shell.session.instance.flight.input.yaw > 0.9), 'the Yaw button did not push the rudder')
    await touch('touchEnd', [[...mid(yaw), 5]])
    // the town is alive: traffic, people, birds
    const life = await page.evaluate(() => __shell.session.instance.view.life.counts)
    assert.ok(life.cars > 100 && life.people > 10 && life.birds > 10 && life.animals > 10 && life.roadKm > 50, 'the land is empty: ' + JSON.stringify(life))
    const cam = (await state(page)).cam
    await page.locator('.ca-keys button', { hasText: 'View' }).tap()
    assert.notEqual((await state(page)).cam, cam, 'the View button did nothing')
    for (const b of await page.locator('.ca-keys button:visible').all()) { const box = await b.boundingBox(); assert.ok(box.height >= 36 && box.x + box.width <= W, 'a flight button is too small or off screen') }
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.ca-root')).userSelect || getComputedStyle(document.querySelector('.ca-root')).webkitUserSelect), 'none')
    assert.deepEqual(errors, [])
    await ctx.close()
  })
}

test('keys on a computer: the first lesson is flown and saved, a crossing reaches another place, and a landing there is scored', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } })
  const page = await ctx.newPage(), errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(`${FILE}#play=contrail-atlas`)
  await page.waitForFunction(() => window.__shell && __shell.session && __shell.session.running, null, { timeout: 60000 })
  await page.keyboard.press('Enter'); await page.keyboard.press('Enter')
  await flying(page)
  await page.evaluate(() => __shell.session.stopLoop())
  await page.keyboard.down('KeyW'); await page.evaluate(() => __shell.step(60 * 16))
  await page.keyboard.down('ArrowDown'); await page.evaluate(() => __shell.step(60 * 3)); await page.keyboard.up('ArrowDown')
  assert.ok(!(await state(page)).ground, 'the down arrow did not lift off')
  for (let i = 0; i < 40 && !(await page.evaluate(() => __shell.session.instance.mission.done)); i++) {
    await page.keyboard.down('ArrowDown'); await page.evaluate(() => __shell.step(40)); await page.keyboard.up('ArrowDown'); await page.evaluate(() => __shell.step(50))
  }
  await page.keyboard.up('KeyW'); await page.evaluate(() => __shell.step(120))
  await page.waitForSelector('.ca-screen .ca-stars')
  let data = await page.evaluate(() => __shell.session.ctx.save.data)
  assert.ok(data.stars['school-1'] >= 1, 'the lesson was not saved'); assert.equal(data.career.flights, 1)
  // world tour, leg one: open it, skip ahead to the crossing, and arrive
  await page.evaluate(() => { const d = __shell.session.ctx.save.data; d.stars['school-2'] = d.stars['school-3'] = 3 })
  await page.click('text=Menu'); await page.click('text=Flights'); await page.click('.ca-item:has-text("San Francisco to")'); await page.click('.ca-screen button.go')
  await flying(page)
  await page.evaluate(() => { const g = __shell.session.instance, f = g.flight; f.inAir({ x: f.x, z: f.z, alt: f.y + 600, heading: f.heading, speed: 60 }); __shell.step(30) })
  assert.equal(await page.evaluate(() => __shell.session.instance.mode), 'cruise')
  await page.evaluate(() => __shell.step(240))
  await page.click('.ca-cruise button:has-text("Skip")')
  for (let i = 0; i < 40 && (await page.evaluate(() => __shell.session.instance.mode)) !== 'flight'; i++) { await page.evaluate(() => __shell.step(30)); await page.waitForTimeout(150) }
  assert.equal(await page.evaluate(() => __shell.session.instance.world.place.id), 'canyon')
  // the autopilot is not allowed to land for you, so put the aeroplane just above the runway and let it settle
  await page.evaluate(() => { const g = __shell.session.instance, f = g.flight, a = g.world.airports[0]; f.onFinal(a, 250); __shell.step(60 * 60) })
  for (let i = 0; i < 30 && !(await page.evaluate(() => __shell.session.instance.mission.done || __shell.session.instance.mission.failed)); i++) { await page.keyboard.down('Space'); await page.evaluate(() => __shell.step(120)); await page.keyboard.up('Space') }
  await page.evaluate(() => __shell.step(200))
  data = await page.evaluate(() => __shell.session.ctx.save.data)
  assert.ok(data.career.places.includes('canyon'), 'arriving was not counted'); assert.ok(data.career.km > 800, 'the crossing was not counted')
  assert.deepEqual(errors, [])
  await ctx.close()
})
