// Every folder in src/games/ that has an info.js, found at build time. Adding a game means adding a folder.
import found from 'games:all'
import { isFavorite } from '../core/profile.js'

/** Menu groups, in the order their buttons appear. A game names one in its info.js. */
export const CATEGORIES = {
  racing: 'Racing',
  fighting: 'Fighting',
  action: 'Action',
  sports: 'Sports',
  strategy: 'Strategy',
  duel: 'Duels',
  party: 'Party',
  classic: 'Classics',
}

export const catalog = found
  .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title))
  .map(g => ({ ...g, art: g.art() }))

if (__DEV__ && location.hash.includes('many')) { // see how the menu copes with a long list
  const cats = Object.keys(CATEGORIES)
  for (let i = 0; i < 18; i++) catalog.push({ ...catalog[i % 5], id: 'copy-' + i, title: `${catalog[i % 5].title} ${i + 2}`, category: cats[i % 7], players: i % 3 ? { max: 1 } : { max: 2, on: 'both' }, ready: i % 4 > 0 })
}

export const infoOf = id => catalog.find(g => g.id === id)
export const titleOf = id => (infoOf(id) || { title: id }).title

const TOUCH = matchMedia('(pointer: coarse)').matches
/** Can two people play this on the device in front of them? */
export const playableTogether = g => g.players.max > 1 && (g.players.on === 'both' || !g.players.on || (g.players.on === 'touch') === TOUCH)
export function playersText(g) {
  if (g.players.max < 2) return '1 player'
  const { min = 1, max } = g.players, count = min === max ? `${max} players` : `${min} to ${max} players`
  return count + (playableTogether(g) ? '' : g.players.on === 'computer' ? ' on a computer' : ' on a touchscreen')
}

/** The buttons above the games. Each one appears only when it would narrow the list to two games or more. */
export function filters(recent) {
  const all = [['all', 'All', () => true]]
  const rest = [['together', 'With a friend', playableTogether], ...Object.entries(CATEGORIES).map(([id, label]) => [id, label, g => g.category === id])]
    .filter(([id, , test]) => { const n = catalog.filter(test).length; return (n > 1 || (id === 'together' && n)) && n < catalog.length })
  if (catalog.some(g => isFavorite(g.id))) all.push(['favorites', 'Favorites', g => isFavorite(g.id)])
  if (catalog.length > 6 && recent.length) all.push(['recent', 'Recent', g => recent.includes(g.id)])
  return rest.length ? [...all, ...rest] : all
}
