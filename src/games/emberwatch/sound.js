// Small synthesized sounds, each held back so a busy screen doesn't turn into noise, plus two quiet songs.
const CALM = { bpm: 76, bars: 4, tracks: [
  { wave: 'triangle', volume: 0.11, decay: 0.9, notes: 'A2 - - - - - E3 - - - - - A2 - - - F2 - - - - - C3 - - - - - F2 - - - C3 - - - - - G3 - - - - - C3 - - - G2 - - - - - D3 - - - - - G2 - B2 -' },
  { wave: 'sine', volume: 0.09, decay: 0.7, notes: '- - - - E4 - - - A4 - - - G4 - E4 - - - - - F4 - - - A4 - - - - - - - - - - - G4 - - - C5 - - - B4 - G4 - - - - - D4 - - - G4 - - - - - - -' },
] }
const FIGHT = { bpm: 104, bars: 4, drums: { kick: 'x.....x.x.......', snare: '........x.......', hat: '..x...x...x...x.' }, tracks: [
  { wave: 'sawtooth', volume: 0.055, decay: 0.22, filter: 900, notes: 'A2 - A2 - A2 - C3 - A2 - A2 - E3 - D3 - F2 - F2 - F2 - A2 - F2 - F2 - C3 - A2 - C3 - C3 - C3 - E3 - C3 - C3 - G3 - E3 - G2 - G2 - G2 - B2 - G2 - G2 - D3 - B2 -' },
  { wave: 'triangle', volume: 0.1, decay: 0.45, notes: 'A4 - - - E4 - - - A4 - B4 - C5 - - - - - A4 - - - F4 - - - A4 - - - G4 - - - E4 - - - G4 - C5 - - - E5 - - - D5 - - - B4 - - - G4 - - - B4 - D5 -' },
] }

export function createSound(audio) {
  const last = {}
  const say = (name, gap, parts) => {
    const now = performance.now()
    if (now - (last[name] || 0) < gap) return
    last[name] = now
    for (const p of parts) audio.synth(p)
  }
  return {
    calm() { audio.song(CALM); audio.intensity(0.55) },
    fight(boss) { audio.song(FIGHT); audio.intensity(boss ? 1 : 0.7) },
    stop() { audio.song(null) },
    event(e) {
      if (e.k === 'die') { if (e.boss) audio.play('explode'); else say('die', 55, [{ type: 'sine', from: 900 + Math.random() * 500, to: 240, time: 0.11, volume: 0.13 }, { noise: 1, time: 0.07, volume: 0.1, filter: [5000, 1500] }]) }
      else if (e.k === 'spark') say('bolt', 90, [{ noise: 1, time: 0.08, volume: 0.09, filter: [1800, 500] }])
      else if (e.k === 'boom') say('boom', 120, [{ noise: 1, time: 0.3, volume: 0.28, filter: [1400, 90] }, { type: 'sine', from: 100, to: 36, time: 0.28, volume: 0.4 }])
      else if (e.k === 'toll') say('toll', 260, [{ type: 'sine', from: e.freeze ? 1318 : 880, time: 0.7, volume: 0.07 }, { type: 'sine', from: e.freeze ? 1976 : 1319, time: 0.45, volume: 0.035 }])
      else if (e.k === 'zap') say('zap', 100, [{ type: 'sawtooth', from: 1500, to: 130, time: 0.12, volume: 0.08 }, { noise: 1, time: 0.1, volume: 0.13, filter: 3500, filterType: 'bandpass' }])
      else if (e.k === 'beam') say('beam', 150, [{ type: 'square', from: 1700, to: 500, time: 0.18, volume: 0.06 }])
      else if (e.k === 'flare') { audio.play('whoosh'); audio.play('explode', { volume: 0.7 }) }
      else if (e.k === 'leak') say('leak', 200, [{ type: 'sine', from: 330, to: 110, time: 0.4, volume: 0.4 }, { noise: 1, time: 0.4, volume: 0.22, filter: [3000, 300] }])
      else if (e.k === 'swipe') say('swipe', 150, [{ noise: 1, time: 0.1, volume: 0.14, filter: [3000, 900], q: 1.5 }])
      else if (e.k === 'chip') say('chip', 80, [{ type: 'triangle', from: 2100, to: 1400, time: 0.06, volume: 0.07 }])
      else if (e.k === 'crack') say('crack', 100, [{ noise: 1, time: 0.18, volume: 0.2, filter: 5000, filterType: 'highpass' }, { type: 'triangle', from: 1500, to: 300, time: 0.2, volume: 0.1 }])
      else if (e.k === 'send') say('send', 100, [{ type: 'square', from: 520, to: 880, time: 0.09, volume: 0.07 }, { type: 'square', from: 700, to: 1100, time: 0.08, volume: 0.06, delay: 0.09 }])
      else if (e.k === 'twang') say('twang', 110, [{ type: 'triangle', from: 260, to: 120, time: 0.14, volume: 0.16 }, { noise: 1, time: 0.05, volume: 0.1, filter: [4000, 1200] }])
      else if (e.k === 'thunk') say('thunk', 90, [{ type: 'sine', from: 180, to: 70, time: 0.08, volume: 0.2 }])
      else if (e.k === 'glow') say('glow', 400, [{ type: 'sine', from: 440, to: 520, time: 0.3, volume: 0.04 }])
      else if (e.k === 'chill') say('chill', 200, [{ type: 'sine', from: 2400, to: 900, time: 0.35, volume: 0.09 }, { noise: 1, time: 0.3, volume: 0.1, filter: 6000, filterType: 'highpass' }])
      else if (e.k === 'thaw') say('thaw', 200, [{ type: 'triangle', from: 400, to: 800, time: 0.2, volume: 0.1 }])
      else if (e.k === 'dive' || e.k === 'surface') say('dig', 140, [{ noise: 1, time: 0.16, volume: 0.13, filter: e.k === 'dive' ? [1600, 300] : [300, 1800] }])
      else if (e.k === 'hush') { audio.play('bighit'); say('hush', 500, [{ type: 'sine', from: 220, to: 55, time: 0.9, volume: 0.35 }]) }
      else if (e.k === 'rekindle') audio.play('power')
      else if (e.k === 'level') audio.play('power')
      else if (e.k === 'build') audio.play('land')
      else if (e.k === 'upgrade') audio.play('power', { volume: 0.7 })
      else if (e.k === 'sell') audio.play('coin')
      else if (e.k === 'wave') audio.play(e.boss ? 'bighit' : 'countdown')
      else if (e.k === 'clear') audio.play('confirm')
      else if (e.k === 'won') audio.play('win')
      else if (e.k === 'lost') audio.play('lose')
    },
  }
}
