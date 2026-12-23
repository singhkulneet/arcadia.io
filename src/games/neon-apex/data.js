// Neon Apex: all original content (city, crews, drivers, cars, tracks, events).
export const CITY = 'Vesper Harbor';

// speed m/s, accel m/s^2, turn rad/s, grip 1/s, nitro = burn efficiency
export const CARS = [
  { id: 'kestrel', name: 'Halvard Kestrel', blurb: 'Light hatch. Honest and forgiving.', price: 0,
    speed: 62, accel: 19, turn: 1.85, grip: 8.5, nitro: 1.0, body: { len: 4.1, wid: 1.9, roof: 1.38, nose: 0.72, tail: 0.95, spoiler: 0.18, cab: -0.25 } },
  { id: 'mako', name: 'Brakka Mako V8', blurb: 'Big engine, long hood, loves to slide.', price: 9000,
    speed: 71, accel: 23, turn: 1.7, grip: 7.6, nitro: 1.05, body: { len: 4.8, wid: 2.05, roof: 1.28, nose: 0.82, tail: 0.92, spoiler: 0.12, cab: -0.55 } },
  { id: 'lumen', name: 'Sorei Lumen GT', blurb: 'Surgical corners and a long nitro burn.', price: 18000,
    speed: 75, accel: 24, turn: 2.05, grip: 9.6, nitro: 1.25, body: { len: 4.4, wid: 2.0, roof: 1.18, nose: 0.6, tail: 0.88, spoiler: 0.3, cab: -0.15 } },
  { id: 'vanta', name: 'Obsidian Vanta', blurb: 'The fastest thing in the harbor.', price: 36000,
    speed: 84, accel: 28, turn: 1.95, grip: 9.0, nitro: 1.2, body: { len: 4.6, wid: 2.12, roof: 1.08, nose: 0.52, tail: 0.86, spoiler: 0.34, cab: 0.1 } }
];

export const PAINTS = [0x12d6ff, 0xff2a6d, 0xffd319, 0x8cff3a, 0x9b4dff, 0xff7a18, 0xe8eef5, 0x1a1d27];
export const GLOWS = [0x00e5ff, 0xff00aa, 0x39ff14, 0xffaa00, 0x8844ff, 0xff2020];
export const UPGRADES = [
  { id: 'engine', name: 'Engine', desc: 'Top speed and acceleration' },
  { id: 'tyres', name: 'Tyres', desc: 'Cornering and grip' },
  { id: 'nitro', name: 'Nitro', desc: 'Longer, stronger boost' }
];
export const UPGRADE_COST = [2500, 5500, 11000];

// Each track: radii around a loop (metres) and matching heights. Star-shaped, so it never crosses itself.
export const TRACKS = [
  { id: 'dock', name: 'Dockside Loop', seed: 11, width: 11,
    r: [300, 300, 250, 210, 260, 320, 330, 260, 200, 230, 300, 310], h: [0, 0, 0, 2, 4, 2, 0, 0, 0, 0, 0, 0],
    sky: [0x070a1f, 0x3a1757], fog: 0x1a1038, neon: [0x00e5ff, 0xff2a6d, 0xffd319], rain: 0.7, tall: 0.6 },
  { id: 'mile', name: 'Neon Mile', seed: 27, width: 11,
    r: [430, 400, 270, 180, 170, 270, 420, 440, 330, 220, 250, 340, 270, 340], h: [0, 0, 3, 6, 6, 3, 0, 0, 0, 0, 2, 2, 0, 0],
    sky: [0x0a0620, 0x5a1650], fog: 0x23103a, neon: [0xff2a6d, 0x9b4dff, 0x00e5ff], rain: 0.4, tall: 1.0 },
  { id: 'overpass', name: 'Overpass Run', seed: 43, width: 10,
    r: [330, 260, 340, 270, 190, 200, 300, 380, 280, 350, 260, 190, 240, 320], h: [0, 8, 16, 18, 14, 6, 0, 0, 4, 10, 14, 10, 4, 0],
    sky: [0x02121a, 0x0d4a57], fog: 0x08262f, neon: [0x39ff14, 0x00e5ff, 0xffffff], rain: 1.0, tall: 0.8 },
  { id: 'glass', name: 'Glassworks', seed: 59, width: 10,
    r: [280, 170, 300, 190, 310, 200, 290, 160, 280, 210, 320, 190], h: [0, 0, 4, 4, 0, 0, 6, 8, 6, 0, 0, 0],
    sky: [0x140604, 0x5c2410], fog: 0x2a100c, neon: [0xff7a18, 0xffd319, 0xff2a6d], rain: 0.15, tall: 0.5 },
  { id: 'skyline', name: 'Skyline Apex', seed: 77, width: 10.5,
    r: [420, 450, 360, 220, 300, 420, 260, 180, 320, 440, 340, 200, 230, 380, 300, 390], h: [4, 10, 20, 26, 22, 14, 8, 2, 0, 0, 6, 12, 16, 12, 6, 4],
    sky: [0x040316, 0x1d2a7a], fog: 0x10143a, neon: [0x00e5ff, 0x9b4dff, 0xff2a6d], rain: 0.55, tall: 1.3 }
];

export const CREWS = [
  { id: 'tide', name: 'Tide Runners', color: 0x00e5ff, boss: 'Marisol "Riptide" Vey', car: 'mako',
    intro: 'The docks are ours, rookie. Cross the line behind us and keep driving.' },
  { id: 'saints', name: 'Copper Saints', color: 0xffaa00, boss: 'Deacon "Halo" Obi', car: 'lumen',
    intro: 'You drive loud. The Saints like quiet, clean lines. Show me one.' },
  { id: 'viper', name: 'Glass Vipers', color: 0x39ff14, boss: 'Juno "Fang" Kade', car: 'vanta',
    intro: 'Nobody has taken the Apex from me. Nobody gets close enough to try.' }
];
export const DRIVERS = ['Pax', 'Nilo', 'Sable', 'Bram', 'Kiko', 'Orla', 'Tavi', 'Wren', 'Dex', 'Yara'];

// type: circuit | duel | drift | pursuit | knockout. level scales rival cars.
export const EVENTS = [
  { id: 't1', crew: 'tide', type: 'circuit', track: 'dock', laps: 2, level: 0, cash: 2500, name: 'First Night Out' },
  { id: 't2', crew: 'tide', type: 'drift', track: 'glass', laps: 1, level: 0, cash: 2500, target: 3500, name: 'Wet Paint' },
  { id: 'k1', crew: 'tide', type: 'knockout', track: 'dock', laps: 99, level: 0, cash: 3500, name: 'Last One Out' },
  { id: 't3', crew: 'tide', type: 'pursuit', track: 'mile', laps: 2, level: 0, cash: 3000, name: 'Harbor Patrol' },
  { id: 't4', crew: 'tide', type: 'duel', track: 'dock', laps: 2, level: 0, cash: 5000, name: 'Boss: Riptide' },
  { id: 's1', crew: 'saints', type: 'circuit', track: 'mile', laps: 2, level: 1, cash: 4500, name: 'The Long Mile' },
  { id: 's2', crew: 'saints', type: 'circuit', track: 'overpass', laps: 2, level: 1, cash: 5000, name: 'High Water' },
  { id: 'k2', crew: 'saints', type: 'knockout', track: 'mile', laps: 99, level: 1, cash: 6500, name: 'Thinning the Flock' },
  { id: 's3', crew: 'saints', type: 'drift', track: 'overpass', laps: 1, level: 1, cash: 5000, target: 5000, name: 'Sermon in Smoke' },
  { id: 's4', crew: 'saints', type: 'duel', track: 'glass', laps: 3, level: 1, cash: 9000, name: 'Boss: Halo' },
  { id: 'v1', crew: 'viper', type: 'pursuit', track: 'overpass', laps: 2.5, level: 2, cash: 8000, name: 'Dragnet' },
  { id: 'v2', crew: 'viper', type: 'circuit', track: 'glass', laps: 3, level: 2, cash: 8500, name: 'Furnace' },
  { id: 'k3', crew: 'viper', type: 'knockout', track: 'skyline', laps: 99, level: 2, cash: 12000, name: 'Cold Blood' },
  { id: 'v3', crew: 'viper', type: 'circuit', track: 'skyline', laps: 2, level: 2, cash: 10000, name: 'Above the Clouds' },
  { id: 'v4', crew: 'viper', type: 'duel', track: 'skyline', laps: 3, level: 3, cash: 25000, name: 'Boss: Fang' }
];

export const DIFFICULTY = {
  fun:    { id: 'fun',    name: 'Fun',    skill: 0.835, rubberAhead: 0.21, rubberBehind: 0.065, assist: 1.0, wall: 0.12, cash: 1.0, nitroRegen: 0.055, aiNitro: false, block: 0, cops: 2, copSpeed: 0.92, ram: 0.028,
              rivalPower: 0.965, targetScale: 0.7, knockout: 24 },
  hard:   { id: 'hard',   name: 'Hard',   skill: 0.99, rubberAhead: 0.05, rubberBehind: 0.10, assist: 0.35, wall: 0.55, cash: 1.5, nitroRegen: 0.015, aiNitro: true, block: 0.5, cops: 3, copSpeed: 1.04, ram: 0.09, rivalPower: 1.012, targetScale: 1, knockout: 21 },
  brutal: { id: 'brutal', name: 'Brutal', skill: 1.08, rubberAhead: 0.0,  rubberBehind: 0.14, assist: 0.0, wall: 1.0, cash: 2.2, nitroRegen: 0.0, aiNitro: true, block: 1.0, cops: 4, copSpeed: 1.10, ram: 0.15, rivalPower: 1.015, targetScale: 1, knockout: 19 }
};

// Effective stats for a car with upgrade levels 0..3.
export function carStats(id, up) {
  const c = CARS.find(x => x.id === id) || CARS[0];
  const e = (up && up.engine) || 0, t = (up && up.tyres) || 0, n = (up && up.nitro) || 0;
  return { id: c.id, name: c.name, body: c.body,
    speed: c.speed * (1 + 0.045 * e), accel: c.accel * (1 + 0.07 * e),
    turn: c.turn * (1 + 0.04 * t), grip: c.grip * (1 + 0.07 * t), nitro: c.nitro * (1 + 0.14 * n) };
}
