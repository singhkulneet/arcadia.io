// What moves on the land: roads through the towns with traffic on them, boats on the water, people and carts at the
// airports, herds in the fields and flocks of birds. Everything that moves is one instanced mesh animated on the
// graphics chip, so a thousand cars cost one draw.
import * as THREE from 'three'
import { SKY_GLSL } from './sky.js'

const OUT = /* glsl */`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>`
// where a mover is along its path: x = 0..1 along, y = +1 or -1 for which way it faces
const MOVE = /* glsl */`
attribute vec3 aA, aB, aSize, aCol; attribute vec4 aInfo; // aInfo: phase, metres a second, offset to the side, 0 loops / 1 goes there and back
uniform float uTime;
vec2 along(float len) {
  float s = aInfo.x + uTime * aInfo.y / max(len, 1.0);
  if (aInfo.w < 0.5) return vec2(fract(s), 1.0);
  float h = fract(s * 0.5);
  return vec2(h < 0.5 ? h * 2.0 : 2.0 - h * 2.0, h < 0.5 ? 1.0 : -1.0);
}`

function moverMaterial(sky) {
  return new THREE.ShaderMaterial({
    uniforms: sky,
    vertexShader: /* glsl */`${MOVE}
      varying vec3 vWorld, vN, vC; varying float vFront;
      void main() {
        vec3 ab = aB - aA; float len = length(ab); vec3 d = ab / max(len, 0.001); vec2 t = along(len);
        vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), d)), up = cross(d, side);
        vec3 centre = mix(aA, aB, t.x) + side * aInfo.z;
        vec3 l = position * aSize; l.xz *= t.y;
        vec3 n = normal; n.xz *= t.y;
        vWorld = centre + side * l.x + up * l.y + d * l.z; vN = side * n.x + up * n.y + d * n.z; vC = aCol; vFront = position.z * t.y;
        float dist = distance(vWorld, cameraPosition);
        gl_Position = dist > 1500.0 + 900.0 * aSize.z ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(vWorld, 1.0); // too small to see: drop it
      }`,
    fragmentShader: /* glsl */`precision highp float; varying vec3 vWorld, vN, vC; varying float vFront; ${SKY_GLSL}
      void main() {
        vec3 N = normalize(vN);
        vec3 col = vC * (uSunCol * max(dot(N, uLight), 0.0) + uAmbient * (0.6 + 0.4 * N.y));
        col += uNight * (vFront > 0.47 ? vec3(1.0, 0.95, 0.8) : vFront < -0.47 ? vec3(0.7, 0.03, 0.02) : vec3(0.0));
        gl_FragColor = vec4(applyHaze(col, vWorld, cameraPosition), 1.0); ${OUT}
      }`,
  })
}

// the same movers as points of light, so traffic shows from high up after dark
function beamMaterial(sky) {
  return new THREE.ShaderMaterial({
    uniforms: { ...sky, uPx: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`${MOVE}
      uniform float uPx, uNight; varying float vA;
      void main() {
        vec3 ab = aB - aA; float len = length(ab); vec3 d = ab / max(len, 0.001); vec2 t = along(len);
        vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), d));
        vec4 mv = viewMatrix * vec4(mix(aA, aB, t.x) + side * aInfo.z + vec3(0.0, 1.0, 0.0), 1.0); float dist = -mv.z;
        vA = uNight * (1.0 - smoothstep(14000.0, 30000.0, dist));
        gl_PointSize = clamp(uPx * 700.0 / max(dist, 1.0), 1.3 * uPx, 5.0 * uPx);
        gl_Position = vA < 0.02 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`precision highp float; varying float vA;
      void main() { float r = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.0, r); gl_FragColor = vec4(vec3(1.0, 0.9, 0.7) * a * a * vA * 1.6, 1.0); ${OUT} }`,
  })
}

function roadMaterial(sky) {
  return new THREE.ShaderMaterial({
    uniforms: sky, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
    vertexShader: /* glsl */`attribute vec2 aRoad; varying vec3 vWorld; varying vec2 vRoad; void main() { vWorld = position; vRoad = aRoad; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`precision highp float; varying vec3 vWorld; varying vec2 vRoad; ${SKY_GLSL}
      void main() { // vRoad: -1..1 across, metres along
        float edge = abs(vRoad.x), dist = distance(vWorld, cameraPosition), near = 1.0 - smoothstep(900.0, 2600.0, dist);
        float dash = step(0.5, fract(vRoad.y / 18.0)) * (1.0 - smoothstep(0.03, 0.06, edge)) * near;
        float kerb = smoothstep(0.8, 0.92, edge);
        vec3 albedo = mix(vec3(0.075, 0.077, 0.082), vec3(0.2, 0.2, 0.19), kerb);
        albedo = mix(albedo, vec3(0.62, 0.6, 0.5), dash);
        vec3 col = albedo * (uSunCol * max(uLight.y, 0.0) + uAmbient);
        col += uNight * vec3(1.0, 0.72, 0.38) * 0.05 * (1.0 - kerb); // street lighting
        gl_FragColor = vec4(applyHaze(col, vWorld, cameraPosition), 1.0); ${OUT}
      }`,
  })
}

function birdMaterial(sky) {
  return new THREE.ShaderMaterial({
    uniforms: sky, side: THREE.DoubleSide,
    vertexShader: /* glsl */`attribute vec4 aFlock, aBird; uniform float uTime; varying vec3 vWorld; varying float vShade; // aFlock: centre and circle radius; aBird: place in the flock (xyz) and phase
      void main() {
        float sp = 11.0, a = aBird.w * 0.4 + uTime * sp / aFlock.w + aFlock.x * 0.01;
        vec3 fwd = vec3(-sin(a), 0.0, cos(a)), side = vec3(cos(a), 0.0, sin(a));
        vec3 centre = aFlock.xyz + side * aFlock.w + side * aBird.x + fwd * aBird.z + vec3(0.0, aBird.y + sin(uTime * 0.7 + aBird.w) * 3.0, 0.0);
        float flap = sin(uTime * (7.0 + fract(aBird.w) * 3.0) + aBird.w * 9.0);
        vec3 l = position; l.y += abs(l.x) * flap * 0.55 - abs(l.x) * 0.1;
        vec3 bank = normalize(vec3(0.0, 1.0, 0.0) - side * 0.35);
        vWorld = centre + side * l.x + bank * l.y + fwd * l.z; vShade = 0.5 + 0.5 * flap * sign(l.x) * 0.3;
        gl_Position = distance(vWorld, cameraPosition) > 2500.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: /* glsl */`precision highp float; varying vec3 vWorld; varying float vShade; ${SKY_GLSL}
      void main() { vec3 col = vec3(0.16, 0.15, 0.14) * (uSunCol * 0.6 + uAmbient) * (0.6 + vShade); gl_FragColor = vec4(applyHaze(col, vWorld, cameraPosition), 1.0); ${OUT} }`,
  })
}

const CARS = ['#c9ccd1', '#f1f1ee', '#2b2e33', '#8b1e1e', '#274b7a', '#6d7378', '#c4a23a', '#3f6b4d', '#d8d3c4', '#1a1c20']
const CLOTHES = ['#f0c23b', '#e9412e', '#2f7fd0', '#f4f4f0', '#3aa35e', '#f08a24', '#7b4fb5', '#30343a']
const HERDS = { everest: [['#2b2320', '#3d302a', '#17120f'], 2.4, 1.5], dubai: [['#c9a06a', '#b58a55', '#d9b888'], 2.6, 2.1], sydney: [['#eeeae0', '#e2dccd', '#d2cab8'], 1.3, 0.9], lakes: [['#eeeae0', '#e2dccd', '#f4f1ea'], 1.3, 0.9],
  cape: [['#b98a52', '#a77942', '#d0a56c'], 1.8, 1.3], canyon: [['#6b4a33', '#4a3323', '#8a6547'], 2.4, 1.5], alps: [['#7a5236', '#f1ece2', '#3a2a20'], 2.3, 1.4] }

export class Life {
  constructor(sky) {
    this.group = new THREE.Group(); this.made = []
    this.moverMat = moverMaterial(sky); this.beamMat = beamMaterial(sky); this.roadMat = roadMaterial(sky); this.birdMat = birdMaterial(sky)
    this.counts = { cars: 0, boats: 0, people: 0, animals: 0, birds: 0, roadKm: 0 }
  }
  clear() { for (const m of this.made) { this.group.remove(m); m.geometry.dispose() } this.made = [] }
  add(m) { m.frustumCulled = false; this.group.add(m); this.made.push(m); return m }

  build(world, quality) {
    this.clear()
    let seed = Math.abs(Math.round(world.place.lat * 977)) + 11; const rnd = () => { seed ^= seed << 13; seed >>>= 0; seed ^= seed >>> 17; seed ^= seed << 5; seed >>>= 0; return seed / 4294967296 }
    const pick = list => list[Math.floor(rnd() * list.length)]
    const lvl = quality.level, movers = [], lights = [], col = new THREE.Color()
    const mover = (a, b, phase, speed, off, mode, size, color, lit = false) => { movers.push({ a, b, info: [phase, speed, off, mode], size, color }); if (lit) lights.push(movers[movers.length - 1]) }
    const dry = (x, z) => !world.water(x, z) && world.ground(x, z) > 0.6
    const Y = (x, z) => world.surface(x, z)
    const counts = this.counts = { cars: 0, boats: 0, people: 0, animals: 0, birds: 0, roadKm: 0 }

    // ---- roads: avenues on each town's street plan, and a highway from the airport into the biggest town
    const rp = [], rr = [], ri = []
    const strip = (x0, z0, x1, z1, w) => { // one straight piece laid on the ground
      const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz), nx = -dz / len * w / 2, nz = dx / len * w / 2, n = rp.length / 3
      for (const [x, z, u, v] of [[x0 + nx, z0 + nz, -1, 0], [x0 - nx, z0 - nz, 1, 0], [x1 + nx, z1 + nz, -1, len], [x1 - nx, z1 - nz, 1, len]]) { rp.push(x, Math.max(Y(x, z), Y((x0 + x1) / 2, (z0 + z1) / 2) * 0 + Y(x, z)) + 0.35, z); rr.push(u, v) }
      ri.push(n, n + 2, n + 1, n + 1, n + 2, n + 3); counts.roadKm += len / 1000
    }
    const carBudget = [350, 800, 1500, 2400][lvl]
    const runs = [] // straight stretches of road that traffic can use: { x0, z0, x1, z1, w }
    const line = (x0, z0, x1, z1, w, step = 110) => {
      const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / step)); let run = null
      for (let i = 0; i < n; i++) {
        const ax = x0 + (x1 - x0) * i / n, az = z0 + (z1 - z0) * i / n, bx = x0 + (x1 - x0) * (i + 1) / n, bz = z0 + (z1 - z0) * (i + 1) / n
        const ok = dry(ax, az) && dry(bx, bz) && !world.fieldAt(ax, az) && !world.fieldAt(bx, bz) && Math.abs(Y(ax, az) - Y(bx, bz)) < step * 0.16
        if (!ok) { run = null; continue }
        strip(ax, az, bx, bz, w)
        if (run && run.n < 4) { run.x1 = bx; run.z1 = bz; run.n++ } else runs.push(run = { x0: ax, z0: az, x1: bx, z1: bz, w, n: 1 })
      }
    }
    const towns = world.cities.slice().sort((a, b) => b.n * b.r - a.n * a.r)
    towns.forEach(c => {
      const ci = world.cities.indexOf(c), turn = (ci * 0.7 + 0.35) % 1.5, cs = Math.cos(turn), sn = Math.sin(turn), pitch = c.tall > 100 ? 78 : 58
      const every = (c.tall < 20 ? 10 : lvl >= 2 ? 4 : 6) * (c.r > 5000 ? 2 : 1), R = c.r * 0.95, kmax = Math.floor(R / pitch)
      for (let k = -Math.floor(kmax / every) * every; k <= kmax && counts.roadKm < [350, 600, 900, 1300][lvl]; k += every) {
        const o = (k + 0.5) * pitch, h = Math.sqrt(Math.max(0, R * R - o * o)); if (h < 200) continue
        const w = k === 0 || Math.abs(k) % (every * 3) === 0 ? 20 : 12
        line(c.x + (-h) * cs - o * sn, c.z + (-h) * sn + o * cs, c.x + h * cs - o * sn, c.z + h * sn + o * cs, w)
        line(c.x + o * cs - (-h) * sn, c.z + o * sn + (-h) * cs, c.x + o * cs - h * sn, c.z + o * sn + h * cs, w)
      }
    })
    const a0 = world.airports[0]
    if (towns.length && !a0.shelf) { const c = towns.reduce((b, q) => Math.hypot(q.x - a0.x, q.z - a0.z) < Math.hypot(b.x - a0.x, b.z - a0.z) ? q : b), off = a0.width / 2 + 330, sx = a0.x - a0.dz * off, sz = a0.z + a0.dx * off; line(sx, sz, c.x, c.z, 24) }

    // ---- traffic
    const totalLen = runs.reduce((s, r) => s + Math.hypot(r.x1 - r.x0, r.z1 - r.z0), 0) || 1
    for (const r of runs) {
      const len = Math.hypot(r.x1 - r.x0, r.z1 - r.z0), want = carBudget * len / totalLen, n = Math.floor(want) + (rnd() < want % 1 ? 1 : 0)
      const A = [r.x0, Y(r.x0, r.z0) + 0.4, r.z0], B = [r.x1, Y(r.x1, r.z1) + 0.4, r.z1], speed = r.w > 20 ? 27 : r.w > 14 ? 17 : 12
      for (let i = 0; i < n; i++) {
        const back = rnd() < 0.5, truck = rnd() < 0.08, bus = !truck && rnd() < 0.05
        mover(back ? B : A, back ? A : B, rnd(), speed * (0.85 + rnd() * 0.3), -(r.w * 0.2), 0, truck ? [2.5, 3.2, 11] : bus ? [2.5, 3, 10] : [1.9, 1.5, 4.5], truck ? pick(['#d9d9d6', '#b23a2e', '#2f5d8a']) : bus ? pick(['#d0342c', '#e8b21e', '#2f7fd0']) : pick(CARS), true)
        counts.cars++
      }
    }

    // ---- boats on the water near the towns
    const boats = [18, 30, 45, 60][lvl]
    for (let tries = 0; tries < boats * 14 && counts.boats < boats && towns.length; tries++) {
      const c = pick(towns), an = rnd() * 6.283, rr2 = c.r * (0.3 + rnd() * 1.5), x = c.x + Math.cos(an) * rr2, z = c.z + Math.sin(an) * rr2, hd = rnd() * 6.283, len = 500 + rnd() * 1500
      let ok = true; for (let k = 0; k <= 5 && ok; k++) { const px = x + Math.sin(hd) * len * k / 5, pz = z - Math.cos(hd) * len * k / 5; ok = world.water(px, pz) && world.water(px + 60, pz) && world.water(px, pz + 60) && Math.abs(px) < world.size / 2 && Math.abs(pz) < world.size / 2 }
      if (!ok) continue
      const big = rnd() < 0.2, y = Y(x, z) - (big ? 2 : 0.6)
      mover([x, y, z], [x + Math.sin(hd) * len, y, z - Math.cos(hd) * len], rnd() * 2, big ? 7 : 4, 0, 1, big ? [22, 14, 130] : rnd() < 0.5 ? [4, 9, 12] : [5, 3.5, 18], big ? pick(['#7a2f28', '#27405e', '#2c2f33']) : '#f4f4f0', true)
      counts.boats++
    }

    // ---- at the airports: people on the apron, carts, a bus
    for (const a of world.airports) {
      const put = (across, alongR, up = 0.15) => { const x = a.x + a.dx * alongR - a.dz * across, z = a.z + a.dz * alongR + a.dx * across; return [x, Y(x, z) + up, z] }
      const off = a.shelf ? a.width / 2 + 22 : a.width / 2 + 150, apronX = a.shelf ? off : off + 95, apronL = a.shelf ? 90 : Math.min(a.length * 0.3, 620), mid = a.shelf ? a.half - 70 : 0
      const folk = a.shelf ? 14 : [26, 40, 60, 80][lvl]
      for (let i = 0; i < folk; i++) {
        const x = apronX + (a.shelf ? 8 + rnd() * 10 : 20 + rnd() * 55), s = mid + (rnd() - 0.5) * apronL * 0.8, far = 6 + rnd() * 30, wayX = rnd() < 0.5
        mover(put(x, s), put(x + (wayX ? far * (rnd() < 0.5 ? -1 : 1) * 0.5 : 0), s + (wayX ? 0 : far)), rnd() * 2, rnd() < 0.25 ? 0.01 : 1.1 + rnd() * 0.5, 0, 1, [0.5, 1.75, 0.32], pick(CLOTHES))
        counts.people++
      }
      if (!a.shelf) for (let i = 0; i < 10; i++) { const x = apronX - 60 + rnd() * 90, s0 = (rnd() - 0.5) * apronL * 0.9, s1 = (rnd() - 0.5) * apronL * 0.9; if (Math.abs(s1 - s0) < 40) continue; const kind = rnd(); mover(put(x, s0, 0.2), put(x, s1, 0.2), rnd() * 2, 5 + rnd() * 4, 0, 1, kind < 0.5 ? [1.6, 1.4, 3.2] : kind < 0.8 ? [2.4, 2.6, 7] : [2.6, 3.1, 11], kind < 0.5 ? '#f0c23b' : kind < 0.8 ? '#f4f4f0' : '#2f7fd0', true) }
    }

    // ---- herds on open ground near the airports
    const herd = HERDS[world.place.id] || [['#7a5236', '#f1ece2', '#2b2622', '#a37a54'], 2.2, 1.4]
    const herds = [5, 8, 12, 16][lvl]
    for (let h = 0, tries = 0; h < herds && tries < herds * 30; tries++) {
      const a = world.airports[0], an = rnd() * 6.283, d = 500 + rnd() * 5500, cx = a.x + Math.cos(an) * d, cz = a.z + Math.sin(an) * d
      if (!dry(cx, cz) || world.fieldAt(cx, cz) || world.level(cx, cz) < 0.97 || world.cities.some(c => Math.hypot(c.x - cx, c.z - cz) < c.r * 0.9) || world.runwayAt(cx, cz, 120)) continue
      h++
      for (let i = 0, n = 8 + Math.floor(rnd() * 12); i < n; i++) {
        const x = cx + (rnd() - 0.5) * 120, z = cz + (rnd() - 0.5) * 120, hd = rnd() * 6.283, far = 5 + rnd() * 25, x1 = x + Math.sin(hd) * far, z1 = z - Math.cos(hd) * far
        if (!dry(x, z) || !dry(x1, z1)) continue
        const k = 0.8 + rnd() * 0.4
        mover([x, Y(x, z), z], [x1, Y(x1, z1), z1], rnd() * 2, 0.15 + rnd() * 0.4, 0, 1, [herd[2] * 0.45 * k, herd[2] * k, herd[1] * k], pick(herd[0]))
        counts.animals++
      }
    }

    // ---- assemble the movers
    if (movers.length) {
      const fill = (list, geo, instanced) => {
        const n = list.length, A = new Float32Array(n * 3), B = new Float32Array(n * 3), S = new Float32Array(n * 3), C = new Float32Array(n * 3), I = new Float32Array(n * 4)
        list.forEach((m, i) => { A.set(m.a, i * 3); B.set(m.b, i * 3); S.set(m.size, i * 3); col.set(m.color).convertSRGBToLinear().multiplyScalar(0.7); C.set([col.r, col.g, col.b], i * 3); I.set(m.info, i * 4) })
        const T = instanced ? THREE.InstancedBufferAttribute : THREE.BufferAttribute
        geo.setAttribute('aA', new T(A, 3)); geo.setAttribute('aB', new T(B, 3)); geo.setAttribute('aSize', new T(S, 3)); geo.setAttribute('aCol', new T(C, 3)); geo.setAttribute('aInfo', new T(I, 4))
        return geo
      }
      const body = new THREE.BoxGeometry(1, 1, 1); body.translate(0, 0.5, 0)
      const ig = new THREE.InstancedBufferGeometry(); ig.index = body.index; ig.setAttribute('position', body.attributes.position); ig.setAttribute('normal', body.attributes.normal); ig.instanceCount = movers.length
      this.add(new THREE.Mesh(fill(movers, ig, true), this.moverMat))
      if (lights.length) { const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(lights.length * 3), 3)); const pts = this.add(new THREE.Points(fill(lights, pg, false), this.beamMat)); pts.renderOrder = 6; this.beams = pts }
    }
    if (ri.length) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(rp), 3)); g.setAttribute('aRoad', new THREE.BufferAttribute(new Float32Array(rr), 2)); g.setIndex(ri)
      this.add(new THREE.Mesh(g, this.roadMat)).renderOrder = -5
    }

    // ---- flocks of birds, circling near the airports and the shore
    const flocks = [4, 6, 9, 12][lvl], fl = [], bd = []
    for (let i = 0; i < flocks; i++) {
      const a = world.airports[i % world.airports.length], an = rnd() * 6.283, d = 400 + rnd() * 3200, x = a.x + Math.cos(an) * d, z = a.z + Math.sin(an) * d
      if (world.runwayAt(x, z, 400)) continue // not over the runway itself
      const y = Y(x, z) + 30 + rnd() * 160, R = 90 + rnd() * 220
      for (let k = 0, n = 8 + Math.floor(rnd() * 14); k < n; k++) { const row = Math.ceil(k / 2), sd = k % 2 ? 1 : -1; fl.push(x, y, z, R); bd.push(sd * row * 2.6 + (rnd() - 0.5), (rnd() - 0.5) * 2, -row * 2.4 + (rnd() - 0.5), i * 3.7 + k * 0.13); counts.birds++ }
    }
    if (fl.length) {
      const g = new THREE.InstancedBufferGeometry()
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0.5, -1.1, 0, -0.1, 0, 0, -0.25, 0, 0, 0.5, 0, 0, -0.25, 1.1, 0, -0.1]), 3))
      g.setAttribute('aFlock', new THREE.InstancedBufferAttribute(new Float32Array(fl), 4)); g.setAttribute('aBird', new THREE.InstancedBufferAttribute(new Float32Array(bd), 4)); g.instanceCount = fl.length / 4
      this.add(new THREE.Mesh(g, this.birdMat))
    }
  }

  update(px, night) { this.beamMat.uniforms.uPx.value = px; if (this.beams) this.beams.visible = night > 0.05 }
  dispose() { this.clear(); this.moverMat.dispose(); this.beamMat.dispose(); this.roadMat.dispose(); this.birdMat.dispose() }
}
