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
    speed: 84, accel: 28, turn: 1.95, grip: 9.0, nitro: 1.2, body: { len: 4.6, wid: 2.12, roof: 1.08, nose: 0.52, tail: 0.86, spoiler: 0.34, cab: 0.1 } },
  { id: 'specter', name: 'Meridian Specter', blurb: 'Built for a works team that never raced it. Nothing here is faster.', price: 60000,
    speed: 89, accel: 30, turn: 2.02, grip: 9.5, nitro: 1.3, body: { len: 4.75, wid: 2.16, roof: 1.02, nose: 0.48, tail: 0.8, spoiler: 0.24, cab: 0.22 } }
];

export const PAINTS = [0x12d6ff, 0xff2a6d, 0xffd319, 0x8cff3a, 0x9b4dff, 0xff7a18, 0xe8eef5, 0x1a1d27];
export const GLOWS = [0x00e5ff, 0xff00aa, 0x39ff14, 0xffaa00, 0x8844ff, 0xff2020];
// Reputation: earned by winning and by driving with style. Each rank opens a nitro flame colour.
export const RANKS = [
  { at: 0, name: 'Nobody' }, { at: 400, name: 'Street Name' }, { at: 1200, name: 'Regular' }, { at: 2600, name: 'Contender' },
  { at: 4800, name: 'Headliner' }, { at: 8000, name: 'Harbor Elite' }, { at: 13000, name: 'Apex Legend' }
];
export const rankOf = rep => { let i = 0; while (i < RANKS.length - 1 && rep >= RANKS[i + 1].at) i++; return i; };
export const FLAMES = [0x4db2ff, 0xb26bff, 0x58ff8a, 0xffb02e, 0xf2f6ff, 0xff3a4a, 0xff5ad2];   // one per rank
export const UPGRADES = [
  { id: 'engine', name: 'Engine', desc: 'Top speed and acceleration' },
  { id: 'tyres', name: 'Tyres', desc: 'Cornering and grip' },
  { id: 'nitro', name: 'Nitro', desc: 'Longer, stronger boost' }
];
export const UPGRADE_COST = [2500, 5500, 11000];

// Settings give each course its own light, weather and scenery. Colours are 0xRRGGBB.
// sun and amb are light strengths, wet is how much the road mirrors, cut is the bloom threshold.
export const SETTINGS = {
  rain:   { sky: [0x070a1f, 0x3a1757], fog: 0x1a1038, accent: 0x5a6cc8, sunCol: 0x596080, sunDir: [-0.4, 0.8, 0.3], amb: 0x6b6d85, road: 0x0e0f16, ground: 0x0b0c12,
            wet: 0.6, rain: 0.7, snow: 0, day: 0, scape: 0, fogK: 1.45, cut: 0.55, bloom: 0.85 },
  sunset: { sky: [0x35418a, 0xffa25c], fog: 0xd98a6a, accent: 0xff8a5a, sunCol: 0xffb070, sunDir: [-0.7, 0.32, 0.45], amb: 0x8a6f86, road: 0x3b3440, ground: 0xb08a64,
            wet: 0, rain: 0, snow: 0, day: 0.75, scape: 2, fogK: 1.1, cut: 0.86, bloom: 0.55 },
  day:    { sky: [0x2f7fd6, 0xc4e6f7], fog: 0xb6daee, accent: 0x6aa8d8, sunCol: 0xfff0d0, sunDir: [0.45, 0.75, -0.3], amb: 0x8d9bb4, road: 0x454a55, ground: 0x2d6f9c,
            wet: 0, rain: 0, snow: 0, day: 1, scape: 0, fogK: 0.95, cut: 0.92, bloom: 0.35 },
  desert: { sky: [0x3d8ad0, 0xf2d6ae], fog: 0xe3c29a, accent: 0xd89a60, sunCol: 0xe0c498, sunDir: [-0.5, 0.7, -0.35], amb: 0x8f7f7c, road: 0x4a403c, ground: 0xc98d55,
            wet: 0, rain: 0, snow: 0, day: 1, scape: 3, fogK: 0.9, cut: 0.92, bloom: 0.22 },
  snow:   { sky: [0x2b4570, 0xb9c8e0], fog: 0xaab9d2, accent: 0x8aa4d0, sunCol: 0xe8ecff, sunDir: [0.55, 0.5, 0.35], amb: 0x8791ad, road: 0x3c4350, ground: 0xd5dfee,
            wet: 0.16, rain: 0, snow: 1, day: 1, scape: 1, fogK: 1.25, cut: 0.93, bloom: 0.4 },
  forest: { sky: [0x3b86cf, 0xd3ecea], fog: 0xbcdcd2, accent: 0x7ab890, sunCol: 0xfff2c8, sunDir: [0.35, 0.72, 0.45], amb: 0x84968c, road: 0x3f434a, ground: 0x4c8a3c,
            wet: 0, rain: 0, snow: 0, day: 1, scape: 2, fogK: 0.95, cut: 0.92, bloom: 0.35 }
};

// A course can adjust its setting with `look`, for instance the same city on a clear night.
export const settingOf = def => Object.assign({}, SETTINGS[def.setting] || SETTINGS.rain, def.look);

// Each track: radii around a loop (metres) and matching heights. Star-shaped, so it never crosses itself.
export const TRACKS = [
  { id: 'dock', name: 'Dockside Loop', setting: 'rain', seed: 11, width: 11,
    r: [300, 300, 250, 210, 260, 320, 330, 260, 200, 230, 300, 310], h: [0, 0, 0, 2, 4, 2, 0, 0, 0, 0, 0, 0],
    neon: [0x00e5ff, 0xff2a6d, 0xffd319], tall: 0.6 },
  { id: 'mile', name: 'Sunset Strand', setting: 'sunset', seed: 27, width: 11,
    r: [430, 400, 270, 180, 170, 270, 420, 440, 330, 220, 250, 340, 270, 340], h: [0, 0, 3, 7, 7, 3, 0, 0, 0, 0, 3, 3, 0, 0],
    neon: [0xfff0dd, 0xff6a4a, 0xffc04a], tall: 0.45 },
  { id: 'overpass', name: 'Cloudline Bridge', setting: 'day', seed: 43, width: 10.5,
    r: [330, 260, 340, 270, 190, 200, 300, 380, 280, 350, 260, 190, 240, 320], h: [3, 10, 18, 20, 16, 8, 3, 3, 6, 12, 16, 12, 6, 3],
    neon: [0xf4f8ff, 0x1d7fd8, 0xff8a3a], tall: 0.8 },
  { id: 'glass', name: 'Redrock Gulch', setting: 'desert', seed: 59, width: 11,
    r: [280, 190, 300, 210, 310, 220, 290, 190, 280, 230, 320, 210], h: [0, 5, 14, 6, 0, 4, 16, 24, 12, 3, 9, 2],
    neon: [0xfff0dd, 0xc8452a, 0xffb030], tall: 1 },
  { id: 'skyline', name: 'Frostline Pass', setting: 'snow', seed: 77, width: 11,
    r: [420, 450, 360, 220, 300, 420, 260, 190, 320, 440, 340, 210, 240, 380, 300, 390], h: [4, 10, 20, 28, 24, 14, 8, 2, 0, 0, 6, 14, 20, 14, 8, 4],
    neon: [0xf4f8ff, 0xd8323c, 0x2a6ad8], tall: 1.3 },
  { id: 'fern', name: 'Fernwood Run', setting: 'forest', seed: 91, width: 11.5,
    r: [320, 340, 280, 240, 300, 360, 300, 230, 270, 350, 310, 260], h: [2, 5, 10, 7, 2, 0, 4, 12, 9, 3, 0, 0],
    neon: [0xf6f4ea, 0xd8402c, 0xffc436], tall: 0.6 },
  { id: 'arcade', name: 'Neon Arcade', setting: 'rain', seed: 107, width: 10.5,
    look: { rain: 0, wet: 0.32, sky: [0x04051a, 0x2a1a66], fog: 0x1c1446, accent: 0xff4fb0, fogK: 1.25, bloom: 0.95 },
    r: [250, 205, 265, 190, 255, 200, 275, 215, 240, 190, 265, 210], h: [0, 0, 2, 5, 3, 0, 0, 0, 3, 6, 3, 0],
    neon: [0xff4fb0, 0x8a5cff, 0x2ee6ff], tall: 1.4 },
  { id: 'marsh', name: 'Saltmarsh Causeway', setting: 'day', seed: 131, width: 12,
    look: { sky: [0x33408a, 0xffc4ae], fog: 0xe6b9b4, accent: 0xff9ab0, sunCol: 0xffcfae, sunDir: [0.62, 0.3, -0.5], amb: 0x8f8498, ground: 0x3f8088, fogK: 1.2, bloom: 0.5, cut: 0.88 },
    r: [470, 480, 440, 370, 410, 480, 450, 350, 390, 470], h: [0, 0, 2, 5, 3, 0, 0, 3, 4, 1],
    neon: [0xfff0e6, 0xff7a6a, 0x4ab8c8], tall: 0.5 }
];

export const ITEMS = {
  charge: { name: 'OVERCHARGE', hint: 'long turbo' },
  pulse:  { name: 'SHOCKWAVE',  hint: 'stuns cars around you' },
  drone:  { name: 'SEEKER',     hint: 'chases the car ahead' },
  mine:   { name: 'STATIC MINE', hint: 'drops behind you' },
  shield: { name: 'BARRIER',    hint: 'blocks one hit' }
};

export const CREWS = [
  { id: 'tide', name: 'Tide Runners', color: 0x00e5ff, boss: 'Marisol "Riptide" Vey', car: 'mako',
    intro: 'The docks are ours, rookie. Cross the line behind us and keep driving.' },
  { id: 'saints', name: 'Copper Saints', color: 0xffaa00, boss: 'Deacon "Halo" Obi', car: 'lumen',
    intro: 'You drive loud. The Saints like quiet, clean lines. Show me one.' },
  { id: 'viper', name: 'Glass Vipers', color: 0x39ff14, boss: 'Juno "Fang" Kade', car: 'vanta',
    intro: 'Nobody has taken the Apex from me. Nobody gets close enough to try.' },
  { id: 'port', name: 'Meridian Port Holdings', color: 0xf2f6ff, boss: 'Cassius "Null" Wray', car: 'specter',
    intro: 'This is not personal. It is a contract. I am paid to finish in front of you, and I always have.' }
];
export const DRIVERS = ['Pax', 'Nilo', 'Sable', 'Bram', 'Kiko', 'Orla', 'Tavi', 'Wren', 'Dex', 'Yara'];

// The regulars. Each drives in a way you can learn: who squeezes, who tucks in behind you, who brakes too late.
// aggro leans on the car beside it, block covers the inside when you are behind, draft hunts a tow, keen goes
// out of its way for pickups, brave brakes late and now and then too late, clean never fires at anyone,
// start is a jump off the line, close is extra pace on the last lap, corner and straight shape the car.
export const ROSTER = {
  Pax:   { style: 'Bruiser', paint: 0xd8402c, bio: 'Drove a tow truck for six years. Still thinks paint is for trading.', aggro: 1, block: 0.3, keen: 0.3, straight: 1.01, corner: 0.98 },
  Nilo:  { style: 'Shadow', paint: 0x6a7388, bio: 'Has never led a lap he did not have to. Check your mirror.', draft: 1, keen: 0.5, close: 0.012 },
  Sable: { style: 'Purist', paint: 0xe8eef5, bio: 'No items, no contact, no wasted road. The quiet one.', clean: 1, keen: 0, corner: 1.035, straight: 0.99 },
  Bram:  { style: 'Late braker', paint: 0xff7a18, bio: 'Brakes where other people turn in. Sometimes a little after.', brave: 1, keen: 0.4 },
  Kiko:  { style: 'Gambler', paint: 0x9b4dff, bio: 'Will cross three lanes for a crystal and use it before it stops glowing.', keen: 1, quick: 1, aggro: 0.3 },
  Orla:  { style: 'Gatekeeper', paint: 0x1f9d6b, bio: 'Getting alongside her is easy. Getting past is the trouble.', block: 1, keen: 0.3, corner: 1.01 },
  Tavi:  { style: 'Rocket', paint: 0xffd319, bio: 'Gone before the lamps finish. Catch her in the bends.', start: 1, straight: 1.004, corner: 0.95, keen: 0.5 },
  Wren:  { style: 'Closer', paint: 0x12d6ff, bio: 'Sleeps through lap one. Wide awake for the last.', close: 0.03, start: -1, keen: 0.6 },
  Dex:   { style: 'Showboat', paint: 0xff2a6d, bio: 'Would rather land a flip than win. Annoyingly, often does both.', show: 1, keen: 0.9, brave: 0.4, straight: 1.006 },
  Yara:  { style: 'Metronome', paint: 0x8cff3a, bio: 'Same lap, every lap, to the tenth. Beat the lap and you beat her.', keen: 0.5, steady: 1, corner: 1.02, straight: 1.004 }
};

// type: circuit | duel | drift | pursuit | knockout | trap (speed cameras) | dash (checkpoints against the clock).
// level scales rival cars. field names the drivers, for races where it matters who turns up.
export const EVENTS = [
  { id: 't1', crew: 'tide', type: 'circuit', track: 'fern', laps: 2, level: 0, cash: 2500, name: 'Opening Run', ease: 0.95 },
  { id: 't2', crew: 'tide', type: 'drift', track: 'glass', laps: 1, level: 0, cash: 2500, target: 9000, name: 'Wet Paint' },
  { id: 'k1', crew: 'tide', type: 'knockout', track: 'fern', laps: 99, level: 0, cash: 3500, name: 'Last One Out' },
  { id: 't3', crew: 'tide', type: 'pursuit', track: 'mile', laps: 2, level: 0, cash: 3000, name: 'Harbor Patrol' },
  { id: 't4', crew: 'tide', type: 'duel', track: 'dock', laps: 2, level: 0, cash: 5000, name: 'Boss: Riptide' },
  { id: 's1', crew: 'saints', type: 'circuit', track: 'mile', laps: 2, level: 1, cash: 4500, name: 'The Long Mile' },
  { id: 's2', crew: 'saints', type: 'circuit', track: 'overpass', laps: 2, level: 1, cash: 5000, name: 'High Water' },
  { id: 'k2', crew: 'saints', type: 'knockout', track: 'mile', laps: 99, level: 1, cash: 6500, name: 'Thinning the Flock' },
  { id: 's3', crew: 'saints', type: 'drift', track: 'overpass', laps: 1, level: 1, cash: 5000, target: 15000, name: 'Sermon in Smoke' },
  { id: 's4', crew: 'saints', type: 'duel', track: 'glass', laps: 3, level: 1, cash: 9000, name: 'Boss: Halo' },
  { id: 'v1', crew: 'viper', type: 'pursuit', track: 'overpass', laps: 2.5, level: 2, cash: 8000, name: 'Dragnet' },
  { id: 'v2', crew: 'viper', type: 'circuit', track: 'fern', laps: 3, level: 2, cash: 8500, name: 'Furnace' },
  { id: 'k3', crew: 'viper', type: 'knockout', track: 'skyline', laps: 99, level: 2, cash: 12000, name: 'Cold Blood' },
  { id: 'v3', crew: 'viper', type: 'circuit', track: 'skyline', laps: 2, level: 2, cash: 10000, name: 'Above the Clouds' },
  { id: 'v4', crew: 'viper', type: 'duel', track: 'skyline', laps: 3, level: 3, cash: 25000, name: 'Boss: Fang' },
  { id: 'h1', crew: 'port', type: 'trap', track: 'marsh', laps: 2, level: 3, cash: 12000, target: 2800, name: 'Paper Trail' },
  { id: 'h2', crew: 'port', type: 'dash', track: 'arcade', laps: 2, level: 3, cash: 13000, name: 'Evidence Run' },
  { id: 'h3', crew: 'port', type: 'pursuit', track: 'marsh', laps: 2, level: 3, cash: 15000, name: 'Closing the Harbor' },
  { id: 'h4', crew: 'port', type: 'circuit', track: 'arcade', laps: 3, level: 3, cash: 16000, name: 'Old Scores',
    field: ['Marisol "Riptide" Vey', 'Deacon "Halo" Obi', 'Juno "Fang" Kade', 'Sable', 'Bram'] },
  { id: 'h5', crew: 'port', type: 'duel', track: 'skyline', laps: 3, level: 3, cash: 40000, name: 'Boss: Null' }
];

// items: how often rivals turn a pickup on you (seconds of hesitation).
// heat: seconds for a police chase to climb one level, up to heatMax (plus the event's level). gap: metres left open in a roadblock. clock: how generous the checkpoint timer is.
export const DIFFICULTY = {
  fun:    { id: 'fun',    name: 'Fun',    skill: 0.97, rubberAhead: 0.10, rubberBehind: 0.2, assist: 0.7, wall: 0.15, cash: 1.0, nitroRegen: 0.04, aiNitro: true, block: 0, cops: 2, copSpeed: 0.95, ram: 0.045,
              rivalPower: 1.015, targetScale: 0.8, knockout: 23, hesitate: 3.5, heat: 18, heatMax: 3, gap: 9.5, clock: 1.16 },
  hard:   { id: 'hard',   name: 'Hard',   skill: 1.03, rubberAhead: 0.035, rubberBehind: 0.22, assist: 0.3, wall: 0.55, cash: 1.5, nitroRegen: 0.015, aiNitro: true, block: 0.5, cops: 3, copSpeed: 1.05, ram: 0.09, rivalPower: 1.022, targetScale: 1, knockout: 21, hesitate: 1.8, heat: 14, heatMax: 4, gap: 8, clock: 0.97 },
  brutal: { id: 'brutal', name: 'Brutal', skill: 1.12, rubberAhead: 0.0,  rubberBehind: 0.21, assist: 0.0, wall: 1.0, cash: 2.2, nitroRegen: 0.0, aiNitro: true, block: 1.0, cops: 4, copSpeed: 1.10, ram: 0.15, rivalPower: 1.06, targetScale: 1, knockout: 19, hesitate: 0.7, heat: 12, heatMax: 5, gap: 7, clock: 0.9 }
};

export const DIFFICULTIES = [DIFFICULTY.fun, DIFFICULTY.hard, DIFFICULTY.brutal];

// Effective stats for a car with upgrade levels 0..3.
export function carStats(id, up) {
  const c = CARS.find(x => x.id === id) || CARS[0];
  const e = (up && up.engine) || 0, t = (up && up.tyres) || 0, n = (up && up.nitro) || 0;
  return { id: c.id, name: c.name, body: c.body,
    speed: c.speed * (1 + 0.045 * e), accel: c.accel * (1 + 0.07 * e),
    turn: c.turn * (1 + 0.04 * t), grip: c.grip * (1 + 0.07 * t), nitro: c.nitro * (1 + 0.14 * n) };
}
