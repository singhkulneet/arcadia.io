import { art } from './art.js'

export const catalog = [
  { id: 'neon-apex', title: 'Neon Apex', kind: 'Street racing', text: 'Drift a rain-soaked city at night, outrun rival crews and the police, and spend your winnings on the car.' },
  { id: 'iron-circuit', title: 'Iron Circuit', kind: 'One-on-one fighter', text: 'Six fighters, each with their own style, combos and super move. Play the computer or a friend beside you.' },
  { id: 'ruckus-isles', title: 'Ruckus Isles', kind: 'Platform brawler', text: 'Up to four fighters knock each other off floating islands. The harder you get hit, the further you fly.' },
  { id: 'skytether', title: 'Skytether', kind: 'Swinging hero', text: 'A masked courier swings between towers on energy tethers, runs up walls and stops crimes on the way.' },
  { id: 'saltwater-city', title: 'Saltwater City', kind: 'Open-world crime', text: 'Roam a beach city on foot or by car. Take jobs, buy things, and see how much trouble you can get away with.' },
].map(g => ({ ...g, art: art[g.id]() }))

if (__DEV__) catalog.push({ id: 'sandbox', title: 'Sandbox', kind: 'Developer test', text: 'Reference game for the shared interfaces.', art: '' })
export const titleOf = id => (catalog.find(g => g.id === id) || { title: id }).title
