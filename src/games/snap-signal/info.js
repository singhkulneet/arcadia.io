// What the menu shows. It loads with the menu, so keep the game itself out of here.
import { svg, grad } from '../../shell/art-kit.js'
import progress from './progress.js'

const art = () => svg('snap-signal', grad('ss-bg', [[0, '#10142a'], [1, '#262f5e']]),
  `<rect width="200" height="280" fill="url(#ss-bg)"/><circle cx="100" cy="130" r="62" fill="#1b2242" stroke="#4a568c" stroke-width="5"/><circle cx="100" cy="130" r="56" fill="#57e389" opacity=".25"/><circle cx="100" cy="130" r="40" fill="#57e389"/><circle cx="86" cy="115" r="10" fill="#fff" opacity=".5"/><circle cx="103" cy="46" r="24" fill="#000" opacity=".4"/><circle cx="100" cy="40" r="24" fill="#a81f45"/><circle cx="100" cy="38" r="20" fill="#ff5d7a"/><circle cx="100" cy="37" r="10" fill="#a81f45"/><circle cx="103" cy="238" r="24" fill="#000" opacity=".4"/><circle cx="100" cy="232" r="24" fill="#0a6fa8"/><circle cx="100" cy="230" r="20" fill="#35d6ff"/><circle cx="100" cy="229" r="10" fill="#0a6fa8"/><path d="M30 130h18M152 130h18M46 76l13 13M154 76l-13 13M46 184l13-13M154 184l-13-13" stroke="#ffd166" stroke-width="5" stroke-linecap="round"/>`)

export default {
  id: 'snap-signal',
  title: 'Snap Signal',
  kind: 'Reaction duel',
  text: 'Wait for the signal and be first to tap. Jump early and the other side scores.',
  category: 'duel',
  players: { max: 2, on: 'both' },
  orientation: 'any',
  order: 94,
  ready: true,
  progress,
  art,
}
