// What the menu shows. It loads with the menu, so keep the game itself out of here.
import { rnd, svg, grad } from '../../shell/art-kit.js'
import progress from './progress.js'

function art() {
  const r = rnd(61)
  const pine = (x, y, k, c) => `<path d="M${x} ${y - 46 * k}L${x + 15 * k} ${y - 18 * k}H${x + 7 * k}L${x + 21 * k} ${y + 6 * k}H${x - 21 * k}L${x - 7 * k} ${y - 18 * k}H${x - 15 * k}Z" fill="${c}"/>`
  return svg('ew', grad('ew-sky', [[0, '#0a1230'], [0.55, '#27477a'], [1, '#6f9bc4']]) + grad('ew-fire', [[0, '#ffe9a0'], [1, '#ff5f2a']]),
    `<rect width="200" height="280" fill="url(#ew-sky)"/>
    ${Array.from({ length: 70 }, () => `<circle cx="${(r() * 200).toFixed(1)}" cy="${(r() * 190).toFixed(1)}" r="${(0.4 + r() * 1.3).toFixed(1)}" fill="#e6f4ff" opacity="${(0.25 + r() * 0.6).toFixed(2)}"/>`).join('')}
    <path d="M-5 170L52 78l34 52 30-70 89 122v98H-5Z" fill="#1b2b52"/><path d="M52 78l15 23-10-4-8 10-9-5ZM116 60l20 27-12-5-9 12-8-9Z" fill="#cfe2ff"/>
    <path d="M-5 205Q60 170 100 196T205 188V285H-5Z" fill="#14233f"/>
    ${pine(18, 214, 1.1, '#0d2b33')}${pine(178, 206, 1.25, '#0d2b33')}${pine(160, 232, 0.9, '#103640')}${pine(38, 242, 0.85, '#103640')}
    <circle cx="100" cy="226" r="62" fill="#ff8c32" opacity=".2"/><circle cx="100" cy="230" r="36" fill="#ff8c32" opacity=".3"/>
    <path d="M100 180c4 22 24 26 24 48 0 14-11 22-24 22s-24-8-24-22c0-12 8-18 12-28 3 8 5 10 8 10-2-12 0-20 4-30Z" fill="url(#ew-fire)"/>
    <path d="M70 252h60M78 262h44" stroke="#66718c" stroke-width="9" stroke-linecap="round"/>
    ${[[54, 80, 1.2], [146, 122, 1], [34, 140, 0.8]].map(([x, y, k]) => `<g transform="translate(${x} ${y}) scale(${k})"><circle r="19" fill="#9fd4f5" opacity=".25"/><circle r="11" fill="#bfe9ff"/><circle cx="-2" cy="-3" r="6" fill="#f0fbff"/><circle cx="1" cy="0" r="1.6" fill="#0b1630"/><circle cx="6" cy="0" r="1.6" fill="#0b1630"/></g>`).join('')}`)
}

export default {
  id: 'emberwatch',
  title: 'Emberwatch',
  kind: 'Tower defense',
  text: 'Keep nine hearths alight through the Long Night with braziers, bells, ballistas and a fox.',
  category: 'strategy',
  players: { max: 1 },
  order: 70,
  ready: true,
  progress,
  art,
}
