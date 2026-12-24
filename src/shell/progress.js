import { h } from './dom.js'
import { panel } from './panels.js'
import { openLayer } from './dom.js'
import { catalog } from './catalog.js'
import { profile, today, streak, challengesDone, bestOf, hasGoal, secondsIn } from '../core/profile.js'

const played = catalog.filter(g => g.ready && g.progress)
const count = (n, one, many = one + 's') => `${n.toLocaleString('en')} ${n === 1 ? one : many}`
const time = s => s < 60 ? 'none yet' : s < 3600 ? `${Math.round(s / 60)} min` : `${Math.floor(s / 3600)} h ${Math.round(s % 3600 / 60)} min`
const goals = g => g.progress.goals || []
export const starsOf = g => g.progress && g.progress.stars ? [bestOf(g, 'stars'), g.progress.stars.max] : null
export const goalsOf = g => g.progress ? [goals(g).filter(a => hasGoal(g, a.id)).length, goals(g).length] : [0, 0]
/** "★ 4 of 45 · 2 of 7 achievements" */
export function progressLine(g) {
  const s = starsOf(g), [got, all] = goalsOf(g)
  return [s && `★ ${s[0]} of ${s[1]}`, all && `${got} of ${all} achievements`].filter(Boolean).join(' · ')
}
const bar = (have, goal) => h('span.bar', { role: 'img', 'aria-label': `${have.toLocaleString('en')} of ${goal.toLocaleString('en')}` }, h('i', { style: `width:${Math.min(100, have / goal * 100)}%` }))

/** Today's three challenges. play(game) adds a button to each. */
export function challengeList(play, only) {
  const list = today(catalog).filter(c => !only || c.game.id === only)
  return list.length ? h('ul.goals', list.map(c => h('li' + (c.done ? '.got' : ''),
    h('span.mark', { 'aria-hidden': 'true' }, c.done ? '✓' : ''),
    h('div', h('b', c.text), only ? null : h('span.dimtext', c.game.title), c.done ? null : bar(c.have, c.goal)),
    c.done ? h('span.dimtext', 'Done') : play ? h('button', { 'aria-label': `Play ${c.game.title}`, onclick: () => play(c.game) }, 'Play') : null))) : null
}

function gameSection(g, open) {
  const p = g.progress, figures = [...(p.scores || []), ...(p.stats || [])].map(s => [s.label, (s.money ? '$' : '') + bestOf(g, s.id).toLocaleString('en')])
  return h('details.gamebox', { open, 'data-id': g.id },
    h('summary', h('b', g.title), h('span.dimtext', progressLine(g))),
    p.stars && p.stars.text ? h('p.dimtext', `Stars: ${p.stars.text}`) : null,
    h('ul.goals', goals(g).map(a => {
      const got = hasGoal(g, a.id)
      return h('li' + (got ? '.got' : ''), h('span.mark', { 'aria-hidden': 'true' }, got ? '✓' : ''),
        h('div', h('b', a.title), h('span.dimtext', a.text), got || a.goal < 2 ? null : bar(bestOf(g, 'goal.' + a.id), a.goal)), got ? h('span.dimtext', 'Earned') : null)
    })),
    h('table', h('tbody', [...figures, ['Time played', time(secondsIn(g.id))]].map(([a, b]) => h('tr', h('td', a), h('td.num', b))))))
}

/** Challenges, achievements, stars, scores and stats. With a game's id, opens at that game. */
export function openProgress(play, id) {
  const layer = openLayer(close => {
    const go = g => { close(); play(g) }
    const stars = played.map(starsOf).filter(Boolean), days = streak()
    const total = [[Object.keys(profile.ach).length, 'achievements'], [stars.reduce((n, s) => n + s[0], 0), 'stars'], [challengesDone(), 'challenges done']]
    // Games you have played come first, in menu order.
    const order = [...played].sort((a, b) => !!secondsIn(b.id) - !!secondsIn(a.id))
    return panel('Progress', close,
      h('div.totals', total.map(([n, label]) => h('div', h('b', n.toLocaleString('en')), h('span.dimtext', label))),
        h('div', h('b', time(played.reduce((n, g) => n + secondsIn(g.id), 0))), h('span.dimtext', 'played'))),
      h('section', h('h3', 'Today’s challenges'), h('p.dimtext', days ? `${count(days, 'day')} in a row. Finish one a day to keep it going.` : 'Three new ones every day. They work offline too.'), challengeList(go)),
      h('section', h('h3', 'Games'), order.map(g => gameSection(g, g.id === id))))
  }, { className: 'dim' })
  const at = id && layer.el.querySelector(`[data-id="${id}"]`)
  if (at) at.scrollIntoView({ block: 'start' })
}
