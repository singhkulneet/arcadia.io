// What the menu shows. It loads with the menu, so keep the game itself out of here.
import { svg, grad } from '../../shell/art-kit.js'
import progress from './progress.js'

const straws = () => [[66, -17, '#ff6f61', 96], [83, -8, '#3fc1b0', 108], [100, 0, '#ffc65c', 52], [117, 8, '#8f7bff', 112], [134, 17, '#ff7ac4', 92]]
  .map(([x, tilt, c, len]) => `<g transform="rotate(${tilt} ${x} 196)"><rect x="${x - 6}" y="${196 - len}" width="12" height="${len + 20}" rx="3" fill="#fdf3df"/><path d="${Array.from({ length: Math.floor(len / 16) }, (_, i) => `M${x - 6} ${196 - len + 6 + i * 16}l12 -6v8l-12 6Z`).join('')}" fill="${c}"/></g>`).join('')

const lights = () => [18, 46, 74, 100, 126, 154, 182].map((x, i) => {
  const y = 40 + Math.sin((x / 200) * Math.PI) * 24, c = ['#ff6f61', '#3fc1b0', '#ffc65c', '#8f7bff'][i % 4]
  return `<circle cx="${x}" cy="${y.toFixed(1)}" r="11" fill="${c}" opacity=".28"/><ellipse cx="${x}" cy="${y.toFixed(1)}" rx="3.4" ry="5" fill="${c}"/>`
}).join('')

export default {
  id: 'last-straw',
  title: 'Last Straw',
  kind: 'Party mini-games',
  text: 'Pass the phone through quick rounds of reflexes, bluffing, memory and luck. Every round, someone comes up short.',
  category: 'party',
  players: { min: 2, max: 8, on: 'both' },
  orientation: 'any',
  order: 100,
  ready: true,
  progress,
  art: () => svg('last-straw', grad('last-straw-sky', [[0, '#150a24'], [0.65, '#55264a'], [1, '#7a3834']]) + grad('last-straw-jar', [[0, '#cfe9ff', 0.35], [1, '#cfe9ff', 0.12]]),
    `<rect width="200" height="280" fill="url(#last-straw-sky)"/><path d="M0 38 Q100 92 200 38" stroke="#1b0c14" stroke-width="1.5" fill="none"/>${lights()}
    <circle cx="100" cy="180" r="90" fill="#ffb45c" opacity=".13"/><rect y="226" width="200" height="54" fill="#54291f"/><path d="M0 226H200" stroke="#ffc890" stroke-width="2" opacity=".6"/>
    <ellipse cx="100" cy="236" rx="56" ry="9" fill="#14060a" opacity=".5"/>${straws()}
    <path d="M64 162 h72 l-7 66 q-1 8 -9 8 H80 q-8 0 -9 -8Z" fill="url(#last-straw-jar)" stroke="#e8f4ff" stroke-width="2.5"/><path d="M73 170 l5 54" stroke="#fff" stroke-width="3" opacity=".4" stroke-linecap="round"/>`),
}
