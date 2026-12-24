// Match noises made on the spot, and a crowd that is one looped bed of filtered noise.
const SONG = { bpm: 104, bars: 4, tracks: [
  { wave: 'triangle', volume: 0.1, decay: 0.3, filter: 900, notes: 'D2 - - D2 - A2 - - F2 - - F2 - C3 - - G2 - - G2 - D3 - - A2 - - A2 - E3 C3 -' },
  { wave: 'square', volume: 0.035, decay: 0.22, filter: 2200, notes: 'D4 - F4 A4 - F4 D4 - C4 - F4 A4 - - C5 - D4 - G4 B4 - G4 D4 - E4 - A4 C5 - A4 E4 -' },
  { wave: 'sawtooth', volume: 0.03, decay: 0.6, filter: 1400, notes: 'D4+F4+A4 - - - - - - - F4+A4+C5 - - - - - - - G4+B4+D5 - - - - - - - A4+C5+E5 - - - - - - -' },
], drums: { kick: 'x.....x...x.....', snare: '....x.......x..x', hat: 'x.xxx.x.x.xxx.x.' } }

export function createSound(audio) {
  let bed = null, gain = null, filter = null
  const synth = o => audio.synth(o)
  const rnd = (a, b) => a + Math.random() * (b - a)

  return {
    menuMusic(on) { audio.song(on ? SONG : null) },

    crowd(level) {
      const c = audio.ctx
      if (!c) return
      if (!bed) {
        bed = c.createBufferSource(); bed.buffer = audio.noiseBuf; bed.loop = true
        filter = c.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = 480; filter.Q.value = 0.45
        gain = c.createGain(); gain.gain.value = 0
        bed.connect(filter); filter.connect(gain); gain.connect(audio.sfx); bed.start()
      }
      gain.gain.setTargetAtTime(level, c.currentTime, 0.2)
      filter.frequency.setTargetAtTime(420 + level * 2600, c.currentTime, 0.3)
    },

    kick(power, pan) { synth({ from: 150 + power * 60, to: 48, time: 0.1, volume: 0.22 + power * 0.25, pan }); synth({ noise: 1, time: 0.05, volume: 0.1 + power * 0.14, filter: [1800, 500], pan }) },
    touch(pan) { synth({ from: 130, to: 60, time: 0.06, volume: 0.13, pan }) },
    bounce(v) { synth({ from: 120, to: 60, time: 0.07, volume: Math.min(0.25, v * 0.03) }) },
    boards(v) { synth({ noise: 1, time: 0.12, volume: Math.min(0.3, 0.08 + v * 0.012), filter: [900, 250] }); synth({ type: 'square', from: 90, to: 50, time: 0.1, volume: 0.07 }) },
    fence() { synth({ noise: 1, time: 0.3, volume: 0.2, filter: [5200, 2400], filterType: 'bandpass', q: 3 }) },
    post() { for (const [f, v] of [[610, 0.2], [917, 0.12], [1490, 0.07]]) synth({ type: 'triangle', from: f * rnd(0.99, 1.01), time: 0.5, volume: v }) },
    net() { synth({ noise: 1, time: 0.4, volume: 0.4, attack: 0.03, filter: [6500, 1500], filterType: 'bandpass', q: 0.7 }) },
    slide(pan) { synth({ noise: 1, time: 0.3, volume: 0.16, filter: [2600, 700], pan }) },
    gloves() { synth({ noise: 1, time: 0.07, volume: 0.3, filter: [1500, 400] }); synth({ from: 100, to: 50, time: 0.08, volume: 0.2 }) },
    whistle(long) { for (const d of [0, 0.03]) synth({ type: 'square', from: 2500 + d * 3000, to: 2400, time: long ? 0.7 : 0.25, volume: 0.06, delay: d }) },
    roar() { synth({ noise: 1, time: 2.2, volume: 0.5, attack: 0.08, filter: [900, 2600], filterType: 'bandpass', q: 0.5 }) },
    groan() { synth({ noise: 1, time: 0.9, volume: 0.22, attack: 0.1, filter: [700, 260], filterType: 'bandpass', q: 0.8 }) },
    chant(notes) { notes.forEach((f, i) => { synth({ type: 'sawtooth', from: f, time: 0.2, volume: 0.035, delay: i * 0.17, filter: 1200 }); synth({ type: 'triangle', from: f / 2, time: 0.2, volume: 0.05, delay: i * 0.17 }) }) },
    tick() { synth({ type: 'square', from: 1100, time: 0.04, volume: 0.07 }) },

    destroy() { if (bed) { try { bed.stop() } catch (e) { /* already stopped */ } bed.disconnect(); filter.disconnect(); gain.disconnect(); bed = null } },
  }
}
