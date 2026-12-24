// The arcade ladder's story, told in a few short lines between fights. All of it is original.
import { fighterById } from './fighters.js'

export const STORY = {
  juno: { start: 'The Circuit shut off the lights on Juno’s block to power its arena. She plans to take them back, one round at a time.', end: [['juno', 'Lights. Every single window.'], ['juno', 'I’m taking the long way home, just to look at it.']] },
  brann: { start: 'The harbour is closing and the dockers need money. Brann has one thing left to sell: nobody can move him.', end: [['brann', 'The docks stay open another year.'], ['brann', 'Good. I have a shift on Monday.']] },
  sela: { start: 'Sela’s dance school burned down the week she turned the Circuit away. She doubts that was an accident.', end: [['sela', 'Sprung maple. The new floor is perfect.'], ['sela', 'First class is free. Bring water.']] },
  kaia: { start: 'Kaia’s teacher left one instruction: lose to someone worth losing to. So far she can’t find anyone.', end: [['kaia', 'Still unbeaten. My teacher would be furious.'], ['kaia', 'So I took a student. We’ll learn it together.']] },
  nyx: { start: 'Somebody in the Circuit buys and sells secrets. Nyx intends to steal every one of them back.', end: [['nyx', 'One ledger, four hundred names.'], ['nyx', 'It goes to the morning paper. I was never here.']] },
  rook: { start: 'The Circuit copied Rook’s piston design without asking. He has come to demonstrate the original.', end: [['rook', 'A fair licence, signed in ink.'], ['rook', 'I’m framing the first payment.']] },
}

// What a rival says on sight, and how each fighter answers.
const CHALLENGE = {
  juno: 'Blink and you’ll miss it. So don’t blink.',
  brann: 'You can walk away now. I will not mind.',
  sela: 'Keep up. The music won’t wait for you.',
  kaia: 'Please be the one who can beat me.',
  nyx: 'I already know how this ends. I read it somewhere.',
  rook: 'Hold still. These gauntlets are still under test.',
}
const REPLY = {
  juno: 'Talk faster. I’ve got a block to light up.',
  brann: 'Hm. No.',
  sela: 'Lead or follow. Either way you’re on the floor.',
  kaia: 'Show me something my teacher didn’t.',
  nyx: 'Tell me who’s paying you, and I’ll go easy.',
  rook: 'Fine. Field test number forty-one.',
}
const SPECIAL = {
  'juno>rook': [['rook', 'Your wraps are frayed, Reyes. Let me fix them after.'], ['juno', 'After what? After you lose?']],
  'rook>juno': [['juno', 'Old man! You came out of the workshop!'], ['rook', 'They took my design. I want a word, loudly.']],
  'brann>sela': [['sela', 'Big man. Can you dance?'], ['brann', 'I can stand. It has been enough.']],
  'sela>brann': [['brann', 'I heard about your school. I am sorry.'], ['sela', 'Then don’t stand between me and the prize.']],
  'kaia>nyx': [['nyx', 'Your teacher isn’t gone, you know. I have the letters.'], ['kaia', 'Then you’ll give them to me. Politely or not.']],
  'nyx>kaia': [['kaia', 'You took something from my teacher’s house.'], ['nyx', 'Borrowed. Win, and I might remember where.']],
}
const WIN_LINE = {
  juno: ['Lights out. Yours, not mine.', 'Too slow! Good hands, though.'],
  brann: ['Get up slowly. There is no hurry.', 'Cold, yes. You will live.'],
  sela: ['And that’s the encore.', 'You were off the beat.'],
  kaia: ['Not yet. Come back stronger.', 'Thank you. I almost worried.'],
  nyx: ['Check your pockets.', 'You never saw me. Literally.'],
  rook: ['Works as designed.', 'Noted. Left piston needs grease.'],
  voss: ['The house always collects.', 'You signed the waiver. Page nine.'],
}
export const winLine = id => WIN_LINE[id][Math.floor(Math.random() * WIN_LINE[id].length)]

const NARRATOR = ''
/** The lines before one ladder fight, as [speaker id or '', text]. */
export function sceneFor(me, rung, rival, echo) {
  const name = fighterById(me).name
  if (rival === 'voss') return [
    [NARRATOR, 'The lift only goes up. At the top, one chair, and the whole city under glass.'],
    ['voss', `${name}. You’ve cost me a great deal of money.`],
    [me, { juno: 'Turn the lights back on.', brann: 'The harbour. You will leave it open.', sela: 'Did you burn my school?', kaia: 'Are you the one I’ve been looking for?', nyx: 'I’ve read your ledger. Page one is my favourite.', rook: 'You owe me for a piston.' }[me]],
    ['voss', 'Everything here is for sale. Except the last round. Come and take it.'],
  ]
  if (echo) return [
    [NARRATOR, 'The Circuit films every fight. Somewhere, somebody has been building a copy.'],
    [me, 'That’s... my stance.'],
    [me + '*', 'I have watched all of it. I do not get tired, and I do not doubt.'],
  ]
  const lines = SPECIAL[`${me}>${rival}`] || [[rival, CHALLENGE[rival]], [me, REPLY[me]]]
  if (rung === 0) return [[NARRATOR, STORY[me].start], ...lines]
  if (rung === 3) return [[NARRATOR, 'Halfway up. Somewhere above, a man named Voss has started to take an interest.'], ...lines]
  return lines
}
