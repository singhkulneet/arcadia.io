// The sky: one function of direction, shared by the dome, the haze over the land, and reflections in water,
// so the far hills always fade into exactly the sky behind them.
import * as THREE from 'three'

const D = Math.PI / 180
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

export const TIMES = [
  { id: 'dawn', name: 'Dawn', elev: 3, az: 80 },
  { id: 'morning', name: 'Morning', elev: 26, az: 105 },
  { id: 'noon', name: 'Midday', elev: 58, az: 170 },
  { id: 'afternoon', name: 'Afternoon', elev: 32, az: 245 },
  { id: 'golden', name: 'Golden hour', elev: 7, az: 272 },
  { id: 'dusk', name: 'Dusk', elev: -4.5, az: 284 },
  { id: 'night', name: 'Night', elev: -30, az: 320 },
]
export const WEATHER = [
  { id: 'clear', name: 'Clear', cloud: 0.12, haze: 0.5, wind: 3, gust: 0.1, high: 0.25 },
  { id: 'fair', name: 'Fair-weather clouds', cloud: 0.5, haze: 0.8, wind: 6, gust: 0.3, high: 0.4 },
  { id: 'broken', name: 'Broken cloud', cloud: 0.85, haze: 1.1, wind: 9, gust: 0.55, high: 0.7 },
  { id: 'hazy', name: 'Hazy', cloud: 0.3, haze: 2.4, wind: 2, gust: 0.1, high: 0.6 },
  { id: 'storm', name: 'Stormy', cloud: 1, haze: 1.9, wind: 15, gust: 1, high: 1, dark: 0.55 },
]

/** Shared uniforms. One object for every material, so a change of time or weather reaches all of them. */
export function skyUniforms() {
  return {
    uSun: { value: new THREE.Vector3(0, 1, 0) }, uLight: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() },
    uZenith: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uAmbient: { value: new THREE.Color() },
    uHaze: { value: 2e-5 }, uNight: { value: 0 }, uTime: { value: 0 }, uCloud: { value: 0.4 }, uDrift: { value: new THREE.Vector2() },
  }
}

/** Sets the uniforms for a sun height and direction (degrees) and a weather. Returns what the lights need. */
export function setSky(u, time, weather) {
  const e = time.elev, day = smooth(-7, 9, e), gold = smooth(24, 3, e) * smooth(-10, -2, e), dark = weather.dark || 0
  const az = time.az * D, el = e * D
  u.uSun.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el))
  let zen = mix3([0.0025, 0.004, 0.012], [0.085, 0.215, 0.56], day), hor = mix3([0.010, 0.014, 0.028], [0.50, 0.66, 0.86], day)
  zen = mix3(zen, [0.10, 0.13, 0.30], gold * 0.55 * day); hor = mix3(hor, [0.95, 0.50, 0.22], gold * 0.62)
  const grey = [0.33 * day + 0.01, 0.36 * day + 0.012, 0.40 * day + 0.016]
  zen = mix3(zen, grey.map(v => v * 0.7), dark * 0.85); hor = mix3(hor, grey, dark * 0.8)
  const warm = smooth(0, 26, e)
  let sun = mix3([1.0, 0.36, 0.10], [1.0, 0.95, 0.86], warm).map(v => v * 2.1 * smooth(-3, 7, e) * (1 - dark * 0.75))
  const night = 1 - smooth(-8, 2, e)
  u.uLight.value.copy(u.uSun.value)
  if (e < -3) { // moonlight from the other side of the sky
    u.uLight.value.set(-Math.sin(az) * 0.55, 0.7, Math.cos(az) * 0.45).normalize()
    sun = [0.20, 0.27, 0.42].map(v => v * 0.55 * (1 - dark * 0.5))
  }
  u.uSunCol.value.setRGB(...sun)
  u.uGlow.value.setRGB(...mix3([1, 0.42, 0.12], [1, 0.9, 0.75], warm).map(v => v * (0.25 + 0.9 * gold) * smooth(-9, 2, e) * (1 - dark * 0.8)))
  u.uZenith.value.setRGB(...zen); u.uHorizon.value.setRGB(...hor)
  u.uLow.value.setRGB(...mix3(hor, zen, 0.35).map(v => v * 0.8))
  u.uAmbient.value.setRGB(...mix3(zen, hor, 0.45).map(v => v * 0.62 + 0.004))
  u.uHaze.value = 1.6e-5 * weather.haze * (1 + gold * 0.5)
  u.uNight.value = night; u.uCloud.value = weather.cloud
  return { sun, zen, hor, night, day, gold }
}

export const SKY_GLSL = /* glsl */`
uniform vec3 uSun, uLight, uSunCol, uGlow, uZenith, uHorizon, uLow, uAmbient;
uniform float uHaze, uNight, uTime, uCloud;
uniform vec2 uDrift;
vec3 skyColor(vec3 d) {
  float t = 1.0 - clamp(d.y, 0.0, 1.0);
  float t2 = t * t; t2 *= t2;
  vec3 c = mix(uZenith, uHorizon, t2 * (0.55 + 0.45 * t2));
  float s = max(dot(d, uSun), 0.0);
  float s2 = s * s; float s8 = s2 * s2; s8 *= s8;
  c += uGlow * (s8 * 0.22 + s8 * s8 * s8 * s8 * 0.55) * (0.3 + 0.7 * t2);
  return mix(c, uLow, smoothstep(0.0, -0.12, d.y));
}
// How much of the colour at 'world' is replaced by air, seen from 'cam'. Haze thins with height.
float hazeAmount(vec3 world, vec3 cam, float dist) {
  float k = 1.0 / 2600.0, dh = world.y - cam.y;
  float a = exp(-max(cam.y, 0.0) * k), b = exp(-max(world.y, 0.0) * k);
  float avg = abs(dh) < 2.0 ? a : (a - b) / (k * dh);
  return 1.0 - exp(-uHaze * dist * (avg + 0.06));
}
vec3 applyHaze(vec3 col, vec3 world, vec3 cam) {
  vec3 v = world - cam; float dist = length(v); vec3 d = v / dist;
  vec3 fd = normalize(vec3(d.x, max(d.y, 0.0) * 0.6 + 0.012, d.z));
  return mix(col, skyColor(fd), hazeAmount(world, cam, dist));
}
`

export function createSkyDome(u) {
  const mat = new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertexShader: /* glsl */`varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */`precision highp float; varying vec3 vDir; ${SKY_GLSL}
      float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      void main() {
        vec3 d = normalize(vDir);
        vec3 c = skyColor(d);
        float s = dot(d, uSun);
        c += uSunCol * (smoothstep(0.99990, 0.99996, s) * 6.0 + pow(max(s, 0.0), 900.0) * 1.2) * step(0.0, d.y + 0.02);
        if (uNight > 0.01 && d.y > -0.02) {
          vec3 g = floor(d * 190.0); float h = hash(g);
          vec3 f = fract(d * 190.0) - 0.5;
          float star = step(0.992, h) * smoothstep(0.32, 0.0, length(f)) * (0.5 + 0.5 * sin(uTime * (1.5 + h * 4.0) + h * 90.0));
          c += vec3(0.9, 0.95, 1.0) * star * uNight * (1.0 - uCloud * 0.5) * smoothstep(0.0, 0.25, d.y) * 1.6;
          float m = dot(d, uLight);
          c += vec3(0.85, 0.9, 1.0) * smoothstep(0.9996, 0.9998, m) * uNight * 1.4 + vec3(0.2, 0.25, 0.35) * pow(max(m, 0.0), 300.0) * uNight * 0.5;
        }
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), mat)
  mesh.frustumCulled = false; mesh.renderOrder = -10
  return mesh
}

/** A tiling noise picture: red is cloudy noise, green and blue its slopes, alpha a second, finer noise. */
export function noiseTexture(size = 256) {
  const lattice = (n, seed) => { const g = new Float32Array(n * n); let s = seed; for (let i = 0; i < g.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; g[i] = s / 4294967296 } return g }
  const layer = (n, seed) => { const g = lattice(n, seed); return (x, y) => { const fx = x * n, fy = y * n, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0, u = tx * tx * (3 - 2 * tx), v = ty * ty * (3 - 2 * ty), a = g[(y0 % n) * n + x0 % n], b = g[(y0 % n) * n + (x0 + 1) % n], c = g[((y0 + 1) % n) * n + x0 % n], d = g[((y0 + 1) % n) * n + (x0 + 1) % n]; return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v } }
  const oct = [layer(4, 11), layer(8, 23), layer(16, 37), layer(32, 51), layer(64, 77)], fine = [layer(32, 5), layer(64, 9), layer(128, 13)]
  const f = new Float32Array(size * size), data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { let v = 0, a = 0.5; for (const o of oct) { v += o(x / size, y / size) * a; a *= 0.5 } f[y * size + x] = v / 0.96875 }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const k = y * size + x, dx = f[y * size + (x + 1) % size] - f[y * size + (x + size - 1) % size], dy = f[((y + 1) % size) * size + x] - f[((y + size - 1) % size) * size + x]
    data[k * 4] = Math.round(f[k] * 255); data[k * 4 + 1] = Math.round(Math.min(1, Math.max(0, 0.5 + dx * 6)) * 255); data[k * 4 + 2] = Math.round(Math.min(1, Math.max(0, 0.5 + dy * 6)) * 255)
    data[k * 4 + 3] = Math.round((fine[0](x / size, y / size) * 0.5 + fine[1](x / size, y / size) * 0.3 + fine[2](x / size, y / size) * 0.2) * 255)
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat)
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true
  return t
}
