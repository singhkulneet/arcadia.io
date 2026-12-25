// The score bug, shot meter, player tag and announcer line.
import { el } from './dom.js'

export const quarterName = q => q > 4 ? (q === 5 ? 'OT' : `${q - 4}OT`) : ['1st', '2nd', '3rd', '4th'][q - 1]
export const clockText = s => s >= 60 ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : s >= 10 ? `0:${Math.floor(s)}` : s.toFixed(1)

export function createHud(root) {
  const box = el('div.hn-hud')
  const side = () => { const name = el('b'), score = el('strong'), fouls = el('small'); return { node: el('div.hn-team', name, score, fouls), name, score, fouls } }
  const home = side(), away = side()
  const q = el('em'), clock = el('b'), shot = el('i')
  const bug = el('div.hn-bug', home.node, el('div.hn-clock', q, clock, shot), away.node)
  const tick = el('div.hn-tick'), call = el('div.hn-call'), hint = el('div.hn-hint')
  const fill = el('i'), zone = el('u'), meter = el('div.hn-meter', zone, fill), verdict = el('div.hn-verdict')
  const who = el('b'), stamina = el('i'), hot = el('em', 'HOT'), tag = el('div.hn-tag', who, hot, el('span', stamina))
  box.append(bug, tick, call, hint, tag, meter, verdict)
  root.append(box)
  let shown = {}, tickT = 0, callT = 0
  const set = (node, key, value) => { if (shown[key] !== value) { shown[key] = value; node.textContent = value } }

  return {
    show(on) { box.hidden = !on },
    teams(a, b) {
      shown = {}
      for (const [s, t] of [[home, a], [away, b]]) { s.name.textContent = t.abbr; s.node.style.setProperty('--c', t.main) }
      tick.classList.remove('on'); call.classList.remove('on')
    },
    say(text) { tick.textContent = text; tick.classList.add('on'); tickT = 2.6 },
    big(text, small, color) {
      call.replaceChildren(text, ...(small ? [el('small', small)] : []))
      call.style.setProperty('--c', color || '#ffd23f')
      call.classList.remove('on'); void call.offsetWidth; call.classList.add('on'); callT = 1.5
    },
    update(sim, view, viewport, dt, hints) {
      set(home.score, 'hs', String(sim.score[0])); set(away.score, 'as', String(sim.score[1]))
      set(home.fouls, 'hf', sim.teamFouls[0] > 4 ? 'BONUS' : `fouls ${sim.teamFouls[0]}`); set(away.fouls, 'af', sim.teamFouls[1] > 4 ? 'BONUS' : `fouls ${sim.teamFouls[1]}`)
      set(q, 'q', quarterName(sim.quarter)); set(clock, 'c', clockText(sim.clock))
      set(shot, 's', String(Math.ceil(Math.max(0, Math.min(sim.shotClock, sim.clock)))))
      shot.classList.toggle('low', sim.shotClock < 5)
      tickT -= dt; if (tickT <= 0) tick.classList.remove('on')
      callT -= dt; if (callT <= 0) call.classList.remove('on')
      const p = sim.controlled, playing = sim.phase === 'live' || sim.phase === 'ft'
      set(hint, 'hint', hints(sim))
      tag.hidden = !p || !playing
      if (p && playing) {
        set(who, 'who', `${p.def.num} ${p.def.last}`)
        hot.hidden = !(p.streak >= 3)
        const at = view.project(p.x, p.def.height + p.y + 0.95, p.z, viewport)
        tag.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, -100%)`
        stamina.style.transform = `scaleX(${p.stamina})`
        stamina.classList.toggle('low', p.stamina < 0.35)
      }
      const m = sim.meter
      meter.hidden = verdict.hidden = !m || !p
      if (m && p) {
        const at = view.project(p.x, p.def.height * 0.75 + p.y, p.z, viewport)
        meter.style.transform = `translate(${at.x + 34}px, ${at.y}px) translate(0, -50%)`
        fill.style.transform = `scaleY(${m.v})`
        zone.style.bottom = `${(m.at - m.green) * 100}%`; zone.style.height = `${m.green * 200}%`
        fill.className = m.result === 'green' ? 'green' : ''
        // How the release was, and how well it was guarded.
        set(verdict, 'v', m.result ? `${m.word || ''}${m.cover ? '\n' + m.cover : ''}` : '')
        verdict.style.transform = `translate(${at.x + 40}px, ${at.y - 78}px)`
        verdict.className = 'hn-verdict ' + (m.result || '')
      }
    },
  }
}
