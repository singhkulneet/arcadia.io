// Drawing. The backdrop and the stonework are painted once per size; everything that moves is drawn over them,
// then a small light map darkens the night and lets each lantern carve its own pool out of it.
import { T, COLS, ROWS, W, H, ARCHERS, CHARMS } from './data.js'
import { delta, mod, solidAt, PW, PH, MAX_ARROWS, ARROW_SPEED, ARROW_STRAIGHT, ARROW_GRAVITY, BRAMBLE_LIFE } from './sim.js'

const TAU = Math.PI * 2
const make = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c }
const rng = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647
const lerp = (a, b, t) => a + (b - a) * t
const MILLS = [[230, 400, 1], [1075, 470, 0.8]]
export const SHADE = { id: 'shade', name: 'Shade', light: '#8f7dff', coat: '#1a1230', trim: '#5c4aa8' }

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
  const mx = arena.id === 'kiln' || arena.id === 'mill' ? 930 : 330, my = 160
  if (arena.id === 'moonwell') { // the unlit moon: a hole in the sky with a thin burning edge
    const cx = W / 2, cy = 250
    glow(g, cx, cy, 380, '#8f7dff', 0.4); glow(g, cx, cy, 210, '#e6dcff', 0.35)
    ball(g, cx, cy, 124, '#05030f')
    g.strokeStyle = 'rgba(214,204,255,0.55)'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, 124, 0, TAU); g.stroke()
    g.strokeStyle = 'rgba(255,250,255,0.8)'; g.lineWidth = 5; g.beginPath(); g.arc(cx, cy, 123, -2.4, -1.5); g.stroke()
  } else {
    glow(g, mx, my, 260, '#ffe9c4', 0.35)
    ball(g, mx, my, 62, arena.id === 'kiln' ? '#ffb27a' : arena.id === 'mill' ? '#ffe2b0' : '#fdf0d2')
    ball(g, mx - 18, my - 8, 12, 'rgba(160,130,120,0.22)'); ball(g, mx + 22, my + 20, 18, 'rgba(160,130,120,0.18)'); ball(g, mx + 8, my - 28, 7, 'rgba(160,130,120,0.2)')
  }
  if (arena.id === 'mill') for (let i = 0; i < 7; i++) { // long bars of evening cloud
    const y = 250 + i * 34 + rand() * 20, x = rand() * W
    blob(g, x, y, 180 + rand() * 220, 7 + rand() * 9, `rgba(255,170,120,${0.05 + rand() * 0.07})`)
  }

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
      } else if (arena.id === 'mill') { // rolling fields, and small mills along the ridge
        g.beginPath(); g.ellipse(x + w / 2, base + 30, w * 1.3, 60 + h * 0.3, 0, 0, TAU); g.fill(); g.fillRect(x - 20, base + 30, w + 60, H)
        if (rand() < 0.55) {
          const cx = x + w / 2, top = base - 60 - h * 0.35, ink = g.fillStyle
          g.beginPath(); g.moveTo(cx - 13, base); g.lineTo(cx - 7, top); g.lineTo(cx + 7, top); g.lineTo(cx + 13, base); g.fill()
          g.beginPath(); g.moveTo(cx - 10, top); g.lineTo(cx, top - 12); g.lineTo(cx + 10, top); g.fill()
          const a0 = rand() * 1.5
          for (let i = 0; i < 4; i++) { const a = a0 + i * Math.PI / 2; line(g, cx, top, cx + Math.cos(a) * 34, top + Math.sin(a) * 34, ink, 4) }
        }
      } else if (arena.id === 'moonwell') { // standing stones and the domes of the old observatory
        if (rand() < 0.4) { g.fillRect(x + w * 0.2, base - h * 0.5, w * 0.6, h + H); g.beginPath(); g.arc(x + w / 2, base - h * 0.5, w * 0.36, Math.PI, 0); g.fill(); const ink = g.fillStyle; line(g, x + w / 2, base - h * 0.5 - w * 0.3, x + w / 2 + 26, base - h * 0.5 - w * 0.3 - 30, ink, 5) }
        else { g.beginPath(); g.moveTo(x + 6, base + 40); g.lineTo(x + 14, base - h * 0.7); g.lineTo(x + w * 0.5, base - h * 0.8); g.lineTo(x + w * 0.62, base + 40); g.fill() }
        g.fillRect(x - 10, base + 20, w + 50, H)
      } else { // cistern arches
        g.beginPath(); g.rect(x, base - h - 40, w + 20, h + H); g.moveTo(x + w - 6, base + 60); g.lineTo(x + w - 6, base - h + 20); g.arc(x + w / 2 + 10, base - h + 20, w / 2 - 16, 0, Math.PI, true); g.lineTo(x + 26, base + 60); g.fill('evenodd')
      }
      x += w + rand() * 30
    }
    const haze = g.createLinearGradient(0, base - 80, 0, base + 90)
    haze.addColorStop(0, low + '00'); haze.addColorStop(1, low + '3a')
    g.fillStyle = haze; g.fillRect(0, base - 80, W, 170)
  }
  if (arena.id === 'mill') for (const [cx, cy, k] of MILLS) { // two near mills; their sails turn in drawLife
    g.fillStyle = 'rgba(10,8,22,0.8)'
    g.beginPath(); g.moveTo(cx - 44 * k, H); g.lineTo(cx - 20 * k, cy - 6); g.lineTo(cx + 20 * k, cy - 6); g.lineTo(cx + 44 * k, H); g.fill()
    g.beginPath(); g.moveTo(cx - 26 * k, cy - 6); g.lineTo(cx, cy - 40 * k); g.lineTo(cx + 26 * k, cy - 6); g.fill()
    for (let i = 0; i < 3; i++) { g.fillStyle = 'rgba(255,210,130,0.55)'; g.fillRect(cx - 5 * k, cy + (40 + i * 70) * k, 10 * k, 14 * k) }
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

/** A face for the talk between stages, on a 128 pixel square. */
export function portrait(canvas, who, look) {
  const g = canvas.getContext('2d')
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 128, 128); g.lineCap = 'round'
  if (look) {
    glow(g, 64, 60, 64, look.light, 0.8)
    blob(g, 64, 124, 44, 30, look.coat); line(g, 30, 104, 98, 104, look.trim, 5)
    blob(g, 64, 58, 37, 34, look.light); blob(g, 70, 55, 24, 27, 'rgba(255,250,230,0.55)')
    g.strokeStyle = 'rgba(70,30,20,0.35)'; g.lineWidth = 2
    for (const rx of [13, 27]) { g.beginPath(); g.ellipse(64, 58, rx, 34, 0, 0, TAU); g.stroke() }
    g.fillStyle = '#241722'; g.fillRect(45, 17, 38, 10); g.fillRect(51, 88, 26, 8)
    line(g, 64, 17, 56, 6, '#241722', 4)
    // each warden wears their own look
    const eyes = { cinder: [8, 8], brine: [8, 4.5], sorrel: [6, 8], damson: [8, 8] }[who] || [8, 8]
    blob(g, 58, 58, 5, eyes[1], '#1a0f18'); blob(g, 80, 58, 4.5, eyes[1], '#1a0f18')
    if (who === 'brine') { line(g, 50, 47, 64, 51, '#1a0f18', 3); line(g, 74, 51, 88, 47, '#1a0f18', 3) }
    if (who === 'sorrel') { g.strokeStyle = '#1a0f18'; g.lineWidth = 3; g.beginPath(); g.arc(69, 68, 10, 0.3, Math.PI - 0.3); g.stroke() }
    if (who === 'damson') for (const x of [58, 80]) { g.strokeStyle = '#241722'; g.lineWidth = 2.5; g.beginPath(); g.arc(x, 58, 11, 0, TAU); g.stroke() }
    if (who === 'damson') line(g, 69, 58, 69.5, 58, '#241722', 2.5)
    if (who === 'cinder') { g.strokeStyle = '#1a0f18'; g.lineWidth = 3; g.beginPath(); g.arc(69, 70, 7, 0.2, Math.PI * 0.75); g.stroke() }
  } else if (who === 'queen') {
    glow(g, 64, 64, 64, '#ff5a6e', 0.5)
    for (const s of [-1, 1]) { blob(g, 64 + s * 40, 50, 30, 20, '#2a1650', s * -0.5); blob(g, 64 + s * 34, 86, 22, 14, '#3b1d5c', s * 0.5); line(g, 64 + s * 10, 34, 64 + s * 26, 10, '#1a0e30', 4); ball(g, 64 + s * 26, 10, 5, '#b9a8ff') }
    ball(g, 64, 64, 30, '#1d1036'); ball(g, 52, 62, 8, '#ff5a6e'); ball(g, 76, 62, 8, '#ff5a6e'); ball(g, 52, 62, 3, '#140a26'); ball(g, 76, 62, 3, '#140a26')
    for (let i = -1; i <= 1; i++) line(g, 64 + i * 14, 38, 64 + i * 19, 22 - (i ? 0 : 8), '#e9c46a', 5)
  } else if (who === 'umbra') {
    glow(g, 64, 64, 64, '#8f7dff', 0.9)
    ball(g, 64, 64, 42, '#05030f'); g.strokeStyle = '#cfc4ff'; g.lineWidth = 3; g.beginPath(); g.arc(64, 64, 42, 0, TAU); g.stroke()
    g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.arc(64, 64, 41, -2.4, -1.5); g.stroke()
    blob(g, 64, 64, 22, 5, '#b0a4ff'); blob(g, 64, 64, 5, 5, '#05030f')
  } else { // the night itself tells this part
    glow(g, 64, 64, 60, '#ffe9c4', 0.35)
    ball(g, 64, 64, 30, '#fdf0d2'); ball(g, 76, 56, 27, '#191430')
    for (const [x, y, r] of [[30, 30, 2.5], [98, 92, 2], [100, 34, 1.5], [26, 96, 1.5]]) ball(g, x, y, r, '#fff3da')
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
  // dressing, from its own dice so the brickwork above stays as it was
  const dice = rng(91), open = (c, r) => (arena.map[mod(r, ROWS)] || '')[mod(c, COLS)] === '.'
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (!at(c, r)) continue
    const x = c * T, y = r * T, roll = dice(), b = dice(), k = dice()
    if (at(c, r + 1) && at(c - 1, r) && at(c + 1, r) && r < ROWS - 1 && roll < 0.3) { // a lit window in thick walls
      const wx = x + 13, wy = y + 14
      g.fillStyle = 'rgba(0,0,0,0.5)'; g.beginPath(); g.rect(wx - 2, wy, 18, 24); g.arc(wx + 7, wy, 9, Math.PI, 0); g.fill()
      g.fillStyle = arena.lamp; g.globalAlpha = 0.55 + b * 0.3; g.beginPath(); g.rect(wx, wy, 14, 20); g.arc(wx + 7, wy, 7, Math.PI, 0); g.fill(); g.globalAlpha = 1
      g.fillStyle = 'rgba(20,12,24,0.8)'; g.fillRect(wx + 6, wy - 7, 2, 27); g.fillRect(wx, wy + 8, 14, 2)
      glow(g, wx + 7, wy + 8, 30, arena.lamp, 0.22)
    } else if (!at(c, r + 1) && open(c, r + 1) && open(c, r + 2) && (c * 7 + r * 3) % 5 !== 0 && roll < 0.34) { // something hanging under a ledge
      const hx = x + 8 + b * 24, len = 12 + k * 30
      if (arena.id === 'kiln' || arena.id === 'moonwell') { // chains
        for (let i = 0; i < len; i += 6) { g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 1.6; g.beginPath(); g.ellipse(hx, y + T + i + 3, 2, 3.4, 0, 0, TAU); g.stroke() }
      } else { // creeper, icicles in the orchard
        if (arena.id === 'orchard') { g.fillStyle = 'rgba(220,242,255,0.75)'; g.beginPath(); g.moveTo(hx - 4, y + T); g.lineTo(hx, y + T + len * 0.8); g.lineTo(hx + 4, y + T); g.fill() }
        else { line(g, hx, y + T, hx + (k - 0.5) * 6, y + T + len, arena.moss, 1.8); for (let i = 6; i < len; i += 7) blob(g, hx + (i % 2 ? 3 : -3), y + T + i, 3, 1.8, arena.moss, i % 2 ? 0.6 : -0.6) }
      }
    } else if (!at(c, r - 1) && open(c, r - 1) && roll > 0.86) { // a pair of candles on top
      for (const [dx, h2] of [[b * 20 + 6, 8 + k * 5], [b * 20 + 13, 5 + k * 3]]) {
        g.fillStyle = '#e8dcc8'; g.fillRect(x + dx - 1.5, y - h2, 3, h2)
        blob(g, x + dx, y - h2 - 3, 1.8, 3.2, '#ffd27a'); glow(g, x + dx, y - h2 - 3, 12, arena.lamp, 0.5)
      }
    }
  }
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas
    this.g = canvas.getContext('2d', { alpha: false })
    this.parts = []; this.rings = []; this.looks = []; this.words = []; this.trails = new Map(); this.husks = []; this.echoes = []
    this.zoom = 0; this.zx = W / 2; this.zy = H / 2
    this.t = 0; this.shake = 0; this.flash = 0
    this.weather = Array.from({ length: 90 }, (_, i) => { const r = rng(i * 97 + 11); r(); return { x: r() * W, y: r() * H, s: 0.4 + r(), p: r() * TAU } })
  }

  setArena(arena, solid) {
    this.arena = arena; this.solid = solid; this.lamps = lampSpots(solid)
    this.parts.length = 0; this.rings.length = 0; this.words.length = 0; this.trails.clear(); this.zoom = 0; this.husks.length = 0; this.echoes.length = 0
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
    if (!this.vig) { // darker toward the corners
      this.vig = make(W / 4, H / 4)
      const v = this.vig.getContext('2d'), r = v.createRadialGradient(W / 8, H / 8, H / 6, W / 8, H / 8, W / 6.2)
      r.addColorStop(0, 'rgba(0,0,12,0)'); r.addColorStop(1, 'rgba(0,0,12,0.42)')
      v.fillStyle = r; v.fillRect(0, 0, W / 4, H / 4)
    }
  }

  lookOf(p) { return p.shade ? SHADE : ARCHERS[p.archer] }
  look(seat) { return this.looks[seat] || (this.looks[seat] = { run: 0, squash: 0, cape: 0, lift: 0 }) }

  burst(x, y, color, n, speed = 220, opts = {}) {
    n = Math.ceil(n * (this.quality ? this.quality.particles : 1))
    for (let i = 0; i < n && this.parts.length < 320; i++) {
      const a = Math.random() * TAU, v = speed * (0.3 + Math.random() * 0.7)
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (opts.up || 0), life: 0, max: (opts.life || 0.6) * (0.6 + Math.random() * 0.6), r: (opts.r || 3) * (0.6 + Math.random() * 0.8), color, g: opts.g ?? 600, add: opts.add ?? true })
    }
  }
  ring(x, y, color, size = 60) { this.rings.push({ x, y, color, size, t: 0 }) }
  /** A shout that floats up from where something happened. */
  word(x, y, text, color) { this.words.push({ x: Math.max(70, Math.min(W - 70, x)), y: Math.max(40, y), text, color, t: 0 }) }
  punch(x, y) { this.zoom = 1; this.zx = x; this.zy = y }
  /** What a fallen archer leaves behind: a dark lantern that tumbles to the floor and smokes. */
  husk(x, y, look, vx = 0) { if (this.husks.length > 7) this.husks.shift(); this.husks.push({ x, y: y - 14, vx: vx + (Math.random() - 0.5) * 120, vy: -260, rot: 0, spin: (Math.random() - 0.5) * 14, rest: false, t: 0, look }) }
  newRound() { this.parts.length = 0; this.husks.length = 0; this.echoes.length = 0 }

  tick(dt) {
    this.t += dt
    this.shake = Math.max(0, this.shake - dt * 30)
    this.flash = Math.max(0, this.flash - dt * 3)
    this.zoom = Math.max(0, this.zoom - dt * 1.1)
    for (const w of this.words) w.t += dt
    this.words = this.words.filter(w => w.t < 1.1)
    for (const p of this.parts) { p.life += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - dt * 2 }
    this.parts = this.parts.filter(p => p.life < p.max)
    for (const r of this.rings) r.t += dt * 3
    for (const e of this.echoes) e.t += dt * 4.5
    this.echoes = this.echoes.filter(e => e.t < 1)
    for (const h of this.husks) {
      h.t += dt
      if (h.rest) continue
      h.vy = Math.min(700, h.vy + 1500 * dt); h.rot += h.spin * dt
      const nx = mod(h.x + h.vx * dt, W), ny = mod(h.y + h.vy * dt, H)
      if (solidAt(this.solid, nx, h.y)) h.vx = -h.vx * 0.5; else h.x = nx
      if (solidAt(this.solid, h.x, ny + 9)) { if (h.vy > 160) { h.vy = -h.vy * 0.35; h.vx *= 0.6; h.spin *= 0.5 } else { h.rest = true; h.rot = h.spin > 0 ? 1.2 : -1.2 } } else h.y = ny
    }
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
    g.translate(this.ox + sx, this.oy + sy)
    if (this.zoom > 0 && !settings.reducedMotion) { // lean in on the decisive hit, never past the arena's edge
      const k = 1 + 0.16 * Math.sin(Math.min(1, this.zoom) * Math.PI)
      g.translate(this.zx * s * (1 - k), this.zy * s * (1 - k)); g.scale(k, k)
    }
    g.drawImage(this.back, 0, 0)
    g.scale(s, s)
    g.lineCap = 'round'; g.lineJoin = 'round'

    if (q.level >= 2) this.drawLife(g, settings)
    this.drawLamps(g)
    for (const c of sim.chestList) this.drawChest(g, c)
    for (const b of sim.brambles) this.wrapped(b.x, b.y, 50, (x, y) => this.drawBramble(g, b, x, y))
    for (const h of this.husks) this.drawHusk(g, h)
    for (const e of this.echoes) { // the blur a dash leaves
      g.globalAlpha = (1 - e.t) * 0.4
      blob(g, e.x, e.y + 2, 9, 11, e.color); blob(g, e.x, e.y - 13, 11, 10, e.color)
    }
    g.globalAlpha = 1
    this.drawTrails(g, sim)
    for (const a of sim.arrows) this.drawArrow(g, a, alpha)
    for (const f of sim.foes) this.wrapped(f.x, f.y, f.max ? 110 : 50, (x, y) => this.drawFoe(g, f, x, y))
    for (const p of sim.players) if (p.alive) {
      const x = p.x, y = p.y
      this.animate(p, frameDt)
      if (p.dash > 0 && q.level >= 1 && (this.echoes.length === 0 || Math.hypot(this.echoes[this.echoes.length - 1].x - x, this.echoes[this.echoes.length - 1].y - y) > 22)) this.echoes.push({ x, y, t: 0, color: this.lookOf(p).light })
      this.wrapped(x, y, 50, (x, y) => this.drawArcher(g, p, x, y))
    }
    this.drawWeather(g, frameDt, settings)
    if (q.level >= 2) this.drawDark(g, sim)

    // everything that shines goes on after the dark
    g.globalCompositeOperation = 'lighter'
    if (q.level >= 1) {
      for (const l of this.lamps) glow(g, l.x, l.y, 46, this.arena.lamp, 0.35 + Math.sin(this.t * 3 + l.x) * 0.04)
      for (const p of sim.players) if (p.alive) this.wrapped(p.x, p.y, 60, (x, y) => glow(g, x, y - 14, 34, this.lookOf(p).light, 0.55))
      for (const a of sim.arrows) {
        if (a.kind === 'plain' || a.state === 'rest') continue
        this.wrapped(a.x, a.y, 40, (x, y) => glow(g, x, y, 24, CHARMS[a.kind].color, 0.7))
      }
    }
    if (q.level >= 1) for (const f of sim.foes) if (f.type === 'bolt') glow(g, f.x, f.y, 22, '#ff7ad0', 0.6)
    if (sim.boss && !sim.boss.gone && sim.boss.type === 'umbra') glow(g, sim.boss.x, sim.boss.y, 130, sim.boss.mood === 'gather' ? '#ff5a8a' : '#8f7dff', 0.5 * (sim.boss.fade ?? 1))
    for (const b of sim.blasts) { const k = b.age / 0.3; this.wrapped(b.x, b.y, 120, (x, y) => glow(g, x, y, 60 + k * 70, '#ffb45a', 1 - k)) }
    for (const p of this.parts) if (p.add) { g.globalAlpha = 1 - p.life / p.max; ball(g, p.x, p.y, p.r * (1 - p.life / p.max * 0.5), p.color) }
    g.globalAlpha = 1
    g.globalCompositeOperation = 'source-over'
    for (const p of this.parts) if (!p.add) { g.globalAlpha = 1 - p.life / p.max; ball(g, p.x, p.y, p.r, p.color) }
    g.globalAlpha = 1
    for (const r of this.rings) { g.globalAlpha = 1 - r.t; g.strokeStyle = r.color; g.lineWidth = 4 * (1 - r.t) + 1; g.beginPath(); g.arc(r.x, r.y, 8 + r.size * r.t, 0, TAU); g.stroke() }
    g.globalAlpha = 1
    for (const p of sim.players) if (p.alive) { this.drawBadge(g, p, sim); if (p.drawing && p.guide) this.drawGuide(g, p) }
    g.textAlign = 'center'
    for (const w of this.words) {
      const pop = Math.min(1, w.t * 8)
      g.globalAlpha = Math.min(1, (1.1 - w.t) * 3)
      g.font = `700 ${Math.round(14 + pop * 10)}px B612, sans-serif`
      g.lineWidth = 5; g.strokeStyle = 'rgba(10,6,20,0.85)'
      g.strokeText(w.text, w.x, w.y - w.t * 34); g.fillStyle = w.color; g.fillText(w.text, w.x, w.y - w.t * 34)
    }
    g.globalAlpha = 1
    if (this.flash > 0 && !settings.reducedMotion) { g.fillStyle = `rgba(255,240,220,${this.flash * 0.3})`; g.fillRect(0, 0, W, H) }
    g.restore()
  }

  /** Slow movement in the distance, so no arena ever sits still. */
  drawLife(g, settings) {
    const t = settings.reducedMotion ? 0 : this.t, id = this.arena.id
    if (id === 'belfry') { // the clock's second hand, and bats about the spires
      const a = Math.floor(t) * Math.PI / 30 - Math.PI / 2
      line(g, W / 2, 300, W / 2 + Math.cos(a) * 118, 300 + Math.sin(a) * 118, 'rgba(255,214,150,0.35)', 2)
      for (let i = 0; i < 5; i++) {
        const x = mod(i * 317 + t * (26 + i * 7), W + 80) - 40, y = 120 + i * 47 + Math.sin(t * 1.3 + i * 2) * 26, w = Math.sin(t * 11 + i) * 5
        g.strokeStyle = 'rgba(8,6,18,0.7)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x - 9, y - w); g.quadraticCurveTo(x - 4, y - 4, x, y); g.quadraticCurveTo(x + 4, y - 4, x + 9, y - w); g.stroke()
      }
    } else if (id === 'kiln') { // smoke rising, the furnace breathing below
      for (let i = 0; i < 12; i++) { const k = mod(t * 0.07 + i / 12, 1); blob(g, 90 + i * 103 + Math.sin(k * 7 + i) * 24, 640 - k * 560, 14 + k * 34, 12 + k * 26, `rgba(30,14,18,${0.3 * (1 - k)})`) }
      g.globalCompositeOperation = 'lighter'
      glow(g, W / 2, H + 60, 420, '#ff6a2a', 0.28 + Math.sin(t * 2.1) * 0.07)
      g.globalCompositeOperation = 'source-over'
    } else if (id === 'orchard') { // northern lights
      g.globalCompositeOperation = 'lighter'
      for (let i = 0; i < 3; i++) {
        g.strokeStyle = ['rgba(90,255,190,0.06)', 'rgba(110,190,255,0.06)', 'rgba(190,140,255,0.05)'][i]; g.lineWidth = 46 - i * 8
        g.beginPath()
        for (let x = -40; x <= W + 40; x += 80) { const y = 90 + i * 42 + Math.sin(x * 0.006 + t * 0.3 + i * 2) * 40 + Math.sin(x * 0.013 - t * 0.2) * 18; x < 0 ? g.moveTo(x, y) : g.lineTo(x, y) }
        g.stroke()
      }
      g.globalCompositeOperation = 'source-over'
    } else if (id === 'mill') { // sails turning in the wind
      for (const [cx, cy, k] of MILLS) {
        const a0 = t * 0.5 * (k < 1 ? 1.2 : 1)
        for (let i = 0; i < 4; i++) {
          const a = a0 + i * Math.PI / 2, c = Math.cos(a), s2 = Math.sin(a), len = 150 * k
          line(g, cx, cy, cx + c * len, cy + s2 * len, 'rgba(10,8,22,0.85)', 5 * k)
          g.fillStyle = 'rgba(30,22,34,0.55)'
          g.beginPath(); g.moveTo(cx + c * len * 0.25, cy + s2 * len * 0.25); g.lineTo(cx + c * len, cy + s2 * len); g.lineTo(cx + c * len - s2 * 26 * k, cy + s2 * len + c * 26 * k); g.lineTo(cx + c * len * 0.25 - s2 * 26 * k, cy + s2 * len * 0.25 + c * 26 * k); g.fill()
        }
        ball(g, cx, cy, 7 * k, 'rgba(10,8,22,0.95)')
      }
    } else if (id === 'moonwell') { // the edge of the dark moon flares and creeps
      g.globalCompositeOperation = 'lighter'
      const cx = W / 2, cy = 250
      for (let i = 0; i < 14; i++) {
        const a = i / 14 * TAU + t * 0.05, len = 150 + Math.sin(t * 0.8 + i * 2.3) * 22
        line(g, cx + Math.cos(a) * 128, cy + Math.sin(a) * 128, cx + Math.cos(a) * len, cy + Math.sin(a) * len, 'rgba(190,175,255,0.10)', 5)
      }
      glow(g, cx, cy, 170 + Math.sin(t * 0.7) * 8, '#8f7dff', 0.10)
      g.globalCompositeOperation = 'source-over'
    } else { // light off the water, wavering on the walls
      g.globalCompositeOperation = 'lighter'
      g.strokeStyle = 'rgba(100,255,210,0.07)'; g.lineWidth = 3
      for (let i = 0; i < 6; i++) {
        g.beginPath()
        for (let x = 0; x <= W; x += 64) { const y = 420 + i * 48 + Math.sin(x * 0.021 + t * (0.9 + i * 0.1) + i) * 12; x ? g.lineTo(x, y) : g.moveTo(x, y) }
        g.stroke()
      }
      g.globalCompositeOperation = 'source-over'
    }
  }

  /** A short ribbon behind every arrow in flight. */
  drawTrails(g, sim) {
    if (this.quality.level < 1) return
    const live = new Set()
    for (const a of sim.arrows) {
      if (a.state !== 'fly') continue
      live.add(a.id)
      let t = this.trails.get(a.id)
      if (!t) this.trails.set(a.id, t = [])
      t.push(a.x, a.y); if (t.length > 16) t.splice(0, 2)
      const color = a.kind === 'plain' ? '#ffe9c0' : CHARMS[a.kind].color
      for (let i = 2; i < t.length; i += 2) {
        if (Math.abs(t[i] - t[i - 2]) > W / 2 || Math.abs(t[i + 1] - t[i - 1]) > H / 2) continue // it wrapped
        g.globalAlpha = (i / t.length) * 0.55
        line(g, t[i - 2], t[i - 1], t[i], t[i + 1], color, 1 + i / 4)
      }
    }
    g.globalAlpha = 1
    for (const id of this.trails.keys()) if (!live.has(id)) this.trails.delete(id)
  }

  /** Where the arrow being drawn will go, shown to people who are getting help with their aim. */
  drawGuide(g, p) {
    const aim = p.guide.aim, speed = ARROW_SPEED * (0.82 + 0.18 * p.charge)
    let x = p.x, y = p.y - 3, vx = Math.cos(aim) * speed, vy = Math.sin(aim) * speed
    const dt = 1 / 60
    for (let i = 1; i < p.guide.length; i++) {
      if (i * dt > ARROW_STRAIGHT) vy = Math.min(900, vy + ARROW_GRAVITY * dt)
      x = mod(x + vx * dt, W); y = mod(y + vy * dt, H)
      if (solidAt(this.solid, x, y)) break
      if (i % 3 === 0) { g.globalAlpha = 0.7 * (1 - i / p.guide.length); ball(g, x, y, 2.6, this.lookOf(p).light) }
    }
    g.globalAlpha = 1
  }

  drawMoon(g, f, x, y) {
    const sway = Math.sin(this.t * 2 + f.wait) * 0.2
    line(g, x, y - 40, x, y - 17, 'rgba(255,230,190,0.25)', 1.5)
    g.save(); g.translate(x, y); g.rotate(sway)
    ball(g, 0, 0, 18, '#ffe7b0'); ball(g, -4, -4, 11, '#fff6da')
    g.strokeStyle = '#b4763a'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 18, 0, TAU); g.stroke()
    g.beginPath(); g.arc(0, 0, 8, 0, TAU); g.stroke()
    ball(g, 0, 0, 3, '#e2603a')
    g.restore()
  }

  drawBoss(g, f, x, y) {
    const hurt = f.guard > 0.18, t = this.t
    g.save(); g.translate(x, y); g.globalAlpha = Math.min(1, 0.2 + f.age) * (f.fade ?? 1)
    if (f.type === 'umbra') {
      const angry = f.mood === 'gather', edge = hurt ? '#ffffff' : angry ? '#ff5a8a' : '#cfc4ff', rage = f.hp <= f.max / 2
      // shards of the dark it broke off, circling
      for (let i = 0; i < 7; i++) {
        const a = f.spin + i / 7 * TAU, r = 62 + Math.sin(t * 2 + i) * 4 + (angry ? -8 : 0)
        g.save(); g.translate(Math.cos(a) * r, Math.sin(a) * r); g.rotate(a + t)
        g.fillStyle = '#0b0718'; g.beginPath(); g.moveTo(0, -9); g.lineTo(6, 5); g.lineTo(-6, 5); g.fill()
        g.strokeStyle = edge; g.lineWidth = 1.2; g.stroke()
        g.restore()
      }
      ball(g, 0, 0, 46, hurt ? '#efe8ff' : '#05030f')
      g.strokeStyle = edge; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 46, 0, TAU); g.stroke()
      g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 45, f.spin * 0.6, f.spin * 0.6 + 0.9); g.stroke()
      // one narrow eye, wider when it is about to act
      const open = angry ? 9 : 3.5 + Math.sin(t * 1.3) * 1.2
      blob(g, 0, 0, 22, open, angry ? '#ff5a8a' : '#b0a4ff'); blob(g, 0, 0, 5, Math.min(open, 7), '#05030f')
      if (rage) for (const s of [-1, 1]) line(g, s * 14, -24, s * 30, -8 + Math.sin(t * 9 + s) * 2, edge, 1.5) // cracks
    } else if (f.type === 'toad') {
      const squat = f.vy === 0 ? Math.sin(t * 3) * 2 : f.vy < 0 ? -5 : 4
      blob(g, -30, 20, 16, 10, '#3a1420', -0.4); blob(g, 30, 20, 16, 10, '#3a1420', 0.4)
      blob(g, 0, 2 + squat / 2, 42, 34 - squat, hurt ? '#fff1d0' : '#4a1c26')
      blob(g, 0, 12, 28, 18, hurt ? '#fff' : '#a4472e')
      for (const [cx, cy, r] of [[-18, -12, 4], [14, -16, 5], [26, 0, 3], [-28, 2, 3]]) ball(g, cx, cy, r, `rgba(255,140,60,${0.6 + Math.sin(t * 5 + cx) * 0.3})`)
      for (const s of [-1, 1]) { ball(g, s * 17, -28, 12, '#4a1c26'); ball(g, s * 17, -29, 7, '#ffd25a'); blob(g, s * 17, -29, 2, 6, '#210a0e') }
      g.strokeStyle = '#210a0e'; g.lineWidth = 3; g.beginPath(); g.moveTo(-24, 0); g.quadraticCurveTo(0, 14, 24, 0); g.stroke()
    } else {
      const flap = Math.sin(t * (f.mood === 'dive' ? 20 : 7)), angry = f.mood !== 'drift'
      for (const s of [-1, 1]) {
        blob(g, s * 48, -14 - flap * 14, 42, 23 + flap * 4, hurt ? '#fff' : '#2a1650', s * (-0.35 - flap * 0.3))
        blob(g, s * 38, 20 - flap * 6, 27, 16, hurt ? '#fff' : '#3b1d5c', s * (0.5 + flap * 0.2))
        ball(g, s * 56, -18 - flap * 16, 9, angry ? '#ff5a6e' : '#8f78ff'); ball(g, s * 56, -18 - flap * 16, 4, '#140a26')
        line(g, s * 8, -30, s * 26, -54 + flap * 4, '#1a0e30', 3); ball(g, s * 26, -54 + flap * 4, 4, '#b9a8ff')
      }
      blob(g, 0, 6, 19, 34, hurt ? '#f4eaff' : '#170c2c')
      for (let i = 0; i < 4; i++) line(g, -15 + i, 6 + i * 8, 15 - i, 6 + i * 8, 'rgba(185,168,255,0.3)', 2)
      ball(g, 0, -24, 17, '#1d1036')
      const eye = angry ? '#ff5a6e' : '#d9ccff'
      ball(g, -7, -26, 5, eye); ball(g, 7, -26, 5, eye)
      for (let i = -1; i <= 1; i++) line(g, i * 9, -40, i * 13, -52 - (i ? 0 : 6), '#e9c46a', 3) // a little crown
    }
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
    const stride = Math.floor(k.run / Math.PI)
    k.run += Math.abs(p.vx) * dt * 0.055
    if (this.quality.level >= 2) {
      if (p.ground && Math.abs(p.vx) > 200 && Math.floor(k.run / Math.PI) !== stride) this.burst(p.x - p.facing * 6, p.y + PH / 2, 'rgba(220,215,235,0.45)', 2, 40, { add: false, g: -40, r: 2.2, life: 0.3 })
      k.dust = (k.dust || 0) - dt
      if (p.wall && p.vy > 60 && k.dust <= 0) { k.dust = 0.07; this.burst(p.x + p.wall * 11, p.y + 8, 'rgba(220,215,235,0.5)', 1, 30, { add: false, g: -80, r: 2.4, life: 0.35 }) }
    }
    k.squash *= Math.max(0, 1 - dt * 9)
    k.cape = lerp(k.cape, -p.vx / 290, Math.min(1, dt * 8))
    k.lift = lerp(k.lift, -p.vy / 700, Math.min(1, dt * 8))
  }

  drawArcher(g, p, x, y) {
    const a = this.lookOf(p), k = this.look(p.seat), f = p.facing
    const running = p.ground && Math.abs(p.vx) > 40
    const bob = running ? Math.abs(Math.sin(k.run)) * 2.5 : Math.sin(this.t * 3 + p.seat) * 0.8
    g.save()
    g.translate(x, y + PH / 2)
    if (p.safe > 0 && Math.sin(this.t * 24) > 0) g.globalAlpha = 0.55
    if (p.ground) blob(g, 0, 1, 14, 3.5, 'rgba(0,0,10,0.4)')
    const sq = k.squash + (p.dash > 0 ? 0.25 : 0)
    g.scale(1 + sq * 0.5, 1 - sq * 0.4)
    k.duck = lerp(k.duck || 0, p.duck ? 1 : 0, 0.35)
    if (k.duck > 0.02) g.scale(1 + k.duck * 0.14, 1 - k.duck * 0.36)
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
    g.strokeStyle = a.light; g.globalAlpha *= 0.75; g.lineWidth = 1.5; g.beginPath(); g.ellipse(0, -15 - bob, 9, 10, 0, f > 0 ? Math.PI * 0.7 : -Math.PI * 0.3, f > 0 ? Math.PI * 1.3 : Math.PI * 0.3); g.stroke(); g.globalAlpha /= 0.75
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
    if (p.drawing && p.charge >= 1 && p.arrows.length) { // drawn all the way: the tip catches the light
      const tw = 3 + Math.sin(this.t * 22) * 1.2
      line(g, 29 - pull - tw * 1.6, 0, 29 - pull + tw * 1.6, 0, '#ffffff', 1.4); line(g, 29 - pull, -tw * 1.6, 29 - pull, tw * 1.6, '#ffffff', 1.4)
    }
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
    if (f.type === 'target') return this.drawMoon(g, f, x, y)
    if (f.max) return this.drawBoss(g, f, x, y)
    if (f.type === 'bolt') {
      const a = Math.atan2(f.vy, f.vx), pulse = 1 + Math.sin(this.t * 18 + f.id) * 0.15
      g.save(); g.translate(x, y); g.rotate(a)
      blob(g, -12, 0, 14, 4, 'rgba(120,60,200,0.35)'); blob(g, -5, 0, 9, 6, 'rgba(160,80,230,0.55)')
      ball(g, 0, 0, 7 * pulse, '#1a0a2c'); ball(g, 0, 0, 4, '#ff7ad0'); ball(g, 1, -1, 1.6, '#fff')
      g.restore()
      return
    }
    const form = Math.min(1, f.age / 0.9)
    g.save(); g.translate(x, y); g.globalAlpha = 0.25 + form * 0.75; g.scale(form, form)
    if (f.type === 'shell') {
      const step = Math.sin(this.t * 9 + f.id) * 3
      g.scale(f.face, 1)
      line(g, -6, 10, -8 - step, 16, '#120a1e', 4); line(g, 5, 10, 7 + step, 16, '#120a1e', 4)
      blob(g, -2, 1, 14, 13, '#1d1230')
      ball(g, 3, -3, 2.4, '#b9a8ff'); ball(g, 8, -3, 2, '#b9a8ff')
      // the hood: a pale plate over its face that turns arrows
      g.fillStyle = '#cfc6e6'; g.beginPath(); g.moveTo(2, -19); g.quadraticCurveTo(22, -14, 19, 6); g.quadraticCurveTo(17, 14, 10, 15); g.quadraticCurveTo(15, 0, 9, -10); g.quadraticCurveTo(6, -15, 2, -19); g.fill()
      g.strokeStyle = '#6f6690'; g.lineWidth = 1.5; g.stroke()
      line(g, 14, -9, 17, 3, 'rgba(255,255,255,0.7)', 1.5)
      line(g, -12, -9, -17, -15, '#1d1230', 3)
      g.restore()
      return
    }
    if (f.type === 'spitter') {
      const puff = f.tell > 0 ? 1 + (0.7 - f.tell) * 0.5 : 1 + Math.sin(this.t * 4 + f.id) * 0.05, w = Math.sin(this.t * 22 + f.id) * 5
      blob(g, -15, -2 + w, 9, 4, '#2c1a4a', -0.6); blob(g, 15, -2 + w, 9, 4, '#2c1a4a', 0.6)
      blob(g, 0, 0, 13 * puff, 12 * puff, '#1a102e')
      blob(g, 0, 5, 8 * puff, 5 * puff, '#3a2360')
      ball(g, 0, -2, 6, f.tell > 0 ? '#ff5a6e' : '#d9ccff'); ball(g, 0, -2, 2.6, '#140a26')
      ball(g, 0, 8 * puff, f.tell > 0 ? 4 : 2.5, f.tell > 0 ? '#ff7ad0' : '#0c0616')
      g.restore()
      return
    }
    const flap = Math.sin(this.t * (f.type === 'hopper' ? 5 : 16) + f.id)
    if (f.type === 'hopper') {
      blob(g, 0, 2, 15, 12 + flap, '#1d1230'); g.strokeStyle = 'rgba(170,150,255,0.5)'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(0, 2, 15, 12 + flap, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke(); line(g, -8, 10, -13, 16, '#1d1230', 4); line(g, 8, 10, 13, 16, '#1d1230', 4)
      line(g, -7, -8, -12, -17, '#1d1230', 3); line(g, 7, -8, 12, -17, '#1d1230', 3)
    } else {
      const s = f.type === 'brute' ? 1.65 : f.type === 'hunter' ? 1.3 : 1
      g.scale(s, s)
      const wing = f.type === 'hunter' ? '#3a1030' : '#241845'
      blob(g, -13, -3 - flap * 5, 12, 6 + flap * 2, wing, -0.4 - flap * 0.3); blob(g, 13, -3 - flap * 5, 12, 6 + flap * 2, wing, 0.4 + flap * 0.3)
      blob(g, 0, 0, 10, 12, '#140c22')
      g.strokeStyle = f.type === 'hunter' ? 'rgba(255,110,130,0.55)' : 'rgba(170,150,255,0.5)'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(0, 0, 10, 12, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke()
      if (f.type === 'brute') for (let i = 0; i < f.hp; i++) ball(g, -6 + i * 6, -16, 2, '#ff8aa0')
    }
    const eye = f.type === 'hunter' ? '#ff5a5a' : '#b9a8ff'
    ball(g, -4, -2, 2.6, eye); ball(g, 4, -2, 2.6, eye)
    g.restore()
  }

  drawBramble(g, b, x, y) {
    const grow = Math.min(1, b.age / 0.35), fade = Math.min(1, (BRAMBLE_LIFE - b.age) / 0.8), r = rng(b.id * 131 + 7)
    g.save(); g.translate(x, y); g.globalAlpha = fade; g.scale(grow, grow)
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + r() * 0.5, len = 22 + r() * 14, bend = (r() - 0.5) * 26, sway = Math.sin(this.t * 2 + i) * 1.5
      const ex = Math.cos(a) * len + sway, ey = Math.sin(a) * len, mx = Math.cos(a) * len * 0.5 - Math.sin(a) * bend, my = Math.sin(a) * len * 0.5 + Math.cos(a) * bend
      g.strokeStyle = i % 2 ? '#3f6b2a' : '#5a8f34'; g.lineWidth = 3.2; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(mx, my, ex, ey); g.stroke()
      line(g, mx, my, mx - Math.sin(a) * 6, my + Math.cos(a) * 6, '#d8f08a', 1.6); line(g, ex, ey, ex + Math.cos(a + 1) * 5, ey + Math.sin(a + 1) * 5, '#d8f08a', 1.6)
    }
    ball(g, 0, 0, 5, '#2c4a1e')
    g.restore()
  }

  drawHusk(g, h) {
    const a = h.look, fade = Math.min(1, h.t * 4)
    g.save(); g.translate(h.x, h.y); g.rotate(h.rot); g.globalAlpha = fade
    blob(g, 0, 0, 11, 10, '#3a3040'); blob(g, 0, 0, 6.5, 8, a.coat)
    g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 1; g.beginPath(); g.ellipse(0, 0, 4, 10, 0, 0, TAU); g.stroke()
    g.fillStyle = '#241722'; g.fillRect(-6, -12.5, 12, 3.5); g.fillRect(-4, 9, 8, 3)
    g.restore()
    if (h.rest && this.quality.level >= 1) for (let i = 0; i < 3; i++) { // a thread of smoke
      const k = mod(h.t * 0.5 + i / 3, 1)
      g.globalAlpha = (1 - k) * 0.3 * Math.min(1, Math.max(0, 7 - h.t)); ball(g, h.x + Math.sin(k * 6 + i) * 5, h.y - 10 - k * 34, 3 + k * 5, '#b8b0c8')
    }
    g.globalAlpha = 1
  }

  drawBadge(g, p, sim) {
    const y = p.y - PH / 2 - 24, n = p.arrows.length
    for (let i = 0; i < n && i < MAX_ARROWS; i++) {
      const x = p.x + (i - (n - 1) / 2) * 6, kind = p.arrows[i]
      g.fillStyle = kind === 'plain' ? '#f4ead2' : CHARMS[kind].color
      g.fillRect(x - 1.5, y, 3, 9)
    }
    if (sim.roundTime < 2.2 && sim.players.length > 1) {
      const c = this.lookOf(p)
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
      else if (kind === 'wind') { if (i > 46) break; m.x += (300 + 160 * m.s) * dt; m.y += Math.sin(this.t * 1.5 + m.p) * 16 * dt; if (i % 3) line(g, m.x, m.y, m.x - 10 - 14 * m.s, m.y + 1, 'rgba(255,232,196,0.2)', 1.2); else ball(g, m.x, m.y, 1 + m.s * 0.7, 'rgba(255,214,140,0.55)') }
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
    for (const p of sim.players) if (p.alive) this.wrapped(p.x, p.y, 200, (x, y) => { glow(l, x, y - 10, 180, this.lookOf(p).light, 0.7); glow(l, x, y - 10, 80, '#ffffff', 0.55) })
    for (const a of sim.arrows) if (a.kind !== 'plain' && a.state !== 'rest') glow(l, a.x, a.y, 90, CHARMS[a.kind].color, 0.8)
    for (const c of sim.chestList) glow(l, c.x, c.y, 110, CHARMS[c.charm].color, 0.8)
    for (const b of sim.brambles) glow(l, b.x, b.y, 90, '#b4e04a', 0.5)
    for (const f of sim.foes) glow(l, f.x, f.y, f.max ? 200 : f.type === 'target' ? 100 : 60, f.type === 'target' ? '#ffdd99' : f.type === 'hunter' || f.mood === 'gather' || f.tell > 0 || f.type === 'bolt' ? '#ff5a8a' : f.type === 'toad' ? '#ff9a60' : '#8a78ff', f.max ? 0.9 : 0.6)
    for (const b of sim.blasts) glow(l, b.x, b.y, 260, '#ffb45a', 1 - b.age / 0.3)
    g.globalCompositeOperation = 'multiply'
    g.drawImage(this.light, 0, 0, W, H)
    g.globalCompositeOperation = 'source-over'
    g.drawImage(this.vig, 0, 0, W, H)
  }
}
