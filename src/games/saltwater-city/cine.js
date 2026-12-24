// Short scenes played in the city itself: the cast stands where you are, and the camera cuts between whoever is talking.
import { CAST, CHAPTERS } from './story.js'
import { makePerson } from './folk.js'
import { h } from '../../shell/dom.js'
import { dist } from './util.js'

const CSS = `
.cn{position:absolute;inset:0;pointer-events:auto;color:#fff;text-shadow:0 1px 3px #000;touch-action:manipulation}
.cn-bar{position:absolute;left:0;right:0;background:#05070b;height:calc(8vh + 6px)}.cn-top{top:0}.cn-bot{bottom:0;height:auto;min-height:26vh;padding:10px calc(var(--sr) + 16px) calc(var(--sb) + 10px) calc(var(--sl) + 16px);display:flex;gap:14px;align-items:center;justify-content:center;box-sizing:border-box}
.cn-text{flex:1;max-width:640px;font-size:clamp(15px,2.4vw,20px);line-height:1.35;min-height:2.7em}.cn-text b{display:block;font-size:13px;letter-spacing:.14em;text-transform:uppercase}
.cn-btns{display:grid;gap:6px}.cn-btns button{min-width:88px;min-height:40px;text-shadow:none}
.cn-title{position:absolute;left:calc(var(--sl) + 20px);top:calc(8vh + 18px);font:900 clamp(24px,5vw,44px)/1 Impact,system-ui;letter-spacing:.03em;color:#ffc63a}.cn-title small{display:block;font:700 12px system-ui;letter-spacing:.28em;color:#fff;margin-bottom:6px;text-transform:uppercase}
`

export function createCine(W, root) {
  const style = document.createElement('style'); style.textContent = CSS
  root.append(style)
  let scene = null

  function end() {
    if (!scene) return
    const s = scene; scene = null
    s.node.remove()
    if (document.activeElement) document.activeElement.blur()
    W.panelClosed()
    s.done()
  }

  function speak() {
    const [who, line] = scene.lines[scene.i]
    scene.who = who; scene.line = line; scene.shown = 0; scene.t = 0
    scene.name.textContent = who
    scene.name.style.color = (CAST[who] && CAST[who].color) || '#ffc86a'
    scene.body.textContent = ''
    const card = scene.node.querySelector('.cn-title')
    if (card) card.style.display = scene.i ? 'none' : ''
    W.ctx.audio.play('click', { volume: 0.5 })
  }

  function next() {
    if (!scene) return
    if (scene.shown < scene.line.length) { scene.shown = scene.line.length; scene.body.textContent = scene.line; return }
    if (++scene.i >= scene.lines.length) end(); else speak()
  }

  /** lines: [[speaker, text]]. opts.title and opts.chapter put a card over the first shot. */
  function play(lines, done = () => {}, opts = {}) {
    if (scene) { const d = scene.done; scene.done = () => { d(); play(lines, done, opts) }; return }
    const you = W.you(), car = W.player.car
    // Dez stands where you are (beside the car, if you're in one); everyone else gathers round.
    const at = car ? { x: car.x + Math.cos(car.h) * (car.spec.wid / 2 + 1), z: car.z - Math.sin(car.h) * (car.spec.wid / 2 + 1) } : { x: you.x, z: you.z }
    W.map.collide(at, 0.5)
    const actors = {}
    const others = [...new Set(lines.map(l => l[0]))].filter(n => n !== 'Dez' && CAST[n] && CAST[n].look)
    others.forEach((name, k) => {
      const spot = { x: at.x + (k - (others.length - 1) / 2) * 1.5, z: at.z - 2.1 - (k % 2) * 0.5 }
      W.map.collide(spot, 0.45)
      if (dist(spot.x, spot.z, at.x, at.z) < 0.9) spot.z = at.z + 2.1
      actors[name] = makePerson('actor', spot.x, spot.z, { ...CAST[name].look, h: Math.atan2(at.x - spot.x, at.z - spot.z) })
    })
    const front = others.length ? actors[others[0]] : { x: at.x, z: at.z - 3 }
    actors.Dez = { ...W.player, x: at.x, z: at.z, px: at.x, pz: at.z, seated: false, fall: 0, moving: 0, aim: 0, punch: 0, h: Math.atan2(front.x - at.x, front.z - at.z) }
    actors.Dez.ph = actors.Dez.h

    const name = h('b'), body = h('span')
    const nextButton = h('button.primary', { onclick: e => { e.stopPropagation(); next() }, 'data-first': true }, 'Next')
    const node = h('div.cn', { onclick: next },
      h('div.cn-bar.cn-top'),
      opts.title ? h('div.cn-title', h('small', opts.chapter != null ? `Chapter ${opts.chapter + 1} · ${CHAPTERS[opts.chapter]}` : 'Saltwater City'), opts.title) : null,
      h('div.cn-bar.cn-bot', h('div.cn-text', name, body), h('div.cn-btns', nextButton, h('button', { onclick: e => { e.stopPropagation(); end() } }, 'Skip'))))
    root.append(node)
    scene = { lines, i: 0, done, actors, at, node, name, body, shown: 0, t: 0, age: 0 }
    W.panelOpened()
    nextButton.focus({ preventScroll: true })
    speak()
  }

  return {
    play,
    end,
    get active() { return !!scene },
    /** The people to draw, instead of the player. */
    get actors() { return scene ? Object.values(scene.actors) : [] },
    update(dt) {
      if (!scene) return
      scene.t += dt; scene.age += dt
      if (scene.shown < scene.line.length) {
        scene.shown = Math.min(scene.line.length, scene.shown + dt * 48)
        scene.body.textContent = scene.line.slice(0, Math.floor(scene.shown))
      }
      const talker = scene.actors[scene.who], talking = scene.shown < scene.line.length
      for (const a of Object.values(scene.actors)) { a.talk = a === talker && talking ? scene.age : 0 }
    },
    /** Places the camera for the current line. */
    shot(camera) {
      const s = scene, a = s.actors[s.who]
      const drift = Math.min(1, s.t / 7)
      if (!a) { // a voice from somewhere else: circle high over the spot
        const t = s.age * 0.12 + 0.7
        camera.position.set(s.at.x + Math.sin(t) * 46, 34, s.at.z + Math.cos(t) * 46)
        camera.lookAt(s.at.x, 6, s.at.z)
      } else {
        const side = s.i % 2 ? 1 : -1, fx = Math.sin(a.h), fz = Math.cos(a.h)
        const wide = s.i === 0 && s.t < 2.2
        const ahead = wide ? 5.6 : 2.5 - drift * 0.4, across = side * (wide ? 3 : 0.95)
        let px = a.x + fx * ahead - fz * across, pz = a.z + fz * ahead + fx * across
        const dx = px - a.x, dz = pz - a.z, d = Math.hypot(dx, dz)
        const clear = Math.max(0.9, W.map.ray(a.x, a.z, dx / d, dz / d, d + 0.3, 1.7) - 0.3)
        if (clear < d) { px = a.x + (dx / d) * clear; pz = a.z + (dz / d) * clear }
        camera.position.set(px, wide ? 2.7 : 1.72, pz)
        camera.lookAt(a.x, wide ? 1.1 : 1.32, a.z)
      }
      if (camera.fov !== 50) { camera.fov = 50; camera.updateProjectionMatrix() }
    },
  }
}
