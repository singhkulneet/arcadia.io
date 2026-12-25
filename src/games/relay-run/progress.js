import { classicProgress } from '../arcade-kit/progress.js'
export default classicProgress({
  marks: [2000, 8000, 20000],
  stats: [{ id: 'cells', label: 'Cells delivered', of: d => d.delivered }, { id: 'chips', label: 'Data chips picked up', of: d => d.chips }],
  goals: [{ id: 'cell', title: 'Signed for', text: 'Deliver a cell', of: d => d.delivered, goal: 1 }, { id: 'cells', title: 'Full route', text: 'Deliver 40 cells', of: d => d.delivered, goal: 40 },
    { id: 'lit', title: 'Lights on', text: 'Deliver 10 cells and relight the port', of: d => d.delivered, goal: 10 }, { id: 'chips', title: 'Data hoard', text: 'Pick up 100 data chips', of: d => d.chips, goal: 100 }],
  daily: [{ id: 'cells', text: 'Deliver 3 cells', of: d => d.delivered, goal: 3 }],
})
