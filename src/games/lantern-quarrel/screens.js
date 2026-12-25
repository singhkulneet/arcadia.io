import { h } from '../../shell/dom.js'
import { ARENAS, ARCHERS, W, H } from './data.js'
import { STAGES, CHAPTERS, SPEAKERS, unlocked, nextStage } from './story.js'
import { parseArena } from './sim.js'
import { paintBackdrop, paintStone, portrait } from './render.js'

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
  const change = (key, value) => { setup[key] = value; sound(); clamp(); refresh(); if (key === 'mode') onPreview(ARENAS.find(a => a.id === shown())) }
  const stars = records.story
  let pick = nextStage(stars)
  const shown = () => (setup.mode === 'story' ? STAGES[pick].arena : setup.arena)
  const trials = h('div.lq-story')
  const startButton = h('button.primary', { 'data-first': true, onclick: () => { clamp(); onStart(setup.mode === 'story' ? STAGES[pick] : null) } })
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => [a + i, String(a + i)])

  const mode = seg('Game', () => [['story', 'The Long Night'], ['duel', 'Duel'], ['watch', 'Night Watch']], () => setup.mode, v => change('mode', v))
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
    const story = setup.mode === 'story'
    humans.el.hidden = story; arenas.hidden = story; extras.hidden = story; trials.hidden = !story
    cpus.el.hidden = setup.mode !== 'duel'; allies.el.hidden = setup.mode !== 'watch'
    startButton.textContent = story ? `Play: ${STAGES[pick].name}` : 'Light the lanterns'
    trials.replaceChildren(...CHAPTERS.map((name, c) => h('div.lq-chapter', h('span', name), STAGES.slice(c * 3, c * 3 + 3).map((s, j) => {
      const i = c * 3 + j, open = unlocked(stars, i), n = stars[s.id] || 0
      return h('button', { disabled: !open, 'aria-pressed': String(i === pick), onclick() { pick = i; sound(); onPreview(ARENAS.find(a => a.id === s.arena)); refresh() } },
        h('b', open ? s.name : 'Locked'), h('small', n ? '★'.repeat(n) + '☆'.repeat(3 - n) : open ? '☆☆☆' : '•'))
    }))))
    extras.replaceChildren(...(setup.mode === 'duel' ? [goal.el, charms.el, ...(setup.humans + setup.cpus === 4 ? [teams.el] : [])] : [charms.el]))
    note.textContent = story ? STAGES[pick].text : setup.mode === 'duel'
      ? 'One arrow knocks an archer out. Pick arrows back up, stomp heads, dash into a shot to catch it, or crouch under it. Jump out of a dash for a long leap.'
      : 'Stand together against the creatures that put out lanterns. Every arrow counts, and you share the spare lanterns.'
    arenas.replaceChildren(...ARENAS.map((a, i) => h('button', { 'aria-pressed': String(setup.arena === a.id), title: a.note, onclick() { setup.arena = a.id; sound(); onPreview(a); refresh() } },
      thumbs[i], setup.mode === 'watch' && records.waves[a.id] ? `${a.name}: wave ${records.waves[a.id]}` : a.name)))
    if (box && box.isConnected && at >= 0 && box.children[at]) box.children[at].focus()
  }

  const touchTip = device === 'touch' ? 'Two people share the screen, one half each. Connect controllers for three or four.' :
    'Keyboard: one person uses arrows or WASD, Space jump, J shoot, K dash, down to crouch or fall fast. Two people: WASD with F G H, and arrows with , . /'
  const el = h('div.lq-screen', h('div.lq-card', h('div.lq-body',
    h('h2.lq-name', 'Lantern Quarrel'),
    h('div.lq-row', mode.el, humans.el, cpus.el, allies.el),
    h('p', note),
    trials,
    extras,
    arenas,
    touchTip ? h('p.lq-intro', touchTip) : null),
    h('div.lq-actions', h('button', { onclick: onExit }, 'Back to menu'), startButton)))
  refresh()
  return el
}

/** A few lines of talk at the foot of the screen. Next, Enter or a tap moves on; Skip ends it. */
export function sceneBox({ lines, last, sound, onDone }) {
  let i = 0
  const face = document.createElement('canvas'); face.width = face.height = 128
  const name = h('b'), text = h('p'), count = h('small')
  const next = h('button.primary', { 'data-first': true, onclick: () => { i++; if (i >= lines.length) return onDone(); sound(); show() } })
  const talk = h('div.lq-talk', face, h('div', name, text))
  function show() {
    const [who, words] = lines[i], sp = SPEAKERS[who], look = sp.archer != null ? ARCHERS[sp.archer] : null
    portrait(face, who, look)
    name.textContent = sp.name; name.style.color = look ? look.light : sp.color; name.hidden = !sp.name
    text.textContent = words; text.className = who === 'night' ? 'lq-told' : ''
    count.textContent = `${i + 1} of ${lines.length}`
    next.textContent = i === lines.length - 1 ? last : 'Next'
    talk.classList.remove('in'); void talk.offsetWidth; talk.classList.add('in')
  }
  show()
  return h('div.lq-scene', h('div.lq-card', talk, h('div.lq-actions', count, lines.length > 1 ? h('button', { onclick: onDone }, 'Skip') : null, next)))
}

export function stageResult({ title, line, won, stars, stage, falls, time, onNext, onAgain, onSetup, onExit }) {
  const mark = (ok, text) => h('li' + (ok ? '.got' : ''), `${ok ? '★' : '☆'} ${text}`)
  return h('div.lq-screen', h('div.lq-card', h('div.lq-body',
    h('h2', title), h('p', line),
    won ? h('div.lq-stars', '★'.repeat(stars) + '☆'.repeat(3 - stars)) : null,
    won ? h('ul.lq-marks', mark(true, 'Stage cleared'), mark(falls === 0, 'Never knocked out'), mark(time <= stage.par, `Under ${stage.par} seconds (${Math.round(time)})`)) : null),
    h('div.lq-actions', h('button', { onclick: onExit }, 'Back to menu'), h('button', { onclick: onSetup }, 'All stages'),
      onNext ? [h('button', { onclick: onAgain }, 'Replay'), h('button.primary', { 'data-first': true, onclick: onNext }, 'Next stage')]
        : h('button.primary', { 'data-first': true, onclick: onAgain }, won ? 'Replay' : 'Try again'))))
}

export function resultScreen({ title, line, players, mode, onAgain, onSetup, onExit }) {
  return h('div.lq-screen', h('div.lq-card', h('div.lq-body',
    h('h2', title), h('p', line),
    h('table.lq-table', h('tr', h('th', 'Archer'), mode === 'duel' ? h('th', 'Rounds') : null, h('th', mode === 'duel' ? 'Knockouts' : 'Creatures')),
      players.map(p => h('tr', h('td', { style: `color:${ARCHERS[p.archer].light}` }, p.name), mode === 'duel' ? h('td', String(p.rounds)) : null, h('td', String(p.kills)))))),
    h('div.lq-actions', h('button', { onclick: onExit }, 'Back to menu'), h('button', { onclick: onSetup }, 'Change setup'), h('button.primary', { 'data-first': true, onclick: onAgain }, 'Play again'))))
}
