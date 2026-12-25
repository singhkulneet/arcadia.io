// Reaction duel: wait for the signal, then be first to slap your side. Jump early and the other side scores.
import { createDuel, duelControls, duelSave, describeDuel, glowSprite, COLORS, clamp, rand, font } from '../_duel/kit.js'

const W = 1600, H = 900

// react: the computer's mean reaction time. spread: how much it varies. slip: chance it falls for a fake.
const CPU = [{ react: 0.85, spread: 0.25, slip: 0.14 }, { react: 0.5, spread: 0.12, slip: 0.06 }, { react: 0.3, spread: 0.05, slip: 0.01 }]

const INKS = [['RED', '#ff5d6c'], ['BLUE', '#4da8ff'], ['GREEN', '#57e389'], ['YELLOW', '#ffd84d']]
const SHAPES = 6

const RULES = {
  lamp: 'Tap when the lamp turns green',
  pair: 'Tap when the two shapes match',
  ink: 'Tap when the word matches its colour',
  star: 'Tap when you see the star',
}
const pick = n => Math.floor(Math.random() * n)

const SONG = { bpm: 90, bars: 2, tracks: [{ wave: 'sine', volume: 0.08, decay: 0.5, notes: 'A2 - - - - - A2 - - - G2 - - - - - F2 - - - - - F2 - - - E2 - - - G2 -' }], drums: { hat: 'x...x...x...x...' } }

function shape(g, k, x, y, r) {
  g.beginPath()
  if (k === 0) g.arc(x, y, r, 0, Math.PI * 2)
  else if (k === 1) g.rect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7)
  else {
    const n = k === 2 ? 3 : k === 3 ? 4 : k === 4 ? 6 : 10
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + i * Math.PI * 2 / n, q = k === 5 && i % 2 ? r * 0.45 : r * 1.1
      g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q)
    }
    g.closePath()
  }
}
const SHAPE_COLORS = ['#ff8f5c', '#57e389', '#4da8ff', '#d98cff', '#ffd84d', '#ffffff']

function build(kit) {
  const { ctx } = kit
  const gold = glowSprite('#ffd166'), green = glowSprite('#57e389')
  let round = 0, order = [], rule = 'lamp', shown = null, isTrue = false, next = 0, age = 0, fakes = 0, cpuAt = null, pressed = [0, 0], note = '', intro = 0

  function reset() {
    if (!kit.scores[0] && !kit.scores[1]) { round = 0; order = ['lamp', 'pair', 'ink', 'star'] }
    rule = order[round % order.length]
    if (kit.phase !== 'menu') round++
    shown = null; isTrue = false; fakes = 1 + pick(4); cpuAt = null; note = ''; age = 0
    intro = 1.6; next = intro + rand(0.5, 1.2)
  }

  /** What appears next: a fake, or the real signal once the fakes are used up. */
  function reveal() {
    const real = fakes <= 0
    fakes--
    if (rule === 'lamp') shown = { c: real ? '#57e389' : ['#ff5d6c', '#ffd84d', '#4da8ff'][pick(3)] }
    else if (rule === 'pair') { const a = pick(SHAPES); shown = { a, b: real ? a : (a + 1 + pick(SHAPES - 1)) % SHAPES } }
    else if (rule === 'ink') { const word = pick(4); shown = { word, ink: real ? word : (word + 1 + pick(3)) % 4 } }
    else shown = { k: real ? 5 : pick(5) }
    isTrue = real; age = 0
    next = real ? 4 : rand(0.75, 1.35)
    ctx.audio.synth({ type: 'sine', from: 520, time: 0.07, volume: 0.2 })
    if (!kit.solo) return
    const c = kit.cpu(CPU)
    cpuAt = real ? Math.max(0.16, c.react + rand(-c.spread, c.spread)) : Math.random() < c.slip ? rand(0.4, 0.7) : null
  }

  function slap(p) {
    if (kit.phase !== 'play') return
    pressed[p] = 1
    if (intro > 0.9) return // a tap left over from the last round costs nothing
    const win = isTrue
    const who = win ? p : 1 - p
    note = win ? `${(age * 1000).toFixed(0)} ms` : 'Too soon!'
    const text = win ? (kit.solo ? (who ? 'Computer was quicker' : 'You were quicker') : `${COLORS[who].name} was quicker`) : (kit.solo ? (p ? 'Computer jumped early' : 'Too soon!') : `${COLORS[p].name} jumped early`)
    kit.burst(p ? W * 0.82 : W * 0.18, H / 2, COLORS[p].main, 40, 800, 12, 0.7)
    kit.shake(14)
    ctx.audio.play(win ? 'hit' : 'error')
    ctx.input.rumble(0.7, 80)
    kit.score(who, text)
  }

  function update(dt) {
    intro -= dt; next -= dt; age += dt
    if (next <= 0) {
      if (isTrue) { shown = null; isTrue = false; fakes = 1 + pick(2); next = rand(0.8, 1.5) } // both asleep: go again
      else reveal()
    }
    if (cpuAt !== null && age >= cpuAt) { cpuAt = null; slap(1) }
    for (const p of [0, 1]) if (!kit.isCpu(p) && kit.pressed(p)) slap(p)
  }

  function background(g) {
    g.fillStyle = '#10142a'; g.beginPath(); g.roundRect(0, 0, W, H, 50); g.fill()
    g.save(); g.clip()
    for (const p of [0, 1]) {
      const grad = g.createRadialGradient(p ? W : 0, H / 2, 0, p ? W : 0, H / 2, 760)
      grad.addColorStop(0, COLORS[p].soft); grad.addColorStop(1, 'rgba(0,0,0,0)')
      g.fillStyle = grad; g.fillRect(0, 0, W, H)
    }
    g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 3
    for (let r = 320; r < 1100; r += 90) { g.beginPath(); g.arc(W / 2, H / 2, r, 0, 7); g.stroke() }
    g.restore()
    g.fillStyle = '#1b2242'; g.beginPath(); g.arc(W / 2, H / 2, 270, 0, 7); g.fill()
    g.strokeStyle = '#4a568c'; g.lineWidth = 10; g.stroke()
  }

  function draw(g) {
    const cx = W / 2, cy = H / 2
    const word = (str, color, size) => {
      const at = kit.facing ? [[cx - 95, 0], [cx + 95, 1]] : [[cx, 0]]
      for (const [x, p] of at) kit.text(str, x, cy, p, size, color)
    }
    for (const p of [0, 1]) {
      const c = COLORS[p], x = p ? W - 210 : 210, d = pressed[p]
      g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.arc(x, cy + 18, 150, 0, 7); g.fill()
      g.fillStyle = c.deep; g.beginPath(); g.arc(x, cy + d * 14, 150, 0, 7); g.fill()
      g.fillStyle = c.main; g.beginPath(); g.arc(x, cy - 12 + d * 20, 128, 0, 7); g.fill()
      kit.text(kit.isCpu(p) ? 'CPU' : 'TAP', x, cy - 12 + d * 20, p, 62)
      if (kit.phase !== 'menu') kit.text(String(kit.scores[p]), x, 150, p, 130, c.main)
    }
    if (kit.phase === 'play' || kit.phase === 'point') {
      if (shown) {
        const pop = 1 + Math.max(0, 0.12 - age) * 1.5
        g.save(); g.translate(cx, cy); g.scale(pop, pop); g.translate(-cx, -cy)
        if (rule === 'lamp') {
          g.globalAlpha = 0.8; g.drawImage(shown.c === '#57e389' ? green : gold, cx - 300, cy - 300, 600, 600); g.globalAlpha = 1
          g.fillStyle = shown.c; g.beginPath(); g.arc(cx, cy, 170, 0, 7); g.fill()
          g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.arc(cx - 55, cy - 65, 40, 0, 7); g.fill()
        } else if (rule === 'pair') {
          // Stacked across the table, so both ends see the same two.
          for (const [k, y] of [[shown.a, cy - 105], [shown.b, cy + 105]]) { g.fillStyle = SHAPE_COLORS[k]; shape(g, k, cx, y, 82); g.fill() }
        } else if (rule === 'ink') word(INKS[shown.word][0], INKS[shown.ink][1], kit.facing ? 62 : 100)
        else { g.fillStyle = SHAPE_COLORS[shown.k]; shape(g, shown.k, cx, cy, 160); g.fill() }
        g.restore()
      } else if (kit.phase === 'play') word('Wait…', '#c3ccec', kit.facing ? 46 : 80)
      // The rule for this round, readable from both ends.
      const at = kit.facing ? [[cx - 320, 0], [cx + 320, 1]] : [[cx, 0]]
      for (const [x, p] of at) kit.text(RULES[rule], x, kit.facing ? cy : 90, p, 40, '#ffd166')
      if (kit.phase === 'point' && note) kit.text(note, cx, H - 90, 0, 56, '#fff')
    }
  }

  return {
    background, draw, update, reset, go: false,
    down(p) { slap(p) },
    tick(dt) { for (const p of [0, 1]) pressed[p] = Math.max(0, pressed[p] - dt * 4) },
  }
}

export default {
  id: 'snap-signal', saveVersion: 1, newSave: duelSave, describe: describeDuel, controls: duelControls(),
  async create(ctx) {
    ctx.audio.song(SONG)
    return createDuel(ctx, {
      title: 'Snap Signal',
      how: {
        touch: 'Each round has a rule. Watch the middle and tap your side the moment it comes true. Jump early and the other side scores.',
        keys: 'Each round has a rule. Press Space (Blue) or Enter (Red) the moment it comes true. Jump early and the other side scores.',
      },
      table: { w: W, h: H }, toWin: 5, rivals: ['Dozy', 'Blink', 'Twitch', 'Hawk', 'The Flash'], build,
    })
  },
}
