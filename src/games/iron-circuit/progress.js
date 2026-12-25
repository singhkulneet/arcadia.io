// Stars, scores, achievements and daily challenges, all read from the save. See "Progress" in INTERFACES.md.
const ladders = d => Object.values(d.cleared || {})
export default {
  stars: { max: 24, of: d => Math.min(24, ladders(d).reduce((a, b) => a + b, 0)), text: 'Climb the arcade ladder with each of the 8 fighters: 1 star on Fun, 2 on Hard, 3 on Brutal.' },
  scores: [{ id: 'score', label: 'Ladder score', of: d => d.bestScore || 0 }, { id: 'combo', label: 'Longest combo', of: d => d.bestCombo }, { id: 'survival', label: 'Survival streak', of: d => d.bestStreak }],
  stats: [{ id: 'wins', label: 'Fights won', of: d => d.wins }, { id: 'losses', label: 'Fights lost', of: d => d.losses }, { id: 'parries', label: 'Parries', of: d => d.parries }],
  goals: [
    { id: 'first', title: 'First bell', text: 'Win a fight', of: d => d.wins, goal: 1 },
    { id: 'ten', title: 'Regular on the card', text: 'Win 10 fights', of: d => d.wins, goal: 10 },
    { id: 'fifty', title: 'Headliner', text: 'Win 50 fights', of: d => d.wins, goal: 50 },
    { id: 'combo', title: 'Chain reaction', text: 'Land a combo of 8 hits', of: d => d.bestCombo, goal: 8 },
    { id: 'ladder', title: 'Top rung', text: 'Finish the arcade ladder', of: d => ladders(d).length, goal: 1 },
    { id: 'all', title: 'Six ways up', text: 'Finish it with 6 different fighters', of: d => ladders(d).length, goal: 6 },
    { id: 'eight', title: 'Every story told', text: 'Finish it with all 8 fighters', of: d => ladders(d).length, goal: 8 },
    { id: 'rig', title: 'Scrap merchant', text: 'Wreck the sparring rig in a bonus round', of: d => d.rigs || 0, goal: 1 },
    { id: 'score', title: 'Top of the bill', text: 'Score 60,000 in one ladder', of: d => d.bestScore || 0, goal: 60000 },
    { id: 'brutal', title: 'Iron will', text: 'Finish a ladder on Brutal', of: d => ladders(d).filter(x => x > 2).length, goal: 1 },
    { id: 'parry', title: 'Read like a book', text: 'Parry 20 attacks', of: d => d.parries, goal: 20 },
    { id: 'survive', title: 'Last one standing', text: 'Win 8 in a row in Survival', of: d => d.bestStreak, goal: 8 },
  ],
  daily: [{ id: 'win2', text: 'Win 2 fights', of: d => d.wins, goal: 2 }, { id: 'win4', text: 'Win 4 fights', of: d => d.wins, goal: 4 }],
}
