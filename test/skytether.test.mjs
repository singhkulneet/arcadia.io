// Skytether: the story data holds together and the swinging works from the first second.
import test from 'node:test'
import assert from 'node:assert/strict'
import { buildCity, HALF } from '../src/games/skytether/city.js'
import { createHero, stepHero, lineDash, TOP } from '../src/games/skytether/move.js'
import { rng } from '../src/games/skytether/util.js'
import { CHAPTERS, SPEAKERS, COATS, EPILOGUE, HINTS, RADIO, PEOPLE, PARCELS, districtOf } from '../src/games/skytether/story.js'

test('every chapter has a sky, an opening scene and known speakers', () => {
  for (const c of CHAPTERS) {
    assert.ok(['evening', 'night', 'rain'].includes(c.sky), c.id)
    assert.ok(c.intro.length, c.id)
    for (const s of c.steps) {
      if (s.type === 'boss') assert.ok(s.scene?.length, c.id)
      if (s.hint) assert.ok(HINTS[s.hint], s.hint)
    }
    for (const [who, text] of [...c.intro, ...c.outro, ...c.steps.flatMap(s => [...(s.scene || []), ...(s.say || [])])]) assert.ok(SPEAKERS[who] && text, c.id)
    assert.ok(c.outro.length && c.log && c.blurb && c.pay > 0, c.id)
  }
  for (const [who] of EPILOGUE) assert.ok(SPEAKERS[who])
  assert.ok(COATS[0].need({ completed: [], sparks: [] }))
  assert.equal(new Set(CHAPTERS.map(c => c.id)).size, CHAPTERS.length)
  for (const [after, lines] of RADIO) { assert.ok(after <= CHAPTERS.length); for (const [who, text] of lines) assert.ok(SPEAKERS[who] && text) }
  for (const [name, after, text] of PEOPLE) assert.ok(name && text && after <= CHAPTERS.length)
  for (const p of PARCELS) assert.equal(p.length, 2)
  for (const x of [-400, -342, 0, 341, 400]) for (const z of [-400, 0, 400]) assert.equal(typeof districtOf(x, z), 'string')
})

test('holding Swing off the first roof carries the hero along without input skill', () => {
  const city = buildCity()
  const r = city.roofNear(-152, 114, 18)
  const h = createHero(r.x, r.y, r.z)
  const l = Math.hypot(r.x, r.z), dx = -r.x / l, dz = -r.z / l
  const c = { dx, dz, fx: dx, fz: dz, moving: true, mag: 1, assist: 1, mods: { speed: 1, gust: 0, twin: false }, swing: true, swingHeld: true }
  let far = 0, low = h.y
  for (let i = 0; i < 360; i++) {
    stepHero(h, c, city, 1 / 60); h.events.length = 0
    c.swing = false
    far = Math.max(far, Math.hypot(h.x - r.x, h.z - r.z)); low = Math.min(low, h.y)
    assert.ok(Number.isFinite(h.x + h.y + h.z) && Math.abs(h.x) < HALF + 80 && Math.abs(h.z) < HALF + 80)
  }
  assert.ok(far > 40, `only moved ${far.toFixed(0)} m`)
  assert.ok(low >= 0)
})

// ---- physics: a clumsy player with near-random input, at every level of help
const insideWall = (city, h) => city.solids.find(s => s.tag === 'wall' && h.x > s.x0 + 0.2 && h.x < s.x1 - 0.2 && h.z > s.z0 + 0.2 && h.z < s.z1 - 0.2 && h.y + 0.9 > s.y0 + 0.3 && h.y + 0.9 < s.y1 - 0.3)

test('random input never passes through a wall, runs away with speed or gains speed on a wall', () => {
  const city = buildCity()
  for (let seed = 1; seed <= 18; seed++) {
    const r = rng(seed), roof = city.roofs[Math.floor(r() * city.roofs.length)]
    const h = createHero(roof.x, roof.y, roof.z)
    const c = { dx: 1, dz: 0, fx: 1, fz: 0, moving: true, mag: 1, assist: [1, 0.4, 0][seed % 3], mods: { speed: seed % 4 === 0 ? 1.14 : 1, gust: seed % 2 ? 2 : 0 } }
    let wallIn = 0, held = false
    for (let i = 0; i < 60 * 60; i++) {
      if (i % 20 === 0) { const a = r() * 6.283; c.dx = c.fx = Math.sin(a); c.dz = c.fz = Math.cos(a); c.moving = r() < 0.9; c.swingHeld = r() < 0.7; c.dodgeHeld = r() < 0.2 }
      c.swing = c.swingHeld && !held; held = c.swingHeld
      c.jump = r() < 0.03; c.jumpHeld = r() < 0.3; c.jumpUp = r() < 0.05; c.dodge = r() < 0.02
      if (r() < 0.01) lineDash(h, c.dx * 0.9, 0.3, c.dz * 0.9)
      const before = h.mode
      stepHero(h, c, city, 1 / 60); h.events.length = 0
      assert.ok(Number.isFinite(h.x + h.y + h.z), `seed ${seed}: position is not a number`)
      assert.ok(!insideWall(city, h), `seed ${seed}: inside a building at step ${i} (${before} to ${h.mode})`)
      if (h.mode !== 'zip') assert.ok(Math.hypot(h.vx, h.vz) < TOP * c.mods.speed * 1.25, `seed ${seed}: ${Math.hypot(h.vx, h.vz).toFixed(0)} m/s`)
      if (before !== 'wall' && h.mode === 'wall') wallIn = Math.abs(h.wallRun)
      if (h.mode === 'wall') assert.ok(Math.abs(h.wallRun) <= Math.max(wallIn, 13 * c.mods.speed) + 0.01, `seed ${seed}: a wall run sped up`)
    }
  }
})

test('speed brought to a wall carries along it, and the run leaves the corner still moving', () => {
  const city = buildCity()
  const s = city.solids.filter(s => s.tag === 'wall' && s.y0 === 0 && s.y1 > 60 && s.z1 - s.z0 > 30)[0]
  // fly at the +x face at a shallow angle, 30 m up
  const h = createHero(s.x1 + 3, 30, s.z0 + 4); h.mode = 'air'; h.vx = -9; h.vz = 26; h.vy = 2
  const c = { dx: 0, dz: 1, fx: 0, fz: 1, moving: true, mag: 1, assist: 0, mods: { speed: 1, gust: 0 } }
  let ran = 0, left = null
  for (let i = 0; i < 240 && !left; i++) {
    const before = h.mode
    stepHero(h, c, city, 1 / 60); h.events.length = 0
    if (h.mode === 'wall') { ran++; assert.ok(Math.abs(h.vz) > 12, `slowed to ${h.vz.toFixed(1)} on the wall`); assert.ok(h.y > 20, 'fell down the wall') }
    else if (before === 'wall') left = { vz: h.vz, z: h.z }
  }
  assert.ok(ran > 20, `only ${ran} steps on the wall`)
  assert.ok(left && left.vz > 12 && left.z > s.z1, 'did not run off the far corner')
})

test('a line dash is a burst, not a way to fly', () => {
  const city = buildCity()
  const h = createHero(-HALF, 0, -HALF + 2); h.y = 150; h.mode = 'air'
  const c = { dx: 0, dz: 1, fx: 0, fz: 1, moving: false, mag: 0, assist: 0, mods: { speed: 1, gust: 0 } }
  let dashes = 0
  for (let i = 0; i < 60 * 12 && h.mode === 'air'; i++) { if (lineDash(h, 0, 0, 1)) dashes++; stepHero(h, c, city, 1 / 60); h.events.length = 0 }
  assert.equal(dashes, 1)
  assert.notEqual(h.mode, 'air', 'still in the air after 12 seconds of dashing')
})
