// What the menu shows. It loads with the menu, so keep the game itself out of here.
import { svg, grad } from '../../shell/art-kit.js'
import progress from './progress.js'

function art() {
  const spark = 'M100 118 l-9 21 11 -4 -13 26 24 -31 -12 3 13 -17Z'
  const fighter = (flip, c, rim) => `<g transform="${flip ? 'translate(200 0) scale(-1 1)' : ''}"><path d="M44 262 l9 -42 -5 -30 q-3 -23 13 -30 l4 -5 q-6 -15 6 -18 q12 0 10 14 l-3 8 q8 4 11 11 l15 -5 q8 -1 8 6 q-1 6 -9 7 l-19 4 q-5 1 -7 -3 l-2 21 14 20 q4 7 2 15 l-7 27 h-13 l5 -27 -15 -18 -9 20 1 25Z" fill="${c}" stroke="${rim}" stroke-width="1.6" stroke-linejoin="round"/></g>`
  return svg('ic', grad('ic1', [[0, '#1d1410'], [0.55, '#6d2a14'], [1, '#f08a35']]) + `<radialGradient id="ic2"><stop offset="0" stop-color="#fff6d8"/><stop offset=".35" stop-color="#ffd35c" stop-opacity=".75"/><stop offset="1" stop-color="#ff7a2a" stop-opacity="0"/></radialGradient>`,
    `<rect width="200" height="280" fill="url(#ic1)"/>
    <path d="M30 0 L4 240 H70Z M170 0 L130 240 H196Z" fill="#ffd9a0" opacity=".09"/>
    <path d="M0 58 H200 M0 70 H200" stroke="#2a1009" stroke-width="5"/><path d="M22 58 v190 M178 58 v190" stroke="#2a1009" stroke-width="9"/>
    <g fill="#3a160b">${Array.from({ length: 14 }, (_, i) => `<circle cx="${i * 16 - 4}" cy="${198 - (i % 3) * 5}" r="9"/>`).join('')}</g><rect y="198" width="200" height="50" fill="#3a160b"/>
    <path d="M0 246 H200 V280 H0Z" fill="#1a0b07"/><path d="M0 246 H200" stroke="#ffb14a" stroke-width="2"/>
    <circle cx="100" cy="150" r="56" fill="url(#ic2)"/>${fighter(false, '#101c33', '#74d8ff')}${fighter(true, '#36100d', '#ffb14a')}<path d="${spark}" fill="#fffbe9"/>`)
}

export default {
  id: 'iron-circuit',
  title: 'Iron Circuit',
  kind: 'One-on-one fighter',
  text: 'Eight fighters, each with a story to climb. Roll the stick for specials, parry, counter and break guards.',
  category: 'fighting',
  players: { max: 2, on: 'computer' },
  order: 20,
  main: true, // one of the five big games, listed first
  ready: true,
  progress,
  art,
}
