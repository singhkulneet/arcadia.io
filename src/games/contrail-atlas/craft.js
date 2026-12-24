// Builds each aeroplane from its numbers: a lofted body with painted skin, wings with moving surfaces, engines,
// propellers, wheels that fold away, and lights. Nose is -z, right wing +x, up +y, origin near the centre of gravity.
import * as THREE from 'three'

const V = (x, y, z) => new THREE.Vector3(x, y, z)
const TOP = [[0, 0], [0.015, 0.02], [0.06, 0.04], [0.16, 0.057], [0.32, 0.062], [0.5, 0.054], [0.72, 0.034], [0.88, 0.016], [1, 0.002]]
const BOT = [[0.015, -0.016], [0.07, -0.03], [0.2, -0.038], [0.4, -0.036], [0.72, -0.02], [0.88, -0.009], [1, -0.002]]

/** A closed loop of [chord, thickness] between two chord fractions. */
function section(c0, c1) {
  const cut = (list, x) => { for (let i = 1; i < list.length; i++) if (list[i][0] >= x) { const a = list[i - 1], b = list[i], t = (x - a[0]) / (b[0] - a[0] || 1); return a[1] + (b[1] - a[1]) * t } return list[list.length - 1][1] }
  const top = [[c0, c0 <= 0 ? 0 : cut(TOP, c0)], ...TOP.filter(p => p[0] > c0 && p[0] < c1), [c1, cut(TOP, c1)]]
  const bot = [[c1, cut(BOT, c1)], ...BOT.filter(p => p[0] > c0 && p[0] < c1).reverse(), ...(c0 <= 0 ? [] : [[c0, cut(BOT, c0)]])]
  return [...top, ...bot]
}

/**
 * A wing-like panel. root: leading edge at the body. dir: unit vector along the span. span in metres, chords at each
 * end, sweep: how far back the tip's leading edge sits, thick: 1 is a normal wing. s0..s1 and c0..c1 cut a piece out
 * of it (for a flap). Returns geometry in the aeroplane's own space.
 */
function panel({ root, dir, span, chord, tip, sweep = 0, thick = 1, s0 = 0, s1 = 1, c0 = 0, c1 = 1, up = null }) {
  const aft = V(0, 0, 1), t = up || new THREE.Vector3().crossVectors(aft, dir).normalize()
  if (!up && t.y < -0.01) t.negate()
  const loop = section(c0, c1), n = loop.length, pos = [], idx = []
  const at = (s, p) => { const c = chord + (tip - chord) * s; return root.clone().addScaledVector(dir, span * s).addScaledVector(aft, sweep * s + p[0] * c).addScaledVector(t, p[1] * c * thick) }
  for (const s of [s0, s1]) for (const p of loop) { const v = at(s, p); pos.push(v.x, v.y, v.z) }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(i, j, n + j, i, n + j, n + i) }
  for (const base of [0, n]) for (let i = 1; i < n - 1; i++) idx.push(base, base + i, base + i + 1)
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx)
  const flat = g.toNonIndexed(); g.dispose(); flat.computeVertexNormals()
  return flat
}

/** A piece of a panel that swings about its front edge. Returns an Object3D whose rotation.x is the deflection. */
function surface(spec, mat) {
  const aft = V(0, 0, 1), t = new THREE.Vector3().crossVectors(aft, spec.dir).normalize(); if (t.y < -0.01) t.negate()
  const hinge = s => { const c = spec.chord + (spec.tip - spec.chord) * s; return spec.root.clone().addScaledVector(spec.dir, spec.span * s).addScaledVector(aft, spec.sweep * s + spec.c0 * c) }
  const a = hinge(spec.s0), b = hinge(spec.s1), x = b.clone().sub(a).normalize(), up = spec.up || t, z = new THREE.Vector3().crossVectors(x, up).normalize(), y = new THREE.Vector3().crossVectors(z, x)
  const m = new THREE.Matrix4().makeBasis(x, y, z).setPosition(a), g = panel({ ...spec, up: spec.up }).applyMatrix4(m.clone().invert())
  g.computeVertexNormals()
  const frame = new THREE.Group(); frame.applyMatrix4(m)
  const pivot = new THREE.Group(); frame.add(pivot) // the frame holds the hinge's place; the pivot only swings
  const mesh = new THREE.Mesh(g, mat); pivot.add(mesh)
  pivot.userData.sign = x.dot(spec.dir) * (z.z >= 0 ? 1 : -1)
  return { pivot, mesh, frame }
}

/** A body lofted through stations [z, half width, half height, centre y], nose first. */
function loft(stations, seg = 20) {
  const pos = [], uv = [], idx = [], n = stations.length, z0 = stations[0][0], z1 = stations[n - 1][0]
  stations.forEach(([z, w, h, y], i) => {
    for (let k = 0; k <= seg; k++) {
      const a = -Math.PI + (k / seg) * Math.PI * 2, sx = Math.sin(a), cy = Math.cos(a), e = 2.5 // angle from the top, towards the right
      const x = Math.sign(sx) * Math.pow(Math.abs(sx), 2 / e) * w, yy = Math.sign(cy) * Math.pow(Math.abs(cy), 2 / e) * h
      pos.push(x, y + yy, z); uv.push((z - z0) / (z1 - z0), k / seg)
    }
    if (i) for (let k = 0; k < seg; k++) { const a = (i - 1) * (seg + 1) + k, b = a + 1, c = a + seg + 1, d = c + 1; idx.push(a, c, b, b, c, d) }
  })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals()
  return g
}

function bodyStations(L, f, kind) {
  const nose = -L * (kind === 'airliner' || kind === 'bizjet' || kind === 'twin' ? 0.47 : kind === 'jet' ? 0.5 : 0.38), out = []
  const add = (t, w, h, y = 0) => out.push([nose + t * L, Math.max(0.01, w * f), Math.max(0.01, h * f), y * f])
  if (kind === 'highwing' || kind === 'lowwing') {
    add(0, 0.34, 0.36, -0.05); add(0.02, 0.56, 0.58, -0.05); add(0.1, 0.78, 0.8, -0.03); add(0.2, 0.96, 0.95, 0); add(0.28, 1, 1.08, 0.08); add(0.42, 1, 1.1, 0.1); add(0.52, 0.86, 0.92, 0.12); add(0.7, 0.5, 0.56, 0.2); add(0.88, 0.22, 0.34, 0.3); add(1, 0.06, 0.2, 0.36)
  } else if (kind === 'jet') {
    add(0, 0.03, 0.03, -0.1); add(0.05, 0.3, 0.28, -0.08); add(0.14, 0.62, 0.6, 0); add(0.24, 0.86, 0.9, 0.1); add(0.4, 1, 1.05, 0.12); add(0.6, 1.02, 1, 0.08); add(0.8, 0.86, 0.86, 0.08); add(0.94, 0.62, 0.62, 0.1); add(1, 0.52, 0.52, 0.1)
  } else {
    const n = kind === 'airliner' ? 0.085 : 0.12, tail = kind === 'airliner' ? 0.7 : 0.62
    for (const t of [0, 0.12, 0.3, 0.52, 0.76, 1]) { const r = Math.sqrt(1 - (1 - t) * (1 - t)); add(t * n, Math.max(0.04, r), Math.max(0.04, r * (1 - 0.12 * (1 - t))), -0.16 * (1 - t)) }
    add((n + tail) / 2, 1, 1, 0); add(tail, 1, 1, 0); add(tail + (1 - tail) * 0.4, 0.8, 0.84, 0.14); add(tail + (1 - tail) * 0.75, 0.48, 0.56, 0.34); add(1, 0.12, 0.2, 0.56)
  }
  return out
}

/** The painted skin of the body: nose at the left, top along the middle, the two sides a quarter up and down. */
function skin(look, kind, reg) {
  const W = 1024, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H
  const g = c.getContext('2d'), Y = v => (1 - v) * H // v: 0.5 top, 0.25 left side, 0.75 right side, 0 and 1 the belly
  g.fillStyle = look.paint; g.fillRect(0, 0, W, H)
  g.fillStyle = 'rgba(40,46,56,0.22)'; g.fillRect(0, Y(0.07), W, H); g.fillRect(0, 0, W, Y(0.93)) // belly
  const big = kind === 'airliner' || kind === 'bizjet' || kind === 'twin'
  for (const side of [0.25, 0.75]) {
    const s = side < 0.5 ? 1 : -1, y = v => Y(side + s * v)
    // the cheat line, sweeping up the tail
    g.strokeStyle = look.trim; g.lineWidth = H * 0.045; g.lineCap = 'round'
    g.beginPath(); g.moveTo(W * 0.02, y(-0.045)); g.lineTo(W * 0.62, y(-0.045)); g.bezierCurveTo(W * 0.8, y(-0.045), W * 0.86, y(0.06), W * 1.0, y(0.16)); g.stroke()
    g.strokeStyle = look.accent; g.lineWidth = H * 0.014
    g.beginPath(); g.moveTo(W * 0.02, y(-0.085)); g.lineTo(W * 0.6, y(-0.085)); g.bezierCurveTo(W * 0.8, y(-0.085), W * 0.86, y(0.02), W * 1.0, y(0.12)); g.stroke()
    // windows
    g.fillStyle = '#10161f'
    if (big) { const u0 = kind === 'airliner' ? 0.13 : 0.2, u1 = kind === 'airliner' ? 0.8 : 0.62, n = kind === 'airliner' ? 44 : kind === 'bizjet' ? 7 : 6, ww = kind === 'airliner' ? 6 : 16, hh = kind === 'airliner' ? 11 : 20; for (let i = 0; i < n; i++) { const x = W * (u0 + (u1 - u0) * i / (n - 1)); g.beginPath(); g.roundRect(x - ww / 2, y(0.035) - hh / 2, ww, hh, 3); g.fill() } }
    else if (!look.bubble) { for (const [u, w2] of [[0.27, 0.085], [0.375, 0.075]]) { g.beginPath(); g.roundRect(W * u, Math.min(y(0.01), y(0.1)), W * w2, Math.abs(y(0.1) - y(0.01)), 9); g.fill() } }
    // a door seam and the letters
    if (big) { g.strokeStyle = 'rgba(20,24,30,0.5)'; g.lineWidth = 1.5; g.strokeRect(W * (kind === 'airliner' ? 0.1 : 0.17), Math.min(y(-0.02), y(0.075)), W * 0.016, Math.abs(y(0.075) - y(-0.02))) }
    g.save(); g.translate(W * (big ? 0.7 : 0.62), y(big ? 0.1 : 0.02)); if (s < 0) g.rotate(Math.PI); g.fillStyle = look.accent === look.paint ? '#222' : look.trim; g.font = `bold ${big ? 26 : 30}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(reg, 0, 0); g.restore()
  }
  // the windscreen, wrapped over the top
  g.fillStyle = '#0d131c'
  const [u0, u1, v0] = kind === 'airliner' ? [0.035, 0.062, 0.115] : kind === 'bizjet' || kind === 'twin' ? [0.075, 0.125, 0.13] : [0.2, 0.275, 0.2]
  if (!look.bubble) { g.beginPath(); g.moveTo(W * u0, Y(0.5 - v0 * 0.55)); g.lineTo(W * u1, Y(0.5 - v0)); g.lineTo(W * (u1 + 0.012), Y(0.5 - v0 * 1.6)); g.lineTo(W * (u0 + 0.004), Y(0.5 - v0 * 1.5)); g.closePath(); g.fill(); g.beginPath(); g.moveTo(W * u0, Y(0.5 + v0 * 0.55)); g.lineTo(W * u1, Y(0.5 + v0)); g.lineTo(W * (u1 + 0.012), Y(0.5 + v0 * 1.6)); g.lineTo(W * (u0 + 0.004), Y(0.5 + v0 * 1.5)); g.closePath(); g.fill(); g.fillRect(W * u0, Y(0.5 + v0 * 0.5), W * (u1 - u0) * 0.9, Y(0.5 - v0 * 0.5) - Y(0.5 + v0 * 0.5)) ; g.fillStyle = look.paint; g.fillRect(W * u0, Y(0.5) - 2, W * (u1 - u0), 4) }
  // a nose cone or cowling colour
  g.fillStyle = kind === 'airliner' || kind === 'bizjet' ? '#3a3f47' : look.trim; g.fillRect(0, 0, W * (big ? 0.012 : 0.05), H)
  // panel lines
  g.strokeStyle = 'rgba(0,0,0,0.07)'; g.lineWidth = 1; for (let i = 1; i < 12; i++) { g.beginPath(); g.moveTo(W * i / 12, 0); g.lineTo(W * i / 12, H); g.stroke() }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  return t
}

let glowTex = null
function glow() { if (glowTex) return glowTex; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); glowTex = new THREE.CanvasTexture(c); return glowTex }

export function buildCraft(P) {
  const look = P.look, kind = look.kind, L = look.len, f = look.fus, b = P.span, group = new THREE.Group(), own = []
  const std = (o) => { const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...o }); own.push(m); return m }
  const reg = 'CA-' + P.id.slice(0, 3).toUpperCase()
  const tex = skin(look, kind, reg); own.push(tex)
  const mBody = std({ map: tex, metalness: 0.25, roughness: 0.36, side: THREE.FrontSide }), mPaint = std({ color: look.paint, metalness: 0.25, roughness: 0.38 }), mTrim = std({ color: look.trim, metalness: 0.25, roughness: 0.4 })
  const mDark = std({ color: '#15171a', metalness: 0.1, roughness: 0.8 }), mMetal = std({ color: '#aeb4bb', metalness: 0.9, roughness: 0.3 }), mGlass = std({ color: '#182a3c', metalness: 0.9, roughness: 0.06, transparent: true, opacity: 0.62 })
  const add = (geo, mat, parent = group) => { const m = new THREE.Mesh(geo, mat); parent.add(m); own.push(geo); return m }
  const parts = { ailerons: [], elevators: [], rudder: null, flaps: [], props: [], gear: [], lamps: [] }

  // ---- body
  const st = bodyStations(L, f, kind), nose = st[0][0], tailZ = st[st.length - 1][0]
  add(loft(st), mBody)
  const bodyAt = z => { for (let i = 1; i < st.length; i++) if (st[i][0] >= z) { const a = st[i - 1], c = st[i], t = (z - a[0]) / (c[0] - a[0]); return { w: a[1] + (c[1] - a[1]) * t, h: a[2] + (c[2] - a[2]) * t, y: a[3] + (c[3] - a[3]) * t } } const l = st[st.length - 1]; return { w: l[1], h: l[2], y: l[3] } }
  if (look.bubble) { const g = new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5); const cz = nose + L * (kind === 'jet' ? 0.3 : 0.4), at = bodyAt(cz); g.scale(f * 0.62, f * 0.78, L * (kind === 'jet' ? 0.17 : 0.13)); g.translate(0, at.y + at.h * 0.62, cz); add(g, mGlass) }

  // ---- wings
  const jetish = kind === 'bizjet' || kind === 'airliner' || kind === 'jet'
  const taper = look.delta ? 0.1 : look.glider ? 0.4 : jetish ? 0.3 : kind === 'highwing' ? 0.82 : look.biplane ? 0.9 : 0.55, cr = 2 * P.S / (b * (1 + taper)) * (look.biplane ? 0.5 : 1), ct = cr * taper
  const half = b / 2, sweep = look.delta ? half * 1.05 : jetish ? half * (kind === 'jet' ? 0.42 : 0.48) : kind === 'twin' ? half * 0.06 : 0
  const wingY = look.high ? f * 0.92 : kind === 'highwing' ? f * 1.12 : kind === 'jet' ? f * 0.05 : -f * 0.55, dihedral = look.high ? -0.03 : kind === 'highwing' ? 0.025 : kind === 'jet' ? -0.02 : 0.09
  const wingZ = (kind === 'highwing' || kind === 'lowwing' ? -cr * 0.3 : kind === 'jet' ? -cr * 0.2 : -cr * 0.42 - sweep * 0.3)
  const inset = kind === 'highwing' ? 0 : f * 0.55
  for (const side of [1, -1]) {
    const dir = V(side, dihedral, 0).normalize(), root = V(side * inset, wingY, wingZ), wing = { root, dir, span: half - inset, chord: cr, tip: ct, sweep, thick: jetish ? 0.85 : 1.15 }
    add(panel({ ...wing, c1: 0.72 }), mPaint)
    add(panel({ ...wing, s0: 0.97, s1: 1, c0: 0, c1: 1 }), mTrim)
    if (!P.noFlaps) { const fl = surface({ ...wing, s0: 0.03, s1: 0.56, c0: 0.72 }, mPaint); group.add(fl.frame); own.push(fl.mesh.geometry); parts.flaps.push(fl.pivot) }
    const al = surface({ ...wing, s0: P.noFlaps ? 0.05 : 0.58, s1: 0.97, c0: 0.72 }, mPaint); group.add(al.frame); own.push(al.mesh.geometry); al.pivot.userData.side = side; parts.ailerons.push(al.pivot)
    const tipP = root.clone().addScaledVector(dir, half - inset).add(V(0, 0, sweep + ct * 0.5))
    if (kind === 'bizjet' || kind === 'airliner') add(panel({ root: tipP.clone().add(V(0, 0, -ct * 0.5)), dir: V(side * 0.25, 1, 0).normalize(), span: half * 0.11, chord: ct, tip: ct * 0.45, sweep: ct * 0.6, thick: 0.7 }), mTrim)
    if (kind === 'highwing') { const at = root.clone().addScaledVector(dir, half * 0.52).add(V(0, -0.02, cr * 0.4)), from = V(side * f * 0.8, -f * 0.75, wingZ + cr * 0.45), d = at.clone().sub(from), g = new THREE.CylinderGeometry(0.035, 0.035, d.length(), 6); g.rotateX(Math.PI / 2); g.lookAt(d); g.translate((at.x + from.x) / 2, (at.y + from.y) / 2, (at.z + from.z) / 2); add(g, mPaint) }
    parts.lamps.push({ at: tipP.clone().add(V(side * 0.1, 0, -ct * 0.3)), color: side > 0 ? '#22ff55' : '#ff2a22', kind: 'nav' }, { at: tipP.clone().add(V(side * 0.1, 0, ct * 0.2)), color: '#ffffff', kind: 'strobe' })

    // ---- engines on the wings
    if (look.biplane) { // a second wing above the first, joined by struts
      const upY = wingY + f * 2.5, upZ = wingZ - cr * 0.45
      add(panel({ root: V(0, upY, upZ), dir: V(side, 0.01, 0).normalize(), span: half, chord: cr, tip: ct, thick: 1.15 }), mPaint)
      add(panel({ root: V(0, upY, upZ), dir: V(side, 0.01, 0).normalize(), span: half, chord: cr, tip: ct, thick: 1.15, s0: 0.97, s1: 1 }), mTrim)
      for (const [sx, zz] of [[0.62, 0.2], [0.62, 0.75], [0.16, 0.3]]) { const lo = V(side * (inset + (half - inset) * sx), wingY + (half - inset) * sx * dihedral + 0.03, wingZ + cr * zz), hi = V(side * half * sx, upY, upZ + cr * zz), d = hi.clone().sub(lo), g = new THREE.CylinderGeometry(0.03, 0.03, d.length(), 5); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); g.translate((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, (lo.z + hi.z) / 2); add(g, mTrim) }
    }
    const nacelle = (x, y, z, r, len, propR) => {
      const pts = P.engine === 'jet' ? [[0.86, 0], [1, 0.06], [1, 0.5], [0.86, 0.82], [0.6, 1]] : [[0.5, 0], [0.9, 0.1], [1, 0.4], [0.7, 0.85], [0.2, 1]]
      const g = new THREE.LatheGeometry(pts.map(([rr, t]) => new THREE.Vector2(rr * r, -t * len)), 14); g.rotateX(-Math.PI / 2); g.translate(x, y, z); add(g, P.engine === 'jet' ? mPaint : mPaint)
      if (P.engine === 'jet') { const d = new THREE.CircleGeometry(r * 0.84, 14); d.rotateY(Math.PI); d.translate(x, y, z + len * 0.07); add(d, mDark); const h = new THREE.ConeGeometry(r * 0.3, r * 0.6, 10); h.rotateX(-Math.PI / 2); h.translate(x, y, z + len * 0.02); add(h, mMetal); const lip = new THREE.TorusGeometry(r * 0.93, r * 0.07, 6, 16); lip.translate(x, y, z + 0.01); add(lip, mMetal) }
      else propeller(x, y, z - 0.05, propR)
    }
    if (kind === 'twin') { const s = 0.3, p = root.clone().addScaledVector(dir, (half - inset) * s); nacelle(p.x, p.y + 0.12, wingZ + sweep * s - cr * 0.55, f * 0.42, cr * 1.5, f * 1.25) }
    if (kind === 'airliner' && look.four) { const s = 0.6, p = root.clone().addScaledVector(dir, (half - inset) * s), r = f * 0.5; nacelle(p.x, p.y - r * 1.15, wingZ + sweep * s - r * 2.2, r, r * 3.4, 0); add(new THREE.BoxGeometry(0.2, r * 0.9, r * 2.2).translate(p.x, p.y - r * 0.35, wingZ + sweep * s - r * 0.3), mPaint) }
    if (kind === 'airliner') { const s = look.four ? 0.3 : 0.31, p = root.clone().addScaledVector(dir, (half - inset) * s), r = f * 0.62; nacelle(p.x, p.y - r * 1.15, wingZ + sweep * s - r * 2.2, r, r * 3.4, 0); add(new THREE.BoxGeometry(0.22, r * 0.9, r * 2.2).translate(p.x, p.y - r * 0.35, wingZ + sweep * s - r * 0.3), mPaint) }
    if (kind === 'bizjet') { const r = f * 0.42, z = tailZ - L * 0.32; nacelle(side * (f * 0.9 + r * 0.95), f * 0.42, z, r, r * 4.2, 0); add(new THREE.BoxGeometry(r * 1.2, 0.12, r * 1.6).translate(side * (f * 0.8), f * 0.42, z + r * 2), mPaint) }
    if (kind === 'jet') { const z = nose + L * 0.38; add(new THREE.BoxGeometry(f * 0.5, f * 0.9, L * 0.2).translate(side * f * 1.0, f * 0.05, z + L * 0.1), mPaint); add(new THREE.PlaneGeometry(f * 0.46, f * 0.84).rotateY(Math.PI).translate(side * f * 1.0, f * 0.05, z - 0.01), mDark) }
  }
  function propeller(x, y, z, r) {
    const hub = new THREE.Group(); hub.position.set(x, y, z); group.add(hub)
    add(new THREE.ConeGeometry(r * 0.16, r * 0.34, 12).rotateX(-Math.PI / 2).translate(0, 0, -r * 0.12), mMetal, hub)
    const blades = new THREE.Group(); hub.add(blades)
    const n = P.engines > 1 || P.power > 200e3 ? 3 : 2
    for (let i = 0; i < n; i++) { const g = new THREE.BoxGeometry(r * 0.13, r, 0.035); g.translate(0, r * 0.5, 0); g.rotateY(0.45); g.rotateZ(i * Math.PI * 2 / n); add(g, mDark, blades) }
    const c = document.createElement('canvas'); c.width = c.height = 128; const cg = c.getContext('2d'), gr = cg.createRadialGradient(64, 64, 6, 64, 64, 64)
    gr.addColorStop(0, 'rgba(30,30,34,0.0)'); gr.addColorStop(0.2, 'rgba(30,30,34,0.34)'); gr.addColorStop(0.9, 'rgba(40,40,44,0.2)'); gr.addColorStop(0.94, 'rgba(230,200,60,0.4)'); gr.addColorStop(1, 'rgba(230,200,60,0)'); cg.fillStyle = gr; cg.fillRect(0, 0, 128, 128)
    const dt = new THREE.CanvasTexture(c), dm = new THREE.MeshBasicMaterial({ map: dt, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0 }); own.push(dt, dm)
    const disc = add(new THREE.CircleGeometry(r, 24), dm, hub)
    parts.props.push({ blades, disc: dm, mesh: disc })
  }
  if (P.engine === 'prop' && P.engines === 1) propeller(0, st[0][3], nose - 0.02, kind === 'highwing' ? f * 1.5 : f * 1.7)
  if (kind === 'jet') { const g = new THREE.CylinderGeometry(f * 0.42, f * 0.5, 0.5, 12, 1, true); g.rotateX(Math.PI / 2); g.translate(0, st[st.length - 1][3] * 1, tailZ + 0.2); add(g, mDark) }

  // ---- tail
  const ttail = kind === 'bizjet', finH = (kind === 'airliner' ? 0.19 : kind === 'bizjet' ? 0.17 : 0.2) * L * (kind === 'highwing' ? 0.72 : 1), finC = finH * (jetish ? 1.15 : 0.95)
  const tailAt = bodyAt(tailZ - finC * 0.9), finRoot = V(0, tailAt.y + tailAt.h * 0.6, tailZ - finC * 1.02)
  const fin = { root: finRoot, dir: V(0, 1, 0), span: finH, chord: finC, tip: finC * (jetish ? 0.42 : 0.5), sweep: finH * (jetish ? 0.8 : 0.42), thick: 0.8, up: V(1, 0, 0) }
  add(panel({ ...fin, c1: 0.66 }), mTrim)
  const rud = surface({ ...fin, c0: 0.66, s0: 0.04, s1: 0.98 }, mTrim); group.add(rud.frame); own.push(rud.mesh.geometry); parts.rudder = rud.pivot
  const stabSpan = b * (jetish ? 0.36 : 0.34) / 2, stabC = cr * (jetish ? 0.62 : 0.6), stabY = ttail ? finRoot.y + finH * 0.98 : tailAt.y + tailAt.h * 0.1, stabZ = ttail ? finRoot.z + fin.sweep * 0.98 - stabC * 0.1 : tailZ - stabC * 1.05
  for (const side of [1, -1]) {
    const stab = { root: V(side * (ttail ? 0 : tailAt.w * 0.5), stabY, stabZ), dir: V(side, ttail ? -0.03 : 0.06, 0).normalize(), span: stabSpan, chord: stabC, tip: stabC * (jetish ? 0.4 : 0.6), sweep: jetish ? stabSpan * 0.55 : stabSpan * 0.12, thick: 0.75 }
    add(panel({ ...stab, c1: 0.6 }), mPaint)
    const el = surface({ ...stab, c0: 0.6, s0: 0.03, s1: 0.98 }, mPaint); group.add(el.frame); own.push(el.mesh.geometry); parts.elevators.push(el.pivot)
  }
  parts.lamps.push({ at: V(0, finRoot.y + finH + 0.1, finRoot.z + fin.sweep + fin.tip * 0.4), color: '#ff2a22', kind: 'beacon' }, { at: V(0, tailAt.y, tailZ + 0.1), color: '#ffffff', kind: 'nav' })

  // ---- wheels
  const wheelR = look.bush ? 0.36 : Math.max(0.19, f * (kind === 'airliner' ? 0.28 : 0.3)), ground = -P.gearH
  const leg = (x, z, topY, r, double) => {
    const pivot = new THREE.Group(); pivot.position.set(x, topY, z); group.add(pivot)
    const len = topY - (ground + r)
    add(new THREE.CylinderGeometry(r * 0.2, r * 0.16, len, 8).translate(0, -len / 2, 0), mMetal, pivot)
    for (const dx of double ? [-r * 0.55, r * 0.55] : [0]) { add(new THREE.CylinderGeometry(r, r, r * 0.62, 16).rotateZ(Math.PI / 2).translate(dx, -len, 0), mDark, pivot); add(new THREE.CylinderGeometry(r * 0.45, r * 0.45, r * 0.66, 10).rotateZ(Math.PI / 2).translate(dx, -len, 0), mMetal, pivot) }
    pivot.userData.fold = z < 0 ? -1 : (x > 0 ? 1 : -1); pivot.userData.nose = z < wingZ
    parts.gear.push(pivot)
  }
  const mainZ = wingZ + cr * (jetish ? 0.75 + (kind === 'jet' ? 0 : 0.5) : 0.55), track = kind === 'highwing' ? f * 1.5 : Math.min(half * 0.28, f * 2.4 + 0.6)
  leg(0, nose + L * (kind === 'airliner' ? 0.1 : 0.16), bodyAt(nose + L * 0.16).y - f * 0.5, wheelR * 0.82, kind === 'airliner')
  for (const side of [1, -1]) leg(side * track, mainZ, kind === 'highwing' ? -f * 0.7 : wingY, wheelR, kind === 'airliner')
  if (kind === 'highwing') for (const side of [1, -1]) { const d = V(side * track, ground + wheelR + 0.2, mainZ).sub(V(side * f * 0.55, -f * 0.8, mainZ)), g = new THREE.BoxGeometry(0.16, 0.05, d.length()); g.lookAt(d); g.translate(side * (track + f * 0.55) / 2, (ground + wheelR + 0.2 - f * 0.8) / 2, mainZ); add(g, mPaint) }
  parts.lamps.push({ at: V(0, bodyAt(nose + L * 0.16).y - f * 0.9, nose + L * 0.14), color: '#fff6e0', kind: 'landing' })

  // ---- lights
  const sprites = parts.lamps.map(l => { const m = new THREE.SpriteMaterial({ map: glow(), color: l.color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }); own.push(m); const s = new THREE.Sprite(m); s.position.copy(l.at); s.userData.kind = l.kind; group.add(s); return s })

  // ---- a flat shape for the shadow on the ground
  const sh = new THREE.Shape(), bw = f * 0.9
  sh.moveTo(0, nose); sh.lineTo(bw, nose + L * 0.1); sh.lineTo(bw, wingZ); sh.lineTo(half, wingZ + sweep); sh.lineTo(half, wingZ + sweep + ct); sh.lineTo(bw, wingZ + cr); sh.lineTo(bw * 0.5, tailZ - stabC); sh.lineTo(stabSpan, tailZ - stabC * 0.7); sh.lineTo(stabSpan, tailZ); sh.lineTo(0, tailZ)
  sh.lineTo(-stabSpan, tailZ); sh.lineTo(-stabSpan, tailZ - stabC * 0.7); sh.lineTo(-bw * 0.5, tailZ - stabC); sh.lineTo(-bw, wingZ + cr); sh.lineTo(-half, wingZ + sweep + ct); sh.lineTo(-half, wingZ + sweep); sh.lineTo(-bw, wingZ); sh.lineTo(-bw, nose + L * 0.1); sh.closePath()
  const shadowGeo = new THREE.ShapeGeometry(sh); shadowGeo.rotateX(Math.PI / 2); own.push(shadowGeo)

  let spin = 0
  return {
    group, shadowGeo, eye: V(0, bodyAt(nose + L * 0.27).y + f * (look.bubble ? 0.75 : 0.5), nose + L * (kind === 'airliner' ? 0.045 : kind === 'bizjet' || kind === 'twin' ? 0.1 : look.bubble ? 0.3 : 0.27)), size: Math.max(L, b),
    /** Move the parts to match a flight. `time` drives the flashing lights. */
    pose(fl, dt, time, night, camDist) {
      const i = fl.input, lim = (v, a) => Math.max(-a, Math.min(a, v))
      for (const a of parts.ailerons) a.rotation.x += (lim(i.roll - fl.bank * 0.5 * (fl.aid.level > 0.45 ? 1 : 0), 1) * 0.36 * a.userData.side * a.userData.sign - a.rotation.x) * Math.min(1, dt * 10)
      for (const e of parts.elevators) e.rotation.x += (-lim(i.pitch, 1) * 0.4 * e.userData.sign - e.rotation.x) * Math.min(1, dt * 10)
      if (parts.rudder) parts.rudder.rotation.x += (lim(i.yaw + (fl.onGround ? i.roll : 0), 1) * 0.45 - parts.rudder.rotation.x) * Math.min(1, dt * 10)
      for (const fp of parts.flaps) fp.rotation.x = fl.flap * 0.62 * fp.userData.sign
      for (const g of parts.gear) { const k = P.retract ? fl.gear : 1; g.visible = k > 0.03; g.rotation.x = g.userData.nose ? (1 - k) * 1.5 : 0; g.rotation.z = g.userData.nose ? 0 : (1 - k) * 1.5 * g.userData.fold }
      spin += dt * (6 + fl.power * 60)
      for (const p of parts.props) { p.blades.rotation.z = spin; const fast = Math.min(1, 0.25 + fl.power * 1.2); p.disc.opacity = fast; p.blades.visible = fl.power < 0.5 }
      const sc = Math.max(0.5, camDist * 0.012)
      for (const s of sprites) {
        const k = s.userData.kind, t = time % 1.4
        let on = k === 'nav' ? 0.5 + 0.5 * night : k === 'beacon' ? (t < 0.12 ? 1 : 0) : k === 'strobe' ? (t > 0.7 && t < 0.76 ? 1.6 : 0) : fl.gear > 0.9 ? 0.5 + 0.8 * night : 0
        s.visible = on > 0; s.scale.setScalar(sc * (k === 'landing' ? 2.4 : 1) * (0.6 + on))
        s.material.opacity = Math.min(1, on)
      }
    },
    dispose() { for (const o of own) o.dispose() },
  }
}
