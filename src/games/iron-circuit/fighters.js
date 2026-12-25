// The fighters: how they look, how they move, and their attacks. Everyone here is original.
// box: [forward near, forward far, bottom, top] in metres. st/ac/rc: startup, active and recovery frames.

const mv = o => ({ st: 6, ac: 3, rc: 12, dmg: 50, hs: 18, bs: 11, push: 2.2, h: 'mid', lvl: 1, chip: 0, anim: ['jabW', 'jab'], limb: 'aH', ...o })

export const NORMALS = {
  punch1: mv({ name: 'Jab', st: 5, rc: 9, dmg: 38, hs: 17, box: [0.2, 0.98, 1.2, 1.7], lunge: 1.0, lvl: 1 }),
  punch2: mv({ name: 'Cross', st: 6, rc: 11, dmg: 48, hs: 19, box: [0.2, 1.08, 1.15, 1.7], anim: ['crossW', 'cross'], limb: 'bH', lunge: 1.6, lvl: 2 }),
  punch3: mv({ name: 'Riser', st: 9, ac: 4, rc: 18, dmg: 78, hs: 26, bs: 14, box: [0.15, 1.05, 0.9, 1.9], anim: ['hookW', 'upper'], limb: 'bH', lunge: 2.2, pop: 5.2, lvl: 3, big: true }),
  kick: mv({ name: 'Roundhouse', st: 10, ac: 4, rc: 17, dmg: 90, hs: 23, bs: 15, push: 4.2, box: [0.3, 1.38, 0.75, 1.55], anim: ['kickW', 'kick'], limb: 'lF', lunge: 1.8, lvl: 4, big: true }),
  highKick: mv({ name: 'Head kick', st: 13, ac: 4, rc: 20, dmg: 105, hs: 26, bs: 16, push: 5, box: [0.25, 1.3, 1.25, 2.0], anim: ['highKickW', 'highKick'], limb: 'rF', lunge: 1.6, lvl: 4, big: true }),
  sweep: mv({ name: 'Sweep', st: 9, ac: 4, rc: 22, dmg: 72, hs: 20, h: 'low', box: [0.2, 1.4, 0, 0.45], anim: ['sweepW', 'sweep'], limb: 'lF', knockdown: true, lvl: 4, low: true }),
  launcher: mv({ name: 'Launcher', st: 9, ac: 4, rc: 21, dmg: 70, hs: 24, box: [0.05, 1.0, 0.6, 2.3], anim: ['launchW', 'launch'], limb: 'bH', launch: 9.2, lvl: 3, big: true }),
  overhead: mv({ name: 'Axe kick', st: 18, ac: 4, rc: 16, dmg: 92, hs: 24, bs: 15, h: 'over', box: [0.2, 1.28, 0.5, 1.9], anim: ['axeW', 'axe'], limb: 'rF', lunge: 2.4, lvl: 4, big: true }),
  airPunch: mv({ name: 'Air strike', st: 5, ac: 9, rc: 6, dmg: 52, hs: 19, h: 'over', box: [0.05, 0.95, 0.35, 1.45], anim: ['airPunchW', 'airPunch'], limb: 'bH', lvl: 2, air: true }),
  airKick: mv({ name: 'Air kick', st: 8, ac: 12, rc: 8, dmg: 82, hs: 23, h: 'over', box: [0.1, 1.2, 0.05, 1.05], anim: ['airKickW', 'airKick'], limb: 'lF', lvl: 4, air: true, big: true }),
  grab: mv({ name: 'Throw', st: 5, ac: 2, rc: 24, dmg: 130, box: [0.1, 0.92, 0.5, 1.5], anim: ['grabW', 'grab'], limb: 'aH', grab: true, lvl: 6 }),
}

// Specials cost nothing. The super costs a full meter.
const sp = o => mv({ lvl: 5, chip: 0.12, big: true, special: true, ...o })
const su = o => mv({ lvl: 6, chip: 0.2, big: true, special: true, super: true, ...o })

const build = o => ({ shoulder: 1, chest: 1, waist: 1, hip: 1, arm: 1, leg: 1, muscle: 1, glove: 1, ...o })

export const FIGHTERS = [
  {
    id: 'juno', name: 'Juno Reyes', tag: 'Lightning boxer', blurb: 'Fastest hands in the circuit. Get close and never stop.',
    colour: '#ffd23f', element: 'volt', hp: 1040, power: 1.17, walk: 3.15, jump: 9.4, scale: 0.98, stance: 'guardLight', idle: 'bounce',
    stats: { power: 2, speed: 5, reach: 2 }, stage: 'rooftop',
    look: { skin: '#b9774f', hair: '#1d1420', hairStyle: 'pony', tail: 'pony', top: '#1f2440', topStyle: 'tank', pants: '#ffd23f', pantStyle: 'shorts', boots: '#1f2440', sole: '#f2f2f2', gloves: '#e8412c', cuffs: '#f4f4f4', belt: '#f4f4f4', accent: '#35d6ff', wraps: '#f4f4f4', stripe: true, build: build({ shoulder: 0.93, hip: 1.02, waist: 0.9, glove: 1.5, muscle: 0.95 }) },
    specials: {
      n: sp({ name: 'Spark Jab', kind: 'proj', st: 12, ac: 1, rc: 22, dmg: 68, hs: 22, anim: ['crossW', 'cross'], limb: 'bH', proj: { speed: 11, y: 1.42, r: 0.17, life: 70 } }),
      f: sp({ name: 'Live Wire', kind: 'rush', st: 10, ac: 18, rc: 16, dmg: 40, hits: 3, every: 6, hs: 22, lunge: 9, box: [0.1, 1.05, 0.9, 1.7], anim: ['rushW', 'rush', 'jab', 'cross'] }),
      d: sp({ name: 'Thunder Rise', kind: 'rise', st: 4, ac: 12, rc: 24, dmg: 130, hs: 30, launch: 10, rise: 8.6, inv: 9, box: [0, 0.95, 0.6, 2.4], anim: ['launchW', 'upper'], limb: 'bH' }),
      b: sp({ name: 'Static Step', kind: 'tele', st: 14, ac: 4, rc: 12, dmg: 80, hs: 24, to: 'behind', box: [0.1, 1.1, 0.9, 1.7], anim: ['dash', 'cross'], limb: 'bH' }),
    },
    super: su({ name: 'Grid Overload', kind: 'flurry', st: 8, ac: 42, rc: 28, dmg: 46, hits: 8, every: 5, hs: 24, lunge: 5.5, box: [0.05, 1.25, 0.6, 1.9], anim: ['rushW', 'jab', 'cross', 'upper'], finisher: 2.4 }),
  },
  {
    id: 'brann', name: 'Brann Holloway', tag: 'Glacier grappler', blurb: 'Slow to arrive, impossible to move. His throws end rounds.',
    colour: '#7fe3ff', element: 'frost', hp: 1090, power: 0.9, walk: 2.15, jump: 8.4, scale: 1.1, stance: 'guardWide', idle: 'heavy',
    stats: { power: 5, speed: 2, reach: 3 }, stage: 'harbor',
    look: { skin: '#e8b79a', hair: '#c9d8e2', hairStyle: 'crop', top: '#24506e', topStyle: 'bare', pants: '#2c3446', pantStyle: 'loose', boots: '#16222f', gloves: '#3b6f8f', belt: '#d8a84a', accent: '#8ff0ff', cuffs: '#8ff0ff', knees: '#3b6f8f', eyes: '#2a6f9a', build: build({ shoulder: 1.25, chest: 1.3, waist: 1.18, hip: 1.1, arm: 1.4, muscle: 1.42, leg: 1.28, glove: 1.3 }) },
    specials: {
      n: sp({ name: 'Frost Breath', kind: 'burst', st: 14, ac: 14, rc: 18, dmg: 85, hs: 34, box: [0.3, 1.95, 0.9, 1.95], anim: ['castW', 'shoulder'], limb: 'head', freeze: true }),
      f: sp({ name: 'Avalanche', kind: 'rush', st: 14, ac: 22, rc: 22, dmg: 125, hs: 30, lunge: 7.6, armor: true, knockdown: true, box: [0, 0.95, 0.4, 1.7], anim: ['rushW', 'shoulder'], limb: 'aS' }),
      d: sp({ name: 'Glacier Grip', kind: 'grabx', st: 7, ac: 3, rc: 34, dmg: 190, grab: true, chip: 0, box: [0.1, 1.15, 0.4, 1.6], anim: ['grabW', 'grab'], freeze: true }),
      b: sp({ name: 'Permafrost Guard', kind: 'counter', st: 3, ac: 28, rc: 16, dmg: 150, hs: 36, box: [0, 1.4, 0.4, 2], anim: ['counter', 'upper'], freeze: true }),
    },
    super: su({ name: 'Absolute Zero', kind: 'grabx', st: 6, ac: 16, rc: 40, dmg: 350, grab: true, chip: 0, lunge: 8, box: [0, 1.3, 0.3, 1.7], anim: ['grabW', 'grab'], freeze: true }),
  },
  {
    id: 'sela', name: 'Sela Okafor', tag: 'Ember dancer', blurb: 'Kicks that leave the air burning. She is never where you left her.',
    colour: '#ff6a3d', element: 'fire', hp: 1000, power: 1.15, walk: 3.0, jump: 10, scale: 0.99, stance: 'guardLight', idle: 'dance',
    stats: { power: 3, speed: 4, reach: 4 }, stage: 'garden',
    look: { skin: '#7a4a32', hair: '#e6552a', hairStyle: 'mohawk', tail: 'scarf', top: '#c1273f', topStyle: 'tank', pants: '#2a1430', pantStyle: 'loose', boots: '#ff8a3d', sole: '#3a1a1a', gloves: '#ff8a3d', belt: '#ffcf5a', accent: '#ffb347', cuffs: '#ffcf5a', eyes: '#c4571d', build: build({ shoulder: 0.9, hip: 1.05, waist: 0.86, muscle: 0.92, leg: 1.03 }) },
    specials: {
      n: sp({ name: 'Cinder Arc', kind: 'wave', st: 13, ac: 1, rc: 22, dmg: 70, hs: 22, h: 'low', anim: ['kickW', 'sweep'], limb: 'lF', proj: { speed: 8.5, y: 0.28, r: 0.26, life: 90 } }),
      f: sp({ name: 'Flare Wheel', kind: 'rush', st: 9, ac: 24, rc: 14, dmg: 42, hits: 4, every: 6, hs: 22, lunge: 6.5, spin: true, box: [-0.2, 1.3, 0.7, 1.55], anim: ['highKickW', 'spinKick'], limb: 'rF' }),
      d: sp({ name: 'Phoenix Step', kind: 'rise', st: 5, ac: 14, rc: 24, dmg: 125, hs: 30, launch: 10, rise: 9.2, inv: 9, box: [0, 1.05, 0.6, 2.5], anim: ['kickW', 'riseKick'], limb: 'lF' }),
      b: sp({ name: 'Comet Dive', kind: 'dive', st: 12, ac: 30, rc: 14, dmg: 112, hs: 26, h: 'over', box: [0, 1.0, -0.1, 0.9], anim: ['jumpUp', 'diveKick'], limb: 'lF' }),
    },
    super: su({ name: 'Wildfire Dance', kind: 'flurry', st: 8, ac: 48, rc: 26, dmg: 52, hits: 8, every: 6, hs: 24, lunge: 6, spin: true, box: [-0.2, 1.45, 0.4, 2.0], anim: ['highKickW', 'kick', 'spinKick', 'highKick', 'riseKick'], limb: 'rF', finisher: 2.2 }),
  },
  {
    id: 'kaia', name: 'Kaia Windmere', tag: 'Gale staff', blurb: 'Holds you at the end of her staff, then drops the sky on you.',
    colour: '#74f0a7', element: 'wind', hp: 940, power: 0.89, walk: 2.7, jump: 10.4, scale: 1.0, stance: 'guardStaff', idle: 'calm',
    stats: { power: 3, speed: 3, reach: 5 }, stage: 'garden', reach: 0.22,
    look: { skin: '#f0c6a4', hair: '#2f8f6b', hairStyle: 'bob', tail: 'coat', top: '#1e6f66', topStyle: 'gi', sleeves: true, pants: '#e9e2cc', pantStyle: 'loose', boots: '#4a3424', gloves: '#c9a06a', belt: '#e8b23c', accent: '#d9fff0', staff: '#8a5a32', eyes: '#1f7d58', build: build({ shoulder: 0.9, waist: 0.9, muscle: 0.9 }) },
    specials: {
      n: sp({ name: 'Gale Disc', kind: 'proj', st: 16, ac: 1, rc: 22, dmg: 40, hits: 2, every: 9, hs: 24, anim: ['castW', 'cast'], limb: 'bH', proj: { speed: 6, y: 1.15, r: 0.38, life: 130, hits: 2 } }),
      f: sp({ name: 'Vault Strike', kind: 'dive', st: 10, ac: 34, rc: 14, dmg: 108, hs: 26, h: 'over', forward: 6, box: [0, 1.25, -0.1, 0.9], anim: ['jumpUp', 'diveKick'], limb: 'lF' }),
      d: sp({ name: 'Updraft', kind: 'rise', st: 6, ac: 14, rc: 24, dmg: 115, hs: 30, launch: 11, rise: 7, inv: 9, box: [-0.1, 1.2, 0.4, 2.6], anim: ['launchW', 'sky'], limb: 'bH' }),
      b: sp({ name: 'Whirl Guard', kind: 'flurry', st: 5, ac: 30, rc: 14, dmg: 34, hits: 4, every: 7, hs: 20, reflect: true, box: [0, 1.35, 0.4, 2.0], anim: ['counter', 'spinStaff', 'cross'], limb: 'bH' }),
    },
    super: su({ name: 'Eye of the Storm', kind: 'burst', st: 10, ac: 44, rc: 26, dmg: 58, hits: 7, every: 6, hs: 26, launch: 6, box: [-0.6, 3.1, 0, 2.8], anim: ['skyW', 'sky', 'spinStaff'], limb: 'bH', finisher: 2 }),
  },
  {
    id: 'nyx', name: 'Nyx Marlowe', tag: 'Shade trickster', blurb: 'A smile, a flicker, and someone is behind you.',
    colour: '#c58bff', element: 'shade', hp: 960, power: 1.06, walk: 3.05, jump: 9.8, scale: 0.97, stance: 'guardLight', idle: 'sway',
    stats: { power: 3, speed: 4, reach: 3 }, stage: 'rooftop',
    look: { skin: '#d9a98c', hair: '#3a2456', hairStyle: 'hood', tail: 'scarf', top: '#372158', topStyle: 'jacket', sleeves: 'long', pants: '#1b1530', pantStyle: 'tight', boots: '#2a1c44', gloves: '#1b1530', belt: '#8b5cf6', accent: '#b98bff', knees: '#4a2f78', stripe: true, eyes: '#8b2fd6', build: build({ shoulder: 0.94, waist: 0.88, muscle: 0.92 }) },
    specials: {
      n: sp({ name: 'Shade Dart', kind: 'proj', st: 11, ac: 1, rc: 21, dmg: 62, hs: 22, anim: ['castW', 'cast'], limb: 'bH', proj: { speed: 13, y: 1.25, r: 0.14, life: 60 } }),
      f: sp({ name: 'Veil Step', kind: 'tele', st: 13, ac: 4, rc: 13, dmg: 90, hs: 24, to: 'behind', box: [0.1, 1.2, 0.5, 1.6], anim: ['dash', 'kick'], limb: 'lF' }),
      d: sp({ name: 'Undertow', kind: 'wave', st: 16, ac: 1, rc: 22, dmg: 75, hs: 22, h: 'low', knockdown: true, anim: ['skyW', 'stomp'], limb: 'bH', proj: { speed: 7, y: 0.24, r: 0.3, life: 100 } }),
      b: sp({ name: 'Mirrorfall', kind: 'counter', st: 2, ac: 26, rc: 18, dmg: 135, hs: 34, vanish: true, box: [-0.2, 1.4, 0.3, 2], anim: ['counter', 'sweep'], limb: 'lF', knockdown: true }),
    },
    super: su({ name: 'Midnight Cut', kind: 'flurry', st: 9, ac: 46, rc: 26, dmg: 54, hits: 7, every: 6, hs: 26, blink: true, box: [-1.1, 1.4, 0.2, 2.1], anim: ['dash', 'cross', 'kick', 'upper', 'axe'], finisher: 2.4 }),
  },
  {
    id: 'rook', name: 'Rook Castellan', tag: 'Piston engineer', blurb: 'Built the gauntlets himself. Every hit lands like a foundry hammer.',
    colour: '#ff9f43', element: 'steam', hp: 1070, power: 1.02, walk: 2.4, jump: 8.8, scale: 1.04, stance: 'guard', idle: 'heavy',
    stats: { power: 4, speed: 2, reach: 4 }, stage: 'foundry',
    look: { skin: '#8d5f45', hair: '#b8b2a8', hairStyle: 'spikes', top: '#4a5563', topStyle: 'armor', sleeves: true, pants: '#3d3227', pantStyle: 'loose', boots: '#24201d', gloves: '#6b7280', gauntlets: '#a9623a', pauldrons: '#a9623a', belt: '#24201d', accent: '#ffb648', knees: '#6b7280', build: build({ shoulder: 1.14, chest: 1.14, waist: 1.06, arm: 1.15, muscle: 1.14, leg: 1.12, glove: 1.55 }) },
    specials: {
      n: sp({ name: 'Rivet Shot', kind: 'proj', st: 15, ac: 1, rc: 22, dmg: 80, hs: 24, anim: ['castW', 'cast'], limb: 'aH', proj: { speed: 12, y: 1.3, r: 0.16, life: 70 } }),
      f: sp({ name: 'Piston Dash', kind: 'rush', st: 13, ac: 16, rc: 22, dmg: 140, hs: 30, lunge: 10.5, knockdown: true, box: [0.1, 1.15, 0.8, 1.7], anim: ['rushW', 'rush'], limb: 'bH' }),
      d: sp({ name: 'Quake Stamp', kind: 'burst', st: 17, ac: 8, rc: 22, dmg: 115, hs: 26, h: 'low', launch: 8, box: [-1.2, 1.9, 0, 0.55], anim: ['stompW', 'stomp'], limb: 'lF', quake: true }),
      b: sp({ name: 'Slag Toss', kind: 'proj', st: 18, ac: 1, rc: 22, dmg: 105, hs: 28, h: 'over', anim: ['skyW', 'cast'], limb: 'bH', proj: { speed: 5.2, y: 1.6, r: 0.26, life: 140, vy: 6.6, gravity: 13 } }),
    },
    super: su({ name: 'Foundry Cannon', kind: 'beam', st: 18, ac: 36, rc: 30, dmg: 68, hits: 6, every: 6, hs: 28, box: [0.5, 12, 0.85, 1.75], anim: ['castW', 'cast'], limb: 'aH', finisher: 2 }),
  },
  {
    id: 'dara', name: 'Dara Quill', tag: 'Tide breaker', blurb: 'Harbour lifeguard. Her undertow drags you in, and the wave does the rest.',
    colour: '#2fd0c8', element: 'tide', hp: 1010, power: 1.01, walk: 2.85, jump: 9.6, scale: 1.0, stance: 'guardLight', idle: 'sway',
    stats: { power: 3, speed: 3, reach: 4 }, stage: 'harbor',
    look: { skin: '#a8683f', hair: '#f2ead8', hairStyle: 'bun', top: '#e8452c', topStyle: 'tank', pants: '#0f4f6b', pantStyle: 'shorts', boots: '#a8683f', sole: '#f6e7c8', gloves: '#f4f4f4', wraps: '#f4f4f4', cuffs: '#2fd0c8', belt: '#ffd23f', accent: '#2fd0c8', knees: '#0f4f6b', stripe: true, eyes: '#1b8f9a', build: build({ shoulder: 1.04, chest: 1.02, waist: 0.92, arm: 1.06, muscle: 1.06, leg: 1.05, glove: 1.1 }) },
    specials: {
      n: sp({ name: 'Riptide', kind: 'burst', st: 13, ac: 8, rc: 16, dmg: 55, hs: 30, pull: 17, box: [0.5, 3.0, 0.2, 1.7], anim: ['castW', 'grabW'], limb: 'bH' }),
      f: sp({ name: 'Breaker Roll', kind: 'rush', st: 10, ac: 20, rc: 16, dmg: 44, hits: 3, every: 7, hs: 22, lunge: 7.4, spin: true, box: [-0.1, 1.15, 0.3, 1.5], anim: ['rushW', 'spinKick'], limb: 'rF' }),
      d: sp({ name: 'Geyser', kind: 'rise', st: 5, ac: 13, rc: 24, dmg: 120, hs: 30, launch: 10.5, rise: 8.4, inv: 9, box: [0, 1.0, 0.5, 2.5], anim: ['launchW', 'riseKick'], limb: 'lF' }),
      b: sp({ name: 'Slack Water', kind: 'counter', st: 3, ac: 26, rc: 17, dmg: 140, hs: 34, box: [0, 1.4, 0.3, 2], anim: ['counter', 'kick'], limb: 'lF', knockdown: true }),
    },
    super: su({ name: 'King Tide', kind: 'burst', st: 10, ac: 44, rc: 26, dmg: 56, hits: 7, every: 6, hs: 26, pull: 3, launch: 5.5, box: [-0.4, 3.2, 0, 2.6], anim: ['skyW', 'sky', 'cast'], limb: 'bH', finisher: 2.2 }),
  },
  {
    id: 'tavi', name: 'Tavi Lark', tag: 'Street drummer', blurb: 'Never the same move twice. Every change of beat makes the next one louder.',
    colour: '#ff4fa3', element: 'beat', hp: 1020, power: 1.09, walk: 2.95, jump: 9.7, scale: 0.99, stance: 'guard', idle: 'bounce', rhythm: true,
    stats: { power: 3, speed: 4, reach: 3 }, stage: 'rooftop',
    look: { skin: '#6b422c', hair: '#19121f', hairStyle: 'afro', top: '#ffd23f', topStyle: 'jacket', sleeves: true, pants: '#2b1b3d', pantStyle: 'tight', boots: '#f4f4f4', sole: '#ff4fa3', gloves: '#ff4fa3', cuffs: '#f4f4f4', belt: '#f4f4f4', accent: '#ff4fa3', wraps: '#2b1b3d', knees: '#ffd23f', stripe: true, eyes: '#b3246b', build: build({ shoulder: 0.98, waist: 0.92, arm: 1.04, muscle: 1.0, glove: 1.25 }) },
    specials: {
      n: sp({ name: 'Rimshot', kind: 'proj', st: 11, ac: 1, rc: 20, dmg: 58, hs: 22, anim: ['crossW', 'cross'], limb: 'bH', proj: { speed: 12.5, y: 1.3, r: 0.15, life: 64 } }),
      f: sp({ name: 'Double Time', kind: 'rush', st: 10, ac: 14, rc: 16, dmg: 56, hits: 2, every: 7, hs: 23, lunge: 8.4, box: [0.1, 1.1, 0.8, 1.7], anim: ['rushW', 'jab', 'cross'], limb: 'bH' }),
      d: sp({ name: 'Crash', kind: 'rise', st: 5, ac: 12, rc: 24, dmg: 112, hs: 30, launch: 10, rise: 8.4, inv: 8, box: [0, 1.0, 0.6, 2.4], anim: ['launchW', 'upper'], limb: 'bH' }),
      b: sp({ name: 'Backbeat', kind: 'tele', st: 14, ac: 4, rc: 13, dmg: 78, hs: 24, to: 'behind', box: [0.1, 1.15, 0.6, 1.7], anim: ['dash', 'hookW', 'upper'], limb: 'bH' }),
    },
    super: su({ name: 'Encore', kind: 'flurry', st: 8, ac: 44, rc: 28, dmg: 44, hits: 8, every: 5, hs: 24, lunge: 5.5, box: [0.05, 1.3, 0.5, 1.9], anim: ['rushW', 'jab', 'cross', 'kick', 'upper'], finisher: 2.4 }),
  },
  {
    // The Circuit's owner: the last rung of the ladder, and playable once somebody has beaten a ladder.
    id: 'voss', boss: true, name: 'Marshal Voss', tag: 'Owner of the Circuit', blurb: 'Wrote the rules, then learned every way around them.',
    colour: '#ffcf4a', element: 'gold', hp: 1060, power: 0.93, walk: 2.75, jump: 9.4, scale: 1.08, stance: 'guardWide', idle: 'calm',
    stats: { power: 5, speed: 3, reach: 4 }, stage: 'summit', reach: 0.12,
    look: { skin: '#c99477', hair: '#e8e4dc', hairStyle: 'crop', tail: 'coat', top: '#15131c', topStyle: 'armor', sleeves: 'long', pants: '#221d2e', pantStyle: 'tight', boots: '#0e0c12', gloves: '#e9e2d0', gauntlets: '#c79a3a', pauldrons: '#c79a3a', belt: '#c79a3a', accent: '#ffcf4a', knees: '#c79a3a', stripe: true, eyes: '#c8901a', build: build({ shoulder: 1.16, chest: 1.12, arm: 1.12, muscle: 1.1, leg: 1.06, glove: 1.15 }) },
    specials: {
      n: sp({ name: 'Coin Toss', kind: 'proj', st: 13, ac: 1, rc: 20, dmg: 74, hs: 23, anim: ['castW', 'cast'], limb: 'aH', proj: { speed: 10, y: 1.3, r: 0.22, life: 80 } }),
      f: sp({ name: 'Eviction', kind: 'rush', st: 15, ac: 18, rc: 22, dmg: 120, hs: 30, lunge: 9, armor: true, knockdown: true, box: [0.1, 1.1, 0.6, 1.7], anim: ['rushW', 'shoulder'], limb: 'aS' }),
      d: sp({ name: 'House Rules', kind: 'burst', st: 18, ac: 8, rc: 24, dmg: 105, hs: 28, h: 'low', launch: 8.5, box: [-1.4, 2.1, 0, 0.6], anim: ['stompW', 'stomp'], limb: 'lF', quake: true }),
      b: sp({ name: 'Back Door', kind: 'tele', st: 16, ac: 4, rc: 14, dmg: 95, hs: 26, to: 'behind', box: [0.1, 1.2, 0.8, 1.8], anim: ['dash', 'hookW', 'upper'], limb: 'bH' }),
    },
    super: su({ name: 'Final Offer', kind: 'flurry', st: 10, ac: 48, rc: 30, dmg: 46, hits: 8, every: 6, hs: 26, blink: true, box: [-1.1, 1.45, 0.3, 2.1], anim: ['dash', 'cross', 'kick', 'upper', 'axe'], finisher: 2.6 }),
  },
]
/** The fighters everyone starts with. */
export const ROSTER = FIGHTERS.filter(f => !f.boss)

/** The machine wrecked in the ladder's bonus round. It never hits back. */
export const RIG = {
  id: 'rig', extra: true, name: 'Sparring Rig', tag: 'Circuit property', blurb: 'Built to take a beating. Give it one.',
  colour: '#9fb4c8', element: 'steam', hp: 1000, power: 1, walk: 2, jump: 8, scale: 1.06, stance: 'guardWide', idle: 'heavy',
  stats: { power: 1, speed: 1, reach: 1 }, stage: 'foundry',
  look: { skin: '#77828f', hair: '#3a4250', hairStyle: 'hood', top: '#3a4250', topStyle: 'armor', sleeves: 'long', pants: '#2a303a', pantStyle: 'tight', boots: '#1c2027', gloves: '#c8452c', gauntlets: '#55606e', pauldrons: '#55606e', belt: '#ffb648', accent: '#ffb648', knees: '#55606e', eyes: '#ff5a3a', build: build({ shoulder: 1.2, chest: 1.2, waist: 1.1, arm: 1.2, muscle: 1.1, leg: 1.15, glove: 1.3 }) },
  specials: FIGHTERS[5].specials, super: FIGHTERS[5].super,
}

export const fighterById = id => FIGHTERS.find(f => f.id === id) || (id === 'rig' ? RIG : FIGHTERS[0])

/** Alternate colours, unlocked by winning. The last is the dark twin met at the top of the arcade ladder. */
export const PALETTES = [
  { name: 'Classic' },
  { name: 'Dusk', hue: 0.55 },
  { name: 'Verdant', hue: 0.28 },
  { name: 'Echo', echo: true },
]
