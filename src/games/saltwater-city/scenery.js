// Turns the city plan into meshes, and runs the sky, sea, sun and street lights.
import * as THREE from 'three'
import { Builder, glowTexture } from './geo.js'
import { NX, NZ, BLOCK, ROAD, EDGE, roadX, roadZ, WEST, EAST, NORTH, SHORE } from './map.js'
import { clamp, lerp, rng } from './util.js'

const NOISE = 'float swHash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }\n'

/** With the camera fixed to the north, anything standing between it and you is cut away. */
const CUT = `if (uCut.w > 0.5 && vW.y > 2.2) {
    vec3 sight = uCut.xyz - cameraPosition; float len = length(sight); sight /= len;
    float along = dot(vW - cameraPosition, sight);
    if (along < len - 1.5 && length(vW - cameraPosition - sight * along) < 7.5) discard;
  }
`

/** Windows, shopfronts and trim drawn in the shader, so every wall stays crisp at any distance. */
function facadeMaterial(uniforms) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true })
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms)
    s.vertexShader = 'attribute vec2 aFacade; attribute float aStyle; varying vec2 vF; varying float vS; varying vec3 vW;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vF = aFacade; vS = aStyle; vW = position;')
    s.fragmentShader = 'varying vec2 vF; varying float vS; varying vec3 vW; uniform float uNight; uniform vec3 uSkyTop, uSkyLow; uniform vec4 uCut;\n' + NOISE +
      s.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
  ${CUT}
  vec3 glow = vec3(0.0);
  if (vS > -0.5) {
    int st = int(vS + 0.5);
    float far = clamp((length(vViewPosition) - 120.0) / 220.0, 0.0, 1.0);
    vec2 cs = st == 0 ? vec2(2.2, 3.5) : st == 5 ? vec2(3.6, 3.4) : st == 3 ? vec2(2.8, 3.2) : vec2(3.0, 3.3);
    vec2 id = floor(vF / cs), f = fract(vF / cs);
    float seed = swHash(id + floor(vW.xz / 23.0) * 7.0);
    float win = 0.0, frame = 0.0;
    if (st == 0) { win = step(0.05, f.x) * step(0.1, f.y); }
    else if (st == 4) { diffuseColor.rgb *= 0.82 + 0.18 * step(0.5, fract(vF.x * 1.6)); win = step(0.25, f.x) * step(f.x, 0.75) * step(0.6, f.y) * step(f.y, 0.85) * step(3.0, vF.y); }
    else if (st == 6) { diffuseColor.rgb *= 0.7 + 0.3 * step(0.35, fract(vF.x * 2.4)); }
    else {
      vec2 lo = st == 5 ? vec2(0.18, 0.2) : st == 3 ? vec2(0.12, 0.3) : vec2(0.24, 0.26);
      vec2 hi = st == 3 ? vec2(0.88, 0.76) : vec2(1.0 - lo.x, 0.8);
      win = step(lo.x, f.x) * step(f.x, hi.x) * step(lo.y, f.y) * step(f.y, hi.y);
      frame = step(lo.x - 0.05, f.x) * step(f.x, hi.x + 0.05) * step(lo.y - 0.06, f.y) * step(f.y, hi.y + 0.04) - win;
      if (st == 1) diffuseColor.rgb *= 0.86 + 0.14 * step(0.12, fract(vF.y * 3.0)) + 0.06 * swHash(floor(vec2(vF.x * 2.0, vF.y * 3.0)));
      if (st == 3) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.96), step(0.9, f.y) * 0.7);
    }
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.86, 0.8), frame * 0.75 * (1.0 - far));
    float lit = step(st == 0 ? 0.72 : 0.66, seed);
    if (vF.y < 3.6 && st != 6 && st != 5 && st != 4) { // shopfront
      float bay = fract(vF.x / 4.5);
      win = step(0.08, bay) * step(bay, 0.92) * step(0.35, vF.y) * step(vF.y, 2.9);
      lit = 1.0; seed = swHash(vec2(floor(vF.x / 4.5), floor(vW.x / 31.0)));
      diffuseColor.rgb *= 0.62;
      diffuseColor.rgb = mix(diffuseColor.rgb, 0.3 + 0.5 * vec3(seed, fract(seed * 3.7), fract(seed * 7.3)), step(3.0, vF.y) * step(vF.y, 3.4));
    }
    vec3 glass = mix(vec3(0.03, 0.05, 0.08), mix(uSkyLow, uSkyTop, f.y * 0.8 + 0.1 * seed), 0.55 + 0.25 * swHash(id * 1.7));
    if (st == 0) glass = mix(glass, diffuseColor.rgb, 0.28);
    diffuseColor.rgb = mix(diffuseColor.rgb, glass, win * (1.0 - far * 0.5));
    vec3 lamp = mix(vec3(1.0, 0.72, 0.38), vec3(0.65, 0.82, 1.0), step(0.8, fract(seed * 13.0)));
    glow = lamp * win * lit * uNight * (1.0 - far * 0.45) * (0.3 + 0.35 * swHash(id * 3.1));
    diffuseColor.rgb *= 0.86 + 0.14 * clamp(vF.y / 5.0, 0.0, 1.0); // grime near the ground
  }`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += glow;')
  }
  return m
}

/** Vertex colours with a little grain, for roads, pavements, sand and grass. */
function cutaway(m, uniforms) {
  m.onBeforeCompile = s => {
    s.uniforms.uCut = uniforms.uCut
    s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = position;')
    s.fragmentShader = 'varying vec3 vW; uniform vec4 uCut;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n  ${CUT}`)
  }
  return m
}

function groundMaterial() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true })
  m.onBeforeCompile = s => {
    s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = position;')
    s.fragmentShader = 'varying vec3 vW;\n' + NOISE + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  float near = 1.0 - clamp(length(vViewPosition) / 70.0, 0.0, 1.0);
  diffuseColor.rgb *= 1.0 + (swHash(floor(vW.xz * 7.0)) - 0.5) * 0.16 * near + (swHash(floor(vW.xz * 0.45)) - 0.5) * 0.08;`)
  }
  return m
}

function signAtlas(texts) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 2048
  const g = cv.getContext('2d')
  const r = rng(3)
  texts.forEach((t, i) => {
    const x = (i % 2) * 512, y = Math.floor(i / 2) * 64, hue = Math.floor(r() * 360)
    g.fillStyle = `hsl(${hue} 45% 13%)`; g.fillRect(x + 2, y + 2, 508, 60)
    g.strokeStyle = `hsl(${hue} 90% 66%)`; g.lineWidth = 3; g.strokeRect(x + 7, y + 7, 498, 50)
    g.fillStyle = `hsl(${(hue + 40) % 360} 95% 78%)`
    g.font = '900 36px Impact, "Arial Narrow", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
    g.fillText(t, x + 256, y + 33, 480)
  })
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

export function createScenery(scene, map) {
  const uniforms = { uNight: { value: 0 }, uSkyTop: { value: new THREE.Color() }, uSkyLow: { value: new THREE.Color() }, uCut: { value: new THREE.Vector4() } }
  const facadeMat = facadeMaterial(uniforms), groundMat = groundMaterial()
  const propMat = cutaway(new THREE.MeshLambertMaterial({ vertexColors: true }), uniforms)
  const r = rng(11)

  const CH = 3, chunks = new Map()
  const chunk = (x, z) => {
    const ci = clamp(Math.floor((x / BLOCK + NX / 2) / CH), 0, Math.ceil(NX / CH) - 1), cj = clamp(Math.floor((z / BLOCK + NZ / 2) / CH), 0, Math.ceil(NZ / CH) - 1)
    const k = ci + ',' + cj
    if (!chunks.has(k)) chunks.set(k, { facade: new Builder(true), ground: new Builder(), prop: new Builder() })
    return chunks.get(k)
  }

  // Roads and markings.
  const ASPHALT = 0x3a3d44, PAVE = 0x9a958c, KERB = 0xb9b4a8, LINE = 0xd9d4c4, YELLOW = 0xd8ae38
  for (let i = 0; i <= NX; i++) for (let j = 0; j <= NZ; j++) {
    const x = roadX(i), z = roadZ(j), g = chunk(x, z).ground
    g.flat(x - ROAD, z - ROAD, x + ROAD, z + ROAD, 0, ASPHALT)
    if (i < NX) {
      const x0 = x + ROAD, x1 = roadX(i + 1) - ROAD
      g.flat(x0, z - ROAD, x1, z + ROAD, 0, ASPHALT)
      for (const s of [-0.18, 0.18]) g.flat(x0 + 5, z + s - 0.07, x1 - 5, z + s + 0.07, 0.012, YELLOW)
      for (const s of [-ROAD + 0.5, ROAD - 0.5]) g.flat(x0 + 5, z + s - 0.06, x1 - 5, z + s + 0.06, 0.012, LINE)
      for (const cx of [x0 + 0.6, x1 - 3.2]) for (let k = -ROAD + 0.8; k < ROAD - 1; k += 1.5) g.flat(cx, z + k, cx + 2.6, z + k + 0.75, 0.014, LINE)
    }
    if (j < NZ) {
      const z0 = z + ROAD, z1 = roadZ(j + 1) - ROAD
      g.flat(x - ROAD, z0, x + ROAD, z1, 0, ASPHALT)
      for (const s of [-0.18, 0.18]) g.flat(x + s - 0.07, z0 + 5, x + s + 0.07, z1 - 5, 0.012, YELLOW)
      for (const s of [-ROAD + 0.5, ROAD - 0.5]) g.flat(x + s - 0.06, z0 + 5, x + s + 0.06, z1 - 5, 0.012, LINE)
      for (const cz of [z0 + 0.6, z1 - 3.2]) for (let k = -ROAD + 0.8; k < ROAD - 1; k += 1.5) g.flat(x + k, cz, x + k + 0.75, cz + 2.6, 0.014, LINE)
    }
  }

  // Blocks: pavement ring, ground, buildings and roof clutter.
  for (const b of map.blocks) {
    const c = chunk((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2)
    const ox0 = roadX(b.i) + ROAD, ox1 = roadX(b.i + 1) - ROAD, oz0 = roadZ(b.j) + ROAD, oz1 = roadZ(b.j + 1) - ROAD
    const g = c.ground
    for (const [a, d, e, f] of [[ox0, oz0, ox1, b.z0], [ox0, b.z1, ox1, oz1], [ox0, b.z0, b.x0, b.z1], [b.x1, b.z0, ox1, b.z1]]) g.flat(a, d, e, f, 0.06, PAVE)
    g.flat(ox0, oz0, ox1, oz0 + 0.3, 0.07, KERB); g.flat(ox0, oz1 - 0.3, ox1, oz1, 0.07, KERB)
    g.flat(ox0, oz0, ox0 + 0.3, oz1, 0.07, KERB); g.flat(ox1 - 0.3, oz0, ox1, oz1, 0.07, KERB)
    const fill = { paved: 0x77736c, grass: 0x4f7a3a, lot: 0x54545a }[b.ground]
    g.flat(b.x0, b.z0, b.x1, b.z1, 0.05, fill)
    if (b.special && b.special.park) {
      g.flat((b.x0 + b.x1) / 2 - 3, b.z0, (b.x0 + b.x1) / 2 + 3, b.z1, 0.08, 0xbfae8a)
      g.flat(b.x0, (b.z0 + b.z1) / 2 - 3, b.x1, (b.z0 + b.z1) / 2 + 3, 0.085, 0xbfae8a)
      const mx = (b.x0 + b.x1) / 2, mz = (b.z0 + b.z1) / 2
      c.prop.box(mx - 2.4, 0, mz - 2.4, mx + 2.4, 0.8, mz + 2.4, 0xc9c4b8); c.prop.box(mx - 0.5, 0.8, mz - 0.5, mx + 0.5, 4.5, mz + 0.5, 0x6f8f86)
    }
    if (b.special && b.special.lot) for (let x = b.x0 + 36; x < b.x1 - 4; x += 4) g.flat(x, b.z0 + 3, x + 0.14, b.z0 + 10, 0.07, 0xcfcab8)
    for (const q of b.boxes) {
      const roof = q.style === 5 ? 0x9c4a38 : q.style === 0 ? 0x4a525c : 0x5e5a55
      if (q.style === 6) { c.facade.box(q.x0, 0, q.z0, q.x1, q.h, q.z1, q.tint, 6); continue }
      c.facade.box(q.x0, 0, q.z0, q.x1, q.h, q.z1, q.tint, q.style, roof)
      const w = q.x1 - q.x0, d = q.z1 - q.z0
      if (q.style === 5) { // pitched roof
        const mz = (q.z0 + q.z1) / 2, top = q.h + 3, a = q.x0 - 0.5, e = q.x1 + 0.5
        c.prop.quad([a, q.h, q.z1 + 0.6], [e, q.h, q.z1 + 0.6], [e, top, mz], [a, top, mz], roof)
        c.prop.quad([e, q.h, q.z0 - 0.6], [a, q.h, q.z0 - 0.6], [a, top, mz], [e, top, mz], roof)
        for (const [x, s] of [[q.x0, 1], [q.x1, -1]]) c.prop.quad([x, q.h, mz - (d / 2) * s], [x, q.h, mz + (d / 2) * s], [x, top, mz], [x, top, mz], q.tint)
        continue
      }
      // Parapet, rooftop plant, and now and then a water tank or mast.
      const trim = q.style === 0 ? 0x2f353d : 0xd4ccbc
      for (const [a, e, f, h] of [[q.x0, q.z1 - 0.3, q.x1, q.z1], [q.x0, q.z0, q.x1, q.z0 + 0.3], [q.x0, q.z0, q.x0 + 0.3, q.z1], [q.x1 - 0.3, q.z0, q.x1, q.z1]]) c.prop.box(a, q.h, e, f, q.h + 0.7, h, trim)
      for (let k = 0; k < 3; k++) {
        const x = q.x0 + 1 + r() * Math.max(0.5, w - 4), z = q.z0 + 1 + r() * Math.max(0.5, d - 4)
        c.prop.box(x, q.h, z, x + 1 + r() * 2, q.h + 0.6 + r() * 1.4, z + 1 + r() * 2, 0x8d9196)
      }
      if (q.h < 30 && r() < 0.2) {
        const x = q.x0 + w * 0.3, z = q.z0 + d * 0.3
        for (const [dx, dz] of [[0, 0], [2, 0], [0, 2], [2, 2]]) c.prop.box(x + dx, q.h, z + dz, x + dx + 0.2, q.h + 2.2, z + dz + 0.2, 0x3b302a)
        c.prop.box(x - 0.3, q.h + 2.2, z - 0.3, x + 2.5, q.h + 4.8, z + 2.5, 0x8a5a3a, -1, 0x5a3a28)
      }
      if (q.h > 70) { const x = (q.x0 + q.x1) / 2, z = (q.z0 + q.z1) / 2; c.prop.box(x - 0.2, q.h, z - 0.2, x + 0.2, q.h + 14, z + 0.2, 0x777d85); c.prop.box(x - 0.4, q.h + 14, z - 0.4, x + 0.4, q.h + 14.8, z + 0.4, 0xff3b30) }
      // Balconies give apartment walls some depth.
      if (q.style === 3 || q.style === 1) for (let y = 7; y < q.h - 2; y += 6.6) c.prop.box(q.x0 + 2, y, q.z1, q.x1 - 2, y + 0.18, q.z1 + 0.9, trim)
    }
  }

  // Trees, lamps and street furniture.
  const trunk = (p, x, z, h, rad, color) => p.box(x - rad, 0, z - rad, x + rad, h, z + rad, color)
  for (const t of map.trees) {
    const p = chunk(t.x, t.z).prop
    if (t.palm) {
      const h = 5.5 * t.s, lean = (r() - 0.5) * 1.2
      for (let k = 0; k < 4; k++) p.box(t.x + lean * (k / 4) ** 2 - 0.2, (h * k) / 4, t.z - 0.2, t.x + lean * (k / 4) ** 2 + 0.2, (h * (k + 1)) / 4, t.z + 0.2, k % 2 ? 0x8a6a48 : 0x7b5c3d)
      const cx = t.x + lean, cy = h
      for (let f = 0; f < 7; f++) {
        const a = (f / 7) * Math.PI * 2 + t.x, dx = Math.cos(a), dz = Math.sin(a), sx = -dz * 0.45, sz = dx * 0.45
        const mid = [cx + dx * 1.5 * t.s, cy + 0.55, t.z + dz * 1.5 * t.s], tip = [cx + dx * 3 * t.s, cy - 0.7, t.z + dz * 3 * t.s]
        const col = f % 2 ? 0x3f8a46 : 0x52a052
        for (const s of [1, -1]) {
          p.quad([cx, cy, t.z], [mid[0] + sx * s, mid[1] - 0.15, mid[2] + sz * s], [mid[0], mid[1], mid[2]], [cx, cy + 0.1, t.z], col)
          p.quad([mid[0], mid[1], mid[2]], [mid[0] + sx * s, mid[1] - 0.15, mid[2] + sz * s], tip, tip, col)
        }
        p.quad([cx, cy, t.z], [cx, cy + 0.1, t.z], [mid[0], mid[1], mid[2]], [mid[0] + sx, mid[1] - 0.15, mid[2] + sz], col)
        p.quad([cx, cy, t.z], [mid[0] - sx, mid[1] - 0.15, mid[2] - sz], [mid[0], mid[1], mid[2]], [cx, cy + 0.1, t.z], col)
        p.quad([mid[0], mid[1], mid[2]], tip, tip, [mid[0] + sx, mid[1] - 0.15, mid[2] + sz], col)
        p.quad([mid[0] - sx, mid[1] - 0.15, mid[2] - sz], tip, tip, [mid[0], mid[1], mid[2]], col)
      }
    } else {
      trunk(p, t.x, t.z, 2.6 * t.s, 0.18, 0x6b4a32)
      for (const [dx, dy, dz, s, col] of [[0, 3.6, 0, 1.6, 0x3d7a3a], [0.8, 3, 0.4, 1, 0x4a8c42], [-0.7, 3.2, -0.5, 1.1, 0x356e34], [0.1, 4.7, -0.1, 0.9, 0x55984a]]) {
        const x = t.x + dx * t.s, y = dy * t.s, z = t.z + dz * t.s, h = s * t.s
        // an eight-sided blob: two pyramids with a fat middle
        const ring = [...Array(6)].map((_, k) => [x + Math.cos(k * 1.047) * h, y, z + Math.sin(k * 1.047) * h])
        for (let k = 0; k < 6; k++) {
          const a = ring[k], b = ring[(k + 1) % 6]
          p.quad(a, [x, y + h * 0.85, z], [x, y + h * 0.85, z], b, col)
          p.quad(b, [x, y - h * 0.7, z], [x, y - h * 0.7, z], a, col)
        }
      }
    }
  }
  for (const l of map.lamps) {
    const p = chunk(l.x, l.z).prop
    trunk(p, l.x, l.z, 5.8, 0.09, 0x2f343c)
    const hx = l.x + l.dx * 1.3, hz = l.z + l.dz * 1.3
    p.box(Math.min(l.x, hx) - 0.06, 5.7, Math.min(l.z, hz) - 0.06, Math.max(l.x, hx) + 0.06, 5.82, Math.max(l.z, hz) + 0.06, 0x2f343c)
    p.box(hx - 0.28, 5.55, hz - 0.28, hx + 0.28, 5.75, hz + 0.28, 0xfff1c4)
  }
  for (const b of map.blocks) {
    if (r() < 0.55) { const p = chunk(b.x0, b.z0).prop, x = b.x0 - 1.4, z = b.z0 + 10 + r() * 50; p.box(x - 0.2, 0, z - 0.2, x + 0.2, 0.75, z + 0.2, 0xc8382c); p.box(x - 0.28, 0.45, z - 0.1, x + 0.28, 0.62, z + 0.1, 0xc8382c) }
    if (b.district === 'The Boardwalk' || b.district === 'Glassline') { const p = chunk(b.x0, b.z1).prop, x = b.x0 + 20 + r() * 40, z = b.z1 + 1.6; p.box(x - 1, 0.45, z - 0.3, x + 1, 0.55, z + 0.3, 0x8a5c38); p.box(x - 1, 0.55, z - 0.34, x + 1, 1.05, z - 0.24, 0x8a5c38); p.box(x - 0.9, 0, z - 0.2, x - 0.75, 0.45, z + 0.2, 0x333840); p.box(x + 0.75, 0, z - 0.2, x + 0.9, 0.45, z + 0.2, 0x333840) }
  }

  // Edges of the city: sand, boardwalk, docks and the far ground.
  const edge = new Builder()
  const S = roadZ(NZ) + ROAD
  edge.flat(WEST, S, EAST, S + 8, 0.02, 0xa7794c)
  for (let x = WEST; x < EAST; x += 1.3) edge.flat(x, S, x + 0.08, S + 8, 0.035, 0x6d4c30)
  edge.flat(WEST, S + 8, EAST, SHORE - 14, -0.02, 0xe6cf9a)
  edge.flat(WEST, SHORE - 14, EAST, SHORE + 2, -0.05, 0xc7ab78)
  edge.flat(WEST, NORTH - 40, EAST, roadZ(0) - ROAD, -0.02, 0x567a3e)
  edge.flat(WEST, roadZ(0) - ROAD, roadX(0) - ROAD, S, -0.02, 0x66625c)
  edge.flat(roadX(NX) + ROAD, roadZ(0) - ROAD, EAST, S, -0.02, 0x6f6a58)
  edge.box(WEST - 0.6, -2, NORTH - 40, WEST, 0.4, SHORE, 0x55504a)
  for (let k = 0; k < 4; k++) { // piers
    const z = roadZ(2 + k * 2) + 30
    edge.box(WEST - 46, -0.4, z, WEST, 0.1, z + 8, 0x7a5a3c)
    for (let x = WEST - 44; x < WEST; x += 8) { edge.box(x, -3, z, x + 0.6, 0.9, z + 0.6, 0x4c3826); edge.box(x, -3, z + 7.4, x + 0.6, 0.9, z + 8, 0x4c3826) }
  }
  for (let k = 0; k < 26; k++) { // beach umbrellas
    const x = WEST + 30 + r() * (EAST - WEST - 60), z = S + 18 + r() * 30, col = [0xe8503c, 0x2f8fd0, 0xf2c037, 0x3fb08a, 0xf2f2ea][k % 5]
    edge.box(x - 0.05, 0, z - 0.05, x + 0.05, 2.2, z + 0.05, 0xdddddd)
    for (let a = 0; a < 8; a++) { const p = q => [x + Math.cos(q * 0.785) * 1.5, 2, z + Math.sin(q * 0.785) * 1.5]; edge.quad(p(a), [x, 2.55, z], [x, 2.55, z], p(a + 1), a % 2 ? col : 0xf6f2e6) }
    edge.flat(x + 0.6, z - 1, x + 1.6, z + 1, 0.02, col)
  }

  const group = new THREE.Group()
  const addMesh = (builder, mat, cast) => {
    const g = builder.build()
    if (!g) return
    const m = new THREE.Mesh(g, mat)
    m.receiveShadow = true; m.castShadow = cast
    m.matrixAutoUpdate = false
    group.add(m)
  }
  for (const c of chunks.values()) { addMesh(c.facade, facadeMat, true); addMesh(c.prop, propMat, true); addMesh(c.ground, groundMat, false) }
  addMesh(edge, groundMat, false)
  scene.add(group)

  // Shop signs, one mesh and one texture.
  const texts = [...new Set(map.signs.map(s => s.text))].slice(0, 64)
  const atlas = signAtlas(texts)
  const sp = [], su = []
  for (const s of map.signs) {
    const i = texts.indexOf(s.text)
    if (i < 0) continue
    const u0 = (i % 2) * 0.5, v1 = 1 - Math.floor(i / 2) / 32, v0 = v1 - 1 / 32, x0 = s.x - s.w / 2, x1 = s.x + s.w / 2, y1 = s.y + s.h / 2, y0 = s.y - s.h / 2
    sp.push(x0, y0, s.z, x1, y0, s.z, x1, y1, s.z, x0, y0, s.z, x1, y1, s.z, x0, y1, s.z)
    su.push(u0, v0, u0 + 0.5, v0, u0 + 0.5, v1, u0, v0, u0 + 0.5, v1, u0, v1)
  }
  const signGeo = new THREE.BufferGeometry()
  signGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3))
  signGeo.setAttribute('uv', new THREE.Float32BufferAttribute(su, 2))
  const signMat = cutaway(new THREE.MeshBasicMaterial({ map: atlas }), uniforms)
  group.add(new THREE.Mesh(signGeo, signMat))

  // Lamp glows and the pools of light under them.
  const glow = glowTexture()
  const lampPos = [], pool = []
  for (const l of map.lamps) {
    const x = l.x + l.dx * 1.3, z = l.z + l.dz * 1.3
    lampPos.push(x, 5.6, z)
    const s = 5.5
    pool.push([x - s, z - s, x + s, z + s])
  }
  const lampGeo = new THREE.BufferGeometry()
  lampGeo.setAttribute('position', new THREE.Float32BufferAttribute(lampPos, 3))
  const lampMat = new THREE.PointsMaterial({ map: glow, color: 0xffd58a, size: 3.2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  const lampPoints = new THREE.Points(lampGeo, lampMat)
  const poolPos = [], poolUv = []
  for (const [a, b, c, d] of pool) {
    poolPos.push(a, 0.09, b, a, 0.09, d, c, 0.09, d, a, 0.09, b, c, 0.09, d, c, 0.09, b)
    poolUv.push(0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0)
  }
  const poolGeo = new THREE.BufferGeometry()
  poolGeo.setAttribute('position', new THREE.Float32BufferAttribute(poolPos, 3))
  poolGeo.setAttribute('uv', new THREE.Float32BufferAttribute(poolUv, 2))
  const poolMat = new THREE.MeshBasicMaterial({ map: glow, color: 0xffb860, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  const pools = new THREE.Mesh(poolGeo, poolMat)
  scene.add(lampPoints, pools)

  // Sky dome.
  const skyU = { uTop: uniforms.uSkyTop, uLow: uniforms.uSkyLow, uNight: uniforms.uNight, uSun: { value: new THREE.Vector3(0, 1, 0) }, uTime: { value: 0 } }
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 16), new THREE.ShaderMaterial({
    uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: NOISE + `varying vec3 vD; uniform vec3 uTop, uLow, uSun; uniform float uNight, uTime;
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(swHash(i),swHash(i+vec2(1,0)),f.x), mix(swHash(i+vec2(0,1)),swHash(i+vec2(1,1)),f.x), f.y); }
void main(){
  vec3 d = normalize(vD); float h = clamp(d.y, 0.0, 1.0);
  vec3 col = mix(uLow, uTop, pow(h, 0.55));
  float s = max(dot(d, uSun), 0.0);
  col += vec3(1.0, 0.75, 0.45) * (pow(s, 900.0) * 3.0 + pow(s, 12.0) * 0.22) * (1.0 - uNight);
  vec3 moon = normalize(vec3(-uSun.x, abs(uSun.y) * 0.6 + 0.25, -uSun.z));
  col += vec3(0.85, 0.9, 1.0) * smoothstep(0.9993, 0.9996, dot(d, moon)) * uNight;
  if (d.y > 0.03) {
    vec2 p = d.xz / (d.y + 0.18) * 1.6 + vec2(uTime * 0.006, 0.0);
    float c = n2(p) * 0.6 + n2(p * 2.3) * 0.28 + n2(p * 5.1) * 0.12;
    col = mix(col, mix(uLow * 1.25 + 0.06, vec3(1.0), 0.45 * (1.0 - uNight)), smoothstep(0.55, 0.8, c) * smoothstep(0.03, 0.25, d.y) * 0.75);
    col += step(0.9975, swHash(floor(d.xz / (d.y + 0.4) * 240.0))) * uNight * 0.7;
  }
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`,
  }))
  sky.frustumCulled = false
  sky.renderOrder = -1
  scene.add(sky)

  // Sea.
  const seaU = { uTime: skyU.uTime, uLow: uniforms.uSkyLow, uNight: uniforms.uNight, uSun: skyU.uSun, fogColor: { value: new THREE.Color() }, fogNear: { value: 1 }, fogFar: { value: 1000 } }
  const seaMat = new THREE.ShaderMaterial({
    uniforms: seaU,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vW; uniform float uTime, uNight, fogNear, fogFar; uniform vec3 uLow, uSun, fogColor;
void main(){
  vec2 p = vW.xz;
  float a = sin(p.x*0.23 + uTime*1.3) + sin(p.y*0.31 - uTime*1.1) + sin((p.x+p.y)*0.13 + uTime*0.7);
  float b = sin(p.x*0.77 - uTime*2.1) * sin(p.y*0.69 + uTime*1.7);
  vec3 n = normalize(vec3(a*0.045 + b*0.06, 1.0, a*0.035 - b*0.05));
  vec3 v = normalize(cameraPosition - vW);
  float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
  vec3 col = mix(vec3(0.02,0.2,0.27) * (1.0 - uNight*0.75), uLow, 0.12 + 0.75*fres);
  col += vec3(1.0,0.85,0.6) * pow(max(dot(reflect(-v, n), uSun), 0.0), 220.0) * (1.6 - uNight);
  float foam = smoothstep(2.4, 0.0, vW.z - ${SHORE.toFixed(1)} + sin(p.x*0.12 + uTime)*1.2 - 1.6) * step(${WEST.toFixed(1)}, p.x);
  col = mix(col, vec3(0.85,0.9,0.9) * (1.0 - uNight*0.6), foam*0.8);
  col = mix(col, fogColor, smoothstep(fogNear, fogFar, length(cameraPosition - vW)));
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`,
  })
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600).rotateX(-Math.PI / 2), seaMat)
  sea.position.set(0, -0.6, 0)
  scene.add(sea)

  // Sun, sky light and fog.
  const hemi = new THREE.HemisphereLight(0xffffff, 0x6a5a48, 1)
  const sun = new THREE.DirectionalLight(0xffffff, 2)
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.camera.left = sun.shadow.camera.bottom = -65
  sun.shadow.camera.right = sun.shadow.camera.top = 65
  sun.shadow.camera.near = 10
  sun.shadow.camera.far = 420
  sun.shadow.bias = -0.0008
  sun.shadow.normalBias = 0.5
  scene.add(hemi, sun, sun.target)
  scene.fog = new THREE.Fog(0x88aacc, 80, 620)

  const C = v => new THREE.Color(v)
  const KEY = { // top, horizon, sun colour
    night: [C(0x0b1330), C(0x2c3f6c), C(0xa8bcf0)],
    dawn: [C(0x3d4a86), C(0xff9a68), C(0xffa25c)],
    day: [C(0x2f78d8), C(0xb9dcf0), C(0xfff3dd)],
  }
  const tmp = C(0), sunDir = new THREE.Vector3()
  let reach = 1

  return {
    group,
    /** hour 0..24 */
    setTime(hour, time, focus, wet = 0) {
      const elev = Math.sin(((hour - 6) / 13.5) * Math.PI) // up from 6:00 to 19:30
      const night = clamp((0.12 - elev) / 0.3, 0, 1)
      const day = clamp((elev - 0.08) / 0.4, 0, 1)
      const mix = (k, out) => out.copy(KEY.dawn[k]).lerp(KEY.day[k], day).lerp(KEY.night[k], night)
      mix(0, uniforms.uSkyTop.value); mix(1, uniforms.uSkyLow.value)
      uniforms.uNight.value = night
      skyU.uTime.value = time % 2000
      const ang = ((hour - 6) / 13.5) * Math.PI
      sunDir.set(Math.cos(ang) * 0.8, Math.max(0.18, Math.abs(elev)), 0.45).normalize()
      skyU.uSun.value.copy(sunDir)
      mix(2, sun.color)
      sun.intensity = lerp(lerp(1.5, 2.4, day), 1.0, night)
      hemi.intensity = lerp(1.15, 1.5, night)
      hemi.color.copy(uniforms.uSkyLow.value).lerp(tmp.set(0xffffff), 0.45)
      // overcast: flat grey sky, weak sun, haze closing in
      uniforms.uSkyTop.value.lerp(tmp.set(0x3b4654), wet * 0.8)
      uniforms.uSkyLow.value.lerp(tmp.set(0x6f7d8c), wet * 0.7 * (1 - night * 0.6))
      sun.intensity *= 1 - wet * 0.7
      // the shadow box follows the player in texel steps so edges don't crawl
      const fx = Math.round(focus.x / 2) * 2, fz = Math.round(focus.z / 2) * 2
      sun.target.position.set(fx, 0, fz)
      sun.position.set(fx + sunDir.x * 200, sunDir.y * 200, fz + sunDir.z * 200)
      scene.fog.color.copy(uniforms.uSkyLow.value)
      scene.fog.near = 90 * reach * (1 - wet * 0.5); scene.fog.far = 640 * reach * (1 - wet * 0.35)
      seaU.fogColor.value.copy(scene.fog.color); seaU.fogNear.value = scene.fog.near; seaU.fogFar.value = scene.fog.far
      lampMat.opacity = night; poolMat.opacity = night * 0.75
      lampPoints.visible = pools.visible = night > 0.02
      signMat.color.setScalar(lerp(0.75, 1.25, night))
      return night
    },
    /** target: the point to keep in sight, or null for no cutaway. */
    cut(target) {
      uniforms.uCut.value.set(target ? target.x : 0, target ? target.y : 0, target ? target.z : 0, target ? 1 : 0)
    },
    follow(cam) {
      sky.position.copy(cam.position)
      // blocks lost in the haze aren't drawn at all
      for (const m of group.children) {
        const s = m.geometry.boundingSphere
        if (s) m.visible = Math.hypot(s.center.x - cam.position.x, s.center.z - cam.position.z) - s.radius < scene.fog.far
      }
    },
    setQuality(q) {
      sun.castShadow = q.shadows
      const size = q.level >= 3 ? 2048 : 1024
      if (sun.shadow.mapSize.x !== size) { sun.shadow.mapSize.set(size, size); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null } }
      reach = 0.55 + 0.45 * q.drawDistance
    },
  }
}
