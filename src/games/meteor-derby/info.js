// What the menu shows. It loads with the menu, so keep the game itself out of here.
import { svg, grad } from '../../shell/art-kit.js'
import progress from './progress.js'

function art() {
  const crowd = Array.from({ length: 60 }, (_, i) => `<rect x="${(i * 29) % 204 - 2}" y="${96 + Math.floor(i / 15) * 9 + (i % 3)}" width="7" height="8" rx="2" fill="${['#ff9a5c', '#ffd27a', '#c9486a', '#7a4ac9'][i % 4]}" opacity=".55"/>`).join('')
  return svg('md', grad('md1', [[0, '#1a0b2e'], [0.55, '#7a2b4a'], [1, '#ff8a3c']]) + grad('md2', [[0, '#2c5a3a'], [1, '#17331f']]) +
    '<radialGradient id="md3"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="#bfe9ff"/><stop offset="1" stop-color="#3fa0ff" stop-opacity="0"/></radialGradient>',
    `<rect width="200" height="280" fill="url(#md1)"/>
    <path d="M40 132 L84 70 L104 84 L128 62 L176 132Z" fill="#160b1c"/><ellipse cx="106" cy="66" rx="26" ry="9" fill="#ff7a2a" opacity=".5"/>
    ${crowd}
    <path d="M0 136 H200 V280 H0Z" fill="url(#md2)"/><path d="M0 136 H200" stroke="#ffe9c4" stroke-width="2"/><ellipse cx="100" cy="236" rx="70" ry="18" fill="none" stroke="#ffe9c4" stroke-width="2" opacity=".7"/>
    <path d="M150 140 V96 H196 V140" fill="none" stroke="#3fa0ff" stroke-width="5"/><path d="M154 100 L192 136 M192 100 L154 136 M173 98 V138 M152 118 H194" stroke="#3fa0ff" stroke-width="1" opacity=".6"/>
    <circle cx="128" cy="120" r="44" fill="url(#md3)" opacity=".5"/>
    <circle cx="128" cy="120" r="21" fill="#3a3d47" stroke="#0b0c10" stroke-width="2"/><path d="M128 99 L139 111 L134 127 L119 128 L112 113Z M139 111 L148 108 M134 127 L140 138 M119 128 L112 138 M112 113 L107 110 M128 99 V99" fill="none" stroke="#bfe9ff" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M6 232 L44 196" stroke="#fff1b8" stroke-width="9" stroke-linecap="round" opacity=".9"/><path d="M0 240 L40 200" stroke="#ff6a1f" stroke-width="16" stroke-linecap="round" opacity=".55"/>
    <g transform="rotate(-38 76 186)">
      <path d="M44 196 H108 L114 184 L106 176 L84 172 L74 160 H50 L44 174Z" fill="#e8342a" stroke="#ffb27a" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M54 172 L60 163 H72 L80 172Z" fill="#0d1420"/><path d="M48 188 H110" stroke="#ff7a2a" stroke-width="2.5"/>
      <circle cx="60" cy="198" r="9" fill="#111216" stroke="#c9ced6" stroke-width="3"/><circle cx="98" cy="198" r="9" fill="#111216" stroke="#c9ced6" stroke-width="3"/>
    </g>`)
}

export default {
  id: 'meteor-derby',
  title: 'Meteor Derby',
  kind: 'Car soccer',
  text: 'Rocket cars knock a glowing rock into goals in a walled arena. Boost, flip, drive up the walls, and climb a ladder of twelve clubs.',
  category: 'sports',
  players: { max: 1 },
  order: 57,
  ready: true,
  art,
  progress,
}
