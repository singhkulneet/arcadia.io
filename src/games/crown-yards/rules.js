// Downs, clock, score and the season. Plain data in and out, so a game in progress can be saved as it stands.
import { TEAMS, teamOf, PLAYS, DEFENSES } from './data.js'

const clamp = (v, a, b) => v < a ? a : v > b ? b : v

/** Team 0 is the person, team 1 the computer. `ball` is measured from the goal line of whoever has it. */
export function newMatch({ home, away, quarter, season = false, playoff = false }, rng = Math.random) {
  const first = rng() < 0.5 ? 0 : 1
  return {
    teams: [home, away], quarter, season, playoff, score: [0, 0], q: 1, clock: quarter, poss: first, ball: 25, down: 1, toGo: 10,
    phase: 'kickoff', kicker: 1 - first, secondHalf: first, timeouts: [3, 3], x: 0, over: false, stats: [{ pass: 0, rush: 0, to: 0 }, { pass: 0, rush: 0, to: 0 }],
    box: [newBox(), newBox()], drive: { plays: 0, yards: 0 },
  }
}

/** Who did what: p is the passer's line, r runners, c catchers, d defenders, each keyed by place in the line-up. */
export const newBox = () => ({ p: { att: 0, cmp: 0, yds: 0, td: 0, int: 0 }, r: {}, c: {}, d: {} })
const line = (o, k, n) => o[k] || (o[k] = new Array(n).fill(0))

function credit(m, r, off, offPlay, yards, td) {
  if (!m.box) m.box = [newBox(), newBox()]
  const mine = m.box[off], theirs = m.box[1 - off]
  const tackled = () => { if (r.tackler != null && r.tackler >= 11) line(theirs.d, r.tackler - 11, 3)[0]++ }
  if (r.intercepted) { mine.p.att++; mine.p.int++; if (r.picker != null) line(theirs.d, r.picker - 11, 3)[2]++; return }
  if (r.sack) { if (r.tackler != null && r.tackler >= 11) { const d = line(theirs.d, r.tackler - 11, 3); d[0]++; d[1]++ } return }
  if (r.air && (r.type === 'incomplete' || r.caught)) {
    mine.p.att++
    if (r.type === 'incomplete') { if (r.why === 'batted' || r.why === 'broken') tackled(); return }
    mine.p.cmp++; mine.p.yds += yards; mine.p.td += td
    if (r.carrier != null) { const c = line(mine.c, r.carrier, 3); c[0]++; c[1] += yards; c[2] += td }
  } else if (r.type !== 'incomplete' && r.carrier != null && r.carrier < 11) { const c = line(mine.r, r.carrier, 3); c[0]++; c[1] += yards; c[2] += td }
  if (r.type !== 'incomplete') tackled()
}

export function firstDown(m, ball) {
  m.down = 1
  m.ball = clamp(Math.round(ball), 1, 99)
  m.toGo = Math.min(10, 100 - m.ball)
  m.phase = 'play'
}

function flip(m, ball) { m.poss = 1 - m.poss; m.x = 0; m.drive = { plays: 0, yards: 0 }; firstDown(m, ball) }

/** The quarterback takes a knee: a yard lost, the clock keeps running. */
export function kneel(m) {
  const seconds = Math.min(m.clock, Math.max(12, m.quarter * 0.13))
  m.runoff = 0
  let out = { kind: 'tackle', team: m.poss, text: 'Takes a knee.', yards: -1 }
  if (m.down >= 4) { const def = 1 - m.poss; flip(m, 100 - Math.max(1, m.ball - 1)); out = { kind: 'downs', team: def, text: 'Takes a knee. Turnover on downs.', yards: -1 } }
  else { m.down++; m.toGo += 1; m.ball = clamp(m.ball - 1, 1, 99) }
  runClock(m, seconds)
  return out
}
/** Kneeling only makes sense when ahead late. */
export const canKneel = m => m.phase === 'play' && m.q === 4 && m.score[m.poss] > m.score[1 - m.poss] && m.clock <= m.quarter * 0.45

export function kickoffNext(m, kicker) { m.phase = 'kickoff'; m.kicker = kicker; m.down = 1; m.toGo = 10; m.x = 0 }

/** Takes time off; returns true when that ended a quarter. */
export function runClock(m, seconds) {
  m.clock = Math.max(0, m.clock - seconds)
  return m.clock <= 0
}

/** Moves to the next quarter or ends the game. Call when the clock is at zero and no try is pending. */
export function endQuarter(m) {
  if (m.clock > 0 || m.phase === 'try' || m.over) return null
  const tied = m.score[0] === m.score[1]
  if (m.q >= 4 && (!tied || (!m.playoff && m.q >= 5))) { m.over = true; return 'final' }
  m.q++
  m.clock = m.quarter
  if (m.q === 3) { kickoffNext(m, m.secondHalf); m.timeouts = [3, 3]; return 'half' }
  if (m.q >= 5) { kickoffNext(m, m.q % 2); m.timeouts = [2, 2]; return 'overtime' }
  return 'quarter'
}

function score(m, team, points) {
  m.score[team] += points
  if (m.q >= 5) m.clock = 0 // overtime: the next score wins
}

/**
 * Applies a whistle from a scrimmage play. r: the sim's `done`; los: the ball before the snap.
 * Returns { text, kind, yards, seconds } for the banner.
 */
export function applyPlay(m, r, { los, offPlay, playTime }) {
  const off = m.poss, def = 1 - off
  const gain = Math.round(r.y != null ? r.y - los : 0)
  const running = m.clock < m.quarter && m.q >= 4 && m.score[off] < m.score[def]
  let seconds = playTime + (r.type === 'incomplete' || r.type === 'out' ? 2 : running ? 4 : 9)
  const bank = yards => { m.stats[off][offPlay && offPlay.type === 'run' ? 'rush' : 'pass'] += yards }
  let out
  credit(m, r, off, offPlay, r.type === 'td' && !r.intercepted ? 100 - los : r.type === 'incomplete' ? 0 : gain, r.type === 'td' && !r.intercepted ? 1 : 0)
  if (m.drive) { m.drive.plays++; m.drive.yards += r.intercepted || r.type === 'incomplete' ? 0 : r.type === 'td' ? 100 - los : gain }
  m.runoff = r.type === 'incomplete' || r.type === 'out' || r.intercepted || r.type === 'td' ? 0 : seconds - playTime
  if (r.intercepted) {
    m.stats[off].to++
    seconds = playTime + 3
    if (r.type === 'td' && r.team === 1) { score(m, def, 6); m.poss = def; m.phase = 'try'; out = { kind: 'td', team: def, text: 'Interception returned for a touchdown!' } }
    else { flip(m, r.y <= 0 ? 1 : r.y >= 100 ? 20 : 100 - r.y); out = { kind: 'turnover', team: def, text: 'Intercepted!' } }
  } else if (r.type === 'td') {
    bank(100 - los); score(m, off, 6); m.phase = 'try'; seconds = playTime
    out = { kind: 'td', team: off, text: 'Touchdown!', yards: 100 - los }
  } else if (r.type === 'fumble' && r.lost) {
    bank(gain); m.stats[off].to++; flip(m, 100 - r.y); seconds = playTime + 3
    out = { kind: 'turnover', team: def, text: 'Fumble! The defense has it.' }
  } else if (r.type !== 'incomplete' && r.y <= 0) {
    score(m, def, 2); kickoffNext(m, off); seconds = playTime
    out = { kind: 'safety', team: def, text: 'Safety! Two points.' }
  } else {
    const yards = r.type === 'incomplete' ? 0 : gain
    bank(yards)
    m.x = r.type === 'incomplete' ? m.x : clamp(r.x || 0, -9, 9)
    const text = r.type === 'incomplete' ? { dropped: 'Dropped it.', broken: 'Broken up!', batted: 'Swatted away!', away: 'Thrown away.', out: 'Out of bounds.', short: 'Incomplete.' }[r.why] || 'Incomplete.'
      : r.sack ? `Sacked! Loss of ${-yards}` : yards > 0 ? `${r.caught && offPlay.type === 'pass' ? 'Complete for' : 'Gain of'} ${yards}` : yards === 0 ? 'No gain' : `Loss of ${-yards}`
    if (yards >= m.toGo) { firstDown(m, los + yards); out = { kind: 'first', team: off, text: `${text}. First down!`, yards } }
    else if (m.down >= 4) { flip(m, 100 - (los + yards)); out = { kind: 'downs', team: def, text: `${text}. Turnover on downs.`, yards }; seconds = playTime + 3 }
    else { m.down++; m.toGo -= yards; m.ball = clamp(los + yards, 1, 99); out = { kind: r.type, team: off, text, yards } }
  }
  runClock(m, m.q >= 5 ? 0 : seconds)
  return out
}

const top = o => Object.entries(o || {}).sort((a, b) => b[1][1] - a[1][1])[0]
/** The best lines of one side's box score, as short sentences. `squad` is that club's roster. */
export function leaders(box, squad, other) {
  const out = []
  if (!box) return out
  const p = box.p
  if (p.att) out.push(`${squad.off[0].name}: ${p.cmp} of ${p.att} for ${p.yds} yards${p.td ? `, ${p.td} TD` : ''}${p.int ? `, ${p.int} INT` : ''}`)
  const r = top(box.r), c = top(box.c)
  if (r) out.push(`${squad.off[r[0]].name}: ${r[1][0]} runs, ${r[1][1]} yards${r[1][2] ? `, ${r[1][2]} TD` : ''}`)
  if (c) out.push(`${squad.off[c[0]].name}: ${c[1][0]} catches, ${c[1][1]} yards${c[1][2] ? `, ${c[1][2]} TD` : ''}`)
  const d = Object.entries(box.d || {}).sort((a, b) => worth(b[1]) - worth(a[1]))[0]
  if (d && other !== false) out.push(`${squad.def[d[0]].name}: ${d[1][0]} tackles${d[1][1] ? `, ${d[1][1]} sacks` : ''}${d[1][2] ? `, ${d[1][2]} INT` : ''}`)
  return out
}
const worth = d => d[0] + d[1] * 3 + d[2] * 5
/** The player of the game: { team, name, pos, text }. */
export function gameBall(m, squads) {
  let best = null
  const offer = (team, who, score, text) => { if (who && (!best || score > best.score)) best = { team, name: who.name, pos: who.pos, score, text } }
  for (const team of [0, 1]) {
    const box = m.box && m.box[team], sq = squads[team]
    if (!box) continue
    const p = box.p
    offer(team, sq.off[0], p.yds / 22 + p.td * 4 - p.int * 3, `${p.cmp} of ${p.att}, ${p.yds} yards, ${p.td} TD`)
    for (const [i, v] of Object.entries(box.r)) offer(team, sq.off[i], v[1] / 9 + v[2] * 6, `${v[1]} rushing yards${v[2] ? `, ${v[2]} TD` : ''}`)
    for (const [i, v] of Object.entries(box.c)) offer(team, sq.off[i], v[1] / 9 + v[2] * 6, `${v[0]} catches, ${v[1]} yards${v[2] ? `, ${v[2]} TD` : ''}`)
    for (const [i, v] of Object.entries(box.d)) offer(team, sq.def[i], worth(v) * 1.1, `${v[0]} tackles${v[1] ? `, ${v[1]} sacks` : ''}${v[2] ? `, ${v[2]} interceptions` : ''}`)
  }
  // the winning side's best man gets it unless someone on the other side was far better
  return best
}

export function callTimeout(m) {
  if (!m.timeouts[0] || !m.runoff || m.clock <= 0) return false
  m.clock = Math.min(m.quarter, m.clock + m.runoff - 2)
  m.timeouts[0]--; m.runoff = 0
  return true
}

/** Field goal distance in yards: the ball is held 7 back, and the posts are 10 past the goal line. */
export const fgDistance = ball => 100 - ball + 17

/** aim -1..1 (0 is straight), power 0..1. Returns where the ball ends up sideways and whether it counts. */
export function fieldGoal(ball, aim, power, rng = Math.random, wind = 0) {
  const d = fgDistance(ball)
  const carry = 24 + power * 40 // full leg is good from 64
  // wind is miles an hour across the field: ten of them push a 40-yard kick about two yards
  const drift = aim * 0.16 * d + (rng() - 0.5) * (1 + d * 0.05) + wind * d * 0.005
  return { distance: d, carry, x: drift, good: carry >= d && Math.abs(drift) < 3.1 }
}

/** The result of a kick try (1 or 3 points) */
export function applyFieldGoal(m, good) {
  const off = m.poss
  if (m.phase === 'try') { if (good) score(m, off, 1); kickoffNext(m, off); return }
  runClock(m, m.q >= 5 ? 0 : 5)
  if (good) { score(m, off, 3); kickoffNext(m, off) }
  else flip(m, Math.max(20, 100 - (m.ball - 7)))
}

/** Where a kickoff or punt comes down, in the receiving team's yards from its own goal line. */
export function kickLanding(kind, ball, aim, power) {
  const carry = kind === 'kickoff' ? 44 + power * 30 : 26 + power * 32
  const from = kind === 'kickoff' ? 35 : ball
  const land = 100 - (from + carry)
  return { from: 100 - from, land, x: clamp(aim * 20, -22, 22), hang: (kind === 'kickoff' ? 2.6 : 2.9) + power * 0.8, touchback: land < 1 }
}

/** The receiving team takes over; `spot` is null for a touchback. */
export function takeOver(m, spot) {
  m.poss = 1 - m.kicker
  m.x = 0; m.drive = { plays: 0, yards: 0 }
  firstDown(m, spot == null ? 25 : spot)
}

export function applyReturn(m, r, playTime) {
  runClock(m, m.q >= 5 ? 0 : playTime)
  if (r.type === 'td') { score(m, m.poss, 6); m.phase = 'try'; return { kind: 'td', team: m.poss, text: 'Returned all the way! Touchdown!' } }
  const spot = clamp(r.y, 1, 99)
  firstDown(m, spot)
  return { kind: 'return', team: m.poss, text: `Returned to the ${yardName(spot)}` }
}

export const yardName = b => b === 50 ? 'midfield' : b < 50 ? `own ${Math.round(b)}` : `opponent ${Math.round(100 - b)}`
export const downName = m => `${['1st', '2nd', '3rd', '4th'][m.down - 1]} & ${m.ball + m.toGo >= 100 ? 'Goal' : Math.max(1, Math.round(m.toGo))}`

/** The computer's call on offense. */
export function cpuOffense(m, rng = Math.random) {
  const me = teamOf(m.teams[m.poss]), behind = m.score[1 - m.poss] - m.score[m.poss]
  const late = m.q >= 4 && m.clock < m.quarter * 0.5
  if (m.down === 4) {
    const goForIt = late && behind > 0 && (behind > 3 || fgDistance(m.ball) > 50) || m.toGo <= 2 && m.ball > 45 || m.toGo <= 6 && m.ball > 55 && fgDistance(m.ball) > 50
    if (!goForIt) return fgDistance(m.ball) <= 50 ? 'fg' : 'punt'
  }
  const pick = ids => { const id = ids[Math.floor(rng() * ids.length)]; return PLAYS.find(p => p.id === id) }
  // Out of time before a half: one throw at the end zone.
  if ((m.q === 2 || late && behind > 0 && behind <= 8) && m.clock <= m.quarter * 0.07 && m.ball > 45 && m.ball < 80) return pick(['hail'])
  if (m.toGo <= 1 && m.ball < 99) return pick(['sneak', 'dive', 'dive', 'sweep'])
  if (m.toGo >= 8 || late && behind > 0) return pick(['cross', 'deep', 'flood', 'corner', 'screen', 'slants', 'fake', 'mesh', 'seam', 'wheel'])
  if (m.toGo <= 3) return pick(['dive', 'dive', 'sweep', 'keeper', 'slants', 'quick', 'toss', 'mesh'])
  return rng() < 0.3 + me.run * 0.06 ? pick(['dive', 'sweep', 'counter', 'draw', 'keeper', 'toss']) : pick(['quick', 'slants', 'cross', 'flood', 'deep', 'rockets', 'corner', 'fake', 'screen', 'mesh', 'bubble', 'wheel', 'seam'])
}

/** What a sensible coach would call here: [offense id, defense id]. Shown as a hint, never forced. */
export function suggest(m) {
  const goal = m.ball + m.toGo >= 100, long = m.toGo >= 8, short = m.toGo <= 2
  const off = short ? (m.toGo <= 1 ? 'sneak' : 'dive') : goal ? 'slants' : m.down >= 3 && long ? 'cross' : m.down >= 3 ? 'mesh' : long && m.down === 2 ? 'screen' : m.down === 1 ? (m.ball > 55 ? 'fake' : 'sweep') : 'quick'
  const def = short ? (goal ? 'goal' : 'wall') : m.toGo >= 12 ? 'prevent' : m.down >= 3 && long ? 'quarters' : m.down >= 3 ? 'curtain' : m.down === 1 ? 'cover' : 'man'
  return [off, def]
}

export function cpuDefense(m, level, rng = Math.random) {
  const pick = ids => { const id = ids[Math.floor(rng() * ids.length)]; return DEFENSES.find(d => d.id === id) }
  if (m.toGo >= 12) return pick(['prevent', 'cover', 'curtain', 'quarters'])
  if (m.toGo <= 2) return pick(['wall', 'wall', 'man', level ? 'blitz' : 'cover', level ? 'charge' : 'curtain', m.ball + m.toGo >= 100 ? 'goal' : 'wall'])
  return pick(level ? ['cover', 'man', 'curtain', 'press', 'blitz', 'edge', 'charge', 'wall', 'prevent', 'quarters', 'cat'] : ['cover', 'cover', 'man', 'curtain', 'prevent', 'wall', 'quarters'])
}

// ---- the season: seven weeks of everyone playing everyone, then the top four

export function newSeason(team, quarter) {
  const ids = TEAMS.map(t => t.id), weeks = []
  let ring = ids.slice(1)
  for (let w = 0; w < ids.length - 1; w++) {
    const row = [ids[0], ...ring]
    const games = []
    for (let i = 0; i < ids.length / 2; i++) games.push({ a: row[i], b: row[ids.length - 1 - i] })
    weeks.push(games)
    ring = [ring[ring.length - 1], ...ring.slice(0, -1)]
  }
  return { team, quarter, week: 0, weeks, done: false, champion: null }
}

export function standings(s) {
  const t = Object.fromEntries(TEAMS.map(x => [x.id, { id: x.id, w: 0, l: 0, t: 0, pf: 0, pa: 0 }]))
  for (const week of s.weeks.slice(0, 7)) for (const g of week) {
    if (g.sa == null) continue
    const a = t[g.a], b = t[g.b]
    a.pf += g.sa; a.pa += g.sb; b.pf += g.sb; b.pa += g.sa
    if (g.sa === g.sb) { a.t++; b.t++ } else { const [win, lose] = g.sa > g.sb ? [a, b] : [b, a]; win.w++; lose.l++ }
  }
  return Object.values(t).sort((a, b) => b.w * 2 + b.t - a.w * 2 - a.t || (b.pf - b.pa) - (a.pf - a.pa) || b.pf - a.pf || a.id.localeCompare(b.id))
}

export const myGame = s => s.done ? null : s.weeks[s.week].find(g => g.a === s.team || g.b === s.team) || null

function simulate(g, rng, rival) {
  const power = id => { const t = teamOf(id); return t.run + t.pass + t.def + (id === rival ? 2 : 0) } // the story's rival is a contender
  const one = (x, y) => Math.max(0, Math.round((rng() * 4 + (power(x) - power(y)) * 0.25 + 0.3))) * 7 + (rng() < 0.5 ? 3 : 0)
  g.sa = one(g.a, g.b); g.sb = one(g.b, g.a)
  if (g.sa === g.sb) g[rng() < 0.5 ? 'sa' : 'sb'] += 3
}

/** Records the person's result (or none, if they are out), plays the other games and moves on. */
export function finishWeek(s, mine, theirs, rng = Math.random) {
  const g = myGame(s)
  if (g && mine != null) { if (g.a === s.team) { g.sa = mine; g.sb = theirs } else { g.sa = theirs; g.sb = mine } }
  for (const other of s.weeks[s.week]) if (other.sa == null) simulate(other, rng, s.rival)
  const winner = x => x.sa > x.sb ? x.a : x.b
  if (s.week === 6) {
    const top = standings(s).slice(0, 4).map(r => r.id)
    s.weeks.push([{ a: top[0], b: top[3] }, { a: top[1], b: top[2] }])
  } else if (s.week === 7) s.weeks.push([{ a: winner(s.weeks[7][0]), b: winner(s.weeks[7][1]) }])
  else if (s.week === 8) { s.champion = winner(s.weeks[8][0]); s.done = true; return }
  s.week++
  // Out of the playoffs: the rest plays itself.
  if (s.week >= 7 && !myGame(s)) finishWeek(s, null, null, rng)
}
