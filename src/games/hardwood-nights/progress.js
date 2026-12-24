// What the arcade's records, achievements and daily challenges read from the save.
const c = d => (d && d.career) || {}
const n = key => d => c(d)[key] || 0

export default {
  stars: { max: 9, of: d => Math.min(3, Math.floor((c(d).wins || 0) / 3)) + Math.min(3, c(d).hardWins || 0) + Math.min(3, (c(d).titles || 0) * 2), text: 'Win games, win on Hard or above, and take the title' },
  scores: [
    { id: 'best-points', label: 'Most points by one player', of: n('bestPoints') },
    { id: 'best-margin', label: 'Biggest win', of: n('bestMargin') },
  ],
  stats: [
    { id: 'games', label: 'Games played', of: n('games') },
    { id: 'wins', label: 'Games won', of: n('wins') },
    { id: 'points', label: 'Points scored', of: n('points') },
    { id: 'threes', label: 'Threes made', of: n('threes') },
    { id: 'dunks', label: 'Dunks', of: n('dunks') },
    { id: 'titles', label: 'League titles', of: n('titles') },
  ],
  goals: [
    { id: 'first-win', title: 'First win', text: 'Win a game', of: n('wins'), goal: 1 },
    { id: 'poster', title: 'Above the rim', text: 'Throw down 10 dunks', of: n('dunks'), goal: 10 },
    { id: 'sniper', title: 'Downtown', text: 'Make 50 threes', of: n('threes'), goal: 50 },
    { id: 'clean', title: 'Pure release', text: 'Score 25 perfectly timed shots', of: n('perfect'), goal: 25 },
    { id: 'wall', title: 'Not in my house', text: 'Block 25 shots', of: n('blocks'), goal: 25 },
    { id: 'hot', title: 'Heater', text: 'Win 5 games in a row', of: n('bestStreak'), goal: 5 },
    { id: 'twenty', title: 'Twenty-piece', text: 'Score 20 with one player in a game', of: n('bestPoints'), goal: 20 },
    { id: 'champ', title: 'Northline champion', text: 'Win a season', of: n('titles'), goal: 1 },
  ],
  daily: [
    { id: 'd-win', text: 'Win a basketball game', of: n('wins'), goal: 1 },
    { id: 'd-threes', text: 'Make 6 threes', of: n('threes'), goal: 6 },
    { id: 'd-dunks', text: 'Throw down 3 dunks', of: n('dunks'), goal: 3 },
    { id: 'd-steals', text: 'Get 4 steals', of: n('steals'), goal: 4 },
  ],
}
