// Draws the page: cached backdrops and platforms, ink fighters with light and shadow, weapons and effects.
import { WEAPONS, ARENAS, PERKS } from './data.js'
import { HEAD, NECK, HIP, EL, HL, ER, HR, KL, FL, KR, FR, makeRng, BOSS_TELL } from './sim.js'

const TAU = Math.PI * 2
const clamp = (v, a, b) => v < a ? a : v > b ? b : v
const lerp = (a, b, t) => a + (b - a) * t
// The part of the world the backdrop covers.
const BX = -520, BY = -420, BW = 2640, BH = 1800

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c }
const rgba = (hex, a) => `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${a})`
const linear = (g, x0, y0, x1, y1, stops) => { const l = g.createLinearGradient(x0, y0, x1, y1); for (const [o, c] of stops) l.addColorStop(o, c); return l }
function glow(g, x, y, r, color, a) {
  const l = g.createRadialGradient(x, y, 0, x, y, r)
  l.addColorStop(0, rgba(color, a)); l.addColorStop(0.45, rgba(color, a * 0.35)); l.addColorStop(1, rgba(color, 0))
  g.fillStyle = l; g.fillRect(x - r, y - r, r * 2, r * 2)
}
const disc = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill() }
const line = (g, pts, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.stroke() }
const box = (g, x, y, w, h, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill() }

// The main light of each page: its colour and where it hangs, for the rim light on fighters.
export const LIGHT = {
  desk: { color: '#ffcf87', x: 280, y: 160 }, chalk: { color: '#d8f5e6', x: 800, y: -100 }, blueprint: { color: '#8fd0ff', x: 800, y: 80 },
  roof: { color: '#ffb070', x: 1050, y: 430 }, library: { color: '#ffc46e', x: 800, y: 120 },
  press: { color: '#ffb37a', x: 800, y: 820 }, blank: { color: '#ffffff', x: 800, y: -300 },
}
const CANDLES = [[160, 649], [1440, 649], [242, 469], [1358, 469]]

// ---------------- backdrops
const BACK = {
  desk(g, r) {
    g.fillStyle = linear(g, 0, BY, 0, BY + BH, [[0, '#0c1024'], [0.55, '#1d2142'], [1, '#2a1c2c']]); g.fillRect(BX, BY, BW, BH)
    // Window with a sleeping town.
    box(g, 830, -40, 520, 470, 10, '#3a2a35')
    g.fillStyle = linear(g, 0, -20, 0, 410, [[0, '#122252'], [1, '#4a4f8c']]); g.fillRect(850, -20, 480, 430)
    disc(g, 1230, 80, 46, '#f4f1dc'); disc(g, 1212, 68, 40, '#16285a'); glow(g, 1240, 84, 190, '#cfe0ff', 0.28)
    for (let i = 0; i < 90; i++) disc(g, 850 + r() * 480, -20 + r() * 240, r() * 1.8, 'rgba(255,255,255,.7)')
    for (let x = 850; x < 1330;) { const w = 40 + r() * 60, h = 60 + r() * 120, cw = Math.min(w, 1330 - x); g.fillStyle = '#10142c'; g.fillRect(x, 410 - h, cw, h); for (let i = 0; i < 6; i++) { g.fillStyle = r() < 0.5 ? '#ffd58a' : '#10142c'; g.fillRect(x + 6 + r() * Math.max(1, cw - 16), 420 - h + r() * (h - 30), 6, 8) } x += w + 3 }
    g.fillStyle = '#3a2a35'; g.fillRect(1082, -20, 16, 430); g.fillRect(850, 180, 480, 14)
    // Lamp and its pool of light.
    g.lineCap = 'round'
    line(g, [120, 900, 40, 330, 250, 80], '#141622', 34); line(g, [120, 900, 40, 330, 250, 80], '#3d4668', 16)
    disc(g, 40, 330, 26, '#525d85')
    g.save(); g.translate(300, 110); g.rotate(0.55)
    g.fillStyle = linear(g, -110, 0, 110, 0, [[0, '#8c2f3a'], [0.5, '#e8606a'], [1, '#6b222e']])
    g.beginPath(); g.moveTo(-55, -80); g.lineTo(55, -80); g.lineTo(120, 40); g.lineTo(-120, 40); g.closePath(); g.fill()
    g.fillStyle = '#fff3cf'; g.beginPath(); g.ellipse(0, 40, 118, 22, 0, 0, TAU); g.fill(); g.restore()
    g.globalCompositeOperation = 'lighter'
    g.fillStyle = linear(g, 260, 140, 700, 820, [[0, 'rgba(255,196,110,.3)'], [1, 'rgba(255,150,70,0)']])
    g.beginPath(); g.moveTo(190, 120); g.lineTo(380, 190); g.lineTo(1180, 900); g.lineTo(-200, 900); g.closePath(); g.fill()
    glow(g, 280, 165, 330, '#ffcf87', 0.5)
    g.globalCompositeOperation = 'source-over'
    // Desk things, soft and far.
    g.globalAlpha = 0.75
    box(g, 1480, 520, 190, 250, 24, '#2f6c74'); line(g, [1668, 580, 1730, 600, 1728, 690, 1668, 710], '#2f6c74', 24); box(g, 1496, 540, 36, 200, 14, '#48939a')
    for (let i = 0; i < 6; i++) { const x = -250 + i * 34, top = 380 + r() * 110; line(g, [x + 40, 700, x + (i - 3) * 14 + 40, top], ['#c9913a', '#4d8f6b', '#8a5fb0'][i % 3], 18); disc(g, x + (i - 3) * 14 + 40, top, 9, '#d9b48a') }
    box(g, -250, 640, 240, 260, 16, '#54324a')
    g.globalAlpha = 1
    for (let i = 0; i < 160; i++) disc(g, r() * 1300 - 100, 100 + r() * 700, r() * 1.6, 'rgba(255,220,160,.35)')
  },
  chalk(g, r) {
    g.fillStyle = linear(g, 0, BY, 0, BY + BH, [[0, '#14332f'], [0.5, '#1f4a40'], [1, '#102622']]); g.fillRect(BX, BY, BW, BH)
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(230,255,240,${0.008 + r() * 0.02})`; g.beginPath(); g.ellipse(BX + r() * BW, BY + r() * BH, 40 + r() * 170, 8 + r() * 26, r() * 0.5 - 0.25, 0, TAU); g.fill() }
    g.lineCap = 'round'; g.lineJoin = 'round'
    const chalk = (pts, c = '#e8f6ee', a = 0.3) => { g.globalAlpha = a; line(g, pts, c, 4); g.globalAlpha = a * 0.6; line(g, pts.map(v => v + r() * 5 - 2), c, 2); g.globalAlpha = 1 }
    const ring = (x, y, rad, c, a) => { const p = []; for (let i = 0; i <= 26; i++) p.push(x + Math.cos(i / 25 * TAU) * rad + r() * 3, y + Math.sin(i / 25 * TAU) * rad + r() * 3); chalk(p, c, a) }
    ring(180, 160, 70, '#ffe38a'); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; chalk([180 + Math.cos(a) * 92, 160 + Math.sin(a) * 92, 180 + Math.cos(a) * 130, 160 + Math.sin(a) * 130], '#ffe38a') }
    chalk([1150, 250, 1300, 40, 1450, 250, 1150, 250]); chalk([1300, 40, 1300, 250], '#ff9d9d'); ring(1300, 250, 14, '#e8f6ee')
    ring(760, 120, 40, '#9fd8ff'); ring(830, 120, 40, '#ff9d9d'); ring(795, 175, 40, '#c4ff9d')
    g.font = '38px ui-rounded, "Comic Sans MS", system-ui, sans-serif'; g.fillStyle = 'rgba(232,246,238,.3)'
    for (const [t, x, y] of [['7 × 8 = 56', 470, 230], ['E = stick²', 1000, 420], ['do NOT doodle', 330, 640], ['a² + b² = c²', 1120, 600], ['? ? ?', 700, 300], ['ink riot!', 820, -40]]) g.fillText(t, x, y)
    for (let i = 0; i < 14; i++) { const x = r() * 1600, y = r() * 750, s = 8 + r() * 12; chalk([x - s, y, x + s, y]); chalk([x, y - s, x, y + s]) }
    // Frame and ledge.
    for (const [x, y, w, h] of [[-190, -190, 1980, 50], [-190, -190, 50, 1090], [1740, -190, 50, 1090], [-190, 870, 1980, 60]]) { g.fillStyle = '#6b4327'; g.fillRect(x, y, w, h); g.fillStyle = '#8d5d38'; g.fillRect(x + 4, y + 4, w - 8, 10) }
    g.globalCompositeOperation = 'lighter'; glow(g, 800, 100, 900, '#bfe8d8', 0.14); g.globalCompositeOperation = 'source-over'
  },
  blueprint(g, r) {
    g.fillStyle = linear(g, 0, BY, 0, BY + BH, [[0, '#0b2a5c'], [0.6, '#0e3b7d'], [1, '#08204a']]); g.fillRect(BX, BY, BW, BH)
    for (let x = BX; x < BX + BW; x += 40) line(g, [x, BY, x, BY + BH], `rgba(160,210,255,${x % 200 ? 0.07 : 0.17})`, x % 200 ? 1 : 2)
    for (let y = BY; y < BY + BH; y += 40) line(g, [BX, y, BX + BW, y], `rgba(160,210,255,${y % 200 ? 0.07 : 0.17})`, y % 200 ? 1 : 2)
    g.strokeStyle = 'rgba(200,232,255,.3)'; g.lineWidth = 2.5
    const gear = (x, y, rad, n) => { g.beginPath(); for (let i = 0; i <= n * 4; i++) { const a = i / (n * 4) * TAU, k = i % 4 < 2 ? rad : rad * 0.84; g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k) } g.stroke(); g.beginPath(); g.arc(x, y, rad * 0.35, 0, TAU); g.stroke(); line(g, [x - rad * 1.2, y, x + rad * 1.2, y], 'rgba(200,232,255,.2)', 1); line(g, [x, y - rad * 1.2, x, y + rad * 1.2], 'rgba(200,232,255,.2)', 1); g.strokeStyle = 'rgba(200,232,255,.3)'; g.lineWidth = 2.5 }
    gear(180, 190, 120, 14); gear(335, 290, 70, 9); gear(1420, 120, 90, 12)
    // A tower going up.
    g.strokeRect(600, 80, 400, 900); for (let y = 80; y < 900; y += 90) { g.strokeRect(600, y, 400, 90); line(g, [600, y, 800, y + 90, 1000, y], 'rgba(200,232,255,.16)', 1.5) }
    line(g, [1120, 900, 1120, -200, 1650, -200], 'rgba(200,232,255,.35)', 6); line(g, [1120, -120, 1220, -200], 'rgba(200,232,255,.35)', 3); line(g, [800, -200, 1120, -200], 'rgba(200,232,255,.35)', 6)
    g.fillStyle = 'rgba(210,238,255,.5)'; g.font = '22px ui-monospace, Menlo, monospace'
    for (const [t, x, y] of [['⌀ 240', 100, 40], ['1 : 50', 1300, 560], ['SECTION A—A', 620, 60], ['12.60 m', 470, 560], ['DO NOT FALL', 640, 860]]) g.fillText(t, x, y)
    line(g, [520, 600, 520, 80], 'rgba(210,238,255,.45)', 1.5); line(g, [508, 80, 532, 80], 'rgba(210,238,255,.45)', 1.5); line(g, [508, 600, 532, 600], 'rgba(210,238,255,.45)', 1.5)
    g.globalCompositeOperation = 'lighter'; glow(g, 800, 200, 850, '#5fb0ff', 0.16); g.globalCompositeOperation = 'source-over'
  },
  roof(g, r) {
    g.fillStyle = linear(g, 0, -200, 0, 900, [[0, '#2b2159'], [0.38, '#b0486f'], [0.62, '#ff8a54'], [0.82, '#ffd27a'], [1, '#5a2b4a']]); g.fillRect(BX, BY, BW, BH)
    glow(g, 1050, 420, 520, '#ffe0a0', 0.65); disc(g, 1050, 430, 110, '#fff0c2')
    for (let i = 0; i < 26; i++) { const x = BX + r() * BW, y = -150 + r() * 450, w = 80 + r() * 200; g.fillStyle = rgba(r() < 0.5 ? '#ffb0a0' : '#7a3b73', 0.3 + r() * 0.25); g.beginPath(); g.ellipse(x, y, w, 10 + r() * 20, 0, 0, TAU); g.ellipse(x + w * 0.3, y - 10, w * 0.5, 16, 0, 0, TAU); g.fill() }
    for (const [base, color, lit, tall] of [[640, '#8a3f6b', 0.1, 260], [760, '#55285a', 0.22, 300], [900, '#2c1740', 0.3, 260]]) {
      for (let x = BX; x < BX + BW;) {
        const w = 60 + r() * 130, h = 80 + r() * tall
        g.fillStyle = color; g.fillRect(x, base - h, w, BY + BH - base + h)
        if (r() < 0.25) line(g, [x + w / 2, base - h, x + w / 2, base - h - 50], color, 5)
        for (let wy = base - h + 14; wy < base; wy += 26) for (let wx = x + 10; wx < x + w - 14; wx += 22) if (r() < lit) { g.fillStyle = r() < 0.7 ? '#ffd98a' : '#ff9f6e'; g.fillRect(wx, wy, 8, 12) }
        x += w + 6 + r() * 20
      }
    }
  },
}

BACK.library = (g, r) => {
  g.fillStyle = linear(g, 0, BY, 0, BY + BH, [[0, '#0d0a1c'], [0.5, '#2a1b33'], [1, '#170e18']]); g.fillRect(BX, BY, BW, BH)
  // Rows of books along the walls.
  for (const x0 of [-420, 1220]) for (let y = -220; y < 960; y += 170) {
    g.fillStyle = '#35201c'; g.fillRect(x0 - 10, y + 130, 830, 20)
    for (let x = x0; x < x0 + 800;) {
      const w = 16 + r() * 28, h = 70 + r() * 56, c = ['#6e3040', '#2f5068', '#40603c', '#5c3f70', '#7a5a2c', '#33445a'][Math.floor(r() * 6)]
      g.save(); g.translate(x, y + 130); if (r() < 0.07) g.rotate(-0.2); g.fillStyle = c; g.fillRect(0, -h, w - 3, h); g.fillStyle = 'rgba(255,220,160,.28)'; g.fillRect(3, -h + 10, w - 9, 3); g.fillRect(3, -18, w - 9, 3); g.restore()
      x += w
    }
  }
  // A tall arched window onto the night.
  g.fillStyle = '#4a2e28'; g.beginPath(); g.roundRect(520, -200, 560, 840, [280, 280, 8, 8]); g.fill()
  g.fillStyle = linear(g, 0, -180, 0, 620, [[0, '#101c44'], [1, '#3b4a86']]); g.beginPath(); g.roundRect(544, -176, 512, 794, [256, 256, 4, 4]); g.fill()
  disc(g, 905, 40, 52, '#eef0ff'); glow(g, 905, 40, 230, '#b8c8ff', 0.32)
  for (let i = 0; i < 70; i++) disc(g, 560 + r() * 480, -100 + r() * 420, r() * 1.6, 'rgba(255,255,255,.65)')
  g.fillStyle = '#4a2e28'; g.fillRect(792, -190, 16, 830); g.fillRect(540, 140, 520, 14); g.fillRect(540, 380, 520, 14)
  g.globalCompositeOperation = 'lighter'
  g.fillStyle = linear(g, 800, 0, 1100, 900, [[0, 'rgba(150,170,255,.16)'], [1, 'rgba(150,170,255,0)']])
  g.beginPath(); g.moveTo(560, -100); g.lineTo(1040, -100); g.lineTo(1400, 950); g.lineTo(420, 950); g.closePath(); g.fill()
  for (const [x, y] of CANDLES) glow(g, x, y, 200, '#ffb05a', 0.28)
  g.globalCompositeOperation = 'source-over'
  for (const [x, y] of CANDLES) { box(g, x - 8, y, 16, 46, 3, '#efe3c6'); box(g, x - 20, y + 42, 40, 9, 4, '#8a6a32') }
}

// ---------------- the living part of each backdrop: a few cheap moving things
const flock = (g, t, y, c, n, speed) => { for (let i = 0; i < n; i++) { const x = ((t * speed + i * 530) % 2400) - 400, yy = y + Math.sin(t * 0.8 + i * 2) * 26 + i * 22, f = Math.sin(t * 9 + i) * 7; line(g, [x - 12, yy - f, x, yy, x + 12, yy - f], c, 3) } }
BACK.press = (g, r) => {
  g.fillStyle = linear(g, 0, BY, 0, BY + BH, [[0, '#0d1a22'], [0.55, '#18303a'], [1, '#2a1c1a']]); g.fillRect(BX, BY, BW, BH)
  // Brick wall, far back.
  for (let y = BY; y < BY + BH; y += 34) for (let x = BX + (y / 34 % 2) * 40; x < BX + BW; x += 80) { g.fillStyle = `rgba(120,170,180,${0.025 + r() * 0.04})`; g.fillRect(x + 2, y + 2, 76, 30) }
  // Tall windows with the night outside.
  for (const x of [-260, 120, 1330, 1710]) { box(g, x, -260, 150, 560, 70, '#0a1418'); box(g, x + 10, -250, 130, 540, 62, linear(g, 0, -250, 0, 290, [[0, '#1c3f5c'], [1, '#3a2c50']])); for (let y = -180; y < 280; y += 90) line(g, [x + 10, y, x + 140, y], '#0a1418', 6); line(g, [x + 75, -250, x + 75, 290], '#0a1418', 6) }
  // The big press behind everything: rollers, frame and a paper web running through.
  g.fillStyle = '#122830'; g.fillRect(470, -420, 660, 1500)
  g.fillStyle = '#0c1c22'; g.fillRect(470, -420, 40, 1500); g.fillRect(1090, -420, 40, 1500)
  for (const [x, y, rad] of [[640, 120, 110], [960, 120, 110], [800, 300, 80], [640, 520, 90], [960, 520, 90]]) {
    disc(g, x, y, rad + 8, '#081318'); disc(g, x, y, rad, linear(g, x - rad, y - rad, x + rad, y + rad, [[0, '#4f7480'], [0.5, '#27444e'], [1, '#132a32']]))
    g.fillStyle = 'rgba(200,235,240,.12)'; g.beginPath(); g.ellipse(x - rad * 0.35, y - rad * 0.4, rad * 0.4, rad * 0.16, -0.7, 0, TAU); g.fill(); disc(g, x, y, rad * 0.16, '#081318')
  }
  g.strokeStyle = 'rgba(240,236,220,.85)'; g.lineWidth = 9; g.beginPath(); g.moveTo(BX, 20); g.lineTo(540, 20); g.lineTo(640, 10); g.lineTo(750, 225); g.lineTo(850, 225); g.lineTo(960, 10); g.lineTo(1070, 20); g.lineTo(BX + BW, 20); g.stroke()
  // Pipes and a gauge.
  line(g, [BX, -330, 300, -330, 300, 1200], '#3c5a52', 22); line(g, [BX, -336, 296, -336], 'rgba(190,230,215,.25)', 4)
  line(g, [BX + BW, -300, 1310, -300, 1310, 1200], '#5a4a3c', 22)
  disc(g, 300, 420, 46, '#081318'); disc(g, 300, 420, 38, '#e9e4d2'); line(g, [300, 420, 322, 398], '#c0392b', 4); for (let i = 0; i < 9; i++) { const a = Math.PI * (0.8 + i * 0.175); line(g, [300 + Math.cos(a) * 30, 420 + Math.sin(a) * 30, 300 + Math.cos(a) * 36, 420 + Math.sin(a) * 36], '#333', 2) }
  // Stacks of fair copies, every one the same.
  for (const [x, n] of [[-380, 9], [-250, 6], [1750, 8], [1890, 11]]) for (let i = 0; i < n; i++) { box(g, x + (i % 2) * 4, 870 - i * 26, 120, 24, 3, '#0a1418'); box(g, x + 3 + (i % 2) * 4, 872 - i * 26, 114, 19, 2, '#e9e4d2'); g.fillStyle = '#c9c2a8'; g.fillRect(x + 12 + (i % 2) * 4, 880 - i * 26, 96, 2) }
  g.globalCompositeOperation = 'lighter'; glow(g, 800, 1100, 900, '#ff7a3a', 0.3); glow(g, 800, 120, 700, '#6fd0e0', 0.1); g.globalCompositeOperation = 'source-over'
}
BACK.blank = (g, r) => {
  g.fillStyle = linear(g, 0, BY, 0, BY + BH, [[0, '#f7f4ea'], [1, '#e6e0d0']]); g.fillRect(BX, BY, BW, BH)
  // Paper grain, ruled lines, the red margin.
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(90,80,60,${r() * 0.05})`; g.fillRect(BX + r() * BW, BY + r() * BH, 2 + r() * 5, 1.5) }
  for (let y = BY + 30; y < BY + BH; y += 62) line(g, [BX, y, BX + BW, y], 'rgba(110,150,210,.3)', 2)
  line(g, [-170, BY, -170, BY + BH], 'rgba(230,80,90,.5)', 3); line(g, [-158, BY, -158, BY + BH], 'rgba(230,80,90,.3)', 1.5)
  for (const y of [-150, 450, 1050]) { disc(g, -330, y, 26, '#d0c9b6'); disc(g, -330, y, 22, '#201a2a') }
  // What used to be here: doodles rubbed almost away.
  g.lineCap = 'round'
  const ghost = (x, y, k) => { g.strokeStyle = 'rgba(70,70,90,.13)'; g.lineWidth = 7 * k; g.beginPath(); g.arc(x, y - 92 * k, 15 * k, 0, TAU); g.moveTo(x, y - 77 * k); g.lineTo(x, y - 36 * k); g.lineTo(x - 16 * k, y); g.moveTo(x, y - 36 * k); g.lineTo(x + 16 * k, y); g.moveTo(x - 22 * k, y - 50 * k); g.lineTo(x, y - 66 * k); g.lineTo(x + 24 * k, y - 78 * k); g.stroke() }
  for (const [x, y, k] of [[130, 300, 1.6], [470, 200, 1.1], [1180, 250, 1.9], [1500, 420, 1.2], [860, 150, 1.3], [-240, 600, 1.5], [1840, 700, 1.7]]) ghost(x, y, k)
  for (let i = 0; i < 16; i++) { const x = BX + r() * BW, y = BY + r() * BH; g.fillStyle = `rgba(200,195,180,${0.25 + r() * 0.2})`; g.beginPath(); g.ellipse(x, y, 80 + r() * 140, 22 + r() * 30, r() * 0.6 - 0.3, 0, TAU); g.fill() }
  // His corrections.
  g.strokeStyle = 'rgba(225,50,65,.55)'; g.lineWidth = 5
  for (const [x, y, w] of [[60, 210, 300], [1090, 150, 360], [740, 60, 220], [1420, 330, 200]]) { g.beginPath(); g.moveTo(x, y); for (let k = 1; k <= 8; k++) g.lineTo(x + w * k / 8, y + (k % 2 ? -9 : 9)); g.stroke() }
  g.font = 'italic 700 44px Georgia, serif'; g.fillStyle = 'rgba(225,50,65,.6)'; g.save(); g.translate(1150, 110); g.rotate(-0.12); g.fillText('See me.', 0, 0); g.restore()
  g.save(); g.translate(150, 120); g.rotate(0.08); g.fillText('No doodling!', 0, 0); g.restore()
  g.strokeStyle = 'rgba(225,50,65,.5)'; g.lineWidth = 6; g.beginPath(); g.ellipse(1260, 96, 150, 46, -0.1, 0.3, TAU + 0.1); g.stroke()
  g.fillStyle = 'rgba(40,30,20,.18)'; g.fillRect(BX, 900, BW, BY + BH - 900)
}

const AMBIENT = {
  desk(g, t) {
    for (let i = 0; i < 6; i++) { const a = t * (1.3 + i * 0.23) + i * 2.1, x = 285 + Math.cos(a) * (50 + i * 14) + Math.sin(t * 3 + i) * 9, y = 190 + Math.sin(a * 1.4) * (26 + i * 6); disc(g, x, y, 2.4, 'rgba(255,240,205,.8)'); line(g, [x - 5, y - 4 * Math.abs(Math.sin(t * 22 + i)), x, y, x + 5, y - 4 * Math.abs(Math.sin(t * 22 + i))], 'rgba(255,240,205,.45)', 1.5) }
    for (let i = 0; i < 26; i++) disc(g, 120 + (i * 83 + t * 9) % 820 + Math.sin(t + i) * 14, 150 + (i * 137 - t * 14 % 700 + 1400) % 700, 1.4, 'rgba(255,214,150,.45)')
  },
  chalk(g, t) { for (let i = 0; i < 40; i++) disc(g, (i * 173 + Math.sin(t * 0.6 + i) * 30 + 1600) % 1600, (i * 97 + t * (12 + i % 7)) % 860, 1.2 + i % 3 * 0.5, 'rgba(232,246,238,.28)') },
  blueprint(g, t) {
    const y = (t * 90) % 1400 - 300
    g.fillStyle = 'rgba(150,215,255,.07)'; g.fillRect(-520, y, 2640, 70); line(g, [-520, y + 70, 2120, y + 70], 'rgba(170,225,255,.3)', 2)
    for (const [x, gy, rad, s] of [[180, 190, 92, 0.3], [1420, 120, 66, -0.42]]) for (let i = 0; i < 6; i++) { const a = t * s + i / 6 * TAU; line(g, [x, gy, x + Math.cos(a) * rad, gy + Math.sin(a) * rad], 'rgba(200,232,255,.22)', 3) }
  },
  roof(g, t) { flock(g, t, 180, 'rgba(50,20,60,.75)', 5, 70); if (Math.floor(t * 1.6) % 2) for (const [x, y] of [[300, 330], [1330, 290]]) { disc(g, x, y, 4, '#ff6b5e') } },
  press(g, t) {
    // Printed sheets ride a line across the top; sparks rise from below.
    line(g, [-520, -150, 2120, -150], 'rgba(10,20,24,.9)', 3)
    for (let i = 0; i < 9; i++) { const x = ((i * 300 + t * 70) % 2700) - 540, sway = Math.sin(t * 2 + i) * 0.08; g.save(); g.translate(x, -150); g.rotate(sway); g.fillStyle = 'rgba(233,228,210,.8)'; g.fillRect(-34, 0, 68, 92); g.fillStyle = 'rgba(120,115,100,.6)'; for (let k = 0; k < 5; k++) g.fillRect(-24, 14 + k * 14, 48, 3); g.restore() }
    for (let i = 0; i < 22; i++) { const life = (t * (0.3 + i % 5 * 0.07) + i * 0.37) % 1; disc(g, 500 + (i * 97) % 600 + Math.sin(t * 2 + i) * 20, 900 - life * 520, 2.4 * (1 - life), `rgba(255,170,90,${0.8 * (1 - life)})`) }
    for (const [x, y, rad, sp] of [[640, 120, 100, 1.1], [960, 120, 100, -1.1], [800, 300, 72, 2]]) for (let i = 0; i < 3; i++) { const a = t * sp + i / 3 * TAU; line(g, [x + Math.cos(a) * rad * 0.3, y + Math.sin(a) * rad * 0.3, x + Math.cos(a) * rad * 0.9, y + Math.sin(a) * rad * 0.9], 'rgba(200,235,240,.1)', 6) }
  },
  blank(g, t) {
    for (let i = 0; i < 30; i++) { const x = (i * 211 + t * (14 + i % 4 * 5)) % 2000 - 200, y = (i * 137 + t * (20 + i % 3 * 9)) % 1000 - 60; g.fillStyle = 'rgba(232,150,170,.5)'; g.fillRect(x, y, 5 + i % 3 * 2, 3) }
    const k = (t * 0.25) % 1; g.strokeStyle = `rgba(225,50,65,${0.35 * Math.sin(k * Math.PI)})`; g.lineWidth = 4; g.beginPath(); g.moveTo(300, 330); g.lineTo(300 + 1000 * Math.min(1, k * 1.6), 330 + Math.sin(k * 30) * 6); g.stroke()
  },
  library(g, t) {
    for (let i = 0; i < 46; i++) { const x = 560 + (i * 71) % 470, y = -120 + ((i * 143 + t * (420 + i % 5 * 60)) % 720); line(g, [x, y, x - 3, y + 16], 'rgba(190,210,255,.3)', 1.5) }
    for (let i = 0; i < 4; i++) { const [x, y] = CANDLES[i], f = Math.sin(t * 13 + i * 4) * 2 + Math.sin(t * 7.3 + i); g.fillStyle = '#ffd27a'; g.beginPath(); g.ellipse(x + f * 0.6, y - 11, 5, 11 + f, 0, 0, TAU); g.fill(); disc(g, x, y - 8, 3, '#fff6d8') }
    for (let i = 0; i < 5; i++) { const x = (i * 390 + t * (18 + i * 3)) % 1900 - 150, y = 180 + i * 90 + Math.sin(t * 0.9 + i) * 40; g.save(); g.translate(x, y); g.rotate(Math.sin(t * 1.2 + i * 2) * 0.6); g.fillStyle = 'rgba(245,235,210,.3)'; g.fillRect(-13, -9, 26, 18); g.restore() }
  },
}

// ---------------- platforms, each drawn once
const SKIN = {
  oak(g, p, r) {
    box(g, 0, 0, p.w, p.h, 8, linear(g, 0, 0, 0, p.h, [[0, '#7a3f2c'], [1, '#22100f']]))
    for (let y = 26; y < p.h - 20; y += 84) { box(g, 14, y, p.w - 28, 70, 5, '#190b0c'); for (let x = 22; x < p.w - 40;) { const w = 14 + r() * 20, h = 40 + r() * 24; g.fillStyle = ['#8e3c4c', '#3c6686', '#53804c', '#76528e', '#a07a38'][Math.floor(r() * 5)]; g.fillRect(x, y + 68 - h, w - 2, h); g.fillStyle = 'rgba(255,225,170,.35)'; g.fillRect(x + 2, y + 76 - h, w - 6, 3); x += w } }
    box(g, -5, 0, p.w + 10, 16, 5, '#b8704a'); g.fillStyle = '#ffd3a0'; g.fillRect(-2, 1, p.w + 4, 3)
  },
  shelf(g, p) {
    box(g, 0, 0, p.w, p.h, 5, linear(g, 0, 0, 0, p.h, [[0, '#b8704a'], [1, '#4a2218']])); g.fillStyle = '#ffd3a0'; g.fillRect(4, 1, p.w - 8, 3)
    for (const x of [18, p.w - 26]) { g.fillStyle = '#c79a4a'; g.fillRect(x, p.h - 4, 8, 12) }
  },
  cart(g, p) {
    box(g, 0, 0, p.w, p.h, 8, '#c79a4a'); g.fillStyle = '#ffeaa8'; g.fillRect(5, 2, p.w - 10, 3)
    for (const x of [24, p.w - 24]) { disc(g, x, p.h + 7, 9, '#14101f'); disc(g, x, p.h + 7, 4, '#c79a4a') }
  },
  wood(g, p, r) {
    box(g, 0, 0, p.w, p.h, 10, linear(g, 0, 0, 0, p.h, [[0, '#b87a45'], [0.12, '#8a5330'], [1, '#2e1a14']]))
    g.save(); g.beginPath(); g.rect(0, 0, p.w, p.h); g.clip()
    for (let i = 0; i < 26; i++) { const y = 24 + r() * p.h; line(g, [0, y, p.w * 0.3, y + r() * 10 - 5, p.w * 0.7, y + r() * 14 - 7, p.w, y], 'rgba(40,18,8,.3)', 1 + r() * 2) }
    g.restore()
    box(g, 0, 0, p.w, 14, 7, '#d9995c'); g.fillStyle = 'rgba(255,236,200,.7)'; g.fillRect(6, 2, p.w - 12, 3); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 16, p.w, 5)
  },
  ruler(g, p) {
    box(g, 0, 0, p.w, p.h, 4, linear(g, 0, 0, 0, p.h, [[0, '#ffe58f'], [1, '#c99a2e']]))
    for (let x = 8, i = 0; x < p.w - 4; x += 9, i++) line(g, [x, 1, x, i % 5 ? 6 : 10], '#5a4210', 1.4)
  },
  book(g, p, r) {
    const c = ['#b5465a', '#3d7ea6', '#5d8c55', '#8a5fb0'][Math.floor(r() * 4)]
    box(g, 0, 0, p.w, p.h, 5, c); g.fillStyle = '#f2e8d0'; g.fillRect(10, 6, p.w - 14, p.h - 11)
    for (let y = 9; y < p.h - 6; y += 3) line(g, [12, y, p.w - 6, y], 'rgba(120,100,70,.35)', 0.8)
    g.fillStyle = c; g.fillRect(0, 0, p.w, 7); g.fillRect(0, p.h - 6, p.w, 6); g.fillRect(0, 0, 14, p.h)
    g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(4, 1, p.w - 8, 2); g.fillStyle = '#ffd98a'; g.fillRect(24, 2, 40, 3)
  },
  chalk(g, p, r) {
    g.fillStyle = 'rgba(232,246,238,.14)'; g.fillRect(0, 0, p.w, p.h)
    g.lineCap = 'round'
    for (let k = 0; k < 4; k++) { const y = [2, 4, p.h - 3, p.h - 2][k]; line(g, [2 + r() * 4, y + r() * 2, p.w * 0.5, y + r() * 3 - 1.5, p.w - 2 - r() * 4, y + r() * 2 - 1], k ? 'rgba(235,250,240,.6)' : '#f4fff8', k ? 2 : 4) }
    for (let x = 8; x < p.w - 8; x += 14) line(g, [x + 10, 6, x, p.h - 5], 'rgba(235,250,240,.35)', 2)
    line(g, [2, 3, 3, p.h - 3], '#e8f6ee', 3); line(g, [p.w - 2, 3, p.w - 3, p.h - 3], '#e8f6ee', 3)
  },
  beam(g, p) {
    g.fillStyle = linear(g, 0, 0, 0, p.h, [[0, 'rgba(90,160,235,.95)'], [1, 'rgba(10,40,90,.95)']]); g.fillRect(0, 0, p.w, p.h)
    g.strokeStyle = '#bfe4ff'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, p.w - 3, p.h - 3)
    for (let y = 20; y < p.h; y += 74) { line(g, [8, y, p.w - 8, y], 'rgba(190,228,255,.7)', 2); for (let x = 8; x < p.w - 40; x += 68) line(g, [x, y, x + 68, y + 74, x + 68, y], 'rgba(190,228,255,.45)', 2) }
    g.fillStyle = '#e6f6ff'; g.fillRect(0, 0, p.w, 8)
    for (let x = 0; x < p.w; x += 30) { g.fillStyle = '#ffc93c'; g.beginPath(); g.moveTo(x, 8); g.lineTo(x + 15, 8); g.lineTo(x + 7, 18); g.lineTo(x - 8, 18); g.fill() }
  },
  girder(g, p) {
    box(g, 0, 0, p.w, p.h, 3, linear(g, 0, 0, 0, p.h, [[0, '#ffcf5a'], [0.4, '#e2912c'], [1, '#7a4310']]))
    for (let x = 6; x < p.w - 16; x += 22) line(g, [x, p.h - 4, x + 11, 5, x + 22, p.h - 4], 'rgba(90,45,5,.55)', 3)
    g.fillStyle = 'rgba(255,245,210,.85)'; g.fillRect(2, 1, p.w - 4, 3)
    for (let x = 9; x < p.w; x += 30) disc(g, x, p.h - 4, 2.2, '#5a3208')
  },
  roof(g, p, r) {
    g.fillStyle = linear(g, 0, 0, 0, p.h, [[0, '#6d3356'], [0.5, '#3d1c40'], [1, '#1c0e26']]); g.fillRect(0, 0, p.w, p.h)
    for (let y = 30; y < p.h; y += 18) for (let x = (y / 18 % 2) * -20; x < p.w; x += 40) { g.fillStyle = `rgba(255,160,130,${r() * 0.09})`; g.fillRect(x + 1, y + 1, 37, 15) }
    for (let y = 52; y < p.h - 40; y += 64) for (let x = 30; x < p.w - 50; x += 70) { const on = r() < 0.4; box(g, x, y, 34, 42, 3, on ? '#ffd27a' : '#140a1e'); line(g, [x + 17, y, x + 17, y + 42], '#3d1c40', 3) }
    box(g, -6, 0, p.w + 12, 18, 4, '#a8526a'); g.fillStyle = '#ffb590'; g.fillRect(-4, 1, p.w + 8, 4); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, 18, p.w, 7)
  },
  sign(g, p) {
    box(g, 0, 0, p.w, p.h, 5, '#241433'); g.strokeStyle = '#ff6fae'; g.lineWidth = 3; g.strokeRect(3, 3, p.w - 6, p.h - 6)
    g.fillStyle = '#ffe9a8'; for (let x = 14; x < p.w - 8; x += 20) disc(g, x, p.h / 2, 2.6, '#ffe9a8')
  },
  band(g, p) {
    box(g, -8, -4, 18, p.h + 26, 6, '#8b8fa8'); box(g, p.w - 10, -4, 18, p.h + 26, 6, '#8b8fa8')
    line(g, [2, 4, p.w - 2, 4], '#c92f55', 12); line(g, [2, 2, p.w - 2, 2], '#ff7d98', 4)
  },
}
SKIN.iron = (g, p, r) => {
  g.fillStyle = linear(g, 0, 0, 0, p.h, [[0, '#4a6670'], [0.1, '#2c444e'], [1, '#101c22']]); g.fillRect(0, 0, p.w, p.h)
  for (let y = 30; y < p.h; y += 92) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, y, p.w, 5); for (let x = 16; x < p.w; x += 46) { disc(g, x, y + 20, 5, '#0c161b'); disc(g, x - 1, y + 19, 3, '#6f8f99') } }
  for (let i = 0; i < 5; i++) { const x = 20 + r() * (p.w - 60), y = 40 + r() * Math.max(10, p.h - 120); g.fillStyle = 'rgba(255,140,70,.1)'; g.fillRect(x, y, 30 + r() * 50, 8 + r() * 40) }
  box(g, -4, 0, p.w + 8, 16, 4, '#7c9aa3'); g.fillStyle = '#d6eef2'; g.fillRect(-2, 1, p.w + 4, 3)
  for (let x = 4; x < p.w - 14; x += 32) { g.fillStyle = '#ffc93c'; g.beginPath(); g.moveTo(x, 16); g.lineTo(x + 16, 16); g.lineTo(x + 8, 26); g.lineTo(x - 8, 26); g.fill() }
}
SKIN.belt = (g, p) => {
  const h = Math.min(p.h, 44)
  box(g, 0, 0, p.w, h, 10, '#0c1418'); box(g, 2, 2, p.w - 4, h - 4, 8, '#2b3338')
  if (p.h > 30) { g.fillStyle = '#161d21'; g.fillRect(12, h, p.w - 24, 10) }
  for (const x of [h / 2, p.w - h / 2]) { disc(g, x, h / 2, h / 2 - 2, '#0c1418'); disc(g, x, h / 2, h / 2 - 6, '#8b9aa3'); disc(g, x, h / 2, 3, '#0c1418') }
  g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(8, 2, p.w - 16, 3)
}
SKIN.catwalk = (g, p) => {
  box(g, 0, 0, p.w, p.h, 3, '#0c1418'); box(g, 2, 2, p.w - 4, p.h - 5, 2, '#7c9aa3')
  for (let x = 6; x < p.w - 6; x += 12) line(g, [x, 4, x + 6, p.h - 4], '#22363d', 2.5)
  g.fillStyle = '#d6eef2'; g.fillRect(3, 2, p.w - 6, 2)
}
SKIN.sketch = (g, p, r) => {
  // Pencil on paper: a wobbly outline, drawn twice, with hatching for shade.
  g.fillStyle = 'rgba(252,250,244,.96)'; g.fillRect(0, 0, p.w, p.h)
  g.save(); g.beginPath(); g.rect(0, 0, p.w, p.h); g.clip()
  for (let x = -p.h; x < p.w; x += 13) line(g, [x, p.h, x + p.h * 0.8, p.h * 0.25], 'rgba(60,60,80,.3)', 1.6)
  g.restore()
  g.lineCap = 'round'
  for (let k = 0; k < 2; k++) { g.strokeStyle = k ? 'rgba(40,40,60,.55)' : '#2a2a3c'; g.lineWidth = k ? 2 : 4.5; g.beginPath(); g.moveTo(r() * 4, 2 + r() * 3); for (let x = 30; x <= p.w; x += 30) g.lineTo(Math.min(x, p.w - 1), 2 + r() * 3.5); g.lineTo(p.w - 1 - r() * 3, p.h - 1 - r() * 2); g.lineTo(2 + r() * 3, p.h - 1 - r() * 2); g.closePath(); g.stroke() }
}
const PAD = 16

export class Renderer {
  constructor(el) {
    this.canvas = el
    this.g = el.getContext('2d', { alpha: false })
    this.quality = null
    this.view = { w: 1, h: 1, dpr: 1 }
    this.cam = { x: 800, y: 450, z: 0.5 }
    this.parts = []
    this.texts = []
    this.shake = 0
    this.flash = 0
    this.t = 0
    this.reduced = false
    this.rng = makeRng(99)
    this.sprites = []
    this.focus = null // where the camera leans for a finishing blow
  }

  setWorld(world) {
    this.world = world
    this.parts.length = 0; this.texts.length = 0; this.shake = 0; this.flash = 0; this.focus = null
    this.cam = { x: 800, y: 470, z: 0 }
    this.build()
  }

  build() {
    if (!this.world) return
    const id = this.world.arenaId, level = this.quality ? this.quality.level : 2
    const res = [0.45, 0.6, 0.8, 1][level]
    const key = id + res
    if (this.backKey !== key) {
      this.backKey = key
      this.back = canvas(BW * res, BH * res)
      const g = this.back.getContext('2d')
      g.scale(res, res); g.translate(-BX, -BY)
      BACK[id](g, makeRng(1234))
    }
    // Platform sprites also take the ink splats, so they stay on the page at no cost.
    this.sprites = this.world.plats.map((p, i) => this.platSprite(p, i))
  }

  platSprite(p, i) {
    const h = Math.min(p.h, 520)
    const c = canvas(p.w + PAD * 2, h + PAD * 2 + 20), g = c.getContext('2d')
    g.translate(PAD, PAD)
    SKIN[p.skin](g, { ...p, h }, makeRng(77 + i * 13))
    return c
  }

  resize(view) {
    this.view = view
    this.canvas.width = Math.round(view.w * view.dpr); this.canvas.height = Math.round(view.h * view.dpr)
    this.vignette = null
  }
  setQuality(q) { const old = this.quality; this.quality = q; if (old && old.level !== q.level) this.build() }

  // ---------------- effects, driven by what the simulation reports
  spark(o) { if (this.parts.length < 40 + 320 * (this.quality ? this.quality.particles : 1)) this.parts.push({ age: 0, g: 1400, drag: 1, rot: 0, spin: 0, ...o }) }
  burst(x, y, n, color, speed, kind = 'ink', extra = {}) {
    const k = Math.ceil(n * (this.quality ? this.quality.particles : 1))
    for (let i = 0; i < k; i++) {
      const a = this.rng() * TAU, v = speed * (0.25 + this.rng())
      this.spark({ kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.25, life: 0.35 + this.rng() * 0.5, r: 2 + this.rng() * 4, color, spin: this.rng() * 14 - 7, ...extra })
    }
  }
  text(x, y, str, color, size = 30) { this.texts.push({ x, y, str, color, size, age: 0 }) }

  splat(x, y, color, size) {
    const plats = this.world.plats
    for (let i = 0; i < plats.length; i++) {
      const p = plats[i]
      if (p.gone || x < p.x || x > p.x + p.w || p.y < y - 20 || p.y > y + 170 || p.skin === 'band') continue
      const g = this.sprites[i].getContext('2d')
      g.save(); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.62
      for (let k = 0; k < 10; k++) { const d = this.rng() * size * 1.8, a = this.rng() * TAU; disc(g, x - p.x + Math.cos(a) * d, 5 + Math.sin(a) * d * 0.3 + this.rng() * 4, size * (k ? 0.1 + this.rng() * 0.3 : 0.7), color) }
      g.restore()
      return
    }
  }

  event(e) {
    const still = this.reduced
    switch (e.type) {
      case 'hit': {
        this.burst(e.x, e.y, e.big ? 16 : 7, e.color, e.big ? 430 : 260)
        this.text(e.x + (this.rng() - 0.5) * 34, e.y - 18, String(Math.max(1, Math.round(e.dmg))), e.big ? '#ffd23f' : '#ffffff', e.big ? 24 : 17)
        if (e.chain >= 3) this.text(e.x, e.y - 66, `${e.chain} hits!`, e.chain >= 6 ? '#ff70c0' : '#8ee6ff', 24 + Math.min(14, e.chain * 1.5))
        this.spark({ kind: 'star', x: e.x, y: e.y, vx: 0, vy: 0, g: 0, life: 0.14, r: e.big ? 46 : 26, color: '#ffffff' })
        if (e.big) { this.spark({ kind: 'ring', x: e.x, y: e.y, vx: 0, vy: 0, g: 0, life: 0.25, r: 62, color: e.color }); if (!still) this.shake = Math.max(this.shake, Math.min(14, e.dmg * 0.4)); this.splat(e.x, e.y, e.color, 9) }
        break
      }
      case 'ko':
        this.burst(e.x, e.y, 36, e.color, 560); this.burst(e.x, e.y, 14, '#ffffff', 420, 'scrap')
        this.spark({ kind: 'ring', x: e.x, y: e.y, vx: 0, vy: 0, g: 0, life: 0.45, r: 150, color: e.color })
        this.splat(e.x, e.y, e.color, 22); this.text(e.x + (this.rng() - 0.5) * 90, e.y - 60 - this.rng() * 50, e.fell ? 'Off the page!' : ['KO!', 'SPLAT!', 'Smudged!', 'Scribbled out!'][Math.floor(this.rng() * 4)], e.color, e.boss ? 52 : 34)
        if (!still) { this.shake = 16; this.flash = 0.12 }
        break
      case 'boom':
        this.spark({ kind: 'ball', x: e.x, y: e.y, vx: 0, vy: 0, g: 0, life: 0.32, r: e.r, color: '#ffd27a' })
        this.spark({ kind: 'ring', x: e.x, y: e.y, vx: 0, vy: 0, g: 0, life: 0.4, r: e.r * 1.3, color: '#ffffff' })
        this.burst(e.x, e.y, 30, '#ff8fb0', 640, 'scrap'); this.burst(e.x, e.y, 14, '#6d6480', 260, 'smoke', { g: -200, drag: 2 })
        this.splat(e.x, e.y, '#2b2233', 30)
        if (!still) { this.shake = 22; this.flash = 0.18 }
        break
      case 'land': this.burst(e.x, e.y, 6, 'rgba(255,255,255,.5)', 120, 'smoke', { g: -60, drag: 3 }); break
      case 'jump2': this.spark({ kind: 'ring', x: e.x, y: e.y, vx: 0, vy: 0, g: 0, life: 0.25, r: 34, color: '#ffffff' }); break
      case 'boing': this.spark({ kind: 'ring', x: e.x, y: e.y, vx: 0, vy: 0, g: 0, life: 0.3, r: 70, color: '#ff7d98' }); break
      case 'shot': this.spark({ kind: 'star', x: e.x, y: e.y, vx: 0, vy: 0, g: 0, life: 0.07, r: 18, color: '#fff6c8' }); break
      case 'splat': this.burst(e.x, e.y, 4, WEAPONS[e.weapon].color, 140); break
      case 'clink': case 'stick': this.burst(e.x, e.y, 5, '#ffe9a8', 220, 'line'); break
      case 'snap': this.burst(e.x, e.y, 14, WEAPONS[e.weapon].color, 320, 'scrap'); this.text(e.x, e.y - 20, 'Snap!', '#ffffff', 24); break
      case 'pickup': this.spark({ kind: 'ring', x: e.x, y: e.y, vx: 0, vy: 0, g: 0, life: 0.3, r: 44, color: '#ffffff' }); this.text(e.x, e.y - 40, WEAPONS[e.weapon].name, '#ffffff', 20); break
      case 'rescue': this.text(e.x, e.y - 80, 'Saved!', '#ffffff', 28); break
      case 'crack': this.burst(e.x, e.y, 6, '#e8f6ee', 120, 'scrap'); break
      case 'crumble': for (let i = 0; i < 5; i++) this.burst(e.x + (i / 5 - 0.4) * e.w, e.y, 4, '#e8f6ee', 140, 'scrap'); break
      case 'warn': this.text(e.x + (e.x < 800 ? 60 : -60), e.y, '⚠ Eraser!', '#ffd23f', 38); break
      case 'burst':
        for (let i = 0; i < 3; i++) this.spark({ kind: 'ring', x: e.x, y: e.y, vx: 0, vy: 0, g: 0, life: 0.32 + i * 0.12, r: e.r * (0.6 + i * 0.28), color: i === 1 ? '#ffffff' : e.color })
        this.spark({ kind: 'ball', x: e.x, y: e.y, vx: 0, vy: 0, g: 0, life: 0.3, r: e.r * 0.8, color: e.color })
        this.burst(e.x, e.y, 46, e.color, 800); this.splat(e.x, e.y, e.color, 26); this.text(e.x, e.y - 90, 'INK BURST!', e.color, 46)
        if (!still) { this.shake = 18; this.flash = 0.14 }
        break
      case 'tell':
        this.text(e.x, e.y, { barrage: 'Staples!', charge: 'Charge!', quake: 'Leap!', vanish: 'Vanish!', storm: 'Spin!', copy: 'Copies!', strike: 'Strike-through!', erase: 'Erase!' }[e.move] || '!', '#ff6b5e', 34)
        this.spark({ kind: 'ring', x: e.x, y: e.y + 60, vx: 0, vy: 0, g: 0, life: 0.4, r: 120, color: '#ff6b5e' })
        break
      case 'beam': this.spark({ kind: 'beam', x: e.x, y: e.y, x2: e.x2, y2: e.y2, vx: 0, vy: 0, g: 0, life: 0.28, r: 1, color: e.color }); this.burst(e.x2, e.y2, 10, e.color, 300, 'line'); if (!still) this.shake = Math.max(this.shake, 8); break
      case 'glued': this.text(e.x, e.y - 100, 'Stuck!', '#e9f29a', 24); break
      case 'presswarn': this.text(e.x, e.y + 150, '⚠ Press!', '#ff6b5e', 36); break
      case 'stamp': this.burst(e.x, e.y, 26, 'rgba(255,255,255,.5)', 420, 'smoke', { g: -40, drag: 3 }); this.burst(e.x, e.y, 16, '#ffb37a', 520, 'line'); if (!still) { this.shake = 20; this.flash = 0.08 } break
      case 'strikewarn': this.text(800, e.y - 14, 'Strike-through!', '#e0283c', 30); break
      case 'strike': if (!still) { this.shake = Math.max(this.shake, 10); this.flash = 0.05 } break
      case 'poof': this.burst(e.x, e.y, 18, e.color, 300); this.burst(e.x, e.y, 14, 'rgba(40,30,60,.7)', 200, 'smoke', { g: -60, drag: 2.5 }); break
      case 'gale': for (let i = 0; i < 2; i++) this.spark({ kind: 'ring', x: e.x, y: e.y, vx: 0, vy: 0, g: 0, life: 0.35 + i * 0.15, r: 200 + i * 120, color: '#f4f6ff' }); this.burst(e.x, e.y, 24, '#f4f6ff', 520, 'scrap'); if (!still) this.shake = Math.max(this.shake, 10); break
      case 'enrage': for (let i = 0; i < 3; i++) this.spark({ kind: 'ring', x: e.x, y: e.y + 60, vx: 0, vy: 0, g: 0, life: 0.4 + i * 0.15, r: 110 + i * 60, color: '#ff3b4e' }); if (!still) { this.shake = Math.max(this.shake, 12); this.flash = 0.08 } break
      case 'summon': this.spark({ kind: 'ring', x: e.x, y: e.y - 60, vx: 0, vy: 0, g: 0, life: 0.5, r: 220, color: '#b48cff' }); this.burst(e.x, e.y - 60, 26, '#7a5fb8', 420); break
      case 'guard': this.spark({ kind: 'ring', x: e.x, y: e.y, vx: 0, vy: 0, g: 0, life: 0.16, r: 30, color: '#ffffff' }); this.burst(e.x, e.y, 4, '#ffffff', 200, 'line'); break
      case 'parry':
        this.spark({ kind: 'star', x: e.x, y: e.y, vx: 0, vy: 0, g: 0, life: 0.18, r: 54, color: '#fff6c8' }); this.spark({ kind: 'ring', x: e.x, y: e.y, vx: 0, vy: 0, g: 0, life: 0.3, r: 80, color: e.color })
        this.burst(e.x, e.y, 10, '#fff6c8', 380, 'line'); this.text(e.x, e.y - 50, 'Parry!', '#fff6c8', 30)
        if (!still) this.flash = 0.06
        break
      case 'guardbreak': this.burst(e.x, e.y, 14, '#ffffff', 320, 'scrap'); this.text(e.x, e.y - 50, 'Guard broken!', '#ff6b5e', 26); break
      case 'crunch':
        this.burst(e.x, e.y, 14, e.color, 380); this.burst(e.x, e.y, 8, 'rgba(255,255,255,.6)', 220, 'smoke', { g: -40, drag: 3 })
        this.spark({ kind: 'star', x: e.x, y: e.y, vx: 0, vy: 0, g: 0, life: 0.16, r: 50, color: '#ffffff' }); this.splat(e.x, e.y, e.color, 14)
        this.text(e.x, e.y - 40, 'Crunch! ' + Math.max(1, Math.round(e.dmg)), '#ffd23f', 26)
        if (!still) this.shake = Math.max(this.shake, 12)
        break
      case 'bowl': this.text(e.x, e.y - 60, 'Strike!', '#8ee6ff', 28); this.spark({ kind: 'ring', x: e.x, y: e.y, vx: 0, vy: 0, g: 0, life: 0.25, r: 60, color: '#8ee6ff' }); break
      case 'dive': this.spark({ kind: 'ring', x: e.x, y: e.y, vx: 0, vy: 0, g: 0, life: 0.22, r: 40, color: e.color }); break
      case 'slam':
        this.spark({ kind: 'ring', x: e.x, y: e.y, vx: 0, vy: 0, g: 0, life: 0.35, r: (e.r || 165) + 10, color: '#ffffff' })
        this.burst(e.x, e.y, 22, 'rgba(255,255,255,.55)', 380, 'smoke', { g: -40, drag: 3 }); if (!still) this.shake = 14
        break
      case 'dash': for (let i = 0; i < 9; i++) this.spark({ kind: 'line', x: e.x - e.dir * this.rng() * 30, y: e.y + (this.rng() - 0.5) * 66, vx: -e.dir * (420 + this.rng() * 500), vy: 0, g: 0, life: 0.22, r: 3, color: e.color }); break
      case 'perk': { const k = PERKS[e.kind]; this.text(e.x, e.y - 34, k.name, k.color, 26); this.spark({ kind: 'ring', x: e.x, y: e.y, vx: 0, vy: 0, g: 0, life: 0.35, r: 60, color: k.color }); this.burst(e.x, e.y, 12, k.color, 260); break }
      case 'block': this.spark({ kind: 'ring', x: e.x, y: e.y, vx: 0, vy: 0, g: 0, life: 0.2, r: 40, color: '#5cc8ff' }); if (e.broke) { this.burst(e.x, e.y, 16, '#5cc8ff', 340, 'scrap'); this.text(e.x, e.y - 30, 'Shield gone', '#5cc8ff', 20) } break
      case 'thud': this.burst(e.x, e.y, 10, 'rgba(240,225,200,.55)', 190, 'smoke', { g: -40, drag: 3 }); this.burst(e.x, e.y, 7, '#f4ead0', 260, 'scrap'); break
      case 'gust': this.text(800, 160, e.dir > 0 ? 'Gust →' : '← Gust', '#ffffff', 34); break
    }
  }

  // ---------------- camera
  frame(dt, inset) {
    const { w } = this.view, h = this.view.h - inset
    const list = this.world.fighters.filter(f => !f.dead || f.deadFor < 1.2)
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9
    for (const f of list) { const x = clamp(f.x, 0, 1600), y = clamp(f.y - 40, 60, 860); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
    if (x0 > x1) { x0 = x1 = 800; y0 = y1 = 450 }
    let bw = Math.max(x1 - x0 + 260, 700), bh = Math.max(y1 - y0 + 220, 420)
    if (this.focus && !this.reduced) { x0 = x1 = clamp(this.focus.x, 0, 1600); y0 = y1 = clamp(this.focus.y, 80, 840); bw = 620; bh = 360 }
    const z = clamp(Math.min(w / bw, h / bh), Math.min(w / 1700, h / 980), Math.max(w / 640, h / 390))
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2 - 20
    const c = this.cam
    if (!c.z) { c.x = cx; c.y = cy; c.z = z; return }
    const k = 1 - Math.exp(-dt * 4)
    c.x = lerp(c.x, cx, k); c.y = lerp(c.y, cy, k); c.z = lerp(c.z, z, k * (z < c.z ? 1 : 0.6))
  }

  // ---------------- drawing
  draw(alpha, dt, inset = 0) {
    const g = this.g, world = this.world, q = this.quality, { w, h, dpr } = this.view
    this.t += dt
    this.frame(dt, inset)
    const c = this.cam
    this.shake = Math.max(0, this.shake - dt * 45); this.flash = Math.max(0, this.flash - dt)
    const sx = this.shake ? (this.rng() - 0.5) * this.shake : 0, sy = this.shake ? (this.rng() - 0.5) * this.shake : 0
    const z = c.z * dpr
    const mid = (h - inset) / 2 * dpr
    const ox = w / 2 * dpr - c.x * z + sx * dpr, oy = mid - c.y * z + sy * dpr

    // Backdrop drifts a little slower than the stage.
    const back = this.back, pf = 0.86
    const bz = c.z * dpr
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.fillStyle = '#10101c'; g.fillRect(0, 0, this.canvas.width, this.canvas.height)
    const bx = w / 2 * dpr - (800 + (c.x - 800) * pf) * bz + sx * dpr * 0.4, by = mid - (450 + (c.y - 450) * pf) * bz + sy * dpr * 0.4
    g.drawImage(back, bx + BX * bz, by + BY * bz, BW * bz, BH * bz)
    if (q.level > 0 && !this.reduced) { g.setTransform(bz, 0, 0, bz, bx, by); g.lineCap = 'round'; AMBIENT[world.arenaId](g, this.t) }

    g.setTransform(z, 0, 0, z, ox, oy)
    g.lineCap = 'round'; g.lineJoin = 'round'
    this.drawPlatforms(g, alpha)
    if (world.arena.hazard === 'ball') this.drawBall(g)
    if (world.arena.hazard === 'press') this.drawPress(g)

    // Contact shadows ground everyone.
    if (q.level > 0) for (const f of world.fighters) {
      const p = f.pts[HIP]
      const under = world.groundBelow(p.x, p.y, 260)
      if (!under) continue
      const k = 1 - clamp((under.y - p.y - 30) / 230, 0, 1)
      g.fillStyle = `rgba(0,0,0,${0.34 * k})`; g.beginPath(); g.ellipse(p.x, under.y + 3, 24 * f.size * (0.5 + k * 0.5), 5 * f.size, 0, 0, TAU); g.fill()
    }
    for (const it of world.items) this.drawItem(g, it)
    for (const k of world.perks) this.drawPerk(g, k)
    const order = world.fighters.filter(f => f.dead).concat(world.fighters.filter(f => !f.dead))
    for (const f of order) this.drawFighter(g, f, alpha)
    this.drawShots(g, alpha)
    this.drawBooks(g)
    this.drawParts(g, dt)
    this.drawSweeper(g)
    this.drawStrikes(g)
    if (Math.abs(world.wind) > 20 && !this.reduced) {
      g.globalAlpha = Math.min(0.5, Math.abs(world.wind) / 400)
      for (let i = 0; i < 26; i++) { const y = (i * 137) % 900, x = ((i * 421 + this.t * world.wind * 4) % 2000 + 2000) % 2000 - 200; line(g, [x, y, x + world.wind * 0.3, y + 2], '#fff', 2) }
      g.globalAlpha = 1
    }
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i]
      if ((t.age += dt) > 1.1) { this.texts.splice(i, 1); continue }
      const pop = t.age < 0.12 ? 0.6 + t.age * 4 : 1
      g.globalAlpha = clamp((1.1 - t.age) * 3, 0, 1)
      g.font = `900 ${t.size * pop}px ui-rounded, system-ui, sans-serif`; g.textAlign = 'center'
      g.lineWidth = 7; g.strokeStyle = '#14101f'; g.strokeText(t.str, t.x, t.y - t.age * 46); g.fillStyle = t.color; g.fillText(t.str, t.x, t.y - t.age * 46)
      g.globalAlpha = 1
    }

    // Screen space: light, vignette, flash.
    g.setTransform(1, 0, 0, 1, 0, 0)
    const cw = this.canvas.width, ch = this.canvas.height
    if (q.level > 0) {
      if (!this.vignette) {
        this.vignette = canvas(cw / 4, ch / 4)
        const v = this.vignette.getContext('2d'), vw = this.vignette.width, vh = this.vignette.height
        const l = v.createRadialGradient(vw / 2, vh * 0.45, Math.min(vw, vh) * 0.45, vw / 2, vh / 2, Math.hypot(vw, vh) * 0.6)
        l.addColorStop(0, 'rgba(0,0,0,0)'); l.addColorStop(1, 'rgba(4,2,14,.6)')
        v.fillStyle = l; v.fillRect(0, 0, vw, vh)
      }
      g.drawImage(this.vignette, 0, 0, cw, ch)
    }
    // Low health shows at the edges of the screen.
    const hurt = world.fighters.find(f => f.human && !f.dead && f.hp < f.maxHp * 0.3)
    if (hurt && !this.reduced) { const a = 0.2 + Math.sin(this.t * 6) * 0.08; g.lineWidth = 26 * dpr; g.strokeStyle = `rgba(255,50,70,${a * 0.6})`; g.strokeRect(0, 0, cw, ch); g.lineWidth = 9 * dpr; g.strokeStyle = `rgba(255,50,70,${a})`; g.strokeRect(0, 0, cw, ch) }
    if (this.flash > 0) { g.fillStyle = `rgba(255,250,235,${this.flash * 2.2})`; g.fillRect(0, 0, cw, ch) }
    // Off-screen fighters get a marker at the edge.
    for (const f of world.fighters) {
      if (f.dead) continue
      const px = ox + f.x * z, py = oy + (f.y - 40) * z, m = 22 * dpr
      if (px > 0 && px < cw && py > 0 && py < ch) continue
      disc(g, clamp(px, m, cw - m), clamp(py, m, ch - m), 11 * dpr, f.color)
    }
  }

  drawPlatforms(g, alpha) {
    const plats = this.world.plats
    for (let i = 0; i < plats.length; i++) {
      const p = plats[i]
      if (p.gone && p.gone < 3.6) continue
      const jig = p.shake > 0 ? Math.sin(this.t * 60) * 2.5 : 0
      let x = p.x - p.dx * (1 - alpha), y = p.y - p.dy * (1 - alpha)
      if (p.skin === 'girder' && p.move) { line(g, [x + 8, y, x + 8, y - 900], 'rgba(190,228,255,.45)', 2.5); line(g, [x + p.w - 8, y, x + p.w - 8, y - 900], 'rgba(190,228,255,.45)', 2.5) }
      if (p.skin === 'sign') { line(g, [x + 24, y, x + 24, y + 320], '#2a1838', 8); line(g, [x + p.w - 24, y, x + p.w - 24, y + 320], '#2a1838', 8) }
      if (p.gone) g.globalAlpha = clamp((p.gone - 3.6) / 1.2, 0, 1)
      else if (p.thin && p.skin !== 'band') { g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(x + 8, y + p.h + 3, p.w - 16, 8) }
      g.drawImage(this.sprites[i], x - PAD + jig, y - PAD)
      if (p.belt && !p.gone) { const off = ((this.t * p.belt) % 28 + 28) % 28, d = Math.sign(p.belt); for (let bx = x + 24 + off; bx < x + p.w - 24; bx += 28) line(g, [bx - d * 5, y + 4, bx + d * 3, y + 9, bx - d * 5, y + 14], 'rgba(255,201,60,.75)', 3) }
      g.globalAlpha = 1
    }
  }

  drawBall(g) {
    const b = this.world.ball
    line(g, [b.ax, b.ay, b.x, b.y], '#10182e', 10); line(g, [b.ax, b.ay, b.x, b.y], '#aab8d8', 4)
    disc(g, b.x, b.y, 46, '#10182e')
    const l = g.createRadialGradient(b.x - 14, b.y - 16, 4, b.x, b.y, 46)
    l.addColorStop(0, '#e8f0ff'); l.addColorStop(0.35, '#7b88a8'); l.addColorStop(1, '#2a3150')
    disc(g, b.x, b.y, 42, l)
  }

  drawPress(g) {
    const s = this.world.press, x = s.x, y = s.y, w = s.w
    const hot = s.warn > 0 || (s.t >= 0 && s.t < 0.6)
    if (s.warn > 0) { g.fillStyle = `rgba(255,70,80,${0.1 + 0.12 * Math.abs(Math.sin(this.t * 14))})`; g.fillRect(x - w / 2, s.top, w, s.floor - s.top) }
    line(g, [x, -500, x, y - 80], '#0c1418', 54); line(g, [x, -500, x, y - 80], '#8b9aa3', 40); line(g, [x - 10, -500, x - 10, y - 80], 'rgba(255,255,255,.3)', 6)
    box(g, x - w / 2 - 6, y - 96, w + 12, 96, 10, '#0c1418'); box(g, x - w / 2, y - 90, w, 84, 6, linear(g, 0, y - 90, 0, y - 6, [[0, '#5c7a84'], [1, '#22363d']]))
    g.fillStyle = '#e9e4d2'; g.fillRect(x - w / 2 + 10, y - 14, w - 20, 8)
    for (const dx of [-w / 2 + 22, w / 2 - 22]) { disc(g, x + dx, y - 62, 9, '#0c1418'); disc(g, x + dx, y - 62, 5, '#b7c9cf') }
    const on = hot && (s.t >= 0 || Math.floor(this.t * 9) % 2)
    disc(g, x, y - 56, 17, '#0c1418'); disc(g, x, y - 56, 12, on ? '#ff3b4e' : '#2f8f5a')
    if (on && this.quality.level > 0) { g.globalCompositeOperation = 'lighter'; glow(g, x, y - 56, 70, '#ff3b4e', 0.6); g.globalCompositeOperation = 'source-over' }
  }

  drawStrikes(g) {
    for (const s of this.world.strikes) {
      const y = s.y - 40
      if (s.warn > 0) {
        if (Math.floor(this.t * 10) % 2) continue
        g.setLineDash([26, 18]); line(g, [-400, y, 2000, y], 'rgba(235,50,65,.85)', 3); g.setLineDash([])
      } else {
        const k = clamp(s.on / 0.3, 0, 1)
        if (this.quality.level > 0) { g.fillStyle = `rgba(255,60,75,${0.25 * k})`; g.fillRect(-400, y - 26, 2400, 52) }
        line(g, [-400, y + Math.sin(this.t * 90) * 2, 2000, y - Math.sin(this.t * 70) * 2], '#e0283c', 6 + 12 * k); line(g, [-400, y, 2000, y], '#ffd0d4', 3 * k + 1)
      }
    }
  }

  drawPerk(g, k) {
    const p = PERKS[k.kind], bob = k.rest ? Math.sin(this.t * 4 + k.x) * 3 : 0, y = k.y - 20 + bob
    if (k.age > 13 && Math.floor(this.t * 8) % 2) return // about to fade
    if (!k.rest) { line(g, [k.x - 16, y - 34, k.x, y - 12, k.x + 16, y - 34], 'rgba(255,255,255,.7)', 1.5); g.fillStyle = '#f4f1e6'; g.beginPath(); g.moveTo(k.x - 22, y - 30); g.quadraticCurveTo(k.x, y - 56, k.x + 22, y - 30); g.fill() }
    if (this.quality.level > 0) { g.globalCompositeOperation = 'lighter'; glow(g, k.x, y, 42, p.color, 0.5); g.globalCompositeOperation = 'source-over' }
    box(g, k.x - 13, y - 9, 26, 24, 8, '#14101f'); box(g, k.x - 10, y - 6, 20, 18, 6, p.color); box(g, k.x - 7, y - 16, 14, 9, 2, '#14101f'); box(g, k.x - 5, y - 14, 10, 6, 1, '#c9ccd8')
    g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(k.x - 7, y - 3, 3, 10)
    const mark = { health: [[-4, 3, 4, 3], [0, -1, 0, 7]], haste: [[-4, -1, 0, 3, -4, 7], [1, -1, 5, 3, 1, 7]], shield: [[-4, -1, 4, -1, 3, 5, 0, 8, -3, 5, -4, -1]], charge: [[1, -3, -3, 4, 2, 3, -1, 9]] }[k.kind]
    for (const m of mark) line(g, m.map((v, i) => v + (i % 2 ? y : k.x + 1)), '#14101f', 2.4)
  }

  drawBooks(g) {
    for (const b of this.world.books) {
      if (b.wait > 0) {
        const under = this.world.groundBelow(b.x, -50, 1200), y = under ? under.y : 700
        g.fillStyle = `rgba(255,210,63,${0.12 + 0.1 * Math.abs(Math.sin(this.t * 10))})`; g.fillRect(b.x - 34, y - 600, 68, 600)
        g.font = '900 34px ui-rounded, system-ui, sans-serif'; g.textAlign = 'center'; g.fillStyle = '#ffd23f'; g.fillText('!', b.x, y - 110)
        continue
      }
      g.save(); g.translate(b.x, b.y - 22); g.rotate(Math.sin(b.spin) * 0.35)
      if (b.rubble) { g.fillStyle = '#14101f'; g.beginPath(); for (const [x, y] of [[-34, -8], [-14, -28], [18, -24], [36, -2], [22, 22], [-20, 24]]) g.lineTo(x, y); g.fill(); g.fillStyle = '#8b8fa8'; g.beginPath(); for (const [x, y] of [[-29, -7], [-12, -23], [16, -20], [31, -1], [19, 18], [-17, 20]]) g.lineTo(x, y); g.fill(); line(g, [-12, -23, -2, -2, 19, 18], 'rgba(20,16,31,.45)', 2.5); g.restore(); continue }
      box(g, -36, -24, 72, 48, 6, '#14101f'); box(g, -33, -21, 66, 42, 4, '#8e3c4c'); g.fillStyle = '#f2e8d0'; g.fillRect(-27, 9, 58, 9); g.fillStyle = '#ffd98a'; g.fillRect(-18, -12, 36, 5)
      g.restore()
    }
  }

  drawSweeper(g) {
    const s = this.world.sweeper
    if (this.world.arena.hazard !== 'sweeper') return
    if (s.warn > 0 && Math.floor(this.t * 8) % 2) { g.fillStyle = 'rgba(255,210,63,.13)'; g.fillRect(-200, s.y - 40, 2000, 100) }
    if (!s.on) return
    g.save(); g.translate(s.x, s.y); g.rotate(Math.sin(this.t * 30) * 0.04)
    box(g, -58, -44, 116, 100, 12, '#14101f'); box(g, -52, -38, 104, 40, 8, '#c58a52'); box(g, -52, -2, 104, 52, 8, '#e9e4da'); g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(-52, 30, 104, 20)
    g.restore()
    for (let i = 0; i < 3; i++) this.spark({ kind: 'smoke', x: s.x - s.dir * 50, y: s.y + 20 + this.rng() * 40, vx: -s.dir * 90, vy: -30, g: 0, life: 0.6, r: 6, color: 'rgba(240,250,245,.35)' })
  }

  drawWeapon(g, id, ammo) {
    // Local space: hand at 0,0, business end toward +x.
    const O = '#14101f'
    if (id === 'ruler') { box(g, -10, -5.5, 58, 11, 2, O); box(g, -8, -3.5, 54, 7, 1, '#d7e0ea'); g.fillStyle = '#fff'; g.fillRect(-6, -3, 50, 2); for (let x = 2; x < 44; x += 6) line(g, [x, 3, x, 0], '#56627a', 1) }
    else if (id === 'pencil') { box(g, -24, -7, 74, 14, 3, O); box(g, -22, -5, 68, 10, 1, '#ffc93c'); g.fillStyle = '#ffe28a'; g.fillRect(-14, -5, 58, 3); box(g, -22, -5, 9, 10, 2, '#ff8fb0'); g.fillStyle = '#c9ccd8'; g.fillRect(-13, -5, 5, 10); g.fillStyle = '#e8c090'; g.beginPath(); g.moveTo(46, -5); g.lineTo(62, 0); g.lineTo(46, 5); g.fill(); g.fillStyle = O; g.beginPath(); g.moveTo(56, -2); g.lineTo(62, 0); g.lineTo(56, 2); g.fill() }
    else if (id === 'hammer') { line(g, [-10, 0, 36, 0], O, 11); line(g, [-10, 0, 36, 0], '#c58a52', 6); disc(g, 40, 0, 21, O); disc(g, 40, 0, 18, '#3fb6a8'); disc(g, 40, 0, 8, O); disc(g, 40, 0, 5, '#eafffb'); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 3; g.beginPath(); g.arc(40, 0, 13, 3.4, 5.2); g.stroke() }
    else if (id === 'stapler') { box(g, -7, -9, 34, 12, 5, O); box(g, -5, -7, 30, 8, 4, '#e8503a'); box(g, -7, 2, 30, 6, 2, '#8a93a8'); box(g, -3, -6, 20, 2, 1, '#ff9d8a'); line(g, [0, 4, -2, 12], O, 6) }
    else if (id === 'pen') { box(g, -12, -7, 44, 14, 6, O); box(g, -10, -5, 36, 10, 4, '#3b55c8'); g.fillStyle = '#9fb4ff'; g.fillRect(-6, -4, 28, 2.5); g.fillStyle = '#ffd86b'; g.fillRect(16, -5, 4, 10); g.fillStyle = '#d7e0ea'; g.beginPath(); g.moveTo(26, -5); g.lineTo(38, 0); g.lineTo(26, 5); g.fill(); line(g, [0, 4, -2, 12], O, 6) }
    else if (id === 'eraser') { box(g, -12, -10, 26, 20, 5, O); box(g, -10, -8, 22, 16, 4, '#ff8fb0'); g.fillStyle = '#4d79c9'; g.fillRect(-2, -8, 8, 16); line(g, [2, -9, 6, -16], '#e8e2d0', 2.5); disc(g, 7, -17, 3 + Math.sin(this.t * 30), '#ffd23f') }
    else if (id === 'umbrella') { line(g, [-12, 0, 34, 0], O, 7); line(g, [-12, 0, 34, 0], '#c9ccd8', 3); line(g, [-12, 0, -16, 6, -10, 9], O, 4); g.fillStyle = O; g.beginPath(); g.moveTo(8, 0); g.quadraticCurveTo(26, -16, 50, 0); g.quadraticCurveTo(26, 16, 8, 0); g.fill(); g.fillStyle = '#ff5c8a'; g.beginPath(); g.moveTo(11, 0); g.quadraticCurveTo(27, -12, 46, 0); g.quadraticCurveTo(27, 12, 11, 0); g.fill(); line(g, [13, 0, 44, 0], 'rgba(255,255,255,.55)', 2) }
    else if (id === 'plane') { g.fillStyle = '#f4f6ff'; g.strokeStyle = O; g.lineWidth = 3; g.beginPath(); g.moveTo(26, 0); g.lineTo(-10, -11); g.lineTo(-3, 0); g.lineTo(-10, 11); g.closePath(); g.stroke(); g.fill(); line(g, [-3, 0, 25, 0], '#8a93b8', 1.5) }
    else if (id === 'glue') { box(g, -8, -9, 32, 16, 6, O); box(g, -6, -7, 28, 12, 5, '#f2f6d8'); box(g, -6, -7, 28, 5, 3, '#e8503a'); g.fillStyle = O; g.beginPath(); g.moveTo(24, -6); g.lineTo(38, -1); g.lineTo(24, 5); g.fill(); disc(g, 37, -1, 3, '#e9f29a'); line(g, [0, 5, -2, 13], O, 6) }
    else if (id === 'bands') { line(g, [-8, 4, 20, 0], O, 9); line(g, [-8, 4, 20, 0], '#c58a52', 5); line(g, [20, 0, 30, -12], O, 6); line(g, [20, 0, 30, 10], O, 6); line(g, [20, 0, 30, -12], '#c58a52', 3); line(g, [20, 0, 30, 10], '#c58a52', 3); g.strokeStyle = '#ff9d4a'; g.lineWidth = 3; g.beginPath(); g.moveTo(30, -12); g.lineTo(14, -1); g.lineTo(30, 10); g.stroke(); line(g, [0, 5, -2, 13], O, 6) }
    else if (id === 'marker') { box(g, -12, -8, 48, 16, 5, O); box(g, -10, -6, 44, 12, 3, '#d4ff3a'); g.fillStyle = '#f4ffc0'; g.fillRect(-6, -5, 30, 3); box(g, -10, -6, 10, 12, 3, '#3a3f2a'); g.fillStyle = O; g.beginPath(); g.moveTo(34, -6); g.lineTo(46, -3); g.lineTo(46, 4); g.lineTo(34, 6); g.fill(); g.fillStyle = '#eaff7a'; g.fillRect(38, -3, 7, 6) }
    else if (id === 'redpen') { box(g, -26, -7, 84, 14, 4, O); box(g, -24, -5, 78, 10, 2, '#e0283c'); g.fillStyle = '#ff8a94'; g.fillRect(-18, -5, 66, 3); box(g, -24, -5, 12, 10, 2, '#7a1220'); g.fillStyle = '#d7e0ea'; g.beginPath(); g.moveTo(54, -5); g.lineTo(72, 0); g.lineTo(54, 5); g.fill(); g.fillStyle = '#e0283c'; g.beginPath(); g.moveTo(66, -2); g.lineTo(72, 0); g.lineTo(66, 2); g.fill() }
    else if (id === 'square') { g.fillStyle = O; g.beginPath(); g.moveTo(-10, -20); g.lineTo(30, 14); g.lineTo(-10, 14); g.closePath(); g.lineWidth = 6; g.strokeStyle = O; g.stroke(); g.fillStyle = '#8ee06a'; g.fill(); g.fillStyle = 'rgba(20,16,31,.55)'; g.beginPath(); g.moveTo(-3, -3); g.lineTo(12, 8); g.lineTo(-3, 8); g.fill() }
  }

  drawItem(g, it) {
    if (it.chute) {
      line(g, [it.x - 22, it.y - 44, it.x, it.y, it.x + 22, it.y - 44], 'rgba(255,255,255,.7)', 1.5)
      g.fillStyle = '#f4f1e6'; g.beginPath(); g.moveTo(it.x - 30, it.y - 40); g.quadraticCurveTo(it.x, it.y - 74, it.x + 30, it.y - 40); g.lineTo(it.x, it.y - 48); g.fill()
    }
    if (it.rest && !it.hot && this.quality.level > 1) glow(g, it.x, it.y - 4, 34, '#fff3b0', 0.28 + Math.sin(this.t * 4 + it.id) * 0.1)
    g.save(); g.translate(it.x, it.y - (it.rest ? 3 : 0)); g.rotate(it.stuck && WEAPONS[it.weapon].sticks && it.angle > 0.3 ? it.angle : it.angle)
    if (WEAPONS[it.weapon].sticks && it.stuck) g.translate(-44, 0)
    g.translate(-12, 0)
    this.drawWeapon(g, it.weapon)
    g.restore()
  }

  drawFighter(g, f, alpha) {
    const s = f.size
    const back = 1 - alpha
    const P = f.pts.map(p => ({ x: p.x - clamp(p.x - p.px, -20, 20) * (f.dead || f.down > 0 ? back : 0), y: p.y - clamp(p.y - p.py, -20, 20) * (f.dead || f.down > 0 ? back : 0) }))
    if (!f.dead && f.down <= 0) for (const p of P) { p.x -= f.vx / 60 * back; p.y -= (f.grounded ? 0 : f.vy) / 60 * back }
    const q = this.quality
    const hit = f.flash > 0
    const color = hit ? '#ffffff' : f.color
    g.globalAlpha = f.dead ? clamp(1 - (f.deadFor - 3) / 1.5, 0, 1) : f.invuln > 0 && !f.dead && Math.floor(this.t * 14) % 2 ? 0.55 : 1
    if (f.fade > 0) g.globalAlpha *= 1 - f.fade * 0.8
    const sp = f.sp && f.sp.name && !f.dead ? f.sp : null
    if (sp) {
      const tell = BOSS_TELL[sp.name], telling = sp.t < tell, k = clamp(sp.t / tell, 0, 1)
      const cx = P[HIP].x, cy = P[HIP].y - 14 * s
      if (telling) {
        // The warning: a red ring closes in on the boss, and where the move will go is marked.
        g.strokeStyle = `rgba(255,70,80,${0.35 + 0.5 * k})`; g.lineWidth = 5
        g.beginPath(); g.arc(cx, cy, (150 - 80 * k) * s * 0.7, 0, TAU); g.stroke()
        g.fillStyle = `rgba(255,70,80,${0.1 + 0.12 * Math.abs(Math.sin(this.t * 16))})`
        if (sp.name === 'charge') g.fillRect(sp.dir > 0 ? f.x : f.x - 560, f.y - 86, 560, 80)
        else if (sp.name === 'quake' && sp.ground) { g.beginPath(); g.ellipse(clamp(sp.tx, sp.ground.x + 40, sp.ground.x + sp.ground.w - 40), sp.ground.y, 235, 26, 0, 0, TAU); g.fill() }
        else if (sp.name === 'storm') { g.beginPath(); g.ellipse(f.x, f.y - 40, 560, 110, 0, 0, TAU); g.fill() }
        if (sp.name === 'vanish') g.globalAlpha *= 1 - k * 0.75
      } else if (sp.name === 'storm') {
        g.strokeStyle = 'rgba(244,246,255,.7)'; g.lineWidth = 4
        for (let i = 0; i < 5; i++) { const a0 = this.t * 14 + i * 1.26, r = (60 + i * 38) * (1 + 0.15 * Math.sin(this.t * 9 + i)); g.beginPath(); g.ellipse(cx, cy + 10, r, r * 0.34, 0, a0, a0 + 1.5); g.stroke() }
      } else if (sp.name === 'charge') for (let i = 0; i < 5; i++) line(g, [cx - sp.dir * (30 + i * 12), cy - 50 + i * 24, cx - sp.dir * (120 + i * 22), cy - 50 + i * 24], 'rgba(255,255,255,.5)', 4)
    }
    if (f.raged && !f.dead && !this.reduced && this.rng() < 0.3) this.spark({ kind: 'smoke', x: P[HEAD].x + (this.rng() - 0.5) * 30 * s, y: P[HEAD].y - 16 * s, vx: 0, vy: -90, g: -40, life: 0.5, r: 5, color: 'rgba(255,80,90,.5)' })
    if (q.level > 1 && !f.dead) { g.globalCompositeOperation = 'lighter'; glow(g, P[HIP].x, P[HIP].y - 10 * s, 62 * s, f.color, f.human ? 0.24 : 0.13); g.globalCompositeOperation = 'source-over' }

    // Swing trail.
    const a = f.attack
    if (a && a.name !== 'kick' && a.name !== 'dive' && WEAPONS[a.name].kind === 'melee' && a.t >= a.wind && a.t < a.wind + a.active + 0.07) {
      const w = WEAPONS[a.name], sh = P[NECK]
      const k = clamp((a.t - a.wind) / a.active, 0, 1), from = w.from + a.angle * 0.8, to = lerp(w.from, w.to, k) + a.angle * 0.8
      if (w.len) {
        const R = (28 + w.len) * s
        g.save(); g.translate(sh.x, sh.y); g.scale(f.facing, 1)
        g.fillStyle = rgba(f.color, 0.28); g.beginPath(); g.arc(0, 0, R, Math.max(from, to - 1.6), to); g.arc(0, 0, R * 0.55, to, Math.max(from, to - 1.6), true); g.fill()
        g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, R, Math.max(from, to - 1.1), to); g.stroke()
        g.restore()
      }
    }
    if (a && a.name === 'kick' && a.t >= a.wind && a.t < a.wind + a.active) for (let i = 0; i < 3; i++) line(g, [P[HIP].x - f.facing * (20 + i * 8), P[HIP].y - 14 + i * 13, P[HIP].x - f.facing * (58 + i * 10), P[HIP].y - 12 + i * 13], 'rgba(255,255,255,.45)', 3)

    if (a && a.name === 'dive' && a.t >= a.wind) for (let i = -1; i <= 1; i++) line(g, [P[HIP].x + i * 11 * s, P[HIP].y - 30 * s, P[HIP].x + i * 14 * s, P[HIP].y - (90 + (i ? 0 : 30)) * s], rgba(f.color, 0.5), 4)
    const limbs = [[NECK, EL, HL], [HIP, KL, FL], [NECK, HIP], [HIP, KR, FR], [NECK, ER, HR]]
    const path = (l, ox, oy) => { g.beginPath(); g.moveTo(P[l[0]].x + ox, P[l[0]].y + oy); for (let k = 1; k < l.length; k++) g.lineTo(P[l[k]].x + ox, P[l[k]].y + oy); g.stroke() }
    const O = '#14101f'
    const lamp = LIGHT[this.world.arenaId], ldx = lamp.x - P[HIP].x, ldy = lamp.y - P[HIP].y, ld = Math.hypot(ldx, ldy) || 1
    const lx = ldx / ld * 2.3 * s, ly = ldy / ld * 2.3 * s, rim = rgba(lamp.color, 0.85)
    const head = P[HEAD]
    const limp = f.dead || f.down > 0
    // A fist at the end of an arm, a shoe at the end of a leg.
    const end = (i, far) => {
      const hand = i === 0 || i === 4, p = P[limbs[i][2]]
      if (hand) { disc(g, p.x, p.y, 7.4 * s, O); disc(g, p.x, p.y, 5.1 * s, color); if (far) disc(g, p.x, p.y, 5.1 * s, 'rgba(10,6,30,.32)') }
      else {
        const k = P[limbs[i][1]], dx = limp ? (p.y - k.y) * -0.4 : f.facing * 9 * s, dy = limp ? (p.x - k.x) * 0.4 : 0
        g.strokeStyle = O; g.lineWidth = 12.5 * s; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x + dx, p.y + dy); g.stroke()
        g.strokeStyle = color; g.lineWidth = 7.6 * s; g.stroke(); if (far) { g.strokeStyle = 'rgba(10,6,30,.32)'; g.stroke() }
      }
    }
    for (let i = 0; i < limbs.length; i++) {
      // The far arm and leg are drawn first and a shade darker.
      g.strokeStyle = O; g.lineWidth = (i === 2 ? 13 : 11.5) * s; path(limbs[i], 0, 0)
      g.strokeStyle = color; g.lineWidth = (i === 2 ? 8.5 : 6.8) * s; path(limbs[i], 0, 0)
      if (i < 2) { g.strokeStyle = 'rgba(10,6,30,.32)'; path(limbs[i], 0, 0) }
      else if (q.level > 1) { g.strokeStyle = rim; g.lineWidth = 2 * s; path(limbs[i], lx, ly) }
      if (i !== 2 && q.level > 0) end(i, i < 2)
    }
    // Badly hurt fighters drip.
    if (!f.dead && f.hp < f.maxHp * 0.3 && !this.reduced && this.rng() < 0.12) this.spark({ kind: 'ink', x: P[HIP].x + (this.rng() - 0.5) * 16 * s, y: P[HIP].y, vx: 0, vy: 40, g: 900, life: 0.5, r: 3, color: f.color })
    disc(g, head.x, head.y, 13.5 * s, O); disc(g, head.x, head.y, 11 * s, color)
    if (q.level > 1) { const at = Math.atan2(ly, lx); g.strokeStyle = rim; g.lineWidth = 2.6 * s; g.beginPath(); g.arc(head.x, head.y, 8.4 * s, at - 0.9, at + 0.9); g.stroke() }
    // Face turns with the neck, so a tumbling head spins.
    const tilt = Math.atan2(head.y - P[NECK].y, head.x - P[NECK].x) + Math.PI / 2
    g.save(); g.translate(head.x, head.y); g.rotate(f.dead || f.down > 0 ? tilt : tilt * 0.3); g.scale(s, s)
    const d = f.facing
    if (f.dead) { for (const x of [d * 1.5, d * 7]) { line(g, [x - 2.2, -4, x + 2.2, 0.5], O, 1.8); line(g, [x + 2.2, -4, x - 2.2, 0.5], O, 1.8) } }
    else if (f.down > 0 || hit) { line(g, [d * 1, -3, d * 4, -1.5], O, 2); line(g, [d * 9, -3, d * 6, -1.5], O, 2) }
    else { disc(g, d * 2.5, -1.5, 2.1, O); disc(g, d * 7.5, -1.5, 2.1, O); if (!f.human) { line(g, [d * 0.5, -6.5, d * 4.5, -4.5], O, 2); line(g, [d * 9.5, -6.5, d * 5.8, -4.5], O, 2) } }
    this.drawHat(g, f, d)
    g.restore()

    if (f.weapon !== 'fists') {
      const h = P[HR], sh = P[NECK]
      let ang = Math.atan2(h.y - sh.y, h.x - sh.x)
      const w = WEAPONS[f.weapon]
      if (!f.dead && f.down <= 0 && !f.attack) ang = w.kind === 'shot' || w.kind === 'beam' ? (f.facing > 0 ? 0.04 : Math.PI - 0.04) : w.heavy ? (f.facing > 0 ? -2.0 : Math.PI + 2.0) : (f.facing > 0 ? -0.6 : Math.PI + 0.6)
      const gliding = f.weapon === 'umbrella' && !f.dead && f.down <= 0 && f.input.jump && f.vy > 80 && !f.grounded
      if (gliding) { const x = h.x, y = h.y - 56 * s; line(g, [h.x, h.y, x, y], O, 4); g.fillStyle = '#ff5c8a'; g.strokeStyle = O; g.lineWidth = 4; g.beginPath(); g.moveTo(x - 42, y + 6); g.quadraticCurveTo(x, y - 40, x + 42, y + 6); g.quadraticCurveTo(x, y - 8, x - 42, y + 6); g.stroke(); g.fill() }
      else {
        g.save(); g.translate(h.x, h.y); g.rotate(ang); g.scale(s, f.facing * s)
        this.drawWeapon(g, f.weapon)
        g.restore()
      }
    }
    if (a && a.name === 'marker' && !a.fired && !f.dead) { const sh = P[NECK], dx = Math.cos(a.angle) * f.facing, dy = Math.sin(a.angle), k = clamp(a.t / a.wind, 0, 1); g.setLineDash([14, 12]); line(g, [sh.x + dx * 50, sh.y + dy * 50, sh.x + dx * 900, sh.y + dy * 900], `rgba(212,255,58,${0.25 + 0.5 * k})`, 2 + 3 * k); g.setLineDash([]) }
    if (f.slow > 0 && !f.dead) { g.fillStyle = 'rgba(233,242,154,.85)'; g.beginPath(); g.ellipse(f.x, f.y, 22 * s, 6 * s, 0, 0, TAU); g.fill(); for (const k of [-1, 1]) line(g, [P[k < 0 ? FL : FR].x, P[k < 0 ? FL : FR].y, f.x + k * 9 * s, f.y], 'rgba(233,242,154,.85)', 4) }
    if (!f.dead) {
      const x = P[HIP].x, y = P[HIP].y - 12 * s
      if (f.guard > 0) { const gx = x + f.facing * 20 * s; g.strokeStyle = f.guard < 0.2 ? '#fff6c8' : 'rgba(255,255,255,.6)'; g.lineWidth = f.guard < 0.2 ? 5 : 3.5; g.beginPath(); g.arc(gx - f.facing * 14 * s, y - 10 * s, 36 * s, f.facing > 0 ? -1.1 : Math.PI - 1.1, f.facing > 0 ? 1.1 : Math.PI + 1.1); g.stroke() }
      if (f.shield > 0) { g.strokeStyle = `rgba(120,205,255,${0.4 + 0.25 * Math.sin(this.t * 7)})`; g.lineWidth = 4; g.beginPath(); g.arc(x, y, 50 * s, 0, TAU); g.stroke(); g.fillStyle = 'rgba(92,200,255,.1)'; g.fill() }
      if (f.haste > 0 && Math.abs(f.vx) > 100) for (let i = 0; i < 3; i++) line(g, [x - Math.sign(f.vx) * 22, y - 18 + i * 20, x - Math.sign(f.vx) * (50 + i * 8), y - 18 + i * 20], 'rgba(255,210,63,.6)', 3)
      if (f.human && f.meter >= 100) { g.strokeStyle = f.color; g.lineWidth = 3; g.setLineDash([10, 12]); g.lineDashOffset = -this.t * 50; g.beginPath(); g.ellipse(x, f.y + 1, 30 * s, 8 * s, 0, 0, TAU); g.stroke(); g.setLineDash([]) }
    }
    g.globalAlpha = 1

    if (!f.dead) {
      const top = head.y - 24 * s
      if ((f.human || f.ally) && f.name) { g.font = '900 15px ui-rounded, system-ui, sans-serif'; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = O; g.strokeText(f.name, head.x, top - 8); g.fillStyle = f.color; g.fillText(f.name, head.x, top - 8) }
      if (!f.boss && f.hp < f.maxHp) { box(g, head.x - 22, top - 3, 44, 7, 3, O); box(g, head.x - 20.5, top - 1.5, 41 * clamp(f.hp / f.maxHp, 0, 1), 4, 2, f.color) }
    }
  }

  drawHat(g, f, d) {
    const O = '#14101f'
    g.lineWidth = 2.5; g.strokeStyle = O
    const shape = (pts, c) => { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.stroke(); g.fillStyle = c; g.fill() }
    switch (f.hat) {
      case 1: line(g, [-11, -6, 11, -6], '#ff4d5e', 4.5); line(g, [-d * 10, -6, -d * 20, -2 + Math.sin(this.t * 9) * 3], '#ff4d5e', 3); line(g, [-d * 10, -6, -d * 18, -10 + Math.cos(this.t * 8) * 3], '#ff4d5e', 3); break
      case 2: shape([-11, -6, -9, -14, 0, -17, 9, -14, 11, -6], '#2d6cdf'); line(g, [d * 6, -7, d * 19, -7], '#1d49a0', 4); break
      case 3: shape([-17, -8, 17, -8, 9, -14, 0, -26, -9, -14], '#f4f1e6'); break
      case 4: line(g, [0, -11, 0, -23], O, 3); disc(g, 0, -25, 4, Math.floor(this.t * 3) % 2 ? '#ff4d5e' : '#ffd23f'); break
      case 5: shape([-13, -7, 0, -32, 13, -7], '#5a3fa8'); disc(g, 1, -16, 2.4, '#ffd23f'); break
      case 6: shape([-11, -7, -12, -20, -5, -13, 0, -22, 5, -13, 12, -20, 11, -7], '#ffd23f'); break
      case 8: g.strokeStyle = '#ffe9a8'; g.lineWidth = 2.6; g.beginPath(); g.ellipse(0, -19 + Math.sin(this.t * 3) * 1.2, 10, 3.4, 0, 0, TAU); g.stroke(); break
      case 9: shape([-6, -9, -7, -16, -3, -12, 0, -17, 3, -12, 7, -16, 6, -9], '#ffd23f'); break
      case 7: g.lineWidth = 2; g.strokeRect(d * 0.2 - 1, -5, d * 4.6, 6.5); g.strokeRect(d * 5.6, -5, d * 4.6, 6.5); line(g, [0, -3, -d * 10, -4], O, 2); break
    }
  }

  drawShots(g, alpha) {
    for (const s of this.world.shots) {
      const x = s.x - s.vx / 60 * (1 - alpha), y = s.y - s.vy / 60 * (1 - alpha)
      const tx = x - s.vx * 0.025, ty = y - s.vy * 0.025
      if (s.weapon === 'plane') { g.save(); g.translate(x, y); g.rotate(Math.atan2(s.vy, s.vx)); if (s.vx < 0) g.scale(1, -1); this.drawWeapon(g, 'plane'); g.restore(); line(g, [tx - s.vx * 0.05, ty - s.vy * 0.05, tx, ty], 'rgba(255,255,255,.35)', 2); continue }
      if (s.weapon === 'glue') { disc(g, x, y, 9, '#14101f'); disc(g, x, y, 6.5, '#e9f29a'); disc(g, tx, ty, 4, 'rgba(233,242,154,.7)'); continue }
      if (s.weapon === 'bands') { g.strokeStyle = '#14101f'; g.lineWidth = 6; g.beginPath(); g.ellipse(x, y, 11, 6, Math.atan2(s.vy, s.vx), 0, TAU); g.stroke(); g.strokeStyle = '#ff9d4a'; g.lineWidth = 3; g.stroke(); continue }
      const c = s.weapon === 'pen' ? '#7f9bff' : '#eef2ff'
      line(g, [tx, ty, x, y], '#14101f', 8); line(g, [tx, ty, x, y], c, 4); disc(g, x, y, 3.4, '#fff')
    }
  }

  drawParts(g, dt) {
    const list = this.parts
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i]
      if ((p.age += dt) >= p.life) { list[i] = list[list.length - 1]; list.pop(); continue }
      p.vy += p.g * dt; const drag = Math.max(0, 1 - p.drag * dt); p.vx *= drag; p.vy *= drag
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.spin * dt
      const k = p.age / p.life
      g.globalAlpha = 1 - k * k
      if (p.kind === 'ink') disc(g, p.x, p.y, p.r * (1 - k * 0.6), p.color)
      else if (p.kind === 'smoke') { g.globalAlpha *= 0.6; disc(g, p.x, p.y, p.r * (1 + k * 2), p.color) }
      else if (p.kind === 'scrap') { g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.fillStyle = p.color; g.fillRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2); g.restore() }
      else if (p.kind === 'line') line(g, [p.x, p.y, p.x - p.vx * 0.04, p.y - p.vy * 0.04], p.color, 2.5)
      else if (p.kind === 'beam') { g.globalCompositeOperation = 'lighter'; line(g, [p.x, p.y, p.x2, p.y2], rgba(p.color, 0.5 * (1 - k)), 26 * (1 - k * 0.5)); g.globalCompositeOperation = 'source-over'; line(g, [p.x, p.y, p.x2, p.y2], p.color, 9 * (1 - k)); line(g, [p.x, p.y, p.x2, p.y2], '#ffffff', 3 * (1 - k)) }
      else if (p.kind === 'ring') { g.strokeStyle = p.color; g.lineWidth = 8 * (1 - k) + 1; g.beginPath(); g.arc(p.x, p.y, p.r * (0.2 + k * 0.8), 0, TAU); g.stroke() }
      else if (p.kind === 'ball') { g.globalCompositeOperation = 'lighter'; glow(g, p.x, p.y, p.r * (0.6 + k), p.color, 0.9 * (1 - k)); disc(g, p.x, p.y, p.r * 0.45 * (1 - k), '#fff8e0'); g.globalCompositeOperation = 'source-over' }
      else if (p.kind === 'star') {
        g.fillStyle = p.color; g.beginPath()
        for (let j = 0; j < 14; j++) { const a = j / 14 * TAU + p.x, r = p.r * (j % 2 ? 0.3 : 0.75 + 0.25 * ((j * 7) % 3)) * (0.6 + k * 0.6); g.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r) }
        g.fill()
      }
    }
    g.globalAlpha = 1
  }

  destroy() { this.back = null; this.sprites = []; this.parts.length = 0 }
}
