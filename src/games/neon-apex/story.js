// Neon Apex's story, radio chatter and cups. All original characters and words.

// Who speaks: a name and a helmet colour.
export const PEOPLE = {
  ines: { name: 'Ines Calder', role: 'your mechanic', color: 0xff5a8a },
  riptide: { name: 'Marisol "Riptide" Vey', role: 'Tide Runners', color: 0x00e5ff },
  halo: { name: 'Deacon "Halo" Obi', role: 'Copper Saints', color: 0xffaa00 },
  fang: { name: 'Juno "Fang" Kade', role: 'Glass Vipers', color: 0x39ff14 }
};

// Short scenes, each shown once: 'pre-<event>' before its briefing, 'win-<event>' after winning it.
export const SCENES = {
  'pre-t1': [
    ['ines', 'Your dad left this garage with one car that runs and a stack of bills. I kept the car running.'],
    ['ines', 'The Apex is a title three crews fight over. Nobody outside them has held it in nine years.'],
    ['ines', 'Start small. Win on their streets until they have to answer you.']
  ],
  'pre-t4': [
    ['riptide', 'So you are the one taking my people\'s money.'],
    ['ines', 'She owns the docks. She will not crack, so do not wait for her to.'],
    ['riptide', 'Two laps. Lose, and the garage is mine.']
  ],
  'win-t4': [
    ['riptide', 'Huh. Your father drove like that. Brake late, say nothing.'],
    ['riptide', 'He did not quit the Apex. Somebody ran him off the road. Ask the Saints who was flagging that night.']
  ],
  'pre-s1': [
    ['halo', 'Riptide sends you to ask about an old crash. The Saints do not sell memories.'],
    ['ines', 'He will talk to a driver he respects. So go and be one.']
  ],
  'pre-s4': [
    ['halo', 'I held the flag that night. I saw a green car and I kept my mouth shut.'],
    ['halo', 'Beat me clean, out in the gulch, and I will say it where people can hear.']
  ],
  'win-s4': [
    ['halo', 'Clean. All right. The green car was Fang\'s.'],
    ['ines', 'The Vipers. They have police friends and the Pass to themselves. Watch your mirrors.']
  ],
  'pre-v1': [
    ['fang', 'Halo talks too much. I made one call, and the harbor police have your plate.'],
    ['ines', 'Get clear of them first. We settle with Fang on the road, not from a cell.']
  ],
  'pre-v4': [
    ['fang', 'Your father would not move over. I was nineteen and I wanted it more.'],
    ['ines', 'You do not have to run her off anything. Just get there first.'],
    ['fang', 'Come and get it.']
  ],
  'win-v4': [
    ['fang', '...I lifted at the last bend. Same bend. I could not do it twice.'],
    ['ines', 'The Apex is yours. The garage is staying open.'],
    ['ines', 'Kid, he would have hated how you took that corner. And he would have told everyone about it.']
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
  'Juno "Fang" Kade': { passedYou: ['Move.'], youPassed: ['No. Not again.'], hit: ['That all you have?'], final: ['This ends now.'] }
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
