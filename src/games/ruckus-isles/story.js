// The Isle Tour's story: what is said before and after each match. Pure text, no drawing.
// Who speaks: 'n' is the narrator, 'you' is whoever the player chose, anything else is a fighter's id.

export const ACTS = [
  { from: 0, name: 'Act one', title: 'The qualifiers' },
  { from: 5, name: 'Act two', title: 'The Ruckus' },
  { from: 10, name: 'Act three', title: 'The Hush' },
]
export const actOf = round => ACTS.reduce((a, b) => b.from <= round ? b : a)

/** What each fighter says walking on, and walking off a winner. */
export const VOICE = {
  tamsin: ['Special delivery. Sign here.', 'Delivered. On time, as always.'],
  gruff: ['Hrm. Gently, then.', 'Moss grows. Rocks win.'],
  zibby: ['Boots wound, springs sprung. Go!', 'Boing! Did you see that? I barely saw that!'],
  ember: ['Let us warm things up.', 'Still lit.'],
  marrow: ['All claws on deck.', 'And that is the tide going out.'],
  volt: ['Charge at one hundred percent.', 'Forecast: clear.'],
  juniper: ['I know a shortcut. It goes through you.', 'X marks the spot.'],
  bulwark: ['Stand back. Hot metal.', 'Hammered flat.'],
  inkwell: ['Hold still, this is my good brush.', 'A masterpiece. I shall sign it.'],
  rook: ['By stone and river, stand ready.', 'The river always wins.'],
  nim: ['Shall we dance?', 'You stepped on your own feet, not mine.'],
  kestra: ['Careful. I am sharp today.', 'Not a scratch on the glass.'],
  hobb: ['Clocked in. Let us get this shifted.', 'Job done. Tea.'],
  orla: ['Never mind the bees. Mind me.', 'Sweet.'],
  tock: ['A-one, a-two...', 'And that was the encore.'],
  fennel: ['I have headbutted bigger.', 'Top of the heap. As usual.'],
  bracken: ['Steady breath. Steady hand.', 'Right where I aimed.'],
  linnet: ['Catch me first!', 'Too slow! Again?'],
  vesper: ['The stars said you would come.', 'As written.'],
}

// One entry per tour match, in order. before: lines shown ahead of the fight. after: one line on the results screen when you win.
export const STORY = [
  {
    before: [
      ['n', 'The Ruckus Isles float on noise. While the seven bells ring, the islands stay up in the sky.'],
      ['n', 'Every seven years the bells fall quiet, and the isles must find a champion loud enough to wake them. The choosing is called the Ruckus.'],
      ['zibby', 'Entry desk! That is me. Rule one: last one on the island wins. Rule two: there is no rule two. Ready?'],
      ['you', 0],
    ],
    after: ['zibby', 'Ow. Ha! You are in. I am keeping score for you from now on, whether you like it or not.'],
  },
  {
    before: [
      ['n', 'Gullwind Harbor. Every challenger pays the dock toll, and Captain Marrow collects it in person.'],
      ['marrow', 'The toll is one good fight. Pay up, or swim.'],
    ],
    after: ['marrow', 'Paid in full. I have not been hit like that since the squid. I am sailing with you.'],
  },
  {
    before: [
      ['n', 'Back at Keystone Meadow, two old friends stand guard over the first bell.'],
      ['gruff', 'Bell has been humming flat. Do not like it.'],
      ['ember', 'He worries. I burn things. Between us you will have a lovely afternoon.'],
    ],
    after: ['gruff', 'Good noise. The bell liked that.'],
  },
  {
    before: [
      ['n', 'Ember wants a rematch at home, at Cinder Forge, where the floor spits fire.'],
      ['ember', 'No moss-back to hide behind this time. Mind the vents. Or do not!'],
    ],
    after: ['ember', 'Put out! Me! Go on, then. Take a little of my light. It is getting dark up north.'],
  },
  {
    before: [
      ['n', 'Frostbell Spire. A weather drone has circled the bell tower for days, throwing sparks at anyone who climbs.'],
      ['volt', 'Alert. Bell frequency dropping. Cause unknown. Threat detected: you.'],
    ],
    after: ['volt', 'Recalculating. You are not the fault. You may be the fix. Request: join.'],
  },
  {
    before: [
      ['n', 'The qualifiers are over. The Ruckus proper begins: no rests, bigger crowds, and everyone you beat wants another go.'],
      ['tamsin', 'Courier rule: first to arrive wins. I am always first.'],
      ['zibby', 'No hard feelings! Some hard hits.'],
    ],
    after: ['tamsin', 'Second. I have never been second. I am going to think about that the whole flight home.'],
  },
  {
    before: [
      ['inkwell', 'Hold that pose. I am painting the champion poster, and so far it is not you.'],
      ['rook', 'I am sworn to the Great Bell. Nobody rings it who cannot get past me.'],
    ],
    after: ['rook', 'You pass. But hear me: the Great Bell has not answered my watch in a month.'],
  },
  {
    before: [
      ['n', 'Something is wrong at Cinder Forge. Where a bell goes quiet a silence seeps in, and the islanders call it the Hush.'],
      ['n', 'Whatever the Hush touches swells up and forgets itself.'],
      ['gruff', 'TOO QUIET. MAKE IT LOUD.'],
    ],
    after: ['gruff', 'Hrm. Small again. Thank you. It was so quiet in there I could not hear me.'],
  },
  {
    before: [
      ['bulwark', 'I cast those seven bells. If they are failing, the fault is in the champion, not the bronze. Show me you are worth the metal.'],
      ['juniper', 'I have mapped every isle. Two of them dropped a full fathom this year. Sorry. We have to be sure about you.'],
    ],
    after: ['bulwark', 'Sound as a bell. Sounder than mine, I fear. Go and ring it.'],
  },
  {
    before: [
      ['n', 'The final. By tradition the champion\'s own friends stand in the way: nobody rings the Great Bell as a favour.'],
      ['marrow', 'No holding back, now. The whole sky is listening.'],
      ['you', 0],
    ],
    after: ['n', 'Champion of the Isles! You climb the spire and haul on the great rope. The bell swings... and makes no sound at all.'],
  },
  {
    before: [
      ['n', 'The Great Bell is silent. Across the cloud sea the isles are sinking, slowly, and grey echoes of fighters have begun to walk out of the fog.'],
      ['orla', 'My bees have stopped humming. Do you know how wrong that is?'],
      ['hobb', 'The docks are a foot lower than they were last night. I am in a mood. Come here.'],
    ],
    after: ['orla', 'There. One of them buzzed. Whatever you are doing, do it louder.'],
  },
  {
    before: [
      ['tock', 'I keep the beat that keeps Tickworks turning. Lose the beat, lose the isle. Can you keep time?'],
      ['kestra', 'Everything I make shatters when the bells are wrong. So. Let us see whether you ring true.'],
    ],
    after: ['tock', 'In time! In TIME! Take the beat north, to Bare Summit. The first bell ever rung is buried there.'],
  },
  {
    before: [
      ['n', 'Three Bells. The fog parts, and three grey figures step out wearing faces you know.'],
      ['n', 'Echoes hit like the real thing, but there is nothing inside them. One good knock and they come apart.'],
    ],
    after: ['n', 'The echoes burst like soap bubbles. For a moment, far away, a bell answers.'],
  },
  {
    before: [
      ['vesper', 'I have watched the sky over Bare Summit for forty years. The Hush is no monster. It is what is left when nobody makes any noise.'],
      ['bracken', 'Then the cure is a ruckus. Good. One last test of your aim, champion.'],
      ['linnet', 'And your legs!'],
    ],
    after: ['vesper', 'The stars over the summit just flickered. It heard you. Go.'],
  },
  {
    before: [
      ['n', 'The path to Bare Summit belongs to Fennel, and Fennel does not share. But you are not climbing alone.'],
      ['ally', 'Told you I was keeping an eye on you. Budge up, there is room for two.'],
      ['fennel', 'My mountain. If the sky is going to be saved from the top of it, I want to see who is doing the saving.'],
    ],
    after: ['fennel', 'Fine. FINE. I will carry the rope. The summit is this way.'],
  },
  {
    before: [
      ['n', 'Bare Summit. The oldest bell lies half buried in the grass, and in front of it stands the Hush.'],
      ['n', 'It has borrowed a shape: yours, grown huge, grey, and perfectly silent.'],
      ['you', 0],
    ],
    after: ['n', 'The isles ring again.'],
    ending: [
      ['n', 'The Hush breaks into a thousand small sounds: a laugh, a splash, a drumbeat, a cheer.'],
      ['n', 'Nobody rings the old bell. Nobody has to. Every fighter you met has followed you up the mountain, and they are all shouting at once.'],
      ['n', 'One by one, across the cloud sea, seven bells answer. The isles rise. The Ruckus goes on.'],
      ['you', 1],
    ],
  },
]
