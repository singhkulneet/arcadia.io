// What the menu shows. It loads with the menu, so keep the game itself out of here.
import { svg, grad } from '../../shell/art-kit.js'
import progress from './progress.js'

function art() {
  const palm = (x, y, s, f = 1) => `<g transform="translate(${x} ${y}) scale(${s * f} ${s})"><path d="M0 0 q-9 -48 5 -96" stroke="#3a1838" stroke-width="6" fill="none" stroke-linecap="round"/>${[[-38, -4, -20, -24], [-30, 20, -24, -10], [38, 2, 20, -24], [28, 24, 24, -8], [-8, -26, -12, -18], [22, -22, 8, -20]].map(([a, b, c, d]) => `<path d="M5 -96 q${c} ${d} ${a} ${b} q${-a * 0.3} ${-b * 0.2 - 8} ${-a} ${-b}Z" fill="#3a1838"/>`).join('')}</g>`
  return svg('sc', grad('sc1', [[0, '#51348f'], [0.45, '#f0628a'], [1, '#ffc46b']]) + grad('sc2', [[0, '#ffb06b'], [0.4, '#c8568c'], [1, '#38306f']]),
    `<rect width="200" height="172" fill="url(#sc1)"/><circle cx="104" cy="150" r="42" fill="#ffe59a"/>
    <path d="M0 172 V140 h13 v-19 h16 v31 h8 v-44 h15 v40 h9 v24Z M200 172 v-46 h-14 v18 h-9 v-37 h-15 v48 h-9 v17Z" fill="#6d2f6e"/>
    <path d="M40 104 v-9 M169 107 v-10" stroke="#6d2f6e" stroke-width="2"/>
    <rect y="172" width="200" height="60" fill="url(#sc2)"/><path d="M76 178 h56 M66 186 h70 M84 194 h44 M74 203 h52 M92 212 h26" stroke="#ffe59a" stroke-width="2.6" stroke-linecap="round" opacity=".8"/>
    <path d="M0 226 Q90 212 200 230 V280 H0Z" fill="#f2b98a"/><path d="M0 248 Q100 236 200 250 V280 H0Z" fill="#41305a"/><path d="M0 263 h26 m18 0 h26 m18 0 h26 m18 0 h26 m18 0 h26" stroke="#ffc46b" stroke-width="2.4"/>
    <path d="M66 254 q2 -9 13 -10 l13 -1 9 -10 h17 q3 0 4 3 l3 8 13 2 q6 1 6 8 v3 H66Z" fill="#23c3b8"/><path d="M103 235 l-7 8 h18 v-8Z" fill="#fff" opacity=".65"/><circle cx="82" cy="257" r="7" fill="#1d1430"/><circle cx="130" cy="257" r="7" fill="#1d1430"/><circle cx="82" cy="257" r="2.6" fill="#e9d9ff"/><circle cx="130" cy="257" r="2.6" fill="#e9d9ff"/>
    ${palm(26, 252, 1.25)}${palm(182, 246, 0.95, -1)}`)
}

export default {
  id: 'saltwater-city',
  title: 'Saltwater City',
  kind: 'Open-world crime',
  text: 'Roam a beach city on foot or by car. Take jobs, buy things, and see how much trouble you can get away with.',
  category: 'action',
  players: { max: 1 },
  order: 50,
  main: true, // one of the five big games, listed first
  ready: true,
  progress,
  art,
}
