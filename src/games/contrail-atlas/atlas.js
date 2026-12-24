// A dotted map of the world with the places on it, and the path between two of them.
import WORLD from './land/world.js'
import { PLACES } from './places.js'

const bits = (() => { const raw = atob(WORLD.data), b = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) b[i] = raw.charCodeAt(i); return b })()
const land = (i, j) => (bits[(j * WORLD.w + i) >> 3] >> ((j * WORLD.w + i) & 7)) & 1
const D = Math.PI / 180

/** A point `t` of the way along the shortest path from a to b. */
export function along(a, b, t) {
  const p1 = a.lat * D, l1 = a.lon * D, p2 = b.lat * D, l2 = b.lon * D
  const d = 2 * Math.asin(Math.sqrt(Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin((l2 - l1) / 2) ** 2)) || 1e-6
  const A = Math.sin((1 - t) * d) / Math.sin(d), B = Math.sin(t * d) / Math.sin(d)
  const x = A * Math.cos(p1) * Math.cos(l1) + B * Math.cos(p2) * Math.cos(l2), y = A * Math.cos(p1) * Math.sin(l1) + B * Math.cos(p2) * Math.sin(l2), z = A * Math.sin(p1) + B * Math.sin(p2)
  return { lat: Math.atan2(z, Math.hypot(x, y)) / D, lon: Math.atan2(y, x) / D }
}

/** Draws the map. opts: { from, to, progress, pick (place id), seen: [ids] }. */
export function drawAtlas(canvas, opts = {}) {
  const W = canvas.width = 720, H = canvas.height = 300, g = canvas.getContext('2d')
  g.fillStyle = '#0b1624'; g.fillRect(0, 0, W, H)
  const sx = W / WORLD.w, sy = H / WORLD.h, X = lon => (lon + 180) / 2 * sx, Y = lat => (WORLD.top - lat) / 2 * sy
  g.fillStyle = '#35557a'
  for (let j = 0; j < WORLD.h; j++) for (let i = 0; i < WORLD.w; i++) if (land(i, j)) { g.beginPath(); g.arc((i + 0.5) * sx, (j + 0.5) * sy, sx * 0.36, 0, 6.3); g.fill() }
  if (opts.from && opts.to) {
    g.strokeStyle = 'rgba(255,215,90,.55)'; g.lineWidth = 2; g.setLineDash([5, 5]); g.beginPath()
    let last = null
    for (let i = 0; i <= 60; i++) { const p = along(opts.from, opts.to, i / 60), x = X(p.lon), y = Y(p.lat); if (last !== null && Math.abs(x - last) > W / 2) g.moveTo(x, y); else if (i) g.lineTo(x, y); else g.moveTo(x, y); last = x }
    g.stroke(); g.setLineDash([])
  }
  for (const p of PLACES) {
    const on = p.id === opts.pick || (opts.from && (p.id === opts.from.id || p.id === opts.to.id)), seen = !opts.seen || opts.seen.includes(p.id)
    g.fillStyle = on ? '#ffd75a' : seen ? '#8fd0ff' : '#5d7591'; g.beginPath(); g.arc(X(p.lon), Y(p.lat), on ? 6 : 4, 0, 6.3); g.fill()
    if (on) { g.font = 'bold 14px sans-serif'; g.textAlign = X(p.lon) > W * 0.8 ? 'right' : 'left'; g.fillText(p.name, X(p.lon) + (X(p.lon) > W * 0.8 ? -10 : 10), Y(p.lat) + (opts.to && p.id === opts.to.id ? 20 : -8)) }
  }
  if (opts.from && opts.to && opts.progress != null) {
    const p = along(opts.from, opts.to, opts.progress); g.fillStyle = '#fff'; g.beginPath(); g.arc(X(p.lon), Y(p.lat), 5, 0, 6.3); g.fill(); g.strokeStyle = '#ffd75a'; g.lineWidth = 2; g.stroke()
  }
}
