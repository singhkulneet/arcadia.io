// What the menu shows. It loads with the menu, so keep the game itself out of here.
import { svg, grad } from '../../shell/art-kit.js'
import progress from './progress.js'

const art = () => svg('glide-rink', grad('gr-bg', [[0, '#0b1729'], [1, '#1d3a5c']]),
  `<rect width="200" height="280" fill="url(#gr-bg)"/><rect x="22" y="24" width="156" height="232" rx="18" fill="#132b47" stroke="#50618c" stroke-width="5"/><path d="M24 140H176" stroke="#8fd8ff" stroke-width="2"/><circle cx="100" cy="140" r="32" fill="none" stroke="#8fd8ff" stroke-width="2"/><path d="M66 27a34 34 0 0 0 68 0" fill="none" stroke="#ff5d7a" stroke-width="3"/><path d="M66 253a34 34 0 0 1 68 0" fill="none" stroke="#35d6ff" stroke-width="3"/><circle cx="125" cy="72" r="21" fill="#000" opacity=".4"/><circle cx="122" cy="66" r="21" fill="#a81f45"/><circle cx="122" cy="64" r="17" fill="#ff5d7a"/><circle cx="122" cy="63" r="9" fill="#a81f45"/><circle cx="79" cy="212" r="21" fill="#000" opacity=".4"/><circle cx="76" cy="206" r="21" fill="#0a6fa8"/><circle cx="76" cy="204" r="17" fill="#35d6ff"/><circle cx="76" cy="203" r="9" fill="#0a6fa8"/><path d="M88 190L112 140" stroke="#bfe9ff" stroke-width="10" opacity=".25" stroke-linecap="round"/><circle cx="112" cy="138" r="12" fill="#dff1ff"/><circle cx="112" cy="138" r="5" fill="#15243c"/>`)

export default {
  id: 'glide-rink',
  title: 'Glide Rink',
  kind: 'Table hockey',
  text: 'Slap the puck past the other end. Play the computer, or lay the screen flat and play a friend.',
  category: 'duel',
  players: { max: 2, on: 'both' },
  orientation: 'any',
  order: 90,
  ready: true,
  progress,
  art,
}
