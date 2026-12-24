// What sits over the match: score, clock, boost, and the big words.
import { el } from './dom.js'
import { clockText, kmh } from './data.js'

export function createHud(root, onCam) {
  const sideL = el('div.md-side', el('b'), el('strong', '0')), sideR = el('div.md-side', el('strong', '0'), el('b'))
  const time = el('b', '3:00'), tag = el('em')
  const bug = el('div.md-bug', sideL, el('div.md-clock', time, tag), sideR)
  const NS = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 100 100')
  const ring = cls => { const c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', 50); c.setAttribute('cy', 50); c.setAttribute('r', 42); c.setAttribute('class', cls); svg.append(c); return c }
  ring('bg'); const fg = ring('fg')
  const LEN = 2 * Math.PI * 42
  fg.style.strokeDasharray = LEN
  const boostNum = el('b', '34'), boost = el('div.md-boost', svg, boostNum, el('small', 'BOOST'))
  const speed = el('div.md-speed'), call = el('div.md-call'), count = el('div.md-count'), note = el('div.md-note'), hint = el('div.md-hint'), arrow = el('div.md-arrow')
  const film = el('div.md-film', el('b', 'REPLAY'), el('small')), intro = el('div.md-intro', el('b'), el('i', 'v'), el('b'), el('small'))
  film.hidden = true
  const cam = el('button.md-cam.hit', 'CAM: BALL'); cam.type = 'button'; cam.onclick = onCam
  const hud = el('div.md-hud', bug, boost, speed, call, count, note, hint, arrow, film, intro, cam)
  hud.hidden = true
  root.append(hud)
  let callT = 0, noteT = 0, hintT = 0, countT = 0, introT = 0, last = {}
  const set = (node, key, text) => { if (last[key] !== text) { last[key] = text; node.textContent = text } }

  return {
    show(on) { hud.hidden = !on; if (!on) { intro.classList.remove('on'); introT = 0 } },
    teams(a, b, colors) { sideL.firstChild.textContent = a; sideR.lastChild.textContent = b; sideL.style.setProperty('--c', colors[0]); sideR.style.setProperty('--c', colors[1]); last = {} },
    score(s, popped) {
      set(sideL.lastChild, 'a', String(s[0])); set(sideR.firstChild, 'b', String(s[1]))
      if (popped != null) { const n = popped ? sideR : sideL; n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop') }
    },
    clock(sim) {
      set(time, 't', sim.practice ? (sim.tag || 'Free') : (sim.overtime ? '+' : '') + clockText(sim.overtime ? Math.floor(sim.clock) : sim.clock))
      time.classList.toggle('low', !sim.overtime && !sim.practice && sim.clock <= 10)
      set(tag, 'tag', sim.overtime ? 'Next goal wins' : '')
    },
    boost(v, color) {
      const n = Math.round(v)
      if (last.boost === n) return
      last.boost = n
      boostNum.textContent = n
      fg.style.strokeDashoffset = LEN * (1 - v / 100)
      boost.style.setProperty('--c', color)
      boost.classList.toggle('full', n >= 100); boost.classList.toggle('dry', n <= 0)
    },
    pulse() { boost.classList.remove('pulse'); void boost.offsetWidth; boost.classList.add('pulse') },
    speed(v) { const k = kmh(v); set(speed, 'sp', `${k} km/h`); speed.classList.toggle('fast', v > 32) },
    cam(ball) { cam.textContent = ball ? 'CAM: BALL' : 'CAM: CAR' },
    keys(on) { root.classList.toggle('keys', on); cam.hidden = on },
    call(text, sub, color, secs = 2.2) {
      call.replaceChildren(text, sub ? el('small', sub) : '')
      call.style.setProperty('--c', color || '#ffb42e')
      call.classList.remove('on'); void call.offsetWidth; call.classList.add('on'); callT = secs
    },
    count(text) { count.textContent = text; count.classList.remove('on'); void count.offsetWidth; count.classList.add('on'); countT = 0.8 },
    note(text, secs = 1.6) { note.textContent = text; note.classList.add('on'); noteT = secs },
    hint(text, secs = 6) { hint.textContent = text; hint.classList.toggle('on', !!text); hintT = secs },
    /** The badge over a goal shown again; null takes it away. */
    replay(text) { film.hidden = text == null; root.classList.toggle('film', text != null); if (text != null) film.lastChild.textContent = text },
    /** Who is playing whom, shown as the camera sweeps in. */
    intro(a, b, sub, colors, secs = 2.6) {
      const [na, , nb, small] = intro.children
      na.textContent = a; nb.textContent = b; small.textContent = sub
      na.style.setProperty('--c', colors[0]); nb.style.setProperty('--c', colors[1])
      intro.classList.add('on'); introT = secs
    },
    /** x, y in CSS pixels, or null to hide. */
    arrow(x, y, angle) {
      arrow.hidden = x == null
      if (x != null) arrow.style.transform = `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px) rotate(${angle.toFixed(2)}rad)`
    },
    tick(dt) {
      if (callT > 0 && (callT -= dt) <= 0) call.classList.remove('on')
      if (noteT > 0 && (noteT -= dt) <= 0) note.classList.remove('on')
      if (hintT > 0 && (hintT -= dt) <= 0) hint.classList.remove('on')
      if (countT > 0 && (countT -= dt) <= 0) count.classList.remove('on')
      if (introT > 0 && (introT -= dt) <= 0) intro.classList.remove('on')
    },
  }
}
