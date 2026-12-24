// The Long Night: twelve trials for one archer, three in each arena. Pure data and scoring, so node can read it.
export const CHAPTERS = ['The Belfry', 'The Old Kiln', 'Frost Orchard', 'Sunken Cistern']

// type: 'targets' (burst every paper moon), 'duel', 'waves' (hold out for a number of waves), 'boss'.
export const STAGES = [
  { id: 'first-light', arena: 'belfry', type: 'targets', count: 6, drift: 26, par: 40, name: 'First Light', text: 'Burst the six paper moons. Hold shoot to draw, aim, and let go. Walk over a fallen arrow to take it back.' },
  { id: 'a-rival', arena: 'belfry', type: 'duel', rivals: 1, goal: 2, par: 40, name: 'A Rival', text: 'Brine wants the clock tower. Take two rounds. Dash into an arrow to catch it.' },
  { id: 'moth-night', arena: 'belfry', type: 'waves', waves: 3, par: 75, name: 'Moth Night', text: 'Three waves of lamp moths. Shoot them or drop on their heads.' },
  { id: 'two-flames', arena: 'kiln', type: 'duel', rivals: 2, goal: 2, par: 60, name: 'Two Against One', text: 'Two rivals in the kiln. Let them quarrel, then take your shot.' },
  { id: 'sparks', arena: 'kiln', type: 'targets', count: 9, drift: 70, par: 50, name: 'Loose Sparks', text: 'Nine quicker moons. Arrows wrap from one edge of the arena to the other.' },
  { id: 'cinder-toad', arena: 'kiln', type: 'boss', boss: 'toad', par: 80, name: 'The Cinder Toad', text: 'It leaps and shakes the floor. Be in the air when it lands.' },
  { id: 'old-friends', arena: 'orchard', type: 'duel', rivals: 2, ally: true, goal: 3, par: 80, name: 'A Friend in the Snow', text: 'You and Brine against two. Your arrows pass your partner by.' },
  { id: 'long-frost', arena: 'orchard', type: 'waves', waves: 5, par: 150, name: 'The Long Frost', text: 'Five waves. The fifth brings something heavy.' },
  { id: 'all-comers', arena: 'orchard', type: 'duel', rivals: 3, goal: 3, par: 100, name: 'All Comers', text: 'Three rivals, one orchard. First to three rounds.' },
  { id: 'echoes', arena: 'cistern', type: 'targets', count: 10, drift: 55, arrows: 'skip', par: 60, name: 'Echo Hall', text: 'Your first arrows skip off stone. Bank them round the corners.' },
  { id: 'deep-watch', arena: 'cistern', type: 'waves', waves: 5, par: 160, name: 'Deep Watch', text: 'Five waves in the dark halls.' },
  { id: 'queen', arena: 'cistern', type: 'boss', boss: 'queen', par: 110, name: 'The Snuffer Queen', text: 'She puts out every light she finds. When she glows red, get out of her way.' },
]

export const unlocked = (stars, i) => i === 0 || !!stars[STAGES[i - 1].id]
export const nextStage = stars => { const i = STAGES.findIndex(s => !stars[s.id]); return i < 0 ? STAGES.length - 1 : i }
/** One star for winning, one for never being knocked out, one for beating the clock. */
export const starsFor = (stage, { falls, time }) => 1 + (falls === 0 ? 1 : 0) + (time <= stage.par ? 1 : 0)
