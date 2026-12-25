// Menus, the playbook and the scorebug. DOM only, built with text nodes.
import { h } from '../../shell/dom.js'
import { TEAMS, teamOf, PLAYS, DEFENSES, GROUPS, DEF_GROUPS, QUARTERS, OFFENSE } from './data.js'
import { standings, myGame, downName, fgDistance, yardName } from './rules.js'
import { CAST, ROLES, PLANS, UPGRADES, trustName } from './story.js'

const SVG = 'http://www.w3.org/2000/svg'
const s = (tag, attrs, ...kids) => {
  const el = document.createElementNS(SVG, tag)
  for (const k in attrs) el.setAttribute(k, attrs[k])
  el.append(...kids)
  return el
}

/** A chalkboard drawing of an offensive or defensive call. */
function diagram(play, flip, defense) {
  const W = 120, H = 70, X = x => W / 2 + x * 2.6, Y = y => 48 - y * 1.7
  const out = s('svg', { viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' }, s('line', { x1: 0, x2: W, y1: Y(0), y2: Y(0), stroke: '#ffffff30' }))
  const path = (pts, color) => {
    out.append(s('polyline', { points: pts.map(p => p.join(',')).join(' '), fill: 'none', stroke: color, 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }))
    const [ex, ey] = pts[pts.length - 1]
    out.append(s('circle', { cx: ex, cy: ey, r: 2.2, fill: color }))
  }
  if (defense) {
    const front = play.box ? [[-13, 1], [-5, 1], [-1.6, 1], [1.6, 1], [5, 1], [13, 1], [0, 3.4]] : [[-4.4, 1], [-1.4, 1], [1.4, 1], [4.4, 1], [-6, 5], [0, 5.4], [6, 5]]
    const backs = play.short ? [[-17, 3], [17, 3], [-9, 14], [9, 14]] : play.press ? [[-19, 1], [19, 1], [-7, 8], [0, 17]] : play.deep === 3 ? [[-19, 8], [19, 8], [-8, 18], [8, 18]] : play.man ? [[-19, 2], [19, 2], [-7, 8], [0, 17]] : [[-19, 5], [19, 5], [-9, 14], [9, 14]]
    front.concat(backs).forEach(([x, y], i) => {
      const rushes = i < 4 || (play.send || []).includes(i)
      if (rushes) path([[X(x), Y(y)], [X(x * 0.6), Y(-3)]], '#ff7a66')
      else if (play.man && i > 3) path([[X(x), Y(y)], [X(x * 0.9), Y(y - 2.6)]], '#8fd0ff')
      else if (!play.man && i > 3) out.append(s('ellipse', { cx: X(x), cy: Y(y), rx: 9, ry: 5.5, fill: '#8fd0ff22', stroke: '#8fd0ff66' }))
      out.append(s('text', { x: X(x), y: Y(y) + 3, fill: '#fff', 'font-size': 9, 'text-anchor': 'middle' }, '✕'))
    })
    return out
  }
  const f = flip ? -1 : 1
  OFFENSE.forEach(([role, x, y], i) => {
    const px = X(x * f), py = Y(y)
    const route = play.routes[i]
    if (route) path([[px, py], ...route.map(([rx, ry]) => [Math.max(3, Math.min(117, X((x + rx) * f))), Math.max(3, Y(y + ry))])], i === 7 ? '#ffd45c' : '#9fe6a0')
    out.append(s('circle', { cx: px, cy: py, r: 2.6, fill: role === 'QB' ? '#fff' : '#c9d4e4' }))
  })
  if (play.type === 'run') {
    const hole = play.hole * f, from = play.keeper ? [0, -4.5] : [1.6 * f, -5.6]
    const step = play.feint ? [[X(play.feint * f), Y(-4.5)]] : play.wait ? [[X(0), Y(-7)]] : []
    path([[X(from[0]), Y(from[1])], ...step, [X(hole * 0.7), Y(-2.5)], [X(hole), Y(2)], [X(hole), Y(9)]], '#ffd45c')
  }
  return out
}

const badge = t => h('i.cy-dot', { style: `background:${t.color};border-color:${t.trim}` })
const screen = (...kids) => h('div.cy-screen', h('div.cy-card', ...kids))

export function titleScreen({ save, trust, onQuick, onSeason, onExit }) {
  const d = save, season = d.season
  return screen(
    h('h2', 'Crown Yards'),
    h('p', 'The Northstar Gridiron League. Call the play, then run it yourself on both sides of the ball.'),
    h('div.cy-big',
      d.match ? h('button.primary', { 'data-first': true, onclick: () => onQuick(true) }, h('b', 'Back to the game'), h('small', `${teamOf(d.match.teams[0]).name} ${d.match.score[0]}, ${teamOf(d.match.teams[1]).name} ${d.match.score[1]}, Q${Math.min(5, d.match.q)}`)) : null,
      h(d.match ? 'button' : 'button.primary', { 'data-first': !d.match, onclick: () => onQuick(false) }, h('b', 'Quick game'), h('small', 'Pick two clubs and play')),
      h('button', { onclick: onSeason }, h('b', season ? 'Continue career' : 'Coach career'), h('small', season ? `Year ${season.year || 1} with the ${teamOf(season.team).name}${season.done ? ', offseason' : `, ${weekName(season)}`}${trust ? `. ${trust}` : ''}` : 'Take a club to the Crown Game, year after year'))),
    h('p.cy-dim', `Career: ${d.stats.wins} won, ${d.stats.games - d.stats.wins} other. Titles: ${d.stats.titles}.`),
    h('div.cy-actions', h('button', { onclick: onExit }, 'Back to menu')))
}

export const weekName = s => s.week < 7 ? `week ${s.week + 1} of 7` : s.week === 7 ? 'semifinal' : 'the Crown Game'

export function setupScreen({ prefs, season, sound, onStart, onBack }) {
  const box = screen()
  const card = box.firstChild
  const step = (key, d) => {
    const i = TEAMS.findIndex(t => t.id === prefs[key])
    prefs[key] = TEAMS[(i + d + TEAMS.length) % TEAMS.length].id
    if (prefs.team === prefs.rival) prefs[key === 'team' ? 'rival' : 'team'] = TEAMS[(i + d * 2 + TEAMS.length * 2) % TEAMS.length].id
    sound(); draw(`${key}${d}`)
  }
  const picker = (key, label) => {
    const t = teamOf(prefs[key])
    return h('div.cy-team', h('small', label),
      h('div.cy-pick', h('button', { 'aria-label': `Previous club, ${label}`, 'data-k': `${key}-1`, onclick: () => step(key, -1) }, '‹'),
        h('div.cy-club', { style: `border-color:${t.color}` }, badge(t), h('b', t.name), h('small', t.city)),
        h('button', { 'aria-label': `Next club, ${label}`, 'data-k': `${key}1`, onclick: () => step(key, 1) }, '›')),
      h('div.cy-bars', ['run', 'pass', 'def'].map(k => h('span', { run: 'Run', pass: 'Pass', def: 'Defense' }[k], h('i', { style: `--v:${t[k] / 5}` })))))
  }
  function draw(focus) {
    card.replaceChildren(
      h('h2', season ? 'New career: pick your club' : 'Quick game'),
      h('div.cy-teams', picker('team', 'Your club'), season ? null : picker('rival', 'Opponent')),
      h('div.cy-field', h('small', 'Quarter length'), h('div.seg', { role: 'group' }, QUARTERS.map(q => h('button', { 'aria-pressed': String(prefs.len === q), 'data-k': `len${q}`, onclick() { prefs.len = q; sound(); draw(`len${q}`) } }, `${q / 60} min`)))),
      h('div.cy-actions', h('button', { onclick: onBack }, 'Back'), h('button.primary', { 'data-first': true, 'data-k': 'go', onclick: onStart }, season ? 'Start the season' : 'Kick off')))
    const el = focus && card.querySelector(`[data-k="${focus}"]`)
    if (el) el.focus()
  }
  draw()
  return box
}

const meter = v => h('span.cy-trust', h('i', { style: `--v:${v / 100}` }))

export function seasonScreen({ season, career, onPlay, onNew, onNext, onBack }) {
  const table = standings(season)
  const game = myGame(season)
  const rival = game && teamOf(game.a === season.team ? game.b : game.a)
  const mine = teamOf(season.team), sum = season.summary, log = (season.log || []).slice(-2).reverse()
  return screen(
    h('h2', season.done ? (season.champion === season.team ? `The ${mine.name} are champions!` : `The ${teamOf(season.champion).name} take the Crown`) : `${mine.city} ${mine.name}: ${weekName(season)}`),
    h('p.cy-dim', `Year ${season.year || 1}. Owner's trust: ${trustName(career.trust)} `, meter(career.trust), season.rival ? ` Rivals: ${teamOf(season.rival).name}.` : ''),
    sum ? h('p.cy-star', `Finished ${sum.record}. ${sum.word}`) : null,
    sum ? h('ul.cy-lines', sum.awards.map(t => h('li', t))) : null,
    !sum && log.length ? h('ul.cy-lines.cy-news', log.map(l => h('li', l.text))) : null,
    h('table.cy-table', h('tr', h('th', 'Club'), h('th', 'W'), h('th', 'L'), h('th', 'T'), h('th', 'Points'), h('th', 'Against')),
      table.map((r, i) => h('tr' + (r.id === season.team ? '.me' : ''), h('td', badge(teamOf(r.id)), ` ${i + 1}. ${teamOf(r.id).name}`), h('td', String(r.w)), h('td', String(r.l)), h('td', String(r.t)), h('td', String(r.pf)), h('td', String(r.pa))))),
    h('div.cy-actions', h('button', { onclick: onBack }, 'Back'), h('button', { onclick: onNew }, 'New career'),
      game ? h('button.primary', { 'data-first': true, onclick: onPlay }, `Play the ${rival.name}`) : season.done ? h('button.primary', { 'data-first': true, onclick: onNext }, 'Offseason') : null))
}

/** The week's story, the owner's ask and the game plan, before a career game. */
export function briefScreen({ brief, season, career, onPlan, onPlay, onBack }) {
  return screen(
    h('small.cy-tagline', brief.tag),
    h('h2.cy-head', brief.headline),
    h('div.cy-talk', brief.lines.map(l => h('p', h('b', CAST[l.who]), h('small', ` ${ROLES[l.who]}`), h('span', l.text)))),
    h('p', h('b', 'Scouting: '), brief.scout),
    h('p', h('b', 'The owner\'s ask: '), `${brief.goal.text}. `, h('small.cy-dim', `Trust: ${trustName(career.trust)}`)),
    h('p.cy-dim', `Game plan: ${PLANS[season.plan].note.toLowerCase()}. "${PLANS[season.plan].line}"`),
    h('div.cy-actions', h('div.seg.cy-plan', { role: 'group', 'aria-label': 'Game plan' }, Object.entries(PLANS).map(([k, p]) =>
      h('button', { 'aria-pressed': String(season.plan === k), 'data-k': k, onclick: () => onPlan(k) }, p.name))),
    h('button', { onclick: onBack }, 'Back'), h('button.primary', { 'data-first': true, onclick: onPlay }, 'Kick off')))
}

export function offseasonScreen({ career, team, summary, onPick, onGo, onBack }) {
  const bar = k => h('span', { run: 'Run', pass: 'Pass', def: 'Defense' }[k], h('i', { style: `--v:${team[k] / 6}` }))
  return screen(
    h('h2', `Offseason, year ${career.year}`),
    h('p', summary ? summary.word : 'A new year.', ` You have ${career.points} ${career.points === 1 ? 'move' : 'moves'} to make. A good year, the owner's trust and a title each earn one.`),
    h('div.cy-bars', ['run', 'pass', 'def'].map(bar)),
    h('div.cy-big', Object.entries(UPGRADES).map(([k, u]) => h('button', { disabled: career.points <= 0 || team[k] >= 6, onclick: () => onPick(k) }, h('b', u.name), h('small', team[k] >= 6 ? 'As good as it gets' : u.note)))),
    h('div.cy-actions', h('button', { onclick: onBack }, 'Back'), h('button.primary', { 'data-first': true, onclick: onGo }, `Start year ${career.year + 1}`)))
}

export function finalScreen({ match, title, note, lines = [], star, onNext, nextLabel, onExit }) {
  const line = i => { const t = teamOf(match.teams[i]), st = match.stats[i]; return h('tr' + (i ? '' : '.me'), h('td', badge(t), ` ${t.city} ${t.name}`), h('td', h('b', String(match.score[i]))), h('td', String(st.pass)), h('td', String(st.rush)), h('td', String(st.to))) }
  return screen(h('h2', title), h('p', note),
    h('table.cy-table', h('tr', h('th', 'Club'), h('th', 'Score'), h('th', 'Pass yds'), h('th', 'Run yds'), h('th', 'Lost ball')), line(0), line(1)),
    star ? h('p.cy-star', star) : null,
    lines.length ? h('ul.cy-lines', lines.map(t => h('li', t))) : null,
    h('div.cy-actions', h('button', { onclick: onExit }, 'Back to menu'), h('button.primary', { 'data-first': true, onclick: onNext }, nextLabel)))
}

/** The play picker. side: 'off', 'def' or 'try'. */
export function playbook({ match, side, flip, tab, tip, canKneel, canTimeout, onPlay, onTab, onFlip, onKick, onTimeout, onKneel }) {
  const fg = fgDistance(match.ball)
  const def = side === 'def', groups = def ? DEF_GROUPS : GROUPS, list = def ? DEFENSES : PLAYS
  const shown = list.filter(p => p.group === tab), lead = shown.some(p => p.id === tip) ? tip : shown[0].id
  const card = play => h('button.cy-play' + (def ? '.def' : '') + (play.id === tip ? '.tip' : ''), { 'data-first': play.id === lead, onclick: () => onPlay(play) },
    play.id === tip ? h('em', 'Coach\'s pick') : null, diagram(play, flip, def), h('b', play.name), h('small', play.note))
  const head = side === 'try' ? 'Extra point: kick it, or run one play for two'
    : `${downName(match)} on ${yardName(match.ball)}`
  const extras = []
  if (side === 'def') { /* nothing to kick */ } else if (side === 'try') extras.push(h('button.primary', { onclick: () => onKick('pat') }, 'Kick for 1'))
  else {
    if (fg <= 65) extras.push(h(match.down === 4 ? 'button.primary' : 'button', { onclick: () => onKick('fg') }, `Field goal (${Math.round(fg)} yd)`))
    extras.push(h(match.down === 4 && fg > 50 ? 'button.primary' : 'button', { onclick: () => onKick('punt') }, 'Punt'))
    if (canKneel) extras.push(h('button', { onclick: onKneel }, 'Kneel'))
  }
  return h('div.cy-book', h('div.cy-bookhead', h('b', head),
    h('span', canTimeout ? h('button', { onclick: onTimeout }, `Timeout (${match.timeouts[0]})`) : null,
      side !== 'def' ? h('button', { onclick: onFlip }, 'Mirror plays') : null, ...extras)),
    h('div.seg.cy-tabs', { role: 'group', 'aria-label': 'Kind of play' }, Object.entries(groups).map(([id, label]) => h('button', { 'aria-pressed': String(id === tab), 'data-tab': id, onclick: () => onTab(id) }, label))),
    h('div.cy-plays', shown.map(card)))
}

export function hud() {
  const names = [h('b'), h('b')], points = [h('strong', '0'), h('strong', '0')], dots = [h('i'), h('i')]
  const clock = h('span'), down = h('em'), pips = [h('u'), h('u')]
  const bug = h('div.cy-bug', h('div', dots[0], names[0], pips[0], points[0]), h('div', dots[1], names[1], pips[1], points[1]), h('div.cy-time', clock, down))
  const banner = h('div.cy-banner.off'), hint = h('div.cy-hint')
  let shown = ''
  return {
    els: [bug, banner, hint], banner: (text, sub) => {
      banner.classList.toggle('off', !text)
      if (text) banner.replaceChildren(text, sub ? h('small', sub) : '')
    },
    hint: text => { hint.textContent = text || ''; hint.hidden = !text },
    update(m) {
      bug.hidden = !m
      if (!m) return
      const c = Math.ceil(m.clock), time = `${m.q > 4 ? 'OT' : 'Q' + m.q}  ${Math.floor(c / 60)}:${String(c % 60).padStart(2, '0')}`
      const line = m.phase === 'play' ? downName(m) : m.phase === 'try' ? 'Extra point' : 'Kickoff'
      const key = time + line + m.score.join() + m.poss + m.teams.join() + m.timeouts.join()
      if (key === shown) return
      shown = key
      m.teams.forEach((id, i) => {
        const t = teamOf(id)
        names[i].textContent = t.name; points[i].textContent = m.score[i]; dots[i].style.background = t.color
        pips[i].textContent = '•'.repeat(Math.max(0, m.timeouts[i]))
        names[i].parentElement.classList.toggle('has', m.phase !== 'kickoff' && m.poss === i)
      })
      clock.textContent = time; down.textContent = line
    },
  }
}
