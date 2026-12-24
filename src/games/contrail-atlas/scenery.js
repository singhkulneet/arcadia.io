// What stands on the land: towns of instanced blocks, landmarks, runways with their markings and lights.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { SKY_GLSL } from './sky.js'

const D = Math.PI / 180
const LIT = /* glsl */`
vec3 lit(vec3 albedo, vec3 N, vec3 world, vec3 glow) {
  vec3 col = albedo * (uSunCol * max(dot(N, uLight), 0.0) + uAmbient * (0.55 + 0.45 * N.y)) + glow;
  return applyHaze(col, world, cameraPosition);
}`
const OUT = /* glsl */`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>`

function blockMaterial(sky) {
  return new THREE.ShaderMaterial({
    uniforms: sky,
    vertexShader: /* glsl */`
      attribute vec4 aTint; varying vec3 vWorld, vN, vTint; varying vec2 vFace; varying float vSeed, vTall;
      void main() {
        vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vWorld = w.xyz;
        vN = normalize(mat3(instanceMatrix) * normal); vTint = aTint.rgb; vSeed = aTint.a;
        vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vFace = vec2(abs(normal.x) > 0.5 ? position.z * sc.z : position.x * sc.x, position.y * sc.y); vTall = sc.y;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`precision highp float;
      varying vec3 vWorld, vN, vTint; varying vec2 vFace; varying float vSeed, vTall;
      ${SKY_GLSL} ${LIT}
      float hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      void main() {
        vec3 N = normalize(vN), V = normalize(cameraPosition - vWorld); float dist = length(cameraPosition - vWorld);
        vec3 col = vTint, glow = vec3(0.0);
        if (N.y > 0.5) col = vec3(0.16, 0.16, 0.17) * (0.7 + 0.6 * fract(vSeed * 7.3));
        else {
          vec2 g = vFace / vec2(3.8, 3.5), f = fract(g), id = floor(g);
          float fine = 1.0 - smoothstep(900.0, 3800.0, dist);
          float win = step(0.16, f.x) * step(f.x, 0.84) * step(0.22, f.y) * step(f.y, 0.80);
          float glassy = step(0.55, fract(vSeed * 3.7)); // curtain-wall towers against masonry ones
          win = mix(0.45 + glassy * 0.3, max(win, glassy * step(0.06, f.x) * step(0.08, f.y)), fine);
          vec3 R = reflect(-V, N); R.y = abs(R.y) * 0.6 + 0.05;
          vec3 glass = skyColor(normalize(R)) * (0.35 + 0.4 * glassy) + vec3(0.012, 0.016, 0.022);
          float on = step(0.62 - 0.2 * fract(vSeed * 1.9), hash2(id + vSeed * 91.0));
          vec3 wall = lit(vTint * (0.9 + 0.2 * hash2(vec2(id.y, vSeed))), N, vWorld, vec3(0.0));
          vec3 lamp = mix(vec3(1.0, 0.72, 0.36), vec3(0.75, 0.86, 1.0), step(0.78, hash2(id.yx + vSeed))) * on * uNight * mix(0.4, 1.5, fine);
          vec3 pane = applyHaze(glass + lamp, vWorld, cameraPosition);
          gl_FragColor = vec4(mix(wall, pane, win), 1.0);
          ${OUT}
          return;
        }
        gl_FragColor = vec4(lit(col, N, vWorld, glow), 1.0);
        ${OUT}
      }`,
  })
}

function solidMaterial(sky) {
  return new THREE.ShaderMaterial({
    uniforms: sky, vertexColors: true,
    vertexShader: /* glsl */`varying vec3 vWorld, vN, vC; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vC = color; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`precision highp float; varying vec3 vWorld, vN, vC; ${SKY_GLSL} ${LIT}
      void main() { vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; gl_FragColor = vec4(lit(vC, N, vWorld, vec3(0.0)), 1.0); ${OUT} }`,
    side: THREE.DoubleSide,
  })
}

function pavedMaterial(sky, noise) {
  return new THREE.ShaderMaterial({
    uniforms: { ...sky, tNoise: { value: noise } }, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -12,
    vertexShader: /* glsl */`attribute vec4 aRun; varying vec3 vWorld; varying vec2 vM; varying vec4 vRun; // metres across and along; kind, width, length
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vM = uv; vRun = aRun; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`precision highp float; uniform sampler2D tNoise; varying vec3 vWorld; varying vec2 vM; varying vec4 vRun; ${SKY_GLSL} ${LIT}
      float band(float v, float a, float b) { return step(a, v) * step(v, b); }
      void main() {
        float x = vM.x, y = vM.y, W = vRun.y, L = vRun.z, ax = abs(x), d = min(y, L - y);
        float n = texture2D(tNoise, vWorld.xz / 19.0).r, n2 = texture2D(tNoise, vWorld.xz / 2.3).a;
        vec3 col = vec3(0.050, 0.051, 0.054) * (0.75 + 0.5 * n) * (0.9 + 0.2 * n2);
        float fine = 1.0 - smoothstep(2500.0, 9000.0, length(cameraPosition - vWorld));
        if (vRun.x < 0.5) {
          float k = W / 45.0, white = 0.0;
          white += band(ax, W * 0.5 - 1.8 * k, W * 0.5 - 0.7 * k);
          white += band(ax, 0.0, 0.5 * k) * step(fract(y / 50.0), 0.6) * band(d, 70.0, 1e9);
          white += band(d, 6.0, 36.0) * step(1.5 * k, ax) * step(ax, W * 0.5 - 3.0 * k) * step(fract(ax / (3.6 * k)), 0.5);
          white += band(d, 300.0, 345.0) * band(ax, 5.0 * k, 11.0 * k) * step(900.0, L);
          white += (band(d, 150.0, 172.0) + band(d, 450.0, 472.0) * step(1500.0, L)) * band(ax, 5.0 * k, 12.0 * k) * step(fract(ax / (2.4 * k)), 0.62) * step(900.0, L);
          col *= 1.0 - 0.5 * smoothstep(W * 0.3, 0.0, ax) * (smoothstep(900.0, 350.0, d) * smoothstep(120.0, 300.0, d)) * (0.6 + 0.4 * n2); // rubber
          col = mix(col, vec3(0.62) * (0.8 + 0.3 * n2), min(white, 1.0) * mix(0.55, 0.92, fine));
        } else {
          col *= 1.25;
          col = mix(col, vec3(0.55, 0.42, 0.05), band(ax, 0.0, 0.22) * fine * step(vRun.x, 1.5));
        }
        gl_FragColor = vec4(lit(col, vec3(0.0, 1.0, 0.0), vWorld, vec3(0.0)), 1.0);
        ${OUT}
      }`,
  })
}

function lightMaterial(sky) {
  return new THREE.ShaderMaterial({
    uniforms: { ...sky, uPx: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`attribute vec4 aLamp; uniform float uPx, uNight, uTime; varying vec3 vC; varying float vA; // colour, kind: 0 steady, 1+ flashing in turn, -1 beacon
      void main() {
        vec4 mv = viewMatrix * vec4(position, 1.0); float dist = -mv.z;
        float on = 1.0;
        if (aLamp.a > 0.5) on = step(0.86, fract(uTime * 1.6 - aLamp.a * 0.11));
        else if (aLamp.a < -0.5) on = 0.25 + 0.75 * step(0.55, fract(uTime * 0.8 + position.x * 0.01));
        vC = aLamp.rgb; vA = on * (0.32 + 0.68 * uNight) * (1.0 - smoothstep(26000.0, 60000.0, dist));
        gl_PointSize = clamp(uPx * (aLamp.a > 0.5 ? 3600.0 : 1900.0) / max(dist, 1.0), 1.6 * uPx, (aLamp.a > 0.5 ? 26.0 : 12.0) * uPx) * (0.75 + 0.5 * uNight);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`precision highp float; varying vec3 vC; varying float vA;
      void main() { float r = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.0, r); a = a * a * a + smoothstep(0.35, 0.0, r) * 0.8; gl_FragColor = vec4(vC * a * vA * 2.2, 1.0); ${OUT} }`,
  })
}

// ---- small helpers for building landmarks out of coloured solids
const tmp = new THREE.Color()
function paint(g, color) { const n = g.attributes.position.count, c = new Float32Array(n * 3); tmp.set(color).convertSRGBToLinear(); for (let i = 0; i < n; i++) { c[i * 3] = tmp.r; c[i * 3 + 1] = tmp.g; c[i * 3 + 2] = tmp.b } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g }
const box = (w, h, d, x, y, z, color, ry = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); g.translate(x, y + h / 2, z); return paint(g, color) }
const cyl = (r0, r1, h, x, y, z, color, seg = 10) => { const g = new THREE.CylinderGeometry(r1, r0, h, seg); g.translate(x, y + h / 2, z); return paint(g, color) }
/** A beam from one point to another. */
function beam(a, b, t, color) { const d = new THREE.Vector3().subVectors(b, a), g = new THREE.BoxGeometry(t, t, d.length()); g.lookAt(d); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return paint(g, color) }

function bridge(w, s, out, lamps) {
  const a = w.local(s.a[0], s.a[1]), b = w.local(s.b[0], s.b[1]), len = Math.hypot(b.x - a.x, b.z - a.z), ang = Math.atan2(b.x - a.x, b.z - a.z)
  const ux = (b.x - a.x) / len, uz = (b.z - a.z) / len, deck = s.arch ? 52 : s.towers ? 67 : 60, wd = 28
  const at = (t, y, side = 0) => new THREE.Vector3(a.x + ux * len * t + uz * side, y, a.z + uz * len * t - ux * side)
  out.push(box(wd, 6, len * 1.16, (a.x + b.x) / 2, deck - 6, (a.z + b.z) / 2, s.towers || s.arch ? '#3b3f45' : '#8f9296', ang))
  if (s.towers) {
    const span = [0.26, 0.74], top = s.towers
    for (const t of span) {
      for (const side of [-wd / 2 - 2, wd / 2 + 2]) { const p = at(t, 0, side); out.push(box(7, top + 20, 9, p.x, -20, p.z, s.color, ang)) }
      for (const y of [deck + 12, top * 0.62, top - 10]) { const p = at(t, y); out.push(box(wd + 6, 7, 6, p.x, y, p.z, s.color, ang)) }
      lamps.push([at(t, top + 3).toArray(), [1, 0.1, 0.05], -1])
    }
    for (const side of [-wd / 2 - 2, wd / 2 + 2]) {
      const N = 22; let prev = null
      for (let i = 0; i <= N; i++) {
        const t = -0.08 + 1.16 * i / N
        let y
        if (t < span[0]) y = deck + (top - deck) * Math.pow(Math.max(0, (t + 0.08) / (span[0] + 0.08)), 1.6)
        else if (t > span[1]) y = deck + (top - deck) * Math.pow(Math.max(0, (1.08 - t) / (1.08 - span[1])), 1.6)
        else { const m = (t - 0.5) / (span[1] - 0.5); y = deck + 8 + (top - deck - 8) * m * m }
        const p = at(t, y, side)
        if (prev) out.push(beam(prev, p, 1.6, s.color))
        if (i > 0 && i < N && y > deck + 12) out.push(beam(p, at(t, deck, side), 0.5, s.color))
        prev = p
      }
    }
  } else if (s.arch) {
    for (const side of [-wd / 2, wd / 2]) { let prev = null; for (let i = 0; i <= 16; i++) { const t = 0.12 + 0.76 * i / 16, m = (t - 0.5) / 0.38, p = at(t, 10 + (s.arch - 10) * (1 - m * m), side); if (prev) out.push(beam(prev, p, 3.2, s.color)); if (i % 2 === 0 && p.y > deck + 4) out.push(beam(p, at(t, deck, side), 0.9, s.color)); prev = p } }
    for (const t of [0.09, 0.91]) for (const side of [-wd / 2 - 5, wd / 2 + 5]) { const p = at(t, 0, side); out.push(box(11, 88, 13, p.x, 0, p.z, '#b9a888', ang)) }
  } else for (let t = 0.04; t < 1; t += 0.08) { const p = at(t, 0); out.push(box(wd * 0.5, deck, 6, p.x, -4, p.z, '#8f9296', ang)) }
}

function spire(w, s, out, lamps) {
  const p = w.local(s.at[0], s.at[1]), g = Math.max(0, w.surface(p.x, p.z)) - 2, h = s.h
  const add = (geo, ry = 0) => { if (ry) geo.rotateY(ry); geo.translate(p.x, g, p.z); out.push(geo) }
  if (s.style === 'needle') {
    if (h > 500) { const steps = 9; for (let i = 0; i < steps; i++) { const t = i / steps, r = 34 * Math.pow(1 - t, 1.25) + 3; add(cyl(r, r * 0.9, h * 0.86 / steps + 2, Math.cos(i * 2.1) * r * 0.22, h * 0.86 * t, Math.sin(i * 2.1) * r * 0.22, i % 2 ? '#a9b7c4' : '#93a3b3', 9)) } add(cyl(2.6, 0.5, h * 0.14, 0, h * 0.86, 0, '#c9d2da', 6)) }
    else { add(cyl(9, 5.5, h * 0.7, 0, 0, 0, s.color || '#c8c6bf', 10)); add(cyl(14, 14, h * 0.035, 0, h * 0.7, 0, '#d9b24a', 14)); add(cyl(11, 6, h * 0.05, 0, h * 0.735, 0, '#8e8a80', 14)); add(cyl(2.4, 0.4, h * 0.215, 0, h * 0.785, 0, '#d8d8d8', 6)) }
  } else if (s.style === 'deco') { let y = 0; for (const [wd, dp, f] of [[58, 42, 0.16], [48, 36, 0.44], [36, 28, 0.14], [22, 20, 0.07]]) { add(box(wd, h * f, dp, 0, y, 0, '#b3aca0')); y += h * f } add(cyl(7, 2.5, h * 0.07, 0, y, 0, '#c9c4ba', 8)); add(cyl(1.3, 0.3, h * 0.12, 0, y + h * 0.07, 0, '#dcdcdc', 5)) }
  else if (s.style === 'glass') { add(cyl(44, 30, h * 0.76, 0, 0, 0, '#8fb1c9', 4), Math.PI / 4); add(cyl(4, 0.6, h * 0.24, 0, h * 0.76, 0, '#d6dde2', 6)) }
  else if (s.style === 'pyramid') { add(cyl(34, 0.8, h, 0, 0, 0, '#e3e0d6', 4), Math.PI / 4) }
  else if (s.style === 'lattice') { const c = [s.color || '#d8502c', '#ece8e0']; let y = 0, r = 46; for (let i = 0; i < 7; i++) { const hh = h * [0.14, 0.14, 0.13, 0.13, 0.12, 0.11, 0.09][i], r1 = r * [0.62, 0.66, 0.68, 0.7, 0.7, 0.7, 0.6][i]; add(cyl(r, r1, hh, 0, y, 0, c[i % 2], 4), Math.PI / 4); y += hh; r = r1 } add(cyl(1.6, 0.3, h * 0.14, 0, y, 0, c[1], 5)) }
  else if (s.style === 'sail') { const geo = new THREE.SphereGeometry(1, 14, 10, 0, Math.PI); geo.scale(70, h, 46); paint(geo, '#eef1f4'); add(geo, 0.9); add(box(8, h, 8, -30, 0, 0, '#dfe5ea'), 0.9) }
  lamps.push([[p.x, g + h + 4, p.z], [1, 0.1, 0.05], -1])
}

function statue(w, s, out) {
  const p = w.local(s.at[0], s.at[1]), g = Math.max(0, w.surface(p.x, p.z)), h = s.h
  const add = geo => { geo.translate(p.x, g, p.z); out.push(geo) }
  if (s.arms) { add(box(9, h * 0.22, 9, 0, 0, 0, '#8d8a80')); add(cyl(3.6, 2.6, h * 0.62, 0, h * 0.22, 0, s.color, 8)); add(box(h * 0.74, 3.2, 3, 0, h * 0.66, 0, s.color)); const hd = new THREE.SphereGeometry(2.4, 8, 6); hd.translate(0, h * 0.9, 0); add(paint(hd, s.color)) }
  else { add(box(30, 6, 30, 0, 0, 0, '#9a968c')); add(cyl(11, 8, h * 0.48, 0, 6, 0, '#b9b2a3', 4)); add(cyl(5, 3, h * 0.38, 0, h * 0.5, 0, s.color, 8)); add(box(2.4, h * 0.2, 2.4, 3.5, h * 0.8, 0, s.color)); const hd = new THREE.SphereGeometry(2.6, 8, 6); hd.translate(0, h * 0.9, 0); add(paint(hd, s.color)); add(cyl(1.6, 0.4, 5, 3.5, h, 0, '#e8c860', 6)) }
}

function shells(w, s, out) {
  const p = w.local(s.at[0], s.at[1]), g = Math.max(2, w.surface(p.x, p.z))
  out.push(box(170, 9, 100, p.x, g - 2, p.z, '#b08d74', 0.5))
  for (const [ox, oz, sc, ry] of [[-40, -16, 1, 0.5], [-8, -22, 0.8, 0.5], [20, -26, 0.6, 0.5], [-30, 22, 0.85, 0.5], [2, 16, 0.68, 0.5], [44, 6, 0.5, 2.1]]) {
    const geo = new THREE.SphereGeometry(1, 10, 8, 0, Math.PI * 0.62, 0.15, Math.PI * 0.5); geo.scale(26 * sc, 62 * sc, 34 * sc); geo.rotateY(ry); geo.translate(p.x + ox, g + 5, p.z + oz); out.push(paint(geo, '#f3f1ea'))
  }
}

export class Scenery {
  constructor(sky, noise) {
    this.sky = sky; this.group = new THREE.Group()
    this.blockMat = blockMaterial(sky); this.solidMat = solidMaterial(sky); this.pavedMat = pavedMaterial(sky, noise); this.lightMat = lightMaterial(sky)
    this.made = []
  }

  clear() { for (const m of this.made) { this.group.remove(m); m.geometry.dispose() } this.made = []; this.papi = [] }

  build(world, quality) {
    this.clear(); this.world = world
    let seed = Math.abs(Math.round(world.place.lon * 1000)) + 3; const rnd = () => { seed ^= seed << 13; seed >>>= 0; seed ^= seed >>> 17; seed ^= seed << 5; seed >>>= 0; return seed / 4294967296 }
    const blocks = [], solids = [], lamps = [], paved = []
    const WALLS = ['#b8b0a2', '#8d949c', '#c9c2b4', '#6f7b88', '#a89d8f', '#d6d2c8', '#59636e', '#9aa7b2', '#bfa98d']
    const block = (x, z, w, h, d, ry, tint, sd = rnd()) => blocks.push({ x, z, y: world.surface(x, z) - 8, w, h: h + 8, d, ry, tint, sd })

    // ---- towns
    const budget = [1500, 3000, 5200, 8000][quality.level], weight = world.cities.reduce((a, c) => a + c.n * c.r * (0.25 + c.tall / 110), 0) || 1
    world.cities.forEach((c, ci) => {
      const low = c.tall < 20 && c.r > 2000 // suburbs: scattered houses
      const n = Math.round(budget * c.n * c.r * (0.25 + c.tall / 110) / weight * (low ? 0.6 : 1)), turn = (ci * 0.7 + 0.35) % 1.5, cs = Math.cos(turn), sn = Math.sin(turn), pitch = c.tall > 100 ? 78 : 58
      const used = new Set()
      for (let i = 0, tries = 0; i < n && tries < n * 6; tries++) {
        const a = rnd() * 6.283, rr = Math.pow(rnd(), 1.15) * c.r * 0.95, gx = Math.round(Math.cos(a) * rr / pitch), gz = Math.round(Math.sin(a) * rr / pitch), key = gx + ',' + gz
        if (used.has(key)) continue
        const lx = gx * pitch, lz = gz * pitch, x = c.x + lx * cs - lz * sn, z = c.z + lx * sn + lz * cs
        if (world.water(x, z) || world.ground(x, z) < 1.2 || world.level(x, z) < 0.985 || world.fieldAt(x, z)) continue
        used.add(key); i++
        const core = Math.exp(-((rr / c.r) ** 2) * 2.6), tall = Math.max(7, c.tall * core * (0.25 + 0.75 * Math.pow(rnd(), 1.7)) + 6 + rnd() * 10)
        const w = pitch * (0.42 + rnd() * 0.3), d = pitch * (0.42 + rnd() * 0.3), tint = WALLS[Math.floor(rnd() * WALLS.length)], sd = rnd()
        if (tall > 110 && rnd() < 0.6) { block(x, z, w, tall * 0.55, d, -turn, tint, sd); block(x, z, w * 0.68, tall, d * 0.68, -turn, tint, sd) } else block(x, z, w, tall, d, -turn, tint, sd)
      }
    })

    // ---- landmarks
    for (const s of world.place.sights) {
      const ll = s.at || s.a, p = world.local(ll[0], ll[1])
      if (Math.max(Math.abs(p.x), Math.abs(p.z)) > world.size / 2) continue
      if (s.kind === 'bridge') bridge(world, s, solids, lamps); else if (s.kind === 'spire') spire(world, s, solids, lamps); else if (s.kind === 'statue') statue(world, s, solids); else if (s.kind === 'shells') shells(world, s, solids)
    }

    // ---- airports
    for (const a of world.airports) {
      const hd = a.rad, L = a.length, W = a.width, y = a.elev + 0.12
      const quad = (across, along, w, l, kind) => { // centre offset in runway axes, size, kind
        const g = new THREE.PlaneGeometry(w, l); g.rotateX(-Math.PI / 2)
        const uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, (uv.getX(i) - 0.5) * w, uv.getY(i) * l) // v runs 0 at the landing end
        g.setAttribute('aRun', new THREE.BufferAttribute(new Float32Array([kind, w, l, 0, kind, w, l, 0, kind, w, l, 0, kind, w, l, 0]), 4))
        g.translate(across, 0, -along); g.rotateY(-hd); g.translate(a.x, y - (kind ? 0.04 : 0), a.z); paved.push(g)
      }
      const put = (across, along) => ({ x: a.x + a.dx * along - a.dz * across, z: a.z + a.dz * along + a.dx * across })
      quad(0, 0, W, L, 0)
      const side = 1, off = a.shelf ? W / 2 + 22 : W / 2 + 150
      if (!a.shelf) {
        quad(side * off, 0, 20, L, 1)
        for (const t of [-0.5, -0.2, 0.2, 0.5]) quad(side * (off / 2 + W / 4), t * (L - 40), off - W / 2, 20, 2)
        quad(side * (off + 95), 0, 170, Math.min(L * 0.3, 620), 2)
        const t = put(side * (off + 150), 0); block(t.x, t.z, 34, 16, Math.min(L * 0.22, 420), -hd, '#c5ccd3', 0.9)
        const c = put(side * (off + 150), Math.min(L * 0.18, 330)); block(c.x, c.z, 9, 44, 9, -hd, '#d8d4cc', 0.2); block(c.x, c.z, 15, 52, 15, -hd, '#39424d', 0.6)
        for (const k of [-1, -2]) { const h = put(side * (off + 150), k * Math.min(L * 0.15, 250)); block(h.x, h.z, 48, 15, 60, -hd, '#9aa3ab', 0.3) }
      } else { quad(side * off, a.half - 70, 30, 110, 2); const t = put(side * (off + 28), a.half - 60); block(t.x, t.z, 12, 6, 30, -hd, '#b4a48c', 0.3) }
      // lamps: edges, ends, the row leading in, and four slope lights beside the touchdown point
      const lamp = (across, along, color, kind = 0, up = 0.6) => { const p = put(across, along); lamps.push([[p.x, a.elev + up, p.z], color, kind]) }
      for (let s = -a.half; s <= a.half + 1; s += 60) for (const e of [-1, 1]) lamp(e * (W / 2 + 2), s, [1, 0.93, 0.78])
      for (let e = -W / 2; e <= W / 2 + 0.1; e += W / 8) { lamp(e, -a.half - 3, [0.1, 1, 0.25]); lamp(e, a.half + 3, [1, 0.08, 0.05]) }
      if (!a.shelf) for (let i = 1; i <= 9; i++) for (const e of i % 3 === 0 ? [-9, -4.5, 0, 4.5, 9] : [0]) lamp(e, -a.half - i * 60, [1, 0.97, 0.9], e === 0 ? i : 0, 1 + i * 0.4)
      const first = lamps.length
      for (let i = 0; i < 4; i++) lamp(-(W / 2 + 14 + i * 8), -a.half + Math.min(300, L * 0.25), [1, 1, 1], 0, 1)
      this.papi.push({ airport: a, first, at: put(-(W / 2 + 26), -a.half + Math.min(300, L * 0.25)) })
    }

    // ---- assemble
    if (blocks.length) {
      const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0)
      const tint = new THREE.InstancedBufferAttribute(new Float32Array(blocks.length * 4), 4); geo.setAttribute('aTint', tint)
      const mesh = new THREE.InstancedMesh(geo, this.blockMat, blocks.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color()
      blocks.forEach((b, i) => { m.compose(new THREE.Vector3(b.x, b.y, b.z), q.setFromAxisAngle(up, b.ry), new THREE.Vector3(b.w, b.h, b.d)); mesh.setMatrixAt(i, m); c.set(b.tint).convertSRGBToLinear().multiplyScalar(0.62); tint.setXYZW(i, c.r, c.g, c.b, b.sd) })
      mesh.frustumCulled = false; this.add(mesh)
    }
    if (solids.length) { const g = mergeGeometries(solids.map(s => { const n = s.index ? s.toNonIndexed() : s; n.deleteAttribute('uv'); return n })); solids.forEach(s => s.dispose()); const mesh = new THREE.Mesh(g, this.solidMat); mesh.frustumCulled = false; this.add(mesh) }
    if (paved.length) { const g = mergeGeometries(paved); paved.forEach(s => s.dispose()); const mesh = new THREE.Mesh(g, this.pavedMat); mesh.frustumCulled = false; mesh.renderOrder = -4; this.add(mesh) }
    const g = new THREE.BufferGeometry(), pos = new Float32Array(lamps.length * 3), lamp = new Float32Array(lamps.length * 4)
    lamps.forEach((l, i) => { pos.set(l[0], i * 3); lamp.set([...l[1], l[2]], i * 4) })
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); this.lampAttr = new THREE.BufferAttribute(lamp, 4); g.setAttribute('aLamp', this.lampAttr)
    const pts = new THREE.Points(g, this.lightMat); pts.frustumCulled = false; pts.renderOrder = 6; this.add(pts)
    this.blocks = blocks.length
  }
  add(m) { this.group.add(m); this.made.push(m) }

  /** The four slope lights show white when you are high and red when you are low. */
  update(cam, px) {
    this.lightMat.uniforms.uPx.value = px
    for (const p of this.papi) {
      const a = p.airport, d = Math.hypot(cam.x - p.at.x, cam.z - p.at.z), ang = Math.atan2(cam.y - a.elev, d) / D
      for (let i = 0; i < 4; i++) { const white = ang > a.approach.glide + (i - 1.5) * 0.4; this.lampAttr.setXYZ(p.first + i, 1, white ? 1 : 0.06, white ? 1 : 0.04) }
    }
    if (this.papi.length) this.lampAttr.needsUpdate = true
  }

  dispose() { this.clear(); this.blockMat.dispose(); this.solidMat.dispose(); this.pavedMat.dispose(); this.lightMat.dispose() }
}
