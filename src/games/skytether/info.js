// What the menu shows. It loads with the menu, so keep the game itself out of here.
import { rnd, svg, grad, towers } from '../../shell/art-kit.js'
import progress from './progress.js'

function art() {
  const r = rnd(29)
  return svg('st', grad('st1', [[0, '#0e3b52'], [0.5, '#2f8d8f'], [1, '#f7d79a']]) + grad('st2', [[0, '#f4fff2'], [1, '#9dffce']]),
    `<rect width="200" height="280" fill="url(#st1)"/><circle cx="136" cy="196" r="30" fill="#fff3cf" opacity=".8"/>
    <g opacity=".45">${towers(r, { base: 282, minH: 70, maxH: 150, minW: 17, maxW: 30, fill: '#2b6f78', lit: 0, litColors: ['#fff'] })}</g>
    <path d="M-4 280 V40 l26 -12 24 12 V280Z" fill="#0b2a3a"/><path d="M46 40 l10 8 V280 H46Z" fill="#061a26"/>
    <path d="M164 280 V92 h12 v-38 h5 v38 h26 V280Z" fill="#0b2a3a"/><path d="M164 92 l-9 7 V280 h9Z" fill="#061a26"/>
    ${Array.from({ length: 58 }, () => { const right = r() < 0.4, x = right ? 168 + Math.floor(r() * 5) * 7 : 2 + Math.floor(r() * 6) * 7, y = (right ? 100 : 48) + Math.floor(r() * 20) * 9; return `<rect x="${x}" y="${y}" width="3.4" height="5" fill="#ffdf94" opacity="${(0.35 + r() * 0.6).toFixed(2)}"/>` }).join('')}
    <path d="M172 56 Q120 78 104 128" stroke="url(#st2)" stroke-width="2.6" fill="none"/><path d="M172 56 Q120 78 104 128" stroke="#9dffce" stroke-width="8" opacity=".22" fill="none"/>
    <g transform="translate(98 142) rotate(28)"><path d="M3 -16 L6 -6 M0 -4 L-3 14 M-3 14 l-9 11 -10 1 M-3 14 l6 12 -5 10" stroke="#101c2c" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M0 -2 l-14 5 -5 -9" stroke="#101c2c" stroke-width="5" stroke-linecap="round" fill="none"/><circle cx="-4" cy="-11" r="6.4" fill="#101c2c"/><path d="M-9.4 -12.5 h7" stroke="#9dffce" stroke-width="2.6" stroke-linecap="round"/><path d="M-1 -4 q-17 -2 -28 10 q15 -3 26 2Z" fill="#ff6b4a"/></g>`)
}

export default {
  id: 'skytether',
  title: 'Skytether',
  kind: 'Swinging hero',
  text: 'A masked courier swings between towers on energy tethers, runs up walls and stops crimes on the way.',
  category: 'action',
  players: { max: 1 },
  order: 40,
  main: true, // one of the five big games, listed first
  ready: true,
  progress,
  art,
}
