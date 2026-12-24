// The building: floor, hoops, stands, crowd and boards. Everything is painted or modelled in code.
import * as THREE from 'three'
import { COURT } from './sim.js'
import { SPONSORS, seeded } from './data.js'

const PAD = 2.6 // floor beyond the lines

const canvasTexture = (w, h, draw) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** A team's badge, drawn at (0, 0) with radius r. */
export function emblem(g, team, r) {
  g.save()
  g.fillStyle = team.alt; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill()
  g.lineWidth = r * 0.12; g.strokeStyle = team.main; g.beginPath(); g.arc(0, 0, r * 0.9, 0, 7); g.stroke()
  g.fillStyle = team.main; g.strokeStyle = team.main; g.lineWidth = r * 0.13; g.lineCap = 'round'; g.lineJoin = 'round'
  const u = r * 0.55
  const poly = pts => { g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * u, y * u)); g.closePath(); g.fill() }
  const e = team.emblem
  if (e === 'beam') { poly([[-0.22, 0.9], [-0.12, -0.3], [0.12, -0.3], [0.22, 0.9]]); poly([[0, -0.6], [-1, -0.95], [-1, -0.15]]); poly([[0, -0.6], [1, -0.95], [1, -0.15]]) }
  else if (e === 'anvil') { poly([[-1, -0.5], [0.8, -0.5], [0.8, -0.1], [0.25, 0.05], [0.25, 0.4], [0.6, 0.75], [-0.6, 0.75], [-0.25, 0.4], [-0.25, 0.05], [-0.7, -0.15]]) }
  else if (e === 'wave') { for (const y of [-0.4, 0.15, 0.7]) { g.beginPath(); g.moveTo(-u, y * u); g.bezierCurveTo(-u * 0.4, (y - 0.55) * u, u * 0.1, (y + 0.45) * u, u, (y - 0.15) * u); g.stroke() } }
  else if (e === 'moon') { g.beginPath(); g.arc(0, 0, u, 0.5, 5.2); g.arc(u * 0.45, -u * 0.25, u * 0.72, 4.7, 1.0, true); g.fill(); g.beginPath(); g.arc(u * 0.55, -u * 0.35, u * 0.14, 0, 7); g.fill() }
  else if (e === 'sun') { g.beginPath(); g.arc(0, 0, u * 0.45, 0, 7); g.fill(); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; g.beginPath(); g.moveTo(Math.cos(a) * u * 0.68, Math.sin(a) * u * 0.68); g.lineTo(Math.cos(a) * u, Math.sin(a) * u); g.stroke() } }
  else if (e === 'peak') { poly([[-1.05, 0.7], [-0.25, -0.75], [0.15, -0.05], [0.45, -0.45], [1.05, 0.7]]) }
  else if (e === 'wing') { poly([[0, -0.2], [1.1, -0.75], [0.45, 0.3], [0.12, 0.25], [0, 0.9], [-0.12, 0.25], [-0.45, 0.3], [-1.1, -0.75]]) }
  else for (const x of [-0.55, 0, 0.55]) { g.beginPath(); g.moveTo((x + 0.3) * u, -0.8 * u); g.quadraticCurveTo(x * u, 0, (x - 0.3) * u, 0.8 * u); g.stroke() }
  g.restore()
}

function floorTexture(team, detail) {
  const W = detail >= 2 ? 2048 : 1024, H = Math.round(W * (COURT.hz + PAD) / (COURT.hx + PAD))
  return canvasTexture(W, H, g => {
    const k = W / ((COURT.hx + PAD) * 2)
    const r = seeded(11)
    g.fillStyle = '#b9854e'; g.fillRect(0, 0, W, H)
    // Planks.
    const ph = 0.18 * k
    for (let y = 0; y < H; y += ph) for (let x = -r() * 3 * k; x < W;) {
      const len = (1.2 + r() * 2.4) * k
      const l = 50 + r() * 13
      g.fillStyle = `hsl(${29 + r() * 6} ${46 + r() * 10}% ${l}%)`
      g.fillRect(x, y, len - 1, ph - 0.8)
      if (detail >= 2) { g.fillStyle = 'rgba(90,50,20,.12)'; for (let i = 0; i < 4; i++) g.fillRect(x + r() * len * 0.6, y + r() * ph, len * (0.2 + r() * 0.3), 1) }
      x += len
    }
    g.translate(W / 2, H / 2)
    const m = v => v * k
    // Apron and keys in team colours.
    g.fillStyle = team.alt
    g.beginPath(); g.rect(-W / 2, -H / 2, W, H); g.rect(m(-COURT.hx), m(-COURT.hz), m(COURT.hx * 2), m(COURT.hz * 2)); g.fill('evenodd')
    for (const d of [-1, 1]) {
      g.fillStyle = team.main
      g.globalAlpha = 0.86; g.fillRect(Math.min(d * m(COURT.hx), d * m(COURT.hx - 5.8)), m(-COURT.key), m(5.8), m(COURT.key * 2)); g.globalAlpha = 1
    }
    g.strokeStyle = '#fdf6e8'; g.lineWidth = Math.max(2, m(0.07))
    g.strokeRect(m(-COURT.hx), m(-COURT.hz), m(COURT.hx * 2), m(COURT.hz * 2))
    g.beginPath(); g.moveTo(0, m(-COURT.hz)); g.lineTo(0, m(COURT.hz)); g.stroke()
    g.beginPath(); g.arc(0, 0, m(1.8), 0, 7); g.stroke()
    for (const d of [-1, 1]) {
      const rim = d * m(COURT.rimX)
      g.strokeRect(Math.min(d * m(COURT.hx), d * m(COURT.hx - 5.8)), m(-COURT.key), m(5.8), m(COURT.key * 2))
      g.beginPath(); g.arc(d * m(COURT.hx - 5.8), 0, m(1.8), 0, 7); g.stroke()
      const a = Math.asin(COURT.corner / COURT.three)
      g.beginPath()
      g.moveTo(d * m(COURT.hx), m(-COURT.corner))
      g.lineTo(rim - d * m(Math.cos(a) * COURT.three), m(-COURT.corner))
      if (d > 0) g.arc(rim, 0, m(COURT.three), Math.PI + a, Math.PI - a, true)
      else g.arc(rim, 0, m(COURT.three), -a, a)
      g.lineTo(d * m(COURT.hx), m(COURT.corner))
      g.stroke()
      g.beginPath(); g.arc(rim, 0, m(1.25), d > 0 ? Math.PI / 2 : -Math.PI / 2, d > 0 ? Math.PI * 1.5 : Math.PI / 2); g.stroke()
    }
    emblem(g, team, m(1.62))
    g.fillStyle = '#fdf6e8'; g.textAlign = 'center'; g.textBaseline = 'middle'
    g.font = `900 ${m(1.05)}px system-ui, sans-serif`
    g.fillText(team.city.toUpperCase(), m(-7), m(COURT.hz + 1.3), m(10))
    g.fillText(team.name.toUpperCase(), m(7), m(COURT.hz + 1.3), m(10))
    g.fillText('NORTHLINE LEAGUE', 0, m(-COURT.hz - 1.3), m(12))
  })
}

function hoop(d, mats, detail) {
  const g = new THREE.Group()
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m }
  const bx = COURT.rimX + 0.4
  add(new THREE.BoxGeometry(1.1, 0.75, 1.2), mats.pad, d * (COURT.hx + 1.55), 0.38, 0)
  const post = add(new THREE.CylinderGeometry(0.13, 0.16, 3.4, 10), mats.steel, d * (COURT.hx + 1.25), 1.9, 0)
  post.rotation.z = d * 0.14
  add(new THREE.BoxGeometry(COURT.hx + 1.05 - bx, 0.18, 0.2), mats.steel, d * (bx + (COURT.hx + 1.05 - bx) / 2), 3.4, 0)
  add(new THREE.BoxGeometry(0.05, 1.07, 1.83), mats.glass, d * bx, 3.45, 0)
  for (const [w, h, y, z] of [[1.83, 0.05, 3.98, 0], [1.83, 0.09, 2.92, 0], [0.05, 1.07, 3.45, 0.9], [0.05, 1.07, 3.45, -0.9], [0.62, 0.035, 3.52, 0], [0.62, 0.035, 3.08, 0], [0.035, 0.45, 3.3, 0.3], [0.035, 0.45, 3.3, -0.3]])
    add(new THREE.BoxGeometry(0.06, h, w), mats.line, d * (bx - 0.01), y, z)
  const rim = add(new THREE.TorusGeometry(COURT.rimR, 0.022, 6, detail >= 2 ? 24 : 14), mats.rim, d * COURT.rimX, COURT.rimY, 0)
  rim.rotation.x = Math.PI / 2
  add(new THREE.BoxGeometry(0.2, 0.08, 0.14), mats.rim, d * (COURT.rimX + 0.3), COURT.rimY - 0.02, 0)
  // The net: a lattice of lines that can be stretched when the ball drops through.
  const n = 12, rows = 4, pts = []
  const at = (i, r) => { const a = (i + r * 0.5) / n * Math.PI * 2, rad = COURT.rimR * (1 - r / rows * 0.38); return [Math.cos(a) * rad, -r / rows * 0.44, Math.sin(a) * rad] }
  for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) pts.push(...at(i, r), ...at(i, r + 1), ...at(i, r), ...at(i - 1, r + 1))
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
  const net = new THREE.LineSegments(geo, mats.net)
  net.position.set(d * COURT.rimX, COURT.rimY, 0)
  g.add(net)
  return { group: g, net }
}

function crowd(count, team, rows) {
  const torso = new THREE.CylinderGeometry(0.17, 0.25, 0.62, 6).translate(0, 0.31, 0)
  const head = new THREE.SphereGeometry(0.15, 6, 4).translate(0, 0.78, 0)
  // Merge the two by hand: non-indexed positions and normals.
  const parts = [torso.toNonIndexed(), head.toNonIndexed()]
  const geo = new THREE.BufferGeometry()
  for (const name of ['position', 'normal']) {
    const data = []
    for (const p of parts) data.push(...p.attributes[name].array)
    geo.setAttribute(name, new THREE.Float32BufferAttribute(data, 3))
  }
  // Heads lean towards a warm skin tone whatever the shirt colour is.
  const tint = []
  parts.forEach((p, k) => { for (let v = 0; v < p.attributes.position.count; v++) tint.push(...(k ? [1.7, 1.25, 0.95] : [1, 1, 1])) })
  geo.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3))
  for (const p of [torso, head, ...parts]) p.dispose()
  const uniforms = { time: { value: 0 }, excite: { value: 0 } }
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true })
  mat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = 'uniform float time; uniform float excite;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>
      float ph = instanceMatrix[3][0] * 2.7 + instanceMatrix[3][2] * 5.3;
      transformed.y += max(0.0, sin(time * 7.0 + ph)) * excite * 0.28 + sin(time * 1.3 + ph) * 0.012;`)
  }
  const mesh = new THREE.InstancedMesh(geo, mat, count)
  const r = seeded(97), m = new THREE.Matrix4(), c = new THREE.Color()
  const shirts = [team.main, team.main, team.main, team.trim, '#46506a', '#6a4b46', '#3f5a4c', '#2b2f42', '#8a8f9c']
  let i = 0
  // Rows rise away from the court: along the far side, then behind each basket.
  const stands = [
    { n: Math.round(count * 0.64), place: (u, row) => [(u - 0.5) * 36, 0.55 + row * 0.55, -(COURT.hz + 3.6 + row * 0.85)] },
    { n: Math.round(count * 0.18), place: (u, row) => [-(COURT.hx + 4.2 + row * 0.85), 0.55 + row * 0.55, (u - 0.6) * 17] },
    { n: Math.round(count * 0.18), place: (u, row) => [COURT.hx + 4.2 + row * 0.85, 0.55 + row * 0.55, (u - 0.6) * 17] },
  ]
  for (const s of stands) {
    const per = Math.ceil(s.n / rows)
    for (let k = 0; k < s.n && i < count; k++, i++) {
      const row = Math.floor(k / per), u = (k % per + 0.5 + (r() - 0.5) * 0.5) / per
      const [x, y, z] = s.place(u, row)
      const h = 0.85 + r() * 0.3
      m.makeScale(1, h, 1).setPosition(x + (r() - 0.5) * 0.15, y, z + (r() - 0.5) * 0.15)
      mesh.setMatrixAt(i, m)
      c.set(shirts[Math.floor(r() * shirts.length)]).multiplyScalar(Math.max(0.06, 0.16 + r() * 0.3 - row * 0.014))
      mesh.setColorAt(i, c)
    }
  }
  mesh.count = i
  mesh.frustumCulled = false
  return { mesh, uniforms }
}

/** A canvas that can be repainted: the big scoreboard and the ribbon under the crowd. */
function screen(w, h, width, height) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }))
  return { mesh, tex, g: c.getContext('2d'), w, h }
}

export function buildArena(home, away, quality, sides = [home, away]) {
  const detail = quality.level
  const root = new THREE.Group()
  const textures = []
  const keep = t => { textures.push(t); return t }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry((COURT.hx + PAD) * 2, (COURT.hz + PAD) * 2),
    new THREE.MeshStandardMaterial({ map: keep(floorTexture(home, detail)), roughness: 0.42, metalness: 0, transparent: true }))
  floor.rotation.x = -Math.PI / 2
  floor.renderOrder = -1
  root.add(floor)
  const mats = {
    steel: new THREE.MeshStandardMaterial({ color: '#2a2f3d', roughness: 0.4, metalness: 0.6 }),
    pad: new THREE.MeshStandardMaterial({ color: home.main, roughness: 0.8 }),
    glass: new THREE.MeshStandardMaterial({ color: '#cfe8ff', transparent: true, opacity: 0.16, roughness: 0.1, depthWrite: false }),
    line: new THREE.MeshBasicMaterial({ color: '#f4f6ff' }),
    rim: new THREE.MeshStandardMaterial({ color: '#ff6a1f', roughness: 0.35, emissive: '#5a1d00' }),
    net: new THREE.LineBasicMaterial({ color: '#f7f7f7', transparent: true, opacity: 0.85 }),
  }
  const hoops = [hoop(-1, mats, detail), hoop(1, mats, detail)]
  for (const h of hoops) root.add(h.group)

  // Stands: dark steps the crowd sits on.
  const rows = detail >= 2 ? 9 : 6
  const step = new THREE.MeshLambertMaterial({ color: '#171a28' })
  const box = (w, h, d, x, y, z, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); root.add(m); return m }
  for (let i = 0; i < rows; i++) {
    box(38, 0.55 * (i + 1), 0.85, 0, 0.275 * (i + 1), -(COURT.hz + 3.6 + i * 0.85), step)
    for (const d of [-1, 1]) box(0.85, 0.55 * (i + 1), 18, d * (COURT.hx + 4.2 + i * 0.85), 0.275 * (i + 1), -1.8, step)
  }
  const people = crowd([260, 520, 900, 1200][detail], home, rows)
  root.add(people.mesh)

  // Advertising along the far side of the floor, and the scorer's table.
  const ads = keep(canvasTexture(2048, 64, (g, w, h) => {
    const n = 6, each = w / n
    for (let i = 0; i < n; i++) {
      g.fillStyle = [home.main, '#10142a', home.alt][i % 3]; g.fillRect(i * each, 0, each, h)
      g.fillStyle = i % 3 === 2 ? home.main : '#fff'; g.font = '900 32px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
      g.fillText(SPONSORS[(i + home.city.length) % SPONSORS.length], i * each + each / 2, h / 2 + 2, each - 20)
    }
  }))
  const adMat = new THREE.MeshBasicMaterial({ map: ads, toneMapped: false })
  const board = new THREE.Mesh(new THREE.PlaneGeometry(27, 0.85), adMat)
  board.position.set(0, 0.45, -(COURT.hz + PAD - 0.1))
  root.add(board)

  // Back wall, light rigs and the hanging scoreboard.
  const wall = new THREE.MeshBasicMaterial({ color: '#0b0d18' })
  const back = new THREE.Mesh(new THREE.PlaneGeometry(90, 30), wall)
  back.position.set(0, 10, -(COURT.hz + 4 + rows * 0.85 + 0.4))
  root.add(back)
  const ribbon = screen(2048, 48, 36, 0.8)
  ribbon.mesh.position.set(0, rows * 0.55 + 1.5, back.position.z + 0.1)
  root.add(ribbon.mesh)
  const jumbo = screen(512, 256, 7.2, 3.6)
  jumbo.mesh.position.set(0, rows * 0.55 + 3.9, back.position.z + 0.2)
  root.add(jumbo.mesh)
  const lamp = new THREE.MeshBasicMaterial({ color: '#fff6dd', toneMapped: false })
  for (let x = -15; x <= 15; x += 5) box(1.6, 0.14, 0.2, x, rows * 0.55 + 6.6, back.position.z + 0.5, lamp)

  return {
    root, floor, hoops, people, ribbon, jumbo,
    paint(score, quarter, clock) {
      const { g, w, h, tex } = jumbo
      g.fillStyle = '#070912'; g.fillRect(0, 0, w, h)
      g.textAlign = 'center'; g.textBaseline = 'middle'
      ;sides.forEach((t, i) => {
        const x = i ? 390 : 122
        g.save(); g.translate(x, 66); emblem(g, t, 46); g.restore()
        g.fillStyle = '#fff'; g.font = '900 84px system-ui, sans-serif'; g.fillText(String(score[i]), x, 170)
        g.fillStyle = t.main; g.fillRect(x - 70, 224, 140, 12)
      })
      g.fillStyle = '#ffd25a'; g.font = '900 34px system-ui, sans-serif'; g.fillText(quarter, 256, 90); g.font = '900 44px ui-monospace, monospace'; g.fillText(clock, 256, 140)
      tex.needsUpdate = true
    },
    shout(text) {
      const { g, w, h, tex } = ribbon
      g.fillStyle = home.alt; g.fillRect(0, 0, w, h)
      g.fillStyle = home.main; g.font = '900 34px system-ui, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'center'
      for (let i = 0; i < 4; i++) g.fillText(text, w / 8 + i * w / 4, h / 2 + 2, w / 4 - 30)
      tex.needsUpdate = true
    },
    dispose() {
      root.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); if (o.isInstancedMesh) o.dispose() })
      for (const t of [...textures, ribbon.tex, jumbo.tex]) t.dispose()
    },
  }
}
