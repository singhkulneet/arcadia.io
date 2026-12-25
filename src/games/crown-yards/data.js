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

const slant = s => [[0, 3], [s * 9, 10]]
const corner = s => [[0, 11], [-s * 8, 21]]
const drag = (d, s) => [[0, d], [s * 20, d + 1]]

// side: -1 left receivers, +1 right. "in" means toward the middle, so left receivers go +x.
// group: the playbook tab. hole: where a run aims. wait: seconds before the handoff (a draw). feint: a first step the wrong way.
export const PLAYS = [
  { id: 'dive', group: 'run', name: 'Hammer Dive', type: 'run', note: 'Straight up the middle', hole: 0.8, routes: {} },
  { id: 'sweep', group: 'run', name: 'Off Tackle', type: 'run', note: 'Cut outside the tackle', hole: 4, routes: {} },
  { id: 'counter', group: 'run', name: 'Switchback', type: 'run', note: 'Step left, cut right', hole: 3, feint: -3, routes: {} },
  { id: 'draw', group: 'run', name: 'Lazy Draw', type: 'run', note: 'Fake a pass, then hand off', hole: 0.8, wait: 1.1, routes: {} },
  { id: 'keeper', group: 'run', name: 'QB Keeper', type: 'run', note: 'The quarterback takes it', hole: -4, keeper: true, routes: {} },
  { id: 'toss', group: 'run', name: 'Toss Wide', type: 'run', note: 'Race them to the sideline', hole: 9, routes: {} },
  { id: 'sneak', group: 'run', name: 'QB Sneak', type: 'run', note: 'One yard, straight ahead', hole: 0.3, keeper: true, sneak: true, routes: {} },
  { id: 'quick', group: 'short', name: 'Quick Hitch', type: 'pass', note: 'Short and safe', routes: { 7: curl(5), 8: curl(5), 9: out(4, -1), 10: inn(4, -1), 1: flat(1) } },
  { id: 'slants', group: 'short', name: 'Slant Storm', type: 'pass', note: 'Fast cuts inside', routes: { 7: slant(1), 8: slant(-1), 9: slant(1), 10: flat(1), 1: flat(-1) } },
  { id: 'cross', group: 'short', name: 'Crisscross', type: 'pass', note: 'Medium, over the middle', routes: { 7: inn(9, 1), 8: out(11, 1), 9: inn(5, 1), 10: out(8, 1), 1: flat(-1) } },
  { id: 'screen', group: 'short', name: 'Slip Screen', type: 'pass', note: 'Let the rush come, dump it off', screen: true, routes: { 7: go, 8: go, 9: [[-3, 1]], 10: inn(12, -1), 1: [[4, -1.5], [8, -1]] } },
  { id: 'flood', group: 'short', name: 'Flood Right', type: 'pass', note: 'Three men, one sideline', routes: { 7: post(14, 1), 8: go, 9: out(12, 1), 10: out(6, 1), 1: flat(1) } },
  { id: 'mesh', group: 'short', name: 'Mesh Point', type: 'pass', note: 'Two men cross underneath', routes: { 7: curl(9), 8: curl(9), 9: drag(4, 1), 10: drag(5.5, -1), 1: flat(1) } },
  { id: 'bubble', group: 'short', name: 'Bubble Out', type: 'pass', note: 'Quick toss behind blockers', routes: { 7: [[1, 2.5]], 8: slant(-1), 9: [[-3, -1.2], [-6.5, -0.4]], 10: inn(8, -1), 1: flat(1) } },
  { id: 'wheel', group: 'short', name: 'Wagon Wheel', type: 'pass', note: 'The back loops out and goes', routes: { 7: go, 8: post(9, -1), 9: slant(1), 10: inn(6, -1), 1: [[6, 0.2], [9.5, 4], [9.5, 26]] } },
  { id: 'deep', group: 'deep', name: 'Skyline Shot', type: 'pass', note: 'Go long', routes: { 7: go, 8: post(12, -1), 9: inn(13, 1), 10: curl(7), 1: flat(1) } },
  { id: 'rockets', group: 'deep', name: 'Four Rockets', type: 'pass', note: 'Everyone runs straight', routes: { 7: go, 8: go, 9: go, 10: go, 1: [[1, 3], [2, 5]] } },
  { id: 'corner', group: 'deep', name: 'Corner Kite', type: 'pass', note: 'Break for the corners', routes: { 7: corner(-1), 8: corner(1), 9: inn(10, 1), 10: corner(1), 1: flat(-1) } },
  { id: 'fake', group: 'deep', name: 'Ghost Dive', type: 'pass', note: 'Fake the run, throw deep', fake: true, routes: { 7: post(14, 1), 8: post(16, -1), 9: inn(8, 1), 10: corner(1), 1: [[-0.8, 3], [-6, 4]] } },
  { id: 'seam', group: 'deep', name: 'Seam Splitter', type: 'pass', note: 'Inside men run past the safeties', routes: { 7: curl(12), 8: curl(12), 9: go, 10: go, 1: flat(-1) } },
  { id: 'hail', group: 'deep', name: 'Last Prayer', type: 'pass', note: 'Everyone to the end zone', routes: { 7: [[0, 30], [9, 44]], 8: [[0, 30], [-9, 44]], 9: [[0, 28], [5, 42]], 10: [[0, 26], [-3, 40]], 1: [[1, 3], [2, 5]] } },
]
export const GROUPS = { run: 'Runs', short: 'Short passes', deep: 'Deep passes' }

// send: extra rushers (4 and 6 are the outside linebackers, 5 the middle one). press: corners jam at the line.
export const DEFENSES = [
  { id: 'cover', group: 'zone', name: 'Two High', note: 'Balanced zones', man: false, deep: 2 },
  { id: 'curtain', group: 'zone', name: 'Short Curtain', note: 'Smothers short throws', man: false, deep: 2, short: true },
  { id: 'prevent', group: 'zone', name: 'Umbrella', note: 'Nothing deep', man: false, deep: 3 },
  { id: 'quarters', group: 'zone', name: 'Four Across', note: 'Four deep, soft underneath', man: false, deep: 4 },
  { id: 'man', group: 'man', name: 'Shadow', note: 'Man to man, one deep', man: true, deep: 1 },
  { id: 'press', group: 'man', name: 'Press Up', note: 'Jam receivers at the line', man: true, deep: 1, press: true },
  { id: 'wall', group: 'man', name: 'Stonewall', note: 'Crowd the line against runs', man: true, deep: 1, box: true },
  { id: 'goal', group: 'man', name: 'Goal Line', note: 'Everyone up, one man shoots the gap', man: true, deep: 1, box: true, send: [5] },
  { id: 'edge', group: 'blitz', name: 'Edge Fire', note: 'Both outside backers rush', man: true, deep: 1, send: [4, 6] },
  { id: 'charge', group: 'blitz', name: 'Middle Charge', note: 'One rusher up the gut', man: false, deep: 2, send: [5] },
  { id: 'blitz', group: 'blitz', name: 'All Out Blitz', note: 'Six rushers, risky', man: true, deep: 1, send: [5, 4] },
  { id: 'cat', group: 'blitz', name: 'Corner Cat', note: 'A corner comes off the edge', man: true, deep: 1, send: [7] },
]
export const DEF_GROUPS = { zone: 'Zone', man: 'Man', blitz: 'Blitz' }

export const QUARTERS = [60, 120, 180, 300]

// ---- rosters: every name is invented, built from these two lists so each club keeps the same people from game to game
const FIRST = ['Rook', 'Dez', 'Mateo', 'Ives', 'Jun', 'Tobias', 'Kofi', 'Anders', 'Luca', 'Emeka', 'Silas', 'Remy', 'Tavish', 'Idris', 'Beau', 'Niko', 'Soren', 'Ezra', 'Davi', 'Lior', 'Kwame', 'Thane', 'Arlo', 'Cass', 'Dmitri', 'Eli', 'Finn', 'Gus', 'Hollis', 'Jarrah', 'Kai', 'Lev', 'Milo', 'Nash', 'Omari', 'Paxton', 'Quill', 'Rafa', 'Stellan', 'Teo', 'Uri']
const LAST = ['Whitlock', 'Brannock', 'Okoro', 'Vasko', 'Lindqvist', 'Abara', 'Tidewell', 'Marrow', 'Halloran', 'Quist', 'Oyelaran', 'Castellan', 'Renner', 'Strand', 'Fairweather', 'Aldana', 'Nakagawa', 'Solberg', 'Dunmore', 'Ashgrove', 'Kellan', 'Varga', 'Thorne', 'Ibarra', 'Rourke', 'Zamora', 'Pruitt', 'Voss', 'Trask', 'Lumley', 'Sandoval', 'Kimura', 'Achebe', 'Brandt', 'Corrigan', 'Duquesne', 'Eklund', 'Farrow', 'Gantry', 'Iwata', 'Jessup', 'Kovac', 'Lazaro', 'Merrin', 'Novak', 'Osei', 'Pell', 'Quarles', 'Rask', 'Sato', 'Tolliver', 'Ulloa', 'Vance', 'Wexler', 'Yarrow', 'Zielke', 'Calloway', 'Hargrove', 'Mbatha', 'Stroud', 'Tanager', 'Underhill', 'Okafor', 'Delmar']
export const OFF_NUMBERS = [12, 28, 61, 66, 73, 70, 78, 81, 88, 14, 85], DEF_NUMBERS = [97, 92, 99, 90, 52, 55, 58, 21, 24, 31, 40]
export const DEF_ROLES = ['DE', 'DT', 'DT', 'DE', 'LB', 'MLB', 'LB', 'CB', 'CB', 'S', 'S']
const rosters = {}
/** { off: 11 players in OFFENSE order, def: 11 in DEF_ROLES order, k }, each { name, last, num, pos }. */
export function roster(id) {
  if (rosters[id]) return rosters[id]
  const t = Math.max(0, TEAMS.findIndex(x => x.id === id))
  const who = (j, num, pos) => { const last = LAST[(t * 23 + j) % LAST.length]; return { name: `${FIRST[(t * 7 + j * 3) % FIRST.length]} ${last}`, last, num, pos } }
  return rosters[id] = {
    off: OFFENSE.map(([pos], j) => who(j, OFF_NUMBERS[j], pos.replace(/\d/, '').replace('SL', 'WR'))),
    def: DEF_ROLES.map((pos, j) => who(11 + j, DEF_NUMBERS[j], pos)),
    k: who(22, 4, 'K'),
  }
}
