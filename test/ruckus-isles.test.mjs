// Ruckus Isles: every fighter must be able to get onto every platform of every stage.
// Runs the real simulation headless, pressing only what a player can press.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CLASSES, FIGHTERS, STAGES } from '../src/games/ruckus-isles/data.js'
import { makeMatch, step, noInput, packMatch, unpackMatch } from '../src/games/ruckus-isles/sim.js'

function setup(fighter, stage) {
  const m = makeMatch({ mode: 'quick', stage, stocks: 3, items: false, seed: 1, players: [{ id: fighter, team: 0, human: true, cpu: 0 }, { id: 'gruff', team: 1, human: true, cpu: 0 }] })
  for (let i = 0; i < 240; i++) step(m, [noInput(), noInput()])
  m.vents = [] // the lava would only get in the way here
  return m
}

/** One attempt: stand at x on the main stage, wait, jump toward platform p, and see whether we land on it. */
function attempt(fighter, stage, index, from, wait, jumps, hold) {
  const m = setup(fighter, stage), [f, other] = m.fighters
  // Park the bystander out of the way on the far end of a solid isle.
  const solids = m.platforms.filter(p => p.solid)
  const home = solids.reduce((a, b) => Math.abs(b.x - from) < Math.abs(a.x - from) ? b : a)
  if (Math.abs(from - home.x) > home.w / 2 - 0.3) return false
  for (let i = 0; i < wait; i++) { other.x = 0; other.y = 30; step(m, [noInput(), noInput()]) }
  Object.assign(f, { x: from, y: home.y, vx: 0, vy: 0, grounded: true, ground: home, state: 'idle', t: 0, jumps: f.def.jumps || 2 })
  const target = m.platforms[index]
  let used = 0, held = 0
  for (let i = 0; i < 150; i++) {
    other.x = 0; other.y = 30; other.vy = 0
    const inp = noInput(), dx = target.x - f.x
    if (Math.abs(dx) > target.w / 4) inp.x = Math.sign(dx)
    // First press from the floor, later ones near the top of each rise.
    if (used < jumps && (used === 0 || (!f.grounded && f.vy < 2 && held === 0))) { inp.jumpP = true; used++; held = hold }
    if (held > 0) { inp.jump = true; held-- }
    step(m, [inp, noInput()])
    if (f.grounded && f.ground === target && i > 3) return true
  }
  return false
}

function reaches(fighter, stage, index, jumps, hold) {
  const p = stage.platforms[index]
  const period = p.move ? Math.round(p.move.period * 60) : 0
  const waits = period ? [0, 1, 2, 3, 4, 5, 6, 7].map(i => Math.round(i * period / 8)) : [0]
  const spread = p.move?.ax || 0
  const offsets = [0, -1.5, 1.5, -3, 3, -4.5, 4.5, -spread, spread]
  return waits.some(w => offsets.some(o => attempt(fighter, stage.id, index, p.x + o, w, jumps, hold)))
}

for (const stage of STAGES) {
  test(`every fighter can reach every platform on ${stage.name}`, () => {
    const missed = []
    for (const f of FIGHTERS) stage.platforms.forEach((p, i) => {
      if (p.solid) return
      // Jump buttons held, and quick taps (which give a short first hop).
      if (!reaches(f.id, stage, i, f.jumps || 2, 30)) missed.push(`${f.id} platform ${i} (height ${p.y})`)
      else if (!reaches(f.id, stage, i, f.jumps || 2, 1)) missed.push(`${f.id} platform ${i} with taps (height ${p.y})`)
    })
    assert.deepEqual(missed, [])
  })
}

test('one held jump reaches the low perches', () => {
  const missed = []
  for (const stage of STAGES) stage.platforms.forEach((p, i) => {
    if (p.solid || p.move || p.y > 3.8) return
    for (const f of FIGHTERS) if (!reaches(f.id, stage, i, 1, 30)) missed.push(`${f.id} on ${stage.id} platform ${i}`)
  })
  assert.deepEqual(missed, [])
})

// ---- recovery, balance and an easy start, all seeded so a run always gives the same answer.
import { makeBrain } from '../src/games/ruckus-isles/ai.js'
import { TOUR } from '../src/games/ruckus-isles/data.js'

const seeded = seed => () => { let t = (seed = (seed + 0x6D2B79F5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }

test('the same seed and the same buttons give the same match', () => {
  const play = () => {
    const m = makeMatch({ stage: 'forge', seed: 7, items: true, players: [{ id: 'orla' }, { id: 'kestra' }] })
    const brains = [makeBrain(2, seeded(1)), makeBrain(2, seeded(2))]
    for (let i = 0; i < 3000; i++) step(m, m.fighters.map((f, n) => brains[n](m, f)))
    return JSON.stringify([m.seed, m.fighters.map(f => [f.x, f.y, f.damage, f.stocks, f.state]), m.items.length])
  }
  assert.equal(play(), play())
})

test('every fighter can get back from off the edge with jumps and the up special', () => {
  const lost = []
  for (const def of FIGHTERS) for (const [out, depth] of [[2, 0], [4, 1], [3, -2], [5, -1], [3, 2.5]]) {
    const m = setup(def.id, 'flat'), [f, other] = m.fighters, home = m.platforms[0], edge = home.w / 2
    Object.assign(f, { x: edge + out, y: -depth, vx: 0, vy: -1, grounded: false, ground: null, state: 'air', t: 0, jumps: def.jumps || 1, damage: 20 })
    let back = false
    for (let i = 0; i < 360 && !back && f.state !== 'dead'; i++) {
      other.x = -5; other.y = 0
      const inp = noInput()
      inp.x = f.x > edge - 1.5 ? -1 : f.x < -edge + 1.5 ? 1 : 0
      if (f.state === 'attack' && f.move.kind === 'jet') { inp.y = f.y < 1.5 ? -1 : 0; inp.x = inp.y && inp.x ? inp.x * 0.5 : inp.x } else if (f.state === 'attack' && f.move.kind === 'teleport') inp.y = -1
      else if (f.state === 'air' && f.vy <= 0 && f.y < 0.5 && Math.abs(f.x) > edge - 0.3) {
        if (f.jumps > 0) { inp.jumpP = inp.jump = true } else if (!f.usedUp) { inp.y = -1; inp.specialP = inp.special = true }
      }
      if (f.y < 0) inp.jump = true
      step(m, [inp, noInput()])
      back = f.state === 'ledge' || (f.grounded && f.ground === home)
    }
    if (!back) lost.push(`${def.id} from ${out} out, ${depth} down`)
  }
  assert.deepEqual(lost, [])
})

test('no fighter or single move runs away with computer matches', () => {
  const won = {}, played = {}, finishers = {}
  let kos = 0, seed = 100
  const ids = FIGHTERS.map(f => f.id)
  for (let round = 0; round < 8; round++) for (let a = 0; a < ids.length; a++) for (let b = a + 1; b < ids.length; b++) {
    const pair = round % 2 ? [ids[b], ids[a]] : [ids[a], ids[b]]
    const m = makeMatch({ stage: ['meadow', 'flat', 'triad', 'wings'][round % 4], seed: ++seed, stocks: 2, items: false, players: pair.map(id => ({ id })) })
    const brains = [makeBrain(2, seeded(seed * 2)), makeBrain(2, seeded(seed * 2 + 1))]
    for (let i = 0; i < 60 * 240 && !m.over; i++) {
      step(m, m.fighters.map((f, n) => brains[n](m, f)))
      for (const e of m.events) if (e.type === 'ko' && e.by >= 0) { kos++; const key = `${m.fighters[e.by].def.id} ${e.move}`; finishers[key] = (finishers[key] || 0) + 1 }
    }
    for (const f of m.fighters) played[f.def.id] = (played[f.def.id] || 0) + 1
    if (m.over && m.winner != null) won[m.fighters[m.winner].def.id] = (won[m.fighters[m.winner].def.id] || 0) + 1
    else for (const f of m.fighters) won[f.def.id] = (won[f.def.id] || 0) + 0.5
  }
  const rates = ids.map(id => [id, +((won[id] || 0) / played[id]).toFixed(2)])
  assert.deepEqual(rates.filter(([, r]) => r > 0.64 || r < 0.36), [], JSON.stringify(rates))
  // No one move of one fighter, or one kind of move across everyone, should end most lives.
  const byMove = {}
  for (const [k, n] of Object.entries(finishers)) byMove[k.split(' ')[1]] = (byMove[k.split(' ')[1]] || 0) + n
  console.log(JSON.stringify(byMove))
  for (const [move, n] of Object.entries(byMove)) assert.ok(n / kos < 0.4, `${move} ends ${n} of ${kos} lives`)
})

test('a clumsy player mashing at random wins the first tour match on the base setting', () => {
  const t = TOUR[0]
  let wins = 0
  for (let n = 0; n < 40; n++) {
    const rand = seeded(500 + n)
    const m = makeMatch({ stage: t.stage, seed: n + 1, stocks: t.stocks, items: false, assist: 1, players: [{ id: 'tamsin', human: true, team: 0 }, { id: t.foes[0].id, team: 1 }] })
    const brain = makeBrain(0, seeded(900 + n))
    let x = 0, y = 0
    for (let i = 0; i < 60 * 240 && !m.over; i++) {
      const me = m.fighters[0], foe = m.fighters[1], inp = noInput()
      // Mostly heads for the rival, often not; presses something a few times a second.
      if (i % 24 === 0) { const r = rand(); x = r < 0.6 ? Math.sign(foe.x - me.x) : r < 0.8 ? 0 : -Math.sign(foe.x - me.x); y = rand() < 0.2 ? (rand() < 0.5 ? -1 : 1) : 0 }
      inp.x = x; inp.y = y
      if (!me.grounded && Math.abs(me.x) > 7) { inp.x = -Math.sign(me.x); if (rand() < 0.08) { inp.y = -1; inp.specialP = inp.special = true } else if (rand() < 0.1) inp.jumpP = inp.jump = true } else {
        if (me.grounded && Math.abs(me.x + inp.x * 1.5) > 8) inp.x = 0
        const r = rand()
        if (r < 0.09) inp.attackP = inp.attack = true; else if (r < 0.11) inp.specialP = inp.special = true; else if (r < 0.125) inp.jumpP = inp.jump = true
      }
      step(m, [inp, brain(m, foe)])
    }
    if (m.over && m.winner === 0) wins++
  }
  assert.ok(wins >= 26, `won ${wins} of 40`)
})

test('a match can be packed up, sent away and carried on exactly', () => {
  const m = makeMatch({ stage: 'moon', seed: 11, items: true, players: [{ id: 'rook' }, { id: 'bracken' }] })
  const brains = [makeBrain(2, seeded(3)), makeBrain(2, seeded(4))]
  for (let i = 0; i < 2000; i++) step(m, m.fighters.map((f, n) => brains[n](m, f)))
  const copies = [unpackMatch(packMatch(m)), structuredClone(m)]
  const state = x => JSON.stringify([x.seed, x.fighters.map(f => [f.x, f.y, f.vx, f.vy, f.damage, f.stocks, f.state]), x.shots.length, x.items.length])
  for (let i = 0; i < 1500; i++) {
    const inputs = m.fighters.map((f, n) => brains[n](m, f))
    for (const x of [m, ...copies]) step(x, structuredClone(inputs))
    for (const x of copies) assert.equal(state(x), state(m), `drifted ${i} frames after copying`)
  }
})

test('every fighter belongs to one class and has its own moves', () => {
  const ids = Object.values(CLASSES).flatMap(c => c.ids)
  assert.deepEqual([...ids].sort(), FIGHTERS.map(f => f.id).sort())
  for (const f of FIGHTERS) assert.ok(f.moves && f.kind, f.id)
})

// ---- the story tour
import { tourFoe } from '../src/games/ruckus-isles/data.js'
import { STORY, VOICE, ACTS } from '../src/games/ruckus-isles/story.js'
import { hurt } from '../src/games/ruckus-isles/sim.js'

test('every tour match has its story, and everyone who speaks exists', () => {
  assert.equal(STORY.length, TOUR.length)
  const ids = FIGHTERS.map(f => f.id)
  for (const id of ids) assert.ok(VOICE[id] && VOICE[id].length === 2, `${id} has nothing to say`)
  assert.ok(ACTS.every(a => a.from < TOUR.length))
  TOUR.forEach((t, i) => {
    assert.ok(STAGES.some(s => s.id === t.stage), `match ${i + 1}: stage`)
    for (const f of t.foes) assert.ok(f.id === 'self' || ids.includes(f.id), `match ${i + 1}: ${f.id}`)
    const lines = [...STORY[i].before, STORY[i].after, ...(STORY[i].ending || [])]
    assert.ok(STORY[i].before.length >= 2 && STORY[i].before.length <= 4, `match ${i + 1}: two to four lines before the fight`)
    for (const [who, text] of lines) {
      if (who === 'you') assert.ok(text === 0 || text === 1)
      else {
        assert.ok(who === 'n' || ids.includes(who) || (who === 'ally' && t.foes.some(f => f.ally)), `match ${i + 1}: ${who} speaks`)
        assert.ok(typeof text === 'string' && text.length > 8 && text.length <= 170, `match ${i + 1}: a line of ${text.length} letters`)
      }
    }
  })
  assert.ok(STORY[TOUR.length - 1].ending)
})

test('an echo flies further than the real fighter from the same blow', () => {
  const fly = frail => {
    const m = makeMatch({ stage: 'flat', seed: 1, items: false, players: [{ id: 'gruff' }, { id: 'rook', frail }] })
    for (let i = 0; i < 100; i++) step(m, [noInput(), noInput()])
    const v = m.fighters[1]; v.damage = 60
    hurt(m, v, { dmg: 12, kb: 8, grow: 14, angle: 40 }, 1, 0, { x: v.x, y: 1 })
    return Math.hypot(v.kx, v.ky)
  }
  assert.ok(fly(1.7) > fly(undefined) * 1.6)
})

test('a middling player wins every tour match on the base setting more often than not', () => {
  const weak = []
  TOUR.forEach((t, i) => {
    let wins = 0
    const me = 'tamsin', runs = 6
    for (let n = 0; n < runs; n++) {
      const players = [{ id: me, human: true, team: 0 }, ...t.foes.map(f => ({ id: tourFoe(f, me), cpu: f.cpu * 0.5, team: f.ally ? 0 : 1, giant: f.giant, frail: f.frail, shade: f.shade, style: f.style, stocks: t.foeStocks }))]
      const m = makeMatch({ stage: t.stage, seed: 1000 + n * 31 + i, stocks: t.stocks, items: i > 0, assist: 1, players })
      const brains = players.map((p, k) => makeBrain(k ? p.cpu : 1.2, seeded(77 + n * 13 + k * 7 + i), p.style))
      for (let f = 0; f < 60 * 360 && !m.over; f++) step(m, m.fighters.map((x, k) => brains[k](m, x)))
      if (m.over && m.winner != null && m.fighters[m.winner].team === 0 && !m.fighters[0].out) wins++
    }
    if (wins < runs / 2) weak.push(`match ${i + 1} "${t.name}": ${wins} of ${runs}`)
  })
  assert.deepEqual(weak, [])
})

// ---- challenges: chime runs and the echo rush
import { COURSES, runPoints } from '../src/games/ruckus-isles/data.js'

/** A plain player for a chime run: walk under the nearest chime, jump, swing; get back if it falls off. */
function ringer(m, f) {
  const inp = noInput(), home = m.platforms.find(p => p.solid), edge = home.w / 2
  const over = m.platforms.some(p => Math.abs(f.x - p.x) < p.w / 2 && f.y >= p.y - 0.2)
  let t = null, best = 1e9
  for (const c of m.targets) if (c.alive) { const d = Math.abs(c.x - f.x) + Math.abs(c.y - f.y - 1) * 0.6; if (d < best) { best = d; t = c } }
  if (!t) return inp
  const dx = t.x - f.x, dy = t.y - (f.y + 1.1), out = Math.abs(t.x) > edge
  // Off the island and dropping below it: come home first.
  if (!over && !f.grounded && (f.y < -0.5 || f.vy < -6 && Math.abs(dx) > 2.5)) {
    inp.x = -Math.sign(f.x)
    if (f.state === 'attack' && f.move.kind === 'jet') { inp.y = f.y < 1.5 ? -1 : 0; inp.x *= inp.y ? 0.5 : 1 } else if (f.state === 'attack' && f.move.kind === 'teleport') inp.y = -1
    else if (f.state === 'air' && f.vy <= 0) { if (f.jumps > 0) inp.jumpP = inp.jump = true; else if (!f.usedUp) { inp.y = -1; inp.specialP = inp.special = true } }
    inp.jump = true
    return inp
  }
  const free = f.state === 'idle' || f.state === 'run' || f.state === 'air'
  if (Math.abs(dx) > 0.5) inp.x = Math.sign(dx)
  // Never walk off: stop at the lip and jump out for chimes over the drop.
  if (f.grounded && f.ground === home && Math.abs(f.x + inp.x * 0.6 - home.x) > edge - 0.3) { if (!out) inp.x = 0; else if (free) inp.jumpP = true }
  // On a perch with the chime below: drop through, or walk off the end.
  if (f.grounded && f.ground !== home && dy < -1.3) { if (Math.abs(dx) < 2) { inp.x = 0; inp.y = 1 } return inp }
  // Standing beside it: turn and jab. Otherwise jump up beside it and spin: the spinning air attack reaches all round.
  const ahead = dy - f.vy * 0.12
  if (f.grounded && free && Math.abs(dx) < 1.5 && dy > -0.9 && dy < 1) { inp.x = 0; inp.face = Math.sign(dx) || 1; inp.attackP = inp.attack = true } else if (!f.grounded && free && Math.abs(dx) < 1.3 && Math.abs(ahead) < 1.2) { inp.x = 0; inp.attackP = inp.attack = true } else if (Math.abs(dx) < (out ? 3.5 : 1.4) && dy > -0.4 && free && (f.grounded || f.vy < 1 && f.jumps > 0 && dy > 1.2)) inp.jumpP = true
  inp.jump = true
  return inp
}

test('every fighter can ring every chime on every course', () => {
  const stuck = []
  for (const c of COURSES) for (const def of FIGHTERS) {
    const m = makeMatch({ stage: c.stage, seed: 3, items: false, endless: true, targets: c.targets, players: [{ id: def.id, human: true }] })
    for (let i = 0; i < 60 * 150 && !m.over; i++) step(m, [ringer(m, m.fighters[0])])
    if (!m.over) stuck.push(`${def.id} on ${c.id}: ${m.targets.filter(t => t.alive).map(t => `${t.bx},${t.by}`).join(' ')} left, ${m.fighters[0].falls} falls`)
    else assert.equal(m.winner, 0)
  }
  assert.deepEqual(stuck, [])
  assert.ok(runPoints(60 * 20) > runPoints(60 * 30) && runPoints(60 * 3600) === 100)
})

test('shots ring chimes too, and a run does not end while one is left', () => {
  const m = makeMatch({ stage: 'flat', seed: 1, items: false, endless: true, targets: [{ x: 6, y: 1.3 }, { x: -30, y: 5 }], players: [{ id: 'linnet', human: true }] })
  const f = m.fighters[0]
  for (let i = 0; i < 80; i++) step(m, [noInput()])
  f.x = 0; f.facing = 1
  let rang = 0
  for (let i = 0; i < 120; i++) { const inp = noInput(); if (i === 0) inp.specialP = inp.special = true; step(m, [inp]); rang += m.events.filter(e => e.type === 'target').length }
  assert.equal(rang, 1); assert.equal(m.over, false)
})

test('in a rush the echoes keep coming back, quickly, while you have lives', () => {
  const m = makeMatch({ stage: 'flat', seed: 5, items: false, horde: true, stocks: 2, players: [{ id: 'gruff', human: true, team: 0 }, { id: 'nim', team: 1, shade: true, frail: 2, stocks: 999 }] })
  const [me, echo] = m.fighters
  for (let n = 0; n < 5; n++) {
    echo.x = 40
    let back = -1
    for (let i = 0; i < 200 && back < 0; i++) { step(m, [noInput(), noInput()]); if (echo.state !== 'dead' && Math.abs(echo.x) < 9) back = i }
    assert.ok(back > 0 && back < 100, `echo ${n + 1} came back`)
    assert.ok(echo.invuln <= 40)
  }
  assert.equal(m.over, false); assert.equal(echo.falls, 5)
  me.stocks = 1; me.x = 40
  for (let i = 0; i < 10; i++) step(m, [noInput(), noInput()])
  assert.equal(m.over, true)
})

test('the bell throws back everyone near, and winged boots make jumps higher and running faster', () => {
  const m = makeMatch({ stage: 'flat', seed: 2, items: false, players: [{ id: 'tamsin', team: 0 }, { id: 'gruff', team: 1 }, { id: 'nim', team: 1 }] })
  const [a, near, far] = m.fighters
  for (let i = 0; i < 100; i++) step(m, m.fighters.map(noInput))
  Object.assign(a, { x: 0, carry: 'bell' }); near.x = 3; far.x = 8
  const press = noInput(); press.attackP = press.attack = true
  step(m, [press, noInput(), noInput()])
  assert.ok(m.events.some(e => e.type === 'toll')); assert.equal(a.carry, null)
  assert.equal(near.state, 'hit'); assert.ok(near.damage > 5); assert.equal(far.damage, 0)
  const leap = boots => {
    const m = makeMatch({ stage: 'flat', seed: 2, items: false, players: [{ id: 'gruff' }, { id: 'nim' }] }), f = m.fighters[0]
    for (let i = 0; i < 100; i++) step(m, m.fighters.map(noInput))
    if (boots) { f.buff = 'boots'; f.buffT = 600 }
    let top = 0, x0 = f.x
    for (let i = 0; i < 70; i++) { const inp = noInput(); inp.x = 1; inp.jump = true; inp.jumpP = i === 0; step(m, [inp, noInput()]); top = Math.max(top, f.y) }
    return [top, f.x - x0]
  }
  const [h0, d0] = leap(false), [h1, d1] = leap(true)
  assert.ok(h1 > h0 * 1.15 && d1 > d0 * 1.1, `${h0} ${h1} ${d0} ${d1}`)
})
