// The story of a season: who is in the building, what is said in the locker room, what the coach asks for each night,
// and what the papers print afterwards. Plain data and pure functions; the screens draw it and index.js acts on it.
// Every person, paper and place here is made up.
import { TEAMS, RIVALS, teamById, roster, overall, seeded, RATING_NAMES } from './data.js'
import { nextGame, standings, schedule, seasonBoosts } from './season.js'

// Each club's assistant coach, who does most of the talking, and the general manager upstairs.
const STAFF = {
  beacons: ['Marguerite Oyelaran', 'Desmond Achterberg'], forge: ['Tobias Wren-Castillo', 'Ingrid Maddox'],
  otters: ['Philippa Nakagawa', 'Lowell Brandt'], owls: ['Cornelius Adeyemi', 'Saskia Voll'],
  scorpions: ['Renata Quillfeather', 'Augustin Pell'], yetis: ['Halvard Osei', 'Beatrix Lund'],
  mantas: ['Soledad Itzel', 'Fitzgerald Okafor'], badgers: ['Winifred Tam', 'Edmund Kessler'],
}
// Why each club cannot stand its rival. Rivalry nights are worth an extra training point.
const GRUDGE = {
  beacons: 'Cinder Falls built its mills with Port Ellery coal and has never said thank you.',
  forge: 'Port Ellery calls us the smoke up the river. We call them the team we beat.',
  otters: 'Neon Bay took our arena sponsor, our best scout and our parade route.',
  mantas: 'Glasswater thinks passing the ball forty times makes them clever.',
  owls: 'Ashcombe has played us every winter for sixty years and counts every one.',
  badgers: 'Marrowgate turned the lights off on us in the old final. Nobody here forgot.',
  scorpions: 'Northpine beat us in the snow once and has sold the poster ever since.',
  yetis: 'Red Mesa runs. That is all they do. They ran out of our building with the cup once.',
}
const STYLE = {
  thr: 'They live behind the arc. Get a hand up on every shooter and make them put it on the floor.',
  ins: 'They pound it inside. Keep a body on their bigs and make them finish over the top of you.',
  pas: 'They move the ball until somebody falls asleep. Stay with your man and jump the lazy pass.',
  def: 'They guard. Points will be hard, so do not waste a possession on a bad shot.',
  spd: 'They run after every miss. Get back, and make them play in the half court.',
  reb: 'They own the glass. One shot and out: everybody rebounds tonight.',
  dnk: 'They want to play above the rim. Stay between your man and the basket and take away the lob.',
  mid: 'They are happy to shoot from fifteen feet all night. Crowd the elbows.',
}

export const rivalOf = team => RIVALS[team]

/** The people a season's story is about. */
export function cast(season) {
  const t = TEAMS.findIndex(x => x.id === season.team), list = roster(season.team, season.boosts)
  const rival = teamById(RIVALS[season.team]), rt = TEAMS.indexOf(rival)
  const [asst, gm] = STAFF[season.team]
  return {
    team: teamById(season.team), asst, gm,
    cap: list[t % 5],        // the side's star
    vet: list[t % 5 === 4 ? 3 : 4], // the big man who has seen it all
    rook: list[5],           // first off the bench
    rival, rivalStar: roster(rival.id)[rt % 5],
  }
}

export const starOf = (teamId, boosts) => roster(teamId, boosts)[TEAMS.findIndex(x => x.id === teamId) % 5]

const full = p => `${p.first} ${p.last}`
const total = season => (TEAMS.length - 1) * season.rounds
const inPlayoffs = season => !!(season.playoffs && season.playoffs.games.some(g => g.includes(season.team)))

/** Fills in names. {cap} is the star's full name, {cap.last} just the surname. */
function fill(text, season) {
  const c = cast(season)
  const words = {
    team: c.team.name, city: c.team.city, arena: c.team.arena, asst: c.asst, gm: c.gm, rival: c.rival.name, rivalCity: c.rival.city,
    cap: full(c.cap), 'cap.last': c.cap.last, vet: full(c.vet), 'vet.last': c.vet.last, rook: full(c.rook), 'rook.first': c.rook.first, 'rook.last': c.rook.last,
    rivalStar: full(c.rivalStar), 'rivalStar.last': c.rivalStar.last, year: String(season.year),
    last: season.last ? `${season.last.mine} to ${season.last.theirs}` : '', opp: season.last ? teamById(season.last.opp).name : '',
  }
  return text.replace(/\{([\w.]+)\}/g, (m, k) => words[k] ?? m)
}

// ---- scenes: short conversations at the turning points of a season.
// who: asst, gm, cap, vet, rook, rivalStar, press or you. `pick` gives the coach a decision with a lasting effect.
const SCENES = {
  open: { title: 'Day one', lines: [
    ['gm', 'Welcome to {city}, Coach. I will be plain: this town has not seen a title, and the board is tired of waiting.'],
    ['gm', 'Make the top four and you have a job next year. Win the thing and they will name a street after you.'],
    ['asst', 'Ignore the speech, he gives it to everyone. I am {asst}, your assistant. The room is better than the table says.'],
    ['asst', '{cap} is the best player you have. {vet.last} holds the middle together. And the kid, {rook.last}, thinks he should be starting.'],
    ['cap', 'Just tell us how you want to play, Coach. We will run through a wall. Most of us.'],
  ] },
  open2champ: { title: 'Year {year}: the target', lines: [
    ['asst', 'New banner looks good up there. Enjoy it for one more minute, because every side in this league spent the summer getting better to beat us.'],
    ['gm', 'The board would like another one. They have already ordered the frame.'],
    ['cap', 'Last year we were hungry. This year we find out if we are any good when we are full.'],
  ] },
  open2close: { title: 'Year {year}: unfinished', lines: [
    ['asst', 'I watched the last game again this summer. Twice. Do not do that to yourself, Coach.'],
    ['cap', 'We were close enough to touch it. Nobody in that room wants to feel that again.'],
    ['gm', 'The rest of the league has improved. I trust we have as well.'],
  ] },
  open2low: { title: 'Year {year}: prove it', lines: [
    ['gm', 'I defended you to the board, Coach. I would rather not have to do it twice.'],
    ['asst', 'Everybody else got better over the summer. So did we: look at the training sheet. Now we show it.'],
    ['vet', 'I have been on worse teams than last year\'s that went all the way. It turns quickly in this league.'],
  ] },
  first: { title: 'One down', win: [
    ['asst', '{last} over the {opp}. That is one. Nobody hangs a banner for one, but it beats the alternative.'],
    ['rook', 'Did you see the crowd, Coach? I have never heard a building do that.'],
    ['vet', 'Wait until we lose two in a row, kid. Same building, different noise.'],
  ], lose: [
    ['asst', '{last}. Not the start we drew up. The good news is the season is long and the film is short.'],
    ['cap', 'That one is on me. I will be better.'],
    ['vet', 'It is on all of us. Nobody panics in week one.'],
  ] },
  rookie: { title: 'The kid knocks', lines: [
    ['rook', 'Coach, you got a second? I can help this team more than I am. Give me something to work on and I will live in the gym.'],
    ['asst', 'He means it. He was here before the cleaners this morning.'],
  ], pick: [
    { label: 'Stay late and fix his jump shot', note: '{rook.last}: +3 Three, +2 Mid-range', effect: { who: 'rook', add: { thr: 3, mid: 2 } }, reply: ['rook', 'Five hundred makes before I go home. Every night. You will see.'] },
    { label: 'Make him guard {cap.last} every practice', note: '{rook.last}: +3 Defence, +2 Steals', effect: { who: 'rook', add: { def: 3, stl: 2 } }, reply: ['cap', 'He is going to hate me by Friday. Good. He will thank me in the playoffs.'] },
    { label: 'Tell him to wait his turn', note: '+2 training points to spend anywhere', effect: { points: 2 }, reply: ['rook', 'Yes, Coach. ... I will be ready when you call.'] },
  ] },
  rivalPre: { title: 'Rivalry night', lines: [
    ['asst', 'The {rival} next. {grudge}'],
    ['press', '{rivalStar}, asked about the {team} this morning: "Who? Oh. Them. We circle bigger games than that."'],
    ['cap', 'Pin that up in the locker room. Actually, do not. I already memorised it.'],
    ['asst', 'Win this one and the whole town trains a little harder. There is an extra training point in it.'],
  ] },
  rivalWon: { title: 'Bragging rights', lines: [
    ['press', '{team} {last} over the {rival}. {rivalStar.last} left without speaking to reporters.'],
    ['cap', 'I heard he circled a bigger game. Hope it goes better for him.'],
    ['gm', 'The owner rang me four times during the fourth quarter. He would like you to know he is pleased.'],
  ] },
  rivalLost: { title: 'A long bus home', lines: [
    ['press', '{rivalStar}, after the {rival} won {last}: "Like I said. Bigger games."'],
    ['vet', 'Let him talk. This league is small. We will see them again.'],
    ['asst', 'Burn the film or study it, your choice. I would study it.'],
  ] },
  streak: { title: 'Rolling', lines: [
    ['press', 'Three straight for the {team}, and {city} has noticed: {arena} is sold out for the rest of the month.'],
    ['rook', 'A man at the bakery would not let me pay this morning.'],
    ['vet', 'Take the bread. It stops the day you lose.'],
    ['asst', 'He is right. Same work tomorrow. Winning streaks end the day a team starts admiring them.'],
  ] },
  skid: { title: 'Doors closed', lines: [
    ['asst', 'Three losses running. The players have asked for the room, Coach. I would let them have it.'],
    ['cap', 'Nobody in here is pointing at anybody. I have missed shots I make in my sleep. {vet.last} has played on one ankle for a fortnight.'],
    ['vet', 'We are not a bad team. We are a good team playing scared. Next game, first five minutes, we hit somebody.'],
    ['gm', 'The board has asked me for my thoughts on the coaching. I told them to ask me again after the next game.'],
  ] },
  mid: { title: 'Halfway', top: [
    ['gm', 'Halfway, and in the top four. I have been asked to pass on the board\'s cautious optimism.'],
    ['asst', 'That is the nicest thing he has ever said. One problem: {cap.last} is carrying a sore knee and will not tell you.'],
  ], low: [
    ['gm', 'Halfway, and outside the top four. The board notices where the line is drawn, Coach.'],
    ['asst', 'We are closer than the table says. One problem: {cap.last} is carrying a sore knee and will not tell you.'],
  ], pick: [
    { label: 'Rest him in practice, keep him fresh', note: '{cap.last}: +3 Speed, +2 Dunk', effect: { who: 'cap', add: { spd: 3, dnk: 2 } }, reply: ['cap', 'I hate sitting. ... But my legs have not felt like this since October.'] },
    { label: 'Let him play through it and lead', note: 'All five starters: +1 Defence, +1 Rebounds', effect: { who: 'starters', add: { def: 1, reb: 1 } }, reply: ['vet', 'If he is out there on one leg, nobody else gets to be tired. Message received.'] },
    { label: 'Give his practice minutes to the bench', note: 'All three reserves: +2 Inside, +2 Mid-range', effect: { who: 'bench', add: { ins: 2, mid: 2 } }, reply: ['rook', 'First team reps? Say less, Coach.'] },
  ] },
  clinch: { title: 'Playoff bound', lines: [
    ['press', 'The {team} are in the Northline playoffs. Semi-final tickets at {arena} went in eleven minutes.'],
    ['gm', 'You have your job next year, Coach. I never doubted it. Do not ask {asst} what I said in March.'],
    ['cap', 'Top four was the board\'s goal. It was never ours. Two more wins.'],
  ] },
  missed: { title: 'Outside looking in', lines: [
    ['press', 'No playoffs in {city}. The {team} finish outside the top four.'],
    ['vet', 'I have cleaned out a locker in spring before. It never gets easier, and it never lasts. We go again.'],
    ['asst', 'Keep the training we did. It carries over. Next year starts today.'],
  ] },
  finalPre: { title: 'The Northline final', lines: [
    ['asst', 'One game. Forty-odd people in this building have waited their whole working lives for it.'],
    ['vet', 'I have played a long time and never been here. Whatever happens, thank you for that, Coach.'],
    ['rook', 'So we just win, right? That is the plan?'],
    ['cap', 'That is the plan, kid.'],
  ] },
  champion: { title: 'Champions', lines: [
    ['press', 'THE {team} ARE NORTHLINE CHAMPIONS. {city} has not slept and does not intend to.'],
    ['vet', 'I am going to sit here on this bench until somebody turns the lights off.'],
    ['rook', 'Is it always like this?'],
    ['cap', 'No. That is why you remember it.'],
    ['gm', 'About that street, Coach. The council meets on Tuesday.'],
  ] },
  championAgain: { title: 'Champions again', lines: [
    ['press', 'Back to back. The {team} keep the Northline title in {city}, and the league keeps looking for an answer.'],
    ['cap', 'The first one, people said the league was down. Nobody is saying it now.'],
    ['asst', 'They are going to start calling this a dynasty. Try to look surprised.'],
  ] },
  runnerup: { title: 'One short', lines: [
    ['press', 'The {team} fall in the final. A season nobody in {city} expected ends one game early.'],
    ['cap', 'Remember this. All summer. Every one of you.'],
    ['asst', 'A year ago they would have taken this and said thank you. It hurts because they are good now. That is your doing.'],
  ] },
  semiOut: { title: 'Out in the semi-final', lines: [
    ['press', 'The {team} go out in the semi-final.'],
    ['vet', 'We got a look at how far it is from here to there. It is not far.'],
    ['gm', 'The board considers the season a success. I consider it a start.'],
  ] },
}

/** The conversation due now, or null. Each is seen once; `season.beats` remembers. */
export function pending(season) {
  const seen = season.beats || {}, y = season.year || 1, n = season.played || 0, last = season.last
  const due = (key, id = `y${y}:${key}`) => !seen[id] && id
  let id, key, part = 'lines'
  const pickScene = (k, i, p) => { if (!id && i) { id = i; key = k; if (p) part = p } }
  if (season.champion) {
    const made = season.made
    if (season.champion === season.team) pickScene((season.titles || 0) > 0 ? 'championAgain' : 'champion', due('end'))
    else if (made === 'final') pickScene('runnerup', due('end'))
    else if (made === 'semi') pickScene('semiOut', due('end'))
    else pickScene('missed', due('end'))
  } else if (n === 0) {
    const before = season.before
    pickScene(y === 1 || !before ? 'open' : before === 'champion' ? 'open2champ' : before === 'final' || before === 'semi' ? 'open2close' : 'open2low', due('open'))
  } else {
    if (last && last.rival && n === last.n) pickScene(last.won ? 'rivalWon' : 'rivalLost', due(`rival${n}`))
    if (n === 1 && y === 1 && last) pickScene('first', due('first'), last.won ? 'win' : 'lose')
    if ((season.streak || 0) >= 3) pickScene('streak', due('streak'))
    if ((season.streak || 0) <= -3) pickScene('skid', due('skid'))
    if (n >= 2 && y === 1 && season.phase === 'league') pickScene('rookie', due('rookie', 'rookie'))
    if (season.phase === 'league' && n === Math.ceil(total(season) / 2)) pickScene('mid', due('mid'), standings(season).slice(0, 4).some(t => t.id === season.team) ? 'top' : 'low')
    if (season.phase === 'semi' && inPlayoffs(season)) pickScene('clinch', due('clinch'))
    if (season.phase === 'final' && inPlayoffs(season)) pickScene('finalPre', due('final'))
    const game = nextGame(season)
    if (game && season.phase === 'league' && game.includes(RIVALS[season.team])) pickScene('rivalPre', due('rivalPre'))
  }
  if (!id) return null
  const scene = SCENES[key], c = cast(season)
  const speaker = who => who === 'press' ? 'The Northline Wire' : who === 'asst' ? `${c.asst}, assistant coach` : who === 'gm' ? `${c.gm}, general manager` : who === 'rivalStar' ? full(c.rivalStar) : full(c[who])
  const say = ([who, text]) => ({ who: speaker(who), press: who === 'press', text: fill(text.replace('{grudge}', GRUDGE[season.team]), season) })
  return {
    id, key, title: fill(scene.title, season),
    lines: (scene[part] || scene.lines).map(say),
    choices: (scene.pick || []).map(p => ({ label: fill(p.label, season), note: fill(p.note, season), effect: p.effect, reply: say(p.reply) })),
  }
}

/** Marks a conversation as had and applies the coach's decision, if there was one. */
export function resolve(season, scene, choice) {
  season.beats = season.beats || {}
  season.beats[scene.id] = 1
  const e = choice && choice.effect
  if (!e) return
  if (e.points) season.points += e.points
  if (e.add) {
    const c = cast(season), list = roster(season.team)
    const who = e.who === 'starters' ? list.slice(0, 5) : e.who === 'bench' ? list.slice(5) : [c[e.who]]
    for (const p of who) {
      const b = season.boosts[p.id] || (season.boosts[p.id] = {})
      for (const k in e.add) b[k] = (b[k] || 0) + e.add[k]
    }
  }
}

// ---- the coach's goals for a game: three a night, a training point each.
const sum = (sim, team, key) => sim.all[team].reduce((n, p) => n + p.stats[key], 0)
const GOALS = {
  margin: { text: n => `Win by ${n} or more`, n: m => Math.max(3, Math.round(m * 0.6)), value: sim => sim.score[0] - sim.score[1] },
  hold: { text: (n, c) => `Hold the ${c.opp.name} to ${n} points or fewer`, n: m => Math.round(m * 4.4), value: sim => sim.score[1], under: true },
  threes: { text: n => `Make ${n} threes`, n: m => Math.max(2, Math.round(m * 0.42)), value: sim => sum(sim, 0, 'tpm') },
  assists: { text: n => `Hand out ${n} assists`, n: m => Math.max(3, Math.round(m * 0.7)), value: sim => sum(sim, 0, 'ast') },
  star: { text: (n, c) => `Get ${c.cap.last} ${n} points`, n: m => Math.max(6, Math.round(m * 1.1)), value: (sim, c) => (sim.all[0].find(p => p.def.id === c.cap.id) || { stats: { pts: 0 } }).stats.pts },
  stops: { text: n => `Come up with ${n} steals and blocks`, n: m => Math.max(2, Math.round(m * 0.38)), value: sim => sum(sim, 0, 'stl') + sum(sim, 0, 'blk') },
  boards: { text: () => 'Win the rebounds', n: () => 1, value: sim => sum(sim, 0, 'reb') - sum(sim, 1, 'reb') },
  dunks: { text: n => `Throw down ${n} dunks`, n: m => Math.max(1, Math.round(m * 0.2)), value: sim => sum(sim, 0, 'dnk') },
  bench: { text: (n, c) => `Get ${n} points from the bench`, n: m => Math.max(4, Math.round(m * 0.6)), value: sim => sim.all[0].filter(p => p.def.slot > 4).reduce((s, p) => s + p.stats.pts, 0) },
  care: { text: n => `Turn it over ${n} times at most`, n: m => Math.max(2, Math.round(m * 0.35)), value: sim => sum(sim, 0, 'tov'), under: true },
}
// What each kind of opponent makes the coach ask for.
const ASK = { thr: 'hold', ins: 'boards', pas: 'stops', def: 'care', spd: 'hold', reb: 'boards', dnk: 'stops', mid: 'threes' }

/** Tonight's three goals. `minutes` is the length of a quarter. The same game always gives the same goals. */
export function goalsFor(season, minutes) {
  const game = nextGame(season)
  if (!game) return []
  const opp = teamById(game[0] === season.team ? game[1] : game[0]), c = { ...cast(season), opp }
  const r = seeded(season.seed + (season.played || 0) * 37 + (season.year || 1) * 911)
  const keys = [ASK[opp.style]]
  const pool = Object.keys(GOALS).filter(k => k !== keys[0])
  while (keys.length < 3) keys.push(pool.splice(Math.floor(r() * pool.length), 1)[0])
  const m = minutes * 4
  return keys.map(key => { const g = GOALS[key], n = g.n(m); return { key, n, text: g.text(n, c) } })
}

/** How a finished (or running) game stands against the goals: [{ text, value, done }]. */
export function checkGoals(goals, sim, season) {
  const c = cast(season)
  return goals.map(goal => {
    const g = GOALS[goal.key], value = g.value(sim, c)
    return { text: goal.text, value, done: g.under ? value <= goal.n : value >= goal.n }
  })
}

// ---- before a game: what is at stake and who to watch.
export function briefing(season, minutes) {
  const game = nextGame(season)
  if (!game) return null
  const c = cast(season), home = game[0] === season.team, opp = teamById(home ? game[1] : game[0])
  const boosts = seasonBoosts(season), star = starOf(opp.id, boosts)
  const best = Object.keys(RATING_NAMES).sort((a, b) => star[b] - star[a]).slice(0, 2)
  const table = standings(season), place = id => table.findIndex(t => t.id === id) + 1, rec = id => `${season.table[id].w}-${season.table[id].l}`
  const rival = opp.id === RIVALS[season.team]
  const left = total(season) - season.week
  let stake
  if (season.phase === 'final') stake = `The Northline final. Win and ${c.team.city} has its title.`
  else if (season.phase === 'semi') stake = 'Semi-final. Win or go home.'
  else if (rival) stake = `Rivalry night. ${GRUDGE[season.team]}`
  else if (left <= 2 && place(season.team) >= 4 && place(season.team) <= 6) stake = `${left === 1 ? 'Last game' : 'Two games left'} and the playoff line runs right through us. This one decides the season.`
  else if (place(opp.id) === 1 && season.week > 1) stake = `They are top of the league at ${rec(opp.id)}. Beat them and everybody notices.`
  else if ((season.streak || 0) >= 2) stake = `${season.streak} wins in a row. Keep the run going.`
  else if ((season.streak || 0) <= -2) stake = `${-season.streak} losses in a row. It stops tonight.`
  else if (season.week === 0) stake = (season.year || 1) > 1 ? 'A new season. Everybody starts level.' : 'Opening night. Show the town what this team is.'
  else stake = `We are ${ordinal(place(season.team))} at ${rec(season.team)}; they are ${ordinal(place(opp.id))} at ${rec(opp.id)}.`
  return {
    label: season.phase === 'league' ? `Week ${season.week + 1} of ${schedule(season.rounds, season.seed).length}` : season.phase === 'semi' ? 'Semi-final' : 'The final',
    where: home ? `Home at ${c.team.arena}` : `Away at ${opp.arena}`, opp, rival, stake,
    scout: STYLE[opp.style],
    star: { name: full(star), pos: star.pos, overall: overall(star), best: best.map(k => `${RATING_NAMES[k]} ${star[k]}`) },
    by: c.asst,
    goals: goalsFor(season, minutes),
  }
}

const ordinal = n => `${n}${['th', 'st', 'nd', 'rd'][n % 10 < 4 && (n % 100 < 11 || n % 100 > 13) ? n % 10 : 0]}`

// ---- after a round: what the Northline Wire prints.
const WIN = ['{w} beat the {l} {a}-{b}', '{w} see off the {l}, {a}-{b}', '{w} take it {a}-{b} over the {l}']
const ROUT = ['{w} run the {l} out of the building, {a}-{b}', 'No contest: {w} {a}, {l} {b}']
const TIGHT = ['{w} edge the {l} {a}-{b}', '{w} survive the {l} by {m}, {a}-{b}', 'Down to the wire: {w} {a}, {l} {b}']

/** Headlines for the round just played, newest first. `results` are [{ a, b, sa, sb }], `box` the player's team's lines. */
export function headlines(season, results, box) {
  const r = seeded(season.seed + (season.played || 0) * 53 + 7), out = []
  const pick = list => list[Math.floor(r() * list.length)]
  const line = g => {
    const won = g.sa > g.sb, w = teamById(won ? g.a : g.b), l = teamById(won ? g.b : g.a), a = Math.max(g.sa, g.sb), b = Math.min(g.sa, g.sb), m = a - b
    return pick(m >= 12 ? ROUT : m <= 3 ? TIGHT : WIN).replace('{w}', w.name).replace('{l}', l.name).replace('{a}', a).replace('{b}', b).replace('{m}', m)
  }
  const mine = results.find(g => g.a === season.team || g.b === season.team)
  if (mine) {
    let text = line(mine)
    const top = (box || []).slice().sort((x, y) => y.pts - x.pts)[0]
    if (top && top.pts >= 6) { const p = roster(season.team).find(q => q.id === top.id); if (p) text += `. ${full(p)} scores ${top.pts}` }
    out.push(text + '.')
  }
  const others = results.filter(g => g !== mine)
  if (others.length) {
    // The biggest surprise elsewhere, then whoever leads.
    const shock = others.slice().sort((x, y) => Math.abs(y.sa - y.sb) - Math.abs(x.sa - x.sb))[0]
    out.push(line(shock) + '.')
  }
  if (season.champion) out.unshift(`The ${teamById(season.champion).name} are Northline champions.`)
  else if (season.phase === 'league') {
    const t = standings(season)
    out.push(`${teamById(t[0].id).name} lead the league at ${t[0].w}-${t[0].l}; ${teamById(t[3].id).name} hold the last playoff place.`)
  } else if (season.playoffs) out.push(`${season.phase === 'semi' ? 'Semi-finals' : 'The final'}: ${season.playoffs.games.map(g => g.map(id => teamById(id).name).join(' v ')).join(', ')}.`)
  return out
}

// ---- the end of a season: who takes the trophies home.
export function awards(season) {
  const list = roster(season.team, season.boosts)
  const rate = p => { const t = season.leaders[p.id]; return t && t.g ? (t.pts + t.reb * 0.8 + t.ast + t.stl * 1.5 + t.blk * 1.5) / t.g : 0 }
  const per = (p, k) => { const t = season.leaders[p.id]; return t && t.g ? (t[k] / t.g).toFixed(1) : '0.0' }
  const mine = list.slice().sort((a, b) => rate(b) - rate(a))[0]
  const table = standings(season), place = table.findIndex(t => t.id === season.team)
  const played = Object.values(season.leaders).some(t => t.g > 0)
  // The league's award goes to the best player on the best team, which may or may not be yours.
  const best = table[0].id === season.team || (place <= 1 && played) ? mine : starOf(table[0].id)
  const bestTeam = best === mine ? season.team : table[0].id
  const five = [mine, ...table.filter(t => t.id !== season.team).slice(0, 4).map(t => starOf(t.id))]
  return {
    teamMvp: played ? { name: full(mine), line: `${per(mine, 'pts')} points, ${per(mine, 'reb')} rebounds, ${per(mine, 'ast')} assists a game` } : null,
    mvp: { name: full(best), team: teamById(bestTeam).name, mine: best === mine },
    five: five.map((p, i) => ({ name: full(p), team: teamById(i === 0 ? season.team : table.filter(t => t.id !== season.team)[i - 1].id).name })),
    finish: season.champion === season.team ? 'champion' : season.made || 'league',
    record: `${season.table[season.team].w}-${season.table[season.team].l}`,
  }
}

export const FINISH = { champion: 'Champions', final: 'Lost the final', semi: 'Lost in the semi-final', league: 'Missed the playoffs' }
