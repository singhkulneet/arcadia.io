// The menus between matches. All text goes in as text nodes.
import { el, button } from './dom.js'
import { TEAMS, teamById, fullName, squad, teamRating, overall, RATINGS, RATING_NAMES, ROLE_NAMES, BOOST_STEP, BOOST_MAX } from './data.js'
import { standings, nextGame, cupNext, ROUNDS, WEEKS } from './season.js'
import { targetText, place } from './story.js'
import { crest } from './ground.js'
import { clockText } from './hud.js'

export const HALVES = [1, 2, 3, 5]

export function crestCanvas(team, size = 128) {
  const c = document.createElement('canvas'); c.width = c.height = size
  const g = c.getContext('2d'); g.translate(size / 2, size / 2); crest(g, team, size * 0.42)
  return c
}

export function createScreens(root, api) {
  let current = null
  const clear = () => { if (current) current.remove(); current = null }
  const click = run => () => { api.sound('click'); run() }
  const btn = (label, run, cls, small) => { const b = button(cls || '', click(run), label); if (small) b.append(el('small', small)); return b }
  /** Show a screen and put the keyboard or controller on its main button. */
  function show(node, first) {
    clear(); current = node; root.append(node)
    if (api.device() !== 'touch') (first || node.querySelector('button.go') || node.querySelector('button'))?.focus()
    return node
  }
  const bar = v => { const i = el('i'); i.style.width = `${Math.max(0, Math.min(100, (v - 40) / 55 * 100))}%`; return el('span.lf-bar', i) }
  const teamCard = (t, boosts) => el('div.lf-pick', crestCanvas(t), el('div', el('b', fullName(t)), el('small', `${t.ground} · rated ${teamRating(t.id, boosts)}`)))
  const cycle = (id, step) => TEAMS[(TEAMS.findIndex(t => t.id === id) + step + TEAMS.length) % TEAMS.length].id
  const lengthRow = (now, set) => el('div.lf-row.tight.len', el('span', 'Half'), HALVES.map(m => { const b = btn(`${m} min`, () => set(m)); if (m === now) b.classList.add('go'); return b }))

  function statsGrid(sim) {
    const [a, b] = sim.stats, total = a.poss + b.poss || 1
    const rows = [['Shots', a.shots, b.shots], ['On target', a.onTarget, b.onTarget], ['Possession', `${Math.round(a.poss / total * 100)}%`, `${Math.round(b.poss / total * 100)}%`], ['Passes', a.passes, b.passes], ['Tackles won', a.tackles, b.tackles], ['Saves', a.saves, b.saves], ['Fouls', a.fouls, b.fouls]]
    return el('div.lf-stats', rows.flatMap(([name, x, y]) => [el('span', String(x)), el('span', name), el('span', String(y))]))
  }
  const scoreLine = sim => el('div.lf-final', el('div', crestCanvas(sim.teams[0]), el('small', sim.teams[0].abbr)), `${sim.score[0]} – ${sim.score[1]}`, el('div', crestCanvas(sim.teams[1]), el('small', sim.teams[1].abbr)))
  const scorers = sim => sim.goals.length ? el('p', sim.goals.map(g => `${g.name}${g.own ? ' (own goal)' : ''} ${clockText(g.sec)} (${sim.teams[g.team].abbr})`).join(' · ')) : null

  return {
    clear,

    title(save, h) {
      const s = el('div.lf-screen.side', el('h1', 'Lamplight Fives'), el('p', 'Five-a-side in the cage, under the street lamps. The boards keep the ball alive.'))
      const grid = el('div.lf-row')
      if (save.resume) grid.append(btn('Continue match', h.resume, 'go', 'Pick up where you left off'))
      grid.append(btn('Quick match', h.quick, save.resume ? '' : 'go', 'Any two clubs'),
        btn('League season', h.league, '', save.season ? `Week ${Math.min(WEEKS, save.season.week + 1)} of ${WEEKS}` : 'Eleven games for the title'),
        btn('Copper Kettle', h.cup, '', save.cup ? (save.cup.winner ? 'Cup finished' : ROUNDS[save.cup.round]) : 'Knockout cup'),
        btn('Squad', h.squad, '', `${save.points} training point${save.points === 1 ? '' : 's'}`),
        btn('How to play', h.help), btn('Back to the arcade', h.exit))
      s.append(grid)
      return show(s)
    },

    help(device, back) {
      const keys = device === 'keys', pad = device === 'pad'
      const k = (a, b) => [el('b', a), el('span', b)]
      const s = el('div.lf-screen.side', el('h2', 'How to play'),
        el('div.lf-keys',
          k(keys ? 'WASD or arrows' : 'Stick', 'Run. You steer the player with the gold ring.'),
          k(keys ? 'K' : pad ? 'A' : 'Pass', 'Tap to pass the way you are pushing. Hold to loft it over the top. Without the ball: switch player.'),
          k(keys ? 'J or Space' : pad ? 'X' : 'Shoot', 'Hold for power, push up or down to pick a corner. A soft shot curls. Hold it as a lofted ball drops to volley or head it. Without the ball: slide tackle.'),
          k(keys ? 'I' : pad ? 'Y' : 'Skill', 'A quick step past a tackler. Without the ball it is Press: a team mate goes in too.'),
          k(keys ? 'Shift' : pad ? 'RT' : 'Sprint', 'Run faster until the green bar empties.')),
        el('p', 'The ball comes back off the boards. A tackle from behind is a foul. Level cup ties go to next goal wins.'),
        el('div.lf-row', btn('Back', back, 'go')))
      return show(s)
    },

    quick(q, boosts, change, start, back) {
      const side = (label, key) => el('div.lf-col', el('h3', label), teamCard(teamById(q[key]), key === 'home' ? boosts : null),
        el('div.lf-row.tight', btn('‹', () => change({ [key]: cycle(q[key], -1) })), btn('›', () => change({ [key]: cycle(q[key], 1) }))))
      const s = el('div.lf-screen', el('h2', 'Quick match'), el('div.lf-row', side('Your club', 'home'), side('Against', 'away')),
        lengthRow(q.half, m => change({ half: m })), el('div.lf-row', btn('Play match', start, 'go'), btn('Back', back)))
      return show(s)
    },

    pickClub(title, text, id, boosts, change, go, back) {
      const t = teamById(id)
      const s = el('div.lf-screen.side', el('h2', title), el('p', text), teamCard(t, boosts),
        el('div.lf-col', squad(id, boosts).map(d => el('p', `${d.num}  ${d.first} ${d.last} · ${ROLE_NAMES[d.role]} · ${overall(d)}`))),
        el('div.lf-row.tight', btn('‹', () => change(cycle(id, -1))), btn('›', () => change(cycle(id, 1))), btn('Start', go, 'go'), btn('Back', back)))
      return show(s)
    },

    league(season, half, h) {
      const rows = standings(season), game = nextGame(season), mine = teamById(season.team)
      const table = el('table.lf-table', el('tr', ['', 'Club', 'P', 'W', 'D', 'L', 'GD', 'Pts'].map(x => el('th', x))),
        rows.map((r, i) => {
          const t = teamById(r.id), dot = el('i'); dot.style.background = t.main
          const tr = el('tr', el('td', String(i + 1)), el('td', dot, fullName(t)), [r.p, r.w, r.d, r.l, r.gf - r.ga, r.pts].map(v => el('td', String(v))))
          if (r.id === season.team) tr.classList.add('me')
          return tr
        }))
      const left = el('div.lf-col', el('h2', `Lamplight League, season ${season.year}`))
      if (game) {
        const opp = teamById(game[0] === season.team ? game[1] : game[0]), home = game[0] === season.team
        left.append(el('p', `Week ${season.week + 1} of ${WEEKS}: ${home ? 'at home to' : 'away at'} ${fullName(opp)} (rated ${teamRating(opp.id)})`))
        if (h.tale) left.append(el('p.lf-ledger', el('b', h.tale.from), h.tale.text), el('p.lf-goal', `Tonight's target: ${h.tale.goalText.toLowerCase()}. Worth ${h.tale.reward} extra training point${h.tale.reward > 1 ? 's' : ''}.`))
        left.append(btn('Play match', h.play, 'go'), lengthRow(half, h.length), el('div.lf-row', btn('Skip', h.sim), btn('Squad', h.squad), btn('Story', h.story), btn('Back', h.back)))
      } else {
        const won = season.champion === season.team
        left.append(el('p.lf-note', won ? `${fullName(mine)} are champions of the Lamplight League!` : `${fullName(teamById(season.champion))} win the league. You finished ${rows.findIndex(r => r.id === season.team) + 1}.`),
          h.verdict && el('p.lf-ledger', el('b', 'Odalys Brack, club chair'), h.verdict.text + (h.verdict.top ? ` Top scorer: ${h.verdict.top.name}, ${h.verdict.top.goals}.` : '')),
          btn('Next season', h.another, 'go'), el('div.lf-row', btn('Story', h.story), btn('Change club', h.quit), btn('Back', h.back)))
      }
      const grid = el('div.lf-row', left, table); grid.style.alignItems = 'flex-start'; left.style.flex = '1 1 240px'; left.style.maxWidth = '330px'; table.style.flex = '1 1 300px'
      return show(el('div.lf-screen', grid))
    },

    cup(cup, half, h) {
      const tie = cupNext(cup), left = el('div.lf-col', el('h2', 'The Copper Kettle'))
      if (tie) {
        const opp = teamById(tie[0] === cup.team ? tie[1] : tie[0])
        left.append(el('p', `${ROUNDS[cup.round]}: ${fullName(opp)} (rated ${teamRating(opp.id)}). Level at full time means next goal wins.`),
          btn('Play match', h.play, 'go'), lengthRow(half, h.length), el('div.lf-row', btn('Squad', h.squad), btn('Back', h.back)))
      } else {
        const won = cup.winner === cup.team
        left.append(el('p.lf-note', won ? `${fullName(teamById(cup.team))} lift the Copper Kettle!` : `You are out. ${fullName(teamById(cup.winner))} lift the Copper Kettle.`),
          btn('New cup', h.another, 'go'), el('div.lf-row', btn('Change club', h.quit), btn('Back', h.back)))
      }
      const right = el('div.lf-col')
      if (tie) right.append(el('h3', `${ROUNDS[cup.round]} draw`), ...cup.ties.map(([a, b]) => el('p', `${fullName(teamById(a))} v ${fullName(teamById(b))}`)))
      for (const round of cup.history.slice(-2).reverse()) right.append(el('h3', ROUNDS[round.round]), el('p', round.ties.map(([a, b, x, y]) => `${teamById(a).abbr} ${x}–${y} ${teamById(b).abbr}`).join(', ')))
      const grid = el('div.lf-row', left, right); grid.style.alignItems = 'flex-start'; left.style.flex = '1 1 240px'; left.style.maxWidth = '340px'; right.style.flex = '1 1 260px'
      return show(el('div.lf-screen', grid))
    },

    squad(teamId, boosts, pointsLeft, train, change, back) {
      const head = el('div.lf-row.tight', el('h2', `${teamById(teamId).name} squad`), btn('‹', () => change(cycle(teamId, -1))), btn('›', () => change(cycle(teamId, 1))), btn('Back', back, 'go'))
      const s = el('div.lf-screen', head,
        el('p', pointsLeft ? `${pointsLeft} training point${pointsLeft === 1 ? '' : 's'} to spend: tap a rating to raise it by ${BOOST_STEP}.` : 'Win league and cup matches to earn training points, then spend them here.'))
      const base = squad(teamId), grid = el('div.lf-squad')
      squad(teamId, boosts).forEach((d, i) => {
        const keys = d.role === 'GK' ? ['keep', 'pass'] : RATINGS
        grid.append(el('p', el('b', `${d.num} ${d.first} ${d.last.split('-')[0]}`), el('small', ROLE_NAMES[d.role])), ...keys.map(key => {
          const done = ((boosts[d.id] || {})[key] || 0) >= BOOST_MAX
          const b = btn(`${RATING_NAMES[key]} ${d[key]}${d[key] > base[i][key] ? ' ↑' : ''}`, () => train(d.id, key))
          b.disabled = !pointsLeft || done || d[key] >= 99
          b.append(bar(d[key]))
          return b
        }), ...(keys.length < 4 ? [el('span'), el('span')] : []))
      })
      s.append(grid)
      return show(s, head.querySelector('button.go'))
    },

    halftime(sim, target, h) {
      return show(el('div.lf-screen', el('div.lf-row', el('h2', 'Half time'), btn('Continue', h.next, 'go'), btn('Finish later', h.quit)), scoreLine(sim), scorers(sim), target && el('p.lf-goal', target), statsGrid(sim)))
    },

    result(sim, note, done) {
      const [a, b] = sim.score
      return show(el('div.lf-screen', el('div.lf-row', el('h2', a > b ? 'You win!' : a < b ? 'Beaten' : 'A draw'), btn('Continue', done, 'go')), scoreLine(sim), scorers(sim), note && el('p.lf-note', note), statsGrid(sim)))
    },

    /** The season so far: what the board wants, the rival, form, scorers and the Ledger's back pages. */
    story(season, history, back) {
      const st = season.story, club = teamById(season.team), rival = teamById(st.rival)
      const head = el('div.lf-row.tight', el('h2', `${club.name}: the story so far`), btn('Back', back, 'go'))
      const form = el('span.lf-form', st.form.map(r => { const i = el('i', r); i.dataset.r = r; return i }))
      const top = Object.entries(st.scorers).sort((a, b) => b[1] - a[1]).slice(0, 4)
      const left = el('div.lf-col',
        el('p', el('b', 'The board: '), `${targetText(st.target)}. You are ${place(standings(season).findIndex(r => r.id === season.team) + 1)}.`),
        el('p', el('b', 'The rival: '), `${fullName(rival)}. ${st.derby === 'W' ? 'Beaten this season.' : st.derby === 'L' ? 'They won this season.' : st.derby === 'D' ? 'Drawn this season.' : 'Still to play.'}`),
        el('p', el('b', 'Form: '), st.form.length ? form : 'no games yet'),
        el('p', el('b', 'Scorers: '), top.length ? top.map(([n, g]) => `${n} ${g}`).join(', ') : 'nobody yet'),
        history.length ? el('p', el('b', 'Seasons past: '), history.slice(-3).map(c => `${teamById(c.club).name} ${place(c.place)}${c.champion ? ' (champions)' : ''}`).join(', ')) : null)
      const right = el('div.lf-col', el('h3', 'The Lamplight Ledger'),
        st.log.length ? st.log.slice(-5).reverse().map(l => el('p', el('b', `Week ${l.week}: `), l.head)) : el('p', 'Nothing printed yet. Give them something to write about.'),
        season.last && season.last.length ? el('p.lf-small', 'Last week: ' + season.last.map(([a, b, x, y]) => `${teamById(a).abbr} ${x}–${y} ${teamById(b).abbr}`).join(', ')) : null)
      const grid = el('div.lf-row', left, right); grid.style.alignItems = 'flex-start'; left.style.flex = '1 1 260px'; right.style.flex = '1 1 300px'
      return show(el('div.lf-screen', head, grid), head.querySelector('button.go'))
    },

    confirm(title, body, yes, no) {
      const cancel = btn('Cancel', no)
      return show(el('div.lf-screen.side', el('h2', title), el('p', body), el('div.lf-row', cancel, btn('Yes', yes))), cancel)
    },
  }
}
