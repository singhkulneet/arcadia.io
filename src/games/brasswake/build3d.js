// Everything Brasswake draws is made here from code: surface textures, the map's geometry, soldiers' body parts and gun models.
import * as THREE from 'three'
import { rnd } from '../../shell/art-kit.js'

// ---- textures: grey detail maps, tinted by vertex colour

function canvasTex(size, draw, repeat = true) {
  const c = document.createElement('canvas'); c.width = c.height = size
  const g = c.getContext('2d'); draw(g, size)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 4
  return t
}
function speckle(g, s, r, n, lo, hi, a = 1, big = 1.6) { for (let i = 0; i < n; i++) { const v = Math.round(lo + r() * (hi - lo)); g.fillStyle = `rgba(${v},${v},${v},${a})`; const w = 0.6 + r() * big; g.fillRect(r() * s, r() * s, w, w) } }
function blotch(g, s, r, n, lo, hi, a, rad) { for (let i = 0; i < n; i++) { const v = Math.round(lo + r() * (hi - lo)), x = r() * s, y = r() * s, q = rad * (0.4 + r()); for (const [ox, oy] of [[0, 0], [s, 0], [-s, 0], [0, s], [0, -s]]) { const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, q); gr.addColorStop(0, `rgba(${v},${v},${v},${a})`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = gr; g.fillRect(x + ox - q, y + oy - q, q * 2, q * 2) } } }
const base = (g, s, v) => { g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, 0, s, s) }

const PAINT = {
  concrete(g, s, r) { base(g, s, 205); blotch(g, s, r, 26, 150, 240, 0.22, 60); speckle(g, s, r, 2600, 140, 250, 0.35); g.strokeStyle = 'rgba(60,60,60,.5)'; g.lineWidth = 2; g.strokeRect(1, 1, s - 2, s - 2); g.strokeStyle = 'rgba(70,70,70,.35)'; g.lineWidth = 1; for (let i = 0; i < 5; i++) { g.beginPath(); let x = r() * s, y = r() * s; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 40; y += r() * 26; g.lineTo(x, y) } g.stroke() } },
  asphalt(g, s, r) { base(g, s, 120); blotch(g, s, r, 30, 70, 170, 0.25, 70); speckle(g, s, r, 5200, 60, 210, 0.5, 1.2); g.strokeStyle = 'rgba(40,40,40,.45)'; for (let i = 0; i < 4; i++) { g.beginPath(); let x = r() * s, y = r() * s; g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (r() - 0.5) * 50; y += (r() - 0.5) * 50; g.lineTo(x, y) } g.stroke() } },
  sand(g, s, r) { base(g, s, 222); blotch(g, s, r, 30, 180, 250, 0.3, 70); speckle(g, s, r, 3800, 160, 255, 0.35, 1.3); g.strokeStyle = 'rgba(150,150,150,.14)'; g.lineWidth = 3; for (let y = 0; y < s; y += 22) { g.beginPath(); for (let x = 0; x <= s; x += 8) g.lineTo(x, y + Math.sin(x / s * 6.283 * 2 + y) * 5); g.stroke() } },
  snow(g, s, r) { base(g, s, 240); blotch(g, s, r, 30, 200, 255, 0.4, 80); speckle(g, s, r, 1800, 215, 255, 0.5, 1.4) },
  moss(g, s, r) { base(g, s, 180); blotch(g, s, r, 44, 90, 240, 0.33, 50); speckle(g, s, r, 5000, 80, 250, 0.4, 2); g.strokeStyle = 'rgba(40,40,40,.3)'; for (let i = 0; i < 160; i++) { const x = r() * s, y = r() * s; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 6, y - 3 - r() * 6); g.stroke() } },
  plaster(g, s, r) { base(g, s, 226); blotch(g, s, r, 20, 170, 250, 0.3, 90); speckle(g, s, r, 1500, 170, 250, 0.3); g.fillStyle = 'rgba(90,80,70,.18)'; for (let i = 0; i < 7; i++) g.fillRect(r() * s, s - 30 - r() * 20, 30 + r() * 60, 50); g.strokeStyle = 'rgba(80,70,60,.3)'; for (let i = 0; i < 3; i++) { g.beginPath(); let x = r() * s, y = r() * s; g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 30; y += r() * 30; g.lineTo(x, y) } g.stroke() } },
  brick(g, s, r) { base(g, s, 120); const bw = s / 4, bh = s / 8; for (let y = 0; y < 8; y++) for (let x = -1; x < 4; x++) { const v = 170 + r() * 70; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x * bw + (y % 2) * bw / 2 + 2, y * bh + 2, bw - 4, bh - 4) } speckle(g, s, r, 1800, 110, 250, 0.3) },
  wood(g, s, r) { base(g, s, 200); const pw = s / 4; for (let i = 0; i < 4; i++) { const v = 170 + r() * 70; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(i * pw, 0, pw - 2, s); g.strokeStyle = 'rgba(70,60,50,.3)'; for (let k = 0; k < 9; k++) { const x = i * pw + r() * pw; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 6, s / 3, x - 6, s * 2 / 3, x + r() * 4, s); g.stroke() } } g.fillStyle = 'rgba(40,40,40,.8)'; for (let i = 0; i < 4; i++) for (const y of [14, s - 14]) g.fillRect(i * pw + pw / 2 - 2, y, 4, 4) },
  crate(g, s, r) { PAINT.wood(g, s, r); g.strokeStyle = 'rgb(150,150,150)'; g.lineWidth = 22; g.strokeRect(11, 11, s - 22, s - 22); g.lineWidth = 16; g.beginPath(); g.moveTo(16, 16); g.lineTo(s - 16, s - 16); g.stroke(); g.strokeStyle = 'rgba(50,50,50,.6)'; g.lineWidth = 2; g.strokeRect(22, 22, s - 44, s - 44); g.strokeRect(1, 1, s - 2, s - 2) },
  metal(g, s, r) { base(g, s, 205); blotch(g, s, r, 16, 150, 245, 0.25, 80); speckle(g, s, r, 800, 150, 250, 0.3); g.strokeStyle = 'rgba(60,60,60,.35)'; g.lineWidth = 2; g.strokeRect(1, 1, s - 2, s - 2); g.fillStyle = 'rgba(50,50,50,.6)'; for (const [x, y] of [[10, 10], [s - 12, 10], [10, s - 12], [s - 12, s - 12]]) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill() } g.fillStyle = 'rgba(120,70,40,.16)'; for (let i = 0; i < 8; i++) g.fillRect(r() * s, r() * s, 3 + r() * 5, 20 + r() * 50) },
  container(g, s, r) { for (let x = 0; x < s; x += 16) { const gr = g.createLinearGradient(x, 0, x + 16, 0); gr.addColorStop(0, '#8c8c8c'); gr.addColorStop(0.3, '#f4f4f4'); gr.addColorStop(0.6, '#dcdcdc'); gr.addColorStop(1, '#8c8c8c'); g.fillStyle = gr; g.fillRect(x, 0, 16, s) } g.fillStyle = 'rgba(110,60,30,.2)'; for (let i = 0; i < 16; i++) g.fillRect(r() * s, r() * s, 4 + r() * 8, 30 + r() * 80); g.fillStyle = 'rgba(40,40,40,.55)'; g.fillRect(0, 0, s, 8); g.fillRect(0, s - 8, s, 8); speckle(g, s, r, 900, 120, 250, 0.25) },
  panel(g, s, r) { base(g, s, 232); blotch(g, s, r, 12, 190, 250, 0.25, 90); g.strokeStyle = 'rgba(70,80,90,.5)'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, s - 3, s - 3); g.beginPath(); g.moveTo(0, s / 2); g.lineTo(s, s / 2); g.stroke(); g.fillStyle = 'rgba(60,70,80,.5)'; for (let x = 12; x < s; x += 40) { g.fillRect(x, 6, 3, 3); g.fillRect(x, s / 2 + 6, 3, 3) } speckle(g, s, r, 600, 180, 250, 0.3) },
  stone(g, s, r) { base(g, s, 110); const rows = 4; for (let y = 0; y < rows; y++) { let x = -r() * 40; while (x < s) { const w = 44 + r() * 50, v = 165 + r() * 75; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x + 2, y * s / rows + 2, w - 4, s / rows - 4); x += w } } blotch(g, s, r, 24, 60, 200, 0.25, 40); speckle(g, s, r, 2600, 90, 250, 0.35, 2) },
  rock(g, s, r) { base(g, s, 190); blotch(g, s, r, 40, 100, 250, 0.35, 50); speckle(g, s, r, 3000, 100, 250, 0.4, 2.4) },
  cloth(g, s, r) { base(g, s, 230); for (let x = 0; x < s; x += 32) { g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x, 0, 14, s) } speckle(g, s, r, 1400, 170, 250, 0.25) },
  bark(g, s, r) { base(g, s, 170); g.strokeStyle = 'rgba(50,40,30,.55)'; g.lineWidth = 3; for (let i = 0; i < 40; i++) { const x = r() * s; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 8, s / 3, x - 8, s * 2 / 3, x, s); g.stroke() } speckle(g, s, r, 1500, 100, 240, 0.3, 2) },
  sandbag(g, s, r) { base(g, s, 120); for (let y = 0; y < 4; y++) for (let x = -1; x < 3; x++) { const px = x * s / 2.5 + (y % 2) * s / 5, py = y * s / 4; const gr = g.createLinearGradient(0, py, 0, py + s / 4); gr.addColorStop(0, '#f0f0f0'); gr.addColorStop(1, '#9a9a9a'); g.fillStyle = gr; g.beginPath(); g.roundRect(px + 2, py + 2, s / 2.5 - 4, s / 4 - 4, 14); g.fill() } speckle(g, s, r, 2600, 130, 250, 0.3) },
}
/** Default colour and how many metres one tile of the texture covers. */
export const MATS = {
  concrete: ['#b9b6ae', 3], asphalt: ['#6b6a70', 6], sand: ['#d8bd8a', 7], snow: ['#eef4f8', 8], moss: ['#6f8a52', 6], plaster: ['#e2cfa6', 3.5], brick: ['#b0694e', 2], wood: ['#9a6f45', 2],
  crate: ['#b08a55', 1], metal: ['#8d949c', 2.5], container: ['#b5462f', 2.6], panel: ['#dfe6ea', 2], stone: ['#8f9a7a', 2.5], rock: ['#8a8f8a', 4], cloth: ['#b5462f', 1.5], bark: ['#6a4c35', 2], sandbag: ['#a8946a', 1.2],
}
export function makeTextures() {
  const out = {}
  Object.keys(MATS).forEach((k, i) => { out[k] = canvasTex(256, (g, s) => PAINT[k](g, s, rnd(77 + i * 131))) })
  out.dot = canvasTex(64, (g, s) => { const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, s, s) }, false)
  out.hole = canvasTex(64, (g, s) => { const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); gr.addColorStop(0, 'rgba(8,8,8,1)'); gr.addColorStop(0.3, 'rgba(20,18,16,.9)'); gr.addColorStop(0.55, 'rgba(60,55,50,.35)'); gr.addColorStop(1, 'rgba(60,55,50,0)'); g.fillStyle = gr; g.fillRect(0, 0, s, s) }, false)
  out.flash = canvasTex(128, (g, s) => { g.translate(s / 2, s / 2); const r = rnd(5); for (let i = 0; i < 9; i++) { g.rotate(6.283 / 9 + r() * 0.3); const len = s * (0.25 + r() * 0.24); const gr = g.createLinearGradient(0, 0, len, 0); gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(0.4, 'rgba(255,190,80,.8)'); gr.addColorStop(1, 'rgba(255,120,20,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(0, -7); g.lineTo(len, 0); g.lineTo(0, 7); g.fill() } const c = g.createRadialGradient(0, 0, 0, 0, 0, s * 0.2); c.addColorStop(0, 'rgba(255,255,240,1)'); c.addColorStop(1, 'rgba(255,200,100,0)'); g.fillStyle = c; g.fillRect(-s / 2, -s / 2, s, s) }, false)
  return out
}

// ---- gathering triangles

export class Mesher {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = [] }
  /** A quad a b c d (counter-clockwise seen from outside) with normal n and uv corners. */
  quad(a, b, c, d, n, uv, col, shade) {
    const P = this.p, N = this.n, U = this.u, C = this.c
    for (const k of [0, 1, 2, 0, 2, 3]) { const v = [a, b, c, d][k], s = shade ? shade[k] : 1; P.push(v[0], v[1], v[2]); N.push(n[0], n[1], n[2]); U.push(uv[k][0], uv[k][1]); C.push(col.r * s, col.g * s, col.b * s) }
  }
  /** An upright box with world-sized texture tiles. lo darkens the foot of the walls, as if dirt and shade gathered there. */
  box(b, col, tile, lo = 0.72, skipBottom = true) {
    const { x0, x1, y0, y1, z0, z1 } = b, t = 1 / tile, dark = y0 < 0.05 ? lo : 0.9, sh = [dark, dark, 1, 1]
    const top = { r: col.r * 1.06, g: col.g * 1.06, b: col.b * 1.06 }
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], [[x0 * t, y0 * t], [x1 * t, y0 * t], [x1 * t, y1 * t], [x0 * t, y1 * t]], col, sh)
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], [[-x1 * t, y0 * t], [-x0 * t, y0 * t], [-x0 * t, y1 * t], [-x1 * t, y1 * t]], col, sh)
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], [[-z1 * t, y0 * t], [-z0 * t, y0 * t], [-z0 * t, y1 * t], [-z1 * t, y1 * t]], col, sh)
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], [[z0 * t, y0 * t], [z1 * t, y0 * t], [z1 * t, y1 * t], [z0 * t, y1 * t]], col, sh)
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], [[x0 * t, -z1 * t], [x1 * t, -z1 * t], [x1 * t, -z0 * t], [x0 * t, -z0 * t]], top)
    if (!skipBottom || y0 > 0.05) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], [[x0 * t, z0 * t], [x1 * t, z0 * t], [x1 * t, z1 * t], [x0 * t, z1 * t]], { r: col.r * 0.6, g: col.g * 0.6, b: col.b * 0.6 })
  }
  /** Any three.js geometry, moved by a matrix. col may be a colour or a function of the vertex position. */
  geo(g, m, col, uvScale = 1) {
    const src = g.index ? g.toNonIndexed() : g, pos = src.attributes.position, nor = src.attributes.normal, uv = src.attributes.uv
    const v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m)
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i); const ly = v.y; v.applyMatrix4(m); this.p.push(v.x, v.y, v.z)
      const c = typeof col === 'function' ? col(v, ly) : col; this.c.push(c.r, c.g, c.b)
      v.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z)
      if (uv) this.u.push(uv.getX(i) * uvScale, uv.getY(i) * uvScale); else this.u.push(0, 0)
    }
    if (src !== g) src.dispose()
  }
  /** A box given by centre and size, in the matrix's space: for models. */
  part(m, x, y, z, w, h, d, col) { BOX.identity().makeTranslation(x, y, z).premultiply(m); SCL.makeScale(w, h, d); BOX.multiply(SCL); this.geo(UNIT, BOX, col) }
  build() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3))
    g.computeBoundingSphere()
    return g
  }
}
const UNIT = new THREE.BoxGeometry(1, 1, 1), BOX = new THREE.Matrix4(), SCL = new THREE.Matrix4(), I = new THREE.Matrix4()
const col = hex => new THREE.Color(hex)
const M4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz))

/** The map as one geometry per surface material: { name: BufferGeometry }, plus a list of glowing boxes. */
export function buildMap(map, extra = []) {
  const by = {}, glow = [], r = rnd(991)
  const M = name => by[name] || (by[name] = new Mesher())
  const cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 14), ico = new THREE.IcosahedronGeometry(0.5, 1), wheel = new THREE.CylinderGeometry(0.5, 0.5, 1, 10)
  // the fence all round, and a kerb of darker ground outside it
  const f = 0.6, H = 4.6
  const boxes = [...map.boxes, ...extra,
    { x0: -map.hx - f, x1: map.hx + f, z0: -map.hz - f, z1: -map.hz, y0: 0, y1: H, mat: map.fence, shape: 'box' }, { x0: -map.hx - f, x1: map.hx + f, z0: map.hz, z1: map.hz + f, y0: 0, y1: H, mat: map.fence, shape: 'box' },
    { x0: -map.hx - f, x1: -map.hx, z0: -map.hz, z1: map.hz, y0: 0, y1: H, mat: map.fence, shape: 'box' }, { x0: map.hx, x1: map.hx + f, z0: -map.hz, z1: map.hz, y0: 0, y1: H, mat: map.fence, shape: 'box' }]
  for (const b of boxes) {
    const [def, tile] = MATS[b.mat] || MATS.concrete, c = col(b.tint || def), v = 0.94 + r() * 0.12
    c.multiplyScalar(v)
    const w = b.x1 - b.x0, h = b.y1 - b.y0, d = b.z1 - b.z0, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, m = M(b.mat)
    const shade = (p) => { const k = b.y0 < 0.05 ? 0.72 + 0.28 * Math.min(1, (p.y - b.y0) / Math.min(h, 1.6)) : 1; return { r: c.r * k, g: c.g * k, b: c.b * k } }
    if (b.shape === 'cyl') m.geo(cyl, M4(cx, b.y0 + h / 2, cz, 0, 0, 0, w, h, d), shade, 2)
    else if (b.shape === 'cylx') m.geo(cyl, M4(cx, b.y0 + h / 2, cz, 0, 0, Math.PI / 2, h, w, d), shade, 2)
    else if (b.shape === 'cylz') m.geo(cyl, M4(cx, b.y0 + h / 2, cz, Math.PI / 2, 0, 0, w, d, h), shade, 2)
    else if (b.shape === 'rock') { const q = rnd(Math.round(cx * 31 + cz * 17 + 500)); m.geo(ico, M4(cx, b.y0 + h * 0.36, cz, q() * 0.5, q() * 6, q() * 0.5, w * 1.25, h * 1.5, d * 1.25), shade, 3) }
    else if (b.shape === 'truck') {
      const long = d > w, L = long ? d : w, S = long ? w : d, T = long ? M4(cx, b.y0, cz) : M4(cx, b.y0, cz, 0, Math.PI / 2, 0), dark = col('#22262b'), glass = col('#1d2c3a')
      m.part(T, 0, h * 0.42, L * 0.08, S * 0.94, h * 0.4, L * 0.8, c); m.part(T, 0, h * 0.78, -L * 0.27, S * 0.9, h * 0.44, L * 0.36, c); m.part(T, 0, h * 0.8, -L * 0.455, S * 0.8, h * 0.26, 0.04, glass)
      m.part(T, 0, h * 0.16, 0, S * 0.7, h * 0.14, L * 0.96, dark)
      for (const sx of [-1, 1]) for (const sz of [-0.3, 0.3]) M('metal').geo(wheel, new THREE.Matrix4().multiplyMatrices(T, M4(sx * S * 0.46, h * 0.2, sz * L, 0, 0, Math.PI / 2, h * 0.4, S * 0.2, h * 0.4)), dark)
    } else if (b.shape === 'crate') m.box(b, c, w, 0.8)
    else if (b.shape === 'container') { m.box(b, c, tile, 0.8); const e = M('metal'), dk = col('#2a2d31'); for (const z of [b.z0, b.z1]) for (const x of [b.x0, b.x1]) e.box({ x0: x - 0.07, x1: x + 0.07, z0: z - 0.07, z1: z + 0.07, y0: b.y0, y1: b.y1 + 0.02 }, dk, 2, 1) }
    else m.box(b, c, tile)
    if (b.glow) glow.push(b)
  }
  // trees: leaves in lumps
  if (map.trees && map.trees.length) {
    const leaf = M('leaf'), trunk = M('bark'), q = rnd(404)
    for (const t of map.trees) {
      const s = t.s
      if (t.far) trunk.geo(cyl, M4(t.x, 2.5 * s, t.z, 0, 0, 0, 0.7 * s, 5 * s, 0.7 * s), col('#4a3828'), 2)
      for (let k = 0; k < 4; k++) { const g = col(['#2f6a3a', '#3f8046', '#285a34', '#4a8a4a'][Math.floor(q() * 4)]); leaf.geo(ico, M4(t.x + (q() - 0.5) * 2.4 * s, (4.6 + q() * 1.6) * s, t.z + (q() - 0.5) * 2.4 * s, q() * 3, q() * 3, 0, (2.6 + q() * 1.6) * s, (1.8 + q()) * s, (2.6 + q() * 1.6) * s), (p, ly) => ({ r: g.r * (0.7 + ly * 0.6), g: g.g * (0.7 + ly * 0.6), b: g.b * (0.7 + ly * 0.6) })) }
    }
  }
  cyl.dispose(); ico.dispose(); wheel.dispose()
  const out = {}
  for (const k in by) out[k] = by[k].build()
  return { geos: out, glow }
}

/** The ground: one big sheet, mottled so it never looks like a flat colour. */
export function buildGround(map) {
  const g = new THREE.PlaneGeometry(260, 260, 52, 52); g.rotateX(-Math.PI / 2)
  const pos = g.attributes.position, c = new Float32Array(pos.count * 3), base = col(MATS[map.ground][0]), r = rnd(31)
  const n = (x, z) => Math.sin(x * 0.21 + 1.3) * Math.cos(z * 0.17) * 0.5 + Math.sin(x * 0.07 - z * 0.09) * 0.5
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i), out = Math.max(Math.abs(x) - map.hx, Math.abs(z) - map.hz), k = 0.9 + n(x, z) * 0.12 + r() * 0.05 - (out > 0 ? Math.min(0.2, out * 0.01) : 0); c[i * 3] = base.r * k; c[i * 3 + 1] = base.g * k; c[i * 3 + 2] = base.b * k }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3))
  const uv = g.attributes.uv, t = MATS[map.ground][1]; for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / t, pos.getZ(i) / t)
  return g
}

// ---- soldiers: one geometry per body part, drawn many times over

export function buildParts() {
  const cloth = { r: 1, g: 1, b: 1 }, gear = { r: 0.28, g: 0.28, b: 0.27 }, skin = col('#c99a78'), dark = { r: 0.12, g: 0.12, b: 0.13 }, strap = { r: 0.45, g: 0.42, b: 0.36 }
  const make = f => { const m = new Mesher(); f(m); return m.build() }
  const cap = new THREE.CapsuleGeometry(0.5, 1, 3, 8), sph = new THREE.SphereGeometry(0.5, 10, 8), dome = new THREE.SphereGeometry(0.5, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.58)
  const parts = {
    // origin at the hips, reaching up to the shoulders
    torso: make(m => { m.geo(cap, M4(0, 0.3, 0, 0, 0, 0, 0.4, 0.28, 0.25), cloth); m.part(I, 0, 0.36, -0.02, 0.4, 0.34, 0.3, gear); m.part(I, 0, 0.06, 0, 0.4, 0.09, 0.27, dark); m.part(I, 0, 0.34, 0.17, 0.3, 0.36, 0.13, strap); for (const s of [-1, 1]) { m.part(I, s * 0.11, 0.24, -0.17, 0.11, 0.13, 0.07, strap); m.geo(sph, M4(s * 0.24, 0.53, 0, 0, 0, 0, 0.17, 0.15, 0.2), cloth); m.part(I, s * 0.13, 0.5, 0.0, 0.06, 0.05, 0.3, gear); m.part(I, s * 0.205, 0.2, 0, 0.03, 0.14, 0.2, gear) }
      for (const x of [-0.11, 0, 0.11]) { m.part(I, x, 0.24, -0.175, 0.085, 0.14, 0.06, strap); m.part(I, x, 0.3, -0.21, 0.07, 0.03, 0.012, dark) }
      m.part(I, 0, 0.44, -0.16, 0.26, 0.1, 0.03, gear); m.part(I, 0.12, 0.46, -0.18, 0.06, 0.07, 0.03, dark); m.part(I, 0, 0.34, 0.25, 0.24, 0.26, 0.05, gear); m.part(I, 0, 0.5, 0.2, 0.26, 0.05, 0.1, strap)
      m.part(I, -0.15, 0.5, 0.16, 0.06, 0.12, 0.05, dark); m.part(I, -0.15, 0.68, 0.16, 0.008, 0.26, 0.008, dark); m.geo(cap, M4(0, 0.6, 0, 0, 0, 0, 0.16, 0.05, 0.16), dark); m.part(I, 0.19, 0.06, 0.02, 0.07, 0.13, 0.12, strap); m.part(I, -0.19, 0.06, 0.04, 0.06, 0.1, 0.1, gear) }),
    head: make(m => { m.geo(sph, M4(0, 0.13, 0, 0, 0, 0, 0.2, 0.25, 0.22), skin); m.part(I, 0, 0.0, 0, 0.1, 0.08, 0.1, skin); m.part(I, 0, 0.14, -0.105, 0.15, 0.045, 0.03, dark); m.part(I, 0, 0.04, -0.07, 0.13, 0.09, 0.09, { r: 0.2, g: 0.2, b: 0.2 }); for (const s of [-1, 1]) m.part(I, s * 0.1, 0.07, 0, 0.012, 0.14, 0.03, dark) }),
    helmet: make(m => { m.geo(dome, M4(0, 0.15, 0.005, 0, 0, 0, 0.27, 0.3, 0.29), cloth); m.part(I, 0, 0.17, -0.12, 0.2, 0.07, 0.06, dark); m.part(I, 0.13, 0.12, 0, 0.03, 0.1, 0.09, dark); m.part(I, -0.13, 0.12, 0, 0.03, 0.1, 0.09, dark); m.part(I, 0, 0.18, -0.02, 0.285, 0.025, 0.3, gear); m.part(I, 0, 0.21, -0.145, 0.09, 0.06, 0.03, gear); m.part(I, 0, 0.3, 0.02, 0.05, 0.02, 0.2, gear); m.part(I, 0.15, 0.2, 0.03, 0.02, 0.05, 0.12, strap); m.part(I, -0.15, 0.2, 0.03, 0.02, 0.05, 0.12, strap) }),
    // origin at the shoulder or hip, reaching down
    upper: make(m => { m.geo(cap, M4(0, -0.15, 0, 0, 0, 0, 0.115, 0.19, 0.115), cloth); m.part(I, 0, -0.1, 0, 0.125, 0.07, 0.125, gear); m.geo(sph, M4(0, -0.3, 0.01, 0, 0, 0, 0.12, 0.11, 0.13), gear) }),
    fore: make(m => { m.geo(cap, M4(0, -0.13, 0, 0, 0, 0, 0.095, 0.17, 0.095), cloth); m.geo(sph, M4(0, -0.3, 0, 0, 0, 0, 0.1, 0.12, 0.1), dark); m.part(I, 0, -0.23, 0, 0.105, 0.035, 0.105, strap); m.part(I, 0, -0.31, -0.03, 0.09, 0.05, 0.05, gear) }),
    thigh: make(m => { m.geo(cap, M4(0, -0.2, 0, 0, 0, 0, 0.16, 0.27, 0.16), cloth); m.part(I, 0.06, -0.16, 0, 0.07, 0.13, 0.12, strap); m.part(I, 0, -0.08, 0, 0.17, 0.025, 0.17, dark); m.part(I, 0, -0.26, 0, 0.165, 0.02, 0.165, dark); m.part(I, -0.07, -0.2, 0.02, 0.04, 0.16, 0.08, gear) }),
    shin: make(m => { m.geo(cap, M4(0, -0.2, 0, 0, 0, 0, 0.125, 0.27, 0.125), cloth); m.part(I, 0, -0.42, -0.04, 0.12, 0.1, 0.25, dark); m.part(I, 0, -0.05, -0.05, 0.11, 0.1, 0.05, gear); m.part(I, 0, -0.01, -0.06, 0.13, 0.03, 0.04, dark); m.part(I, 0, -0.33, 0, 0.135, 0.11, 0.14, dark); m.part(I, 0, -0.465, -0.04, 0.13, 0.025, 0.27, { r: 0.05, g: 0.05, b: 0.05 }); m.part(I, 0, -0.38, -0.1, 0.1, 0.012, 0.1, strap) }),
    // origin at the grip, pointing along -z
    gun: make(m => { m.part(I, 0, 0.03, -0.12, 0.05, 0.09, 0.42, dark); m.part(I, 0, 0.04, -0.5, 0.03, 0.03, 0.4, gear); m.part(I, 0, 0.02, 0.2, 0.045, 0.1, 0.24, gear); m.part(I, 0, -0.1, -0.14, 0.04, 0.18, 0.07, gear); m.part(I, 0, -0.06, 0.02, 0.04, 0.12, 0.05, dark); m.part(I, 0, 0.1, -0.12, 0.03, 0.04, 0.12, gear); m.part(I, 0, 0.04, -0.71, 0.045, 0.045, 0.07, dark); m.part(I, 0, 0.085, -0.4, 0.012, 0.035, 0.012, dark); m.part(I, 0, 0.04, -0.36, 0.06, 0.07, 0.2, { r: 0.2, g: 0.2, b: 0.19 }); m.part(I, 0, -0.04, 0.3, 0.05, 0.13, 0.03, dark); m.part(I, 0, -0.03, -0.05, 0.01, 0.01, 0.1, dark) }),
    // the dead: torn, bare-headed, a hunched back
    ztorso: make(m => { m.geo(cap, M4(0, 0.3, 0.01, 0.1, 0, 0, 0.4, 0.28, 0.24), cloth); m.part(I, 0.03, 0.2, -0.02, 0.36, 0.2, 0.26, strap); m.geo(sph, M4(0.22, 0.52, 0.02, 0, 0, 0, 0.16, 0.14, 0.18), cloth); m.geo(sph, M4(-0.23, 0.5, 0.02, 0, 0, 0, 0.16, 0.14, 0.18), cloth); m.part(I, -0.08, 0.34, -0.13, 0.14, 0.09, 0.03, { r: 0.5, g: 0.1, b: 0.08 }) }),
    zhead: make(m => { m.geo(sph, M4(0, 0.13, 0, 0, 0, 0, 0.2, 0.25, 0.22), cloth); m.part(I, 0, 0.0, 0, 0.09, 0.08, 0.09, cloth); m.part(I, 0, 0.05, -0.09, 0.1, 0.05, 0.04, { r: 0.25, g: 0.05, b: 0.05 }); for (const s of [-1, 1]) m.part(I, s * 0.045, 0.15, -0.1, 0.035, 0.03, 0.02, { r: 3, g: 2.4, b: 0.6 }) }),
  }
  cap.dispose(); sph.dispose(); dome.dispose()
  return parts
}

// ---- first-person guns

const STEEL = col('#2b2e33'), POLY = col('#1a1b1e'), WORN = col('#4a4e55')
const tube = new THREE.CylinderGeometry(0.5, 0.5, 1, 10)
/** A gun as { geo, glowGeo?, muzzle: z, sight: y, len } with its grip at the origin, pointing along -z. */
export function buildGun(w) {
  const m = new Mesher(), glow = new Mesher(), acc = col(w.color || { rifle: '#4d5a45', smg: '#3d4450', shotgun: '#5a3f2c', sniper: '#3f4a3a', lmg: '#4a4538', pistol: '#33363c', launcher: '#4a5240', special: '#2c3a55' }[w.cls])
  const bar = (z0, z1, y, r, c = STEEL) => m.geo(tube, M4(0, y, (z0 + z1) / 2, Math.PI / 2, 0, 0, r * 2, Math.abs(z1 - z0), r * 2), c)
  const L = w.len
  let muzzle = -L, sight = 0.075, scope = false
  const grip = (z = 0.01) => { m.geo(UNIT, M4(0, -0.06, z, 0.28, 0, 0, 0.032, 0.11, 0.045), POLY) }
  const irons = (zf, zr, y) => { m.part(I, 0, y + 0.012, zf, 0.006, 0.026, 0.006, POLY); m.part(I, 0.012, y + 0.008, zr, 0.008, 0.02, 0.008, POLY); m.part(I, -0.012, y + 0.008, zr, 0.008, 0.02, 0.008, POLY); sight = y + 0.02 }
  const dot = (z, y) => { m.part(I, 0, y + 0.012, z, 0.034, 0.008, 0.06, POLY); for (const s of [-1, 1]) m.part(I, s * 0.02, y + 0.034, z, 0.004, 0.04, 0.05, POLY); m.part(I, 0, y + 0.056, z, 0.044, 0.004, 0.05, POLY); glow.part(I, 0, y + 0.034, z, 0.004, 0.004, 0.002, col('#ff3020')); sight = y + 0.034 }
  const glass = (z, y, r, len) => { bar(z - len / 2, z + len / 2, y, r, POLY); bar(z - len / 2 - 0.02, z - len / 2 + 0.03, y, r * 1.3, POLY); bar(z + len / 2 - 0.03, z + len / 2 + 0.015, y, r * 1.25, POLY); m.part(I, 0, y - r - 0.012, z - len * 0.2, 0.016, 0.03, 0.02, POLY); m.part(I, 0, y - r - 0.012, z + len * 0.2, 0.016, 0.03, 0.02, POLY); glow.geo(tube, M4(0, y, z - len / 2 - 0.021, Math.PI / 2, 0, 0, r * 2.2, 0.002, r * 2.2), col('#3a6a9a')); sight = y; scope = true }
  if (w.cls === 'pistol') {
    const big = w.id === 'mule'
    m.part(I, 0, 0.035, -L / 2 + 0.03, 0.03, big ? 0.05 : 0.042, L, WORN); m.part(I, 0, 0.004, -L / 2 + 0.05, 0.028, 0.03, L * 0.75, POLY); grip(0.03)
    if (big) { m.geo(tube, M4(0, 0.03, -0.04, Math.PI / 2, 0, 0, 0.052, 0.06, 0.052), STEEL); bar(-L, -0.08, 0.045, 0.012) }
    if (w.id === 'stitch') m.part(I, 0, -0.1, -0.02, 0.022, 0.13, 0.03, STEEL)
    m.part(I, 0, -0.004, -0.045, 0.006, 0.03, 0.05, POLY); irons(-L + 0.04, 0.02, 0.058); muzzle = -L + 0.03
  } else if (w.cls === 'launcher') {
    const r = w.id === 'pike' ? 0.05 : 0.036
    bar(-L, 0.12, 0.05, r, acc); bar(-L - 0.01, -L + 0.07, 0.05, r * 1.18, STEEL); bar(0.08, 0.2, 0.05, r * 1.15, STEEL); grip(); m.geo(UNIT, M4(0, -0.05, -0.2, 0.2, 0, 0, 0.03, 0.1, 0.04), POLY)
    if (w.id === 'lobber') { m.geo(tube, M4(0, 0.03, -0.1, Math.PI / 2, 0, 0, 0.11, 0.1, 0.11), STEEL); m.part(I, 0, 0.03, 0.22, 0.03, 0.07, 0.2, POLY) } else glow.geo(tube, M4(0, 0.05, -L - 0.011, Math.PI / 2, 0, 0, r * 1.5, 0.002, r * 1.5), col('#c93a20'))
    irons(-L * 0.55, -0.02, 0.05 + r); muzzle = -L
  } else {
    const long = w.cls === 'sniper', smg = w.cls === 'smg', sg = w.cls === 'shotgun', lmg = w.cls === 'lmg', arc = w.cls === 'special'
    const recL = smg ? 0.26 : 0.34, recH = lmg ? 0.085 : 0.07
    m.part(I, 0, 0.035, -recL / 2 + 0.06, 0.042, recH, recL, sg || long ? WORN : STEEL) // receiver
    m.part(I, 0, 0.085, -recL / 2 + 0.06, 0.03, 0.014, recL * 0.9, POLY) // top rail
    const hg = -recL + 0.06, hgL = Math.min(L - recL - 0.05, smg ? 0.14 : sg ? 0.3 : 0.26)
    if (sg) { bar(-L, hg, 0.05, 0.016); bar(-L + 0.04, hg, 0.018, 0.016); m.geo(tube, M4(0, 0.018, hg - hgL * 0.55, Math.PI / 2, 0, 0, 0.05, hgL * 0.7, 0.05), acc); if (w.id === 'twinjaw') bar(-L, hg, 0.05, 0.017, WORN) }
    else { m.part(I, 0, 0.035, hg - hgL / 2, 0.04, 0.056, hgL, acc); bar(-L, hg - hgL, 0.04, long ? 0.013 : 0.011); bar(-L, -L + (long ? 0.09 : 0.05), 0.04, long ? 0.02 : 0.016, POLY) }
    if (lmg) { m.part(I, 0, -0.06, -0.17, 0.11, 0.11, 0.13, acc); m.part(I, 0, 0.0, -L + 0.12, 0.012, 0.09, 0.012, POLY); m.part(I, 0, 0.1, -0.2, 0.012, 0.03, 0.1, POLY) }
    else if (arc) { for (let k = 0; k < 4; k++) glow.geo(tube, M4(0, 0.04, hg - 0.04 - k * 0.07, Math.PI / 2, 0, 0, 0.06, 0.018, 0.06), col('#58c8ff')); m.part(I, 0, -0.04, -0.12, 0.05, 0.08, 0.1, POLY); glow.part(I, 0, -0.04, -0.12, 0.052, 0.02, 0.06, col('#58c8ff')) }
    else if (!sg) m.geo(UNIT, M4(0, -0.07 - (smg ? 0.03 : 0), -0.13, smg ? 0.05 : -0.2, 0, 0, 0.026, smg ? 0.2 : long ? 0.09 : 0.15, 0.055), POLY) // magazine
    grip()
    // stock
    if (smg) { m.part(I, 0, 0.05, 0.17, 0.012, 0.012, 0.2, STEEL); m.part(I, 0, 0.02, 0.27, 0.03, 0.09, 0.02, POLY) }
    else { m.geo(UNIT, M4(0, 0.02, 0.2, -0.06, 0, 0, 0.036, sg || long ? 0.075 : 0.065, 0.26), sg || long ? acc : POLY); m.part(I, 0, 0.012, 0.33, 0.04, 0.1, 0.02, POLY) }
    if (long) { glass(-0.1, 0.125, 0.022, w.id === 'farcall' ? 0.3 : 0.2); if (w.id === 'farcall') m.part(I, 0.035, 0.05, 0.0, 0.03, 0.012, 0.012, STEEL) }
    else if (w.cls === 'rifle' && w.id !== 'kestrel' || lmg || arc) dot(-0.06, 0.092)
    else irons(hg - hgL + 0.02, 0.03, 0.092)
    muzzle = -L
  }
  if (w.cls !== 'pistol' && w.cls !== 'launcher') {
    const smg = w.cls === 'smg', recL = smg ? 0.26 : 0.34, z0 = -recL + 0.06
    m.part(I, 0.0215, 0.048, -0.07, 0.002, 0.022, 0.07, POLY) // ejection port
    m.part(I, 0.024, 0.05, -0.02, 0.012, 0.012, 0.03, WORN) // charging handle
    m.part(I, 0, -0.012, -0.045, 0.008, 0.006, 0.075, POLY); m.part(I, 0, -0.03, -0.08, 0.008, 0.04, 0.006, POLY); m.part(I, 0, -0.02, -0.04, 0.005, 0.026, 0.008, WORN) // trigger guard and trigger
    for (let k = 0; k < 7; k++) m.part(I, 0, 0.094, 0.03 - k * (recL * 0.82 / 7), 0.032, 0.006, 0.014, STEEL) // rail teeth
    for (const s of [-1, 1]) { m.part(I, s * 0.0215, 0.03, -0.1, 0.002, 0.008, 0.2, WORN); m.part(I, s * 0.022, 0.02, 0.0, 0.004, 0.012, 0.012, WORN) } // wear line and pins
    if (w.cls !== 'shotgun' && w.cls !== 'special') { const hgL = Math.min(L - recL - 0.05, smg ? 0.14 : 0.26); for (let k = 0; k < 4; k++) for (const s of [-1, 1]) m.part(I, s * 0.0205, 0.04, z0 - hgL * (0.2 + k * 0.2), 0.002, 0.016, hgL * 0.1, POLY); for (let k = 0; k < 3; k++) m.part(I, 0, 0.04, -L + 0.012 + k * 0.014, 0.05, 0.006, 0.005, POLY) } // handguard vents and brake slots
    m.part(I, -0.022, 0.03, 0.09, 0.006, 0.018, 0.012, STEEL) // sling loop
  } else if (w.cls === 'pistol') {
    for (let k = 0; k < 5; k++) for (const s of [-1, 1]) m.part(I, s * 0.0155, 0.04, 0.045 - k * 0.009, 0.002, 0.03, 0.004, POLY) // slide grooves
    m.part(I, 0.016, 0.04, -L / 2 + 0.03, 0.002, 0.018, 0.04, POLY); m.part(I, 0, -0.012, -0.03, 0.008, 0.005, 0.06, POLY); m.part(I, 0, 0.012, -L + 0.07, 0.022, 0.012, 0.05, STEEL)
  } else { for (const z of [-L * 0.75, -L * 0.4, 0.0]) m.geo(tube, M4(0, 0.05, z, Math.PI / 2, 0, 0, 0.115, 0.012, 0.115), POLY); m.part(I, 0, -0.012, -0.045, 0.008, 0.006, 0.075, POLY) }
  const g = glow.p.length ? glow.build() : null
  return { geo: m.build(), glow: g, muzzle, sight, scope, len: L }
}
export function buildKnife() { const m = new Mesher(); m.geo(UNIT, M4(0, 0, -0.13, 0, 0, 0, 0.006, 0.035, 0.19), col('#b9c0c8')); m.geo(UNIT, M4(0, 0.008, -0.235, 0.6, 0, 0, 0.005, 0.02, 0.04), col('#b9c0c8')); m.part(I, 0, 0, 0, 0.022, 0.03, 0.1, POLY); m.part(I, 0, 0, -0.045, 0.03, 0.05, 0.012, STEEL); return m.build() }
export function buildArm() { const m = new Mesher(), cap = new THREE.CapsuleGeometry(0.5, 1, 3, 8); m.geo(cap, M4(0, 0, 0.17, Math.PI / 2, 0, 0, 0.075, 0.26, 0.07), { r: 1, g: 1, b: 1 }); m.part(I, 0, 0, -0.015, 0.07, 0.06, 0.08, POLY); m.part(I, 0, -0.005, -0.06, 0.066, 0.045, 0.04, POLY); cap.dispose(); return m.build() }
