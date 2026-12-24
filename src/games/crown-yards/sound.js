// Crowd, whistle and drumline, all synthesised.
export const ANTHEM = {
  bpm: 104, bars: 4,
  tracks: [
    { wave: 'sawtooth', volume: 0.07, decay: 0.32, filter: 1700, notes: 'D4 - - D4 F#4 - A4 - B4 - A4 - F#4 - - - G4 - - G4 B4 - D5 - C#5 - - - A4 - - - D4 - - D4 F#4 - A4 - D5 - C#5 - B4 - - - G4 - B4 - A4 - F#4 - E4 - - - D4 - - -' },
    { wave: 'square', volume: 0.04, decay: 0.2, filter: 900, notes: 'D3 - - - A2 - - - D3 - - - A2 - - - G2 - - - D3 - - - A2 - - - E3 - - - D3 - - - A2 - - - B2 - - - F#3 - - - G2 - - - A2 - - - D3 - - - A2 - D3 -' },
  ],
  drums: { kick: 'x.......x.x.....', snare: '....x..x....x.xx', hat: 'x.x.x.x.x.x.x.x.' },
}

export function makeSound(audio) {
  let src = null, gain = null, filter = null
  function crowdOn() {
    if (src || !audio.ctx) return
    const c = audio.ctx, len = c.sampleRate * 3, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0)
    let last = 0
    for (let i = 0; i < len; i++) {
      last = last * 0.96 + (Math.random() * 2 - 1) * 0.2
      d[i] = last * (0.75 + 0.25 * Math.sin(i / c.sampleRate * Math.PI * 2 * 1.3) * Math.sin(i / c.sampleRate * Math.PI * 2 * 0.67))
    }
    const fade = c.sampleRate * 0.1
    for (let i = 0; i < fade; i++) { const k = i / fade; d[i] *= k; d[len - 1 - i] *= k }
    src = c.createBufferSource(); src.buffer = buf; src.loop = true
    filter = c.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = 700; filter.Q.value = 0.45
    gain = c.createGain(); gain.gain.value = 0
    src.connect(filter); filter.connect(gain); gain.connect(audio.sfx); src.start()
  }
  return {
    crowd(excite) {
      crowdOn()
      if (!gain) return
      const t = audio.ctx.currentTime
      gain.gain.setTargetAtTime(0.1 + excite * 0.55, t, 0.2); filter.frequency.setTargetAtTime(600 + excite * 700, t, 0.3)
    },
    quiet() { if (gain) gain.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.15) },
    whistle() { for (const delay of [0, 0.02]) audio.synth({ type: 'square', from: 2350 + delay * 8000, to: 2250, time: 0.32, volume: 0.07, delay }) },
    snap() { audio.synth({ noise: 1, time: 0.07, volume: 0.3, filter: [1800, 400] }) },
    throw() { audio.play('whoosh', { volume: 0.7, rate: 1.3 }) },
    catch() { audio.synth({ noise: 1, time: 0.06, volume: 0.5, filter: [3000, 900] }) },
    thud(big) { audio.play(big ? 'bighit' : 'hit', { volume: big ? 0.8 : 0.6 }) },
    kick() { audio.synth({ from: 210, to: 45, time: 0.16, volume: 0.8 }); audio.synth({ noise: 1, time: 0.08, volume: 0.4, filter: [2600, 500] }) },
    horn() { for (const f of [147, 185, 220]) audio.synth({ type: 'sawtooth', from: f, time: 1.2, volume: 0.09, attack: 0.05, filter: 1500 }) },
    destroy() { if (src) { try { src.stop() } catch (_) {} src.disconnect(); gain.disconnect(); src = gain = null } },
  }
}
