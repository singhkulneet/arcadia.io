// What the menu shows. It loads with the menu, so keep the game itself out of here.
import { svg, grad } from '../../shell/art-kit.js'
import progress from './progress.js'

function art() {
  const lights = [30, 70, 130, 170].map(x => `<rect x="${x - 9}" y="20" width="18" height="5" fill="#fff6dd"/><path d="M${x - 7} 25 L${x - 30} 190 H${x + 30} L${x + 7} 25Z" fill="#ffe9bd" opacity=".07"/>`).join('')
  const crowd = Array.from({ length: 70 }, (_, i) => `<circle cx="${(i * 23) % 206}" cy="${132 + Math.floor(i / 14) * 11 + (i % 3) * 2}" r="6" fill="${['#2b3157', '#4a2b38', '#23405a', '#3a2a52'][i % 4]}"/>`).join('')
  return svg('hn', grad('hn1', [[0, '#0a0d22'], [0.6, '#1c1c46'], [1, '#3a1d3f']]) + grad('hn2', [[0, '#d99a55'], [1, '#8a5426']]),
    `<rect width="200" height="280" fill="url(#hn1)"/>${lights}${crowd}
    <rect y="196" width="200" height="84" fill="url(#hn2)"/><path d="M0 196 H200" stroke="#fff3da" stroke-width="2"/><ellipse cx="100" cy="262" rx="78" ry="20" fill="none" stroke="#fff3da" stroke-width="2" opacity=".8"/>
    <rect x="128" y="50" width="58" height="38" fill="#cfe8ff" fill-opacity=".14" stroke="#fff" stroke-width="2.5"/><rect x="146" y="66" width="22" height="16" fill="none" stroke="#fff" stroke-width="2"/>
    <path d="M138 90 H174" stroke="#ff6a1f" stroke-width="4"/><path d="M140 92 L148 112 H164 L172 92 M148 92 L164 112 M164 92 L148 112" stroke="#fff" stroke-width="1.2" fill="none" opacity=".85"/>
    <g stroke="#ffb27a" stroke-width="1.4" stroke-linejoin="round" fill="#e2641a">
      <path d="M70 120 L88 116 L108 92 L118 72 L126 76 L118 100 L98 130 L96 156 L118 172 L112 206 L101 204 L104 180 L82 168 L70 194 L48 212 L42 202 L62 184 L68 158 L66 134Z"/>
      <path d="M70 126 L52 140 L38 128 L44 120 L55 128 L68 116Z"/>
    </g>
    <circle cx="81" cy="103" r="12" fill="#c98d63"/><path d="M69 101 q3 -14 17 -11 q9 3 7 12 q-12 -6 -24 -1Z" fill="#1b120d"/>
    <circle cx="128" cy="66" r="13" fill="#e2741f" stroke="#3a1604" stroke-width="1.5"/><path d="M115 66 H141 M128 53 V79 M118 57 q10 9 0 18 M138 57 q-10 9 0 18" stroke="#3a1604" stroke-width="1.2" fill="none"/>`)
}

export default {
  id: 'hardwood-nights',
  title: 'Hardwood Nights',
  kind: 'Basketball',
  text: 'Five on five with shot timing, dunks, blocks and subs. Play a quick game or lead a team through a season.',
  category: 'sports',
  players: { max: 1 },
  order: 55,
  ready: true,
  art,
  progress,
}
