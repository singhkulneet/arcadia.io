// Ink Riot's fights run without a screen, so physics, reach, balance and the new moves are checked headless.
import test from 'node:test'
import assert from 'node:assert/strict'
import { World, makeRng } from '../src/games/ink-riot/sim.js'
import { makeBrain, think, SKILL } from '../src/games/ink-riot/ai.js'
import { ARENAS, ARENA_IDS, TOUR, RULES, WEAPONS, PERKS } from '../src/games/ink-riot/data.js'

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
    const f = w.addFighter({ x: at.x + (k > 2 ? 60 : 0), y: at.y - (k > 2 ? 220 : 0), team: 1, color: '#f00', weapon: s.weapon, hp: Math.round(s.hp * rules.foeHp), size: s.size, boss: s.boss })
    f.power = rules.foePower; f.speedScale = rules.foeSpeed; f.rest = rules.foeRest; f.ai = makeBrain(SKILL[level], w.rng)
    if (s.boss && WEAPONS[s.weapon].ammo) f.ammo = 99
  })
  const drive = person(w, me)
  let n = 0
  while (n < 120 * 60 && !me.dead && w.fighters.some(f => !f.human && !f.dead)) {
    drive(n)
    for (const f of w.fighters) if (f.ai && f !== me) think(w, f, DT)
    w.step(DT); w.events.length = 0; n++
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
