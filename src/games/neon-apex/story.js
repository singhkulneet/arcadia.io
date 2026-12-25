// Neon Apex's story, radio chatter and cups. All original characters and words.

// Who speaks: a name and a helmet colour.
export const PEOPLE = {
  ines: { name: 'Ines Calder', role: 'your aunt and mechanic', color: 0xff5a8a },
  riptide: { name: 'Marisol "Riptide" Vey', role: 'Tide Runners', color: 0x00e5ff },
  halo: { name: 'Deacon "Halo" Obi', role: 'Copper Saints', color: 0xffaa00 },
  fang: { name: 'Juno "Fang" Kade', role: 'Glass Vipers', color: 0x39ff14 },
  ashby: { name: 'Captain Lorne Ashby', role: 'Harbor Patrol', color: 0x4a7bff },
  wray: { name: 'Cassius "Null" Wray', role: 'Meridian Port Holdings', color: 0xf2f6ff }
};

// Short scenes, each shown once: 'pre-<event>' before its briefing, 'win-<event>' after winning it.
export const SCENES = {
  'pre-t1': [
    ['ines', 'Your father left this garage one car that runs and a drawer of unpaid bills. I kept the car running. The bills are yours.'],
    ['ines', 'The Apex is a title. Three crews have passed it between them for nine years, and Rafe Calder was the last outsider to hold it.'],
    ['ines', 'He was my brother, so I know how this goes. Start small. Win on their streets until they have to answer you.']
  ],
  'win-t1': [
    ['ines', 'Not bad. You lifted in the fast left like he used to, and you got away with it like he used to.'],
    ['ines', 'The Tide Runners watch every race in the harbor. They know your plate now.']
  ],
  'pre-t2': [
    ['ines', 'Tide Runners do not rate anyone who cannot hold a slide. Redrock Gulch, one lap, the whole crew on the wall.'],
    ['ines', 'Hold Drift into the bend and let the car follow the road. Touch the wall and the chain is gone.']
  ],
  'pre-k1': [
    ['riptide', 'You slide well enough. Sliding is not racing.'],
    ['riptide', 'Six cars. Every few seconds the last one goes home. Be the one who does not.']
  ],
  'pre-t3': [
    ['ines', 'Somebody phoned the Harbor Patrol about tonight. Funny how they only ever turn up for outsiders.'],
    ['ines', 'Do not stop and do not let them box you in. Hit one under boost if you have to. I can fix a bumper.']
  ],
  'pre-t4': [
    ['riptide', 'So you are the one taking my people\'s money. You have the Calder nose. I should have seen it.'],
    ['ines', 'She owns the docks, and she does not crack. Do not wait for her to.'],
    ['riptide', 'Two laps of Dockside. Lose, and the garage is mine.']
  ],
  'win-t4': [
    ['riptide', 'Huh. Rafe drove like that. Brake late, say nothing.'],
    ['riptide', 'He did not walk away from the Apex, whatever you were told. Somebody put him into the wall at Frostline Pass.'],
    ['riptide', 'I was two cars back in the snow. I saw lights and nothing else. Ask the Saints who was flagging the last bend that night.']
  ],
  'pre-s1': [
    ['halo', 'Riptide sends me a child to ask about an old crash. The Saints do not sell memories.'],
    ['ines', 'He ran the flag crews back then. He will talk to a driver he respects, so go and be one.']
  ],
  'pre-s2': [
    ['halo', 'You were fast on the Strand. Fast is common. Cloudline Bridge has no run-off and a long way down.'],
    ['ines', 'He is testing whether you panic. Brake early for the top of the climb. The bridge does the rest.']
  ],
  'pre-k2': [
    ['halo', 'My congregation has asked to meet you. All of them at once. Try not to be the first to leave.']
  ],
  'pre-s3': [
    ['ines', 'I went through Rafe\'s old logbook last night. Final entry, the night at the Pass: "new kid in the green car, too hungry."'],
    ['ines', 'Halo knows who that was. Make noise on his bridge until he would rather talk than listen to you.']
  ],
  'pre-s4': [
    ['halo', 'I held the flag at the last bend that night. I saw a green car turn in on him and I kept my mouth shut for nine years.'],
    ['halo', 'Silence is a debt. Beat me clean out in the gulch and I will pay it where people can hear.']
  ],
  'win-s4': [
    ['halo', 'Clean. All right. The green car was Juno Kade\'s. They call her Fang now, and she has held the Apex ever since.'],
    ['halo', 'But hear this, because nobody else will say it. The Patrol closed the Pass road before the ambulance came, not after. Somebody wanted time.'],
    ['ines', 'The Vipers have police friends and the Pass to themselves. Watch your mirrors.']
  ],
  'pre-v1': [
    ['fang', 'Halo talks too much. I made one call, and the Harbor Patrol has your plate, your garage and your aunt\'s name.'],
    ['ines', 'Let them have my name. Get clear of them first. We settle with Fang on the road, not from a cell.']
  ],
  'pre-v2': [
    ['fang', 'You got away. Fine. Fernwood, three laps, my whole crew. Nobody has ever beaten the Vipers on pace.'],
    ['ines', 'They run more engine than you. Take it back under braking, and from the tow down the straights.']
  ],
  'pre-k3': [
    ['ines', 'Knockout at Frostline. The same road, kid. I will not pretend that it is not.'],
    ['ines', 'The last bend tightens on the way out. He knew that, and it still was not enough. Give it room.']
  ],
  'pre-v3': [
    ['fang', 'Still here. You know what they said about Rafe Calder? That he never once looked in his mirror.'],
    ['fang', 'I was nineteen and I was in it the whole race. Come up the mountain. Let us see what you look at.']
  ],
  'pre-v4': [
    ['fang', 'He would not move over. I wanted it more than I wanted to brake. That is all it was, and it has been nine years of all it was.'],
    ['ines', 'You do not have to run her off anything. Just get there first.'],
    ['fang', 'Three laps. Come and take it.']
  ],
  'win-v4': [
    ['fang', '...I lifted at the last bend. The same bend. I could not do it twice.'],
    ['fang', 'I turned in on him. I never closed that road, and I never knew who did. Ask the Patrol who signed the order.'],
    ['ines', 'The Apex is yours, and the garage stays open.'],
    ['ines', 'Kid, he would have hated how you took that corner. And he would have told everyone in the harbor about it.']
  ],
  'pre-h1': [
    ['ines', 'I pulled the Patrol log for that night. The order to close the Pass road was signed by a Captain Lorne Ashby, eleven minutes before the crash.'],
    ['ines', 'Before, kid. And the same week Meridian Port Holdings made its first offer on this garage. They have wanted the street crews gone for nine years.'],
    ['ines', 'Ashby\'s cameras log every plate on the causeway. Go and give them something to log. I want him to know that we know.']
  ],
  'pre-h2': [
    ['halo', 'I kept the flag crew\'s book from that night. Times, cars, and the Patrol truck that was parked at the bend before anybody had crashed.'],
    ['halo', 'A reporter is waiting across the Arcade. The Patrol is closing the district street by street. Get the book through before the last one shuts.']
  ],
  'pre-h3': [
    ['ashby', 'This is Captain Ashby. You are carrying stolen records and driving an unregistered car. Pull over. I will not ask a second time.'],
    ['riptide', 'Tide Runners are on the causeway, rookie. We cannot stop them, but we can get in the way. Run.'],
    ['ines', 'He is sending everything he has. Whatever happens out there, do not stop.']
  ],
  'pre-h4': [
    ['fang', 'The story ran this morning. Ashby is suspended and Meridian says it has never heard of him.'],
    ['halo', 'So tonight the three crews race the Arcade together, with the one who made it possible. No money on it.'],
    ['riptide', 'No money. But I am still going to beat you.']
  ],
  'pre-h5': [
    ['wray', 'Cassius Wray. Meridian holds the note on your garage, and they have made it simple: one race, the note against your title.'],
    ['wray', 'They chose the road. Frostline Pass. I am told it means something to you. It means nothing to me, and that is why they hired me.'],
    ['ines', 'He has never lost a race he was paid for. Then again, he has never raced anybody who was not.']
  ],
  'win-h5': [
    ['wray', 'I had the line into the last bend, and you went where there was no road. I do not know how to drive against that.'],
    ['wray', 'The note is yours. For what it is worth, that was the first race in years I would have run for nothing.'],
    ['ines', 'Paid in full. Nobody owns this garage but us.'],
    ['ines', 'There is a kid outside asking how you take the last bend at the Pass. Go and tell them. That is how this is supposed to work.']
  ]
};

// Short lines over the radio during a race. Bosses have their own; everyone else shares.
export const RADIO = {
  any: {
    passedYou: ['Coming through!', 'Too slow.', 'Watch my lights.', 'Thanks for the tow.'],
    youPassed: ['Hey!', 'Enjoy it while it lasts.', 'Lucky line.', 'I am not done.'],
    hit: ['Who threw that?', 'You will pay for that.', 'Cheap!'],
    final: ['Last lap, move it.', 'Now it counts.']
  },
  'Marisol "Riptide" Vey': { passedYou: ['Tide\'s in.'], youPassed: ['Borrow it. I want it back.'], hit: ['Scratch the paint, pay the price.'], final: ['One lap. Show me.'] },
  'Deacon "Halo" Obi': { passedYou: ['Quiet lines, rookie.'], youPassed: ['Good. Very good.'], hit: ['Loud. Too loud.'], final: ['Last lap. Breathe.'] },
  'Juno "Fang" Kade': { passedYou: ['Move.'], youPassed: ['No. Not again.'], hit: ['That all you have?'], final: ['This ends now.'] },
  'Cassius "Null" Wray': { passedYou: ['As expected.'], youPassed: ['Interesting.'], hit: ['Noted.'], final: ['Final lap. Nothing personal.'] }
};

// A regular's own words, by driving style. Anything missing falls back to RADIO.any.
export const STYLE_RADIO = {
  Bruiser: { passedYou: ['Mind the paint.', 'Move or get moved.'], youPassed: ['I will find you at the next bend.'], hit: ['Oh, now we are racing.'] },
  Shadow: { passedYou: ['Thanks for the tow.', 'You pull a lovely gap in the air.'], youPassed: ['Fine. I will sit here instead.'] },
  Purist: { passedYou: ['Tidy.'], youPassed: ['That was a good line. Do it again.'], hit: ['Was that necessary?'] },
  'Late braker': { passedYou: ['Brake later!', 'You braked. I did not.'], youPassed: ['All right, that one was too late.'] },
  Gambler: { passedYou: ['Luck of the crystal.'], youPassed: ['Double or nothing next lap.'], hit: ['Ha! Good one. My turn.'] },
  Gatekeeper: { passedYou: ['And the door is shut.'], youPassed: ['How did you fit through there?'] },
  Rocket: { passedYou: ['Too slow off the line!'], youPassed: ['Wait for the straight.'] },
  Closer: { passedYou: ['Good morning.', 'There you are.'], youPassed: ['Early days.'], final: ['Now I am awake.'] },
  Showboat: { passedYou: ['Did you see that? Tell me you saw that.'], youPassed: ['You are no fun at all.'], hit: ['Not the paint!'] },
  Metronome: { passedYou: ['On schedule.'], youPassed: ['You are ahead of time. It will not last.'] }
};

// Ines on the radio. One line is picked from each list.
export const INES = {
  circuit: ['Tyres are cold for a bend or two. Then go.', 'Pick them off one at a time. No heroics on lap one.', 'Crystals on the road. Take one and keep it for when it hurts.'],
  duel: ['Just the two of you. Stay close and wait for the mistake.', 'Do not race the boss. Race the road, and be ahead at the end.'],
  drift: ['Long, smooth slides. The multiplier does the work.', 'Bank it before a risky bend. A wall takes the whole chain.'],
  pursuit: ['They are faster in a straight line. Use the bends.', 'Keep moving. They cannot arrest what they cannot stop.'],
  knockout: ['Never be last when the clock runs out. That is the whole game.', 'Do not fight for first. Fight to not be last.'],
  trial: ['Empty road. Find the lap, then find another tenth.'],
  trap: ['Speed only counts at the cameras. Save the nitro for them.'],
  dash: ['The clock only stops at the gates. Clean beats brave.'],
  final: ['Last lap. Everything you have.', 'One more lap. Bring it home.'],
  lead: ['You are leading. Clean laps now.', 'P1. Do not look back, just drive.'],
  nitro: ['Nitro is full. It does nothing in the tank.', 'Full bottle. Use it on the next straight.'],
  wide: ['{n} has run wide. Go!', '{n} braked too late. The door is open.'],
  zapped: ['Shake it off. You have lost a second, not the race.'],
  ram: ['They are leaning on you. Keep moving.', 'Do not let them box you in.'],
  danger: ['One more big hit and it is over. Get clear!'],
  takedown: ['That is one fewer. Nicely done.', 'Ha! I felt that from here.'],
  grudge: ['That is {n} just ahead. You owe them one.'],
  heat: ['More units coming. They have stopped being polite.', 'They have called it in. Expect company.'],
  block: ['Roadblock ahead. Find the gap.', 'They have closed the road. There is always a gap.'],
  spikes: ['Spike strip! Pick a clear lane.']
};

// Three races each, points by finishing place.
export const POINTS = [10, 7, 5, 3, 2, 1];
export const CUPS = [
  { id: 'coast', name: 'Coast Cup', level: 0, prize: 6000, tracks: ['fern', 'mile', 'dock'] },
  { id: 'wild', name: 'Wild Cup', level: 1, prize: 11000, tracks: ['glass', 'skyline', 'fern'] },
  { id: 'apex', name: 'Apex Cup', level: 2, prize: 18000, tracks: ['overpass', 'skyline', 'glass'] }
];

// Adds one race's finishing order to a cup table and returns it sorted.
export function score(table, order) {
  order.forEach((name, i) => (table[name] = (table[name] || 0) + (POINTS[i] || 0)));
  // Level on points, whoever did better in the latest race is ahead.
  return Object.entries(table).sort((a, b) => b[1] - a[1] || order.indexOf(a[0]) - order.indexOf(b[0]));
}
