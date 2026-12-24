// The ground: a caged five-a-side pitch on a city street at night. Everything is painted or modelled in code.
import * as THREE from 'three'
import { PITCH } from './sim.js'
import { TEAMS, fullName, seeded } from './data.js'

const { L, W, goalW, goalH } = PITCH
export const LAMPS = [[-L - 1.2, -W - 1.2], [0, -W - 1.6], [L + 1.2, -W - 1.2], [-L - 1.2, W + 1.2], [L + 1.2, W + 1.2]]
const LAMP_H = 9

const canvasTexture = (w, h, draw, opts = {}) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = opts.aniso || 4
  if (opts.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...opts.repeat) }
  return t
}

/** A club's badge on a 2D canvas, centred on (0, 0), radius r. The menus use the same drawing. */
export function crest(g, team, r) {
  g.save()
  g.lineJoin = 'round'; g.lineCap = 'round'
  const outline = () => {
    g.beginPath()
    if (team.shape === 'round') g.arc(0, 0, r, 0, 7)
    else if (team.shape === 'diamond') { g.moveTo(0, -r * 1.08); g.lineTo(r * 0.92, 0); g.lineTo(0, r * 1.08); g.lineTo(-r * 0.92, 0) }
    else if (team.shape === 'hex') for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832 + 0.5236; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r * 1.02, Math.sin(a) * r * 1.02) }
    else { g.moveTo(-r * 0.86, -r * 0.92); g.lineTo(r * 0.86, -r * 0.92); g.lineTo(r * 0.86, r * 0.1); g.quadraticCurveTo(r * 0.8, r * 0.8, 0, r * 1.08); g.quadraticCurveTo(-r * 0.8, r * 0.8, -r * 0.86, r * 0.1) }
    g.closePath()
  }
  outline(); g.fillStyle = team.alt; g.fill()
  g.save(); outline(); g.clip()
  g.fillStyle = team.main
  if (team.pattern === 'stripes') for (let i = -3; i < 4; i += 2) g.fillRect(i * r * 0.3 - r * 0.15, -r * 1.2, r * 0.3, r * 2.4)
  else if (team.pattern === 'hoops') for (let i = -3; i < 4; i += 2) g.fillRect(-r * 1.2, i * r * 0.3 - r * 0.15, r * 2.4, r * 0.3)
  else if (team.pattern === 'halves') g.fillRect(-r * 1.2, -r * 1.2, r * 1.2, r * 2.4)
  else g.fillRect(-r * 1.2, r * 0.45, r * 2.4, r)
  g.restore()
  outline(); g.lineWidth = r * 0.12; g.strokeStyle = team.trim; g.stroke()
  // The emblem sits on a plain disc so it reads over any pattern.
  const u = r * 0.44
  g.fillStyle = team.alt; g.beginPath(); g.arc(0, -r * 0.05, u * 1.25, 0, 7); g.fill()
  g.fillStyle = team.trim; g.strokeStyle = team.trim; g.lineWidth = u * 0.22
  g.translate(0, -r * 0.05)
  const poly = pts => { g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * u, y * u)); g.closePath(); g.fill() }
  switch (team.emblem) {
    case 'lamp': poly([[-0.45, -0.25], [0.45, -0.25], [0.3, 0.55], [-0.3, 0.55]]); poly([[-0.6, -0.5], [0.6, -0.5], [0.4, -0.25], [-0.4, -0.25]]); poly([[-0.12, -0.9], [0.12, -0.9], [0.12, -0.5], [-0.12, -0.5]]); poly([[-0.4, 0.62], [0.4, 0.62], [0.3, 0.85], [-0.3, 0.85]]); break
    case 'wave': for (const y of [-0.45, 0.1, 0.65]) { g.beginPath(); g.moveTo(-u, y * u); g.bezierCurveTo(-u * 0.4, (y - 0.55) * u, u * 0.1, (y + 0.45) * u, u, (y - 0.15) * u); g.stroke() } break
    case 'bolt': poly([[0.25, -1], [-0.55, 0.15], [-0.05, 0.15], [-0.3, 1], [0.6, -0.2], [0.08, -0.2]]); break
    case 'wing': poly([[0, -0.3], [1.05, -0.8], [0.6, 0.35], [0.12, 0.2], [0, 0.9], [-0.12, 0.2], [-0.6, 0.35], [-1.05, -0.8]]); break
    case 'peak': poly([[-1, 0.7], [-0.25, -0.8], [0.15, -0.05], [0.45, -0.45], [1, 0.7]]); break
    case 'fang': poly([[-0.8, -0.7], [-0.2, -0.7], [-0.5, 0.8]]); poly([[0.2, -0.7], [0.8, -0.7], [0.5, 0.8]]); break
    case 'kite': poly([[0, -1], [0.62, -0.2], [0, 0.6], [-0.62, -0.2]]); g.beginPath(); g.moveTo(0, 0.6); g.quadraticCurveTo(0.35, 0.8, 0.05, 1.05); g.stroke(); break
    case 'coin': g.beginPath(); g.arc(0, 0, u * 0.85, 0, 7); g.stroke(); g.beginPath(); g.arc(0, 0, u * 0.32, 0, 7); g.fill(); break
    case 'anchor': g.beginPath(); g.moveTo(0, -0.6 * u); g.lineTo(0, 0.8 * u); g.moveTo(-0.45 * u, -0.25 * u); g.lineTo(0.45 * u, -0.25 * u); g.stroke(); g.beginPath(); g.arc(0, 0.1 * u, 0.75 * u, 0.25, Math.PI - 0.25); g.stroke(); g.beginPath(); g.arc(0, -0.78 * u, 0.2 * u, 0, 7); g.stroke(); break
    case 'spark': for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI; g.beginPath(); g.moveTo(Math.cos(a) * u, Math.sin(a) * u); g.lineTo(-Math.cos(a) * u, -Math.sin(a) * u); g.stroke() } break
    case 'star': poly(Array.from({ length: 10 }, (_, i) => { const a = i / 10 * 6.2832 - 1.5708, q = i % 2 ? 0.42 : 1; return [Math.cos(a) * q, Math.sin(a) * q] })); break
    default: poly([[0, -1], [0.7, -0.1], [0.25, 0.1], [0.55, 0.75], [0, 0.45], [-0.55, 0.75], [-0.25, 0.1], [-0.7, -0.1]])
  }
  g.restore()
}

function turfTexture(team, detail) {
  const Wd = detail >= 2 ? 2048 : 1024, H = Math.round(Wd * W / L)
  return canvasTexture(Wd, H, g => {
    const k = Wd / (L * 2), m = v => v * k, r = seeded(5)
    for (let i = 0; i < 10; i++) { g.fillStyle = i % 2 ? '#2f8f49' : '#37a052'; g.fillRect(i * Wd / 10, 0, Wd / 10 + 1, H) }
    // Worn patches and blades.
    for (let i = 0; i < (detail >= 2 ? 9000 : 3000); i++) { g.fillStyle = r() < 0.5 ? 'rgba(20,70,30,.16)' : 'rgba(170,230,150,.1)'; g.fillRect(r() * Wd, r() * H, 2 + r() * 3, 1.5) }
    for (const x of [0.06, 0.5, 0.94]) { const gr = g.createRadialGradient(Wd * x, H / 2, 0, Wd * x, H / 2, H * 0.28); gr.addColorStop(0, 'rgba(120,110,60,.22)'); gr.addColorStop(1, 'rgba(120,110,60,0)'); g.fillStyle = gr; g.fillRect(0, 0, Wd, H) }
    g.translate(Wd / 2, H / 2)
    g.globalAlpha = 0.1; crest(g, team, m(2.2)); g.globalAlpha = 1
    g.strokeStyle = 'rgba(255,255,255,.92)'; g.lineWidth = m(0.1)
    g.strokeRect(m(-L) + g.lineWidth / 2, m(-W) + g.lineWidth / 2, m(L * 2) - g.lineWidth, m(W * 2) - g.lineWidth)
    g.beginPath(); g.moveTo(0, m(-W)); g.lineTo(0, m(W)); g.stroke()
    g.beginPath(); g.arc(0, 0, m(3), 0, 7); g.stroke()
    g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, m(0.14), 0, 7); g.fill()
    for (const d of [-1, 1]) {
      g.beginPath(); g.arc(m(L * d), 0, m(PITCH.area), d > 0 ? Math.PI / 2 : -Math.PI / 2, d > 0 ? Math.PI * 1.5 : Math.PI / 2); g.stroke()
      g.beginPath(); g.arc(m((L - PITCH.spot) * d), 0, m(0.14), 0, 7); g.fill()
    }
  }, { aniso: 8 })
}

function streetTexture() {
  return canvasTexture(256, 256, (g, w) => {
    const r = seeded(21)
    g.fillStyle = '#23252d'; g.fillRect(0, 0, w, w)
    for (let i = 0; i < 2600; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.14)'; g.fillRect(r() * w, r() * w, 2, 2) }
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2
    for (let i = 0; i <= 2; i++) { g.beginPath(); g.moveTo(0, i * 128); g.lineTo(w, i * 128); g.moveTo(i * 128, 0); g.lineTo(i * 128, w); g.stroke() }
  }, { repeat: [14, 14] })
}

function boardTexture(home, away) {
  const words = ['LAMPLIGHT LEAGUE', fullName(home).toUpperCase(), 'FIVES UNDER THE LAMPS', 'THE COPPER KETTLE', fullName(away).toUpperCase(), 'NEXT GOAL WINS', home.ground.toUpperCase()]
  return canvasTexture(2048, 64, (g, w, h) => {
    const each = w / words.length
    words.forEach((text, i) => {
      const t = i === 1 ? home : i === 4 ? away : null
      g.fillStyle = t ? t.main : i % 2 ? '#101425' : '#f2ecd6'; g.fillRect(i * each, 0, each, h)
      g.fillStyle = t ? t.trim : i % 2 ? '#ffc94d' : '#151a2e'
      g.font = '900 30px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
      g.fillText(text, i * each + each / 2, h / 2 + 2, each - 26)
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(i * each, 0, 3, h)
    })
  }, { aniso: 8 })
}

const fenceTexture = () => canvasTexture(64, 64, (g, w) => {
  g.clearRect(0, 0, w, w); g.strokeStyle = 'rgba(200,215,235,.5)'; g.lineWidth = 2.2
  g.beginPath(); g.moveTo(0, 0); g.lineTo(w, w); g.moveTo(w, 0); g.lineTo(0, w); g.stroke()
}, { repeat: [1, 1] })
const netTexture = () => canvasTexture(64, 64, (g, w) => {
  g.clearRect(0, 0, w, w); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 3
  g.strokeRect(0, 0, w, w)
}, { repeat: [1, 1] })
const windowTexture = () => canvasTexture(128, 128, (g, w) => {
  const r = seeded(77)
  g.fillStyle = '#0b0d16'; g.fillRect(0, 0, w, w)
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const lit = r()
    g.fillStyle = lit < 0.3 ? `hsl(${36 + r() * 14} 90% ${55 + r() * 20}%)` : lit < 0.38 ? '#9fd0ff' : '#12162a'
    g.fillRect(x * 16 + 4, y * 16 + 4, 8, 9)
  }
})
const glowTexture = (inner, outer) => canvasTexture(64, 64, g => {
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  gr.addColorStop(0, inner); gr.addColorStop(1, outer)
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64)
})

/** Join simple geometries into one. Each may carry uv; colours are added from tint. */
function merge(parts) {
  const pos = [], nor = [], uv = [], col = []
  const c = new THREE.Color()
  for (const [geo, tint] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array)
    if (g.attributes.uv) uv.push(...g.attributes.uv.array); else for (let i = 0; i < g.attributes.position.count; i++) uv.push(0, 0)
    c.set(tint || '#ffffff')
    for (let i = 0; i < g.attributes.position.count; i++) col.push(c.r, c.g, c.b)
    if (g !== geo) g.dispose()
    geo.dispose()
  }
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  return out
}
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)

export function buildGround(host, visitor, quality) {
  const detail = quality.level, root = new THREE.Group(), trash = []
  const keep = o => { trash.push(o); return o }
  const add = (geo, mat) => { const m = new THREE.Mesh(keep(geo), keep(mat)); root.add(m); return m }
  const r = seeded(TEAMS.indexOf(host) * 97 + 13)

  // Street and turf.
  const street = keep(streetTexture())
  add(new THREE.PlaneGeometry(140, 140).rotateX(-Math.PI / 2).translate(0, -0.02, 0), new THREE.MeshStandardMaterial({ map: street, roughness: 0.55, metalness: 0.1 }))
  const turf = keep(turfTexture(host, detail))
  add(new THREE.PlaneGeometry(L * 2, W * 2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: turf, roughness: 0.92 }))

  // Boards with painted panels: far side and both ends, a low kerb on the camera side.
  const boards = keep(boardTexture(host, visitor))
  const boardMat = keep(new THREE.MeshStandardMaterial({ map: boards, emissiveMap: boards, emissive: '#ffffff', emissiveIntensity: 0.28, roughness: 0.6 }))
  const strip = (len, u0, u1) => { const g = new THREE.PlaneGeometry(len, 1); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) ? u1 : u0); return g }
  const parts = [[strip(L * 2, 0, 1).translate(0, 0.5, -W)]]
  for (const d of [-1, 1]) for (const s of [-1, 1]) {
    const len = W - goalW
    parts.push([strip(len, s > 0 ? 0.55 : 0.2, s > 0 ? 0.85 : 0.5).rotateY(-d * Math.PI / 2).translate(d * L, 0.5, s * (goalW + len / 2))])
  }
  root.add(new THREE.Mesh(keep(merge(parts)), boardMat))
  const dark = keep(new THREE.MeshStandardMaterial({ color: '#1b1f2c', roughness: 0.7, metalness: 0.3 }))
  const frame = [[box(L * 2 + 0.3, 0.08, 0.12, 0, 1.04, -W - 0.02)], [box(L * 2 + 0.3, 0.3, 0.14, 0, 0.15, W + 0.07)]]
  for (const d of [-1, 1]) {
    for (const s of [-1, 1]) frame.push([box(0.12, 0.08, W - goalW, d * (L + 0.02), 1.04, s * (goalW + (W - goalW) / 2))])
    for (const z of [-W, W]) frame.push([box(0.16, z < 0 ? 5 : 1.1, 0.16, d * L, z < 0 ? 2.5 : 0.55, z)])
  }
  for (let x = -L + L / 2; x < L; x += L / 2) frame.push([box(0.1, 5, 0.1, x, 2.5, -W - 0.02)])
  root.add(new THREE.Mesh(keep(merge(frame)), dark))

  // Chain-link above the boards.
  const fence = keep(fenceTexture())
  const fenceMat = keep(new THREE.MeshBasicMaterial({ map: fence, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0.55 }))
  const link = (len, h) => { const g = new THREE.PlaneGeometry(len, h); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) { uv.setX(i, uv.getX(i) * len * 2.5); uv.setY(i, uv.getY(i) * h * 2.5) } return g }
  const links = [[link(L * 2, 4).translate(0, 3, -W)]]
  for (const d of [-1, 1]) {
    for (const s of [-1, 1]) links.push([link(W - goalW, 4).rotateY(Math.PI / 2).translate(d * L, 3, s * (goalW + (W - goalW) / 2))])
    links.push([link(goalW * 2, 5 - goalH).rotateY(Math.PI / 2).translate(d * L, goalH + (5 - goalH) / 2, 0)])
  }
  const fenceMesh = new THREE.Mesh(keep(merge(links)), fenceMat); fenceMesh.renderOrder = 2
  root.add(fenceMesh)

  // Goals: white frames, nets that kick back when the ball hits them.
  const white = keep(new THREE.MeshStandardMaterial({ color: '#f4f5f7', roughness: 0.35, emissive: '#30343c' }))
  const net = keep(netTexture())
  const netMat = keep(new THREE.MeshBasicMaterial({ map: net, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0.5 }))
  const nets = []
  const DEPTH = 1.4
  const post = keep(new THREE.CylinderGeometry(0.06, 0.06, 1, 10))
  for (const d of [-1, 1]) {
    for (const s of [-1, 1]) { const m = new THREE.Mesh(post, white); m.scale.y = goalH; m.position.set(d * L, goalH / 2, s * goalW); root.add(m) }
    const bar = new THREE.Mesh(post, white); bar.scale.y = goalW * 2 + 0.12; bar.rotation.x = Math.PI / 2; bar.position.set(d * L, goalH, 0); root.add(bar)
    const mesh = g => { const uv = g.attributes.uv, p = g.parameters; for (let i = 0; i < uv.count; i++) { uv.setX(i, uv.getX(i) * p.width * 5); uv.setY(i, uv.getY(i) * p.height * 5) } return g }
    const g = keep(merge([
      [mesh(new THREE.PlaneGeometry(goalW * 2, goalH)).rotateY(Math.PI / 2).translate(DEPTH, goalH / 2, 0)],
      [mesh(new THREE.PlaneGeometry(DEPTH, goalW * 2)).rotateX(-Math.PI / 2).translate(DEPTH / 2, goalH, 0)],
      [mesh(new THREE.PlaneGeometry(DEPTH, goalH)).translate(DEPTH / 2, goalH / 2, -goalW)],
      [mesh(new THREE.PlaneGeometry(DEPTH, goalH)).translate(DEPTH / 2, goalH / 2, goalW)],
    ]))
    const m = new THREE.Mesh(g, netMat); m.position.x = d * L; m.scale.x = d; m.renderOrder = 3
    root.add(m); nets.push({ mesh: m, d, v: 0, s: 1 })
    // The inside of the goal is turf too.
    add(new THREE.PlaneGeometry(DEPTH, goalW * 2).rotateX(-Math.PI / 2).translate(d * (L + DEPTH / 2), 0.005, 0), new THREE.MeshStandardMaterial({ color: '#2a7d40', roughness: 0.95 }))
  }

  // Lamp posts, with a head that glows.
  const glow = keep(glowTexture('rgba(255,236,190,1)', 'rgba(255,200,120,0)'))
  const poles = [], heads = []
  for (const [x, z] of LAMPS) {
    poles.push([new THREE.CylinderGeometry(0.09, 0.14, LAMP_H, 8).translate(x, LAMP_H / 2, z)])
    const ix = -Math.sign(x) * 0.9 || 0, iz = -Math.sign(z) * 0.9
    poles.push([box(Math.abs(ix) + 0.12, 0.1, Math.abs(iz) + 0.12, x + ix / 2, LAMP_H, z + iz / 2)])
    heads.push([box(0.9, 0.16, 0.6, x + ix, LAMP_H - 0.1, z + iz)])
    const sprite = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: glow, color: '#ffe2b0', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.85 })))
    sprite.position.set(x + ix, LAMP_H - 0.25, z + iz); sprite.scale.setScalar(detail >= 2 ? 5.5 : 4)
    root.add(sprite)
    if (detail >= 3) {
      const cone = add(new THREE.ConeGeometry(4.2, LAMP_H, 16, 1, true).translate(x + ix * 2.4, LAMP_H / 2 - 0.2, z + iz * 2.4), new THREE.MeshBasicMaterial({ color: '#ffd9a0', transparent: true, opacity: 0.035, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }))
      cone.renderOrder = 4
    }
  }
  root.add(new THREE.Mesh(keep(merge(poles)), dark))
  add(merge(heads), new THREE.MeshBasicMaterial({ color: '#fff1cf', toneMapped: false }))

  // Strings of coloured bulbs from post to post.
  const bulbColors = ['#ffd27a', '#ff8a5c', '#8fe0ff', '#ffe9b8', host.main, host.trim]
  const runs = [[LAMPS[0], LAMPS[1]], [LAMPS[1], LAMPS[2]], [LAMPS[0], LAMPS[3]], [LAMPS[2], LAMPS[4]]]
  const perRun = detail >= 2 ? 22 : 12
  const bulbs = new THREE.InstancedMesh(keep(new THREE.SphereGeometry(0.11, 6, 5)), keep(new THREE.MeshBasicMaterial({ toneMapped: false })), runs.length * perRun)
  const mx = new THREE.Matrix4(), col = new THREE.Color()
  let n = 0
  const bulbAt = []
  for (const [a, b] of runs) for (let i = 1; i <= perRun; i++) {
    const t = i / (perRun + 1), x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, y = LAMP_H - 1.2 - Math.sin(t * Math.PI) * 1.8
    bulbs.setMatrixAt(n, mx.makeTranslation(x, y, z)); bulbs.setColorAt(n, col.set(bulbColors[n % bulbColors.length])); bulbAt.push(x, y, z); n++
  }
  root.add(bulbs); trash.push(bulbs)
  if (detail >= 1) {
    const pg = keep(new THREE.BufferGeometry()); pg.setAttribute('position', new THREE.Float32BufferAttribute(bulbAt, 3))
    root.add(new THREE.Points(pg, keep(new THREE.PointsMaterial({ map: glow, size: 1.3, color: '#ffcf8a', transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }))))
  }

  // Terraces behind the far side and both ends, full of people.
  const steps = [], seats = []
  const terrace = (x0, z0, ux, uz, len, rows) => {
    // (ux, uz) runs along the terrace; rows step back and up, away from the pitch.
    const bx = -uz, bz = ux, sign = (x0 * bx + z0 * bz) >= 0 ? 1 : -1
    for (let row = 0; row < rows; row++) {
      const back = 1.2 + row * 1.0, h = 0.5 + row * 0.55
      const cx = x0 + bx * sign * back, cz = z0 + bz * sign * back
      const g = box(len, h, 1.0, 0, h / 2, 0); g.rotateY(Math.atan2(-uz, ux)); g.translate(cx, 0, cz)
      steps.push([g, row % 2 ? '#3a3f4e' : '#444a5c'])
      for (let s = -len / 2 + 0.4; s < len / 2 - 0.3; s += 0.62) if (r() < 0.86) seats.push([cx + ux * s + (r() - 0.5) * 0.1, h, cz + uz * s + (r() - 0.5) * 0.2])
    }
  }
  const rows = detail >= 2 ? 4 : 3
  terrace(0, -W - 0.6, 1, 0, L * 2 - 3, rows)
  terrace(-L - 0.6, 0, 0, 1, W * 2 - 7, rows); terrace(L + 0.6, 0, 0, 1, W * 2 - 7, rows)
  root.add(new THREE.Mesh(keep(merge(steps)), keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }))))
  const fanCount = Math.min(seats.length, detail >= 3 ? 420 : detail >= 2 ? 300 : detail >= 1 ? 190 : 110)
  const pick = seats.sort(() => r() - 0.5).slice(0, fanCount)
  const uniforms = { uTime: { value: 0 }, uExcite: { value: 0 } }
  const hop = mat => {
    mat.onBeforeCompile = shader => {
      shader.uniforms.uTime = uniforms.uTime; shader.uniforms.uExcite = uniforms.uExcite
      shader.vertexShader = 'attribute float aPhase;\nuniform float uTime;\nuniform float uExcite;\n' + shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n transformed.y += abs(sin(uTime * (3.0 + aPhase * 2.5) + aPhase * 40.0)) * (0.03 + uExcite * 0.34 * (0.4 + aPhase));')
    }
    return mat
  }
  const phase = new Float32Array(fanCount).map(() => r())
  const bodyGeo = keep(merge([[new THREE.CylinderGeometry(0.17, 0.21, 0.72, 7).translate(0, 0.36, 0)], [box(0.5, 0.13, 0.13, 0, 0.6, 0)]]))
  const headGeo = keep(new THREE.SphereGeometry(0.125, 7, 5).translate(0, 0.86, 0))
  bodyGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phase, 1)); headGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phase, 1))
  const fans = new THREE.InstancedMesh(bodyGeo, keep(hop(new THREE.MeshStandardMaterial({ roughness: 0.85 }))), fanCount)
  const faces = new THREE.InstancedMesh(headGeo, keep(hop(new THREE.MeshStandardMaterial({ roughness: 0.8 }))), fanCount)
  const coats = [host.main, host.main, host.trim, host.alt, visitor.main, '#3b4460', '#59607a', '#2a2f44', '#7a5a48'], skins = ['#f1c7a3', '#d9a47c', '#b97e56', '#8f5b3a', '#6b4128']
  pick.forEach(([x, y, z], i) => {
    mx.makeRotationY(Math.abs(x) > L ? Math.PI / 2 : 0).setPosition(x, y, z)
    fans.setMatrixAt(i, mx); faces.setMatrixAt(i, mx)
    fans.setColorAt(i, col.set(coats[Math.floor(r() * coats.length)])); faces.setColorAt(i, col.set(skins[Math.floor(r() * skins.length)]))
  })
  fans.frustumCulled = faces.frustumCulled = false
  root.add(fans, faces); trash.push(fans, faces)

  // The town around it.
  const windows = keep(windowTexture())
  const towers = []
  const tower = (x, z, w, h, d) => {
    const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, p = g.attributes.position
    for (let i = 0; i < uv.count; i++) { const side = Math.abs(g.attributes.normal.getX(i)) > 0.5 ? d : w; uv.setX(i, uv.getX(i) * Math.round(side / 5) / 1.6); uv.setY(i, (p.getY(i) + h / 2) / 8) }
    towers.push([g.translate(x, h / 2, z), `hsl(${220 + r() * 40} 20% ${52 + r() * 30}%)`])
  }
  const count = detail >= 2 ? 34 : 20
  for (let i = 0; i < count; i++) {
    const a = i / count * Math.PI * 2 + r() * 0.1, rad = 44 + r() * 16
    const z = Math.sin(a) * rad * 0.8
    if (z > 22) continue // nothing between the camera and the pitch
    tower(Math.cos(a) * rad * 1.15, z, 7 + r() * 8, 10 + r() * 26, 7 + r() * 8)
  }
  root.add(new THREE.Mesh(keep(merge(towers)), keep(new THREE.MeshStandardMaterial({ map: windows, emissiveMap: windows, emissive: '#ffffff', emissiveIntensity: 0.9, vertexColors: true, roughness: 0.8 }))))

  // Sky: a dome that glows at the horizon, stars and a moon.
  const dome = new THREE.SphereGeometry(110, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2 + 0.15)
  const dc = [], top = new THREE.Color('#04050c'), low = new THREE.Color(host.sky).multiplyScalar(1.5), dp = dome.attributes.position
  for (let i = 0; i < dp.count; i++) { const t = Math.pow(1 - Math.max(0, dp.getY(i)) / 110, 3); col.copy(top).lerp(low, t); dc.push(col.r, col.g, col.b) }
  dome.setAttribute('color', new THREE.Float32BufferAttribute(dc, 3))
  add(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }))
  const stars = []
  for (let i = 0; i < (detail >= 2 ? 260 : 120); i++) { const a = r() * 6.283, e = 0.15 + r() * 1.3; stars.push(Math.cos(a) * Math.cos(e) * 100, Math.sin(e) * 100, Math.sin(a) * Math.cos(e) * 100) }
  const sg = keep(new THREE.BufferGeometry()); sg.setAttribute('position', new THREE.Float32BufferAttribute(stars, 3))
  root.add(new THREE.Points(sg, keep(new THREE.PointsMaterial({ color: '#dfe8ff', size: 0.55, sizeAttenuation: true, fog: false, transparent: true, opacity: 0.85 }))))
  const moonMap = keep(glowTexture('rgba(255,250,235,1)', 'rgba(200,215,255,0)'))
  const moon = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: moonMap, fog: false, transparent: true, depthWrite: false })))
  moon.position.set(-38, 48, -84); moon.scale.setScalar(13); root.add(moon)

  // The scoreboard over the far terrace.
  const sc = document.createElement('canvas'); sc.width = 512; sc.height = 128
  const sg2 = sc.getContext('2d'), scoreMap = keep(new THREE.CanvasTexture(sc)); scoreMap.colorSpace = THREE.SRGBColorSpace
  const screen = add(new THREE.PlaneGeometry(9, 2.25).translate(0, 7.6, -W - 5.4), new THREE.MeshBasicMaterial({ map: scoreMap, toneMapped: false }))
  screen.rotation.x = 0.12
  add(merge([[box(9.4, 2.6, 0.3, 0, 7.6, -W - 5.65)], [box(0.25, 7, 0.25, -3.6, 3.5, -W - 5.7)], [box(0.25, 7, 0.25, 3.6, 3.5, -W - 5.7)]]), dark)
  let painted = ''
  function paint(teams, score, clock, note) {
    const key = `${score[0]}-${score[1]}-${clock}-${note}`
    if (key === painted) return
    painted = key
    sg2.fillStyle = '#080a14'; sg2.fillRect(0, 0, 512, 128)
    sg2.textBaseline = 'middle'; sg2.textAlign = 'center'
    teams.forEach((t, i) => {
      const x = i ? 392 : 120
      sg2.fillStyle = t.main; sg2.fillRect(i ? 276 : 8, 8, 228, 76)
      sg2.fillStyle = t.trim; sg2.font = '900 34px system-ui, sans-serif'; sg2.fillText(t.abbr, x - 40 * (i ? -1 : 1), 48)
      sg2.font = '900 60px system-ui, sans-serif'; sg2.fillText(String(score[i]), x + 62 * (i ? -1 : 1), 50)
    })
    sg2.fillStyle = '#ffc94d'; sg2.font = '800 26px system-ui, sans-serif'; sg2.fillText(note ? `${clock}  ${note}` : clock, 256, 107)
    scoreMap.needsUpdate = true
  }

  return {
    root, paint,
    update(time, excite, dt) {
      uniforms.uTime.value = time; uniforms.uExcite.value = excite
      for (const nt of nets) {
        // A spring: the net bulges back and settles.
        nt.v += (1 - nt.s) * 90 * dt - nt.v * 7 * dt; nt.s += nt.v * dt
        nt.mesh.scale.x = nt.d * nt.s
      }
    },
    netKick(side, strength) { const nt = nets[side > 0 ? 1 : 0]; nt.v += strength },
    dispose() { for (const o of trash) o.dispose() },
  }
}
