// The Long Night: fifteen trials for one archer, three to a chapter, with the talk before and after each.
// Pure data and scoring, so node can read it.
export const CHAPTERS = ['The Belfry', 'The Old Kiln', 'Frost Orchard', 'Sunken Cistern', 'The Unlit Moon']

// type: 'targets' (burst every paper moon), 'duel', 'waves' (hold out for a number of waves), 'boss'.
// script: who comes in each wave, where the usual mix won't do.
export const STAGES = [
  { id: 'first-light', arena: 'belfry', type: 'targets', count: 6, drift: 26, par: 40, name: 'First Light', text: 'Burst the six paper moons. Hold shoot to draw, aim, and let go. Walk over a fallen arrow to take it back.' },
  { id: 'a-rival', arena: 'belfry', type: 'duel', rivals: 1, goal: 2, par: 40, name: 'A Rival', text: 'Brine wants the clock tower. Take two rounds. Dash into an arrow to catch it, or crouch and let it pass over you.' },
  { id: 'moth-night', arena: 'belfry', type: 'waves', waves: 3, par: 75, name: 'Moth Night', text: 'Three waves of lamp moths. Shoot them or drop on their heads. Hold down in the air to fall fast.' },
  { id: 'two-flames', arena: 'kiln', type: 'duel', rivals: 2, goal: 2, par: 60, name: 'Two Against One', text: 'Two rivals in the kiln. Let them quarrel, then take your shot. Jump out of a dash for a long leap.' },
  { id: 'sparks', arena: 'kiln', type: 'targets', count: 9, drift: 70, par: 50, name: 'Loose Sparks', text: 'Nine quicker moons. Arrows wrap from one edge of the arena to the other.' },
  { id: 'cinder-toad', arena: 'kiln', type: 'boss', boss: 'toad', par: 80, name: 'The Cinder Toad', text: 'It leaps and shakes the floor. Be in the air when it lands.' },
  { id: 'old-friends', arena: 'orchard', type: 'duel', rivals: 2, ally: true, goal: 3, par: 80, name: 'A Friend in the Snow', text: 'You and Brine against two. Your arrows pass your partner by.' },
  { id: 'long-frost', arena: 'orchard', type: 'waves', waves: 5, par: 150, name: 'The Long Frost', text: 'Five waves. Spitters hang back and glow red before they spit. Stone stops a spark, and so does a dash.',
    script: [[['moth', 3]], [['moth', 3], ['hopper', 1]], [['moth', 2], ['spitter', 1]], [['moth', 3], ['hopper', 1], ['spitter', 1]], [['brute', 1], ['moth', 2], ['spitter', 1]]] },
  { id: 'all-comers', arena: 'orchard', type: 'duel', rivals: 3, goal: 3, par: 100, name: 'All Comers', text: 'Three rivals, one orchard. First to three rounds.' },
  { id: 'echoes', arena: 'cistern', type: 'targets', count: 10, drift: 55, arrows: 'skip', par: 60, name: 'Echo Hall', text: 'Your first arrows skip off stone. Bank them round the corners.' },
  { id: 'deep-watch', arena: 'cistern', type: 'waves', waves: 5, par: 170, name: 'Deep Watch', text: 'Five waves. A snuffcap\'s hood turns arrows from the front: get behind it, land on it, or shoot from above.',
    script: [[['moth', 3], ['shell', 1]], [['hopper', 2], ['shell', 1]], [['moth', 3], ['spitter', 1]], [['shell', 2], ['moth', 2]], [['brute', 1], ['shell', 1], ['spitter', 1], ['moth', 2]]] },
  { id: 'queen', arena: 'cistern', type: 'boss', boss: 'queen', par: 110, name: 'The Snuffer Queen', text: 'She puts out every light she finds. When she glows red, get out of her way.' },
  { id: 'mill-road', arena: 'mill', type: 'waves', waves: 5, par: 180, name: 'The Mill Road', text: 'Everything she hatched, on the highest ground in town. Fall through the floor and you come out of the sky.',
    script: [[['moth', 4], ['spitter', 1]], [['shell', 1], ['hopper', 2], ['moth', 1]], [['spitter', 2], ['moth', 3]], [['shell', 1], ['spitter', 1], ['moth', 3]], [['brute', 1], ['spitter', 1], ['shell', 1], ['moth', 2]]] },
  { id: 'shades', arena: 'moonwell', type: 'duel', rivals: 2, shade: true, goal: 3, par: 90, name: 'Borrowed Shapes', text: 'Two shadows that fight the way wardens do. First to three rounds.' },
  { id: 'umbra', arena: 'moonwell', type: 'boss', boss: 'umbra', par: 130, name: 'The Unlit Moon', text: 'Its ring of sparks always has a gap. Stone stops a spark. When it goes dark, it is about to be somewhere else.' },
]

export const BOSS_NAMES = { toad: 'The Cinder Toad', queen: 'The Snuffer Queen', umbra: 'The Unlit Moon' }

export const SPEAKERS = {
  cinder: { name: 'Cinder', archer: 0 }, brine: { name: 'Brine', archer: 1 }, sorrel: { name: 'Sorrel', archer: 2 }, damson: { name: 'Damson', archer: 3 },
  queen: { name: 'The Snuffer Queen', color: '#ff8aa0' }, umbra: { name: 'The Unlit Moon', color: '#b0a4ff' }, night: { name: '', color: '#cfc4e0' },
}

// [who, what they say]. You play Cinder, the youngest of Wickhollow's four lamp wardens.
export const SCENES = {
  'first-light': {
    before: [
      ['night', 'Wickhollow, the longest night of the year. Every lantern in town must burn until dawn, and tonight four of them have gone out by themselves.'],
      ['brine', 'You\'re late, Cinder. Wardens who are late light paper moons until their arms ache.'],
      ['cinder', 'Then hang them high, Brine. I\'d hate to be bored.'],
    ],
    after: [
      ['brine', 'Six for six. Fine. But the great lamp in the Belfry is mine to light this year.'],
      ['cinder', 'It\'s whoever\'s arrow gets there first. Same as every year.'],
    ],
  },
  'a-rival': {
    before: [['brine', 'First to two. Loser polishes the clock.'], ['cinder', 'I hope you brought a cloth.']],
    after: [
      ['brine', 'Wait. Did you see that? The lamp on the stair went out. Nobody touched it.'],
      ['cinder', 'Moths. Big ones. And they aren\'t here for the light. They\'re here to end it.'],
    ],
  },
  'moth-night': {
    before: [['brine', 'Snuffer moths. My gran said they only fly when their Queen is hungry.'], ['cinder', 'Your gran also said the clock ate children. Draw.']],
    after: [
      ['brine', 'They came up the kiln road. If the furnace goes dark, half the town goes cold.'],
      ['cinder', 'Then that\'s where I\'m going. Keep the clock wound.'],
    ],
  },
  'two-flames': {
    before: [
      ['sorrel', 'Cinder! Good. Damson and I have a bet on who\'s quicker, and you\'ll do for a target.'],
      ['cinder', 'The lamps are dying and you two are placing bets?'],
      ['damson', 'It is the Long Night. Quarrelling is tradition. Scholars agree.'],
    ],
    after: [
      ['damson', 'Enough. I concede the bet, and the point. Something large is sitting on the furnace.'],
      ['sorrel', 'It\'s been coughing sparks all evening. We thought it was the flue.'],
    ],
  },
  sparks: {
    before: [['sorrel', 'Those sparks are what it spits out. Pop them before they light on the thatch.']],
    after: [['sorrel', 'That\'s the last of them. Now it knows you\'re here. Listen.'], ['night', 'Under the kiln floor, something very heavy turned over.']],
  },
  'cinder-toad': {
    before: [
      ['damson', 'The Cinder Toad. It swallows furnace coals to keep the Queen\'s moths warm. Do not be under it when it lands.'],
      ['cinder', 'How do you know all this?'],
      ['damson', 'I read. You should try it some long night.'],
    ],
    after: [
      ['sorrel', 'It coughed the coals back up. Whole. The kiln\'s burning again.'],
      ['damson', 'A toad does not walk here from the marsh by itself. She sent it. And the orchard lamps went out an hour ago.'],
      ['sorrel', 'My orchard.'],
    ],
  },
  'old-friends': {
    before: [
      ['brine', 'Clock\'s wound. I followed your footprints. You fight like someone who needs a partner.'],
      ['cinder', 'Those two in the trees don\'t look like wardens.'],
      ['brine', 'Frost-struck apprentices. Her cold gets into a lantern and it forgets its friends. Knock it out of them.'],
    ],
    after: [
      ['brine', 'They\'ll wake with sore heads and no memory. Lucky them.'],
      ['cinder', 'You came all the way out here.'],
      ['brine', 'Don\'t make it strange. Draw.'],
    ],
  },
  'long-frost': {
    before: [
      ['sorrel', 'She\'s sent spitters. They hang back and spit a dark spark. Watch for the red glow, then move.'],
      ['brine', 'Or dash straight through it. Cinder\'s good at not thinking first.'],
    ],
    after: [['sorrel', 'The trees are lit. Thank you. Both of you.'], ['brine', 'Both?'], ['sorrel', 'Don\'t spoil it.']],
  },
  'all-comers': {
    before: [
      ['sorrel', 'One more thing. Tradition says the orchard is settled by a quarrel. All of us. Now.'],
      ['cinder', 'Now?'],
      ['damson', 'A warden who can\'t win a fair quarrel has no business facing a queen. Consider it an examination.'],
    ],
    after: [
      ['damson', 'Examination passed. She nests below my cistern, where the old well runs under the town.'],
      ['brine', 'Of course it\'s the wet one.'],
    ],
  },
  echoes: {
    before: [['damson', 'The halls bend. A straight shot is useless here, so I have fletched you skipping arrows. Bank them off the stone.']],
    after: [
      ['damson', 'Adequate geometry. Her guards are next: snuffcaps. Their hoods turn any arrow from the front.'],
      ['cinder', 'And from behind?'],
      ['damson', 'From behind they are merely surprised.'],
    ],
  },
  'deep-watch': {
    before: [
      ['brine', 'Hooded things on the stairs. I put three arrows in one\'s face and it just kept coming.'],
      ['cinder', 'Get behind them. Or land on them. Or shoot off the edge of the world and let the arrow come back round.'],
    ],
    after: [
      ['night', 'The water in the cistern went still. One by one, the reflections of the lamps went out.'],
      ['queen', 'Little lights. So loud. So tiring. Come, let me put you to bed.'],
    ],
  },
  queen: {
    before: [['queen', 'I do not hate you. I am only tired of mornings.'], ['cinder', 'Then sleep in. The rest of us have a lamp to light.']],
    after: [
      ['queen', 'It was never for me, you know. I only carried the dark. Look up, little light. Look what I was feeding.'],
      ['damson', 'The moon. It is unlit. That is not an eclipse. That is a mouth.'],
      ['brine', 'The mill road is the highest ground we have. If we\'re going to shoot the moon, we do it from there.'],
    ],
  },
  'mill-road': {
    before: [['sorrel', 'Everything she ever hatched is on this road, and the wind\'s against us.'], ['cinder', 'Good. It\'ll carry the arrows back.']],
    after: [['damson', 'The well under the old observatory. They built it to catch moonlight. Tonight it is catching something else.']],
  },
  shades: {
    before: [
      ['umbra', 'I have watched you quarrel for a thousand long nights. I have learned it.'],
      ['brine', 'It made us. Out of shadow. That one\'s even got my good side.'],
      ['cinder', 'Then we know exactly how it loses.'],
    ],
    after: [
      ['cinder', 'They fought like us. They just didn\'t pick each other up afterwards.'],
      ['brine', 'Don\'t get wise. It doesn\'t suit you. Ready?'],
    ],
  },
  umbra: {
    before: [
      ['umbra', 'Every lamp gutters. Every quarrel ends. I am only what is left.'],
      ['cinder', 'You\'re a long night. We get one every year. Then it\'s morning.'],
    ],
    after: [
      ['night', 'The dark cracked like a paper moon. Behind it was the plain old moon, a little embarrassed, and under it the first grey line of morning.'],
      ['brine', 'You got there first. The great lamp\'s yours to light.'],
      ['cinder', 'Bring your arrow. We\'ll light it together. And next year I\'m beating you properly.'],
      ['night', 'The lanterns of Wickhollow burned until dawn. They always have. Somebody always sees to it.'],
    ],
  },
}

export const unlocked = (stars, i) => i === 0 || !!stars[STAGES[i - 1].id]
export const nextStage = stars => { const i = STAGES.findIndex(s => !stars[s.id]); return i < 0 ? STAGES.length - 1 : i }
/** One star for winning, one for never being knocked out, one for beating the clock. */
export const starsFor = (stage, { falls, time }) => 1 + (falls === 0 ? 1 : 0) + (time <= stage.par ? 1 : 0)
