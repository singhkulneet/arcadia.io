import { classicProgress } from '../arcade-kit/progress.js'
export default classicProgress({
  marks: [1000, 4000, 10000],
  stats: [{ id: 'moths', label: 'Moths caught', of: d => d.moths }],
  goals: [{ id: 'moth', title: 'Closed loop', text: 'Catch a moth', of: d => d.moths, goal: 1 }, { id: 'moths', title: 'Lamplighter', text: 'Catch 50 moths', of: d => d.moths, goal: 50 }],
  daily: [{ id: 'moths', text: 'Catch 5 moths', of: d => d.moths, goal: 5 }],
})
