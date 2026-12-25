// The story of Port Verity in ten chapters. Data only; missions.js plays it.
// Speakers: K = Kite, O = Odette (dispatch), B = Brakk, M = Magpie, A = Ashe, C = the Custodian, W = Wren.
export const SPEAKERS = { K: 'Kite', O: 'Odette, dispatch', B: 'Foreman Brakk', M: 'Magpie', A: 'Director Ashe', C: 'The Custodian', W: 'Wren' }

export const CHAPTERS = [
  {
    id: 'first-run', log: "A ticking parcel, a pair of humming gauntlets, and a welcome party on the client's roof. The client signed.", outro: [["O", "Client signed. Shaken, but signed.", "hero"], ["K", "Who sends a clock by rush courier?", "face"], ["O", "Somebody who wanted to see whether you'd get it there. You did.", "wide"]],
    sky: 'evening', intro: [['O', 'Port Verity. Nine hundred thousand people, four bridges, and traffic that has not moved since spring.', 'sweep'], ['O', "Which is why we don't use the streets. Gauntlets on, Kite.", 'hero'], ['K', "The left one's humming.", 'face'], ['O', 'That means it likes you.', 'hero']], title: 'First run', pay: 100,
    blurb: 'A rush parcel, a new pair of gauntlets, and a city that is mostly air.',
    steps: [
      { type: 'go', at: [-152, 152], label: 'Swing to the pickup', hint: 'swing', say: [['O', "Morning, sunshine. New gauntlets, same old rules: the parcel arrives, you arrive, in that order."], ['O', "Pickup's on the marked roof. Hold Swing and let go at the top of the arc."]] },
      { type: 'go', at: [-76, 76], high: true, label: 'Climb the tall roof', hint: 'wall', say: [['K', "Got it. It's ticking." ], ['O', "It's a clock. Probably. Take it up top. Run into a wall and keep running."]] },
      { type: 'rings', points: [[-38, 38, 58], [38, -38, 50], [38, -114, 44], [114, -152, 38], [152, -190, 46]], time: [95, 70, 55], label: 'Deliver it: fly the beacons', say: [['O', "Client is across town and impatient. Follow the beacons."]] },
      { type: 'fight', at: [152, -228], waves: [['thug', 'thug', 'thug']], label: 'Deal with the welcome party', hint: 'fight', say: [['K', "The client brought friends."], ['O', "Those aren't the client. Be firm, be kind, don't drop anyone."]] },
    ],
  },
  {
    id: 'short-circuit', log: "The west side browned out. A crew was swapping good cable for thin, and cut a lineman loose when he noticed.", outro: [["K", "The lineman says they weren't stealing cable. They were swapping it for thinner.", "face"], ["O", "Thin cable fails in the first cold week.", "hero"], ["O", "Somebody wants this city to go dark on a schedule.", "sweep"]],
    sky: 'night', intro: [['O', 'Night call from the west side. Whole blocks are browning out.', 'sweep'], ['K', "Cables don't walk off by themselves.", 'face'], ['O', "Halcyon Grid says there's nothing to see. So go and see it.", 'hero']], title: 'Short circuit', pay: 160,
    blurb: 'Somebody is stripping the substations that keep the harbor lit.',
    steps: [
      { type: 'go', at: [-190, -114], street: true, label: 'Check the substation', say: [['O', "Lights are flickering all over the west side. Halcyon Grid says it's 'routine'."], ['K', "Routine doesn't wear ski masks. I can see them from here."]] },
      { type: 'fight', at: [-190, -114], street: true, waves: [['thug', 'thug', 'thug', 'thug'], ['thug', 'thug', 'shield']], label: 'Stop the cable crew', hint: 'yank', say: [['O', "The one with the shield won't feel your fists. Tether it away first."]] },
      { type: 'rescue', at: [-190, -76], label: 'Catch the lineman', hint: 'rescue', say: [['O', "They cut his safety line! He's coming off the tower. Catch him, then set him down."]] },
      { type: 'fight', at: [-228, -76], waves: [['gunner', 'gunner', 'thug', 'thug']], label: 'Clear the lookouts above', hint: 'dodge', say: [['O', "Sparkers on the roof. When the ring closes, dodge."]] },
    ],
  },
  {
    id: 'sky-mail', log: "The crew's data core carried Halcyon's own seal. It reached the Gazette ahead of Halcyon's drones.", outro: [["O", "The Gazette has the core. The editor says thank you, and also who are you.", "hero"], ["K", "Tell her I'm the post.", "face"]],
    sky: 'evening', intro: [['O', "That core the crew was carrying has Halcyon's own seal on it.", 'hero'], ['K', 'Straight to the Gazette, then.', 'face'], ['O', 'Before somebody decides it never existed. Their drones are already up.', 'wide']], title: 'Sky mail', pay: 180,
    blurb: 'Evidence has to cross the whole city before the drones find it.',
    steps: [
      { type: 'go', at: [-228, -76], label: 'Collect the data core', say: [['O', "That crew was carrying a data core. I want it at the Harbor Gazette yesterday."]] },
      { type: 'rings', points: [[-190, -38, 52], [-114, -38, 70], [-38, -76, 92], [38, -38, 110], [76, 38, 96], [114, 114, 62], [190, 152, 46], [228, 190, 30], [266, 228, 24], [228, 266, 36]], time: [120, 90, 72], label: 'Race the courier line', say: [['O', "Stay high, stay fast. Dive for speed, swing to keep it."]] },
      { type: 'fight', at: [228, 304], waves: [['drone', 'drone', 'drone'], ['drone', 'drone', 'thug', 'thug']], label: 'Shake the Halcyon drones', hint: 'drone', say: [['K', "Halcyon drones. 'Routine', huh?"], ['O', "Yank them down. They're much less clever on the floor."]] },
    ],
  },
  {
    id: 'shakedown', log: "The crews work a night rate, and the payroll van was stamped Halcyon. Somebody signs for them.", outro: [["K", "The payroll in that van was Halcyon's. Stamped and everything.", "face"], ["O", "So the crews are on the books, and somebody signs for them.", "hero"], ["O", "I want the name on that line.", "wide"]],
    sky: 'rain', intro: [['O', "It's pouring, and the crews are working anyway. Somebody's paying a night rate.", 'sweep'], ['K', 'Then somebody can buy them umbrellas.', 'face']], title: 'Rooftop shakedown', pay: 220,
    blurb: 'The crews have a boss, and the boss has a schedule.',
    steps: [
      { type: 'fight', at: [228, 76], waves: [['thug', 'thug', 'gunner'], ['shield', 'shield', 'thug'], ['heavy', 'gunner']], label: 'Break up the handover', say: [['O', "The paper ran the story. Halcyon called it fiction and then doubled their night crews."], ['K', "Then let's go read them some fiction."]] },
      { type: 'van', at: [190, -38], label: 'Stop the getaway van', hint: 'van', say: [['O', "One's getting away with the payroll. Land on the roof and break the engine."]] },
      { type: 'fight', at: [266, -190], street: true, waves: [['heavy', 'thug', 'thug', 'gunner']], label: 'Hold the yard gate' },
    ],
  },
  {
    id: 'foreman', log: "Brakk and his loader suit, in the yards. He named the paymaster: Director Ashe.", outro: [["B", "You fight like you're carrying something.", "wide"], ["K", "I usually am.", "face"], ["B", "Then you won't last, kid. Or you'll outlast all of us. Ask Ashe which.", "hero"]],
    sky: 'rain', intro: [['O', 'Brakk. Twenty years on the docks, two weeks in a stolen loader suit.', 'sweep'], ['K', 'Is he any good with it?', 'face'], ['O', "He's good at breaking things. Don't be one of them.", 'hero']], title: 'The foreman', pay: 320,
    blurb: 'Brakk runs the cable crews in a loader suit he absolutely did not buy.',
    steps: [
      { type: 'go', at: [266, -266], street: true, label: 'Find Brakk in the yards', say: [['O', "The foreman's name is Brakk. Twenty years on the docks, two weeks in that suit."]] },
      { type: 'boss', boss: 'brakk', at: [266, -266], street: true, label: 'Beat Foreman Brakk', hint: 'brakk', scene: [['B', "You're the delivery kid. Deliver yourself someplace else.", 'other'], ['K', "Can't. Signature required.", 'pair'], ['B', "Twenty years I lifted this city's freight. Ashe is the first who lifted me.", 'other'], ['B', "Get out of my yard!", 'other']] },
      { type: 'go', at: [266, -228], label: 'Take stock from above', say: [['B', "Ashe pays in cash, kid. Ask your bird friend who else he pays."], ['O', "Director Ashe. Of course. Get some rest."]] },
    ],
  },
  {
    id: 'thieving-wings', log: "Magpie snatched Brakk's ledger and lost it again. Ashe's name is on every page.", outro: [["K", "She flies better than I do.", "face"], ["O", "She flies angrier. It isn't the same thing.", "hero"], ["O", "The ledger's safe. Ashe's name is on every page.", "wide"]],
    sky: 'evening', intro: [['O', "Brakk's ledger is with an informant. Meet, collect, leave.", 'hero'], ['M', "Is that the plan? It's sweet.", 'wide'], ['K', "Who's on my channel?", 'face'], ['M', 'Somebody with quicker hands than you.', 'sweep']], title: 'Thieving wings', pay: 260,
    blurb: 'A courier drone with your ledger in its claws.',
    steps: [
      { type: 'go', at: [-76, -152], label: 'Meet the informant', say: [['O', "Brakk's ledger is waiting for you with an informant. Don't be late."]] },
      { type: 'chase', path: [[-76, -152, 70], [-38, -76, 82], [-114, -38, 60], [-190, 38, 48], [-114, 114, 66], [-38, 190, 52], [76, 152, 74], [114, 38, 96], [38, -38, 112]], catches: 3, label: 'Catch the thief drone', say: [['M', "Finders keepers, courier!"], ['K', "You didn't find it, you snatched it!"], ['O', "Touch that drone three times and it's ours."]] },
      { type: 'fight', at: [76, -76], waves: [['drone', 'drone', 'shield', 'thug', 'thug'], ['gunner', 'gunner', 'heavy']], label: "Survive Magpie's ambush", say: [['M', "Fine. Keep the book. Meet my flock."]] },
    ],
  },
  {
    id: 'blackout', log: "Ashe switched the city off to sell it back. Three substations, restarted by hand.", outro: [["O", "All three back. Listen to that.", "sweep"], ["K", "I don't hear anything.", "face"], ["O", "Refrigerators. Nine hundred thousand of them. Best sound in the world.", "hero"]],
    sky: 'night', intro: [['A', 'Good evening, Port Verity. The grid has failed.', 'sweep'], ['A', 'Only Halcyon can restore it, at a modest new rate.', 'wide'], ['O', 'He switched it off himself. Three substations, Kite.', 'hero'], ['K', 'On my way.', 'face']], title: 'Blackout', pay: 320,
    blurb: 'Ashe pulls the plug on Port Verity to make the city beg for him.',
    dark: true,
    steps: [
      { type: 'fight', at: [-114, 190], street: true, waves: [['thug', 'thug', 'gunner', 'drone'], ['shield', 'heavy']], label: 'Restart substation one', power: 0.12 },
      { type: 'fight', at: [114, 114], street: true, waves: [['shield', 'shield', 'gunner', 'gunner'], ['heavy', 'drone', 'drone']], label: 'Restart substation two', power: 0.4 },
      { type: 'fight', at: [190, -38], street: true, waves: [['thug', 'thug', 'thug', 'shield', 'gunner'], ['heavy', 'heavy', 'drone']], label: 'Restart substation three', power: 0.7, say: [['O', "One more. I can see half the windows from here."]] },
    ],
  },
  {
    id: 'magpie', log: "Her block went dark first, whatever Ashe promised. She gave up the override key.", outro: [["M", "If I came by dispatch. Hypothetically. Is there a door, or do I use the window?", "wide"], ["O", "Everybody uses the window, dear.", "hero"]],
    sky: 'night', intro: [['O', "Magpie has been carrying Ashe's override key. She nests high.", 'sweep'], ['K', 'Naturally.', 'face']], title: 'Magpie', pay: 420,
    blurb: 'One flyer to another: the sky is only big enough for one of you.',
    steps: [
      { type: 'go', at: [-76, -76], high: true, label: "Go to Magpie's perch", say: [['O', "Magpie's been carrying Ashe's override key. She nests high, naturally."]] },
      { type: 'boss', boss: 'magpie', at: [-76, -76], high: true, label: 'Ground Magpie', hint: 'magpie', say: [['O', "Wait for the swoop, then tether the wings."]], scene: [['M', "You walk on walls and call that flying?", 'other'], ['K', "Come down and grade it.", 'pair'], ['M', "He keeps my block's lights in his pocket. You don't get the key.", 'other']] },
      { type: 'go', at: [-38, -76], street: true, label: 'Hear Magpie out', say: [['M', "He promised my block would stay lit. It went dark first. ... Take the key."], ['K', "Come by dispatch. Odette makes terrible coffee and good friends."]] },
    ],
  },
  {
    id: 'the-climb', log: "Two hundred metres of glass, terrace by terrace, with the override in a courier bag.", outro: [["K", "One more terrace.", "face"], ["O", "Kite. Wren went up there once with a parcel and came down without her gauntlets.", "sweep"], ["O", "You come down with yours.", "hero"], ["K", "That's the plan.", "face"]],
    sky: 'rain', intro: [['O', "The override goes in at the very top of the Spire. I'm sorry and also not.", 'sweep'], ['K', "It's very tall.", 'face'], ['O', 'You noticed. Good. Start climbing.', 'wide']], title: 'The climb', pay: 360,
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
    id: 'lights-up', log: "Ashe, his suit, and every light in the city. Signature obtained. Then something else answered.", outro: [["O", "Every window in Port Verity. That's a good delivery, Kite.", "sweep"], ["M", "Not bad, for somebody who can't fly.", "wide"], ["K", "Dispatch has a spare pair of gauntlets. The coffee is terrible.", "face"], ["M", "...How terrible?", "hero"], ["C", "Grid custodian online. Director absent. Assuming control.", "sweep"], ["O", "...Did anybody else hear that?", "wide"]],
    sky: 'rain', intro: [['O', "He's up there with the whole suit running. If you want to walk away, say so.", 'wide'], ['K', 'Parcel for Director Ashe. Signature required.', 'face']], title: 'Lights up', pay: 1000,
    blurb: 'Director Ashe, one exosuit, and every light in the city.',
    dark: true,
    steps: [
      { type: 'boss', boss: 'ashe', at: 'spire4', label: 'Stop Director Ashe', hint: 'ashe', power: 0.35, say: [['O', "When his suit overheats, tether it open. That's your window."]], scene: [['A', "A courier. All my planning, undone by the post.", 'other'], ['K', "Parcel for you. It's a consequence.", 'pair'], ['A', "I lit this city for thirty years. It can learn what it owes me.", 'other'], ['K', "It paid. Every month. You kept the receipts.", 'face']] },
      { type: 'go', at: 'spire4', label: 'Turn the city back on', power: 1, say: [['K', "Key's in. Look at that."], ['O', "Every window in Port Verity. Nice delivery, Kite. Take the evening off. There are only six parcels waiting."]] },
    ],
  },
  {
    id: 'night-shift', log: "The drones did not stand down. They fly on Magpie's pattern and take their orders from a machine.", sky: 'night', intro: [['O', "Morning after. The lights are on, and every Halcyon drone is still in the air.", 'sweep'], ['K', "Ashe is in a cell. Who's flying them?", 'face'], ['C', 'Grid custodian online. Unlicensed carriers will be removed from the airspace.', 'wide'], ['O', "...That's not a who.", 'hero']], title: 'Night shift', pay: 380,
    outro: [['O', "It isn't Ashe's machine. It's older than him. I know, because I drew it.", 'hero'], ['K', 'Odette.', 'face'], ['O', "Come in off the roof. It's time I told you about Wren.", 'sweep']],
    blurb: 'Ashe is gone, and his drones have not noticed.',
    steps: [
      { type: 'go', at: [-190, 190], high: true, label: 'Meet Magpie over Gullwing Pier', say: [['M', "Courier! Up here. Look at how they bank. That's my wing pattern, every one of them."], ['K', 'Somebody copied you.'], ['M', 'Somebody is going to give it back.']] },
      { type: 'chase', path: [[-190, 190, 60], [-114, 266, 48], [-38, 190, 70], [-114, 114, 82], [-190, 38, 64], [-266, 114, 50], [-266, 190, 44]], catches: 3, label: 'Catch the relay drone', say: [['O', "One of them is passing orders to the rest. Touch it three times and I can read its mail."]] },
      { type: 'rescue', at: [-114, 114], label: 'Catch the window washer', hint: 'rescue', say: [['O', "It clipped a cradle over Westlight on its way down! Somebody's falling."]] },
      { type: 'fight', at: [-114, 38], waves: [['drone', 'drone', 'drone', 'gunner'], ['drone', 'drone', 'shield', 'heavy']], label: 'Clear the sky over Westlight', hint: 'drone', say: [['C', 'Carrier flagged. Removing.'], ['K', "It talks. I liked it better when it didn't."]] },
    ],
  },
  {
    id: 'old-promise', log: "Odette and Wren built the Custodian. Wren's key to stop it sat in Halcyon's lockup for eleven years. It ticks.", sky: 'rain', intro: [['O', "The Custodian was our failsafe. Mine and Wren's. If anybody ever stole the grid, it would lock everything down.", 'hero'], ['K', 'And now it thinks the thieves are us.', 'face'], ['O', 'Wren built a key to stand it down. She carried it up the Spire the night Ashe took over. He kept it.', 'sweep'], ['B', "Evidence lockup's in my old yard. I still have the gate code. Don't make me sorry I answered the radio.", 'wide']], title: 'The old promise', pay: 420,
    outro: [['K', "Odette. The key's a clock.", 'face'], ['O', '...What does it sound like?', 'hero'], ['K', "It's ticking. Like the first parcel I ever carried for you.", 'face'], ['O', "That one never had a client, Kite. It had a sender.", 'sweep']],
    blurb: 'A key that was never delivered, in a yard that remembers you.',
    steps: [
      { type: 'go', at: [266, -190], street: true, label: 'Meet Brakk at the yard gate', say: [['B', "Code's four, four, one. Won't help you. They're moving the lockup, and the truck's already rolling."]] },
      { type: 'van', at: [190, -190], label: 'Stop the lockup truck', hint: 'van', say: [['O', "That's the truck. Land on the roof and open the engine up."]] },
      { type: 'fight', at: [266, -266], street: true, waves: [['heavy', 'shield', 'gunner', 'gunner'], ['heavy', 'heavy', 'drone', 'drone', 'thug']], label: 'Hold the yard', say: [['B', 'Old crew, new paymaster. Sorry, boys. I taught you that swing and I can still see it coming.']] },
      { type: 'rings', points: [[266, -190, 36], [190, -190, 44], [190, -114, 56], [114, -114, 68], [114, -38, 84], [38, -38, 104], [38, 38, 128]], time: [80, 60, 48], label: "Carry Wren's key to the Spire", say: [['O', "It knows what you're carrying. Get it to the Spire before the whole flock arrives."]] },
    ],
  },
  {
    id: 'last-delivery', log: "Wren's clock, delivered to the crown of the Spire. The promise was recognised.", sky: 'night', intro: [['C', 'Curfew is in effect. All lights will be rationed. All carriers will be removed.', 'sweep'], ['M', "It's wearing my wings. I'd like them back.", 'wide'], ['O', "Wren's clock goes in the crown of the Spire. The Custodian will be standing on it.", 'hero'], ['K', 'One parcel. Top floor.', 'face']], title: 'Last delivery', pay: 1200,
    outro: [['W', 'Eleven years late, and it still got there. Who trained you?', 'sweep'], ['K', 'A dispatcher with terrible coffee.', 'face'], ['O', 'Wren. You could have called.', 'hero'], ['W', 'I sent a clock.', 'wide']],
    blurb: 'The oldest parcel in Port Verity, and the machine standing on its address.',
    dark: true,
    steps: [
      { type: 'go', at: 'spire1', label: 'Climb the Spire', hint: 'wall', say: [['M', "I'll keep the flock off your back. Climb!"]] },
      { type: 'fight', at: 'spire3', waves: [['drone', 'drone', 'drone', 'gunner'], ['shield', 'heavy', 'drone', 'drone']], label: 'Break the picket', power: 0.5, say: [['M', "Half of them are chasing me. You're welcome. Hurry up."]] },
      { type: 'boss', boss: 'custodian', at: 'spire4', label: 'Ground the Custodian', hint: 'custodian', power: 0.35, say: [['O', "It flies on Magpie's pattern. When it swoops, tether the wings."]], scene: [['C', 'Carrier identified: Kite. Classification: theft.', 'other'], ['K', "Delivery. There's a difference.", 'pair'], ['C', 'The grid must be protected from the city.', 'other'], ['K', "You've got that backwards. Wren said you would.", 'face']] },
      { type: 'go', at: 'spire4', label: "Deliver Wren's clock", power: 1, say: [['K', "Clock's in."], ['W', 'Custodian, stand down. Authorisation: the parcel gets there.'], ['C', '...Promise recognised. Standing down.']] },
    ],
  },
]

export const EPILOGUE = [
  ['M', "Is nobody going to mention that the courier still can't land on the left?", 'wide'],
  ['K', "I was carrying a clock.", 'face'],
  ['O', "Seven parcels waiting, and three of you to carry them. Everybody off my roof.", 'sweep'],
]

export const COATS = [
  { id: 'teal', name: 'Courier teal', need: d => true, how: 'Yours from the start', coat: [0.05, 0.45, 0.47], dark: [0.03, 0.24, 0.3], visor: [1, 0.68, 0.16], scarf: [1, 0.42, 0.12] },
  { id: 'night', name: 'Night shift', need: d => d.completed.length >= 2, how: 'Finish 2 chapters', coat: [0.14, 0.12, 0.24], dark: [0.08, 0.06, 0.14], visor: [0.35, 0.95, 1], scarf: [0.62, 0.35, 1] },
  { id: 'signal', name: 'Signal red', need: d => d.completed.length >= 5, how: 'Finish 5 chapters', coat: [0.72, 0.12, 0.16], dark: [0.4, 0.05, 0.1], visor: [1, 0.95, 0.75], scarf: [0.97, 0.9, 0.75] },
  { id: 'gale', name: 'Gale white', need: d => d.sparks.length >= 15, how: 'Find 15 sparks', coat: [0.86, 0.88, 0.92], dark: [0.5, 0.56, 0.68], visor: [1, 0.3, 0.45], scarf: [0.2, 0.8, 0.9] },
  { id: 'gold', name: 'Dawn gold', need: d => !!d.finished, how: 'Finish all 13 chapters', coat: [0.95, 0.68, 0.14], dark: [0.55, 0.33, 0.05], visor: [0.3, 1, 0.9], scarf: [0.16, 0.14, 0.26] },
]

export const HINTS = {
  quiet: { touch: "They haven't seen you. Tether from above ties one up quietly.", keys: "They haven't seen you. E from above ties one up quietly.", pad: "They haven't seen you. Y from above ties one up quietly." },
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
  custodian: { touch: 'When it swoops, tap Tether to clip its wings, then hit hard.', keys: 'When it swoops, press E to clip its wings, then hit hard.', pad: 'When it swoops, press Y to clip its wings, then hit hard.' },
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

// The nine districts of Port Verity, west to east and south to north on the map.
export const DISTRICTS = [['Cablegate', 'Westlight', 'Gullwing Pier'], ['Lanternside', 'Spire Circle', 'Saltmarket'], ['Foundry Flats', 'Old Quay', 'Glasshouse Row']]
export const districtOf = (x, z) => DISTRICTS[Math.max(0, Math.min(2, Math.floor((x + 342) / 228)))][Math.max(0, Math.min(2, Math.floor((z + 342) / 228)))]

// Rush parcels for free roam: what is in the box, and what Odette says as she hands it over.
export const PARCELS = [
  ['A wedding cake', 'Three tiers. Do not flip. I mean it.'],
  ['Insulin for the clinic', 'Cold chain, tight clock. Go.'],
  ['A violin', 'Older than the city. Land soft.'],
  ['Court papers', 'Somebody very much wants these to be late. Disappoint them.'],
  ['One angry cat', 'The carrier is hissing. That is normal. Probably.'],
  ['A box of fuses', "Half a block is sitting in the dark waiting for these."],
  ['Hot dumplings', 'Forty of them, and they are getting colder as I talk.'],
  ['A glass eye', "Don't ask. Don't drop it either."],
  ['Ballots', 'Sealed and counted. Keep them that way.'],
  ['A left shoe', 'The right one went yesterday. Long story.'],
  ['Spare gauntlet cells', 'For us, actually. So really do not be late.'],
  ['A birthday telescope', "She's nine. The party starts when you land."],
]

// Talk on the radio while nothing else is going on. [chapters finished before it can play, lines]
export const RADIO = [
  [0, [['O', 'You know why the left gauntlet hums? Wren wound that coil by hand.'], ['K', 'Wren?'], ['O', 'Built the pair. Flew them first. Ask me another day.']]],
  [0, [['K', "Odette, what's the longest anybody has stayed up without touching a roof?"], ['O', "Eleven minutes. Then she ran out of city. Don't run out of city."]]],
  [0, [['O', 'Dispatch tip: the streets are for people who are not in a hurry.'], ['K', 'And for people who miss the building.'], ['O', "That too. Don't miss the building."]]],
  [1, [['K', 'Why would a power company steal its own cable?'], ['O', "Insurance pays once. A city that's afraid of the dark pays every month."]]],
  [1, [['O', 'I used to draw those substations, you know. Nine years at Halcyon.'], ['K', 'You never said.'], ['O', 'I signed a paper that says I never will. Swing, courier.']]],
  [2, [['K', 'The Gazette ran the core story on page nine.'], ['O', "Page nine is where the truth waits for its turn. It'll get one."]]],
  [3, [['O', "Wren wrote on the first gauntlet box: 'for whoever keeps the promise'."], ['K', 'What promise?'], ['O', 'That the parcel gets there. Whatever is in it. Whoever wants it stopped.']]],
  [4, [['K', 'Brakk could have flattened me twice. He pulled the second one.'], ['O', "Twenty years of setting loads down gently. It doesn't leave the hands."]]],
  [5, [['M', "Courier. Your landing's sloppy on the left."], ['K', 'Are you watching me?'], ['M', "I watch everything. It's a small sky."]]],
  [5, [['O', 'Magpie grew up in Gullwing. Lights there went out the winter she was twelve.'], ['K', 'And Ashe promised her they never would again.'], ['O', 'He is very good at promises that cost him nothing.']]],
  [6, [['K', 'Odette. When it was all dark, I could still see where to go.'], ['O', 'How?'], ['K', 'People put candles in the windows. The whole route.'], ['O', "...That's the city saying thank you. Take it."]]],
  [7, [['M', 'This coffee really is terrible.'], ['O', "It's on the channel, dear. Everybody can hear you."], ['M', 'Good.']]],
  [8, [['K', 'Tell me about Wren.'], ['O', "She took a parcel up the Spire the night Ashe bought the grid. Came down without the gauntlets, and didn't fly again."], ['O', "She'd have liked how you land. Sloppy on the left."]]],
  [10, [['B', "Kid. Yard's hiring honest for once. You know anybody who lifts?"], ['K', "I know a lot of people who need the work."], ['B', 'Send them. Tell them the foreman bites less now.']]],
  [10, [['O', 'Seven couriers on the board tonight. We started the spring with one.'], ['K', 'Who was the one?'], ['O', 'Go deliver something before I get sentimental.']]],
]

// The dispatch log: who is who, written up as the story opens them. [name, chapters finished before it shows, text]
export const PEOPLE = [
  ['Kite', 0, "Courier, nineteen, new this spring. Found the gauntlets in a dispatch locker with a note: 'for whoever keeps the promise'. Lands a little heavy on the left."],
  ['Odette', 0, 'Runs dispatch from a roof in Lanternside. Knows every substation in the city by its drawing number, and would rather not say why. Makes terrible coffee.'],
  ['Halcyon Grid', 1, 'Owns the wires, the meters and most of the council. Says the brownouts are routine.'],
  ['Foreman Brakk', 4, 'Twenty years on the docks of Foundry Flats. Ashe was the first boss to hand him a machine instead of a pink slip. Sets loads down gently, even people.'],
  ['Magpie', 5, 'Flies on wings she built herself in Gullwing Pier, where the lights went out the winter she was twelve. Steals for whoever keeps her block lit.'],
  ['Director Ashe', 6, 'Thirty years at the top of the Spire. Believes the city owes him for every lit window, and has started collecting.'],
  ['Wren', 8, 'Built the gauntlets and flew them first. Carried one parcel up the Spire the night Ashe bought the grid, came down without them, and was not seen on a roof again.'],
  ['The Custodian', 10, 'The failsafe Odette and Wren designed to lock the grid if it was ever stolen. Ashe fitted it with copied wings. It has decided the thief is the city.'],
]
