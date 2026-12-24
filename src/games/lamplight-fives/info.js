// What the menu shows. It loads with the menu, so keep the game itself out of here.
import { svg, grad } from '../../shell/art-kit.js'
import progress from './progress.js'

function art() {
  const bulbs = Array.from({ length: 13 }, (_, i) => { const x = 4 + i * 16, y = 44 + Math.sin(i / 12 * Math.PI) * 16; return `<circle cx="${x}" cy="${y}" r="7" fill="${['#ffd27a', '#ff8a5c', '#8fe0ff'][i % 3]}" opacity=".18"/><circle cx="${x}" cy="${y}" r="2.6" fill="${['#ffd27a', '#ff8a5c', '#8fe0ff'][i % 3]}"/>` }).join('')
  const fence = Array.from({ length: 9 }, (_, i) => `<path d="M${-40 + i * 34} 70 L${40 + i * 34} 168 M${40 + i * 34} 70 L${-40 + i * 34} 168" stroke="#aebbd8" stroke-width="1" opacity=".22"/>`).join('')
  const crowd = Array.from({ length: 34 }, (_, i) => `<circle cx="${(i * 29) % 204}" cy="${150 + (i % 3) * 7}" r="6" fill="${['#2b3157', '#4a2b38', '#23405a', '#5a4326'][i % 4]}"/>`).join('')
  return svg('lf', grad('lf1', [[0, '#05060f'], [0.55, '#131a3a'], [1, '#2a2140']]) + grad('lf2', [[0, '#3aa655'], [1, '#1f6b37']]),
    `<rect width="200" height="280" fill="url(#lf1)"/><circle cx="160" cy="30" r="13" fill="#fff6dc" opacity=".9"/>
    <path d="M0 40 Q100 76 200 40" stroke="#404a6a" stroke-width="1.2" fill="none"/>${bulbs}${fence}${crowd}
    <rect y="168" width="200" height="14" fill="#f2a81d"/><path d="M0 182 H200 V280 H0Z" fill="url(#lf2)"/>
    <path d="M0 215 H200 M0 250 H200" stroke="#fff" stroke-width="0" /><ellipse cx="100" cy="262" rx="70" ry="18" fill="none" stroke="#fff" stroke-width="2" opacity=".75"/>
    <g fill="none" stroke="#fff" stroke-width="3"><path d="M128 182 V112 H196 V182"/></g><path d="M132 116 H196 V180 H132Z" fill="#fff" opacity=".1"/>
    <g stroke="#ffd9a0" stroke-width="1.4" stroke-linejoin="round" fill="#f2a81d">
      <path d="M58 122 L78 118 L92 126 L96 152 L84 154 L88 176 L112 190 L134 186 L136 196 L108 204 L80 190 L70 206 L52 236 L40 230 L56 198 L60 172 L52 150Z"/>
      <path d="M60 126 L40 142 L28 132 L34 124 L44 130 L58 118Z"/><path d="M92 128 L110 140 L120 130 L126 136 L112 152 L92 140Z"/>
    </g>
    <path d="M56 172 L90 176 L88 190 L60 190Z" fill="#14213f"/>
    <circle cx="72" cy="104" r="12" fill="#b97e56"/><path d="M60 102 q3 -14 17 -11 q9 3 7 12 q-12 -6 -24 -1Z" fill="#1b120d"/>
    <circle cx="152" cy="184" r="12" fill="#f6f6f2" stroke="#16203f" stroke-width="1.5"/><path d="M146 180 l6 -4 l6 4 l-2 7 h-8Z" fill="#16203f"/>
    <path d="M118 190 q14 -10 22 -8" stroke="#fff3c8" stroke-width="2" fill="none" opacity=".7"/>`)
}

export default {
  id: 'lamplight-fives',
  title: 'Lamplight Fives',
  kind: 'Five-a-side football',
  text: 'Cage football under street lamps. Pass, shoot and tackle off the boards, then take a club through the league or the Copper Kettle cup.',
  category: 'sports',
  players: { max: 1 },
  order: 57,
  ready: true,
  art,
  progress,
}
