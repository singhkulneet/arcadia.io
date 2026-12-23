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
        else if (e.type === 'pickup') audio.play(e.kind === 'apple' ? 'coin' : 'power', { pan: p })
      }
    },
  }
}
