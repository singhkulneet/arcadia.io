// Skytether: the story data holds together and the swinging works from the first second.
import test from 'node:test'
import assert from 'node:assert/strict'
import { buildCity, HALF } from '../src/games/skytether/city.js'
import { createHero, stepHero } from '../src/games/skytether/move.js'
import { CHAPTERS, SPEAKERS, COATS, EPILOGUE, HINTS } from '../src/games/skytether/story.js'

test('every chapter has a sky, an opening scene and known speakers', () => {
  for (const c of CHAPTERS) {
    assert.ok(['evening', 'night', 'rain'].includes(c.sky), c.id)
    assert.ok(c.intro.length, c.id)
    for (const s of c.steps) {
      if (s.type === 'boss') assert.ok(s.scene?.length, c.id)
      if (s.hint) assert.ok(HINTS[s.hint], s.hint)
    }
    for (const [who, text] of [...c.intro, ...c.steps.flatMap(s => [...(s.scene || []), ...(s.say || [])])]) assert.ok(SPEAKERS[who] && text, c.id)
  }
  for (const [who] of EPILOGUE) assert.ok(SPEAKERS[who])
  assert.ok(COATS[0].need({ completed: [], sparks: [] }))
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
