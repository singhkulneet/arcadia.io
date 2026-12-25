// Lantern Quarrel's rules and computer archers, run without a browser.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Sim, noCommand, boxHits, mod, PW, PH } from '../src/games/lantern-quarrel/sim.js'
import { Bot, buildNav } from '../src/games/lantern-quarrel/ai.js'
import { ARENAS, COLS, ROWS } from '../src/games/lantern-quarrel/data.js'
import { STAGES, SCENES, SPEAKERS, starsFor, unlocked, nextStage } from '../src/games/lantern-quarrel/story.js'

const seats = n => Array.from({ length: n }, (_, i) => ({ archer: i, team: i }))
const seeded = (s = 1) => () => (s = (s * 16807) % 2147483647) / 2147483647
function run(sim, commands, frames) { for (let i = 0; i < frames; i++) sim.step(typeof commands === 'function' ? commands(i) : commands) }

test('every arena is the right size with room to spawn', () => {
  for (const a of ARENAS) {
    assert.equal(a.map.length, ROWS, a.id)
    for (const row of a.map) assert.equal(row.length, COLS, a.id)
    assert.ok(new Sim({ arena: a, seats: seats(4) }).spawns.length >= 4, a.id)
  }
})

test('shooting uses an arrow, dashing into one catches it, and a ward takes one hit', () => {
  const sim = new Sim({ arena: ARENAS[0], seats: seats(2), charms: false, random: seeded() })
  run(sim, [], 90)
  const [a, b] = sim.players
  run(sim, [{ ...noCommand(), loose: true }], 20)
  run(sim, [{ ...noCommand(), looseReleased: true }], 1)
  assert.equal(a.arrows.length, 2)
  const arrow = sim.arrows[0]
  Object.assign(arrow, { x: b.x - 30, y: b.y, vx: 900, vy: 0, age: 1, state: 'fly' })
  sim.step([noCommand(), { ...noCommand(), x: -1, dashPressed: true }])
  run(sim, [], 4)
  assert.ok(b.alive)
  assert.equal(b.arrows.length, 4)
  b.safe = 0; b.ward = true
  sim.hurt(b, a.seat, 'arrow')
  assert.ok(b.alive && !b.ward)
  b.safe = 0
  sim.hurt(b, a.seat, 'arrow')
  assert.ok(!b.alive)
  run(sim, [], 120)
  assert.equal(sim.ended, true)
  assert.deepEqual(sim.scores, [1, 0])
})

test('computer archers finish rounds and get through the first waves in every arena', () => {
  for (const arena of ARENAS) {
    const sim = new Sim({ arena, level: 1, seats: seats(4).map(s => ({ ...s, bot: true })), random: seeded(5) })
    const nav = buildNav(sim.solid), bots = sim.players.map(p => new Bot(p.seat, 1, seeded(p.seat + 9)))
    let rounds = 0
    for (let i = 0; i < 60 * 240 && rounds < 3; i++) {
      sim.step(bots.map(b => b.think(sim, nav, 1 / 60)))
      sim.events.length = 0
      if (sim.ended) { rounds++; sim.newRound() }
    }
    assert.equal(rounds, 3, arena.id)
    const watch = new Sim({ arena, mode: 'vigil', seats: [{ archer: 0, team: 0, bot: true }, { archer: 1, team: 0, bot: true }], random: seeded(3) })
    const helpers = watch.players.map(p => new Bot(p.seat, 2, seeded(p.seat + 2)))
    for (let i = 0; i < 60 * 240 && !watch.ended && watch.wave < 3; i++) { watch.step(helpers.map(b => b.think(watch, nav, 1 / 60))); watch.events.length = 0 }
    assert.ok(watch.wave >= 2, `${arena.id} reached wave ${watch.wave}`)
  }
})

test('a quick tap of jump clears a four-row ledge', () => {
  const sim = new Sim({ arena: ARENAS[0], seats: seats(1), charms: false, random: seeded() })
  run(sim, [], 90)
  const p = sim.players[0], floor = p.y
  let top = floor
  run(sim, i => [{ ...noCommand(), jumpPressed: i === 0, jump: i === 0 }], 1)
  for (let i = 0; i < 40; i++) { sim.step([noCommand()]); top = Math.min(top, p.y) }
  assert.ok(floor - top > 4 * 40, `rose ${floor - top}`)
})

const trial = (stage, level, seed) => new Sim({ arena: ARENAS.find(a => a.id === stage.arena), mode: 'vigil', level, ward: level === 0, quest: stage, seats: [{ archer: 0, team: 0 }], random: seeded(seed) })

test('the story unlocks in order and scores up to three stars', () => {
  assert.equal(STAGES.length, 15)
  for (const s of STAGES) { assert.ok(ARENAS.some(a => a.id === s.arena), s.id); assert.ok(SCENES[s.id].before.length && SCENES[s.id].after.length, s.id); for (const [who, words] of [...SCENES[s.id].before, ...SCENES[s.id].after]) assert.ok(SPEAKERS[who] && words.length < 190, s.id) }
  assert.ok(unlocked({}, 0) && !unlocked({}, 1) && unlocked({ 'first-light': 1 }, 1))
  assert.equal(nextStage({ 'first-light': 3 }), 1)
  assert.equal(starsFor(STAGES[0], { falls: 0, time: 10 }), 3)
  assert.equal(starsFor(STAGES[0], { falls: 2, time: 999 }), 1)
})

test('a gentle first try gets through the story monsters, and both bosses can be beaten', () => {
  for (const stage of STAGES.filter(s => s.type !== 'duel')) {
    let won = false
    for (let k = 0; k < 6 && !won; k++) {
      const sim = trial(stage, 0, k * 77 + 3), bot = new Bot(0, 1, seeded(k + 5)), nav = buildNav(sim.solid)
      for (let i = 0; i < 60 * 400 && !sim.ended; i++) {
        sim.step([bot.think(sim, nav, 1 / 60)])
        won ||= sim.events.some(e => e.type === 'victory')
        sim.events.length = 0
      }
    }
    assert.ok(won, stage.id)
  }
})

// ---- movement, arrows and creatures added with the deeper game
const solo = (extra = {}) => { const sim = new Sim({ arena: ARENAS[0], seats: seats(2), charms: false, random: seeded(), ...extra }); run(sim, [], 90); return sim }
const fly = (sim, from, over) => { const a = { id: sim.nextId++, x: 0, y: 0, vx: 900, vy: 0, angle: 0, kind: 'plain', owner: from.seat, team: from.team, age: 1, state: 'fly', bounces: 0, phase: 0, pierce: 0, ...over }; sim.arrows.push(a); return a }

test('a crouch lets a level shot pass overhead, and standing does not', () => {
  for (const duck of [true, false]) {
    const sim = solo(), [a, b] = sim.players
    b.safe = 0
    const cmd = [noCommand(), { ...noCommand(), y: duck ? 1 : 0 }]
    run(sim, cmd, 3)
    assert.equal(b.duck, duck)
    fly(sim, a, { x: b.x - 60, y: b.y - 8 })
    run(sim, cmd, 12)
    assert.equal(b.alive, duck)
  }
})

test('a jump out of a dash leaps farther than a plain jump, and holding down falls faster', () => {
  const far = leap => {
    const sim = new Sim({ arena: { ...ARENAS[0], map: ARENAS[0].map.map((_, r) => (r === 17 ? '#'.repeat(32) : r === 16 ? 'S' + '.'.repeat(30) + 'S' : '.'.repeat(32))) }, seats: seats(1), charms: false, random: seeded() })
    run(sim, [], 30)
    const p = sim.players[0], x0 = p.x
    if (leap) { sim.step([{ ...noCommand(), x: 1, dashPressed: true }]); run(sim, [{ ...noCommand(), x: 1 }], 3) }
    sim.step([{ ...noCommand(), x: 1, jumpPressed: true, jump: true }])
    let n = 0
    do { sim.step([{ ...noCommand(), x: 1 }]); n++ } while (!p.ground && n < 200)
    return p.x - x0
  }
  assert.ok(far(true) > far(false) * 1.25, `${far(true)} against ${far(false)}`)
  const fall = down => {
    const sim = solo(), p = sim.players[0]
    sim.step([{ ...noCommand(), jumpPressed: true, jump: true }])
    let n = 0
    do { sim.step([{ ...noCommand(), y: down && p.vy > 0 ? 1 : 0 }]); n++ } while (!p.ground && n < 300)
    return n
  }
  assert.ok(fall(true) < fall(false) - 4, `${fall(true)} against ${fall(false)}`)
})

test('nothing passes through stone at top speed', () => {
  for (const arena of ARENAS) {
    const sim = new Sim({ arena, seats: seats(4), charms: false, random: seeded(4) })
    const rand = seeded(11)
    for (let i = 0; i < 60 * 40; i++) {
      // everyone mashes: dashes, dives, leaps and wall jumps
      sim.step(sim.players.map(() => ({ ...noCommand(), x: Math.round(rand() * 2 - 1), y: Math.round(rand() * 2 - 1), jumpPressed: rand() < 0.1, dashPressed: rand() < 0.08 })))
      for (const p of sim.players) { p.safe = 5; assert.ok(!boxHits(sim.solid, p.x, p.y, PW / 2 - 1, PH / 2 - 1), `${arena.id}: archer inside stone at ${p.x},${p.y}`); assert.ok(Math.abs(p.vx) <= 770 && Math.abs(p.vy) <= 1090, 'speed') }
      sim.events.length = 0
    }
  }
})

test('comet arrows fly straight through two moths, and thorn arrows grow a patch that spares their owner', () => {
  const sim = solo({ mode: 'vigil', seats: seats(1).map(s => ({ ...s, team: 0 })) }), p = sim.players[0]
  sim.waveIn = 999
  const y = 100
  for (const dx of [80, 160]) sim.foes.push({ id: sim.nextId++, type: 'moth', x: 300 + dx, y, vx: 0, vy: 0, r: 15, hp: 1, age: 0, wait: 9, face: 1, tell: 0 })
  const a = fly(sim, p, { x: 300, y, kind: 'comet', pierce: 2, vx: 1200, age: 0.31 })
  run(sim, [], 12)
  assert.equal(sim.foes.length, 0)
  assert.equal(a.vy, 0)
  const duel = solo(), [me, rival] = duel.players
  rival.safe = 0; me.safe = 0
  duel.brambles.push({ id: 99, x: rival.x, y: rival.y, age: 0, owner: me.seat, team: me.team }, { id: 98, x: me.x, y: me.y, age: 0, owner: me.seat, team: me.team })
  run(duel, [], 40)
  assert.ok(me.alive && !rival.alive)
})

test('two arrows from different sides knock each other down', () => {
  const sim = solo(), [a, b] = sim.players
  const one = fly(sim, a, { x: 400, y: 60 }), two = fly(sim, b, { x: 560, y: 60, vx: -900 })
  run(sim, [], 10)
  assert.ok(one.state !== 'fly' && two.state !== 'fly')
  assert.ok(sim.players.every(p => p.alive))
})

test('a hooded walker turns a shot from the front and falls to one from behind or a stomp', () => {
  const make = () => { const sim = solo({ mode: 'vigil', seats: seats(1).map(s => ({ ...s, team: 0 })) }); sim.waveIn = 999; const f = sim.spawnFoe('shell'); Object.assign(f, { x: 500, y: 100, age: 2, face: -1, wait: 9 }); return [sim, f] }
  let [sim, f] = make()
  fly(sim, sim.players[0], { x: f.x - 50, y: f.y })
  run(sim, [], 6)
  assert.ok(!f.gone && sim.events.some(e => e.type === 'clang'))
  ;[sim, f] = make()
  fly(sim, sim.players[0], { x: f.x + 50, y: f.y, vx: -900 })
  run(sim, [], 6)
  assert.ok(f.gone)
  ;[sim, f] = make()
  Object.assign(sim.players[0], { x: f.x, y: f.y - 36, vy: 400, safe: 0 })
  run(sim, [], 4)
  assert.ok(f.gone && sim.players[0].alive)
})

test('a spitter warns, spits a spark, and the spark dies on stone', () => {
  const sim = solo({ mode: 'vigil', seats: seats(1).map(s => ({ ...s, team: 0 })) }), p = sim.players[0]
  sim.waveIn = 999; p.safe = 99
  const f = sim.spawnFoe('spitter'); Object.assign(f, { x: mod(p.x + 260, 1280), y: p.y - 40, age: 2, wait: 0 })
  let told = false, spat = false
  for (let i = 0; i < 120 && !spat; i++) { sim.step([]); told ||= sim.events.some(e => e.type === 'tell'); spat = sim.events.some(e => e.type === 'spit'); assert.ok(!spat || told); sim.events.length = 0 }
  assert.ok(spat)
  const bolt = sim.foes.find(f => f.type === 'bolt')
  Object.assign(bolt, { x: 100, y: 60, vx: 0, vy: 300, free: true })
  run(sim, [], 60 * 5)
  assert.ok(!sim.foes.includes(bolt))
})

test('every ledge in every arena can be reached from every other', () => {
  for (const arena of ARENAS) {
    const sim = new Sim({ arena, seats: seats(1) }), nav = buildNav(sim.solid), all = [...nav.keys()]
    const reach = from => { const seen = new Set([from]), q = [from]; while (q.length) for (const [n] of nav.get(q.pop()) || []) if (!seen.has(n)) { seen.add(n); q.push(n) } return seen }
    const first = reach(all[0])
    assert.equal(first.size, all.length, `${arena.id}: ${all.length - first.size} standing places cut off`)
    for (const k of all) assert.ok(reach(k).has(all[0]), `${arena.id}: no way back from ${k % COLS},${Math.floor(k / COLS)}`)
  }
})

test('no archer seat wins much more than its share', () => {
  const wins = [0, 0, 0, 0]; let rounds = 0
  for (const [n, arena] of ARENAS.entries()) {
    const sim = new Sim({ arena, level: 1, seats: seats(4).map(s => ({ ...s, bot: true })), random: seeded(n + 21) })
    const nav = buildNav(sim.solid), bots = sim.players.map(p => new Bot(p.seat, 1, seeded(p.seat * 7 + n + 3)))
    for (let i = 0, got = 0; i < 60 * 900 && got < 30; i++) {
      sim.step(bots.map(b => b.think(sim, nav, 1 / 60))); sim.events.length = 0
      if (sim.ended) { got++; rounds++; if (sim.winner != null) wins[sim.winner]++; sim.newRound() }
    }
  }
  assert.ok(rounds >= 60, `only ${rounds} rounds`)
  for (const w of wins) assert.ok(w / rounds < 0.6, `wins ${wins} of ${rounds}`)
})

test('the unlit moon leaves a gap in every ring, cannot be touched while dark, and its shades are archers like any other', () => {
  const stage = STAGES.find(s => s.id === 'umbra')
  for (const level of [0, 1, 2]) {
    const sim = trial(stage, level, 9), p = sim.players[0]
    let rings = 0, dark = 0
    for (let i = 0; i < 60 * 60; i++) {
      p.safe = 9; p.arrows = []
      sim.step([noCommand()])
      const boss = sim.boss
      if (sim.events.some(e => e.type === 'ringburst')) {
        rings++
        const angles = sim.foes.filter(f => f.type === 'bolt' && f.life < 0.05).map(f => Math.atan2(f.vy, f.vx)).sort((a, b) => a - b)
        const gaps = angles.map((a, k) => (k ? a - angles[k - 1] : a + Math.PI * 2 - angles[angles.length - 1]))
        assert.ok(Math.max(...gaps) > Math.min(...gaps) * 1.9, `level ${level}: no gap in ${gaps.map(g => g.toFixed(2))}`)
      }
      if (boss && boss.mood === 'eclipse') { dark++; const hp = boss.hp; sim.killFoe(boss, 0); assert.equal(boss.hp, hp) }
      sim.events.length = 0
    }
    assert.ok(rings >= 3 && dark > 30, `level ${level}: ${rings} rings, ${dark} dark frames`)
  }
  const shades = STAGES.find(s => s.id === 'shades')
  assert.ok(shades.shade && shades.type === 'duel')
})
