export default {
  stars: { max: 3, of: d => d.dots, text: 'A star a dot.' },
  scores: [{ id: 'dots', label: 'Most dots', of: d => d.dots }],
  goals: [{ id: 'dot', title: 'Dot', text: 'Collect a dot', of: d => d.dots, goal: 1 }, { id: 'dots', title: 'Dots', text: 'Collect 100 dots', of: d => d.dots, goal: 100 }],
  daily: [{ id: 'dots', text: 'Collect 3 dots', of: d => d.dots, goal: 3 }],
}
