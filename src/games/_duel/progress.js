// Shared by the two-player duel games: progress against the computer.
const beat = (d, from) => (d.cpuWins || []).slice(from).reduce((a, b) => a + b, 0)
export const duelProgress = (names = []) => ({
  stars: { max: 3, of: d => (d.cpuWins || []).filter(Boolean).length, text: 'Beat the computer on Fun, Hard and Brutal.' },
  scores: [{ id: 'streak', label: 'Most wins in a row', of: d => d.best }],
  stats: [{ id: 'wins', label: 'Wins against the computer', of: d => beat(d, 0) }, { id: 'losses', label: 'Losses', of: d => d.cpuLosses }, { id: 'friends', label: 'Two-player matches', of: d => d.friendMatches }],
  goals: [
    { id: 'first', title: names[0] || 'Warmed up', text: 'Beat the computer', of: d => beat(d, 0), goal: 1 },
    { id: 'hard', title: names[1] || 'Steady hand', text: 'Beat it on Hard or above', of: d => beat(d, 1), goal: 1 },
    { id: 'brutal', title: names[2] || 'Machine breaker', text: 'Beat it on Brutal', of: d => beat(d, 2), goal: 1 },
    { id: 'streak', title: names[3] || 'On a roll', text: 'Win 5 in a row', of: d => d.best, goal: 5 },
  ],
  daily: [{ id: 'win2', text: 'Beat the computer twice', of: d => beat(d, 0), goal: 2 }],
})
