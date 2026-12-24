// Engine, burner and crowd as running tones; everything else is made on the spot.
const MENU = { bpm: 104, bars: 4, tracks: [
  { wave: 'sawtooth', volume: 0.06, decay: 0.3, filter: 650, notes: 'D2 - - D2 - - F2 - G2 - - G2 - A2 - - D2 - - D2 - - F2 - A#2 - - A2 - G2 - - A#1 - - A#1 - - D2 - F2 - - F2 - G2 - - C2 - - C2 - - E2 - G2 - - A2 - C3 - -' },
  { wave: 'triangle', volume: 0.07, decay: 0.5, notes: 'D4+F4+A4 - - - - - - - - - - - - - - - D4+G4+A#4 - - - - - - - - - - - - - - - D4+F4+A#4 - - - - - - - - - - - - - - - C4+E4+G4 - - - - - - - E4+G4+C5 - - - - - - -' },
], drums: { kick: 'x.......x.x.....', hat: '..x...x...x...x.' } }
const MATCH = { bpm: 132, bars: 4, tracks: [
  { wave: 'sawtooth', volume: 0.07, decay: 0.2, filter: 900, notes: 'A1 - A2 - A1 - A2 A1 - A1 A2 - A1 - A2 - F1 - F2 - F1 - F2 F1 - F1 F2 - F1 - F2 - G1 - G2 - G1 - G2 G1 - G1 G2 - G1 - G2 - E1 - E2 - E1 - E2 E1 - E1 E2 - G1 - G2 -' },
  { wave: 'square', volume: 0.035, decay: 0.16, filter: 2200, notes: 'A4 - C5 - E5 - - A4 - - C5 - E5 - G5 - F4 - A4 - C5 - - F4 - - A4 - C5 - E5 - G4 - B4 - D5 - - G4 - - B4 - D5 - G5 - E4 - G4 - B4 - - E5 - - D5 - B4 - G4 -' },
], drums: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.xx' } }

export function createSound(audio) {
  let nodes = null
  const synth = o => audio.synth(o)
  function start() {
    const c = audio.ctx
    if (!c || nodes) return
    const eng = c.createOscillator(), sub = c.createOscillator(), filt = c.createBiquadFilter(), gain = c.createGain()
    eng.type = 'sawtooth'; sub.type = 'square'; filt.type = 'lowpass'; filt.frequency.value = 400; gain.gain.value = 0
    eng.connect(filt); sub.connect(filt); filt.connect(gain); gain.connect(audio.sfx)
    const burn = c.createBufferSource(), bf = c.createBiquadFilter(), bg = c.createGain()
    burn.buffer = audio.noiseBuf; burn.loop = true; bf.type = 'bandpass'; bf.frequency.value = 900; bf.Q.value = 0.7; bg.gain.value = 0
    burn.connect(bf); bf.connect(bg); bg.connect(audio.sfx)
    const crowd = c.createBufferSource(), cf = c.createBiquadFilter(), cg = c.createGain()
    crowd.buffer = audio.noiseBuf; crowd.loop = true; cf.type = 'bandpass'; cf.frequency.value = 560; cf.Q.value = 0.5; cg.gain.value = 0
    crowd.connect(cf); cf.connect(cg); cg.connect(audio.sfx)
    eng.start(); sub.start(); burn.start(); crowd.start()
    nodes = { eng, sub, filt, gain, burn, bf, bg, crowd, cf, cg }
  }
  return {
    music(which) { audio.song(which === 'menu' ? MENU : which === 'match' ? MATCH : null) },
    /** Call every drawn frame during a match. */
    drive(speed, boosting, on, excite) {
      start()
      const c = audio.ctx
      if (!c || !nodes) return
      const t = c.currentTime, f = 52 + speed * 3.4
      nodes.eng.frequency.setTargetAtTime(f, t, 0.05); nodes.sub.frequency.setTargetAtTime(f / 2, t, 0.05)
      nodes.filt.frequency.setTargetAtTime(300 + speed * 26, t, 0.08)
      nodes.gain.gain.setTargetAtTime(on ? 0.035 + Math.min(0.05, speed * 0.0016) : 0, t, 0.1)
      nodes.bg.gain.setTargetAtTime(on && boosting ? 0.2 : 0, t, 0.05)
      nodes.bf.frequency.setTargetAtTime(700 + speed * 22, t, 0.1)
      nodes.cg.gain.setTargetAtTime(on ? 0.03 + excite * 0.22 : 0.012, t, 0.25)
    },
    quiet() { if (nodes && audio.ctx) { const t = audio.ctx.currentTime; nodes.gain.gain.setTargetAtTime(0, t, 0.1); nodes.bg.gain.setTargetAtTime(0, t, 0.05); nodes.cg.gain.setTargetAtTime(0.012, t, 0.3) } },
    hit(power, flip) {
      const v = Math.min(1, 0.25 + power / 40)
      audio.play(power > 26 || flip ? 'bighit' : 'hit', { volume: v })
      synth({ type: 'sine', from: 260 + power * 4, to: 90, time: 0.16, volume: 0.25 * v })
      if (flip) synth({ type: 'triangle', from: 700, to: 1500, time: 0.12, volume: 0.12 })
    },
    bounce(power) { synth({ type: 'sine', from: 150, to: 60, time: 0.12, volume: Math.min(0.4, power / 50) }) },
    bump(power) { audio.play('hit', { volume: Math.min(0.8, power / 30), rate: 0.7 }) },
    jump(second) { synth({ type: 'square', from: second ? 380 : 240, to: second ? 820 : 520, time: 0.12, volume: 0.08 }) },
    dodge() { audio.play('whoosh', { volume: 0.7, rate: 1.4 }) },
    land(power) { audio.play('land', { volume: Math.min(1, power / 16) }) },
    pad(big) { if (big) audio.play('power', { volume: 0.6 }); else synth({ type: 'triangle', from: 880, to: 1320, time: 0.1, volume: 0.14 }) },
    dry() { synth({ type: 'square', from: 200, to: 120, time: 0.12, volume: 0.07 }) },
    count(go) { audio.play(go ? 'go' : 'countdown') },
    tick() { synth({ type: 'square', from: 1100, time: 0.04, volume: 0.07 }) },
    save() { synth({ type: 'triangle', from: 660, to: 990, time: 0.14, volume: 0.16 }); synth({ type: 'triangle', from: 990, to: 1320, time: 0.18, volume: 0.14, delay: 0.1 }) },
    goal(mine) {
      audio.play('explode', { volume: 0.75 })
      for (const [f, d] of mine ? [[196, 0], [247, 0], [294, 0], [392, 0.18]] : [[185, 0], [220, 0], [262, 0]]) synth({ type: 'sawtooth', from: f, time: mine ? 1.1 : 0.8, volume: 0.1, attack: 0.03, delay: d })
    },
    over(won) { audio.play(won ? 'win' : 'lose') },
    destroy() {
      if (!nodes) return
      for (const k of ['eng', 'sub', 'burn', 'crowd']) { try { nodes[k].stop() } catch (e) { /* already stopped */ } }
      for (const n of Object.values(nodes)) n.disconnect()
      nodes = null
    },
  }
}
