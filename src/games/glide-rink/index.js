// Table hockey for two, one at each end, or one against the computer.
import { createDuel, duelControls, duelSave, describeDuel, glowSprite, COLORS, clamp, lerp, rand } from '../_duel/kit.js'

const W = 1600, H = 900
const EDGE = 24            // rail thickness
const GOAL = 320           // goal mouth
const PUCK = 40, MALLET = 66
const TOP = (H - GOAL) / 2, BOTTOM = (H + GOAL) / 2
const MAX = 2300           // puck speed limit, table units per second

// speed: how fast the computer's mallet travels. react: seconds between decisions. aim: how far off it can be.
const CPU = [
  { speed: 520, react: 0.34, aim: 170, strike: 1000, guard: 300, rest: 260 },
  { speed: 1200, react: 0.12, aim: 70, strike: 1900, guard: 200, rest: 250 },
  { speed: 2100, react: 0.045, aim: 20, strike: 2800, guard: 170, rest: 300 },
]

const SONG = { bpm: 116, bars: 2, tracks: [{ wave: 'triangle', volume: 0.09, decay: 0.3, notes: 'D2 - D2 - F2 - A2 - D2 - D2 - C2 - E2 - A#1 - A#1 - D2 - F2 - C2 - C2 - E2 - G2 -' }, { wave: 'square', volume: 0.025, decay: 0.12, notes: '- - A4 - - - F4 - - - D4 - - - F4 - - - A4 - - - C5 - - - A4 - - - G4 -' }], drums: { kick: 'x...x...x...x...', hat: '..x...x...x...x.', snare: '....x.......x...' } }

function build(kit) {
  const { ctx } = kit
  const glow = [glowSprite(COLORS[0].main), glowSprite(COLORS[1].main)]
  const white = glowSprite('#bfe9ff')
  const puck = { x: W / 2, y: H / 2, px: W / 2, py: H / 2, vx: 0, vy: 0, stuck: 0 }
  const mallets = [0, 1].map(p => ({ p, x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, tx: 0, ty: 0 }))
  const cpu = { wait: 0, tx: 0, ty: 0, striking: false }
  const trail = []
  const flash = [0, 0]
  let lastHit = 0

  const home = p => (p ? W - 190 : 190)
  const side = (p, x) => p ? clamp(x, W / 2 + MALLET, W - EDGE - MALLET) : clamp(x, EDGE + MALLET, W / 2 - MALLET)
  const across = y => clamp(y, EDGE + MALLET, H - EDGE - MALLET)

  function reset(starter) {
    for (const m of mallets) { m.x = m.px = m.tx = home(m.p); m.y = m.py = m.ty = H / 2; m.vx = m.vy = 0 }
    puck.x = puck.px = W / 2 + (starter ? 210 : -210); puck.y = puck.py = H / 2; puck.vx = puck.vy = 0; puck.stuck = 0
    cpu.wait = 0; cpu.tx = home(1); cpu.ty = H / 2; cpu.striking = false
    trail.length = 0
  }

  function sound(speed, x, wall) {
    if (kit.time - lastHit < 0.05) return
    lastHit = kit.time
    const v = clamp(speed / 1600, 0.12, 1), pan = (x / W) * 2 - 1
    if (wall) ctx.audio.synth({ type: 'triangle', from: 320, to: 180, time: 0.07, volume: 0.35 * v, pan })
    else { ctx.audio.synth({ type: 'square', from: 900, to: 420, time: 0.06, volume: 0.22 * v, pan }); ctx.audio.synth({ noise: 1, time: 0.05, volume: 0.4 * v, filter: [5000, 1200], pan }) }
  }

  function think(dt) {
    const c = kit.cpu(CPU), m = mallets[1]
    cpu.wait -= dt
    if (cpu.wait > 0) return
    cpu.wait = c.react * rand(0.6, 1.4)
    const mine = puck.x > W / 2 - PUCK
    const coming = puck.vx > 60
    const slow = Math.hypot(puck.vx, puck.vy) < 520
    cpu.striking = false
    if (mine && (slow || puck.x < m.x - MALLET)) {
      // Line up behind the puck and hit it toward the far goal, or off a side rail on the hardest level.
      // Above Fun it picks the corner you have left open, and sometimes comes at it off a side rail.
      const open = mallets[0].y > H / 2 ? -1 : 1
      const bank = Math.random() < kit.cpu([0, 0.25, 0.45])
      const gy = bank ? H / 2 + open * H * 1.05 : H / 2 + open * (kit.tier ? GOAL * 0.34 : 0) + rand(-c.aim, c.aim)
      const dx = -puck.x, dy = gy - puck.y, d = Math.hypot(dx, dy) || 1
      const behind = { x: puck.x - dx / d * 110, y: puck.y - dy / d * 110 }
      if (m.x > puck.x && Math.hypot(m.x - behind.x, m.y - behind.y) < 90) { cpu.tx = puck.x + dx / d * 130; cpu.ty = puck.y + dy / d * 130; cpu.striking = true; cpu.wait = 0.16 }
      else if (m.x < puck.x + PUCK) { cpu.tx = puck.x + 170; cpu.ty = puck.y + (puck.y > H / 2 ? -160 : 160) } // get round it without knocking it home
      else { cpu.tx = behind.x; cpu.ty = behind.y }
    } else {
      // Guard: stand just off the goal on the path of an incoming puck, otherwise shadow it loosely.
      cpu.tx = W - (coming ? c.guard : c.rest)
      let y = puck.y
      if (coming) {
        y = puck.y + puck.vy * Math.max(0, cpu.tx - puck.x) / puck.vx
        const lo = EDGE + PUCK, span = H - 2 * lo
        y = ((y - lo) % (2 * span) + 2 * span) % (2 * span)
        y = lo + (y > span ? 2 * span - y : y)
        // Close and lined up: step into it instead of waiting.
        if (kit.tier && mine && m.x - puck.x > 0 && m.x - puck.x < 260 && Math.abs(puck.y - m.y) < 120) { cpu.tx = puck.x; y = puck.y; cpu.striking = true }
      }
      cpu.ty = lerp(H / 2, y, coming ? 1 : 0.7) + rand(-c.aim, c.aim) * 0.6
    }
  }

  function moveMallets(dt) {
    for (const m of mallets) {
      m.px = m.x; m.py = m.y
      let speed = 5200
      if (kit.isCpu(m.p)) {
        think(dt)
        m.tx = cpu.tx; m.ty = cpu.ty
        speed = cpu.striking ? kit.cpu(CPU).strike : kit.cpu(CPU).speed
      } else {
        const fingers = kit.pointersOf(m.p)
        const f = fingers[fingers.length - 1]
        const s = kit.stick(m.p)
        if (f) {
          // A fingertip would hide the mallet, so hold it a little ahead, toward the other end.
          m.tx = f.x + (f.mouse ? 0 : m.p ? -70 : 70); m.ty = f.y
        } else if (s.x || s.y) {
          speed = 1400
          m.tx = m.x + s.x * 200; m.ty = m.y + s.y * 200
        } else { m.tx = m.x; m.ty = m.y }
      }
      const tx = side(m.p, m.tx), ty = across(m.ty)
      const dx = tx - m.x, dy = ty - m.y, d = Math.hypot(dx, dy)
      const step = Math.min(d, speed * dt)
      if (d > 0.01) { m.x += dx / d * step; m.y += dy / d * step }
      m.vx = (m.x - m.px) / dt; m.vy = (m.y - m.py) / dt
    }
  }

  function strike(m, mx, my) {
    const dx = puck.x - mx, dy = puck.y - my, d = Math.hypot(dx, dy), reach = PUCK + MALLET
    if (d >= reach) return
    const nx = d ? dx / d : (m.p ? -1 : 1), ny = d ? dy / d : 0
    puck.x = mx + nx * reach; puck.y = my + ny * reach
    const closing = (puck.vx - m.vx) * nx + (puck.vy - m.vy) * ny
    if (closing < 0) {
      puck.vx -= 1.86 * closing * nx; puck.vy -= 1.86 * closing * ny
      const speed = -closing
      if (speed > 250) {
        sound(speed, puck.x, false)
        kit.burst(puck.x - nx * PUCK, puck.y - ny * PUCK, COLORS[m.p].main, speed / 90, speed * 0.35, 7, 0.4)
        flash[m.p] = 1
        if (speed > 1500) { kit.shake(9); ctx.input.rumble(0.6, 50) }
      }
    }
  }

  function rails() {
    const lo = EDGE + PUCK, hiY = H - EDGE - PUCK, hiX = W - EDGE - PUCK
    const bounce = () => { const v = Math.hypot(puck.vx, puck.vy); if (v > 120) sound(v, puck.x, true); if (v > 900) kit.burst(puck.x, puck.y, '#bfe9ff', 6, 220, 5, 0.3) }
    if (puck.y < lo) { puck.y = lo; puck.vy = Math.abs(puck.vy) * 0.92; bounce() }
    if (puck.y > hiY) { puck.y = hiY; puck.vy = -Math.abs(puck.vy) * 0.92; bounce() }
    const inMouth = puck.y > TOP + PUCK * 0.3 && puck.y < BOTTOM - PUCK * 0.3
    if (inMouth) return
    // Goal posts are round, so a puck clipping one glances off.
    for (const px of [EDGE, W - EDGE]) for (const py of [TOP, BOTTOM]) {
      const dx = puck.x - px, dy = puck.y - py, d = Math.hypot(dx, dy)
      if (d < PUCK && d > 0) {
        const nx = dx / d, ny = dy / d, vn = puck.vx * nx + puck.vy * ny
        puck.x = px + nx * PUCK; puck.y = py + ny * PUCK
        if (vn < 0) { puck.vx -= 1.9 * vn * nx; puck.vy -= 1.9 * vn * ny; bounce() }
      }
    }
    if (puck.x < lo && (puck.y < TOP || puck.y > BOTTOM)) { puck.x = lo; puck.vx = Math.abs(puck.vx) * 0.92; bounce() }
    if (puck.x > hiX && (puck.y < TOP || puck.y > BOTTOM)) { puck.x = hiX; puck.vx = -Math.abs(puck.vx) * 0.92; bounce() }
  }

  function goal(p) {
    kit.score(p, 'Goal!')
    const x = p ? EDGE : W - EDGE
    flash[1 - p] = 1
    kit.burst(x, H / 2, COLORS[p].main, 90, 1100, 13, 1)
    kit.burst(x, H / 2, '#ffffff', 30, 700, 8, 0.7)
    kit.shake(24)
    ctx.audio.play('bighit')
  }

  function update(dt) {
    puck.px = puck.x; puck.py = puck.y
    moveMallets(dt)
    // Small steps, so a fast mallet can't pass through the puck.
    const steps = 8, h = dt / steps
    for (let i = 1; i <= steps; i++) {
      puck.x += puck.vx * h; puck.y += puck.vy * h
      for (const m of mallets) strike(m, lerp(m.px, m.x, i / steps), lerp(m.py, m.y, i / steps))
      rails()
      // A puck squeezed between mallet and rail stays on the table.
      puck.y = clamp(puck.y, EDGE + PUCK, H - EDGE - PUCK)
      if (puck.x < -PUCK) return goal(1)
      if (puck.x > W + PUCK) return goal(0)
    }
    const drag = Math.pow(0.82, dt)
    puck.vx *= drag; puck.vy *= drag
    const v = Math.hypot(puck.vx, puck.vy)
    if (v > MAX) { puck.vx *= MAX / v; puck.vy *= MAX / v }
    // Free a puck nobody can use: resting on the middle line, or pinned against the rail by a mallet.
    const pinned = (puck.x < 150 || puck.x > W - 150 || puck.y < 110 || puck.y > H - 110) && mallets.some(m => Math.hypot(puck.x - m.x, puck.y - m.y) < PUCK + MALLET + 14)
    puck.stuck = v < 90 && (pinned || Math.abs(puck.x - W / 2) < PUCK) ? puck.stuck + dt : Math.max(0, puck.stuck - dt)
    if (puck.stuck > 1.2) {
      const dx = W / 2 - puck.x + rand(-60, 60), dy = H / 2 - puck.y + rand(-60, 60), d = Math.hypot(dx, dy) || 1
      kit.burst(puck.x, puck.y, '#bfe9ff', 20, 300)
      puck.x += dx / d * 190; puck.y += dy / d * 190; puck.vx = dx / d * 480; puck.vy = dy / d * 480; puck.stuck = 0
      puck.px = puck.x; puck.py = puck.y; trail.length = 0
    }
    trail.push({ x: puck.x, y: puck.y })
    if (trail.length > 14) trail.shift()
  }

  function background(g) {
    const round = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r) }
    // Shadow, outer frame, then the ice.
    g.fillStyle = 'rgba(0,0,0,.5)'; round(-6, 14, W + 12, H + 8, 70); g.fill()
    const frame = g.createLinearGradient(0, 0, 0, H)
    frame.addColorStop(0, '#50618c'); frame.addColorStop(0.5, '#232d48'); frame.addColorStop(1, '#3a476b')
    g.fillStyle = frame; round(-4, -4, W + 8, H + 8, 64); g.fill()
    const ice = g.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, W * 0.6)
    ice.addColorStop(0, '#1d3a5c'); ice.addColorStop(1, '#0b1729')
    g.fillStyle = ice; round(EDGE, EDGE, W - 2 * EDGE, H - 2 * EDGE, 44); g.fill()
    g.save(); g.clip()
    for (const p of [0, 1]) {
      const x = p ? W : 0
      const wash = g.createRadialGradient(x, H / 2, 0, x, H / 2, 620)
      wash.addColorStop(0, COLORS[p].soft); wash.addColorStop(1, 'rgba(0,0,0,0)')
      g.fillStyle = wash; g.fillRect(x - 620, 0, 1240, H)
    }
    g.fillStyle = 'rgba(190,230,255,.07)'
    for (let x = EDGE + 30; x < W; x += 48) for (let y = EDGE + 30; y < H; y += 48) g.fillRect(x, y, 4, 4)
    g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 2
    for (let i = 0; i < 70; i++) { const x = rand(0, W), y = rand(0, H), l = rand(30, 180); g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y - l * 0.35); g.stroke() }
    g.restore()
    const line = (color, width, draw) => { g.strokeStyle = color; g.lineWidth = width * 3; g.globalAlpha = 0.18; g.beginPath(); draw(); g.stroke(); g.globalAlpha = 1; g.lineWidth = width; g.beginPath(); draw(); g.stroke() }
    line('#8fd8ff', 5, () => { g.moveTo(W / 2, EDGE + 6); g.lineTo(W / 2, H - EDGE - 6) })
    line('#8fd8ff', 5, () => g.arc(W / 2, H / 2, 140, 0, Math.PI * 2))
    for (const p of [0, 1]) {
      const x = p ? W - EDGE : EDGE, a = p ? Math.PI / 2 : -Math.PI / 2
      line(COLORS[p].main, 5, () => g.arc(x, H / 2, GOAL / 2 + 40, a, a + Math.PI))
      g.fillStyle = '#020409'; g.fillRect(p ? W - EDGE : -4, TOP, EDGE + 4, GOAL)
      line(COLORS[p].main, 9, () => { g.moveTo(p ? W - 2 : 2, TOP); g.lineTo(p ? W - 2 : 2, BOTTOM) })
      g.fillStyle = '#e8f4ff'
      for (const y of [TOP, BOTTOM]) { g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill() }
    }
  }

  const stamp = (g, img, x, y, r, a = 1) => { g.globalAlpha = a; g.drawImage(img, x - r, y - r, r * 2, r * 2); g.globalAlpha = 1 }
  const disc = (g, x, y, r, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill() }

  function draw(g, a) {
    const rich = kit.quality.level >= 1
    // Scores sit beside the middle line, facing their owner.
    for (const p of kit.phase === 'menu' ? [] : [0, 1]) {
      const x = W / 2 + (p ? 250 : -250)
      g.globalAlpha = 0.8
      kit.text(String(kit.scores[p]), x, H / 2, p, 170, COLORS[p].main)
      g.globalAlpha = 1
    }
    if (rich) {
      g.globalCompositeOperation = 'lighter'
      for (const p of [0, 1]) if (flash[p] > 0.02) stamp(g, glow[p], p ? W : 0, H / 2, 480, flash[p] * 0.6)
      const speed = Math.hypot(puck.vx, puck.vy)
      if (speed > 350) trail.forEach((t, i) => stamp(g, white, t.x, t.y, PUCK * (0.5 + i / trail.length * 0.8), i / trail.length * clamp(speed / 2000, 0, 0.55)))
      for (const m of mallets) stamp(g, glow[m.p], lerp(m.px, m.x, a), lerp(m.py, m.y, a), MALLET * 2, 0.4 + flash[m.p] * 0.4)
      g.globalCompositeOperation = 'source-over'
    }
    const x = lerp(puck.px, puck.x, a), y = lerp(puck.py, puck.y, a)
    disc(g, x + 6, y + 12, PUCK, 'rgba(0,0,0,.45)')
    disc(g, x, y, PUCK, '#dff1ff')
    disc(g, x, y, PUCK * 0.74, '#15243c')
    disc(g, x, y, PUCK * 0.36, '#8fd8ff')
    disc(g, x - PUCK * 0.3, y - PUCK * 0.36, PUCK * 0.14, 'rgba(255,255,255,.8)')
    for (const m of mallets) {
      const mx = lerp(m.px, m.x, a), my = lerp(m.py, m.y, a), c = COLORS[m.p]
      disc(g, mx + 8, my + 16, MALLET, 'rgba(0,0,0,.4)')
      disc(g, mx, my, MALLET, c.deep)
      disc(g, mx, my - 5, MALLET * 0.9, c.main)
      disc(g, mx, my - 2, MALLET * 0.62, c.deep)
      disc(g, mx, my - 10, MALLET * 0.44, c.main)
      disc(g, mx - MALLET * 0.14, my - MALLET * 0.3, MALLET * 0.13, 'rgba(255,255,255,.75)')
    }
    g.strokeStyle = '#fff'
    // Where each finger may go, shown until it first touches.
    if (kit.phase === 'ready' && ctx.input.device === 'touch') for (const p of kit.solo ? [0] : [0, 1]) {
      g.globalAlpha = 0.35 + 0.25 * Math.sin(kit.time * 6); g.lineWidth = 5
      g.beginPath(); g.arc(home(p), H / 2, MALLET + 26, 0, 7); g.stroke(); g.globalAlpha = 1
    }
  }

  return {
    background, draw, update, reset,
    tick(dt) { for (const p of [0, 1]) flash[p] = Math.max(0, flash[p] - dt * 2.6) },
    down() {},
  }
}

export default {
  id: 'glide-rink',
  saveVersion: 1,
  newSave: duelSave,
  describe: describeDuel,
  controls: duelControls(),
  async create(ctx) {
    ctx.audio.song(SONG)
    return createDuel(ctx, {
      title: 'Glide Rink',
      how: {
        touch: 'Drag your mallet on your half. For two players, lay the screen flat and sit at opposite ends.',
        keys: 'Move with WASD (Blue) and the arrow keys (Red), or drag with the mouse. Controllers work too.',
      },
      table: { w: W, h: H }, toWin: 7, rivals: ['Wobble', 'Skids', 'Frostbite', 'Blade', 'The Glacier'], build,
    })
  },
}
