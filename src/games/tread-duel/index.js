// Two little tanks in a walled yard. Shells bounce off walls, so mind your own.
import { createDuel, duelControls, duelSave, describeDuel, glowSprite, COLORS, clamp, lerp, rand } from '../_duel/kit.js'

const W = 1600, H = 900, EDGE = 26
const R = 40, SHELL = 11, FIRE_R = 92
const CELL = 50, COLS = W / CELL, ROWS = H / CELL

// Each yard is mirrored through the middle, so neither end has the better half.
const HALVES = [
  [[350, 180, 70, 220], [350, 640, 70, 130], [600, 0, 60, 230], [700, 380, 80, 140]],
  [[300, 300, 60, 300], [520, 130, 220, 60], [520, 710, 220, 60], [760, 370, 40, 160]],
  [[250, 160, 200, 60], [250, 680, 200, 60], [560, 340, 70, 220], [760, 0, 40, 210]],
]
const mirror = walls => walls.flatMap(([x, y, w, h]) => [{ x, y, w, h }, { x: W - x - w, y: H - y - h, w, h }])

const CPU = [
  { speed: 0.55, turn: 2.2, aim: 0.2, delay: 1.5, bank: false, dodge: false },
  { speed: 0.85, turn: 4.2, aim: 0.06, delay: 0.55, bank: false, dodge: true },
  { speed: 1, turn: 7, aim: 0.012, delay: 0.12, bank: true, dodge: true },
]

const SONG = { bpm: 126, bars: 2, tracks: [{ wave: 'sawtooth', volume: 0.04, decay: 0.16, filter: 900, notes: 'E2 E2 - E2 - E2 G2 - E2 E2 - E2 - D2 D#2 - E2 E2 - E2 - E2 G2 - A2 - G2 - D2 - B1 -' }], drums: { kick: 'x..x..x.x..x..x.', snare: '....x.......x..x', hat: 'x.x.x.x.x.x.x.x.' } }

const inWall = (w, x, y, r) => Math.hypot(x - clamp(x, w.x, w.x + w.w), y - clamp(y, w.y, w.y + w.h)) < r
const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b))

function build(kit) {
  const { ctx } = kit
  const glow = [glowSprite(COLORS[0].main), glowSprite(COLORS[1].main)]
  const fire = glowSprite('#ffc46b')
  let walls = mirror(HALVES[0]), yard = -1, tanks = [], shells = [], marks = [], pickup = null, pickupIn = 6, repaint = false
  let cpu = { path: null, think: 0, hold: 0, dodge: 0, dx: 0, dy: 0 }
  const sticks = [null, null]   // the finger driving each tank

  const spawn = p => ({ p, x: p ? W - 140 : 140, y: H / 2, px: p ? W - 140 : 140, py: H / 2, a: p ? Math.PI : 0, reload: 0, triple: 0, shield: false, dead: false, recoil: 0 })

  let blocked = []
  function mapYard() {
    blocked = Array.from({ length: COLS * ROWS }, (_, i) => walls.some(w => inWall(w, (i % COLS) * CELL + CELL / 2, Math.floor(i / COLS) * CELL + CELL / 2, R)))
  }

  function reset() {
    if (kit.phase !== 'menu') yard = (yard + 1) % HALVES.length
    walls = mirror(HALVES[Math.max(0, yard)])
    mapYard()
    tanks = [spawn(0), spawn(1)]; shells = []; marks = []; pickup = null; pickupIn = 6
    cpu = { path: null, think: 0, hold: 0.8, dodge: 0, dx: 0, dy: 0 }
    sticks[0] = sticks[1] = null
    repaint = true
  }

  function clear(x0, y0, x1, y1, pad) {
    const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 16)
    for (let i = 1; i < n; i++) { const x = lerp(x0, x1, i / n), y = lerp(y0, y1, i / n); if (walls.some(w => inWall(w, x, y, pad))) return false }
    return true
  }

  function shoot(t) {
    if (t.dead || t.reload > 0 || shells.filter(s => s.owner === t.p).length >= (t.triple > 0 ? 9 : 4)) return
    t.reload = kit.isCpu(t.p) ? kit.cpu([1.4, 0.9, 0.6]) : 0.6
    t.recoil = 1
    for (const off of t.triple > 0 ? [-0.18, 0, 0.18] : [0]) {
      const a = t.a + off
      // Starts at the hull and not the barrel tip, so a tank against a wall can't fire through it.
      shells.push({ x: t.x + Math.cos(a) * (R + 4), y: t.y + Math.sin(a) * (R + 4), px: t.x, py: t.y, vx: Math.cos(a) * 820, vy: Math.sin(a) * 820, owner: t.p, bounces: 2, age: 0 })
    }
    if (t.triple > 0) t.triple--
    kit.burst(t.x + Math.cos(t.a) * 70, t.y + Math.sin(t.a) * 70, '#ffc46b', 8, 260, 7, 0.25)
    ctx.audio.synth({ noise: 1, time: 0.16, volume: 0.45, filter: [2600, 200], pan: (t.x / W) * 2 - 1 })
    ctx.audio.synth({ type: 'sine', from: 160, to: 45, time: 0.18, volume: 0.55 })
    ctx.input.rumble(0.3, 40)
  }

  function boom(t) {
    if (t.shield) { t.shield = false; kit.burst(t.x, t.y, '#bfe9ff', 30, 500, 9, 0.5); ctx.audio.play('hit'); return }
    t.dead = true
    kit.burst(t.x, t.y, '#ffc46b', 70, 800, 16, 0.9); kit.burst(t.x, t.y, COLORS[t.p].main, 40, 600, 12, 1); kit.burst(t.x, t.y, '#4a4f5e', 30, 300, 26, 1)
    kit.shake(30); ctx.audio.play('explode'); ctx.input.rumble(1, 250)
    marks.push({ x: t.x, y: t.y })
    kit.score(1 - t.p, 'Boom!')
  }

  function drive(t, vx, vy, turnRate, dt) {
    const m = Math.hypot(vx, vy)
    if (m < 0.12 || t.dead) return
    const want = Math.atan2(vy, vx)
    t.a += clamp(angleDiff(want, t.a), -turnRate * dt, turnRate * dt)
    // Slow right down while swinging round, so steering feels like a tank and not a skate.
    const along = Math.max(0.15, Math.cos(angleDiff(want, t.a)))
    const speed = 340 * Math.min(1, m) * along * dt
    t.x += Math.cos(t.a) * speed; t.y += Math.sin(t.a) * speed
  }

  function collide(t) {
    t.x = clamp(t.x, EDGE + R, W - EDGE - R); t.y = clamp(t.y, EDGE + R, H - EDGE - R)
    for (const w of walls) {
      const cx = clamp(t.x, w.x, w.x + w.w), cy = clamp(t.y, w.y, w.y + w.h), dx = t.x - cx, dy = t.y - cy, d = Math.hypot(dx, dy)
      if (d > 0 && d < R) { t.x = cx + dx / d * R; t.y = cy + dy / d * R }
    }
  }

  // Shortest route over a coarse grid, for the computer.
  function route(from, to) {
    const id = (x, y) => y * COLS + x
    const cell = o => [clamp(Math.floor(o.x / CELL), 0, COLS - 1), clamp(Math.floor(o.y / CELL), 0, ROWS - 1)]
    const free = (x, y) => !blocked[id(x, y)]
    const [sx, sy] = cell(from), [tx, ty] = cell(to)
    const prev = new Map([[id(tx, ty), null]]), queue = [[tx, ty]]
    for (let q = 0; q < queue.length; q++) {
      const [x, y] = queue[q]
      if (x === sx && y === sy) { const n = prev.get(id(x, y)); return n ? { x: n[0] * CELL + CELL / 2, y: n[1] * CELL + CELL / 2 } : to }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy
        if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS || prev.has(id(nx, ny)) || !free(nx, ny)) continue
        prev.set(id(nx, ny), [x, y]); queue.push([nx, ny])
      }
    }
    return to
  }

  /** The direction to fire to hit `foe`, straight or off one side of the yard. null if there is none. */
  function solve(t, foe, bank) {
    if (clear(t.x, t.y, foe.x, foe.y, SHELL)) return Math.atan2(foe.y - t.y, foe.x - t.x)
    if (!bank) return null
    for (const wall of [EDGE + SHELL, H - EDGE - SHELL]) {
      const my = 2 * wall - foe.y
      const k = (wall - t.y) / (my - t.y), bx = lerp(t.x, foe.x, k)
      if (k > 0 && k < 1 && clear(t.x, t.y, bx, wall, SHELL) && clear(bx, wall, foe.x, foe.y, SHELL)) return Math.atan2(my - t.y, foe.x - t.x)
    }
    return null
  }

  function think(dt) {
    const t = tanks[1], foe = tanks[0], c = kit.cpu(CPU)
    cpu.hold -= dt; cpu.think -= dt; cpu.dodge -= dt
    if (t.dead || foe.dead) return
    if (c.dodge && cpu.dodge <= 0) for (const s of shells) {
      const dx = t.x - s.x, dy = t.y - s.y, v = Math.hypot(s.vx, s.vy), along = (dx * s.vx + dy * s.vy) / v, off = (dx * s.vy - dy * s.vx) / v
      if (along > 0 && along < 330 && Math.abs(off) < R * 1.4 && (s.owner === 0 || s.age > 0.2)) {
        const side = off > 0 ? 1 : -1
        cpu.dx = s.vy / v * side; cpu.dy = -s.vx / v * side; cpu.dodge = 0.3
        break
      }
    }
    if (cpu.dodge > 0) return drive(t, cpu.dx, cpu.dy, c.turn * 1.6, dt)
    const goal = pickup && Math.hypot(pickup.x - t.x, pickup.y - t.y) < 420 && kit.tier ? pickup : foe
    const aim = solve(t, foe, c.bank)
    if (aim !== null && goal === foe) {
      cpu.err = cpu.think <= 0 ? rand(-c.aim, c.aim) : cpu.err || 0
      if (cpu.think <= 0) cpu.think = 0.5
      const want = aim + cpu.err
      t.a += clamp(angleDiff(want, t.a), -c.turn * dt, c.turn * dt)
      if (Math.abs(angleDiff(want, t.a)) < 0.04 && cpu.hold <= 0) { shoot(t); cpu.hold = c.delay * rand(0.8, 1.4) }
      if (Math.hypot(foe.x - t.x, foe.y - t.y) > 700) drive(t, Math.cos(want) * c.speed, Math.sin(want) * c.speed, c.turn, dt)
    } else {
      const next = route(t, goal)
      drive(t, (next.x - t.x) / Math.max(1, Math.hypot(next.x - t.x, next.y - t.y)) * c.speed, (next.y - t.y) / Math.max(1, Math.hypot(next.x - t.x, next.y - t.y)) * c.speed, c.turn, dt)
    }
  }

  // Solo: stick under the left thumb and fire under the right, whichever way the screen is held.
  // Two players: at each end, fire under that player's right hand and the stick under the left.
  const button = p => kit.solo ? (kit.rotated ? { x: 135, y: H - 135 } : { x: W - 135, y: H - 135 }) : p ? { x: W - 125, y: 125 } : { x: 125, y: H - 125 }
  const home = p => kit.solo ? (kit.rotated ? { x: 140, y: 140 } : { x: 160, y: H - 160 }) : p ? { x: W - 160, y: H - 160 } : { x: 160, y: 160 }

  function down(p, v) {
    const b = button(p)
    if (!v.mouse && Math.hypot(v.x - b.x, v.y - b.y) < FIRE_R * 1.3) { v.fire = true; if (kit.phase === 'play') shoot(tanks[p]); return }
    if (v.mouse) { if (kit.phase === 'play') shoot(tanks[p]); return }
    // While one thumb is steering, any other finger on that side fires, so a near miss of the button still shoots.
    if (sticks[p] && sticks[p] !== v && kit.pointersOf(p).includes(sticks[p])) { if (kit.phase === 'play') shoot(tanks[p]); return }
    // A thumb that lands on the drawn stick steers from its centre; anywhere else, from where it landed.
    const h = home(p)
    if (Math.hypot(v.x - h.x, v.y - h.y) < 150) { v.sx = h.x; v.sy = h.y }
    sticks[p] = v
  }
  function up(p, v) { if (sticks[p] === v) sticks[p] = null }

  function update(dt) {
    for (const t of tanks) { t.px = t.x; t.py = t.y; t.reload -= dt }
    for (const t of tanks) {
      if (kit.isCpu(t.p)) { think(dt); continue }
      const v = sticks[t.p]
      if (v && kit.pointersOf(t.p).includes(v)) {
        let dx = v.x - v.sx, dy = v.y - v.sy
        const d = Math.hypot(dx, dy)
        if (d > 110) { v.sx += dx * (1 - 110 / d); v.sy += dy * (1 - 110 / d); dx *= 110 / d; dy *= 110 / d }
        drive(t, dx / 90, dy / 90, 7, dt)
      } else { const s = kit.stick(t.p); drive(t, s.x, s.y, 6, dt) }
      if (kit.pressed(t.p)) shoot(t)
    }
    for (const t of tanks) collide(t)
    const [a, b] = tanks, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy)
    if (d > 0 && d < R * 2) { const k = (R * 2 - d) / 2 / d; a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k }

    for (const s of shells) {
      s.px = s.x; s.py = s.y; s.age += dt
      for (let i = 0; i < 4 && !s.gone; i++) {
        const ox = s.x, oy = s.y
        s.x += s.vx * dt / 4; s.y += s.vy * dt / 4
        let bounced = false
        if (s.x < EDGE + SHELL || s.x > W - EDGE - SHELL) { s.vx = -s.vx; s.x = ox; bounced = true }
        if (s.y < EDGE + SHELL || s.y > H - EDGE - SHELL) { s.vy = -s.vy; s.y = oy; bounced = true }
        for (const w of walls) if (inWall(w, s.x, s.y, SHELL)) {
          if (ox < w.x - SHELL + 1 || ox > w.x + w.w + SHELL - 1) s.vx = -s.vx; else s.vy = -s.vy
          s.x = ox; s.y = oy; bounced = true; break
        }
        if (bounced) {
          if (s.bounces-- <= 0) s.gone = true
          else { kit.burst(s.x, s.y, '#ffe2a8', 6, 220, 5, 0.25); ctx.audio.synth({ type: 'square', from: 1400, to: 500, time: 0.05, volume: 0.09 }) }
        }
        for (const t of tanks) {
          // Your own shell can only hurt you once it has bounced.
          if (s.gone || t.dead || (s.owner === t.p && s.bounces === 2)) continue
          if (Math.hypot(s.x - t.x, s.y - t.y) < R + SHELL - 4) { s.gone = true; boom(t); if (kit.phase !== 'play') break }
        }
      }
      if (s.gone) kit.burst(s.x, s.y, '#ffc46b', 6, 180, 6, 0.3)
    }
    shells = shells.filter(s => !s.gone && s.age < 5)

    pickupIn -= dt
    if (!pickup && pickupIn <= 0) {
      for (let i = 0; i < 20 && !pickup; i++) {
        const x = W / 2 + rand(-200, 200), y = rand(120, H - 120)
        if (!walls.some(w => inWall(w, x, y, 60))) pickup = { x, y, kind: Math.random() < 0.55 ? 'triple' : 'shield' }
      }
    }
    if (pickup) for (const t of tanks) if (pickup && Math.hypot(pickup.x - t.x, pickup.y - t.y) < R + 30) {
      if (pickup.kind === 'triple') t.triple = 4; else t.shield = true
      kit.burst(pickup.x, pickup.y, '#9dff8a', 24, 300, 8, 0.5); ctx.audio.play('power'); pickup = null; pickupIn = 8
    }
  }

  function yardPaint(g) {
    g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.roundRect(-8, 12, W + 16, H + 10, 30); g.fill()
    g.fillStyle = '#4a5572'; g.beginPath(); g.roundRect(-4, -4, W + 8, H + 8, 26); g.fill()
    g.fillStyle = '#25232f'; g.fillRect(EDGE, EDGE, W - 2 * EDGE, H - 2 * EDGE)
    for (let x = EDGE; x < W - EDGE; x += 110) for (let y = EDGE; y < H - EDGE; y += 110) {
      g.fillStyle = `rgba(255,240,220,${rand(0.012, 0.045)})`; g.fillRect(x + 3, y + 3, Math.min(104, W - EDGE - x - 3), Math.min(104, H - EDGE - y - 3))
    }
    for (let i = 0; i < 1500; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.25)'; g.fillRect(rand(EDGE, W - EDGE), rand(EDGE, H - EDGE), rand(2, 6), rand(2, 6)) }
  }
  function wallPaint(g, w) {
    g.fillStyle = 'rgba(0,0,0,.42)'; g.fillRect(w.x + 16, w.y + 20, w.w, w.h)
    g.fillStyle = '#6b5a52'; g.fillRect(w.x, w.y, w.w, w.h)
    g.fillStyle = '#8d776a'; g.fillRect(w.x, w.y, w.w, w.h - 12)
    g.fillStyle = 'rgba(255,230,200,.3)'; g.fillRect(w.x, w.y, w.w, 5)
    g.strokeStyle = 'rgba(40,25,20,.5)'; g.lineWidth = 3
    for (let y = w.y + 30; y < w.y + w.h - 14; y += 30) { g.beginPath(); g.moveTo(w.x, y); g.lineTo(w.x + w.w, y); g.stroke() }
  }

  function tank(g, t, x, y) {
    const c = COLORS[t.p]
    if (kit.quality.level >= 1) { g.globalAlpha = 0.35; g.drawImage(glow[t.p], x - R * 2.2, y - R * 2.2, R * 4.4, R * 4.4); g.globalAlpha = 1 }
    g.save(); g.translate(x + 8, y + 12); g.rotate(t.a); g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.roundRect(-44, -38, 88, 76, 12); g.fill(); g.restore()
    g.save(); g.translate(x, y); g.rotate(t.a)
    const roll = (t.x + t.y) % 14
    for (const s of [-1, 1]) {
      g.fillStyle = '#12141c'; g.beginPath(); g.roundRect(-46, s * 40 - 11, 92, 22, 9); g.fill()
      g.fillStyle = '#3b4154'; for (let k = -44 + roll; k < 40; k += 14) g.fillRect(k, s * 40 - 9, 5, 18)
    }
    g.fillStyle = c.deep; g.beginPath(); g.roundRect(-40, -30, 80, 60, 14); g.fill()
    g.fillStyle = c.main; g.beginPath(); g.roundRect(-36, -30, 72, 50, 12); g.fill()
    const back = t.recoil * 10
    g.fillStyle = '#dfe6f5'; g.fillRect(6 - back, -8, 56, 16)
    g.fillStyle = '#20242f'; g.fillRect(58 - back, -10, 10, 20)
    g.fillStyle = c.deep; g.beginPath(); g.arc(-4, 0, 24, 0, 7); g.fill()
    g.fillStyle = c.main; g.beginPath(); g.arc(-6, -3, 19, 0, 7); g.fill()
    g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(-12, -9, 5, 0, 7); g.fill()
    g.restore()
    if (t.shield) { g.strokeStyle = '#bfe9ff'; g.lineWidth = 5; g.globalAlpha = 0.5 + 0.3 * Math.sin(kit.time * 8); g.beginPath(); g.arc(x, y, R + 20, 0, 7); g.stroke(); g.globalAlpha = 1 }
  }

  function draw(g, a) {
    for (const m of marks) { g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.arc(m.x, m.y, 60, 0, 7); g.fill() }
    for (const p of kit.phase === 'menu' ? [] : [0, 1]) { g.globalAlpha = 0.5; kit.text(String(kit.scores[p]), W / 2 + (p ? 110 : -110), H / 2, p, 120, COLORS[p].main); g.globalAlpha = 1 }
    if (pickup) {
      const s = 1 + 0.08 * Math.sin(kit.time * 5)
      g.save(); g.translate(pickup.x, pickup.y); g.scale(s, s)
      g.fillStyle = '#163a1c'; g.strokeStyle = '#9dff8a'; g.lineWidth = 5; g.beginPath(); g.roundRect(-30, -30, 60, 60, 12); g.fill(); g.stroke()
      g.fillStyle = '#9dff8a'
      if (pickup.kind === 'triple') for (const [x, y] of [[-12, -10], [12, 0], [-12, 10]]) { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill() }
      else { g.beginPath(); g.moveTo(0, -17); g.lineTo(15, -8); g.lineTo(9, 12); g.lineTo(0, 18); g.lineTo(-9, 12); g.lineTo(-15, -8); g.fill() }
      g.restore()
    }
    for (const t of tanks) if (!t.dead) tank(g, t, lerp(t.px, t.x, a), lerp(t.py, t.y, a))
    for (const s of shells) {
      const x = lerp(s.px, s.x, a), y = lerp(s.py, s.y, a)
      if (kit.quality.level >= 1) { g.globalCompositeOperation = 'lighter'; g.drawImage(fire, x - 34, y - 34, 68, 68); g.globalCompositeOperation = 'source-over' }
      g.strokeStyle = 'rgba(255,196,107,.6)'; g.lineWidth = SHELL * 1.4; g.lineCap = 'round'
      g.beginPath(); g.moveTo(x, y); g.lineTo(x - s.vx * 0.045, y - s.vy * 0.045); g.stroke()
      g.fillStyle = '#fff6dd'; g.beginPath(); g.arc(x, y, SHELL, 0, 7); g.fill()
    }
    if (ctx.input.device === 'touch' && kit.phase !== 'menu' && kit.phase !== 'over') for (const p of kit.solo ? [0] : [0, 1]) {
      const b = button(p), held = kit.pointersOf(p).some(v => v.fire)
      g.globalAlpha = held ? 0.85 : 0.5
      g.fillStyle = COLORS[p].deep; g.strokeStyle = '#fff'; g.lineWidth = 5
      g.beginPath(); g.arc(b.x, b.y, FIRE_R, 0, 7); g.fill(); g.stroke()
      kit.text('FIRE', b.x, b.y, p, 40)
      g.globalAlpha = 1
      // The stick is always on show, so it is clear there is something to drag.
      const v = sticks[p], at = v ? { x: v.sx, y: v.sy } : home(p)
      let dx = v ? v.x - v.sx : 0, dy = v ? v.y - v.sy : 0
      const far = Math.max(1, Math.hypot(dx, dy) / 100)
      dx /= far; dy /= far
      g.globalAlpha = v ? 0.75 : 0.55
      g.fillStyle = COLORS[p].deep; g.strokeStyle = '#fff'; g.lineWidth = 5
      g.beginPath(); g.arc(at.x, at.y, 112, 0, 7); g.fill(); g.stroke()
      g.fillStyle = '#fff'
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2, c = Math.cos(a), s = Math.sin(a)
        g.beginPath(); g.moveTo(at.x + c * 100, at.y + s * 100); g.lineTo(at.x + c * 74 - s * 18, at.y + s * 74 + c * 18); g.lineTo(at.x + c * 74 + s * 18, at.y + s * 74 - c * 18); g.fill()
      }
      g.fillStyle = COLORS[p].main; g.beginPath(); g.arc(at.x + dx, at.y + dy, 52, 0, 7); g.fill(); g.stroke()
      g.globalAlpha = 1
      // Say what each one does until the round is under way.
      if (kit.phase === 'ready') {
        const h = home(p)
        for (const [label, q] of [['DRAG TO DRIVE', h], ['TAP TO FIRE', b]]) {
          // Labels sit toward the middle of the yard, clear of the thumb.
          kit.text(label, q.x + (q.x < W / 2 ? 190 : -190), q.y, p, 34, '#ffd166')
        }
      }
    }
  }

  let painted = null
  return {
    draw(g, a) {
      // The yard changes between rounds, so its still parts live on their own layer.
      if (repaint || !painted) {
        repaint = false
        painted = painted || document.createElement('canvas')
        painted.width = W + 40; painted.height = H + 40
        const c = painted.getContext('2d'); c.translate(20, 20)
        yardPaint(c); for (const w of walls) wallPaint(c, w)
      }
      g.drawImage(painted, -20, -20)
      draw(g, a)
    },
    background() {}, update, reset, down, up, tanks: () => tanks,
    tick(dt) { for (const t of tanks) t.recoil = Math.max(0, t.recoil - dt * 6) },
  }
}

export default {
  id: 'tread-duel', saveVersion: 1, newSave: duelSave, describe: describeDuel, controls: duelControls(),
  async create(ctx) {
    ctx.audio.song(SONG)
    return createDuel(ctx, {
      title: 'Tread Duel',
      how: {
        touch: 'Drag the round stick to drive, and tap FIRE with your other thumb. Your tank fires the way it faces. Shells bounce, and can come back.',
        keys: 'Blue: WASD to drive, Space to fire. Red: arrows to drive, Enter to fire. Shells bounce, and can come back.',
      },
      table: { w: W, h: H }, toWin: 5, rivals: ['Rusty', 'Clank', 'Ricochet', 'Ironside', 'The Marshal'], build,
    })
  },
}
