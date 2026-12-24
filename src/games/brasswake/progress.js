// Stars, scores, achievements and daily challenges, all read from the save. See "Progress" in INTERFACES.md.
export default {
  scores: [{ id: 'best', label: 'Best score', of: d => d.best }],
  goals: [{ id: 'ten', title: 'Getting there', text: 'Score 10', of: d => d.best, goal: 10 }],
  daily: [{ id: 'ten', text: 'Score 10', of: d => d.best, goal: 10, best: true }],
}
