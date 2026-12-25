// The arcade ladder's story, told in short scenes between fights. All of it is original.
// A line is [speaker id, text]; '' is the narrator, and an id ending in * is the fighter's copy.
import { fighterById } from './fighters.js'

/** The one rival each fighter has history with. They always meet late on the ladder. */
export const NEMESIS = { juno: 'rook', rook: 'juno', brann: 'dara', dara: 'brann', sela: 'tavi', tavi: 'sela', kaia: 'nyx', nyx: 'kaia' }

export const STORY = {
  juno: {
    start: [
      'Nine weeks ago the Circuit ran a cable up Juno Reyes’s street and took the power for its arena. Her block has been dark since.',
      'The Circuit pays its champion one wish, in writing. Juno read the poster by torchlight.',
      'She wrapped her hands, left a note for her grandmother, and went to take the lights back one round at a time.',
    ],
    offer: [['', 'A card is waiting in the locker room. Gold edge, no stamp.'], ['voss', '“Miss Reyes. One building relit tonight, yours, if you miss the next bell. — V.”'], ['juno', 'One building. There are forty on my street.']],
    rival: [['rook', 'Reyes. Your left wrap is frayed. I can see it from here.'], ['juno', 'Old man! Who’s minding the workshop?'], ['rook', 'Nobody. They took my design, and the whole block’s power to run it.'], ['juno', 'So we want the same thing. Step aside and I’ll get it for both of us.'], ['rook', 'I taught you that jab. I would like to know it is good enough for upstairs.']],
    after: [['rook', 'Good enough. Better than good.'], ['rook', 'Here. Fresh wraps. Go and switch our street back on.']],
    boss: [['voss', 'Reyes. The girl from the dark block. You have cost me a great deal of money.'], ['juno', 'Turn the lights back on.'], ['voss', 'Light is expensive. Everything in this city is for sale, and somebody always pays.'], ['juno', 'Then put me down for one round.']],
    end: [['', 'Marshal Voss signed the champion’s wish with a shaking hand.'], ['juno', 'Every window. Not one building, not my building. All of them.'], ['', 'At nine that evening the street came on a floor at a time, like somebody climbing stairs.'], ['rook', 'There. I can finally see what I am soldering.'], ['juno', 'I’m taking the long way home, just to look at it.']],
  },
  brann: {
    start: [
      'The harbour closes in spring. Three hundred dockers, one frozen quay, and a buyer who wants it for a car park.',
      'Brann Holloway has loaded ships there for thirty years. He has one thing left to sell: nobody can move him.',
      'The Circuit’s champion gets one wish. Brann does not make wishes. He will make an exception.',
    ],
    offer: [['', 'A man in a good coat finds Brann between fights and holds out an envelope.'], ['voss', '“Mr Holloway. Harbourmaster’s wages for life, starting tomorrow. All you do is sit down in round one. — V.”'], ['brann', 'Hm. One job. I came for three hundred.']],
    rival: [['dara', 'Brann Holloway, fighting for Circuit money. I pulled you out of that harbour once.'], ['brann', 'You did. I was heavy. I am sorry.'], ['dara', 'They’re the ones buying the quay! You’re dancing for the people closing it.'], ['brann', 'I do not dance. I am taking their prize and spending it against them.'], ['dara', 'Then prove you can get past a lifeguard first.']],
    after: [['dara', 'Fine. You’re as hard to shift as ever.'], ['dara', 'Go on up. I’ll keep the quay standing until you’re back.']],
    boss: [['voss', 'Holloway. I own the deed to your harbour. I own the ice on it.'], ['brann', 'The harbour. You will leave it open.'], ['voss', 'Or what? You’ll stand there?'], ['brann', 'Yes.']],
    end: [['', 'The wish was four words long. The lawyers needed nine pages to make it stick.'], ['brann', 'The docks stay open.'], ['', 'In spring the ice went out on its own, and the first ship in was loaded by the same three hundred.'], ['dara', 'You could have asked for anything, you know.'], ['brann', 'I did. I have a shift on Monday.']],
  },
  sela: {
    start: [
      'Sela Okafor’s dance school burned down the same week she turned the Circuit’s contract away.',
      'The report said faulty wiring. The school had been rewired in March.',
      'The champion’s wish would build a new floor. Standing in front of the owner would answer the other question.',
    ],
    offer: [['', 'Flowers arrive at the changing room. Sela reads the card standing up.'], ['voss', '“Ms Okafor. A new school, twice the size, my name over the door. Simply dance for me instead. — V.”'], ['sela', 'He still thinks it’s about the building.']],
    rival: [['tavi', 'Sel. Three years. You look the same.'], ['sela', 'You look like the Circuit’s house band.'], ['tavi', 'They pay on time! You know what rent is in this city.'], ['sela', 'We had a show, Tavi. You left in the interval.'], ['tavi', 'So let’s finish it. Same tempo as always. Try to keep up.']],
    after: [['tavi', 'Still can’t catch you on the off-beat.'], ['tavi', 'I’m handing my contract in. When you open again, you’ll need a drummer.']],
    boss: [['voss', 'Ms Okafor. I offered you a stage, and you chose a fire escape.'], ['sela', 'Did you burn my school?'], ['voss', 'I own four hundred buildings. I can’t be expected to remember each one.'], ['sela', 'Then I’ll give you something to remember this one by.']],
    end: [['', 'She asked for two things. The lawyers said the wish was for one. She asked again, louder.'], ['sela', 'A floor. Sprung maple. And the fire report, the real one.'], ['', 'The report made the front page. The floor took until autumn.'], ['tavi', 'From the top? One, two...'], ['sela', 'First class is free. Bring water.']],
  },
  kaia: {
    start: [
      'Kaia Windmere’s teacher left the hills one morning with no word but a note pinned to the staff rack.',
      '“Lose to someone worth losing to. Then you will understand what I could not teach.”',
      'Eleven schools and one tournament later she is still unbeaten, and the Circuit is the last place left to look.',
    ],
    offer: [['', 'A parcel waits at the gate: a staff of black lacquer, and a note.'], ['voss', '“Miss Windmere. I know where your teacher went. Lose the next fight and I will tell you. — V.”'], ['kaia', 'Lose on purpose? That was never the lesson.']],
    rival: [['nyx', 'Windmere. Your teacher isn’t gone, you know. I have the letters.'], ['kaia', 'You took them from the house. The drawer was forced.'], ['nyx', 'Borrowed. Everyone in the Circuit has a file. Hers was the thickest.'], ['kaia', 'Then you will give them to me. Politely, or not.'], ['nyx', 'Not. It’s more fun, and you need the practice.']],
    after: [['nyx', 'All right, all right. Top pocket.'], ['nyx', 'Last letter’s addressed to Voss. Thought you should know before you go up.']],
    boss: [['voss', 'Miss Windmere. Your teacher stood exactly there, twenty years ago.'], ['kaia', 'Are you the one I have been looking for?'], ['voss', 'She beat me. I bought the Circuit so that it could never happen again.'], ['kaia', 'Then she left me one more lesson to finish.']],
    end: [['', 'The champion’s wish went unspent. Kaia asked only for an address.'], ['kaia', 'Still unbeaten. My teacher would be furious.'], ['', 'It was a small house by the sea. The staff rack by the door had one empty peg.'], ['', '“You never lost,” the old woman said. “Good. Now you know what I couldn’t teach. Tea?”'], ['kaia', 'I have taken a student. We will learn the rest together.']],
  },
  nyx: {
    start: [
      'Somebody in the Circuit buys secrets cheap and sells them back dear. Half the city is paying.',
      'Nyx Marlowe paid once, years ago, under another name.',
      'The ledger is kept at the very top. The only way up is to win, so tonight Nyx is a prizefighter.',
    ],
    offer: [['', 'An unmarked key is taped inside Nyx’s locker, with a slip of paper.'], ['voss', '“Marlowe. Page two hundred and twelve is yours. Take it and walk away tonight. — V.”'], ['nyx', 'One page. So there really are at least two hundred and eleven others.']],
    rival: [['kaia', 'You took something from my teacher’s house.'], ['nyx', 'Borrowed. I was checking whether she was in the ledger too.'], ['kaia', 'And was she?'], ['nyx', 'First page. Beat me and I’ll tell you what it says. That’s a fair price.'], ['kaia', 'I do not buy things. I am simply going to stop you leaving.']],
    after: [['kaia', 'You held back at the end.'], ['nyx', 'Your letters are in your left sleeve. Have been since the second round. Go home, Windmere.']],
    boss: [['voss', 'Marlowe. Or whatever it is this year. I have your page right here.'], ['nyx', 'I’ve read your ledger. Page one is my favourite.'], ['voss', 'Then you know I never lose anything I have written down.'], ['nyx', 'You’re about to lose the whole book.']],
    end: [['', 'There was no champion’s wish. By morning there was no champion on record at all.'], ['nyx', 'One ledger. Four hundred names.'], ['', 'Three hundred and ninety-nine envelopes went out by ordinary post, each with one page and no note.'], ['', 'The last page went to the morning paper, with the owner’s signature at the bottom.'], ['nyx', 'I was never here. Ask anyone.']],
  },
  rook: {
    start: [
      'The Circuit’s arena runs on a piston that Rook Castellan drew on a napkin in his workshop. Nobody asked him.',
      'He sent three letters. The third came back with a coupon for ringside seats.',
      'So he has built a second pair of gauntlets, and come to demonstrate the original design in person.',
    ],
    offer: [['', 'A contract arrives by courier, already signed at the bottom.'], ['voss', '“Mr Castellan. Chief engineer, any salary you can spell. Your designs become mine. — V.”'], ['rook', 'He has spelled “licence” wrong. Twice.']],
    rival: [['juno', 'Old man! You came out of the workshop!'], ['rook', 'They took my design, Reyes. I want a word with them, loudly.'], ['juno', 'They took my whole street’s power to run it. Get in line.'], ['rook', 'One of us goes up. I would rather it was whoever hits harder.'], ['juno', 'You taught me, remember? Don’t cry when it works.']],
    after: [['juno', 'Ow. Okay. The gauntlets are good.'], ['juno', 'Go get your name on it. And ask him about my lights while you’re up there.']],
    boss: [['voss', 'Castellan. The man who thinks a drawing is property.'], ['rook', 'You owe me for a piston.'], ['voss', 'I improved it.'], ['rook', 'You made it louder. Allow me to show you the difference.']],
    end: [['', 'The licence ran to one page. Rook wrote it himself and Voss signed where he was told.'], ['rook', 'A fair rate, in ink. And the cable comes off Reyes’s street by Friday.'], ['', 'The first payment arrived on the first of the month, exactly on time.'], ['juno', 'You’re not even going to spend it?'], ['rook', 'I am framing it. The second one I will spend.']],
  },
  dara: {
    start: [
      'Dara Quill has watched the harbour mouth from the same white chair for eleven summers and nine winters.',
      'This year the Circuit bought the breakwater, and the lifeguard station with it. The notice gave her thirty days.',
      'She has pulled forty-one people out of that water. She reckons she can drag one owner down a ladder.',
    ],
    offer: [['', 'A lifeguard’s whistle arrives in a velvet box. It is solid gold.'], ['voss', '“Ms Quill. Head of safety at my new marina. The station goes, but you stay. — V.”'], ['dara', 'It doesn’t even work. I tried it.']],
    rival: [['brann', 'Dara. You should be at the station.'], ['dara', 'There won’t be a station. Same people who are closing your quay.'], ['brann', 'I know. I am going up to stop them.'], ['dara', 'You? Brann, you move like a moored ship. Let me.'], ['brann', 'Hm. We will see who the tide takes.']],
    after: [['brann', 'I am... on the floor. That has not happened since you were a child.'], ['brann', 'Go up. I will hold the quay.']],
    boss: [['voss', 'Ms Quill. The breakwater is mine. The water inside it is, legally, also mine.'], ['dara', 'You can’t own a tide.'], ['voss', 'I own everything it touches.'], ['dara', 'Then you’re about to find out how far in it comes.']],
    end: [['', 'The champion’s wish gave the breakwater to the town, and the station with it.'], ['dara', 'It was never his to sell. Now it says so on paper.'], ['', 'That summer she taught forty children to swim off the quay, with a very large man holding the rope.'], ['brann', 'Forty-two.'], ['dara', 'Forty-two? ...Oh. Yes. I’m counting you too.']],
  },
  tavi: {
    start: [
      'Tavi Lark drums for the Circuit’s house band: six nights a week, the same eight bars, every time somebody falls down.',
      'The contract runs ten years. Tavi signed at nineteen, the week the rent went up.',
      'It has one way out. Clause forty: the champion may tear up any one piece of paper in the building.',
    ],
    offer: [['', 'A new drum kit is delivered to the band room. Gold lugs. A card on the snare.'], ['voss', '“Lark. Bandleader. Double pay, twenty more years. Put the sticks down and sign. — V.”'], ['tavi', 'Twenty more years of the same eight bars.']],
    rival: [['sela', 'Tavi. You left in the interval.'], ['tavi', 'I know what I did, Sel.'], ['sela', 'I had a hundred people in the room and no drummer.'], ['tavi', 'I’m getting out. I need to go through you to do it. I’m sorry it’s you.'], ['sela', 'Don’t be sorry. Be on time.']],
    after: [['sela', 'That was the best you’ve ever played.'], ['sela', 'Go and tear it up. Then come and find me. I have a floor to rebuild.']],
    boss: [['voss', 'Lark. My drummer. Shouldn’t you be downstairs, playing me on?'], ['tavi', 'Clause forty.'], ['voss', 'Nobody has ever reached clause forty.'], ['tavi', 'I’ve been counting bars for six years. I can count to forty.']],
    end: [['', 'It tore along the fold, very neatly. Tavi kept both halves.'], ['tavi', 'Clause forty. He wrote it himself.'], ['', 'The house band played on for one more night, with nobody at the kit, and nobody could say why it sounded wrong.'], ['sela', 'From the top? One, two...'], ['tavi', 'Hang on. This time, let’s play something new.']],
  },
}

// What a rival says on sight, and how each fighter answers.
const CHALLENGE = {
  juno: 'Blink and you’ll miss it. So don’t blink.',
  brann: 'You can walk away now. I will not mind.',
  sela: 'Keep up. The music won’t wait for you.',
  kaia: 'Please be the one who can beat me.',
  nyx: 'I already know how this ends. I read it somewhere.',
  rook: 'Hold still. These gauntlets are still under test.',
  dara: 'Shallow end or deep end? Your choice.',
  tavi: 'I’ll count us in. One, two...',
}
const REPLY = {
  juno: 'Talk faster. I’ve got a block to light up.',
  brann: 'Hm. No.',
  sela: 'Lead or follow. Either way you’re on the floor.',
  kaia: 'Show me something my teacher didn’t.',
  nyx: 'Tell me who’s paying you, and I’ll go easy.',
  rook: 'Fine. Field test number forty-one.',
  dara: 'I’ve dragged bigger than you out of the water.',
  tavi: 'Different tune tonight. Try to follow it.',
}
// A few meetings that deserve their own words.
const SPECIAL = {
  'juno>tavi': [['tavi', 'Reyes! I’ve played you on six times. You always win before the chorus.'], ['juno', 'Then play faster.']],
  'tavi>juno': [['juno', 'Hey, it’s the drummer! Who’s doing my walk-on?'], ['tavi', 'Nobody. Tonight you get it live.']],
  'brann>sela': [['sela', 'Big man. Can you dance?'], ['brann', 'I can stand. It has been enough.']],
  'sela>brann': [['brann', 'I heard about your school. I am sorry.'], ['sela', 'Then don’t stand between me and the prize.']],
  'dara>nyx': [['nyx', 'Lifeguard. Forty-one rescues. I’ve read your file.'], ['dara', 'Then you know I don’t let go.']],
  'nyx>dara': [['dara', 'No running. No diving. No stealing.'], ['nyx', 'That’s my three favourite things.']],
  'kaia>rook': [['rook', 'A wooden staff. No moving parts at all?'], ['kaia', 'Only me.']],
  'rook>kaia': [['kaia', 'Your gauntlets are loud. You will hear nothing coming.'], ['rook', 'I will feel it. That is what the gauges are for.']],
  'sela>dara': [['dara', 'You’re the one whose school burned. The whole harbour saw the smoke.'], ['sela', 'Then the whole harbour can watch this.']],
  'kaia>brann': [['brann', 'You are looking for someone to lose to. I am told I am difficult to beat.'], ['kaia', 'Everyone says that. Please mean it.']],
}
const WIN_LINE = {
  juno: ['Lights out. Yours, not mine.', 'Too slow! Good hands, though.'],
  brann: ['Get up slowly. There is no hurry.', 'Cold, yes. You will live.'],
  sela: ['And that’s the encore.', 'You were off the beat.'],
  kaia: ['Not yet. Come back stronger.', 'Thank you. I almost worried.'],
  nyx: ['Check your pockets.', 'You never saw me. Literally.'],
  rook: ['Works as designed.', 'Noted. Left piston needs grease.'],
  dara: ['Breathe. You’re fine. Stay out of the deep end.', 'Tide’s in.'],
  tavi: ['And... rest.', 'You were rushing. Everyone rushes.'],
  voss: ['The house always collects.', 'You signed the waiver. Page nine.'],
  rig: ['...'],
}
export const winLine = id => WIN_LINE[id][Math.floor(Math.random() * WIN_LINE[id].length)]

const N = ''
/**
 * The lines before one ladder fight.
 * step: 'first' | 'rival' | 'nemesis' | 'bonus' | 'echo' | 'boss'. offer: this fight follows Voss's offer.
 */
export function sceneFor(me, step, rival, { first = false, offer = false } = {}) {
  const s = STORY[me]
  if (step === 'boss') return [[N, 'The lift only goes up. At the top: one chair, and the whole city under glass.'], ...s.boss, ['voss', 'Everything here is for sale. Except the last round. Come and take it.']]
  if (step === 'echo') return [
    [N, `${fighterById(NEMESIS[me]).name.split(' ')[0]} is slow getting up, and has something to say first.`],
    ...s.after,
    [N, 'One door left before the lift. The Circuit films every fight, and somebody has been building a copy.'],
    [me, 'That’s... my stance.'],
    [me + '*', 'I have watched all of it. I do not get tired, and I do not doubt.'],
  ]
  if (step === 'bonus') return [[N, 'Between fights the Circuit wheels out a sparring rig, to keep the crowd warm.'], [N, 'Twenty seconds on the clock. Wreck it before the bell for a bonus. It will not hit back.']]
  if (step === 'nemesis') return [[N, 'Second from the top. The name on the door is one you know.'], ...s.rival]
  const lines = SPECIAL[`${me}>${rival}`] || [[rival, CHALLENGE[rival]], [me, REPLY[me]]]
  if (first) return [...s.start.map(t => [N, t]), ...lines]
  if (offer) return [...s.offer, ...lines]
  return lines
}

/** Every line of the story, for the tests: [where, speaker, text]. */
export function allLines() {
  const out = []
  for (const [id, s] of Object.entries(STORY)) {
    s.start.forEach(t => out.push([id + ' start', '', t]))
    for (const k of ['offer', 'rival', 'after', 'boss', 'end']) for (const [who, t] of s[k]) out.push([`${id} ${k}`, who, t])
  }
  for (const [k, lines] of Object.entries(SPECIAL)) for (const [who, t] of lines) out.push([k, who, t])
  for (const [k, t] of Object.entries(CHALLENGE)) out.push(['challenge', k, t])
  for (const [k, t] of Object.entries(REPLY)) out.push(['reply', k, t])
  return out
}
export const nameOf = id => fighterById(id).name
