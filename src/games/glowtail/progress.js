import { classicProgress } from '../arcade-kit/progress.js'
export default classicProgress({
  marks: [1000, 4000, 10000],
  stats: [{ id: 'moths', label: 'Moths caught', of: d => d.moths }],
  goals: [{ id: 'moth', title: 'Closed loop', text: 'Catch a moth', of: d => d.moths, goal: 1 }, { id: 'moths', title: 'Lamplighter', text: 'Catch 50 moths', of: d => d.moths, goal: 50 }, { id: 'golden', title: 'Gilded lantern', text: 'Catch a golden moth', of: d => d.golden, goal: 1 },
    { id: 'beetle', title: 'Boxed in', text: 'Trap a stag beetle', of: d => d.beetles, goal: 1 }, { id: 'tree', title: 'The old tree', text: 'Light 10 lanterns', of: d => d.lit, goal: 10 }],
  daily: [{ id: 'moths', text: 'Catch 5 moths', of: d => d.moths, goal: 5 }],
})
