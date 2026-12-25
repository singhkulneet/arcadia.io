// Turns a running match into a picture: camera, fighters, items, effects.
import * as THREE from 'three'
import { createRenderer, applyView } from '../../core/gfx.js'
import { Builder, litMaterial, light, rgb, sphere, box, cone, cyl, torus, rock, seeded, disposeTree } from './gfx.js'
import { buildFighter, targetPose } from './models.js'
import { buildStage } from './stage.js'
import { makeMatch } from './sim.js'
import { createFx } from './fx.js'
import { FIGHTERS } from './data.js'

const PI = Math.PI
export const TEAM_COLORS = ['#ff5a5f', '#4ea8ff', '#ffc93d', '#63d471']

/** Small props, built once and shared. */
function propGeometry(kind) {
  const b = new Builder(), r = seeded(3)
  if (kind === 'apple') { b.add(sphere(0.32), '#ff4d5e', { p: [0, 0.32, 0], glow: 0.2 }); b.add(cyl(0.025, 0.03, 0.18), '#6b4a2e', { p: [0, 0.68, 0] }); b.add(sphere(0.12), '#63d471', { p: [0.12, 0.68, 0], s: [1.2, 0.35, 0.8], glow: 0.3 }) }
  else if (kind === 'bomb') { b.add(sphere(0.34, 16, 12), '#2c2f4a', { p: [0, 0.34, 0] }); b.add(cyl(0.11, 0.11, 0.14), '#8a90a8', { p: [0, 0.7, 0] }); b.add(sphere(0.1), '#ffcf4d', { p: [0.08, 0.86, 0], glow: 1 }); b.add(torus(0.34, 0.03), '#ff6a4d', { p: [0, 0.34, 0], r: [PI / 2, 0, 0], glow: 0.7 }) }
  else if (kind === 'mallet') { b.add(cyl(0.06, 0.06, 0.9), '#b98552', { p: [0, 0.45, 0] }); b.add(cyl(0.3, 0.3, 0.7, 14), '#c9d2e4', { p: [0, 0.95, 0], r: [0, 0, PI / 2] }); for (const s of [-1, 1]) b.add(cyl(0.33, 0.33, 0.14, 14), '#ffd45a', { p: [s * 0.36, 0.95, 0], r: [0, 0, PI / 2], glow: 0.3 }) }
  else if (kind === 'star') { b.add(new THREE.OctahedronGeometry(0.42), '#ffe566', { p: [0, 0.55, 0], s: [0.55, 1.25, 0.55], glow: 1, flat: true }); b.add(new THREE.OctahedronGeometry(0.42), '#fff6c0', { p: [0, 0.55, 0], s: [1.25, 0.45, 0.45], glow: 1, flat: true }) }
  else if (kind === 'mine') { b.add(cyl(0.42, 0.5, 0.22, 12), '#c4573f', { p: [0, -0.1, 0] }); b.add(sphere(0.2), '#3fd1a0', { p: [0, 0.05, 0], glow: 0.5 }); for (let i = 0; i < 6; i++) b.add(cone(0.06, 0.18, 5), '#d7dee8', { p: [Math.cos(i) * 0.36, 0.06, Math.sin(i) * 0.36] }) }
  else if (kind === 'kite') { b.add(new THREE.OctahedronGeometry(0.5), '#e9fbff', { s: [1.4, 0.42, 0.12], glow: 0.5, flat: true }); b.add(new THREE.OctahedronGeometry(0.28), '#ff7a59', { s: [0.6, 1.4, 0.3], glow: 0.5, flat: true }) }
  else if (kind === 'rock') { b.add(rock(0.55, 1, r, 0.2), '#8b8f95', { flat: true }); b.add(rock(0.3, 1, r), '#8fc16a', { p: [0, 0.35, 0], s: [1.3, 0.6, 1.2], flat: true }) }
  else if (kind === 'gear') { b.add(torus(0.26, 0.09, 6, 14), '#ffd45a', { glow: 0.35, flat: true }); for (let i = 0; i < 8; i++) b.add(box(0.13, 0.13, 0.13), '#ffd45a', { p: [Math.cos(i * PI / 4) * 0.38, Math.sin(i * PI / 4) * 0.38, 0], r: [0, 0, i * PI / 4], glow: 0.35 }) }
  else if (kind === 'flame') { b.add(sphere(0.34), '#fff0a8', { glow: 1 }); b.add(cone(0.34, 0.8, 10), '#ff9a3d', { p: [-0.42, 0, 0], r: [0, 0, PI / 2], glow: 1 }) }
  else if (kind === 'ink') { b.add(sphere(0.4, 14, 10), '#6a2fb8', { glow: 0.5 }); for (let i = 0; i < 5; i++) b.add(sphere(0.14, 8, 6), '#c46bff', { p: [-0.34 - i * 0.04, Math.sin(i * 2.3) * 0.28, Math.cos(i * 2.3) * 0.28], glow: 0.9 }); b.add(sphere(0.13), '#ffd6ff', { p: [0.24, 0.16, 0.24], glow: 1 }) }
  else if (kind === 'ingot') { b.add(box(0.95, 0.42, 0.55), '#ffb14d', { glow: 0.55 }); b.add(box(0.7, 0.14, 0.4), '#fff0a0', { p: [0, 0.26, 0], glow: 1 }) }
  else if (kind === 'flare') { b.add(cyl(0.16, 0.16, 0.6, 10), '#ff5a5f', { r: [0, 0, PI / 2] }); b.add(sphere(0.22), '#fff2b0', { p: [0.36, 0, 0], glow: 1 }) }
  else if (kind === 'arrow' || kind === 'quarrel') { const w = kind === 'arrow' ? 1.1 : 0.7; b.add(cyl(0.035, 0.035, w, 6), '#a5663f', { r: [0, 0, PI / 2] }); b.add(cone(0.11, 0.3, 6), '#e9f4ff', { p: [w / 2 + 0.1, 0, 0], r: [0, 0, -PI / 2], glow: 0.5, flat: true }); for (const a of [-1, 1]) b.add(box(0.28, 0.12, 0.02), kind === 'arrow' ? '#ff7a59' : '#ff8fb0', { p: [-w / 2, a * 0.08, 0], r: [0, 0, a * 0.35] }) }
  else if (kind === 'orb') { b.add(sphere(0.34), '#c9bfff', { glow: 1 }); b.add(torus(0.48, 0.03, 6, 22), '#ffffff', { r: [1.1, 0.3, 0], glow: 0.8 }); for (let i = 0; i < 4; i++) b.add(new THREE.OctahedronGeometry(0.08), '#ffe58a', { p: [Math.cos(i * 1.57) * 0.55, Math.sin(i * 1.57) * 0.55, 0], glow: 1 }) }
  else if (kind === 'shard') { b.add(new THREE.OctahedronGeometry(0.34), '#c8fbff', { s: [1.7, 0.42, 0.3], glow: 0.8, flat: true }) }
  else if (kind === 'barrel') { b.add(cyl(0.34, 0.34, 0.66, 12), '#a5663f', { r: [PI / 2, 0, 0] }); for (const z of [-0.2, 0.2]) b.add(torus(0.35, 0.045, 6, 16), '#d7dee8', { p: [0, 0, z] }); b.add(box(0.5, 0.06, 0.06), '#6a3f2e', { p: [0, 0, 0.34] }) }
  else if (kind === 'bee') { b.add(sphere(0.22), '#ffd23f', { s: [1.3, 1, 1], glow: 0.5 }); for (const x of [-0.08, 0.1]) b.add(torus(0.21, 0.04, 6, 14), '#2a1d20', { p: [x, 0, 0], r: [0, PI / 2, 0] }); for (const s of [-1, 1]) b.add(sphere(0.14), '#f4fbff', { p: [-0.02, 0.2, s * 0.12], s: [0.8, 1, 0.2], glow: 0.7 }) }
  else if (kind === 'hive') { for (const [y, r] of [[-0.24, 0.24], [-0.08, 0.34], [0.1, 0.32], [0.26, 0.2]]) b.add(sphere(r), '#e0a030', { p: [0, y, 0], s: [1, 0.5, 1] }); b.add(sphere(0.09), '#2a1d20', { p: [0, -0.06, 0.32] }) }
  else if (kind === 'cymbal') { b.add(cyl(0.5, 0.52, 0.04, 18), '#ffd45a', { r: [PI / 2, 0, 0], glow: 0.35 }); b.add(sphere(0.15), '#fff2b0', { s: [1, 1, 0.5], glow: 0.5 }); b.add(torus(0.34, 0.015, 5, 18), '#b8861a', { p: [0, 0, 0.03] }) }
  else if (kind === 'snow') { b.add(new THREE.IcosahedronGeometry(0.4, 1), '#f4fbff', { glow: 0.3, flat: true }) }
  else if (kind === 'dust') { b.add(new THREE.OctahedronGeometry(0.34), '#fff2ff', { glow: 1, flat: true }); for (let i = 0; i < 6; i++) b.add(sphere(0.09, 6, 4), '#c9b6ff', { p: [Math.cos(i) * 0.42, Math.sin(i) * 0.42, 0], glow: 0.9 }) }
  else if (kind === 'bell') { b.add(sphere(0.34, 14, 10), '#ffcf4d', { p: [0, 0.5, 0], s: [1, 1.05, 1], glow: 0.45 }); b.add(cyl(0.4, 0.46, 0.14, 16), '#ffe58a', { p: [0, 0.22, 0], glow: 0.6 }); b.add(sphere(0.11), '#fff6c0', { p: [0, 0.1, 0], glow: 1 }); b.add(torus(0.1, 0.03, 6, 12), '#b8861a', { p: [0, 0.9, 0] }) }
  else if (kind === 'boots') { for (const z of [-0.18, 0.18]) { b.add(box(0.2, 0.42, 0.2), '#3fd1a0', { p: [0, 0.3, z] }); b.add(box(0.4, 0.16, 0.22), '#3fd1a0', { p: [0.1, 0.1, z] }); b.add(sphere(0.2), '#f4fbff', { p: [-0.16, 0.48, z * 1.9], s: [1.3, 0.7, 0.25], glow: 0.8 }) } }
  else if (kind === 'chime') { b.add(cyl(0.02, 0.02, 0.5, 5), '#6a5a48', { p: [0, 0.6, 0] }); b.add(sphere(0.42, 14, 10), '#ffcf4d', { p: [0, 0.12, 0], s: [1, 1.05, 1], glow: 0.45 }); b.add(cyl(0.5, 0.56, 0.16, 16), '#ffe58a', { p: [0, -0.22, 0], glow: 0.6 }); b.add(sphere(0.13), '#fff6c0', { p: [0, -0.38, 0], glow: 1 }); b.add(torus(0.3, 0.035, 6, 16), '#b8861a', { p: [0, 0.2, 0], r: [PI / 2, 0, 0] }) }
  else if (kind === 'spark') { b.add(new THREE.OctahedronGeometry(0.3), '#dff6ff', { s: [1.8, 0.6, 0.6], glow: 1, flat: true }) }
  else b.add(sphere(0.4), '#bfe8ff', { glow: 0.75 }) // bubble
  return b.build()
}

/** Bright things bleed light: one extra copy at quarter size, blurred, laid back over the picture. */
function createPost(renderer) {
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), flat = new THREE.Scene()
  flat.add(quad); quad.frustumCulled = false
  const size = new THREE.Vector2()
  let full = null, a = null, b = null
  const pass = (frag, uniforms) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'varying vec2 vU; uniform sampler2D uT; ' + frag })
  const bright = pass('void main() { vec3 c = texture2D(uT, vU).rgb; float l = max(c.r, max(c.g, c.b)), s = l - min(c.r, min(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(0.98, 1.3, l + s * 0.35) * s, 1.0); }', { uT: { value: null } })
  const blur = pass('uniform vec2 uD; void main() { vec3 c = texture2D(uT, vU).rgb * 0.227; c += (texture2D(uT, vU + uD * 1.385).rgb + texture2D(uT, vU - uD * 1.385).rgb) * 0.316; c += (texture2D(uT, vU + uD * 3.23).rgb + texture2D(uT, vU - uD * 3.23).rgb) * 0.07; gl_FragColor = vec4(c, 1.0); }', { uT: { value: null }, uD: { value: new THREE.Vector2() } })
  const mix = pass('uniform sampler2D uG; void main() { vec3 c = texture2D(uT, vU).rgb + texture2D(uG, vU).rgb * 0.6; float l = dot(c, vec3(0.3, 0.55, 0.15)); c = mix(vec3(l), c, 1.1); vec2 q = vU - 0.5; c *= 1.0 - dot(q, q) * 0.32; gl_FragColor = vec4(c, 1.0); }', { uT: { value: null }, uG: { value: null } })
  const draw = (material, target) => { quad.material = material; renderer.setRenderTarget(target); renderer.render(flat, cam) }
  const drop = () => { for (const t of [full, a, b]) if (t) t.dispose(); full = a = b = null }
  return {
    resize: drop,
    render(scene, camera) {
      if (!full) {
        renderer.getDrawingBufferSize(size)
        full = new THREE.WebGLRenderTarget(size.x, size.y, { samples: 4 })
        const w = Math.max(1, size.x >> 2), h = Math.max(1, size.y >> 2)
        a = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false }); b = a.clone()
        blur.userData.px = [1 / w, 1 / h]
      }
      renderer.setRenderTarget(full); renderer.render(scene, camera)
      bright.uniforms.uT.value = full.texture; draw(bright, a)
      const [px, py] = blur.userData.px
      for (const k of [1, 2]) {
        blur.uniforms.uT.value = a.texture; blur.uniforms.uD.value.set(px * k, 0); draw(blur, b)
        blur.uniforms.uT.value = b.texture; blur.uniforms.uD.value.set(0, py * k); draw(blur, a)
      }
      mix.uniforms.uT.value = full.texture; mix.uniforms.uG.value = a.texture; draw(mix, null)
    },
    dispose() { drop(); quad.geometry.dispose(); for (const m of [bright, blur, mix]) m.dispose() },
  }
}

export function createView(ctx) {
  const renderer = createRenderer(ctx)
  renderer.sortObjects = true
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(32, 16 / 9, 0.5, 400)
  const fx = createFx(scene)
  const propMat = litMaterial({ rim: 0.6, spec: 0.35, fog: 0 })
  const props = new Map()
  const geoOf = kind => props.get(kind) || props.set(kind, propGeometry(kind)).get(kind)

  const blobMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uC: { value: new THREE.Vector3() }, uA: { value: 0.4 } },
    vertexShader: 'varying vec2 vU; void main() { vU = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uC; uniform float uA; varying vec2 vU; void main() { gl_FragColor = vec4(uC, uA * smoothstep(1.0, 0.1, length(vU))); }',
  })
  const blobGeo = new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2)
  const ringGeo = new THREE.RingGeometry(0.62, 0.8, 28).rotateX(-PI / 2)

  let stage = null, actors = [], match = null, quality = ctx.quality
  const meshes = new Map() // shot or item object -> mesh
  const cam = { x: 0, y: 3, d: 30 }
  let shake = 0, time = 0, showcase = null, punch = 0, spot = 0, spotOn = 0
  const beams = []
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3()

  function clearActors() {
    for (const a of actors) {
      for (const o of [a.model.root, a.blob, a.ring, a.shield, a.trail.mesh, a.platform, a.hammer]) scene.remove(o)
      disposeTree(a.model.root); a.ring.material.dispose(); a.shield.geometry.dispose(); a.shield.material.dispose(); a.trail.mesh.geometry.dispose(); a.trail.mesh.material.dispose(); a.platform.material.dispose()
    }
    actors = []
    for (const m of meshes.values()) scene.remove(m)
    meshes.clear()
  }

  function load(m) {
    clearActors()
    match = m
    if (!stage || stage.id !== m.stage.id) {
      if (stage) { scene.remove(stage.root); disposeTree(stage.root) }
      stage = buildStage(m.stage, m.platforms); stage.id = m.stage.id
      scene.add(stage.root)
    } else stage.rebind(m.platforms)
    stage.setDetail(quality.level)
    actors = m.fighters.map(f => {
      const model = buildFighter(f.def, f.palette > 0, quality.level > 0)
      model.root.scale.setScalar(f.size)
      const blob = new THREE.Mesh(blobGeo, blobMat)
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: TEAM_COLORS[f.team % 4], transparent: true, opacity: 0.85, depthWrite: false }))
      const shield = fx.bubble(f.def.color, 1.15); shield.visible = false
      const trail = fx.trail(f.def.color)
      const platform = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.5, 0.22, 20), new THREE.MeshBasicMaterial({ color: '#d8fbff', transparent: true, opacity: 0.7 }))
      platform.visible = false
      const hammer = new THREE.Mesh(geoOf('mallet'), propMat); hammer.visible = false
      scene.add(model.root, blob, ring, shield, trail.mesh, platform, hammer)
      return { model, blob, ring, shield, trail, platform, hammer, x: f.x, y: f.y, px: f.x, py: f.y }
    })
    cam.x = 0; cam.y = 4; cam.d = 34
  }

  /** Remember where everyone was, for smooth drawing between updates. */
  function mark() { for (let i = 0; i < actors.length; i++) { actors[i].px = match.fighters[i].x; actors[i].py = match.fighters[i].y } }

  function events() {
    for (const e of match.events) {
      const f = e.f != null ? match.fighters[e.f] : null
      const color = f ? f.def.color : '#ffffff'
      if (e.type === 'hit') {
        const attacker = match.fighters[e.a]
        fx.hit(e.x, e.y, e.dir, e.speed, attacker ? attacker.def.color : '#ffb060')
        shake = Math.max(shake, Math.min(0.5, (e.speed - 6) * 0.022))
        if (e.speed > 22) punch = 1
      } else if (e.type === 'block' || e.type === 'counter') { fx.block(e.x, e.y); if (e.type === 'counter') fx.ring(e.x, e.y, '#ffffff', 3) }
      else if (e.type === 'jump') { if (e.air) fx.ring(e.x, e.y + 0.2, '#ffffff', 1.4, 0.25); else fx.dust(e.x, e.y, 5, 2) }
      else if (e.type === 'land') fx.dust(e.x, e.y, e.hard ? 14 : 5, e.hard ? 6 : 2.5)
      else if (e.type === 'step') fx.dust(e.x, e.y, 1, 1)
      else if (e.type === 'dodge') fx.sparkle(f.x, f.y + f.size, '#ffffff', 5, 0.5)
      else if (e.type === 'break') { fx.ring(f.x, f.y + 1, '#ff6a6a', 4); shake = 0.3 }
      else if (e.type === 'ko') {
        fx.ko(e.x, e.y, color); shake = 0.7; punch = 1
        // A blast of the fighter's colour from the edge of the world back across the arena.
        const b = match.stage.blast
        if (e.y <= b.bottom + 3.5) fx.column(e.x, b.bottom - 2, color, 2.6, 30, 0.45, 0.6)
        else if (e.y >= b.top - 3.5) fx.column(e.x, b.top - 26, color, 2.6, 30, 0.45, 0.6)
        else fx.beam(e.x, e.y, e.x > 0 ? -1 : 1, color, 0.4, 2.2)
      }
      else if (e.type === 'toll') { for (let i = 0; i < 3; i++) fx.ring(e.x, e.y, i === 1 ? '#ffffff' : '#ffd45a', 6 + i * 3, 0.35 + i * 0.12); fx.flare(e.x, e.y, '#fff2a8', 3, 0.3); fx.sparkle(e.x, e.y, '#ffd45a', 20, 2.5); shake = Math.max(shake, 0.45) }
      else if (e.type === 'respawn') { fx.column(e.x, e.y - 1, color, 2, 9, 0.6); fx.sparkle(e.x, e.y + 1, '#ffffff', 14, 1) }
      else if (e.type === 'charging') fx.gather(f.x, f.y + f.size, '#ffe566')
      else if (e.type === 'gather') fx.gather(f.x, f.y + f.size, color)
      else if (e.type === 'explode') { fx.explode(e.x, e.y); shake = 0.5 }
      else if (e.type === 'slam') { fx.ring(e.x, e.y + 0.2, color, 4, 0.35); fx.dust(e.x, e.y, 18, 9); shake = Math.max(shake, 0.3) }
      else if (e.type === 'burst') { fx.ring(e.x, e.y, color, e.r * 1.5, 0.35); fx.flare(e.x, e.y, color, e.r * 1.3, 0.3); fx.sparkle(e.x, e.y, color, 16, e.r); shake = 0.3 }
      else if (e.type === 'bolt') { fx.column(e.x, -1, '#8fd8ff', 2.6, 17, 0.28, 1); fx.flare(e.x, 0.5, '#bfeaff', 2.5); shake = 0.4 }
      else if (e.type === 'blink') { fx.ring(e.x, e.y, color, 1.8, 0.25); fx.sparkle(e.x, e.y, color, 10, 0.6) }
      else if (e.type === 'rise') { fx.ring(f.x, f.y + 0.2, color, 2); fx.dust(f.x, f.y, 6, 3) }
      else if (e.type === 'pickup') { fx.sparkle(f.x, f.y + 1.2, e.kind === 'apple' ? '#9dff8a' : '#ffe566', 14, 0.8); fx.ring(f.x, f.y + 1, '#ffffff', 2) }
      else if (e.type === 'item') fx.column(e.x, e.y - 14, '#fff2a8', 0.9, 16, 0.7)
      else if (e.type === 'puff') fx.dust(e.x, e.y, 6, 3, '#d0c8d8')
      else if (e.type === 'ventwarn') { fx.column(e.x, 0, '#ff6a2d', 1, 2, 1.5); }
      else if (e.type === 'vent') { fx.column(e.x, -0.3, '#ff7a2d', 2.6, 7, 0.55, 0.4); shake = Math.max(shake, 0.25) }
      else if (e.type === 'parry') { fx.ring(e.x, e.y, '#fff2a0', 3.4, 0.35); fx.flare(e.x, e.y, '#fff7c0', 1.4); fx.sparkle(e.x, e.y, '#fff2a0', 14, 0.8) }
      else if (e.type === 'clank') { fx.block(e.x, e.y); fx.flare(e.x, e.y, '#ffffff', 0.7, 0.12) }
      else if (e.type === 'fizzle') fx.dust(f.x + f.facing * 0.8, f.y + 1.1, 3, 1, '#c8c8d8')
      else if (e.type === 'trump') fx.ring(f.x, f.y + 1.4, '#ffd45a', 1.6, 0.25)
      else if (e.type === 'fastfall') fx.glow.spawn({ x: f.x, y: f.y + 2 * f.size, life: 0.16, size: 0.35, color: '#ffffff', shape: 2 })
      else if (e.type === 'slash') {
        // A bright crescent where the blade passes.
        const up = e.anim === 'slashUp', low = e.anim === 'sweep', mid = up ? 1.57 : low ? -0.25 : 0.1
        for (let i = 0; i <= 14; i++) { const a = mid + (i / 14 - 0.5) * 2.1, rad = Math.max(1.1, Math.hypot(e.x - f.x, e.y - f.y - f.size)); const x = f.x + Math.cos(a) * rad * (up ? 1 : f.facing), y = f.y + f.size + Math.sin(a) * rad * (low ? 0.45 : 1); fx.glow.spawn({ x, y, z: 0.7, life: 0.1 + i * 0.008, size: 0.6 * Math.sin((i + 1) / 16 * Math.PI) + 0.1, color: i % 2 ? '#ffffff' : color }) }
      } else if (e.type === 'spell') { fx.ring(e.x, e.y, color, e.r * 1.9, 0.3); fx.flare(e.x, e.y, color, e.r * 1.5, 0.24); fx.sparkle(e.x, e.y, '#ffffff', 10, e.r); fx.glow.spawn({ x: e.x, y: e.y, life: 0.3, size: e.r * 1.6, grow: e.r, color }) }
      else if (e.type === 'sweet') { fx.flare(e.x, e.y, '#ffffff', 1.5, 0.18); fx.sparkle(e.x, e.y, '#ffffff', 10, 0.5) }
      else if (e.type === 'grab') fx.ring(f.x + f.facing, f.y + 1.1, '#ffffff', 1.2, 0.2)
      else if (e.type === 'pummel') { fx.hit(e.x, e.y, 0, 6, '#ffe27a') }
      else if (e.type === 'tech') { fx.ring(f.x, f.y + 0.3, '#9ff0ff', 2.6); fx.dust(f.x, f.y, 8, 5) }
      else if (e.type === 'skid') fx.dust(e.x, e.y, 6, 4)
      else if (e.type === 'jet') { fx.glow.spawn({ x: f.x, y: f.y + 0.6, life: 0.35, size: 0.6, color: '#b55cff' }); fx.solid.spawn({ x: f.x, y: f.y + 0.5, life: 0.5, size: 0.3, grow: 0.4, color: '#5a2a9a', a: 0.7, shape: 4 }) }
      else if (e.type === 'tether') { const x0 = f.x, y0 = f.y + 1.2 * f.size; for (let i = 0; i <= 22; i++) { const k = i / 22; fx.glow.spawn({ x: x0 + (e.x - x0) * k, y: y0 + (e.y - y0) * k, life: 0.14 + k * 0.1, size: 0.15, color: i % 3 ? f.def.color : '#ffffff' }) } fx.flare(e.x, e.y, f.def.color, 0.8) }
      else if (e.type === 'cleave') { fx.ring(e.x, e.y, f.def.color, 2.6, 0.22); fx.glow.spawn({ x: e.x, y: e.y, life: 0.2, size: 2.2, aspect: 0.12, rot: 0.6 * f.facing, color: '#ffffff' }); fx.sparkle(e.x, e.y, f.def.color, 8, 0.8) }
      else if (e.type === 'finisher') { spot = 0.6; spotOn = e.f; punch = 2; fx.ring(e.x, e.y, '#ffffff', 9, 0.5); for (let i = 0; i < 12; i++) fx.glow.spawn({ x: e.x, y: e.y, life: 0.4, size: 6, aspect: 0.025, rot: i * 0.52, color: '#ffffff' }) }
      else if (e.type === 'ledge') fx.sparkle(e.x, e.y, '#ffffff', 5, 0.3)
      else if (e.type === 'target') { fx.ring(e.x, e.y, '#ffe58a', 3.2, 0.4); fx.ring(e.x, e.y, '#ffffff', 1.8, 0.25); fx.flare(e.x, e.y, '#fff2a8', 1.6, 0.25); fx.sparkle(e.x, e.y, '#ffd45a', 18, 1); shake = Math.max(shake, 0.12) }
    }
  }

  function updateProps() {
    const seen = new Set()
    for (const it of [...match.items, ...match.shots]) {
      seen.add(it)
      let m = meshes.get(it)
      if (!m) { m = new THREE.Mesh(geoOf(it.kind), propMat); meshes.set(it, m); scene.add(m) }
      const isItem = it.t != null
      m.position.set(it.x, it.y + (isItem ? 0.08 + Math.sin(time * 4 + it.x) * 0.07 : 0), isItem ? 0 : 0.2)
      if (isItem) { m.rotation.y = time * 2.2; m.visible = it.life > 120 || (time * 10 | 0) % 2 === 0; if (Math.random() < 0.06) fx.sparkle(it.x, it.y + 0.6, '#fff2a8', 1, 0.5) }
      else {
        m.scale.setScalar(it.kind === 'mine' || it.kind === 'bomb' || it.kind === 'arrow' || it.kind === 'quarrel' ? 1 : it.size / 0.45)
        if (it.kind === 'kite' || it.kind === 'gear' || it.kind === 'cymbal') m.rotation.z = time * 22
        else if (it.kind === 'rock' || it.kind === 'bomb' || it.kind === 'barrel' || it.kind === 'snow') m.rotation.z = -time * 7 * Math.sign(it.vx || 1)
        else if (it.kind === 'dust') m.rotation.z = time * 3
        else if (it.kind === 'flame' || it.kind === 'spark' || it.kind === 'ink' || it.kind === 'flare' || it.kind === 'shard' || it.kind === 'arrow' || it.kind === 'quarrel') m.rotation.z = Math.atan2(it.vy, it.vx)
        if (it.kind === 'flame') fx.glow.spawn({ x: it.x, y: it.y, life: 0.25, size: 0.55, color: '#ff8a3d', vy: Math.random() - 0.3 })
        if (it.kind === 'spark') fx.glow.spawn({ x: it.x, y: it.y, life: 0.12, size: 0.6, color: '#7fd4ff' })
        if (it.kind === 'ink') fx.solid.spawn({ x: it.x, y: it.y, life: 0.3, size: it.size * 0.6, color: '#7a3fc8', a: 0.7, shape: 4, vy: -1 })
        if (it.kind === 'flare') { fx.glow.spawn({ x: it.x, y: it.y, life: 0.25, size: 0.45, color: '#ff7a4d' }); fx.solid.spawn({ x: it.x, y: it.y, life: 0.6, size: 0.14, grow: 0.3, color: '#ffd0c8', a: 0.5, shape: 4 }) }
        if (it.kind === 'dust') fx.glow.spawn({ x: it.x + (Math.random() - 0.5) * 0.6, y: it.y + (Math.random() - 0.5) * 0.6, life: 0.4, size: 0.14, color: '#d9c8ff', shape: 2 })
        if (it.kind === 'arrow' || it.kind === 'quarrel') fx.glow.spawn({ x: it.x - Math.sign(it.vx) * 0.6, y: it.y, life: 0.12, size: 0.22, color: '#fff2d0' })
        if (it.kind === 'orb') { m.rotation.z = time * 4; fx.glow.spawn({ x: it.x, y: it.y, life: 0.35, size: 0.8, color: '#7a6aff' }) }
        if (it.kind === 'shard') fx.glow.spawn({ x: it.x, y: it.y, life: 0.14, size: 0.4, color: '#8ff4ff' })
        if (it.kind === 'bee') { m.position.y += Math.sin(time * 18 + it.age) * 0.14; fx.glow.spawn({ x: it.x, y: it.y, life: 0.18, size: 0.18, color: '#ffe58a', shape: 2 }) }
        if (it.kind === 'ingot') fx.glow.spawn({ x: it.x, y: it.y, life: 0.18, size: 0.6, color: '#ff9a3d' })
        if (it.kind === 'kite') fx.glow.spawn({ x: it.x, y: it.y, life: 0.16, size: 0.45, color: '#ffb08a' })
      }
    }
    // Chimes hang in the air, swaying, until something rings them.
    for (const t of match.targets) {
      if (!t.alive) continue
      seen.add(t)
      let m = meshes.get(t)
      if (!m) { m = new THREE.Mesh(geoOf('chime'), propMat); meshes.set(t, m); scene.add(m) }
      m.position.set(t.x, t.y, 0); m.rotation.z = Math.sin(time * 2.2 + t.bx) * 0.16; m.scale.setScalar(1.25)
      if (Math.random() < 0.04) fx.sparkle(t.x, t.y, '#fff2a8', 1, 0.6)
    }
    for (const [k, m] of meshes) if (!seen.has(k)) { scene.remove(m); meshes.delete(k) }
  }

  function ground(x, y) {
    let g = -999
    for (const p of match.platforms) if (Math.abs(x - p.x) <= p.w / 2 && p.y <= y + 0.1 && p.y > g) g = p.y
    return g
  }

  function actor(a, f, alpha, dt) {
    const dead = f.state === 'dead' || f.out
    const x = a.px + (f.x - a.px) * alpha, y = a.py + (f.y - a.py) * alpha
    const jitter = f.hitlag > 0 && f.state === 'hit' ? (Math.random() - 0.5) * 0.18 : 0
    a.model.root.visible = !dead
    a.model.root.position.set(x + jitter, y, 0)
    if (!dead) a.model.apply(targetPose(f, time), f, f.hitlag > 0 ? 0.001 : dt, time)
    // Blink while invulnerable; glow when charged or powered up.
    const u = a.model.mat.uniforms.uFlash.value
    if (f.flash > 3) u.set(1, 1, 1, 0.8)
    else if (f.charge > 0) u.set(1, 0.9, 0.3, 0.25 + Math.sin(time * 40) * 0.25)
    else if (f.buff === 'star') u.set(1, 0.85, 0.25, 0.3 + Math.sin(time * 12) * 0.2)
    else if (f.invuln > 0 && (f.invuln / 5 | 0) % 2) u.set(1, 1, 1, 0.45)
    else if (f.state === 'dizzy') u.set(0.6, 0.4, 1, 0.3)
    else if (f.shade) u.set(0.2, 0.19, 0.34, 0.66 + Math.sin(time * 3 + f.i) * 0.06)
    else u.set(1, 1, 1, 0)
    const gy = ground(x, y)
    a.blob.visible = !dead && gy > -900
    a.ring.visible = a.blob.visible && f.grounded && match.fighters.length > 1
    if (a.blob.visible) {
      const k = Math.max(0.35, 1 - (y - gy) * 0.13) * f.size
      a.blob.position.set(x, gy + 0.025, 0); a.blob.scale.set(1.7 * k, 1, 1.2 * k)
      a.ring.position.set(x, gy + 0.04, 0); a.ring.scale.setScalar(f.size * 0.85)
    }
    a.shield.visible = !dead && (f.state === 'shield')
    if (a.shield.visible) {
      a.shield.position.set(x, y + f.size, 0); a.shield.scale.setScalar(f.size * (0.55 + 0.55 * f.shield / 100))
      a.shield.material.uniforms.uTime.value = time
    }
    a.platform.visible = !dead && f.invuln > 100 && !f.grounded
    if (a.platform.visible) { a.platform.position.set(x, y - 0.2, 0); a.platform.scale.setScalar(f.size) }
    a.hammer.visible = !dead && (f.buff === 'mallet' || !!f.carry)
    if (a.hammer.visible) {
      a.hammer.geometry = geoOf(f.carry || 'mallet')
      a.model.root.updateMatrixWorld(true)
      a.model.hand.localToWorld(tmpA.set(0, -a.model.handLen, 0))
      a.hammer.position.copy(tmpA); a.hammer.scale.setScalar(f.size * (f.carry ? 0.8 : 1.15))
      a.model.hand.getWorldQuaternion(a.hammer.quaternion); a.hammer.rotateX(f.carry ? 0 : PI)
      if (f.carry) a.hammer.rotation.set(0, 0, 0)
    }
    // Swing trails.
    let swinging = false
    const mv = f.move
    if (!dead && mv && f.t >= mv.start - 2 && f.t < mv.start + mv.active + 2 && quality.level > 0) {
      const leg = mv.anim !== 'mallet' && /kick|sweep|slide|flip|stomp|air/.test(mv.anim)
      const limb = leg ? a.model.foot : a.model.hand, len = leg ? a.model.footLen : a.model.handLen
      a.model.root.updateMatrixWorld(true)
      limb.localToWorld(tmpA.set(0, -len * 0.3, 0)); limb.localToWorld(tmpB.set(0, -len * 1.35, 0))
      swinging = true
    }
    a.trail.push(swinging ? tmpA : null, tmpB)
    // Trails of smoke behind anyone sent flying.
    const sp = Math.hypot(f.kx, f.ky)
    if (!dead && f.state === 'hit' && sp > 11 && f.hitlag === 0) fx.solid.spawn({ x, y: y + f.size, z: -0.2, life: 0.4, size: 0.22 + sp * 0.006, grow: 0.3, color: sp > 22 ? '#ff9a6a' : '#f4f0ff', a: 0.6, shape: 4 })
    if (!dead && f.buff === 'star' && Math.random() < 0.4) fx.sparkle(x, y + f.size, '#ffe566', 1, 0.8)
    if (!dead && f.buff === 'boots' && Math.random() < 0.5) fx.glow.spawn({ x: x + (Math.random() - 0.5) * 0.5, y: y + 0.15, life: 0.35, size: 0.16, color: '#7dffc8', shape: 2, vy: 1.5 })
    // Badly hurt fighters steam: one more good hit will do it.
    if (!dead && f.damage >= 100 && !f.shade && Math.random() < (f.damage >= 150 ? 0.28 : 0.14) * quality.particles) fx.solid.spawn({ x: x + (Math.random() - 0.5) * 0.5 * f.size, y: y + 2.1 * f.size, z: -0.1, life: 0.7, size: 0.14, grow: 0.5, vy: 2.2, vx: (Math.random() - 0.5), color: f.damage >= 150 ? '#ffb9a0' : '#f4f0ff', a: 0.5, shape: 4 })
    // A streak of colour behind dashes, rolls and anything else that moves in a blur.
    const dash = Math.hypot(f.vx, f.vy)
    if (!dead && quality.level > 0 && (f.state === 'dodge' && f.t < 16 || f.state === 'attack' && mv && mv.kind && dash > 15)) fx.glow.spawn({ x, y: y + f.size, z: -0.3, life: 0.16, size: 1.5 * f.size, aspect: 0.55, rot: Math.atan2(f.vy, f.vx), color: f.def.color, a: 0.35 })
    if (!dead && f.state === 'dizzy' && Math.random() < 0.15) fx.sparkle(x, y + 2.2 * f.size, '#ffe566', 1, 0.5)
    // Echoes leak grey fog.
    if (!dead && f.shade && Math.random() < 0.3 * quality.particles) fx.solid.spawn({ x: x + (Math.random() - 0.5) * f.size, y: y + Math.random() * 2 * f.size, z: -0.3, life: 0.7, size: 0.2 * f.size, grow: 0.5, vy: 1.2, color: '#5a5878', a: 0.45, shape: 4 })
  }

  function frameCamera(dt, focus) {
    const aspect = camera.aspect, th = Math.tan(camera.fov * PI / 360)
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, n = 0
    const b = match.stage.blast
    for (const f of match.fighters) {
      if (f.out || f.state === 'dead' || focus && !focus.includes(f.i)) continue
      const x = Math.max(b.left + 4, Math.min(b.right - 4, f.x)), y = Math.max(b.bottom + 4, Math.min(b.top - 4, f.y))
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); n++
    }
    // On a chime run, keep the chimes still to ring in the picture.
    for (const t of match.targets) if (t.alive && !focus) { x0 = Math.min(x0, t.x + 1.5); x1 = Math.max(x1, t.x - 1.5); y0 = Math.min(y0, t.y + 1); y1 = Math.max(y1, t.y - 2.5); n++ }
    if (!n) { x0 = -6; x1 = 6; y0 = 0; y1 = 4 }
    // Always keep a good piece of the main stage in view.
    x0 = Math.min(x0 - 3.2, -3); x1 = Math.max(x1 + 3.2, 3); y0 = Math.min(y0 - 2, -1.2); y1 = Math.max(y1 + 3.6, 5)
    let d = Math.max((x1 - x0) / 2 / (th * aspect), (y1 - y0) / 2 / th)
    d = Math.max(focus ? 9 : ctx.view.h < 520 ? 13.5 : 16, Math.min(46, d))
    const k = 1 - Math.exp(-dt * 3.6)
    cam.x += ((x0 + x1) / 2 - cam.x) * k; cam.y += ((y0 + y1) / 2 - cam.y) * k; cam.d += (d - cam.d) * (1 - Math.exp(-dt * (d > cam.d ? 4.5 : 1.8)))
    const calm = ctx.settings.reducedMotion
    const s = calm ? 0 : shake
    punch = Math.max(0, punch - dt * 3)
    spot = Math.max(0, spot - dt)
    camera.position.set(cam.x + (Math.random() - 0.5) * s, cam.y + cam.d * 0.13 + (Math.random() - 0.5) * s, cam.d * (1 - (calm ? 0 : Math.min(2, punch) * 0.03)))
    camera.lookAt(cam.x, cam.y - cam.d * 0.012, 0)
    shake = Math.max(0, shake - dt * 1.8)
  }

  const post = createPost(renderer)
  function resize() {
    applyView(renderer, camera, ctx.view)
    post.resize()
  }

  function setQuality(q) {
    quality = q
    renderer.setPixelRatio(ctx.view.dpr)
    fx.setBudget(q.particles)
    if (stage) stage.setDetail(q.level)
    for (const a of actors) a.model.setOutline(q.level > 0)
    if (showcase) for (const a of showcase.list) a.model.setOutline(q.level > 0)
  }
  setQuality(quality)

  // ---- the fighter-select preview: everyone in the coming match, drawn into a box in the menu.
  const showScene = new THREE.Scene(), showCam = new THREE.PerspectiveCamera(30, 1, 0.1, 100)
  const clearShowcase = () => {
    if (showcase) for (const a of showcase.list) { showScene.remove(a.model.root); disposeTree(a.model.root) }
    showcase = null
  }
  /** list: [{ def, palette, giant, lead }] from left to right; box: the element to draw them in. */
  function setShowcase(list, box) {
    const t = showcase ? showcase.t : 0
    clearShowcase()
    if (!list || !box) return
    showcase = {
      box, t,
      list: list.map((p, i) => {
        if (!p.def) return null
        const model = buildFighter(p.def, p.palette > 0, quality.level > 0)
        const size = (p.def.big || 1) * (p.giant ? 1.3 : 1)
        model.root.scale.setScalar(size)
        if (p.shade) model.mat.uniforms.uFlash.value.set(0.2, 0.19, 0.34, 0.66)
        showScene.add(model.root)
        return { model, size, i, lead: p.lead, fake: { state: 'idle', t: 0, i: 0, def: p.def, facing: 1, vx: 0, vy: 0, kx: 0, ky: 0, charge: 0 } }
      }).filter(Boolean),
      slots: list.length,
    }
  }
  const backing = new THREE.Color('#1c1742'), keepClear = new THREE.Color()
  function drawShowcase(dt) {
    const r = showcase.box.getBoundingClientRect(), c = renderer.domElement.getBoundingClientRect()
    if (!showcase.box.isConnected || r.width < 10 || r.height < 10) return
    showcase.t += dt
    const aspect = r.width / r.height, n = showcase.slots, half = Math.tan(15 * PI / 180)
    const tallest = Math.max(1, ...showcase.list.map(a => a.size))
    // Far enough back to fit the tallest fighter and everyone side by side.
    const d = Math.max(3.6 * tallest / (2 * half), n * 1.55 / (2 * half * aspect))
    const wide = 2 * d * half * aspect
    showCam.aspect = aspect; showCam.position.set(0, 1.45, d); showCam.lookAt(0, 1.25 * Math.min(1.2, tallest), 0); showCam.updateProjectionMatrix()
    for (const a of showcase.list) {
      const f = a.fake
      // Shows off now and then while you decide.
      f.state = a.lead && showcase.t % 5 > 3.6 ? 'cheer' : 'idle'
      a.model.apply(targetPose(f, showcase.t + a.i), f, dt, showcase.t + a.i)
      a.model.root.position.x = (a.i + 0.5) * wide / n - wide / 2
      a.model.root.rotation.y = (n > 1 && a.i ? -2.1 : -1.05) + Math.sin(showcase.t * 0.7 + a.i) * 0.3
    }
    const x = r.left - c.left, y = c.bottom - r.bottom
    keepClear.copy(renderer.getClearColor(keepClear))
    const alpha = renderer.getClearAlpha()
    renderer.setViewport(x, y, r.width, r.height); renderer.setScissor(x, y, r.width, r.height); renderer.setScissorTest(true)
    renderer.setClearColor(backing, 1); renderer.clear()
    renderer.autoClear = false
    renderer.render(showScene, showCam)
    renderer.setScissorTest(false); renderer.setViewport(0, 0, ctx.view.w, ctx.view.h); renderer.setClearColor(keepClear, alpha); renderer.autoClear = true
  }

  /** Head-and-shoulders pictures for the damage panels and roster, drawn once. */
  function portraits() {
    const out = {}, size = 160, s = new THREE.Scene(), c = new THREE.PerspectiveCamera(26, 1, 0.1, 20)
    const target = new THREE.WebGLRenderTarget(size, size, { samples: 4 }), pixels = new Uint8Array(size * size * 4)
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = size
    const g = canvas.getContext('2d'), img = g.createImageData(size, size)
    light.uSun.value.set(0.4, 0.7, 0.55).normalize(); light.uSunCol.value = rgb('#fff1d8'); light.uSky.value = rgb('#a8c4ff'); light.uGround.value = rgb('#70586a'); light.uRim.value = rgb('#cfe8ff')
    const clear = renderer.getClearColor(new THREE.Color()).clone()
    for (const def of FIGHTERS) for (const palette of [0, 1]) {
      const model = buildFighter(def, !!palette)
      model.apply(targetPose({ state: 'idle', t: 0, i: 0, def, vx: 0, vy: 0, kx: 0, ky: 0 }, 0), { state: 'idle', facing: 1, vx: 0, vy: 0, kx: 0, ky: 0 }, 1, 0)
      model.root.rotation.y = -0.95
      s.add(model.root)
      const top = { juniper: 1.66, bulwark: 1.6, inkwell: 1.5, rook: 2.0, nim: 1.5, tamsin: 1.62, gruff: 1.68, zibby: 1.36, ember: 1.72, marrow: 1.52, volt: 1.64, bracken: 1.62, linnet: 1.72, vesper: 1.6, kestra: 1.66, hobb: 1.6, orla: 1.68, tock: 1.66, fennel: 1.72 }[def.id]
      c.position.set(0.15, top + 0.15, def.id === 'gruff' || def.id === 'bulwark' || def.id === 'hobb' ? 4.3 : def.id === 'bracken' || def.id === 'linnet' || def.id === 'kestra' || def.id === 'orla' || def.id === 'tock' || def.id === 'fennel' || def.id === 'rook' || def.id === 'inkwell' || def.id === 'nim' || def.id === 'juniper' ? 3.8 : 3.3); c.lookAt(0.05, top - 0.08, 0)
      renderer.setRenderTarget(target); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(s, c)
      renderer.readRenderTargetPixels(target, 0, 0, size, size, pixels)
      for (let y = 0; y < size; y++) img.data.set(pixels.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4)
      g.putImageData(img, 0, 0)
      out[def.id + palette] = canvas.toDataURL()
      s.remove(model.root); disposeTree(model.root)
    }
    renderer.setRenderTarget(null); renderer.setClearColor(clear, 1); target.dispose()
    return out
  }

  /** A picture of an arena for the stage picker, drawn from the real scenery the first time it is asked for. */
  const previews = new Map()
  function stagePreview(def) {
    if (previews.has(def.id)) return previews.get(def.id)
    const w = 384, h = 216
    // Building a stage re-lights the world, so put the current light back afterwards.
    const keys = ['uSun', 'uSunCol', 'uSky', 'uGround', 'uRim', 'uFog']
    const saved = keys.map(k => light[k].value.clone())
    const platforms = makeMatch({ stage: def.id, players: [{ id: FIGHTERS[0].id }, { id: FIGHTERS[1].id }] }).platforms
    const built = buildStage(def, platforms), s = new THREE.Scene(), c = new THREE.PerspectiveCamera(32, w / h, 0.5, 400)
    s.add(built.root)
    built.setDetail(Math.min(2, quality.level))
    c.position.set(0, 4.5, 40); c.lookAt(0, 2, 0); c.updateMatrixWorld()
    built.update(0, 0, c, c.aspect)
    const target = new THREE.WebGLRenderTarget(w, h, { samples: 4 }), pixels = new Uint8Array(w * h * 4)
    renderer.setRenderTarget(target); renderer.clear(); renderer.render(s, c)
    renderer.readRenderTargetPixels(target, 0, 0, w, h, pixels)
    const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h
    const g = canvas.getContext('2d'), img = g.createImageData(w, h)
    for (let y = 0; y < h; y++) img.data.set(pixels.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4)
    for (let i = 3; i < img.data.length; i += 4) img.data[i] = 255
    g.putImageData(img, 0, 0)
    renderer.setRenderTarget(null); target.dispose(); disposeTree(built.root)
    keys.forEach((k, i) => light[k].value.copy(saved[i]))
    const url = canvas.toDataURL('image/jpeg', 0.86)
    previews.set(def.id, url)
    return url
  }

  return {
    load, mark, events, resize, setQuality, setShowcase, portraits, stagePreview, fx,
    get camera() { return camera },
    /** Who to darken the arena around, for a finishing blow. */
    get spot() { return spot > 0 ? spotOn : null },
    render(alpha, dt, focus) {
      if (!match) return
      time += dt
      light.uTime.value = time
      frameCamera(dt, focus)
      stage.update(time, dt, camera, camera.aspect)
      for (let i = 0; i < actors.length; i++) actor(actors[i], match.fighters[i], alpha, dt)
      updateProps()
      fx.update(dt, time)
      renderer.autoClear = true
      // Glow needs extra passes, so only when the device has room for them.
      if (quality.bloom && quality.level >= 2) post.render(scene, camera); else renderer.render(scene, camera)
      if (showcase) drawShowcase(dt)
    },
    /** Where a world point lands on screen, in CSS pixels. */
    project(x, y) { tmpB.set(x, y, 0).project(camera); return { x: (tmpB.x + 1) / 2 * ctx.view.w, y: (1 - tmpB.y) / 2 * ctx.view.h, behind: tmpB.z > 1 } },
    destroy() {
      clearActors(); clearShowcase(); post.dispose()
      disposeTree(scene)
      for (const g of props.values()) g.dispose()
      for (const x of [propMat, blobMat, blobGeo, ringGeo]) x.dispose()
      renderer.dispose()
    },
  }
}
