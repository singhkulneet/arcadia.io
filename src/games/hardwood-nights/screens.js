// Every menu drawn over the arena. They take plain data and call back; the match flow lives in index.js.
import { el, button } from './dom.js'
import { TEAMS, teamById, roster, overall, teamRating, RATING_NAMES } from './data.js'
import { emblem } from './arena.js'
import { standings, nextGame, schedule, seasonBoosts } from './season.js'
import { FINISH } from './story.js'
import { quarterName } from './hud.js'

export const TRAIN_STEP = 2, TRAIN_MAX = 12
export const LENGTHS = [1, 2, 3, 5]

function badge(team) {
  const c = document.createElement('canvas'); c.width = c.height = 68
  const g = c.getContext('2d'); g.translate(34, 34); emblem(g, team, 33)
  return c
}
const table = (head, rows) => el('table', el('tr', head.map(h => el('th', h))), rows.map(r => el('tr' + (r.me ? '.me' : ''), r.cells.map(c => el('td', c)))))
const bar = v => { const i = el('i'); i.style.transform = `scaleX(${v})`; return el('span.hn-bar', i) }

export function createScreens(root, app) {
  let box = null, current = ''
  const clear = () => { if (box) box.remove(); box = null; current = '' }
  const press = (spec, run, ...kids) => button(spec, () => { app.sound('click'); run() }, ...kids)
  const show = (name, cls, ...kids) => {
    const keep = box && current === name ? box.scrollTop : 0
    const held = box && current === name ? [...box.querySelectorAll('button')].indexOf(document.activeElement) : -1
    clear()
    box = el('div.hn-screen.hit' + (cls ? '.' + cls : ''), ...kids)
    current = name
    root.append(box)
    box.scrollTop = keep
    if (app.device() !== 'touch') {
      const f = box.querySelectorAll('button')[held] || box.querySelector('[data-first]') || box.querySelector('button')
      if (f) f.focus({ preventScroll: true })
    }
  }
  const first = b => { b.dataset.first = '1'; return b }
  const back = run => press('', run, 'Back')
  const lengthPicker = (value, pick) => el('div.hn-row', el('span', 'Quarters:'), LENGTHS.map(m => press(m === value ? 'on' : '', () => pick(m), `${m} min`)))

  const screens = {
    clear,
    get open() { return !!box },

    title(save) {
      const s = save.season, r = save.resume, c = save.career
      const where = s && (s.champion ? `${teamById(s.champion).name} won it` : s.phase === 'league' ? `week ${s.week + 1}` : s.phase === 'semi' ? 'semi-finals' : 'the final')
      show('title', 'side',
        el('h1', 'HARDWOOD NIGHTS'),
        el('p', c.games ? `${c.wins} wins from ${c.games} games. ${c.titles ? `${c.titles} title${c.titles > 1 ? 's' : ''}.` : ''}` : 'Five on five in the Northline League.'),
        el('div.hn-col',
          r && first(press('go', () => app.resume(), 'Finish your game', el('small', `${teamById(r.home).name} ${r.snap.score[0]}, ${teamById(r.away).name} ${r.snap.score[1]}, ${quarterName(r.snap.quarter)}`))),
          (r ? b => b : first)(press(r ? '' : 'go', () => app.go('season'), s ? 'Season' : 'Start a season', el('small', s ? `${teamById(s.team).city} ${teamById(s.team).name}, ${where}` : 'Lead a team to the Northline title'))),
          press('', () => app.go('quick'), 'Quick game', el('small', 'Any two teams, one game')),
          el('div.hn-row', press('', () => app.go('help'), 'How to play'), press('', () => app.exit(), 'Back to Arcadia'))))
    },

    teams(heading, sub, chosen, pick, goBack, extra) {
      const cards = TEAMS.map(t => {
        const b = press(t.id === chosen ? 'on' : '', () => pick(t.id), badge(t), el('span', `${t.city} ${t.name}`, el('small', `Rating ${teamRating(t.id)}`)))
        b.style.setProperty('--c', t.main)
        if (t.id === chosen) first(b)
        return b
      })
      show('teams' + heading, '', el('h2', heading), sub && el('p', sub), el('div.hn-teams', cards), extra, el('div.hn-row', back(goBack)))
    },

    quick(q, set, play, goBack) {
      const pickTeam = (heading, key) => screens.teams(heading, '', q[key], id => { set({ [key]: id }); screens.quick(q, set, play, goBack) }, () => screens.quick(q, set, play, goBack))
      const side = (label, key) => press('', () => pickTeam(label, key), el('small', label), `${teamById(q[key]).city} ${teamById(q[key]).name}`, el('small', `Rating ${teamRating(q[key])}. ${teamById(q[key]).arena}.`))
      show('quick', 'side', el('h2', 'Quick game'),
        el('div.hn-col', side('Your team (home)', 'home'), side('Opponent', 'away')),
        lengthPicker(q.quarter, m => { set({ quarter: m }); screens.quick(q, set, play, goBack) }),
        el('div.hn-row', first(press('go', play, 'Tip off')), back(goBack)))
    },

    newSeason(pick, set, begin, goBack) {
      screens.teams('Pick your team', 'You will play them for a whole season.', pick.team, id => { set({ team: id }); screens.newSeason(pick, set, begin, goBack) }, goBack,
        el('div.hn-col',
          el('div.hn-row', el('span', 'Length:'), press(pick.rounds === 1 ? 'on' : '', () => { set({ rounds: 1 }); screens.newSeason(pick, set, begin, goBack) }, '7 games'), press(pick.rounds === 2 ? 'on' : '', () => { set({ rounds: 2 }); screens.newSeason(pick, set, begin, goBack) }, '14 games'), el('span', 'then playoffs')),
          lengthPicker(pick.quarter, m => { set({ quarter: m }); screens.newSeason(pick, set, begin, goBack) }),
          el('div.hn-row', press('go', begin, `Start with the ${teamById(pick.team).name}`))))
    },

    season(s, quarter, act) {
      const me = teamById(s.team), game = nextGame(s)
      const rows = standings(s).map(t => ({ me: t.id === s.team, cells: [`${teamById(t.id).city} ${teamById(t.id).name}`, String(t.w), String(t.l), String(t.pf - t.pa > 0 ? '+' + (t.pf - t.pa) : t.pf - t.pa)] }))
      let next
      if (s.champion) {
        const a = s.awards
        next = [el('h3', s.champion === s.team ? 'CHAMPIONS!' : 'Season over'), el('p', s.champion === s.team ? `The ${me.name} are Northline champions.` : `The ${teamById(s.champion).name} took the title.`),
          a && el('div.hn-card', el('h3', `Year ${s.year} honours`),
            el('p', `Most valuable player: ${a.mvp.name}, ${a.mvp.team}.`),
            a.teamMvp && el('p', `${me.name} player of the year: ${a.teamMvp.name}, ${a.teamMvp.line}.`),
            el('p', `All-Northline five: ${a.five.map(p => `${p.name} (${p.team})`).join(', ')}.`)),
          first(press('go', act.another, `Start year ${s.year + 1}`, el('small', 'Keep your training. The rest of the league improves too.')))]
      }
      else {
        const home = game[0] === s.team, other = teamById(home ? game[1] : game[0])
        const label = s.phase === 'league' ? `Week ${s.week + 1} of ${schedule(s.rounds, s.seed).length}` : s.phase === 'semi' ? 'Semi-final' : 'THE FINAL'
        const rival = act.rival === other.id && s.phase === 'league'
        next = [el('h3', rival ? `${label}: rivalry night` : label), el('p', `${home ? 'Home against' : 'Away at'} the ${other.city} ${other.name} (rating ${teamRating(other.id, seasonBoosts(s))}). Yours: ${teamRating(s.team, s.boosts)}.`),
          first(press('go', act.play, 'Play this game', el('small', 'Hear the game plan first'))), lengthPicker(quarter, act.length), press('', act.sim, 'Skip it', el('small', 'Let the computer settle it'))]
      }
      show('season', '', el('h2', `${me.city} ${me.name}`),
        el('div.hn-two',
          el('div.hn-col', next, el('div.hn-row', press('', act.train, 'Training', el('small', `${s.points} point${s.points === 1 ? '' : 's'} to spend`)), press('', act.leaders, 'Player stats'), act.honours && press('', act.honours, 'Honours')), el('div.hn-row', back(act.back), press('', act.quit, 'End season'))),
          el('div', el('h3', `Standings, year ${s.year || 1}`), table(['Team', 'W', 'L', '+/-'], rows), s.phase !== 'league' && !s.champion && el('p', `${s.phase === 'semi' ? 'Semi-finals' : 'Final'}: ${s.playoffs.games.map(g => g.map(id => teamById(id).name).join(' v ')).join(', ')}`),
            s.news && s.news.length > 0 && el('div.hn-card', el('h3', 'The Northline Wire'), s.news.slice(0, 5).map(t => el('p', t))))))
    },

    training(s, selected, pick, spend, goBack) {
      const list = roster(s.team, s.boosts), p = list.find(x => x.id === selected) || list[0]
      const keys = ['spd', 'ins', 'mid', 'thr', 'dnk', 'hnd', 'pas', 'def', 'stl', 'blk', 'reb']
      show('training', '', el('h2', 'Training'), el('p', `${s.points} point${s.points === 1 ? '' : 's'} to spend. Each adds ${TRAIN_STEP} to one rating. Win games to earn more.`),
        el('div.hn-two',
          el('div.hn-col', list.map(x => press(x.id === p.id ? 'on' : '', () => pick(x.id), `${x.num}  ${x.first} ${x.last}`, el('small', `${x.pos}, overall ${overall(x)}${x.slot > 4 ? ', bench' : ''}`)))),
          el('div.hn-col', keys.map(k => {
            const given = (s.boosts[p.id] && s.boosts[p.id][k]) || 0
            const b = press('', () => spend(p.id, k), `${RATING_NAMES[k]}  ${p[k]}${given ? `  (+${given})` : ''}`)
            b.disabled = s.points < 1 || given >= TRAIN_MAX || p[k] >= 96
            return b
          }))),
        el('div.hn-row', first(back(goBack))))
    },

    leaders(s, goBack) {
      const rows = roster(s.team, s.boosts).map(p => {
        const t = s.leaders[p.id] || { g: 0, pts: 0, reb: 0, ast: 0, stl: 0, blk: 0 }
        const per = k => t.g ? (t[k] / t.g).toFixed(1) : '0.0'
        return { cells: [`${p.first} ${p.last}`, String(t.g), per('pts'), per('reb'), per('ast'), per('stl'), per('blk')] }
      })
      show('leaders', '', el('h2', 'Per game'), table(['Player', 'G', 'PTS', 'REB', 'AST', 'STL', 'BLK'], rows), el('div.hn-row', first(back(goBack))))
    },

    /** A conversation: who says what, then Continue or the coach's decision. */
    scene(sc, act) {
      const say = l => el('p.hn-say' + (l.press ? '.press' : ''), el('b', l.who), l.text)
      const buttons = sc.choices.length
        ? sc.choices.map((c, i) => (i ? b => b : first)(press(i ? '' : 'go', () => act(c), c.label, el('small', c.note))))
        : [first(press('go', () => act(null), 'Continue'))]
      show('scene' + sc.id, 'fixed', el('h2', sc.title), el('div.hn-talk', sc.lines.map(say)), el('div.hn-row', buttons))
    },

    reply(sc, choice, goOn) {
      show('reply' + sc.id, 'fixed', el('h2', sc.title), el('div.hn-talk', el('p.hn-say', el('b', choice.reply.who), choice.reply.text), el('p', choice.note)), el('div.hn-row', first(press('go', goOn, 'Continue'))))
    },

    /** Before a game: the stakes, the scouting report and what the coach wants tonight. */
    briefing(b, act) {
      show('briefing', 'fixed', el('h2', `${b.label}: ${b.opp.city} ${b.opp.name}`),
        el('div.hn-talk',
          el('p', el('b', b.rival ? 'RIVALRY NIGHT. ' : ''), `${b.where}. ${b.stake}`),
          el('div.hn-two',
            el('div.hn-card', el('h3', `Scouting report, by ${b.by}`), el('p', b.scout), el('p', `Their star: ${b.star.name}, ${b.star.pos}, overall ${b.star.overall}. ${b.star.best.join(', ')}.`)),
            el('div.hn-card', el('h3', 'Tonight\'s goals: a training point each'), b.goals.map(g => el('p.hn-goal', g.text))))),
        el('div.hn-row', first(press('go', act.play, 'Tip off')), back(act.back)))
    },

    honours(list, goBack) {
      const rows = list.slice().reverse().map(h => ({ me: h.finish === 'champion', cells: [`Year ${h.year}`, teamById(h.team).name, h.record, FINISH[h.finish] || '', h.mvp || ''] }))
      show('honours', '', el('h2', 'Honours'), el('p', 'Every season you have finished.'), table(['', 'Team', 'W-L', 'Finish', 'Your best player'], rows), el('div.hn-row', first(back(goBack))))
    },

    rest(sim, teams, act) {
      const heading = sim.quarter === 2 ? 'Half time' : sim.quarter >= 4 ? 'Tied: overtime next' : `End of the ${quarterName(sim.quarter)}`
      const line = i => ({ me: i === 0, cells: [teams[i].name, ...sim.byQuarter[i].map(String), String(sim.score[i])] })
      show('rest', '', el('h2', heading),
        table(['', ...sim.byQuarter[0].map((x, i) => quarterName(i + 1)), 'Total'], [line(0), line(1)]),
        el('div.hn-row', first(press('go', act.next, `Start the ${quarterName(sim.quarter + 1)}`)), press('', act.subs, 'Substitutions'), press('', act.quit, 'Finish later')),
        act.goals && act.goals.length > 0 && el('div.hn-card', el('h3', 'Coach\'s goals so far'), act.goals.map(goalLine)),
        el('h3', teams[0].name), boxScore(sim, 0))
    },

    subs(sim, team, state, act) {
      const five = sim.court[team], bench = sim.all[team].filter(p => !five.includes(p))
      const pending = p => sim.wantSubs.find(s => s[0] === p || s[1] === p)
      const row = (p, onCourt) => {
        const w = pending(p)
        const b = press(state.pick === p ? 'on' : '', () => act.pick(p, onCourt), `${p.def.num}  ${p.def.last}  `, bar(p.stamina),
          el('small', `${p.def.pos}, overall ${overall(p.def)}, ${p.stats.pts} pts, ${p.fouls} fouls${p.out ? ', fouled out' : ''}${w ? (onCourt ? ', coming off' : ', coming on') : ''}`))
        b.disabled = p.out && !onCourt
        return b
      }
      show('subs', '', el('h2', 'Substitutions'), el('p', 'Pick a player on each side to swap them. Changes happen at the next stop in play.'),
        el('div.hn-two', el('div.hn-col', el('h3', 'On court'), five.map(p => row(p, true))), el('div.hn-col', el('h3', 'Bench'), bench.map(p => row(p, false)))),
        el('div.hn-row', first(press('go', act.done, 'Done')), press(sim.autoSub ? 'on' : '', act.auto, sim.autoSub ? 'Auto substitutions: on' : 'Auto substitutions: off')))
    },

    result(sim, teams, note, goOn, goals) {
      const won = sim.score[0] > sim.score[1]
      const all = sim.all[0].concat(sim.all[1])
      const rate = p => p.stats.pts + p.stats.reb * 0.8 + p.stats.ast + p.stats.stl * 1.5 + p.stats.blk * 1.5 - p.stats.tov
      const star = all.reduce((a, b) => rate(b) > rate(a) ? b : a)
      show('result', '', el('h2', won ? `${teams[0].name} win!` : `${teams[1].name} win`),
        el('div.hn-score', `${sim.score[0]} : ${sim.score[1]}`),
        el('p', `Player of the game: ${star.def.first} ${star.def.last}, ${star.stats.pts} points, ${star.stats.reb} rebounds, ${star.stats.ast} assists.`),
        note && el('p', note),
        el('div.hn-row', first(press('go', goOn, 'Continue'))),
        goals && goals.length > 0 && el('div.hn-card', el('h3', 'Coach\'s goals'), goals.map(goalLine)),
        el('h3', teams[0].name), boxScore(sim, 0), el('h3', teams[1].name), boxScore(sim, 1))
    },

    help(goBack) {
      const rows = [['Move', 'Stick', 'WASD or arrows', 'Left stick'], ['Turbo', 'Turbo', 'Shift', 'RT or RB'], ['Shoot / block', 'Shoot, Block', 'J or Space', 'X'], ['Pass / switch player', 'Pass, Switch', 'K', 'A'], ['Dribble move / steal', 'Moves, Steal', 'L', 'B']]
      show('help', '', el('h2', 'How to play'),
        el('h3', 'With the ball'),
        el('p', 'Hold Shoot and let go when the bar reaches the green. Tap it for a pump fake and get your defender in the air.'),
        el('p', 'Drive at the basket and press Shoot for a layup or dunk; Turbo makes a dunk more likely. Press Moves in mid-air for a euro step.'),
        el('p', 'Moves reads the stick: sideways crosses over, away from the basket steps back, no direction hesitates and bursts, and with Turbo held you spin.'),
        el('p', 'Pass goes where you point. Keep it held for a lob: to a dunker cutting near the rim that is an alley-oop.'),
        el('p', 'Wait a moment near the top and a big man comes up to screen your defender. Go round him, then shoot, or find him rolling to the rim.'),
        el('p', 'After each shot you are told how the release was and how open you were. Three makes in a row and a shooter is HOT: the green gets bigger until he misses.'),
        el('h3', 'On defence'),
        el('p', 'Switch takes the player in the blue ring, or the one the stick points at. Your player has a yellow ring.'),
        el('p', 'Block as they go up, or hold it for a hand in their face. Steal from the side the ball is on; a missed swipe can be a foul.'),
        el('p', 'Your player stays yours while you steer. After the other side gets the ball the computer runs him back until you touch the stick.'),
        table(['', 'Touch', 'Keyboard', 'Controller'], rows.map(cells => ({ cells }))),
        el('div.hn-row', first(back(goBack))))
    },
  }
  return screens
}

const goalLine = g => el('p.hn-goal' + (g.done ? '.done' : ''), `${g.text} (${g.value})`)

function boxScore(sim, t) {
  const rows = sim.all[t].map(p => ({ me: sim.court[t].includes(p), cells: [`${p.def.num} ${p.def.last}`, String(p.stats.pts), String(p.stats.reb), String(p.stats.ast), String(p.stats.stl), String(p.stats.blk), `${p.stats.fgm}-${p.stats.fga}`, `${p.stats.tpm}-${p.stats.tpa}`] }))
  return table(['Player', 'PTS', 'REB', 'AST', 'STL', 'BLK', 'FG', '3PT'], rows)
}
