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
  up: M('upper', 8, 6, 17, 10, 9, 16.5, 88, 0.45, 2.15, 0.95, { charge: true }),
  down: M('sweep', 7, 5, 18, 9, 7, 12, 25, 1.15, 0.35, 0.85, { both: true, charge: true }),
  dash: M('slide', 6, 12, 18, 9, 8, 9, 55, 0.9, 0.6, 0.85, { lunge: 11 }),
  nair: M('spin', 4, 14, 10, 8, 6, 9, 45, 0.3, 1.0, 1.15, { both: true, lag: 6 }),
  fair: M('airkick', 7, 6, 14, 11, 7, 13, 38, 1.1, 1.0, 0.85, { lag: 10 }),
  bair: M('backkick', 8, 5, 14, 12, 8, 14, 145, -1.15, 1.05, 0.85, { lag: 9 }),
  uair: M('flip', 6, 7, 13, 9, 7, 13.5, 85, 0.1, 2.2, 0.95, { lag: 8 }),
  dair: M('stomp', 10, 9, 18, 12, 6, 13, 275, 0.15, 0.0, 0.85, { dive: -15, lag: 15 }),
  mallet: M('mallet', 14, 6, 22, 18, 12, 20, 48, 1.4, 1.2, 1.25),
  ledge: M('sweep', 8, 6, 18, 8, 9, 5, 45, 1.1, 0.5, 1.2),
  grab: M('jabB', 6, 4, 22, 0, 0, 0, 40, 1.0, 1.1, 0.55, { grab: true }),
}

// Special kinds are handled in sim.js.
const S = (kind, anim, more) => ({ kind, anim, start: 12, active: 6, rec: 18, dmg: 9, kb: 7, grow: 10, angle: 45, hx: 1, hy: 1, r: 0.9, ...more })
const F = (id, name, title, color, weight, speed, jump, air, power, blurb, labels, neutral, side, up, down, more) =>
  ({ id, name, title, color, weight, speed, jump, air, power, blurb, labels, specials: { neutral, side, up, down }, ...more })

export const FIGHTERS = [
  F('tamsin', 'Tamsin', 'Sky courier', '#ff7a59', 0.97, 9.4, 21.1, 8.4, 1, 'Quick on her feet. Her kite-blade flies out and comes back.',
    ['Kite blade', 'Gust dash', 'Spiral updraft', 'Whirlwind'],
    S('boomerang', 'throw', { dmg: 8, start: 14, rec: 16, kb: 6, grow: 8 }),
    S('lunge', 'dashstrike', { dmg: 10, speed: 21, start: 10, active: 14, rec: 16, angle: 40 }),
    S('rise', 'rise', { dmg: 3, speed: 24, drift: 9, start: 5, active: 24, rec: 6, angle: 80, every: 6 }),
    S('spin', 'whirl', { dmg: 3, start: 8, active: 30, rec: 14, r: 1.7, hx: 0, kb: 5, grow: 6, angle: 70, every: 8 }),
    {  }),
  F('gruff', 'Gruff', 'Mossback golem', '#8fc16a', 1.1, 6.4, 21.4, 5.8, 0.85, 'Heavy and slow to launch. Every hit of his lands like a rockslide.',
    ['Boulder (hold)', 'Shoulder quake', 'Geyser leap', 'Land slam'],
    S('charge', 'throw', { dmg: 11, start: 14, rec: 22, speed: 12, lift: 7, gravity: 22, size: 0.55, shot: 'rock', kb: 8, grow: 12 }),
    S('lunge', 'shoulder', { dmg: 13, speed: 16, start: 14, active: 20, rec: 22, angle: 35, armor: true, kb: 9, grow: 13 }),
    S('rise', 'rise', { dmg: 12, speed: 24, drift: 7, start: 7, active: 18, rec: 10, angle: 82 }),
    S('slam', 'slam', { dmg: 15, start: 16, active: 6, rec: 24, r: 2.6, hx: 0, hy: 0.4, angle: 75, kb: 10, grow: 13 }),
    { big: 1.18 }),
  F('zibby', 'Zibby', 'Spring tinker', '#3fd1a0', 0.84, 8.6, 22.3, 8.6, 0.96, 'A frog on spring boots. Highest jumps, and leaves surprises behind.',
    ['Ricochet cog', 'Tongue dart', 'Super spring', 'Pop mine'],
    S('shot', 'throw', { dmg: 7, start: 9, rec: 14, speed: 18, lift: 2, gravity: 16, size: 0.4, shot: 'gear', bounce: 3, kb: 5, grow: 7 }),
    S('tether', 'cast', { dmg: 9, start: 9, active: 8, rec: 16, len: 4.6, r: 0.6, angle: 145, kb: 9, grow: 3 }),
    S('rise', 'spring', { dmg: 8, speed: 28, drift: 10, start: 4, active: 14, rec: 6, angle: 85, refresh: true }),
    S('mine', 'slam', { dmg: 14, start: 10, rec: 18, kb: 10, grow: 14, angle: 80 }),
    {  }),
  F('ember', 'Ember', 'Lantern spirit', '#ffc247', 1.11, 7.6, 18.4, 7.8, 1.11, 'Floats on warm air and fights from range with living flame.',
    ['Wisp (hold)', 'Flicker', 'Kindle float', 'Flare burst'],
    S('charge', 'cast', { dmg: 6, start: 12, rec: 22, speed: 13, lift: 0, gravity: 0, size: 0.42, shot: 'flame', life: 46, kb: 5, grow: 6 }),
    S('teleport', 'cast', { dmg: 9, start: 12, active: 6, rec: 22, dist: 5.5, r: 1.3, hx: 0, angle: 55 }),
    S('fly', 'rise', { dmg: 2, speed: 9.5, drift: 7.5, start: 10, active: 32, rec: 10, angle: 80, every: 9 }),
    S('burst', 'slam', { dmg: 12, start: 30, active: 5, rec: 28, r: 2.2, hx: 0, hy: 1, angle: 60, kb: 9, grow: 14 }),
    { floaty: 0.72 }),
  F('marrow', 'Marrow', 'Crab corsair', '#e85d75', 1.03, 7.4, 21.0, 6.6, 0.84, 'One enormous claw, long reach and a counter for the impatient.',
    ['Bubble volley', 'Claw charge', 'Cutlass cyclone', 'Shell counter'],
    S('shot', 'cast', { dmg: 3, start: 10, rec: 18, speed: 10, lift: 1.5, gravity: -3, size: 0.48, shot: 'bubble', count: 4, life: 80, kb: 4, grow: 3 }),
    S('lunge', 'shoulder', { dmg: 14, speed: 18, start: 16, active: 14, rec: 20, angle: 40, kb: 9, grow: 15 }),
    S('rise', 'whirl', { dmg: 3, speed: 23, drift: 8.5, start: 6, active: 24, rec: 8, angle: 75, every: 6 }),
    S('counter', 'guard', { dmg: 14, start: 4, active: 26, rec: 20, kb: 11, grow: 14, angle: 40 }),
    { reach: 1.18, unlock: 2 }),
  F('volt', 'Volt', 'Storm bot', '#6fb6ff', 1.12, 10.6, 23.0, 9.4, 1.18, 'A runaway weather drone. Blazing fast, light, and full of sparks.',
    ['Zap (hold)', 'Arc dash', 'Blink', 'Thunderhead'],
    S('charge', 'cast', { dmg: 6, start: 7, rec: 12, speed: 24, lift: 0, gravity: 0, size: 0.32, shot: 'spark', life: 40, kb: 4, grow: 6 }),
    S('lunge', 'dashstrike', { dmg: 9, speed: 28, start: 7, active: 10, rec: 12, angle: 50 }),
    S('teleport', 'cast', { dmg: 9, start: 6, active: 8, rec: 8, dist: 8, up: true, r: 1.3, hx: 0, angle: 80 }),
    S('bolt', 'slam', { dmg: 15, start: 22, active: 8, rec: 22, r: 1.1, hx: 0, angle: 80, kb: 9, grow: 15 }),
    { unlock: 5 }),
  F('juniper', 'Juniper', 'Wayfinder', '#2fb8b0', 1, 9, 21.1, 8, 1.01, 'A mapmaker with a compass-needle rapier, a chain hook and a satchel of tricks.',
    ['Signal flare', 'Chain lash', 'Skyhook', 'Powder pot'],
    S('shot', 'throw', { dmg: 10, start: 16, rec: 18, speed: 16, lift: 3, gravity: 9, size: 0.34, shot: 'flare', kb: 7, grow: 10, boom: true }),
    S('tether', 'throw', { dmg: 8, start: 11, active: 8, rec: 18, len: 5.6, r: 0.55, angle: 140, kb: 11, grow: 3 }),
    S('hook', 'rise', { dmg: 9, speed: 22, drift: 8, start: 8, active: 18, rec: 8, angle: 80 }),
    S('mine', 'slam', { dmg: 15, start: 12, rec: 18, kb: 10, grow: 14, angle: 80 }),
    { reach: 1.12 }),
  F('bulwark', 'Bulwark', 'Beetle smith', '#7c5cd6', 0.97, 5.8, 21.9, 5.4, 0.78, 'The heaviest of all. Small hits bounce off his shell, and his hammer arm does not miss twice.',
    ['Ingot lob', 'Horn charge', 'Wing burst', 'Forge quake'],
    S('shot', 'throw', { dmg: 15, start: 20, rec: 22, speed: 10, lift: 11, gravity: 26, size: 0.55, shot: 'ingot', kb: 10, grow: 13 }),
    S('lunge', 'shoulder', { dmg: 16, speed: 19, start: 18, active: 18, rec: 24, angle: 42, armor: true, kb: 10, grow: 15 }),
    S('fly', 'rise', { dmg: 3, speed: 11, drift: 7, start: 9, active: 36, rec: 8, angle: 82, every: 8, armor: true }),
    S('slam', 'slam', { dmg: 17, start: 20, active: 6, rec: 28, r: 3, hx: 0, hy: 0.3, angle: 78, kb: 10, grow: 14 }),
    { big: 1.3, armor: 6 }),
  F('inkwell', 'Inkwell', 'Deep-sea painter', '#f267a6', 0.92, 7.6, 19.8, 7.8, 1.09, 'An octopus with a loaded brush. Charge the ink cannon and keep them away.',
    ['Ink cannon (hold)', 'Splatter', 'Ink jet', 'Blot burst'],
    S('charge', 'cast', { dmg: 8, start: 10, rec: 18, speed: 19, lift: 0, gravity: 0, size: 0.4, shot: 'ink', life: 80, kb: 6, grow: 10 }),
    S('shot', 'throw', { dmg: 5, start: 8, rec: 16, speed: 15, lift: 4, gravity: 18, size: 0.3, shot: 'ink', count: 3, kb: 4, grow: 6 }),
    S('jet', 'spin', { dmg: 8, speed: 18, start: 8, active: 22, rec: 6, angle: 75 }),
    S('burst', 'slam', { dmg: 13, start: 18, active: 6, rec: 20, r: 2.5, hx: 0, hy: 0.8, angle: 70, kb: 9, grow: 13 }),
    {  }),
  F('rook', 'Rook', 'Heron knight', '#f08a3c', 1.03, 7.8, 21.2, 7, 0.92, 'A patient duelist with a greatsword of river stone. Long, heavy, decisive cuts.',
    ['Gathered cleave (hold)', 'Reed cutter', 'Rising talon', 'Stillwater'],
    S('cleave', 'mallet', { dmg: 14, start: 16, active: 6, rec: 24, r: 1.5, hx: 1.4, hy: 1.1, angle: 40, kb: 9, grow: 14 }),
    S('lunge', 'dashstrike', { dmg: 12, speed: 20, start: 13, active: 13, rec: 22, angle: 45, r: 1.2, hx: 1.3, kb: 8, grow: 13 }),
    S('rise', 'whirl', { dmg: 4, speed: 25, drift: 7, start: 8, active: 22, rec: 10, angle: 84, every: 6 }),
    S('counter', 'guard', { dmg: 16, start: 6, active: 22, rec: 22, kb: 11, grow: 15, angle: 38 }),
    { reach: 1.35 }),
  F('nim', 'Nim', 'Moth dancer', '#c9b6ff', 0.84, 8.4, 18.2, 9.6, 1.03, 'Light as dust, with three mid-air jumps and a dance no one can follow.',
    ['Moon dust', 'Silk dash', 'Wingbeat', 'Cocoon twirl'],
    S('shot', 'cast', { dmg: 5, start: 10, rec: 14, speed: 7, lift: 0.5, gravity: -1, size: 0.55, shot: 'dust', count: 2, life: 100, kb: 5, grow: 8 }),
    S('lunge', 'dashstrike', { dmg: 9, speed: 22, start: 8, active: 14, rec: 12, angle: 65, hop: 5 }),
    S('rise', 'spring', { dmg: 8, speed: 22, drift: 11, start: 4, active: 14, rec: 4, angle: 80, refresh: true }),
    S('spin', 'whirl', { dmg: 3, start: 6, active: 32, rec: 12, r: 1.5, hx: 0, kb: 5, grow: 7, angle: 80, every: 8 }),
    { floaty: 0.7, jumps: 3 }),
  F('kestra', 'Kestra', 'Glassblade', '#4ad6e8', 0.96, 10.4, 21.4, 8.8, 1.05, 'A glassblower who fences with two blades of her own making. All speed, little armour.',
    ['Shard fan', 'Glass step', 'Prism leap', 'Shatter waltz'],
    S('shot', 'throw', { dmg: 3, start: 9, rec: 16, speed: 19, lift: 0, gravity: 0, size: 0.3, shot: 'shard', count: 3, life: 34, kb: 3, grow: 4 }),
    S('lunge', 'dashstrike', { dmg: 10, speed: 26, start: 9, active: 10, rec: 18, angle: 45 }),
    S('rise', 'whirl', { dmg: 3, speed: 24, drift: 9.5, start: 5, active: 22, rec: 8, angle: 82, every: 6 }),
    S('spin', 'whirl', { dmg: 2, start: 7, active: 24, rec: 16, r: 1.6, hx: 0, kb: 5, grow: 7, angle: 60, every: 6 }),
    { reach: 1.15 }),
  F('hobb', 'Hobb', 'Dock walrus', '#c98a5a', 1.06, 6.8, 21.6, 5.8, 0.77, 'A wrestler off the night shift. Get close and he does not let go.',
    ['Barrel roll', 'Bear hug', 'Gaff hook', 'Belly flop'],
    S('shot', 'throw', { dmg: 11, start: 18, rec: 22, speed: 9, lift: 2, gravity: 30, size: 0.6, shot: 'barrel', bounce: 4, kb: 8, grow: 10 }),
    S('lunge', 'shoulder', { dmg: 0, kb: 0, grow: 0, speed: 15, start: 10, active: 16, rec: 24, r: 0.8, grab: true }),
    S('hook', 'rise', { dmg: 11, speed: 23, drift: 7, start: 8, active: 18, rec: 10, angle: 82 }),
    S('slam', 'slam', { dmg: 16, start: 18, active: 6, rec: 28, r: 2.4, hx: 0, hy: 0.3, angle: 76, kb: 10, grow: 13 }),
    { big: 1.2, armor: 4 }),
  F('orla', 'Orla', 'Beekeeper', '#f4c430', 0.95, 7.8, 19.8, 7.8, 1.07, 'Keeps her distance and lets the bees do the arguing. Hives, honey and smoke.',
    ['Bee swarm', 'Hive toss', 'Smoke lift', 'Honey trap'],
    S('shot', 'cast', { dmg: 4, start: 11, rec: 16, speed: 6.5, lift: 0.6, gravity: -0.6, size: 0.45, shot: 'bee', count: 3, life: 110, kb: 4, grow: 5 }),
    S('shot', 'throw', { dmg: 11, start: 15, rec: 20, speed: 13, lift: 8, gravity: 24, size: 0.45, shot: 'hive', kb: 8, grow: 11, boom: true }),
    S('fly', 'rise', { dmg: 2, speed: 10.5, drift: 8, start: 9, active: 34, rec: 10, angle: 80, every: 9 }),
    S('mine', 'slam', { dmg: 13, start: 12, rec: 18, kb: 9, grow: 13, angle: 85 }),
    {  }),
  F('tock', 'Tock', 'Clockwork drummer', '#e0574f', 1.02, 7.6, 21.2, 7.2, 0.96, 'A wind-up bandsman. Keeps the beat, then answers yours.',
    ['Drumbeat', 'Cymbal toss', 'Mainspring', 'Metronome'],
    S('burst', 'slam', { dmg: 8, start: 16, active: 4, rec: 22, r: 1.8, hx: 0, hy: 1, angle: 45, kb: 7, grow: 9 }),
    S('boomerang', 'throw', { dmg: 9, start: 15, rec: 18, kb: 7, grow: 9, shot: 'cymbal' }),
    S('rise', 'spring', { dmg: 9, speed: 26, drift: 8, start: 7, active: 16, rec: 8, angle: 85 }),
    S('counter', 'guard', { dmg: 13, start: 5, active: 24, rec: 22, kb: 10, grow: 14, angle: 45 }),
    {  }),
  F('fennel', 'Fennel', 'Crag climber', '#9ccf5a', 0.98, 8.6, 21.8, 7.4, 0.9, 'A mountain goat with a hard head and nowhere she cannot climb.',
    ['Snowball (hold)', 'Headbutt', 'Crag bound', 'Hoof stomp'],
    S('charge', 'throw', { dmg: 7, start: 12, rec: 20, speed: 15, lift: 5, gravity: 18, size: 0.42, shot: 'snow', kb: 6, grow: 9 }),
    S('lunge', 'shoulder', { dmg: 13, speed: 21, start: 13, active: 12, rec: 22, angle: 40, armor: true, kb: 9, grow: 14, hop: 4 }),
    S('rise', 'spring', { dmg: 9, speed: 26, drift: 9, start: 5, active: 16, rec: 6, angle: 84, refresh: true }),
    S('slam', 'slam', { dmg: 13, start: 14, active: 6, rec: 24, r: 2, hx: 0, hy: 0.3, angle: 75, kb: 9, grow: 12 }),
    { reach: 1.1 }),
  F('bracken', 'Bracken', 'Badger longbow', '#7aa35a', 1.04, 7.4, 20.6, 7, 1, 'A patient forester. Draw, aim up or down, and pick them off from across the isle.',
    ['Longshot (hold, aim)', 'Pinning volley', 'Line arrow', 'Snare'],
    S('charge', 'draw', { dmg: 8, start: 13, rec: 20, speed: 21, lift: 1.5, gravity: 9, size: 0.26, shot: 'arrow', life: 75, kb: 5, grow: 10, aim: true }),
    S('shot', 'draw', { dmg: 4, start: 14, rec: 20, speed: 20, lift: 0, gravity: 4, size: 0.24, shot: 'arrow', count: 3, life: 55, kb: 3, grow: 5 }),
    S('hook', 'rise', { dmg: 9, speed: 23, drift: 8, start: 8, active: 18, rec: 8, angle: 82 }),
    S('mine', 'slam', { dmg: 13, start: 12, rec: 18, kb: 9, grow: 13, angle: 85 }),
    {}),
  F('linnet', 'Linnet', 'Hare crossbow', '#ff8fb0', 0.94, 9.8, 21.4, 8.6, 1.11, 'Never stands still. Shoots on the hop and springs away before you arrive.',
    ['Quick bolt', 'Firecracker bolt', 'Spring heels', 'Backflip shot'],
    S('shot', 'draw', { dmg: 5, start: 8, rec: 14, speed: 24, lift: 0, gravity: 3, size: 0.22, shot: 'quarrel', life: 40, kb: 4, grow: 6 }),
    S('shot', 'draw', { dmg: 10, start: 18, rec: 22, speed: 17, lift: 3, gravity: 12, size: 0.3, shot: 'quarrel', kb: 7, grow: 11, boom: true }),
    S('rise', 'spring', { dmg: 8, speed: 27, drift: 10, start: 4, active: 14, rec: 6, angle: 85, refresh: true }),
    S('lunge', 'flip', { dmg: 8, speed: -15, start: 7, active: 12, rec: 14, angle: 60, hop: 11, loose: true, shot: 'quarrel' }),
    {}),
  F('vesper', 'Vesper', 'Owl stargazer', '#8f7bff', 1.1, 6.8, 19, 7.6, 1.22, 'Reads the sky and pulls pieces of it down. Deadly at a distance, frail up close.',
    ['Star orb', 'Comet step', 'Owl ascent', 'Falling star'],
    S('shot', 'spell', { dmg: 10, start: 18, rec: 22, speed: 7.5, lift: 0, gravity: 0, size: 0.62, shot: 'orb', life: 100, kb: 6, grow: 10 }),
    S('teleport', 'spell', { dmg: 9, start: 11, active: 6, rec: 20, dist: 6, r: 1.3, hx: 0, angle: 55 }),
    S('fly', 'rise', { dmg: 2, speed: 10, drift: 8, start: 10, active: 34, rec: 10, angle: 80, every: 9 }),
    S('bolt', 'spell', { dmg: 13, start: 24, active: 8, rec: 24, r: 1.1, hx: 0, angle: 80, kb: 9, grow: 13 }),
    { floaty: 0.8 }),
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
  kestra: { fall: 23, grav: 1.08, grip: 0.4 },
  hobb: { fall: 25, grav: 1.14, grip: 0.26 },
  orla: { fall: 18, grav: 0.9, grip: 0.3 },
  tock: { fall: 22, grav: 1.05, grip: 0.3 },
  fennel: { fall: 23, grav: 1.08, grip: 0.36 },
  bracken: { fall: 22, grav: 1.04, grip: 0.3 },
  linnet: { fall: 21, grav: 1.02, grip: 0.4 },
  vesper: { fall: 15, grav: 0.8, grip: 0.26 },
}
for (const f of FIGHTERS) Object.assign(f, PHYSICS[f.id])

// ---- five classes. Each fights up close (or not) in its own way.
export const CLASSES = {
  light: { name: 'Light', text: 'Quick hits that string together.', ids: ['zibby', 'nim', 'volt', 'fennel', 'tock'] },
  heavy: { name: 'Heavy', text: 'Slow, armoured smashes and huge throws.', ids: ['gruff', 'marrow', 'bulwark', 'hobb'] },
  sword: { name: 'Sword', text: 'Long reach. The tip of the blade hits hardest.', ids: ['tamsin', 'juniper', 'rook', 'kestra'] },
  archer: { name: 'Archer', text: 'Smash and forward-air loose arrows.', ids: ['bracken', 'linnet'] },
  mage: { name: 'Mage', text: 'Smashes are spells that strike at a distance.', ids: ['ember', 'inkwell', 'orla', 'vesper'] },
}
const change = (move, o) => ({ ...move, ...o })
/** Scale a move: start and end frames are added, the rest multiplied. */
const tune = (mv, { start = 0, rec = 0, dmg = 1, kb = 1, size = 1, reach = 1 }) =>
  ({ ...mv, start: Math.max(2, mv.start + start), rec: Math.max(6, mv.rec + rec), dmg: mv.dmg * dmg, kb: mv.kb * kb, grow: mv.grow * (mv.grow > 5 ? kb : 1), r: mv.r * size, hx: mv.hx * reach })
const every = (o, extra) => {
  const out = {}
  for (const [k, mv] of Object.entries(NORMALS)) out[k] = k === 'mallet' || k === 'grab' ? mv : tune(mv, o)
  return extra ? extra(out) : out
}
const SMASHES = ['side', 'up', 'down']
const movesFor = {
  light: () => every({ start: -1, rec: -4, dmg: 0.82, kb: 0.9, size: 0.9, reach: 0.92 }, m => {
    m.nair = change(m.nair, { active: 18 })
    return m
  }),
  heavy: () => every({ start: 4, rec: 5, dmg: 1.1, kb: 0.98, size: 1.16, reach: 1.1 }, m => {
    for (const k of SMASHES) m[k] = change(m[k], { armor: true })
    m.dash = change(m.dash, { anim: 'shoulder' })
    return m
  }),
  sword: () => every({ start: 1, rec: 1 }, m => {
    const cut = (k, anim, reach, hy) => { m[k] = change(m[k], { anim, hx: m[k].hx * reach, r: m[k].r * 0.95, sweet: true, ...(hy != null ? { hy } : {}) }) }
    cut('ftilt', 'slash', 1.55); cut('side', 'slash', 1.6); cut('dash', 'dashstrike', 1.6); cut('fair', 'slash', 1.55); cut('bair', 'backkick', 1.35)
    cut('utilt', 'slashUp', 1, 2.5); cut('up', 'slashUp', 1, 2.8); cut('uair', 'slashUp', 1, 2.7); cut('down', 'sweep', 1.6); cut('dtilt', 'sweep', 1.55)
    m.jab3 = change(m.jab3, { anim: 'slash', hx: 1.8, sweet: true })
    return m
  }),
  archer: () => every({ start: 0, rec: 0, dmg: 1.0, kb: 1.02 }, m => {
    const loose = (k, o) => { m[k] = change(m[k], { anim: 'draw', r: 0, lunge: 0, arrow: o }) }
    // Side smash, forward tilt and forward air shoot; up smash rakes the sky.
    loose('side', { speed: 24, vy: 1, gravity: 7, size: 0.3 }); m.side = change(m.side, { start: 14, rec: 22, dmg: 12, kb: 7, grow: 14 })
    loose('ftilt', { speed: 18, vy: 0, gravity: 5, size: 0.22 }); m.ftilt = change(m.ftilt, { start: 9, rec: 16, dmg: 6, kb: 4, grow: 6 })
    loose('fair', { speed: 20, vy: -5, gravity: 6, size: 0.24 }); m.fair = change(m.fair, { start: 8, rec: 16, dmg: 7, kb: 5, grow: 8, lag: 9 })
    loose('up', { speed: 3, vy: 24, gravity: 16, size: 0.36 }); m.up = change(m.up, { start: 11, rec: 20, dmg: 11, kb: 8, grow: 12, angle: 88 })
    return m
  }),
  mage: () => every({ start: -1, rec: -2, dmg: 1.04, kb: 1.04 }, m => {
    const spell = (k, o) => { m[k] = change(m[k], { anim: 'spell', spell: true, ...o }) }
    spell('side', { start: 15, rec: 24, hx: 2.9, hy: 1.1, r: 1.05, lunge: 0 })
    spell('up', { start: 12, rec: 22, hx: 0.3, hy: 3.2, r: 1.15 })
    spell('down', { start: 12, rec: 22, hx: 2.1, hy: 0.4, r: 0.95 })
    spell('fair', { start: 10, hx: 2.0, r: 0.85 })
    spell('ftilt', { start: 8, hx: 1.9, r: 0.65 })
    m.nair = change(m.nair, { r: 1.45, dmg: m.nair.dmg * 0.8 })
    return m
  }),
}
for (const [kind, c] of Object.entries(CLASSES)) {
  const moves = movesFor[kind]()
  for (const id of c.ids) Object.assign(FIGHTERS.find(f => f.id === id), { kind, moves })
}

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
  {
    id: 'flat', name: 'Bare Summit', theme: 'meadow', note: 'One flat isle. Nothing to hide behind.', blast: BLAST,
    platforms: [P(0, 0, 18, { solid: true })],
    spawns: [-6, 6, -2.5, 2.5],
  },
  {
    id: 'triad', name: 'Three Bells', theme: 'frost', note: 'Two low ledges and one high in the middle. No ice, no tricks.', blast: BLAST,
    platforms: [P(0, 0, 16, { solid: true }), P(-4.6, 3.2, 4.2), P(4.6, 3.2, 4.2), P(0, 5.6, 4.2)],
    spawns: [-6, 6, -2.2, 2.2],
  },
  {
    id: 'wings', name: 'Petal Wings', theme: 'moon', note: 'A wide floor with a small perch at each end.', blast: BLAST,
    platforms: [P(0, 0, 17, { solid: true }), P(-6.2, 3.3, 2.8), P(6.2, 3.3, 2.8)],
    spawns: [-5, 5, -2, 2],
  },
]
export const stageById = id => STAGES.find(s => s.id === id) || STAGES[0]

// cpu: skill 0..3 before the difficulty setting is added. style: how they like to fight (see ai.js).
// foeStocks: lives for everyone but you, when fewer than yours. ally: fights on your side. frail: flies further when hit. shade: a grey echo. id 'self': a copy of whoever you chose.
export const TOUR = [
  { name: 'First flight', stage: 'meadow', foes: [{ id: 'zibby', cpu: 0 }], stocks: 2 },
  { name: 'Dockside dust-up', stage: 'harbor', foes: [{ id: 'marrow', cpu: 0.4 }], stocks: 2, reward: 'Marrow joins you' },
  { name: 'Three is a crowd', stage: 'meadow', foes: [{ id: 'gruff', cpu: 0.3, style: 'wall' }, { id: 'ember', cpu: 0.3, style: 'zone' }], stocks: 2 },
  { name: 'Hot footing', stage: 'forge', foes: [{ id: 'ember', cpu: 1, style: 'zone' }], stocks: 3 },
  { name: 'Storm warning', stage: 'frost', foes: [{ id: 'volt', cpu: 1, style: 'rush' }], stocks: 3, reward: 'Volt joins you' },
  { name: 'Deck brawl', stage: 'harbor', foes: [{ id: 'tamsin', cpu: 0.8, style: 'rush' }, { id: 'zibby', cpu: 0.8 }, { id: 'marrow', cpu: 0.8, style: 'wall' }], stocks: 2 },
  { name: 'Ink and steel', stage: 'harbor', foes: [{ id: 'inkwell', cpu: 1.1, style: 'zone' }, { id: 'rook', cpu: 1.1, style: 'wall' }], stocks: 2 },
  { name: 'The mountain walks', stage: 'forge', foes: [{ id: 'gruff', cpu: 1.2, giant: true, style: 'wild' }], stocks: 2 },
  { name: 'The smith', stage: 'forge', foes: [{ id: 'bulwark', cpu: 1.4, style: 'wall' }, { id: 'juniper', cpu: 1.2 }, { id: 'nim', cpu: 1.2, style: 'rush' }], stocks: 2 },
  { name: 'Ruckus royale', stage: 'frost', foes: [{ id: 'volt', cpu: 1.4, style: 'rush' }, { id: 'marrow', cpu: 1.4 }, { id: 'gruff', cpu: 1.4, style: 'wall' }], stocks: 3, foeStocks: 2, reward: 'Champion of the Isles' },
  { name: 'Quiet water', stage: 'wings', foes: [{ id: 'orla', cpu: 1.4, style: 'zone' }, { id: 'hobb', cpu: 1.4, style: 'wall' }], stocks: 2 },
  { name: 'Keeping time', stage: 'works', foes: [{ id: 'tock', cpu: 1.6 }, { id: 'kestra', cpu: 1.5, style: 'rush' }], stocks: 2 },
  { name: 'Echoes', stage: 'triad', foes: [{ id: 'tamsin', cpu: 1.3, shade: true, frail: 1.7, style: 'rush' }, { id: 'rook', cpu: 1.3, shade: true, frail: 1.7 }, { id: 'ember', cpu: 1.3, shade: true, frail: 1.7, style: 'zone' }], stocks: 3, foeStocks: 2 },
  { name: 'The long shot', stage: 'moon', foes: [{ id: 'vesper', cpu: 1.6, style: 'zone' }, { id: 'bracken', cpu: 1.5, style: 'zone' }, { id: 'linnet', cpu: 1.4 }], stocks: 3, foeStocks: 2 },
  { name: 'Side by side', stage: 'frost', foes: [{ id: 'zibby', alt: 'marrow', cpu: 1.6, ally: true }, { id: 'fennel', cpu: 1.7, style: 'rush' }, { id: 'nim', cpu: 1.6 }, { id: 'kestra', cpu: 1.6, shade: true, frail: 1.5 }], stocks: 3, foeStocks: 2 },
  { name: 'The Hush', stage: 'flat', foes: [{ id: 'self', cpu: 2, giant: true, shade: true, frail: 1.2, style: 'wild' }], stocks: 3, reward: 'The isles ring again' },
]
/** Who a tour place turns out to be, given the player's own fighter. */
export const tourFoe = (f, me) => f.id === 'self' ? me : f.id === me && f.alt ? f.alt : f.id
// Chime runs: ring every chime as fast as you can. x, y: where it hangs; ax, ay, period: how it swings.
const C = (x, y, ax = 0, ay = 0, period = 0) => ({ x, y, ax, ay, period })
export const COURSES = [
  { id: 'meadow', name: 'Meadow chimes', stage: 'meadow', note: 'Ten chimes, nothing moving. A good first run.',
    targets: [C(-7, 1.6), C(7, 1.6), C(0, 2.2), C(-5, 5.4), C(5, 5.4), C(0, 8), C(-2.6, 4.4), C(2.6, 4.4), C(-10.4, 1.6), C(10.4, 1.6)] },
  { id: 'moon', name: 'Garden chimes', stage: 'moon', note: 'High perches, and two chimes swinging out over the drop.',
    targets: [C(0, 1.8), C(-4.4, 5), C(4.4, 5), C(-8.2, 7.4), C(8.2, 7.4), C(0, 8.3), C(-6.3, 2), C(6.3, 2), C(-10.2, 2.4, 0, 1.3, 4), C(10.2, 2.4, 0, -1.3, 4)] },
  { id: 'works', name: 'Clockwork chimes', stage: 'works', note: 'Everything slides, the chimes included.',
    targets: [C(-5, 1.6), C(5, 1.6), C(0, 2, 4, 0, 5), C(-5.4, 5.2), C(5.4, 5.2), C(0, 7.8), C(-8.2, 1.6), C(8.2, 1.6), C(0, 4.4, 5, 0, 6.5), C(0, 6, 0, 1.2, 3)] },
]
export const courseById = id => COURSES.find(c => c.id === id) || COURSES[0]
/** Points for a chime run: quicker is more. */
export const runPoints = frames => Math.max(100, Math.round(10000 - frames / 60 * 100))

export const unlocked = (f, save) => !f.unlock || save.tour >= f.unlock
