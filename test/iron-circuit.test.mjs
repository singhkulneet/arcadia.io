// Iron Circuit's fight rules, run headless: nothing gets stuck, the roster is fair, the new techniques work,
// and somebody mashing buttons can still win on the easiest setting.
import test from 'node:test'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { chromium, devices } from 'playwright'
import { Sim, IDLE_PAD, HALF, readMotion } from '../src/games/iron-circuit/sim.js'
import { AI } from '../src/games/iron-circuit/ai.js'
import { FIGHTERS, ROSTER, RIG, NORMALS, fighterById } from '../src/games/iron-circuit/fighters.js'
import { STORY, NEMESIS, sceneFor, allLines, winLine } from '../src/games/iron-circuit/story.js'
import { ladderFor, stepOf, LADDER } from '../src/games/iron-circuit/screens.js'

const seeded = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647

function play(sim, padA, padB, limit = 36000) {
  let n = 0, events = {}, held = [0, 0]
  while (sim.phase !== 'over' && n++ < limit) {
    sim.step(padA(), padB())
    for (const e of sim.events.splice(0)) events[e.type] = (events[e.type] || 0) + 1
    for (const f of sim.f) {
      assert.ok([f.x, f.y, f.hp, f.meter, f.guard].every(Number.isFinite), 'numbers stay numbers')
      assert.ok(Math.abs(f.x) <= HALF, 'nobody leaves the arena')
      held[f.i] = ['thrown', 'splat', 'dizzy'].includes(f.state) && !sim.hitstop && !sim.freeze && sim.phase === 'fight' ? held[f.i] + 1 : 0
      assert.ok(held[f.i] < 130, `${f.def.id} stuck ${f.state}`)
    }
  }
  return { n, events, over: sim.phase === 'over', winner: sim.f[0].wins > sim.f[1].wins ? 0 : sim.f[1].wins > sim.f[0].wins ? 1 : null }
}

test('computer against computer: matches end, the roster is fair, and every technique comes up', () => {
  const rand = seeded(11), wins = {}, played = {}, seen = {}
  for (let r = 0; r < 8; r++) for (const a of ROSTER) for (const b of ROSTER) {
    if (a === b) continue
    const sim = new Sim(a, b), x = new AI(1, 0, rand), y = new AI(1, 0, rand)
    const out = play(sim, () => x.pad(sim, 0), () => y.pad(sim, 1))
    assert.ok(out.over, `${a.id} v ${b.id} ends`)
    for (const k in out.events) seen[k] = (seen[k] || 0) + out.events[k]
    played[a.id] = (played[a.id] || 0) + 1; played[b.id] = (played[b.id] || 0) + 1
    if (out.winner !== null) { const w = out.winner ? b : a; wins[w.id] = (wins[w.id] || 0) + 1 }
  }
  for (const f of ROSTER) { const rate = wins[f.id] / played[f.id]; assert.ok(rate > 0.3 && rate < 0.68, `${f.id} wins ${(rate * 100).toFixed(0)}%`) }
  for (const k of ['parry', 'splat', 'ex', 'super', 'throw', 'counterhit', 'dazed', 'tech', 'quickrise', 'first']) assert.ok(seen[k] > 0, `${k} happens`)
})

test('the boss fights to the end against everyone', () => {
  const rand = seeded(5)
  let bossWins = 0
  for (let r = 0; r < 6; r++) for (const a of ROSTER) {
    const sim = new Sim(a, fighterById('voss')), x = new AI(1, 0, rand), y = new AI(1, 0, rand)
    const out = play(sim, () => x.pad(sim, 0), () => y.pad(sim, 1))
    assert.ok(out.over)
    if (out.winner === 1) bossWins++
  }
  const games = 6 * ROSTER.length
  assert.ok(bossWins > games * 0.35 && bossWins < games * 0.82, `boss wins ${bossWins} of ${games}`)
})

function ready(a = 'juno', b = 'brann', opts) {
  const sim = new Sim(fighterById(a), fighterById(b), opts)
  while (sim.phase !== 'fight') sim.step(IDLE_PAD, IDLE_PAD)
  sim.f[0].x = -0.4; sim.f[1].x = 0.4
  return sim
}
const run = (sim, n, a = IDLE_PAD, b = IDLE_PAD) => { for (let i = 0; i < n; i++) sim.step(a, b) }

test('a guard tapped just before the hit parries it, and a held one does not', () => {
  const late = ready()
  late.step({ ...IDLE_PAD, punch: true }, IDLE_PAD)
  run(late, NORMALS.punch1.st - 3)
  run(late, 6, IDLE_PAD, { ...IDLE_PAD, block: true })
  assert.equal(late.f[1].parries, 1)
  assert.equal(late.f[1].hp, late.f[1].maxHp)
  assert.equal(late.f[0].state, 'hit', 'the attacker is left open')
  const held = ready()
  run(held, 20, IDLE_PAD, { ...IDLE_PAD, block: true })
  held.step({ ...IDLE_PAD, punch: true }, { ...IDLE_PAD, block: true })
  run(held, 10, IDLE_PAD, { ...IDLE_PAD, block: true })
  assert.equal(held.f[1].parries, 0)
  assert.equal(held.f[1].state, 'blockstun')
})

test('blocking forever breaks the guard, which then comes back', () => {
  const sim = ready(), guard = { ...IDLE_PAD, block: true }
  run(sim, 12, IDLE_PAD, guard)
  let broke = false
  for (let i = 0; i < 1500 && !broke; i++) {
    if (sim.f[0].neutral) { sim.f[0].x = sim.f[1].x - 0.8 }
    sim.step(i % 30 < 2 ? { ...IDLE_PAD, kick: true } : IDLE_PAD, guard)
    broke = sim.f[1].state === 'dizzy'
  }
  assert.ok(broke)
  run(sim, 140)
  assert.equal(sim.f[1].guard, 100)
})

test('half a bar buys a powered-up special; a heavy hit at the wall pins', () => {
  const sim = ready('juno', 'brann')
  sim.f[0].meter = 60; sim.f[0].x = -3; sim.f[1].x = 3
  run(sim, 2, { ...IDLE_PAD, super: true })
  assert.equal(sim.f[0].move.name, 'EX Spark Jab')
  assert.equal(Math.round(sim.f[0].meter), 10)
  const wall = ready()
  wall.f[1].x = HALF - 0.4; wall.f[0].x = HALF - 1.4
  run(wall, 2, { ...IDLE_PAD, kick: true }); run(wall, 14)
  assert.equal(wall.f[1].state, 'splat')
  run(wall, 120)
  assert.equal(wall.f[1].state, 'idle')
})

test('survival starts on the health it was given', () => {
  const sim = ready('juno', 'brann', { optsA: { startHp: 0.4 }, rounds: 1 })
  assert.equal(sim.f[0].hp, Math.round(sim.f[0].maxHp * 0.4))
  assert.equal(sim.need, 1)
})

test('easy start: walking forward and mashing beats the easiest computer', () => {
  const rand = seeded(3)
  let won = 0
  for (let i = 0; i < 24; i++) {
    const a = ROSTER[i % ROSTER.length], b = ROSTER[(i + 1 + (i % 4)) % ROSTER.length]
    const sim = new Sim(a, b, { optsA: { dealt: 1.2, taken: 0.6, easyGuard: true, buffer: 15 }, optsB: { hpScale: 0.88, buffer: 10 }, time: 90 })
    const cpu = new AI(0, 0, rand)
    let t = 0
    const clumsy = () => { t++; const me = sim.f[0], foe = sim.f[1]; return { ...IDLE_PAD, x: Math.abs(foe.x - me.x) > 1 ? Math.sign(foe.x - me.x) : 0, punch: t % 14 < 4, special: t % 90 < 4, super: t % 200 < 4 } }
    if (play(sim, clumsy, () => cpu.pad(sim, 1)).winner === 0) won++
  }
  assert.ok(won >= 18, `won ${won} of 24`)
})

// Rolls the stick through number-pad directions for a fighter facing right, two frames each, then presses a button.
const DIR = { 1: { x: -1, y: 1 }, 2: { x: 0, y: 1 }, 3: { x: 1, y: 1 }, 4: { x: -1, y: 0 }, 5: { x: 0, y: 0 }, 6: { x: 1, y: 0 } }
function roll(sim, dirs, button, hold = 2) {
  for (const d of dirs) run(sim, hold, { ...IDLE_PAD, ...DIR[d] })
  sim.step({ ...IDLE_PAD, ...DIR[dirs[dirs.length - 1]], [button]: true }, IDLE_PAD)
  sim.step(IDLE_PAD, IDLE_PAD)
}

test('rolling the stick does the specials, harder than the button; sloppy or stale rolls do nothing special', () => {
  const far = () => { const s = ready('juno', 'brann'); s.f[0].x = -3; s.f[1].x = 3; return s }
  for (const [dirs, button, key] of [[[2, 3, 6], 'punch', 'n'], [[2, 3, 6], 'kick', 'f'], [[6, 2, 3], 'punch', 'd'], [[2, 1, 4], 'kick', 'b'], [[2, 3, 6, 5], 'punch', 'n']]) {
    const sim = far(), def = sim.f[0].def
    roll(sim, dirs, button)
    assert.equal(sim.f[0].move && sim.f[0].move.name, def.specials[key].name, `${dirs.join('')} + ${button}`)
    assert.ok(sim.f[0].move.clean && sim.f[0].move.dmg > def.specials[key].dmg)
  }
  // slow, deliberate rolls on a touch stick still count
  const slow = far(); roll(slow, [2, 3, 6], 'punch', 6)
  assert.equal(slow.f[0].move.name, 'Spark Jab')
  // crouching, standing up and walking in is not a roll
  const walk = far(); roll(walk, [2, 5, 6], 'punch')
  assert.equal(walk.f[0].moveName, 'punch1')
  // nor is a roll finished long ago
  const stale = far(); run(stale, 2, { ...IDLE_PAD, ...DIR[2] }); run(stale, 2, { ...IDLE_PAD, ...DIR[3] }); run(stale, 30, { ...IDLE_PAD, ...DIR[6] })
  stale.f[0].x = -3; stale.f[1].x = 3
  stale.step({ ...IDLE_PAD, ...DIR[6], punch: true }, IDLE_PAD)
  assert.equal(stale.f[0].moveName, 'punch1')
  // the double roll is the super with a full bar, and the plain special without one
  const full = far(); full.f[0].meter = 100; roll(full, [2, 3, 6, 2, 3, 6], 'punch')
  assert.ok(full.f[0].move.super)
  const empty = far(); roll(empty, [2, 3, 6, 2, 3, 6], 'punch')
  assert.equal(empty.f[0].move.name, 'Spark Jab')
  // the player on the right rolls the mirror image
  const right = far()
  for (const d of [2, 1, 4]) run(right, 2, IDLE_PAD, { ...IDLE_PAD, ...DIR[d] })
  right.step(IDLE_PAD, { ...IDLE_PAD, ...DIR[4], punch: true })
  assert.equal(right.f[1].move.name, right.f[1].def.specials.n.name)
  assert.equal(readMotion([], 5), null)
})

test('a hit that catches an attack mid-swing is a counter and hurts more', () => {
  const plain = ready('juno', 'brann')
  run(plain, 2, { ...IDLE_PAD, punch: true }); run(plain, 8)
  const base = plain.f[1].maxHp - plain.f[1].hp
  const sim = ready('juno', 'brann'), seen = []
  sim.step({ ...IDLE_PAD, punch: true }, { ...IDLE_PAD, kick: true }) // the jab is quicker than the roundhouse
  for (let i = 0; i < 9; i++) { sim.step(IDLE_PAD, IDLE_PAD); seen.push(...sim.events.splice(0).map(e => e.type)) }
  assert.ok(base > 0 && sim.f[1].maxHp - sim.f[1].hp > base, 'more damage than a plain jab')
  assert.ok(seen.includes('counterhit'))
})

test('blow after blow leaves a fighter dizzy once, then they get a rest from it', () => {
  const sim = ready('juno', 'brann')
  let dizzy = 0, was = false
  for (let i = 0; i < 2400; i++) {
    const [a, b] = sim.f
    b.hp = b.maxHp
    if (a.neutral && b.state !== 'down' && b.state !== 'getup') a.x = b.x - 0.8 * a.face
    sim.step(i % 16 < 2 ? { ...IDLE_PAD, punch: true } : IDLE_PAD, IDLE_PAD)
    const now = b.state === 'dizzy'
    if (now && !was) { dizzy++; assert.equal(b.daze, 0) }
    was = now
    if (dizzy === 1 && i > 0 && b.dazeLock === 1) break
  }
  assert.equal(dizzy, 1, 'dizzy exactly once while the rest lasts')
  run(sim, 400)
  assert.ok(sim.f[1].neutral && sim.f[1].daze === 0)
})

test('Grab pressed as the throw lands breaks it; too late and the throw goes through', () => {
  for (const [delay, broken] of [[0, true], [5, true], [14, false]]) {
    const sim = ready('juno', 'brann')
    run(sim, 2, { ...IDLE_PAD, grab: true })
    let n = 0
    while (sim.f[1].state !== 'thrown' && n++ < 20) sim.step(IDLE_PAD, IDLE_PAD)
    assert.equal(sim.f[1].state, 'thrown')
    run(sim, delay)
    run(sim, 2, IDLE_PAD, { ...IDLE_PAD, grab: true })
    assert.equal(sim.f[1].state === 'hit', broken, `pressed ${delay} frames in`)
    run(sim, 150)
    assert.equal(sim.f[1].hp === sim.f[1].maxHp, broken)
    assert.ok(sim.f[0].neutral && sim.f[1].neutral, 'both back on their feet')
  }
  // special throws can't be broken
  const sim = ready('brann', 'juno')
  run(sim, 2, { ...IDLE_PAD, y: 1, special: true })
  let n = 0
  while (sim.f[1].state !== 'thrown' && n++ < 20) sim.step(IDLE_PAD, { ...IDLE_PAD, grab: n % 2 === 0 })
  run(sim, 100, IDLE_PAD, IDLE_PAD)
  assert.ok(sim.f[1].hp < sim.f[1].maxHp)
})

test('holding Block on landing gets a fighter up sooner', () => {
  const time = pad => {
    const sim = ready('juno', 'brann')
    run(sim, 2, { ...IDLE_PAD, y: 1, kick: true }) // sweep
    let n = 0, fell = false
    while (n++ < 200) { sim.step(IDLE_PAD, fell || sim.f[1].state === 'airhit' ? pad : IDLE_PAD); if (sim.f[1].state === 'down') fell = true; if (fell && sim.f[1].state === 'idle') break }
    assert.ok(fell)
    return n
  }
  assert.ok(time({ ...IDLE_PAD, block: true }) < time(IDLE_PAD) - 15)
})

// Real fingers on a phone-sized screen. The game is stepped by hand between touch events, so timing is exact.
async function phone(viewport = { width: 844, height: 390 }) {
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ ...devices['iPhone 13'], viewport })
  const page = await ctx.newPage(), errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto('file://' + resolve('dist/dev.html') + '#play=iron-circuit')
  await page.waitForFunction(() => window.__shell && __shell.session && __shell.session.running, null, { timeout: 30000 })
  const cdp = await ctx.newCDPSession(page)
  const touch = (type, pts = []) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) })
  await touch('touchStart', [[viewport.width / 2, 40, 9]]); await touch('touchEnd') // the first touch tells the game this is a touchscreen
  const train = (a = 'juno', b = 'brann') => page.evaluate(([a, b]) => {
    const s = __shell.session, d = s.instance.debug
    d.start({ kind: 'training', a: { id: a, palette: 0 }, b: { id: b, palette: 0 }, stage: 'harbor' })
    s.stopLoop()
    for (let i = 0; i < 5; i++) s.step()
    const sim = d.match.sim; sim.f[0].x = -3; sim.f[1].x = 3
  }, [a, b])
  const step = (n = 1) => page.evaluate(n => { for (let i = 0; i < n; i++) __shell.session.step() }, n)
  const me = () => page.evaluate(() => { const f = __shell.session.instance.debug.match.sim.f[0]; return { state: f.state, name: f.move && f.move.name, clean: !!(f.move && f.move.clean), x: f.x, y: f.y } })
  const button = label => page.evaluate(l => { const r = [...__shell.session.touchRoot.querySelectorAll('.tbtn')].find(e => e.textContent === l).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] }, label)
  return { browser, page, errors, touch, train, step, me, button }
}

test('on a touchscreen a thumb roll and a tap of Punch does the special, at any size of roll', { timeout: 120000 }, async () => {
  const { browser, errors, touch, train, step, me, button } = await phone()
  try {
    for (const [R, from, to, label, want] of [[60, 90, 0, 'Punch', 'Spark Jab'], [34, 90, 0, 'Punch', 'Spark Jab'], [95, 90, 0, 'Kick', 'Live Wire'], [60, 100, -25, 'Punch', 'Spark Jab'], [60, 90, 180, 'Kick', 'Static Step']]) {
      await train()
      const [bx, by] = await button(label), cx = 130, cy = 250
      await touch('touchStart', [[cx, cy, 1]]); await step(2)
      const dir = to < from ? -1 : 1
      for (let a = from; dir * (to - a) >= 0; a += dir * 15) { await touch('touchMove', [[cx + Math.cos(a * Math.PI / 180) * R, cy + Math.sin(a * Math.PI / 180) * R, 1]]); await step(2) }
      const end = [cx + Math.cos(to * Math.PI / 180) * R, cy + Math.sin(to * Math.PI / 180) * R, 1]
      await step(3) // the other thumb is a touch late
      await touch('touchStart', [end, [bx, by, 2]]); await step(3)
      const got = await me()
      assert.equal(got.name, want, `roll of ${R}px from ${from} to ${to} degrees + ${label}`)
      assert.ok(got.clean)
      await touch('touchEnd'); await step(90)
      const after = await me()
      assert.ok(['idle', 'crouch', 'walk'].includes(after.state) && after.y === 0, 'back on the ground afterwards, not stuck walking or jumping: ' + after.state)
    }
    // Plain presses still do plain things: the stick held toward the rival and Punch is a jab.
    await train()
    const [bx, by] = await button('Punch')
    await touch('touchStart', [[130, 250, 1]]); await touch('touchMove', [[190, 250, 1]]); await step(30)
    await touch('touchStart', [[190, 250, 1], [bx, by, 2]]); await step(3)
    assert.equal((await me()).name, 'Jab')
    await touch('touchEnd')
    assert.deepEqual(errors, [])
  } finally { await browser.close() }
})

test('every fighter has a whole story, and every ladder has the right shape', () => {
  assert.equal(ROSTER.length, 8)
  const ids = new Set([...FIGHTERS.map(f => f.id), ''])
  for (const f of ROSTER) {
    const s = STORY[f.id]
    assert.ok(s && s.start.length >= 3 && s.offer.length >= 2 && s.rival.length >= 4 && s.after.length >= 2 && s.boss.length >= 4 && s.end.length >= 5, f.id)
    assert.equal(NEMESIS[NEMESIS[f.id]], f.id, 'old acquaintances are mutual')
    assert.ok(s.rival.every(([who]) => who === f.id || who === NEMESIS[f.id]) && s.after.some(([who]) => who === NEMESIS[f.id]))
    assert.ok(winLine(f.id))
    for (let seed = 1; seed < 40; seed++) {
      const l = ladderFor(f.id, seed * 7919)
      assert.equal(l.length, LADDER)
      assert.deepEqual([l[3], l[5], l[6], l[7]], ['rig', NEMESIS[f.id], f.id, 'voss'])
      const strangers = [l[0], l[1], l[2], l[4]]
      assert.equal(new Set(strangers).size, 4)
      assert.ok(strangers.every(id => id !== f.id && id !== NEMESIS[f.id] && ROSTER.some(r => r.id === id)))
      l.forEach((rival, rung) => {
        const lines = sceneFor(f.id, stepOf(rung), rival, { first: rung === 0, offer: rung === 4 })
        assert.ok(lines.length >= 2 && lines.every(([who, text]) => ids.has(who.replace('*', '')) && text.length > 3))
      })
    }
  }
  for (const [where, who, text] of allLines()) {
    assert.ok(ids.has(who), `${where}: ${who}`)
    assert.ok(text.length <= 150, `${where} is too long for the speech box on a phone: ${text.length}`)
  }
})

test('the bonus rig never hits back, can be wrecked by good play, and survives idle hands', () => {
  const rig = () => new Sim(fighterById('juno'), RIG, { optsA: { dealt: 1, taken: 0.95, buffer: 11 }, optsB: { hpScale: 1.8, dazeTaken: 0 }, rounds: 1, time: 20 })
  const idle = rig()
  const out = play(idle, () => IDLE_PAD, () => IDLE_PAD)
  assert.ok(out.over && idle.f[0].hp === idle.f[0].maxHp && idle.f[1].hp === idle.f[1].maxHp)
  const good = rig()
  let t = 0
  const combo = () => { t++; const me = good.f[0], foe = good.f[1], k = t % 60; return { ...IDLE_PAD, x: Math.abs(foe.x - me.x) > 0.9 ? Math.sign(foe.x - me.x) : 0, punch: k < 2 || (k >= 10 && k < 12) || (k >= 20 && k < 22), special: k >= 30 && k < 32, super: me.meter >= 100 } }
  const res = play(good, combo, () => IDLE_PAD)
  assert.ok(res.events.ko === 1 && good.f[1].hp <= 0, 'a steady combo wrecks it inside twenty seconds')
})

test('the drummer builds a beat by changing specials and loses it by repeating one; the undertow pulls', () => {
  const sim = ready('tavi', 'brann'), me = sim.f[0]
  const special = dir => { me.x = -3; sim.f[1].x = 3; run(sim, 2, { ...IDLE_PAD, ...dir, special: true }); run(sim, 70) }
  special({}); assert.equal(me.beat, 0)
  special({ y: 1 }); assert.equal(me.beat, 1)
  special({}); assert.equal(me.beat, 2)
  special({}); assert.equal(me.beat, 0, 'the same one twice drops it')
  special({ y: 1 }); run(sim, 320); special({}); assert.equal(me.beat, 0, 'so does waiting too long')
  const tide = ready('dara', 'brann')
  tide.f[0].x = -1.2; tide.f[1].x = 1.2
  run(tide, 2, { ...IDLE_PAD, special: true }); run(tide, 40)
  assert.ok(tide.f[1].hp < tide.f[1].maxHp && tide.f[1].x - tide.f[0].x < 1.6, 'dragged in close: ' + (tide.f[1].x - tide.f[0].x).toFixed(2))
})

test('the whole ladder can be climbed by touch: every scene, the bonus round, the boss, the ending and the unlocks', { timeout: 180000 }, async () => {
  const { browser, page, errors, step } = await phone()
  try {
    await page.evaluate(() => __shell.session.stopLoop())
    const state = () => page.evaluate(() => {
      const d = __shell.session.instance.debug, m = d.match, box = document.querySelector('.ic-screen, .ic-talk, .ic-vs')
      const buttons = box ? [...box.querySelectorAll('button')].filter(b => !b.disabled).map(b => { const r = b.getBoundingClientRect(); return { text: b.innerText.split('\n')[0].trim(), x: r.x + r.width / 2, y: r.y + r.height / 2 } }) : []
      return { mode: d.mode, phase: m && m.sim.phase, bonus: !!(m && m.bonus), heading: box && box.querySelector('h1, h2, h3') ? box.querySelector('h1, h2, h3').textContent : '', text: box && box.querySelector('p') ? box.querySelector('p').textContent : '', buttons, rung: d.save.arcade ? d.save.arcade.rung : -1, cleared: d.save.cleared, score: d.save.bestScore }
    })
    const tap = async (s, ...names) => { const b = names.map(n => s.buttons.find(b => b.text === n)).find(Boolean); assert.ok(b, `no ${names.join(' or ')} among: ${s.buttons.map(b => b.text).join(' | ')} (${s.heading})`); await page.touchscreen.tap(b.x, b.y); await step(2) }
    let s = await state()
    await tap(s, 'Arcade ladder'); s = await state()
    await tap(s, 'Dara'); s = await state(); await tap(s, 'Start the ladder')
    const seen = { talk: new Set(), versus: 0, bonus: 0, fights: 0, rungs: new Set() }
    for (let i = 0; i < 4000; i++) {
      s = await state()
      if (s.heading === 'Champion!') break
      if (s.mode === 'fight') {
        if (s.phase === 'fight') { seen.fights++; if (s.bonus) seen.bonus++; await page.evaluate(() => { const f = __shell.session.instance.debug.match.sim.f; f[1].hp = 0 }) }
        await step(40)
      } else if (s.mode === 'talk') { seen.talk.add(s.heading + ': ' + s.text); await tap(s, 'Next', 'Fight') }
      else if (s.mode === 'versus') { seen.versus++; await tap(s, 'Fight') }
      else { if (s.rung >= 0) seen.rungs.add(s.rung); await tap(s, 'Fight', 'Next fight') }
    }
    assert.equal(s.heading, 'Champion!')
    assert.deepEqual([...seen.rungs].sort(), [0, 1, 2, 3, 4, 5, 6, 7])
    assert.equal(seen.versus, 8)
    assert.ok(seen.bonus >= 1 && seen.fights >= 15, 'eight stages: seven two-round fights and a bonus round')
    const said = [...seen.talk].join('\n')
    for (const bit of ['white chair', 'solid gold', 'moored ship', 'Go up. I will hold the quay', 'my stance', 'own a tide', 'Forty-two']) assert.ok(said.includes(bit), `the story reached "${bit}"`)
    assert.ok(s.cleared.dara >= 1 && s.score > 0 && s.rung === -1)
    await tap(s, 'Main menu'); s = await state()
    await tap(s, 'Versus'); s = await state()
    assert.ok(s.buttons.some(b => b.text === 'Marshal'), 'the owner is unlocked')
    assert.deepEqual(errors, [])
  } finally { await browser.close() }
})
