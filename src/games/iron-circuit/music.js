// Original loops, one per arena and one for the menu, and the fight's sound effects.
const R = (s, n) => Array(n).fill(s).join(' ')

export const SONGS = {
  menu: { bpm: 96, bars: 4, tracks: [
    { wave: 'sawtooth', volume: 0.07, decay: 0.32, filter: 900, notes: `D2 - - D2 - - D3 - ${R('D2 - - D2 - - A2 -', 1)} A#1 - - A#1 - - A#2 - C2 - - C2 - - C3 -` },
    { wave: 'triangle', volume: 0.09, decay: 0.6, notes: 'D4 - - - F4 - - - A4 - - G4 - - F4 - E4 - - - - - - - - - - - - - - - D4 - - - F4 - - - A#4 - - A4 - - F4 - G4 - - - E4 - - - - - - - - - - -' },
  ], drums: { kick: 'x.......x.......', hat: '..x...x...x...x.', snare: '....x.......x...' } },
  summit: { bpm: 144, bars: 4, tracks: [
    { wave: 'sawtooth', volume: 0.1, decay: 0.14, filter: 950, notes: `${R('D2 D2 - D2 F2 - D2 -', 2)} ${R('A#1 A#1 - A#1 D2 - F2 -', 2)} ${R('G1 G1 - G1 A#1 - D2 -', 2)} ${R('A1 A1 - A1 C#2 - E2 -', 2)}` },
    { wave: 'square', volume: 0.05, decay: 0.34, filter: 2400, notes: 'D5 - - A4 - - F5 - E5 - - D5 - - - - A#4 - - F4 - - D5 - C5 - - A#4 - - - - G4 - - D5 - - A#4 - D5 - - G5 - - F5 - E5 - - - C#5 - E5 - - - A5 - G5 - E5 - C#5 -' },
  ], drums: { kick: 'x..x..x.x..x.x..', snare: '....x.......x..x', hat: 'x.x.xxx.x.x.xxx.' } },
  rooftop: { bpm: 132, bars: 4, tracks: [
    { wave: 'sawtooth', volume: 0.09, decay: 0.16, filter: 1100, notes: `${R('A1 A2 - A1 A2 - A1 G2', 2)} F1 F2 - F1 F2 - F1 E2 G1 G2 - G1 G2 - B1 D2` },
    { wave: 'square', volume: 0.05, decay: 0.22, filter: 2600, notes: 'A4 - C5 - E5 - - D5 - C5 - A4 - - - - G4 - A4 - C5 - - B4 - - G4 - E4 - - - F4 - A4 - C5 - - E5 - D5 - C5 - - - - D5 - - B4 - - G4 - A4 - B4 - D5 - E5 -' },
    { wave: 'triangle', volume: 0.07, decay: 0.12, notes: R('- - A3+C4+E4 - - - A3+C4+E4 -', 8) },
  ], drums: { kick: 'x...x...x...x.x.', snare: '....x.......x...', hat: 'x.x.x.x.x.x.xxx.' } },
  harbor: { bpm: 118, bars: 4, tracks: [
    { wave: 'sawtooth', volume: 0.09, decay: 0.22, filter: 800, notes: 'E2 - E2 - - E2 - G2 E2 - E2 - - B2 - A2 C2 - C2 - - C2 - E2 D2 - D2 - - A2 - F#2' },
    { wave: 'triangle', volume: 0.1, decay: 0.9, notes: 'B4 - - - - - E5 - - - - - D5 - - - B4 - - - - - - - G4 - - - A4 - - - C5 - - - - - G5 - - - - - E5 - - - F#5 - - - - - D5 - - - A4 - - -' },
    { wave: 'sine', volume: 0.06, decay: 0.2, notes: R('E5 - B4 - G4 - B4 -', 8) },
  ], drums: { kick: 'x.....x.x.......', snare: '....x.......x..x', hat: '..x...x...x...x.' } },
  garden: { bpm: 126, bars: 4, tracks: [
    { wave: 'triangle', volume: 0.17, decay: 0.2, notes: 'D2 - - D2 A2 - D2 - D2 - - D2 A2 - C3 - G2 - - G2 D3 - G2 - A2 - - A2 E3 - C#3 -' },
    { wave: 'square', volume: 0.045, decay: 0.2, filter: 3000, notes: 'D5 - E5 F#5 - A5 - - F#5 - E5 - D5 - - - A4 - B4 D5 - E5 - - F#5 - - - - - - - G5 - F#5 E5 - D5 - - B4 - D5 - E5 - - - A5 - G5 F#5 - E5 - - C#5 - E5 - D5 - - -' },
  ], drums: { kick: 'x..x..x.x..x..x.', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.' } },
  pier: { bpm: 122, bars: 4, tracks: [
    { wave: 'triangle', volume: 0.16, decay: 0.22, notes: 'F2 - - F2 C3 - F2 - A#1 - - A#1 F2 - A#2 - D2 - - D2 A2 - D2 - C2 - - C2 G2 - E2 -' },
    { wave: 'square', volume: 0.045, decay: 0.26, filter: 2800, notes: 'A4 - C5 - F5 - - E5 - C5 - - A4 - - - D5 - F5 - A#5 - - A5 - F5 - - D5 - - - F5 - - A5 - - G5 F5 - D5 - - A4 - - - E5 - G5 - C6 - - A#5 - G5 - E5 - C5 - -' },
    { wave: 'sine', volume: 0.07, decay: 0.14, notes: R('- - F4+A4 - - F4+A4 - -', 8) },
  ], drums: { kick: 'x..x..x...x.x...', snare: '....x.......x...', hat: 'x.xxx.x.x.xxx.x.' } },
  foundry: { bpm: 140, bars: 4, tracks: [
    { wave: 'sawtooth', volume: 0.1, decay: 0.12, filter: 700, notes: `${R('C2 C2 C3 C2 - C2 D#2 -', 4)} ${R('G#1 G#1 G#2 G#1 - G#1 C2 -', 2)} ${R('A#1 A#1 A#2 A#1 - A#1 D2 -', 2)}` },
    { wave: 'square', volume: 0.045, decay: 0.3, filter: 2000, notes: 'C4+G4 - - C4+G4 - - D#4+A#4 - - - - - - - - - C4+G4 - - C4+G4 - - F4+C5 - - - D#4+A#4 - - - - - G#3+D#4 - - G#3+D#4 - - C4+G4 - - - - - - - - - A#3+F4 - - A#3+F4 - - D4+A4 - D#4+A#4 - F4+C5 - G4+D5 -' },
  ], drums: { kick: 'x.x.x...x.x.x...', snare: '....x.......x.xx', hat: 'xxxxxxxxxxxxxxxx' } },
}

export function createSfx(audio) {
  const s = o => audio.synth(o)
  const element = {
    volt: () => { s({ type: 'square', from: 1800, to: 120, time: 0.14, volume: 0.1 }); s({ noise: 1, time: 0.12, volume: 0.25, filter: [8000, 2000], filterType: 'highpass' }) },
    frost: () => { for (let i = 0; i < 3; i++) s({ type: 'sine', from: 1900 + i * 640, to: 900 + i * 300, time: 0.22, volume: 0.09, delay: i * 0.025 }) },
    fire: () => s({ noise: 1, time: 0.4, volume: 0.4, attack: 0.03, filter: [2600, 250] }),
    wind: () => s({ noise: 1, time: 0.35, volume: 0.35, attack: 0.08, filter: [600, 3400], filterType: 'bandpass', q: 1.4 }),
    shade: () => { s({ type: 'sine', from: 520, to: 60, time: 0.3, volume: 0.25 }); s({ type: 'triangle', from: 785, to: 90, time: 0.3, volume: 0.15 }) },
    steam: () => { s({ type: 'square', from: 110, to: 45, time: 0.18, volume: 0.22 }); s({ noise: 1, time: 0.3, volume: 0.25, filter: [5000, 900], filterType: 'highpass' }) },
  }
  element.tide = () => { s({ noise: 1, time: 0.45, volume: 0.38, attack: 0.06, filter: [300, 2200], filterType: 'lowpass' }); s({ type: 'sine', from: 240, to: 90, time: 0.3, volume: 0.14 }) }
  element.beat = () => { s({ type: 'sine', from: 190, to: 55, time: 0.16, volume: 0.4 }); s({ noise: 1, time: 0.07, volume: 0.3, filter: 5200, filterType: 'highpass', delay: 0.08 }) }
  element.gold = () => { for (const [f, d] of [[988, 0], [1319, 0.03], [1976, 0.06]]) s({ type: 'triangle', from: f, time: 0.25, volume: 0.1, delay: d }); s({ noise: 1, time: 0.2, volume: 0.2, filter: [5000, 1200], filterType: 'highpass' }) }
  return {
    element: e => element[e] && element[e](),
    swing: (big, pan) => s({ noise: 1, time: big ? 0.18 : 0.11, volume: big ? 0.2 : 0.13, attack: 0.05, filter: big ? [500, 1900] : [900, 3000], filterType: 'bandpass', q: 1.6, pan }),
    hit(big, pan) { audio.play(big ? 'bighit' : 'hit', { volume: big ? 0.9 : 0.8, rate: 0.9 + Math.random() * 0.25, pan }) },
    block(pan) { s({ type: 'triangle', from: 260, to: 150, time: 0.09, volume: 0.3, pan }); s({ noise: 1, time: 0.05, volume: 0.25, filter: 4200, filterType: 'highpass', pan }) },
    ko() { audio.play('explode', { volume: 0.7 }); s({ type: 'sine', from: 90, to: 30, time: 1.2, volume: 0.6 }) },
    beat(n) { for (let i = 0; i < n; i++) s({ type: 'sine', from: 220 + n * 40, to: 70, time: 0.1, volume: 0.3, delay: i * 0.07 }) },
    parry() { for (const [f, v] of [[2093, 0.22], [3136, 0.14]]) s({ type: 'triangle', from: f, time: 0.3, volume: v }); s({ noise: 1, time: 0.05, volume: 0.3, filter: 6000, filterType: 'highpass' }) },
    cheer(size = 1) { s({ noise: 1, time: 0.9 + size * 0.5, volume: 0.06 + size * 0.05, attack: 0.25, filter: [900, 1500], filterType: 'bandpass', q: 0.7 }) },
    blip(rate = 1) { s({ type: 'square', from: 520 * rate, time: 0.035, volume: 0.05 }) },
    bell() { for (const [f, v] of [[880, 0.3], [1320, 0.18], [2210, 0.1]]) s({ type: 'sine', from: f, time: 0.7, volume: v }) },
  }
}
