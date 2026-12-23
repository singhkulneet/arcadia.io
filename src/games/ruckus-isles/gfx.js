// Shared shaders and geometry helpers. Colours are written straight to the screen (sRGB), so no conversions.
import * as THREE from 'three'

export const rgb = h => { const n = parseInt(h.slice(1), 16); return new THREE.Vector3((n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255) }
export const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); x.lerp(y, t); return '#' + [x.x, x.y, x.z].map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('') }
export const seeded = n => () => (n = n * 16807 % 2147483647) / 2147483647

/** Uniforms every lit surface shares, so a stage can relight the whole scene at once. */
export const light = {
  uTime: { value: 0 }, uSun: { value: new THREE.Vector3(-0.5, 0.75, 0.45).normalize() },
  uSunCol: { value: rgb('#fff1d0') }, uSky: { value: rgb('#8fb8ff') }, uGround: { value: rgb('#6b5a4a') },
  uRim: { value: rgb('#bfe4ff') }, uFog: { value: rgb('#bfe4f5') }, uFogRange: { value: new THREE.Vector2(40, 130) },
}

const LIT_VERT = `
attribute vec3 color; attribute vec2 fx; uniform float uTime;
varying vec3 vN, vC, vW; varying float vGlow, vY;
void main() {
  vec3 p = position;
  float s = fx.y;
  if (s != 0.0) { p.x += sin(uTime * 2.1 + p.x * 1.7 + p.z * 2.3) * 0.11 * s; p.z += sin(uTime * 1.6 + p.x) * 0.06 * s; }
  vec4 w = modelMatrix * vec4(p, 1.0);
  vN = mat3(modelMatrix) * normal; vC = color; vW = w.xyz; vGlow = fx.x; vY = position.y;
  gl_Position = projectionMatrix * viewMatrix * w;
}`
const LIT_FRAG = `
uniform vec3 uSun, uSunCol, uSky, uGround, uRim, uFog; uniform vec2 uFogRange; uniform vec4 uFlash; uniform float uRimPow, uSpec, uFogAmt;
varying vec3 vN, vC, vW; varying float vGlow, vY;
void main() {
  vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
  if (!gl_FrontFacing) n = -n;
  float d = dot(n, uSun);
  float key = smoothstep(-0.25, 0.75, d);
  vec3 amb = mix(uGround, uSky, n.y * 0.5 + 0.5) * 0.62;
  vec3 col = vC * (amb + uSunCol * key * 0.72);
  col += uSunCol * pow(max(dot(n, normalize(uSun + v)), 0.0), 36.0) * uSpec;
  float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);
  col += uRim * rim * uRimPow * (0.35 + 0.65 * smoothstep(-0.2, 0.6, n.y + n.x * 0.3));
  col = mix(col, vC * 1.25, vGlow);
  col = mix(col, uFog, smoothstep(uFogRange.x, uFogRange.y, length(cameraPosition - vW)) * uFogAmt);
  col = mix(col, uFlash.rgb, uFlash.a);
  gl_FragColor = vec4(col, 1.0);
}`

export function litMaterial({ rim = 0.35, spec = 0.12, fog = 1, side = THREE.FrontSide } = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: LIT_VERT, fragmentShader: LIT_FRAG, side,
    uniforms: { ...light, uFlash: { value: new THREE.Vector4(1, 1, 1, 0) }, uRimPow: { value: rim }, uSpec: { value: spec }, uFogAmt: { value: fog } },
  })
}

export function outlineMaterial(width = 0.032) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { uW: { value: width }, uCol: { value: rgb('#1a1430') } },
    vertexShader: 'uniform float uW; void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * uW, 1.0); }',
    fragmentShader: 'uniform vec3 uCol; void main() { gl_FragColor = vec4(uCol, 1.0); }',
  })
}

/** Collects coloured primitives and bakes them into one geometry, so a whole object is one draw call. */
export class Builder {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.fx = [] }

  /** o: { p: [x,y,z], r: [x,y,z], s: [x,y,z] | n, glow, sway (number or fn(y)), flat, shade (darken toward the bottom) } */
  add(geo, color, o = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo
    if (o.flat) g.computeVertexNormals()
    const s = o.s == null ? [1, 1, 1] : typeof o.s === 'number' ? [o.s, o.s, o.s] : o.s
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...(o.p || [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r || [0, 0, 0]))), new THREE.Vector3(...s))
    const nm = new THREE.Matrix3().getNormalMatrix(m)
    const P = g.attributes.position, N = g.attributes.normal, v = new THREE.Vector3()
    g.computeBoundingBox()
    const lo = g.boundingBox.min.y, span = g.boundingBox.max.y - lo || 1
    const c = rgb(color)
    for (let i = 0; i < P.count; i++) {
      const ly = (P.getY(i) - lo) / span
      v.fromBufferAttribute(P, i).applyMatrix4(m); this.pos.push(v.x, v.y, v.z)
      const sway = typeof o.sway === 'function' ? o.sway(ly) : o.sway || 0
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); this.nor.push(v.x, v.y, v.z)
      const k = o.shade ? 1 - o.shade * (1 - ly) : 1
      this.col.push(c.x * k, c.y * k, c.z * k)
      this.fx.push(o.glow || 0, sway)
    }
    if (g !== geo) g.dispose()
    geo.dispose()
    return this
  }

  get empty() { return !this.pos.length }

  build() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3))
    g.setAttribute('fx', new THREE.Float32BufferAttribute(this.fx, 2))
    g.computeBoundingSphere()
    return g
  }

  mesh(material) { return new THREE.Mesh(this.build(), material) }
}

export const sphere = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b)
export const capsule = (r, len, seg = 10) => new THREE.CapsuleGeometry(r, len, 4, seg)
export const box = (x, y, z) => new THREE.BoxGeometry(x, y, z)
export const cone = (r, h, seg = 10) => new THREE.ConeGeometry(r, h, seg)
export const cyl = (a, b, h, seg = 10) => new THREE.CylinderGeometry(a, b, h, seg)
export const torus = (r, t, a = 8, b = 18) => new THREE.TorusGeometry(r, t, a, b)
export const rock = (r, detail = 1, rand = Math.random, jag = 0.25) => {
  const g = new THREE.IcosahedronGeometry(r, detail), p = g.attributes.position, seen = new Map()
  for (let i = 0; i < p.count; i++) {
    const key = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(3)).join()
    if (!seen.has(key)) seen.set(key, 1 + (rand() - 0.5) * jag * 2)
    const k = seen.get(key)
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k)
  }
  return g
}
export const disposeTree = root => root.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose() })
