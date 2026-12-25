// A season: a round robin, then the top four play off. Plain data in the save, no drawing here.
import { TEAMS, RATINGS, RIVALS, teamRating, seeded } from './data.js'

export const POINTS_WIN = 3, POINTS_LOSS = 1

/** Every team plays every other once (or twice): rounds of four games. */
export function schedule(rounds, seed) {
  const r = seeded(seed)
  const ids = TEAMS.map(t => t.id)
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]] }
  const n = ids.length, weeks = []
  for (let w = 0; w < n - 1; w++) {
    const games = []
    for (let i = 0; i < n / 2; i++) {
      const a = i === 0 ? ids[0] : ids[1 + ((i - 1 + w) % (n - 1))]
      const b = ids[1 + ((n - 2 - i + w) % (n - 1))]
      games.push((w + i) % 2 ? [a, b] : [b, a])
    }
    weeks.push(games)
  }
  return rounds === 2 ? weeks.concat(weeks.map(g => g.map(([a, b]) => [b, a]))) : weeks
}

export function newSeason(team, rounds = 1, seed = 1 + Math.floor(Math.random() * 1e6)) {
  return {
    team, rounds, seed, week: 0, phase: 'league', year: 1,
    table: Object.fromEntries(TEAMS.map(t => [t.id, { w: 0, l: 0, pf: 0, pa: 0 }])),
    boosts: {}, points: 0, leaders: {}, playoffs: null, champion: null,
    // What the story reads: games played, the current run, conversations had, and the papers.
    played: 0, streak: 0, last: null, made: null, beats: {}, news: [], results: [],
  }
}

/** Training for the player's side plus what the rest of the league has gained: every other club improves a little each year. */
export function seasonBoosts(season) {
  const n = Math.min(5, (season.year || 1) - 1)
  if (!n) return season.boosts
  const out = { ...season.boosts }
  for (const t of TEAMS) if (t.id !== season.team) for (let i = 0; i < 8; i++) out[`${t.id}-${i}`] = Object.fromEntries(RATINGS.map(k => [k, n]))
  return out
}

export function record(season, a, b, sa, sb) {
  const A = season.table[a], B = season.table[b]
  A.pf += sa; A.pa += sb; B.pf += sb; B.pa += sa
  if (sa > sb) { A.w++; B.l++ } else { B.w++; A.l++ }
}

/** A result for a game nobody watches. Scores are in line with what the played games produce. */
export function simulate(a, b, r, boosts) {
  const edge = (teamRating(a, boosts) - teamRating(b, boosts)) * 0.9
  let sa = Math.round(30 + edge / 2 + (r() - 0.5) * 18), sb = Math.round(30 - edge / 2 + (r() - 0.5) * 18)
  if (sa === sb) r() < 0.5 ? sa += 2 : sb += 2
  return [Math.max(12, sa), Math.max(12, sb)]
}

export const standings = season => TEAMS.map(t => ({ id: t.id, ...season.table[t.id] }))
  .sort((x, y) => y.w - x.w || (y.pf - y.pa) - (x.pf - x.pa) || y.pf - x.pf)

/** The game the player's team has next, as [home, away], or null when their season is over. */
export function nextGame(season) {
  if (season.champion) return null
  if (season.phase === 'league') return schedule(season.rounds, season.seed)[season.week].find(g => g.includes(season.team))
  return season.playoffs.games.find(g => g.includes(season.team)) || null
}

/** Stores the played game, plays the rest of that round, and moves on. score is [player's team, opponent]. */
export function finishGame(season, score, box) {
  const game = nextGame(season)
  if (!game) return season
  const [mine, theirs] = score
  const r = seeded(season.seed + season.week * 101 + (season.playoffs ? 5003 : 0) + season.year * 7)
  const won = mine > theirs, opp = game[0] === season.team ? game[1] : game[0]
  const rival = season.phase === 'league' && opp === RIVALS[season.team]
  // A win is worth three training points, a loss one, and beating your rival one more.
  season.points += (won ? 3 : 1) + (won && rival ? 1 : 0)
  season.played = (season.played || 0) + 1
  season.streak = won ? Math.max(1, (season.streak || 0) + 1) : Math.min(-1, (season.streak || 0) - 1)
  season.last = { opp, mine, theirs, won, rival, n: season.played }
  season.results = []
  const boosts = seasonBoosts(season)
  for (const line of box || []) {
    const t = season.leaders[line.id] || (season.leaders[line.id] = { g: 0, pts: 0, reb: 0, ast: 0, stl: 0, blk: 0 })
    t.g++; for (const k of ['pts', 'reb', 'ast', 'stl', 'blk']) t[k] += line[k]
  }
  const result = g => g === game
    ? (g[0] === season.team ? [mine, theirs] : [theirs, mine])
    : simulate(g[0], g[1], r, boosts)
  if (season.phase === 'league') {
    const week = schedule(season.rounds, season.seed)[season.week]
    // nextGame made its own copy of the schedule, so match by the teams rather than by the array.
    for (const g of week) {
      const [a, b] = g.includes(season.team) ? (g[0] === season.team ? [mine, theirs] : [theirs, mine]) : simulate(g[0], g[1], r, boosts)
      record(season, g[0], g[1], a, b)
      season.results.push({ a: g[0], b: g[1], sa: a, sb: b })
    }
    season.week++
    if (season.week >= (TEAMS.length - 1) * season.rounds) {
      const top = standings(season).slice(0, 4).map(t => t.id)
      season.phase = 'semi'
      season.playoffs = { games: [[top[0], top[3]], [top[1], top[2]]] }
      if (top.includes(season.team)) season.made = 'semi'
      else playOut(season, r)
    }
  } else {
    const winners = season.playoffs.games.map(g => { const [a, b] = result(g); season.results.push({ a: g[0], b: g[1], sa: a, sb: b }); return a > b ? g[0] : g[1] })
    if (season.phase === 'semi') {
      season.phase = 'final'
      season.playoffs = { games: [[winners[0], winners[1]]] }
      if (winners.includes(season.team)) season.made = 'final'
      else playOut(season, r)
    } else season.champion = winners[0]
  }
  return season
}

/** The player is out: finish the playoffs without them. */
function playOut(season, r) {
  while (!season.champion) {
    const winners = season.playoffs.games.map(g => { const [a, b] = simulate(g[0], g[1], r, seasonBoosts(season)); return a > b ? g[0] : g[1] })
    if (winners.length === 1) season.champion = winners[0]
    else { season.phase = 'final'; season.playoffs = { games: [[winners[0], winners[1]]] } }
  }
}
