// Particles, trails, shields and bolts: everything that sparkles.
import * as THREE from 'three'
import { rgb } from './gfx.js'

// shape: 0 soft glow, 1 streak, 2 star, 3 ring, 4 puff
class Particles {
  constructor(max, additive) {
    this.max = max; this.list = []
    const g = new THREE.InstancedBufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3))
    g.setIndex([0, 1, 2, 0, 2, 3])
    const attr = (name, n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a }
    this.at = attr('at', 3); this.dims = attr('dims', 4); this.tint = attr('tint', 4)
    g.instanceCount = 0
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `attribute vec3 at; attribute vec4 dims, tint; varying vec2 vU; varying vec4 vT; varying float vS;
        void main() { vU = position.xy; vT = tint; vS = dims.w; float c = cos(dims.z), s = sin(dims.z);
          vec2 q = position.xy * dims.xy; q = vec2(q.x * c - q.y * s, q.x * s + q.y * c);
          vec4 mv = modelViewMatrix * vec4(at, 1.0); mv.xy += q; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec2 vU; varying vec4 vT; varying float vS;
        void main() { float r = length(vU), a;
          if (vS < 0.5) a = pow(max(1.0 - r, 0.0), 1.6);
          else if (vS < 1.5) a = smoothstep(1.0, 0.2, abs(vU.y) + abs(vU.x) * abs(vU.x));
          else if (vS < 2.5) { float k = abs(vU.x * vU.y) * 9.0 + r * 0.8; a = smoothstep(1.0, 0.45, k); }
          else if (vS < 3.5) a = smoothstep(0.16, 0.0, abs(r - 0.82));
          else a = smoothstep(1.0, 0.6, r);
          if (a <= 0.003) discard;
          gl_FragColor = vec4(vT.rgb, a * vT.a); }`,
    }))
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = additive ? 8 : 7
  }

  spawn(o) { if (this.list.length >= this.max) this.list.shift(); this.list.push({ z: 0.4, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, rot: 0, spin: 0, grow: 0, a: 1, aspect: 1, shape: 0, age: 0, ...o, c: rgb(o.color || '#ffffff') }) }

  update(dt) {
    const L = this.list
    let n = 0
    for (const p of L) {
      p.age += dt
      if (p.age >= p.life) continue
      p.vy -= p.g * dt
      const k = Math.max(0, 1 - p.drag * dt)
      p.vx *= k; p.vy *= k
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.spin * dt
      L[n] = p
      const t = p.age / p.life, size = Math.max(0, p.size + p.grow * t)
      const stretch = p.shape === 1 ? 1 + Math.hypot(p.vx, p.vy) * 0.09 : p.aspect
      this.at.setXYZ(n, p.x, p.y, p.z)
      this.dims.setXYZW(n, size * stretch, size, p.shape === 1 ? Math.atan2(p.vy, p.vx) : p.rot, p.shape)
      this.tint.setXYZW(n, p.c.x, p.c.y, p.c.z, p.a * (1 - t * t))
      n++
    }
    L.length = n
    this.mesh.geometry.instanceCount = n
    for (const a of [this.at, this.dims, this.tint]) a.needsUpdate = true
  }
}

/** A ribbon that follows a fist, foot or blade. */
function makeTrail(color) {
  const N = 12
  const g = new THREE.BufferGeometry()
  const pos = new THREE.BufferAttribute(new Float32Array(N * 6), 3), alpha = new THREE.BufferAttribute(new Float32Array(N * 2), 1)
  pos.setUsage(THREE.DynamicDrawUsage); alpha.setUsage(THREE.DynamicDrawUsage)
  g.setAttribute('position', pos); g.setAttribute('al', alpha)
  const idx = []
  for (let i = 0; i < N - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
  g.setIndex(idx)
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uC: { value: rgb(color) } },
    vertexShader: 'attribute float al; varying float vA; void main() { vA = al; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uC; varying float vA; void main() { gl_FragColor = vec4(mix(uC, vec3(1.0), vA * 0.5), vA); }',
  }))
  mesh.frustumCulled = false; mesh.renderOrder = 6
  const pts = []
  return {
    mesh,
    /** inner/outer: world points this frame, or null when nothing is swinging. */
    push(inner, outer) {
      if (inner) pts.unshift([inner.x, inner.y, inner.z, outer.x, outer.y, outer.z, 1])
      for (const p of pts) p[6] -= inner ? 0.1 : 0.22
      while (pts.length > N || pts.length && pts[pts.length - 1][6] <= 0) pts.pop()
      mesh.visible = pts.length > 1
      for (let i = 0; i < N; i++) {
        const p = pts[Math.min(i, pts.length - 1)]
        if (!p) return
        pos.setXYZ(i * 2, p[0], p[1], p[2]); pos.setXYZ(i * 2 + 1, p[3], p[4], p[5])
        const a = i < pts.length ? Math.max(0, p[6]) * (1 - i / N) : 0
        alpha.setX(i * 2, a * 0.15); alpha.setX(i * 2 + 1, a * 0.8)
      }
      pos.needsUpdate = true; alpha.needsUpdate = true
    },
  }
}

const bubbleMaterial = color => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { uC: { value: rgb(color) }, uA: { value: 1 }, uTime: { value: 0 } },
  vertexShader: 'varying vec3 vN, vV, vP; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = -mv.xyz; vP = position; gl_Position = projectionMatrix * mv; }',
  fragmentShader: `uniform vec3 uC; uniform float uA, uTime; varying vec3 vN, vV, vP;
    void main() { float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0);
      float hex = smoothstep(0.93, 1.0, abs(sin(vP.y * 13.0 + uTime * 3.0)));
      gl_FragColor = vec4(mix(uC, vec3(1.0), f * 0.6), (0.12 + f * 0.75 + hex * 0.12) * uA); }`,
})

function column(color) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uC: { value: rgb(color) }, uA: { value: 1 }, uTime: { value: 0 }, uJag: { value: 0 } },
    vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uC; uniform float uA, uTime, uJag; varying vec2 vU;
      void main() { float w = sin(vU.y * 31.0 - uTime * 40.0) * 0.1 + sin(vU.y * 13.0 + uTime * 27.0) * 0.14;
        float x = abs(vU.x - 0.5 - w * uJag) * 2.0;
        float core = smoothstep(mix(0.45, 0.14, uJag), 0.0, x), halo = max(1.0 - x, 0.0);
        float flick = 0.8 + 0.2 * sin(vU.y * 20.0 - uTime * 30.0);
        gl_FragColor = vec4(mix(uC, vec3(1.0), core), (core + halo * halo * 0.6) * uA * flick * smoothstep(1.0, 0.75, vU.y)); }`,
  }))
  m.renderOrder = 9
  return m
}

export function createFx(scene) {
  const glow = new Particles(700, true), solid = new Particles(260, false)
  scene.add(glow.mesh, solid.mesh)
  const columns = []
  let budget = 1
  const R = (a, b) => a + Math.random() * (b - a)

  const burst = (sys, n, o, vary) => { for (let i = 0; i < Math.ceil(n * budget); i++) sys.spawn({ ...o, ...vary(i) }) }

  return {
    glow, solid,
    setBudget(b) { budget = b },
    trail(color) { const t = makeTrail(color); scene.add(t.mesh); return t },
    bubble(color, radius) { const m = new THREE.Mesh(new THREE.SphereGeometry(radius, 24, 16), bubbleMaterial(color)); m.renderOrder = 9; scene.add(m); return m },

    hit(x, y, dir, power, color) {
      const big = power > 16
      glow.spawn({ x, y, life: 0.13, size: 0.7 + power * 0.05, grow: 0.9, color: '#fff6d0' })
      glow.spawn({ x, y, life: 0.22, size: 0.3, grow: 0.9 + power * 0.07, shape: 3, color, a: 0.9 })
      glow.spawn({ x, y, z: 0.6, life: 0.18, size: 0.8 + power * 0.045, shape: 2, rot: R(-0.4, 0.4), grow: -0.3 })
      burst(glow, 6 + power * 0.7, { x, y, shape: 1, size: 0.06, drag: 4 }, () => { const a = R(0, 6.28), s = R(5, 9 + power * 0.6); return { vx: Math.cos(a) * s + dir * power * 0.3, vy: Math.sin(a) * s, life: R(0.16, 0.4), color: Math.random() < 0.5 ? '#ffffff' : color } })
      if (big) { glow.spawn({ x, y, life: 0.3, size: 0.6, grow: 5, shape: 3, color: '#ffffff', a: 0.7 }); burst(glow, 10, { x, y, shape: 2, g: 14, drag: 1.5 }, () => ({ vx: R(-9, 9), vy: R(-3, 12), life: R(0.3, 0.7), size: R(0.12, 0.3), spin: R(-8, 8), color: '#ffe566' })) }
    },
    block(x, y) { glow.spawn({ x, y, life: 0.2, size: 0.4, grow: 1.2, shape: 3, color: '#bfe8ff' }); burst(glow, 6, { x, y, shape: 1, size: 0.05 }, () => ({ vx: R(-7, 7), vy: R(-5, 7), life: 0.2, color: '#bfe8ff' })) },
    dust(x, y, n = 6, spread = 3, color = '#f3eee0') { burst(solid, n, { x, y, color, shape: 4, a: 0.55, drag: 4 }, () => ({ x: x + R(-0.3, 0.3), y: y + R(0, 0.15), z: R(-0.4, 0.6), vx: R(-spread, spread), vy: R(0.2, 1.6), size: R(0.1, 0.22), grow: R(0.1, 0.3), life: R(0.25, 0.55) })) },
    ring(x, y, color, size = 3, life = 0.4) { glow.spawn({ x, y, life, size: 0.3, grow: size, shape: 3, color }) },
    flare(x, y, color, size = 1.4, life = 0.25) { glow.spawn({ x, y, life, size, color, grow: size * 0.4 }) },
    sparkle(x, y, color, n = 8, r = 0.8) { burst(glow, n, { shape: 2, color, drag: 2 }, () => ({ x: x + R(-r, r), y: y + R(-r, r), z: R(0.2, 0.9), vy: R(0.5, 2.5), vx: R(-0.8, 0.8), size: R(0.08, 0.2), life: R(0.35, 0.8), spin: R(-4, 4) })) },
    gather(x, y, color) { burst(glow, 5, { color, shape: 1, size: 0.05 }, () => { const a = R(0, 6.28), d = R(1.6, 2.4); return { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: -Math.cos(a) * d * 4, vy: -Math.sin(a) * d * 4, life: 0.24 } }) },
    explode(x, y) {
      glow.spawn({ x, y, life: 0.25, size: 2.6, grow: 2.5, color: '#fff2c0' })
      glow.spawn({ x, y, life: 0.45, size: 0.5, grow: 5, shape: 3, color: '#ffb060' })
      burst(solid, 16, { shape: 4, a: 0.7, drag: 3 }, () => ({ x: x + R(-0.6, 0.6), y: y + R(-0.4, 0.8), z: R(-0.3, 0.8), vx: R(-5, 5), vy: R(-1, 6), size: R(0.25, 0.6), grow: R(0.3, 0.8), life: R(0.4, 0.9), color: Math.random() < 0.5 ? '#5a4a60' : '#8a7a8a' }))
      burst(glow, 26, { x, y, shape: 1, size: 0.09, g: 16, drag: 1.5 }, () => ({ vx: R(-14, 14), vy: R(-7, 15), life: R(0.25, 0.7), color: Math.random() < 0.5 ? '#ffcf4d' : '#ff6a3d' }))
    },
    /** The blast when someone is knocked clean out of the arena. */
    ko(x, y, color) {
      const a = Math.atan2(4 - y, -x)
      burst(glow, 46, { x, y, shape: 1, drag: 1.2 }, () => { const s = R(8, 34), d = a + R(-0.45, 0.45); return { vx: Math.cos(d) * s, vy: Math.sin(d) * s, life: R(0.35, 0.95), size: R(0.08, 0.3), color: Math.random() < 0.4 ? '#ffffff' : color } })
      for (let i = 0; i < 3; i++) glow.spawn({ x, y, life: 0.5 + i * 0.18, size: 0.5 + i, grow: 8 + i * 3, shape: 3, color: i === 1 ? '#ffffff' : color })
      glow.spawn({ x, y, life: 0.4, size: 5, grow: 4, color })
      burst(glow, 14, { x, y, shape: 2, drag: 2 }, () => ({ vx: R(-10, 10), vy: R(-6, 12), size: R(0.2, 0.5), life: R(0.5, 1.2), spin: R(-6, 6), color: '#ffffff' }))
    },
    column(x, y, color, width, height, life, jag = 0) {
      const m = column(color)
      m.position.set(x, y + height / 2, 0.3); m.scale.set(width, height, 1); m.material.uniforms.uJag.value = jag
      scene.add(m); columns.push({ m, life, age: 0 })
    },
    /** A wide beam from x toward dir, for as long as the move lasts. */
    beam(x, y, dir, color, life, width = 4.2) {
      const m = column(color)
      m.position.set(x + dir * 19, y, 0.3); m.rotation.z = -dir * Math.PI / 2; m.scale.set(width, 37, 1)
      scene.add(m); columns.push({ m, life, age: 0 })
    },
    update(dt, time) {
      glow.update(dt); solid.update(dt)
      for (let i = columns.length - 1; i >= 0; i--) {
        const c = columns[i]
        c.age += dt
        c.m.material.uniforms.uTime.value = time
        c.m.material.uniforms.uA.value = Math.min(1, (c.life - c.age) * 6)
        if (c.age >= c.life) { scene.remove(c.m); c.m.geometry.dispose(); c.m.material.dispose(); columns.splice(i, 1) }
      }
    },
  }
}
