// Engine, wind and warnings, made from oscillators and noise. Everything hangs off the shell's sound-effects bus.
export function createSound(audio) {
  let nodes = null, kind = ''
  function build(engine) {
    const c = audio.ctx; if (!c) return
    stop(); kind = engine
    const out = c.createGain(); out.gain.value = 0; out.connect(audio.sfx)
    const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0); let b = 0
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b = b * 0.6 + w * 0.4; d[i] = b }
    const noise = () => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.start(); return s }
    const eng = c.createGain(); eng.gain.value = 0; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500; eng.connect(lp); lp.connect(out)
    const o1 = c.createOscillator(), o2 = c.createOscillator(), o3 = c.createOscillator(); const src = [o1, o2, o3]
    if (engine === 'prop') { o1.type = 'sawtooth'; o2.type = 'square'; o3.type = 'sawtooth'; const g2 = c.createGain(); g2.gain.value = 0.5; o1.connect(eng); o2.connect(g2); g2.connect(eng); const g3 = c.createGain(); g3.gain.value = 0.35; o3.connect(g3); g3.connect(eng) }
    else { o1.type = 'sine'; o2.type = 'sine'; o3.type = 'triangle'; const g1 = c.createGain(); g1.gain.value = 0.12; o1.connect(g1); g1.connect(out); const g2 = c.createGain(); g2.gain.value = 0.06; o2.connect(g2); g2.connect(out); const g3 = c.createGain(); g3.gain.value = 0.2; o3.connect(g3); g3.connect(eng) }
    for (const o of src) o.start()
    const roar = noise(), rf = c.createBiquadFilter(), rg = c.createGain(); rf.type = 'bandpass'; rf.frequency.value = 400; rf.Q.value = 0.6; rg.gain.value = 0; roar.connect(rf); rf.connect(rg); rg.connect(out)
    const wind = noise(), wf = c.createBiquadFilter(), wg = c.createGain(); wf.type = 'bandpass'; wf.frequency.value = 900; wf.Q.value = 0.4; wg.gain.value = 0; wind.connect(wf); wf.connect(wg); wg.connect(out)
    const horn = c.createOscillator(), hg = c.createGain(); horn.type = 'square'; horn.frequency.value = 520; hg.gain.value = 0; horn.connect(hg); hg.connect(out); horn.start()
    nodes = { c, out, eng, lp, o1, o2, o3, rf, rg, wf, wg, hg, all: [...src, roar, wind, horn] }
  }
  function stop() { if (!nodes) return; for (const n of nodes.all) { try { n.stop() } catch (_) {} } nodes.out.disconnect(); nodes = null }
  return {
    /** Call every frame of a flight. inside: 0 outside the aeroplane, 1 in the cockpit. */
    fly(f, inside, cruise) {
      if (!audio.ctx) return
      if (!nodes || kind !== f.plane.engine) build(f.plane.engine)
      if (!nodes) return
      const n = nodes, t = n.c.currentTime, p = f.crashed ? 0 : f.power, set = (param, v) => param.setTargetAtTime(v, t, 0.08)
      set(n.out.gain, f.crashed ? 0 : 0.55)
      if (kind === 'prop') { const hz = 38 + p * 62; set(n.o1.frequency, hz); set(n.o2.frequency, hz * 2.01); set(n.o3.frequency, hz * 0.5); set(n.eng.gain, 0.10 + p * 0.16); set(n.lp.frequency, 260 + p * 900 - inside * 120); set(n.rg.gain, 0.03 + p * 0.08); set(n.rf.frequency, 300 + p * 500) }
      else { set(n.o1.frequency, 900 + p * 2600); set(n.o2.frequency, 1350 + p * 3900); set(n.o3.frequency, 60 + p * 90); set(n.eng.gain, 0.05 + p * 0.1); set(n.lp.frequency, 300 + p * 600); set(n.rg.gain, 0.05 + p * 0.3 * (cruise ? 0.5 : 1)); set(n.rf.frequency, 250 + p * 900) }
      const q = Math.min(1, (f.ias / 130) ** 2)
      set(n.wg.gain, q * 0.22 + (f.onGround ? Math.min(0.12, f.gs / 300) : 0)); set(n.wf.frequency, 500 + q * 1800)
      set(n.hg.gain, f.stalled && Math.floor(t * 5) % 2 ? 0.05 : 0)
    },
    quiet() { if (nodes) nodes.out.gain.setTargetAtTime(0, nodes.c.currentTime, 0.1) },
    gear() { audio.synth({ type: 'square', from: 90, to: 60, time: 0.5, volume: 0.12, filter: 500 }); audio.synth({ noise: true, time: 0.12, volume: 0.2, filter: 900 }) },
    flaps() { audio.synth({ type: 'sawtooth', from: 180, to: 240, time: 0.7, volume: 0.06, filter: 700 }) },
    touchdown(sink) { audio.synth({ noise: true, time: 0.28, volume: Math.min(0.5, 0.15 + sink * 0.1), filter: 2400 }); audio.play('land', { volume: Math.min(1, 0.4 + sink * 0.2) }) },
    ring() { audio.play('coin') },
    crash() { audio.play('explode') },
    menu() {
      audio.song({ bpm: 72, bars: 4, tracks: [
        { wave: 'sine', volume: 0.16, decay: 2.2, notes: 'C4 - - - G4 - - - E4 - - - G4 - - - A3 - - - E4 - - - C4 - - - E4 - - - F3 - - - C4 - - - A3 - - - C4 - - - G3 - - - D4 - - - B3 - - - D4 - - -' },
        { wave: 'triangle', volume: 0.1, decay: 3, notes: 'C2 - - - - - - - - - - - - - - - A1 - - - - - - - - - - - - - - - F1 - - - - - - - - - - - - - - - G1 - - - - - - - - - - - - - - -' },
        { wave: 'sine', volume: 0.07, decay: 1.4, filter: 2400, notes: '- - - - - - E5 - - - - - D5 - - - - - - - - - C5 - - - - - B4 - - - - - - - - - A4 - - - - - C5 - - - - - - - - - B4 - - - - - D5 - - -' },
      ] })
    },
    song(off) { if (off) audio.song(null) },
    destroy() { stop() },
  }
}
