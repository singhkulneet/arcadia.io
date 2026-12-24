// Stars, scores, achievements and daily challenges, all read from the save. See "Progress" in INTERFACES.md.
const waves = d => Object.values(d.waves || {}), best = d => Math.max(0, ...waves(d))
export default {
  stars: { max: 12, of: d => waves(d).reduce((n, w) => n + [3, 6, 10].filter(x => w >= x).length, 0), text: 'Night watch, in each of the 4 arenas: reach wave 3, wave 6 and wave 10.' },
  scores: [{ id: 'wave', label: 'Best night watch wave', of: best }, { id: 'score', label: 'Best night watch score', of: d => d.score }],
  stats: [{ id: 'matches', label: 'Duels fought', of: d => d.matches }, { id: 'wins', label: 'Duels won', of: d => d.wins }, { id: 'knockouts', label: 'Knockouts', of: d => d.knockouts }],
  goals: [
    { id: 'first', title: 'Lamplit', text: 'Win a duel against the computer', of: d => d.wins, goal: 1 },
    { id: 'wins', title: 'Quarrelsome', text: 'Win 15 duels', of: d => d.wins, goal: 15 },
    { id: 'kos', title: 'Straight flight', text: 'Score 50 knockouts', of: d => d.knockouts, goal: 50 },
    { id: 'wave', title: 'Night shift', text: 'Reach night watch wave 6', of: best, goal: 6 },
    { id: 'dawn', title: 'Until dawn', text: 'Reach night watch wave 12', of: best, goal: 12 },
  ],
  daily: [{ id: 'kos', text: 'Score 8 knockouts', of: d => d.knockouts, goal: 8 }, { id: 'wins', text: 'Win 2 duels', of: d => d.wins, goal: 2 }],
}
