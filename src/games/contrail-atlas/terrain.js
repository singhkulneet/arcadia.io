// The land and the sea, drawn as nested square rings of grid that follow the camera: fine close by, coarse out to the
// horizon. All of the shaping happens on the graphics chip from two height pictures, so it costs the processor nothing.
import * as THREE from 'three'
import { M_IN, M_OUT } from './world.js'
import { SKY_GLSL } from './sky.js'

const BIOMES = {
  temperate: { grass: [0.16, 0.27, 0.07], grass2: [0.26, 0.31, 0.10], forest: [0.045, 0.12, 0.04], rock: [0.30, 0.28, 0.26], rock2: [0.24, 0.23, 0.22], sand: [0.62, 0.56, 0.42], dry: [0.34, 0.31, 0.17], tree: 1500, farm: 0.75, strata: 0, woods: 0.05, shallow: [0.03, 0.22, 0.24], deep: [0.008, 0.045, 0.10] },
  arid: { grass: [0.40, 0.34, 0.16], grass2: [0.30, 0.31, 0.13], forest: [0.07, 0.13, 0.05], rock: [0.36, 0.31, 0.25], rock2: [0.30, 0.26, 0.20], sand: [0.66, 0.59, 0.44], dry: [0.46, 0.39, 0.20], tree: 1300, farm: 0.25, strata: 0, woods: -0.04, shallow: [0.04, 0.20, 0.22], deep: [0.01, 0.05, 0.10] },
  alpine: { grass: [0.17, 0.30, 0.08], grass2: [0.24, 0.33, 0.10], forest: [0.035, 0.10, 0.045], rock: [0.31, 0.30, 0.31], rock2: [0.22, 0.22, 0.24], sand: [0.5, 0.48, 0.42], dry: [0.36, 0.33, 0.20], tree: 2050, farm: 0.6, strata: 0, woods: 0.1, shallow: [0.03, 0.26, 0.30], deep: [0.01, 0.09, 0.17] },
  desert: { grass: [0.60, 0.44, 0.27], grass2: [0.66, 0.50, 0.30], forest: [0.10, 0.16, 0.07], rock: [0.50, 0.25, 0.14], rock2: [0.66, 0.42, 0.24], sand: [0.72, 0.58, 0.38], dry: [0.56, 0.42, 0.26], tree: 2600, farm: 0, strata: 1, woods: -0.22, shallow: [0.03, 0.36, 0.36], deep: [0.01, 0.10, 0.20] },
  tropical: { grass: [0.11, 0.28, 0.05], grass2: [0.18, 0.33, 0.07], forest: [0.025, 0.13, 0.035], rock: [0.20, 0.18, 0.16], rock2: [0.26, 0.22, 0.18], sand: [0.74, 0.68, 0.52], dry: [0.22, 0.30, 0.09], tree: 3000, farm: 0.15, strata: 0, woods: 0.16, shallow: [0.03, 0.26, 0.26], deep: [0.008, 0.07, 0.15] },
  southern: { grass: [0.24, 0.29, 0.10], grass2: [0.33, 0.33, 0.14], forest: [0.06, 0.13, 0.05], rock: [0.38, 0.33, 0.28], rock2: [0.30, 0.27, 0.23], sand: [0.72, 0.65, 0.48], dry: [0.40, 0.36, 0.19], tree: 1700, farm: 0.3, strata: 0, woods: 0.02, shallow: [0.03, 0.30, 0.32], deep: [0.008, 0.06, 0.14] },
}
const TREE = { everest: 3900, lakes: 1100, canyon: 2600, alps: 2050 }

const VERT = /* glsl */`
precision highp float;
attribute vec2 aGrid;
uniform vec3 uLevel; uniform float uHalf; uniform vec4 uMap;
uniform sampler2D tHi, tLo;
varying vec3 vWorld;
void main() {
  vec2 g = aGrid;
  float d = max(abs(g.x), abs(g.y)) / uHalf;
  g -= fract(g * 0.5) * 2.0 * smoothstep(0.70, 0.88, d); // towards the edge, settle onto the coarser ring's grid
  vec2 p = g * uLevel.x + uLevel.yz;
  float e = max(abs(p.x), abs(p.y));
  float w = 1.0 - smoothstep(uMap.x * 0.5 - 4500.0, uMap.x * 0.5 - 500.0, e);
  float h = texture2D(tLo, (clamp(p / uMap.y + 0.5, 0.0, 1.0) * (uMap.w - 1.0) + 0.5) / uMap.w).r;
  if (w > 0.0) h = mix(h, texture2D(tHi, (clamp(p / uMap.x + 0.5, 0.0, 1.0) * (uMap.z - 1.0) + 0.5) / uMap.z).r, w);
  vWorld = vec3(p.x, max(h, 0.0), p.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}`

const FRAG = /* glsl */`
precision highp float;
varying vec3 vWorld;
uniform sampler2D tHi, tLo, tAuxHi, tAuxLo, tNoise;
uniform vec4 uMap; uniform vec3 uInner;
uniform vec3 cGrass, cGrass2, cForest, cRock, cRock2, cSand, cDry, cShallow, cDeep;
uniform vec4 uBiome; uniform float uWoods; uniform float uDetail;
uniform vec4 uCity[8];
uniform vec4 uField[4]; uniform vec4 uFieldSize[4];
uniform sampler2D tShade;
${SKY_GLSL}
float hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec2 p = vWorld.xz;
  if (uInner.z > 0.0 && max(abs(p.x - uInner.x), abs(p.y - uInner.y)) < uInner.z) discard;
  vec3 toCam = cameraPosition - vWorld; float dist = length(toCam); vec3 V = toCam / dist;
  float e = max(abs(p.x), abs(p.y));
  float w = 1.0 - smoothstep(uMap.x * 0.5 - 4500.0, uMap.x * 0.5 - 500.0, e);
  vec2 uo = (clamp(p / uMap.y + 0.5, 0.0, 1.0) * (uMap.w - 1.0) + 0.5) / uMap.w;
  float h = texture2D(tLo, uo).r; vec4 aux = texture2D(tAuxLo, uo); aux.z = 0.0;
  if (w > 0.0) { vec2 ui = (clamp(p / uMap.x + 0.5, 0.0, 1.0) * (uMap.z - 1.0) + 0.5) / uMap.z; h = mix(h, texture2D(tHi, ui).r, w); aux = mix(aux, texture2D(tAuxHi, ui), w); }
  vec3 N = vec3(aux.x * 2.0 - 1.0, 0.0, aux.y * 2.0 - 1.0); N.y = sqrt(max(0.02, 1.0 - N.x * N.x - N.z * N.z));
  float slope = 1.0 - N.y, lake = aux.z;
  vec2 sh = mix(vec2(1.0), texture2D(tShade, clamp(p / uMap.x + 0.5, 0.0, 1.0)).rg, w);
  float shade = sh.r, ao = sh.g;
  vec4 n4 = texture2D(tNoise, p / 8.3 + 0.61);
  float close = 1.0 - smoothstep(150.0, 900.0, dist);
  // airfields: mown grass around each runway
  float field = 0.0;
  for (int i = 0; i < 4; i++) { vec4 f = uField[i], fs = uFieldSize[i]; if (fs.x > 0.0) { vec2 q = p - f.xy; float al = clamp(dot(q, f.zw), -fs.x, fs.x); field = max(field, 1.0 - smoothstep(fs.y * 0.9, fs.y * 1.5, length(q - f.zw * al))); } }
  vec4 n1 = texture2D(tNoise, p / 5300.0), n2 = texture2D(tNoise, p / 610.0 + 0.37), n3 = texture2D(tNoise, p / 67.0 + 0.11);
  float nearF = 1.0 - smoothstep(1200.0, 7000.0, dist), mid = 1.0 - smoothstep(12000.0, 55000.0, dist);
  // cloud shadows drifting over everything
  float cs = texture2D(tNoise, (p + uDrift) / 23000.0).r * 0.65 + texture2D(tNoise, (p + uDrift) / 7100.0 + 0.5).r * 0.35;
  float sunlit = shade * (1.0 - 0.62 * smoothstep(0.62 - uCloud * 0.30, 0.74 - uCloud * 0.26, cs) * smoothstep(0.05, 0.3, uCloud));
  vec3 col;
  float sea = smoothstep(0.35, -0.5, h), wet = max(sea, smoothstep(0.4, 0.6, lake));
  if (wet < 1.0) {
    vec2 grad = (n2.yz - 0.5) * mid * 0.9 + (n3.yz - 0.5) * nearF * 0.8 * uDetail + (n4.yz - 0.5) * close * 0.5 * uDetail;
    vec3 Nd = normalize(N + vec3(grad.x, 0.0, grad.y) * (0.22 + 1.5 * slope));
    float hn = h + (n1.r - 0.5) * 420.0 + (n2.r - 0.5) * 90.0;
    float rock = smoothstep(0.15, 0.33, slope + (n2.r - 0.5) * 0.14 * mid);
    float snow = smoothstep(uBiome.x - 140.0, uBiome.x + 190.0, hn) * (1.0 - smoothstep(0.42, 0.66, slope + (n2.a - 0.5) * 0.2));
    float high = smoothstep(uBiome.y - 260.0, uBiome.y + 160.0, hn);
    float tree = (1.0 - high) * smoothstep(0.50, 0.60, n1.a * 0.34 + n2.r * 0.36 + n2.a * 0.2 + (n3.r - 0.5) * 0.3 * nearF + uWoods + 0.05 + slope * 0.55) * (1.0 - rock * 0.85) * (1.0 - field);
    vec3 grass = mix(cGrass, cGrass2, smoothstep(0.3, 0.7, n1.r + (n2.a - 0.5) * 0.4));
    grass = mix(grass, cDry, clamp(high * 0.9 + smoothstep(0.55, 0.8, n1.a) * 0.35, 0.0, 1.0));
    // fields: a quilt of crops on level low ground
    float level = 1.0 - smoothstep(0.006, 0.03, slope);
    float farm = (1.0 - field) * uBiome.z * level * (1.0 - smoothstep(uBiome.y * 0.42, uBiome.y * 0.6, h)) * smoothstep(0.34, 0.5, n1.r * 0.6 + n1.a * 0.5) * smoothstep(3.0, 12.0, h);
    if (farm > 0.01) {
      vec2 q = mat2(0.83, -0.56, 0.56, 0.83) * p / vec2(360.0, 210.0);
      q.x += floor(q.y) * 0.37;
      vec2 id = floor(q), f = fract(q); float r = hash2(id);
      vec3 crop = r < 0.3 ? vec3(0.20, 0.33, 0.08) : r < 0.52 ? vec3(0.46, 0.40, 0.15) : r < 0.74 ? vec3(0.13, 0.24, 0.07) : r < 0.9 ? vec3(0.34, 0.25, 0.14) : vec3(0.30, 0.38, 0.12);
      float edge = smoothstep(0.0, 0.05, min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)));
      float fine = 1.0 - smoothstep(9000.0, 34000.0, dist);
      crop = mix(vec3(0.27, 0.31, 0.11), crop * (0.82 + 0.18 * edge), fine);
      crop *= 0.92 + 0.16 * sin((f.x + f.y * (r - 0.5)) * 80.0) * nearF * step(0.4, r);
      grass = mix(grass, crop, farm);
      tree *= 1.0 - farm;
    }
    vec3 forest = cForest * (0.70 + 0.5 * n3.a * nearF + 0.3 * (n2.a - 0.5) + 0.5 * (n4.r - 0.5) * close);
    grass *= 0.86 + 0.28 * n3.r * nearF + 0.3 * (n4.a - 0.5) * close;
    grass = mix(grass, mix(cGrass2 * 1.15, vec3(0.10, 0.17, 0.05), min(1.0, uBiome.z * 3.0 + step(0.01, uWoods))) * (0.96 + 0.08 * step(0.5, fract(dot(p, vec2(0.02, 0.013))))), field);
    // scrub: dark specks of bush seen from low down
    grass *= 1.0 - 0.45 * smoothstep(0.62, 0.72, n4.a + (n3.r - 0.5) * 0.3) * close * (1.0 - field);
    col = mix(grass, forest, tree);
    vec3 rk = mix(cRock, cRock2, uBiome.w > 0.5 ? 0.5 + 0.5 * sin(h * 0.031 + n1.r * 5.0 + n2.r * 1.5) : n2.r);
    rk *= 0.8 + 0.4 * n3.r * nearF + 0.25 * (n2.a - 0.5) + 0.4 * (n4.r - 0.5) * close;
    col = mix(col, rk, rock);
    col = mix(col, vec3(0.86, 0.89, 0.94), snow);
    col = mix(col, cSand * (0.9 + 0.2 * n2.r), smoothstep(2.6, 0.8, h + (n2.r - 0.5) * 2.0) * level * (1.0 - step(0.3, lake)) * (1.0 - field));
    // towns: grey blocks and streets, and at night their lights
    float urban = 0.0;
    for (int i = 0; i < 8; i++) { vec4 c = uCity[i]; vec2 dq = (p - c.xy) / (c.z * 1.45); urban = max(urban, c.w * exp(-dot(dq, dq))); }
    urban *= (1.0 - smoothstep(0.05, 0.16, slope)) * smoothstep(1.0, 4.0, h) * (1.0 - field);
    vec3 glow = vec3(0.0);
    if (urban > 0.02) {
      vec2 pw = p + (n1.yz - 0.5) * 1500.0 + (n2.yz - 0.5) * 120.0; // bend the street plan so no town is a chessboard
      vec2 gp = mat2(0.94, -0.34, 0.34, 0.94) * pw / 104.0; vec2 gf = abs(fract(gp) - 0.5);
      float pf = 1.0 - smoothstep(3500.0, 14000.0, dist);
      float street = smoothstep(0.44, 0.485, max(gf.x, gf.y));
      float blk = hash2(floor(gp));
      float u = clamp(urban * 1.5, 0.0, 1.0), dense = smoothstep(0.5, 0.95, u);
      vec2 lot = fract(gp * 5.0) - 0.5; float roof = hash2(floor(gp * 5.0));
      vec3 yard = mix(cForest * 1.5, cGrass * 0.9, 0.4 + 0.3 * blk) ;
      vec3 roofs = mix(vec3(0.20, 0.17, 0.15), vec3(0.13, 0.14, 0.16), roof) * (0.8 + 0.5 * roof);
      float house = step(max(abs(lot.x), abs(lot.y)), 0.24 + 0.14 * dense) * step(0.25 - dense * 0.25, roof);
      vec3 town = mix(yard, vec3(0.17, 0.165, 0.16), 0.25 + 0.6 * dense);
      town = mix(town, roofs, mix(0.38, house, close * 0.0 + pf * (1.0 - smoothstep(600.0, 3500.0, dist))));
      town = mix(town, yard, step(0.9, blk) * 0.8 * (1.0 - street)); // a park
      town = mix(town, vec3(0.085, 0.085, 0.09), street * pf * 0.8);
      col = mix(col, town, u); snow *= 1.0 - u;
      if (uNight > 0.02) {
        vec2 lc = pw / 17.0; float lh = hash2(floor(lc)), lh2 = hash2(floor(lc) + 7.7);
        float dots = step(0.80 - 0.25 * dense, lh) * smoothstep(0.26, 0.04, length(fract(lc) - 0.5 - (vec2(lh2, lh) - 0.5) * 0.5));
        float lamps = street * smoothstep(0.3, 0.1, abs(fract((gp.x + gp.y) * 3.0) - 0.5)) ;
        float fineL = 1.0 - smoothstep(2500.0, 11000.0, dist);
        vec3 tintL = mix(vec3(1.0, 0.60, 0.26), vec3(0.85, 0.88, 1.0), step(0.86, lh2));
        glow = (tintL * mix(0.11 + 0.10 * dense, dots * 3.2, fineL) + vec3(1.0, 0.55, 0.2) * lamps * 0.9 * fineL) * u * uNight * 1.6;
      }
    }
    float diff = max(dot(Nd, uLight), 0.0);
    vec3 light = uSunCol * diff * sunlit + uAmbient * (0.5 + 0.5 * Nd.y) * ao;
    col = col * light + glow;
    col += snow * uSunCol * pow(max(dot(reflect(-V, Nd), uLight), 0.0), 24.0) * 0.12 * sunlit;
  }
  if (wet > 0.0) {
    float depth = lake > 0.4 ? 14.0 : -h;
    float calm = 1.0 - smoothstep(600.0, 9000.0, dist);
    vec2 g1 = texture2D(tNoise, p / 41.0 + uTime * vec2(0.013, 0.008)).yz - 0.5;
    vec2 g2 = texture2D(tNoise, p / 9.7 - uTime * vec2(0.021, 0.015)).yz - 0.5;
    vec2 g3 = texture2D(tNoise, p / 730.0 + uTime * vec2(0.002, 0.001)).yz - 0.5;
    vec2 g = g1 * (0.10 + 0.16 * calm) + g2 * 0.20 * calm * uDetail + g3 * 0.07;
    vec3 Nw = normalize(vec3(g.x, 1.0, g.y));
    float fres = 0.02 + 0.98 * pow(1.0 - max(dot(Nw, V), 0.0), 5.0);
    vec3 R = reflect(-V, Nw); R.y = abs(R.y);
    vec3 body = mix(cShallow, cDeep, smoothstep(0.0, 11.0, depth) * 0.8 + 0.2 * smoothstep(10.0, 120.0, depth));
    body *= uSunCol * (0.25 + 0.6 * max(uLight.y, 0.0)) * sunlit + uAmbient * 0.9;
    float glit = pow(max(dot(R, uSun), 0.0), mix(60.0, 700.0, calm));
    vec3 wcol = mix(body, skyColor(R), fres) + uSunCol * glit * mix(0.35, 2.4, calm) * sunlit * step(0.0, uSun.y + 0.05);
    float foam = smoothstep(1.1, 0.0, depth) * smoothstep(0.0008, 0.004, slope) * (1.0 - step(0.4, lake)) * smoothstep(0.35, 0.6, texture2D(tNoise, p / 23.0 + uTime * 0.02).r + 0.25 * sin(uTime * 0.7 + p.x * 0.02));
    wcol = mix(wcol, (uSunCol * 0.6 * sunlit + uAmbient) * 0.8, foam * 0.75);
    col = mix(col, wcol, wet);
  }
  col = applyHaze(col, vWorld, cameraPosition);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

function ringGeometry(n, hollow) {
  const half = n / 2, side = n + 1, pos = new Float32Array(side * side * 2), idx = []
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { pos[(j * side + i) * 2] = i - half; pos[(j * side + i) * 2 + 1] = j - half }
  const hole = half / 2 - 4 // the finer ring always covers at least this much of the middle
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    if (hollow && Math.max(Math.abs(i + 0.5 - half), Math.abs(j + 0.5 - half)) < hole) continue
    const a = j * side + i, b = a + 1, c = a + side, d = c + 1
    idx.push(a, c, d, a, d, b) // the same diagonal everywhere, so a 2 by 2 block folds exactly onto one coarse square
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('aGrid', new THREE.BufferAttribute(pos, 2))
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(side * side * 3), 3))
  g.setIndex(side * side > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : idx)
  return g
}

function half(src) { const out = new Uint16Array(src.length); for (let i = 0; i < src.length; i++) out[i] = THREE.DataUtils.toHalfFloat(src[i]); return out }
function heightTexture(src, m) {
  const t = new THREE.DataTexture(half(src), m, m, THREE.RedFormat, THREE.HalfFloatType)
  t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true
  return t
}
/** Slopes (red, green), lakes (blue) and the sun's shadow (alpha) for every point of a height grid. */
function auxTexture(h, m, cell, lake) {
  const d = new Uint8Array(m * m * 4)
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
    const k = j * m + i, gx = (h[j * m + Math.min(m - 1, i + 1)] - h[j * m + Math.max(0, i - 1)]) / (2 * cell), gz = (h[Math.min(m - 1, j + 1) * m + i] - h[Math.max(0, j - 1) * m + i]) / (2 * cell)
    const l = Math.hypot(gx, 1, gz)
    d[k * 4] = Math.round((-gx / l * 0.5 + 0.5) * 255); d[k * 4 + 1] = Math.round((-gz / l * 0.5 + 0.5) * 255); d[k * 4 + 2] = lake ? Math.round(lake[k] * 255) : 0; d[k * 4 + 3] = 255
  }
  const t = new THREE.DataTexture(d, m, m, THREE.RGBAFormat)
  t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true
  return t
}

export class Terrain {
  constructor(sky, noise, quality) {
    this.group = new THREE.Group(); this.sky = sky; this.noise = noise; this.levels = []
    this.shared = {
      ...sky, tHi: { value: null }, tLo: { value: null }, tAuxHi: { value: null }, tAuxLo: { value: null }, tNoise: { value: noise },
      uMap: { value: new THREE.Vector4() }, uHalf: { value: 32 }, uBiome: { value: new THREE.Vector4() }, uWoods: { value: 0 }, uDetail: { value: 1 },
      cGrass: { value: new THREE.Color() }, cGrass2: { value: new THREE.Color() }, cForest: { value: new THREE.Color() }, cRock: { value: new THREE.Color() }, cRock2: { value: new THREE.Color() },
      cSand: { value: new THREE.Color() }, cDry: { value: new THREE.Color() }, cShallow: { value: new THREE.Color() }, cDeep: { value: new THREE.Color() },
      uCity: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 1, 0)) },
      uField: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, uFieldSize: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, tShade: { value: null },
    }
    this.setQuality(quality)
  }

  setQuality(q) {
    const lvl = q.level, n = [48, 60, 72, 88][lvl], base = [40, 28, 22, 16][lvl], count = [8, 9, 9, 10][lvl]
    if (n === this.n && base === this.base) return
    this.n = n; this.base = base
    for (const l of this.levels) { this.group.remove(l.mesh); l.mesh.material.dispose() }
    if (this.geo) { this.geo[0].dispose(); this.geo[1].dispose() }
    this.geo = [ringGeometry(n, false), ringGeometry(n, true)]
    this.shared.uHalf.value = n / 2; this.shared.uDetail.value = lvl >= 1 ? 1 : 0
    this.levels = []
    for (let k = 0; k < count; k++) {
      const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...this.shared, uLevel: { value: new THREE.Vector3(base * 2 ** k, 0, 0) }, uInner: { value: new THREE.Vector3() } } })
      const mesh = new THREE.Mesh(this.geo[k ? 1 : 0], mat)
      mesh.frustumCulled = false; mesh.renderOrder = -5 + k * 0.01; mesh.matrixAutoUpdate = false
      this.group.add(mesh); this.levels.push({ mesh, scale: base * 2 ** k, u: mat.uniforms })
    }
  }

  setWorld(world) {
    const s = this.shared
    for (const k of ['tHi', 'tLo', 'tAuxHi', 'tAuxLo', 'tShade']) if (s[k].value) { s[k].value.dispose(); s[k].value = null }
    s.tHi.value = heightTexture(world.hi, M_IN); s.tLo.value = heightTexture(world.lo, M_OUT)
    s.tAuxHi.value = auxTexture(world.hi, M_IN, world.size / (M_IN - 1), world.lake); s.tAuxLo.value = auxTexture(world.lo, M_OUT, world.outerSize / (M_OUT - 1), null)
    s.uMap.value.set(world.size, world.outerSize, M_IN, M_OUT)
    const b = BIOMES[world.place.biome] || BIOMES.temperate
    for (const [u, k] of [['cGrass', 'grass'], ['cGrass2', 'grass2'], ['cForest', 'forest'], ['cRock', 'rock'], ['cRock2', 'rock2'], ['cSand', 'sand'], ['cDry', 'dry'], ['cShallow', 'shallow'], ['cDeep', 'deep']]) s[u].value.setRGB(...b[k]).multiplyScalar(k === 'shallow' || k === 'deep' ? 1 : k === 'sand' ? 0.5 : 0.6)
    s.uBiome.value.set(world.place.snow, TREE[world.place.id] || b.tree, b.farm, b.strata); s.uWoods.value = b.woods
    world.cities.slice(0, 8).forEach((c, i) => s.uCity.value[i].set(c.x, c.z, c.r, c.n))
    for (let i = world.cities.length; i < 8; i++) s.uCity.value[i].set(0, 0, 1, 0)
    for (let i = 0; i < 4; i++) { const a = world.airports[i]; if (a) { s.uField.value[i].set(a.x, a.z, a.dx, a.dz); s.uFieldSize.value[i].set(a.half + 150, a.flat, 0, 0) } else s.uFieldSize.value[i].set(0, 0, 0, 0) }
    this.world = world
  }

  /** Where the hills throw shadows for this light, and how shut-in each hollow is. Call after the sky is set. */
  bakeShade(light) {
    const w = this.world, S = 512, d = new Uint8Array(S * S * 4), hi = w.hi, cell = w.size / (S - 1), k = (M_IN - 1) / (S - 1)
    const at = (x, z) => { const i = Math.round((x / w.size + 0.5) * (M_IN - 1)), j = Math.round((z / w.size + 0.5) * (M_IN - 1)); return i < 0 || j < 0 || i >= M_IN || j >= M_IN ? w.ground(x, z) : hi[j * M_IN + i] }
    const hl = Math.hypot(light.x, light.z) || 1e-3, lx = light.x / hl, lz = light.z / hl, rise = Math.max(0.02, light.y) / hl
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const x = i * cell - w.size / 2, z = j * cell - w.size / 2, h = Math.max(0, hi[Math.round(j * k) * M_IN + Math.round(i * k)])
      let shade = 1, dist = 140
      for (let n = 0; n < 18 && shade > 0.02; n++) { const c = (h + 6 + dist * rise - at(x + lx * dist, z + lz * dist)) / (dist * 0.11); if (c < shade) shade = c; dist *= 1.36 }
      let open = 0
      for (let n = 0; n < 8; n++) { const a = n * 0.785, r = n & 1 ? 700 : 300; open += Math.max(0, at(x + Math.cos(a) * r, z + Math.sin(a) * r) - h) / r }
      const o = (j * S + i) * 4
      d[o] = Math.round(Math.max(0, Math.min(1, shade)) * 255); d[o + 1] = Math.round(Math.max(0.35, 1 - open * 0.22) * 255); d[o + 3] = 255
    }
    const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat)
    t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true
    if (this.shared.tShade.value) this.shared.tShade.value.dispose()
    this.shared.tShade.value = t
  }

  /** Slide every ring to sit under the camera, each on its own grid. */
  update(cam) {
    let px = 0, pz = 0
    this.levels.forEach((l, k) => {
      const step = l.scale * 2, cx = Math.round(cam.x / step) * step, cz = Math.round(cam.z / step) * step
      l.u.uLevel.value.set(l.scale, cx, cz)
      if (k) l.u.uInner.value.set(px, pz, this.levels[k - 1].scale * this.n / 2 * 0.94); else l.u.uInner.value.set(0, 0, 0)
      px = cx; pz = cz
    })
  }

  dispose() { for (const l of this.levels) l.mesh.material.dispose(); if (this.geo) this.geo.forEach(g => g.dispose()); for (const k of ['tHi', 'tLo', 'tAuxHi', 'tAuxLo', 'tShade']) if (this.shared[k].value) this.shared[k].value.dispose() }
}
