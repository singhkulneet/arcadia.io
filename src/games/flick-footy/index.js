// Finger football: take turns flicking your discs to knock the ball into the other goal.
import { createDuel, duelControls, duelSave, describeDuel, glowSprite, COLORS, clamp, lerp, rand, font } from '../_duel/kit.js'

const W = 1600, H = 900, EDGE = 26, GOAL = 340
const TOP = (H - GOAL) / 2, BOTTOM = (H + GOAL) / 2
const DISC = 50, BALL = 30, MAXV = 2300, PULL = 280

const SPOTS = [[150, 450], [430, 250], [430, 650], [660, 450]]
const CPU = [
  { tries: 14, noise: 0.14, wait: 0.9 },
  { tries: 60, noise: 0.045, wait: 0.7 },
  { tries: 220, noise: 0.008, wait: 0.55 },
]

const SONG = { bpm: 104, bars: 2, tracks: [{ wave: 'triangle', volume: 0.09, decay: 0.28, notes: 'G2 - - G2 B2 - D3 - G2 - - G2 E3 - D3 - C3 - - C3 E3 - G3 - D3 - - D3 F#3 - A3 -' }, { wave: 'sine', volume: 0.05, decay: 0.4, notes: 'B4 - - - D5 - - - - - G4 - - - A4 - C5 - - - E5 - - - D5 - - - - - - -' }], drums: { kick: 'x.......x.x.....', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.' } }

/** One physics step for a list of round bodies. Returns the side that scored (0 or 1), or -1. Also used by the computer to look ahead. */
function physics(bodies, dt, hit) {
  let scored = -1
  for (const b of bodies) {
    b.x += b.vx * dt; b.y += b.vy * dt
    const v = Math.hypot(b.vx, b.vy)
    if (v > 0) {
      const slow = Math.max(0, v * Math.pow(b.ball ? 0.45 : 0.3, dt) - (b.ball ? 25 : 45) * dt)
      const f = slow < 12 ? 0 : slow / v
      b.vx *= f; b.vy *= f
    }
    const lo = EDGE + b.r
    if (b.y < lo) { b.y = lo; b.vy = Math.abs(b.vy) * 0.8; hit?.(b, null, Math.abs(b.vy)) }
    if (b.y > H - lo) { b.y = H - lo; b.vy = -Math.abs(b.vy) * 0.8; hit?.(b, null, Math.abs(b.vy)) }
    const mouth = b.ball && b.y > TOP && b.y < BOTTOM
    if (mouth) { if (b.x < EDGE - b.r) scored = 1; else if (b.x > W - EDGE + b.r) scored = 0 }
    else {
      if (b.x < lo) { b.x = lo; b.vx = Math.abs(b.vx) * 0.8; hit?.(b, null, Math.abs(b.vx)) }
      if (b.x > W - lo) { b.x = W - lo; b.vx = -Math.abs(b.vx) * 0.8; hit?.(b, null, Math.abs(b.vx)) }
    }
  }
  for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
    const a = bodies[i], b = bodies[j]
    const dx = b.x - a.x, dy = b.y - a.y, min = a.r + b.r
    if (Math.abs(dx) >= min || Math.abs(dy) >= min) continue
    const d = Math.hypot(dx, dy) || 0.01
    if (d >= min) continue
    const nx = dx / d, ny = dy / d, ia = 1 / a.m, ib = 1 / b.m, over = (min - d) / (ia + ib)
    a.x -= nx * over * ia; a.y -= ny * over * ia; b.x += nx * over * ib; b.y += ny * over * ib
    const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny
    if (vn >= 0) continue
    const imp = -1.85 * vn / (ia + ib)
    a.vx -= imp * ia * nx; a.vy -= imp * ia * ny; b.vx += imp * ib * nx; b.vy += imp * ib * ny
    hit?.(a, b, -vn)
  }
  return scored
}

function build(kit) {
  const { ctx } = kit
  const glow = [glowSprite(COLORS[0].main), glowSprite(COLORS[1].main)]
  let discs = [], ball, turn = 0, moving = false, aim = null, keys = { a: 0, power: 0.6, i: 0, used: false }
  let cpu = null, quiet = 0, moveClock = 0, lastSound = 0

  const body = (x, y, team) => ({ x, y, px: x, py: y, vx: 0, vy: 0, team, r: team < 0 ? BALL : DISC, m: team < 0 ? 0.45 : 1, ball: team < 0 })
  const all = () => [...discs, ball]
  const mine = p => discs.filter(d => d.team === p)

  function reset(starter) {
    discs = []
    for (const team of [0, 1]) for (const [x, y] of SPOTS) discs.push(body(team ? W - x : x, y, team))
    ball = body(W / 2, H / 2, -1)
    moving = false
    take(starter)
  }

  function take(p) {
    turn = p; aim = null; cpu = null; quiet = 0
    // Keyboard starts on the disc nearest the ball, pointed at it.
    const own = mine(p)
    keys.i = own.indexOf(own.reduce((a, b) => (Math.hypot(a.x - ball.x, a.y - ball.y) < Math.hypot(b.x - ball.x, b.y - ball.y) ? a : b)))
    aimAtBall()
    keys.used = false
  }
  function aimAtBall() { const d = mine(turn)[keys.i]; keys.a = Math.atan2(ball.y - d.y, ball.x - d.x) }

  function flick(d, angle, power) {
    d.vx = Math.cos(angle) * power * MAXV; d.vy = Math.sin(angle) * power * MAXV
    moving = true; aim = null; moveClock = 0
    ctx.audio.synth({ type: 'triangle', from: 220, to: 620, time: 0.12, volume: 0.25 })
    ctx.audio.play('whoosh', { volume: 0.4 + power * 0.4 })
  }

  function hit(a, b, speed) {
    if (speed < 90 || kit.time - lastSound < 0.04) return
    lastSound = kit.time
    const v = clamp(speed / 1500, 0.1, 1), pan = (a.x / W) * 2 - 1
    if (!b) ctx.audio.synth({ type: 'triangle', from: 260, to: 140, time: 0.08, volume: 0.4 * v, pan })
    else if (a.ball || b.ball) ctx.audio.synth({ type: 'sine', from: 420, to: 160, time: 0.11, volume: 0.7 * v, pan })
    else ctx.audio.synth({ type: 'square', from: 1100, to: 700, time: 0.05, volume: 0.18 * v, pan })
    if (b && speed > 700) { kit.burst((a.x + b.x) / 2, (a.y + b.y) / 2, '#ffffff', 10, 300, 6, 0.35); kit.shake(Math.min(14, speed / 130)); ctx.input.rumble(0.4, 30) }
  }

  // The computer imagines a few shots per frame and keeps the best one.
  function thinkStart() { cpu = { left: kit.cpu(CPU).tries, n: 0, best: null, wait: kit.cpu(CPU).wait } }
  function candidate(n) {
    const own = mine(1), d = own[n % own.length]
    const goalY = H / 2 + rand(-GOAL * 0.35, GOAL * 0.35)
    // Aim to strike the ball from the side away from the left goal.
    const gx = 0 - ball.x, gy = goalY - ball.y, gl = Math.hypot(gx, gy) || 1
    const tx = ball.x - gx / gl * (DISC + BALL) * rand(0.6, 1), ty = ball.y - gy / gl * (DISC + BALL) * rand(0.6, 1)
    const wild = n % 7 === 6
    return { disc: discs.indexOf(d), angle: wild ? rand(-Math.PI, Math.PI) : Math.atan2(ty - d.y, tx - d.x) + rand(-0.06, 0.06), power: rand(0.45, 1) }
  }
  function rate(shot) {
    const bodies = all().map(b => ({ ...b }))
    const d = bodies[shot.disc]
    d.vx = Math.cos(shot.angle) * shot.power * MAXV; d.vy = Math.sin(shot.angle) * shot.power * MAXV
    const sim = bodies[bodies.length - 1]
    for (let s = 0; s < 150; s++) {
      const g = physics(bodies, 1 / 50)
      if (g === 1) return 10000 - s
      if (g === 0) return -10000
      if (s > 20 && bodies.every(b => !b.vx && !b.vy)) break
    }
    // Ball near the left goal is good; also leave something between the ball and the right goal.
    const guard = bodies.some(b => b.team === 1 && b.x > sim.x + 40 && Math.abs(b.y - sim.y) < 200) ? 120 : 0
    return (W - sim.x) - Math.abs(sim.y - H / 2) * 0.25 + guard + (Math.abs(sim.x - ball.x) + Math.abs(sim.y - ball.y) > 20 ? 80 : 0)
  }
  function think(dt) {
    if (!cpu) thinkStart()
    for (let i = 0; i < 6 && cpu.left > 0; i++, cpu.left--) {
      const shot = candidate(cpu.n++), score = rate(shot)
      if (!cpu.best || score > cpu.best.score) cpu.best = { ...shot, score }
    }
    if (cpu.left > 0) return
    cpu.wait -= dt
    const b = cpu.best, d = discs[b.disc]
    // Show the computer drawing back, so its move can be read.
    aim = { d, angle: b.angle, power: b.power * clamp(1 - cpu.wait / kit.cpu(CPU).wait, 0, 1) }
    if (cpu.wait <= 0) { const e = kit.cpu(CPU).noise; flick(d, b.angle + rand(-e, e), b.power); cpu = null }
  }

  function keyboard(dt) {
    const own = mine(turn)
    const s = kit.stick(turn)
    if (kit.pressed(turn, 'b')) { keys.i = (keys.i + 1) % own.length; aimAtBall(); keys.used = true; ctx.audio.play('click') }
    if (s.x || s.y) {
      // Left and right turn the aim; up and down set the strength.
      const i = ctx.input, ax = i.axis(turn ? 'p2x' : 'p1x') + (kit.solo ? i.axis('p2x') : 0), ay = i.axis(turn ? 'p2y' : 'p1y') + (kit.solo ? i.axis('p2y') : 0)
      keys.a += clamp(ax, -1, 1) * dt * (kit.down(turn, 'b') ? 0.4 : 1.7)
      keys.power = clamp(keys.power - clamp(ay, -1, 1) * dt * 0.8, 0.15, 1)
      keys.used = true
    }
    if (kit.pressed(turn, 'a')) flick(own[keys.i], keys.a, keys.power)
  }

  function update(dt) {
    for (const b of all()) { b.px = b.x; b.py = b.y }
    if (moving) {
      moveClock += dt
      for (let i = 0; i < 4; i++) {
        const s = physics(all(), dt / 4, hit)
        if (s >= 0) return goal(s)
      }
      quiet = all().every(b => !b.vx && !b.vy) ? quiet + dt : 0
      if (quiet > 0.25 || moveClock > 9) { for (const b of all()) b.vx = b.vy = 0; moving = false; take(1 - turn) }
    } else if (kit.isCpu(turn)) think(dt)
    else keyboard(dt)
  }

  function goal(p) {
    moving = false
    kit.score(p, 'Goal!')
    const x = p ? EDGE : W - EDGE
    kit.burst(x, H / 2, COLORS[p].main, 90, 1100, 13, 1); kit.burst(x, H / 2, '#ffffff', 40, 700, 8, 0.8)
    kit.shake(26); ctx.audio.play('bighit')
  }

  // Drag back from one of your discs and let go.
  function down(_, v) {
    if (kit.phase !== 'play' || moving || kit.isCpu(turn)) return
    let best = null, bd = DISC * 2.2
    for (const d of mine(turn)) { const dist = Math.hypot(d.x - v.x, d.y - v.y); if (dist < bd) { best = d; bd = dist } }
    if (best) aim = { d: best, id: v.id, angle: 0, power: 0 }
  }
  function move(_, v) {
    if (!aim || aim.id !== v.id) return
    const dx = aim.d.x - v.x, dy = aim.d.y - v.y
    aim.angle = Math.atan2(dy, dx); aim.power = clamp((Math.hypot(dx, dy) - 30) / PULL, 0, 1)
  }
  function up(_, v, cancelled) {
    if (!aim || aim.id !== v.id) return
    move(_, v)
    if (!cancelled && kit.phase === 'play' && aim.power > 0.08) flick(aim.d, aim.angle, aim.power)
    aim = null
  }

  function background(g) {
    g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.roundRect(-8, 12, W + 16, H + 10, 40); g.fill()
    g.fillStyle = '#2b3a55'; g.beginPath(); g.roundRect(-6, -6, W + 12, H + 12, 36); g.fill()
    for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#17603a' : '#1a6b41'; g.fillRect(EDGE + i * (W - 2 * EDGE) / 12, EDGE, (W - 2 * EDGE) / 12 + 1, H - 2 * EDGE) }
    for (let i = 0; i < 2600; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.1)'; g.fillRect(rand(EDGE, W - EDGE), rand(EDGE, H - EDGE), 3, 7) }
    for (const [x, y] of [[0, 0], [W, 0], [0, H], [W, H]]) {
      const l = g.createRadialGradient(x, y, 0, x, y, 800)
      l.addColorStop(0, 'rgba(255,250,220,.16)'); l.addColorStop(1, 'rgba(255,250,220,0)')
      g.fillStyle = l; g.fillRect(EDGE, EDGE, W - 2 * EDGE, H - 2 * EDGE)
    }
    g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 6
    g.strokeRect(EDGE + 14, EDGE + 14, W - 2 * EDGE - 28, H - 2 * EDGE - 28)
    g.beginPath(); g.moveTo(W / 2, EDGE + 14); g.lineTo(W / 2, H - EDGE - 14); g.stroke()
    g.beginPath(); g.arc(W / 2, H / 2, 150, 0, 7); g.stroke()
    for (const p of [0, 1]) {
      const x = p ? W - EDGE - 14 - 200 : EDGE + 14
      g.strokeRect(x, H / 2 - 260, 200, 520)
      g.fillStyle = '#05080d'; g.fillRect(p ? W - EDGE : -2, TOP, EDGE + 2, GOAL)
      g.save(); g.beginPath(); g.rect(p ? W - EDGE : -2, TOP, EDGE + 2, GOAL); g.clip()
      g.strokeStyle = COLORS[p].soft; g.lineWidth = 2
      for (let y = TOP - 40; y < BOTTOM + 40; y += 16) { g.beginPath(); g.moveTo(-4, y); g.lineTo(W + 4, y + 60); g.moveTo(-4, y + 60); g.lineTo(W + 4, y); g.stroke() }
      g.restore()
      g.fillStyle = COLORS[p].main
      for (const y of [TOP, BOTTOM]) { g.beginPath(); g.arc(p ? W - EDGE : EDGE, y, 14, 0, 7); g.fill() }
      g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 6
    }
  }

  const circle = (g, x, y, r, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill() }

  function draw(g, a) {
    for (const p of kit.phase === 'menu' ? [] : [0, 1]) { g.globalAlpha = 0.55; kit.text(String(kit.scores[p]), W / 2 + (p ? 270 : -270), H / 2, p, 160, COLORS[p].main); g.globalAlpha = 1 }
    const yourGo = kit.phase === 'play' && !moving
    const pulse = 0.5 + 0.5 * Math.sin(kit.time * 5)
    for (const d of discs) {
      const x = lerp(d.px, d.x, a), y = lerp(d.py, d.y, a), c = COLORS[d.team]
      if (yourGo && d.team === turn && kit.quality.level >= 1) { g.globalAlpha = 0.35 + 0.3 * pulse; g.drawImage(glow[turn], x - DISC * 1.9, y - DISC * 1.9, DISC * 3.8, DISC * 3.8); g.globalAlpha = 1 }
      circle(g, x + 7, y + 11, d.r, 'rgba(0,0,0,.4)')
      circle(g, x, y, d.r, c.deep); circle(g, x, y - 4, d.r * 0.9, c.main); circle(g, x, y - 6, d.r * 0.66, '#f4f8ff'); circle(g, x, y - 6, d.r * 0.5, c.deep)
      circle(g, x - d.r * 0.3, y - d.r * 0.5, d.r * 0.12, 'rgba(255,255,255,.9)')
    }
    const bx = lerp(ball.px, ball.x, a), by = lerp(ball.py, ball.y, a), spin = (bx + by) / BALL
    circle(g, bx + 6, by + 9, BALL, 'rgba(0,0,0,.4)')
    circle(g, bx, by, BALL, '#f7f7fb')
    for (let i = 0; i < 5; i++) { const t = spin + i * Math.PI * 0.4; circle(g, bx + Math.cos(t) * BALL * 0.66, by + Math.sin(t) * BALL * 0.66, BALL * 0.2, '#222a3a') }
    circle(g, bx, by, BALL * 0.3, '#222a3a')

    const keyAim = yourGo && !aim && !kit.isCpu(turn) && ctx.input.device !== 'touch' && !kit.pointersOf(0).length
    const shown = aim || (keyAim ? { d: mine(turn)[keys.i], angle: keys.a, power: keys.power } : null)
    if (shown && !moving && shown.power > 0.05) {
      const { d, angle, power } = shown, c = Math.cos(angle), s = Math.sin(angle)
      const len = 90 + power * 320
      for (let i = 0; i < 9; i++) { const t = DISC + 14 + (len - DISC) * i / 9; circle(g, d.x + c * t, d.y + s * t, 9 - i * 0.6, i / 9 < power ? '#ffd166' : '#ffffff') }
      g.strokeStyle = power > 0.85 ? '#ff6b4a' : '#ffd166'; g.lineWidth = 9
      g.beginPath(); g.arc(d.x, d.y, DISC + 14, -Math.PI / 2, -Math.PI / 2 + power * Math.PI * 2); g.stroke()
    }
    if (yourGo) {
      const who = kit.isCpu(turn) ? 'Computer’s turn' : kit.solo ? 'Your turn' : `${COLORS[turn].name}’s turn`
      const at = kit.facing ? [turn ? W - 290 : 290, H / 2] : [turn ? W * 0.75 : W * 0.25, 75]
      kit.text(who, at[0], at[1], turn, 46, COLORS[turn].main)
    }
  }

  return { background, draw, update, reset, down, move, up }
}

export default {
  id: 'flick-footy', saveVersion: 1, newSave: duelSave, describe: describeDuel, controls: duelControls(),
  async create(ctx) {
    ctx.audio.song(SONG)
    return createDuel(ctx, {
      title: 'Flick Football',
      how: {
        touch: 'Take turns. Drag back from one of your discs and let go to flick it into the ball.',
        keys: 'Take turns. Turn the aim with left and right, set strength with up and down, flick with Space or Enter. G or period picks another disc. The mouse works too.',
      },
      table: { w: W, h: H }, toWin: 3, rivals: ['Shinpad', 'Lobber', 'Curler', 'Volley', 'The Gaffer'], build,
    })
  },
}
