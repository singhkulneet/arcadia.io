// What sits over the picture: health, flow, the objective, a turning map, radio chatter and the marker.
import * as THREE from 'three'
import { SPEAKERS, HINTS } from './story.js'
import { HALF, PITCH, N, STREET } from './city.js'
import { h } from '../../shell/dom.js'

export function createHud(ctx, city) {
  const bar = cls => { const i = h('i'); return { el: h('div.sk-bar.' + cls, i), set(v) { i.style.transform = `scaleX(${Math.max(0, Math.min(1, v))})` } } }
  const hp = bar('hp'), flow = bar('flow'), flowText = h('div.sk-flowtext')
  const objT = h('b'), objS = h('span'), obj = h('div.sk-obj', objT, objS)
  const map = h('canvas.sk-map', { width: 216, height: 216 }), g = map.getContext('2d')
  const markD = h('span'), mark = h('div.sk-mark', h('i'), markD)
  const talkWho = h('b'), talkText = h('p'), talk = h('div.sk-talk', { hidden: true }, talkWho, talkText)
  const hintEl = h('div.sk-hint', { hidden: true })
  const bossName = h('div'), bossBar = bar('x'), boss = h('div.sk-boss', { hidden: true }, bossName, bossBar.el)
  const banner = h('div.sk-banner', { hidden: true })
  const comboN = h('b'), comboW = h('span'), combo = h('div.sk-combo', { hidden: true }, comboN, comboW)
  const root = h('div.sk-hud', h('div.sk-bars', hp.el, flow.el, flowText), obj, map, mark, boss, talk, hintEl, combo, banner)
  ctx.ui.append(root)

  // the street plan, drawn once: north up, 0.3 px per metre
  const S = 0.62, span = (HALF + 60) * 2
  const plan = document.createElement('canvas'); plan.width = plan.height = Math.ceil(span * S)
  const p = plan.getContext('2d')
  p.fillStyle = '#1d2c52'; p.fillRect(0, 0, plan.width, plan.height)
  const at = v => (v + span / 2) * S
  p.fillStyle = '#4c4270'; p.fillRect(at(-HALF - 16), at(-HALF - 16), (HALF * 2 + 32) * S, (HALF * 2 + 32) * S)
  for (const s of city.solids) if (s.tag === 'wall' && s.y0 === 0) { const v = Math.min(1, s.y1 / 110); p.fillStyle = `rgb(${110 + v * 90},${96 + v * 80},${150 + v * 70})`; p.fillRect(at(s.x0), at(s.z0), (s.x1 - s.x0) * S, (s.z1 - s.z0) * S) }

  const queue = []
  let line = 0, hintT = 0, bannerT = 0, last = {}, mapT = 0
  const v = new THREE.Vector3()
  const put = (key, val, fn) => { if (last[key] !== val) { last[key] = val; fn(val) } }

  return {
    say(lines) { queue.length = 0; queue.push(...lines); line = 0 },
    hint(key) { const set = HINTS[key]; if (!set) return; hintEl.textContent = set[ctx.input.device] || set.keys; hintEl.hidden = false; hintT = 9 },
    banner(title, sub = '', time = 2.6) { banner.replaceChildren(title, h('small', sub)); banner.hidden = false; bannerT = time },
    skip() { if (line > 0.6) line = 1e9 },
    visible(on) { root.hidden = !on },
    update(dt, state) {
      if (hintT > 0 && (hintT -= dt) <= 0) hintEl.hidden = true
      if (bannerT > 0 && (bannerT -= dt) <= 0) banner.hidden = true
      hintEl.style.visibility = bannerT > 0 ? 'hidden' : ''
      if (queue.length) {
        const [who, text] = queue[0]
        if (line === 0) { talkWho.textContent = SPEAKERS[who]; talkText.textContent = text; talk.hidden = false; talk.classList.toggle('bad', 'BMAC'.includes(who)) }
        line += dt
        if (line > 2.2 + text.length * 0.045) { queue.shift(); line = 0; if (!queue.length) talk.hidden = true }
      } else talk.hidden = true
      const n = state.streak || 0
      put('combo', n >= 3 ? n : 0, x => { combo.hidden = !x; comboN.textContent = x + ' hits'; comboW.textContent = x >= 20 ? 'Unstoppable' : x >= 12 ? 'Brilliant' : x >= 7 ? 'Stylish' : 'Nice' })
      put('hp', Math.round(state.hp), x => hp.set(x / state.max))
      put('flow', Math.round(state.flow), x => { flow.set(x / 100); flow.el.classList.toggle('full', x >= 100) })
      const full = state.flow >= 100 ? (ctx.input.device === 'touch' ? 'Hold Strike: Pulse' : `Hold ${ctx.input.hint('strike')}: Pulse`) : ''
      put('ft', full, x => { flowText.textContent = x })
      put('ot', state.objective.text, x => { objT.textContent = x })
      put('os', state.objective.sub, x => { objS.textContent = x })
      boss.hidden = !state.boss
      if (state.boss) { put('bn', state.boss.d.name, x => { bossName.textContent = x }); bossBar.set(state.boss.hp / state.boss.max) }
    },
    /** Marker and map, once per drawn frame. */
    draw(dt, camera, view, hero, camYaw, marker, foes, extra) {
      if (marker) {
        v.set(marker.x, marker.y + 2, marker.z).project(camera)
        const behind = v.z > 1
        let x = behind ? -v.x : v.x, y = behind ? -v.y : v.y
        const low = ctx.input.device === 'touch' ? -0.3 : -0.8
        const off = behind || Math.abs(x) > 0.88 || y > 0.8 || y < low
        if (off) { const k = Math.max(Math.abs(x) / 0.88, Math.abs(y) / 0.62, 1); x /= k; y = Math.max(low, y / k) }
        mark.style.transform = `translate(${(x + 1) / 2 * view.w}px, ${(1 - y) / 2 * view.h}px)`
        mark.hidden = false
        put('md', Math.round(Math.hypot(marker.x - hero.x, marker.z - hero.z)), d => { markD.textContent = d > 6 ? d + ' m' : '' })
      } else mark.hidden = true
      if ((mapT -= dt) > 0) return
      mapT = 0.08
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 216, 216)
      g.save(); g.beginPath(); g.arc(108, 108, 108, 0, 7); g.clip()
      g.translate(108, 108); g.rotate(camYaw - Math.PI)
      g.translate(-at(hero.x), -at(hero.z))
      g.drawImage(plan, 0, 0)
      const dot = (x, z, r, c) => {
        // keep far targets on the rim
        let dx = x - hero.x, dz = z - hero.z
        const l = Math.hypot(dx, dz), max = 96 / S
        if (l > max) { dx *= max / l; dz *= max / l }
        g.fillStyle = c; g.beginPath(); g.arc(at(hero.x + dx), at(hero.z + dz), r, 0, 7); g.fill()
      }
      for (const [x, z] of extra) dot(x, z, 5, '#37e2d5')
      for (const e of foes) if (e.hp > 0) dot(e.x, e.z, 4.5, '#ff5d73')
      if (marker) dot(marker.x, marker.z, 8, '#ffc05c')
      g.restore()
      g.save(); g.translate(108, 108); g.rotate(camYaw - hero.yaw)
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -13); g.lineTo(9, 10); g.lineTo(0, 5); g.lineTo(-9, 10); g.closePath(); g.fill(); g.restore()
    },
  }
}
