import { classicProgress } from '../arcade-kit/progress.js'
export default classicProgress({
  marks: [2000, 8000, 20000],
  stats: [{ id: 'cells', label: 'Cells delivered', of: d => d.delivered }],
  goals: [{ id: 'cell', title: 'Signed for', text: 'Deliver a cell', of: d => d.delivered, goal: 1 }, { id: 'cells', title: 'Full route', text: 'Deliver 40 cells', of: d => d.delivered, goal: 40 }],
  daily: [{ id: 'cells', text: 'Deliver 3 cells', of: d => d.delivered, goal: 3 }],
})
