// The story of Port Verity in ten chapters. Data only; missions.js plays it.
// Speakers: K = Kite, O = Odette (dispatch), B = Brakk, M = Magpie, A = Ashe.
export const SPEAKERS = { K: 'Kite', O: 'Odette, dispatch', B: 'Foreman Brakk', M: 'Magpie', A: 'Director Ashe' }

export const CHAPTERS = [
  {
    id: 'first-run', title: 'First run', pay: 100,
    blurb: 'A rush parcel, a new pair of gauntlets, and a city that is mostly air.',
    steps: [
      { type: 'go', at: [-152, 152], label: 'Swing to the pickup', hint: 'swing', say: [['O', "Morning, sunshine. New gauntlets, same old rules: the parcel arrives, you arrive, in that order."], ['O', "Pickup's on the marked roof. Hold Swing and let go at the top of the arc."]] },
      { type: 'go', at: [-76, 76], high: true, label: 'Climb the tall roof', hint: 'wall', say: [['K', "Got it. It's ticking." ], ['O', "It's a clock. Probably. Take it up top. Run into a wall and keep running."]] },
      { type: 'rings', points: [[-38, 38, 58], [38, -38, 50], [38, -114, 44], [114, -152, 38], [152, -190, 46]], time: [95, 70, 55], label: 'Deliver it: fly the beacons', say: [['O', "Client is across town and impatient. Follow the beacons."]] },
      { type: 'fight', at: [152, -228], waves: [['thug', 'thug', 'thug']], label: 'Deal with the welcome party', hint: 'fight', say: [['K', "The client brought friends."], ['O', "Those aren't the client. Be firm, be kind, don't drop anyone."]] },
    ],
  },
  {
    id: 'short-circuit', title: 'Short circuit', pay: 160,
    blurb: 'Somebody is stripping the substations that keep the harbor lit.',
    steps: [
      { type: 'go', at: [-190, -114], street: true, label: 'Check the substation', say: [['O', "Lights are flickering all over the west side. Halcyon Grid says it's 'routine'."], ['K', "Routine doesn't wear ski masks. I can see them from here."]] },
      { type: 'fight', at: [-190, -114], street: true, waves: [['thug', 'thug', 'thug', 'thug'], ['thug', 'thug', 'shield']], label: 'Stop the cable crew', hint: 'yank', say: [['O', "The one with the shield won't feel your fists. Tether it away first."]] },
      { type: 'fight', at: [-228, -76], waves: [['gunner', 'gunner', 'thug', 'thug']], label: 'Clear the lookouts above', hint: 'dodge', say: [['O', "Sparkers on the roof. When the ring closes, dodge."]] },
    ],
  },
  {
    id: 'sky-mail', title: 'Sky mail', pay: 180,
    blurb: 'Evidence has to cross the whole city before the drones find it.',
    steps: [
      { type: 'go', at: [-228, -76], label: 'Collect the data core', say: [['O', "That crew was carrying a data core. I want it at the Harbor Gazette yesterday."]] },
      { type: 'rings', points: [[-190, -38, 52], [-114, -38, 70], [-38, -76, 92], [38, -38, 110], [76, 38, 96], [114, 114, 62], [190, 152, 46], [228, 190, 30], [266, 228, 24], [228, 266, 36]], time: [120, 90, 72], label: 'Race the courier line', say: [['O', "Stay high, stay fast. Dive for speed, swing to keep it."]] },
      { type: 'fight', at: [228, 304], waves: [['drone', 'drone', 'drone'], ['drone', 'drone', 'thug', 'thug']], label: 'Shake the Halcyon drones', hint: 'drone', say: [['K', "Halcyon drones. 'Routine', huh?"], ['O', "Yank them down. They're much less clever on the floor."]] },
    ],
  },
  {
    id: 'shakedown', title: 'Rooftop shakedown', pay: 220,
    blurb: 'The crews have a boss, and the boss has a schedule.',
    steps: [
      { type: 'fight', at: [228, 76], waves: [['thug', 'thug', 'gunner'], ['shield', 'shield', 'thug'], ['heavy', 'gunner']], label: 'Break up the handover', say: [['O', "The paper ran the story. Halcyon called it fiction and then doubled their night crews."], ['K', "Then let's go read them some fiction."]] },
      { type: 'go', at: [304, -152], street: true, label: 'Follow the truck to the yards', say: [['O', "One got away in a truck. Cargo yards, east quay. Heavy stuff down there: dodge it, don't argue with it."]] },
      { type: 'fight', at: [266, -190], street: true, waves: [['heavy', 'thug', 'thug', 'gunner']], label: 'Hold the yard gate' },
    ],
  },
  {
    id: 'foreman', title: 'The foreman', pay: 320,
    blurb: 'Brakk runs the cable crews in a loader suit he absolutely did not buy.',
    steps: [
      { type: 'go', at: [266, -266], street: true, label: 'Find Brakk in the yards', say: [['O', "The foreman's name is Brakk. Twenty years on the docks, two weeks in that suit."]] },
      { type: 'boss', boss: 'brakk', at: [266, -266], street: true, label: 'Beat Foreman Brakk', hint: 'brakk', say: [['B', "You're the delivery kid. Go on. Deliver yourself someplace else."], ['K', "Can't. Signature required."]] },
      { type: 'go', at: [266, -228], label: 'Take stock from above', say: [['B', "Ashe pays in cash, kid. Ask your bird friend who else he pays."], ['O', "Director Ashe. Of course. Get some rest."]] },
    ],
  },
  {
    id: 'thieving-wings', title: 'Thieving wings', pay: 260,
    blurb: 'A courier drone with your ledger in its claws.',
    steps: [
      { type: 'go', at: [-76, -152], label: 'Meet the informant', say: [['O', "Brakk's ledger is waiting for you with an informant. Don't be late."]] },
      { type: 'chase', path: [[-76, -152, 70], [-38, -76, 82], [-114, -38, 60], [-190, 38, 48], [-114, 114, 66], [-38, 190, 52], [76, 152, 74], [114, 38, 96], [38, -38, 112]], catches: 3, label: 'Catch the thief drone', say: [['M', "Finders keepers, courier!"], ['K', "You didn't find it, you snatched it!"], ['O', "Touch that drone three times and it's ours."]] },
      { type: 'fight', at: [76, -76], waves: [['drone', 'drone', 'shield', 'thug', 'thug'], ['gunner', 'gunner', 'heavy']], label: "Survive Magpie's ambush", say: [['M', "Fine. Keep the book. Meet my flock."]] },
    ],
  },
  {
    id: 'blackout', title: 'Blackout', pay: 320,
    blurb: 'Ashe pulls the plug on Port Verity to make the city beg for him.',
    dark: true,
    steps: [
      { type: 'fight', at: [-114, 190], street: true, waves: [['thug', 'thug', 'gunner', 'drone'], ['shield', 'heavy']], label: 'Restart substation one', power: 0.12, say: [['A', "Good evening, Port Verity. The grid has failed. Only Halcyon can restore it, at a modest new rate."], ['O', "He switched it off himself. Three substations. Go."]] },
      { type: 'fight', at: [114, 114], street: true, waves: [['shield', 'shield', 'gunner', 'gunner'], ['heavy', 'drone', 'drone']], label: 'Restart substation two', power: 0.4 },
      { type: 'fight', at: [190, -38], street: true, waves: [['thug', 'thug', 'thug', 'shield', 'gunner'], ['heavy', 'heavy', 'drone']], label: 'Restart substation three', power: 0.7, say: [['O', "One more. I can see half the windows from here."]] },
    ],
  },
  {
    id: 'magpie', title: 'Magpie', pay: 420,
    blurb: 'One flyer to another: the sky is only big enough for one of you.',
    steps: [
      { type: 'go', at: [-76, -76], high: true, label: "Go to Magpie's perch", say: [['O', "Magpie's been carrying Ashe's override key. She nests high, naturally."]] },
      { type: 'boss', boss: 'magpie', at: [-76, -76], high: true, label: 'Ground Magpie', hint: 'magpie', say: [['M', "You walk on walls and call that flying?"], ['O', "Wait for the swoop, then tether the wings."]] },
      { type: 'go', at: [-38, -76], street: true, label: 'Hear Magpie out', say: [['M', "He promised my block would stay lit. It went dark first. ... Take the key."], ['K', "Come by dispatch. Odette makes terrible coffee and good friends."]] },
    ],
  },
  {
    id: 'the-climb', title: 'The climb', pay: 360,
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
    id: 'lights-up', title: 'Lights up', pay: 1000,
    blurb: 'Director Ashe, one exosuit, and every light in the city.',
    dark: true,
    steps: [
      { type: 'boss', boss: 'ashe', at: 'spire4', label: 'Stop Director Ashe', hint: 'ashe', power: 0.35, say: [['A', "A courier. All my planning, undone by the post."], ['K', "Parcel for you. It's a consequence."], ['O', "When his suit overheats, tether it open. That's your window."]] },
      { type: 'go', at: 'spire4', label: 'Turn the city back on', power: 1, say: [['K', "Key's in. Look at that."], ['O', "Every window in Port Verity. Nice delivery, Kite. Take the evening off. There are only six parcels waiting."]] },
    ],
  },
]

export const HINTS = {
  swing: { touch: 'Drag left to steer. HOLD Swing to fire a tether, let go to fly.', keys: 'WASD to move. HOLD Shift to fire a tether, let go to fly. Mouse looks around.', pad: 'Hold RT to fire a tether, let go to fly.' },
  wall: { touch: 'Push into a wall to run up it. Tether zips you to a ledge.', keys: 'Push into a wall to run up it. E zips you to a ledge you look at.', pad: 'Push into a wall to run up it. Y zips you to a ledge.' },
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
