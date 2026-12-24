// Ruckus Isles: fighters, moves, stages and the Isle Tour. Pure data, no drawing.

// Moves are in 60ths of a second. Hit circles are relative to the feet, +x forward.
// angle: launch direction in degrees (0 forward, 90 up, 270 down). kb: launch speed at 0%. grow: extra per 100%.
const M = (anim, start, active, rec, dmg, kb, grow, angle, hx, hy, r, more) => ({ anim, start, active, rec, dmg, kb, grow, angle, hx, hy, r, ...more })

export const NORMALS = {
  jab1: M('jabA', 3, 3, 9, 3, 3, 1, 30, 1.0, 1.15, 0.6, { next: 'jab2' }),
  jab2: M('jabB', 3, 3, 10, 3, 3, 1, 30, 1.05, 1.15, 0.6, { next: 'jab3' }),
  jab3: M('kick', 5, 4, 18, 6, 8, 9, 40, 1.2, 1.0, 0.75),
  // Tilts: a direction held, then attack. Quick, safe, good for starting a string.
  ftilt: M('kick', 6, 4, 12, 8, 6, 8, 35, 1.25, 0.95, 0.75),
  utilt: M('upper', 5, 5, 12, 6, 6.5, 7, 92, 0.35, 2.0, 0.85),
  dtilt: M('sweep', 5, 3, 11, 6, 5, 6, 75, 1.1, 0.3, 0.75),
  // Smashes: flick a direction and attack together. Slow, chargeable, finishers.
  side: M('punch', 11, 4, 23, 13, 7.5, 16, 35, 1.35, 1.05, 0.8, { lunge: 6, charge: true }),
  up: M('upper', 8, 6, 17, 10, 9, 14, 88, 0.45, 2.15, 0.95, { charge: true }),
  down: M('sweep', 7, 5, 18, 9, 7, 12, 25, 1.15, 0.35, 0.85, { both: true, charge: true }),
  dash: M('slide', 6, 12, 18, 9, 8, 9, 55, 0.9, 0.6, 0.85, { lunge: 11 }),
  nair: M('spin', 4, 14, 10, 8, 6, 9, 45, 0.3, 1.0, 1.15, { both: true, lag: 6 }),
  fair: M('airkick', 7, 6, 14, 11, 7, 13, 38, 1.1, 1.0, 0.85, { lag: 10 }),
  bair: M('backkick', 8, 5, 14, 12, 8, 14, 145, -1.15, 1.05, 0.85, { lag: 9 }),
  uair: M('flip', 6, 7, 13, 9, 7, 12, 85, 0.1, 2.2, 0.95, { lag: 8 }),
  dair: M('stomp', 10, 9, 18, 12, 6, 13, 275, 0.15, 0.0, 0.85, { dive: -15, lag: 15 }),
  mallet: M('mallet', 14, 6, 22, 18, 12, 20, 48, 1.4, 1.2, 1.25),
  grab: M('jabB', 6, 4, 22, 0, 0, 0, 40, 1.0, 1.1, 0.55, { grab: true }),
}

// Special kinds are handled in sim.js.
const S = (kind, anim, more) => ({ kind, anim, start: 12, active: 6, rec: 18, dmg: 9, kb: 7, grow: 10, angle: 45, hx: 1, hy: 1, r: 0.9, ...more })
const F = (id, name, title, color, weight, speed, jump, air, power, blurb, labels, neutral, side, up, down, more) =>
  ({ id, name, title, color, weight, speed, jump, air, power, blurb, labels, specials: { neutral, side, up, down }, ...more })

export const FIGHTERS = [
  F('tamsin', 'Tamsin', 'Sky courier', '#ff7a59', 0.94, 9.4, 21.1, 8.4, 1.0, 'Quick on her feet. Her kite-blade flies out and comes back.',
    ['Kite blade', 'Gust dash', 'Spiral updraft', 'Whirlwind'],
    S('boomerang', 'throw', { dmg: 8, start: 14, rec: 16, kb: 6, grow: 8 }),
    S('lunge', 'dashstrike', { dmg: 10, speed: 21, start: 10, active: 14, rec: 16, angle: 40 }),
    S('rise', 'rise', { dmg: 3, speed: 24, drift: 9, start: 5, active: 24, rec: 6, angle: 80, every: 6 }),
    S('spin', 'whirl', { dmg: 3, start: 8, active: 30, rec: 14, r: 1.7, hx: 0, kb: 5, grow: 6, angle: 70, every: 8 }),
    { super: 'storm', superName: 'Hundred Kites' }),
  F('gruff', 'Gruff', 'Mossback golem', '#8fc16a', 1.22, 6.4, 21.4, 5.8, 0.98, 'Heavy and slow to launch. Every hit of his lands like a rockslide.',
    ['Boulder (hold)', 'Shoulder quake', 'Geyser leap', 'Land slam'],
    S('charge', 'throw', { dmg: 11, start: 14, rec: 22, speed: 12, lift: 7, gravity: 22, size: 0.55, shot: 'rock', kb: 8, grow: 12 }),
    S('lunge', 'shoulder', { dmg: 13, speed: 16, start: 14, active: 20, rec: 22, angle: 35, armor: true, kb: 9, grow: 13 }),
    S('rise', 'rise', { dmg: 12, speed: 24, drift: 7, start: 7, active: 18, rec: 10, angle: 82 }),
    S('slam', 'slam', { dmg: 15, start: 16, active: 6, rec: 24, r: 2.6, hx: 0, hy: 0.4, angle: 75, kb: 10, grow: 13 }),
    { super: 'quake', superName: 'Mountain Waking', big: 1.18 }),
  F('zibby', 'Zibby', 'Spring tinker', '#3fd1a0', 0.94, 8.6, 22.3, 8.6, 1.05, 'A frog on spring boots. Highest jumps, and leaves surprises behind.',
    ['Ricochet cog', 'Tongue dart', 'Super spring', 'Pop mine'],
    S('shot', 'throw', { dmg: 7, start: 9, rec: 14, speed: 18, lift: 2, gravity: 16, size: 0.4, shot: 'gear', bounce: 3, kb: 5, grow: 7 }),
    S('tether', 'cast', { dmg: 9, start: 9, active: 8, rec: 16, len: 4.6, r: 0.6, angle: 145, kb: 9, grow: 3 }),
    S('rise', 'spring', { dmg: 8, speed: 28, drift: 10, start: 4, active: 14, rec: 6, angle: 85, refresh: true }),
    S('mine', 'slam', { dmg: 14, start: 10, rec: 18, kb: 10, grow: 14, angle: 80 }),
    { super: 'quake', superName: 'Grand Contraption' }),
  F('ember', 'Ember', 'Lantern spirit', '#ffc247', 0.86, 7.6, 18.4, 7.8, 1.04, 'Floats on warm air and fights from range with living flame.',
    ['Wisp (hold)', 'Flicker', 'Kindle float', 'Flare burst'],
    S('charge', 'cast', { dmg: 6, start: 12, rec: 22, speed: 13, lift: 0, gravity: 0, size: 0.42, shot: 'flame', life: 46, kb: 5, grow: 6 }),
    S('teleport', 'cast', { dmg: 9, start: 12, active: 6, rec: 22, dist: 5.5, r: 1.3, hx: 0, angle: 55 }),
    S('fly', 'rise', { dmg: 2, speed: 9.5, drift: 7.5, start: 10, active: 32, rec: 10, angle: 80, every: 9 }),
    S('burst', 'slam', { dmg: 12, start: 30, active: 5, rec: 28, r: 2.2, hx: 0, hy: 1, angle: 60, kb: 9, grow: 14 }),
    { super: 'beam', superName: 'Lighthouse', floaty: 0.72 }),
  F('marrow', 'Marrow', 'Crab corsair', '#e85d75', 1.12, 7.4, 21.0, 6.6, 0.98, 'One enormous claw, long reach and a counter for the impatient.',
    ['Bubble volley', 'Claw charge', 'Cutlass cyclone', 'Shell counter'],
    S('shot', 'cast', { dmg: 3, start: 10, rec: 18, speed: 10, lift: 1.5, gravity: -3, size: 0.48, shot: 'bubble', count: 4, life: 80, kb: 4, grow: 3 }),
    S('lunge', 'shoulder', { dmg: 14, speed: 18, start: 16, active: 14, rec: 20, angle: 40, kb: 9, grow: 15 }),
    S('rise', 'whirl', { dmg: 3, speed: 23, drift: 8.5, start: 6, active: 24, rec: 8, angle: 75, every: 6 }),
    S('counter', 'guard', { dmg: 14, start: 4, active: 26, rec: 20, kb: 11, grow: 14, angle: 40 }),
    { super: 'rush', superName: 'Claw Tide', reach: 1.18, unlock: 2 }),
  F('volt', 'Volt', 'Storm bot', '#6fb6ff', 0.86, 10.6, 23.0, 9.4, 1.1, 'A runaway weather drone. Blazing fast, light, and full of sparks.',
    ['Zap (hold)', 'Arc dash', 'Blink', 'Thunderhead'],
    S('charge', 'cast', { dmg: 6, start: 7, rec: 12, speed: 24, lift: 0, gravity: 0, size: 0.32, shot: 'spark', life: 40, kb: 4, grow: 6 }),
    S('lunge', 'dashstrike', { dmg: 9, speed: 28, start: 7, active: 10, rec: 12, angle: 50 }),
    S('teleport', 'cast', { dmg: 9, start: 6, active: 8, rec: 8, dist: 8, up: true, r: 1.3, hx: 0, angle: 80 }),
    S('bolt', 'slam', { dmg: 15, start: 22, active: 8, rec: 22, r: 1.1, hx: 0, angle: 80, kb: 9, grow: 15 }),
    { super: 'beam', superName: 'Jet Stream', unlock: 5 }),
  F('juniper', 'Juniper', 'Wayfinder', '#2fb8b0', 1.0, 9, 21.1, 8, 1.02, 'A mapmaker with a compass-needle rapier, a chain hook and a satchel of tricks.',
    ['Signal flare', 'Chain lash', 'Skyhook', 'Powder pot'],
    S('shot', 'throw', { dmg: 10, start: 16, rec: 18, speed: 16, lift: 3, gravity: 9, size: 0.34, shot: 'flare', kb: 7, grow: 10, boom: true }),
    S('tether', 'throw', { dmg: 8, start: 11, active: 8, rec: 18, len: 5.6, r: 0.55, angle: 140, kb: 11, grow: 3 }),
    S('hook', 'rise', { dmg: 9, speed: 22, drift: 8, start: 8, active: 18, rec: 8, angle: 80 }),
    S('mine', 'slam', { dmg: 15, start: 12, rec: 18, kb: 10, grow: 14, angle: 80 }),
    { super: 'storm', superName: 'True North', reach: 1.12 }),
  F('bulwark', 'Bulwark', 'Beetle smith', '#7c5cd6', 1.34, 5.8, 21.9, 5.4, 0.86, 'The heaviest of all. Small hits bounce off his shell, and his hammer arm does not miss twice.',
    ['Ingot lob', 'Horn charge', 'Wing burst', 'Forge quake'],
    S('shot', 'throw', { dmg: 15, start: 20, rec: 22, speed: 10, lift: 11, gravity: 26, size: 0.55, shot: 'ingot', kb: 10, grow: 13 }),
    S('lunge', 'shoulder', { dmg: 16, speed: 19, start: 18, active: 18, rec: 24, angle: 42, armor: true, kb: 10, grow: 15 }),
    S('fly', 'rise', { dmg: 3, speed: 11, drift: 7, start: 9, active: 36, rec: 8, angle: 82, every: 8, armor: true }),
    S('slam', 'slam', { dmg: 17, start: 20, active: 6, rec: 28, r: 3, hx: 0, hy: 0.3, angle: 78, kb: 10, grow: 14 }),
    { super: 'quake', superName: 'Anvil of the World', big: 1.3, armor: 6 }),
  F('inkwell', 'Inkwell', 'Deep-sea painter', '#f267a6', 0.94, 7.6, 19.8, 7.8, 1.1, 'An octopus with a loaded brush. Charge the ink cannon and keep them away.',
    ['Ink cannon (hold)', 'Splatter', 'Ink jet', 'Blot burst'],
    S('charge', 'cast', { dmg: 8, start: 10, rec: 18, speed: 19, lift: 0, gravity: 0, size: 0.4, shot: 'ink', life: 80, kb: 6, grow: 10 }),
    S('shot', 'throw', { dmg: 5, start: 8, rec: 16, speed: 15, lift: 4, gravity: 18, size: 0.3, shot: 'ink', count: 3, kb: 4, grow: 6 }),
    S('jet', 'spin', { dmg: 8, speed: 18, start: 8, active: 22, rec: 6, angle: 75 }),
    S('burst', 'slam', { dmg: 13, start: 18, active: 6, rec: 20, r: 2.5, hx: 0, hy: 0.8, angle: 70, kb: 9, grow: 13 }),
    { super: 'beam', superName: 'Midnight Flood' }),
  F('rook', 'Rook', 'Heron knight', '#f08a3c', 1.1, 7.8, 21.2, 7, 0.95, 'A patient duelist with a greatsword of river stone. Long, heavy, decisive cuts.',
    ['Gathered cleave (hold)', 'Reed cutter', 'Rising talon', 'Stillwater'],
    S('cleave', 'mallet', { dmg: 14, start: 16, active: 6, rec: 24, r: 1.5, hx: 1.4, hy: 1.1, angle: 40, kb: 9, grow: 14 }),
    S('lunge', 'dashstrike', { dmg: 12, speed: 20, start: 13, active: 13, rec: 22, angle: 45, r: 1.2, hx: 1.3, kb: 8, grow: 13 }),
    S('rise', 'whirl', { dmg: 4, speed: 25, drift: 7, start: 8, active: 22, rec: 10, angle: 84, every: 6 }),
    S('counter', 'guard', { dmg: 16, start: 6, active: 22, rec: 22, kb: 11, grow: 15, angle: 38 }),
    { super: 'rush', superName: 'Thousand Reeds', reach: 1.35 }),
  F('nim', 'Nim', 'Moth dancer', '#c9b6ff', 0.82, 8.4, 18.2, 9.6, 1.04, 'Light as dust, with three mid-air jumps and a dance no one can follow.',
    ['Moon dust', 'Silk dash', 'Wingbeat', 'Cocoon twirl'],
    S('shot', 'cast', { dmg: 5, start: 10, rec: 14, speed: 7, lift: 0.5, gravity: -1, size: 0.55, shot: 'dust', count: 2, life: 100, kb: 5, grow: 8 }),
    S('lunge', 'dashstrike', { dmg: 9, speed: 22, start: 8, active: 14, rec: 12, angle: 65, hop: 5 }),
    S('rise', 'spring', { dmg: 8, speed: 22, drift: 11, start: 4, active: 14, rec: 4, angle: 80, refresh: true }),
    S('spin', 'whirl', { dmg: 3, start: 6, active: 32, rec: 12, r: 1.5, hx: 0, kb: 5, grow: 7, angle: 80, every: 8 }),
    { super: 'storm', superName: 'Moonfall', floaty: 0.7, jumps: 3 }),
]
// How each one falls: top fall speed, gravity, and grip on the floor.
const PHYSICS = {
  tamsin: { fall: 20, grav: 1, grip: 0.34 },
  gruff: { fall: 24, grav: 1.1, grip: 0.26 },
  zibby: { fall: 20, grav: 0.98, grip: 0.3 },
  ember: { fall: 14, grav: 0.76, grip: 0.24 },
  marrow: { fall: 23, grav: 1.06, grip: 0.28 },
  volt: { fall: 25, grav: 1.16, grip: 0.4 },
  juniper: { fall: 21, grav: 1, grip: 0.33 },
  bulwark: { fall: 26, grav: 1.18, grip: 0.24 },
  inkwell: { fall: 18, grav: 0.9, grip: 0.28 },
  rook: { fall: 22, grav: 1.05, grip: 0.3 },
  nim: { fall: 13, grav: 0.72, grip: 0.3 },
}
for (const f of FIGHTERS) Object.assign(f, PHYSICS[f.id])
export const fighterById = id => FIGHTERS.find(f => f.id === id) || FIGHTERS[0]

// Platforms: x centre, y top, w width, solid (main ground with grabbable edges), move (ax, ay, period).
const P = (x, y, w, more) => ({ x, y, w, ...more })
const BLAST = { left: -21, right: 21, top: 19, bottom: -11 }

export const STAGES = [
  {
    id: 'meadow', name: 'Keystone Meadow', theme: 'meadow', note: 'Three perches over a wide grassy isle.', blast: BLAST,
    platforms: [P(0, 0, 18, { solid: true }), P(-5, 3.4, 4.4), P(5, 3.4, 4.4), P(0, 5.8, 4.4)],
    spawns: [-6, 6, -2.5, 2.5],
  },
  {
    id: 'harbor', name: 'Gullwind Harbor', theme: 'harbor', note: 'A skyship deck with a lift that never sits still.', blast: BLAST,
    platforms: [P(0, 0, 16, { solid: true }), P(-5.6, 3.6, 4), P(5.6, 3.6, 4), P(0, 5.6, 3.8, { move: { ax: 7, ay: 0, period: 11 } })],
    spawns: [-5.5, 5.5, -2, 2],
  },
  {
    id: 'forge', name: 'Cinder Forge', theme: 'forge', note: 'Two islands and a gap over the lava. Vents erupt.', blast: BLAST, vents: true,
    platforms: [P(-6, 0, 8.4, { solid: true }), P(6, 0, 8.4, { solid: true }), P(0, 3.6, 4.6, { move: { ax: 0, ay: 1.4, period: 8 } }), P(-6.5, 5.6, 3.6), P(6.5, 5.6, 3.6)],
    spawns: [-6, 6, -3.5, 3.5],
  },
  {
    id: 'frost', name: 'Frostbell Spire', theme: 'frost', note: 'Slick ice under the northern lights.', blast: BLAST, ice: true,
    platforms: [P(0, 0, 14.5, { solid: true }), P(-6.8, 3.8, 3.6, { move: { ax: 0, ay: 1.6, period: 9 } }), P(6.8, 3.8, 3.6, { move: { ax: 0, ay: -1.6, period: 9 } }), P(0, 5.2, 5)],
    spawns: [-5, 5, -1.8, 1.8],
  },
  {
    id: 'moon', name: 'Moonpetal Garden', theme: 'moon', note: 'Five perches among lanterns and blossom.', blast: { left: -22, right: 22, top: 20, bottom: -11 },
    platforms: [P(0, 0, 17, { solid: true }), P(-4.4, 3.1, 3.8), P(4.4, 3.1, 3.8), P(-8.2, 5.5, 3), P(8.2, 5.5, 3), P(0, 5.8, 3.4, { move: { ax: 0, ay: 0.9, period: 7 } })],
    spawns: [-6, 6, -2.2, 2.2],
  },
  {
    id: 'works', name: 'Tickworks', theme: 'works', note: 'A small deck and ledges that never stop sliding.', blast: { left: -20, right: 20, top: 19, bottom: -11 },
    platforms: [P(0, 0, 13, { solid: true }), P(-5.4, 3.3, 4, { move: { ax: 3.4, ay: 0, period: 9 } }), P(5.4, 3.3, 4, { move: { ax: -3.4, ay: 0, period: 9 } }), P(0, 5.8, 4, { move: { ax: 5, ay: 0, period: 13 } })],
    spawns: [-4.5, 4.5, -1.6, 1.6],
  },
]
export const stageById = id => STAGES.find(s => s.id === id) || STAGES[0]

// cpu: skill 0..3 before the difficulty setting is added.
export const TOUR = [
  { name: 'First flight', stage: 'meadow', foes: [{ id: 'zibby', cpu: 0 }], stocks: 2 },
  { name: 'Dockside dust-up', stage: 'harbor', foes: [{ id: 'marrow', cpu: 0.4 }], stocks: 2, reward: 'Marrow joins you' },
  { name: 'Three is a crowd', stage: 'meadow', foes: [{ id: 'gruff', cpu: 0.3 }, { id: 'ember', cpu: 0.3 }], stocks: 2 },
  { name: 'Hot footing', stage: 'forge', foes: [{ id: 'ember', cpu: 1 }], stocks: 3 },
  { name: 'Storm warning', stage: 'frost', foes: [{ id: 'volt', cpu: 1 }], stocks: 3, reward: 'Volt joins you' },
  { name: 'Deck brawl', stage: 'harbor', foes: [{ id: 'tamsin', cpu: 0.8 }, { id: 'zibby', cpu: 0.8 }, { id: 'marrow', cpu: 0.8 }], stocks: 2 },
  { name: 'Ink and steel', stage: 'harbor', foes: [{ id: 'inkwell', cpu: 1.1 }, { id: 'rook', cpu: 1.1 }], stocks: 2 },
  { name: 'The mountain walks', stage: 'forge', foes: [{ id: 'gruff', cpu: 1.2, giant: true }], stocks: 2 },
  { name: 'The smith', stage: 'forge', foes: [{ id: 'bulwark', cpu: 1.4 }, { id: 'juniper', cpu: 1.2 }, { id: 'nim', cpu: 1.2 }], stocks: 2 },
  { name: 'Ruckus royale', stage: 'frost', foes: [{ id: 'volt', cpu: 1.4 }, { id: 'marrow', cpu: 1.4 }, { id: 'gruff', cpu: 1.4 }], stocks: 3, reward: 'Champion of the Isles' },
]
export const unlocked = (f, save) => !f.unlock || save.tour >= f.unlock
