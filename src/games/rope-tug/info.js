// What the menu shows. It loads with the menu, so keep the game itself out of here.
import { svg, grad } from '../../shell/art-kit.js'
import progress from './progress.js'

const art = () => svg('rope-tug', grad('rt-bg', [[0, '#2b2058'], [1, '#f08a55']]),
  `<rect width="200" height="280" fill="url(#rt-bg)"/><circle cx="100" cy="170" r="34" fill="#ffd696"/><path d="M0 204q50-20 100 0t100-4V280H0z" fill="#3c2342"/><ellipse cx="100" cy="222" rx="30" ry="9" fill="#1e140f"/><path d="M18 166H182" stroke="#d9ad6c" stroke-width="4"/><path d="M92 168h16l-8 20z" fill="#fff"/><g transform="translate(48 208) scale(1 1)"><path d="M14 0L0 -26L-12 2" stroke="#191422" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M0 -26L-14 -56" stroke="#35d6ff" stroke-width="18" stroke-linecap="round"/><circle cx="-20" cy="-76" r="11" fill="#f1c08f"/><path d="M-10 -52L18 -42" stroke="#f1c08f" stroke-width="6" stroke-linecap="round"/></g><g transform="translate(152 208) scale(-1 1)"><path d="M14 0L0 -26L-12 2" stroke="#191422" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M0 -26L-14 -56" stroke="#ff5d7a" stroke-width="18" stroke-linecap="round"/><circle cx="-20" cy="-76" r="11" fill="#f1c08f"/><path d="M-10 -52L18 -42" stroke="#f1c08f" stroke-width="6" stroke-linecap="round"/></g><circle cx="100" cy="70" r="26" fill="none" stroke="#fff" stroke-width="4"/><circle cx="100" cy="70" r="40" fill="none" stroke="#ffd166" stroke-width="3" opacity=".7"/>`)

export default {
  id: 'rope-tug',
  title: 'Rope Tug',
  kind: 'Tug of war',
  text: 'Heave on the beat to drag the other team into the mud. Mash and you slip.',
  category: 'duel',
  players: { max: 2, on: 'both' },
  orientation: 'landscape',
  order: 93,
  ready: true,
  progress,
  art,
}
