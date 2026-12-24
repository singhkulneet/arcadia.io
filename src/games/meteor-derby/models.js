// Cars and the ball, built from numbers: no model files. A car is a side profile pushed sideways into a body,
// a narrower one for the glass, and a few boxes for the parts that give each its character.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { BALL_R } from './arena.js'

function slab(points, width, bevel) {
  const s = new THREE.Shape()
  points.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y))
  s.closePath()
  const depth = Math.max(0.05, width - bevel * 2)
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 2, curveSegments: 1 })
  g.translate(0, 0, -depth / 2)
  return g.index ? g.toNonIndexed() : g
}
const box = (w, h, d, x, y, z, ry = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); g.translate(x, y, z); return g.toNonIndexed() }
const merge = list => { const g = mergeGeometries(list.map(g => { g.deleteAttribute('uv'); return g }), false); g.computeVertexNormals(); return g }

const cache = new Map()
/** The four pieces of a car, shared by every car of that kind: painted body, glass, dark trim, and the strips that glow. */
export function carParts(def) {
  if (cache.has(def.id)) return cache.get(def.id)
  const s = def.shape, hw = s.w / 2
  const nose = Math.max(...s.hull.map(p => p[0])), tail = Math.min(...s.hull.map(p => p[0]))
  const deck = Math.max(...s.hull.map(p => p[1])), roof = Math.max(...s.cabin.map(p => p[1]))
  const body = [slab(s.hull, s.w, 0.13)]
  const trim = [box(nose - tail - 0.5, 0.12, s.w - 0.3, (nose + tail) / 2, -0.5, 0)]
  const glow = [], glass = [slab(s.cabin, s.cw, 0.08)]
  // Lamps front and back, and a stripe down each flank: these carry the team colour.
  glow.push(box(0.08, 0.1, s.w * 0.72, nose - 0.08, -0.12, 0), box(0.08, 0.09, s.w * 0.8, tail + 0.03, 0.06, 0))
  for (const side of [1, -1]) glow.push(box((nose - tail) * 0.55, 0.07, 0.05, (nose + tail) / 2 - 0.1, -0.2, side * (hw + 0.005)))
  // The burner at the back.
  const noz = new THREE.CylinderGeometry(0.2, 0.3, 0.5, 10).toNonIndexed(); noz.rotateZ(Math.PI / 2); noz.translate(tail - 0.12, -0.12, 0); trim.push(noz)
  for (const side of [1, -1]) for (const ax of s.axle) trim.push(box(s.wheel * 2.5, 0.1, 0.16, ax, s.wheel - 0.36 + 0.14, side * (hw - 0.04))) // arches
  if (s.spoiler) { trim.push(box(0.5, 0.07, s.w * s.spoiler * 0.92, tail + 0.3, roof + 0.02, 0)); for (const side of [1, -1]) trim.push(box(0.1, roof - deck + 0.1, 0.08, tail + 0.32, (roof + deck) / 2, side * hw * 0.6)) }
  if (s.fin) for (let i = 0; i < s.fin; i++) body.push(box(0.9, 0.42, 0.07, tail + 0.55, deck + 0.2, s.fin === 1 ? 0 : (i ? 0.55 : -0.55), 0, -0.35))
  if (s.bar) { trim.push(box(0.14, 0.5, s.w * 0.85, nose + 0.1, -0.12, 0)); for (const side of [1, -1]) trim.push(box(0.3, 0.1, 0.1, nose - 0.02, 0, side * hw * 0.6)) }
  if (s.bed) { body.push(box(0.1, 0.22, s.w - 0.2, tail + 0.1, deck + 0.1, 0)); for (const side of [1, -1]) body.push(box(1.3, 0.22, 0.1, tail + 0.7, deck + 0.1, side * (hw - 0.1))) }
  if (s.scoop) { trim.push(box(0.7, 0.2, 0.6, 1.0, deck - 0.02, 0, 0, -0.08)); glow.push(box(0.05, 0.1, 0.44, 1.36, deck + 0.02, 0)) }
  if (s.dome) { const d = new THREE.SphereGeometry(0.32, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).toNonIndexed(); d.translate(-0.3, roof - 0.06, 0); glow.push(d) }
  const parts = {
    body: merge(body), glass: merge(glass), trim: merge(trim), glow: merge(glow),
    wheels: [1, -1].flatMap(side => s.axle.map(ax => ({ x: ax, y: s.wheel - 0.8, z: side * (hw - 0.02), r: s.wheel, front: ax > 0 }))),
    tail, nose,
  }
  cache.set(def.id, parts)
  return parts
}
export function disposeCars() { for (const p of cache.values()) for (const k of ['body', 'glass', 'trim', 'glow']) p[k].dispose(); cache.clear() }

export function wheelGeometry() {
  const g = new THREE.CylinderGeometry(1, 1, 0.4, 14)
  g.rotateX(Math.PI / 2)
  return g
}

/** A wheel face with spokes, so spinning shows. */
export function hubTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64
  const g = c.getContext('2d')
  g.fillStyle = '#0c0d10'; g.fillRect(0, 0, 64, 64)
  g.translate(32, 32)
  g.fillStyle = '#c9ced6'; g.beginPath(); g.arc(0, 0, 21, 0, 7); g.fill()
  g.fillStyle = '#0c0d10'
  for (let i = 0; i < 5; i++) { g.rotate(Math.PI * 2 / 5); g.beginPath(); g.moveTo(5, 4); g.lineTo(18, 6); g.lineTo(18, -6); g.lineTo(5, -4); g.fill() }
  g.fillStyle = '#f5f7fa'; g.beginPath(); g.arc(0, 0, 5, 0, 7); g.fill()
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** The ball: dark rock split by seams that glow. Returns the surface and the glow as two pictures. */
export function ballTextures() {
  const w = 512, h = 256
  const mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
  const rock = mk(), seams = mk(), r = rock.getContext('2d'), s = seams.getContext('2d')
  let seed = 7
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  r.fillStyle = '#2b2e38'; r.fillRect(0, 0, w, h)
  for (let i = 0; i < 260; i++) {
    const x = rnd() * w, y = rnd() * h, rad = 4 + rnd() * 22
    r.fillStyle = `rgba(${rnd() < 0.5 ? '18,19,24' : '92,96,110'},${0.1 + rnd() * 0.2})`
    for (const dx of [-w, 0, w]) { r.beginPath(); r.ellipse(x + dx, y, rad * (1 + y / h), rad, 0, 0, 7); r.fill() }
  }
  s.fillStyle = '#000'; s.fillRect(0, 0, w, h)
  // Seams: a honeycomb pulled a little out of true.
  const cell = 64, pts = (cx, cy) => Array.from({ length: 6 }, (_, k) => [cx + Math.cos(k * Math.PI / 3) * cell * 0.58, cy + Math.sin(k * Math.PI / 3) * cell * 0.5])
  for (const [ctx, style, width] of [[s, '#ffffff', 5], [r, '#0b0c10', 9]]) {
    ctx.strokeStyle = style; ctx.lineWidth = width; ctx.lineJoin = 'round'
    for (let row = -1; row < 6; row++) for (let col = -1; col < 11; col++) {
      const p = pts(col * cell * 0.87 + (row % 2 ? cell * 0.435 : 0), row * cell * 0.75)
      ctx.beginPath(); p.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.stroke()
    }
  }
  const a = new THREE.CanvasTexture(rock), b = new THREE.CanvasTexture(seams)
  a.colorSpace = THREE.SRGBColorSpace; a.wrapS = b.wrapS = THREE.RepeatWrapping
  return { map: a, glow: b }
}
export const ballGeometry = () => new THREE.SphereGeometry(BALL_R, 28, 18)

/** A soft round dot, for glows, sparks and shadows. */
export function dotTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64
  const g = c.getContext('2d'), grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.35, 'rgba(255,255,255,.55)'); grad.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(c)
}
