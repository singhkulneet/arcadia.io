// Clouds: soft puffs that always face the camera, gathered into heaps, lit on the sun's side; and a thin high layer.
import * as THREE from 'three'
import { SKY_GLSL } from './sky.js'

const R = 46000 // clouds live in a square this far each way from the camera, and wrap round as it moves

function puffAtlas() {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S * 2
  const g = c.getContext('2d'); let seed = 7
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let t = 0; t < 4; t++) {
    const ox = (t % 2) * S, oy = Math.floor(t / 2) * S
    g.save(); g.beginPath(); g.rect(ox, oy, S, S); g.clip()
    for (let i = 0; i < 46; i++) {
      const a = rnd() * 6.283, d = Math.pow(rnd(), 0.7) * S * 0.27, x = ox + S / 2 + Math.cos(a) * d * 1.15, y = oy + S * 0.55 + Math.sin(a) * d * 0.62 - (i < 12 ? S * 0.08 : 0), r = S * (0.10 + rnd() * 0.13)
      const gr = g.createRadialGradient(x, y, 0, x, y, r)
      gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)')
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill()
    }
    g.restore()
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter
  return t
}

export class Clouds {
  constructor(sky, noise, quality) {
    this.sky = sky; this.group = new THREE.Group(); this.atlas = puffAtlas(); this.inside = 0
    this.mat = new THREE.ShaderMaterial({
      uniforms: { ...sky, tPuff: { value: this.atlas }, uDark: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */`
        attribute vec4 aPuff; attribute vec3 aLook; // centre and size; tile, sun-side light, turn
        varying vec2 vUv; varying vec3 vWorld; varying float vLit; varying float vFade;
        void main() {
          vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          float c = cos(aLook.z), s = sin(aLook.z); vec2 q = vec2(position.x * c - position.y * s, position.x * s + position.y * c);
          vWorld = aPuff.xyz + (right * q.x + up * q.y) * aPuff.w;
          vUv = (position.xy + 0.5) * 0.5 + vec2(mod(aLook.x, 2.0), floor(aLook.x / 2.0)) * 0.5;
          vLit = aLook.y + q.y * 0.35;
          vec2 d = abs(aPuff.xz - cameraPosition.xz) / ${R.toFixed(1)};
          vFade = 1.0 - smoothstep(0.72, 0.98, max(d.x, d.y));
          gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
        }`,
      fragmentShader: /* glsl */`precision highp float;
        uniform sampler2D tPuff; uniform float uDark; varying vec2 vUv; varying vec3 vWorld; varying float vLit; varying float vFade;
        ${SKY_GLSL}
        void main() {
          float a = texture2D(tPuff, vUv).a;
          vec3 v = vWorld - cameraPosition; float dist = length(v);
          a *= vFade * smoothstep(40.0, 380.0, dist);
          if (a < 0.004) discard;
          float lit = clamp(vLit, 0.0, 1.0);
          vec3 shadow = uAmbient * 2.3 + uSunCol * 0.10 + uHorizon * 0.12, bright = uSunCol * 0.62 + uAmbient * 1.7;
          vec3 col = mix(shadow, bright, smoothstep(0.15, 0.95, lit)) * (1.0 - uDark * 0.62);
          col *= 0.86 + 0.14 * smoothstep(0.1, 0.7, a);
          float s = max(dot(v / dist, uSun), 0.0);
          col += uSunCol * pow(s, 14.0) * (1.0 - a) * 0.3; // light through the thin edges
          col = mix(col, skyColor(normalize(vec3(v.x, max(v.y, 0.0) * 0.6 + 0.012 * dist, v.z))), hazeAmount(vWorld, cameraPosition, dist) * 0.85);
          gl_FragColor = vec4(col, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor.rgb *= a;
        }`,
    })
    // the high, thin layer
    this.high = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      uniforms: { ...sky, tNoise: { value: noise }, uHigh: { value: 0.4 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: /* glsl */`varying vec3 vWorld; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */`precision highp float; uniform sampler2D tNoise; uniform float uHigh; varying vec3 vWorld; ${SKY_GLSL}
        void main() {
          vec2 p = vWorld.xz + uDrift * 3.0;
          float n = texture2D(tNoise, p / vec2(61000.0, 23000.0)).r * 0.6 + texture2D(tNoise, p / vec2(17000.0, 9000.0) + 0.3).r * 0.3 + texture2D(tNoise, p / 4100.0).a * 0.1;
          float a = smoothstep(0.62 - uHigh * 0.3, 0.9 - uHigh * 0.2, n) * (0.35 + 0.5 * uHigh);
          vec3 v = vWorld - cameraPosition; float dist = length(v);
          a *= 1.0 - smoothstep(60000.0, 170000.0, dist);
          a *= smoothstep(0.0, 900.0, abs(v.y));
          vec3 col = uSunCol * (0.30 + 0.5 * pow(max(dot(v / dist, uSun), 0.0), 5.0)) + uAmbient * 1.5 + uGlow * 0.25;
          gl_FragColor = vec4(col, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }))
    this.high.rotation.x = -Math.PI / 2; this.high.scale.setScalar(360000); this.high.frustumCulled = false; this.high.renderOrder = 4
    this.group.add(this.high)
    // a solid floor of cloud, for crossing between places high above the weather
    this.deck = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      uniforms: { ...sky, tNoise: { value: noise } }, depthWrite: true,
      vertexShader: /* glsl */`varying vec3 vWorld; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */`precision highp float; uniform sampler2D tNoise; varying vec3 vWorld; ${SKY_GLSL}
        void main() {
          vec2 p = vWorld.xz + uDrift;
          vec4 a = texture2D(tNoise, p / 26000.0), b = texture2D(tNoise, p / 6100.0 + 0.4), c = texture2D(tNoise, p / 1300.0 + 0.7);
          vec3 v = vWorld - cameraPosition; float dist = length(v), fine = 1.0 - smoothstep(4000.0, 40000.0, dist);
          vec2 g = (a.yz - 0.5) * 1.2 + (b.yz - 0.5) * 1.0 + (c.yz - 0.5) * 0.6 * fine;
          vec3 N = normalize(vec3(-g.x * 2.2, 1.0, -g.y * 2.2));
          float bump = a.r * 0.5 + b.r * 0.35 + c.r * 0.15 * fine;
          vec3 col = (uSunCol * (0.16 + 0.62 * max(dot(N, uLight), 0.0)) + uAmbient * 1.9) * (0.62 + 0.5 * bump);
          col += uSunCol * pow(max(dot(reflect(v / dist, N), uSun), 0.0), 6.0) * 0.12;
          col = mix(col, skyColor(normalize(vec3(v.x, max(v.y, 0.0) * 0.6 + 0.012 * dist, v.z))), 1.0 - exp(-dist / 150000.0));
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }))
    this.deck.rotation.x = -Math.PI / 2; this.deck.scale.setScalar(900000); this.deck.frustumCulled = false; this.deck.visible = false
    this.group.add(this.deck)
    this.count = 0; this.heaps = []
    this.setQuality(quality)
  }

  setQuality(q) { const n = [260, 520, 900, 1300][q.level]; if (n !== this.max) { this.max = n; if (this.layout) this.lay(this.layout) } }

  /** Scatter heaps for a weather, with their bases `base` metres up. */
  lay(layout) {
    this.layout = layout
    const { cover, base, seed, dark = 0 } = layout
    let s = seed >>> 0 || 1; const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296 }
    const n = Math.round(this.max * (0.25 + 0.75 * Math.min(1, cover)))
    const puffs = []; this.heaps = []
    while (puffs.length < n) {
      const big = rnd() < 0.2 + cover * 0.3, cx = (rnd() * 2 - 1) * R, cz = (rnd() * 2 - 1) * R, cy = base + rnd() * 500, w = (big ? 1500 : 700) * (0.7 + rnd() * 0.8) * (1 + cover * 0.6), m = big ? 11 + Math.floor(rnd() * 7) : 5 + Math.floor(rnd() * 4)
      this.heaps.push({ x: cx, y: cy + w * 0.2, z: cz, r: w * 0.9 })
      for (let i = 0; i < m && puffs.length < n; i++) {
        const a = rnd() * 6.283, d = Math.sqrt(rnd()) * w * 0.8, up = Math.pow(rnd(), 1.6) * w * (big ? 0.75 : 0.4) * (1 - d / w * 0.6), size = w * (0.85 + rnd() * 0.6) * (1 - up / w * 0.4)
        puffs.push({ x: cx + Math.cos(a) * d, y: cy + up + size * 0.16, z: cz + Math.sin(a) * d * 0.8, size, tile: Math.floor(rnd() * 4), ox: Math.cos(a) * d / w, oy: up / w, oz: Math.sin(a) * d / w, turn: (rnd() - 0.5) * 0.5 })
      }
    }
    this.puffs = puffs
    if (this.mesh) { this.group.remove(this.mesh); this.mesh.geometry.dispose() }
    const g = new THREE.InstancedBufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3])
    this.aPuff = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.aLook = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3)
    this.aPuff.setUsage(THREE.DynamicDrawUsage); this.aLook.setUsage(THREE.DynamicDrawUsage)
    g.setAttribute('aPuff', this.aPuff); g.setAttribute('aLook', this.aLook); g.instanceCount = n
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5
    this.group.add(this.mesh)
    this.mat.uniforms.uDark.value = dark; this.high.material.uniforms.uHigh.value = layout.high ?? 0.4
    this.high.position.y = base + 7200
    this.since = 1e9
  }

  /** Wraps the heaps round the camera and puts the far ones first. A few times a second is plenty. */
  update(cam, dt) {
    this.high.position.x = this.deck.position.x = cam.x; this.high.position.z = this.deck.position.z = cam.z
    if (!this.puffs) return
    this.since += dt
    if (this.since < 0.35) return
    this.since = 0
    const sun = this.sky.uSun.value, wrap = (v, c) => { let d = (v - c) % (2 * R); if (d > R) d -= 2 * R; else if (d < -R) d += 2 * R; return c + d }
    const P = this.puffs, dx = this.sky.uDrift.value.x * 0.6, dz = this.sky.uDrift.value.y * 0.6
    for (const p of P) { p.wx = wrap(p.x + dx, cam.x); p.wz = wrap(p.z + dz, cam.z); p.d = (p.wx - cam.x) ** 2 + (p.y - cam.y) ** 2 + (p.wz - cam.z) ** 2 }
    P.sort((a, b) => b.d - a.d)
    const A = this.aPuff.array, L = this.aLook.array
    for (let i = 0; i < P.length; i++) {
      const p = P[i]
      A[i * 4] = p.wx; A[i * 4 + 1] = p.y; A[i * 4 + 2] = p.wz; A[i * 4 + 3] = p.size
      L[i * 3] = p.tile; L[i * 3 + 1] = 0.5 + 0.5 * (p.ox * sun.x + (p.oy * 1.6 - 0.2) * Math.max(0.25, sun.y) + p.oz * sun.z); L[i * 3 + 2] = p.turn
    }
    this.aPuff.needsUpdate = true; this.aLook.needsUpdate = true
    let inside = 0
    for (const h of this.heaps) { const d = Math.hypot(wrap(h.x + dx, cam.x) - cam.x, (h.y - cam.y) * 1.8, wrap(h.z + dz, cam.z) - cam.z); if (d < h.r) inside = Math.max(inside, 1 - d / h.r) }
    this.inside = inside
  }

  /** A floor of cloud at this height, or none. */
  setDeck(y) { this.deck.visible = y != null; if (y != null) this.deck.position.y = y }

  dispose() { this.deck.geometry.dispose(); this.deck.material.dispose(); this.atlas.dispose(); this.mat.dispose(); this.high.geometry.dispose(); this.high.material.dispose(); if (this.mesh) this.mesh.geometry.dispose() }
}
