// What the menu shows. It loads with the menu, so keep the game itself out of here.
import { svg, grad } from '../../shell/art-kit.js'
import progress from './progress.js'

const art = () => svg('tread-duel', grad('td-bg', [[0, '#1b1a26'], [1, '#3a3240']]),
  `<rect width="200" height="280" fill="url(#td-bg)"/><path d="M24 92h62v16H24zM114 172h62v16h-62zM92 120h16v42H92z" fill="#8d776a"/><g transform="translate(58 216) rotate(-55)"><rect x="-23" y="-23" width="46" height="10" rx="4" fill="#12141c"/><rect x="-23" y="13" width="46" height="10" rx="4" fill="#12141c"/><rect x="-20" y="-15" width="40" height="30" rx="7" fill="#35d6ff"/><rect x="4" y="-4" width="28" height="8" fill="#dfe6f5"/><circle r="11" fill="#0a6fa8"/></g><g transform="translate(146 60) rotate(125)"><rect x="-23" y="-23" width="46" height="10" rx="4" fill="#12141c"/><rect x="-23" y="13" width="46" height="10" rx="4" fill="#12141c"/><rect x="-20" y="-15" width="40" height="30" rx="7" fill="#ff5d7a"/><rect x="4" y="-4" width="28" height="8" fill="#dfe6f5"/><circle r="11" fill="#a81f45"/></g><path d="M82 184L176 128L128 82" fill="none" stroke="#ffc46b" stroke-width="3" stroke-dasharray="10 6"/><circle cx="128" cy="82" r="6" fill="#fff6dd"/>`)

export default {
  id: 'tread-duel',
  title: 'Tread Duel',
  kind: 'Tank battle',
  text: 'Drive round the walls and bank shells off them. Watch out for your own.',
  category: 'duel',
  players: { max: 2, on: 'both' },
  orientation: 'any',
  order: 92,
  ready: true,
  progress,
  art,
}
