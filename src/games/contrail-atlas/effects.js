// Small things in the air: the white trail behind an aeroplane flying high, smoke from the tyres at touchdown, rain.
import * as THREE from 'three'
import { SKY_GLSL } from './sky.js'

const OUT = /* glsl */`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>`
const N = 720, RAIN = 420, BOX = 90

export class Effects {
  constructor(sky) {
    this.group = new THREE.Group(); this.sky = sky
    // ---- puffs: a pool that is reused in turn
    this.pos = new Float32Array(N * 3); this.vel = new Float32Array(N * 3); this.info = new Float32Array(N * 4) // age, life, start size, end size
    this.next = 0; this.live = 0; this.carry = 0
    for (let i = 0; i < N; i++) this.info[i * 4] = 1e9, this.info[i * 4 + 1] = 1
    const g = this.geo = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aInfo', new THREE.BufferAttribute(this.info, 4).setUsage(THREE.DynamicDrawUsage))
    this.mat = new THREE.ShaderMaterial({
      uniforms: { ...sky, uPx: { value: 1 } }, transparent: true, depthWrite: false,
      vertexShader: /* glsl */`attribute vec4 aInfo; uniform float uPx; varying float vA; varying vec3 vWorld;
        void main() {
          float t = clamp(aInfo.x / aInfo.y, 0.0, 1.0); vWorld = position;
          vec4 mv = viewMatrix * vec4(position, 1.0);
          vA = aInfo.x > aInfo.y ? 0.0 : smoothstep(0.0, 0.06, t) * (1.0 - t) * (1.0 - t);
          gl_PointSize = min(uPx * 720.0 * mix(aInfo.z, aInfo.w, sqrt(t)) / max(-mv.z, 1.0), 140.0 * uPx);
          gl_Position = vA <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */`precision highp float; varying float vA; varying vec3 vWorld; ${SKY_GLSL}
        void main() { float r = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.25, r) * vA * 0.5; if (a < 0.004) discard;
          vec3 col = applyHaze((uSunCol * 0.55 + uAmbient * 1.5) * 0.9, vWorld, cameraPosition); gl_FragColor = vec4(col, a); ${OUT} }`,
    })
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 5; this.group.add(this.points)
    // ---- rain: streaks in a box that travels with the camera
    const rp = new Float32Array(RAIN * 6), re = new Float32Array(RAIN * 2); let s = 7; const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296 }
    for (let i = 0; i < RAIN; i++) { const x = rnd() * BOX, y = rnd() * BOX, z = rnd() * BOX; rp.set([x, y, z, x, y, z], i * 6); re[i * 2] = 0; re[i * 2 + 1] = 1 }
    const rg = this.rainGeo = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rg.setAttribute('aEnd', new THREE.BufferAttribute(re, 1))
    this.rainMat = new THREE.ShaderMaterial({
      uniforms: { ...sky, uFall: { value: new THREE.Vector3(0, -30, 0) }, uRain: { value: 0 } }, transparent: true, depthWrite: false,
      vertexShader: /* glsl */`attribute float aEnd; uniform vec3 uFall; uniform float uTime; varying float vA;
        void main() {
          vec3 p = mod(position + uFall * uTime - cameraPosition, ${BOX}.0) - ${BOX / 2}.0; // wraps round the camera
          vA = (1.0 - smoothstep(${BOX * 0.3}.0, ${BOX * 0.5}.0, length(p))) * (1.0 - aEnd * 0.6);
          gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + p + normalize(uFall) * aEnd * 1.6, 1.0);
        }`,
      fragmentShader: /* glsl */`precision highp float; varying float vA; uniform float uRain; uniform vec3 uAmbient, uSunCol;
        void main() { gl_FragColor = vec4((uAmbient * 2.0 + uSunCol * 0.25) * 1.2, vA * 0.32 * uRain); ${OUT} }`,
    })
    this.rain = new THREE.LineSegments(rg, this.rainMat); this.rain.frustumCulled = false; this.rain.renderOrder = 7; this.rain.visible = false; this.group.add(this.rain)
  }

  emit(x, y, z, vx, vy, vz, life, s0, s1) {
    const i = this.next; this.next = (i + 1) % N
    this.pos.set([x, y, z], i * 3); this.vel.set([vx, vy, vz], i * 3); this.info.set([0, life, s0, s1], i * 4)
  }
  clear() { for (let i = 0; i < N; i++) this.info[i * 4] = 1e9; this.geo.attributes.aInfo.needsUpdate = true }

  /** Puffs of white from the main wheels as they spin up. */
  smoke(f) { const P = f.plane; for (let k = 0; k < 16; k++) { const side = k % 2 ? 1 : -1, j = () => Math.random() - 0.5; this.emit(f.x + f.r[0] * side * P.span * 0.12 + j(), f.y - P.gearH + 0.3, f.z + f.r[2] * side * P.span * 0.12 + j(), f.vx * 0.25 + j() * 2, 1 + Math.random() * 1.5, f.vz * 0.25 + j() * 2, 1.1 + Math.random() * 0.8, 0.8, 4 + P.span * 0.12) } }

  /** Call every frame. `still` is true while the aeroplane is held in place above the clouds, so the trail must stream back instead. */
  update(dt, f, still, wet, px) {
    this.mat.uniforms.uPx.value = px
    const P = f.plane, high = f.y > (P.engine === 'jet' ? 6200 : 7600) && !f.onGround && !f.crashed && f.power > 0.25
    if (high) {
      this.carry += dt * 34
      const L = P.look.len * 0.55, w = P.engines >= 4 ? [-0.34, -0.17, 0.17, 0.34] : P.engines === 2 ? [-0.18, 0.18] : [0]
      for (; this.carry >= 1; this.carry--) for (const k of w) this.emit(f.x - f.f[0] * L + f.r[0] * k * P.span, f.y - f.f[1] * L - 0.2, f.z - f.f[2] * L + f.r[2] * k * P.span, still ? -f.vx : 0, still ? -f.vy : 0, still ? -f.vz : 0, still ? 7 : 16 / w.length + 4, 0.9 + P.span * 0.02, 5 + P.span * 0.16)
    }
    for (let i = 0; i < N; i++) { const a = this.info[i * 4]; if (a > this.info[i * 4 + 1]) continue; this.info[i * 4] = a + dt; this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.aInfo.needsUpdate = true
    this.rain.visible = wet > 0.02
    if (this.rain.visible) { this.rainMat.uniforms.uRain.value = wet; this.rainMat.uniforms.uFall.value.set(-f.vx * 0.6, -26 - Math.max(0, f.vy), -f.vz * 0.6) }
  }
  dispose() { this.geo.dispose(); this.mat.dispose(); this.rainGeo.dispose(); this.rainMat.dispose() }
}
