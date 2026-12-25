// All tuning lives here: towers, enemies, maps, waves, difficulty rules and keepsakes. No DOM.
export const COLS = 16, ROWS = 8

// dmg per hit, range in cells, cd in seconds. up = [level 2, level 3] costs. specs = the two final forms.
export const TOWERS = {
  brazier: { name: 'Brazier', blurb: 'Quick fire bolts that leave things burning.', cost: 70, color: '#ff8a3d', range: 2.3, dmg: 11, cd: 0.6, burn: 4, up: [60, 110],
    specs: [{ id: 'wildfire', name: 'Wildfire', blurb: 'Fierce burn that leaps to neighbours.', cost: 220 }, { id: 'volley', name: 'Volley', blurb: 'Throws at three targets at once.', cost: 230 }] },
  kiln: { name: 'Kiln', blurb: 'Lobs shells that burst. Cracks armour, misses flyers.', cost: 120, color: '#e8a15a', range: 3, dmg: 34, cd: 2, splash: 1, pierce: true, ground: true, up: [100, 170],
    specs: [{ id: 'bombard', name: 'Great Bombard', blurb: 'A much bigger, heavier blast.', cost: 330 }, { id: 'shatter', name: 'Shatter', blurb: 'Blasts stun and strip armour.', cost: 290 }] },
  bell: { name: 'Frost Bell', short: 'Bell', blurb: 'Tolls to slow everything near and reveal the hidden.', cost: 90, color: '#8fd8ff', range: 1.9, dmg: 4, cd: 1.3, slow: 0.4, up: [80, 130],
    specs: [{ id: 'deep', name: 'Deep Toll', blurb: 'Every third toll holds them still.', cost: 250 }, { id: 'resonance', name: 'Resonance', blurb: 'Those it rings take 35% more damage.', cost: 260 }] },
  coil: { name: 'Storm Coil', short: 'Coil', blurb: 'Lightning that jumps between targets.', cost: 150, color: '#c79bff', range: 2.2, dmg: 17, cd: 0.95, chain: 3, up: [120, 210],
    specs: [{ id: 'tempest', name: 'Tempest', blurb: 'Arcs through seven targets.', cost: 370 }, { id: 'overload', name: 'Overload', blurb: 'Every fourth bolt hits hard and stuns.', cost: 340 }] },
  lens: { name: 'Sun Lens', short: 'Lens', blurb: 'Very long reach. Burns straight through armour.', cost: 190, color: '#ffe27a', range: 5, dmg: 85, cd: 2.4, pierce: true, up: [150, 260],
    specs: [{ id: 'focus', name: 'Focus', blurb: 'Huge damage, double against titans.', cost: 430 }, { id: 'prism', name: 'Prism', blurb: 'Splits into three beams.', cost: 400 }] },
  ballista: { name: 'Pine Ballista', short: 'Ballista', blurb: 'Long bolts that run through a line of them. Double against flyers.', cost: 110, color: '#b8e07a', range: 3.3, dmg: 24, cd: 1.3, line: 3, air: 2, up: [90, 150],
    specs: [{ id: 'skewer', name: 'Skewer', blurb: 'Runs through everything and knocks it back.', cost: 300 }, { id: 'hawk', name: 'Hawk Roost', blurb: 'Very fast. Sees the hidden, tears up flyers.', cost: 280 }] },
  lantern: { name: 'Lantern Post', short: 'Lantern', blurb: 'Towers in its light fire faster, reach further and never freeze. No attack.', cost: 130, color: '#ffcf8a', range: 1.8, lift: [0.12, 0.08, 0], up: [100, 160],
    specs: [{ id: 'beacon', name: 'Great Beacon', blurb: 'A wider light. Towers in it hit 25% harder.', cost: 300 }, { id: 'vigil', name: 'Vigil Flame', blurb: 'Its light burns and reveals all it touches.', cost: 280 }] },
  hive: { name: 'Beehive', short: 'Hive', blurb: 'Pays embers after every wave. No attack.', cost: 140, color: '#ffc94d', range: 0, income: 28, up: [110, 180],
    specs: [{ id: 'queen', name: 'Queen', blurb: 'Much richer harvests.', cost: 280 }, { id: 'swarm', name: 'Warrior Bees', blurb: 'Keeps paying and now stings.', cost: 260 }] },
}
export const ORDER = Object.keys(TOWERS)

export const kindleCost = spec => Math.round(spec.cost * 1.5 / 10) * 10
export function towerStats(type, level, spec) {
  const b = TOWERS[type], k = Math.min(level, 3) - 1
  const s = { ...b, range: b.range * (1 + 0.1 * k), dmg: (b.dmg || 0) * [1, 1.7, 2.7][k], cd: (b.cd || 0) * [1, 0.9, 0.82][k], burn: (b.burn || 0) * [1, 1.8, 3][k],
    splash: (b.splash || 0) * (1 + 0.12 * k), slow: (b.slow || 0) + 0.07 * k, income: (b.income || 0) * [1, 1.8, 2.8][k],
    lift: b.lift ? [b.lift[0] + 0.04 * k, b.lift[1] + 0.02 * k, 0] : null }
  if (spec === 'wildfire') { s.burn *= 3; s.dmg *= 1.3; s.spread = true }
  if (spec === 'volley') { s.shots = 3; s.dmg *= 1.15 }
  if (spec === 'bombard') { s.dmg *= 2; s.splash *= 1.55; s.cd *= 1.1 }
  if (spec === 'shatter') { s.dmg *= 1.4; s.stun = 0.7; s.strip = true }
  if (spec === 'deep') { s.freeze = 3; s.dmg *= 2; s.range *= 1.1 }
  if (spec === 'resonance') { s.expose = 1.35; s.dmg *= 2.5; s.range *= 1.2 }
  if (spec === 'tempest') { s.chain = 7; s.dmg *= 1.25 }
  if (spec === 'overload') { s.over = 4; s.dmg *= 1.5 }
  if (spec === 'focus') { s.dmg *= 2.3; s.titan = 2 }
  if (spec === 'prism') { s.shots = 3; s.dmg *= 1.05 }
  if (spec === 'queen') s.income *= 2
  if (spec === 'swarm') { s.range = 2.2; s.dmg = 20; s.cd = 0.35; s.income *= 1.1 }
  if (spec === 'skewer') { s.line = 99; s.dmg *= 1.7; s.range *= 1.15; s.pin = 0.3 }
  if (spec === 'hawk') { s.cd *= 0.42; s.dmg *= 0.8; s.air = 3; s.sees = true }
  if (spec === 'beacon') { s.range *= 1.3; s.lift = [s.lift[0] + 0.04, s.lift[1] + 0.04, 0.25] }
  if (spec === 'vigil') { s.dmg = 16; s.cd = 0.5; s.sees = true }
  // Kindled: one more step after the final form, for the long nights.
  if (level >= 5) { s.dmg *= 1.6; s.burn *= 1.6; s.range *= 1.08; s.cd *= 0.86; s.income *= 1.5; s.kindled = true; if (s.lift) s.lift = [s.lift[0] + 0.06, s.lift[1] + 0.03, s.lift[2] + (s.lift[2] ? 0.1 : 0)] }
  return s
}

// speed in cells per second. warmth = what the hearth loses if one gets through.
export const FOES = {
  mote: { name: 'Rime Mote', hp: 30, speed: 1.0, pay: 5, warmth: 1, size: 0.26, color: '#bfe9ff' },
  skitter: { name: 'Sleet Skitter', hp: 22, speed: 1.85, pay: 5, warmth: 1, size: 0.22, color: '#9ff5e1' },
  husk: { name: 'Ice Husk', hp: 120, speed: 0.68, pay: 12, warmth: 2, size: 0.36, color: '#7fa6d9', armor: 6, tip: 'Ice Husks are armoured. Kilns and Sun Lenses cut through.' },
  cluster: { name: 'Hail Cluster', hp: 75, speed: 0.9, pay: 8, warmth: 2, size: 0.36, color: '#d6c9ff', split: 4, tip: 'Hail Clusters burst into motes.' },
  moth: { name: 'Frost Moth', hp: 48, speed: 1.15, pay: 9, warmth: 1, size: 0.28, color: '#e9f4ff', fly: true, tip: 'Frost Moths fly straight for the hearth. Kilns cannot reach them.' },
  veil: { name: 'Veiled Wisp', hp: 62, speed: 1.15, pay: 9, warmth: 1, size: 0.27, color: '#8d8cff', hidden: true, tip: 'Veiled Wisps only show up close. A Frost Bell reveals them.' },
  mender: { name: 'Snow Mender', hp: 95, speed: 0.85, pay: 13, warmth: 2, size: 0.32, color: '#8effa9', heal: 0.05, tip: 'Snow Menders heal those around them. Bring them down first.' },
  shell: { name: 'Rime Shell', hp: 85, speed: 0.8, pay: 13, warmth: 2, size: 0.34, color: '#8ff0ff', shield: 7, tip: 'Rime Shells shrug off the first hits. Fast towers, Kilns and Cinder crack them.' },
  herald: { name: 'Gale Herald', hp: 105, speed: 0.95, pay: 14, warmth: 2, size: 0.31, color: '#f2dcff', haste: 0.35, tip: 'Gale Heralds hurry everything near them. Pick them off first.' },
  burrow: { name: 'Drift Burrower', hp: 135, speed: 0.9, pay: 14, warmth: 2, size: 0.33, color: '#d7e6f5', dive: [2.4, 1.7], tip: 'Drift Burrowers tunnel under the snow. Bells, Flares and Cinder bring them up.' },
  snuff: { name: 'Snuffer', hp: 100, speed: 0.85, pay: 15, warmth: 2, size: 0.3, color: '#8fa0d8', chill: 3.5, tip: 'Snuffers freeze a tower as they pass. Lantern light or Cinder keeps it warm.' },
  titan: { name: 'Rime Titan', hp: 1000, speed: 0.45, pay: 160, warmth: 8, size: 0.62, color: '#cfe0ff', armor: 4, boss: true, tip: 'A Rime Titan is coming.' },
  wyrm: { name: 'Rimewyrm', hp: 720, speed: 0.78, pay: 220, warmth: 10, size: 0.5, color: '#9fe8ff', armor: 2, boss: true, dive: [3.4, 1.6], tip: 'The Rimewyrm swims under the snow. Ring it up with a Bell, or send Cinder.' },
  king: { name: 'The Hush', hp: 2300, speed: 0.4, pay: 400, warmth: 99, size: 0.7, color: '#e8f1ff', armor: 5, boss: true, phases: 3, tip: 'The Hush itself is on the trail. Each time it falters it calls a guard and freezes what is near.' },
}

// Fun is meant to be won first time. Harder modes change behaviour as well as numbers.
export const RULES = [
  { id: 'fun', label: 'Fun', hp: 0.74, speed: 0.94, pay: 1.15, embers: 300, warmth: 30, waves: 20, gap: 16, refund: 0.85 },
  { id: 'hard', label: 'Hard', hp: 1.15, speed: 1, pay: 1, embers: 240, warmth: 20, waves: 25, gap: 12, refund: 0.7, titanSpawns: true },
  { id: 'brutal', label: 'Brutal', hp: 1.26, speed: 1.06, pay: 0.95, embers: 230, warmth: 12, waves: 30, gap: 9, refund: 0.6, titanSpawns: true, titanRage: true, mixed: true },
]

// Paths are corner points in cell coordinates; they may start off the board. rocks can't be built on.
export const MAPS = [
  { id: 'pine', name: 'Pine Pass', blurb: 'A long winding trail. A good first watch.', ground: ['#16313a', '#0d1f2b'], path: '#4a4038', tree: '#123f38', hp: 1,
    paths: [[[-1, 1], [4, 1], [4, 6], [8, 6], [8, 2], [12, 2], [12, 5], [15, 5]]],
    rocks: [[1, 3], [2, 5], [6, 3], [10, 0], [10, 5], [14, 1], [6, 0], [14, 7]] },
  { id: 'creek', name: 'Split Creek', blurb: 'Two trails that meet before the hearth.', ground: ['#152c40', '#0b1a2c'], path: '#3e4350', tree: '#14404a', hp: 0.92,
    paths: [[[-1, 1], [5, 1], [5, 4], [11, 4], [11, 2], [15, 2]], [[-1, 6], [8, 6], [8, 4], [11, 4], [11, 2], [15, 2]]],
    rocks: [[2, 3], [2, 4], [7, 2], [13, 5], [13, 0], [9, 0], [0, 4]] },
  { id: 'quarry', name: 'Old Quarry', blurb: 'A short, tight road with little room.', ground: ['#2a2540', '#161228'], path: '#54453e', tree: '#2b3658', hp: 0.95,
    paths: [[[2, -1], [2, 5], [6, 5], [6, 2], [10, 2], [10, 6], [13, 6], [13, 3], [15, 3]]],
    rocks: [[0, 0], [0, 1], [4, 0], [4, 3], [8, 4], [8, 0], [12, 1], [15, 7], [14, 7], [0, 7], [4, 7], [8, 7]] },
  { id: 'summit', name: 'Summit Shrine', blurb: 'The Rime comes from both sides.', ground: ['#203548', '#101a2e'], path: '#514a52', tree: '#1c4652', hp: 0.85,
    paths: [[[-1, 1], [3, 1], [3, 6], [6, 6], [6, 3], [8, 3]], [[16, 6], [12, 6], [12, 1], [10, 1], [10, 4], [8, 4], [8, 3]]],
    rocks: [[1, 4], [14, 3], [8, 0], [8, 7], [5, 1], [11, 7]] },
  { id: 'falls', name: 'Frozen Falls', blurb: 'Ice water cuts the ground in two.', ground: ['#14384a', '#0a2030'], path: '#46525c', tree: '#15494c', hp: 0.95, aurora: true,
    paths: [[[-1, 2], [3, 2], [3, 5], [7, 5], [7, 1], [11, 1], [11, 4], [13, 4], [13, 6], [15, 6]]],
    water: [[5, 0], [5, 1], [5, 2], [5, 3], [9, 3], [9, 4], [9, 5], [9, 6], [9, 7]],
    rocks: [[1, 4], [1, 0], [13, 1], [15, 2], [2, 7]] },
  { id: 'mines', name: 'Cinder Mines', blurb: 'Old coal seams still glow. Something digs below.', ground: ['#2d2030', '#150e1c'], path: '#5c4a3c', tree: '#3a2c40', hp: 1.08, veins: true, boss: 'wyrm', brings: { burrow: 6, husk: 3 },
    paths: [[[-1, 3], [2, 3], [2, 6], [5, 6], [5, 1], [9, 1], [9, 5], [12, 5], [12, 2], [15, 2]]],
    rocks: [[0, 0], [0, 6], [3, 1], [7, 4], [7, 7], [10, 3], [11, 7], [14, 5], [14, 0], [3, 4]] },
  { id: 'aurora', name: 'Aurora Ridge', blurb: 'Two long trails under the northern lights.', ground: ['#1d2250', '#0b0f2a'], path: '#4c4660', tree: '#1b3a5c', hp: 0.85, aurora: true,
    paths: [[[-1, 0], [2, 0], [2, 3], [7, 3], [7, 1], [12, 1], [12, 4], [15, 4]], [[-1, 7], [4, 7], [4, 5], [9, 5], [9, 6], [12, 6], [12, 4], [15, 4]]],
    rocks: [[0, 3], [0, 4], [5, 1], [14, 1], [14, 7], [7, 7], [10, 3]] },
  { id: 'stair', name: 'Glacier Stair', blurb: 'Three trails come down the ice together.', ground: ['#173a52', '#0a1c30'], path: '#4a5868', tree: '#184a58', hp: 0.88, aurora: true, brings: { snuff: 9, moth: 5 },
    paths: [[[-1, 0], [3, 0], [3, 2], [7, 2], [7, 4], [11, 4], [11, 6], [15, 6]], [[-1, 4], [2, 4], [2, 6], [5, 6], [5, 4], [11, 4], [11, 6], [15, 6]], [[9, -1], [9, 2], [13, 2], [13, 4], [11, 4], [11, 6], [15, 6]]],
    water: [[0, 2], [1, 2]],
    rocks: [[5, 1], [1, 7], [8, 6], [13, 7], [15, 3], [11, 0], [4, 3]] },
  { id: 'crown', name: "Winter's Crown", blurb: 'The cold hearth at the top of the world.', ground: ['#232a4e', '#0c1028'], path: '#56566e', tree: '#24385e', hp: 1.35, aurora: true, storm: true, boss: 'king', brings: { herald: 4, snuff: 8, burrow: 10, veil: 6 },
    paths: [[[-1, 0], [14, 0], [14, 7], [1, 7], [1, 2], [11, 2], [11, 5], [5, 5]]],
    rocks: [[0, 4], [15, 3], [7, 3], [3, 4], [12, 4], [9, 6], [6, 1]] },
]

export const PERKS = [
  { id: 'kindling', name: 'Kindling', blurb: '+40 starting embers each level', max: 3 },
  { id: 'stones', name: 'Hearthstones', blurb: '+3 warmth each level', max: 3 },
  { id: 'flare', name: 'Bright Flare', blurb: 'Flare hits harder and returns sooner', max: 3 },
  { id: 'den', name: 'Fox Den', blurb: 'Cinder starts each watch a level higher', max: 3 },
  { id: 'honey', name: 'Wildflowers', blurb: 'Hives pay 12% more each level', max: 3 },
  { id: 'horn', name: "Scout's Horn", blurb: 'Calling a wave early pays 50% more each level', max: 3 },
  { id: 'coals', name: 'Banked Coals', blurb: 'A dying fire flares back once, with 3 warmth each level', max: 3 },
]
export const perkCost = level => level + 1 // stars

// Cinder, the hearth's fox: kills needed for each level, and what a level is worth.
export const FOX_LEVELS = [0, 12, 35, 75, 140]
export const foxStats = level => ({ dmg: 7 + 4 * (level - 1), cd: 0.62 - 0.03 * level, range: 1.05 + 0.08 * level, bites: level >= 4 ? 3 : level >= 2 ? 2 : 1 })

const rand = seed => () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648

/** The same wave number always brings the same company: [{ type, at, path }]. */
export function makeWave(n, map, rule) {
  const r = rand(n * 977 + MAPS.indexOf(map) * 131 + 7), out = [], paths = map.paths.length
  const pool = [['mote', 1], ['skitter', 3], ['husk', 5], ['cluster', 7], ['moth', 8], ['herald', 9], ['veil', 11], ['mender', 13], ['burrow', 14], ['shell', 16], ['snuff', 18]]
    .map(p => [p[0], Math.min(p[1], (map.brings || {})[p[0]] || 99)]).filter(p => n >= p[1])
  const newest = pool.find(p => p[1] === n)
  const titan = n % 10 === 0 || n === rule.waves, big = n === rule.waves || (n > rule.waves && n % 20 === 0) ? map.boss || 'titan' : 'titan'
  let budget = (60 + n * 26 + n * n * 2.2) * (titan ? 0.55 : 1), at = 0
  const groups = rule.mixed ? 4 : n < 4 ? 1 : n < 12 ? 2 : 3
  for (let g = 0; g < groups; g++) {
    const type = g === 0 && newest ? newest[0] : pool[Math.floor(r() * pool.length)][0]
    const f = FOES[type], cost = f.hp * (f.fly ? 1.5 : 1) * (f.speed > 1.5 ? 1.4 : 1) * (f.dive || f.haste ? 1.3 : 1) * (f.chill ? 1.2 : 1)
    const count = Math.max(2, Math.min(26, Math.round(budget / groups / cost * (newest && g === 0 ? 0.8 : 1))))
    const path = Math.floor(r() * paths), gap = type === 'husk' || type === 'mender' ? 1.1 : type === 'skitter' ? 0.35 : 0.6
    for (let i = 0; i < count; i++) { out.push({ type, at, path: paths > 1 && n > 5 && i % 2 ? (path + 1) % paths : path }); at += gap }
    at += rule.mixed ? 0.3 : 1.8
  }
  if (titan) for (let i = 0; i < (big === 'king' ? 1 : Math.max(1, Math.floor(n / 15))); i++) { out.push({ type: i ? 'titan' : big, at: at + i * 5, path: i % paths }) }
  return out.sort((a, b) => a.at - b.at)
}
export const hpScale = n => 1 + 0.08 * (n - 1) + 0.0065 * (n - 1) * (n - 1)
