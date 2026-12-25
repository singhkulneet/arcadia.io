// Ink Riot's fights run without a screen, so physics, reach, balance and the new moves are checked headless.
import test from 'node:test'
import assert from 'node:assert/strict'
import { World, makeRng, PARRY, BOSS_TELL } from '../src/games/ink-riot/sim.js'
import { makeBrain, think, SKILL } from '../src/games/ink-riot/ai.js'
import { ARENAS, ARENA_IDS, TOUR, RULES, WEAPONS, PERKS, SMUDGELING } from '../src/games/ink-riot/data.js'

const DT = 1 / 60
const run = (w, seconds, stop) => {
  for (let n = 0; n < seconds * 60; n++) {
    for (const f of w.fighters) if (f.ai) think(w, f, DT)
    w.step(DT); w.events.length = 0
    if (stop && stop()) return n / 60
  }
  return seconds
}
const spawn = (w, i) => { const s = ARENAS[w.arenaId].spawns[i % 4]; return { x: s[0], y: s[1] } }

/** One tour page on a difficulty, with something playing the person. */
function page(index, level, seed, person) {
  const p = TOUR[index], rules = RULES[level]
  const w = new World(p.arena, { seed, drops: index ? 7 : 9, perks: index ? 10 : 14, assist: [1, 0.4, 0][level] })
  const me = w.addFighter({ ...spawn(w, 0), team: 0, color: '#fff', human: true }); me.power = rules.humanPower; me.armor = rules.humanArmor
  p.foes.forEach((s, k) => {
    const at = spawn(w, k + 1)
    const f = w.addFighter({ x: at.x + (k > 2 ? 60 : 0), y: at.y - (k > 2 ? 220 : 0), team: 1, color: '#f00', weapon: s.weapon, hp: Math.round(s.hp * rules.foeHp), size: s.size, boss: s.boss, move: s.move })
    f.power = rules.foePower; f.speedScale = rules.foeSpeed; f.rest = rules.foeRest; f.ai = makeBrain(SKILL[level], w.rng)
    if (s.boss && WEAPONS[s.weapon].ammo) f.ammo = 99
  })
  const drive = person(w, me)
  let n = 0
  while (n < 120 * 60 && !me.dead && w.fighters.some(f => !f.human && !f.dead)) {
    drive(n)
    for (const f of w.fighters) if (f.ai && f !== me) think(w, f, DT)
    w.step(DT)
    // The game adds the Smudge King's helpers when the fight asks for them; so does this.
    for (const e of w.events) if (e.type === 'summon') for (let k = 0; k < e.n; k++) {
      const f = w.addFighter({ x: Math.max(80, Math.min(1520, e.x + (k ? 150 : -150))), y: -40 - k * 60, team: e.team, color: '#f0f', hp: Math.round(SMUDGELING.hp * rules.foeHp), size: SMUDGELING.size, invuln: 0.6 })
      f.power = rules.foePower; f.speedScale = rules.foeSpeed; f.rest = rules.foeRest; f.ai = makeBrain(SKILL[level], w.rng)
    }
    w.events.length = 0; n++
    for (const f of w.fighters) assert.ok(Number.isFinite(f.x + f.y + f.pts[0].x + f.pts[10].y), 'a body stays on the page or falls off it')
  }
  return { won: !me.dead && !w.fighters.some(f => !f.human && !f.dead), seconds: n / 60 }
}

const computer = skill => (w, me) => { me.ai = makeBrain(SKILL[skill], w.rng); return () => think(w, me, DT) }
// Walks roughly toward someone, mashes Hit, sometimes jumps or throws, and never looks where it is going.
const clumsy = (w, me) => {
  const rng = makeRng(me.id * 7919 + w.opts.seed)
  let x = 0
  return n => {
    if (n % 20 === 0) { const t = w.fighters.find(f => !f.human && !f.dead); x = t && rng() < 0.7 ? Math.sign(t.x - me.x) : Math.floor(rng() * 3) - 1 }
    me.input.x = x
    me.input.attack = n % 14 < 2
    me.input.jump = n % 90 < 8 && rng() < 0.8
    me.input.throw = n % 200 === 5
    me.input.burst = n % 30 === 0
  }
}
const rate = (index, level, person, n) => { let won = 0; for (let s = 1; s <= n; s++) won += page(index, level, s * 131 + index, person).won; return won / n }

test('easy start: clumsy, near-random input usually clears the first page on Fun', () => {
  const r = rate(0, 0, clumsy, 60)
  assert.ok(r > 0.6, `won ${Math.round(r * 100)}%`)
})

test('balance: every page is winnable on Fun, and Brutal is much harder', () => {
  let easy = 0, hard = 0
  for (let i = 0; i < TOUR.length; i++) {
    const fun = rate(i, 0, computer(1), 12)
    if (process.env.RATES) console.log(`    page ${i + 1} ${TOUR[i].name}: Fun ${fun.toFixed(2)}, Hard ${rate(i, 1, computer(1), 12).toFixed(2)}, Brutal ${rate(i, 2, computer(1), 12).toFixed(2)}, clumsy on Fun ${rate(i, 0, clumsy, 12).toFixed(2)}`)
    assert.ok(fun >= 0.6, `page ${i + 1} on Fun: ${Math.round(fun * 100)}%`)
    easy += fun; hard += rate(i, 2, computer(1), 12)
  }
  assert.ok(hard < easy * 0.5, `Fun ${easy.toFixed(1)}, Brutal ${hard.toFixed(1)} pages of ${TOUR.length}`)
})

test('reach: every arena plays out, with every platform reachable from below', () => {
  for (const id of ARENA_IDS) {
    const plats = ARENAS[id].platforms.filter(p => !p.bounce)
    // A double jump climbs about 260: each ledge needs another within that reach below it or beside it.
    for (const p of plats) assert.ok(p.y >= 620 || plats.some(q => q !== p && q.y - p.y <= 260 && q.y >= p.y - 40 && q.x - (p.x + p.w) < 300 && p.x - (q.x + q.w) < 300), `${id}: ledge at ${p.x},${p.y}`)
    for (let seed = 1; seed <= 6; seed++) {
      const w = new World(id, { seed, drops: 4, perks: 6, perksForAll: true })
      for (let k = 0; k < 4; k++) { const f = w.addFighter({ ...spawn(w, k), team: k, color: '#fff' }); f.ai = makeBrain(SKILL[1], w.rng) }
      const t = run(w, 150, () => w.fighters.filter(f => !f.dead).length <= 1)
      assert.ok(t < 150, `${id} seed ${seed} got stuck`)
    }
  }
})

test('physics: a dash at full speed stops at a wall', () => {
  const w = new World('desk', { seed: 1 })
  const f = w.addFighter({ x: 1000, y: 700, team: 0, color: '#fff', human: true })
  const wall = w.plats.find(p => p.x === 920)
  f.x = wall.x - 60; f.y = wall.y + 150; f.grounded = false
  f.dashT = 0.16; f.dashDir = 1
  for (let n = 0; n < 12; n++) { w.step(DT); assert.ok(f.x <= wall.x - 12, `inside the desk at ${f.x}`) }
})

const stand = () => {
  const w = new World('desk', { seed: 3 })
  const me = w.addFighter({ x: 600, y: 700, team: 0, color: '#fff', human: true, invuln: 0 })
  const foe = w.addFighter({ x: 660, y: 700, team: 1, color: '#f00', invuln: 0 })
  return { w, me, foe }
}
const hold = (w, me, input, frames) => { for (let n = 0; n < frames; n++) { Object.assign(me.input, { x: 0, y: 0, jump: false, attack: false, throw: false, burst: false }, input); w.step(DT) } }

test('two quick flicks dash, one slow push does not', () => {
  const { w, me } = stand()
  hold(w, me, {}, 30)
  hold(w, me, { x: -1 }, 40)
  assert.equal(w.events.filter(e => e.type === 'dash').length, 0)
  hold(w, me, {}, 40); hold(w, me, { x: -1 }, 4); hold(w, me, {}, 4); hold(w, me, { x: -1 }, 2)
  assert.equal(w.events.filter(e => e.type === 'dash').length, 1)
  assert.ok(me.vx < -600)
})

test('Ink Burst needs a full bar, then throws back whoever is close', () => {
  const { w, me, foe } = stand()
  hold(w, me, {}, 30)
  hold(w, me, { burst: true }, 2)
  assert.equal(foe.hp, foe.maxHp, 'nothing happens on an empty bar')
  me.meter = 100; hold(w, me, {}, 1); hold(w, me, { burst: true }, 1)
  assert.ok(foe.hp < foe.maxHp && foe.down > 0 && foe.vx > 300)
  assert.equal(me.meter, 0)
})

test('every bottle does its job, and a shield takes the blow first', () => {
  const { w, me, foe } = stand()
  me.hp = 40
  for (const kind of Object.keys(PERKS)) w.takePerk(me, { kind, x: me.x, y: me.y })
  assert.ok(me.hp > 40 && me.haste > 0 && me.shield > 0 && me.meter > 0)
  const before = me.hp
  w.damage(me, 20, 100, -50, foe, me.x, me.y - 40)
  assert.equal(me.hp, before)
})

test('guard: holding down takes most of a blow, a late guard parries, and a guard wears out', () => {
  let { w, me, foe } = stand()
  hold(w, me, { y: 1 }, 30)
  assert.ok(me.guard > PARRY)
  w.damage(me, 10, 300, -100, foe, me.x, me.y - 40)
  assert.ok(me.hp > 97 && me.hp < 100 && me.down <= 0, `a guarded blow chips: ${me.hp}`)
  for (let n = 0; n < 6; n++) { me.invuln = 0; w.damage(me, 10, 300, -100, foe, me.x, me.y - 40) }
  assert.ok(me.down > 0, 'enough blows break the guard')
  ;({ w, me, foe } = stand())
  hold(w, me, {}, 30); hold(w, me, { y: 1 }, 3)
  foe.attack = { name: 'fists', t: 0.1, wind: 0.07, active: 0.09, rec: 0.13, angle: 0, hit: new Set() }
  w.damage(me, 10, -300, -100, foe, me.x, me.y - 40)
  assert.equal(me.hp, 100); assert.equal(foe.attack, null); assert.ok(foe.cool > 0.5 && me.meter > 0, 'a parry opens the attacker up')
  assert.equal(w.events.filter(e => e.type === 'parry').length, 1)
  // Blasts and the special go straight through.
  hold(w, me, {}, 30); hold(w, me, { y: 1 }, 30)
  w.explode(me.x + 30, me.y - 40, WEAPONS.eraser, foe, 1)
  assert.ok(me.hp < 80)
})

test('dive: down and Hit in the air comes straight down and bounces whoever stands near', () => {
  const { w, me, foe } = stand()
  me.x = 560; hold(w, me, {}, 20)
  hold(w, me, { jump: true }, 12); hold(w, me, {}, 6)
  assert.ok(!me.grounded)
  hold(w, me, { y: 1, attack: true }, 2)
  assert.equal(me.attack.name, 'dive')
  hold(w, me, { y: 1 }, 40)
  assert.ok(me.grounded && !me.attack, 'landed and recovered')
  assert.equal(w.events.filter(e => e.type === 'slam').length, 1)
  assert.ok(foe.hp < foe.maxHp, 'the shockwave reached the fighter 100 away')
})

test('ragdolls: a body thrown into a wall is hurt once, and one thrown into a crowd knocks it over', () => {
  // Blueprint has a tall block on each side: throw someone at it.
  const w = new World('blueprint', { seed: 5 })
  const me = w.addFighter({ x: 700, y: 640, team: 0, color: '#fff', human: true, invuln: 0 })
  const foe = w.addFighter({ x: 1000, y: 760, team: 1, color: '#f00', invuln: 0, hp: 300 })
  w.plats.forEach(p => { p.move = null })
  foe.grounded = false
  w.damage(foe, 30, 1500, -60, me, foe.x, foe.y - 40)
  const hp = foe.hp
  for (let n = 0; n < 40; n++) w.step(DT)
  const crunch = w.events.filter(e => e.type === 'crunch')
  assert.equal(crunch.length, 1, 'one crash')
  assert.ok(foe.hp < hp && foe.hp > hp - 16)

  const { w: w2, me: a, foe: b } = stand()
  const c = w2.addFighter({ x: 750, y: 700, team: 1, color: '#f00', invuln: 0 }), mate = w2.addFighter({ x: 715, y: 700, team: 0, color: '#fff', human: true, invuln: 0 })
  w2.damage(b, 26, 950, -200, a, b.x, b.y - 40)
  for (let n = 0; n < 30; n++) w2.step(DT)
  assert.ok(c.hp < c.maxHp && c.down > 0, 'the other foe was bowled over')
  assert.equal(mate.hp, mate.maxHp, 'a friend of the thrower is left alone')
})

test('new moves stay rare enough: crashes and strikes are highlights, not the whole fight', () => {
  let hits = 0, crunch = 0, bowl = 0
  for (let seed = 1; seed <= 8; seed++) {
    const w = new World(ARENA_IDS[seed % ARENA_IDS.length], { seed, drops: 4 })
    for (let k = 0; k < 4; k++) { const f = w.addFighter({ ...spawn(w, k), team: k % 2, color: '#fff', hp: 300 }); f.ai = makeBrain(SKILL[1], w.rng) }
    for (let n = 0; n < 60 * 40; n++) {
      for (const f of w.fighters) think(w, f, DT)
      w.step(DT)
      for (const e of w.events) { if (e.type === 'hit') hits++; if (e.type === 'crunch') crunch++; if (e.type === 'bowl') bowl++ }
      w.events.length = 0
    }
  }
  console.log(`    hits ${hits}, crashes ${crunch}, strikes ${bowl}`)
  assert.ok(crunch > 0 && crunch < hits * 0.2, `crashes ${crunch} of ${hits} hits`)
  assert.ok(bowl < hits * 0.2, `strikes ${bowl} of ${hits} hits`)
})

test('bosses: every signature move is announced first, lands on the page, and can be answered', () => {
  const boss = (move, weapon, arena = 'desk') => {
    const w = new World(arena, { seed: 11 })
    const me = w.addFighter({ x: 420, y: 700, team: 0, color: '#fff', human: true, invuln: 0, hp: 500 })
    const b = w.addFighter({ x: 620, y: 700, team: 1, color: '#f00', invuln: 0, hp: 400, size: 1.7, boss: 'Test', move, weapon })
    b.sp.next = 0.1
    return { w, me, b }
  }
  for (const [move, weapon] of [['barrage', 'stapler'], ['charge', 'pencil'], ['quake', 'hammer'], ['vanish', 'ruler'], ['storm', 'umbrella']]) {
    const { w, me, b } = boss(move, weapon)
    let told = -1, hurt = -1, n = 0
    for (; n < 60 * 5; n++) {
      w.step(DT)
      if (w.events.some(e => e.type === 'tell')) told = n
      if (hurt < 0 && me.hp < 500) hurt = n
      w.events.length = 0
      assert.ok(!b.dead && b.y <= 701 && Number.isFinite(b.x), `${move}: the boss stays on the desk (${b.x}, ${b.y})`)
      if (told >= 0 && !b.sp.name && n > told + 5) break
    }
    assert.ok(told >= 0, `${move} was announced`)
    assert.ok(!b.sp.name, `${move} finished`)
    if (move !== 'vanish') assert.ok(hurt > told + BOSS_TELL[move] * 60 - 2, `${move} hurt someone standing still, but only after the warning (told ${told}, hurt ${hurt})`)
  }
  // A charge stops at the edge of the desk rather than running off it.
  let { w, me, b } = boss('charge', 'pencil')
  me.x = 1000; me.y = 700; b.x = 560
  for (let n = 0; n < 150; n++) w.step(DT)
  assert.ok(b.x < 690 && !b.dead && b.grounded, `stopped at ${b.x}`)
  // A parry stops it dead.
  ;({ w, me, b } = boss('charge', 'pencil'))
  for (let n = 0; n < 200 && me.hp === 500 && !w.events.some(e => e.type === 'parry'); n++) { me.input.y = b.sp.name && b.sp.t > BOSS_TELL.charge - 0.05 ? 1 : 0; w.step(DT) }
  assert.equal(me.hp, 500); assert.ok(w.events.some(e => e.type === 'parry') && b.cool > 0.8 && !b.sp.name)
  // The Smudge King calls for help once, at half health.
  ;({ w, me, b } = boss('vanish', 'ruler'))
  b.hp = 150
  for (let n = 0; n < 30; n++) w.step(DT)
  assert.equal(w.events.filter(e => e.type === 'summon').length, 1)
})
