// The four arenas and everything behind them.
import * as THREE from 'three'
import { Builder, litMaterial, light, rgb, mix, seeded, sphere, capsule, box, cone, cyl, torus, rock } from './gfx.js'

const PI = Math.PI
export const THEMES = {
  meadow: { sky: ['#1f6fd0', '#7cc8f5', '#ffe9c2'], sun: '#fff4cf', sunAt: [0.45, 0.42], light: ['#fff0cf', '#9cc4ff', '#6d6a4a', '#cdefff'], fog: '#bfe3f4', grass: ['#5cc15a', '#8fdc62', '#3f9d52'], rock: ['#9a6a48', '#7d5340', '#5c3c3c'], wood: '#b98552', cloud: '#ffffff', far: '#7fb6c9' },
  harbor: { sky: ['#2b2d6e', '#d8628a', '#ffc27a'], sun: '#ffdf9a', sunAt: [-0.4, 0.13], light: ['#ffd0a0', '#8f7fd0', '#5a3a50', '#ffb0a0'], fog: '#c97a8c', grass: ['#c58a55', '#a96f45', '#8a5638'], rock: ['#8a4f3a', '#6f3b34', '#4f2a30'], wood: '#c99562', cloud: '#ffc6b4', far: '#80507a' },
  forge: { sky: ['#140b22', '#4d1f3a', '#c2492f'], sun: '#ff9a4d', sunAt: [0.1, -0.02], light: ['#ffb37a', '#6a4f8f', '#a33a1f', '#ff7a3d'], fog: '#5a2434', grass: ['#5b4a52', '#6e5a5e', '#3d3038'], rock: ['#4a3540', '#372733', '#24182a'], wood: '#6b5560', cloud: '#6a3348', far: '#3a1a2e' },
  moon: { sky: ['#140c3a', '#4a2a7a', '#d87aa8'], sun: '#fff0f8', sunAt: [0.4, 0.4], light: ['#ffe0f0', '#8a7ae0', '#3a2a58', '#ffb8e0'], fog: '#5a3a7a', grass: ['#4f9c86', '#78c4a0', '#386f70'], rock: ['#6a4a78', '#533a66', '#3a2a50'], wood: '#c4485a', cloud: '#b890d0', far: '#4a2f70' },
  works: { sky: ['#2a4a6a', '#e09a5a', '#ffe2a8'], sun: '#fff2c0', sunAt: [-0.3, 0.25], light: ['#ffe2b0', '#90a8d0', '#6a4a30', '#ffd890'], fog: '#d8a878', grass: ['#c59a4a', '#e0b860', '#9a7030'], rock: ['#8a6438', '#70502e', '#523a24'], wood: '#d0a050', cloud: '#ffe8c8', far: '#8a6a58' },
  frost: { sky: ['#060c2a', '#122a55', '#3d6f8f'], sun: '#dff4ff', sunAt: [-0.45, 0.45], light: ['#d5ecff', '#5f7fd0', '#27405f', '#9fffe0'], fog: '#2a4a6e', grass: ['#e9f7ff', '#c4e4fb', '#9fcdf0'], rock: ['#7fa8d0', '#57769f', '#3a4f7a'], wood: '#a8d8f5', cloud: '#7590c0', far: '#2c4a78' },
}

function skyMesh(t, theme) {
  const mat = new THREE.ShaderMaterial({
    depthWrite: false, depthTest: false,
    uniforms: { uTop: { value: rgb(t.sky[0]) }, uMid: { value: rgb(t.sky[1]) }, uLow: { value: rgb(t.sky[2]) }, uSunCol: { value: rgb(t.sun) }, uSunAt: { value: new THREE.Vector2(...t.sunAt) }, uTime: light.uTime, uAspect: { value: 1.7 }, uShift: { value: new THREE.Vector2() }, uKind: { value: { meadow: 0, harbor: 1, forge: 2, frost: 3, moon: 4, works: 1 }[theme] } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = position.xy; gl_Position = vec4(position.xy, 0.999, 1.0); }',
    fragmentShader: `
      uniform vec3 uTop, uMid, uLow, uSunCol; uniform vec2 uSunAt, uShift; uniform float uTime, uAspect; uniform int uKind; varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      void main() {
        vec2 p = vec2(vUv.x * uAspect, vUv.y) + uShift * vec2(0.4, 0.4);
        float h = clamp(p.y * 0.62 + 0.42, 0.0, 1.0);
        vec3 c = h < 0.5 ? mix(uLow, uMid, smoothstep(0.08, 0.5, h)) : mix(uMid, uTop, smoothstep(0.5, 1.0, h));
        vec2 sp = p - vec2(uSunAt.x * uAspect, uSunAt.y);
        float d = length(sp);
        if (uKind == 0 || uKind == 1) {
          float ray = sin(atan(sp.y, sp.x) * 11.0 + uTime * 0.12) * sin(atan(sp.y, sp.x) * 7.0 - uTime * 0.09);
          c += uSunCol * max(ray, 0.0) * 0.09 * smoothstep(1.6, 0.1, d);
        }
        c = mix(c, uSunCol, smoothstep(0.115, 0.1, d) * (uKind == 2 ? 0.35 : 1.0));
        c += uSunCol * exp(-d * 3.2) * 0.42;
        if (uKind == 3) {
          if (uKind == 3 && d < 0.1) c -= vec3(0.12, 0.1, 0.05) * smoothstep(0.06, 0.02, length(sp - vec2(0.03, 0.02)));
          for (int i = 0; i < 3; i++) {
            float fi = float(i);
            float y = 0.3 + fi * 0.17 + sin(p.x * (1.7 + fi * 0.6) + uTime * (0.16 + fi * 0.05) + fi * 2.0) * 0.13 + sin(p.x * 4.3 - uTime * 0.23) * 0.035;
            float band = exp(-max(p.y - y, 0.0) * 5.0) * smoothstep(-0.05, 0.02, p.y - y);
            float streak = 0.6 + 0.4 * sin(p.x * 34.0 + sin(p.x * 9.0 + uTime) * 3.0);
            c += mix(vec3(0.1, 0.95, 0.6), vec3(0.55, 0.3, 0.95), fi * 0.5) * band * streak * 0.3;
          }
        }
        if (uKind >= 2) {
          // stars
          vec2 g = floor(p * 70.0); float r = hash(g);
          if (r > 0.985) c += vec3(0.9) * smoothstep(0.35, 0.0, length(fract(p * 70.0) - 0.5)) * (0.55 + 0.45 * sin(uTime * 2.0 + r * 900.0)) * smoothstep(-0.1, 0.4, p.y);
        }
        c += (hash(vUv * 731.0) - 0.5) / 180.0;
        gl_FragColor = vec4(c, 1.0);
      }`,
  })
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat)
  m.frustumCulled = false; m.renderOrder = -10
  return m
}

/** Soft painted clouds: many quads, one draw call, drifting in the vertex shader. */
function cloudLayer(rand, color, n, band) {
  const centers = [], corners = [], seeds = [], idx = []
  for (let i = 0; i < n; i++) {
    const x = (rand() - 0.5) * 130, y = band[0] + rand() * (band[1] - band[0]), z = -30 - rand() * 45, s = 4 + rand() * 7, seed = rand() * 100
    for (let j = 0; j < 5; j++) {
      const k = s * (j === 2 ? 1 : 0.5 + rand() * 0.3), ox = (j - 2) * s * 0.55, oy = j === 2 ? s * 0.12 : 0, base = centers.length / 3
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { centers.push(x + ox, y + oy, z + j * 0.01); corners.push(u * k, v * k * 0.62); seeds.push(seed + j) }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(centers, 3))
  g.setAttribute('corner', new THREE.Float32BufferAttribute(corners, 2))
  g.setAttribute('seed', new THREE.Float32BufferAttribute(seeds, 1))
  g.setIndex(idx)
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uCol: { value: rgb(color) }, uTime: light.uTime },
    vertexShader: `attribute vec2 corner; attribute float seed; uniform float uTime; varying vec2 vC; varying float vS;
      void main() { vec3 c = position; c.x = mod(c.x + uTime * 0.6 + 70.0, 140.0) - 70.0; vC = corner / max(abs(corner.x), 0.001) * 1.0; vC = vec2(sign(corner.x), sign(corner.y)); vS = seed;
        vec4 mv = modelViewMatrix * vec4(c, 1.0); mv.xy += corner; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uCol; varying vec2 vC; varying float vS;
      void main() { float a = atan(vC.y, vC.x); float r = length(vC) * (1.0 + 0.09 * sin(a * 5.0 + vS) + 0.06 * sin(a * 9.0 - vS));
        float al = smoothstep(1.0, 0.55, r) * smoothstep(-0.75, -0.25, vC.y); vec3 col = uCol * (0.86 + 0.14 * smoothstep(-0.6, 0.8, vC.y)); gl_FragColor = vec4(col, al * 0.8); }`,
  }))
  m.frustumCulled = false; m.renderOrder = -5
  return m
}

/** A floating island: flat top, rocky keel. Built ring by ring so it has proper facets. */
function island(b, cx, cy, w, depth, deep, t, rand, o = {}) {
  const SEG = Math.max(18, Math.round(w * 2.6))
  const levels = [[0, 1], [-0.28, 1.035], [-0.55, 0.97], [-deep * 0.3, 0.84], [-deep * 0.6, 0.55], [-deep * 0.85, 0.3], [-deep, 0.04]]
  const cols = o.cols || [t.grass[0], t.grass[2], t.rock[0], t.rock[0], t.rock[1], t.rock[2]]
  const cz = o.z ?? -0.5
  const rings = levels.map(([y, s], li) => {
    const ring = []
    for (let i = 0; i < SEG; i++) {
      const a = i / SEG * PI * 2, c = Math.cos(a), sn = Math.sin(a)
      const jit = li > 1 ? 1 + (rand() - 0.5) * 0.24 : 1
      // A squared-off outline, so the walkable top matches where feet can stand.
      const ex = Math.sign(c) * Math.abs(c) ** 0.45, ez = Math.sign(sn) * Math.abs(sn) ** 0.6
      ring.push([cx + ex * w / 2 * s * jit, cy + y + (li > 2 ? (rand() - 0.5) * deep * 0.09 : 0), cz + ez * depth / 2 * s * jit])
    }
    return ring
  })
  const tri = (a, c, d, color) => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...c, ...d], 3))
    g.computeVertexNormals()
    b.add(g, color)
  }
  const shade = col => mix(col, rand() < 0.5 ? '#000000' : '#ffffff', rand() * 0.09)
  for (let l = 0; l < rings.length - 1; l++) for (let i = 0; i < SEG; i++) {
    const j = (i + 1) % SEG, col = shade(cols[l])
    tri(rings[l][i], rings[l][j], rings[l + 1][j], col); tri(rings[l][i], rings[l + 1][j], rings[l + 1][i], col)
  }
  const top = rings[0], mid = top.map(p => [cx + (p[0] - cx) * 0.6, cy + 0.005, cz + (p[2] - cz) * 0.55])
  for (let i = 0; i < SEG; i++) {
    const j = (i + 1) % SEG
    tri(top[i], mid[i], mid[j], shade(t.grass[0])); tri(top[i], mid[j], top[j], shade(t.grass[0]))
    tri(mid[i], [cx, cy + 0.01, cz], mid[j], shade(mix(t.grass[0], t.grass[1], 0.35)))
  }
}

function tree(b, x, y, z, s, rand, leaf, trunk = '#8a5a3c') {
  b.add(cyl(0.13 * s, 0.24 * s, 1.5 * s, 8), trunk, { p: [x, y + 0.75 * s, z], shade: 0.3 })
  for (const [dx, dy, dz, r] of [[0, 2.1, 0, 0.85], [-0.6, 1.7, 0.1, 0.6], [0.62, 1.8, -0.1, 0.62], [0.1, 2.7, 0.1, 0.55]]) {
    b.add(rock(r * s, 1, rand, 0.1), mix(leaf, '#ffffff', rand() * 0.14), { p: [x + dx * s, y + dy * s, z + dz * s], flat: true, sway: v => v * 0.55, shade: 0.28 })
  }
}

function pine(b, x, y, z, s, rand) {
  b.add(cyl(0.12 * s, 0.18 * s, 0.6 * s, 7), '#4a3550', { p: [x, y + 0.3 * s, z] })
  for (let i = 0; i < 4; i++) {
    b.add(cone((0.95 - i * 0.18) * s, 0.9 * s, 9), '#2f6a75', { p: [x, y + (0.85 + i * 0.5) * s, z], flat: true, sway: v => v * 0.25, shade: 0.25 })
    b.add(cone((0.5 - i * 0.09) * s, 0.45 * s, 9), '#eaf8ff', { p: [x, y + (1.1 + i * 0.5) * s, z], flat: true, sway: v => v * 0.25 })
  }
}

function crystal(b, x, y, z, s, color, rot) {
  b.add(new THREE.OctahedronGeometry(s), color, { p: [x, y, z], s: [0.45, 1.5, 0.45], r: [0, 0, rot], glow: 0.75, flat: true })
}

function flag(b, x, y, z, color) {
  b.add(cyl(0.05, 0.05, 2.4, 6), '#e8d8c0', { p: [x, y + 1.2, z] })
  b.add(new THREE.PlaneGeometry(1.1, 0.6, 6, 2), color, { p: [x + 0.6, y + 2.05, z], sway: 0.8, glow: 0.25 })
  b.add(sphere(0.1), '#ffd45a', { p: [x, y + 2.45, z], glow: 0.3 })
}

function bunting(b, ax, ay, bx, by, z, colors) {
  const n = 12
  for (let i = 0; i <= n; i++) {
    const k = i / n, x = ax + (bx - ax) * k, y = ay + (by - ay) * k - Math.sin(k * PI) * 0.7
    b.add(cone(0.16, 0.34, 3), colors[i % colors.length], { p: [x, y - 0.16, z], r: [PI, 0, 0], sway: v => (1 - v) * 0.5, glow: 0.25 })
    if (i < n) { const k2 = (i + 1) / n, x2 = ax + (bx - ax) * k2, y2 = ay + (by - ay) * k2 - Math.sin(k2 * PI) * 0.7; b.add(box(Math.hypot(x2 - x, y2 - y), 0.025, 0.025), '#5a4050', { p: [(x + x2) / 2, (y + y2) / 2, z], r: [0, 0, Math.atan2(y2 - y, x2 - x)] }) }
  }
}

function grass(b, cx, cy, w, z0, z1, n, rand, t) {
  for (let i = 0; i < n; i++) {
    const x = cx + (rand() - 0.5) * w * 0.94, z = z0 + rand() * (z1 - z0), h = 0.14 + rand() * 0.22
    b.add(cone(0.045, h, 3), mix(t.grass[1], t.grass[2], rand() * 0.6), { p: [x, cy + h / 2 - 0.01, z], r: [(rand() - 0.5) * 0.5, rand() * 3, (rand() - 0.5) * 0.6], sway: v => v * 0.7 })
    if (i % 11 === 0) b.add(sphere(0.065, 6, 4), ['#ffffff', '#ffd45a', '#ff8fc0', '#b9a0ff'][rand() * 4 | 0], { p: [x + 0.1, cy + h * 0.8, z], glow: 0.35, sway: 0.3 })
  }
}

/** Animated flat surface: water, lava or a waterfall. */
function liquid(w, h, a, c, speed, mode) {
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h, 1, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: mode !== 2, side: THREE.DoubleSide,
    uniforms: { uA: { value: rgb(a) }, uB: { value: rgb(c) }, uTime: light.uTime, uFog: light.uFog, uS: { value: speed }, uMode: { value: mode }, uSize: { value: new THREE.Vector2(w, h) } },
    vertexShader: 'varying vec2 vUv; varying float vD; void main() { vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform vec3 uA, uB, uFog; uniform float uTime, uS; uniform int uMode; uniform vec2 uSize; varying vec2 vUv; varying float vD;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y); }
      void main() {
        if (uMode == 2) {
          vec2 q = vec2(vUv.x * uSize.x * 3.0, vUv.y * uSize.y * 0.5 + uTime * uS);
          float n = noise(q) * 0.65 + noise(q * vec2(2.3, 1.7) + 4.0) * 0.35;
          float edge = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x);
          gl_FragColor = vec4(mix(uA, uB, smoothstep(0.45, 0.75, n)), edge * smoothstep(0.0, 0.45, vUv.y) * (0.55 + 0.45 * n));
          return;
        }
        vec2 q = vUv * uSize * 0.16;
        float n = noise(q + vec2(uTime * uS, uTime * uS * 0.4)) * 0.6 + noise(q * 2.7 - vec2(uTime * uS * 1.3, 0.0)) * 0.4;
        float line = uMode == 1 ? smoothstep(0.42, 0.62, n) : smoothstep(0.06, 0.0, abs(n - 0.52));
        vec3 col = mix(uA, uB, line);
        col = mix(col, uFog, smoothstep(45.0, 110.0, vD));
        gl_FragColor = vec4(col, 1.0);
      }`,
  }))
}

function farScenery(theme, t, rand) {
  const b = new Builder()
  if (theme === 'meadow' || theme === 'frost') {
    for (const [x, y, z, w] of [[-30, -2, -38, 12], [27, 4, -46, 14], [-14, 12, -62, 10], [42, -8, -55, 16], [8, -12, -40, 7]]) {
      island(b, x, y, w, w * 0.6, w * 0.65, t, rand, { z, cols: [t.grass[0], t.grass[2], t.rock[0], t.rock[0], t.rock[1], t.rock[2]] })
      for (let i = 0; i < 4; i++) (theme === 'frost' ? pine : (bb, px, py, pz, s, r) => tree(bb, px, py, pz, s, r, t.grass[0]))(b, x + (rand() - 0.5) * w * 0.7, y, z + (rand() - 0.5) * w * 0.3, 0.9 + rand(), rand)
    }
    if (theme === 'frost') {
      b.add(box(2.4, 8, 2.4), '#5a6fa8', { p: [27, 8, -47] }); b.add(cone(2.3, 3.4, 4), '#dff1ff', { p: [27, 13.7, -47], r: [0, PI / 4, 0], flat: true })
      b.add(sphere(0.9), '#ffd97a', { p: [27, 9.6, -45.7], s: [1, 1.2, 0.4], glow: 1 })
    } else {
      // A windmill on the right-hand island.
      b.add(cyl(1, 1.6, 5, 8), '#f4e6cf', { p: [27, 6.5, -46], flat: true }); b.add(cone(1.5, 1.8, 8), '#d8584a', { p: [27, 9.9, -46], flat: true })
    }
  } else if (theme === 'harbor') {
    for (let i = 0; i < 16; i++) { const x = -60 + i * 8 + rand() * 4, h = 3 + rand() * 9; b.add(box(3 + rand() * 3, h, 3), '#6a3f6e', { p: [x, -13 + h / 2, -55] }); b.add(cone(2.8, 2.2, 4), '#8a4a66', { p: [x, -13 + h + 1, -55], r: [0, PI / 4, 0], flat: true }); for (let k = 0; k < 3; k++) b.add(box(0.5, 0.7, 0.1), '#ffd27a', { p: [x + (rand() - 0.5) * 2, -12.2 + rand() * (h - 1), -53.4], glow: 1 }) }
    b.add(cyl(1.1, 1.8, 15, 10), '#f2d8d0', { p: [34, -6, -44] }); for (const y of [-8, -3]) b.add(cyl(1.5, 1.6, 1.4, 10), '#c9485a', { p: [34, y, -44] }); b.add(sphere(1.1), '#fff2b0', { p: [34, 2.4, -44], glow: 1 }); b.add(cone(1.6, 1.8, 10), '#7a2f4a', { p: [34, 4.2, -44] })
  } else if (theme === 'moon') {
    for (const [x, y, z, w] of [[-28, 0, -42, 11], [30, 6, -52, 13], [6, -11, -40, 8]]) {
      island(b, x, y, w, w * 0.6, w * 0.6, t, rand, { z })
      for (let i = 0; i < 3; i++) tree(b, x + (rand() - 0.5) * w * 0.7, y, z, 1 + rand(), rand, '#ff9ec8', '#5a3a50')
    }
    // A tall pagoda-like lantern tower.
    for (let i = 0; i < 4; i++) { b.add(box(5 - i, 2.2, 3), '#7a3a5a', { p: [-28, 1.2 + i * 2.8, -44] }); b.add(cone(4.2 - i * 0.7, 1.1, 4), '#2a2050', { p: [-28, 2.8 + i * 2.8, -44], r: [0, PI / 4, 0], flat: true }); b.add(box(1, 1, 0.1), '#ffd97a', { p: [-28, 1.2 + i * 2.8, -42.4], glow: 1 }) }
  } else if (theme === 'works') {
    for (const [x, y, z, r] of [[-26, 2, -40, 8], [24, -3, -38, 6], [33, 12, -55, 9], [-8, -15, -44, 10]]) {
      b.add(torus(r, r * 0.16, 6, 28), '#a87838', { p: [x, y, z], flat: true })
      for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; b.add(box(r * 0.3, r * 0.34, r * 0.3), '#a87838', { p: [x + Math.cos(a) * r * 1.2, y + Math.sin(a) * r * 1.2, z], r: [0, 0, a] }) }
      for (let i = 0; i < 3; i++) b.add(box(r * 1.9, r * 0.16, r * 0.14), '#8a6030', { p: [x, y, z], r: [0, 0, i * PI / 3] })
    }
    b.add(box(6, 34, 5), '#8a5a48', { p: [16, -4, -58] }); b.add(cyl(2.4, 2.4, 0.4, 24), '#fff2d0', { p: [16, 8, -55.2], r: [PI / 2, 0, 0], glow: 0.7 }); b.add(box(0.22, 1.9, 0.2), '#3a2a30', { p: [16, 8.8, -54.8] }); b.add(box(1.4, 0.24, 0.2), '#3a2a30', { p: [16.6, 8, -54.8] }); b.add(cone(4.6, 6, 4), '#4a6a70', { p: [16, 16, -58], r: [0, PI / 4, 0], flat: true })
  } else {
    for (let i = 0; i < 11; i++) { const x = -55 + i * 11 + rand() * 5, h = 8 + rand() * 18; b.add(cone(5 + rand() * 4, h, 6), '#2b1630', { p: [x, -16 + h / 2, -50 - rand() * 15], flat: true }) }
    for (const x of [-26, 29]) { b.add(cyl(2, 2.6, 16, 9), '#3b2436', { p: [x, -5, -36], flat: true }); b.add(torus(2.05, 0.35, 6, 18), '#ff8a3d', { p: [x, 3, -36], r: [PI / 2, 0, 0], glow: 1 }) }
  }
  return b.mesh(litMaterial({ rim: 0.15, spec: 0 }))
}

function platformMesh(p, theme, t, rand, mat) {
  const b = new Builder(), w = p.w
  if (theme === 'meadow') {
    b.add(box(w, 0.22, 1.7), t.wood, { p: [0, -0.2, -0.2] })
    for (let i = 0; i < Math.round(w * 1.6); i++) b.add(box(0.56, 0.14, 1.85), mix(t.wood, i % 2 ? '#fff2d0' : '#6a4028', 0.18), { p: [-w / 2 + 0.33 + i * (w - 0.66) / Math.max(1, Math.round(w * 1.6) - 1), -0.07, -0.2] })
    b.add(box(w, 0.1, 0.1), '#7a4f34', { p: [0, -0.24, 0.72] })
    for (const x of [-w / 2 + 0.3, w / 2 - 0.3]) { b.add(rock(0.32, 0, rand), t.rock[0], { p: [x, -0.45, -0.2], flat: true }); crystal(b, x, -0.9, -0.2, 0.3, '#8ff4ff', (rand() - 0.5) * 0.5) }
    grass(b, 0, -0.02, w, -1.1, -0.75, Math.round(w * 4), rand, t)
  } else if (theme === 'harbor') {
    b.add(box(w, 0.3, 1.7), t.wood, { p: [0, -0.15, -0.2] })
    b.add(box(w + 0.15, 0.1, 1.85), '#ffd45a', { p: [0, -0.27, -0.2] })
    for (let i = 1; i < w * 2; i++) b.add(box(0.03, 0.31, 1.71), '#7a4a30', { p: [-w / 2 + i * 0.5, -0.149, -0.2] })
    for (const x of [-w / 2 + 0.4, w / 2 - 0.4]) { b.add(sphere(0.34), '#d8584a', { p: [x, -0.75, -0.2], s: [1, 1.15, 1] }); b.add(torus(0.34, 0.04), '#fff0d0', { p: [x, -0.75, -0.2], r: [PI / 2, 0, 0] }); b.add(sphere(0.1), '#ffdf80', { p: [x, -1.2, -0.2], glow: 1 }) }
  } else if (theme === 'forge') {
    b.add(box(w, 0.3, 1.7), '#4c4250', { p: [0, -0.15, -0.2] })
    b.add(box(w + 0.05, 0.07, 1.76), '#ff8a3d', { p: [0, -0.24, -0.2], glow: 1 })
    for (let i = 0; i < w * 2; i++) b.add(sphere(0.05, 6, 4), '#b9a8b0', { p: [-w / 2 + 0.25 + i * 0.5, -0.1, 0.66] })
    for (const x of [-w / 2 + 0.5, 0, w / 2 - 0.5]) b.add(cone(0.3, 0.7, 5), t.rock[1], { p: [x, -0.62, -0.2], r: [PI, 0, 0], flat: true })
  } else if (theme === 'moon') {
    b.add(box(w, 0.24, 1.7), t.wood, { p: [0, -0.12, -0.2] })
    b.add(box(w + 0.4, 0.1, 1.85), '#2a2050', { p: [0, -0.28, -0.2] })
    for (const x of [-w / 2 + 0.3, w / 2 - 0.3]) { b.add(cyl(0.02, 0.02, 0.5, 5), '#2a2050', { p: [x, -0.55, 0.3] }); b.add(sphere(0.28), '#ffb05a', { p: [x, -1, 0.3], s: [1, 1.2, 1], glow: 0.9 }) }
  } else if (theme === 'works') {
    b.add(box(w, 0.28, 1.7), '#b8863a', { p: [0, -0.14, -0.2] })
    for (let i = 0; i < w * 2; i++) b.add(sphere(0.06, 6, 4), '#ffe2a0', { p: [-w / 2 + 0.25 + i * 0.5, -0.14, 0.66] })
    for (const x of [-w / 2 + 0.7, w / 2 - 0.7]) { b.add(torus(0.42, 0.1, 6, 16), '#8a6030', { p: [x, -0.72, -0.2], flat: true }); for (let i = 0; i < 6; i++) b.add(box(0.18, 0.18, 0.18), '#8a6030', { p: [x + Math.cos(i) * 0.56, -0.72 + Math.sin(i) * 0.56, -0.2], r: [0, 0, i] }) }
  } else {
    b.add(box(w, 0.3, 1.7), t.wood, { p: [0, -0.15, -0.2] })
    b.add(box(w + 0.1, 0.09, 1.8), '#ffffff', { p: [0, -0.035, -0.2] })
    for (let i = 0; i < w * 2.4; i++) { const h = 0.2 + rand() * 0.55; b.add(cone(0.09, h, 5), '#cdeeff', { p: [-w / 2 + 0.2 + i * 0.42, -0.3 - h / 2, 0.5 - rand()], r: [PI, 0, 0], glow: 0.35, flat: true }) }
  }
  return b.mesh(mat)
}

/** Builds one arena. platforms come from the running match, so moving ones stay in step. */
export function buildStage(stage, platforms) {
  const theme = stage.theme, t = THEMES[theme], rand = seeded(theme.length * 977 + 13)
  const root = new THREE.Group()
  light.uSunCol.value = rgb(t.light[0]); light.uSky.value = rgb(t.light[1]); light.uGround.value = rgb(t.light[2]); light.uRim.value = rgb(t.light[3]); light.uFog.value = rgb(t.fog)
  light.uSun.value.set(t.sunAt[0] > 0 ? 0.5 : -0.5, 0.72, 0.48).normalize()

  const sky = skyMesh(t, theme); root.add(sky)
  root.add(farScenery(theme, t, rand))
  const clouds = cloudLayer(rand, t.cloud, theme === 'forge' ? 7 : 12, theme === 'frost' ? [-24, -6] : [-20, 18]); root.add(clouds)
  const low = cloudLayer(rand, t.cloud, 8, [-17, -12]); low.position.z = 20; root.add(low)

  const mat = litMaterial({ rim: 0.28, spec: 0.06 })
  const main = new Builder(), decor = new Builder()
  const flyers = []
  const solids = stage.platforms.filter(p => p.solid)

  for (const p of solids) {
    const deep = p.w > 12 ? 7 : 5.4
    if (theme === 'harbor') {
      // The skyship: deck, hull, masts and sails.
      island(main, p.x, p.y, p.w, 4.6, 4.6, t, rand, { z: -0.8, cols: ['#ffd45a', '#a5663f', '#8a4f3a', '#7a4436', '#66372f', '#4f2a30'] })
      for (let i = 0; i < p.w; i++) main.add(box(0.04, 0.02, 4), '#6d4030', { p: [p.x - p.w / 2 + 0.6 + i, p.y + 0.02, -0.8] })
      for (let i = 0; i < 9; i++) { const x = p.x - 5.6 + i * 1.4; main.add(torus(0.3, 0.07), '#ffd45a', { p: [x, p.y - 1, 1.45], glow: 0.2 }); main.add(sphere(0.24), '#ffe9a8', { p: [x, p.y - 1, 1.38], s: [1, 1, 0.3], glow: 1 }) }
      for (const x of [-3.8, 3.2]) {
        decor.add(cyl(0.14, 0.2, 9, 8), '#8a5a3c', { p: [x, 4.5, -2.6] })
        decor.add(box(4.6, 0.14, 0.14), '#8a5a3c', { p: [x, 8, -2.5] }); decor.add(box(3.8, 0.12, 0.12), '#8a5a3c', { p: [x, 3.6, -2.5] })
        const sail = new THREE.PlaneGeometry(4.2, 4.3, 8, 6), sp = sail.attributes.position
        for (let i = 0; i < sp.count; i++) sp.setZ(i, Math.cos(sp.getX(i) / 4.2 * PI) * Math.cos(sp.getY(i) / 4.3 * PI) * 0.9)
        sail.computeVertexNormals()
        decor.add(sail, '#f8e2c8', { p: [x, 5.8, -2.8], sway: v => Math.sin(v * PI) * 0.6 })
        flag(decor, x, 8, -2.6, '#d8584a')
      }
      bunting(decor, -7.6, 2.4, 0, 6.8, -2.4, ['#ffd45a', '#ff7a8a', '#7ad8d0']); bunting(decor, 0, 6.8, 7.6, 2.4, -2.4, ['#ffd45a', '#ff7a8a', '#7ad8d0'])
      for (const x of [-7, 6.4]) { decor.add(cyl(0.5, 0.5, 0.9, 12), '#a5663f', { p: [x, 0.45, -2.2] }); decor.add(torus(0.51, 0.04), '#4a3040', { p: [x, 0.65, -2.2], r: [PI / 2, 0, 0] }) }
    } else {
      island(main, p.x, p.y, p.w, 5, deep, t, rand, { z: -0.7 })
      for (let i = 0; i < p.w * 1.3; i++) main.add(rock(0.2 + rand() * 0.42, 0, rand), t.rock[rand() * 3 | 0], { p: [p.x + (rand() - 0.5) * p.w * 0.85, p.y - 0.9 - rand() * 2.4, 1.5 - rand() * 0.7], flat: true })
    }
    if (theme === 'meadow') {
      grass(decor, p.x, p.y, p.w, -2.9, -0.9, 190, rand, t); grass(decor, p.x, p.y, p.w, 1.1, 1.6, 60, rand, t)
      tree(decor, p.x - p.w * 0.36, p.y, -2.3, 1.35, rand, '#4fb55a'); tree(decor, p.x + p.w * 0.33, p.y, -2.5, 1.05, rand, '#6cc85c'); tree(decor, p.x + p.w * 0.43, p.y, -2.0, 0.6, rand, '#ff9ec4')
      for (let i = 0; i < 7; i++) decor.add(rock(0.2 + rand() * 0.3, 0, rand), '#a9a6b8', { p: [p.x + (rand() - 0.5) * p.w * 0.85, p.y + 0.08, -1.6 - rand()], flat: true })
      // Standing stones around a glowing keystone.
      for (const [x, h] of [[-1.5, 2.1], [1.5, 2.1]]) decor.add(box(0.6, h, 0.6), '#a9a6b8', { p: [p.x + x, p.y + h / 2, -2.6], r: [0, 0.3, x * 0.03], shade: 0.3 })
      decor.add(box(3.9, 0.5, 0.7), '#b9b6c8', { p: [p.x, p.y + 2.3, -2.6] }); crystal(decor, p.x, p.y + 1.15, -2.6, 0.55, '#8ff4ff', 0)
      bunting(decor, p.x - p.w * 0.36, p.y + 2.6, p.x - 1.5, p.y + 2.2, -2.4, ['#ff7a59', '#ffd45a', '#7a5cff'])
    } else if (theme === 'forge') {
      for (let i = 0; i < 10; i++) { const x = p.x + (rand() - 0.5) * p.w * 0.85; decor.add(rock(0.3 + rand() * 0.45, 0, rand), t.rock[1], { p: [x, p.y + 0.15, -1.8 - rand()], flat: true }); if (i % 3 === 0) crystal(decor, x, p.y + 0.75, -1.9, 0.38, '#ff9a3d', (rand() - 0.5)) }
      for (let i = 0; i < 14; i++) main.add(box(0.06, 0.4 + rand() * 1.4, 0.06), '#ff7a2d', { p: [p.x + (rand() - 0.5) * p.w * 0.8, p.y - 1 - rand() * 1.5, 1.45], r: [0, 0, (rand() - 0.5) * 1.4], glow: 1 })
      // The vent the eruptions come from.
      decor.add(torus(0.95, 0.16, 6, 18), '#6b5560', { p: [p.x, p.y + 0.04, 0], r: [PI / 2, 0, 0], s: [1, 1, 0.5] }); decor.add(cyl(0.9, 0.9, 0.02, 18), '#ff7a2d', { p: [p.x, p.y + 0.02, 0], glow: 1 })
      decor.add(box(0.8, 3.4, 0.8), '#584858', { p: [p.x + (p.x < 0 ? -2.6 : 2.6), p.y + 1.7, -2.4] }); decor.add(box(1.1, 0.4, 1.1), '#7a6270', { p: [p.x + (p.x < 0 ? -2.6 : 2.6), p.y + 3.5, -2.4] }); decor.add(box(0.5, 0.2, 0.5), '#ffb14d', { p: [p.x + (p.x < 0 ? -2.6 : 2.6), p.y + 3.75, -2.4], glow: 1 })
    } else if (theme === 'moon') {
      grass(decor, p.x, p.y, p.w, -2.9, -0.9, 110, rand, t)
      tree(decor, p.x - p.w * 0.38, p.y, -2.4, 1.35, rand, '#ff9ec8', '#5a3a50'); tree(decor, p.x + p.w * 0.36, p.y, -2.6, 1.15, rand, '#ffb8d8', '#5a3a50')
      // A moon gate and paper lanterns.
      decor.add(torus(2.1, 0.28, 8, 30), '#c4485a', { p: [p.x, p.y + 2.1, -2.7] })
      for (const x of [-5, -3, 3, 5]) { decor.add(box(0.14, 1.3, 0.14), '#3a2a50', { p: [p.x + x, p.y + 0.65, -2.1] }); decor.add(box(0.44, 0.5, 0.44), '#ffcf7a', { p: [p.x + x, p.y + 1.5, -2.1], glow: 0.95 }); decor.add(cone(0.42, 0.28, 4), '#2a2050', { p: [p.x + x, p.y + 1.9, -2.1], r: [0, PI / 4, 0], flat: true }) }
    } else if (theme === 'works') {
      for (let i = 0; i < p.w; i++) main.add(box(0.05, 0.02, 4), '#6a4a28', { p: [p.x - p.w / 2 + 0.5 + i, p.y + 0.02, -0.7] })
      for (const [x, r] of [[-4.6, 1.3], [-1.9, 0.8], [3.9, 1.6]]) {
        decor.add(torus(r, r * 0.18, 6, 22), '#c08a3a', { p: [p.x + x, p.y + r * 1.25, -2.5], flat: true })
        for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; decor.add(box(r * 0.3, r * 0.3, 0.2), '#c08a3a', { p: [p.x + x + Math.cos(a) * r * 1.22, p.y + r * 1.25 + Math.sin(a) * r * 1.22, -2.5], r: [0, 0, a] }) }
        decor.add(cyl(r * 0.2, r * 0.2, 0.4, 10), '#ffd45a', { p: [p.x + x, p.y + r * 1.25, -2.4], r: [PI / 2, 0, 0], glow: 0.3 })
      }
      for (const x of [-6, 6]) { decor.add(cyl(0.24, 0.24, 3.2, 10), '#8a9098', { p: [p.x + x, p.y + 1.6, -2.4] }); decor.add(cyl(0.34, 0.34, 0.24, 10), '#ffd45a', { p: [p.x + x, p.y + 3.2, -2.4] }) }
    } else if (theme === 'frost') {
      pine(decor, p.x - p.w * 0.38, p.y, -2.3, 1.3, rand); pine(decor, p.x - p.w * 0.26, p.y, -2.7, 0.85, rand); pine(decor, p.x + p.w * 0.37, p.y, -2.4, 1.15, rand)
      for (let i = 0; i < 26; i++) decor.add(sphere(0.2 + rand() * 0.35, 8, 6), '#eef8ff', { p: [p.x + (rand() - 0.5) * p.w * 0.9, p.y - 0.06, -1.3 - rand() * 1.5], s: [1.5, 0.55, 1] })
      // The bell that names the spire.
      for (const x of [-1.3, 1.3]) decor.add(box(0.3, 3, 0.3), '#6a7fb0', { p: [p.x + x, p.y + 1.5, -2.5] })
      decor.add(box(3.2, 0.3, 0.4), '#6a7fb0', { p: [p.x, p.y + 3.1, -2.5] }); decor.add(cone(2, 1, 4), '#eef8ff', { p: [p.x, p.y + 3.75, -2.5], r: [0, PI / 4, 0], flat: true })
      decor.add(cyl(0.3, 0.75, 1.1, 14), '#ffcf66', { p: [p.x, p.y + 2.3, -2.5], glow: 0.35 }); decor.add(sphere(0.18), '#fff2b0', { p: [p.x, p.y + 1.65, -2.5], glow: 1 })
      for (const [x, s] of [[-6, 0.5], [5.4, 0.7], [6.2, 0.4]]) crystal(decor, p.x + x, p.y + s, -1.8, s, '#9fe8ff', 0.2)
    }
  }
  root.add(main.mesh(mat))
  if (!decor.empty) root.add(decor.mesh(litMaterial({ rim: 0.3, spec: 0.08, side: THREE.DoubleSide, fog: 0.5 })))

  // Liquids far below.
  if (theme === 'meadow') {
    for (const [x, w] of [[-6.4, 1.3], [7.1, 0.8]]) { const f = liquid(w, 11, '#8fd8ff', '#ffffff', 2.2, 2); f.position.set(x, -5.9, 1.95); root.add(f) }
  }
  if (theme === 'harbor' || theme === 'forge') {
    const sea = theme === 'harbor' ? liquid(300, 160, '#5b3f7e', '#ffb08a', 0.3, 0) : liquid(300, 160, '#7a1c1c', '#ffa53d', 0.14, 1)
    sea.rotation.x = -PI / 2; sea.position.set(0, -14, -30); root.add(sea)
  }

  const moving = platforms.filter(p => !p.solid).map(p => {
    const mesh = platformMesh(p, theme, t, rand, mat)
    mesh.position.set(p.x, p.y, 0); root.add(mesh)
    return { p, mesh }
  })

  // Birds, or the windmill's sails.
  const bird = new Builder()
  for (const s of [-1, 1]) bird.add(cone(0.14, 0.9, 3), theme === 'forge' ? '#1a0c18' : '#ffffff', { p: [0, 0, s * 0.45], r: [s * PI / 2, 0, 0], s: [1, 1, 0.3] })
  const birdGeo = bird.build(), birdMat = litMaterial({ rim: 0 })
  for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(birdGeo, birdMat); root.add(m); flyers.push({ m, x: rand() * 60, y: 6 + rand() * 9, z: -14 - rand() * 14, s: 1.4 + rand() * 1.4, ph: rand() * 9 }) }
  let mill = null
  if (theme === 'meadow') {
    const b = new Builder()
    for (let i = 0; i < 4; i++) b.add(box(0.7, 3.6, 0.1), '#fff3df', { p: [Math.sin(i * PI / 2) * 2, Math.cos(i * PI / 2) * 2, 0], r: [0, 0, -i * PI / 2] })
    mill = b.mesh(birdMat); mill.position.set(27, 8.8, -44.2); root.add(mill)
  }

  return {
    root, theme,
    /** A new match on the same arena: follow its platforms. */
    rebind(list) { const loose = list.filter(p => !p.solid); moving.forEach((m, i) => { m.p = loose[i] }) },
    update(time, dt, camera, aspect) {
      sky.material.uniforms.uAspect.value = aspect
      sky.material.uniforms.uShift.value.set(camera.position.x * 0.012, (camera.position.y - 4) * 0.014)
      for (const m of moving) m.mesh.position.set(m.p.x, m.p.y, 0)
      for (const f of flyers) {
        f.m.position.set(((f.x + time * f.s + 40) % 80) - 40, f.y + Math.sin(time * 0.7 + f.ph) * 1.2, f.z)
        f.m.rotation.x = Math.sin(time * 7 + f.ph) * 0.45
        f.m.scale.set(1, Math.max(0.2, Math.abs(Math.sin(time * 7 + f.ph))), 1)
      }
      if (mill) mill.rotation.z = time * 0.5
    },
    setDetail(level) { clouds.visible = level > 0; low.visible = level > 1; for (const f of flyers) f.m.visible = level > 1 },
  }
}
