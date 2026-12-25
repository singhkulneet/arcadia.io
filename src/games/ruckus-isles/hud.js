// Damage panels, name tags, off-screen arrows and the big announcements.
import { TEAM_COLORS } from './view.js'

export const el = (tag, cls, ...kids) => {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  for (const k of kids) if (k != null && k !== false) e.append(k)
  return e
}
const heat = d => d < 30 ? '#ffffff' : d < 60 ? '#ffe27a' : d < 90 ? '#ffb040' : d < 130 ? '#ff6a3d' : '#ff3d5e'

export function createHud(root, portraits) {
  const layer = el('div')
  root.append(layer)
  let cards = [], tags = [], offs = [], panel = null, say = null, sayT = 0, help = null, helpT = 0
  const announce = (text, sub, secs = 1, cls = '') => {
    if (say) say.remove()
    say = el('div', 'ri-say ' + cls, text, sub ? el('small', '', sub) : null)
    root.append(say); sayT = secs
  }
  let chain = null, chainT = 0, count = null
  return {
    announce,
    /** A running count of hits landed one after another. */
    combo(n, x, y) {
      if (!chain) { chain = el('div', 'ri-combo'); layer.append(chain) }
      chain.textContent = `${n} hits`; chain.style.translate = `${x}px ${y}px`; chainT = 1
      chain.classList.remove('pop'); void chain.offsetWidth; chain.classList.add('pop')
    },
    /** A line under the damage panels: chimes left and the clock, or echoes scattered. */
    counter(text) {
      if (!count) { count = el('div', 'ri-count'); layer.append(count) }
      if (count.textContent !== text) count.textContent = text
    },
    show(match, names, touch) {
      layer.replaceChildren(); chain = null; count = null
      panel = el('div', 'ri-hud' + (touch ? ' top' : ''))
      layer.append(panel)
      cards = match.fighters.map((f, i) => {
        // A horde has no end of lives, so its echoes get no panel.
        if (match.horde && !f.human) return null
        const img = el('img'); img.src = portraits[f.def.id + f.palette]; img.alt = ''
        const pct = el('div', 'pct'), pips = el('div', 'pips'), card = el('div', 'ri-card', img, el('div', '', el('small', '', names[i]), pct, pips))
        card.style.setProperty('--c', TEAM_COLORS[f.team % 4])
        panel.append(card)
        return { card, pct, pips, damage: -1, stocks: -1 }
      })
      tags = match.fighters.map((f, i) => {
        const mate = !f.human && match.fighters.some(o => o.human && o.team === f.team)
        const t = el('div', 'ri-tag', f.human ? (match.fighters.filter(o => o.human).length > 1 ? names[i] : 'You') : mate ? 'Ally' : f.shade ? 'Echo' : 'CPU'); t.style.setProperty('--c', TEAM_COLORS[f.team % 4]); layer.append(t); return t })
      offs = match.fighters.map(f => { const o = el('div', 'ri-off'); o.style.setProperty('--c', TEAM_COLORS[f.team % 4]); o.style.backgroundImage = `url(${portraits[f.def.id + f.palette]})`; o.hidden = true; layer.append(o); return o })
    },
    hide() { layer.replaceChildren(); chain = null; count = null; cards = []; if (say) say.remove(); if (help) help.remove(); say = help = null },
    help(text) { if (help) help.remove(); help = el('div', 'ri-help', text); root.append(help); helpT = 9 },
    update(match, view, ctx, dt) {
      if (say && (sayT -= dt) <= 0) { say.remove(); say = null }
      if (help && (helpT -= dt) <= 0) { help.remove(); help = null }
      if (chain && (chainT -= dt) <= 0) { chain.remove(); chain = null }
      if (!cards.length) return
      match.fighters.forEach((f, i) => {
        const c = cards[i], d = Math.round(f.damage)
        if (c && d !== c.damage) {
          if (d > c.damage && c.damage >= 0) { c.card.classList.remove('bump'); void c.card.offsetWidth; c.card.classList.add('bump') }
          c.damage = d; c.pct.innerHTML = `${d}<i>%</i>`; c.card.style.setProperty('--h', heat(d))
        }
        if (c) c.card.classList.toggle('cool', f.cool > 0)
        if (c && f.stocks !== c.stocks) { c.stocks = f.stocks; c.pips.replaceChildren(...Array.from({ length: match.endless ? 0 : Math.max(0, f.stocks) }, () => el('u'))); c.card.classList.toggle('out', f.out) }
        const dead = f.out || f.state === 'dead'
        const p = view.project(f.x, f.y + 2.35 * f.size)
        const { w, h } = ctx.view
        const out = !dead && (p.x < 0 || p.x > w || p.y > h || p.y < -20)
        tags[i].hidden = dead || out
        if (!tags[i].hidden) tags[i].style.transform = `translate(${p.x}px, ${Math.max(20, p.y)}px)`
        offs[i].hidden = !out
        if (out) offs[i].style.transform = `translate(${Math.max(34, Math.min(w - 34, p.x))}px, ${Math.max(34, Math.min(h - 34, p.y + 30))}px)`
      })
    },
  }
}
