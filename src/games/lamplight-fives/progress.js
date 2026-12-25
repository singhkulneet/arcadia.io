// What the arcade's records, achievements and daily challenges read from the save.
const c = d => (d && d.career) || {}
const n = key => d => c(d)[key] || 0

export default {
  stars: { max: 9, of: d => Math.min(3, Math.floor((c(d).wins || 0) / 3)) + Math.min(3, c(d).hardWins || 0) + Math.min(3, (c(d).titles || 0) * 2 + (c(d).cups || 0)), text: 'Win matches, win on Hard or above, and lift the league or the Copper Kettle' },
  scores: [
    { id: 'best-margin', label: 'Biggest win', of: n('bestMargin') },
    { id: 'best-goals', label: 'Most goals in a match', of: n('bestGoals') },
    { id: 'best-streak', label: 'Longest winning run', of: n('bestStreak') },
  ],
  stats: [
    { id: 'games', label: 'Matches played', of: n('games') },
    { id: 'wins', label: 'Matches won', of: n('wins') },
    { id: 'goals', label: 'Goals scored', of: n('goals') },
    { id: 'tackles', label: 'Tackles won', of: n('tackles') },
    { id: 'clean', label: 'Clean sheets', of: n('clean') },
    { id: 'titles', label: 'League titles', of: n('titles') },
    { id: 'cups', label: 'Copper Kettles', of: n('cups') },
    { id: 'targets', label: 'Nightly targets met', of: n('targets') },
    { id: 'derbies', label: 'Derbies won', of: n('derbies') },
  ],
  goals: [
    { id: 'first-win', title: 'Lights on', text: 'Win a match', of: n('wins'), goal: 1 },
    { id: 'hat-trick', title: 'Three of a kind', text: 'Score a hat-trick with one player', of: n('hatTricks'), goal: 1 },
    { id: 'range', title: 'From the street', text: 'Score 5 goals from long range', of: n('longGoals'), goal: 5 },
    { id: 'wall', title: 'Nothing gets past', text: 'Keep 5 clean sheets', of: n('clean'), goal: 5 },
    { id: 'thief', title: 'Pickpocket', text: 'Win 50 tackles', of: n('tackles'), goal: 50 },
    { id: 'late', title: 'Last bulb burning', text: 'Score in the last 15 seconds or in next-goal-wins', of: n('lateGoals'), goal: 1 },
    { id: 'run', title: 'On a roll', text: 'Win 5 matches in a row', of: n('bestStreak'), goal: 5 },
    { id: 'fifty', title: 'Half a hundred', text: 'Score 50 goals', of: n('goals'), goal: 50 },
    { id: 'header', title: 'Up highest', text: 'Score 3 headers', of: n('headers'), goal: 3 },
    { id: 'volley', title: 'Before it drops', text: 'Score 3 volleys', of: n('volleys'), goal: 3 },
    { id: 'curl', title: 'Round the corner', text: 'Score 5 curled shots', of: n('curlers'), goal: 5 },
    { id: 'feet', title: 'Quick feet', text: 'Beat 10 tackles with a skill move', of: n('skills'), goal: 10 },
    { id: 'derby', title: 'Bragging rights', text: 'Win a derby against your rival', of: n('derbies'), goal: 1 },
    { id: 'targets', title: 'As instructed', text: 'Meet 10 nightly targets in the league', of: n('targets'), goal: 10 },
    { id: 'kettle', title: 'Put the kettle on', text: 'Win the Copper Kettle', of: n('cups'), goal: 1 },
    { id: 'champ', title: 'Lamplight champions', text: 'Win the league', of: n('titles'), goal: 1 },
  ],
  daily: [
    { id: 'd-win', text: 'Win a five-a-side match', of: n('wins'), goal: 1 },
    { id: 'd-goals', text: 'Score 5 goals', of: n('goals'), goal: 5 },
    { id: 'd-tackles', text: 'Win 6 tackles', of: n('tackles'), goal: 6 },
    { id: 'd-clean', text: 'Keep a clean sheet', of: n('clean'), goal: 1 },
  ],
}
