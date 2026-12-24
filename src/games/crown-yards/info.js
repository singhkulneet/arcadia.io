// What the menu shows. It loads with the menu, so keep the game itself out of here.
import { svg, grad, rnd } from '../../shell/art-kit.js'
import progress from './progress.js'

function art() {
  const r = rnd(11)
  let crowd = '', lines = ''
  const fans = ['#ffd45c', '#e8eefc', '#e0386b', '#4aa3d8', '#2f6b3a']
  for (let i = 0; i < 260; i++) crowd += `<rect x="${(r() * 200).toFixed(1)}" y="${(66 + r() * 52).toFixed(1)}" width="2.4" height="3" fill="${fans[Math.floor(r() * fans.length)]}" opacity=".7"/>`
  for (let i = 0; i < 7; i++) { const y = 132 + i * i * 3.4 + i * 6; lines += `<path d="M0 ${y.toFixed(0)}H200" stroke="#fff" stroke-width="${(0.8 + i * 0.4).toFixed(1)}" opacity=".6"/>` }
  const lamp = x => `<path d="M${x} 66V20" stroke="#5a6682" stroke-width="3"/><circle cx="${x}" cy="20" r="22" fill="url(#cy-glow)"/><rect x="${x - 10}" y="15" width="20" height="9" rx="2" fill="#fff8e0"/>`
  const runner = `<g transform="translate(98 196)"><ellipse cx="2" cy="52" rx="40" ry="7" fill="#000" opacity=".3"/><path d="M-4 8L-26 30L-40 26" stroke="#d9dce2" stroke-width="13" fill="none" stroke-linecap="round"/><path d="M6 10L22 28L14 50" stroke="#d9dce2" stroke-width="13" fill="none" stroke-linecap="round"/><path d="M-6 10L6 -34" stroke="#6b3fa0" stroke-width="27" stroke-linecap="round"/><ellipse cx="8" cy="-34" rx="24" ry="13" fill="#7c4bb8"/><path d="M-10 -32L-30 -14L-44 -24" stroke="#b87a52" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M22 -30L30 -8L12 -4" stroke="#b87a52" stroke-width="9" fill="none" stroke-linecap="round"/><ellipse cx="14" cy="-4" rx="12" ry="7" transform="rotate(-24 14 -4)" fill="#8a4a22"/><path d="M10 -6l8 -3" stroke="#fff" stroke-width="1.6"/><circle cx="14" cy="-56" r="16" fill="#bff2ff"/><path d="M2 -66Q14 -76 28 -64" stroke="#6b3fa0" stroke-width="4" fill="none"/><path d="M18 -54h15M20 -47h11M32 -55l-2 10" stroke="#3a4358" stroke-width="2.4" fill="none"/></g>`
  return svg('cy', grad('cy-sky', [[0, '#05081a'], [1, '#27406e']]) + grad('cy-turf', [[0, '#256030'], [1, '#3f9a46']]) +
    '<radialGradient id="cy-glow"><stop offset="0" stop-color="#fff6d0" stop-opacity=".9"/><stop offset="1" stop-color="#fff6d0" stop-opacity="0"/></radialGradient>',
    `<rect width="200" height="280" fill="url(#cy-sky)"/>${lamp(30)}${lamp(170)}<rect y="64" width="200" height="58" fill="#161c34"/>${crowd}<rect y="120" width="200" height="160" fill="url(#cy-turf)"/>${lines}
    <path d="M100 122V98M72 98H128M72 98V60M128 98V60" stroke="#ffd23a" stroke-width="4" fill="none"/>${runner}`)
}

export default {
  id: 'crown-yards',
  title: 'Crown Yards',
  kind: 'Football',
  text: 'Call the play, then throw it, run it and tackle it yourself. Quick games or a season to the Crown Game.',
  category: 'sports',
  players: { max: 1 },
  order: 55,
  ready: true,
  progress,
  art,
}
