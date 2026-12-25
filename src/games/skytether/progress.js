// Stars, scores, achievements and daily challenges, all read from the save. See "Progress" in INTERFACES.md.
const medals = d => Object.values(d.trials || {}).reduce((n, t) => n + (t.medal || 0), 0), size = a => (a || []).length
export default {
  stars: { max: 25, of: d => size(d.completed) + medals(d), text: '1 star for each of the 13 chapters, and up to 3 for each of the 4 courier trials.' },
  scores: [{ id: 'medals', label: 'Trial medal points', of: medals }],
  stats: [{ id: 'chapters', label: 'Chapters finished', of: d => size(d.completed) }, { id: 'crimes', label: 'Street crimes stopped', of: d => d.crimes }, { id: 'sparks', label: 'Sparks found', of: d => size(d.sparks) }, { id: 'parcels', label: 'Rush parcels on time', of: d => d.parcels || 0 }],
  goals: [
    { id: 'first', title: 'Special delivery', text: 'Finish the first chapter', of: d => size(d.completed), goal: 1 },
    { id: 'story', title: 'Lights up', text: 'Finish the story', of: d => (d.finished ? 1 : 0), goal: 1 },
    { id: 'crimes', title: 'Good neighbor', text: 'Stop 10 street crimes', of: d => d.crimes, goal: 10 },
    { id: 'crimes2', title: 'City watch', text: 'Stop 50 street crimes', of: d => d.crimes, goal: 50 },
    { id: 'parcels', title: 'Rush hour', text: 'Deliver 10 rush parcels on time', of: d => d.parcels || 0, goal: 10 },
    { id: 'run', title: 'Three for three', text: 'Deliver 3 rush parcels in a row on time', of: d => d.bestRun || 0, goal: 3 },
    { id: 'sparks', title: 'Bright eyes', text: 'Find 10 sparks', of: d => size(d.sparks), goal: 10 },
    { id: 'gold', title: 'Fastest line', text: 'Take gold in a courier trial', of: d => Object.values(d.trials || {}).filter(t => t.medal > 2).length, goal: 1 },
    { id: 'golds', title: 'Never late', text: 'Take gold in all 4 trials', of: d => Object.values(d.trials || {}).filter(t => t.medal > 2).length, goal: 4 },
  ],
  daily: [{ id: 'crimes', text: 'Stop 3 street crimes', of: d => d.crimes, goal: 3 }, { id: 'credits', text: 'Earn 200 credits', of: d => d.credits, goal: 200 }],
}
