// The tour's story: who speaks before each page, and what the results screen says after it. Plain data.
// The notebook's doodles wake at night. The Editor, a red pen, wants a fair copy by morning with nothing in the margins.

export const CAST = {
  blot: { name: 'Blot', color: '#5b7cff', shape: 'drop' },
  foe: { name: 'Red-inked scribble', color: '#ff6b5e', angry: true },
  staples: { name: 'Sir Staples', color: '#e8503a', angry: true },
  head: { name: 'The Headmaster', color: '#f4f7ff', angry: true },
  thud: { name: 'Foreman Thud', color: '#ffb020', angry: true },
  king: { name: 'The Smudge King', color: '#b48cff', angry: true },
  friend: { name: 'The Smudge King', color: '#b48cff' },
  shred: { name: 'The Shredder', color: '#9fb0c8', angry: true },
  copy: { name: 'Fair Copy', color: '#f4f7ff', angry: true },
  editor: { name: 'The Editor', color: '#ff3b4e', angry: true },
}

// One entry per tour page, in order. intro: [who, line]. outro: shown when the page is cleared.
export const STORY = [
  { intro: [
    ['blot', 'Psst. New doodle. Yes, you, in the margin. I\'m Blot. I\'ve lived in this notebook since page one.'],
    ['blot', 'Bad night to be drawn. The Editor wants a fair copy by morning, and to him we are all stray marks.'],
    ['blot', 'His scribbles are coming to rub you out. Hit them first, and grab whatever lands on the desk.'],
  ] },
  { intro: [
    ['blot', 'Not bad, Nib. I\'m calling you Nib. Next come the rulers, to keep you inside the lines.'],
    ['blot', 'Hold down to guard. Guard at the very last moment and they stagger. Then hit back.'],
  ] },
  { intro: [
    ['staples', 'HALT. By order of the Editor, this page is to be fastened shut. With you inside it.'],
    ['blot', 'Sir Staples. When he rears back, a fan of staples follows. Jump it or guard, then get in close.'],
  ], outro: 'Sir Staples is bent out of shape. Above the desk, chalk dust is falling. The Editor\'s school is in session.' },
  { intro: [
    ['blot', 'The Chalkboard. The Headmaster drills doodles here until they stand in straight lines.'],
    ['blot', 'Careful where you stand. Chalk ledges crumble, and the eraser sweeps the whole board.'],
  ] },
  { intro: [
    ['foe', 'You\'re late for detention. One hundred lines: "I will not exist in the margins."'],
    ['blot', 'They were doodles like us once, Nib. The red ink does that. Knock it out of them.'],
  ] },
  { intro: [
    ['head', 'A stray mark, in MY classroom? Stand up straight. I shall correct you personally.'],
    ['blot', 'He charges behind that pencil. Jump it, or parry it. He is wide open when he stops.'],
  ], outro: 'School is out. Pinned to the back of the board is a plan: the whole notebook, redrawn as a grid.' },
  { intro: [
    ['blot', 'The Blueprint. Foreman Thud is ruling the notebook into little boxes. One box per approved thought.'],
    ['blot', 'Mind the wrecking ball. It doesn\'t care whose side you are on, so let it hit them.'],
  ] },
  { intro: [
    ['blot', 'Higher. Knock a body into a wall and it crunches. Knock it into its friends and they all go down.'],
  ] },
  { intro: [
    ['thud', 'You\'re not on the plans, pal. Anything not on the plans gets flattened.'],
    ['blot', 'When he jumps he lands like a dropped dictionary. Be in the air when he comes down.'],
  ], outro: 'Thud\'s grid is a scribble again. The roof door is open, and someone up there is laughing.' },
  { intro: [
    ['blot', 'The Rooftops. The last page before the back cover. Hold on when the wind gusts.'],
    ['blot', 'The Smudge King rules up here. He was a doodle once. A good one. I was drawn next to him.'],
  ] },
  { intro: [
    ['blot', 'He made a deal, Nib. He smears the rest of us, and the Editor leaves him on the page.'],
  ] },
  { intro: [
    ['king', 'Blot\'s new pet. Do you know what the red pen does to things like us? I do. So I chose the winning side.'],
    ['blot', 'He vanishes and comes back behind you. Watch for the puff of ink, and turn around.'],
  ], outro: 'The crown rolls to your feet. "He keeps the struck pages in the Library," says the King, very small now. "All of them."' },
  { intro: [
    ['blot', 'The Midnight Library. Every page the Editor ever tore out waits here for the Shredder.'],
    ['blot', 'Books fall from the top shelves. Look for the warning light and step aside.'],
  ] },
  { intro: [
    ['blot', 'Hear that grinding? Feeding time. We are nearly out of pages, Nib.'],
  ] },
  { intro: [
    ['shred', 'PAGE. FOUND. STRAY. MARK. FEED. ME.'],
    ['blot', 'When it spins it drags you in, then spits paper every way at once. Run from the spin, then guard or jump.'],
  ], outro: 'The Shredder jams for good, and the struck pages flutter free. Under it, still warm: the door to a printing press.' },
  { intro: [
    ['blot', 'The Print Works. This is the fair copy, Nib. A notebook with nothing in the margins. Thousands of them.'],
    ['blot', 'The belts carry you along. And get out from under the press when its lamp turns red.'],
  ] },
  { intro: [
    ['blot', 'New inks down here: glue, rubber bands, a highlighter that cuts straight through a crowd. Use everything.'],
  ] },
  { intro: [
    ['copy', 'I am you, corrected. No smudges. No wobbly lines. No margins.'],
    ['blot', 'It knows every move you know, and it prints more of itself. So do something you have never done.'],
  ], outro: 'Your copy crumples. Behind the press is a door of pure white. Blot goes quiet. "That is his page," he says.' },
  { intro: [
    ['blot', 'The Blank Page. Nothing here stays drawn unless he allows it. The ground comes and goes. Keep moving.'],
    ['blot', 'A thin red line means a strike-through is coming. Do not be standing on it.'],
  ] },
  { intro: [
    ['friend', 'Room for one more? I have smeared enough doodles. Let me smear something red for once.'],
    ['blot', 'He came. Nib, he came!'],
  ] },
  { intro: [
    ['editor', 'A doodle. In the margins of MY notebook. With an entourage. See me after class.'],
    ['editor', 'No. Better. I will simply strike you out.'],
    ['blot', 'Everything we have seen, he does all of it. Hit him every time he stops to correct something.'],
  ], outro: 'The red pen snaps. Its cap rolls off the edge of the page and is never seen again.' },
]

// After the last page.
export const ENDING = [
  'Morning. A hand opens the notebook, and stops.',
  'Every margin is full: a king, a blot, one very bent staple, and you.',
  'The hand picks up a pencil, thinks for a moment, and draws you a tiny crown.',
]
