// Ruckus Isles: every fighter must be able to get onto every platform of every stage.
// Runs the real simulation headless, pressing only what a player can press.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FIGHTERS, STAGES } from '../src/games/ruckus-isles/data.js'
import { makeMatch, step, noInput } from '../src/games/ruckus-isles/sim.js'

function setup(fighter, stage) {
  const m = makeMatch({ mode: 'quick', stage, stocks: 3, items: false, players: [{ id: fighter, team: 0, human: true, cpu: 0 }, { id: 'gruff', team: 1, human: true, cpu: 0 }] })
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
