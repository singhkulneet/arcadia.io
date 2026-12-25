// Brasswake: every number that shapes the game. No DOM and no three.js here, so node can run it.

export const TICK = 1 / 60

/** Weapon classes, in menu order. */
export const CLASSES = { rifle: 'Rifles', smg: 'SMGs', shotgun: 'Shotguns', sniper: 'Marksman', lmg: 'LMGs', pistol: 'Sidearms', launcher: 'Launchers', special: 'Prototype' }

// dmg per bullet (or pellet), rpm, mag, reserve, reload s, hip and aimed spread in radians, kick per shot in radians,
// range where damage starts to fall and the share left far away, zoom when aiming, speed while carrying.
const W = (id, name, cls, o) => ({ id, name, cls, dmg: 20, rpm: 600, mag: 30, reserve: 120, reload: 2, hip: 0.035, aim: 0.004, kick: 0.012, range: 30, far: 0.6, zoom: 1.25, move: 1, head: 1.5, auto: true, pellets: 1, level: 1, cost: 1000, len: 0.7, ...o })
export const WEAPONS = [
  W('kestrel', 'Kestrel R4', 'rifle', { dmg: 24, rpm: 640, mag: 30, reserve: 150, reload: 2.1, range: 38, cost: 1200, text: 'Steady all-rounder. Good at every range.' }),
  W('orrin', 'Orrin 7', 'rifle', { dmg: 34, rpm: 430, mag: 24, reserve: 120, reload: 2.4, kick: 0.019, range: 52, far: 0.7, zoom: 1.35, cost: 1400, text: 'Slow, heavy rounds that hit hard far away.' }),
  W('tercet', 'Tercet', 'rifle', { dmg: 29, rpm: 880, burst: 3, burstGap: 0.24, mag: 30, reserve: 150, reload: 2.2, kick: 0.01, range: 46, zoom: 1.35, level: 2, cost: 1300, text: 'Three-round bursts. Land all three and it is over.' }),
  W('ashgrove', 'Ashgrove', 'rifle', { dmg: 24, rpm: 630, mag: 32, reserve: 160, reload: 2, kick: 0.007, hip: 0.03, range: 42, level: 8, cost: 1500, text: 'Barely moves when it fires.' }),
  W('wasp', 'Wasp 9', 'smg', { dmg: 19, rpm: 860, mag: 32, reserve: 192, reload: 1.7, hip: 0.026, kick: 0.009, range: 15, far: 0.5, zoom: 1.15, move: 1.08, len: 0.5, cost: 900, text: 'Fast and light. Wins up close.' }),
  W('tallow', 'Tallow K', 'smg', { dmg: 23, rpm: 690, mag: 28, reserve: 168, reload: 1.8, hip: 0.028, kick: 0.011, range: 20, far: 0.55, zoom: 1.15, move: 1.06, len: 0.52, cost: 1000, text: 'Hits harder than an SMG should.' }),
  W('flit', 'Flit', 'smg', { dmg: 16, rpm: 1100, mag: 40, reserve: 200, reload: 1.6, hip: 0.024, kick: 0.008, range: 12, far: 0.45, zoom: 1.12, move: 1.1, len: 0.42, level: 4, cost: 950, text: 'Empties in two seconds. So does whoever is in front of it.' }),
  W('hod', 'Hod 12', 'shotgun', { dmg: 17, pellets: 8, rpm: 88, mag: 6, reserve: 36, reload: 0.55, shells: true, hip: 0.046, aim: 0.032, kick: 0.05, range: 12, far: 0.25, zoom: 1.1, auto: false, head: 1.2, cost: 900, text: 'Pump action. One good shot ends it.' }),
  W('gavel', 'Gavel', 'shotgun', { dmg: 12, pellets: 7, rpm: 215, mag: 8, reserve: 48, reload: 2.6, hip: 0.052, aim: 0.038, kick: 0.035, range: 11, far: 0.25, zoom: 1.1, auto: false, head: 1.2, cost: 1100, text: 'Semi-automatic. Keep pulling.' }),
  W('twinjaw', 'Twinjaw', 'shotgun', { dmg: 16, pellets: 10, rpm: 260, mag: 2, reserve: 30, reload: 1.7, hip: 0.07, aim: 0.055, kick: 0.07, range: 8, far: 0.2, zoom: 1.08, auto: false, head: 1.2, len: 0.6, level: 5, cost: 800, text: 'Two barrels. Two chances.' }),
  W('farcall', 'Farcall', 'sniper', { dmg: 105, rpm: 46, mag: 5, reserve: 30, reload: 2.9, hip: 0.09, aim: 0, kick: 0.06, range: 200, far: 1, zoom: 4.2, scope: true, move: 0.92, auto: false, head: 2.2, len: 1.05, cost: 1500, text: 'Bolt action. Chest or head and they drop.' }),
  W('needle', 'Needle DMR', 'sniper', { dmg: 52, rpm: 250, mag: 12, reserve: 60, reload: 2.4, hip: 0.06, aim: 0.0008, kick: 0.03, range: 120, far: 0.85, zoom: 2.6, scope: true, auto: false, head: 2, len: 0.9, cost: 1400, text: 'Semi-automatic scope rifle. Two to the chest.' }),
  W('anvil', 'Anvil 60', 'lmg', { dmg: 27, rpm: 560, mag: 80, reserve: 160, reload: 4.2, hip: 0.045, aim: 0.006, kick: 0.012, range: 44, zoom: 1.3, move: 0.88, len: 0.95, cost: 1600, text: 'Eighty rounds before you have to think.' }),
  W('harrow', 'Harrow', 'lmg', { dmg: 34, rpm: 420, mag: 60, reserve: 120, reload: 3.8, hip: 0.048, aim: 0.006, kick: 0.016, range: 50, far: 0.7, zoom: 1.3, move: 0.88, len: 0.98, level: 6, cost: 1700, text: 'A slower beat and a heavier hand.' }),
  W('sparrow', 'Sparrow', 'pistol', { dmg: 27, rpm: 380, mag: 13, reserve: 65, reload: 1.3, hip: 0.022, kick: 0.018, range: 18, far: 0.55, zoom: 1.12, move: 1.1, auto: false, len: 0.25, cost: 300, text: 'Quick to draw, quick to fire.' }),
  W('mule', 'Mule .50', 'pistol', { dmg: 58, rpm: 150, mag: 6, reserve: 36, reload: 1.9, hip: 0.028, kick: 0.05, range: 26, far: 0.6, zoom: 1.15, move: 1.08, auto: false, head: 1.8, len: 0.3, cost: 700, text: 'A hand cannon. Two hits.' }),
  W('stitch', 'Stitch', 'pistol', { dmg: 17, rpm: 900, mag: 20, reserve: 120, reload: 1.4, hip: 0.034, kick: 0.012, range: 12, far: 0.5, zoom: 1.1, move: 1.1, len: 0.27, level: 3, cost: 600, text: 'A machine pistol for when things get close.' }),
  W('lobber', 'Lobber', 'launcher', { dmg: 120, rpm: 70, mag: 4, reserve: 8, reload: 2.8, hip: 0.01, aim: 0.004, kick: 0.05, zoom: 1.1, auto: false, shell: { speed: 30, gravity: 14, radius: 4.6, bounce: false }, len: 0.6, cost: 1800, text: 'Lobs grenades that burst on landing.' }),
  W('pike', 'Pike RL', 'launcher', { dmg: 170, rpm: 40, mag: 1, reserve: 4, reload: 2.6, hip: 0.012, aim: 0.003, kick: 0.07, zoom: 1.2, move: 0.9, auto: false, shell: { speed: 46, gravity: 0, radius: 5.6, rocket: true }, len: 1.1, level: 7, cost: 2200, text: 'One rocket. Make room.' }),
  W('arc', 'Arc Lance', 'special', { dmg: 13, rpm: 1200, mag: 120, reserve: 240, reload: 2.6, hip: 0.012, aim: 0.002, kick: 0.002, range: 60, far: 0.8, zoom: 1.3, beam: true, level: 10, cost: 0, text: 'A prototype that pours lightning in a straight line.' }),
]
export const weapon = id => WEAPONS.find(w => w.id === id) || WEAPONS[0]
export const isPrimary = w => w.cls !== 'pistol' && w.cls !== 'launcher'

export const KNIFE = { dmg: 150, reach: 2.1, time: 0.55 }
export const FRAG = { dmg: 160, radius: 5.8, fuse: 2.2, speed: 16, gravity: 16, count: 2 }

export const PLAYER = { radius: 0.34, height: 1.8, eye: 1.62, walk: 4.7, sprint: 6.5, aimMove: 0.55, accel: 60, air: 12, jump: 5.4, gravity: 17, step: 0.56, climb: 1.35, hp: 100, regenDelay: 4, regen: 45, respawn: 3 }

/** XP needed to finish a level. */
export const xpFor = level => 500 + level * 250
export function levelOf(xp) { let l = 1; while (l < 50 && xp >= xpFor(l)) { xp -= xpFor(l); l++ } return { level: l, into: xp, need: xpFor(l) } }
export const unlocked = (w, xp) => levelOf(xp).level >= w.level

export const MODES = {
  tdm: { id: 'tdm', name: 'Team Deathmatch', short: 'TDM', text: 'Two squads. First to the kill limit wins.', teams: true, limit: n => n * 15 + 15, time: 420 },
  ffa: { id: 'ffa', name: 'Free-for-all', short: 'FFA', text: 'Everyone for themselves. First to the limit wins.', teams: false, limit: () => 20, time: 360 },
  ctf: { id: 'ctf', name: 'Capture the Flag', short: 'CTF', text: 'Take their flag and carry it home while yours is safe. Three captures win.', teams: true, limit: () => 3, time: 420 },
  zom: { id: 'zom', name: 'Deadwake', short: 'Zombies', text: 'The dead come in waves. Earn pay, buy guns off the wall and last as long as you can.', teams: true, coop: true },
}

export const TEAMS = [
  { name: 'Meridian', color: '#39b6ff', dark: '#1d5d8a' },
  { name: 'Ashfall', color: '#ff5a3c', dark: '#8a2a1d' },
]
export const BOT_NAMES = ['Okafor', 'Lindqvist', 'Marlow', 'Tanaka', 'Reyes', 'Brandt', 'Achterberg', 'Novak', 'Castellan', 'Imani', 'Drummond', 'Sorrel', 'Vasquez', 'Kowalczyk', 'Haldane', 'Quill', 'Ferro', 'Nakamura', 'Osei', 'Thorne', 'Bexley', 'Arroyo']
export const BOT_GUNS = ['kestrel', 'orrin', 'wasp', 'tallow', 'hod', 'anvil', 'needle', 'kestrel', 'tercet', 'gavel', 'harrow', 'flit', 'farcall', 'ashgrove']

// How computer soldiers behave at Fun, Hard and Brutal: seconds before they shoot, aim wander in radians, turn rate,
// the share of their damage that reaches a person, how often they strafe, and how well they use their guns.
export const BOT_SKILL = [
  { react: 0.7, wander: 0.09, turn: 3.4, hurt: 0.34, strafe: 0.15, head: 0, nade: 0, chase: 0.3, rivalHp: 75 },
  { react: 0.3, wander: 0.036, turn: 6.5, hurt: 0.8, strafe: 0.65, head: 0.25, nade: 0.5, chase: 0.7, rivalHp: 100 },
  { react: 0.15, wander: 0.016, turn: 11, hurt: 1, strafe: 0.95, head: 0.6, nade: 1, chase: 1, rivalHp: 100 },
]
/** Squad mates are steady and do not change with difficulty much: good enough to help, not to win it for you. */
export const MATE_SKILL = { react: 0.42, wander: 0.055, turn: 5, hurt: 1, strafe: 0.4, head: 0.1, nade: 0.3, chase: 0.6, rivalHp: 100 }

// Deadwake: the walking dead.
export const ZOMBIE_RULES = [
  { hp: 0.8, speed: 0.9, dmg: 18, many: 0.85, regenDelay: 3.5 },
  { hp: 1, speed: 1, dmg: 30, many: 1, regenDelay: 4.5 },
  { hp: 1.25, speed: 1.12, dmg: 45, many: 1.2, regenDelay: 5.5 },
]
export const ZTYPES = {
  shambler: { name: 'Shambler', hp: 1, speed: 1.7, scale: 1, pay: 60, reach: 1.25 },
  sprinter: { name: 'Sprinter', hp: 0.7, speed: 4.3, scale: 0.94, pay: 70, reach: 1.25 },
  bloater: { name: 'Bloater', hp: 1.6, speed: 1.5, scale: 1.12, pay: 90, reach: 1.3, bursts: true },
  brute: { name: 'Brute', hp: 7, speed: 2.3, scale: 1.45, pay: 250, reach: 1.7, dmg: 1.6 },
}
export const zombieHp = wave => Math.round(70 + 34 * wave ** 1.12)
export const waveSize = (wave, people) => Math.round((5 + wave * 3.2) * (1 + 0.5 * (people - 1)))
export const PERKS = [
  { id: 'iron', name: 'Ironhide', cost: 2500, text: 'Twice the health', color: '#ff6a5c' },
  { id: 'quick', name: 'Quickhands', cost: 2000, text: 'Reload twice as fast', color: '#6affa0' },
  { id: 'hot', name: 'Hot Load', cost: 2000, text: 'A third more damage', color: '#ffb84a' },
  { id: 'wind', name: 'Second Wind', cost: 1500, text: 'Get back up once', color: '#7ad0ff' },
]
export const perk = id => PERKS.find(p => p.id === id)
export const POWERUPS = [
  { id: 'ammo', name: 'Full Resupply', color: '#6affa0' },
  { id: 'lethal', name: 'Lethal Rounds', color: '#ff5a5a', time: 20 },
  { id: 'double', name: 'Double Pay', color: '#ffd24a', time: 25 },
  { id: 'blast', name: 'Airburst', color: '#ffa040' },
]
export const CRATE_COST = 950, OVERCLOCK_COST = 5000, START_PAY = 500
export const CRATE_POOL = ['kestrel', 'orrin', 'tercet', 'ashgrove', 'wasp', 'tallow', 'flit', 'gavel', 'twinjaw', 'farcall', 'needle', 'anvil', 'harrow', 'mule', 'stitch', 'lobber', 'pike', 'arc', 'arc']
