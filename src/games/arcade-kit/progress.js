// Shared by the small classics: a high score for each difficulty, and three stars for reaching a score on any of them.
const top = d => Math.max(0, ...Object.values(d.best || {}))
const n = x => x.toLocaleString('en')
export const classicProgress = ({ marks, stats, goals, daily }) => ({
  stars: { max: 3, of: d => marks.filter(m => top(d) >= m).length, text: `Score ${marks.map(n).join(', then ')}.` },
  scores: [['fun', 'Fun'], ['hard', 'Hard'], ['brutal', 'Brutal']].map(([id, label]) => ({ id, label: `Best on ${label}`, of: d => (d.best || {})[id] })),
  stats, daily,
  goals: [...goals,
    { id: 'score', title: 'Three stars', text: `Score ${n(marks[2])}`, of: top, goal: marks[2] },
    { id: 'brutal', title: 'The hard way', text: `Score ${n(marks[0])} on Brutal`, of: d => (d.best || {}).brutal, goal: marks[0] }],
})
