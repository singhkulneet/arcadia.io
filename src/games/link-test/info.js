// What the menu shows. It loads with the menu, so keep the game itself out of here.
import { svg, grad } from '../../shell/art-kit.js'
import progress from './progress.js'

const art = () => svg('link-test', grad('lt-bg', [[0, '#0d1b2a'], [1, '#1f3f5b']]),
  `<rect width="200" height="280" fill="url(#lt-bg)"/><path d="M52 92 Q100 140 148 188" stroke="#7fe3ff" stroke-width="4" stroke-dasharray="3 9" stroke-linecap="round" fill="none"/>
  <rect x="26" y="40" width="52" height="92" rx="9" fill="#101820" stroke="#ffcf5c" stroke-width="4"/><circle cx="52" cy="86" r="13" fill="#ffcf5c"/>
  <rect x="122" y="148" width="52" height="92" rx="9" fill="#101820" stroke="#7fe3ff" stroke-width="4"/><circle cx="148" cy="194" r="13" fill="#7fe3ff"/>`)

export default {
  id: 'link-test',
  title: 'Link Test',
  kind: 'Online test for two',
  text: 'Join a friend over the internet by trading two links, then see how quick the connection is. A trial run for online matches.',
  category: 'duel',
  players: { min: 2, max: 2, on: 'both' },
  orientation: 'any',
  order: 99,
  ready: true,
  progress,
  art,
}
