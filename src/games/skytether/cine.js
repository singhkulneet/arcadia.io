// Short story scenes: letterbox, a few camera set-ups around the speakers, and dialogue you can skip.
import { h } from '../../shell/dom.js'
import { SPEAKERS } from './story.js'
import { Rig, pose } from './rig.js'
import { TYPES } from './combat.js'
import { lerp } from './util.js'

const ODETTE = { coat: [0.95, 0.6, 0.3], head: [0.5, 0.33, 0.26], legs: [0.25, 0.22, 0.34] }

export function createCine(ctx, app) {
  const { city, crowd } = app
  let scene = null, root = null, who, text, line = 0, t = 0, total = 0
  const rigs = [new Rig(), new Rig()]

  function build() {
    who = h('b'); text = h('p')
    const next = h('button.hit.primary', { type: 'button', 'data-first': true, onclick: () => advance() }, 'Next')
    const skip = h('button.hit', { type: 'button', onclick: () => finish() }, 'Skip')
    root = h('div.sk-cine.hit', h('div.sk-bar-top'), h('div.sk-bar-bottom', h('div.sk-line', who, text), h('div.sk-cinebtns', skip, next)))
    ctx.ui.append(root)
    next.focus({ preventScroll: true })
  }

  /**
   * lines: [[speaker, text, shot?]]. opts: { focus: {x,y,z,yaw}, other: {x,y,z}, actors: [{who, x,y,z,yaw}], done }.
   * Shots: wide, hero, face, other, pair, sweep.
   */
  function play(lines, opts) {
    if (scene) finish()
    scene = { lines, ...opts }; line = 0; t = 0; total = 0
    build(); ctx.setControls('menu'); app.onOpen(); show()
  }
  function show() {
    const [s, words] = scene.lines[line]
    who.textContent = SPEAKERS[s]; text.textContent = words; t = 0
    root.classList.toggle('bad', 'BMAC'.includes(s))
    ctx.audio.synth({ type: 'triangle', from: s === 'C' ? 150 : s === 'W' ? 520 : s === 'A' ? 220 : s === 'B' ? 180 : s === 'O' ? 620 : 440, to: s === 'O' ? 740 : 330, time: 0.09, volume: 0.12 })
  }
  function advance() { if (!scene) return; if (++line >= scene.lines.length) finish(); else show() }
  function finish() {
    if (!scene) return
    const done = scene.done
    scene = null; root.remove(); root = null
    ctx.setControls('play'); app.onClose()
    if (done) done()
  }

  function update(dt) {
    if (!scene) return
    t += dt; total += dt
    if (t > 3.2 + scene.lines[line][1].length * 0.05) advance()
  }

  function place(camera, eye, at, fov) {
    // don't let a wall stand between the camera and its subject
    const dx = eye[0] - at[0], dy = eye[1] - at[1], dz = eye[2] - at[2], l = Math.hypot(dx, dy, dz) || 1
    const free = Math.max(1.5, city.ray(at[0], at[1], at[2], dx / l, dy / l, dz / l, l) - 0.5)
    const k = Math.min(1, free / l)
    camera.position.set(at[0] + dx * k, Math.max(at[1] + dy * k, city.floorAt(at[0] + dx * k, at[2] + dz * k, at[1] + dy * k) + 0.4), at[2] + dz * k)
    camera.lookAt(at[0], at[1], at[2])
    if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix() }
  }

  /** Sets the camera and adds the actors. */
  function draw(camera, time, dt) {
    if (!scene) return
    const [speaker, , shot = 'hero'] = scene.lines[line]
    const f = scene.focus, o = scene.other || f, k = Math.min(1, t / 5), yaw = f.yaw || 0
    const at = (p, up) => [p.x, p.y + up, p.z]
    const around = (p, angle, dist, up) => [p.x + Math.sin(angle) * dist, p.y + up, p.z + Math.cos(angle) * dist]
    if (shot === 'wide') place(camera, around(f, yaw + 2.6 + total * 0.05, 34, lerp(20, 15, k)), at(f, 3), 58)
    else if (shot === 'sweep') place(camera, around(f, yaw + 0.6 + total * 0.12, lerp(95, 70, k), lerp(75, 46, k)), at(f, 4), 62)
    else if (shot === 'face') place(camera, around(f, yaw + 0.45 - t * 0.04, 2.3, 1.75), at(f, 1.55), 40)
    else if (shot === 'other') { const a = Math.atan2(f.x - o.x, f.z - o.z); place(camera, around(o, a + 0.35 - t * 0.05, lerp(6.5, 5, k), 1.2 + (o.big || 0)), at(o, 1.5 + (o.big || 0)), 46) }
    else if (shot === 'pair') { const a = Math.atan2(f.x - o.x, f.z - o.z); place(camera, around(f, a - 0.55 + t * 0.03, 4.2, 2.3), at({ x: lerp(f.x, o.x, 0.6), y: lerp(f.y, o.y, 0.6), z: lerp(f.z, o.z, 0.6) }, 1.4), 52) }
    else place(camera, around(f, yaw + 2.2 + t * 0.07, lerp(5.2, 4.2, k), 1.9), at(f, 1.25), 48)
    ;(scene.actors || []).forEach((a, i) => {
      const rig = rigs[i]
      rig.apply(pose(speaker === a.who ? (a.who === 'B' ? 'guard' : 'idle') : 'idle', time * (speaker === a.who ? 1.8 : 1) + i), dt, 8)
      rig.root.position.set(a.x, a.y, a.z); rig.root.rotation.set(0, a.yaw || 0, 0)
      rig.root.scale.setScalar(a.who === 'B' ? TYPES.brakk.scale : 1)
      crowd.add(rig, a.who === 'M' ? TYPES.magpie : a.who === 'B' ? TYPES.brakk : a.who === 'A' ? TYPES.ashe : ODETTE)
    })
  }

  return { play, update, draw, skip: finish, get active() { return !!scene } }
}
