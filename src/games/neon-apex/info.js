// What the menu shows. It loads with the menu, so keep the game itself out of here.
import { rnd, svg, grad, towers } from '../../shell/art-kit.js'
import progress from './progress.js'

function art() {
  const r = rnd(11)
  let rain = ''
  for (let i = 0; i < 46; i++) { const x = r() * 220, y = r() * 270, l = 7 + r() * 13; rain += `M${x.toFixed(1)} ${y.toFixed(1)}l${(-l * 0.18).toFixed(1)} ${l.toFixed(1)}` }
  return svg('na', grad('na1', [[0, '#0a1024'], [0.7, '#1c2f5c'], [1, '#e8506a']]) + grad('na2', [[0, '#2b3350'], [1, '#090c16']]) + grad('na3', [[0, '#ff4d5e', 0], [1, '#ff4d5e']]) + grad('na4', [[0, '#7fe9ff', 0], [1, '#e9fbff']]),
    `<rect width="200" height="150" fill="url(#na1)"/>${towers(r, { base: 146, minH: 34, maxH: 112, minW: 15, maxW: 27, fill: '#0c1328', lit: 0.32, litColors: ['#ffd27a', '#7fe9ff', '#ff7d8f'] })}
    <rect y="144" width="200" height="136" fill="url(#na2)"/>
    <path d="M98 144 L-60 280 H260 L102 144Z" fill="#141a2b"/>
    <path d="M100 146 L86 280 H114Z" fill="#ffd27a" opacity=".18"/>
    <path d="M99 146 L40 280 H54Z M99 148 L62 280 H70Z" fill="url(#na3)"/>
    <path d="M101 146 L166 280 H182Z M101 148 L146 280 H153Z" fill="url(#na4)"/>
    <path d="M50 232 q3 -13 12 -15 l9 -10 q16 -4 32 0 l9 10 q9 2 12 15 v15 h-9 v6 h-13 v-6 h-30 v6 h-13 v-6 h-9Z" fill="#0b0f1c" stroke="#39476e" stroke-width="1"/>
    <path d="M73 216 l6 -7 q9 -2 17 0 l6 7Z" fill="#2f4575"/>
    <path d="M54 231 h20 v5 h-20Z M100 231 h20 v5 h-20Z" fill="#ff4d5e"/><path d="M50 249 h74 l14 31 H36Z" fill="#ff4d5e" opacity=".16"/>
    <path d="${rain}" stroke="#bfe6ff" stroke-width=".8" opacity=".5" fill="none"/>`)
}

export default {
  id: 'neon-apex',
  title: 'Neon Apex',
  kind: 'Street racing',
  text: 'Race, drift and outrun the police across eight courses, take on four crews and ten rivals who each drive their own way, and spend your winnings on five cars.',
  category: 'racing',
  players: { max: 1 },
  order: 10,
  main: true, // one of the five big games, listed first
  ready: true,
  progress,
  art,
}
