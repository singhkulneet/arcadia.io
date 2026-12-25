// Everything with a name: cars, paints, boost trails, arenas and the clubs on the ladder. All made up for this game.

/** Cars differ a little in feel, never enough to decide a match. `shape` is read by models.js. */
export const CARS = [
  { id: 'pip', name: 'Pip', text: 'A tidy hatch that does everything well.', top: 1, accel: 1, turn: 1, thrust: 1, weight: 1, need: 0,
    shape: { hull: [[-1.9, -0.45], [1.8, -0.45], [1.98, -0.22], [1.86, 0.06], [0.95, 0.22], [-1.72, 0.26], [-1.96, 0.02]], cabin: [[-1.5, 0.2], [0.72, 0.18], [0.2, 0.74], [-1.15, 0.78]], w: 2.0, cw: 1.62, wheel: 0.45, axle: [1.22, -1.2], spoiler: 0.9 } },
  { id: 'dart', name: 'Dart', text: 'Low and sharp. Quick once it gets going, light in a shove.', top: 1.04, accel: 0.97, turn: 1.01, thrust: 1, weight: 0.94, need: 2,
    shape: { hull: [[-1.95, -0.45], [1.7, -0.45], [2.05, -0.36], [2.0, -0.2], [0.5, 0.12], [-1.6, 0.2], [-1.98, 0.08]], cabin: [[-1.25, 0.14], [0.55, 0.08], [-0.15, 0.56], [-0.95, 0.6]], w: 2.06, cw: 1.4, wheel: 0.43, axle: [1.28, -1.22], fin: 1 } },
  { id: 'bulwark', name: 'Bulwark', text: 'A brick on big tyres. Slow to turn, hard to move.', top: 0.97, accel: 0.98, turn: 0.95, thrust: 1, weight: 1.12, need: 4,
    shape: { hull: [[-1.95, -0.4], [1.9, -0.4], [2.0, -0.1], [1.95, 0.3], [0.8, 0.36], [-1.95, 0.36]], cabin: [[-0.5, 0.34], [0.75, 0.34], [0.55, 0.86], [-0.45, 0.88]], w: 2.1, cw: 1.8, wheel: 0.52, axle: [1.25, -1.2], bar: 1, bed: 1 } },
  { id: 'mantis', name: 'Mantis', text: 'Long nose, quick hands. Turns on a coin.', top: 0.99, accel: 1.03, turn: 1.07, thrust: 0.99, weight: 0.95, need: 6,
    shape: { hull: [[-1.8, -0.45], [1.6, -0.45], [2.1, -0.3], [2.08, -0.14], [0.2, 0.1], [-1.5, 0.3], [-1.9, 0.18]], cabin: [[-1.45, 0.24], [-0.1, 0.1], [-0.55, 0.62], [-1.25, 0.66]], w: 1.9, cw: 1.3, wheel: 0.44, axle: [1.35, -1.15], fin: 2 } },
  { id: 'orbit', name: 'Orbit', text: 'A bubble van with an oversized burner.', top: 1, accel: 0.98, turn: 1, thrust: 1.08, weight: 1, need: 8,
    shape: { hull: [[-1.85, -0.45], [1.8, -0.45], [1.95, -0.15], [1.8, 0.12], [-1.8, 0.14], [-1.95, -0.1]], cabin: [[-1.6, 0.1], [1.5, 0.1], [1.15, 0.7], [0.2, 0.86], [-1.2, 0.82]], w: 1.96, cw: 1.76, wheel: 0.42, axle: [1.2, -1.2], dome: 1 } },
  { id: 'tusk', name: 'Tusk', text: 'All shoulders. Leaps off the line, leans in the bends.', top: 1.02, accel: 1.06, turn: 0.94, thrust: 1.01, weight: 1.04, need: 10,
    shape: { hull: [[-1.95, -0.45], [1.85, -0.45], [2.02, -0.2], [1.95, 0.12], [0.6, 0.2], [-1.55, 0.3], [-1.98, 0.22]], cabin: [[-1.3, 0.24], [0.3, 0.16], [-0.1, 0.62], [-1.0, 0.66]], w: 2.1, cw: 1.5, wheel: 0.5, axle: [1.25, -1.25], scoop: 1, spoiler: 1.05 } },
]

/** `need` is how many ladder wins unlock it. */
export const PAINTS = [
  { id: 'signal', name: 'Signal red', color: '#e8342a', metal: 0.45, rough: 0.35, need: 0 },
  { id: 'lagoon', name: 'Lagoon', color: '#12a6c9', metal: 0.5, rough: 0.3, need: 0 },
  { id: 'butter', name: 'Butter', color: '#f6c53c', metal: 0.3, rough: 0.45, need: 0 },
  { id: 'moss', name: 'Moss', color: '#4f9c3a', metal: 0.35, rough: 0.5, need: 1 },
  { id: 'chalk', name: 'Chalk', color: '#f2efe6', metal: 0.1, rough: 0.6, need: 1 },
  { id: 'plum', name: 'Plum', color: '#7a3fc4', metal: 0.6, rough: 0.3, need: 3 },
  { id: 'coal', name: 'Coal', color: '#22252c', metal: 0.7, rough: 0.35, need: 3 },
  { id: 'peach', name: 'Peach fizz', color: '#ff8a5c', metal: 0.4, rough: 0.35, need: 5 },
  { id: 'mint', name: 'Mint chrome', color: '#8ef0cf', metal: 1, rough: 0.12, need: 7 },
  { id: 'rose', name: 'Rose gold', color: '#f0a48f', metal: 1, rough: 0.2, need: 9 },
  { id: 'ultra', name: 'Ultraviolet', color: '#5b2cff', metal: 0.8, rough: 0.2, glow: 0.5, need: 11 },
  { id: 'mirror', name: 'Mirror', color: '#e9eef5', metal: 1, rough: 0.03, need: 12 },
]

export const TRAILS = [
  { id: 'ember', name: 'Ember', hot: '#fff1b8', cool: '#ff6a1f', need: 0 },
  { id: 'frost', name: 'Frost', hot: '#ffffff', cool: '#39c8ff', need: 2 },
  { id: 'volt', name: 'Volt', hot: '#f6ffb0', cool: '#9dff2e', need: 5 },
  { id: 'petal', name: 'Petal', hot: '#fff0fa', cool: '#ff5fb8', need: 8 },
  { id: 'ink', name: 'Ink', hot: '#c9a8ff', cool: '#5a1fd1', need: 11 },
]

export const ARENAS = [
  { id: 'cinder', name: 'Cinder Bowl', text: 'Dusk under a sleeping volcano.',
    sky: ['#1a0b2e', '#7a2b4a', '#ff8a3c'], fog: '#3a1a34', sun: '#ffb37a', sunDir: [-0.5, 0.75, 0.35], ambient: ['#ffc9a0', '#2a1630'], turf: ['#2a6a42', '#235c3a'], line: '#ffe9c4', glass: '#ffb98a', stand: '#2a1c33', crowd: ['#ff9a5c', '#ffd27a', '#c9486a', '#7a4ac9', '#f2efe6'], prop: 'volcano' },
  { id: 'glacier', name: 'Glacier Dome', text: 'A frozen lake under the northern lights.',
    sky: ['#020617', '#0b2a4a', '#1c6a7a'], fog: '#0a2038', sun: '#bfe6ff', sunDir: [0.4, 0.8, -0.3], ambient: ['#a8d8ff', '#0a1428'], turf: ['#2a6f86', '#256579'], line: '#e8fbff', glass: '#8fe0ff', stand: '#12233c', crowd: ['#8fe0ff', '#e8fbff', '#5b8cff', '#b48cff', '#7af0c9'], prop: 'ice' },
  { id: 'canopy', name: 'Canopy Park', text: 'A clearing among trees older than the league.',
    sky: ['#2f8fd8', '#8fd0f2', '#f6f1c9'], fog: '#b9e0e8', sun: '#fff4d6', sunDir: [0.3, 0.85, 0.4], ambient: ['#e8f6ff', '#3a5a2a'], turf: ['#2f8a34', '#27792e'], line: '#ffffff', glass: '#dff6ff', stand: '#5a4632', crowd: ['#ff6a5c', '#ffd23f', '#5cc8ff', '#ffffff', '#8adf5c'], prop: 'trees' },
  { id: 'saltpan', name: 'Saltpan Moon', text: 'A dry lake bed under a moon too big to be true.',
    sky: ['#04040f', '#161a3a', '#4a4470'], fog: '#1a1c38', sun: '#dfe6ff', sunDir: [-0.35, 0.8, -0.45], ambient: ['#c9d2ff', '#14122a'], turf: ['#6f7391', '#646884'], line: '#fff6d8', glass: '#cfd6ff', stand: '#1c1b33', crowd: ['#ffe9a8', '#cfd6ff', '#ff8a5c', '#8f7aff', '#f2efe6'], prop: 'moon' },
]

/**
 * The ladder: twelve clubs, weakest first. `edge` is added to the opponents' skill on top of the difficulty setting.
 * `gift` is what beating them the first time unlocks, shown on the results screen.
 */
export const CLUBS = [
  { id: 'puddle', says: 'We only signed up for the free oranges. Go easy.', beaten: 'That was brilliant! Can we have a photo with the car?', gloats: 'We won? We WON. Nobody tell the league.', name: 'Puddle Jumpers', short: 'PUD', colors: ['#4fc3ff', '#0b3a66'], size: 1, arena: 'canopy', car: 'pip', edge: -0.1, drivers: ['Dob', 'Wicket', 'Marlo'], motto: 'Happy to be here.' },
  { id: 'lantern', says: 'We are slow. We are also still here. Think about that.', beaten: 'Fine. You are quick. Quick burns out.', gloats: 'Slow and bright wins it. Told you.', name: 'Tin Lanterns', short: 'TIN', colors: ['#ffd23f', '#5a3a00'], size: 1, arena: 'cinder', car: 'pip', edge: -0.07, drivers: ['Fenn', 'Quill', 'Osk'], motto: 'Slow, bright, stubborn.' },
  { id: 'gravel', says: 'Two of us, one plan: lean on you until you fold.', beaten: "You don't fold. Noted. Respect.", gloats: 'Folded. Next.', name: 'Gravel Saints', short: 'GRV', colors: ['#c9c2b3', '#3a3630'], size: 2, arena: 'canopy', car: 'bulwark', edge: -0.05, drivers: ['Brann', 'Ottoline', 'Rusk'], motto: 'They push. That is the plan.' },
  { id: 'moth', says: "Wherever that ball glows, we're already circling.", beaten: "You got to the light first. That's new.", gloats: 'Drawn in and burned. Happens to everyone.', name: 'Moth Signal', short: 'MTH', colors: ['#d9a8ff', '#3a1a66'], size: 2, arena: 'glacier', car: 'dart', edge: -0.02, drivers: ['Lux', 'Vesper', 'Nim'], motto: 'Always near the light.' },
  { id: 'kettle', says: 'One on one. No friends to hide behind. Feel the heat yet?', beaten: 'Off the boil today. You earned the next league.', gloats: "Whistling already? That's us, winning.", name: 'Copper Kettles', short: 'COP', colors: ['#ff8a4c', '#5a2408'], size: 1, arena: 'saltpan', car: 'dart', edge: 0.01, drivers: ['Simmer', 'Tamsin', 'Boyle'], motto: 'Coming to the boil.' },
  { id: 'heron', says: "We wait. You'll make a mistake. Then all three of us move.", beaten: 'No mistake came. We waited for nothing.', gloats: 'There it was. Patience pays.', name: 'Night Herons', short: 'HRN', colors: ['#7af0c9', '#0a3a34'], size: 3, arena: 'glacier', car: 'mantis', edge: 0.03, drivers: ['Wade', 'Sorrel', 'Pike'], motto: 'Patient, then sudden.' },
  { id: 'static', says: "Loud is a tactic. You'll be too rattled to aim.", beaten: 'You played like the volume was off. Annoying. Well done.', gloats: "Can't hear you over the scoreboard!", name: 'Static Bloom', short: 'STB', colors: ['#ff5fb8', '#4a0a3a'], size: 2, arena: 'canopy', car: 'orbit', edge: 0.06, drivers: ['Fizz', 'Ampere', 'Dahl'], motto: 'Noise with a purpose.' },
  { id: 'salt', says: "We'll be past you before the crowd sits down.", beaten: "Quick isn't enough against you. Lesson taken.", gloats: "Told you. Blink and it's three nil.", name: 'Salt Foxes', short: 'SLT', colors: ['#f2efe6', '#7a2a1a'], size: 3, arena: 'cinder', car: 'mantis', edge: 0.08, drivers: ['Brine', 'Kit', 'Reyna'], motto: 'Quick, and they know it.' },
  { id: 'ironwood', says: 'Nothing gets past us twice. You get one look.', beaten: 'Twice. Three times. We need to talk, Hazel.', gloats: 'One look was all you got.', name: 'Ironwood', short: 'IRN', colors: ['#8adf5c', '#1a3a0a'], size: 2, arena: 'canopy', car: 'tusk', edge: 0.11, drivers: ['Bole', 'Hazel', 'Knot'], motto: 'Nothing gets past twice.' },
  { id: 'comet', says: 'People remember the night they played the Comets.', beaten: "We'll remember this one instead. Go on up.", gloats: 'A night to remember. For us.', name: 'Pale Comets', short: 'CMT', colors: ['#e9eef5', '#2a3a66'], size: 3, arena: 'saltpan', car: 'orbit', edge: 0.13, drivers: ['Halley', 'Tycho', 'Vega'], motto: 'Seen once, remembered.' },
  { id: 'glass', says: 'One driver. No excuses. I like those odds better than you do.', beaten: "Shattered. Clean, too. The Dark won't know what to do with you.", gloats: 'Alone, and still too many for you.', name: 'Glasshouse', short: 'GLS', colors: ['#39e0d0', '#083a3a'], size: 1, arena: 'glacier', car: 'dart', edge: 0.17, drivers: ['Pane', 'Lumen', 'Shard'], motto: 'One driver. One chance each.' },
  { id: 'dark', says: "Six seasons at the top. You're a paint job and a rumour.", beaten: "...Keep the crown warm. We'll want it back.", gloats: 'Six seasons. Make it seven.', name: 'The Long Dark', short: 'DRK', colors: ['#b48cff', '#16062e'], size: 3, arena: 'cinder', car: 'tusk', edge: 0.2, drivers: ['Nox', 'Umbra', 'Vigil'], motto: 'Champions. Ask anyone.' },
]

/** The ladder is climbed in three leagues of four clubs. Odette runs your pit and has opinions. */
export const LEAGUES = [
  { id: 'backlot', name: 'Backlot League', from: 0, text: 'Car parks, borrowed floodlights, a crowd that came for the food. Everybody starts here.' },
  { id: 'lantern', name: 'Lantern League', from: 4, text: 'Proper stands, proper cameras, and teams that practise.' },
  { id: 'night', name: 'Night League', from: 8, text: 'Four clubs who have never been sent back down. The Long Dark sit at the top.' },
]
export const leagueOf = club => LEAGUES[Math.min(LEAGUES.length - 1, Math.floor(club / 4))]

/** Short scenes between matches. `bit` marks each as seen in the save. */
export const SCENES = {
  start: { bit: 1, title: 'A van, a car, a ladder', who: 'Odette, your pit chief', lines: [
    'So this is the rocket car you bought off a man in a lay-by. It leaks, it rattles, and the burner is from a different car. I love it.',
    'Here is the deal. Twelve clubs on the ladder, three leagues. We start at the bottom, in the Backlot, against people who do this for fun.',
    'You drive. I keep it in one piece. Hit the ball harder than they do. Start with the Puddle Jumpers. Be nice, they bring oranges.' ] },
  lantern: { bit: 2, title: 'Up to the Lantern League', who: 'Odette', lines: [
    'Four from four. The Backlot wants its trophy back already, but it is a traffic cone, so they can whistle.',
    'These next four have sponsors and a physio. They will hit you flat out to wreck the car if you drift across them, so keep your speed up and your eyes open.',
    'I have fitted a new burner. Well, a newer one. Go and show the Copper Kettles.' ] },
  night: { bit: 4, title: 'Into the Night League', who: 'Odette', lines: [
    'Eight. Do you know how many crews climb out of the Lantern League in a first season? Me neither, I never looked, I did not think we would.',
    'Nobody up here gives you a second touch. Ironwood, the Comets, Glasshouse, and then The Long Dark, six seasons unbeaten at the top.',
    'They have started mentioning us on the radio. They get the name wrong. Let us fix that.' ] },
  end: { bit: 8, title: 'Top of the ladder', who: 'Odette', lines: [
    'Nox shook my hand. Did not say a word, just shook it and walked off. I think that was the nicest thing that has ever happened to me.',
    'The lay-by car. Champions. I am going to have that traffic cone gilded.',
    'The Meteor Cup is still out there, and every club on the ladder will want another go at you now. Same again next week?' ] },
}

/** The Meteor Cup: three knockout rounds against clubs drawn from the ladder, each sharper than in the league. */
export const CUP_ROUNDS = [{ name: 'Quarter-final', edge: 0.03 }, { name: 'Semi-final', edge: 0.06 }, { name: 'Final', edge: 0.1 }]
export const CUP_NEED = 4

export const MATES = ['Juno', 'Tack', 'Bramble', 'Ivo', 'Sable', 'Pim']
/** Your side's colours in team games, picked to stand apart from the club you face. */
export const HOME = { name: 'Meteors', short: 'YOU', colors: ['#ff7a2a', '#4a1a00'], alt: ['#3fa0ff', '#06284a'] }

export const byId = (list, id) => list.find(x => x.id === id) || list[0]
/** Seconds as m:ss. */
export const clockText = s => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }
/** Speeds are shown as km/h so they read like a car's. */
export const kmh = v => Math.round(v * 3.6)

/** Opponent skill at Fun, Hard and Brutal, before a club's edge. Read through ctx.difficulty.mix. */
export const RIVAL_SKILL = [0.12, 0.5, 0.85]
export const MATE_SKILL = [0.42, 0.5, 0.6]

/** What a ladder win number unlocks, for the results screen. */
export function unlocksAt(wins) {
  const out = []
  for (const c of CARS) if (c.need === wins && wins) out.push({ kind: 'Car', name: c.name })
  for (const p of PAINTS) if (p.need === wins && wins) out.push({ kind: 'Paint', name: p.name })
  for (const t of TRAILS) if (t.need === wins && wins) out.push({ kind: 'Boost trail', name: t.name })
  return out
}
