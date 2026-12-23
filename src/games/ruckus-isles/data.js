// Ruckus Isles: fighters, moves, stages and the Isle Tour. Pure data, no drawing.

// Moves are in 60ths of a second. Hit circles are relative to the feet, +x forward.
// angle: launch direction in degrees (0 forward, 90 up, 270 down). kb: launch speed at 0%. grow: extra per 100%.
const M = (anim, start, active, rec, dmg, kb, grow, angle, hx, hy, r, more) => ({ anim, start, active, rec, dmg, kb, grow, angle, hx, hy, r, ...more })

export const NORMALS = {
  jab1: M('jabA', 3, 3, 9, 3, 3, 1, 30, 1.0, 1.15, 0.6, { next: 'jab2' }),
  jab2: M('jabB', 3, 3, 10, 3, 3, 1, 30, 1.05, 1.15, 0.6, { next: 'jab3' }),
  jab3: M('kick', 5, 4, 18, 6, 8, 9, 40, 1.2, 1.0, 0.75),
  side: M('punch', 9, 4, 18, 11, 7, 14, 35, 1.35, 1.05, 0.8, { lunge: 6, charge: true }),
  up: M('upper', 8, 6, 17, 10, 9, 14, 88, 0.45, 2.15, 0.95, { charge: true }),
  down: M('sweep', 7, 5, 18, 9, 7, 12, 25, 1.15, 0.35, 0.85, { both: true, charge: true }),
  dash: M('slide', 6, 12, 18, 9, 8, 9, 55, 0.9, 0.6, 0.85, { lunge: 11 }),
  nair: M('spin', 4, 14, 10, 8, 6, 9, 45, 0.3, 1.0, 1.15, { both: true }),
  fair: M('airkick', 7, 6, 14, 11, 7, 13, 38, 1.1, 1.0, 0.85),
  bair: M('backkick', 8, 5, 14, 12, 8, 14, 145, -1.15, 1.05, 0.85),
  uair: M('flip', 6, 7, 13, 9, 7, 12, 85, 0.1, 2.2, 0.95),
  dair: M('stomp', 10, 9, 18, 12, 6, 13, 275, 0.15, 0.0, 0.85, { dive: -15 }),
  mallet: M('mallet', 14, 6, 22, 18, 12, 20, 48, 1.4, 1.2, 1.25),
}

// Special kinds are handled in sim.js.
const S = (kind, anim, more) => ({ kind, anim, start: 12, active: 6, rec: 18, dmg: 9, kb: 7, grow: 10, angle: 45, hx: 1, hy: 1, r: 0.9, ...more })

export const FIGHTERS = [
  {
    id: 'tamsin', name: 'Tamsin', title: 'Sky courier', blurb: 'Quick on her feet. Her kite-blade flies out and comes back.',
    weight: 0.94, speed: 9.4, jump: 15.6, air: 8.4, color: '#ff7a59', power: 0.96,
    specials: {
      neutral: S('boomerang', 'throw', { dmg: 8, start: 14, rec: 16, kb: 6, grow: 8 }),
      side: S('lunge', 'dashstrike', { dmg: 10, speed: 20, start: 10, active: 14, rec: 18, angle: 40 }),
      up: S('rise', 'rise', { dmg: 8, speed: 21, drift: 7, start: 5, active: 18, rec: 10, angle: 80 }),
      down: S('spin', 'whirl', { dmg: 3, start: 8, active: 30, rec: 14, r: 1.6, hx: 0, kb: 5, grow: 6, angle: 70, every: 8 }),
    },
    labels: ['Kite blade', 'Gust dash', 'Updraft', 'Whirlwind'],
  },
  {
    id: 'gruff', name: 'Gruff', title: 'Mossback golem', blurb: 'Heavy and slow to launch. Every hit of his lands like a rockslide.',
    weight: 1.18, speed: 6.6, jump: 14.4, air: 6, color: '#8fc16a', power: 0.93, big: 1.18,
    specials: {
      neutral: S('shot', 'throw', { dmg: 14, start: 22, rec: 22, speed: 12, lift: 7, gravity: 22, size: 0.55, shot: 'rock', kb: 9, grow: 14 }),
      side: S('lunge', 'shoulder', { dmg: 13, speed: 15, start: 14, active: 20, rec: 22, angle: 35, armor: true, kb: 9, grow: 13 }),
      up: S('rise', 'rise', { dmg: 12, speed: 20, drift: 5.5, start: 8, active: 16, rec: 14, angle: 82 }),
      down: S('slam', 'slam', { dmg: 15, start: 16, active: 6, rec: 24, r: 2.4, hx: 0, hy: 0.4, angle: 75, kb: 10, grow: 13 }),
    },
    labels: ['Boulder toss', 'Shoulder quake', 'Geyser leap', 'Land slam'],
  },
  {
    id: 'zibby', name: 'Zibby', title: 'Spring tinker', blurb: 'A frog on spring boots. Highest jumps, and leaves surprises behind.',
    weight: 0.96, speed: 8.8, jump: 17.6, air: 8.8, color: '#3fd1a0', power: 1.15,
    specials: {
      neutral: S('shot', 'throw', { dmg: 7, start: 9, rec: 14, speed: 17, lift: 2, gravity: 16, size: 0.38, shot: 'gear', bounce: 2, kb: 5, grow: 7 }),
      side: S('lunge', 'dashstrike', { dmg: 11, speed: 18, start: 12, active: 16, rec: 16, angle: 60, hop: 7 }),
      up: S('rise', 'spring', { dmg: 7, speed: 24, drift: 8, start: 4, active: 12, rec: 8, angle: 85 }),
      down: S('mine', 'slam', { dmg: 14, start: 10, rec: 18, kb: 10, grow: 14, angle: 80 }),
    },
    labels: ['Ricochet cog', 'Tongue dart', 'Super spring', 'Pop mine'],
  },
  {
    id: 'ember', name: 'Ember', title: 'Lantern spirit', blurb: 'Floats on warm air and fights from range with living flame.',
    weight: 0.96, speed: 8.2, jump: 15, air: 8.6, color: '#ffc247', power: 1.2, floaty: 0.72,
    specials: {
      neutral: S('shot', 'cast', { dmg: 9, start: 13, rec: 16, speed: 15, lift: 0, gravity: 0, size: 0.5, shot: 'flame', life: 70, kb: 6, grow: 9 }),
      side: S('teleport', 'cast', { dmg: 10, start: 10, active: 8, rec: 16, dist: 5.5, r: 1.3, hx: 0, angle: 55 }),
      up: S('rise', 'rise', { dmg: 10, speed: 20, drift: 9, start: 7, active: 20, rec: 8, angle: 80 }),
      down: S('burst', 'slam', { dmg: 14, start: 24, active: 6, rec: 20, r: 2.5, hx: 0, hy: 1, angle: 60, kb: 9, grow: 14 }),
    },
    labels: ['Wisp', 'Flicker', 'Kindle rise', 'Flare burst'],
  },
  {
    id: 'marrow', name: 'Marrow', title: 'Crab corsair', blurb: 'One enormous claw, long reach and a counter for the impatient.',
    weight: 1.12, speed: 7.6, jump: 14.8, air: 6.8, color: '#e85d75', power: 0.99, reach: 1.18, unlock: 2,
    specials: {
      neutral: S('shot', 'cast', { dmg: 3, start: 10, rec: 18, speed: 9, lift: 1.5, gravity: -3, size: 0.45, shot: 'bubble', count: 3, life: 80, kb: 4, grow: 3 }),
      side: S('lunge', 'shoulder', { dmg: 14, speed: 17, start: 16, active: 14, rec: 20, angle: 40, kb: 9, grow: 15 }),
      up: S('rise', 'whirl', { dmg: 9, speed: 20, drift: 6.5, start: 6, active: 18, rec: 12, angle: 75 }),
      down: S('counter', 'guard', { dmg: 14, start: 4, active: 26, rec: 20, kb: 11, grow: 14, angle: 40 }),
    },
    labels: ['Bubble volley', 'Claw charge', 'Cutlass spin', 'Shell counter'],
  },
  {
    id: 'volt', name: 'Volt', title: 'Storm bot', blurb: 'A runaway weather drone. Blazing fast, light, and full of sparks.',
    weight: 0.93, speed: 10.4, jump: 15.8, air: 9.4, color: '#6fb6ff', power: 1.19, unlock: 5,
    specials: {
      neutral: S('shot', 'cast', { dmg: 8, start: 8, rec: 14, speed: 24, lift: 0, gravity: 0, size: 0.34, shot: 'spark', life: 36, kb: 4, grow: 6 }),
      side: S('lunge', 'dashstrike', { dmg: 9, speed: 27, start: 7, active: 10, rec: 14, angle: 50 }),
      up: S('teleport', 'cast', { dmg: 9, start: 6, active: 8, rec: 10, dist: 6, up: true, r: 1.3, hx: 0, angle: 80 }),
      down: S('bolt', 'slam', { dmg: 15, start: 22, active: 8, rec: 22, r: 1.1, hx: 0, angle: 80, kb: 9, grow: 15 }),
    },
    labels: ['Zap', 'Arc dash', 'Blink', 'Thunderhead'],
  },
]
export const fighterById = id => FIGHTERS.find(f => f.id === id) || FIGHTERS[0]

// Platforms: x centre, y top, w width, solid (main ground with grabbable edges), move (ax, ay, period).
const P = (x, y, w, more) => ({ x, y, w, ...more })
const BLAST = { left: -21, right: 21, top: 19, bottom: -11 }

export const STAGES = [
  {
    id: 'meadow', name: 'Keystone Meadow', theme: 'meadow', note: 'Three perches over a wide grassy isle.', blast: BLAST,
    platforms: [P(0, 0, 18, { solid: true }), P(-5, 3.4, 4.4), P(5, 3.4, 4.4), P(0, 6.6, 4.4)],
    spawns: [-6, 6, -2.5, 2.5],
  },
  {
    id: 'harbor', name: 'Gullwind Harbor', theme: 'harbor', note: 'A skyship deck with a lift that never sits still.', blast: BLAST,
    platforms: [P(0, 0, 16, { solid: true }), P(-5.6, 3.6, 4), P(5.6, 3.6, 4), P(0, 6, 3.8, { move: { ax: 7, ay: 0, period: 11 } })],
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
  { name: 'The mountain walks', stage: 'forge', foes: [{ id: 'gruff', cpu: 1.2, giant: true }], stocks: 2 },
  { name: 'Ruckus royale', stage: 'frost', foes: [{ id: 'volt', cpu: 1.4 }, { id: 'marrow', cpu: 1.4 }, { id: 'gruff', cpu: 1.4 }], stocks: 3, reward: 'Champion of the Isles' },
]
export const unlocked = (f, save) => !f.unlock || save.tour >= f.unlock
