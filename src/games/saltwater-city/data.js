// Vehicles, weapons, clothes and the radio.
export const VEHICLES = {
  sedan:  { name: 'Corvina',       top: 34, accel: 11, grip: 7.5, turn: 2.2, hp: 100, mass: 1.2, len: 4.6, wid: 2.0, seat: 0.9 },
  coupe:  { name: 'Vantara GT',    top: 48, accel: 18, grip: 9,   turn: 2.5, hp: 90,  mass: 1.1, len: 4.4, wid: 2.05 },
  muscle: { name: 'Brawler 71',    top: 43, accel: 17, grip: 6,   turn: 2.2, hp: 120, mass: 1.4, len: 4.9, wid: 2.1 },
  van:    { name: 'Hauler',        top: 29, accel: 8,  grip: 7,   turn: 1.9, hp: 160, mass: 2.0, len: 5.2, wid: 2.2 },
  pickup: { name: 'Mule',          top: 33, accel: 10, grip: 7,   turn: 2.0, hp: 140, mass: 1.7, len: 5.1, wid: 2.15 },
  taxi:   { name: 'Saltwater Cab', top: 34, accel: 11, grip: 7.5, turn: 2.2, hp: 110, mass: 1.2, len: 4.6, wid: 2.0 },
  police: { name: 'Interceptor',   top: 42, accel: 15, grip: 8.5, turn: 2.4, hp: 130, mass: 1.5, len: 4.7, wid: 2.05 },
  bike:   { name: 'Stingray 600',  top: 50, accel: 21, grip: 10,  turn: 2.9, hp: 70,  mass: 0.5, len: 2.3, wid: 0.9 },
  armored:{ name: 'Cash Box',      top: 28, accel: 7,  grip: 8,   turn: 1.8, hp: 420, mass: 4.0, len: 5.6, wid: 2.4 },
}
export const PAINTS = [0xb23a32, 0x2d5f9a, 0x1d1f24, 0xd9d9d6, 0x7b838c, 0x2f7d5b, 0xd08a2e, 0x6b3f7c, 0x1f8b91, 0xc7b79a]

export const WEAPONS = {
  fist:    { name: 'Fists',    melee: true, dmg: 16, rate: 0.36, range: 1.7 },
  bat:     { name: 'Bat',      melee: true, dmg: 34, rate: 0.55, range: 2.2, price: 120 },
  pistol:  { name: '9mm',      dmg: 24, rate: 0.3,  range: 55,  spread: 0.015, price: 450,  ammo: 48,  ammoPrice: 80 },
  smg:     { name: 'SMG',      dmg: 14, rate: 0.085, range: 45, spread: 0.05,  price: 2200, ammo: 150, ammoPrice: 180, auto: true },
  shotgun: { name: 'Shotgun',  dmg: 13, rate: 0.75, range: 22,  spread: 0.1,   price: 1800, ammo: 24,  ammoPrice: 140, pellets: 7 },
  rifle:   { name: 'Rifle',    dmg: 34, rate: 0.14, range: 90,  spread: 0.018, price: 6500, ammo: 120, ammoPrice: 350, auto: true },
  rocket:  { name: 'Launcher', dmg: 220, rate: 1.2, range: 120, spread: 0,     price: 18000, ammo: 6,  ammoPrice: 1500, rocket: true },
}
export const WEAPON_ORDER = Object.keys(WEAPONS)

export const SKINS = [0xf1c9a5, 0xd9a273, 0xb5784a, 0x8a5533, 0x5c3820]
export const HAIRS = [0x1b1411, 0x3a2414, 0x7a4a22, 0xc9a356, 0x9a9a9e, 0xa8312c]
export const SHIRTS = [0xe8e4da, 0x2b2f38, 0xc4453b, 0x3770a8, 0x3f8a62, 0xe0a33a, 0xe36f9a, 0x6f5aa8, 0x59c2c2, 0xf2f2f2]
export const PANTS = [0x26314a, 0x1d1d22, 0x6b5a45, 0x444a52, 0x8a8578]
export const OUTFITS = [
  { id: 'street', name: 'Street clothes', price: 0,    shirt: 0x2e8f8a, pants: 0x26314a },
  { id: 'black',  name: 'All black',      price: 600,  shirt: 0x15161b, pants: 0x101014 },
  { id: 'tour',   name: 'Tourist shirt',  price: 900,  shirt: 0xe8603c, pants: 0xc9bb98 },
  { id: 'suit',   name: 'Funeral suit',   price: 4000, shirt: 0x262b36, pants: 0x262b36 },
  { id: 'gold',   name: 'Bad taste gold', price: 25000, shirt: 0xd9ad34, pants: 0xf0ece2 },
]

const arp = (a, b, c, d) => [a, b, c, b].join(' ') + ' ' + [a, b, c, d].join(' ')
export const STATIONS = [
  { name: 'Tide 88 · synth', dj: 'Lux Marlowe',
    song: { bpm: 108, bars: 4, tracks: [
      { wave: 'sawtooth', volume: 0.07, decay: 0.22, filter: 900, notes: 'A2 - A2 A2 - A2 A2 - A2 - A2 A2 - A2 G2 - F2 - F2 F2 - F2 F2 - F2 - F2 F2 - F2 E2 - C3 - C3 C3 - C3 C3 - C3 - C3 C3 - C3 B2 - G2 - G2 G2 - G2 G2 - G2 - G2 G2 - B2 D3 -' },
      { wave: 'triangle', volume: 0.08, decay: 0.3, notes: [arp('A4', 'C5', 'E5', 'A5'), arp('F4', 'A4', 'C5', 'F5'), arp('C5', 'E5', 'G5', 'C6'), arp('G4', 'B4', 'D5', 'G5')].join(' ') },
    ], drums: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.' } },
    lines: ['Tide 88, music for driving away from your problems.', 'That one goes out to everyone parked outside an ex’s house. Go home, Kyle.', 'Traffic on Harbor Drive is backed up due to a man on fire. He says he’s fine.'] },
  { name: 'Low Harbor · slow', dj: 'Uncle Bisco',
    song: { bpm: 76, bars: 4, tracks: [
      { wave: 'sine', volume: 0.16, decay: 0.7, notes: 'D2 - - - - - - A2 - - D2 - - - - - G2 - - - - - - D3 - - G2 - - - - - C2 - - - - - - G2 - - C2 - - - - - A1 - - - - - - E2 - - A2 - - G2 - -' },
      { wave: 'triangle', volume: 0.06, decay: 0.9, attack: 0.04, notes: 'F4+A4+C5 - - - - - - - - - - - - - - - F4+A#4+D5 - - - - - - - - - - - - - - - E4+G4+B4 - - - - - - - - - - - - - - - C#4+E4+G4 - - - - - - - - - - - - - - -' },
    ], drums: { kick: 'x.........x.....', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.' } },
    lines: ['Low Harbor. Slow down, the debt collectors will wait.', 'Young people ask me what this city was like before the condos. Cheaper. It smelled worse.', 'My doctor says no more fried fish. My doctor can swim.'] },
  { name: 'KRSH · loud', dj: 'Dirtbag Deb',
    song: { bpm: 142, bars: 2, tracks: [
      { wave: 'square', volume: 0.05, decay: 0.16, filter: 1600, notes: 'E2 E2 - E2 G2 - E2 - A2 - G2 - E2 E2 D2 - E2 E2 - E2 G2 - E2 - B2 - A#2 - A2 - G2 -' },
      { wave: 'sawtooth', volume: 0.035, decay: 0.3, filter: 2400, notes: 'E4+B4 - - - - - - - G4+D5 - - - A4+E5 - - - E4+B4 - - - - - - - D4+A4 - - - C4+G4 - - -' },
    ], drums: { kick: 'x.x...x.x.x...x.', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.' } },
    lines: ['KRSH! If your neighbours can’t hear this, fix your life!', 'Free tickets to the ninth caller who is not currently wanted by police.', 'Deb here. I have been awake since Tuesday. Which Tuesday? Great question.'] },
  { name: 'WSLT · talk', dj: 'Chip Harrow',
    song: { bpm: 60, bars: 2, tracks: [{ wave: 'sine', volume: 0.05, decay: 1.4, attack: 0.2, notes: 'C3+G3 - - - - - - - - - - - - - - - A#2+F3 - - - - - - - - - - - - - - -' }] },
    lines: [
      'Is the ocean too woke? Our panel of three angry dentists weighs in.',
      'Vale Shores: luxury living where somebody else used to live.',
      'This hour is brought to you by Payday Now. Borrow a hundred, owe us your grandchildren.',
      'Police report a record low in reported police misconduct after abolishing the report form.',
      'Caller, I respect your opinion, which is why I’ve muted it.',
      'Ask your doctor about Placidol. Side effects include agreeing with things.',
      'St. Brine Hospital now offers ambulance rides on a convenient monthly plan.',
    ] },
]
export const CHASE_SONG = { bpm: 150, bars: 2, tracks: [
  { wave: 'sawtooth', volume: 0.08, decay: 0.14, filter: 1100, notes: 'D2 D2 D3 D2 D2 F2 D2 D2 D2 D2 D3 D2 C3 A2 G2 F2 D2 D2 D3 D2 D2 F2 D2 D2 G#2 G#2 G2 G2 F2 F2 E2 E2' },
  { wave: 'square', volume: 0.03, decay: 0.1, notes: 'D4 - - A4 - - F4 - D4 - - A4 - - C5 -' },
], drums: { kick: 'x..x..x.x..x..x.', snare: '....x.......x...', hat: 'xxxxxxxxxxxxxxxx' } }
