// The coach's career: who talks to you each week, what the owner wants, what the paper prints. Plain data and text, no DOM.
// Every person, paper and club here is made up for this game.
import { TEAMS, teamOf, roster } from './data.js'
import { standings, myGame, newBox } from './rules.js'

export const CAST = { owner: 'Marguerite Vale', oc: 'Dutch Brannigan', dc: 'Sana Okwuosa', press: 'Lena Ruiz', rival: 'Corvin Hale' }
export const ROLES = { owner: 'Club owner', oc: 'Offensive coordinator', dc: 'Defensive coordinator', press: 'The Northstar Ledger', rival: 'Rival head coach' }

const clamp = (v, a, b) => v < a ? a : v > b ? b : v
const power = t => t.run + t.pass + t.def

export const newCareer = () => ({ year: 1, boosts: { run: 0, pass: 0, def: 0 }, trust: 50, history: [], points: 0 })

/** Fills in what an older save's season lacks, so a season started before the career existed carries on. */
export function ensure(s, career) {
  if (!s) return s
  if (!s.rival) s.rival = TEAMS.filter(t => t.id !== s.team).sort((a, b) => power(b) - power(a) || a.id.localeCompare(b.id))[0].id
  if (!s.log) s.log = []
  if (!s.totals) s.totals = newBox()
  if (!s.plan) s.plan = 'pass'
  if (s.streak == null) s.streak = 0
  if (s.year == null) s.year = career ? career.year : 1
  return s
}

export const trustName = t => t < 30 ? 'On the hot seat' : t < 55 ? 'Under review' : t < 80 ? 'Backed by the owner' : 'Untouchable'

export const PLANS = {
  run: { name: 'Ground game', note: 'Your backs run harder this week', line: 'We lean on them up front until they break.' },
  pass: { name: 'Air attack', note: 'Sharper throws, faster receivers', line: 'We throw early and make them chase.' },
  def: { name: 'Lockdown', note: 'Your whole defense plays faster', line: 'Nothing cheap. Make them earn every yard.' },
}

/** The team the person fields: the club, plus what the career has built, plus this week's plan. Ratings top out at 6. */
export function fielded(id, career, plan) {
  const t = { ...teamOf(id) }
  for (const k of ['run', 'pass', 'def']) t[k] = Math.min(6, t[k] + (career ? career.boosts[k] || 0 : 0) + (plan === k ? 1 : 0))
  return t
}

// ---- what the owner asks for each week
const GOALS = [
  { id: 'win', text: () => 'Win the game', met: m => m.score[0] > m.score[1] },
  { id: 'tds', text: g => `Score ${g.n} touchdowns`, n: q => q >= 180 ? 3 : 2, met: (m, g) => m.tds >= g.n },
  { id: 'hold', text: g => `Hold them to ${g.n} points or fewer`, n: q => q >= 240 ? 17 : q >= 120 ? 14 : 7, met: (m, g) => m.score[1] <= g.n },
  { id: 'rush', text: g => `Run for ${g.n} yards`, n: q => Math.max(20, Math.round(q * 0.4 / 5) * 5), met: (m, g) => m.stats[0].rush >= g.n },
  { id: 'clean', text: () => 'Don\'t give the ball away', met: m => m.stats[0].to === 0 },
  { id: 'pass', text: g => `Throw for ${g.n} yards`, n: q => Math.max(40, Math.round(q * 0.9 / 10) * 10), met: (m, g) => m.stats[0].pass >= g.n },
  { id: 'margin', text: () => 'Win by a touchdown or more', met: m => m.score[0] - m.score[1] >= 7 },
]
export function goalFor(s) {
  const base = s.week >= 7 ? GOALS[0] : GOALS[(s.week * 3 + s.year) % GOALS.length]
  const g = { id: base.id, n: base.n ? base.n(s.quarter) : 0 }
  return { ...g, text: base.text(g) }
}
export const goalMet = (goal, m) => { const g = GOALS.find(x => x.id === goal.id); return !!g && g.met({ ...m, tds: m.tds || 0 }, goal) }

// ---- the weekly briefing
const first = name => name.split(' ')[0]

/** What the person reads before a game: { tag, headline, lines: [{ who, text }], scout, goal, rivalry }. */
export function brief(s, career) {
  const me = teamOf(s.team), game = myGame(s), opp = teamOf(game.a === s.team ? game.b : game.a)
  const mine = roster(s.team), theirs = roster(opp.id)
  const row = standings(s), place = row.findIndex(r => r.id === s.team) + 1, rec = row.find(r => r.id === s.team)
  const qb = mine.off[0].name, rb = mine.off[1].name, wr = mine.off[7].name, mlb = mine.def[5].name
  const rivalry = opp.id === s.rival, year = s.year || 1
  const last = s.log[s.log.length - 1], won = last && last.won, streak = s.streak || 0
  const lines = []
  const say = (who, text) => lines.push({ who, text })
  let tag = `Week ${s.week + 1}`, headline

  if (s.week === 8) {
    tag = 'The Crown Game'
    headline = `${me.city} against ${opp.city} for the Crown`
    say('owner', year > 1 && career.history.some(h => h.champion) ? 'You have done this before. Do it again and they will name the street after you.' : `Twenty years I have waited to see ${me.city} in this game. Whatever happens tonight, you brought us here.`)
    say('oc', `${first(qb)} hasn't slept, and swears every one of their coverages is memorized already. I believe it.`)
    say('dc', rivalry ? `It had to be ${opp.name}. ${CAST.rival} has run the same four blitzes at us all year. We know them by heart.` : `${theirs.off[0].name} is the best passer we've faced. We get to him early or it's a long night.`)
    if (rivalry) say('rival', 'Enjoy the lights, Coach. The Crown stays where it belongs.')
  } else if (s.week === 7) {
    tag = 'Semifinal'
    headline = `Win and it's the Crown Game: ${me.name} host ${opp.name}`
    say('press', `Seven weeks ago nobody had ${me.city} in the last four. Tell me why you belong here.`)
    say('oc', `Because ${first(rb)} runs like the bus is leaving and ${first(wr)} catches everything. That's why.`)
    say('owner', 'One more. Then we talk about the big one.')
  } else if (s.week === 0) {
    headline = year === 1 ? `New coach, new hope in ${me.city}` : `Year ${year} begins in ${me.city}`
    if (year === 1) {
      say('owner', `I didn't hire you to be patient. ${me.city} wants the Crown, and so do I. Show me something today.`)
      say('oc', `Playbook's in. ${qb} has the arm and ${rb} has the legs. You call it, we'll run it.`)
      say('dc', `And when we don't have the ball, ${mlb} runs my side. Pick a call and trust him.`)
    } else {
      const lastYear = career.history[career.history.length - 1]
      say('owner', lastYear && lastYear.champion ? 'Everyone is coming for us now. Good. Let them.' : lastYear && lastYear.playoffs ? 'Close last year. Close is not what the banner says.' : 'Last year is over. I kept you because I think there is more in this group.')
      say('oc', `The new blood looks sharp. ${first(qb)} has been throwing to ${first(wr)} since sunrise.`)
    }
  } else if (rivalry) {
    tag = `Week ${s.week + 1}: rivalry week`
    headline = `${opp.name} come to town: ${CAST.rival} says "${me.city} isn't ready"`
    say('rival', `I've watched your film, Coach. All of it. It didn't take long.`)
    say('dc', `Let them talk. ${first(mlb)} has had this one circled since the schedule came out.`)
    say('owner', 'I don\'t ask for much. Beat them.')
  } else if (s.week === 6) {
    headline = place <= 4 ? `Last week of the season: ${me.name} sit ${nth(place)} with a playoff place to lock up` : `Win or go home: ${me.name} need this one and some help`
    say('press', place <= 4 ? 'You\'re in the top four tonight. Do you rest anyone?' : 'It\'s out of your hands now. Does the room still believe?')
    say('oc', place <= 4 ? 'Rest? We\'re playing for a home semifinal. Nobody sits.' : `Ask ${first(qb)} that question. Then stand back.`)
    say('owner', place <= 4 ? 'Finish the job.' : 'Give me a reason to keep the lights on in January.')
  } else if (streak >= 3) {
    headline = `${streak} in a row: is anyone going to stop the ${me.name}?`
    say('press', `${streak} straight wins. Be honest, did you see this coming?`)
    say('oc', `Tell her yes, Coach. ${first(rb)} already has.`)
    say('dc', 'Winning hides things. I have a list. We fix it this week.')
  } else if (streak <= -2) {
    headline = `${me.name} searching for answers after ${-streak} straight defeats`
    say('owner', 'I read the paper this morning. I didn\'t enjoy it. What changes on Sunday?')
    say('oc', `We stop pressing. Short throws, let ${first(wr)} and ${first(rb)} do the work. It comes back fast.`)
    say('dc', `My side will give you a short field. ${first(mlb)} promised me a takeaway.`)
  } else if (s.week === 3) {
    headline = `Halfway: ${me.name} are ${rec.w}-${rec.l}${rec.t ? `-${rec.t}` : ''} and ${nth(place)} in the league`
    say('press', `Halfway through. Give me one word for this team.`)
    say('oc', rec.w >= rec.l ? `"Hungry." Write that down.` : `"Unfinished." And spell it right.`)
    say('owner', place <= 4 ? 'Top four at the turn. Stay there.' : 'The second half is where coaches earn their keep.')
  } else if (won) {
    headline = last.text
    say('oc', `Good room this week. ${first(qb)} was first in the building every morning.`)
    say('dc', `${opp.city} ${opp.pass >= opp.run ? 'will throw it all day' : 'wants to run it down our throats'}. We'll be waiting.`)
    say('press', `Was last week the real ${me.name}, or the best day you'll have all year?`)
  } else {
    headline = last ? last.text : `${me.name} travel to face the ${opp.name}`
    say('owner', 'One bad week is a bad week. Two is a habit. Don\'t make it a habit.')
    say('oc', `${first(qb)} wants the ball early. I'd say yes.`)
    say('dc', `We missed tackles. That stops now.`)
  }

  const strong = opp.def >= 4 ? `Their defense is the best part of them, led by ${theirs.def[5].name}. Take what's short.`
    : opp.pass >= 4 ? `${theirs.off[0].name} throws it well. Umbrella and Four Across take away the deep ball.`
      : opp.run >= 4 ? `${theirs.off[1].name} is a load. Stonewall on early downs.`
        : `No single strength. Mix your calls and they will crack.`
  return { tag, headline, lines, scout: `${opp.city} ${opp.name}. ${strong}`, goal: goalFor(s), rivalry, opp: opp.id }
}
const nth = n => ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'][n - 1] || `${n}th`

// ---- after the whistle
function addBox(to, from) {
  for (const k in from.p) to.p[k] += from.p[k]
  for (const part of ['r', 'c', 'd']) for (const i in from[part]) { const a = to[part][i] || (to[part][i] = [0, 0, 0]); from[part][i].forEach((v, j) => { a[j] += v }) }
}

/**
 * Call before rules.finishWeek, with the finished match (team 0 is the person). Updates trust, streak, totals and the story log.
 * Returns { headline, goal, met, trust: change }.
 */
export function afterGame(s, career, m, star) {
  const me = teamOf(s.team), opp = teamOf(m.teams[1]), mine = m.score[0], theirs = m.score[1]
  const won = mine > theirs, lost = mine < theirs, rivalry = opp.id === s.rival, playoff = s.week >= 7
  const goal = goalFor(s), met = goalMet(goal, m)
  let change = (won ? 6 : lost ? -5 : 0) + (met ? 8 : 0) + (won && rivalry ? 6 : 0) + (won && playoff ? 8 : 0) + (won && s.week === 8 ? 14 : 0)
  const before = career.trust
  career.trust = clamp(career.trust + change, 0, 100)
  change = career.trust - before
  s.streak = won ? Math.max(1, (s.streak || 0) + 1) : lost ? Math.min(-1, (s.streak || 0) - 1) : 0
  if (m.box) addBox(s.totals, m.box[0])
  const hero = star && star.team === 0 ? star.name : roster(s.team).off[0].name
  const gap = Math.abs(mine - theirs)
  const headline = s.week === 8 ? (won ? `Crowned! ${me.city} win it all, ${mine}-${theirs}` : `So close: ${opp.name} take the Crown, ${theirs}-${mine}`)
    : s.week === 7 ? (won ? `${me.name} are going to the Crown Game` : `Season ends one step short for the ${me.name}`)
      : won ? (gap >= 14 ? `${me.name} run riot: ${mine}-${theirs} over ${opp.city}` : gap <= 3 ? `${hero} and the ${me.name} survive ${opp.city}, ${mine}-${theirs}` : `${hero} leads ${me.name} past the ${opp.name}, ${mine}-${theirs}`)
        : lost ? (gap >= 14 ? `A long afternoon: ${opp.name} ${theirs}, ${me.name} ${mine}` : `${me.name} fall short against ${opp.city}, ${theirs}-${mine}`)
          : `Honours even: ${me.name} ${mine}, ${opp.name} ${theirs}`
  s.log.push({ week: s.week, text: headline, won, met })
  return { headline, goal, met, trust: change }
}

/** Call once the season is done: files it in the career and works out what the offseason gives. Returns the summary. */
export function closeSeason(s, career) {
  const row = standings(s), rec = row.find(r => r.id === s.team), place = row.findIndex(r => r.id === s.team) + 1
  const champion = s.champion === s.team, playoffs = place <= 4
  const squad = roster(s.team), t = s.totals || newBox()
  const best = Object.entries(t.c).concat(Object.entries(t.r)).sort((a, b) => b[1][1] - a[1][1])[0]
  const mvp = !best || t.p.yds >= best[1][1] * 1.6 ? `${squad.off[0].name}: ${t.p.yds} passing yards, ${t.p.td} touchdowns` : `${squad.off[best[0]].name}: ${best[1][1]} yards, ${best[1][2]} touchdowns`
  const points = 1 + (career.trust >= 70 ? 1 : 0) + (champion ? 1 : 0)
  const awards = [`Club MVP: ${mvp}`]
  if (champion || career.trust >= 80) awards.push('Coach of the Year: you')
  const d = Object.entries(t.d).sort((a, b) => (b[1][0] + b[1][1] * 3 + b[1][2] * 5) - (a[1][0] + a[1][1] * 3 + a[1][2] * 5))[0]
  if (d) awards.push(`Defender of the year: ${squad.def[d[0]].name}, ${d[1][0]} tackles, ${d[1][1]} sacks, ${d[1][2]} interceptions`)
  const word = champion ? `The Crown is in ${teamOf(s.team).city}. Vale has already ordered the banner.`
    : playoffs ? 'A playoff year. Vale wants more, and so does the room.'
      : career.trust < 30 ? 'Vale gives you one more year. She does not say it twice.' : 'No playoffs. The work starts again tomorrow.'
  career.history.push({ year: s.year || career.year, team: s.team, w: rec.w, l: rec.l, t: rec.t, place, playoffs, champion })
  career.points = points
  s.closed = true
  return { awards, word, points, champion, place, record: `${rec.w}-${rec.l}${rec.t ? `-${rec.t}` : ''}` }
}

/** Spends an offseason point. Returns false when that part of the team can't get any better. */
export function upgrade(career, team, key) {
  if (career.points <= 0 || teamOf(team)[key] + career.boosts[key] >= 6) return false
  career.boosts[key]++; career.points--
  return true
}
export const UPGRADES = {
  run: { name: 'Draft a runner', note: 'Run +1 for good' },
  pass: { name: 'Sign a receiver', note: 'Pass +1 for good' },
  def: { name: 'Rebuild the defense', note: 'Defense +1 for good' },
}
