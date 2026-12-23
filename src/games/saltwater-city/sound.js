// Engine, siren, tyres and surf. Radio music goes through the shell's song player.
export function createSound(audio) {
  let nodes = null
  function build() {
    const c = audio.ctx
    if (!c) return null
    const osc = (type, gain, filter) => {
      const o = c.createOscillator(); o.type = type
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filter
      const g = c.createGain(); g.gain.value = 0
      o.connect(f); f.connect(g); g.connect(audio.sfx); o.start()
      return { o, f, g }
    }
    const noise = (freq, q) => {
      const src = c.createBufferSource(), len = c.sampleRate
      const buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0)
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
      src.buffer = buf; src.loop = true
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q
      const g = c.createGain(); g.gain.value = 0
      src.connect(f); f.connect(g); g.connect(audio.sfx); src.start()
      return { o: src, f, g }
    }
    return { engine: osc('sawtooth', 0, 700), sub: osc('square', 0, 300), siren: osc('triangle', 0, 2400), skid: noise(1800, 4), surf: noise(420, 0.6) }
  }
  const to = (param, v, k = 0.06) => param.setTargetAtTime(v, audio.ctx.currentTime, k)
  return {
    /** car: null or {speed, throttle, drift, top}; siren: distance to the nearest one or null; surf 0..1 */
    update(car, siren, surf, time) {
      if (!nodes && !(nodes = build())) return
      const { engine, sub, siren: s, skid, surf: w } = nodes
      if (car) {
        const gears = Math.min(4, Math.floor(car.speed / (car.top / 4.4))), rev = (car.speed - gears * (car.top / 4.4)) / (car.top / 4.4)
        const f = 46 + rev * 62 + gears * 7 + car.throttle * 8
        to(engine.o.frequency, f); to(sub.o.frequency, f / 2)
        to(engine.f.frequency, 380 + rev * 900 + car.throttle * 500)
        to(engine.g.gain, 0.05 + car.throttle * 0.045); to(sub.g.gain, 0.06)
        to(skid.g.gain, car.drift > 4 ? Math.min(0.12, (car.drift - 4) * 0.02) : 0)
      } else { to(engine.g.gain, 0); to(sub.g.gain, 0); to(skid.g.gain, 0) }
      if (siren != null && siren < 140) {
        to(s.o.frequency, 700 + 420 * Math.abs(((time * 1.6) % 2) - 1), 0.02)
        to(s.g.gain, 0.07 * (1 - siren / 140))
      } else to(s.g.gain, 0)
      to(w.g.gain, surf * (0.05 + 0.035 * Math.sin(time * 0.7)), 0.3)
    },
    silence() { if (nodes) for (const n of Object.values(nodes)) to(n.g.gain, 0, 0.01) },
    destroy() { if (nodes) for (const n of Object.values(nodes)) { n.o.stop(); n.g.disconnect() } nodes = null },
  }
}
