// Everything painted on the canvas: the night-time table backdrop, confetti and the props of each mini-game.
const TAU = Math.PI * 2
export const PLAYER_COLORS = ['#ff6f61', '#3fc1b0', '#ffc65c', '#8f7bff', '#6fd35a', '#ff7ac4', '#59b7ff', '#ff9a3d']

export function glow(g, x, y, r, color, alpha = 1) {
  const s = g.createRadialGradient(x, y, 0, x, y, r)
  s.addColorStop(0, color); s.addColorStop(1, 'rgba(0,0,0,0)')
  g.globalAlpha = alpha; g.fillStyle = s; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalAlpha = 1
}

export function backdrop(g, W, H, level) {
  const sky = g.createLinearGradient(0, 0, 0, H)
  sky.addColorStop(0, '#150a24'); sky.addColorStop(0.62, '#44203f'); sky.addColorStop(1, '#6b2f36')
  g.fillStyle = sky; g.fillRect(0, 0, W, H)
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 30 + level * 30; i++) { g.fillStyle = `rgba(255,240,220,${0.15 + r() * 0.5})`; g.fillRect(r() * W, r() * H * 0.5, 1.6, 1.6) }
  if (level > 0) for (let i = 0; i < 9 + level * 4; i++) glow(g, r() * W, H * (0.45 + r() * 0.3), 14 + r() * 40, ['#ffb45c', '#ff6f8d', '#5ce0d0'][i % 3], 0.14 + r() * 0.14)
  // table
  const top = H * 0.76
  const wood = g.createLinearGradient(0, top, 0, H)
  wood.addColorStop(0, '#8a4a33'); wood.addColorStop(0.08, '#6a3427'); wood.addColorStop(1, '#2c1317')
  g.fillStyle = wood; g.fillRect(0, top, W, H - top)
  g.fillStyle = 'rgba(255,200,140,.45)'; g.fillRect(0, top, W, 2)
  g.strokeStyle = 'rgba(20,5,8,.35)'; g.lineWidth = 2
  for (let i = 1; i < 9; i++) { g.beginPath(); g.moveTo(W / 2 + (i - 4.5) * W * 0.09, top); g.lineTo(W / 2 + (i - 4.5) * W * 0.22, H); g.stroke() }
  glow(g, W / 2, top + 10, Math.max(W, H) * 0.42, '#ffb45c', 0.2)
  // string lights
  for (let k = 0; k < 2; k++) {
    const y0 = 6 + k * 16, sag = H * (0.09 - k * 0.035), span = W / (3 + k)
    g.strokeStyle = '#1b0c14'; g.lineWidth = 1.5
    for (let x = -span * k * 0.4; x < W; x += span) {
      g.beginPath(); g.moveTo(x, y0); g.quadraticCurveTo(x + span / 2, y0 + sag * 2, x + span, y0); g.stroke()
      for (let j = 1; j < 6; j++) {
        const t = j / 6, bx = x + span * t, by = y0 + sag * 4 * t * (1 - t) + 5, c = PLAYER_COLORS[(j + k * 3) % 8]
        if (level > 0) glow(g, bx, by, 17 - k * 5, c, 0.6 - k * 0.2)
        g.fillStyle = c; g.beginPath(); g.ellipse(bx, by, 3 - k, 4.4 - k, 0, 0, TAU); g.fill()
        g.fillStyle = '#fff'; g.fillRect(bx - 1, by - 2, 1.4, 1.6)
      }
    }
  }
  const v = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75)
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(5,0,10,.6)')
  g.fillStyle = v; g.fillRect(0, 0, W, H)
}

export function text(g, str, x, y, size, color = '#fdf3df', align = 'center') {
  g.font = `700 ${size}px B612, system-ui, sans-serif`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(str, x, y)
}

const shadow = (g, x, y, w) => { g.fillStyle = 'rgba(10,0,8,.4)'; g.beginPath(); g.ellipse(x, y, w, w * 0.18, 0, 0, TAU); g.fill() }

/** A paper lantern with a burning fuse. heat 0..1 is only for drama: it follows the ticking, not the real time left. */
export function lantern(g, x, y, r, t, heat, popped) {
  shadow(g, x, y + r * 1.05, r)
  if (popped) { glow(g, x, y, r * 2.6, '#ffd27a', 0.9); glow(g, x, y, r * 1.4, '#fff', 0.8); return }
  glow(g, x, y, r * 2.1, '#ff8a4c', 0.35 + heat * 0.25)
  const b = g.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r)
  b.addColorStop(0, '#ffd59a'); b.addColorStop(0.5, '#ff6f4d'); b.addColorStop(1, '#8c1f2f')
  g.fillStyle = b; g.beginPath(); g.ellipse(x, y, r * (1 + Math.sin(t * 9) * 0.02 * heat), r * 0.9, 0, 0, TAU); g.fill()
  g.strokeStyle = 'rgba(80,10,20,.45)'; g.lineWidth = 2
  for (let i = -2; i <= 2; i++) { g.beginPath(); g.ellipse(x, y, Math.abs(i) * r * 0.34 + 1, r * 0.9, 0, 0, TAU); g.stroke() }
  g.fillStyle = '#2c1420'; g.fillRect(x - r * 0.3, y - r * 1.02, r * 0.6, r * 0.18); g.fillRect(x - r * 0.3, y + r * 0.84, r * 0.6, r * 0.18)
  g.strokeStyle = '#d8b48a'; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y - r); g.quadraticCurveTo(x + r * 0.5, y - r * 1.55, x + r * 0.72, y - r * 1.2); g.stroke()
  const sx = x + r * 0.72, sy = y - r * 1.2
  glow(g, sx, sy, r * 0.45, '#fff2b0', 0.9)
  g.strokeStyle = '#fff6c8'; g.lineWidth = 2
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + t * 7, l = r * (0.14 + 0.12 * Math.abs(Math.sin(t * 13 + i))); g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(a) * l, sy + Math.sin(a) * l); g.stroke() }
}

/** A round stop clock. shown: seconds or null when hidden. */
export function clock(g, x, y, r, sweep, label, color) {
  shadow(g, x, y + r * 1.12, r)
  g.fillStyle = '#f7e7c8'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill()
  g.lineWidth = r * 0.11; g.strokeStyle = '#c7904a'; g.stroke()
  g.fillStyle = '#c7904a'; g.fillRect(x - r * 0.12, y - r * 1.2, r * 0.24, r * 0.16)
  g.strokeStyle = '#6a3b2a'; g.lineWidth = 2
  for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, k = i % 5 ? 0.86 : 0.8; g.beginPath(); g.moveTo(x + Math.sin(a) * r * k, y - Math.cos(a) * r * k); g.lineTo(x + Math.sin(a) * r * 0.91, y - Math.cos(a) * r * 0.91); g.stroke() }
  if (sweep != null) {
    const a = sweep * TAU
    g.strokeStyle = color; g.lineWidth = r * 0.055; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(a) * r * 0.74, y - Math.cos(a) * r * 0.74); g.stroke(); g.lineCap = 'butt'
    g.fillStyle = '#3a1d20'; g.beginPath(); g.arc(x, y, r * 0.07, 0, TAU); g.fill()
  }
  text(g, label, x, y + r * 0.42, r * 0.26, '#3a1d20')
}

/** A tall glass being filled. fill and line are 0..1 of the glass. */
export function glass(g, x, y, w, h, fill, line, showLine, t, color) {
  const top = y - h / 2, bot = y + h / 2
  shadow(g, x, bot + 6, w * 0.8)
  const path = () => { g.beginPath(); g.moveTo(x - w / 2, top); g.lineTo(x - w * 0.38, bot - 8); g.quadraticCurveTo(x - w * 0.36, bot, x - w * 0.28, bot); g.lineTo(x + w * 0.28, bot); g.quadraticCurveTo(x + w * 0.36, bot, x + w * 0.38, bot - 8); g.lineTo(x + w / 2, top) }
  g.save(); path(); g.closePath(); g.clip()
  g.fillStyle = 'rgba(200,230,255,.1)'; g.fillRect(x - w, top, w * 2, h)
  if (fill > 0) {
    const fy = bot - fill * h
    const liq = g.createLinearGradient(0, fy, 0, bot); liq.addColorStop(0, '#ffd27a'); liq.addColorStop(1, color)
    g.fillStyle = liq; g.beginPath(); g.moveTo(x - w, bot)
    for (let i = 0; i <= 12; i++) g.lineTo(x - w / 2 + w * i / 12, fy + Math.sin(i * 0.9 + t * 8) * 2.2)
    g.lineTo(x + w, bot); g.fill()
    g.fillStyle = 'rgba(255,255,255,.55)'
    for (let i = 0; i < 9; i++) { const by = bot - ((t * 30 + i * 47) % Math.max(1, fill * h)); g.beginPath(); g.arc(x + Math.sin(i * 7) * w * 0.28, by, 1.5 + i % 3, 0, TAU); g.fill() }
  }
  g.restore()
  path(); g.strokeStyle = 'rgba(235,245,255,.85)'; g.lineWidth = 3; g.stroke()
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 5; g.beginPath(); g.moveTo(x - w * 0.36, top + 10); g.lineTo(x - w * 0.29, bot - 16); g.stroke()
  if (showLine) {
    const ly = bot - line * h
    g.setLineDash([9, 6]); g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - w * 0.62, ly); g.lineTo(x + w * 0.62, ly); g.stroke(); g.setLineDash([])
    text(g, 'line', x + w * 0.66, ly, 14, '#fff', 'left')
  }
}

export function firefly(g, x, y, r, t, decoy) {
  const c = decoy ? '#ff5d6c' : '#eaff7a'
  glow(g, x, y, r * 2.2, c, 0.55)
  g.fillStyle = 'rgba(230,240,255,.55)'
  const flap = Math.sin(t * 34 + x) * 0.35
  for (const s of [-1, 1]) { g.beginPath(); g.ellipse(x + s * r * 0.5, y - r * 0.35, r * 0.5, r * 0.24, s * (-0.6 + flap), 0, TAU); g.fill() }
  g.fillStyle = '#2a1a22'; g.beginPath(); g.ellipse(x, y - r * 0.12, r * 0.28, r * 0.36, 0, 0, TAU); g.fill()
  g.fillStyle = c; g.beginPath(); g.arc(x, y + r * 0.3, r * 0.34, 0, TAU); g.fill()
}

export function spark(g, x, y, r, state) {
  const c = state === 'go' ? '#6dff8a' : state === 'trick' ? '#59b7ff' : state === 'wait' ? '#ff5d6c' : '#8a7390'
  shadow(g, x, y + r * 1.25, r)
  glow(g, x, y, r * 2.2, c, state === 'go' ? 0.8 : 0.35)
  const b = g.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.05, x, y, r)
  b.addColorStop(0, '#fff'); b.addColorStop(0.3, c); b.addColorStop(1, '#2a0f24')
  g.fillStyle = b; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill()
  g.strokeStyle = '#d8b48a'; g.lineWidth = r * 0.1; g.stroke()
}

export function burst(list, x, y, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, v = 90 + Math.random() * 380
    list.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 160, a, spin: (Math.random() - 0.5) * 14, life: 0.9 + Math.random() * 0.9, c: PLAYER_COLORS[i % 8], w: 4 + Math.random() * 6 })
  }
}
export function stepBits(list, dt) {
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i]
    p.life -= dt; if (p.life <= 0) { list.splice(i, 1); continue }
    p.vy += 520 * dt; p.vx *= 0.985; p.vy *= 0.99; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.spin * dt
  }
}
export function drawBits(g, list) {
  for (const p of list) {
    g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.globalAlpha = Math.min(1, p.life * 2)
    g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.w * 0.3 * Math.abs(Math.cos(p.a * 2)), p.w, p.w * 0.6 * Math.abs(Math.cos(p.a * 2)) + 1); g.restore()
  }
}
