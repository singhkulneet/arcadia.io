// Every game is listed here already. A game shows as "Coming soon" until its own index.js says ready: true.
import neonApex from './neon-apex/index.js'
import ironCircuit from './iron-circuit/index.js'
import ruckusIsles from './ruckus-isles/index.js'
import skytether from './skytether/index.js'
import saltwaterCity from './saltwater-city/index.js'
import sandbox from './sandbox/index.js'

export const games = Object.fromEntries([neonApex, ironCircuit, ruckusIsles, skytether, saltwaterCity, ...(__DEV__ ? [sandbox] : [])].filter(g => g.ready).map(g => [g.id, g]))
