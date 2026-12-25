const loop = (bpm, bass, lead, drums, wave = 'triangle') => ({ bpm, bars: 2, tracks: [
  { wave: 'triangle', volume: 0.13, decay: 0.22, notes: bass },
  { wave, volume: 0.045, decay: 0.16, filter: 2600, notes: lead },
], drums })

export const SONGS = {
  menu: loop(96, 'D2 - - A2 - - D3 - A#1 - - F2 - - A#2 - C2 - - G2 - - C3 - A1 - - E2 - - A2 -', 'F4 - A4 - - - D5 - - - C5 - A4 - - - G4 - - - E4 - - - A4 - - - - - - -', { kick: 'x.......x.......', hat: '....x.......x...' }),
  desk: loop(132, 'E2 - E2 E3 - E2 G2 - A2 - A2 A3 - G2 D2 - E2 - E2 E3 - E2 G2 - C2 - C3 - D2 - B1 -', 'B4 - - E5 - - D5 - - - B4 - G4 - A4 - B4 - - E5 - - G5 - F#5 - E5 - D5 - - -', { kick: 'x..x..x.x..x....', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.' }, 'square'),
  chalk: loop(124, 'A1 - A2 - E2 - A2 - F2 - F3 - C3 - F2 - G1 - G2 - D2 - G2 - E2 - E3 - G#2 - B2 -', 'A4 C5 E5 - - - C5 - A4 - - - - - - - B4 D5 G5 - - - D5 - G#4 - B4 - E5 - - -', { kick: 'x.......x.x.....', snare: '....x.......x...', hat: '..x...x...x...x.' }),
  blueprint: loop(140, 'C2 C2 - C3 - - C2 - D#2 - D#3 - F2 - G2 - C2 C2 - C3 - - C2 - A#1 - A#2 - G1 - B1 -', 'G4 - - - C5 - D#5 - - - D5 - C5 - - - G5 - - - F5 - D#5 - D5 - - - - - - -', { kick: 'x...x...x...x...', snare: '....x.......x..x', hat: 'xxx.xxx.xxx.xxx.' }, 'sawtooth'),
  library: loop(108, 'D2 - A2 - D3 - A2 - A#1 - F2 - A#2 - F2 - G1 - D2 - G2 - D2 - A1 - E2 - C#3 - E2 -', 'D5 - - - F5 - E5 - D5 - - - A4 - - - G4 - A#4 - D5 - - - C#5 - - - A4 - - -', { kick: 'x.......x..x....', snare: '....x.......x...', hat: '..x...x...x...x.' }),
  press: loop(136, 'G1 G2 G1 G2 - G1 A#1 - C2 C3 C2 C3 - C2 D2 - D#2 D#3 D#2 D#3 - D#2 F2 - D2 D3 D2 D3 - D2 F#2 -', 'D5 - - G5 - - A#5 - A5 - G5 - - - D5 - D#5 - - G5 - - C6 - A#5 - A5 - F#5 - D5 -', { kick: 'x.x.x.x.x.x.x.x.', snare: '....x.......x.x.', hat: 'x.xxx.xxx.xxx.xx' }, 'sawtooth'),
  blank: loop(150, 'B1 - B2 B1 - B2 - B1 G1 - G2 G1 - G2 - G1 A1 - A2 A1 - A2 - A1 F#1 - F#2 F#1 - A#1 - C#2', 'F#5 - - B5 - - D6 - C#6 - - - A5 - - - G5 - - B5 - - E6 - D6 - C#6 - A#5 - F#5 -', { kick: 'x..x..x.x..x..x.', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.' }, 'square'),
  roof: loop(128, 'F2 - - F3 - F2 - - D#2 - - D#3 - D#2 - - C#2 - - C#3 - C#2 - - D#2 - - G2 - - A#2 -', 'C5 - F5 - G5 - G#5 - G5 - - - D#5 - - - C#5 - F5 - G#5 - - - G5 - D#5 - - - - -', { kick: 'x..x....x..x....', snare: '....x.......x...', hat: 'x.x.x.xxx.x.x.xx' }, 'square'),
}
