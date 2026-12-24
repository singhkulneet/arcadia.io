// What the menu shows. It loads with the menu, so keep the game itself out of here.
import { svg, grad } from '../../shell/art-kit.js'
import progress from './progress.js'

function art() {
  const stars = Array.from({ length: 22 }, (_, i) => `<circle cx="${(i * 47) % 200}" cy="${(i * 29) % 80}" r="${0.5 + (i % 3) * 0.3}" fill="#fff" opacity="${0.3 + (i % 4) * 0.12}"/>`).join('')
  return svg('ca', grad('ca1', [[0, '#0d1b3d'], [0.45, '#3b5ea8'], [0.72, '#f2a36b'], [1, '#ffd9a0']]) + grad('ca2', [[0, '#27406b'], [1, '#111c33']]) + grad('ca3', [[0, '#4a6aa0'], [1, '#27406b']]) +
    '<radialGradient id="ca4"><stop offset="0" stop-color="#fff6d8"/><stop offset=".25" stop-color="#ffd27a"/><stop offset="1" stop-color="#ff9a4a" stop-opacity="0"/></radialGradient>',
    `<rect width="200" height="280" fill="url(#ca1)"/>${stars}
    <circle cx="150" cy="176" r="46" fill="url(#ca4)"/>
    <path d="M0 214 L26 186 L44 200 L70 160 L92 190 L112 172 L140 204 L164 184 L200 212 V280 H0Z" fill="url(#ca3)"/>
    <path d="M70 160 L78 172 L72 176 L84 186 L92 190 L80 196 L62 178Z" fill="#e8eefb" opacity=".8"/>
    <path d="M0 236 L40 212 L74 232 L118 206 L160 234 L200 220 V280 H0Z" fill="url(#ca2)"/>
    <path d="M-10 150 Q60 118 126 92" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".5" fill="none"/>
    <path d="M-10 157 Q60 126 124 99" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".3" fill="none"/>
    <g transform="translate(140 84) rotate(-24)">
      <path d="M-34 0 Q-30 -6 -8 -6 L24 -5 Q36 -3 38 0 Q36 3 24 4 L-8 5 Q-30 5 -34 0Z" fill="#f4f6fb" stroke="#0f2a55" stroke-width="1"/>
      <path d="M2 -4 L-12 -30 L-4 -30 L14 -5Z M2 4 L-14 26 L-6 26 L14 4Z" fill="#dfe6f2" stroke="#0f2a55" stroke-width="1"/>
      <path d="M-28 -3 L-38 -18 L-31 -18 L-20 -4Z" fill="#e94f37" stroke="#0f2a55" stroke-width="1"/>
      <path d="M-30 1 L-38 9 L-32 9 L-24 2Z" fill="#dfe6f2" stroke="#0f2a55" stroke-width="1"/>
      <path d="M26 -3 Q32 -2 34 0 L27 0Z" fill="#10233f"/><path d="M-20 0 H22" stroke="#0f4c81" stroke-width="1.6"/>
    </g>`)
}

export default {
  id: 'contrail-atlas',
  title: 'Contrail Atlas',
  kind: 'Flight simulator',
  text: 'Fly seven aeroplanes over twelve real places, from San Francisco Bay to Everest. Take off, cruise between continents, and land softly.',
  category: 'action',
  players: { max: 1 },
  orientation: 'any',
  order: 59,
  ready: true,
  art,
  progress,
}
