// The league season and the Copper Kettle cup: plain data in the save, no drawing here.
import { TEAMS, teamRating, seeded } from './data.js'

export const ROUNDS = ['First round', 'Quarter-final', 'Semi-final', 'Final']
const shuffle = (list, r) => { for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [list[i], list[j]] = [list[j], list[i]] } return list }

/** Eleven weeks: every club meets every other once. */
export function schedule(seed) {
  const ids = shuffle(TEAMS.map(t => t.id), seeded(seed)), n = ids.length, weeks = []
  for (let w = 0; w < n - 1; w++) {
    const games = []
    for (let i = 0; i < n / 2; i++) {
      const a = i === 0 ? ids[0] : ids[1 + ((i - 1 + w) % (n - 1))], b = ids[1 + ((n - 2 - i + w) % (n - 1))]
      games.push((w + i) % 2 ? [a, b] : [b, a])
    }
    weeks.push(games)
  }
  return weeks
}

/** A result for a game nobody watches, in line with what played games produce. */
export function simulate(a, b, r, boosts, draws = true) {
  const edge = (teamRating(a, boosts) - teamRating(b, boosts)) * 0.14
  const roll = mean => { let n = 0; for (let i = 0; i < 9; i++) if (r() < mean / 9) n++; return n }
  let sa = roll(Math.max(0.5, 2.3 + edge)), sb = roll(Math.max(0.5, 2.3 - edge))
  if (!draws && sa === sb) r() < 0.5 + edge * 0.1 ? sa++ : sb++
  return [sa, sb]
}

export function newSeason(team, seed = 1 + Math.floor(Math.random() * 1e6)) {
  return { team, seed, week: 0, year: 1, champion: null, last: [], table: Object.fromEntries(TEAMS.map(t => [t.id, { p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0 }])) }
}
function record(season, a, b, sa, sb) {
  const A = season.table[a], B = season.table[b]
  A.p++; B.p++; A.gf += sa; A.ga += sb; B.gf += sb; B.ga += sa
  if (sa > sb) { A.w++; B.l++ } else if (sa < sb) { B.w++; A.l++ } else { A.d++; B.d++ }
}
export const points = row => row.w * 3 + row.d
export const standings = season => TEAMS.map(t => ({ id: t.id, ...season.table[t.id], pts: points(season.table[t.id]) }))
  .sort((x, y) => y.pts - x.pts || (y.gf - y.ga) - (x.gf - x.ga) || y.gf - x.gf || x.id.localeCompare(y.id))
export const WEEKS = TEAMS.length - 1

/** The player's next league game as [home, away], or null when the season is over. */
export function nextGame(season) {
  if (season.champion || season.week >= WEEKS) return null
  return schedule(season.seed)[season.week].find(g => g.includes(season.team))
}
/** Store the played game, play the rest of the week, move on. score is [player's club, opponent]. */
export function finishGame(season, score, boosts) {
  const mine = nextGame(season)
  if (!mine) return season
  const r = seeded(season.seed * 31 + season.week * 977 + 5)
  season.last = []
  for (const [a, b] of schedule(season.seed)[season.week]) {
    let sa, sb
    if (a === mine[0] && b === mine[1]) [sa, sb] = a === season.team ? score : [score[1], score[0]]
    else [sa, sb] = simulate(a, b, r, boosts)
    record(season, a, b, sa, sb)
    season.last.push([a, b, sa, sb])
  }
  season.week++
  if (season.week >= WEEKS) season.champion = standings(season)[0].id
  return season
}

// ---- the cup: twelve clubs, eight play a first round, four wait in the quarter-finals.
export function newCup(team, seed = 1 + Math.floor(Math.random() * 1e6)) {
  const r = seeded(seed), others = shuffle(TEAMS.map(t => t.id).filter(id => id !== team), r)
  const first = shuffle([team, ...others.slice(0, 7)], r)
  return { team, seed, round: 0, ties: pair(first), byes: others.slice(7), history: [], out: false, winner: null }
}
function pair(ids) { const ties = []; for (let i = 0; i < ids.length; i += 2) ties.push([ids[i], ids[i + 1]]); return ties }
export const cupNext = cup => cup.winner || cup.out ? null : cup.ties.find(t => t.includes(cup.team)) || null

function playRound(cup, mine, score, boosts) {
  const r = seeded(cup.seed * 17 + cup.round * 313 + 3), done = [], winners = []
  for (const [a, b] of cup.ties) {
    let sa, sb
    if (mine && a === mine[0] && b === mine[1]) { [sa, sb] = a === cup.team ? score : [score[1], score[0]]; if (sa === sb) sb++ } // a level game given up counts as lost
    else [sa, sb] = simulate(a, b, r, boosts, false)
    done.push([a, b, sa, sb]); winners.push(sa > sb ? a : b)
  }
  cup.history.push({ round: cup.round, ties: done })
  if (!winners.includes(cup.team)) cup.out = true
  if (winners.length === 1) { cup.winner = winners[0]; cup.ties = []; return }
  const next = cup.round === 0 ? winners.concat(cup.byes) : winners
  cup.round++
  cup.ties = pair(shuffle(next, r))
}
/** score is [player's club, opponent]. Once the player is out the rest of the cup is played at once. */
export function cupFinish(cup, score, boosts) {
  const mine = cupNext(cup)
  if (!mine) return cup
  playRound(cup, mine, score, boosts)
  while (cup.out && !cup.winner) playRound(cup, null, null, boosts)
  return cup
}
