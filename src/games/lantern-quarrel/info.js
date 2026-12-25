// What the menu shows. It loads with the menu, so keep the game itself out of here.
import { svg, grad, rnd } from '../../shell/art-kit.js'
import progress from './progress.js'

function art() {
  const r = rnd(5)
  const ledge = (x, y, w) => `<rect x="${x}" y="${y}" width="${w}" height="13" fill="#3b3658"/><rect x="${x}" y="${y}" width="${w}" height="3.5" fill="#9a93c8"/>`
  const archer = (x, y, s, flip, coat, light) => `<g transform="translate(${x} ${y}) scale(${flip ? -s : s} ${s})"><circle cy="-30" r="30" fill="url(#lq-${light.slice(1)})"/><path d="M-6 -22 q-20 2 -22 20 q10 5 20 -3 l15 -13Z" fill="${coat}"/><path d="M-4 -10 l-5 10 M4 -10 l6 9" stroke="#140e1e" stroke-width="5" stroke-linecap="round"/><ellipse cy="-15" rx="9" ry="10" fill="${coat}"/><ellipse cy="-31" rx="12" ry="11" fill="${light}"/><ellipse cx="2" cy="-32" rx="7" ry="8.5" fill="#fffae6" opacity=".6"/><path d="M-6 -44 h12 M-4 -20 h8" stroke="#241722" stroke-width="3.5"/><circle cx="3" cy="-31" r="2" fill="#1a0f18"/><circle cx="8.5" cy="-31" r="1.8" fill="#1a0f18"/><path d="M11 -31 q14 14 0 29" stroke="#e8c48a" stroke-width="3" fill="none"/><path d="M11 -31 L3 -17 L11 -2" stroke="#fff" stroke-width="1" fill="none" opacity=".8"/><path d="M3 -17 H34" stroke="#d9b27c" stroke-width="2.4"/><path d="M39 -17 l-9 -4 2 4 -2 4Z" fill="#fff4da"/></g>`
  const halo = c => `<radialGradient id="lq-${c.slice(1)}"><stop offset="0" stop-color="${c}" stop-opacity=".7"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`
  let stars = ''
  for (let i = 0; i < 40; i++) stars += `<circle cx="${(r() * 200).toFixed(1)}" cy="${(r() * 150).toFixed(1)}" r="${(0.4 + r()).toFixed(1)}" fill="#fff3da" opacity="${(0.2 + r() * 0.6).toFixed(2)}"/>`
  return svg('lq', grad('lq1', [[0, '#0b1030'], [0.55, '#33275a'], [1, '#8a4a66']]) + halo('#ffa04a') + halo('#57d8ff'),
    `<rect width="200" height="280" fill="url(#lq1)"/>${stars}<circle cx="100" cy="104" r="62" fill="#ffd9a0" opacity=".13"/><circle cx="100" cy="104" r="62" fill="none" stroke="#ffe0b4" stroke-width="4" opacity=".35"/><path d="M100 104 L78 78 M100 104 L146 98" stroke="#160f24" stroke-width="5" stroke-linecap="round" opacity=".6"/>
    <path d="M0 280 V214 l16 -30 16 30 v20 l20 -52 20 52 v-30 l14 -22 14 22 v40 l22 -60 22 60 v-24 l16 -28 16 28 v-10 l12 -20 12 20 V280Z" fill="#141026" opacity=".7"/>
    ${ledge(-6, 132, 74)}${ledge(120, 196, 86)}${ledge(8, 246, 92)}
    ${archer(32, 132, 1.15, false, '#b8452f', '#ffa04a')}${archer(166, 196, 1.15, true, '#24618f', '#57d8ff')}
    <path d="M78 112 l46 24" stroke="#fff4da" stroke-width="2" opacity=".35" stroke-linecap="round"/>`)
}

export default {
  id: 'lantern-quarrel',
  title: 'Lantern Quarrel',
  kind: 'Arena archers',
  text: 'Lantern-headed archers on one screen. A fifteen-stage story with three bosses, duels and night watch. Catch arrows, stomp heads, bank shots round the edge of the world.',
  category: 'fighting',
  players: { max: 4, on: 'both' },
  order: 80,
  ready: true,
  progress,
  art,
}
