// What the menu shows. It loads with the menu, so keep the game itself out of here.
import { svg, grad } from '../../shell/art-kit.js'
import progress from './progress.js'

function art() {
  const O = '#14101f'
  // One ink fighter: limbs as thick strokes with a dark outline underneath.
  const man = (color, limbs, hx, hy) => `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${limbs}" stroke="${O}" stroke-width="12"/><path d="${limbs}" stroke="${color}" stroke-width="7"/></g><circle cx="${hx}" cy="${hy}" r="13" fill="${color}" stroke="${O}" stroke-width="3"/><circle cx="${hx + 2}" cy="${hy - 1}" r="2" fill="${O}"/><circle cx="${hx + 8}" cy="${hy - 1}" r="2" fill="${O}"/>`
  return svg('ik', grad('ik1', [[0, '#0c1024'], [0.6, '#2a2350'], [1, '#4a2638']]) + grad('ik2', [[0, '#ffc46e', 0.55], [1, '#ffc46e', 0]]) + grad('ik3', [[0, '#d9995c'], [0.15, '#8a5330'], [1, '#2e1a14']]),
    `<rect width="200" height="280" fill="url(#ik1)"/><path d="M24 14 L60 22 L196 236 L-6 236Z" fill="url(#ik2)"/>
    <path d="M-4 20 L30 -6 L62 26 L44 46 Z" fill="#e8606a" stroke="${O}" stroke-width="3"/><ellipse cx="40" cy="36" rx="26" ry="8" transform="rotate(38 40 36)" fill="#fff3cf"/>
    <rect y="234" width="200" height="46" fill="url(#ik3)"/>
    <path d="M150 62 l14 20 24 -4 -15 19 13 23 -25 -7 -17 19 -2 -26 -23 -12 24 -9Z" fill="#fff6d8"/>
    ${man('#38d6ff', 'M62 176 L88 148 L120 128 M88 148 L58 134 L44 152 M62 176 L96 188 L120 176 M62 176 L46 204 L22 214', 98, 126)}
    ${man('#ff6b5e', 'M150 168 L164 132 L188 138 L196 118 M164 132 L140 148 L120 146 M150 168 L134 196 L150 220 M150 168 L178 186 L172 214', 172, 110)}
    <path d="M112 134 L180 66" stroke="${O}" stroke-width="14" stroke-linecap="round"/><path d="M112 134 L172 74" stroke="#ffc93c" stroke-width="9"/><path d="M170 70 L184 62 L176 78Z" fill="#e8c090"/>
    <g fill="#ff6b5e"><circle cx="128" cy="92" r="5"/><circle cx="112" cy="106" r="3"/><circle cx="190" cy="94" r="4"/></g><g fill="#38d6ff"><circle cx="36" cy="236" r="10"/><circle cx="56" cy="240" r="4"/></g>`)
}

export default {
  id: 'ink-riot',
  title: 'Ink Riot',
  kind: 'Stick-figure brawler',
  text: 'Ragdoll ink fighters guard, parry, swing rulers and set off ink bursts. A 21-page story with seven bosses, survival, or two players.',
  category: 'fighting',
  players: { max: 2, on: 'both' },
  orientation: 'landscape',
  order: 60,
  ready: true,
  progress,
  art,
}
