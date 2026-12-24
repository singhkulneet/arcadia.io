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
}
export const DROP_TABLE = ['ruler', 'ruler', 'pencil', 'pencil', 'hammer', 'stapler', 'stapler', 'pen', 'eraser', 'square']

export const INKS = [
  { name: 'Cyan', color: '#38d6ff' }, { name: 'Coral', color: '#ff6b5e' }, { name: 'Lime', color: '#8ee64b' }, { name: 'Violet', color: '#b48cff' },
  { name: 'Sunflower', color: '#ffd23f', need: 3 }, { name: 'Rose', color: '#ff70c0', need: 6 }, { name: 'Snow', color: '#f4f7ff', need: 9 }, { name: 'Gold', color: '#ffb020', need: 12 },
]
export const HATS = [
  { name: 'None' }, { name: 'Headband' }, { name: 'Cap', need: 2 }, { name: 'Paper boat', need: 4 }, { name: 'Antenna', need: 7 }, { name: 'Wizard cone', need: 10 }, { name: 'Crown', need: 12 },
]

// Platforms: x, y, w, h in world units (y grows downward). thin = jump through from below.
// move: { x, y, t } swings around the start point. crumble: falls shortly after being stood on. bounce: rubber band.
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
}
export const ARENA_IDS = Object.keys(ARENAS)

// Tour: four worlds of three pages. Each foe: [weapon, hp, extra]
const f = (weapon = 'fists', hp = 45, extra = {}) => ({ weapon, hp, ...extra })
export const TOUR = [
  { name: 'First Scribbles', arena: 'desk', foes: [f(), f()] },
  { name: 'Ruler Fight', arena: 'desk', foes: [f('ruler'), f(), f()] },
  { name: 'Sir Staples', arena: 'desk', boss: true, foes: [f('stapler', 210, { boss: 'Sir Staples', size: 1.55, ink: '#e8503a' }), f()] },
  { name: 'Chalk Dust', arena: 'chalk', foes: [f('pencil'), f('fists'), f('ruler')] },
  { name: 'Detention', arena: 'chalk', foes: [f('stapler'), f('ruler'), f('pencil'), f()] },
  { name: 'The Headmaster', arena: 'chalk', boss: true, foes: [f('pencil', 280, { boss: 'The Headmaster', size: 1.65, ink: '#f4f7ff' }), f('ruler')] },
  { name: 'Ground Floor', arena: 'blueprint', foes: [f('hammer'), f('ruler'), f('pen')] },
  { name: 'Top Out', arena: 'blueprint', foes: [f('pen'), f('square'), f('pencil'), f('ruler')] },
  { name: 'Foreman Thud', arena: 'blueprint', boss: true, foes: [f('hammer', 360, { boss: 'Foreman Thud', size: 1.75, ink: '#ffb020' }), f('stapler')] },
  { name: 'Golden Hour', arena: 'roof', foes: [f('square'), f('pencil'), f('stapler'), f('ruler')] },
  { name: 'Last Margin', arena: 'roof', foes: [f('pen'), f('hammer'), f('eraser'), f('ruler'), f('pencil')] },
  { name: 'The Smudge King', arena: 'roof', boss: true, foes: [f('ruler', 460, { boss: 'The Smudge King', size: 1.85, ink: '#b48cff' }), f('pen'), f('square')] },
]
export const FOE_INKS = ['#ff6b5e', '#ffa14a', '#b48cff', '#ff70c0', '#8ee64b']

// Fun, Hard, Brutal: what changes besides how the computer thinks.
export const RULES = [
  { foePower: 0.45, foeHp: 0.72, foeSpeed: 0.76, foeRest: 0.9, humanPower: 1.35, humanArmor: 0.7, heal: 60 },
  { foePower: 0.5, foeHp: 0.85, foeSpeed: 0.85, foeRest: 0.7, humanPower: 1.25, humanArmor: 0.85, heal: 40 },
  { foePower: 0.7, foeHp: 1, foeSpeed: 0.95, foeRest: 0.35, humanPower: 1.1, humanArmor: 1, heal: 25 },
]
