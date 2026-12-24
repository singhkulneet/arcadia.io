// Draws the watch on a 2D canvas: a painted backdrop that is made once, then towers, foes, light and weather.
import { COLS, ROWS, TOWERS } from './data.js'

const TAU = Math.PI * 2
const rnd = seed => () => (seed = (seed * 48271) % 2147483647) / 2147483647
function sheet(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return [c, c.getContext('2d')] }

const glows = new Map()
function glow(color) {
  let c = glows.get(color)
  if (!c) {
    const [cv, g] = sheet(128, 128), r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    r.addColorStop(0, color + 'ff'); r.addColorStop(0.25, color + '80'); r.addColorStop(0.6, color + '26'); r.addColorStop(1, color + '00')
    g.fillStyle = r; g.fillRect(0, 0, 128, 128); glows.set(color, c = cv)
  }
  return c
}

const ball = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill() }
const oval = (g, x, y, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill() }
const poly = (g, pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill() }

// ---- towers, drawn in cell units with the cell centre at 0,0
export function drawTower(g, t, time) {
  const lv = t.level, spec = t.spec, kick = t.kick || 0, col = TOWERS[t.type].color
  oval(g, 0.04, 0.3, 0.4, 0.14, 'rgba(0,0,0,.45)')
  // stone footing with a lit upper edge; gold trim on the final forms
  oval(g, 0, 0.24, 0.38, 0.16, '#2b3242'); oval(g, 0, 0.2, 0.36, 0.14, spec ? '#8a7440' : '#57627a'); oval(g, 0, 0.19, 0.3, 0.11, '#3a4358')
  for (let i = 0; i < Math.min(lv, 3); i++) ball(g, -0.12 + i * 0.12, 0.33, 0.035, spec ? '#ffd76a' : '#ffb25c')
  g.save()
  if (t.type === 'brazier') {
    poly(g, [[-0.14, 0.18], [-0.08, -0.08], [0.08, -0.08], [0.14, 0.18]], '#4a3a36')
    poly(g, [[-0.27, -0.14], [0.27, -0.14], [0.16, 0.04], [-0.16, 0.04]], '#7a5443'); poly(g, [[-0.27, -0.14], [0, -0.14], [0, 0.04], [-0.16, 0.04]], '#946450')
    const flames = spec === 'volley' ? [-0.15, 0.15, 0] : [0]
    for (const fx of flames) {
      const f = 1 + Math.sin(time * 11 + t.x * 3 + fx * 20) * 0.1 + kick * 0.35, h = (spec === 'wildfire' ? 0.5 : 0.3 + lv * 0.04) * f * (fx ? 0.75 : 1)
      for (const [w, k, c] of [[0.19, 1, spec === 'wildfire' ? '#ff4d2e' : '#ff6a2a'], [0.13, 0.75, '#ffab3d'], [0.07, 0.48, '#ffe9a0']]) {
        const sway = Math.sin(time * 7 + fx * 9 + k * 4) * 0.05
        g.fillStyle = c; g.beginPath(); g.moveTo(fx - w, -0.14); g.quadraticCurveTo(fx - w, -0.14 - h * k * 0.5, fx + sway, -0.14 - h * k); g.quadraticCurveTo(fx + w, -0.14 - h * k * 0.5, fx + w, -0.14); g.fill()
      }
    }
  } else if (t.type === 'kiln') {
    g.fillStyle = '#8b5138'; g.beginPath(); g.arc(0, 0.06, 0.28, Math.PI, TAU); g.lineTo(0.28, 0.18); g.lineTo(-0.28, 0.18); g.fill()
    g.fillStyle = '#a86646'; g.beginPath(); g.arc(-0.03, 0.05, 0.23, Math.PI, TAU); g.fill()
    oval(g, 0, 0.12, 0.09, 0.07, '#ffb34a'); oval(g, 0, 0.13, 0.05, 0.04, '#fff0b0')
    g.translate(0, -0.14); g.rotate(t.angle); g.translate(-kick * 0.09, 0)
    const big = spec === 'bombard' ? 1.35 : 1
    g.fillStyle = '#2c3140'; g.fillRect(-0.05, -0.11 * big, 0.34, 0.22 * big); g.fillStyle = spec === 'shatter' ? '#8fd8ff' : '#e8a15a'; g.fillRect(0.22, -0.13 * big, 0.08, 0.26 * big)
    ball(g, 0, 0, 0.13 * big, '#3b4256')
  } else if (t.type === 'bell') {
    g.strokeStyle = '#6b7690'; g.lineWidth = 0.07; g.lineCap = 'round'; g.beginPath(); g.moveTo(-0.25, 0.18); g.lineTo(-0.2, -0.3); g.lineTo(0.2, -0.3); g.lineTo(0.25, 0.18); g.stroke()
    g.translate(0, -0.3); g.rotate(Math.sin(time * 1.4 + t.x) * 0.06 + Math.sin(kick * 9) * kick * 0.45)
    const c = spec === 'deep' ? '#4f8fd8' : spec === 'resonance' ? '#b7a2ff' : '#7fc4e8', s = 0.9 + lv * 0.05
    g.scale(s, s)
    g.fillStyle = c; g.beginPath(); g.moveTo(-0.19, 0.34); g.quadraticCurveTo(-0.14, 0.02, 0, 0.02); g.quadraticCurveTo(0.14, 0.02, 0.19, 0.34); g.fill()
    g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(-0.13, 0.3); g.quadraticCurveTo(-0.1, 0.07, -0.02, 0.06); g.lineTo(-0.06, 0.3); g.fill()
    oval(g, 0, 0.34, 0.2, 0.045, '#d9f4ff'); ball(g, 0, 0.4, 0.045, '#ffe9a0')
  } else if (t.type === 'coil') {
    poly(g, [[-0.13, 0.18], [-0.05, -0.34], [0.05, -0.34], [0.13, 0.18]], '#49415f')
    g.strokeStyle = '#c79b6a'; g.lineWidth = 0.045
    for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(0, 0.06 - i * 0.1, 0.14 - i * 0.015, 0.045, 0, 0, TAU); g.stroke() }
    ball(g, 0, -0.42, 0.11 + lv * 0.008 + kick * 0.03, spec === 'overload' ? '#ffb0f0' : '#c79bff'); ball(g, -0.03, -0.45, 0.045, '#fff')
    if (spec === 'tempest') for (let i = 0; i < 3; i++) { const a = time * 2.5 + i * TAU / 3; ball(g, Math.cos(a) * 0.23, -0.42 + Math.sin(a) * 0.08, 0.035, '#e6d4ff') }
  } else if (t.type === 'lens') {
    poly(g, [[-0.2, 0.2], [-0.04, -0.12], [0.04, -0.12], [0.2, 0.2], [0.11, 0.2], [0, -0.02], [-0.11, 0.2]], '#6d5b3f')
    g.translate(0, -0.2); g.rotate(t.angle)
    const s = spec === 'focus' ? 1.25 : 1
    oval(g, 0, 0, 0.12 * s, 0.25 * s, '#c9a24a'); oval(g, 0.01, 0, 0.085 * s, 0.2 * s, '#fff3bd'); oval(g, 0.03, -0.06, 0.03, 0.08, '#fff')
    if (spec === 'prism') { poly(g, [[0.17, -0.12], [0.3, 0], [0.17, 0.12]], '#9ff0ff') }
  } else {
    const gold = spec === 'queen' ? '#ffd23f' : '#e3a53c'
    for (const [y, w] of [[0.1, 0.25], [-0.03, 0.22], [-0.15, 0.17], [-0.25, 0.1]]) { oval(g, 0, y, w, 0.085, gold); oval(g, 0, y + 0.035, w * 0.92, 0.035, 'rgba(90,45,0,.35)') }
    oval(g, 0, 0.09, 0.055, 0.05, '#3a2408')
    for (let i = 0; i < (spec === 'swarm' ? 6 : lv); i++) { const a = time * (2 + i * 0.3) + i * 2; const x = Math.cos(a) * 0.34, y = -0.15 + Math.sin(a * 1.7) * 0.16; ball(g, x, y, 0.035, '#ffd23f'); ball(g, x - 0.02, y - 0.03, 0.022, 'rgba(255,255,255,.8)') }
    if (spec === 'queen') poly(g, [[-0.09, -0.32], [-0.09, -0.45], [-0.04, -0.38], [0, -0.47], [0.04, -0.38], [0.09, -0.45], [0.09, -0.32]], '#ffe27a')
  }
  g.restore()
}

// ---- foes, facing right in cell units. Frost spirits with warm little eyes would look friendly, so theirs are dark.
export function drawFoe(g, e, time) {
  const f = e.f, r = f.size, p = time * 4 + e.phase, bob = Math.sin(p) * 0.04
  const eyes = (x, y, k = 1) => { ball(g, x, y - 0.05 * k, 0.035 * k, '#0b1630'); ball(g, x + 0.1 * k, y - 0.05 * k, 0.035 * k, '#0b1630') }
  oval(g, 0, r * 0.85 + (f.fly ? 0.25 : 0), r * 0.8, r * 0.28, 'rgba(0,0,0,.35)')
  g.save(); g.translate(0, bob - (f.fly ? 0.2 : 0))
  const flip = e.face < 0 ? -1 : 1
  g.scale(flip, 1)
  if (e.type === 'mote') {
    for (let i = 3; i > 0; i--) ball(g, -i * r * 0.45, Math.sin(p - i) * 0.05, r * (0.62 - i * 0.12), 'rgba(160,215,255,.55)')
    ball(g, 0, 0, r, '#9fd4f5'); ball(g, -r * 0.2, -r * 0.25, r * 0.6, '#e6f8ff'); eyes(0, 0.04)
  } else if (e.type === 'skitter') {
    g.strokeStyle = '#6fd8c4'; g.lineWidth = 0.04
    for (let i = -1; i <= 1; i++) { const s = Math.sin(p * 3 + i * 2) * 0.08; g.beginPath(); g.moveTo(i * 0.1, 0.02); g.lineTo(i * 0.16 + s, -0.1); g.lineTo(i * 0.2 + s, r); g.stroke() }
    oval(g, 0, 0, r * 1.25, r * 0.7, '#9ff5e1'); oval(g, -0.04, -0.04, r * 0.7, r * 0.3, '#e3fff8'); eyes(0.07, 0.04, 0.8)
  } else if (e.type === 'husk') {
    poly(g, [[-r, r * 0.6], [-r * 0.9, -r * 0.5], [-r * 0.3, -r], [r * 0.5, -r * 0.8], [r, -r * 0.1], [r * 0.8, r * 0.7]], '#4f6f9e')
    poly(g, [[-r * 0.9, -r * 0.5], [-r * 0.3, -r], [r * 0.5, -r * 0.8], [0, -r * 0.2]], e.armor ? '#a9cdf2' : '#6c87ad')
    poly(g, [[-r * 0.6, r * 0.1], [0, -r * 0.2], [r * 0.3, r * 0.5]], '#3d5881'); eyes(r * 0.25, r * 0.15)
    for (const s of [-1, 1]) oval(g, s * r * 0.45, r * 0.75 + Math.max(0, Math.sin(p * 1.4) * s) * -0.07, r * 0.28, r * 0.17, '#35496b')
  } else if (e.type === 'cluster') {
    for (let i = 0; i < 4; i++) { const a = time * 1.6 + i * TAU / 4; ball(g, Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.45, r * 0.55, i % 2 ? '#c3b4f5' : '#e0d7ff') }
    ball(g, 0, 0, r * 0.6, '#f3efff'); eyes(0, 0.04)
  } else if (e.type === 'moth') {
    const flap = Math.abs(Math.sin(p * 3.5)) * 0.8 + 0.25
    for (const s of [-1, 1]) { poly(g, [[0, 0], [-r * 1.5, s * r * 1.5 * flap], [-r * 0.1, s * r * 1.2 * flap], [r * 0.5, s * r * 0.2]], 'rgba(214,236,255,.85)'); ball(g, -r * 0.7, s * r * 0.85 * flap, r * 0.17, '#7aa7e8') }
    oval(g, 0, 0, r * 0.85, r * 0.3, '#8793c4'); ball(g, r * 0.7, 0, r * 0.3, '#aab6e0'); eyes(r * 0.55, 0.05, 0.6)
  } else if (e.type === 'veil') {
    g.fillStyle = '#8d8cff'; g.beginPath(); g.arc(0, -r * 0.15, r, Math.PI, TAU)
    for (let i = 0; i <= 4; i++) g.lineTo(r - i * r * 0.5, r * 0.9 + Math.sin(p * 1.5 + i * 2) * 0.07 - (i % 2) * r * 0.3)
    g.fill(); ball(g, 0, -r * 0.15, r * 0.6, '#c6c5ff'); eyes(0, 0, 1.1)
  } else if (e.type === 'mender') {
    ball(g, 0, 0.02, r, '#5fbf86'); ball(g, -r * 0.15, -r * 0.2, r * 0.7, '#a9f5c0')
    g.fillStyle = '#eafff0'; g.fillRect(-0.035, -r - 0.1, 0.07, 0.19); g.fillRect(-0.095, -r - 0.04, 0.19, 0.07); eyes(0, 0.08)
  } else {
    const s = Math.sin(p * 0.5) * 0.05
    for (const k of [-1, 1]) { oval(g, k * r * 0.45, r * 0.75 + Math.max(0, Math.sin(p * 0.6) * k) * -0.12, r * 0.3, r * 0.2, '#41557f'); poly(g, [[k * r * 0.6, -r * 0.3], [k * r * 1.2, r * 0.1 + s * k], [k * r * 1.05, r * 0.55], [k * r * 0.65, r * 0.2]], '#6f8cc0') }
    poly(g, [[-r * 0.8, r * 0.6], [-r * 0.75, -r * 0.45], [0, -r * 0.75], [r * 0.75, -r * 0.45], [r * 0.8, r * 0.6]], '#9db6e4')
    poly(g, [[-r * 0.75, -r * 0.45], [0, -r * 0.75], [r * 0.75, -r * 0.45], [0, -r * 0.1]], '#e2eeff')
    for (let i = -2; i <= 2; i++) poly(g, [[i * r * 0.24 - 0.07, -r * 0.6], [i * r * 0.3, -r * (1.25 - Math.abs(i) * 0.14)], [i * r * 0.24 + 0.07, -r * 0.6]], '#cfe6ff')
    for (const k of [0.05, 0.3]) ball(g, k * r * 1.4, -r * 0.2, 0.065, e.hp < e.max / 2 ? '#ff6b6b' : '#152a58')
  }
  g.restore()
}

// Cinder, drawn facing right. Level adds tails.
export function drawFox(g, fox, level, time) {
  const run = fox.moving ? Math.sin(time * 16) : 0, hover = Math.sin(time * 3) * 0.02 - (fox.moving ? Math.abs(run) * 0.08 : 0)
  oval(g, 0, 0.26, 0.3, 0.1, 'rgba(0,0,0,.35)')
  g.save(); g.translate(0, hover); g.scale(fox.face < 0 ? -1 : 1, 1); g.translate((fox.kick || 0) * 0.14, 0)
  const tails = level >= 5 ? 3 : level >= 3 ? 2 : 1
  for (let i = 0; i < tails; i++) {
    const sway = Math.sin(time * 4 + i * 1.7) * 0.07, lift = -0.06 - i * 0.14
    g.fillStyle = i ? '#ff8a2a' : '#ff6d24'; g.beginPath(); g.moveTo(-0.16, 0.04); g.quadraticCurveTo(-0.42, 0.12 + lift, -0.5, lift - 0.08 + sway); g.quadraticCurveTo(-0.3, lift - 0.16, -0.1, -0.03); g.fill()
    oval(g, -0.45, lift - 0.07 + sway, 0.07, 0.05, '#fff0b8')
  }
  for (const [x, k] of [[-0.12, 1], [0.12, -1]]) { oval(g, x + run * 0.06 * k, 0.19, 0.055, 0.07, '#b9461c') }
  oval(g, -0.02, 0.05, 0.23, 0.15, '#ff8433'); oval(g, 0.02, 0.1, 0.15, 0.07, '#ffd9a8')
  poly(g, [[0.07, -0.2], [0.09, -0.4], [0.2, -0.24]], '#ff8433'); poly(g, [[0.21, -0.23], [0.34, -0.38], [0.33, -0.17]], '#ff8433'); poly(g, [[0.1, -0.24], [0.11, -0.33], [0.16, -0.25]], '#5a2010')
  ball(g, 0.2, -0.11, 0.15, '#ff9440'); poly(g, [[0.24, -0.1], [0.43, -0.05], [0.24, 0.02]], '#ffd9a8'); ball(g, 0.43, -0.052, 0.025, '#2a0f08')
  ball(g, 0.25, -0.14, 0.028, '#2a0f08'); ball(g, 0.26, -0.15, 0.01, '#fff')
  g.restore()
}

export function createRenderer(canvas) {
  const g = canvas.getContext('2d', { alpha: false })
  let view = { w: 1, h: 1, dpr: 1 }, quality = { level: 2, particles: 0.8 }, box = { x: 0, y: 0, s: 40 }
  let back = null, watch = null, shake = 0, still = false, frost = 0, rim = null
  const shards = []
  const parts = [], fx = [], floats = [], snow = []

  function layout() {
    // Leave room at the top for the counters.
    const st = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sb')) || 0
    const top = 50, bottom = 4 + st
    const s = Math.max(1, Math.min((view.w - 8) / COLS, (view.h - top - bottom) / ROWS))
    box = { x: (view.w - s * COLS) / 2, y: top + (view.h - top - bottom - s * ROWS) / 2, s }
  }

  function paintBackdrop() {
    if (!watch) return
    const d = view.dpr, [c, b] = sheet(view.w * d, view.h * d), map = watch.map, { x, y, s } = box, r = rnd(map.id.length * 7919 + map.id.charCodeAt(0))
    back = c
    b.scale(d, d)
    const sky = b.createLinearGradient(0, 0, view.w * 0.4, view.h)
    sky.addColorStop(0, map.ground[0]); sky.addColorStop(1, map.ground[1])
    b.fillStyle = sky; b.fillRect(0, 0, view.w, view.h)
    for (let i = 0; i < 260; i++) oval(b, r() * view.w, r() * view.h, 6 + r() * s, 3 + r() * s * 0.4, r() < 0.55 ? 'rgba(150,200,255,.035)' : 'rgba(0,0,0,.07)')
    b.save(); b.translate(x, y); b.scale(s, s)
    for (let i = 0; i < 420; i++) { const px = r() * COLS, py = r() * ROWS; b.strokeStyle = r() < 0.5 ? 'rgba(130,210,190,.22)' : 'rgba(210,230,255,.2)'; b.lineWidth = 0.025; b.beginPath(); b.moveTo(px, py); b.lineTo(px - 0.05 + r() * 0.1, py - 0.09 - r() * 0.07); b.stroke() }
    // the trail: shadowed bank, packed earth, snow-dusted edge and stones
    b.lineCap = b.lineJoin = 'round'
    const trail = (w, color, dy = 0) => { b.strokeStyle = color; b.lineWidth = w; for (const pts of map.paths) { b.beginPath(); pts.forEach(([a, c], i) => i ? b.lineTo(a + 0.5, c + 0.5 + dy) : b.moveTo(a + 0.5, c + 0.5 + dy)); b.stroke() } }
    trail(0.98, 'rgba(0,0,0,.4)', 0.07); trail(0.9, '#8fa6c4'); trail(0.8, '#2c2723'); trail(0.72, map.path)
    b.globalAlpha = 0.25; trail(0.36, '#a48c72'); b.globalAlpha = 1
    for (const cell of watch.road) {
      const [a, c] = cell.split(',').map(Number)
      for (let i = 0; i < 9; i++) ball(b, a + 0.2 + r() * 0.6, c + 0.2 + r() * 0.6, 0.015 + r() * 0.035, r() < 0.5 ? 'rgba(0,0,0,.3)' : 'rgba(255,235,210,.22)')
    }
    // frozen water: dark ice with a pale bank, joined where cells touch
    const water = map.water || []
    for (const [w, c] of [[1.04, '#7fa6c8'], [0.9, '#17405f'], [0.62, '#1d537a']]) {
      b.strokeStyle = c; b.lineWidth = w
      for (const [a, c2] of water) {
        b.beginPath(); b.moveTo(a + 0.5, c2 + 0.5); b.lineTo(a + 0.5, c2 + 0.501); b.stroke()
        for (const [n, m] of water) if (Math.abs(n - a) + Math.abs(m - c2) === 1) { b.beginPath(); b.moveTo(a + 0.5, c2 + 0.5); b.lineTo(n + 0.5, m + 0.5); b.stroke() }
      }
    }
    // where the trail crosses the ice, lay planks over it
    for (const [a, c] of water) for (const [dx, dy] of [[1, 0], [0, 1]]) if (watch.road.has((a + dx) + ',' + (c + dy)) && watch.road.has((a - dx) + ',' + (c - dy))) for (let i = 0; i < 6; i++) { b.fillStyle = i % 2 ? '#6a4a33' : '#7b573b'; dx ? b.fillRect(a - 0.05 + i * 0.185, c + 0.12, 0.16, 0.76) : b.fillRect(a + 0.12, c - 0.05 + i * 0.185, 0.76, 0.16) }
    for (const [a, c] of water) for (let i = 0; i < 3; i++) { b.strokeStyle = 'rgba(200,235,255,.3)'; b.lineWidth = 0.02; const px = a + 0.2 + r() * 0.5, py = c + 0.2 + r() * 0.6; b.beginPath(); b.moveTo(px, py); b.lineTo(px + 0.1 + r() * 0.2, py - 0.05 + r() * 0.1); b.stroke() }
    // drifts, frosted tufts and glowing caps on open ground
    for (let i = 0; i < 70; i++) {
      const px = r() * COLS, py = r() * ROWS, cell = Math.floor(px) + ',' + Math.floor(py)
      if (watch.road.has(cell) || watch.rocks.has(cell)) continue
      if (i % 3 === 0) { oval(b, px, py, 0.16 + r() * 0.2, 0.06 + r() * 0.05, 'rgba(190,215,250,.13)'); oval(b, px - 0.04, py - 0.02, 0.11, 0.035, 'rgba(225,240,255,.14)') }
      else if (i % 3 === 1) for (let k = -2; k <= 2; k++) { b.strokeStyle = 'rgba(150,215,200,.4)'; b.lineWidth = 0.022; b.beginPath(); b.moveTo(px + k * 0.03, py); b.lineTo(px + k * 0.065, py - 0.11 + Math.abs(k) * 0.025); b.stroke() }
      else if (i % 9 === 2) for (const [ox, k] of [[0, 1], [0.11, 0.65]]) { ball(b, px + ox, py - 0.06 * k, 0.09 * k, 'rgba(110,240,220,.14)'); b.fillStyle = '#c9d8e8'; b.fillRect(px + ox - 0.012, py - 0.05 * k, 0.024, 0.06 * k); oval(b, px + ox, py - 0.06 * k, 0.055 * k, 0.032 * k, '#59d9c4') }
    }
    // boulders where the map says, pines around the rim and in quiet corners
    const pine = (px, py, k) => {
      oval(b, px + 0.08, py + 0.28 * k, 0.34 * k, 0.11 * k, 'rgba(0,0,0,.4)')
      b.fillStyle = '#2a1d16'; b.fillRect(px - 0.04 * k, py + 0.1 * k, 0.08 * k, 0.2 * k)
      for (let i = 0; i < 3; i++) { const top = py - (0.62 - (2 - i) * 0.06) * k + (2 - i) * -0.0, base = py + (0.18 - i * 0.2) * k, w = (0.38 - i * 0.08) * k
        const h = Math.min(top + (2 - i) * 0.2 * k, base - 0.2 * k)
        poly(b, [[px - w, base], [px, h], [px + w, base]], map.tree); poly(b, [[px, h], [px + w, base], [px, base - 0.04]], 'rgba(0,0,0,.25)'); poly(b, [[px - w * 0.45, h + (base - h) * 0.45], [px, h], [px + w * 0.25, h + (base - h) * 0.3], [px - w * 0.1, h + (base - h) * 0.35]], 'rgba(225,240,255,.6)') }
    }
    for (const [a, c] of map.rocks) {
      const px = a + 0.5, py = c + 0.5
      if ((a * 3 + c) % 3 === 0) { pine(px - 0.16, py, 0.85); pine(px + 0.18, py + 0.12, 0.7); continue }
      oval(b, px + 0.05, py + 0.22, 0.42, 0.15, 'rgba(0,0,0,.4)')
      poly(b, [[px - 0.38, py + 0.22], [px - 0.3, py - 0.12], [px - 0.05, py - 0.3], [px + 0.26, py - 0.16], [px + 0.4, py + 0.22]], '#3c4760')
      poly(b, [[px - 0.3, py - 0.12], [px - 0.05, py - 0.3], [px + 0.26, py - 0.16], [px + 0.02, py - 0.04]], '#8b9dbd'); poly(b, [[px + 0.02, py - 0.04], [px + 0.26, py - 0.16], [px + 0.4, py + 0.22], [px + 0.08, py + 0.22]], '#2b3448')
    }
    b.restore()
    // forest beyond the playing field
    const trees = []
    for (let i = 0; i < 260; i++) { const px = (r() * view.w - x) / s, py = (r() * (view.h + s) - y) / s; if (px < -0.45 || px > COLS + 0.45 || py < -0.3 || py > ROWS + 0.45) trees.push([px, py]) }
    b.save(); b.translate(x, y); b.scale(s, s)
    for (const [px, py] of trees.sort((p, q) => p[1] - q[1])) if (!map.paths.some(p => p.some(([a, c]) => (a < 0 || a >= COLS || c < 0 || c >= ROWS) && Math.hypot(a + 0.5 - px, c + 0.5 - py) < 1.6))) pine(px, py, 0.9 + r() * 0.5)
    b.restore()
    const v = b.createRadialGradient(view.w / 2, view.h / 2, view.h * 0.35, view.w / 2, view.h / 2, view.w * 0.72)
    v.addColorStop(0, 'rgba(3,6,18,0)'); v.addColorStop(1, 'rgba(3,6,18,.62)'); b.fillStyle = v; b.fillRect(0, 0, view.w, view.h)
    const [fc, f] = sheet(view.w / 4, view.h / 4), fr = f.createRadialGradient(fc.width / 2, fc.height / 2, fc.height * 0.3, fc.width / 2, fc.height / 2, fc.width * 0.62)
    fr.addColorStop(0, 'rgba(120,190,255,0)'); fr.addColorStop(1, 'rgba(170,220,255,.9)'); f.fillStyle = fr; f.fillRect(0, 0, fc.width, fc.height); rim = fc
  }

  function spawnParts(x, y, n, color, speed, life, size, rise = 0) {
    n = Math.round(n * quality.particles)
    for (let i = 0; i < n && parts.length < 450; i++) { const a = Math.random() * TAU, v = speed * (0.3 + Math.random()); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - rise, t: life * (0.5 + Math.random() * 0.5), max: life, color, size: size * (0.5 + Math.random()), grav: rise ? -0.4 : 1.2 }) }
  }

  /** Turns a game event into something to look at. */
  function react(e) {
    if (fx.length > 70) fx.splice(0, fx.length - 70)
    if (floats.length > 30) floats.splice(0, floats.length - 30)
    if (e.k === 'die') {
      spawnParts(e.x, e.y, e.boss ? 60 : 6, e.color, e.boss ? 3.5 : 1.8, e.boss ? 1.2 : 0.55, 0.07)
      fx.push({ k: 'ring', x: e.x, y: e.y, r: e.size * (e.boss ? 5 : 2), t: 0, life: e.boss ? 0.8 : 0.3, color: e.color, soft: !e.boss })
      floats.push({ x: e.x, y: e.y - 0.3, text: '+' + e.pay, color: '#ffd27a', t: 0.8 })
      if (e.boss) shake = 0.5
      for (let i = 0, n = Math.round((e.boss ? 18 : 3) * quality.particles); i < n && shards.length < 90; i++) shards.push({ x: e.x, y: e.y, vx: (Math.random() - 0.5) * (e.boss ? 5 : 2.6), vy: -1 - Math.random() * 1.8, a: Math.random() * TAU, spin: (Math.random() - 0.5) * 14, floor: e.y + 0.15 + Math.random() * 0.3, size: e.size * (0.25 + Math.random() * 0.3), color: e.color, t: 1 })
    } else if (e.k === 'boom') { spawnParts(e.x, e.y, 16, '#ffb45c', 2.6, 0.5, 0.08); spawnParts(e.x, e.y, 8, '#6a5a58', 0.9, 0.9, 0.13, 0.4); fx.push({ k: 'flash', x: e.x, y: e.y, r: e.r * 1.8, t: 0, life: 0.3, color: '#ff9a3d' }, { k: 'ring', x: e.x, y: e.y, r: e.r, t: 0, life: 0.35, color: '#ffd9a0' }) }
    else if (e.k === 'spark') spawnParts(e.x, e.y, 3, '#ffb03d', 1.2, 0.3, 0.05)
    else if (e.k === 'toll') fx.push({ k: 'ring', x: e.x, y: e.y, r: e.r, t: 0, life: 0.55, color: e.freeze ? '#ffffff' : '#9fdcff', fill: true })
    else if (e.k === 'zap') { const pts = []; for (let i = 1; i < e.pts.length; i++) { const [ax, ay] = e.pts[i - 1], [bx, by] = e.pts[i]; for (let j = 0; j < 4; j++) { const k = j / 4, w = j ? (Math.random() - 0.5) * 0.3 : 0; pts.push([ax + (bx - ax) * k + w, ay + (by - ay) * k + w]) } } pts.push(e.pts[e.pts.length - 1]); fx.push({ k: 'zap', pts, t: 0, life: 0.18, w: e.over ? 2 : 1 }) }
    else if (e.k === 'beam') fx.push({ k: 'beam', a: e.a, b: e.b, t: 0, life: 0.25, w: e.big ? 1.6 : 1 }, { k: 'flash', x: e.b[0], y: e.b[1], r: 0.7, t: 0, life: 0.25, color: '#ffe27a' })
    else if (e.k === 'flare') { fx.push({ k: 'flash', x: e.x, y: e.y, r: e.r * 2.2, t: 0, life: 0.7, color: '#ffb347' }, { k: 'ring', x: e.x, y: e.y, r: e.r, t: 0, life: 0.5, color: '#ffe2a8', fill: true }); spawnParts(e.x, e.y, 50, '#ffb347', 3.2, 0.9, 0.09, 0.5); shake = 0.25 }
    else if (e.k === 'chip') spawnParts(e.x, e.y, 4, '#c8fbff', 1.4, 0.3, 0.05)
    else if (e.k === 'crack') { spawnParts(e.x, e.y, 14, '#c8fbff', 2.2, 0.5, 0.07); fx.push({ k: 'ring', x: e.x, y: e.y, r: 0.6, t: 0, life: 0.3, color: '#c8fbff' }) }
    else if (e.k === 'swipe') fx.push({ k: 'claw', x: e.x, y: e.y, a: Math.random() * TAU, t: 0, life: 0.2 })
    else if (e.k === 'send') fx.push({ k: 'ring', x: e.x, y: e.y, r: 0.55, t: 0, life: 0.5, color: '#ffb45c' })
    else if (e.k === 'level') { spawnParts(e.x, e.y, 30, '#ffc14d', 2, 0.9, 0.08, 1); floats.push({ x: e.x, y: e.y - 0.5, text: 'Cinder level ' + e.n, color: '#ffc14d', t: 1.8 }) }
    else if (e.k === 'clear') { fx.push({ k: 'ring', x: watch.hearth.x, y: watch.hearth.y, r: 3.5, t: 0, life: 0.9, color: '#ffc27a', fill: true }); spawnParts(watch.hearth.x, watch.hearth.y - 0.4, 34, '#ffb347', 1.6, 1.4, 0.07, 1.4) }
    else if (e.k === 'leak') { frost = 1; fx.push({ k: 'flash', x: e.x, y: e.y, r: 2, t: 0, life: 0.5, color: '#4aa8ff' }); spawnParts(e.x, e.y, 14, '#bfe9ff', 2, 0.6, 0.07); shake = 0.3 }
    else if (e.k === 'build' || e.k === 'upgrade') { spawnParts(e.x, e.y + 0.2, 14, e.color, 1.4, 0.6, 0.06, 0.8); fx.push({ k: 'ring', x: e.x, y: e.y, r: 0.8, t: 0, life: 0.4, color: e.color }) }
    else if (e.k === 'sell') spawnParts(e.x, e.y, 10, '#ffd27a', 1.4, 0.5, 0.06, 0.6)
    else if (e.k === 'honey') floats.push({ x: e.x, y: e.y - 0.4, text: '+' + e.n, color: '#ffe27a', t: 1.4 })
  }

  function hearth(time) {
    const { x, y } = watch.hearth, k = watch.warmth / watch.maxWarmth
    g.save(); g.translate(x, y)
    oval(g, 0, 0.3, 0.55, 0.2, 'rgba(0,0,0,.45)')
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; oval(g, Math.cos(a) * 0.4, 0.18 + Math.sin(a) * 0.17, 0.13, 0.09, i % 2 ? '#66718c' : '#7b88a6') }
    g.strokeStyle = '#5a3a24'; g.lineWidth = 0.1; g.lineCap = 'round'; g.beginPath(); g.moveTo(-0.25, 0.1); g.lineTo(0.2, 0.26); g.moveTo(0.25, 0.1); g.lineTo(-0.2, 0.26); g.stroke()
    for (const [w, h, c, o] of [[0.3, 0.95, '#ff5f2a', 0], [0.21, 0.72, '#ffa234', 1.7], [0.11, 0.45, '#ffefb0', 3.1]]) {
      const hh = h * (0.35 + 0.65 * k) * (1 + Math.sin(time * 9 + o) * 0.09), sw = Math.sin(time * 5 + o * 2) * 0.09
      g.fillStyle = c; g.beginPath(); g.moveTo(-w, 0.12); g.bezierCurveTo(-w * 1.2, -hh * 0.45, sw - 0.05, -hh * 0.5, sw, -hh); g.bezierCurveTo(sw + 0.1, -hh * 0.5, w * 1.2, -hh * 0.45, w, 0.12); g.quadraticCurveTo(0, 0.28, -w, 0.12); g.fill()
    }
    g.restore()
  }

  function light(x, y, r, color, a = 1) { g.globalAlpha = a; g.drawImage(glow(color), x - r, y - r, r * 2, r * 2) }

  return {
    get box() { return box },
    attach(w) { watch = w; parts.length = fx.length = floats.length = shards.length = 0; frost = 0; layout(); paintBackdrop() },
    resize(v) { view = v; canvas.width = Math.round(v.w * v.dpr); canvas.height = Math.round(v.h * v.dpr); layout(); paintBackdrop() },
    setQuality(q) { quality = q },
    calm(v) { still = v },
    react,
    /** Screen (CSS px) to cell coordinates and back. */
    toCell(px, py) { return { x: (px - box.x) / box.s, y: (py - box.y) / box.s } },
    toScreen(x, y) { return { x: box.x + x * box.s, y: box.y + y * box.s } },
    draw(alpha, dt, time, ui) {
      const d = view.dpr
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'
      if (!watch || !back) { g.fillStyle = '#0b1424'; g.fillRect(0, 0, canvas.width, canvas.height); return }
      shake = Math.max(0, shake - dt)
      const sx = still ? 0 : (Math.random() - 0.5) * shake * 9, sy = still ? 0 : (Math.random() - 0.5) * shake * 9
      g.drawImage(back, sx * d, sy * d)
      const { x, y, s } = box
      g.setTransform(s * d, 0, 0, s * d, (x + sx) * d, (y + sy) * d)

      // the night wears on towards morning as waves are held
      const dawn = Math.min(1, watch.cleared / watch.total)
      if (dawn > 0) { g.globalCompositeOperation = 'lighter'; g.fillStyle = `rgba(${Math.round(70 + 60 * dawn)},${Math.round(38 + 22 * dawn)},40,${(dawn * dawn * 0.32).toFixed(3)})`; g.fillRect(-x / s - 1, -y / s - 1, view.w / s + 2, view.h / s + 2); g.globalCompositeOperation = 'source-over' }
      if (watch.map.aurora && quality.level > 1) {
        g.globalCompositeOperation = 'lighter'
        const wide = view.w / s + 2, left = -x / s - 1
        for (let k = 0; k < 3; k++) {
          const t = still ? k : time * (0.12 + k * 0.05) + k * 2.1, base = -y / s + 0.5 + k * 0.75
          g.fillStyle = ['rgba(70,255,170,.055)', 'rgba(90,170,255,.05)', 'rgba(190,110,255,.04)'][k]
          g.beginPath()
          for (let i = 0; i <= 16; i++) { const px = left + wide * i / 16, py = base + Math.sin(i * 0.55 + t * 2) * 0.45; i ? g.lineTo(px, py) : g.moveTo(px, py) }
          for (let i = 16; i >= 0; i--) g.lineTo(left + wide * i / 16, base + 1.3 + Math.sin(i * 0.4 + t * 3) * 0.55)
          g.fill()
        }
        g.globalCompositeOperation = 'source-over'
      }
      if (quality.level > 0) for (const [a, c] of watch.map.water || []) { const k = (time * 0.35 + a * 0.37 + c * 0.61) % 1; if (!watch.road.has(a + ',' + c)) { g.globalAlpha = Math.sin(k * Math.PI) * 0.6; g.fillStyle = '#d8f4ff'; g.fillRect(a + 0.2 + k * 0.4, c + 0.3 + ((a * 7 + c * 3) % 5) * 0.09, 0.18, 0.025) } }
      g.globalAlpha = 1

      // build marks and reach of whatever is picked
      if (ui.sel) {
        const { cx, cy } = ui.sel
        g.lineWidth = 0.05
        if (ui.range) { g.fillStyle = 'rgba(160,215,255,.11)'; g.strokeStyle = 'rgba(190,230,255,.75)'; g.beginPath(); g.arc(cx + 0.5, cy + 0.5, ui.range, 0, TAU); g.fill(); g.stroke() }
        g.strokeStyle = '#ffe2a8'; g.lineWidth = 0.07; g.strokeRect(cx + 0.05, cy + 0.05, 0.9, 0.9)
      }
      if (ui.flaring) { g.strokeStyle = 'rgba(255,190,90,.8)'; g.lineWidth = 0.05; g.strokeRect(0, 0, COLS, ROWS) }

      // things in front are lower down the screen
      const drawn = []
      for (const t of watch.towers) drawn.push({ y: t.cy, t })
      for (const e of watch.foes) { const ex = e.px + (e.x - e.px) * alpha, ey = e.py + (e.y - e.py) * alpha; if (Math.abs(e.x - e.px) > 0.001) e.face = e.x > e.px ? 1 : -1; drawn.push({ y: ey, x: ex, e }) }
      drawn.push({ y: watch.hearth.y, h: true })
      const fox = watch.fox, fx0 = fox.px + (fox.x - fox.px) * alpha, fy0 = fox.py + (fox.y - fox.py) * alpha
      drawn.push({ y: fy0 + 0.05, x: fx0, fox })
      if (ui.fox) { g.strokeStyle = 'rgba(255,180,90,.85)'; g.lineWidth = 0.05; g.setLineDash([0.15, 0.1]); g.beginPath(); g.arc(fx0, fy0, 0.55, 0, TAU); g.stroke(); g.setLineDash([]) }
      drawn.sort((a, b) => a.y - b.y)
      for (const o of drawn) {
        if (o.h) hearth(time)
        else if (o.fox) { g.save(); g.translate(o.x, o.y); drawFox(g, o.fox, watch.foxLevel, time); g.restore() }
        else if (o.t) {
          g.save(); g.translate(o.t.cx, o.t.cy)
          const pop = 1 + (o.t.born || 0) * 0.25; g.scale(pop, pop)
          drawTower(g, o.t, time); g.restore()
        } else {
          const e = o.e, seen = watch.visible(e), born = Math.min(1, e.spawnT * 4 + 0.3)
          g.save(); g.translate(o.x, o.y); g.scale(born, born); g.globalAlpha = seen ? 1 : 0.22
          drawFoe(g, e, time)
          if (e.stun > 0) { g.globalAlpha = 0.55; poly(g, [[0, -e.f.size * 1.2], [e.f.size, 0], [0, e.f.size], [-e.f.size, 0]], '#dff6ff') }
          g.globalAlpha = 1
          if (e.shield > 0 && seen) { const sr = e.f.size * 1.3; g.globalAlpha = 0.25 + 0.06 * e.shield; g.strokeStyle = '#c8fbff'; g.lineWidth = 0.05; g.beginPath(); for (let i = 0; i <= 6; i++) { const a = i * TAU / 6 + time; i ? g.lineTo(Math.cos(a) * sr, Math.sin(a) * sr) : g.moveTo(Math.cos(a) * sr, Math.sin(a) * sr) } g.stroke(); g.globalAlpha = 0.14; g.fillStyle = '#c8fbff'; g.fill(); g.globalAlpha = 1 }
          if (e.burnFor > 0) for (let i = 0; i < 2; i++) { const a = (time * 3 + i * 0.5 + e.phase) % 1; ball(g, Math.sin(e.phase + i * 3) * e.f.size * 0.6, e.f.size * 0.4 - a * 0.5, 0.06 * (1 - a), '#ff9a3d') }
          if (e.slow && seen) { g.strokeStyle = 'rgba(120,200,255,.8)'; g.lineWidth = 0.035; g.beginPath(); g.ellipse(0, e.f.size * 0.85, e.f.size * 0.9, e.f.size * 0.3, 0, 0, TAU); g.stroke() }
          if (e.hp < e.max && seen) { const w = e.f.boss ? 1.3 : 0.56, top = -e.f.size - (e.f.boss ? 0.55 : e.f.fly ? 0.45 : 0.2); g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(-w / 2 - 0.02, top - 0.02, w + 0.04, 0.11); g.fillStyle = e.hp > e.max * 0.5 ? '#7ee787' : e.hp > e.max * 0.25 ? '#ffd35c' : '#ff6b6b'; g.fillRect(-w / 2, top, w * Math.max(0, e.hp / e.max), 0.07) }
          g.restore()
        }
      }

      for (const p of watch.shots) {
        const px = p.px + (p.x - p.px) * alpha, py = p.py + (p.y - p.py) * alpha
        if (p.k === 'shell') { const k = Math.min(1, p.t / p.time), lift = Math.sin(k * Math.PI) * (0.5 + p.time); oval(g, px, py + 0.1, 0.09, 0.04, 'rgba(0,0,0,.4)'); ball(g, px, py - lift, 0.12, '#2c3140'); ball(g, px - 0.03, py - lift - 0.03, 0.045, '#ffb45c') }
        else if (p.k === 'bolt') { g.strokeStyle = 'rgba(255,140,50,.6)'; g.lineWidth = 0.09; g.beginPath(); g.moveTo(px, py); const dx = p.tx - px, dy = p.ty - py, l = Math.hypot(dx, dy) || 1; g.lineTo(px - dx / l * 0.28, py - dy / l * 0.28); g.stroke(); ball(g, px, py, 0.085, '#ffd27a') }
        else ball(g, px, py + Math.sin(time * 30 + p.tx) * 0.05, 0.055, '#ffd23f')
      }

      // ---- light
      g.globalCompositeOperation = 'lighter'
      const flick = 1 + Math.sin(time * 13) * 0.04 + Math.sin(time * 7.3) * 0.03
      light(fox.x, fox.y, 0.9 + fox.kick * 0.4, '#ff8a2a', 0.38)
      light(watch.hearth.x, watch.hearth.y - 0.2, 2.9 * flick * (0.6 + 0.4 * watch.warmth / watch.maxWarmth), '#ff8c32', 0.62)
      if (quality.level > 0) {
        for (const t of watch.towers) light(t.cx, t.cy - 0.2, t.type === 'brazier' ? 1.15 * flick : 0.8 + t.kick * 0.5, TOWERS[t.type].color, t.type === 'brazier' ? 0.42 : 0.2 + t.kick * 0.25)
        for (const e of watch.foes) if (watch.visible(e)) light(e.x, e.y - (e.f.fly ? 0.2 : 0), e.f.size * (e.flash > 0 ? 3 : 2), e.flash > 0 ? '#ffffff' : e.f.color, e.flash > 0 ? 0.7 : 0.2)
        for (const p of watch.shots) if (p.k === 'bolt') light(p.x, p.y, 0.45, '#ff8a2a', 0.8)
      }
      g.globalAlpha = 1
      for (let i = fx.length - 1; i >= 0; i--) {
        const f = fx[i]; f.t += dt
        const k = f.t / f.life
        if (k >= 1) { fx.splice(i, 1); continue }
        if (f.k === 'ring') { const rr = f.r * (0.25 + 0.75 * Math.sqrt(k)); g.globalAlpha = (1 - k) * (f.soft ? 0.4 : 0.85); g.strokeStyle = f.color; g.lineWidth = (f.soft ? 0.04 : 0.07) * (1 - k) + 0.01; g.beginPath(); g.arc(f.x, f.y, rr, 0, TAU); g.stroke(); if (f.fill) { g.globalAlpha = (1 - k) * 0.12; ball(g, f.x, f.y, rr, f.color) } }
        else if (f.k === 'flash') light(f.x, f.y, f.r * (0.6 + 0.4 * k), f.color, (1 - k) * (still ? 0.3 : 1))
        else if (f.k === 'claw') { g.globalAlpha = 1 - k; g.strokeStyle = '#ffd08a'; g.lineWidth = 0.05; const c = Math.cos(f.a), sn = Math.sin(f.a); for (const off of [-0.1, 0, 0.1]) { g.beginPath(); g.moveTo(f.x - c * 0.22 - sn * off, f.y - sn * 0.22 + c * off); g.lineTo(f.x - c * 0.22 + c * 0.44 * Math.min(1, k * 2) - sn * off, f.y - sn * 0.22 + sn * 0.44 * Math.min(1, k * 2) + c * off); g.stroke() } }
        else if (f.k === 'zap') { for (const [w, c] of [[0.22, 'rgba(150,100,255,.45)'], [0.055, '#f2eaff']]) { g.globalAlpha = 1 - k; g.strokeStyle = c; g.lineWidth = w * f.w; g.beginPath(); f.pts.forEach((p, j) => j ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke() } }
        else { for (const [w, c] of [[0.26, 'rgba(255,200,80,.4)'], [0.07, '#fffbe0']]) { g.globalAlpha = 1 - k; g.strokeStyle = c; g.lineWidth = w * f.w; g.beginPath(); g.moveTo(f.a[0], f.a[1]); g.lineTo(f.b[0], f.b[1]); g.stroke() } }
      }
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]; p.t -= dt
        if (p.t <= 0) { parts.splice(i, 1); continue }
        p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy = p.vy * 0.96 + p.grav * dt
        g.globalAlpha = Math.min(1, p.t / p.max * 1.6); g.fillStyle = p.color; const z = p.size * (0.4 + p.t / p.max * 0.6); g.fillRect(p.x - z / 2, p.y - z / 2, z, z)
      }
      g.globalCompositeOperation = 'source-over'
      for (let i = shards.length - 1; i >= 0; i--) {
        const p = shards[i]; p.t -= dt
        if (p.t <= 0) { shards.splice(i, 1); continue }
        if (p.y < p.floor || p.vy < 0) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 7 * dt; p.a += p.spin * dt }
        const c = Math.cos(p.a) * p.size, sn = Math.sin(p.a) * p.size
        g.globalAlpha = Math.min(1, p.t * 2.5); poly(g, [[p.x + c, p.y + sn], [p.x - sn * 0.6, p.y + c * 0.6], [p.x - c * 0.7, p.y - sn * 0.7]], p.color)
      }
      g.globalAlpha = 1; g.globalCompositeOperation = 'lighter'
      // embers rising from the hearth
      if (Math.random() < dt * 14 * quality.particles) parts.push({ x: watch.hearth.x + (Math.random() - 0.5) * 0.4, y: watch.hearth.y - 0.4, vx: (Math.random() - 0.5) * 0.5, vy: -0.5 - Math.random() * 0.6, t: 1.4, max: 1.4, color: '#ffb347', size: 0.05, grav: -0.1 })
      g.globalCompositeOperation = 'source-over'

      // snow, then the numbers that float up
      const want = still ? 0 : [0, 30, 60, 90][quality.level] || 0
      while (snow.length < want) snow.push({ x: Math.random(), y: Math.random(), v: 0.02 + Math.random() * 0.05, r: 0.6 + Math.random() * 1.5 })
      snow.length = want
      g.setTransform(d, 0, 0, d, 0, 0); g.globalAlpha = 0.5; g.fillStyle = '#dcecff'
      for (const f of snow) { f.y = (f.y + f.v * dt) % 1; f.x = (f.x + Math.sin(f.y * 20 + f.r) * 0.01 * dt + 0.008 * dt) % 1; g.fillRect(f.x * view.w, f.y * view.h, f.r, f.r) }
      if (frost > 0) { frost = Math.max(0, frost - dt * 1.4); g.globalAlpha = frost * (still ? 0.35 : 0.75); g.drawImage(rim, 0, 0, view.w, view.h); g.globalAlpha = 1 }
      g.font = `700 ${Math.max(11, s * 0.3)}px system-ui, sans-serif`; g.textAlign = 'center'
      for (let i = floats.length - 1; i >= 0; i--) {
        const f = floats[i]; f.t -= dt
        if (f.t <= 0) { floats.splice(i, 1); continue }
        f.y -= dt * 0.6; g.globalAlpha = Math.min(1, f.t * 2.5); g.fillStyle = f.color; g.fillText(f.text, x + f.x * s, y + f.y * s)
      }
      g.globalAlpha = 1
    },
    foeIcon(type, f) {
      const [c, i] = sheet(56, 56), k = f.boss ? 30 : type === 'moth' ? 36 : 66
      i.translate(28, type === 'moth' ? 40 : 30); i.scale(k, k)
      drawFoe(i, { type, f, phase: 1, face: 1, hp: 1, max: 1, armor: f.armor || 0 }, 0)
      return c.toDataURL()
    },
    /** A tower on its own, for the build cards. */
    icon(type, level = 1, spec = null) {
      const [c, i] = sheet(96, 96); i.translate(48, 56); i.scale(88, 88)
      drawTower(i, { type, level, spec, x: 0, kick: 0, angle: -0.6 }, 1.3)
      return c.toDataURL()
    },
    destroy() { back = null; rim = null; watch = null; parts.length = fx.length = floats.length = snow.length = shards.length = 0; glows.clear() },
  }
}
