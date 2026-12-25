// What the menu shows. It loads with the menu, so keep the game itself out of here.
import { svg, grad } from '../../shell/art-kit.js'
import progress from './progress.js'

function art() {
  const isle = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-44 0 q8 26 24 32 l8 22 11 -13 7 9 9 -20 q20 -8 29 -30Z" fill="#8a5a3c"/><path d="M-20 32 l8 22 11 -13 7 9 9 -20 -14 -14Z" fill="#6d432c"/><path d="M-48 1 q2 -11 14 -10 q34 -5 68 0 q12 0 14 9 q-8 9 -17 4 q-9 9 -20 2 q-10 9 -22 0 q-11 7 -20 0 q-10 5 -17 -5Z" fill="#53c26b"/><path d="M-44 -4 q40 -9 86 -1" stroke="#a6ec8a" stroke-width="3" fill="none" stroke-linecap="round"/></g>`
  const cloud = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 0 q2 -13 15 -11 q8 -14 23 -5 q14 -3 15 9 q9 2 6 9 H2 q-6 0 -2 -2Z" fill="#fff" opacity=".88"/>`
  const pal = (x, y, c, face) => `<g transform="translate(${x} ${y})"><path d="M-10 0 q-3 -21 10 -21 q13 0 10 21Z" fill="${c}"/><circle cx="${face * 3 - 3}" cy="-12" r="1.9" fill="#20233a"/><circle cx="${face * 3 + 3}" cy="-12" r="1.9" fill="#20233a"/><path d="M-9 -4 l-7 -7 M9 -4 l7 -8" stroke="${c}" stroke-width="4.5" stroke-linecap="round"/></g>`
  return svg('ri', grad('ri1', [[0, '#2f9fe8'], [0.65, '#9fe2f5'], [1, '#fff0c4']]),
    `<rect width="200" height="280" fill="url(#ri1)"/><circle cx="158" cy="52" r="20" fill="#fff6cf"/>
    ${cloud(8, 66, 1)}${cloud(126, 108, 0.8)}${cloud(-14, 236, 1.6)}${cloud(108, 262, 1.7)}
    ${isle(48, 122, 0.6)}${isle(156, 152, 0.62)}${isle(98, 196, 1.28)}
    ${pal(70, 185, '#ff7a59', 1)}${pal(122, 185, '#7a5cff', -1)}${pal(156, 147, '#ffcb3d', -1)}
    <g transform="translate(46 74) rotate(-28)">${pal(0, 0, '#ff5fa2', 1)}</g><path d="M62 98 q-3 12 4 26 M55 100 q-6 10 -3 21" stroke="#fff" stroke-width="2.4" stroke-linecap="round" fill="none"/>`)
}

export default {
  id: 'ruckus-isles',
  title: 'Ruckus Isles',
  kind: 'Platform brawler',
  text: 'Nineteen fighters in five classes knock each other off floating islands. A sixteen-match story, chime runs, an endless Echo rush, and a friend by link.',
  category: 'fighting',
  players: { max: 2, on: 'computer' },
  order: 30,
  main: true, // one of the five big games, listed first
  ready: true,
  progress,
  art,
}
