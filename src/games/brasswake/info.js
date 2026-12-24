// What the menu shows. It loads with the menu, so keep the game itself out of here.
import { svg, grad } from '../../shell/art-kit.js'
import progress from './progress.js'

export default {
  id: "brasswake",
  title: "Brasswake",
  kind: 'What it is, in two or three words',
  text: 'What you do in it, in a sentence or two.',
  category: 'classic', // one of CATEGORIES in src/shell/catalog.js
  players: { max: 1 }, // or { max: 2, on: 'touch' | 'computer' | 'both' } for people sharing one device
  orientation: 'landscape', // or 'portrait' or 'any'
  order: 270,
  ready: false, // true when it's worth playing
  progress,
  art: () => svg("brasswake", grad('brasswake-sky', [[0, '#2f9fe8'], [1, '#fff0c4']]), '<rect width="200" height="280" fill="url(#brasswake-sky)"/>'),
}
