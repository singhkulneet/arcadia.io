// Stars, scores, achievements and daily challenges, all read from the save. See "Progress" in INTERFACES.md.
const GRADES = ['Fun', 'Hard', 'Brutal']
const stars = d => (d.best || []).reduce((n, g) => n + GRADES.indexOf(g) + 1, 0)
export default {
  stars: { max: 48, of: stars, text: 'Win each of the 16 Isle Tour matches: 1 star on Fun, 2 on Hard, 3 on Brutal.' },
  scores: [{ id: 'tour', label: 'Tour matches won', of: d => d.tour }],
  stats: [{ id: 'fights', label: 'Matches played', of: d => d.fights }, { id: 'wins', label: 'Matches won', of: d => d.wins }, { id: 'kos', label: 'Knockouts', of: d => d.kos }],
  goals: [
    { id: 'first', title: 'Island hopper', text: 'Win a match', of: d => d.wins, goal: 1 },
    { id: 'half', title: 'Halfway round', text: 'Win 5 tour matches', of: d => d.tour, goal: 5 },
    { id: 'tour', title: 'Champion of the Isles', text: 'Win the Ruckus: 10 tour matches', of: d => d.tour, goal: 10 },
    { id: 'hush', title: 'The isles ring again', text: 'Finish the story: all 16 tour matches', of: d => d.tour, goal: 16 },
    { id: 'kos', title: 'Splash zone', text: 'Knock out 50 fighters', of: d => d.kos, goal: 50 },
    { id: 'kos2', title: 'Weather system', text: 'Knock out 250 fighters', of: d => d.kos, goal: 250 },
    { id: 'stars', title: 'Constellation', text: 'Earn 20 stars', of: stars, goal: 20 },
  ],
  daily: [{ id: 'kos', text: 'Knock out 8 fighters', of: d => d.kos, goal: 8 }, { id: 'win3', text: 'Win 3 matches', of: d => d.wins, goal: 3 }],
}
