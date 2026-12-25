// The arena you see: the hall's skin drawn from the same maths the physics uses, the goals, the stands and the sky.
import * as THREE from 'three'
import { ARENA, footCurve } from './arena.js'

const { hx, hy, hz, r, goalW, goalH, goalD } = ARENA
const inner = [hx - r, hy - r, hz - r]

/** Grid lines across one side of the hall: even steps on the flat, even angles round each curved edge. */
function stops(axis, extra = []) {
  const b = inner[axis], flat = Math.max(2, Math.round(b / 6)), out = []
  const arc = 5
  for (let i = arc; i >= 1; i--) out.push(-b - r * Math.tan(i / arc * Math.PI / 4))
  const mid = new Set(extra.filter(v => Math.abs(v) < b))
  for (let i = 0; i <= flat * 2; i++) mid.add(-b + i * b / flat)
  out.push(...[...mid].sort((p, q) => p - q))
  for (let i = 1; i <= arc; i++) out.push(b + r * Math.tan(i / arc * Math.PI / 4))
  return out
}

/** The hall as two meshes' worth of triangles: the floor with its curved foot, and the glass above it. */
function hall() {
  const turf = { pos: [], nor: [], uv: [] }, glass = { pos: [], nor: [], uv: [] }
  const P = new THREE.Vector3()
  const point = (a, sign, u, v, b, c) => {
    const p = [0, 0, 0]; p[a] = sign * (inner[a] + r); p[b] = u; p[c] = v
    const q = p.map((x, i) => Math.max(-inner[i], Math.min(inner[i], x)))
    P.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]).normalize()
    return { x: q[0] + P.x * r, y: q[1] + P.y * r + hy, z: q[2] + P.z * r, nx: -P.x, ny: -P.y, nz: -P.z, s: u, t: v }
  }
  for (let a = 0; a < 3; a++) for (const sign of [-1, 1]) {
    const b = (a + 1) % 3, c = (a + 2) % 3
    const us = stops(b, b === 2 ? [-goalW, goalW] : []), vs = stops(c, c === 2 ? [-goalW, goalW] : [])
    for (let i = 0; i < us.length - 1; i++) for (let k = 0; k < vs.length - 1; k++) {
      const q = [point(a, sign, us[i], vs[k], b, c), point(a, sign, us[i + 1], vs[k], b, c), point(a, sign, us[i + 1], vs[k + 1], b, c), point(a, sign, us[i], vs[k + 1], b, c)]
      const mx = (q[0].x + q[2].x) / 2, my = (q[0].y + q[2].y) / 2, mz = (q[0].z + q[2].z) / 2, ny = (q[0].ny + q[2].ny) / 2
      // The goal mouths: no curved foot and no wall between the posts.
      if (Math.abs(mz) < goalW && Math.abs(mx) > hx - r && my < goalH && ny > -0.01) continue
      const into = ny > 0.42 ? turf : glass
      for (const j of [0, 1, 2, 0, 2, 3]) {
        const v = q[j]
        into.pos.push(v.x, v.y, v.z); into.nor.push(v.nx, v.ny, v.nz)
        if (into === turf) into.uv.push((v.x + hx) / (2 * hx), (v.z + hz) / (2 * hz))
        else into.uv.push((a === 1 ? v.x : a === 0 ? v.z : v.x) / 8, (a === 1 ? v.z : v.y) / 8)
      }
    }
  }
  // The flat run into each goal, and the cheeks where it cuts through the curve.
  const tri = (into, pts, n) => { for (const p of pts) { into.pos.push(p[0], p[1], p[2]); into.nor.push(n[0], n[1], n[2]); into.uv.push((p[0] + hx) / (2 * hx), (p[2] + hz) / (2 * hz)) } }
  for (const s of [-1, 1]) {
    const x0 = s * (hx - r), x1 = s * (hx + goalD)
    tri(turf, [[x0, 0, -goalW], [x1, 0, -goalW], [x1, 0, goalW], [x0, 0, -goalW], [x1, 0, goalW], [x0, 0, goalW]], [0, 1, 0])
    for (const side of [-1, 1]) for (let i = 0; i < 8; i++) {
      const d0 = r * Math.sin(i / 8 * Math.PI / 2), d1 = r * Math.sin((i + 1) / 8 * Math.PI / 2)
      const xa = x0 + s * d0, xb = x0 + s * d1, z = side * goalW
      tri(turf, [[xa, 0, z], [xb, 0, z], [xb, footCurve(d1), z], [xa, 0, z], [xb, footCurve(d1), z], [xa, footCurve(d0), z]], [0, 0, -side])
    }
  }
  const geo = d => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(d.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(d.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(d.uv, 2)); return g }
  return { turf: geo(turf), glass: geo(glass) }
}

/** The pitch, painted once per match: mown stripes, lines, a centre mark and each side's colour by its goal. */
function paintTurf(canvas, theme, colors) {
  const w = canvas.width, h = canvas.height, g = canvas.getContext('2d')
  const X = x => (x + hx) / (2 * hx) * w, Z = z => (z + hz) / (2 * hz) * h, S = v => v / (2 * hx) * w
  g.fillStyle = theme.turf[1]; g.fillRect(0, 0, w, h)
  for (let i = -6; i < 6; i++) { g.fillStyle = theme.turf[(i + 6) % 2]; g.fillRect(X(i * 8), 0, S(8) + 1, h) }
  // Wear and grain, so the floor isn't flat colour.
  let seed = 11
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},${0.02 + rnd() * 0.03})`; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 26, 1 + rnd() * 3) }
  for (const [s, c] of [[-1, colors[0]], [1, colors[1]]]) {
    const grad = g.createLinearGradient(X(s * hx), 0, X(s * 14), 0)
    grad.addColorStop(0, c); grad.addColorStop(1, 'rgba(0,0,0,0)')
    g.globalAlpha = 0.34; g.fillStyle = grad; g.fillRect(Math.min(X(s * hx), X(s * 14)), 0, Math.abs(X(s * hx) - X(s * 14)), h); g.globalAlpha = 1
    g.fillStyle = c; g.globalAlpha = 0.6; g.fillRect(Math.min(X(s * (hx - r)), X(s * (hx + 1))), Z(-goalW), S(r + 1), Z(goalW) - Z(-goalW)); g.globalAlpha = 1
  }
  g.strokeStyle = theme.line; g.lineWidth = S(0.32); g.lineCap = 'round'; g.globalAlpha = 0.85
  g.shadowColor = theme.line; g.shadowBlur = S(0.4)
  g.strokeRect(X(-hx + r), Z(-hz + r), S(2 * (hx - r)), Z(hz - r) - Z(-hz + r))
  g.beginPath(); g.moveTo(X(0), Z(-hz + r)); g.lineTo(X(0), Z(hz - r)); g.stroke()
  g.beginPath(); g.arc(X(0), Z(0), S(9), 0, 7); g.stroke()
  for (const s of [-1, 1]) { g.beginPath(); g.arc(X(s * (hx - r)), Z(0), S(15), s > 0 ? Math.PI / 2 : -Math.PI / 2, s > 0 ? Math.PI * 1.5 : Math.PI / 2); g.stroke() }
  g.shadowBlur = 0; g.globalAlpha = 1
  // Centre mark: a falling star.
  g.fillStyle = theme.line; g.globalAlpha = 0.5
  g.beginPath(); g.arc(X(0) + S(1.2), Z(0) + S(1.2), S(2.1), 0, 7); g.fill()
  g.beginPath(); g.moveTo(X(0) + S(2.6), Z(0) - S(0.2)); g.lineTo(X(0) - S(5.5), Z(0) - S(5.5)); g.lineTo(X(0) - S(0.2), Z(0) + S(2.6)); g.fill()
  g.globalAlpha = 1
}

function glassTexture(theme) {
  const c = document.createElement('canvas'); c.width = c.height = 128
  const g = c.getContext('2d')
  g.clearRect(0, 0, 128, 128)
  g.fillStyle = theme.glass; g.globalAlpha = 0.07; g.fillRect(0, 0, 128, 128)
  g.globalAlpha = 0.5; g.strokeStyle = theme.glass; g.lineWidth = 2
  g.strokeRect(0, 0, 128, 128)
  g.globalAlpha = 0.16; g.lineWidth = 1
  g.beginPath(); g.moveTo(0, 0); g.lineTo(128, 128); g.moveTo(128, 0); g.lineTo(0, 128); g.stroke()
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  return t
}

function netTexture(color) {
  const c = document.createElement('canvas'); c.width = c.height = 64
  const g = c.getContext('2d')
  g.strokeStyle = color; g.globalAlpha = 0.85; g.lineWidth = 3
  g.beginPath(); g.moveTo(32, 0); g.lineTo(64, 32); g.lineTo(32, 64); g.lineTo(0, 32); g.closePath(); g.stroke()
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace
  return t
}

const SKY_VERT = 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }'
const SKY_FRAG = `
uniform vec3 top, mid, low, sun, sunDir; uniform float time, stars, aurora; varying vec3 vDir;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  vec3 d = normalize(vDir); float h = d.y;
  vec3 c = mix(low, mid, smoothstep(-0.05, 0.28, h)); c = mix(c, top, smoothstep(0.2, 0.85, h));
  float s = max(dot(d, normalize(sunDir)), 0.0);
  c += sun * (pow(s, 220.0) * 2.0 + pow(s, 9.0) * 0.28);
  if (stars > 0.0) { vec2 g = floor(d.xz / (abs(d.y) + 0.35) * 90.0); float n = hash(g); c += stars * step(0.992, n) * (0.5 + 0.5 * sin(time * (1.0 + n * 3.0) + n * 40.0)) * smoothstep(0.02, 0.3, h); }
  if (aurora > 0.0) { float a = atan(d.z, d.x); float band = sin(a * 3.0 + time * 0.12 + sin(a * 7.0 + time * 0.2) * 0.6); float m = smoothstep(0.1, 0.9, band) * smoothstep(0.08, 0.32, h) * (1.0 - smoothstep(0.42, 0.8, h)); c += aurora * m * mix(vec3(0.1, 0.95, 0.6), vec3(0.5, 0.3, 1.0), smoothstep(0.2, 0.6, h)) * (0.7 + 0.3 * sin(a * 40.0 + time)); }
  gl_FragColor = vec4(c, 1.0);
}`

const CROWD_VERT = `
attribute float seed; uniform float time, excite; varying vec3 vCol;
void main(){
  vec4 wp = instanceMatrix * vec4(position, 1.0);
  wp.y += abs(sin(time * (2.5 + seed * 5.0) + seed * 60.0)) * (0.12 + excite * (0.5 + seed));
  vCol = instanceColor * (0.5 + 0.5 * clamp(position.y + 0.6, 0.0, 1.0));
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * wp;
}`
const CROWD_FRAG = 'uniform vec3 fogColor; uniform float fogAmount; varying vec3 vCol; void main(){ gl_FragColor = vec4(mix(vCol, fogColor, fogAmount), 1.0); }'

/** Builds the arena for one theme. `quality` thins out the crowd and the scenery on weaker devices. */
export function buildStadium(theme, colors, quality) {
  const group = new THREE.Group(), trash = []
  const keep = x => { trash.push(x); return x }
  const col = c => new THREE.Color(c)
  let seed = 23
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647

  // Sky
  const dark = theme.id !== 'canopy'
  const skyMat = keep(new THREE.ShaderMaterial({ vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, uniforms: {
    top: { value: col(theme.sky[0]) }, mid: { value: col(theme.sky[1]) }, low: { value: col(theme.sky[2]) }, sun: { value: col(theme.sun) }, sunDir: { value: new THREE.Vector3(...theme.sunDir) },
    time: { value: 0 }, stars: { value: dark ? 1 : 0 }, aurora: { value: theme.id === 'glacier' ? 0.55 : 0 } } }))
  const sky = new THREE.Mesh(keep(new THREE.SphereGeometry(500, 24, 12)), skyMat)
  sky.frustumCulled = false; sky.renderOrder = -10
  group.add(sky)

  // Hall
  const { turf, glass } = hall(); keep(turf); keep(glass)
  const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 640
  paintTurf(canvas, theme, colors)
  const turfTex = keep(new THREE.CanvasTexture(canvas)); turfTex.colorSpace = THREE.SRGBColorSpace; turfTex.anisotropy = 8
  const floor = new THREE.Mesh(turf, keep(new THREE.MeshStandardMaterial({ map: turfTex, roughness: 0.9, metalness: 0, envMapIntensity: 0.35, side: THREE.DoubleSide })))
  floor.receiveShadow = true
  group.add(floor)
  const glassTex = keep(glassTexture(theme))
  const walls = new THREE.Mesh(glass, keep(new THREE.MeshBasicMaterial({ map: glassTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })))
  walls.renderOrder = 5
  group.add(walls)

  // Goals: a lit frame and a net, in the colour of the side defending it.
  const goalLights = []
  for (const [s, c] of [[-1, colors[0]], [1, colors[1]]]) {
    const frame = keep(new THREE.MeshBasicMaterial({ color: col(c).multiplyScalar(1.6) }))
    const bar = (w, h, d, x, y, z) => { const m = new THREE.Mesh(keep(new THREE.BoxGeometry(w, h, d)), frame); m.position.set(x, y, z); group.add(m) }
    bar(0.5, goalH, 0.5, s * hx, goalH / 2, goalW); bar(0.5, goalH, 0.5, s * hx, goalH / 2, -goalW); bar(0.5, 0.5, goalW * 2 + 0.5, s * hx, goalH, 0)
    const net = keep(netTexture(c))
    const mat = side => { const t = keep(net.clone()); t.needsUpdate = true; t.repeat.set(side[0], side[1]); return keep(new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide })) }
    const plane = (w, h, rep, x, y, z, rx, ry) => { const m = new THREE.Mesh(keep(new THREE.PlaneGeometry(w, h)), mat(rep)); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); m.renderOrder = 4; group.add(m) }
    plane(goalW * 2, goalH, [12, 5], s * (hx + goalD), goalH / 2, 0, 0, Math.PI / 2)
    plane(goalD, goalH, [5, 5], s * (hx + goalD / 2), goalH / 2, goalW, 0, 0)
    plane(goalD, goalH, [5, 5], s * (hx + goalD / 2), goalH / 2, -goalW, 0, 0)
    plane(goalD, goalW * 2, [5, 12], s * (hx + goalD / 2), goalH, 0, Math.PI / 2, 0)
    goalLights.push({ mat: frame, base: col(c).multiplyScalar(1.6) })
  }

  // Stands: four banks of seats rising away from the glass, with a crowd on each.
  const standMat = keep(new THREE.MeshStandardMaterial({ color: theme.stand, roughness: 0.95 }))
  const banks = [
    { cx: 0, cz: -(hz + 4), len: 2 * hx + 30, face: 0 }, { cx: 0, cz: hz + 4, len: 2 * hx + 30, face: Math.PI },
    { cx: -(hx + goalD + 4), cz: 0, len: 2 * hz, face: Math.PI / 2 }, { cx: hx + goalD + 4, cz: 0, len: 2 * hz, face: -Math.PI / 2 },
  ]
  const rows = quality.level >= 2 ? 11 : 6, depth = 26, rise = 19
  const people = []
  for (const b of banks) {
    const shape = new THREE.Shape(); shape.moveTo(0, 0); shape.lineTo(depth, 0); shape.lineTo(depth, rise + 4); shape.lineTo(depth - 2, rise + 4); shape.lineTo(0, 1.5); shape.closePath()
    const g = keep(new THREE.ExtrudeGeometry(shape, { depth: b.len, bevelEnabled: false })); g.translate(0, 0, -b.len / 2); g.rotateY(Math.PI / 2)
    const m = new THREE.Mesh(g, standMat); m.position.set(b.cx, 0, b.cz); m.rotation.y = b.face; group.add(m)
    const step = quality.level >= 2 ? 1.7 : 2.6
    for (let row = 0; row < rows; row++) for (let u = -b.len / 2 + 1; u < b.len / 2 - 1; u += step) {
      if (rnd() < 0.12) continue
      const back = 1.5 + (row + 0.5) * (depth - 4) / rows, up = 1.5 + back * (rise + 2.5) / depth + 0.7
      const cs = Math.cos(b.face), sn = Math.sin(b.face)
      people.push([b.cx + u * cs - back * sn, up, b.cz - u * sn - back * cs, rnd()])
    }
  }
  const crowdGeo = keep(new THREE.BoxGeometry(0.95, 1.3, 0.6))
  crowdGeo.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(people.map(p => p[3])), 1))
  const crowdMat = keep(new THREE.ShaderMaterial({ vertexShader: CROWD_VERT, fragmentShader: CROWD_FRAG, uniforms: { time: { value: 0 }, excite: { value: 0 }, fogColor: { value: col(theme.fog) }, fogAmount: { value: dark ? 0.25 : 0.12 } } }))
  const crowd = new THREE.InstancedMesh(crowdGeo, crowdMat, people.length)
  const M = new THREE.Matrix4(), C = new THREE.Color()
  people.forEach((p, i) => { M.makeTranslation(p[0], p[1], p[2]); crowd.setMatrixAt(i, M); crowd.setColorAt(i, C.set(theme.crowd[Math.floor(rnd() * theme.crowd.length)]).multiplyScalar(0.55 + rnd() * 0.5)) })
  crowd.frustumCulled = false
  group.add(crowd)

  // Floodlight towers at the corners.
  const towerMat = keep(new THREE.MeshStandardMaterial({ color: '#20222a', roughness: 0.7 })), lampMat = keep(new THREE.MeshBasicMaterial({ color: col(theme.sun).multiplyScalar(2.2) }))
  const pole = keep(new THREE.BoxGeometry(1.6, 46, 1.6)), head = keep(new THREE.BoxGeometry(11, 6, 1.2))
  const glows = []
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (hx + 26), z = sz * (hz + 24)
    const p = new THREE.Mesh(pole, towerMat); p.position.set(x, 23, z); group.add(p)
    const h = new THREE.Mesh(head, lampMat); h.position.set(x, 47, z); h.lookAt(0, 8, 0); group.add(h)
    glows.push([x, 47, z])
  }

  // Scoreboards over the long stands.
  const boardCanvas = document.createElement('canvas'); boardCanvas.width = 512; boardCanvas.height = 128
  const boardTex = keep(new THREE.CanvasTexture(boardCanvas)); boardTex.colorSpace = THREE.SRGBColorSpace
  const boardMat = keep(new THREE.MeshBasicMaterial({ map: boardTex, fog: false })), boardGeo = keep(new THREE.PlaneGeometry(44, 11)), backGeo = keep(new THREE.BoxGeometry(46, 13, 1))
  for (const s of [-1, 1]) {
    const back = new THREE.Mesh(backGeo, towerMat); back.position.set(0, 33, s * (hz + 31.6)); group.add(back)
    const b = new THREE.Mesh(boardGeo, boardMat); b.position.set(0, 33, s * (hz + 31)); b.rotation.y = s > 0 ? Math.PI : 0; group.add(b)
  }

  // What lies beyond: a ring of far ground, and each theme's landmark.
  const far = []
  const ring = (radius, lo, hi, bottom, top, jag) => {
    const n = 72, pos = [], colr = [], cb = col(bottom), ct = col(top)
    let hPrev = lo + rnd() * (hi - lo)
    const hs = Array.from({ length: n }, () => (hPrev = Math.max(lo, Math.min(hi, hPrev + (rnd() - 0.5) * jag))))
    for (let i = 0; i < n; i++) {
      const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2, h0 = hs[i], h1 = hs[(i + 1) % n]
      const p = (a, h) => [Math.cos(a) * radius, h, Math.sin(a) * radius]
      for (const [a, h, c] of [[a0, -4, cb], [a1, -4, cb], [a1, h1, ct], [a0, -4, cb], [a1, h1, ct], [a0, h0, ct]]) { pos.push(...p(a, h)); colr.push(c.r, c.g, c.b) }
    }
    const g = keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3))
    const m = new THREE.Mesh(g, keep(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }))); m.renderOrder = -5
    group.add(m); far.push(m)
  }
  const ground = new THREE.Mesh(keep(new THREE.CircleGeometry(480, 32)), keep(new THREE.MeshBasicMaterial({ color: col(theme.fog).multiplyScalar(dark ? 0.5 : 0.8), fog: false })))
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.6; group.add(ground)
  const fogC = col(theme.fog)
  if (theme.prop === 'volcano') {
    ring(330, 30, 90, fogC.clone().multiplyScalar(0.7), '#1c0f24', 34)
    const cone = new THREE.Mesh(keep(new THREE.ConeGeometry(120, 150, 9, 1, true)), keep(new THREE.MeshBasicMaterial({ color: '#160b1c', fog: false })))
    cone.position.set(-60, 60, -300); group.add(cone)
    glows.push([-60, 140, -300, 150, '#ff5a1f'], [-60, 170, -300, 220, '#ff9a4a'])
  } else if (theme.prop === 'ice') {
    ring(340, 40, 120, '#0e2a44', '#cfeeff', 46); ring(240, 8, 30, '#0a1c30', '#3a7a9a', 16)
    const spire = keep(new THREE.ConeGeometry(5, 46, 5)), ice = keep(new THREE.MeshBasicMaterial({ color: '#9fe6ff', transparent: true, opacity: 0.75, fog: false }))
    for (let i = 0; i < (quality.level >= 2 ? 16 : 8); i++) { const a = rnd() * 6.28, d = 150 + rnd() * 60, m = new THREE.Mesh(spire, ice); m.position.set(Math.cos(a) * d, 16 + rnd() * 8, Math.sin(a) * d); m.scale.setScalar(0.6 + rnd() * 1.2); m.rotation.z = (rnd() - 0.5) * 0.3; group.add(m) }
  } else if (theme.prop === 'moon') {
    ring(350, 14, 40, '#0c0d1f', '#2a2c52', 10)
    const mesa = keep(new THREE.CylinderGeometry(1, 1.25, 1, 7)), rock = keep(new THREE.MeshBasicMaterial({ color: '#15142b', fog: false }))
    for (let i = 0; i < (quality.level >= 2 ? 12 : 6); i++) { const a = rnd() * 6.28, d = 170 + rnd() * 90, m = new THREE.Mesh(mesa, rock), h = 22 + rnd() * 34; m.position.set(Math.cos(a) * d, h / 2 - 1, Math.sin(a) * d); m.scale.set(16 + rnd() * 26, h, 16 + rnd() * 26); group.add(m) }
    glows.push([-140, 150, -330, 150, '#f4f6ff'], [-140, 150, -330, 110, '#ffffff'], [-140, 150, -330, 420, '#6f7cff'])
  } else {
    ring(360, 20, 60, '#6aa37a', '#9fc7c9', 18); ring(250, 10, 28, '#2f6a35', '#4f9a4a', 12)
    const trunk = keep(new THREE.CylinderGeometry(3, 5, 70, 7)), leaf = keep(new THREE.IcosahedronGeometry(26, 1))
    const tm = keep(new THREE.MeshBasicMaterial({ color: '#4a3524', fog: false })), lm = keep(new THREE.MeshLambertMaterial({ color: '#3f8f3a', flatShading: true, fog: false }))
    for (let i = 0; i < (quality.level >= 2 ? 14 : 7); i++) { const a = i / 14 * 6.28 + rnd() * 0.3, d = 130 + rnd() * 50, x = Math.cos(a) * d, z = Math.sin(a) * d, sc = 0.7 + rnd() * 0.7; const t = new THREE.Mesh(trunk, tm); t.position.set(x, 35 * sc, z); t.scale.setScalar(sc); group.add(t); const l = new THREE.Mesh(leaf, lm); l.position.set(x, 76 * sc, z); l.scale.set(sc, sc * 0.7, sc); group.add(l) }
  }

  // Light
  const hemi = new THREE.HemisphereLight(col(theme.ambient[0]), col(theme.ambient[1]), dark ? 0.9 : 0.75)
  const sun = new THREE.DirectionalLight(col(theme.sun), dark ? 1.7 : 1.9)
  sun.position.set(theme.sunDir[0] * 80, theme.sunDir[1] * 80, theme.sunDir[2] * 80)
  const cam = sun.shadow.camera; cam.left = -58; cam.right = 58; cam.top = 42; cam.bottom = -42; cam.near = 10; cam.far = 200
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05
  group.add(hemi, sun, sun.target)

  let board = ''
  return {
    group, sun, glows, fog: new THREE.Fog(fogC, 140, 620), background: col(theme.sky[1]),
    setShadows(on, size) { sun.castShadow = on; if (on && sun.shadow.mapSize.x !== size) { sun.shadow.mapSize.set(size, size); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null } } },
    /** The big screens. Redrawn only when the words change. */
    scoreboard(left, a, right, b, clock, note) {
      const key = [left, a, right, b, clock, note].join('|')
      if (key === board) return
      board = key
      const g = boardCanvas.getContext('2d')
      g.fillStyle = '#05060a'; g.fillRect(0, 0, 512, 128)
      g.font = '900 64px system-ui, sans-serif'; g.textBaseline = 'middle'
      g.textAlign = 'left'; g.fillStyle = colors[0]; g.fillText(String(a), 132, 58)
      g.textAlign = 'right'; g.fillStyle = colors[1]; g.fillText(String(b), 380, 58)
      g.font = '800 26px system-ui, sans-serif'
      g.textAlign = 'left'; g.fillStyle = '#fff'; g.fillText(left, 14, 58)
      g.textAlign = 'right'; g.fillText(right, 498, 58)
      g.textAlign = 'center'; g.font = '800 40px system-ui, sans-serif'; g.fillStyle = '#ffe9a8'; g.fillText(clock, 256, 52)
      g.font = '700 18px system-ui, sans-serif'; g.fillStyle = '#9fb4ff'; g.fillText(note, 256, 104)
      boardTex.needsUpdate = true
    },
    tick(time, excite, flash) {
      skyMat.uniforms.time.value = time; crowdMat.uniforms.time.value = time; crowdMat.uniforms.excite.value = excite
      goalLights.forEach((g, i) => g.mat.color.copy(g.base).multiplyScalar(1 + (flash && flash.side === i ? flash.amount * 2 : 0) + Math.sin(time * 3 + i) * 0.08))
    },
    dispose() { for (const x of trash) x.dispose(); if (sun.shadow.map) sun.shadow.map.dispose() },
  }
}
