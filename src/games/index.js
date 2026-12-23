// Finished games. A game appears in the menu as "Coming soon" until it is listed here with ready: true.
import neonApex from './neon-apex/index.js'
import sandbox from './sandbox/index.js'

export const games = Object.fromEntries([neonApex, ...(__DEV__ ? [sandbox] : [])].filter(g => g.ready).map(g => [g.id, g]))
