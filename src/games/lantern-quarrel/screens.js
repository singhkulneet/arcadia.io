import { h } from '../../shell/dom.js'
import { ARENAS, ARCHERS, W, H } from './data.js'
import { parseArena } from './sim.js'
import { paintBackdrop, paintStone } from './render.js'

export function thumbnail(arena) {
  const c = document.createElement('canvas'); c.width = 240; c.height = 135
  const g = c.getContext('2d'); g.scale(240 / W, 135 / H); g.lineCap = 'round'
  paintBackdrop(g, arena); paintStone(g, arena, parseArena(arena).solid)
  return c
}

function seg(label, options, get, set) {
  const box = h('div.seg', { role: 'group', 'aria-label': label })
  const draw = () => box.replaceChildren(...options().map(([value, text]) => h('button', { 'aria-pressed': String(get() === value), onclick() { set(value) } }, text)))
  draw()
  return { el: h('div.lq-field', h('span', label), box), draw }
}

/** The screen before a match. `setup` is edited in place; onStart runs when it's ready. */
export function setupScreen({ setup, records, device, pads, sound, onStart, onExit, onPreview }) {
  const thumbs = ARENAS.map(thumbnail)
  const maxPeople = () => Math.max(2, Math.min(4, pads)) // two can share a screen or keyboard
  const clamp = () => {
    setup.humans = Math.max(1, Math.min(setup.humans, maxPeople()))
    setup.cpus = Math.max(setup.humans === 1 ? 1 : 0, Math.min(setup.cpus, 4 - setup.humans))
    setup.allies = Math.max(0, Math.min(setup.allies, 4 - setup.humans))
    if (setup.humans + setup.cpus !== 4) setup.teams = false
  }
  clamp()
  const fields = []
  const note = h('p')
  const arenas = h('div.lq-arenas')
  const extras = h('div.lq-row')
  const change = (key, value) => { setup[key] = value; sound(); clamp(); refresh() }
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => [a + i, String(a + i)])

  const mode = seg('Game', () => [['duel', 'Duel'], ['watch', 'Night Watch']], () => setup.mode, v => change('mode', v))
  const humans = seg('People', () => range(1, maxPeople()), () => setup.humans, v => change('humans', v))
  const cpus = seg('Computer archers', () => range(setup.humans === 1 ? 1 : 0, 4 - setup.humans), () => setup.cpus, v => change('cpus', v))
  const allies = seg('Computer helpers', () => range(0, 4 - setup.humans), () => setup.allies, v => change('allies', v))
  const goal = seg('Rounds to win', () => [[3, '3'], [5, '5'], [7, '7']], () => setup.goal, v => change('goal', v))
  const charms = seg('Charm chests', () => [[true, 'On'], [false, 'Off']], () => setup.charms, v => change('charms', v))
  const teams = seg('Sides', () => [[false, 'Free for all'], [true, 'Teams of two']], () => setup.teams, v => change('teams', v))
  fields.push(mode, humans, cpus, allies, goal, charms, teams)

  function refresh() {
    const focused = document.activeElement, box = focused && focused.parentElement, at = box ? [...box.children].indexOf(focused) : -1
    for (const f of fields) f.draw()
    cpus.el.hidden = setup.mode !== 'duel'; allies.el.hidden = setup.mode === 'duel'
    extras.replaceChildren(...(setup.mode === 'duel' ? [goal.el, charms.el, ...(setup.humans + setup.cpus === 4 ? [teams.el] : [])] : [charms.el]))
    note.textContent = setup.mode === 'duel'
      ? 'One arrow knocks an archer out. Pick arrows back up, stomp heads, and dash into a shot to catch it.'
      : 'Stand together against the creatures that put out lanterns. Every arrow counts, and you share the spare lanterns.'
    arenas.replaceChildren(...ARENAS.map((a, i) => h('button', { 'aria-pressed': String(setup.arena === a.id), title: a.note, onclick() { setup.arena = a.id; sound(); onPreview(a); refresh() } },
      thumbs[i], setup.mode === 'watch' && records.waves[a.id] ? `${a.name}: wave ${records.waves[a.id]}` : a.name)))
    if (box && box.isConnected && at >= 0 && box.children[at]) box.children[at].focus()
  }

  const touchTip = device === 'touch' ? 'Two people share the screen, one half each. Connect controllers for three or four.' :
    'Keyboard: one person uses arrows or WASD, Space jump, J shoot, K dash. Two people: WASD with F G H, and arrows with , . /'
  const el = h('div.lq-screen', h('div.lq-card', h('div.lq-body',
    h('h2', 'Lantern Quarrel'),
    h('p.lq-intro', note),
    h('div.lq-row', mode.el, humans.el, cpus.el, allies.el),
    extras,
    arenas,
    touchTip ? h('p.lq-intro', touchTip) : null),
    h('div.lq-actions', h('button', { onclick: onExit }, 'Back to menu'), h('button.primary', { 'data-first': true, onclick: () => { clamp(); onStart() } }, 'Light the lanterns'))))
  refresh()
  return el
}

export function resultScreen({ title, line, players, mode, onAgain, onSetup, onExit }) {
  return h('div.lq-screen', h('div.lq-card', h('div.lq-body',
    h('h2', title), h('p', line),
    h('table.lq-table', h('tr', h('th', 'Archer'), mode === 'duel' ? h('th', 'Rounds') : null, h('th', mode === 'duel' ? 'Knockouts' : 'Creatures')),
      players.map(p => h('tr', h('td', { style: `color:${ARCHERS[p.archer].light}` }, p.name), mode === 'duel' ? h('td', String(p.rounds)) : null, h('td', String(p.kills)))))),
    h('div.lq-actions', h('button', { onclick: onExit }, 'Back to menu'), h('button', { onclick: onSetup }, 'Change setup'), h('button.primary', { 'data-first': true, onclick: onAgain }, 'Play again'))))
}
