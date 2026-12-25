// What is drawn over the flight: speed, height, heading, the little horizon, warnings, and a few buttons.
import { el, button } from './dom.js'
import { KT, FT } from './sim.js'
import { drawAtlas } from './atlas.js'

const DEG = 180 / Math.PI
export function createHud(root, api) {
  const white = el('div.ca-white')
  const spd = el('b', '0'), spdNote = el('i'), alt = el('b', '0'), vs = el('i', '')
  const spdBox = el('div.ca-tape.ca-spd', el('small', 'KNOTS'), spd, spdNote), altBox = el('div.ca-tape.ca-alt', el('small', 'FEET'), alt, vs)
  const tape = el('canvas'), goal = el('div.ca-goal'); tape.width = 600; tape.height = 60
  const horizon = el('i'), att = el('div.ca-att', horizon, el('u'))
  const thrFill = el('i'), thrText = el('small'), thr = el('div.ca-thr', thrFill, thrText)
  const sGear = el('span', 'GEAR'), sFlap = el('span', 'FLAPS 0'), sAp = el('span', 'AUTOPILOT'), sys = el('div.ca-sys', sGear, sFlap, sAp)
  const bCam = button('', () => api.cam(), 'View'), bGear = button('', () => api.gear(), 'Gear'), bFlap = button('', () => api.flaps(), 'Flaps'), bAp = button('', () => api.ap(), 'Auto'), bRate = button('', () => api.rate(), '1×')
  const keys = el('div.ca-keys', bCam, bAp, bRate, bGear, bFlap)
  const warn = el('div.ca-warn'), note = el('div.ca-note'), mark = el('div.ca-mark', el('i'), el('span'))
  const cMap = el('canvas'), cText = el('p'), cSlow = button('', () => api.cruise(-1), 'Slower'), cFast = button('', () => api.cruise(1), 'Faster'), cSkip = button('', () => api.cruise(0), 'Skip to arrival')
  const cruise = el('div.ca-cruise', cMap, cText, el('div', cSlow, cFast, cSkip))
  const nLoc = el('i'), nGs = el('u'), ils = el('div.ca-ils', nLoc, nGs)
  const hud = el('div.ca-hud', el('div.ca-head', tape, goal), spdBox, altBox, att, ils, thr, sys, keys, warn, note, mark, cruise)
  root.append(white, hud)
  hud.hidden = true; ils.hidden = true; warn.hidden = true; note.style.opacity = 0; mark.hidden = true; cruise.hidden = true
  const g = tape.getContext('2d')
  let lastHd = -99, noteFor = 0, last = {}, mapAt = -1
  const set = (node, key, text) => { if (last[key] !== text) { last[key] = text; node.textContent = text } }
  const cls = (node, key, name, on) => { if (last[key] !== on) { last[key] = on; node.classList.toggle(name, on) } }

  function drawTape(hd) {
    g.clearRect(0, 0, 600, 60); g.textAlign = 'center'; g.textBaseline = 'middle'
    for (let d = Math.floor((hd - 50) / 5) * 5; d <= hd + 50; d += 5) {
      const x = 300 + (d - hd) * 6, n = ((d % 360) + 360) % 360, major = n % 30 === 0
      g.fillStyle = 'rgba(230,240,255,.8)'; g.fillRect(x - 1, major ? 36 : n % 10 === 0 ? 42 : 48, 2, 60)
      if (major) { g.font = n % 90 === 0 ? 'bold 26px sans-serif' : '20px sans-serif'; g.fillStyle = n % 90 === 0 ? '#ffd75a' : '#e6f0ff'; g.fillText(n === 0 ? 'N' : n === 90 ? 'E' : n === 180 ? 'S' : n === 270 ? 'W' : String(n / 10), x, 18) }
    }
    g.fillStyle = '#ffd75a'; g.beginPath(); g.moveTo(300, 34); g.lineTo(292, 60); g.lineTo(308, 60); g.fill()
  }

  return {
    show(on) { hud.hidden = !on; if (!on) ils.hidden = true; if (!on) { warn.hidden = true; mark.hidden = true; cruise.hidden = true } },
    touch(on) { root.classList.toggle('touch', on) },
    white(v) { white.style.opacity = v.toFixed(2) },
    note(text, secs = 5) { note.textContent = text; note.style.opacity = 1; noteFor = secs },
    goal(text, strong) { const key = text + '|' + (strong || ''); if (last.goal !== key) { last.goal = key; goal.replaceChildren(text, strong ? ' ' : '', strong ? el('b', strong) : '') } },
    tick(dt) { if (noteFor > 0 && (noteFor -= dt) <= 0) note.style.opacity = 0 },
    labels(rate, cam) { set(bRate, 'rate', rate); set(bCam, 'cam', cam) },
    /** A pointer to where to go next: on the target when it is in view, at the edge of the screen when it is not. */
    mark(x, y, angle, text) {
      if (x == null) { mark.hidden = true; return }
      mark.hidden = false; mark.style.transform = `translate(${x.toFixed(0)}px,${y.toFixed(0)}px) translate(-50%,-50%)`
      mark.firstChild.style.transform = `rotate(${angle.toFixed(2)}rad)`; set(mark.lastChild, 'mark', text)
    },
    set(f, s) {
      set(spd, 'spd', String(Math.round(f.ias * KT))); set(alt, 'alt', String(Math.round(f.y * FT / 10) * 10))
      const fpm = Math.round(f.vs * FT * 60 / 50) * 50
      set(vs, 'vs', f.onGround ? 'on the ground' : (fpm > 0 ? '▲ ' : fpm < 0 ? '▼ ' : '') + Math.abs(fpm) + ' ft/min')
      set(spdNote, 'sn', s.speedNote || '')
      cls(spdBox, 'slow', 'warn', !!s.slow)
      const hd = ((f.heading * DEG) % 360 + 360) % 360
      if (Math.abs(hd - lastHd) > 0.25) { lastHd = hd; drawTape(hd) }
      horizon.style.transform = `rotate(${(-f.bank * DEG).toFixed(1)}deg) translateY(${(Math.max(-40, Math.min(40, f.pitch * DEG)) * 0.9).toFixed(1)}px)`
      const t = Math.round(f.input.throttle * 100)
      if (last.thr !== t) { last.thr = t; thrFill.style.height = t + '%'; thrText.textContent = 'POWER ' + t + '%' }
      set(sGear, 'gear', f.plane.retract ? (f.gear > 0.97 ? 'GEAR DOWN' : f.gear < 0.03 ? 'GEAR UP' : 'GEAR …') : 'GEAR FIXED'); cls(sGear, 'gon', 'on', f.gear > 0.97); cls(sGear, 'gmv', 'move', f.gear > 0.03 && f.gear < 0.97)
      set(sFlap, 'flap', f.plane.noFlaps ? 'NO FLAPS' : 'FLAPS ' + ['UP', 'HALF', 'FULL'][f.input.flaps]); cls(sFlap, 'fon', 'on', f.input.flaps > 0)
      sAp.hidden = !s.ap; cls(bAp, 'ap', 'on', !!s.ap)
      bGear.hidden = !f.plane.retract; bFlap.hidden = !!f.plane.noFlaps
      if (last.warn !== s.warn) { last.warn = s.warn; warn.hidden = !s.warn; warn.textContent = s.warn || '' }
    },
    /** The panel shown while crossing between two places. */
    cruise(c) {
      cruise.hidden = !c; att.hidden = thr.hidden = sys.hidden = !!c; bGear.hidden = bFlap.hidden = bAp.hidden = bRate.hidden = !!c || bGear.hidden
      if (!c) { mapAt = -1; return }
      set(cText, 'ctext', c.text)
      if (Math.abs(c.progress - mapAt) > 0.004) { mapAt = c.progress; drawAtlas(cMap, { from: c.from, to: c.to, progress: c.progress }) }
    },
    /** Landing guidance: both -1..1; the needles show where the proper path lies. null hides them. */
    guide(loc, gs) { if (loc == null) { if (!ils.hidden) ils.hidden = true; return } ils.hidden = false; nLoc.style.transform = `translateX(${(loc * 24).toFixed(1)}px)`; nGs.style.transform = `translateY(${(-gs * 24).toFixed(1)}px)`; cls(ils, 'ilsok', 'ok', Math.abs(loc) < 0.25 && Math.abs(gs) < 0.3) },
    destroy() { white.remove(); hud.remove() },
  }
}
