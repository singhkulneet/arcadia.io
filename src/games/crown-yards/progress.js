// Stars, scores, achievements and daily challenges, all read from the save.
const n = key => d => (d.stats && d.stats[key]) || 0

export default {
  stars: { max: 12, of: d => Math.min(5, n('wins')(d)) + Math.min(3, n('titles')(d) * 3) + Math.min(2, n('shutouts')(d)) + (n('margin')(d) >= 14 ? 1 : 0) + (n('longFg')(d) >= 45 ? 1 : 0), text: 'Win games, take the Crown, shut a club out, win by 14 and hit a long field goal.' },
  scores: [{ id: 'margin', label: 'Biggest winning margin', of: n('margin') }, { id: 'longfg', label: 'Longest field goal (yards)', of: n('longFg') }],
  stats: [
    { id: 'games', label: 'Games played', of: n('games') }, { id: 'wins', label: 'Games won', of: n('wins') }, { id: 'tds', label: 'Touchdowns', of: n('tds') },
    { id: 'pass', label: 'Passing yards', of: n('passYds') }, { id: 'rush', label: 'Running yards', of: n('rushYds') }, { id: 'takeaways', label: 'Takeaways', of: n('takeaways') }, { id: 'titles', label: 'Crown Games won', of: n('titles') },
  ],
  goals: [
    { id: 'first', title: 'First win', text: 'Win a game', of: n('wins'), goal: 1 },
    { id: 'tds', title: 'End zone regular', text: 'Score 25 touchdowns', of: n('tds'), goal: 25 },
    { id: 'air', title: 'Air mail', text: 'Pass for 1000 yards', of: n('passYds'), goal: 1000 },
    { id: 'hands', title: 'Ball hawk', text: 'Take the ball away 10 times', of: n('takeaways'), goal: 10 },
    { id: 'long', title: 'Big boot', text: 'Kick a 50-yard field goal', of: n('longFg'), goal: 50 },
    { id: 'wall', title: 'Stone wall', text: 'Win without giving up a point', of: n('shutouts'), goal: 1 },
    { id: 'crown', title: 'Crowned', text: 'Win the Crown Game', of: n('titles'), goal: 1 },
  ],
  daily: [
    { id: 'td2', text: 'Score 2 touchdowns', of: n('tds'), goal: 2 },
    { id: 'win', text: 'Win a game', of: n('wins'), goal: 1 },
    { id: 'take', text: 'Take the ball away', of: n('takeaways'), goal: 1 },
  ],
}
