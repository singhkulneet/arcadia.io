// The campaign: ten missions across the four maps, told in briefings and over the radio. All of it is original.
// A mission is an ordinary match with its own sizes, limits and lines; index.js builds and runs it.
//
// who: 'okafor' the commander on the radio, 'reyes' your sergeant, 'quill' the engineer, 'varga' the other side's captain.
export const CAST = {
  okafor: { name: 'Cmdr. Okafor', color: '#7ad0ff' },
  reyes: { name: 'Sgt. Reyes', color: '#9fe6a0' },
  quill: { name: 'Dr. Quill', color: '#ffd27a' },
  varga: { name: 'Capt. Varga', color: '#ff8a70' },
}

const M = (id, name, map, mode, o) => ({ id, name, map, mode, mates: 3, rivals: 4, edge: 0, ...o })

export const MISSIONS = [
  M('first-light', 'First Light', 'drydock', 'tdm', {
    mates: 2, rivals: 3, limit: 15, time: 300,
    place: 'Meridian salvage yard, Dry Dock Nine. Dusk.',
    brief: [
      ['okafor', 'Welcome to Meridian Salvage, rookie. We pull wrecks off the sea bed and guard what comes up. Quiet work, most nights.'],
      ['okafor', 'Not tonight. A crew in Ashfall colours has cut the fence. They want a crate we raised last week from the Sunken Steps, and they have not asked nicely.'],
      ['reyes', 'Stay on my shoulder. Rest your sights on anyone in red and keep moving. First side to fifteen holds the yard.'],
    ],
    radio: {
      start: ['reyes', 'They are in among the containers. Push up the middle lane with me.'],
      first: ['reyes', 'Good shot. That is how it is done.'],
      half: ['okafor', 'You are bleeding them. Whatever is in that crate, they want it badly. Keep the pressure on.'],
      behind: ['okafor', 'They are getting the better of this. Use the gantry, it sees every lane.'],
    },
    win: 'The yard is yours. On one of the fallen you find a work order stamped with a brass spiral and one word: WAKE.',
    lose: 'Ashfall hold the yard for now. Okafor wants you back out there before they find the crate.',
  }),
  M('manifest', 'Manifest', 'drydock', 'ctf', {
    mates: 3, rivals: 4, limit: 1, time: 360, edge: 0.05,
    place: 'Dry Dock Nine, an hour later.',
    brief: [
      ['quill', 'I have been through the work order. Ashfall kept a ledger of everything they took off the Sunken Steps before we got there. It is in a satchel at their rally point.'],
      ['okafor', 'Their rally point is the far end of this yard, under their flag. Bring the satchel home and we will know what they already have.'],
      ['reyes', 'Grab it and run, do not stop to fight. We will cover you. And watch our own end while you are gone.'],
    ],
    radio: {
      start: ['reyes', 'Satchel is at their flag. I will draw them left, you go right.'],
      take: ['okafor', 'You have it. Straight home, do not look back.'],
      lost: ['okafor', 'They have lifted our flag. Drop whoever is carrying it or nothing counts.'],
      cap: ['quill', 'I have the ledger. Oh. Oh, that is not salvage. They were digging for something.'],
    },
    win: 'The ledger lists forty crates, and one entry underlined twice: "the Wake, brass casing, do NOT open". It went inland, to the old saltworks.',
    lose: 'The satchel is still with Ashfall. Without that ledger Meridian is guessing.',
  }),
  M('salt-and-smoke', 'Salt and Smoke', 'saltworks', 'tdm', {
    mates: 3, rivals: 4, limit: 25, time: 360, edge: 0.1,
    place: 'The Saltworks, a walled market town. Noon.',
    brief: [
      ['okafor', 'The ledger puts the Wake in the saltworks. Ashfall have turned the market into a depot and the townsfolk have cleared out.'],
      ['quill', 'About the Wake. The temple carvings call it "the voice that the drowned answer". I assumed that was poetry. I am less sure every hour.'],
      ['reyes', 'Rooftops and upper floors, people. Whoever holds the high windows holds the square.'],
    ],
    radio: {
      start: ['reyes', 'Stairs on the north side of each house. Get up there.'],
      half: ['varga', 'Meridian. You are a salvage firm with rifles. Go home, and I will forget your faces.'],
      behind: ['reyes', 'They own the square. Go round the outside and come in behind them.'],
      strike: ['okafor', 'Mortars are yours. Rounds on the way.'],
    },
    win: 'The market is clear, but the depot is empty. Tyre tracks lead north, and a courier is still packing the last of the paperwork.',
    lose: 'Ashfall keep the market. Regroup and take it again.',
  }),
  M('the-courier', 'The Courier', 'saltworks', 'ctf', {
    mates: 3, rivals: 4, limit: 2, time: 420, edge: 0.15,
    place: 'The Saltworks, east gate.',
    brief: [
      ['okafor', 'Their courier has two cases of documents and a truck that will not start. We want both cases before it does.'],
      ['varga', 'To whoever is listening on this channel: the thing in that crate is not a weapon you can aim. I am trying to keep it shut. You are helping nobody.'],
      ['reyes', 'She would say that. Two runs, there and back. Stay off the open square with a case in your hands.'],
    ],
    radio: {
      start: ['reyes', 'Two cases. I will hold our end, you fetch.'],
      take: ['reyes', 'Runner has a case. Everyone cover the runner.'],
      lost: ['okafor', 'They are taking ours back. Stop that carrier.'],
      cap: ['quill', 'That is one. These are shipping papers for a cold store up on the ice shelf.'],
    },
    win: 'Both cases are home. The Wake went north to a research station on the ice, a place the charts call Coldframe.',
    lose: 'The truck coughs into life and the cases go with it. Run the mission again.',
  }),
  M('whiteout', 'Whiteout', 'coldframe', 'tdm', {
    mates: 1, rivals: 4, limit: 20, time: 360, edge: 0.15,
    place: 'Coldframe research station, the ice shelf. Snow.',
    brief: [
      ['okafor', 'The storm grounded the second helicopter. It is you and Reyes until it lifts. Four of theirs are dug in round the loading dock.'],
      ['reyes', 'Two against four. I have had worse odds and so have they. Keep to the tanks and crates, and never stand in the open twice.'],
      ['quill', 'One more thing. The station logs stop nine days ago. Nobody has answered the radio since. Not Ashfall either.'],
    ],
    radio: {
      start: ['reyes', 'Stay close. If we split up they pick us off.'],
      first: ['reyes', 'One down. Three to go, then three more.'],
      half: ['okafor', 'Storm is thinning. Hold on, the squad is twenty minutes out.'],
      behind: ['reyes', 'Fall back to the dock and make them come to us.'],
    },
    win: 'The dock is quiet. Inside the cold store the frost is scratched from the inside, in long lines, about shoulder high.',
    lose: 'Pinned down in the snow. Dig in and try again.',
  }),
  M('cold-storage', 'Cold Storage', 'coldframe', 'ctf', {
    mates: 3, rivals: 4, limit: 2, time: 420, edge: 0.2,
    place: 'Coldframe, the cold store.',
    brief: [
      ['quill', 'I need the station\'s core samples. They drilled under the temple before anyone lifted the Wake, and the samples will tell me what it was sitting on.'],
      ['okafor', 'Ashfall have them crated at their end. Two crates. The rest of the squad has landed, so you have help.'],
      ['varga', 'Take them, then. Read them. And then ask yourself why I have lost eleven people guarding a box.'],
    ],
    radio: {
      start: ['reyes', 'Squad is with us. Samples are under their flag.'],
      take: ['quill', 'Careful with that crate. Careful!'],
      cap: ['quill', 'It was sitting on bones. Metres of them. The Wake was not buried in that temple. It was holding something down.'],
      lost: ['reyes', 'Our flag is moving. Get on the carrier.'],
    },
    win: 'Quill goes white reading the cores. Varga\'s people have already flown the Wake back to where it came from. So that is where you go.',
    lose: 'The samples stay with Ashfall. Quill needs them.',
  }),
  M('the-steps', 'The Steps', 'sunken', 'tdm', {
    mates: 4, rivals: 5, limit: 35, time: 420, edge: 0.25,
    place: 'The Sunken Steps, a drowned temple in the jungle. Morning mist.',
    brief: [
      ['okafor', 'This is where it started. Ashfall have the temple and every lifter they own. Varga means to put the Wake back herself.'],
      ['reyes', 'Then why are we still shooting at her?'],
      ['okafor', 'Because head office wants the Wake in our hands, sergeant, and until I can prove what it is, those are the orders. Take the pyramid.'],
    ],
    radio: {
      start: ['reyes', 'Top of the steps sees everything. So does anyone standing on it.'],
      half: ['varga', 'Meridian, listen to me. My engineers opened the casing last night. Only a finger\'s width. Pull your people back from the water.'],
      behind: ['okafor', 'They are holding the causeway. Climb the side terraces, they are lower than they look.'],
      strike: ['okafor', 'Fire mission approved. Heads down.'],
    },
    win: 'The pyramid is yours. The crate sits on the top step with its lid a finger\'s width open, humming. The pool below has started to move.',
    lose: 'Ashfall hold the steps. The humming from the temple is getting louder.',
  }),
  M('what-the-brass-woke', 'What the Brass Woke', 'sunken', 'zom', {
    mates: 2, goalWave: 5,
    place: 'The Sunken Steps. Night comes early.',
    brief: [
      ['quill', 'It is a call. That is all it is, a tone, too low to hear. And everything that ever drowned here is answering it.'],
      ['reyes', 'Things are coming out of the water. They do not stop when you shoot them. Not the first time.'],
      ['okafor', 'Helicopter is twelve minutes out. Hold through five waves and I will lift you off that pyramid. Ashfall left gun boards on the walls: every hit pays, so spend it.'],
    ],
    radio: {
      start: ['reyes', 'Backs to the stone. Aim for the head.'],
      w2: ['quill', 'They are drawn to sound. To us. I am so sorry.'],
      w3: ['okafor', 'Seven minutes. Buy a real gun off the wall if you have not.'],
      w5: ['okafor', 'I can see your muzzle flashes. One more push and we are on you.'],
    },
    win: 'The helicopter drags you off the top step. Below, the pool is black with them, all walking the same way: downriver, towards the coast, towards Dry Dock Nine.',
    lose: 'The steps are overrun. Okafor is still calling your name on the radio.',
  }),
  M('dead-tide', 'Dead Tide', 'drydock', 'zom', {
    mates: 3, goalWave: 7,
    place: 'Dry Dock Nine. The night shift never clocked off.',
    brief: [
      ['okafor', 'They walked along the river bed and came up through our own slipway. The yard is theirs unless we take it back wave by wave.'],
      ['varga', 'This is Varga, on your channel, in the open. I have the casing and I know how to close it. I need the dock held while my people weld. Seven waves.'],
      ['reyes', 'Yesterday I was shooting at her. Fine. Seven waves, then somebody owes me a holiday.'],
    ],
    radio: {
      start: ['varga', 'My welders are in the far container. Nothing gets past you.'],
      w3: ['reyes', 'Supply crate by the wall is live. Spin it if you are flush.'],
      w5: ['varga', 'Something large on the slipway. We broke it once. You can break it again.'],
      w6: ['quill', 'The tone is dropping. It is working. Whatever she is doing, it is working!'],
      w7: ['okafor', 'Last of them. Finish it.'],
    },
    win: 'The humming stops mid-note. Across the yard the dead fold where they stand. Varga puts the sealed casing on the ground between you and steps back from it.',
    lose: 'The dock falls. The welders never finish.',
  }),
  M('last-light', 'Last Light', 'saltworks', 'tdm', {
    mates: 4, rivals: 5, limit: 30, time: 420, edge: 0.35, boss: true,
    place: 'The Saltworks. Dawn.',
    brief: [
      ['okafor', 'Head office has read my report and does not care. They have hired what is left of Ashfall\'s rivals to take the casing from us and open it properly. They call it an asset.'],
      ['varga', 'Then for one morning we are on the same side, Meridian. They are led by a man named Halloran. He soaks up bullets. Put him down more than once.'],
      ['reyes', 'One more fight, rookie. Not for the firm this time. Thirty and it is done.'],
    ],
    radio: {
      start: ['reyes', 'Blue and Varga\'s people are with you. Everything in red this morning is hired.'],
      first: ['varga', 'Good. Again.'],
      boss: ['okafor', 'Halloran is down! He will be back. Keep count.'],
      half: ['quill', 'I am at the kiln with the casing. Ten more minutes and there will be nothing left to open.'],
      behind: ['varga', 'They are pushing the square. Take the upper floors with me.'],
    },
    win: 'The kiln door shuts on the Wake and Quill throws the lever. Okafor resigns over the radio, in full, with names. Reyes books the holiday. Brasswake is over. The yard still needs guarding.',
    lose: 'The hired guns take the square. The casing is still in the kiln, and so is your chance.',
  }),
]

/** Lines from Dr. Quill for ordinary Deadwake runs, by wave. */
export const DEADWAKE_RADIO = {
  1: ['quill', 'They answer the brass. Every hit pays: spend it at the gun boards on the walls.'],
  3: ['quill', 'Runners in this wave. The fast ones were swimmers.'],
  5: ['okafor', 'Something big is climbing out. All guns on it.'],
  8: ['quill', 'The overclock bench doubles a gun. If you can afford it, now is the time.'],
  10: ['okafor', 'Ten waves. Nobody at head office believed you would see five.'],
  15: ['reyes', 'Fifteen. I am writing this one down.'],
  20: ['varga', 'Twenty. If I had had you at the Steps, none of this would have got out.'],
}
