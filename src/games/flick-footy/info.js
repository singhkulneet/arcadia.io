// What the menu shows. It loads with the menu, so keep the game itself out of here.
import { svg, grad } from '../../shell/art-kit.js'
import progress from './progress.js'

const art = () => svg('flick-footy', grad('ff-bg', [[0, '#0d2b22'], [1, '#1f7a4a']]),
  `<rect width="200" height="280" fill="url(#ff-bg)"/><path d="M0 0h200v46H0zM0 92h200v46H0zM0 184h200v46H0z" fill="#fff" opacity=".05"/><path d="M16 140H184M60 20h80v34H60zM60 260h80v-34H60z" fill="none" stroke="#fff" stroke-width="2" opacity=".7"/><circle cx="100" cy="140" r="36" fill="none" stroke="#fff" stroke-width="2" opacity=".7"/><circle cx="63" cy="94" r="17" fill="#000" opacity=".4"/><circle cx="60" cy="88" r="17" fill="#a81f45"/><circle cx="60" cy="86" r="14" fill="#ff5d7a"/><circle cx="60" cy="85" r="7" fill="#a81f45"/><circle cx="145" cy="80" r="17" fill="#000" opacity=".4"/><circle cx="142" cy="74" r="17" fill="#a81f45"/><circle cx="142" cy="72" r="14" fill="#ff5d7a"/><circle cx="142" cy="71" r="7" fill="#a81f45"/><circle cx="153" cy="202" r="17" fill="#000" opacity=".4"/><circle cx="150" cy="196" r="17" fill="#0a6fa8"/><circle cx="150" cy="194" r="14" fill="#35d6ff"/><circle cx="150" cy="193" r="7" fill="#0a6fa8"/><circle cx="69" cy="230" r="17" fill="#000" opacity=".4"/><circle cx="66" cy="224" r="17" fill="#0a6fa8"/><circle cx="66" cy="222" r="14" fill="#35d6ff"/><circle cx="66" cy="221" r="7" fill="#0a6fa8"/><path d="M66 224L96 160" stroke="#ffd166" stroke-width="4" stroke-dasharray="4 6" stroke-linecap="round"/><circle cx="104" cy="142" r="11" fill="#f7f7fb"/><circle cx="104" cy="142" r="4" fill="#222a3a"/>`)

export default {
  id: 'flick-footy',
  title: 'Flick Football',
  kind: 'Finger football',
  text: 'Take turns flicking your discs into the ball. Three goals wins.',
  category: 'duel',
  players: { max: 2, on: 'both' },
  orientation: 'any',
  order: 91,
  ready: true,
  progress,
  art,
}
