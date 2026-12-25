// Music and effects, all made in code.
const SONGS = {
  menu: { bpm: 84, bars: 4, tracks: [
    { wave: 'triangle', volume: 0.11, decay: 0.9, notes: 'D3 - - - A3 - - - F3 - - - A3 - - - C3 - - - G3 - - - E3 - - - G3 - - - A#2 - - - F3 - - - D3 - - - F3 - - - A2 - - - E3 - - - C#3 - - - E3 - - -' },
    { wave: 'sine', volume: 0.08, decay: 0.7, notes: 'A4 - - F4 - - D4 - E4 - F4 - - - - - G4 - - E4 - - C4 - D4 - E4 - - - - - F4 - - D4 - - A#3 - C4 - D4 - - - - - E4 - - C#4 - - A3 - - - - - - - - -' },
  ], drums: {} },
  duel: { bpm: 126, bars: 4, tracks: [
    { wave: 'triangle', volume: 0.12, decay: 0.25, notes: 'D2 - D3 - D2 - A2 - D2 - D3 - C3 - A2 - A#1 - A#2 - A#1 - F2 - A#1 - A#2 - C3 - D3 - C2 - C3 - C2 - G2 - C2 - C3 - A#2 - G2 - A1 - A2 - A1 - E2 - A1 - A2 - G2 - E2 -' },
    { wave: 'square', volume: 0.035, decay: 0.18, filter: 2600, notes: 'D4 - F4 A4 - - F4 - D4 - A4 - G4 F4 E4 - D4 - F4 A#4 - - F4 - D4 - A#4 - A4 G4 F4 - E4 - G4 C5 - - G4 - E4 - C5 - A#4 A4 G4 - A4 - - E4 - - C#4 - E4 - G4 - F4 E4 C#4 -' },
  ], drums: { kick: 'x.......x.x.....', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.xx' } },
  boss: { bpm: 138, bars: 4, tracks: [
    { wave: 'sawtooth', volume: 0.055, decay: 0.2, filter: 1100, notes: 'E2 E2 - E2 - E2 G2 - E2 E2 - E2 - B2 A2 - C2 C2 - C2 - C2 E2 - C2 C2 - C2 - G2 F#2 - D2 D2 - D2 - D2 F#2 - D2 D2 - D2 - A2 G2 - B1 B1 - B1 - B1 D#2 - B1 - F#2 - B2 - D#3 -' },
    { wave: 'square', volume: 0.035, decay: 0.22, filter: 2400, notes: 'E4 - - G4 - - B4 - - - A4 - G4 - F#4 - E4 - - G4 - - C5 - - - B4 - A4 - G4 - F#4 - - A4 - - D5 - - - C5 - B4 - A4 - B4 - - - F#4 - - - D#4 - F#4 - B4 - - -' },
    { wave: 'sine', volume: 0.06, decay: 0.9, notes: 'B5 - - - - - - - G5 - - - - - - - C6 - - - - - - - G5 - - - - - - - A5 - - - - - - - F#5 - - - - - - - F#5 - - - - - - - D#5 - - - - - - -' },
  ], drums: { kick: 'x..x..x.x..x..x.', snare: '....x.......x..x', hat: 'xxx.xxx.xxx.xxxx' } },
  watch: { bpm: 108, bars: 2, tracks: [
    { wave: 'sawtooth', volume: 0.05, decay: 0.35, filter: 900, notes: 'E2 - E2 - - E2 G2 - E2 - E2 - - B2 A#2 - C2 - C2 - - C2 E2 - D2 - D2 - - D3 B2 -' },
    { wave: 'sine', volume: 0.07, decay: 0.8, notes: 'B4 - - - - - G4 - - - A4 - F#4 - - - E4 - - - - - G4 - - - F#4 - D4 - - -' },
  ], drums: { kick: 'x..x....x..x....', hat: '..x...x...x...x.' } },
}

export function createSound(audio) {
  const pan = x => (x == null ? 0 : (x / 1280) * 1.4 - 0.7)
  const s = (o, x) => audio.synth({ pan: pan(x), ...o })
  return {
    music(name) { audio.song(SONGS[name] || null) },
    draw() { s({ type: 'triangle', from: 110, to: 190, time: 0.2, volume: 0.07 }) },
    shoot(x, kind) { s({ type: 'triangle', from: 420, to: 90, time: 0.14, volume: 0.25 }, x); s({ noise: true, filter: 3200, time: 0.11, volume: 0.16 }, x); if (kind !== 'plain') s({ type: 'sine', from: 900, to: 1500, time: 0.16, volume: 0.1 }, x) },
    stick(x) { s({ type: 'square', from: 190, to: 70, time: 0.07, volume: 0.12 }, x); s({ noise: true, filter: 900, time: 0.07, volume: 0.15 }, x) },
    ping(x) { s({ type: 'sine', from: 1400, to: 900, time: 0.08, volume: 0.1 }, x) },
    leap(x) { s({ type: 'sine', from: 300, to: 620, time: 0.16, volume: 0.1 }, x); s({ noise: true, filter: 2200, time: 0.14, volume: 0.1 }, x) },
    clash(x) { s({ type: 'square', from: 1800, to: 700, time: 0.09, volume: 0.1 }, x); s({ type: 'sine', from: 2400, to: 1800, time: 0.2, volume: 0.08 }, x) },
    clang(x) { s({ type: 'triangle', from: 1300, to: 800, time: 0.12, volume: 0.14 }, x); s({ type: 'sine', from: 2100, to: 2000, time: 0.25, volume: 0.05 }, x) },
    bramble(x) { s({ noise: true, filter: 1200, time: 0.3, volume: 0.12 }, x); s({ type: 'triangle', from: 160, to: 320, time: 0.3, volume: 0.1 }, x) },
    tell(x) { s({ type: 'sawtooth', from: 200, to: 420, time: 0.5, volume: 0.05, filter: 1400 }, x) },
    spit(x) { s({ type: 'square', from: 520, to: 160, time: 0.16, volume: 0.08, filter: 1800 }, x) },
    talk() { s({ type: 'triangle', from: 520, to: 640, time: 0.07, volume: 0.07 }) },
    eclipse(x) { s({ type: 'sine', from: 400, to: 60, time: 0.7, volume: 0.16 }, x); s({ noise: true, filter: 600, time: 0.5, volume: 0.08 }, x) },
    empty() { s({ type: 'square', from: 140, to: 110, time: 0.06, volume: 0.07 }) },
    pickup(x) { s({ type: 'sine', from: 660, to: 990, time: 0.09, volume: 0.15 }, x) },
    catch(x) { s({ type: 'sine', from: 700, to: 1400, time: 0.14, volume: 0.22 }, x); s({ type: 'sine', from: 1050, to: 2100, time: 0.2, volume: 0.12 }, x) },
    jump(x) { s({ type: 'sine', from: 240, to: 430, time: 0.1, volume: 0.09 }, x) },
    land(x) { s({ noise: true, filter: 500, time: 0.08, volume: 0.09 }, x) },
    dash(x) { s({ noise: true, filter: 1800, time: 0.18, volume: 0.17 }, x) },
    chest(x) { s({ type: 'sine', from: 523, to: 784, time: 0.3, volume: 0.12 }, x) },
    charm(x) { for (const [i, f] of [523, 659, 784, 1047].entries()) s({ type: 'triangle', from: f, to: f, time: 0.18, volume: 0.14, delay: i * 0.055 }, x) },
    ward(x) { s({ type: 'triangle', from: 1200, to: 300, time: 0.35, volume: 0.22 }, x) },
    out(x, how) { audio.play(how === 'stomp' ? 'bighit' : 'hit', { pan: pan(x) }); s({ type: 'sine', from: 520, to: 60, time: 0.5, volume: 0.2 }, x) },
    boom() { audio.play('explode', { volume: 0.7 }) },
    spawn(x) { s({ type: 'sine', from: 110, to: 260, time: 0.5, volume: 0.07 }, x) },
    foehit(x, dead) { s({ noise: true, filter: 2400, time: 0.12, volume: 0.2 }, x); s({ type: 'square', from: dead ? 500 : 250, to: 80, time: 0.14, volume: 0.09 }, x) },
    toll() { for (const [f, v] of [[196, 0.25], [294, 0.14], [392, 0.08]]) s({ type: 'sine', from: f, to: f * 0.98, time: 1.6, volume: v }) },
    round() { audio.play('coin') },
    wave() { audio.play('countdown') },
    win() { audio.play('win') },
    lose() { audio.play('lose') },
  }
}
