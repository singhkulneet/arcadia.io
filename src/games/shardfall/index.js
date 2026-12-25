// Shardfall: break a glass mosaic with a ball of light. Twist: tap just as the ball meets the paddle
// to "surge", and it burns straight through the glass for a moment.
// The eighteen panels are the windows of a dark cathedral, six to a wing. The last window of each wing
// is kept by a warden, a glass eye that drifts under the panes and drops shards on the paddle.
import { clamp, rng, roundRect, createStage, createFx, createHud, createMenus, gestures, bestWatch, glow, offscreen, bestLine, record, topScore } from '../arcade-kit/kit.js'

const W = 640, H = 380, COLS = 12, BW = 52, BH = 20, BX = 8, BY = 34, PY = 352, R = 6

// 1-3 glass by strength, s steel, p prism (splits the ball), b burster, . empty
const LEVELS = [
  ['............', '.1111111111.', '.111p11p111.', '.1111111111.', '............'],
  ['.....22.....', '....1111....', '...11pp11...', '..11111111..', '.2222222222.'],
  ['11.11..11.11', '22.22..22.22', '11.1b..b1.11', '22.22..22.22', '11.11..11.11'],
  ['p..........p', '222222222222', '............', '1111b11b1111', '............', '222222222222'],
  ['...333333...', '..31111113..', '.3111pp1113.', '..31111113..', '...3bbbb3...'],
  ['1s1s1s1s1s1s', '222222222222', '1p11111111p1', 's1.s1ss1s.1s', '111111111111'],
  ['2..2..2..2..', '.2..2..2..2.', '..b..p..b..p', '...2..2..2..', '2..2..2..2..', '.1..1..1..1.'],
  ['333333333333', '3..........3', '3.11b11b11.3', '3.1pppppp1.3', '3..........3', '3333....3333'],
  ['.ss......ss.', '.22222b2222.', '.11111111111', 's1p111111p1s', '.11111111111', '.22222b2222.'],
  ['.....33.....', '....3223....', '...32bb23...', '..321pp123..', '.3211111123.', '321111111123'],
  ['b1111111111b', '1s22222222s1', '12s333333s21', '123s2pp2s321', '12333ss33321'],
  ['333333333333', '2p22b22b22p2', 's.s.s..s.s.s', '222222222222', '1p11b11b11p1', '222222222222'],
  ['.....pp.....', '...221122...', '.2211bb1122.', '221133331122', '.2211bb1122.', '...221122...', '.....pp.....'],
  ['3333....3333', '3bb3....3bb3', '3333....3333', '....1pp1....', '2222....2222', '2bb2....2bb2', '2222....2222'],
  ['1..........1', '21........12', '321..pp..123', 's321.bb.123s', '.s32111123s.', '..s322223s..'],
  ['.b.b.b.b.b.b', '333333333333', '............', 'b.b.b.b.b.b.', '222222222222', '............', '1p11p11p11p1'],
  ['ss33333333ss', 's3222222223s', '321111111123', '321pbbbbp123', '321111111123', 's3222222223s'],
  ['p1b1p11p1b1p', '333333333333', '3s3s3ss3s3s3', '333333333333', 'p1b1p11p1b1p'],
]
function layout(n) {
  if (n < LEVELS.length) return LEVELS[n]
  const r = rng(n * 911)
  return Array.from({ length: 5 + Math.floor(r() * 3) }, () => {
    const half = Array.from({ length: 6 }, () => { const x = r(); return x < 0.18 ? '.' : x < 0.5 ? '1' : x < 0.7 ? '2' : x < 0.83 ? '3' : x < 0.88 ? 's' : x < 0.94 ? 'p' : 'b' }).join('')
    return half + [...half].reverse().join('')
  })
}

const GLASS = { 1: '#4fd8ff', 2: '#a57bff', 3: '#ff6fae', s: '#8d9bb0', p: '#ffffff', b: '#ffa63d' }
const POWERS = { wide: ['#63e6a2', 'W', 'Wide paddle'], multi: ['#ffd34d', '×3', 'Three balls'], slow: ['#7fb8ff', '≈', 'Slow ball'], catch: ['#d58bff', 'C', 'Catch'], net: ['#4ff0e0', '‾', 'Safety net'], life: ['#ff6b7d', '♥', 'Extra life'], blast: ['#ff9a4d', '↑', 'Blaster'] }
// rally: how many paddle hits keep quickening the ball. eye: the warden's strength. shard: seconds between its shots.
const MODE = [
  { lives: 5, speed: 235, paddle: 104, drop: 0.2, window: 0.2, net: true, rally: 6, eye: 5, shard: 3.4 },
  { lives: 3, speed: 300, paddle: 84, drop: 0.13, window: 0.14, net: false, rally: 10, eye: 8, shard: 2.4 },
  { lives: 2, speed: 365, paddle: 68, drop: 0.09, window: 0.1, net: false, rally: 14, eye: 11, shard: 1.7 },
]
const WINGS = [
  { name: 'The Nave', sky: ['#0b0f24', '#2a1240'], hue: 265, line: 'The great windows went dark long ago. Wake them, pane by pane.' },
  { name: 'The Cloister', sky: ['#06171c', '#0f3a3c'], hue: 165, line: 'Moss on the sills, and something watching from the glass.' },
  { name: 'The Spire', sky: ['#1c0d0a', '#47211c'], hue: 22, line: 'The last windows, nearest the bell. The wardens will not give them up.' },
]
const wingOf = n => WINGS[Math.floor(n / 6) % 3]
const guarded = n => n % 6 === 5
const SONG = { bpm: 104, bars: 4, tracks: [
  { wave: 'triangle', volume: 0.11, decay: 0.4, notes: 'A2 - - A3 - - E3 - F2 - - F3 - - C3 - C3 - - C4 - - G3 - G2 - - G3 - - B2 -' },
  { wave: 'sine', volume: 0.07, decay: 0.5, notes: '- - E5 - - - C5 - - - A4 - - - C5 - - - G5 - - - E5 - - - D5 - B4 - - -' },
], drums: { kick: 'x.......x.......', hat: '..x...x...x...xx' } }

export default {
  id: 'shardfall', saveVersion: 1,
  newSave: () => ({ level: 0, score: 0, lives: 0, diff: '', reached: 0, best: {} }),
  describe: d => `Panel ${d.level + 1}, best ${topScore(d)}`,
  controls: {
    sets: {
      play: {
        touches: true,
        actions: { launch: { keys: ['Space', 'ArrowUp', 'KeyW', 'Enter'], pad: ['A'], label: 'Launch and surge' } },
        axes: { move: { neg: ['ArrowLeft', 'KeyA'], pos: ['ArrowRight', 'KeyD'], pad: 'LX', label: 'Move paddle' } },
        touch: {},
      },
      menu: { ui: true },
    },
    start: 'menu',
  },
  async create(ctx) {
    const mode = ctx.difficulty.mix(MODE), data = ctx.save.data
    let bricks = [], balls = [], drops = [], paddle = { x: W / 2, px: W / 2, w: mode.paddle, v: 0 }
    let level = 0, score = 0, lives = mode.lives, combo = 0, playing = false, left = 0
    let bolts = [], reload = 0, lost_ = 0, beaten = () => false
    let timers = { wide: 0, slow: 0, catch: 0, blast: 0, crack: 0 }, net = false, surge = -1, flash = 0, clock = 0
    let rally = 0, warden = null, shots = [], rings = [], squash = 0, painted = WINGS[0], bot = 0

    const stage = createStage(ctx, W, H, { paint: (g, view, st) => {
      const wing = painted
      const bg = g.createLinearGradient(0, 0, 0, view.h); bg.addColorStop(0, wing.sky[0]); bg.addColorStop(1, wing.sky[1])
      g.fillStyle = bg; g.fillRect(0, 0, view.w, view.h)
      const r = rng(5)
      for (let i = 0; i < 26; i++) { // great dim shards of a broken window
        const x = r() * view.w, y = r() * view.h, s = 30 + r() * 130
        g.fillStyle = `hsla(${wing.hue - 60 + r() * 120},70%,60%,${0.025 + r() * 0.04})`
        g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s * (0.2 + r() * 0.6), y + s * r()); g.lineTo(x - s * (0.2 + r() * 0.6), y + s * (0.2 + r() * 0.5)); g.fill()
      }
      g.translate(st.ox, st.oy); g.scale(st.s, st.s)
      g.fillStyle = 'rgba(4,6,16,.55)'; roundRect(g, -4, -4, W + 8, H + 8, 14); g.fill()
      g.strokeStyle = 'rgba(160,190,255,.28)'; g.lineWidth = 2; g.stroke()
      // the dark rose window this wing is named for, behind the panes
      g.save(); roundRect(g, 0, 0, W, H, 10); g.clip()
      const cx = W / 2, cy = 150
      for (let ring = 0; ring < 3; ring++) {
        const n = 8 + ring * 8, r0 = 34 + ring * 52, r1 = r0 + 46
        for (let i = 0; i < n; i++) {
          const a0 = i / n * 6.2832, a1 = (i + 1) / n * 6.2832, mid = (a0 + a1) / 2
          g.beginPath(); g.moveTo(cx + Math.cos(a0) * r0, cy + Math.sin(a0) * r0)
          g.quadraticCurveTo(cx + Math.cos(mid) * (r1 + 14), cy + Math.sin(mid) * (r1 + 14), cx + Math.cos(a1) * r0, cy + Math.sin(a1) * r0); g.closePath()
          g.fillStyle = `hsla(${wing.hue + (i % 4) * 18 - ring * 14},65%,${42 + (i % 3) * 8}%,${0.05 + r() * 0.05})`; g.fill()
          g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1.5; g.stroke()
        }
      }
      g.fillStyle = `hsla(${wing.hue},70%,70%,.1)`; g.beginPath(); g.arc(cx, cy, 30, 0, 7); g.fill()
      const fall = g.createLinearGradient(0, 0, 0, H); fall.addColorStop(0, `hsla(${wing.hue},80%,70%,.07)`); fall.addColorStop(1, 'rgba(0,0,0,0)')
      g.fillStyle = fall; g.beginPath(); g.moveTo(cx - 60, 0); g.lineTo(cx + 60, 0); g.lineTo(cx + 250, H); g.lineTo(cx - 250, H); g.fill()
      g.restore()
    } })
    const fx = createFx(ctx), hud = createHud(ctx), menus = createMenus(ctx)

    const tiles = {}
    function tile(type, hp) { // a bevelled pane, drawn once per look
      const key = type + hp
      if (tiles[key]) return tiles[key]
      const c = offscreen(BW * 3, BH * 3), g = c.getContext('2d'); g.scale(3, 3)
      const col = GLASS[type === 'n' ? hp : type]
      roundRect(g, 1, 1, BW - 2, BH - 2, 4); g.fillStyle = col; g.fill()
      const sh = g.createLinearGradient(0, 0, 0, BH); sh.addColorStop(0, 'rgba(255,255,255,.55)'); sh.addColorStop(0.45, 'rgba(255,255,255,.05)'); sh.addColorStop(1, 'rgba(0,0,30,.45)')
      g.fillStyle = sh; g.fill()
      g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1; g.stroke()
      g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.moveTo(8, 2); g.lineTo(20, 2); g.lineTo(10, BH - 2); g.lineTo(2, BH - 2); g.fill()
      if (type === 's') { g.fillStyle = '#e8eef8'; for (const x of [8, BW - 8]) { g.beginPath(); g.arc(x, BH / 2, 2, 0, 7); g.fill() } }
      if (type === 'p') ['#ff5f6d', '#ffd34d', '#4fe08a', '#4fb4ff'].forEach((c2, i) => { g.fillStyle = c2; g.globalAlpha = 0.75; g.beginPath(); g.moveTo(BW / 2, 3); g.lineTo(8 + i * 9, BH - 3); g.lineTo(17 + i * 9, BH - 3); g.fill() })
      if (type === 'b') { g.fillStyle = '#3a1800'; g.beginPath(); g.arc(BW / 2, BH / 2, 5.5, 0, 7); g.fill(); g.fillStyle = '#ffe9a8'; g.beginPath(); g.arc(BW / 2, BH / 2, 2.5, 0, 7); g.fill() }
      return (tiles[key] = c)
    }

    function build() {
      bricks = []; left = 0
      layout(level).forEach((row, y) => [...row].forEach((c, x) => {
        if (c === '.') return
        const type = c >= '1' && c <= '3' ? 'n' : c
        bricks.push({ cx: x, cy: y, x: BX + x * BW, y: BY + y * BH, type, hp: type === 'n' ? +c : 1, max: type === 'n' ? +c : 1, glint: 0, in: -(x + y) * 0.03 })
        if (type !== 's') left++
      }))
      const wing = wingOf(level), rows = layout(level).length
      if (wing !== painted) { painted = wing; stage.repaint() }
      // The last window of each wing has a keeper, drifting in the open air under the panes.
      warden = guarded(level) ? { x: W / 2, y: BY + rows * BH + 44, home: BY + rows * BH + 44, hp: mode.eye, max: mode.eye, t: 0, cool: mode.shard, hurt: 0, r: 21 } : null
      if (warden) left++
      fx.banner(W / 2, H * 0.62, warden ? 'The warden wakes' : level % 6 === 0 && level < 18 ? wing.name : `Panel ${level + 1}`,
        level === 0 ? 'Tap as the ball lands to surge' : warden ? 'Strike the eye. Shards crack the paddle' : level % 6 === 0 && level < 18 ? `Window ${level + 1} of 18` : '', warden ? '#ff9a8a' : '#ffe08a')
      drops = []; balls = []; timers = { wide: 0, slow: 0, catch: 0, blast: 0, crack: 0 }; net = mode.net; combo = 0; bolts = []; lost_ = 0; shots = []; rings = []
      serve()
    }
    function serve() { rally = 0; balls.push({ x: paddle.x, y: PY - R - 1, px: paddle.x, py: PY - R - 1, vx: 0, vy: 0, held: true, off: 0, fire: 0, trail: [], sore: 0 }) }
    // A long rally quickens the ball a little with every return, as far as the difficulty allows.
    const speed = () => mode.speed * (1 + Math.min(level, 20) * 0.015) * (1 + Math.min(rally, mode.rally) * 0.022) * (timers.slow > 0 ? 0.72 : 1)
    const ring = (x, y, color, size = 26) => { if (rings.length < 24) rings.push({ x, y, color, size, t: 0 }) }

    function launch(b) {
      const a = b.off / (paddle.w / 2) * 0.9 + (Math.random() - 0.5) * 0.25
      b.held = false; b.vx = Math.sin(a) * speed(); b.vy = -Math.cos(a) * speed()
      ctx.audio.play('jump')
    }
    function action() {
      const held = balls.filter(b => b.held)
      if (held.length) held.forEach(launch)
      else surge = mode.window
    }

    function damage(k, fire) {
      if (k.type === 's' && !fire) { k.glint = 0.3; ctx.audio.synth({ type: 'square', from: 1400, time: 0.05, volume: 0.07 }); return }
      k.hp = fire ? 0 : k.hp - 1
      const mx = k.x + BW / 2, my = k.y + BH / 2, col = GLASS[k.type === 'n' ? Math.max(1, k.hp || 1) : k.type]
      if (k.hp > 0) { k.glint = 0.25; fx.burst(mx, my, col, 5, { speed: 80 }); ctx.audio.synth({ type: 'triangle', from: 500 + k.hp * 90, time: 0.09, volume: 0.16 }); return }
      bricks.splice(bricks.indexOf(k), 1)
      if (k.type !== 's') left--
      combo++
      const pts = 10 * Math.min(10, 1 + Math.floor(combo / 4))
      score += pts
      fx.burst(mx, my, col, 14); fx.word(mx, my, '+' + pts, col, 11); ring(mx, my, col)
      ctx.audio.synth({ type: 'sine', from: 620 * 2 ** (Math.min(combo, 24) / 12), time: 0.14, volume: 0.18 })
      ctx.audio.synth({ noise: 1, time: 0.07, volume: 0.14, filter: 6000, filterType: 'highpass' })
      if (k.type === 'p') { split(mx, my, 2); fx.word(mx, my - 14, 'Split!', '#ffffff', 14) }
      if (k.type === 'b') {
        fx.shake(0.55); fx.burst(mx, my, '#ffa63d', 30, { speed: 240 }); ctx.audio.play('explode', { volume: 0.5 }); flash = 0.25
        bricks.filter(o => Math.abs(o.cx - k.cx) <= 1 && Math.abs(o.cy - k.cy) <= 1).forEach(o => bricks.includes(o) && damage(o, true))
      }
      if (k.type !== 'b' && Math.random() < mode.drop) {
        const names = Object.keys(POWERS).filter(n => n !== 'life' || Math.random() < 0.25)
        drops.push({ x: mx, y: my, kind: names[Math.floor(Math.random() * names.length)] })
      }
    }
    function split(x, y, n) {
      for (let i = 0; i < n && balls.length < 8; i++) {
        const a = (Math.random() - 0.5) * 1.8
        balls.push({ x, y, px: x, py: y, vx: Math.sin(a) * speed(), vy: -Math.cos(a) * speed() * (i % 2 ? -1 : 1), held: false, off: 0, fire: 0, trail: [], sore: 0 })
      }
    }
    function take(kind) {
      const [col, , name] = POWERS[kind]
      fx.word(paddle.x, PY - 24, name, col, 15); ctx.audio.play('power', { volume: 0.6 })
      if (kind === 'wide') timers.wide = 14
      else if (kind === 'slow') timers.slow = 9
      else if (kind === 'catch') timers.catch = 12
      else if (kind === 'blast') { timers.blast = 8; reload = 0 }
      else if (kind === 'net') net = true
      else if (kind === 'life') lives++
      else { const b = balls[0]; if (b) { if (b.held) launch(b); split(b.x, b.y, 2) } }
    }

    function strike(n) { // the warden takes n blows
      const w = warden
      w.hp -= n; w.hurt = 0.22
      fx.burst(w.x, w.y, '#ffd0c8', 10, { speed: 130 }); ring(w.x, w.y, '#ff9a8a', 40)
      ctx.audio.synth({ type: 'triangle', from: 300 + (w.max - w.hp) * 40, to: 140, time: 0.16, volume: 0.3 })
      if (w.hp > 0) return
      warden = null; left--
      const pts = 500 * (Math.floor(level / 6) % 3 + 1)
      score += pts; data.wardens = (data.wardens || 0) + 1
      fx.word(w.x, w.y - 26, `Warden shattered +${pts}`, '#ffe27a', 18)
      fx.burst(w.x, w.y, '#ff9a8a', 40, { speed: 260 }); fx.burst(w.x, w.y, '#ffffff', 24, { speed: 170 }); fx.shake(0.8); flash = 0.3
      ctx.audio.play('explode', { volume: 0.6 }); ctx.input.rumble(0.9, 220)
      shots = []
      drops.push({ x: w.x - 30, y: w.y, kind: 'wide' }, { x: w.x + 30, y: w.y, kind: 'multi' })
    }
    function wardenStep(dt) {
      const w = warden
      w.t += dt; w.hurt -= dt
      w.x = W / 2 + Math.sin(w.t * 0.7) * (W / 2 - 70); w.y = w.home + Math.sin(w.t * 1.9) * 9
      if ((w.cool -= dt) <= 0 && balls.some(b => !b.held)) {
        w.cool = mode.shard * (0.8 + Math.random() * 0.4)
        shots.push({ x: w.x, y: w.y + w.r, vy: 150 + ctx.difficulty.t * 35 })
        ctx.audio.synth({ type: 'sawtooth', from: 520, to: 180, time: 0.14, volume: 0.1, filter: 1600 })
      }
    }

    function moveBall(b, dt) {
      b.px = b.x; b.py = b.y
      if (b.held) { b.x = paddle.x + b.off; b.y = PY - R - 1; return }
      // keep the ball at the current speed and never close to flat
      const v = speed()
      let ux = b.vx / Math.hypot(b.vx, b.vy), uy = b.vy / Math.hypot(b.vx, b.vy)
      if (Math.abs(uy) < 0.28) { uy = 0.28 * (uy < 0 ? -1 : 1); ux = Math.sign(ux || 1) * Math.sqrt(1 - uy * uy) }
      b.vx = ux * v; b.vy = uy * v
      const steps = Math.ceil(v * dt / 4)
      for (let i = 0; i < steps; i++) {
        b.x += b.vx * dt / steps; b.y += b.vy * dt / steps
        if (b.x < R) { b.x = R; b.vx = Math.abs(b.vx); wall() }
        if (b.x > W - R) { b.x = W - R; b.vx = -Math.abs(b.vx); wall() }
        if (b.y < R) { b.y = R; b.vy = Math.abs(b.vy); wall() }
        for (const k of bricks) {
          const dx = b.x - clamp(b.x, k.x, k.x + BW), dy = b.y - clamp(b.y, k.y, k.y + BH)
          if (dx * dx + dy * dy >= R * R) continue
          const through = b.fire > 0 && k.type !== 's'
          if (!through) {
            const ox = Math.min(b.x + R - k.x, k.x + BW - b.x + R), oy = Math.min(b.y + R - k.y, k.y + BH - b.y + R)
            if (ox < oy) { b.vx = Math.abs(b.vx) * (b.x < k.x + BW / 2 ? -1 : 1); b.x += Math.sign(b.vx) * ox }
            else { b.vy = Math.abs(b.vy) * (b.y < k.y + BH / 2 ? -1 : 1); b.y += Math.sign(b.vy) * oy }
          }
          damage(k, b.fire > 0 && k.type !== 's')
          break
        }
        if (warden && b.sore <= 0) {
          const dx = b.x - warden.x, dy = b.y - warden.y, d = Math.hypot(dx, dy), reach = R + warden.r
          if (d < reach) {
            const nx = d ? dx / d : 0, ny = d ? dy / d : 1, vn = b.vx * nx + b.vy * ny
            if (vn < 0) { b.vx -= 2 * vn * nx; b.vy -= 2 * vn * ny }
            b.x = warden.x + nx * reach; b.y = warden.y + ny * reach; b.sore = 0.12
            strike(b.fire > 0 ? 2 : 1)
          }
        }
        if (b.vy > 0 && b.y + R >= PY && b.y + R <= PY + 12 && Math.abs(b.x - paddle.x) <= paddle.w / 2 + R) {
          b.y = PY - R; combo = 0; rally++; squash = 0.14
          const off = clamp((b.x - paddle.x) / (paddle.w / 2), -1, 1), a = clamp(off * 1.05 + paddle.v * 0.00035, -1.25, 1.25)
          b.vx = Math.sin(a) * v; b.vy = -Math.cos(a) * v
          fx.burst(b.x, PY, '#bfe4ff', 5, { speed: 70 }); ring(b.x, PY, '#bfe4ff', 18)
          if (surge > 0) { b.fire = 1.3; surge = -1; fx.word(b.x, PY - 22, 'Surge!', '#ffd34d', 18); fx.shake(0.3); ctx.audio.play('whoosh') }
          if (timers.catch > 0) { b.held = true; b.off = b.x - paddle.x }
          ctx.audio.synth({ type: 'triangle', from: 330 * 2 ** (Math.min(rally, mode.rally) / 24), to: 440 * 2 ** (Math.min(rally, mode.rally) / 24), time: 0.08, volume: 0.25 })
          return
        }
        if (net && b.vy > 0 && b.y > H - 8) { b.y = H - 8; b.vy = -Math.abs(b.vy); net = false; fx.burst(b.x, H - 6, '#4ff0e0', 18); ctx.audio.play('land') }
      }
    }
    function wall() { ctx.audio.synth({ type: 'sine', from: 260, time: 0.05, volume: 0.12 }) }

    function checkpoint() {
      data.level = level; data.score = score; data.lives = lives; data.diff = ctx.difficulty.id
      data.reached = Math.max(data.reached, level)
      record(data, ctx, score); ctx.save.commit()
    }
    function begin(n, keep) {
      level = n; score = keep ? data.score : 0; lives = keep ? Math.max(1, data.lives) : mode.lives
      paddle.w = mode.paddle; fx.clear(); beaten = bestWatch(data, ctx); build(); playing = true; ctx.audio.song(SONG)
    }
    function home() {
      playing = false
      const resume = data.diff === ctx.difficulty.id && data.lives > 0 && (data.level > 0 || data.score > 0)
      menus.show({
        title: 'Shardfall', text: 'Relight the eighteen windows of a dark cathedral. Drag or use the arrows to move. Tap, or press Space, just as the ball lands to surge through panes.',
        stats: `${bestLine(data, ctx)}${data.reached ? ` · ${Math.min(18, data.reached)} of 18 windows lit` : ''}`,
        buttons: [
          resume && { label: `Continue: panel ${data.level + 1}`, sub: `${data.score} points, ${data.lives} lives`, primary: true, run: () => begin(data.level, true) },
          { label: 'New run', primary: !resume, run: () => begin(0, false) },
          !resume && data.reached > 0 && { label: `Start at panel ${data.reached + 1}`, run: () => begin(data.reached, false) },
        ].filter(Boolean),
      })
    }
    function cleared() {
      playing = false
      const bonus = lives * 100
      score += bonus; level++; checkpoint(); ctx.audio.play('win')
      fx.confetti(W)
      const wing = wingOf(level), done = level === 18, opens = level % 6 === 0 && level < 18
      menus.show({
        title: done ? 'The cathedral shines' : opens ? `${wingOf(level - 1).name} is lit` : 'Panel cleared',
        text: done ? 'All eighteen windows burn with colour again. Beyond them the echo panels go on for as long as you can.' : opens ? `Next, ${wing.name.toLowerCase()}. ${wing.line}` : '',
        stars: Math.max(1, 3 - lost_), stats: `${score} points, including ${bonus} for lives`, buttons: [{ label: `Panel ${level + 1}`, primary: true, run: () => { build(); playing = true } }] })
    }
    function lost() {
      playing = false; data.lives = 0; const best = record(data, ctx, score); ctx.save.commit(); ctx.audio.play('lose')
      const at = level
      menus.show({ title: best ? 'New best!' : 'Out of light', stats: `${score} points on panel ${at + 1}`, buttons: [
        { label: `Retry panel ${at + 1}`, primary: true, run: () => begin(at, false) }, { label: 'Start over', run: () => begin(0, false) }] })
    }

    let lastX = 0, finger = null, travel = 0
    const fingers = gestures(ctx, {
      down: p => { if (!playing) return; lastX = p.x; finger = p.id; travel = 0; if (!balls.some(b => b.held)) surge = mode.window },
      move: p => {
        if (!playing || p.id !== finger) return
        const dx = (p.x - lastX) / stage.s; lastX = p.x; travel += Math.abs(dx)
        paddle.x += dx * 1.35
      },
      up: p => { if (playing && p.id === finger && travel < 12) balls.filter(b => b.held).forEach(launch) },
    })

    function update(dt) {
      clock += dt; fx.update(dt)
      if (!playing) return
      const before = paddle.px = paddle.x
      paddle.x += ctx.input.axis('move') * 520 * dt
      if (ctx.input.pressed('launch')) action()
      fingers()
      if (__DEV__ && bot) { // a clumsy player for the tests: late, slow and never quite under the ball
        const b = balls.filter(b => !b.held).sort((p, q) => q.y - p.y)[0]
        if (b) paddle.x += clamp(b.x + Math.sin(clock * 1.3) * paddle.w * bot - paddle.x, -300 * dt, 300 * dt)
        else if (clock % 1 < dt) balls.forEach(launch)
      }
      surge -= dt; flash -= dt; squash -= dt
      for (const k in timers) timers[k] -= dt
      for (const r of rings) r.t += dt
      rings = rings.filter(r => r.t < 0.35)
      if (warden) wardenStep(dt)
      for (const s of shots) {
        s.y += s.vy * dt
        if (s.y > PY && s.y < PY + 14 && Math.abs(s.x - paddle.x) < paddle.w / 2 + 4) { // a shard cracks the paddle for a while; it never costs a life
          s.y = 999; timers.crack = 5; fx.burst(s.x, PY, '#ff9a8a', 12); fx.word(paddle.x, PY - 24, 'Cracked!', '#ff9a8a', 14); fx.shake(0.3); ctx.audio.play('hit', { volume: 0.6 }); ctx.input.rumble(0.5, 90)
        }
      }
      shots = shots.filter(s => s.y < H + 10)
      paddle.w += (mode.paddle * (timers.wide > 0 ? 1.55 : 1) * (timers.crack > 0 ? 0.72 : 1) - paddle.w) * 0.2
      paddle.x = clamp(paddle.x, paddle.w / 2, W - paddle.w / 2)
      paddle.v = (paddle.x - before) / dt
      if (timers.blast > 0 && (reload -= dt) <= 0 && !balls.some(b => b.held)) {
        reload = 0.38
        bolts.push({ x: paddle.x - paddle.w / 2 + 9, y: PY }, { x: paddle.x + paddle.w / 2 - 9, y: PY })
        ctx.audio.synth({ type: 'square', from: 900, to: 320, time: 0.07, volume: 0.06 })
      }
      for (const s of bolts) {
        s.y -= 430 * dt
        const k = bricks.find(k => s.x >= k.x && s.x < k.x + BW && s.y >= k.y && s.y < k.y + BH)
        if (k) { s.y = -99; damage(k, false) }
        else if (warden && Math.hypot(s.x - warden.x, s.y - warden.y) < warden.r + 3) { s.y = -99; strike(1) }
      }
      bolts = bolts.filter(s => s.y > 0)
      if (beaten(score)) { fx.word(W / 2, H * 0.55, 'New best!', '#ffe27a', 24); ctx.audio.play('power', { volume: 0.5 }) }
      for (const b of balls) {
        b.fire -= dt; b.sore -= dt; moveBall(b, dt)
        b.trail.push(b.x, b.y); if (b.trail.length > 18) b.trail.splice(0, 2)
      }
      balls = balls.filter(b => b.y < H + 20)
      for (const d of drops) {
        d.y += 95 * dt
        if (d.y > PY - 8 && d.y < PY + 16 && Math.abs(d.x - paddle.x) < paddle.w / 2 + 10) { d.y = 999; take(d.kind) }
      }
      drops = drops.filter(d => d.y < H + 20)
      for (const k of bricks) { k.glint -= dt; if (k.in < 1) k.in = Math.min(1, k.in + dt * 3.2) }
      if (left <= 0) return cleared()
      if (!balls.length) {
        lives--; lost_++; combo = 0; fx.shake(0.6); ctx.audio.play('hit'); ctx.input.rumble(0.6, 120)
        if (lives <= 0) return lost()
        timers = { wide: 0, slow: 0, catch: 0, blast: 0, crack: 0 }; net = mode.net; bolts = []; shots = []; serve()
      }
    }

    function render(a) {
      const g = stage.g
      stage.begin(...fx.offset())
      const lit = ctx.quality.level > 1 ? balls.filter(b => !b.held) : []
      for (const k of bricks) {
        if (k.in < 1) { // panes drop into the frame at the start of a panel
          if (k.in <= 0) continue
          const e = 1 - (1 - k.in) ** 3
          g.globalAlpha = e; g.drawImage(tile(k.type, k.type === 'n' ? k.hp : 1), k.x, k.y - (1 - e) * 60, BW, BH); g.globalAlpha = 1
          continue
        }
        g.drawImage(tile(k.type, k.type === 'n' ? k.hp : 1), k.x, k.y, BW, BH)
        for (const b of lit) { // the ball lights the glass it passes
          const d = Math.hypot(b.x - k.x - BW / 2, b.y - k.y - BH / 2)
          if (d < 80) { g.globalAlpha = (1 - d / 80) * 0.3; g.fillStyle = b.fire > 0 ? '#ffd9a0' : '#e6f6ff'; g.fillRect(k.x + 1, k.y + 1, BW - 2, BH - 2); g.globalAlpha = 1 }
        }
        if (k.type === 'p' && ctx.quality.bloom) glow(g, k.x + BW / 2, k.y + BH / 2, 30, '#aac8ff', 0.25 + Math.sin(clock * 3 + k.cx) * 0.1)
        if (k.type === 'n' && k.hp < k.max) { // cracks in glass that has been struck
          g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 0.9; g.beginPath()
          const mx = k.x + 18 + (k.cx * 7 + k.cy * 3) % 16
          g.moveTo(mx, k.y + 1); g.lineTo(mx - 5, k.y + 9); g.lineTo(mx + 3, k.y + 12); g.lineTo(mx - 2, k.y + BH - 1); g.moveTo(mx - 5, k.y + 9); g.lineTo(mx - 14, k.y + 13)
          if (k.max - k.hp > 1) { g.moveTo(mx + 3, k.y + 12); g.lineTo(mx + 15, k.y + 7); g.lineTo(mx + 24, k.y + 12) }
          g.stroke()
        }
        if (k.glint > 0) { g.globalAlpha = k.glint * 2.4; g.fillStyle = '#fff'; g.fillRect(k.x + 2, k.y + 2, BW - 4, BH - 4); g.globalAlpha = 1 }
      }
      for (const s of bolts) { glow(g, s.x, s.y, 9, '#ff9a4d', 0.9); g.fillStyle = '#ffe6c8'; g.fillRect(s.x - 1.5, s.y - 7, 3, 12) }
      for (const r of rings) { g.globalAlpha = 1 - r.t / 0.35; g.strokeStyle = r.color; g.lineWidth = 2; g.beginPath(); g.arc(r.x, r.y, 4 + r.size * r.t / 0.35, 0, 7); g.stroke() }
      g.globalAlpha = 1
      if (warden) {
        const w = warden, near = balls.find(b => !b.held) || { x: paddle.x, y: PY }, a = Math.atan2(near.y - w.y, near.x - w.x)
        glow(g, w.x, w.y, 52, '#ff6b7d', 0.4 + 0.15 * Math.sin(clock * 4))
        g.save(); g.translate(w.x, w.y)
        for (let i = 0; i < 8; i++) { // a crown of slow shards
          const t = clock * 0.8 + i * 0.785
          g.fillStyle = i % 2 ? '#ffb3a6' : '#c9d6ff'; g.beginPath()
          g.moveTo(Math.cos(t) * (w.r + 3), Math.sin(t) * (w.r + 3)); g.lineTo(Math.cos(t + 0.16) * (w.r + 13), Math.sin(t + 0.16) * (w.r + 13)); g.lineTo(Math.cos(t + 0.32) * (w.r + 3), Math.sin(t + 0.32) * (w.r + 3)); g.fill()
        }
        const body = g.createRadialGradient(-6, -7, 2, 0, 0, w.r); body.addColorStop(0, '#ffffff'); body.addColorStop(0.5, '#c8d4f4'); body.addColorStop(1, '#5a6590')
        g.fillStyle = w.hurt > 0 ? '#ffffff' : body; g.beginPath(); g.arc(0, 0, w.r, 0, 7); g.fill()
        g.fillStyle = '#b3243c'; g.beginPath(); g.arc(Math.cos(a) * 6, Math.sin(a) * 6, 10, 0, 7); g.fill()
        g.fillStyle = '#12060a'; g.beginPath(); g.arc(Math.cos(a) * 8, Math.sin(a) * 8, 4.5, 0, 7); g.fill()
        g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.arc(-7, -8, 3.5, 0, 7); g.fill()
        g.restore()
        g.fillStyle = 'rgba(0,0,0,.5)'; roundRect(g, w.x - 24, w.y - w.r - 17, 48, 5, 2.5); g.fill()
        g.fillStyle = '#ff6b7d'; roundRect(g, w.x - 24, w.y - w.r - 17, 48 * Math.max(0, w.hp) / w.max, 5, 2.5); g.fill()
      }
      for (const s of shots) {
        glow(g, s.x, s.y, 14, '#ff6b7d', 0.8)
        g.fillStyle = '#ffd0c8'; g.beginPath(); g.moveTo(s.x, s.y + 9); g.lineTo(s.x + 4, s.y - 5); g.lineTo(s.x - 4, s.y - 5); g.fill()
      }
      for (const d of drops) {
        const [col, mark] = POWERS[d.kind]
        glow(g, d.x, d.y, 20, col, 0.8)
        roundRect(g, d.x - 13, d.y - 9, 26, 18, 9); g.fillStyle = col; g.fill()
        g.fillStyle = '#10151e'; g.font = '700 12px B612, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(mark, d.x, d.y + 1)
      }
      if (net) { g.fillStyle = '#4ff0e0'; g.globalAlpha = 0.6 + Math.sin(clock * 6) * 0.2; g.fillRect(4, H - 3, W - 8, 2); g.globalAlpha = 1 }
      const x = paddle.px + (paddle.x - paddle.px) * a, pw = paddle.w + Math.max(0, squash) * 40, dip = Math.max(0, squash) * 14
      glow(g, x, PY + 6, pw * 0.7, timers.crack > 0 ? '#ff6b7d' : timers.catch > 0 ? '#d58bff' : '#4fb4ff', 0.35)
      const pg = g.createLinearGradient(0, PY, 0, PY + 11); pg.addColorStop(0, '#f4fbff'); pg.addColorStop(0.5, timers.crack > 0 ? '#ff8f9c' : timers.catch > 0 ? '#c58bff' : '#6fc3ff'); pg.addColorStop(1, '#2a4a8a')
      roundRect(g, x - pw / 2, PY + dip, pw, 11 - dip, 5.5); g.fillStyle = pg; g.fill()
      if (timers.crack > 0) { g.strokeStyle = 'rgba(60,10,20,.8)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x - 6, PY); g.lineTo(x - 1, PY + 5); g.lineTo(x - 5, PY + 8); g.lineTo(x + 2, PY + 11); g.moveTo(x + pw * 0.25, PY); g.lineTo(x + pw * 0.25 - 4, PY + 6); g.stroke() }
      g.fillStyle = '#ffc05c'; g.fillRect(x - pw / 2 + 6, PY + 3, 6, 4); g.fillRect(x + pw / 2 - 12, PY + 3, 6, 4)
      if (timers.blast > 0) { g.fillStyle = '#ff9a4d'; g.fillRect(x - pw / 2 + 6, PY - 6, 6, 8); g.fillRect(x + pw / 2 - 12, PY - 6, 6, 8) }
      for (const b of balls) {
        const bx = b.px + (b.x - b.px) * a, by = b.py + (b.y - b.py) * a, col = b.fire > 0 ? '#ffa63d' : '#9fdcff'
        if (ctx.quality.level > 0) for (let i = 0; i < b.trail.length; i += 2) glow(g, b.trail[i], b.trail[i + 1], 4 + i / 3, col, i / b.trail.length * 0.5)
        glow(g, bx, by, b.fire > 0 ? 26 : 17, col, 0.9)
        g.fillStyle = '#fff'; g.beginPath(); g.arc(bx, by, R, 0, 7); g.fill()
      }
      fx.draw(g)
      if (flash > 0 && !ctx.settings.reducedMotion) { g.globalAlpha = flash; g.fillStyle = '#ffd9a0'; g.fillRect(0, 0, W, H); g.globalAlpha = 1 }
      if (playing && balls.some(b => b.held)) {
        g.fillStyle = 'rgba(255,255,255,.75)'; g.font = '14px B612, sans-serif'; g.textAlign = 'center'
        g.fillText(ctx.input.device === 'touch' ? 'Drag to move, tap to launch' : 'Space to launch', W / 2, PY - 60)
      }
      const mult = Math.min(10, 1 + Math.floor(combo / 4))
      hud.set([['Panel', level + 1], ['Score', score], ['Lives', '♥'.repeat(clamp(lives, 0, 6)) || '0'], ...(mult > 1 ? [['Combo', '×' + mult]] : [])])
    }

    level = data.level; build(); home()
    // for the tests: a clumsy player, and a look at what is on the board
    if (__DEV__) ctx.canvas.dev = {
      bot(n) { bot = n }, begin(n) { menus.close(); ctx.setControls('play'); begin(n, false) },
      get: () => ({ level, score, lives, playing, left, bricks: bricks.length, warden: warden && { hp: warden.hp, x: warden.x, y: warden.y }, wardens: data.wardens || 0, rally,
        balls: balls.map(b => ({ x: b.x, y: b.y, v: Math.hypot(b.vx, b.vy), held: b.held })), cap: mode.speed * 1.3 * (1 + mode.rally * 0.022) }),
    }
    return {
      update, render,
      resize: v => stage.resize(v), setQuality() {}, destroy() { menus.close() },
      pauseItems: () => [{ label: 'Restart panel', run: () => { menus.close(); ctx.setControls('play'); begin(level, false) } }],
    }
  },
}
