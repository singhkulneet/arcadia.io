// Three original tracks, the wind in your ears, and the noises of tethers and fists.
const EXPLORE = {
  bpm: 96, bars: 4,
  tracks: [
    { wave: 'triangle', volume: 0.13, decay: 0.5, notes: 'D2 - - D2 - - A2 - D2 - - D2 - - C3 - B1 - - B1 - - F#2 - B1 - - B1 - - A2 - G1 - - G1 - - D2 - G1 - - G1 - - B1 - A1 - - A1 - - E2 - A1 - - A1 - C#2 - E2 -' },
    { wave: 'sine', volume: 0.09, decay: 0.9, attack: 0.05, notes: 'F#4+A4 - - - - - - - - - - - - - - - D4+F#4 - - - - - - - - - - - - - - - D4+G4 - - - - - - - - - - - - - - - C#4+E4 - - - - - - - - - - - - - - -' },
    { wave: 'square', volume: 0.028, decay: 0.22, filter: 2400, notes: 'D5 - A4 - F#5 - - E5 - - D5 - A4 - - - B4 - F#4 - D5 - - C#5 - - B4 - - - - - G4 - B4 - D5 - - G5 - - F#5 - D5 - - - E5 - C#5 - A4 - - E5 - - F#5 - E5 - C#5 -' },
  ],
  drums: { kick: 'x.........x.....', hat: '..x...x...x...x.', snare: '........x.......' },
}
const FIGHT = {
  bpm: 134, bars: 2,
  tracks: [
    { wave: 'sawtooth', volume: 0.09, decay: 0.16, filter: 900, notes: 'D2 D2 - D2 F2 - D2 - D2 D2 - A2 G2 - F2 - D2 D2 - D2 F2 - D2 - C2 - C2 - A1 - C2 -' },
    { wave: 'square', volume: 0.035, decay: 0.12, filter: 2600, notes: '- - D5 - - D5 - F5 - - E5 - D5 - - - - - D5 - - D5 - G5 - F5 - E5 - C5 - -' },
  ],
  drums: { kick: 'x..x..x.x..x..x.', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.' },
}
const BOSS = {
  bpm: 148, bars: 2,
  tracks: [
    { wave: 'sawtooth', volume: 0.1, decay: 0.14, filter: 1100, notes: 'C2 - C2 C2 - C2 D#2 - C2 - C2 C2 - G1 A#1 - C2 - C2 C2 - C2 F2 - F#2 - F2 D#2 - C2 A#1 -' },
    { wave: 'square', volume: 0.04, decay: 0.2, filter: 2000, notes: 'C4+D#4 - - - - - C4+F4 - - - - - C4+F#4 - - - C4+G4 - - - - - A#3+F4 - - - - - G3+D#4 - - -' },
  ],
  drums: { kick: 'x.x...x.x.x...x.', snare: '....x.......x..x', hat: 'xxxxxxxxxxxxxxxx' },
}

export function createSound(audio) {
  let wind = null, current = null, wet = null
  const s = (o) => audio.synth(o)
  function ensureWind() {
    const c = audio.ctx
    if (wind || !c) return
    const len = c.sampleRate, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0)
    let last = 0
    for (let i = 0; i < len; i++) { last = last * 0.93 + (Math.random() * 2 - 1) * 0.25; d[i] = last }
    const src = c.createBufferSource(); src.buffer = buf; src.loop = true
    const filter = c.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = 500; filter.Q.value = 0.5
    const gain = c.createGain(); gain.gain.value = 0
    src.connect(filter); filter.connect(gain); gain.connect(audio.sfx); src.start()
    wind = { src, filter, gain }
  }
  function ensureRain() {
    if (wet || !wind) return
    const c = audio.ctx, src = c.createBufferSource(), filter = c.createBiquadFilter(), gain = c.createGain()
    const len = c.sampleRate, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() < 0.002 ? 1 : 0.35)
    src.buffer = buf; src.loop = true; filter.type = 'highpass'; filter.frequency.value = 1800; gain.gain.value = 0
    src.connect(filter); filter.connect(gain); gain.connect(audio.sfx); src.start()
    wet = { src, gain, level: 0 }
  }
  return {
    rain(level) {
      if (!level && !wet) return
      ensureRain()
      if (wet && wet.level !== level) { wet.level = level; wet.gain.gain.setTargetAtTime(level * 0.11, audio.ctx.currentTime, 0.6) }
    },
    thunder() { s({ noise: 1, time: 1.8, volume: 0.45, filter: [420, 60] }); s({ type: 'sine', from: 70, to: 30, time: 1.3, volume: 0.25 }) },
    music(kind) {
      const def = kind === 'boss' ? BOSS : kind === 'fight' ? FIGHT : EXPLORE
      if (current !== def) { current = def; audio.song(def) }
    },
    wind(speed) {
      ensureWind()
      if (!wind) return
      const x = Math.max(0, Math.min(1, (speed - 10) / 45)), t = audio.ctx.currentTime
      wind.gain.gain.setTargetAtTime(x * x * 0.9, t, 0.12)
      wind.filter.frequency.setTargetAtTime(300 + x * 1500, t, 0.12)
    },
    tether() { s({ type: 'sawtooth', from: 1500, to: 380, time: 0.13, volume: 0.09, filter: [4000, 900] }); s({ noise: 1, time: 0.1, volume: 0.22, filter: [5000, 1500], filterType: 'highpass' }) },
    release(perfect) { audio.play('whoosh', { volume: perfect ? 0.9 : 0.5, rate: perfect ? 1.3 : 1 }); if (perfect) s({ type: 'triangle', from: 880, to: 1760, time: 0.18, volume: 0.12 }) },
    step() { s({ noise: 1, time: 0.05, volume: 0.08, filter: [700, 250] }) },
    swipe() { s({ noise: 1, time: 0.12, volume: 0.14, filter: [1500, 3800], filterType: 'bandpass' }) },
    block() { s({ type: 'square', from: 420, to: 380, time: 0.1, volume: 0.14 }); s({ type: 'triangle', from: 1240, time: 0.18, volume: 0.1 }) },
    shot(pan) { s({ type: 'square', from: 760, to: 190, time: 0.14, volume: 0.09, pan }) },
    tell() { s({ type: 'triangle', from: 1180, to: 1400, time: 0.07, volume: 0.12 }) },
    perfect() { s({ type: 'sine', from: 180, to: 1400, time: 0.5, volume: 0.22 }) },
    zap() { s({ type: 'sawtooth', from: 220, to: 1500, time: 0.2, volume: 0.1, filter: 3000 }) },
    bind() { for (let i = 0; i < 4; i++) s({ type: 'triangle', from: 500 + i * 220, time: 0.09, volume: 0.16, delay: i * 0.05 }) },
    ring() { s({ type: 'triangle', from: 988, time: 0.1, volume: 0.2 }); s({ type: 'triangle', from: 1480, time: 0.3, volume: 0.18, delay: 0.06 }) },
    destroy() { if (wet) { wet.src.stop(); wet.gain.disconnect(); wet = null } if (wind) { wind.src.stop(); wind.gain.disconnect(); wind = null } },
  }
}
