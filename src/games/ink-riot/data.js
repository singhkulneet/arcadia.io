// Ink Riot: every weapon, arena and tour page. Plain data, no DOM.

export const WEAPONS = {
  fists:   { name: 'Fists', kind: 'melee', wind: 0.07, active: 0.09, rec: 0.13, dmg: 8, kb: 260, len: 0, from: 0.1, to: -0.1, sound: 'whoosh' },
  ruler:   { name: 'Steel ruler', kind: 'melee', wind: 0.09, active: 0.13, rec: 0.16, dmg: 17, kb: 430, len: 46, from: -2.1, to: 0.9, sound: 'whoosh', uses: 22, throwDmg: 18, color: '#cfd8e3' },
  pencil:  { name: 'Giant pencil', kind: 'thrust', wind: 0.12, active: 0.12, rec: 0.2, dmg: 22, kb: 520, len: 62, sound: 'whoosh', uses: 14, throwDmg: 36, color: '#ffc93c', sticks: true },
  hammer:  { name: 'Tape hammer', kind: 'melee', wind: 0.26, active: 0.14, rec: 0.32, dmg: 34, kb: 860, len: 46, from: -2.6, to: 1.3, sound: 'whoosh', uses: 9, throwDmg: 30, color: '#3fb6a8', heavy: true },
  stapler: { name: 'Stapler', kind: 'shot', wind: 0.05, active: 0.01, rec: 0.24, dmg: 9, kb: 190, len: 18, ammo: 10, speed: 1250, gravity: 140, sound: 'click', throwDmg: 14, color: '#e8503a' },
  pen:     { name: 'Fountain blaster', kind: 'shot', wind: 0.02, active: 0.01, rec: 0.09, dmg: 5, kb: 100, len: 28, ammo: 28, speed: 980, gravity: 320, spread: 0.09, sound: 'click', throwDmg: 14, color: '#5b7cff', auto: true },
  eraser:  { name: 'Eraser bomb', kind: 'bomb', wind: 0.08, active: 0.02, rec: 0.2, dmg: 46, kb: 900, len: 10, ammo: 1, fuse: 1.3, radius: 135, throwDmg: 46, color: '#ff8fb0' },
  square:  { name: 'Boomerang square', kind: 'boomerang', wind: 0.08, active: 0.02, rec: 0.2, dmg: 18, kb: 420, len: 28, ammo: 5, throwDmg: 18, color: '#8ee06a' },
  umbrella: { name: 'Umbrella', kind: 'melee', wind: 0.08, active: 0.12, rec: 0.15, dmg: 13, kb: 480, len: 42, from: -1.9, to: 0.8, sound: 'whoosh', uses: 26, throwDmg: 16, color: '#ff5c8a' },
  plane:   { name: 'Paper planes', kind: 'shot', wind: 0.08, active: 0.01, rec: 0.34, dmg: 15, kb: 330, len: 22, ammo: 6, speed: 560, gravity: 0, homing: 3.2, life: 2.2, sound: 'click', throwDmg: 12, color: '#f4f6ff' },
  glue:    { name: 'Glue gun', kind: 'shot', wind: 0.06, active: 0.01, rec: 0.3, dmg: 4, kb: 60, len: 22, ammo: 8, speed: 880, gravity: 520, slow: 2.8, sound: 'click', throwDmg: 12, color: '#e9f29a' },
  bands:   { name: 'Rubber bands', kind: 'shot', wind: 0.05, active: 0.01, rec: 0.26, dmg: 7, kb: 620, len: 22, ammo: 9, speed: 1050, gravity: 60, bounce: 2, life: 1.6, sound: 'click', throwDmg: 12, color: '#ff9d4a' },
  marker:  { name: 'Highlighter', kind: 'beam', wind: 0.42, active: 0.01, rec: 0.3, dmg: 20, kb: 430, len: 30, ammo: 3, range: 900, sound: 'click', throwDmg: 16, color: '#d4ff3a' },
  // Only the Editor carries this one.
  redpen:  { name: 'Red pen', kind: 'thrust', wind: 0.13, active: 0.12, rec: 0.2, dmg: 22, kb: 540, len: 70, sound: 'whoosh', uses: 999, throwDmg: 30, color: '#ff3b4e', sticks: true },
}
export const DROP_TABLE = ['ruler', 'ruler', 'pencil', 'pencil', 'hammer', 'stapler', 'stapler', 'pen', 'eraser', 'square', 'umbrella', 'plane', 'glue', 'bands', 'marker']

// Bottles that float down during a fight.
export const PERKS = {
  health: { name: 'Fresh ink', color: '#ff5d6c', weight: 4 },
  haste:  { name: 'Speed', color: '#ffd23f', weight: 2 },
  shield: { name: 'Shield', color: '#5cc8ff', weight: 2 },
  charge: { name: 'Burst charge', color: '#c58bff', weight: 2 },
}

export const INKS = [
  { name: 'Cyan', color: '#38d6ff' }, { name: 'Coral', color: '#ff6b5e' }, { name: 'Lime', color: '#8ee64b' }, { name: 'Violet', color: '#b48cff' },
  { name: 'Sunflower', color: '#ffd23f', need: 3 }, { name: 'Rose', color: '#ff70c0', need: 6 }, { name: 'Snow', color: '#f4f7ff', need: 9 }, { name: 'Gold', color: '#ffb020', need: 12 }, { name: 'Midnight', color: '#6f7dff', need: 14 }, { name: 'Highlighter', color: '#d4ff3a', need: 18 }, { name: 'Red ink', color: '#ff3b4e', need: 21 },
]
export const HATS = [
  { name: 'None' }, { name: 'Headband' }, { name: 'Cap', need: 2 }, { name: 'Paper boat', need: 4 }, { name: 'Antenna', need: 7 }, { name: 'Wizard cone', need: 10 }, { name: 'Crown', need: 12 }, { name: 'Glasses', need: 15 }, { name: 'Halo', need: 18 }, { name: 'Tiny crown', need: 21 },
]

// Platforms: x, y, w, h in world units (y grows downward). thin = jump through from below.
// move: { x, y, t } swings around the start point. crumble: falls shortly after being stood on. bounce: rubber band.
// belt: carries whatever is on it, in units a second. blink: [seconds between, offset] rubs itself out now and then.
export const ARENAS = {
  desk: { name: 'Night Desk', w: 1600, h: 900, wind: 0, song: 'desk',
    platforms: [
      { x: 150, y: 700, w: 530, h: 260, skin: 'wood' }, { x: 920, y: 700, w: 530, h: 260, skin: 'wood' },
      { x: 710, y: 620, w: 180, h: 18, thin: true, skin: 'ruler', move: { x: 0, y: 70, t: 7 } },
      { x: 240, y: 540, w: 250, h: 30, thin: true, skin: 'book' }, { x: 1110, y: 540, w: 250, h: 30, thin: true, skin: 'book' },
      { x: 650, y: 390, w: 300, h: 24, thin: true, skin: 'book' },
    ],
    spawns: [[320, 690], [1280, 690], [560, 690], [1040, 690]] },
  chalk: { name: 'Chalkboard', w: 1600, h: 900, wind: 0, song: 'chalk', hazard: 'sweeper',
    platforms: [
      { x: 270, y: 720, w: 1060, h: 44, skin: 'chalk' },
      { x: 130, y: 545, w: 230, h: 18, thin: true, crumble: true, skin: 'chalk' }, { x: 685, y: 535, w: 230, h: 18, thin: true, skin: 'chalk' },
      { x: 1240, y: 545, w: 230, h: 18, thin: true, crumble: true, skin: 'chalk' },
      { x: 410, y: 370, w: 200, h: 18, thin: true, crumble: true, skin: 'chalk' }, { x: 990, y: 370, w: 200, h: 18, thin: true, crumble: true, skin: 'chalk' },
    ],
    spawns: [[400, 710], [1200, 710], [640, 710], [960, 710]] },
  blueprint: { name: 'Blueprint', w: 1600, h: 900, wind: 0, song: 'blueprint', hazard: 'ball',
    platforms: [
      { x: 110, y: 660, w: 350, h: 320, skin: 'beam' }, { x: 1140, y: 660, w: 350, h: 320, skin: 'beam' },
      { x: 510, y: 660, w: 190, h: 20, thin: true, skin: 'girder', move: { x: 0, y: 120, t: 6 } },
      { x: 900, y: 660, w: 190, h: 20, thin: true, skin: 'girder', move: { x: 0, y: -120, t: 6 } },
      { x: 640, y: 390, w: 320, h: 20, thin: true, skin: 'girder' },
      { x: 700, y: 800, w: 200, h: 20, thin: true, skin: 'girder' },
      { x: 250, y: 460, w: 180, h: 20, thin: true, skin: 'girder' }, { x: 1170, y: 460, w: 180, h: 20, thin: true, skin: 'girder' },
    ],
    spawns: [[250, 650], [1350, 650], [390, 650], [1210, 650]] },
  roof: { name: 'Sunset Rooftops', w: 1600, h: 900, wind: 260, song: 'roof',
    platforms: [
      { x: 70, y: 720, w: 390, h: 300, skin: 'roof' }, { x: 620, y: 630, w: 360, h: 390, skin: 'roof' }, { x: 1140, y: 720, w: 390, h: 300, skin: 'roof' },
      { x: 480, y: 800, w: 120, h: 14, thin: true, bounce: true, skin: 'band' }, { x: 1000, y: 800, w: 120, h: 14, thin: true, bounce: true, skin: 'band' },
      { x: 300, y: 470, w: 200, h: 18, thin: true, skin: 'sign' }, { x: 1100, y: 470, w: 200, h: 18, thin: true, skin: 'sign' },
    ],
    spawns: [[220, 710], [1380, 710], [720, 620], [880, 620]] },
  library: { name: 'Midnight Library', w: 1600, h: 900, wind: 0, song: 'library', hazard: 'books',
    platforms: [
      { x: 130, y: 700, w: 430, h: 300, skin: 'oak' }, { x: 1040, y: 700, w: 430, h: 300, skin: 'oak' },
      { x: 640, y: 775, w: 320, h: 22, thin: true, skin: 'shelf' },
      { x: 690, y: 590, w: 220, h: 22, thin: true, skin: 'cart', move: { x: 210, y: 0, t: 9 } },
      { x: 220, y: 520, w: 290, h: 22, thin: true, skin: 'shelf' }, { x: 1090, y: 520, w: 290, h: 22, thin: true, skin: 'shelf' },
      { x: 660, y: 385, w: 280, h: 22, thin: true, skin: 'shelf' },
    ],
    spawns: [[280, 690], [1320, 690], [470, 690], [1130, 690]] },
  press: { name: 'Print Works', w: 1600, h: 900, wind: 0, song: 'press', hazard: 'press',
    platforms: [
      { x: 90, y: 700, w: 420, h: 300, skin: 'iron' }, { x: 1090, y: 700, w: 420, h: 300, skin: 'iron' },
      { x: 510, y: 720, w: 580, h: 44, skin: 'belt', belt: 130 },
      { x: 230, y: 520, w: 300, h: 22, thin: true, skin: 'belt', belt: -110 }, { x: 1070, y: 520, w: 300, h: 22, thin: true, skin: 'belt', belt: 110 },
      { x: 420, y: 350, w: 220, h: 18, thin: true, skin: 'catwalk' }, { x: 960, y: 350, w: 220, h: 18, thin: true, skin: 'catwalk' },
    ],
    spawns: [[240, 690], [1360, 690], [420, 690], [1180, 690]] },
  blank: { name: 'The Blank Page', w: 1600, h: 900, wind: 0, song: 'blank', hazard: 'strike',
    platforms: [
      { x: 300, y: 720, w: 1000, h: 70, skin: 'sketch' },
      { x: 70, y: 560, w: 250, h: 18, thin: true, skin: 'sketch', blink: [12, 4] }, { x: 1280, y: 560, w: 250, h: 18, thin: true, skin: 'sketch', blink: [12, 10] },
      { x: 660, y: 540, w: 280, h: 18, thin: true, skin: 'sketch' },
      { x: 370, y: 370, w: 230, h: 18, thin: true, skin: 'sketch', blink: [14, 7] }, { x: 1000, y: 370, w: 230, h: 18, thin: true, skin: 'sketch', blink: [14, 13] },
    ],
    spawns: [[440, 710], [1160, 710], [620, 710], [980, 710]] },
}
export const ARENA_IDS = Object.keys(ARENAS)

// Tour: five worlds of three pages. Each foe: [weapon, hp, extra]
const f = (weapon = 'fists', hp = 45, extra = {}) => ({ weapon, hp, ...extra })
// The Smudge King changes sides for the last two pages.
export const ALLY = { name: 'Smudge King', weapon: 'ruler', hp: 150, size: 1.3, ink: '#b48cff', hat: 6 }
export const TOUR = [
  { name: 'First Scribbles', arena: 'desk', foes: [f(), f()] },
  { name: 'Ruler Fight', arena: 'desk', foes: [f('ruler'), f(), f()] },
  { name: 'Sir Staples', arena: 'desk', boss: true, foes: [f('stapler', 210, { boss: 'Sir Staples', move: 'barrage', size: 1.55, ink: '#e8503a' }), f()] },
  { name: 'Chalk Dust', arena: 'chalk', foes: [f('pencil'), f('fists'), f('ruler')] },
  { name: 'Detention', arena: 'chalk', foes: [f('stapler'), f('ruler'), f('pencil'), f()] },
  { name: 'The Headmaster', arena: 'chalk', boss: true, foes: [f('pencil', 280, { boss: 'The Headmaster', move: 'charge', size: 1.65, ink: '#f4f7ff' }), f('ruler')] },
  { name: 'Ground Floor', arena: 'blueprint', foes: [f('hammer'), f('ruler'), f('pen')] },
  { name: 'Top Out', arena: 'blueprint', foes: [f('pen'), f('square'), f('pencil'), f('ruler')] },
  { name: 'Foreman Thud', arena: 'blueprint', boss: true, foes: [f('hammer', 360, { boss: 'Foreman Thud', move: 'quake', size: 1.75, ink: '#ffb020' }), f('stapler')] },
  { name: 'Golden Hour', arena: 'roof', foes: [f('square'), f('pencil'), f('stapler'), f('ruler')] },
  { name: 'Last Margin', arena: 'roof', foes: [f('pen'), f('hammer'), f('eraser'), f('ruler'), f('pencil')] },
  { name: 'The Smudge King', arena: 'roof', boss: true, foes: [f('ruler', 420, { boss: 'The Smudge King', move: 'vanish', size: 1.85, ink: '#b48cff' }), f('pen'), f('square')] },
  { name: 'After Hours', arena: 'library', foes: [f('umbrella'), f('plane'), f('ruler'), f('fists')] },
  { name: 'Long Overdue', arena: 'library', foes: [f('plane'), f('hammer'), f('umbrella'), f('pen'), f('pencil')] },
  { name: 'The Shredder', arena: 'library', boss: true, foes: [f('umbrella', 540, { boss: 'The Shredder', move: 'storm', size: 1.9, ink: '#9fb0c8' }), f('plane'), f('ruler')] },
  { name: 'Hot Off the Press', arena: 'press', foes: [f('glue'), f('ruler'), f('bands'), f('hammer')] },
  { name: 'Proof Run', arena: 'press', foes: [f('marker'), f('glue'), f('pen'), f('umbrella'), f('bands')] },
  { name: 'Fair Copy', arena: 'press', boss: true, foes: [f('fists', 400, { boss: 'Fair Copy', move: 'copy', size: 1.15, ink: '#f4f7ff' })] },
  { name: 'White Space', arena: 'blank', foes: [f('marker'), f('square'), f('pencil'), f('plane'), f('hammer')] },
  { name: 'Final Draft', arena: 'blank', ally: ALLY, foes: [f('bands'), f('eraser'), f('marker'), f('hammer'), f('pen'), f('ruler')] },
  { name: 'The Editor', arena: 'blank', boss: true, ally: ALLY, foes: [f('redpen', 1100, { boss: 'The Editor', move: 'edit', size: 1.9, ink: '#ff3b4e' }), f('ruler')] },
]
// What the Smudge King calls in when he is half beaten.
export const SMUDGELING = { weapon: 'fists', hp: 26, size: 0.82, ink: '#7a5fb8' }
// What Fair Copy prints, and what the Editor writes in.
export const COPYLING = { weapon: 'fists', hp: 30, size: 1, ink: '#dfe4f2' }
export const REDLING = { weapon: 'pencil', hp: 34, size: 1, ink: '#ff6b5e' }
export const HELPERS = { smudge: SMUDGELING, copy: COPYLING, red: REDLING }
export const FOE_INKS = ['#ff6b5e', '#ffa14a', '#b48cff', '#ff70c0', '#8ee64b']

// Fun, Hard, Brutal: what changes besides how the computer thinks.
export const RULES = [
  { foePower: 0.45, foeHp: 0.72, foeSpeed: 0.76, foeRest: 0.9, humanPower: 1.35, humanArmor: 0.7, heal: 60 },
  { foePower: 0.5, foeHp: 0.85, foeSpeed: 0.85, foeRest: 0.7, humanPower: 1.25, humanArmor: 0.85, heal: 40 },
  { foePower: 0.7, foeHp: 1, foeSpeed: 0.95, foeRest: 0.35, humanPower: 1.1, humanArmor: 1, heal: 25 },
]
