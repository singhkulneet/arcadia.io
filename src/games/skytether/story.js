// The story of Port Verity in ten chapters. Data only; missions.js plays it.
// Speakers: K = Kite, O = Odette (dispatch), B = Brakk, M = Magpie, A = Ashe.
export const SPEAKERS = { K: 'Kite', O: 'Odette, dispatch', B: 'Foreman Brakk', M: 'Magpie', A: 'Director Ashe' }

export const CHAPTERS = [
  {
    id: 'first-run', sky: 'evening', intro: [['O', 'Port Verity. Nine hundred thousand people, four bridges, and traffic that has not moved since spring.', 'sweep'], ['O', "Which is why we don't use the streets. Gauntlets on, Kite.", 'hero'], ['K', "The left one's humming.", 'face'], ['O', 'That means it likes you.', 'hero']], title: 'First run', pay: 100,
    blurb: 'A rush parcel, a new pair of gauntlets, and a city that is mostly air.',
    steps: [
      { type: 'go', at: [-152, 152], label: 'Swing to the pickup', hint: 'swing', say: [['O', "Morning, sunshine. New gauntlets, same old rules: the parcel arrives, you arrive, in that order."], ['O', "Pickup's on the marked roof. Hold Swing and let go at the top of the arc."]] },
      { type: 'go', at: [-76, 76], high: true, label: 'Climb the tall roof', hint: 'wall', say: [['K', "Got it. It's ticking." ], ['O', "It's a clock. Probably. Take it up top. Run into a wall and keep running."]] },
      { type: 'rings', points: [[-38, 38, 58], [38, -38, 50], [38, -114, 44], [114, -152, 38], [152, -190, 46]], time: [95, 70, 55], label: 'Deliver it: fly the beacons', say: [['O', "Client is across town and impatient. Follow the beacons."]] },
      { type: 'fight', at: [152, -228], waves: [['thug', 'thug', 'thug']], label: 'Deal with the welcome party', hint: 'fight', say: [['K', "The client brought friends."], ['O', "Those aren't the client. Be firm, be kind, don't drop anyone."]] },
    ],
  },
  {
    id: 'short-circuit', sky: 'night', intro: [['O', 'Night call from the west side. Whole blocks are browning out.', 'sweep'], ['K', "Cables don't walk off by themselves.", 'face'], ['O', "Halcyon Grid says there's nothing to see. So go and see it.", 'hero']], title: 'Short circuit', pay: 160,
    blurb: 'Somebody is stripping the substations that keep the harbor lit.',
    steps: [
      { type: 'go', at: [-190, -114], street: true, label: 'Check the substation', say: [['O', "Lights are flickering all over the west side. Halcyon Grid says it's 'routine'."], ['K', "Routine doesn't wear ski masks. I can see them from here."]] },
      { type: 'fight', at: [-190, -114], street: true, waves: [['thug', 'thug', 'thug', 'thug'], ['thug', 'thug', 'shield']], label: 'Stop the cable crew', hint: 'yank', say: [['O', "The one with the shield won't feel your fists. Tether it away first."]] },
      { type: 'rescue', at: [-190, -76], label: 'Catch the lineman', hint: 'rescue', say: [['O', "They cut his safety line! He's coming off the tower. Catch him, then set him down."]] },
      { type: 'fight', at: [-228, -76], waves: [['gunner', 'gunner', 'thug', 'thug']], label: 'Clear the lookouts above', hint: 'dodge', say: [['O', "Sparkers on the roof. When the ring closes, dodge."]] },
    ],
  },
  {
    id: 'sky-mail', sky: 'evening', intro: [['O', "That core the crew was carrying has Halcyon's own seal on it.", 'hero'], ['K', 'Straight to the Gazette, then.', 'face'], ['O', 'Before somebody decides it never existed. Their drones are already up.', 'wide']], title: 'Sky mail', pay: 180,
    blurb: 'Evidence has to cross the whole city before the drones find it.',
    steps: [
      { type: 'go', at: [-228, -76], label: 'Collect the data core', say: [['O', "That crew was carrying a data core. I want it at the Harbor Gazette yesterday."]] },
      { type: 'rings', points: [[-190, -38, 52], [-114, -38, 70], [-38, -76, 92], [38, -38, 110], [76, 38, 96], [114, 114, 62], [190, 152, 46], [228, 190, 30], [266, 228, 24], [228, 266, 36]], time: [120, 90, 72], label: 'Race the courier line', say: [['O', "Stay high, stay fast. Dive for speed, swing to keep it."]] },
      { type: 'fight', at: [228, 304], waves: [['drone', 'drone', 'drone'], ['drone', 'drone', 'thug', 'thug']], label: 'Shake the Halcyon drones', hint: 'drone', say: [['K', "Halcyon drones. 'Routine', huh?"], ['O', "Yank them down. They're much less clever on the floor."]] },
    ],
  },
  {
    id: 'shakedown', sky: 'rain', intro: [['O', "It's pouring, and the crews are working anyway. Somebody's paying a night rate.", 'sweep'], ['K', 'Then somebody can buy them umbrellas.', 'face']], title: 'Rooftop shakedown', pay: 220,
    blurb: 'The crews have a boss, and the boss has a schedule.',
    steps: [
      { type: 'fight', at: [228, 76], waves: [['thug', 'thug', 'gunner'], ['shield', 'shield', 'thug'], ['heavy', 'gunner']], label: 'Break up the handover', say: [['O', "The paper ran the story. Halcyon called it fiction and then doubled their night crews."], ['K', "Then let's go read them some fiction."]] },
      { type: 'van', at: [190, -38], label: 'Stop the getaway van', hint: 'van', say: [['O', "One's getting away with the payroll. Land on the roof and break the engine."]] },
      { type: 'fight', at: [266, -190], street: true, waves: [['heavy', 'thug', 'thug', 'gunner']], label: 'Hold the yard gate' },
    ],
  },
  {
    id: 'foreman', sky: 'rain', intro: [['O', 'Brakk. Twenty years on the docks, two weeks in a stolen loader suit.', 'sweep'], ['K', 'Is he any good with it?', 'face'], ['O', "He's good at breaking things. Don't be one of them.", 'hero']], title: 'The foreman', pay: 320,
    blurb: 'Brakk runs the cable crews in a loader suit he absolutely did not buy.',
    steps: [
      { type: 'go', at: [266, -266], street: true, label: 'Find Brakk in the yards', say: [['O', "The foreman's name is Brakk. Twenty years on the docks, two weeks in that suit."]] },
      { type: 'boss', boss: 'brakk', at: [266, -266], street: true, label: 'Beat Foreman Brakk', hint: 'brakk', scene: [['B', "You're the delivery kid. Deliver yourself someplace else.", 'other'], ['K', "Can't. Signature required.", 'pair'], ['B', "Twenty years I lifted this city's freight. Ashe is the first who lifted me.", 'other'], ['B', "Get out of my yard!", 'other']] },
      { type: 'go', at: [266, -228], label: 'Take stock from above', say: [['B', "Ashe pays in cash, kid. Ask your bird friend who else he pays."], ['O', "Director Ashe. Of course. Get some rest."]] },
    ],
  },
  {
    id: 'thieving-wings', sky: 'evening', intro: [['O', "Brakk's ledger is with an informant. Meet, collect, leave.", 'hero'], ['M', "Is that the plan? It's sweet.", 'wide'], ['K', "Who's on my channel?", 'face'], ['M', 'Somebody with quicker hands than you.', 'sweep']], title: 'Thieving wings', pay: 260,
    blurb: 'A courier drone with your ledger in its claws.',
    steps: [
      { type: 'go', at: [-76, -152], label: 'Meet the informant', say: [['O', "Brakk's ledger is waiting for you with an informant. Don't be late."]] },
      { type: 'chase', path: [[-76, -152, 70], [-38, -76, 82], [-114, -38, 60], [-190, 38, 48], [-114, 114, 66], [-38, 190, 52], [76, 152, 74], [114, 38, 96], [38, -38, 112]], catches: 3, label: 'Catch the thief drone', say: [['M', "Finders keepers, courier!"], ['K', "You didn't find it, you snatched it!"], ['O', "Touch that drone three times and it's ours."]] },
      { type: 'fight', at: [76, -76], waves: [['drone', 'drone', 'shield', 'thug', 'thug'], ['gunner', 'gunner', 'heavy']], label: "Survive Magpie's ambush", say: [['M', "Fine. Keep the book. Meet my flock."]] },
    ],
  },
  {
    id: 'blackout', sky: 'night', intro: [['A', 'Good evening, Port Verity. The grid has failed.', 'sweep'], ['A', 'Only Halcyon can restore it, at a modest new rate.', 'wide'], ['O', 'He switched it off himself. Three substations, Kite.', 'hero'], ['K', 'On my way.', 'face']], title: 'Blackout', pay: 320,
    blurb: 'Ashe pulls the plug on Port Verity to make the city beg for him.',
    dark: true,
    steps: [
      { type: 'fight', at: [-114, 190], street: true, waves: [['thug', 'thug', 'gunner', 'drone'], ['shield', 'heavy']], label: 'Restart substation one', power: 0.12 },
      { type: 'fight', at: [114, 114], street: true, waves: [['shield', 'shield', 'gunner', 'gunner'], ['heavy', 'drone', 'drone']], label: 'Restart substation two', power: 0.4 },
      { type: 'fight', at: [190, -38], street: true, waves: [['thug', 'thug', 'thug', 'shield', 'gunner'], ['heavy', 'heavy', 'drone']], label: 'Restart substation three', power: 0.7, say: [['O', "One more. I can see half the windows from here."]] },
    ],
  },
  {
    id: 'magpie', sky: 'night', intro: [['O', "Magpie has been carrying Ashe's override key. She nests high.", 'sweep'], ['K', 'Naturally.', 'face']], title: 'Magpie', pay: 420,
    blurb: 'One flyer to another: the sky is only big enough for one of you.',
    steps: [
      { type: 'go', at: [-76, -76], high: true, label: "Go to Magpie's perch", say: [['O', "Magpie's been carrying Ashe's override key. She nests high, naturally."]] },
      { type: 'boss', boss: 'magpie', at: [-76, -76], high: true, label: 'Ground Magpie', hint: 'magpie', say: [['O', "Wait for the swoop, then tether the wings."]], scene: [['M', "You walk on walls and call that flying?", 'other'], ['K', "Come down and grade it.", 'pair'], ['M', "He keeps my block's lights in his pocket. You don't get the key.", 'other']] },
      { type: 'go', at: [-38, -76], street: true, label: 'Hear Magpie out', say: [['M', "He promised my block would stay lit. It went dark first. ... Take the key."], ['K', "Come by dispatch. Odette makes terrible coffee and good friends."]] },
    ],
  },
  {
    id: 'the-climb', sky: 'rain', intro: [['O', "The override goes in at the very top of the Spire. I'm sorry and also not.", 'sweep'], ['K', "It's very tall.", 'face'], ['O', 'You noticed. Good. Start climbing.', 'wide']], title: 'The climb', pay: 360,
    blurb: 'The Spire is two hundred metres of glass with a man at the top of it.',
    steps: [
      { type: 'go', at: [38, 38], street: true, label: 'Get to the foot of the Spire', say: [['O', "The override has to go in at the top of the Spire. Yes, the very top. I'm sorry and also not."]] },
      { type: 'go', at: 'spire1', label: 'Run up the first setback', hint: 'wall' },
      { type: 'fight', at: 'spire1', waves: [['drone', 'drone', 'gunner'], ['shield', 'thug', 'thug', 'drone']], label: 'Clear the terrace' },
      { type: 'go', at: 'spire3', label: 'Keep climbing', say: [['A', "You're trespassing on forty floors of my property."], ['K', "Forty-one. I counted."]] },
      { type: 'fight', at: 'spire3', waves: [['heavy', 'drone', 'drone'], ['shield', 'gunner', 'gunner', 'drone']], label: 'Break the last guard' },
    ],
  },
  {
    id: 'lights-up', sky: 'rain', intro: [['O', "He's up there with the whole suit running. If you want to walk away, say so.", 'wide'], ['K', 'Parcel for Director Ashe. Signature required.', 'face']], title: 'Lights up', pay: 1000,
    blurb: 'Director Ashe, one exosuit, and every light in the city.',
    dark: true,
    steps: [
      { type: 'boss', boss: 'ashe', at: 'spire4', label: 'Stop Director Ashe', hint: 'ashe', power: 0.35, say: [['O', "When his suit overheats, tether it open. That's your window."]], scene: [['A', "A courier. All my planning, undone by the post.", 'other'], ['K', "Parcel for you. It's a consequence.", 'pair'], ['A', "I lit this city for thirty years. It can learn what it owes me.", 'other'], ['K', "It paid. Every month. You kept the receipts.", 'face']] },
      { type: 'go', at: 'spire4', label: 'Turn the city back on', power: 1, say: [['K', "Key's in. Look at that."], ['O', "Every window in Port Verity. Nice delivery, Kite. Take the evening off. There are only six parcels waiting."]] },
    ],
  },
]

export const EPILOGUE = [
  ['O', "Every window in Port Verity. That's a good delivery, Kite.", 'sweep'],
  ['M', "Not bad, for somebody who can't fly.", 'other'],
  ['K', "Dispatch has a spare pair of gauntlets. The coffee is terrible.", 'pair'],
  ['M', "...How terrible?", 'other'],
  ['O', "Six parcels waiting. You can both start tonight.", 'wide'],
]

export const COATS = [
  { id: 'teal', name: 'Courier teal', need: d => true, how: 'Yours from the start', coat: [0.05, 0.45, 0.47], dark: [0.03, 0.24, 0.3], visor: [1, 0.68, 0.16], scarf: [1, 0.42, 0.12] },
  { id: 'night', name: 'Night shift', need: d => d.completed.length >= 2, how: 'Finish 2 chapters', coat: [0.14, 0.12, 0.24], dark: [0.08, 0.06, 0.14], visor: [0.35, 0.95, 1], scarf: [0.62, 0.35, 1] },
  { id: 'signal', name: 'Signal red', need: d => d.completed.length >= 5, how: 'Finish 5 chapters', coat: [0.72, 0.12, 0.16], dark: [0.4, 0.05, 0.1], visor: [1, 0.95, 0.75], scarf: [0.97, 0.9, 0.75] },
  { id: 'gale', name: 'Gale white', need: d => d.sparks.length >= 15, how: 'Find 15 sparks', coat: [0.86, 0.88, 0.92], dark: [0.5, 0.56, 0.68], visor: [1, 0.3, 0.45], scarf: [0.2, 0.8, 0.9] },
  { id: 'gold', name: 'Dawn gold', need: d => !!d.finished, how: 'Finish the story', coat: [0.95, 0.68, 0.14], dark: [0.55, 0.33, 0.05], visor: [0.3, 1, 0.9], scarf: [0.16, 0.14, 0.26] },
]

export const HINTS = {
  rescue: { touch: 'Swing under them and touch them in mid-air, then land.', keys: 'Swing under them and touch them in mid-air, then land.', pad: 'Swing under them and touch them in mid-air, then land.' },
  van: { touch: 'Drop onto the van roof, then tap Strike.', keys: 'Drop onto the van roof, then press J or click.', pad: 'Drop onto the van roof, then press X.' },
  slam: { touch: 'High above an enemy, Strike slams down.', keys: 'High above an enemy, strike to slam down.', pad: 'High above an enemy, press X to slam down.' },
  barrel: { touch: 'Tether a glowing canister to hurl it.', keys: 'E on a glowing canister hurls it.', pad: 'Y on a glowing canister hurls it.' },
  trick: { touch: 'Tap Dodge in open air for a trick.', keys: 'Press K in open air for a trick.', pad: 'Press B in open air for a trick.' },
  swing: { touch: 'Drag left to steer. HOLD Swing to fire a tether, let go to fly.', keys: 'WASD to move. HOLD Shift to fire a tether, let go to fly. Mouse looks around.', pad: 'Hold RT to fire a tether, let go to fly.' },
  wall: { touch: 'Push into a wall to run up it. Brush one at speed to run along it. Tether zips to a ledge.', keys: 'Push into a wall to run up it. Brush one at speed to run along it. E zips to a ledge you look at.', pad: 'Push into a wall to run up it. Brush one at speed to run along it. Y zips to a ledge.' },
  fight: { touch: 'Tap Strike to lunge and hit. Tap Dodge when a ring closes.', keys: 'J or click to strike. K to dodge when a ring closes.', pad: 'X to strike. B to dodge when a ring closes.' },
  yank: { touch: 'Tether yanks an enemy. Tether a dazed one to tie it up.', keys: 'E yanks an enemy. E on a dazed one ties it up.', pad: 'Y yanks an enemy. Y on a dazed one ties it up.' },
  dodge: { touch: 'Dodge at the last moment to slow time.', keys: 'Dodge (K) at the last moment to slow time.', pad: 'Dodge (B) at the last moment to slow time.' },
  drone: { touch: 'Tether pulls drones out of the air.', keys: 'E pulls drones out of the air.', pad: 'Y pulls drones out of the air.' },
  brakk: { touch: 'Jump the shockwave. Dodge the charge so he hits a wall.', keys: 'Jump the shockwave. Dodge the charge so he hits a wall.', pad: 'Jump the shockwave. Dodge the charge so he hits a wall.' },
  magpie: { touch: 'When she swoops, tap Tether to clip her wings.', keys: 'When she swoops, press E to clip her wings.', pad: 'When she swoops, press Y to clip her wings.' },
  ashe: { touch: 'After the big pulse he stalls. Tether, then hit hard.', keys: 'After the big pulse he stalls. Press E, then hit hard.', pad: 'After the big pulse he stalls. Press Y, then hit hard.' },
  sling: { touch: 'Hold Jump on the ground to wind up a slingshot leap.', keys: 'Hold Space on the ground to wind up a slingshot leap.', pad: 'Hold A on the ground to wind up a slingshot leap.' },
}

// Free roam courier trials: rings as [x, z, height].
export const TRIALS = [
  { id: 'harbor', name: 'Harbor loop', start: [190, 190], points: [[228, 152, 34], [266, 76, 40], [266, -38, 36], [228, -114, 30], [190, -190, 34], [114, -190, 44]], time: [48, 36, 29] },
  { id: 'spiral', name: 'Spire spiral', start: [-38, -38], points: [[38, -38, 45], [38, 38, 70], [-38, 38, 95], [-38, -38, 120], [38, -38, 145], [38, 38, 165]], time: [65, 50, 40] },
  { id: 'west', name: 'West side rush', start: [-228, 190], points: [[-266, 114, 30], [-266, 0, 34], [-228, -114, 28], [-152, -190, 40], [-76, -190, 52], [38, -190, 40], [114, -114, 56]], time: [60, 46, 37] },
  { id: 'canyon', name: 'Glass canyon', start: [-114, -114], points: [[-38, -76, 30], [-38, 0, 26], [-38, 76, 34], [38, 114, 30], [114, 76, 36], [114, 0, 28], [114, -76, 40], [38, -114, 32]], time: [56, 43, 34] },
]

export const UPGRADES = [
  { id: 'power', name: 'Knuckle cells', text: 'Strikes hit harder.', costs: [150, 350, 700] },
  { id: 'armor', name: 'Lined coat', text: 'Take less damage.', costs: [150, 320, 650] },
  { id: 'speed', name: 'Tuned emitters', text: 'Faster swinging, running and climbing.', costs: [220, 500] },
  { id: 'gust', name: 'Gust', text: 'Press Jump in mid-air for a burst of lift.', costs: [120, 450] },
  { id: 'flow', name: 'Capacitor', text: 'Flow charges faster for the Pulse.', costs: [200, 450] },
  { id: 'twin', name: 'Twin yank', text: 'A yank catches a second enemy nearby.', costs: [500] },
]
