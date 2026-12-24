// The Northstar Gridiron League: every city, club, colour and play here is made up for this game.
export const TEAMS = [
  { id: 'her', city: 'Saltmarsh', name: 'Herons', color: '#1f8a8a', trim: '#f4efe2', helmet: '#0d4f57', run: 2, pass: 4, def: 3 },
  { id: 'fox', city: 'Cinder Falls', name: 'Foxes', color: '#c4452a', trim: '#ffd9a0', helmet: '#2b1a18', run: 4, pass: 3, def: 2 },
  { id: 'anc', city: 'Port Verity', name: 'Anchors', color: '#23408e', trim: '#e9c46a', helmet: '#e9c46a', run: 3, pass: 3, def: 4 },
  { id: 'sco', city: 'Mesa Alto', name: 'Scorpions', color: '#2c2a33', trim: '#f2a33a', helmet: '#f2a33a', run: 3, pass: 4, def: 2 },
  { id: 'ott', city: 'Glasswater', name: 'Otters', color: '#6b3fa0', trim: '#bff2ff', helmet: '#bff2ff', run: 2, pass: 5, def: 2 },
  { id: 'sta', city: 'Thornwood', name: 'Stags', color: '#2f6b3a', trim: '#efe6c9', helmet: '#7a5230', run: 5, pass: 2, def: 3 },
  { id: 'com', city: 'Halcyon', name: 'Comets', color: '#d8dee9', trim: '#e0386b', helmet: '#e0386b', run: 3, pass: 4, def: 3 },
  { id: 'yet', city: 'Granite Bay', name: 'Yetis', color: '#5b6f86', trim: '#ffffff', helmet: '#ffffff', run: 3, pass: 2, def: 5 },
]
export const teamOf = id => TEAMS.find(t => t.id === id) || TEAMS[0]

export const HALF_W = 26.65

// Offense formation, in yards from the ball: x across, y negative is behind the line. Order matters: sim.js indexes it.
export const OFFENSE = [
  ['QB', 0, -4.5], ['RB', 1.6, -5.6],
  ['C', 0, -0.6], ['LG', -1.6, -0.7], ['RG', 1.6, -0.7], ['LT', -3.3, -1], ['RT', 3.3, -1],
  ['WR1', -17, -0.6], ['WR2', 17, -0.6], ['SL', -11, -1.4], ['TE', 5.1, -1],
]
/** Eligible receivers, in the order of their buttons. */
export const TARGETS = [7, 8, 9, 10, 1]
export const LETTERS = ['A', 'B', 'X', 'Y', 'Z']

// Routes are offsets from where the receiver lines up: [x toward the middle is negative for the left side already applied], y upfield.
const go = [[0, 45]]
const out = (d, s) => [[0, d], [s * 7, d + 0.5]]
const inn = (d, s) => [[0, d], [s * 14, d + 2]]
const post = (d, s) => [[0, d], [s * 12, d + 20]]
const curl = d => [[0, d + 1.5], [0.6, d]]
const flat = s => [[s * 3, 1.5], [s * 11, 3]]

// side: -1 left receivers, +1 right. "in" means toward the middle, so left receivers go +x.
export const PLAYS = [
  { id: 'dive', name: 'Hammer Dive', type: 'run', note: 'Straight up the middle', hole: 0.8, routes: {} },
  { id: 'sweep', name: 'Off Tackle', type: 'run', note: 'Cut outside the tackle', hole: 4, routes: {} },
  { id: 'quick', name: 'Quick Hitch', type: 'pass', note: 'Short and safe', routes: { 7: curl(5), 8: curl(5), 9: out(4, -1), 10: inn(4, -1), 1: flat(1) } },
  { id: 'cross', name: 'Crisscross', type: 'pass', note: 'Medium, over the middle', routes: { 7: inn(9, 1), 8: out(11, 1), 9: inn(5, 1), 10: out(8, 1), 1: flat(-1) } },
  { id: 'deep', name: 'Skyline Shot', type: 'pass', note: 'Go long', routes: { 7: go, 8: post(12, -1), 9: inn(13, 1), 10: curl(7), 1: flat(1) } },
  { id: 'screen', name: 'Slip Screen', type: 'pass', note: 'Let the rush come, dump it off', screen: true, routes: { 7: go, 8: go, 9: [[-3, 1]], 10: inn(12, -1), 1: [[4, -1.5], [8, -1]] } },
]

export const DEFENSES = [
  { id: 'cover', name: 'Two High', note: 'Balanced zones', rush: 0, man: false, deep: 2 },
  { id: 'man', name: 'Shadow', note: 'Man to man, one deep', rush: 0, man: true, deep: 1 },
  { id: 'prevent', name: 'Umbrella', note: 'Nothing deep', rush: 0, man: false, deep: 3 },
  { id: 'wall', name: 'Stonewall', note: 'Crowd the line against runs', rush: 0, man: true, deep: 1, box: true },
  { id: 'blitz', name: 'All Out Blitz', note: 'Six rushers, risky', rush: 2, man: true, deep: 1 },
]

export const QUARTERS = [60, 120, 180, 300]
