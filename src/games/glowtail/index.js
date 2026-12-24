// Glowtail: a lantern worm in a night garden. Eat dew to grow. Twist: loop your body around moths
// to catch them, which pays well and sheds some of your tail.
import { clamp, lerp, rng, roundRect, createStage, createFx, createHud, createMenus, gestures, bestWatch, glow, bestLine, record, topScore } from '../arcade-kit/kit.js'

const COLS = 22, ROWS = 12, C = 30, W = COLS * C, H = ROWS * C
const MODE = [
  { rate: 5.2, wrap: true, thorns: 0, lives: 3, goal: 10 },
  { rate: 7.2, wrap: false, thorns: 7, lives: 2, goal: 12 },
  { rate: 9.4, wrap: false, thorns: 14, lives: 1, goal: 14 },
]
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }
const SONG = { bpm: 88, bars: 4, tracks: [
  { wave: 'sine', volume: 0.12, decay: 0.6, notes: 'D3 - - - A3 - - - B2 - - - F#3 - - - G2 - - - D3 - - - A2 - - - E3 - - -' },
  { wave: 'triangle', volume: 0.05, decay: 0.35, notes: '- - F#5 - - A5 - - - - D5 - - F#5 - - - - B4 - - D5 - - - E5 - - C#5 - - -' },
], drums: { hat: '....x.......x...' } }

export default {
  id: 'glowtail', saveVersion: 1,
  newSave: () => ({ garden: 0, score: 0, diff: '', moths: 0, best: {} }),
  describe: d => `Garden ${d.garden + 1}, best ${topScore(d)}`,
  controls: {
    sets: {
      play: {
        touches: true,
        actions: {
          up: { keys: ['ArrowUp', 'KeyW'], pad: ['UP'] }, down: { keys: ['ArrowDown', 'KeyS'], pad: ['DOWN'] },
          left: { keys: ['ArrowLeft', 'KeyA'], pad: ['LEFT'] }, right: { keys: ['ArrowRight', 'KeyD'], pad: ['RIGHT'] },
          dash: { keys: ['Space', 'ShiftLeft'], pad: ['A', 'RT'], label: 'Dash (hold)' },
        },
        axes: { x: { pad: 'LX' }, y: { pad: 'LY' } },
        touch: { left: { type: 'stick', x: 'x', y: 'y' }, right: [{ action: 'dash', label: 'Dash', size: 'l' }] },
      },
      menu: { ui: true },
    },
    start: 'menu',
  },
  async create(ctx) {
    const mode = ctx.difficulty.mix(MODE), data = ctx.save.data
    let body = [], prev = [], dir = DIRS.right, queue = [], thorns = [], dew, gold = null, moths = []
    let ripples = [], beaten = () => false, golden = false
    let garden = 0, score = 0, lives = mode.lives, eaten = 0, grow = 0, t = 0, clock = 0, playing = false, safe = 0, flash = []

    const stage = createStage(ctx, W, H, { paint: (g, view, st) => {
      const hue = [150, 190, 265, 120, 320][garden % 5]
      const bg = g.createRadialGradient(view.w / 2, view.h / 2, 0, view.w / 2, view.h / 2, view.w * 0.7)
      bg.addColorStop(0, `hsl(${hue},45%,13%)`); bg.addColorStop(1, '#05080d')
      g.fillStyle = bg; g.fillRect(0, 0, view.w, view.h)
      g.translate(st.ox, st.oy); g.scale(st.s, st.s)
      const r = rng(garden * 37 + 3)
      roundRect(g, -5, -5, W + 10, H + 10, 14); g.fillStyle = `hsl(${hue},35%,9%)`; g.fill()
      for (let y = 0; y < ROWS; y++) for (let x = (y % 2); x < COLS; x += 2) { g.fillStyle = 'rgba(255,255,255,.018)'; g.fillRect(x * C, y * C, C, C) }
      for (let i = 0; i < 520; i++) { // moss and grass
        const x = r() * W, y = r() * H
        g.strokeStyle = `hsla(${hue - 30 + r() * 60},55%,${18 + r() * 22}%,.6)`; g.lineWidth = 1.4
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 6, y - 5, x + (r() - 0.5) * 10, y - 6 - r() * 6); g.stroke()
      }
      for (let i = 0; i < 16; i++) { // small night flowers
        const x = r() * W, y = r() * H, col = `hsla(${r() * 360},70%,70%,.35)`
        for (let k = 0; k < 5; k++) { g.fillStyle = col; g.beginPath(); g.arc(x + Math.cos(k * 1.256) * 3.4, y + Math.sin(k * 1.256) * 3.4, 2.4, 0, 7); g.fill() }
        g.fillStyle = '#fff3b0'; g.fillRect(x - 1, y - 1, 2, 2)
      }
      g.strokeStyle = mode.wrap ? 'rgba(180,255,220,.25)' : 'rgba(255,170,120,.7)'; g.lineWidth = mode.wrap ? 2 : 4
      g.setLineDash(mode.wrap ? [6, 8] : []); roundRect(g, -3, -3, W + 6, H + 6, 12); g.stroke()
    } })
    const fx = createFx(ctx), hud = createHud(ctx), menus = createMenus(ctx)

    const key = (x, y) => y * COLS + x
    const taken = (x, y) => body.some(s => s[0] === x && s[1] === y) || thorns.some(s => s[0] === x && s[1] === y) || moths.some(m => m.x === x && m.y === y) || (dew && dew[0] === x && dew[1] === y) || (gold && gold.x === x && gold.y === y)
    function free(margin = 0) {
      for (let i = 0; i < 300; i++) {
        const x = margin + Math.floor(Math.random() * (COLS - margin * 2)), y = margin + Math.floor(Math.random() * (ROWS - margin * 2))
        if (!taken(x, y) && (!body.length || Math.abs(x - body[0][0]) + Math.abs(y - body[0][1]) > 3)) return [x, y]
      }
      return [0, 0]
    }
    function spawnMoth() { const [x, y] = free(1); moths.push({ x, y, px: x, py: y, wait: 2, hue: Math.random() < 0.5 ? '#ffb8f0' : '#bfe8ff' }) }

    function setup() {
      const r = rng(garden * 101 + 7)
      body = []; for (let i = 0; i < 4; i++) body.push([6 - i, 6])
      prev = body.map(s => [...s]); dir = DIRS.right; queue = []; grow = 0; t = 0; safe = 0; gold = null; dew = null; moths = []; thorns = []; ripples = []; golden = false
      const n = mode.thorns ? Math.min(30, mode.thorns + garden * 2) : Math.min(6, Math.max(0, garden - 1))
      for (let i = 0; thorns.length < n && i < 500; i++) {
        const x = 1 + Math.floor(r() * (COLS - 2)), y = 1 + Math.floor(r() * (ROWS - 2))
        if (Math.abs(y - 6) > 1 && !taken(x, y)) thorns.push([x, y])
      }
      dew = free(); spawnMoth(); spawnMoth()
    }

    function caught() {
      // Flood the open ground. Anything cut off from the largest area has been looped.
      const solid = new Uint8Array(COLS * ROWS), area = new Int16Array(COLS * ROWS)
      for (const s of body) solid[key(s[0], s[1])] = 1
      for (const s of thorns) solid[key(s[0], s[1])] = 1
      const sizes = [0]
      for (let i = 0; i < solid.length; i++) {
        if (solid[i] || area[i]) continue
        const id = sizes.length, stack = [i]; area[i] = id; let n = 0
        while (stack.length) {
          const c = stack.pop(), x = c % COLS, y = (c / COLS) | 0; n++
          for (const [dx, dy] of Object.values(DIRS)) {
            let nx = x + dx, ny = y + dy
            if (mode.wrap) { nx = (nx + COLS) % COLS; ny = (ny + ROWS) % ROWS } else if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue
            const k = key(nx, ny)
            if (!solid[k] && !area[k]) { area[k] = id; stack.push(k) }
          }
        }
        sizes.push(n)
      }
      const open = sizes.indexOf(Math.max(...sizes))
      const got = moths.filter(m => !solid[key(m.x, m.y)] && area[key(m.x, m.y)] !== open)
      if (!got.length) return
      area.forEach((a, i) => { if (a && a !== open) flash.push({ x: i % COLS, y: (i / COLS) | 0, t: 0.7 }) })
      for (const m of got) { fx.burst((m.x + 0.5) * C, (m.y + 0.5) * C, m.hue, 24, { grav: -30, speed: 120 }) }
      moths = moths.filter(m => !got.includes(m))
      const rare = got.some(m => m.gold)
      if (rare) { data.golden = (data.golden || 0) + 1; lives = Math.min(5, lives + 1); ctx.audio.play('power') }
      const pts = 100 * got.length * got.length + (rare ? 250 : 0)
      score += pts; data.moths += got.length; eaten += got.length * 2
      const shed = Math.min(body.length - 4, 3 * got.length)
      if (shed > 0) { for (const s of body.splice(-shed)) fx.burst((s[0] + 0.5) * C, (s[1] + 0.5) * C, '#8dffb0', 6, { grav: 0, speed: 50 }) }
      fx.word((got[0].x + 0.5) * C, (got[0].y + 0.5) * C, (rare ? 'Golden moth! +1 life ' : got.length > 1 ? `${got.length} moths ` : 'Caught ') + '+' + pts, '#ffe27a', 19)
      ctx.audio.play('win', { volume: 0.5 }); fx.shake(0.3); ctx.input.rumble(0.5, 90)
      got.forEach(m => { if (!m.gold) spawnMoth() })
    }

    function tick() {
      if (queue.length) dir = queue.shift()
      prev = body.map(s => [...s])
      let x = body[0][0] + dir[0], y = body[0][1] + dir[1]
      if (mode.wrap) { x = (x + COLS) % COLS; y = (y + ROWS) % ROWS }
      const out = x < 0 || y < 0 || x >= COLS || y >= ROWS
      const thorn = thorns.some(s => s[0] === x && s[1] === y)
      const self = body.findIndex((s, i) => s[0] === x && s[1] === y && (grow > 0 || i < body.length - 1))
      if (out || (safe <= 0 && (thorn || (self > 0 && ctx.difficulty.level > 0)))) return hurt()
      if (self > 0 && ctx.difficulty.level === 0 && safe <= 0) { // on Fun, biting yourself only nips the tail off
        for (const s of body.splice(self)) fx.burst((s[0] + 0.5) * C, (s[1] + 0.5) * C, '#8dffb0', 5, { grav: 0 })
        ctx.audio.play('land')
      }
      body.unshift([x, y])
      if (grow > 0) { grow--; prev.push([...prev[prev.length - 1]]) } else body.pop()
      const eat = (px, py, pts, col) => { score += pts; fx.burst((px + 0.5) * C, (py + 0.5) * C, col, 14, { grav: 60 }); fx.word((px + 0.5) * C, (py + 0.5) * C, '+' + pts, col, 13) }
      if (dew && x === dew[0] && y === dew[1]) {
        eat(x, y, 10 * (ctx.difficulty.level + 1), '#8fe9ff'); eaten++; grow += 2
        ctx.audio.synth({ type: 'sine', from: 520 * 2 ** ((eaten % 12) / 12), to: 900, time: 0.12, volume: 0.25 })
        dew = null; dew = free()
        if (!gold && eaten % 5 === 0) { const [gx, gy] = free(); gold = { x: gx, y: gy, t: 8 } }
        ripples.push({ x: (x + 0.5) * C, y: (y + 0.5) * C, t: 0 })
        if (moths.length < 2 + Math.min(2, garden)) spawnMoth()
        if (!golden && eaten >= 4) { // one golden moth in each garden, and it doesn't stay long
          golden = true; spawnMoth()
          Object.assign(moths[moths.length - 1], { gold: true, hue: '#ffd34d', life: 16 })
          fx.word(W / 2, 40, 'A golden moth! Loop it', '#ffd34d', 18); ctx.audio.play('coin')
        }
      }
      if (gold && x === gold.x && y === gold.y) { eat(x, y, 80, '#ffd34d'); gold = null; grow += 1; ctx.audio.play('coin') }
      for (const m of moths) {
        m.px = m.x; m.py = m.y
        if (--m.wait > 0) continue
        m.wait = 3 + Math.floor(Math.random() * 4) - ctx.difficulty.level
        const near = Math.abs(m.x - x) + Math.abs(m.y - y) < 4
        const opts = Object.values(DIRS).map(([dx, dy]) => [m.x + dx, m.y + dy]).filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < COLS && ny < ROWS && !taken(nx, ny))
        if (!opts.length) continue
        opts.sort((a, b) => (Math.abs(b[0] - x) + Math.abs(b[1] - y)) - (Math.abs(a[0] - x) + Math.abs(a[1] - y)))
        const pick = near && ctx.difficulty.level > 0 ? opts[0] : opts[Math.floor(Math.random() * opts.length)]
        m.x = pick[0]; m.y = pick[1]
      }
      const eatenMoth = moths.find(m => m.x === x && m.y === y)
      if (eatenMoth) { moths.splice(moths.indexOf(eatenMoth), 1); eat(x, y, 25, eatenMoth.hue); if (!eatenMoth.gold) spawnMoth() }
      caught()
      if (eaten >= mode.goal) bloom()
    }

    function hurt() {
      lives--; fx.shake(0.7); ctx.audio.play('bighit', { volume: 0.6 }); ctx.input.rumble(0.8, 180)
      fx.burst((body[0][0] + 0.5) * C, (body[0][1] + 0.5) * C, '#ff8a70', 30)
      if (lives <= 0) return over()
      const keep = eaten, had = golden
      setup(); eaten = keep; golden = had; safe = 1.5; t = -0.8 // a breath before moving again
    }
    function checkpoint() { data.garden = garden; data.score = score; data.diff = ctx.difficulty.id; record(data, ctx, score); ctx.save.commit() }
    function begin(n, pts) { garden = n; score = pts; lives = mode.lives; eaten = 0; fx.clear(); flash = []; setup(); stage.repaint(); beaten = bestWatch(data, ctx); playing = true; fx.banner(W / 2, H * 0.26, `Garden ${n + 1}`, data.moths ? `Gather ${mode.goal} dew` : 'Circle a moth with your tail to catch it', '#c4ff7e'); t = -0.6; ctx.audio.song(SONG) }
    function bloom() {
      playing = false
      fx.confetti(W)
      const stars = Math.max(1, Math.min(3, lives - mode.lives + 3))
      const bonus = lives * 150; score += bonus; garden++; checkpoint(); ctx.audio.play('win')
      menus.show({ title: 'The garden blooms', stars, stats: `${score} points, including ${bonus} for lives`, buttons: [{ label: `Garden ${garden + 1}`, primary: true, run: () => begin(garden, score) }] })
    }
    function over() {
      playing = false; const best = record(data, ctx, score); data.score = 0; ctx.save.commit(); ctx.audio.play('lose')
      const at = garden
      menus.show({ title: best ? 'New best!' : 'Lantern out', stats: `${score} points in garden ${at + 1}`, buttons: [
        { label: `Retry garden ${at + 1}`, primary: true, run: () => begin(at, 0) }, { label: 'Start over', run: () => begin(0, 0) }] })
    }
    function home() {
      playing = false
      const resume = data.diff === ctx.difficulty.id && data.garden > 0
      menus.show({
        title: 'Glowtail', text: 'Swipe, use the stick or the arrows. Eat dew to grow. Loop your body around moths to catch them.', stats: bestLine(data, ctx),
        buttons: [
          resume && { label: `Continue: garden ${data.garden + 1}`, sub: `${data.score} points`, primary: true, run: () => begin(data.garden, data.score) },
          { label: 'New run', primary: !resume, run: () => begin(0, 0) },
        ].filter(Boolean),
      })
    }

    function turn(name) {
      const d = DIRS[name], last = queue[queue.length - 1] || dir
      if (queue.length < 3 && d !== last && !(d[0] === -last[0] && d[1] === -last[1])) queue.push(d)
    }
    let from = null
    const fingers = gestures(ctx, {
      down: p => { from = p },
      move: p => {
        if (!from || !playing || p.id !== from.id) return
        const dx = p.x - from.x, dy = p.y - from.y
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return
        turn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'))
        from = p
      },
    })

    let stick = ''
    function update(dt) {
      clock += dt; fx.update(dt)
      for (const f of flash) f.t -= dt
      flash = flash.filter(f => f.t > 0)
      if (!playing) return
      for (const n in DIRS) if (ctx.input.pressed(n)) turn(n)
      fingers()
      const sx = ctx.input.axis('x'), sy = ctx.input.axis('y')
      const lean = Math.max(Math.abs(sx), Math.abs(sy)) > 0.55 ? (Math.abs(sx) > Math.abs(sy) ? (sx > 0 ? 'right' : 'left') : (sy > 0 ? 'down' : 'up')) : ''
      if (lean && lean !== stick) turn(lean)
      stick = lean
      safe -= dt
      for (const m of moths) if (m.gold) m.life -= dt
      moths = moths.filter(m => !m.gold || m.life > 0)
      for (const r of ripples) r.t += dt
      ripples = ripples.filter(r => r.t < 0.6)
      if (beaten(score)) { fx.word(W / 2, H / 2, 'New best!', '#ffe27a', 24); ctx.audio.play('power', { volume: 0.5 }) }
      if (gold && (gold.t -= dt) <= 0) gold = null
      t += dt * (mode.rate + Math.min(3, garden * 0.35)) * (ctx.input.down('dash') ? 1.7 : 1)
      while (t >= 1 && playing) { t -= 1; tick() }
    }

    const at = (i, f) => {
      const a = prev[i] || body[i], b = body[i]
      // a segment that wrapped round the edge jumps rather than sliding across the garden
      return Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]) > 1 ? [(b[0] + 0.5) * C, (b[1] + 0.5) * C] : [(lerp(a[0], b[0], f) + 0.5) * C, (lerp(a[1], b[1], f) + 0.5) * C]
    }
    function render() {
      const g = stage.g
      stage.begin(...fx.offset())
      const f = playing ? clamp(t, 0, 1) : 1
      for (const s of flash) { g.fillStyle = `rgba(255,226,122,${s.t * 0.7})`; g.fillRect(s.x * C, s.y * C, C, C) }
      for (const [x, y] of thorns) {
        const cx = (x + 0.5) * C, cy = (y + 0.5) * C
        g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(cx, cy + 9, 13, 5, 0, 0, 7); g.fill()
        g.fillStyle = '#5a3550'; g.beginPath()
        for (let i = 0; i < 16; i++) { const a = i * 0.3927 + x, r = i % 2 ? 6 : 15; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) }
        g.fill(); g.fillStyle = '#ff7d9c'; g.beginPath(); g.arc(cx, cy, 3.5, 0, 7); g.fill()
      }
      const drop = (x, y, col, pulse) => {
        const cx = (x + 0.5) * C, cy = (y + 0.5) * C + Math.sin(clock * 3 + x) * 2
        glow(g, cx, cy, 24 + pulse, col, 0.75)
        g.fillStyle = col; g.beginPath(); g.moveTo(cx, cy - 10); g.bezierCurveTo(cx + 9, cy, cx + 8, cy + 9, cx, cy + 9); g.bezierCurveTo(cx - 8, cy + 9, cx - 9, cy, cx, cy - 10); g.fill()
        g.fillStyle = '#fff'; g.beginPath(); g.arc(cx - 2.5, cy + 1, 2.2, 0, 7); g.fill()
      }
      for (const r of ripples) { g.strokeStyle = `rgba(143,233,255,${(0.6 - r.t) * 1.4})`; g.lineWidth = 2; g.beginPath(); g.arc(r.x, r.y, 8 + r.t * 60, 0, 7); g.stroke() }
      if (dew) drop(dew[0], dew[1], '#8fe9ff', Math.sin(clock * 5) * 3)
      if (gold && (gold.t > 2 || Math.sin(clock * 20) > 0)) drop(gold.x, gold.y, '#ffd34d', 6)

      for (let i = body.length - 1; i >= 0; i--) {
        const [x, y] = at(i, f), k = 1 - i / (body.length + 6), r = 7 + 6 * k
        if (i && i < body.length) {
          const [nx, ny] = at(i - 1, f)
          if (Math.abs(nx - x) + Math.abs(ny - y) < C * 1.6) { g.strokeStyle = `hsl(${135 + i * 3},75%,${30 + 22 * k}%)`; g.lineCap = 'round'; g.lineWidth = r * 1.7; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke() }
        }
        if (i % 3 === 1) glow(g, x, y, 24, '#c8ff70', 0.35 + Math.sin(clock * 4 - i * 0.6) * 0.2)
        g.fillStyle = `hsl(${135 + i * 3},80%,${38 + 24 * k}%)`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill()
        g.fillStyle = 'rgba(255,255,230,.45)'; g.beginPath(); g.arc(x - r * 0.25, y - r * 0.3, r * 0.35, 0, 7); g.fill()
      }
      const [hx, hy] = at(0, f), [dx, dy] = queue[0] || dir
      glow(g, hx, hy, 70, '#d8ff8a', 0.22)
      g.globalAlpha = safe > 0 && Math.sin(clock * 30) > 0 ? 0.35 : 1
      g.fillStyle = '#c4ff7e'; g.beginPath(); g.arc(hx, hy, 13.5, 0, 7); g.fill()
      g.strokeStyle = '#c4ff7e'; g.lineWidth = 2
      for (const s of [-1, 1]) {
        const ex = hx + dx * 5 - dy * 5.5 * s, ey = hy + dy * 5 + dx * 5.5 * s
        g.fillStyle = '#fff'; g.beginPath(); g.arc(ex, ey, 4.4, 0, 7); g.fill()
        g.fillStyle = '#17210f'; g.beginPath(); g.arc(ex + dx * 1.6, ey + dy * 1.6, 2.3, 0, 7); g.fill()
        const tx = hx + dx * 17 - dy * 9 * s, ty = hy + dy * 17 + dx * 9 * s
        g.beginPath(); g.moveTo(hx + dx * 10 - dy * 4 * s, hy + dy * 10 + dx * 4 * s); g.quadraticCurveTo(hx + dx * 18, hy + dy * 18, tx, ty); g.stroke()
        glow(g, tx, ty, 8, '#fff6a0', 0.9)
      }
      g.globalAlpha = 1

      for (const m of moths) {
        const k = playing ? f : 1, x = (lerp(m.px, m.x, k) + 0.5) * C, y = (lerp(m.py, m.y, k) + 0.5) * C + Math.sin(clock * 6 + m.x) * 2
        const flap = 0.35 + Math.abs(Math.sin(clock * 14 + m.y)) * 0.65
        glow(g, x, y, m.gold ? 38 : 22, m.hue, m.gold ? 0.85 : 0.45)
        if (playing && !data.moths && m === moths[0]) { // until the first catch, show what to do
          g.strokeStyle = 'rgba(255,226,122,.8)'; g.lineWidth = 2; g.setLineDash([7, 6]); g.lineDashOffset = -clock * 22
          g.beginPath(); g.arc(x, y, 34, 0, 7); g.stroke(); g.setLineDash([])
          g.fillStyle = '#ffe27a'; g.font = '700 12px B612, sans-serif'; g.textAlign = 'center'; g.fillText('loop me', x, y - 42)
        }
        g.fillStyle = m.hue
        for (const s of [-1, 1]) { g.beginPath(); g.ellipse(x + s * 6 * flap, y - 3, 7 * flap, 6, s * 0.5, 0, 7); g.ellipse(x + s * 4.5 * flap, y + 4, 5 * flap, 4, -s * 0.5, 0, 7); g.fill() }
        g.fillStyle = '#4a3550'; g.beginPath(); g.ellipse(x, y, 2, 7, 0, 0, 7); g.fill()
      }
      if (ctx.quality.level > 1) for (let i = 0; i < 14; i++) { // fireflies
        const x = (i * 97.3 + clock * (8 + i)) % W, y = (i * 53.7 + Math.sin(clock * 0.7 + i) * 30 + H) % H
        glow(g, x, y, 7, '#fff2a0', 0.35 + 0.35 * Math.sin(clock * 2 + i))
      }
      fx.draw(g)
      hud.set([['Garden', garden + 1], ['Dew', `${Math.min(eaten, mode.goal)}/${mode.goal}`], ['Score', score], ['Lives', '♥'.repeat(Math.max(0, lives)) || '0']])
    }

    garden = data.garden; setup(); home()
    // for the tests: place the worm and the moths, and see what happened
    if (__DEV__) ctx.canvas.dev = {
      set(cells, ms, heading) { body = cells.map(c => [...c]); prev = cells.map(c => [...c]); moths = ms.map(([x, y]) => ({ x, y, px: x, py: y, wait: 99, hue: '#ffb8f0' })); dir = DIRS[heading]; queue = []; thorns = []; dew = [0, 0]; t = 0 },
      get: () => ({ score, moths: data.moths, length: body.length }),
    }
    return {
      update, render,
      resize: v => stage.resize(v), setQuality() {}, destroy() { menus.close() },
      pauseItems: () => [{ label: 'Restart garden', run: () => { menus.close(); ctx.setControls('play'); begin(garden, 0) } }],
    }
  },
}
