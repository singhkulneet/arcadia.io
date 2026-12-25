// Music and the sounds that match what happens in the fight.
export const SONGS = {
  menu: {
    bpm: 96, bars: 4,
    tracks: [
      { wave: 'triangle', volume: 0.13, decay: 0.5, notes: 'D4 - F#4 - A4 - - - B4 - A4 - F#4 - - - G4 - B4 - D5 - - - C#5 - A4 - E4 - - - D4 - F#4 - A4 - - - D5 - C#5 - B4 - - - G4 - A4 - B4 - G4 - A4 - - - - - - -' },
      { wave: 'sine', volume: 0.22, decay: 0.8, notes: 'D2 - - - - - - - B1 - - - - - - - G1 - - - - - - - A1 - - - - - - - D2 - - - - - - - B1 - - - - - - - G1 - - - - - - - A1 - - - - - - -' },
    ],
    drums: { hat: '....x.......x...' },
  },
  meadow: {
    bpm: 132, bars: 4,
    tracks: [
      { wave: 'square', volume: 0.055, decay: 0.2, filter: 2600, notes: 'E5 - E5 G5 - E5 D5 - C5 - D5 - E5 - G4 - A4 - C5 E5 - D5 C5 - D5 - - - G4 - B4 - E5 - E5 G5 - A5 G5 - E5 - D5 - C5 - D5 - F5 - E5 D5 - C5 B4 - C5 - - - - - - -' },
      { wave: 'triangle', volume: 0.2, decay: 0.2, notes: 'C2 - C3 - C2 - C3 - F2 - F3 - F2 - F3 - A2 - A3 - A2 - A3 - G2 - G3 - G2 - B2 - C2 - C3 - C2 - C3 - F2 - F3 - F2 - F3 - D2 - D3 - G2 - G3 - C2 - C3 - G2 - G2 -' },
      { wave: 'sawtooth', volume: 0.028, decay: 0.3, filter: 1400, notes: '- - G4+C5+E5 - - - G4+C5+E5 - - - A4+C5+F5 - - - A4+C5+F5 -' },
    ],
    drums: { kick: 'x.....x.x.......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.xx' },
  },
  harbor: {
    bpm: 118, bars: 4,
    tracks: [
      { wave: 'triangle', volume: 0.16, decay: 0.28, notes: 'A4 - - C5 E5 - D5 - C5 - - B4 A4 - E4 - F4 - - A4 C5 - B4 - G4 - A4 - B4 - - - A4 - - C5 E5 - G5 - F5 - - E5 D5 - C5 - B4 - - D5 E5 - G#4 - A4 - - - - - - -' },
      { wave: 'square', volume: 0.07, decay: 0.18, filter: 900, notes: 'A2 - E3 - A2 - E3 - A2 - E3 - A2 - E3 - F2 - C3 - F2 - C3 - G2 - D3 - E2 - B2 - A2 - E3 - A2 - E3 - D2 - A2 - D2 - A2 - E2 - B2 - E2 - G#2 - A2 - E3 - A2 - - -' },
    ],
    drums: { kick: 'x...x...x...x...', snare: '....x.......x..x', hat: '..x...x...x...x.' },
  },
  forge: {
    bpm: 144, bars: 4,
    tracks: [
      { wave: 'sawtooth', volume: 0.09, decay: 0.16, filter: 700, notes: 'D2 D2 - D2 D3 - D2 - F2 - D2 D2 - D2 C3 - D2 D2 - D2 D3 - D2 - A#1 - A#1 - C2 - C#2 - D2 D2 - D2 D3 - D2 - F2 - D2 D2 - D2 C3 - A#1 A#1 - A#1 A#2 - A#1 - A1 - A1 - C#2 - E2 -' },
      { wave: 'square', volume: 0.05, decay: 0.35, filter: 2000, notes: '- - - - - - - - D5 - - F5 - - E5 - - - - - - - - - A5 - - G5 - - E5 - D5 - - - - - - - F5 - - E5 - - D5 - A4 - - - C#5 - E5 - A5 - - - G5 - E5 -' },
    ],
    drums: { kick: 'x..x..x.x..x..x.', snare: '....x.......x...', hat: 'x.xxx.xxx.xxx.xx' },
  },
  frost: {
    bpm: 124, bars: 4,
    tracks: [
      { wave: 'sine', volume: 0.15, decay: 0.7, notes: 'B5 - F#5 - D5 - F#5 - A5 - E5 - C#5 - E5 - G5 - D5 - B4 - D5 - F#5 - - - E5 - C#5 - B5 - F#5 - D5 - F#5 - C#6 - A5 - E5 - A5 - B5 - G5 - D5 - G5 - F#5 - - - - - - -' },
      { wave: 'triangle', volume: 0.18, decay: 0.3, notes: 'B1 - - B2 - - B1 - A1 - - A2 - - A1 - G1 - - G2 - - G1 - F#1 - - F#2 - - A#1 - B1 - - B2 - - B1 - A1 - - A2 - - A1 - G1 - - G2 - - G1 - F#1 - - F#2 - - - -' },
    ],
    drums: { kick: 'x.......x.x.....', snare: '....x.......x...', hat: '..x...x...x...xx' },
  },
  clock: {
    bpm: 150, bars: 4,
    tracks: [
      { wave: 'square', volume: 0.05, decay: 0.14, filter: 3000, notes: 'D5 A4 F5 A4 D5 A4 G5 A4 E5 A4 F5 A4 E5 A4 C#5 A4 D5 A4 F5 A4 A5 A4 G5 A4 F5 E5 D5 C#5 D5 - A4 - A#4 F4 D5 F4 A#4 F4 E5 F4 C5 G4 E5 G4 C5 G4 F5 G4 D5 A4 F5 A4 A5 F5 D6 A5 C#5 E5 G5 A5 C#6 - A5 -' },
      { wave: 'triangle', volume: 0.2, decay: 0.16, notes: 'D2 - D2 D3 - D2 D3 - D2 - D2 D3 - D2 A2 - D2 - D2 D3 - D2 D3 - D2 - D2 D3 - A2 C3 - A#1 - A#1 A#2 - A#1 A#2 - C2 - C2 C3 - C2 C3 - D2 - D2 D3 - D2 D3 - A1 - A1 A2 - A1 C#3 -' },
    ],
    drums: { kick: 'x..x..x.x..x..x.', snare: '....x.......x..x', hat: 'xxxxxxxxxxxxxxxx' },
  },
  duel: {
    bpm: 100, bars: 4,
    tracks: [
      { wave: 'triangle', volume: 0.17, decay: 0.6, notes: 'E5 - - - B4 - C5 - D5 - - - C5 - B4 - A4 - - - A4 - C5 - E5 - - - D5 - C5 - B4 - - - - - C5 - D5 - - - E5 - - - C5 - - - A4 - - - A4 - - - - - - - - -' },
      { wave: 'sawtooth', volume: 0.05, decay: 0.5, filter: 600, notes: 'A2 - - E3 - - A2 - G2 - - D3 - - G2 - F2 - - C3 - - F2 - E2 - - B2 - - G#2 - F2 - - C3 - - F2 - C2 - - G2 - - C2 - D2 - - A2 - - D2 - E2 - - B2 - - E2 -' },
      { wave: 'sine', volume: 0.07, decay: 1.2, notes: 'A3+C4+E4 - - - - - - - - - - - - - - - F3+A3+C4 - - - - - - - E3+G#3+B3 - - - - - - - F3+A3+C4 - - - - - - - - - - - - - - - D3+F3+A3 - - - - - - - E3+G#3+B3 - - - - - - -' },
    ],
    drums: { kick: 'x.......x.......', snare: '............x...' },
  },
  sunrise: {
    bpm: 126, bars: 4,
    tracks: [
      { wave: 'sawtooth', volume: 0.06, decay: 0.4, filter: 2200, notes: 'G4 - - B4 D5 - - - G5 - F#5 - D5 - B4 - C5 - - E5 G5 - - - E5 - D5 - C5 - - - B4 - - D5 F#5 - - - B5 - A5 - F#5 - D5 - C5 - E5 - G5 - E5 - D5 - - - F#5 - A5 -' },
      { wave: 'triangle', volume: 0.2, decay: 0.24, notes: 'G2 - - G2 - - G2 - G2 - D2 - G2 - B2 - C2 - - C2 - - C2 - C2 - G2 - C2 - E2 - B1 - - B1 - - B1 - B1 - F#2 - B1 - D2 - C2 - - C2 - - C2 - D2 - - D2 - - F#2 -' },
      { wave: 'square', volume: 0.022, decay: 0.3, filter: 1500, notes: '- - G4+B4+D5 - - - G4+B4+D5 - - - G4+C5+E5 - - - G4+C5+E5 -' },
    ],
    drums: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.' },
  },
  royale: {
    bpm: 160, bars: 4,
    tracks: [
      { wave: 'square', volume: 0.055, decay: 0.18, filter: 2800, notes: 'C5 - C5 - G5 - - - F5 - D#5 - D5 - D#5 - C5 - C5 - G#5 - - - G5 - F5 - D#5 - D5 - C5 - C5 - A#5 - - - G#5 - G5 - F5 - G5 - G#5 - G5 - F5 - D#5 - D5 - - - G4 - B4 -' },
      { wave: 'sawtooth', volume: 0.09, decay: 0.14, filter: 800, notes: 'C2 C2 C3 C2 C2 C3 C2 C3 C2 C2 C3 C2 C2 C3 C2 C3 G#1 G#1 G#2 G#1 G#1 G#2 G#1 G#2 G#1 G#1 G#2 G#1 G#1 G#2 G#1 G#2 A#1 A#1 A#2 A#1 A#1 A#2 A#1 A#2 A#1 A#1 A#2 A#1 A#1 A#2 A#1 A#2 F1 F1 F2 F1 F1 F2 F1 F2 G1 G1 G2 G1 G1 G2 B1 B2' },
    ],
    drums: { kick: 'x...x.x.x...x.x.', snare: '....x.......x...', hat: 'x.xxx.xxx.xxx.xx' },
  },
}

export function createSound(audio) {
  const pan = x => Math.max(-0.8, Math.min(0.8, x / 14))
  return {
    events(m) {
      for (const e of m.events) {
        const f = e.f != null ? m.fighters[e.f] : null
        const p = pan(e.x ?? (f ? f.x : 0))
        if (e.type === 'hit') {
          audio.play(e.speed > 15 ? 'bighit' : 'hit', { pan: p, volume: Math.min(1, 0.45 + e.speed * 0.025), rate: 0.9 + Math.random() * 0.25 })
          if (e.speed > 24) audio.synth({ type: 'square', from: 1400, to: 200, time: 0.3, volume: 0.1, pan: p })
        } else if (e.type === 'swing') audio.synth({ noise: 1, time: e.big ? 0.2 : 0.11, volume: e.big ? 0.2 : 0.11, attack: 0.05, filter: [600, e.big ? 2200 : 3200], filterType: 'bandpass', q: 1.5, pan: p })
        else if (e.type === 'jump') audio.synth({ type: 'triangle', from: e.air ? 420 : 260, to: e.air ? 820 : 520, time: 0.12, volume: 0.16, pan: p })
        else if (e.type === 'land') audio.play('land', { pan: p, volume: e.hard ? 1 : 0.5 })
        else if (e.type === 'block') audio.synth({ type: 'square', from: 520, to: 300, time: 0.1, volume: 0.14, pan: p })
        else if (e.type === 'counter') { audio.synth({ type: 'triangle', from: 1500, time: 0.3, volume: 0.25, pan: p }); audio.play('power', { pan: p }) }
        else if (e.type === 'break') audio.play('error', { pan: p })
        else if (e.type === 'ko') { audio.play('explode', { pan: p, volume: 0.9 }); audio.synth({ type: 'sawtooth', from: 900, to: 90, time: 0.7, volume: 0.12, pan: p }) }
        else if (e.type === 'explode' || e.type === 'vent') audio.play('explode', { pan: p, volume: 0.7 })
        else if (e.type === 'ventwarn') audio.synth({ noise: 1, time: 1.4, volume: 0.25, attack: 1.1, filter: [200, 1400], pan: p })
        else if (e.type === 'slam') audio.play('bighit', { pan: p })
        else if (e.type === 'burst' || e.type === 'bolt') { audio.play('explode', { pan: p, volume: 0.45, rate: 1.6 }); audio.play('power', { pan: p, rate: 1.4 }) }
        else if (e.type === 'shoot') audio.synth({ type: e.kind === 'bubble' ? 'sine' : 'sawtooth', from: e.kind === 'rock' ? 220 : 760, to: e.kind === 'bubble' ? 1200 : 190, time: 0.18, volume: 0.13, pan: p, filter: 2600 })
        else if (e.type === 'blink') audio.play('whoosh', { pan: p, rate: 1.7 })
        else if (e.type === 'dodge' || e.type === 'rise') audio.play('whoosh', { pan: p, volume: 0.6 })
        else if (e.type === 'item') audio.synth({ type: 'sine', from: 900, to: 1800, time: 0.35, volume: 0.14, pan: p })
        else if (e.type === 'parry') { audio.synth({ type: 'triangle', from: 1760, time: 0.35, volume: 0.3, pan: p }); audio.synth({ type: 'triangle', from: 2637, time: 0.25, volume: 0.18, pan: p }) }
        else if (e.type === 'clank') audio.synth({ type: 'square', from: 900, to: 500, time: 0.09, volume: 0.14, pan: p })
        else if (e.type === 'fizzle') audio.synth({ noise: 1, time: 0.08, volume: 0.1, filter: [900, 300], pan: p })
        else if (e.type === 'grab') audio.play('land', { pan: p, rate: 1.6 })
        else if (e.type === 'pummel') audio.play('hit', { pan: p, volume: 0.6, rate: 1.3 })
        else if (e.type === 'tech') audio.play('click', { pan: p, rate: 1.4 })
        else if (e.type === 'tether') audio.synth({ type: 'sawtooth', from: 300, to: 1500, time: 0.16, volume: 0.14, pan: p, filter: 3000 })
        else if (e.type === 'cleave') { audio.play('whoosh', { pan: p, rate: 2 }); audio.synth({ type: 'square', from: 1200, to: 180, time: 0.14, volume: 0.1, pan: p }) }
        else if (e.type === 'jet' && m.frame % 9 === 0) audio.synth({ noise: 1, time: 0.18, volume: 0.14, filter: [900, 300], pan: p })
        else if (e.type === 'slash') audio.synth({ noise: 1, time: 0.11, volume: 0.13, filter: [5200, 1400], pan: p })
        else if (e.type === 'spell') audio.synth({ type: 'sine', from: 320, to: 980, time: 0.2, volume: 0.12, pan: p })
        else if (e.type === 'sweet') audio.synth({ type: 'triangle', from: 1500, to: 760, time: 0.12, volume: 0.16, pan: p })
        else if (e.type === 'beam') { audio.synth({ type: 'sawtooth', from: 120, to: 90, time: 1.1, volume: 0.28, filter: 1800 }); audio.synth({ noise: 1, time: 1.1, volume: 0.3, filter: [2600, 900] }) }
        else if (e.type === 'strike') audio.play('bighit', { pan: p, rate: 1.5, volume: 0.7 })
        else if (e.type === 'quake') { audio.play('explode'); audio.play('bighit', { rate: 0.6 }) }
        else if (e.type === 'finisher') { audio.synth({ type: 'square', from: 2000, to: 120, time: 0.45, volume: 0.16, pan: p }); audio.play('explode', { pan: p, rate: 1.3 }) }
        else if (e.type === 'toll') { audio.synth({ type: 'triangle', from: 196, time: 1.6, volume: 0.4, pan: p }); audio.synth({ type: 'sine', from: 392.5, time: 1.2, volume: 0.22, pan: p }); audio.synth({ type: 'sine', from: 588, time: 0.8, volume: 0.12, pan: p }); audio.play('bighit', { pan: p, rate: 0.7, volume: 0.6 }) }
        else if (e.type === 'target') { const f0 = 660 * 2 ** ((9 - Math.min(9, e.left)) / 12); audio.synth({ type: 'triangle', from: f0, time: 0.7, volume: 0.3, pan: p }); audio.synth({ type: 'sine', from: f0 * 2.01, time: 0.5, volume: 0.14, pan: p }); audio.synth({ type: 'sine', from: f0 * 3, time: 0.25, volume: 0.07, pan: p }) }
        else if (e.type === 'pickup') audio.play(e.kind === 'apple' ? 'coin' : 'power', { pan: p })
      }
    },
  }
}
