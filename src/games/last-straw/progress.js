export default {
  stats: [{ id: 'rounds', label: 'Rounds played', of: d => d.rounds }],
  goals: [{ id: 'ten', title: 'Warm-up act', text: 'Play 10 rounds', of: d => d.rounds, goal: 10 }, { id: 'hundred', title: 'Last ones standing', text: 'Play 100 rounds', of: d => d.rounds, goal: 100 }],
}
