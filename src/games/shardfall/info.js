// What the menu shows. It loads with the menu, so keep the game itself out of here.
import { svg, grad } from '../../shell/art-kit.js'
import progress from './progress.js'

export default {
  id: 'shardfall',
  title: 'Shardfall',
  kind: 'Brick breaker',
  text: 'Relight a dark cathedral, window by window, with a ball of light. Time your tap to burn straight through the glass.',
  category: 'classic',
  players: { max: 1 },
  orientation: 'landscape',
  order: 110,
  ready: true,
  progress,
  art: () => svg('shardfall', grad('sf1', [[0, '#0b0f24'], [1, '#3a1650']]), `<rect width="200" height="280" fill="url(#sf1)"/>` + [0, 1, 2, 3, 4].map(r => [0, 1, 2, 3].map(c => `<rect x="${12 + c * 45}" y="${40 + r * 19}" width="41" height="15" rx="3" fill="${['#ff6fae', '#a57bff', '#4fd8ff', '#63e6a2', '#ffd34d'][r]}" opacity="${(r * 3 + c) % 7 === 3 ? 0.15 : 1}"/>`).join('')).join('') +
    '<path d="M60 236 L112 168 L134 134" stroke="#9fdcff" stroke-width="5" opacity=".45" fill="none" stroke-linecap="round"/><circle cx="134" cy="134" r="18" fill="#9fdcff" opacity=".3"/><circle cx="134" cy="134" r="8" fill="#fff"/><rect x="28" y="238" width="78" height="13" rx="6.5" fill="#6fc3ff"/><path d="M126 120 l10 -16 4 14Z M150 128 l18 -5 -10 14Z" fill="#4fd8ff"/>'),
}
