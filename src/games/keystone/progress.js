import { classicProgress } from '../arcade-kit/progress.js'
export default classicProgress({
  marks: [1500, 6000, 15000],
  stats: [{ id: 'stones', label: 'Stones crumbled', of: d => d.stones }],
  goals: [{ id: 'stones', title: 'Quarry hand', text: 'Crumble 200 stones', of: d => d.stones, goal: 200 }, { id: 'stones2', title: 'Avalanche', text: 'Crumble 2,000 stones', of: d => d.stones, goal: 2000 }, { id: 'chain3', title: 'Domino effect', text: 'Set off a chain of 3', of: d => d.chain, goal: 3 }],
  daily: [{ id: 'stones', text: 'Crumble 60 stones', of: d => d.stones, goal: 60 }],
})
