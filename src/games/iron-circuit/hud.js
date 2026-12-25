// Health, meter, rounds, the clock, combo counts and the big calls.
import { METER_MAX, DAZE_MAX } from './combat.js'

const el = (tag, cls, parent, text) => {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text != null) e.textContent = text
  if (parent) parent.append(e)
  return e
}

export function createHud(root) {
  const box = el('div', 'ic-hud', root)
  const top = el('div', 'ic-top', box)
  const side = r => {
    const s = el('div', 'ic-side' + (r ? ' r' : ''))
    const hp = el('div', 'ic-hp', s), ghost = el('b', '', hp), bar = el('i', '', hp)
    const line = el('div', 'ic-name', s), name = el('span', '', line), pips = el('span', 'ic-pips', line)
    const meter = el('div', 'ic-meter', s), fill = el('i', '', meter)
    el('u', '', meter) // half a bar buys a powered-up special
    const guard = el('div', 'ic-guard', s), gfill = el('i', '', guard)
    const daze = el('div', 'ic-daze', s), dfill = el('i', '', daze)
    return { s, hp, ghost, bar, name, pips, meter, fill, guard, gfill, daze, dfill, last: {} }
  }
  const sides = [side(false), side(true)]
  const time = el('div', 'ic-time')
  top.append(sides[0].s, time, sides[1].s)
  const combos = [el('div', 'ic-combo', box), el('div', 'ic-combo r', box)]
  const notes = [el('div', 'ic-note', box), el('div', 'ic-note r', box)]
  const noteT = [0, 0]
  const score = el('div', 'ic-score', box)
  const call = el('div', 'ic-call', box)
  const hint = el('div', 'ic-hint', box)
  let callT = 0, superBox = null, superT = 0, lastTime = ''
  const comboT = [0, 0]

  return {
    show(on) { box.hidden = !on },
    setup(names, need) {
      sides.forEach((s, i) => {
        s.name.textContent = names[i]
        s.pips.replaceChildren(...Array.from({ length: need }, () => el('u')))
        s.last = {}
      })
      call.replaceChildren(); hint.textContent = ''; score.textContent = ''
      for (const c of combos) c.classList.remove('on')
      for (const n of notes) n.classList.remove('on')
    },
    hint(text) { if (hint.textContent !== text) hint.textContent = text },
    call(text, sub = '', frames = 60) {
      call.textContent = text
      if (sub) el('small', '', call, sub)
      call.classList.remove('go'); void call.offsetWidth; call.classList.add('go')
      callT = frames
    },
    combo(attacker, n, damage) {
      if (n < 2) return
      const c = combos[attacker]
      c.textContent = `${n} HITS`
      el('small', '', c, `${damage} damage`)
      c.classList.add('on'); comboT[attacker] = 70
    },
    /** A short word beside one fighter: Counter, Clean, First hit. */
    note(i, text) {
      const n = notes[i]
      n.textContent = text
      n.classList.remove('on'); void n.offsetWidth; n.classList.add('on'); noteT[i] = 55
    },
    score(n) { const t = n == null ? '' : String(n).padStart(6, '0'); if (score.textContent !== t) score.textContent = t },
    superCall(i, name, colour) {
      if (superBox) superBox.remove()
      superBox = el('div', 'ic-super' + (i ? ' r' : ''), box, name)
      superBox.style.setProperty('--c', colour)
      superT = 50
    },
    update(sim) {
      sim.f.forEach((f, i) => {
        const s = sides[i], hp = f.hp / f.maxHp
        if (s.last.hp !== hp) { s.bar.style.transform = s.ghost.style.transform = `scaleX(${hp})`; s.hp.classList.toggle('low', hp < 0.25); s.last.hp = hp }
        const m = Math.round(f.meter)
        if (s.last.m !== m) { s.fill.style.transform = `scaleX(${m / METER_MAX})`; s.meter.classList.toggle('full', m >= METER_MAX); s.last.m = m }
        s.meter.classList.toggle('half', m >= 50 && m < METER_MAX)
        const g = Math.round(f.guard)
        if (s.last.g !== g) { s.gfill.style.transform = `scaleX(${g / 100})`; s.guard.classList.toggle('on', g < 99); s.guard.classList.toggle('low', g < 35); s.last.g = g }
        const z = f.state === 'dizzy' ? DAZE_MAX : Math.round(f.daze)
        if (s.last.z !== z) { s.dfill.style.transform = `scaleX(${z / DAZE_MAX})`; s.daze.classList.toggle('on', z > 8); s.daze.classList.toggle('full', z >= 70); s.last.z = z }
        if (noteT[i] > 0 && --noteT[i] === 0) notes[i].classList.remove('on')
        if (s.last.w !== f.wins) { [...s.pips.children].forEach((p, j) => p.classList.toggle('on', j < f.wins)); s.last.w = f.wins }
        if (comboT[i] > 0 && --comboT[i] === 0) combos[i].classList.remove('on')
      })
      const t = sim.training ? '∞' : String(Math.max(0, Math.ceil(sim.clock / 60)))
      if (t !== lastTime) time.textContent = lastTime = t
      if (callT > 0 && --callT === 0) call.replaceChildren()
      if (superT > 0 && --superT === 0 && superBox) { superBox.remove(); superBox = null }
    },
  }
}
