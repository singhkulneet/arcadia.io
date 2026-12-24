// Court noises made on the spot, and a crowd that is one looped bed of filtered noise.
const SONG = { bpm: 92, bars: 4, tracks: [
  { wave: 'sawtooth', volume: 0.07, decay: 0.28, filter: 700, notes: 'E2 - - E2 - - G2 - A2 - - A2 - - B2 - E2 - - E2 - - G2 - C3 - - B2 - - G2 -' },
  { wave: 'triangle', volume: 0.08, decay: 0.4, notes: '- - - - E4+G4+B4 - - - - - - - - - - - - - - - E4+A4+C5 - - - - - - - D4+F#4+A4 - - -' },
], drums: { kick: 'x......x..x.....', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.xx' } }

export function createSound(audio) {
  let bed = null, gain = null
  const synth = o => audio.synth(o)
  const rnd = (a, b) => a + Math.random() * (b - a)

  return {
    menuMusic(on) { audio.song(on ? SONG : null) },

    crowd(level) {
      const c = audio.ctx
      if (!c) return
      if (!bed) {
        bed = c.createBufferSource(); bed.buffer = audio.noiseBuf; bed.loop = true
        const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = 0.5
        gain = c.createGain(); gain.gain.value = 0
        bed.connect(f); f.connect(gain); gain.connect(audio.sfx); bed.start()
      }
      gain.gain.setTargetAtTime(level, c.currentTime, 0.18)
    },

    dribble(pan) { synth({ from: rnd(120, 140), to: 55, time: 0.09, volume: 0.28, pan }); synth({ noise: 1, time: 0.04, volume: 0.09, filter: [1400, 500], pan }) },
    squeak(pan) { const f = rnd(1500, 2300); synth({ type: 'triangle', from: f, to: f * rnd(1.15, 1.4), time: rnd(0.05, 0.11), volume: 0.045, pan }) },
    swish() { synth({ noise: 1, time: 0.32, volume: 0.45, attack: 0.04, filter: [7000, 1800], filterType: 'bandpass', q: 0.7 }) },
    rim(hard) { for (const [f, v] of [[523, 0.16], [787, 0.1], [1243, 0.06]]) synth({ type: 'triangle', from: f * rnd(0.98, 1.02), time: 0.28, volume: v * hard }); synth({ noise: 1, time: 0.06, volume: 0.2 * hard, filter: 2600 }) },
    slam() { audio.play('bighit'); this.rim(1.6) },
    block() { audio.play('hit') },
    catch() { synth({ noise: 1, time: 0.05, volume: 0.16, filter: [2000, 700] }) },
    whistle() { for (const d of [0, 0.03]) synth({ type: 'square', from: 2350 + d * 3000, to: 2250, time: 0.26, volume: 0.07, delay: d }) },
    buzzer() { for (const f of [196, 247]) synth({ type: 'sawtooth', from: f, time: 0.9, volume: 0.16, attack: 0.02 }) },
    tick() { synth({ type: 'square', from: 1200, time: 0.04, volume: 0.08 }) },
    green() { synth({ type: 'triangle', from: 880, to: 1760, time: 0.16, volume: 0.16 }) },
    organ(notes) { notes.forEach((f, i) => { synth({ type: 'square', from: f, time: 0.14, volume: 0.05, delay: i * 0.12 }); synth({ type: 'triangle', from: f * 2, time: 0.14, volume: 0.05, delay: i * 0.12 }) }) },

    destroy() { if (bed) { try { bed.stop() } catch (e) { /* already stopped */ } bed.disconnect(); gain.disconnect(); bed = null } },
  }
}
