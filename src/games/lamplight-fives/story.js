// The story of a league season: who expects what, the rival down the road, a target for each night,
// and what the Lamplight Ledger prints afterwards. Plain data in the save and plain text out. Everyone here is made up.
import { TEAMS, teamById, fullName, seeded } from './data.js'
import { standings, nextGame, WEEKS } from './season.js'

// Each club has one neighbour it cannot bear to lose to.
const PAIRS = [['lamplighters', 'coppers'], ['herons', 'bargemen'], ['rivets', 'hounds'], ['moths', 'larks'], ['goats', 'ferns'], ['kites', 'sparks']]
export const rivalOf = id => { const p = PAIRS.find(x => x.includes(id)); return p ? (p[0] === id ? p[1] : p[0]) : TEAMS.find(t => t.id !== id).id }
const DERBY = { lamplighters: 'the Lamp and Coin derby', coppers: 'the Lamp and Coin derby', herons: 'the Tidewater derby', bargemen: 'the Tidewater derby', rivets: 'the Ironworks derby', hounds: 'the Ironworks derby',
  moths: 'the Hilltop derby', larks: 'the Hilltop derby', goats: 'the Greenside derby', ferns: 'the Greenside derby', kites: 'the Weathervane derby', sparks: 'the Weathervane derby' }

export const CHAIR = 'Odalys Brack, club chair', KIT = 'Old Pim, kit man', PRESS = 'Nessa Quill, Lamplight Ledger', END = 'The home end'
const ORD = ['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th', '11th', '12th']
export const place = n => ORD[n] || `${n}th`
const TARGET = [9, 6, 4, 2] // by how strong the club is thought to be
export const targetText = t => t <= 1 ? 'win the league' : t <= 2 ? 'finish in the top two' : t <= 4 ? 'finish in the top four' : t <= 6 ? 'finish in the top half' : 'stay out of the bottom three'

export const OBJECTIVES = {
  win: { text: 'Win the match', reward: 1 },
  clean: { text: 'Do not let a goal in', reward: 2 },
  three: { text: 'Score three or more', reward: 2 },
  margin: { text: 'Win by two or more', reward: 2 },
  tackles: { text: 'Win six tackles', reward: 2 },
  special: { text: 'Score a header, a volley or a curled shot', reward: 3 },
  assist: { text: 'Score two goals that come from a pass', reward: 2 },
  derby: { text: 'Win the derby', reward: 3 },
  decider: { text: 'Win, and the title can be yours', reward: 3 },
}
const POOL = ['win', 'three', 'clean', 'margin', 'tackles', 'special', 'assist']
export function met(id, f) {
  switch (id) {
    case 'win': case 'derby': case 'decider': return f.mine > f.theirs
    case 'clean': return f.theirs === 0
    case 'three': return f.mine >= 3
    case 'margin': return f.mine - f.theirs >= 2
    case 'tackles': return (f.tackles || 0) >= 6
    case 'special': return (f.special || 0) >= 1
    case 'assist': return (f.assists || 0) >= 2
  }
  return false
}

/** Give a season its story if it has none: saves from before the story open without one. */
export function ensure(season, before) {
  if (season.story) return season.story
  const club = teamById(season.team)
  let target = TARGET[club.power] ?? 6
  // After a first season the board looks at where you finished, not at reputation.
  if (before && before.place) target = Math.max(1, Math.min(9, before.place <= 2 ? 1 : before.place - 1))
  season.story = { rival: rivalOf(season.team), target, form: [], scorers: {}, log: [], bonus: 0, derby: null }
  return season.story
}

const pick = (list, r) => list[Math.floor(r() * list.length)]
const myPlace = season => standings(season).findIndex(r => r.id === season.team) + 1
const run = (form, ch) => { let n = 0; for (let i = form.length - 1; i >= 0 && form[i] === ch; i--) n++; return n }

/** What tonight is about: a line from someone at the club and the night's target. */
export function preview(season) {
  const st = ensure(season), game = nextGame(season)
  if (!game) return null
  const r = seeded(season.seed * 7 + season.week * 131 + 3)
  const club = teamById(season.team), opp = teamById(game[0] === season.team ? game[1] : game[0]), home = game[0] === season.team
  const rows = standings(season), at = myPlace(season), top = rows[0], week = season.week
  const gap = top.pts - rows[at - 1].pts, left = WEEKS - week
  const derby = opp.id === st.rival
  const wins = run(st.form, 'W'), losses = run(st.form, 'L')
  let from = KIT, text, goal = POOL[Math.floor(r() * POOL.length)]
  if (week === 0) {
    from = CHAIR
    text = `Welcome to ${club.ground}. The board wants us to ${targetText(st.target)} this season. The lamps are lit and ${club.town} is watching. Start well.`
    goal = 'win'
  } else if (week === WEEKS - 1 && (at === 1 || gap <= 3)) {
    from = PRESS
    text = at === 1 ? `Last night of the season and ${fullName(club)} are top. Win, and nobody can take it away.` : `Last night of the season. ${fullName(club)} are ${gap} behind ${fullName(teamById(top.id))}. Win and hope.`
    goal = 'decider'
  } else if (derby) {
    from = END
    text = `It is ${DERBY[season.team]}. ${home ? `${opp.town} are coming to ${club.ground}` : `We go to ${opp.ground}`} and nobody in ${club.town} will sleep. Do not lose this one.`
    goal = 'derby'
  } else if (week === WEEKS - 1) {
    from = KIT
    text = at >= 10 ? `Last night. Finish bottom and we carry the Snuffer round all summer. Not on my watch.` : `Last night of the season. ${place(at)} as it stands. One more good one and I will wash the kit with a smile.`
  } else if (week === Math.floor(WEEKS / 2)) {
    from = CHAIR
    text = at <= st.target ? `Half way, and we are ${place(at)}. That is what we asked for. Keep doing whatever you are doing.` : `Half way, and we are ${place(at)}. The board asked you to ${targetText(st.target)}. There is time, but not a lot of it.`
  } else if (wins >= 3) {
    from = PRESS
    text = pick([`${wins} wins in a row. Is this ${club.town}'s year? ${fullName(opp)} are next to try and stop them.`, `${fullName(club)} can not stop winning. ${opp.town} have been warned.`], r)
  } else if (losses >= 2) {
    from = KIT
    text = pick([`${losses} defeats on the spin. Heads up. Nobody remembers a bad week if the next one is good.`, `Rough patch. I have seen worse, and I have seen it turn round by Friday. Keep it simple against ${opp.town}.`], r)
  } else if (at === 1) {
    from = PRESS
    text = `Top of the Lamplight League. Now everybody wants to beat ${fullName(club)}, and ${opp.town} ${home ? 'arrive' : 'wait'} with nothing to lose.`
  } else if (left <= 3 && gap <= 4) {
    from = CHAIR
    text = `${left} to go and we are ${gap} off the top. I did not dare ask for this in the summer. Go and get it.`
  } else if (at >= 10) {
    from = END
    text = pick([`${place(at)} is not where ${club.town} belongs. Give us something to sing about against ${opp.town}.`, `We are still here, every week, in the cold. Win us one.`], r)
  } else {
    text = pick([
      `${opp.town} ${home ? 'at home' : 'away'} tonight. They like to ${opp.style === 'pace' ? 'run in behind, so stay goal side' : opp.style === 'shot' ? 'shoot on sight, so close them down' : opp.style === 'pass' ? 'pass you dizzy, so press them' : 'kick lumps out of you, so move it quickly'}.`,
      `Kit is laid out. ${home ? `${club.ground} looks a picture under the lamps` : `Long drive to ${opp.ground}`}. We are ${place(at)}. Let us climb.`,
      `${fullName(opp)} are ${place(rows.findIndex(x => x.id === opp.id) + 1)}. ${opp.power > club.power ? 'On paper they are better. Paper does not tackle.' : 'We should win this. So win it.'}`,
    ], r)
  }
  if (derby && goal !== 'decider') goal = 'derby'
  return { from, text, derby, goal, goalText: OBJECTIVES[goal].text, reward: OBJECTIVES[goal].reward, opp: opp.id, home }
}

/**
 * Tell the story of the game just played. Call after the result is in the table.
 * facts: { mine, theirs, opp, goal, played, tackles, special, assists, scorers: [names], late }. played is false for a skipped game.
 */
export function report(season, facts) {
  const st = ensure(season), club = teamById(season.team), opp = teamById(facts.opp)
  const { mine, theirs } = facts, r = seeded(season.seed * 11 + season.week * 53 + mine * 7 + theirs)
  const res = mine > theirs ? 'W' : mine < theirs ? 'L' : 'D'
  st.form.push(res); if (st.form.length > 5) st.form.shift()
  for (const name of facts.scorers || []) st.scorers[name] = (st.scorers[name] || 0) + 1
  const derby = facts.opp === st.rival
  if (derby) st.derby = res
  const diff = mine - theirs
  let head
  if (res === 'W') head = derby ? `${club.town} owns the derby: ${club.name} ${mine}, ${opp.name} ${theirs}` : diff >= 4 ? `${club.name} run riot: ${mine}–${theirs} against ${opp.town}` : facts.late ? `Late drama as ${club.name} edge ${opp.name} ${mine}–${theirs}` : theirs === 0 ? `${opp.town} shut out as ${club.name} win ${mine}–0` : pick([`${club.name} see off ${opp.name}, ${mine}–${theirs}`, `Three more points for ${club.town}: ${mine}–${theirs}`], r)
  else if (res === 'L') head = derby ? `Derby misery: ${opp.name} ${theirs}, ${club.name} ${mine}` : diff <= -4 ? `A long night for ${club.town}: beaten ${theirs}–${mine}` : pick([`${opp.name} too good on the night, ${theirs}–${mine}`, `${club.name} come up short against ${opp.town}, ${mine}–${theirs}`], r)
  else head = mine === 0 ? `Nothing in it: ${club.name} and ${opp.name} draw a blank` : `Honours even: ${club.name} ${mine}, ${opp.name} ${theirs}`
  // The night's target only counts if you were there.
  let bonus = 0
  const done = !!facts.played && !!facts.goal && met(facts.goal, facts)
  if (done) { bonus = OBJECTIVES[facts.goal].reward; st.bonus += bonus }
  // The best of your five on the night.
  const tally = {}
  for (const name of facts.scorers || []) tally[name] = (tally[name] || 0) + 1
  const star = Object.entries(tally).sort((a, b) => b[1] - a[1])[0]
  const best = star ? `${star[0]}${star[1] >= 3 ? ` hit ${star[1]} and takes the ball home` : star[1] === 2 ? ' scored twice' : ' got the goal'}` : res !== 'L' && theirs === 0 && facts.played ? 'The keeper was not beaten' : ''
  st.log.push({ week: season.week, head, res }); if (st.log.length > 12) st.log.shift()
  return { head, bonus, done, best, goalText: facts.goal ? OBJECTIVES[facts.goal].text : '' }
}

/** When the last game is played: how the season is remembered. */
export function review(season) {
  const st = ensure(season), at = myPlace(season), club = teamById(season.team)
  const top = Object.entries(st.scorers).sort((a, b) => b[1] - a[1])[0]
  let text
  if (season.champion === season.team) text = `Champions. ${club.town} will leave the lamps on all night. The board asked you to ${targetText(st.target)} and you gave them the lot.`
  else if (at <= st.target) text = `${place(at)}. The board asked you to ${targetText(st.target)}, and you did. Next season they will want more.`
  else if (at >= 12) text = `Bottom, and the Snuffer comes home to ${club.ground} for the summer. The only way is up.`
  else text = `${place(at)}. The board wanted you to ${targetText(st.target)}. Odalys Brack says you get one more season to put it right.`
  return { place: at, target: st.target, met: at <= st.target, text, top: top ? { name: top[0], goals: top[1] } : null, derby: st.derby, bonus: st.bonus }
}

/** A line for the club's history, kept across seasons. */
export const chapter = season => { const v = review(season); return { year: season.year, club: season.team, place: v.place, champion: season.champion === season.team, top: v.top } }
