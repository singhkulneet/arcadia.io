// What the menu shows. It loads with the menu, so keep the game itself out of here.
import { svg, grad } from '../../shell/art-kit.js'
import progress from './progress.js'

export default {
  id: 'relay-run',
  title: 'Relay Run',
  kind: 'Lane crossing',
  text: 'Run power cells across a busy spaceport: dodge drones, ride pallets and jet over trouble.',
  category: 'classic',
  players: { max: 1 },
  orientation: 'landscape',
  order: 113,
  ready: true,
  progress,
  art: () => svg('relay-run', grad('rr1', [[0, '#060a18'], [1, '#1d1840']]), `<rect width="200" height="280" fill="url(#rr1)"/><rect x="0" y="90" width="44" height="190" fill="#39465c"/><rect x="44" y="90" width="44" height="190" fill="#1b2130"/><rect x="88" y="90" width="44" height="190" fill="#0e5a66"/><rect x="132" y="90" width="44" height="190" fill="#1b2130"/><rect x="176" y="90" width="24" height="190" fill="#ffd76a" opacity=".6"/><rect x="51" y="104" width="30" height="52" rx="9" fill="#ff6b5e"/><rect x="139" y="212" width="30" height="52" rx="9" fill="#5fb8ff"/><rect x="92" y="190" width="36" height="66" rx="8" fill="#b8c4d6"/><ellipse cx="76" cy="212" rx="24" ry="8" fill="#000" opacity=".45"/><g transform="translate(78 164)"><rect x="-23" y="-6" width="46" height="34" rx="13" fill="#f1f4fa"/><rect x="-18" y="-27" width="36" height="25" rx="10" fill="#ff8a4a"/><rect x="-10" y="-20" width="24" height="12" rx="5" fill="#10182a"/><path d="M-3 -17 v6 M7 -17 v6" stroke="#7ff5ff" stroke-width="5"/><path d="M0 -27 v-11" stroke="#2b3348" stroke-width="3"/><circle cx="0" cy="-40" r="5" fill="#ffd76a"/><rect x="-8" y="2" width="16" height="19" rx="3" fill="#ffd76a"/></g><path d="M20 200 q14 -26 30 -30" stroke="#8fe9ff" stroke-width="5" fill="none" stroke-linecap="round" stroke-dasharray="3 10"/>`),
}
