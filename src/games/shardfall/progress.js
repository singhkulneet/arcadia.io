import { classicProgress } from '../arcade-kit/progress.js'
export default classicProgress({
  marks: [2000, 8000, 20000],
  stats: [{ id: 'panel', label: 'Furthest panel', of: d => (d.reached ? d.reached + 1 : 0) }],
  goals: [{ id: 'three', title: 'Clean break', text: 'Clear 3 panels', of: d => d.reached, goal: 3 }, { id: 'ten', title: 'Glass ceiling', text: 'Clear 10 panels', of: d => d.reached, goal: 10 }],
  daily: [{ id: 'panels', text: 'Clear 2 panels', of: d => d.level, goal: 2 }],
})
