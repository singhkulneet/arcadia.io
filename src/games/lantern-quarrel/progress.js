// Stars, scores, achievements and daily challenges, all read from the save. See "Progress" in INTERFACES.md.
const waves = d => Object.values(d.waves || {}), best = d => Math.max(0, ...waves(d))
const story = d => Object.values(d.story || {}), sum = list => list.reduce((a, b) => a + b, 0)
export default {
  stars: { max: 63, of: d => sum(story(d)) + sum(waves(d).map(w => [3, 6, 10].filter(x => w >= x).length)), text: 'The Long Night: up to 3 on each of 15 stages. Night Watch: reach wave 3, 6 and 10 in each arena.' },
  scores: [{ id: 'wave', label: 'Best night watch wave', of: best }, { id: 'score', label: 'Best night watch score', of: d => d.score }],
  stats: [{ id: 'matches', label: 'Duels fought', of: d => d.matches }, { id: 'wins', label: 'Duels won', of: d => d.wins }, { id: 'knockouts', label: 'Knockouts', of: d => d.knockouts }],
  goals: [
    { id: 'belfry', title: 'The clock still runs', text: 'Finish the Belfry stages of The Long Night', of: d => story(d).length, goal: 3 },
    { id: 'toad', title: 'Toad in the kiln', text: 'Put out the Cinder Toad', of: d => (d.bosses || []).filter(b => b === 'toad').length, goal: 1 },
    { id: 'queen', title: 'Tired of mornings', text: 'Defeat the Snuffer Queen', of: d => (d.bosses || []).filter(b => b === 'queen').length, goal: 1 },
    { id: 'umbra', title: 'Dawn', text: 'Light the Unlit Moon', of: d => (d.bosses || []).filter(b => b === 'umbra').length, goal: 1 },
    { id: 'perfect', title: 'Every lantern lit', text: 'Earn all 45 stars in The Long Night', of: d => sum(story(d)), goal: 45 },
    { id: 'first', title: 'Lamplit', text: 'Win a duel against the computer', of: d => d.wins, goal: 1 },
    { id: 'wins', title: 'Quarrelsome', text: 'Win 15 duels', of: d => d.wins, goal: 15 },
    { id: 'kos', title: 'Straight flight', text: 'Score 50 knockouts', of: d => d.knockouts, goal: 50 },
    { id: 'wave', title: 'Night shift', text: 'Reach night watch wave 6', of: best, goal: 6 },
    { id: 'dawn', title: 'Until dawn', text: 'Reach night watch wave 12', of: best, goal: 12 },
  ],
  daily: [{ id: 'kos', text: 'Score 8 knockouts', of: d => d.knockouts, goal: 8 }, { id: 'wins', text: 'Win 2 duels', of: d => d.wins, goal: 2 }],
}
