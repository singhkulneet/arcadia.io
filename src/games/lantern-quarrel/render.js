// Drawing. The backdrop and the stonework are painted once per size; everything that moves is drawn over them,
// then a small light map darkens the night and lets each lantern carve its own pool out of it.
import { T, COLS, ROWS, W, H, ARCHERS, CHARMS } from './data.js'
import { delta, mod, PW, PH, MAX_ARROWS } from './sim.js'

const TAU = Math.PI * 2
const make = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c }
const rng = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647
const lerp = (a, b, t) => a + (b - a) * t

/** A soft round light, painted once per colour. */
const sprites = new Map()
function glowSprite(color) {
  let s = sprites.get(color)
  if (s) return s
  s = make(128, 128)
  const g = s.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  r.addColorStop(0, color); r.addColorStop(0.25, color + 'aa'); r.addColorStop(0.6, color + '38'); r.addColorStop(1, color + '00')
  g.fillStyle = r; g.fillRect(0, 0, 128, 128)
  sprites.set(color, s)
  return s
}
export const clearSprites = () => sprites.clear()
const glow = (g, x, y, r, color, a = 1) => { g.globalAlpha = a; g.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2); g.globalAlpha = 1 }

function ball(g, x, y, r, color) { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill() }
function blob(g, x, y, rx, ry, color, rot = 0) { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU); g.fill() }
function line(g, x1, y1, x2, y2, color, w) { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke() }

// ---- static art
export function paintBackdrop(g, arena) {
  const [top, mid, low] = arena.sky, rand = rng(7)
  const sky = g.createLinearGradient(0, 0, 0, H)
  sky.addColorStop(0, top); sky.addColorStop(0.55, mid); sky.addColorStop(1, low)
  g.fillStyle = sky; g.fillRect(0, 0, W, H)
  for (let i = 0; i < 130; i++) { const y = rand() * H * 0.65; ball(g, rand() * W, y, rand() * 1.4 + 0.3, `rgba(255,250,235,${(0.75 - y / H) * rand()})`) }
  const mx = arena.id === 'kiln' ? 930 : 330, my = 160
  glow(g, mx, my, 260, '#ffe9c4', 0.35)
  ball(g, mx, my, 62, arena.id === 'kiln' ? '#ffb27a' : '#fdf0d2')
  ball(g, mx - 18, my - 8, 12, 'rgba(160,130,120,0.22)'); ball(g, mx + 22, my + 20, 18, 'rgba(160,130,120,0.18)'); ball(g, mx + 8, my - 28, 7, 'rgba(160,130,120,0.2)')

  // three ranges of distant shapes, each hazier than the one in front
  for (let layer = 0; layer < 3; layer++) {
    const base = 470 + layer * 90
    g.fillStyle = `rgba(8,8,22,${0.22 + layer * 0.17})`
    let x = -40
    while (x < W + 40) {
      const w = 50 + rand() * 90, h = 60 + rand() * 190 - layer * 20
      if (arena.id === 'belfry') { // spires
        g.fillRect(x, base - h, w, h + H)
        g.beginPath(); g.moveTo(x - 6, base - h); g.lineTo(x + w / 2, base - h - w * 0.9); g.lineTo(x + w + 6, base - h); g.fill()
      } else if (arena.id === 'kiln') { // chimneys
        g.fillRect(x, base - h * 0.4, w, h + H); g.fillRect(x + w * 0.3, base - h, w * 0.28, h); g.fillRect(x + w * 0.26, base - h - 8, w * 0.36, 10)
      } else if (arena.id === 'orchard') { // bare and snowy trees
        const cx = x + w / 2, ink = g.fillStyle
        g.fillRect(cx - 5, base - h * 0.8, 10, h + H)
        for (let i = 0; i < 6; i++) { // forked boughs with snow along them
          const y = base - h * (0.3 + i * 0.09), side = i % 2 ? 1 : -1, ex = cx + side * (18 + rand() * w * 0.5), ey = y - 24 - rand() * 36
          line(g, cx, y, ex, ey, ink, 5); line(g, (cx + ex) / 2, (y + ey) / 2, (cx + ex) / 2 + side * 4, ey - 26, ink, 3)
          line(g, cx + side * 6, y - 8, ex, ey - 4, 'rgba(214,238,255,0.13)', 2.5)
        }
        g.fillRect(x, base, w + 40, H)
      } else { // cistern arches
        g.beginPath(); g.rect(x, base - h - 40, w + 20, h + H); g.moveTo(x + w - 6, base + 60); g.lineTo(x + w - 6, base - h + 20); g.arc(x + w / 2 + 10, base - h + 20, w / 2 - 16, 0, Math.PI, true); g.lineTo(x + 26, base + 60); g.fill('evenodd')
      }
      x += w + rand() * 30
    }
    const haze = g.createLinearGradient(0, base - 80, 0, base + 90)
    haze.addColorStop(0, low + '00'); haze.addColorStop(1, low + '3a')
    g.fillStyle = haze; g.fillRect(0, base - 80, W, 170)
  }
  if (arena.id === 'belfry') { // the great clock
    const cx = W / 2, cy = 300
    glow(g, cx, cy, 300, '#ffcf8a', 0.18)
    ball(g, cx, cy, 150, 'rgba(255,222,170,0.13)')
    g.strokeStyle = 'rgba(255,224,180,0.3)'; g.lineWidth = 8; g.beginPath(); g.arc(cx, cy, 150, 0, TAU); g.stroke()
    g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, 124, 0, TAU); g.stroke()
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; line(g, cx + Math.cos(a) * 128, cy + Math.sin(a) * 128, cx + Math.cos(a) * 144, cy + Math.sin(a) * 144, 'rgba(255,230,190,0.45)', 6) }
    line(g, cx, cy, cx - 50, cy - 62, 'rgba(20,14,30,0.55)', 9); line(g, cx, cy, cx + 108, cy - 14, 'rgba(20,14,30,0.55)', 6); ball(g, cx, cy, 10, 'rgba(20,14,30,0.7)')
  }
}

/** Where little hanging lanterns go: under a ledge with room below. */
export function lampSpots(solid) {
  const spots = [], at = (c, r) => solid[mod(r, ROWS) * COLS + mod(c, COLS)]
  for (let r = 1; r < ROWS - 3; r++) for (let c = 2; c < COLS / 2; c++) {
    if (at(c, r) && !at(c, r + 1) && !at(c, r + 2) && !at(c - 1, r + 1) && (c * 7 + r * 3) % 5 === 0) {
      spots.push({ x: c * T + T / 2, y: (r + 1) * T + 24 }, { x: W - c * T - T / 2, y: (r + 1) * T + 24 })
    }
  }
  return spots.slice(0, 10)
}

export function paintStone(g, arena, solid) {
  const [face, deep, edge] = arena.stone, rand = rng(23)
  const at = (c, r) => solid[mod(r, ROWS) * COLS + mod(c, COLS)]
  // soft shadow that the blocks throw onto the night behind them
  g.fillStyle = 'rgba(0,0,8,0.28)'
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (at(c, r)) g.fillRect(c * T + 9, r * T + 12, T, T)
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (!at(c, r)) continue
    const x = c * T, y = r * T
    const grad = g.createLinearGradient(x, y, x, y + T)
    grad.addColorStop(0, face); grad.addColorStop(1, deep)
    g.fillStyle = grad; g.fillRect(x, y, T, T)
    // two courses of masonry
    g.fillStyle = 'rgba(0,0,0,0.28)'
    g.fillRect(x, y + T / 2 - 1, T, 2)
    g.fillRect(x + ((c + r) % 2 ? 12 : 28), y, 2, T / 2); g.fillRect(x + ((c + r) % 2 ? 29 : 9), y + T / 2, 2, T / 2)
    g.fillStyle = 'rgba(255,255,255,0.07)'
    g.fillRect(x, y + T / 2 + 1, T, 1.5)
    for (let i = 0; i < 9; i++) { g.fillStyle = rand() < 0.5 ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.2)'; g.fillRect(x + rand() * 37, y + rand() * 37, 1 + rand() * 3, 1 + rand() * 2) }
    if (!at(c - 1, r)) { g.fillStyle = 'rgba(255,255,255,0.14)'; g.fillRect(x, y, 3, T) }
    if (!at(c + 1, r)) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x + T - 4, y, 4, T) }
    if (!at(c, r + 1)) { g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(x, y + T - 5, T, 5) }
    if (!at(c, r - 1)) { // lit top edge with growth
      g.fillStyle = edge; g.fillRect(x, y, T, 4)
      g.fillStyle = arena.moss
      for (let i = 0; i < 6; i++) { const mx = x + i * 7 + rand() * 4; blob(g, mx, y + 3, 5 + rand() * 3, 2.5 + rand() * 2.5, arena.moss) }
      if (rand() < 0.35) for (let i = 0; i < 3; i++) line(g, x + 8 + i * 4, y, x + 6 + i * 6 + rand() * 4, y - 6 - rand() * 7, arena.moss, 1.6)
    } else if (!at(c, r + 1) && rand() < 0.3) line(g, x + 10 + rand() * 20, y + T, x + 10 + rand() * 20, y + T + 8 + rand() * 16, 'rgba(0,0,0,0.4)', 2)
  }
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas
    this.g = canvas.getContext('2d', { alpha: false })
    this.parts = []; this.rings = []; this.looks = []
    this.t = 0; this.shake = 0; this.flash = 0
    this.weather = Array.from({ length: 90 }, (_, i) => { const r = rng(i * 97 + 11); r(); return { x: r() * W, y: r() * H, s: 0.4 + r(), p: r() * TAU } })
  }

  setArena(arena, solid) {
    this.arena = arena; this.solid = solid; this.lamps = lampSpots(solid)
    this.parts.length = 0; this.rings.length = 0
    this.paint()
  }

  resize(view, quality) {
    this.quality = quality
    const w = Math.round(view.w * view.dpr), h = Math.round(view.h * view.dpr)
    this.canvas.width = w; this.canvas.height = h
    this.scale = Math.min(w / W, h / H)
    this.ox = Math.round((w - W * this.scale) / 2); this.oy = Math.round((h - H * this.scale) / 2)
    this.cssScale = this.scale / view.dpr
    this.paint()
  }

  paint() {
    if (!this.arena || !this.scale) return
    const w = Math.ceil(W * this.scale), h = Math.ceil(H * this.scale)
    this.back = make(w, h)
    const g = this.back.getContext('2d'); g.scale(this.scale, this.scale); g.lineCap = 'round'
    paintBackdrop(g, this.arena); paintStone(g, this.arena, this.solid)
    this.light = make(W / 4, H / 4)
    this.lg = this.light.getContext('2d')
  }

  look(seat) { return this.looks[seat] || (this.looks[seat] = { run: 0, squash: 0, cape: 0, lift: 0 }) }

  burst(x, y, color, n, speed = 220, opts = {}) {
    n = Math.ceil(n * (this.quality ? this.quality.particles : 1))
    for (let i = 0; i < n && this.parts.length < 320; i++) {
      const a = Math.random() * TAU, v = speed * (0.3 + Math.random() * 0.7)
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (opts.up || 0), life: 0, max: (opts.life || 0.6) * (0.6 + Math.random() * 0.6), r: (opts.r || 3) * (0.6 + Math.random() * 0.8), color, g: opts.g ?? 600, add: opts.add ?? true })
    }
  }
  ring(x, y, color, size = 60) { this.rings.push({ x, y, color, size, t: 0 }) }

  tick(dt) {
    this.t += dt
    this.shake = Math.max(0, this.shake - dt * 30)
    this.flash = Math.max(0, this.flash - dt * 3)
    for (const p of this.parts) { p.life += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - dt * 2 }
    this.parts = this.parts.filter(p => p.life < p.max)
    for (const r of this.rings) r.t += dt * 3
    this.rings = this.rings.filter(r => r.t < 1)
  }

  /** Draw something at its place and, if it's near an edge, again on the far side. */
  wrapped(x, y, reach, draw) {
    const xs = [x], ys = [y]
    if (x < reach) xs.push(x + W); else if (x > W - reach) xs.push(x - W)
    if (y < reach) ys.push(y + H); else if (y > H - reach) ys.push(y - H)
    for (const a of xs) for (const b of ys) draw(a, b)
  }

  draw(sim, alpha, frameDt, settings) {
    const g = this.g, s = this.scale, q = this.quality
    this.tick(Math.min(0.05, frameDt))
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.fillStyle = this.arena.sky[0]; g.fillRect(0, 0, this.canvas.width, this.canvas.height)
    // dim copies of the arena fill the margins on wide or tall screens, showing that the edges join up
    if (q.level > 0) {
      g.globalAlpha = 0.3
      if (this.ox > 0) { g.drawImage(this.back, this.ox - this.back.width, this.oy); g.drawImage(this.back, this.ox + this.back.width, this.oy) }
      if (this.oy > 0) { g.drawImage(this.back, this.ox, this.oy - this.back.height); g.drawImage(this.back, this.ox, this.oy + this.back.height) }
      g.globalAlpha = 1
    }
    const shake = settings.reducedMotion ? 0 : this.shake
    const sx = shake ? (Math.random() - 0.5) * shake * s : 0, sy = shake ? (Math.random() - 0.5) * shake * s : 0
    g.save()
    g.beginPath(); g.rect(this.ox, this.oy, W * s, H * s); g.clip()
    g.drawImage(this.back, this.ox + sx, this.oy + sy)
    g.translate(this.ox + sx, this.oy + sy); g.scale(s, s)
    g.lineCap = 'round'; g.lineJoin = 'round'

    this.drawLamps(g)
    for (const c of sim.chestList) this.drawChest(g, c)
    for (const a of sim.arrows) this.drawArrow(g, a, alpha)
    for (const f of sim.foes) this.wrapped(f.x, f.y, 50, (x, y) => this.drawFoe(g, f, x, y))
    for (const p of sim.players) if (p.alive) {
      const x = p.x, y = p.y
      this.animate(p, frameDt)
      this.wrapped(x, y, 50, (x, y) => this.drawArcher(g, p, x, y))
    }
    this.drawWeather(g, frameDt, settings)
    if (q.level >= 2) this.drawDark(g, sim)

    // everything that shines goes on after the dark
    g.globalCompositeOperation = 'lighter'
    if (q.level >= 1) {
      for (const l of this.lamps) glow(g, l.x, l.y, 46, this.arena.lamp, 0.35 + Math.sin(this.t * 3 + l.x) * 0.04)
      for (const p of sim.players) if (p.alive) this.wrapped(p.x, p.y, 60, (x, y) => glow(g, x, y - 14, 34, ARCHERS[p.archer].light, 0.55))
      for (const a of sim.arrows) {
        if (a.kind === 'plain' || a.state === 'rest') continue
        this.wrapped(a.x, a.y, 40, (x, y) => glow(g, x, y, 24, CHARMS[a.kind].color, 0.7))
      }
    }
    for (const b of sim.blasts) { const k = b.age / 0.3; this.wrapped(b.x, b.y, 120, (x, y) => glow(g, x, y, 60 + k * 70, '#ffb45a', 1 - k)) }
    for (const p of this.parts) if (p.add) { g.globalAlpha = 1 - p.life / p.max; ball(g, p.x, p.y, p.r * (1 - p.life / p.max * 0.5), p.color) }
    g.globalAlpha = 1
    g.globalCompositeOperation = 'source-over'
    for (const p of this.parts) if (!p.add) { g.globalAlpha = 1 - p.life / p.max; ball(g, p.x, p.y, p.r, p.color) }
    g.globalAlpha = 1
    for (const r of this.rings) { g.globalAlpha = 1 - r.t; g.strokeStyle = r.color; g.lineWidth = 4 * (1 - r.t) + 1; g.beginPath(); g.arc(r.x, r.y, 8 + r.size * r.t, 0, TAU); g.stroke() }
    g.globalAlpha = 1
    for (const p of sim.players) if (p.alive) this.drawBadge(g, p, sim)
    if (this.flash > 0 && !settings.reducedMotion) { g.fillStyle = `rgba(255,240,220,${this.flash * 0.3})`; g.fillRect(0, 0, W, H) }
    g.restore()
  }

  drawLamps(g) {
    for (const l of this.lamps) {
      const sway = Math.sin(this.t * 1.3 + l.x * 0.05) * 3
      line(g, l.x, l.y - 24, l.x + sway, l.y - 9, 'rgba(10,8,18,0.8)', 1.5)
      blob(g, l.x + sway, l.y, 8, 10, this.arena.lamp)
      blob(g, l.x + sway, l.y, 3.5, 8, '#fff4d8')
      g.fillStyle = '#2a1c22'; g.fillRect(l.x + sway - 5, l.y - 11, 10, 3); g.fillRect(l.x + sway - 4, l.y + 9, 8, 3)
    }
  }

  animate(p, dt) {
    const k = this.look(p.seat)
    k.run += Math.abs(p.vx) * dt * 0.055
    k.squash *= Math.max(0, 1 - dt * 9)
    k.cape = lerp(k.cape, -p.vx / 290, Math.min(1, dt * 8))
    k.lift = lerp(k.lift, -p.vy / 700, Math.min(1, dt * 8))
  }

  drawArcher(g, p, x, y) {
    const a = ARCHERS[p.archer], k = this.look(p.seat), f = p.facing
    const running = p.ground && Math.abs(p.vx) > 40
    const bob = running ? Math.abs(Math.sin(k.run)) * 2.5 : Math.sin(this.t * 3 + p.seat) * 0.8
    g.save()
    g.translate(x, y + PH / 2)
    if (p.safe > 0 && Math.sin(this.t * 24) > 0) g.globalAlpha = 0.55
    if (p.ground) blob(g, 0, 1, 14, 3.5, 'rgba(0,0,10,0.4)')
    const sq = k.squash + (p.dash > 0 ? 0.25 : 0)
    g.scale(1 + sq * 0.5, 1 - sq * 0.4)
    // cape, trailing behind
    g.fillStyle = a.coat
    g.beginPath(); g.moveTo(-6, -22 - bob)
    const cx = k.cape * 17 - f * 6, cy = -6 + k.lift * 12 + Math.sin(this.t * 9 + p.seat * 2) * 2
    g.quadraticCurveTo(cx - 8, -20, cx - 9, cy); g.quadraticCurveTo(cx, cy + 4, cx + 8, cy - 1); g.lineTo(7, -20 - bob); g.fill()
    // legs
    const stride = running ? Math.sin(k.run) * 8 : p.ground ? 0 : 5
    line(g, -3, -10, -5 + stride, p.ground ? -1 : -3, '#1c1524', 5); line(g, 3, -10, 5 - stride, p.ground ? -1 : -5, '#1c1524', 5)
    // body with a lit side
    blob(g, 0, -15 - bob, 9, 10, a.coat)
    blob(g, f * 3, -16 - bob, 4, 8, 'rgba(255,255,255,0.16)')
    line(g, -8, -11 - bob, 8, -11 - bob, a.trim, 2.5)
    // lantern head
    const hy = -30 - bob
    blob(g, 0, hy, 11.5, 10.5, a.light)
    blob(g, f * 2, hy - 1, 7.5, 8.5, 'rgba(255,250,230,0.55)')
    g.strokeStyle = 'rgba(70,30,20,0.35)'; g.lineWidth = 1
    for (const rx of [4, 8.5]) { g.beginPath(); g.ellipse(0, hy, rx, 10.5, 0, 0, TAU); g.stroke() }
    g.fillStyle = '#241722'; g.fillRect(-6, hy - 13, 12, 3.5); g.fillRect(-4, hy + 9, 8, 3)
    line(g, 0, hy - 13, -f * 3, hy - 17, '#241722', 1.5)
    const blink = (this.t + p.seat * 1.7) % 3.4 < 0.12 ? 0.5 : 2.6
    blob(g, f * 2.5, hy, 1.7, blink, '#1a0f18'); blob(g, f * 8, hy, 1.5, blink, '#1a0f18')
    // bow
    const by = -17 - bob, pull = p.drawing ? p.charge * 9 : 0
    g.translate(0, by); g.rotate(p.drawing ? p.aim : f > 0 ? 0.35 : Math.PI - 0.35)
    g.strokeStyle = '#e8c48a'; g.lineWidth = 3
    g.beginPath(); g.moveTo(9, -13); g.quadraticCurveTo(22, 0, 9, 13); g.stroke()
    g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 1
    g.beginPath(); g.moveTo(9, -13); g.lineTo(9 - pull, 0); g.lineTo(9, 13); g.stroke()
    if (p.drawing && p.arrows.length) this.shaft(g, 26 - pull, 0, p.arrows[p.arrows.length - 1])
    blob(g, 15, 0, 3, 3, a.trim); if (p.drawing) blob(g, 9 - pull, 0, 3, 3, a.trim)
    g.restore()
    if (p.ward) { g.strokeStyle = 'rgba(255,240,210,0.75)'; g.lineWidth = 2; g.setLineDash([9, 6]); g.lineDashOffset = -this.t * 24; g.beginPath(); g.arc(x, y - 3, 27, 0, TAU); g.stroke(); g.setLineDash([]) }
    if (p.wings) { const w = Math.sin(this.t * 14) * 3; blob(g, x - 14, y - 6 + w, 8, 4, 'rgba(255,154,210,0.65)', -0.5); blob(g, x + 14, y - 6 + w, 8, 4, 'rgba(255,154,210,0.65)', 0.5) }
  }

  /** An arrow pointing along +x with its tip at (x, y). */
  shaft(g, x, y, kind) {
    const c = kind === 'plain' || kind === 'quiver' ? '#f4ead2' : CHARMS[kind].color
    line(g, x - 26, y, x - 3, y, '#c9a474', 2.4)
    g.fillStyle = c; g.beginPath(); g.moveTo(x + 3, y); g.lineTo(x - 6, y - 4); g.lineTo(x - 4, y); g.lineTo(x - 6, y + 4); g.fill()
    line(g, x - 26, y, x - 31, y - 4, c, 2); line(g, x - 26, y, x - 31, y + 4, c, 2); line(g, x - 22, y, x - 27, y - 4, c, 2); line(g, x - 22, y, x - 27, y + 4, c, 2)
  }

  drawArrow(g, a, alpha) {
    const fly = a.state === 'fly'
    this.wrapped(a.x, a.y, 40, (x, y) => {
      g.save(); g.translate(x, y); g.rotate(a.angle)
      if (fly) {
        const c = a.kind === 'plain' ? '255,244,214' : null
        line(g, -52, 0, -26, 0, c ? `rgba(${c},0.18)` : CHARMS[a.kind].color + '55', 2)
        line(g, -36, 0, -20, 0, c ? `rgba(${c},0.3)` : CHARMS[a.kind].color + '88', 3)
      }
      this.shaft(g, fly ? 6 : a.state === 'stuck' ? 8 : 14, 0, a.kind)
      g.restore()
    })
    // a slow twinkle says "take me"
    if (!fly && !a.temp && Math.sin(this.t * 4 + a.id) > 0.86) ball(g, a.x, a.y - 8, 2.2, '#fff6d8')
  }

  drawChest(g, c) {
    const pop = Math.min(1, c.age * 3), y = c.y + 2
    g.save(); g.translate(c.x, y); g.scale(pop, pop)
    blob(g, 0, 10, 16, 3.5, 'rgba(0,0,10,0.4)')
    g.fillStyle = '#7a4a2b'; g.fillRect(-14, -8, 28, 18)
    g.fillStyle = '#9c6236'; g.beginPath(); g.ellipse(0, -8, 14, 8, 0, Math.PI, 0); g.fill()
    g.fillStyle = '#f3cf7a'; g.fillRect(-15, -9, 30, 3); g.fillRect(-9, -15, 3, 25); g.fillRect(6, -15, 3, 25); ball(g, 0, -3, 3.5, '#fff0b8')
    g.restore()
    g.globalCompositeOperation = 'lighter'
    glow(g, c.x, y - 6, 34, CHARMS[c.charm].color, 0.35 + Math.sin(this.t * 4) * 0.12)
    g.globalCompositeOperation = 'source-over'
  }

  drawFoe(g, f, x, y) {
    const form = Math.min(1, f.age / 0.9)
    g.save(); g.translate(x, y); g.globalAlpha = 0.25 + form * 0.75; g.scale(form, form)
    const flap = Math.sin(this.t * (f.type === 'hopper' ? 5 : 16) + f.id)
    if (f.type === 'hopper') {
      blob(g, 0, 2, 15, 12 + flap, '#1d1230'); line(g, -8, 10, -13, 16, '#1d1230', 4); line(g, 8, 10, 13, 16, '#1d1230', 4)
      line(g, -7, -8, -12, -17, '#1d1230', 3); line(g, 7, -8, 12, -17, '#1d1230', 3)
    } else {
      const s = f.type === 'brute' ? 1.65 : f.type === 'hunter' ? 1.3 : 1
      g.scale(s, s)
      const wing = f.type === 'hunter' ? '#3a1030' : '#241845'
      blob(g, -13, -3 - flap * 5, 12, 6 + flap * 2, wing, -0.4 - flap * 0.3); blob(g, 13, -3 - flap * 5, 12, 6 + flap * 2, wing, 0.4 + flap * 0.3)
      blob(g, 0, 0, 10, 12, '#140c22')
      if (f.type === 'brute') for (let i = 0; i < f.hp; i++) ball(g, -6 + i * 6, -16, 2, '#ff8aa0')
    }
    const eye = f.type === 'hunter' ? '#ff5a5a' : '#b9a8ff'
    ball(g, -4, -2, 2.6, eye); ball(g, 4, -2, 2.6, eye)
    g.restore()
  }

  drawBadge(g, p, sim) {
    const y = p.y - PH / 2 - 24, n = p.arrows.length
    for (let i = 0; i < n && i < MAX_ARROWS; i++) {
      const x = p.x + (i - (n - 1) / 2) * 6, kind = p.arrows[i]
      g.fillStyle = kind === 'plain' ? '#f4ead2' : CHARMS[kind].color
      g.fillRect(x - 1.5, y, 3, 9)
    }
    if (sim.roundTime < 2.2 && sim.players.length > 1) {
      const c = ARCHERS[p.archer]
      g.font = '700 15px B612, sans-serif'; g.textAlign = 'center'
      g.lineWidth = 4; g.strokeStyle = 'rgba(10,6,20,0.8)'
      const label = p.bot ? `${c.name} (CPU)` : `P${p.seat + 1} ${c.name}`
      g.strokeText(label, p.x, y - 8); g.fillStyle = c.light; g.fillText(label, p.x, y - 8)
    }
  }

  drawWeather(g, dt, settings) {
    if (this.quality.level < 1) return
    const kind = this.arena.weather, n = Math.floor(this.weather.length * this.quality.particles * (settings.reducedMotion ? 0.3 : 1))
    for (let i = 0; i < n; i++) {
      const m = this.weather[i]
      if (kind === 'snow') { m.y += 38 * m.s * dt; m.x += Math.sin(this.t + m.p) * 14 * dt; ball(g, m.x, m.y, 1.2 + m.s, 'rgba(235,248,255,0.75)') }
      else if (kind === 'embers') { m.y -= 30 * m.s * dt; m.x += Math.sin(this.t * 2 + m.p) * 22 * dt; ball(g, m.x, m.y, 0.7 + m.s, `rgba(255,150,70,${0.35 + 0.35 * Math.sin(this.t * 5 + m.p)})`) }
      else if (kind === 'drips') { if (i > 30) break; m.y += 420 * m.s * dt; line(g, m.x, m.y, m.x, m.y + 7, 'rgba(150,240,220,0.4)', 1.5) }
      else { m.y += Math.sin(this.t * 0.7 + m.p) * 8 * dt; m.x += 9 * m.s * dt; ball(g, m.x, m.y, 0.8 + m.s * 0.8, `rgba(255,226,170,${0.2 + 0.25 * Math.sin(this.t * 2 + m.p)})`) }
      m.x = mod(m.x, W); m.y = mod(m.y, H)
    }
  }

  drawDark(g, sim) {
    const l = this.lg
    l.setTransform(0.25, 0, 0, 0.25, 0, 0)
    l.globalCompositeOperation = 'source-over'
    l.fillStyle = this.arena.ambient; l.fillRect(0, 0, W, H)
    l.globalCompositeOperation = 'lighter'
    glow(l, W / 2, H * 0.3, 520, '#8a86a8', 0.5)
    for (const lamp of this.lamps) glow(l, lamp.x, lamp.y, 160, this.arena.lamp, 0.85)
    for (const p of sim.players) if (p.alive) this.wrapped(p.x, p.y, 200, (x, y) => { glow(l, x, y - 10, 180, ARCHERS[p.archer].light, 0.7); glow(l, x, y - 10, 80, '#ffffff', 0.55) })
    for (const a of sim.arrows) if (a.kind !== 'plain' && a.state !== 'rest') glow(l, a.x, a.y, 90, CHARMS[a.kind].color, 0.8)
    for (const c of sim.chestList) glow(l, c.x, c.y, 110, CHARMS[c.charm].color, 0.8)
    for (const f of sim.foes) glow(l, f.x, f.y, 60, f.type === 'hunter' ? '#ff5a5a' : '#8a78ff', 0.6)
    for (const b of sim.blasts) glow(l, b.x, b.y, 260, '#ffb45a', 1 - b.age / 0.3)
    g.globalCompositeOperation = 'multiply'
    g.drawImage(this.light, 0, 0, W, H)
    g.globalCompositeOperation = 'source-over'
  }
}
