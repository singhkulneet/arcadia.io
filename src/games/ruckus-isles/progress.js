// Stars, scores, achievements and daily challenges, all read from the save. See "Progress" in INTERFACES.md.
const GRADES = ['Fun', 'Hard', 'Brutal']
const chimes = d => Object.values(d.chimes || {}).reduce((n, v) => n + v, 0)
const stars = d => (d.best || []).reduce((n, g) => n + GRADES.indexOf(g) + 1, 0)
export default {
  stars: { max: 48, of: stars, text: 'Win each of the 16 Isle Tour matches: 1 star on Fun, 2 on Hard, 3 on Brutal.' },
  scores: [{ id: 'tour', label: 'Tour matches won', of: d => d.tour }, { id: 'rush', label: 'Most echoes scattered in one Echo rush', of: d => d.rush || 0 }, { id: 'chimes', label: 'Chime run points, three courses together', of: chimes }],
  stats: [{ id: 'fights', label: 'Matches played', of: d => d.fights }, { id: 'wins', label: 'Matches won', of: d => d.wins }, { id: 'kos', label: 'Knockouts', of: d => d.kos }],
  goals: [
    { id: 'first', title: 'Island hopper', text: 'Win a match', of: d => d.wins, goal: 1 },
    { id: 'half', title: 'Halfway round', text: 'Win 5 tour matches', of: d => d.tour, goal: 5 },
    { id: 'tour', title: 'Champion of the Isles', text: 'Win the Ruckus: 10 tour matches', of: d => d.tour, goal: 10 },
    { id: 'hush', title: 'The isles ring again', text: 'Finish the story: all 16 tour matches', of: d => d.tour, goal: 16 },
    { id: 'kos', title: 'Splash zone', text: 'Knock out 50 fighters', of: d => d.kos, goal: 50 },
    { id: 'kos2', title: 'Weather system', text: 'Knock out 250 fighters', of: d => d.kos, goal: 250 },
    { id: 'stars', title: 'Constellation', text: 'Earn 20 stars', of: stars, goal: 20 },
    { id: 'chimes', title: 'Bell ringer', text: 'Finish all three chime runs', of: d => Object.keys(d.chimes || {}).length, goal: 3 },
    { id: 'chimes2', title: 'Perfect pitch', text: 'Score 21,000 points across the chime runs', of: chimes, goal: 21000 },
    { id: 'rush', title: 'Echo chamber', text: 'Scatter 25 echoes in one Echo rush', of: d => d.rush || 0, goal: 25 },
  ],
  daily: [{ id: 'kos', text: 'Knock out 8 fighters', of: d => d.kos, goal: 8 }, { id: 'win3', text: 'Win 3 matches', of: d => d.wins, goal: 3 }],
}
