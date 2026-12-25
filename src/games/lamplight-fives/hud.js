// The score bug, shot meter, player tag and the commentary line.
import { el } from './dom.js'

export const clockText = s => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`

export function createHud(root) {
  const box = el('div.lf-hud')
  const side = () => { const name = el('b'), score = el('strong'); return { node: el('div.lf-team', name, score), name, score } }
  const home = side(), away = side()
  const half = el('em'), clock = el('b')
  const bug = el('div.lf-bug', home.node, el('div.lf-clock', half, clock), away.node)
  const tick = el('div.lf-tick'), call = el('div.lf-call'), hint = el('div.lf-hint'), again = el('div.lf-replay', el('b', 'Replay'), el('span', 'Any button skips'))
  again.hidden = true
  const fill = el('i'), meter = el('div.lf-meter', fill)
  const who = el('b'), stamina = el('i'), tag = el('div.lf-tag', who, el('span', stamina))
  box.append(bug, tick, call, hint, tag, meter, again)
  root.append(box)
  let shown = {}, tickT = 0, callT = 0
  const set = (node, key, value) => { if (shown[key] !== value) { shown[key] = value; node.textContent = value } }

  return {
    show(on) { box.hidden = !on },
    replay(on) { again.hidden = !on },
    teams(a, b) {
      shown = {}
      for (const [s, t] of [[home, a], [away, b]]) { s.name.textContent = t.abbr; s.node.style.setProperty('--c', t.main) }
      tick.classList.remove('on'); call.classList.remove('on')
    },
    say(text) { tick.textContent = text; tick.classList.add('on'); tickT = 2.8 },
    big(text, small, color) {
      call.replaceChildren(text, ...(small ? [el('small', small)] : []))
      call.style.setProperty('--c', color || '#ffc94d')
      call.classList.remove('on'); void call.offsetWidth; call.classList.add('on'); callT = 1.7
    },
    update(sim, view, viewport, dt, hintText, replay) {
      set(home.score, 'hs', String(sim.score[0])); set(away.score, 'as', String(sim.score[1]))
      set(half, 'h', sim.sudden ? 'Next goal wins' : sim.half === 1 ? '1st half' : '2nd half')
      set(clock, 'c', sim.sudden ? clockText(sim.suddenT) : clockText(Math.ceil(sim.clock)))
      clock.classList.toggle('low', !sim.sudden && sim.half === 2 && sim.clock < 15)
      tickT -= dt; if (tickT <= 0) tick.classList.remove('on')
      callT -= dt; if (callT <= 0) call.classList.remove('on')
      set(hint, 'hint', hintText)
      const c = sim.ctl
      const live = c && sim.phase !== 'goal' && !replay
      tag.hidden = !live
      if (live) {
        const [x, y] = view.project(c.x, 2.55, c.z, viewport)
        tag.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px) translate(-50%,-100%)`
        set(who, 'who', c.def.last.split('-')[0])
        stamina.style.transform = `scaleX(${c.stamina.toFixed(2)})`; stamina.classList.toggle('low', c.tired)
        const charge = Math.min(1, c.charge)
        meter.hidden = !(charge > 0.02)
        if (charge > 0.02) { meter.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px) translate(-50%,-320%)`; fill.style.transform = `scaleX(${charge.toFixed(2)})` }
      } else meter.hidden = true
    },
  }
}
