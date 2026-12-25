// What the menu shows. It loads with the menu, so keep the game itself out of here.
import { svg, grad } from '../../shell/art-kit.js'
import progress from './progress.js'

export default {
  id: 'keystone',
  title: 'Keystone',
  kind: 'Falling stones',
  text: 'Stack carved stones so five of a colour touch and crumble. Play the endless well, or dig relics out of twelve buried sites.',
  category: 'classic',
  players: { max: 1 },
  orientation: 'any',
  order: 112,
  ready: true,
  progress,
  art: () => svg('keystone', grad('ks1', [[0, '#2b1f36'], [1, '#171016']]), `<rect width="200" height="280" fill="url(#ks1)"/>` + ['.........', '....a....', '...aa....', '.........', 'b......c.', 'bbd..eccc', 'eddaaecbb'].map((row, y) => [...row].map((c, x) => c === '.' ? '' : `<rect x="${11 + x * 20}" y="${110 + y * 21}" width="18" height="19" rx="4" fill="${{ a: '#e8625a', b: '#4aa8ff', c: '#52d68a', d: '#f2b93b', e: '#b476f0' }[c]}"/>`).join('')).join('') +
    '<path d="M66 40 h68 l-14 46 h-40Z" fill="#f2b93b" stroke="#ffe9a8" stroke-width="5" stroke-linejoin="round"/><circle cx="100" cy="62" r="46" fill="#ffd76a" opacity=".16"/><path d="M6 258 h188" stroke="#6b5c52" stroke-width="7"/>'),
}
