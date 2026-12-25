// On-screen display, maps, conversations, shops and menus.
import { h } from '../../shell/dom.js'
import { NX, NZ, ROAD, roadX, roadZ, WEST, EAST, NORTH, SHORE } from './map.js'
import { WEAPONS } from './data.js'

const CSS = `
.sw{position:absolute;inset:0;font-size:14px;color:#fff;text-shadow:0 1px 3px #000,0 0 1px #000;overflow:hidden;font-variant-numeric:tabular-nums}
.sw-tl{position:absolute;left:calc(var(--sl) + 10px);top:calc(var(--st) + 8px);display:grid;gap:4px;justify-items:start}
.sw-map{width:150px;height:150px;border-radius:16px;border:2px solid rgba(255,255,255,.8);background:#1c2b36;pointer-events:auto;cursor:pointer}
.sw-view{pointer-events:auto;min-height:38px;padding:3px 10px;font-size:12px;border-radius:99px;background:rgba(8,12,20,.6);color:#fff}.sw-bar{width:150px;height:7px;background:rgba(0,0,0,.55);border-radius:4px;overflow:hidden}.sw-bar i{display:block;height:100%;background:#e4524a}.sw-bar.armor i{background:#6db6ff}
.sw-money{font-size:19px;font-weight:800;color:#8ef0a0}
.sw-tr{position:absolute;right:calc(var(--sr) + 68px);top:calc(var(--st) + 14px);text-align:right}
.sw-stars{font-size:21px;letter-spacing:2px;color:#ffd23f;height:24px}.sw-stars.fading{animation:swb .6s steps(2) infinite}@keyframes swb{50%{opacity:.25}}
.sw-obj{position:absolute;left:50%;translate:-50%;top:calc(var(--st) + 10px);max-width:min(440px,44vw);text-align:center;background:rgba(8,12,20,.55);padding:5px 12px;border-radius:8px}
.sw-obj:empty{display:none}
.sw-sub{position:absolute;left:50%;translate:-50%;bottom:calc(var(--sb) + 14px);max-width:min(560px,46vw);text-align:center;background:rgba(8,12,20,.68);padding:6px 14px;border-radius:8px;line-height:1.35}
.sw-sub:empty,.sw-prompt:empty,.sw-radio:empty{display:none}.sw-sub b{color:#ffc86a}
.sw-prompt{position:absolute;left:50%;translate:-50%;bottom:34%;background:rgba(8,12,20,.6);padding:5px 12px;border-radius:99px}
.sw-radio{position:absolute;left:50%;translate:-50%;top:calc(var(--st) + 52px);font-size:12px;color:#9fe8ff}
.sw-banner{position:absolute;left:0;right:0;top:30%;text-align:center;font:900 clamp(30px,8vw,62px)/1 Impact,system-ui;letter-spacing:.04em;pointer-events:none;transition:opacity .4s}
.sw-banner small{display:block;font:700 17px system-ui;margin-top:8px;color:#fff}.sw-banner.good{color:#ffc63a}.sw-banner.bad{color:#ff5d52}
.sw-count{position:absolute;left:0;right:0;top:36%;text-align:center;font:900 90px Impact,system-ui}
.sw-cross{position:absolute;width:30px;height:30px;margin:-15px;border:2px solid #ff564a;border-radius:50%;display:none}
.sw-scope{position:absolute;inset:0;pointer-events:none;display:none;background:radial-gradient(circle at 50% 50%,transparent 34%,rgba(0,0,0,.55) 62%,rgba(0,0,0,.92))}
.sw-hurt{position:absolute;inset:0;pointer-events:none;box-shadow:inset 0 0 90px 30px #b1040c;opacity:0}
.sw-panel{position:absolute;inset:0;display:grid;place-items:center;background:rgba(6,9,16,.62);pointer-events:auto;padding:calc(var(--st) + 8px) calc(var(--sr) + 10px) calc(var(--sb) + 8px) calc(var(--sl) + 10px);text-shadow:none}
.sw-card{background:#141c2a;border:1px solid #38465e;border-radius:14px;padding:14px 16px;width:min(560px,100%);max-height:100%;overflow:auto;display:grid;gap:10px}
.sw-card.wide{width:100%;height:100%;grid-template-columns:minmax(0,1fr) 200px;grid-template-rows:minmax(0,1fr);gap:12px;padding:10px}.sw-card.wide canvas{width:100%;height:100%;max-height:none}.sw-side{display:grid;gap:8px;align-content:start;overflow:auto;min-height:0}.sw-side h2{margin:0}.sw-side button{min-height:40px;height:auto;padding:6px 10px;line-height:1.2}.sw-key{font-size:12px;line-height:1.6;color:#c6d2e6}.sw-key b{display:inline-block;width:18px;text-align:center;border-radius:99px;color:#10151e;margin-right:6px}.sw-card h2{margin:0;font-size:20px;color:#ffc86a}.sw-card p{margin:0;line-height:1.45}
.sw-row{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end}
.sw-list{display:grid;gap:6px}.sw-list button{display:flex;justify-content:space-between;gap:12px;text-align:left}
.sw-card canvas{width:100%;height:auto;max-height:66vh;object-fit:contain;border-radius:8px;cursor:crosshair}
.sw-line{font-size:17px;min-height:3.2em}
`

const MAP_SCALE = 0.75 // pixels per metre in the prepared map

function drawCity(map) {
  const cv = document.createElement('canvas')
  cv.width = Math.round((EAST - WEST) * MAP_SCALE); cv.height = Math.round((SHORE - NORTH + 60) * MAP_SCALE)
  const g = cv.getContext('2d')
  const X = x => (x - WEST) * MAP_SCALE, Z = z => (z - NORTH) * MAP_SCALE
  g.fillStyle = '#2a3b33'; g.fillRect(0, 0, cv.width, cv.height)
  g.fillStyle = '#b9a574'; g.fillRect(0, Z(roadZ(NZ) + 14), cv.width, Z(SHORE) - Z(roadZ(NZ) + 14))
  g.fillStyle = '#1d4f66'; g.fillRect(0, Z(SHORE), cv.width, cv.height)
  g.fillStyle = '#8d96a5'
  for (let i = 0; i <= NX; i++) g.fillRect(X(roadX(i) - ROAD), Z(roadZ(0) - ROAD), ROAD * 2 * MAP_SCALE, (roadZ(NZ) - roadZ(0) + ROAD * 2) * MAP_SCALE)
  for (let j = 0; j <= NZ; j++) g.fillRect(X(roadX(0) - ROAD), Z(roadZ(j) - ROAD), (roadX(NX) - roadX(0) + ROAD * 2) * MAP_SCALE, ROAD * 2 * MAP_SCALE)
  for (const b of map.blocks) {
    g.fillStyle = b.ground === 'grass' ? '#3d6a3a' : '#3a4250'
    g.fillRect(X(b.x0), Z(b.z0), (b.x1 - b.x0) * MAP_SCALE, (b.z1 - b.z0) * MAP_SCALE)
    g.fillStyle = '#525c6e'
    for (const q of b.boxes) g.fillRect(X(q.x0), Z(q.z0), (q.x1 - q.x0) * MAP_SCALE, (q.z1 - q.z0) * MAP_SCALE)
  }
  return { cv, X, Z }
}

export function createUI(W, root) {
  const el = h('div.sw')
  const style = document.createElement('style'); style.textContent = CSS
  const mini = h('canvas.sw-map.hit'); mini.width = mini.height = 264
  const hp = h('i'), armor = h('i'), money = h('div.sw-money'), weapon = h('div')
  const stars = h('div.sw-stars'), clock = h('div'), obj = h('div.sw-obj'), sub = h('div.sw-sub'), prompt = h('div.sw-prompt'), radio = h('div.sw-radio')
  const banner = h('div.sw-banner'), count = h('div.sw-count'), cross = h('div.sw-cross'), hurt = h('div.sw-hurt')
  const armorBar = h('div.sw-bar.armor', armor)
  const view = h('button.sw-view', { tabIndex: -1, onclick() { W.toggleView(); this.blur() } })
  const lens = h('div.sw-scope')
  el.append(lens, hurt, cross, h('div.sw-tl', mini, view, h('div.sw-bar', hp), armorBar, money, weapon), h('div.sw-tr', stars, clock), obj, radio, prompt, sub, banner, count)
  root.append(style, el)
  const city = drawCity(W.map)
  const mg = mini.getContext('2d')
  let panel = null, bannerT = 0, subT = 0, radioT = 0
  const queue = []
  const set = (node, text) => { if (node.textContent !== text) node.textContent = text }

  function blips(g, P, big) {
    const dot = (x, z, color, label, r = 10) => {
      g.fillStyle = color; g.beginPath(); g.arc(...P(x, z), r, 0, 7); g.fill()
      if (label) { g.fillStyle = '#10151e'; g.font = `900 ${r * 1.4}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; const [lx, ly] = P(x, z); g.fillText(label, lx, ly + 1) }
    }
    for (const s of W.sites) dot(s.x, s.z, s.css, s.icon, big ? 17 : 9)
    for (const m of W.missions.markers()) dot(m.x, m.z, '#' + m.color.toString(16).padStart(6, '0'), m.icon, big ? 19 : 10)
    for (const p of W.people) if (!p.dead && (p.kind === 'foe' || (p.kind === 'cop' && W.wanted))) dot(p.x, p.z, p.kind === 'cop' ? '#4f8bff' : '#ff4d4d', '', 5)
    for (const c of W.cars) if (c.mode === 'police' && W.wanted) dot(c.x, c.z, Math.floor(W.time * 4) % 2 ? '#ff4d4d' : '#4f8bff', '', 6)
    for (const c of W.cars) if (c.block && W.wanted && !c.dead) dot(c.x, c.z, '#4f8bff', '', 6)
    const ev = W.eventBlip && W.eventBlip()
    if (ev) dot(ev.x, ev.z, ev.color, ev.icon, big ? 15 : 9)
    // where the police are looking, once they've lost sight of you
    if (W.wanted && W.unseen > 1.5 && W.seenAt) { g.strokeStyle = Math.floor(W.time * 3) % 2 ? 'rgba(255,90,90,.9)' : 'rgba(90,140,255,.9)'; g.lineWidth = big ? 6 : 5; g.beginPath(); g.arc(...P(W.seenAt.x, W.seenAt.z), 60 * (big ? 0.75 : W.player.car ? 0.95 : 1.3), 0, 7); g.stroke() }
    const t = W.objective()
    if (t) dot(t.x, t.z, '#ffe14d', '', big ? 16 : 9)
  }

  function path(g, P, width) {
    const t = W.objective()
    if (!t) return
    const you = W.you(), pts = W.map.route(you.x, you.z, t.x, t.z)
    g.strokeStyle = 'rgba(255,225,77,.85)'; g.lineWidth = width; g.lineJoin = 'round'
    g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...P(p.x, p.z)) : g.moveTo(...P(p.x, p.z)))); g.stroke()
  }

  function drawMini() {
    set(view, W.north() ? '▲ North up' : '⟳ Turns with you')
    const you = W.you(), zoom = W.player.car ? 0.95 : 1.3, S = mini.width
    // up on the map is the way the camera looks
    const turn = W.north() ? 0 : Math.atan2(Math.sin(W.heading() - Math.PI), Math.cos(W.heading() - Math.PI))
    const cos = Math.cos(turn), sin = Math.sin(turn)
    const P = (x, z) => { const dx = (x - you.x) * zoom, dz = (z - you.z) * zoom; return [S / 2 + dx * cos - dz * sin, S / 2 + dx * sin + dz * cos] }
    mg.fillStyle = '#1d4f66'; mg.fillRect(0, 0, S, S)
    mg.save(); mg.translate(S / 2, S / 2); mg.rotate(turn); mg.scale(zoom / MAP_SCALE, zoom / MAP_SCALE)
    mg.drawImage(city.cv, -city.X(you.x), -city.Z(you.z))
    mg.restore()
    path(mg, P, 9)
    blips(mg, P, false)
    const t = W.objective() // keep it on the rim when it is far away
    if (t) {
      const [px, py] = P(t.x, t.z), dx = px - S / 2, dz = py - S / 2
      const edge = Math.max(Math.abs(dx), Math.abs(dz)), rim = S / 2 - 18
      if (edge > rim) { mg.fillStyle = '#ffe14d'; mg.strokeStyle = '#000'; mg.lineWidth = 3; mg.beginPath(); mg.arc(S / 2 + (dx / edge) * rim, S / 2 + (dz / edge) * rim, 14, 0, 7); mg.fill(); mg.stroke() }
    }
    mg.save(); mg.translate(S / 2, S / 2); mg.rotate(Math.PI - you.h + turn)
    mg.fillStyle = '#fff'; mg.strokeStyle = '#000'; mg.lineWidth = 3
    mg.beginPath(); mg.moveTo(0, -17); mg.lineTo(12, 13); mg.lineTo(0, 6); mg.lineTo(-12, 13); mg.closePath(); mg.stroke(); mg.fill(); mg.restore()
    // N sits on the rim wherever north now is
    const nx = Math.sin(turn), ny = -Math.cos(turn), k = (S / 2 - 18) / Math.max(Math.abs(nx), Math.abs(ny))
    mg.font = '900 26px system-ui'; mg.textAlign = 'center'; mg.textBaseline = 'middle'; mg.lineWidth = 5; mg.strokeStyle = '#000'; mg.fillStyle = '#ffe14d'
    mg.strokeText('N', S / 2 + nx * k, S / 2 + ny * k); mg.fillText('N', S / 2 + nx * k, S / 2 + ny * k)
  }

  // ---- panels ----
  function close() {
    if (!panel) return
    const p = panel; panel = null
    p.node.remove()
    if (document.activeElement) document.activeElement.blur()
    W.panelClosed()
    if (p.onClose) p.onClose()
  }
  function open(title, kids, buttons, onClose) {
    if (panel) { panel.node.remove(); panel = null }
    const node = h('div.sw-panel', h('div.sw-card', title ? h('h2', title) : null, ...kids, h('div.sw-row', ...buttons)))
    el.append(node)
    panel = { node, onClose }
    W.panelOpened()
    const first = node.querySelector('[data-first]') || node.querySelector('button')
    if (first) first.focus({ preventScroll: true })
    return node
  }
  const button = (label, onclick, props = {}) => h('button' + (props.primary ? '.primary' : ''), { onclick, ...props, primary: undefined }, label)

  /** Lines one at a time, then done(). */

  function list(title, note, items, footer = []) {
    const at = panel && panel.title === title ? [...panel.node.querySelectorAll('button')].indexOf(document.activeElement) : -1
    const node = open(title, [note ? h('p', note) : null, h('div.sw-list', ...items.map(it => h('button', { disabled: it.disabled, onclick: it.run }, h('span', it.label), h('span', it.value || ''))))].filter(Boolean), [...footer, button('Close', close)])
    panel.title = title
    const buttons = node.querySelectorAll('button')
    if (at >= 0 && buttons[at] && !buttons[at].disabled) buttons[at].focus()
  }

  function map() {
    const cv = h('canvas'); cv.width = city.cv.width; cv.height = city.cv.height
    const g = cv.getContext('2d')
    const tag = (x, z, text, color) => {
      g.font = '900 26px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 7; g.strokeStyle = '#0b111c'; g.fillStyle = color
      const half = g.measureText(text).width / 2 + 8, px = Math.max(half, Math.min(cv.width - half, city.X(x))), pz = city.Z(z) - 36
      g.strokeText(text, px, pz); g.fillText(text, px, pz)
    }
    const paint = () => {
      g.drawImage(city.cv, 0, 0)
      const P = (x, z) => [city.X(x), city.Z(z)]
      path(g, P, 10)
      blips(g, P, true)
      for (const m of W.missions.markers()) if (m.kind === 'story') tag(m.x, m.z, m.label, '#ffd23f')
      const you = W.you()
      g.save(); g.translate(city.X(you.x), city.Z(you.z)); g.rotate(Math.PI - you.h)
      g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 5
      g.beginPath(); g.moveTo(0, -24); g.lineTo(17, 18); g.lineTo(0, 9); g.lineTo(-17, 18); g.closePath(); g.stroke(); g.fill(); g.restore()
      tag(you.x, you.z, 'YOU', '#fff')
      tag(WEST + (EAST - WEST) / 2, NORTH + 70, '▲ NORTH', '#fff')
    }
    cv.onclick = e => {
      const r = cv.getBoundingClientRect()
      const k = Math.min(r.width / cv.width, r.height / cv.height), ox = (r.width - cv.width * k) / 2, oy = (r.height - cv.height * k) / 2
      W.waypoint = { x: (e.clientX - r.left - ox) / k / MAP_SCALE + WEST, z: (e.clientY - r.top - oy) / k / MAP_SCALE + NORTH }
      paint()
    }
    const key = [['!', '#ffc63a', 'Next job'], ['H', '#69d6b4', 'Home'], ['G', '#e0b64c', 'Guns'], ['S', '#5cc8e8', 'Respray'], ['+', '#ffffff', 'Hospital'], ['F', '#39d0ff', 'Race'], ['K', '#ff4d5e', 'Gang corner'], ['£', '#e486c4', 'For sale']]
    const next = W.missions.markers()
    const side = h('div.sw-side', h('h2', 'Map'), h('p', 'Tap anywhere to set a route.'),
      ...next.slice(0, 3).map(m => button(`Go: ${m.label}`, () => { W.waypoint = { x: m.x, z: m.z }; close() })),
      W.missions.active ? button('Abandon job', () => { W.missions.abort(); close() }) : null,
      button('Clear route', () => { W.waypoint = null; paint() }),
      button('Close', close, { primary: true, 'data-first': true }),
      h('div.sw-key', ...key.map(([icon, color, name]) => { const b = h('b', icon); b.style.background = color; return h('div', b, name) })))
    const node = open(null, [cv, side], [])
    node.firstChild.classList.add('wide')
    node.firstChild.lastChild.remove() // no button row under a full-screen map
    paint()
  }
  mini.addEventListener('click', () => { if (!panel) map() })

  return {
    open, close, list, map, button,
    hidden(on) { el.style.display = on ? 'none' : '' },
    get isOpen() { return !!panel },
    banner(title, small, tone) { banner.className = 'sw-banner ' + tone; banner.replaceChildren(title, h('small', small || '')); banner.style.opacity = 1; bannerT = 3.2 },
    say(lines) { queue.push(...lines) },
    hush() { queue.length = 0; subT = 0; sub.replaceChildren() },
    radio(text) { set(radio, text); radioT = 5 },
    update(dt) {
      if (bannerT > 0 && (bannerT -= dt) <= 0) banner.style.opacity = 0
      if (radioT > 0 && (radioT -= dt) <= 0) set(radio, '')
      if (subT > 0) subT -= dt
      if (subT <= 0) {
        const line = queue.shift()
        if (line) { sub.replaceChildren(h('b', line[0] + ': '), line[1]); subT = 1.8 + line[1].length * 0.045 } else if (sub.firstChild) sub.replaceChildren()
      }
    },
    hud(state) {
      const p = W.player, save = W.ctx.save.data
      hp.style.width = Math.max(0, (p.hp / p.maxHp) * 100) + '%'
      armor.style.width = p.armor + '%'; armorBar.style.display = p.armor > 0 ? '' : 'none'
      set(money, '$' + save.money.toLocaleString())
      const w = WEAPONS[p.weapon]
      set(weapon, p.car ? `${p.car.spec.name}  ${Math.round(Math.abs(p.car.speed) * 3.6)} km/h` : w.melee ? w.name : `${w.name}  ${save.weapons[p.weapon] || 0}`)
      set(stars, '★'.repeat(W.wanted))
      stars.classList.toggle('fading', W.wanted > 0 && W.unseen > 1)
      const hr = Math.floor(W.hour), mn = Math.floor((W.hour % 1) * 6) * 10
      set(clock, `${hr}:${String(mn).padStart(2, '0')} · ${state.district}`)
      set(obj, state.objective)
      set(prompt, state.prompt)
      set(count, state.countdown ? String(state.countdown) : '')
      hurt.style.opacity = state.hurt
      lens.style.display = state.scope ? 'block' : 'none'
      if (state.cross) { cross.style.display = 'block'; cross.style.left = state.cross.x + 'px'; cross.style.top = state.cross.y + 'px' } else cross.style.display = 'none'
      drawMini()
    },
  }
}
