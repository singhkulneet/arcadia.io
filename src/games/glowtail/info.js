// What the menu shows. It loads with the menu, so keep the game itself out of here.
import { svg, grad } from '../../shell/art-kit.js'
import progress from './progress.js'

export default {
  id: 'glowtail',
  title: 'Glowtail',
  kind: 'Snake and lasso',
  text: 'Grow a lantern worm on night dew, and loop your body around moths to catch them.',
  category: 'classic',
  players: { max: 1 },
  orientation: 'landscape',
  order: 111,
  ready: true,
  progress,
  art: () => svg('glowtail', grad('gt1', [[0, '#0d2a24'], [1, '#04080c']]), `<rect width="200" height="280" fill="url(#gt1)"/><path d="M40 240 C40 190 160 210 160 150 C160 92 46 108 52 158 C56 196 118 186 112 148" stroke="#4fcf6a" stroke-width="24" fill="none" stroke-linecap="round"/><path d="M40 240 C40 190 160 210 160 150 C160 92 46 108 52 158 C56 196 118 186 112 148" stroke="#c8ff70" stroke-width="7" stroke-dasharray="2 20" fill="none" stroke-linecap="round"/><circle cx="112" cy="148" r="17" fill="#c4ff7e"/><circle cx="106" cy="142" r="5" fill="#fff"/><circle cx="119" cy="142" r="5" fill="#fff"/><circle cx="106" cy="141" r="2.4" fill="#17210f"/><circle cx="119" cy="141" r="2.4" fill="#17210f"/><g fill="#ffb8f0"><ellipse cx="90" cy="142" rx="9" ry="7" transform="rotate(30 90 142)"/><ellipse cx="74" cy="142" rx="9" ry="7" transform="rotate(-30 74 142)"/></g><path d="M82 136 v14" stroke="#4a3550" stroke-width="3"/><path d="M150 46 c14 16 13 28 0 28 s-14 -12 0 -28Z" fill="#8fe9ff"/><circle cx="150" cy="62" r="24" fill="#8fe9ff" opacity=".18"/><g fill="#fff2a0"><circle cx="34" cy="60" r="3"/><circle cx="74" cy="96" r="2"/><circle cx="172" cy="232" r="3"/></g>`),
}
