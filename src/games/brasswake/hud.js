// What is drawn over the fight: crosshair, health, ammo, scores, the little map, the kill feed and the touch buttons.
import { el, button } from './dom.js'
import { weapon, TEAMS, MODES, PERKS, POWERUPS, FRAG } from './data.js'

// Few buttons on purpose. The knife comes out by itself when an enemy is in arm's reach, the gun reloads itself when
// it runs dry (or tap the ammo count), and with auto fire on there is no Fire button either.
const TOUCH_BUTTONS = [['fire', 'FIRE'], ['aim', 'AIM'], ['jump', 'JUMP'], ['swap', 'SWAP'], ['nade', 'NADE']]
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

/** A top-down picture of a map, 4 pixels to the metre. Also used for the menu's map cards. */
export function mapPicture(map, scale = 4) {
  const c = document.createElement('canvas'); c.width = map.hx * 2 * scale; c.height = map.hz * 2 * scale
  const g = c.getContext('2d')
  g.fillStyle = 'rgba(16,22,30,.86)'; g.fillRect(0, 0, c.width, c.height)
  for (const b of [...map.boxes].filter(b => b.solid).sort((a, b) => a.y1 - b.y1)) {
    const v = Math.min(1, 0.35 + b.y1 / 5)
    g.fillStyle = b.y1 < 1.3 ? `rgba(120,140,160,${0.55 + v * 0.2})` : `rgba(${170 + v * 60},${185 + v * 50},${200 + v * 40},.95)`
    g.fillRect((b.x0 + map.hx) * scale, (b.z0 + map.hz) * scale, Math.max(1.5, (b.x1 - b.x0) * scale), Math.max(1.5, (b.z1 - b.z0) * scale))
  }
  g.strokeStyle = 'rgba(220,235,255,.9)'; g.lineWidth = 2; g.strokeRect(1, 1, c.width - 2, c.height - 2)
  return c
}

export function createHud(root, ctx) {
  const cross = el('div.bw-cross', el('i'), el('i'), el('i'), el('i'), el('b'))
  const marker = el('div.bw-marker'), scope = el('div.bw-scope', el('i'), el('i'))
  const vign = el('div.bw-vign'), arcs = el('div.bw-arcs')
  const top = el('div.bw-top'), feed = el('div.bw-feed'), pop = el('div.bw-pop'), banner = el('div.bw-banner')
  const hpFill = el('i'), hpNum = el('b'), hp = el('div.bw-hp', el('span', hpFill), hpNum)
  const ammoNum = el('b'), ammoRes = el('span'), ammoName = el('small'), nades = el('em'), ammo = el('div.bw-ammo', el('div', ammoNum, ammoRes), ammoName, nades)
  const mini = el('canvas.bw-mini'); mini.width = mini.height = 132
  const pay = el('div.bw-pay'), perks = el('div.bw-perks'), wave = el('div.bw-wave')
  const useBtn = button('bw-use.hit', () => { api.useTap = true }, ''); useBtn.hidden = true
  const dead = el('div.bw-dead'), hint = el('div.bw-hint'), marks = el('div.bw-marks'), flagNote = el('div.bw-flagnote')
  const radioWho = el('b'), radioText = el('span'), radio = el('div.bw-radio', radioWho, radioText)
  const pad = el('div.bw-pad')
  let radioT = 0, radioGap = 0, radioQ = []
  const padEls = {}
  for (const [id, label] of TOUCH_BUTTONS) { padEls[id] = el('div.bw-tb.bw-tb-' + id, label); pad.append(padEls[id]) }
  padEls.reload = ammo; padEls.melee = el('i')
  const hud = el('div.bw-hud', vign, arcs, scope, marks, cross, marker, top, feed, pop, banner, hp, ammo, mini, pay, perks, wave, flagNote, hint, radio, dead, pad, useBtn)
  hud.hidden = true
  root.append(hud)
  const mg = mini.getContext('2d')
  let mapImg = null, map = null, last = {}, popT = 0, bannerT = 0, markerT = 0, feedItems = [], hurts = [], miniTick = 0, hintT = 0
  const set = (key, node, text) => { if (last[key] !== text) { last[key] = text; node.textContent = text } }
  const markEls = []

  const api = {
    useTap: false, pads: [],
    show(on) { hud.hidden = !on },
    setMap(m) { map = m; mapImg = mapPicture(m); last = {}; feedItems = []; feed.replaceChildren(); hurts = []; arcs.replaceChildren(); dead.textContent = ''; banner.className = 'bw-banner'; wave.textContent = ''; pay.textContent = ''; perks.replaceChildren(); flagNote.textContent = ''; marks.replaceChildren(); markEls.length = 0; hint.textContent = ''; useBtn.hidden = true; radioQ = []; radioT = 0; radioGap = 0; radio.classList.remove('on') },
    /** Where the touch buttons are, in CSS pixels: [{ id, x, y, r }]. Read again after a resize. */
    layout() {
      const touch = ctx.input.device === 'touch'
      hud.classList.toggle('touch', touch); hud.classList.toggle('keys', !touch)
      const swapped = !!document.querySelector('.touch .tzone.right:not(.look)'); hud.classList.toggle('swapped', swapped)
      api.pads = touch ? [...TOUCH_BUTTONS.map(([id]) => id), 'reload'].map(id => { const r = padEls[id].getBoundingClientRect(); return { id, x: r.x + r.width / 2, y: r.y + r.height / 2, r: id === 'reload' ? 34 : r.width / 2 + 6 } }).filter(p => p.r > 8) : []
    },
    /** With auto fire on, the Fire button is put away. */
    setAuto(on) { hud.classList.toggle('auto', !!on); api.layout() },
    press(id, on) { padEls[id].classList.toggle('on', !!on) },
    banner(text, sub = '', cls = '', time = 2.2) { banner.replaceChildren(el('b', text), sub ? el('small', sub) : null); banner.className = 'bw-banner on ' + cls; bannerT = time },
    pop(text, cls = '') { pop.replaceChildren(el('b' + (cls ? '.' + cls : ''), text)); pop.classList.remove('on'); void pop.offsetWidth; pop.classList.add('on'); popT = 1.3 },
    hit(head, kill) { marker.className = 'bw-marker on' + (kill ? ' kill' : head ? ' head' : ''); markerT = kill ? 0.3 : 0.14 },
    feed(a, verb, b, cls = '') { const row = el('div' + (cls ? '.' + cls : ''), a ? el('b.' + a[1], a[0]) : null, el('i', verb), b ? el('b.' + b[1], b[0]) : null); feed.prepend(row); feedItems.unshift({ row, t: 5.5 }); while (feedItems.length > 4) feedItems.pop().row.remove() },
    hurt(angle) { const a = el('i'); arcs.append(a); hurts.push({ a, angle, t: 1.2 }); if (hurts.length > 4) hurts.shift().a.remove() },
    /** A line over the radio: who says it (name and colour) and what. Lines queue up and never overlap. */
    radio(who, text, time) { radioQ.push({ who, text, time: time || Math.min(8, 2.6 + text.length * 0.055) }); if (radioQ.length > 3) radioQ.shift() },
    hint(text, time = 4) { hint.textContent = text; hint.classList.add('on'); hintT = time },

    /** s: { m, me, dt, view, use, mates: names by index, device } */
    update(s) {
      const { m, me, dt } = s
      if ((popT -= dt) <= 0) pop.classList.remove('on')
      if (bannerT > 0 && (bannerT -= dt) <= 0) banner.classList.remove('on')
      if (markerT > 0 && (markerT -= dt) <= 0) marker.className = 'bw-marker'
      if (hintT > 0 && (hintT -= dt) <= 0) hint.classList.remove('on')
      if (radioT > 0) { if ((radioT -= dt) <= 0) { radio.classList.remove('on'); radioGap = 0.45 } }
      else if (radioGap > 0) radioGap -= dt
      else if (radioQ.length) { const r = radioQ.shift(); radioWho.textContent = r.who.name; radioWho.style.color = r.who.color; radio.style.borderLeftColor = r.who.color; radioText.textContent = r.text; radio.classList.add('on'); radioT = r.time }
      for (let i = feedItems.length - 1; i >= 0; i--) if ((feedItems[i].t -= dt) <= 0) { feedItems[i].row.remove(); feedItems.splice(i, 1) }
      for (let i = hurts.length - 1; i >= 0; i--) { const h = hurts[i]; h.t -= dt; if (h.t <= 0) { h.a.remove(); hurts.splice(i, 1); continue } let d = h.angle - me.yaw; h.a.style.transform = `rotate(${-d}rad)`; h.a.style.opacity = Math.min(1, h.t * 1.6) }
      const g = me.guns[me.cur], w = weapon(g.id), mode = MODES[m.mode]
      // crosshair: opens with spread, hides when aiming or sprinting
      const spread = (w.hip + (w.aim - w.hip) * me.ads) * (1 + me.bloom) * (Math.hypot(me.vx, me.vz) > 2 ? 1.35 : 1)
      const gap = Math.round(4 + spread * 520)
      if (last.gap !== gap) { last.gap = gap; cross.style.setProperty('--g', gap + 'px') }
      const hideCross = !me.alive || me.down || me.ads > 0.6 || me.sprinting || m.phase === 'over'
      if (last.hc !== hideCross) { last.hc = hideCross; cross.classList.toggle('off', hideCross) }
      const sc = me.alive && w.scope && me.ads > 0.92
      if (last.sc !== sc) { last.sc = sc; scope.classList.toggle('on', sc) }
      // health
      const hpv = Math.max(0, Math.ceil(me.hp)), frac = me.alive ? Math.max(0, me.hp / me.maxHp) : 0
      set('hp', hpNum, String(hpv)); if (last.hpf !== hpv) { last.hpf = hpv; hpFill.style.transform = `scaleX(${frac})`; hp.classList.toggle('low', frac < 0.4); vign.style.opacity = me.alive ? Math.max(0, 0.9 - frac * 1.3) : 0.8 }
      set('ammo', ammoNum, String(g.ammo)); set('res', ammoRes, ' / ' + g.reserve); set('gun', ammoName, w.name + (g.oc ? ' Mk II' : '')); set('nades', nades, '●'.repeat(me.nades) + '○'.repeat(Math.max(0, FRAG.count - me.nades)))
      const low = g.ammo <= Math.max(1, w.mag * 0.25)
      if (last.low !== low) { last.low = low; ammo.classList.toggle('low', low) }
      // the bar at the top
      let t
      if (m.mode === 'zom') t = `Wave ${m.z.wave || 1} · ${m.z.kills} down`
      else if (m.teams) t = `${TEAMS[me.team].name} ${m.score[me.team]}  ·  ${fmt(Math.max(0, m.time - m.t))}  ·  ${m.score[1 - me.team]} ${TEAMS[1 - me.team].name}`
      else { const best = Math.max(...m.players.filter(p => p !== me).map(p => p.kills)); t = `You ${me.kills}  ·  ${fmt(Math.max(0, m.time - m.t))}  ·  ${best} Best rival` }
      if (last.top !== t) { last.top = t; const parts = t.split('  ·  '); top.replaceChildren(...parts.map((p, i) => el(i === 1 || parts.length === 1 ? 'b' : 'span.' + (i === 0 ? 'us' : 'them'), p)), el('small', m.mode === 'zom' ? 'Deadwake' : `${mode.short} to ${m.limit}`)) }
      if (m.z) {
        set('pay', pay, '$' + me.pay)
        const pk = PERKS.filter(p => me.perks[p.id]).map(p => p.id).join() + (m.z.lethal > 0 ? 'L' : '') + (m.z.double > 0 ? 'D' : '')
        if (last.pk !== pk) { last.pk = pk; perks.replaceChildren(...[...PERKS.filter(p => me.perks[p.id]).map(p => { const e = el('span', p.name); e.style.background = p.color; return e }), m.z.lethal > 0 ? el('span.pw', 'Lethal Rounds') : null, m.z.double > 0 ? el('span.pw', 'Double Pay') : null].filter(Boolean)) }
        set('wave', wave, m.z.between > 0 && m.z.wave > 0 ? `Next wave in ${Math.ceil(m.z.between)}` : '')
      } else if (m.mode === 'ctf') {
        const mine = m.flags[me.team], theirs = m.flags[1 - me.team]
        set('fn', flagNote, me.flag >= 0 ? 'You have their flag. Take it home!' : mine.state === 'held' ? 'They have your flag' : mine.state === 'dropped' ? 'Your flag is down. Touch it to send it home' : theirs.state === 'held' ? 'Your squad has their flag' : '')
      }
      // buy prompt
      const u = s.use
      if (u) { const txt = `${u.text} · $${u.cost}${s.device === 'touch' ? '' : '  [' + (s.useKey || 'E') + ']'}`; if (last.use !== txt) { last.use = txt; useBtn.textContent = txt; useBtn.hidden = false } useBtn.classList.toggle('no', !u.can) } else if (last.use) { last.use = ''; useBtn.hidden = true }
      // fallen
      let d = ''
      if (m.phase !== 'over') { if (me.down) d = `You are down. A squad mate can lift you: ${Math.ceil(me.bleed)}`; else if (!me.alive) d = m.z ? 'You are out until the next wave' : `Back in ${Math.max(1, Math.ceil(me.respawn))}` }
      set('dead', dead, d)
      // markers for flags and fallen mates, pinned to the screen edge when out of sight
      const want = []
      if (m.mode === 'ctf') m.flags.forEach((f, i) => { if (!(f.state === 'held' && f.carrier === me.i)) want.push({ x: f.x, y: f.y + 2.6, z: f.z, cls: i === me.team ? 'us' : 'them', text: i === me.team ? (f.state === 'home' ? 'Defend' : 'Recover') : (f.state === 'held' ? 'Escort' : 'Capture') }) ; if (i === me.team && me.flag >= 0) want.push({ x: f.home.x, y: 2.6, z: f.home.z, cls: 'us', text: 'Bring it here' }) })
      if (m.z) for (const p of m.players) if (p.down && p !== me) want.push({ x: p.x, y: p.y + 1.2, z: p.z, cls: 'us', text: 'Revive' })
      while (markEls.length < want.length) { const e = el('div.bw-mark', el('i'), el('span')); marks.append(e); markEls.push(e) }
      markEls.forEach((e, i) => {
        const wnt = want[i]; e.hidden = !wnt; if (!wnt) return
        const p = s.project(wnt.x, wnt.y, wnt.z)
        let x = p.x, y = p.y
        if (!p.front) { x = 1 - x; y = 1 }
        x = Math.min(0.94, Math.max(0.06, x)); y = Math.min(0.8, Math.max(0.14, y))
        e.style.transform = `translate(${(x * s.view.w).toFixed(0)}px, ${(y * s.view.h).toFixed(0)}px)`
        if (e.dataset.t !== wnt.cls + wnt.text) { e.dataset.t = wnt.cls + wnt.text; e.className = 'bw-mark ' + wnt.cls; e.lastChild.textContent = wnt.text }
      })
      if (++miniTick % 4 === 0) api.drawMini(s)
    },

    drawMini({ m, me }) {
      if (!mapImg) return
      const S = mini.width, k = 4, zoom = S / (38 * k)
      mg.setTransform(1, 0, 0, 1, 0, 0); mg.clearRect(0, 0, S, S)
      mg.save(); mg.beginPath(); mg.arc(S / 2, S / 2, S / 2 - 1, 0, 7); mg.clip()
      mg.fillStyle = 'rgba(10,14,20,.6)'; mg.fillRect(0, 0, S, S)
      mg.translate(S / 2, S / 2); mg.rotate(me.yaw); mg.scale(zoom, zoom); mg.translate(-(me.x + map.hx) * k, -(me.z + map.hz) * k)
      mg.drawImage(mapImg, 0, 0)
      const dot = (x, z, c, r = 5) => { mg.fillStyle = c; mg.beginPath(); mg.arc((x + map.hx) * k, (z + map.hz) * k, r / zoom / 1.6, 0, 7); mg.fill() }
      for (const p of m.players) {
        if (!p.alive || p === me) continue
        const foe = m.teams ? p.team !== me.team : true
        if (!foe) dot(p.x, p.z, p.down ? '#ffd24a' : '#4ab8ff')
        else if (me.recon > 0 || m.t - p.shotT < 1.5) dot(p.x, p.z, '#ff4a3c')
      }
      for (const q of m.zombies) if (q.alive && Math.hypot(q.x - me.x, q.z - me.z) < 30) dot(q.x, q.z, '#ff4a3c', 4)
      for (const f of m.flags) dot(f.x, f.z, f.team === me.team ? '#9fe0ff' : '#ffb0a0', 7)
      for (const d of m.drops) dot(d.x, d.z, '#6affa0', 6)
      if (m.z) { for (const b of map.buys) dot(b.x, b.z, '#ffe08a', 4); for (const f of m.z.fixtures) dot(f.x, f.z, f.kind === 'perk' ? '#c08aff' : '#58d0c0', 5) }
      mg.restore()
      mg.fillStyle = '#fff'; mg.beginPath(); mg.moveTo(S / 2, S / 2 - 8); mg.lineTo(S / 2 + 5.5, S / 2 + 6); mg.lineTo(S / 2, S / 2 + 3); mg.lineTo(S / 2 - 5.5, S / 2 + 6); mg.fill()
      mg.strokeStyle = me.recon > 0 ? '#ff8a6a' : 'rgba(255,255,255,.55)'; mg.lineWidth = 2; mg.beginPath(); mg.arc(S / 2, S / 2, S / 2 - 1.5, 0, 7); mg.stroke()
    },
  }
  return api
}
