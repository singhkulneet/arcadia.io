// Brasswake's sound: every shot, bang and groan is synthesised when it happens. Nothing is loaded.
const GUN = {
  rifle: { f: [2600, 500], t: 0.16, thump: 150, v: 0.5 }, smg: { f: [3400, 900], t: 0.1, thump: 190, v: 0.4 }, shotgun: { f: [1800, 220], t: 0.34, thump: 95, v: 0.75 },
  sniper: { f: [2200, 180], t: 0.5, thump: 80, v: 0.8 }, lmg: { f: [2000, 380], t: 0.19, thump: 120, v: 0.55 }, pistol: { f: [3000, 700], t: 0.12, thump: 210, v: 0.42 }, launcher: { f: [700, 120], t: 0.3, thump: 70, v: 0.6 }, special: { f: [5200, 2400], t: 0.07, thump: 0, v: 0.22 },
}
export function createSound(audio) {
  const syn = o => audio.synth(o)
  const far = d => 1 / (1 + d * d * 0.004)
  return {
    shot(w, mine, d = 0, pan = 0) {
      const g = GUN[w.cls], v = g.v * (mine ? 1 : 0.75 * far(d)), r = 0.94 + Math.random() * 0.12
      if (v < 0.015) return
      syn({ noise: 1, time: g.t * (mine ? 1 : 1 + d * 0.01), volume: v, filter: [g.f[0] * r / (1 + d * 0.02), g.f[1]], pan, attack: 0.001 })
      if (g.thump) syn({ type: 'sine', from: g.thump * r, to: g.thump * 0.4, time: g.t * 0.8, volume: v * 0.9, pan })
      if (w.cls === 'special') syn({ type: 'sawtooth', from: 900 * r, to: 300, time: 0.06, volume: v * 0.5, pan })
      if (mine && (w.cls === 'sniper' || w.cls === 'shotgun')) syn({ noise: 1, time: 0.7, volume: 0.12, filter: [900, 200], delay: 0.08 })
    },
    whistle(d, pan) { syn({ type: 'sine', from: 1900, to: 500, time: 1.05, volume: Math.min(0.5, 0.9 * far(d * 0.5)), pan, attack: 0.2 }) },
    boom(d, pan) { const v = Math.min(1, 1.4 * far(d * 0.6)); syn({ noise: 1, time: 0.9, volume: v, filter: [1400, 60], pan, attack: 0.002 }); syn({ type: 'sine', from: 90, to: 28, time: 0.7, volume: v, pan }) },
    reload() { syn({ noise: 1, time: 0.05, volume: 0.25, filter: 2400, filterType: 'bandpass' }); syn({ noise: 1, time: 0.06, volume: 0.3, filter: 1500, filterType: 'bandpass', delay: 0.28 }) },
    loaded() { syn({ noise: 1, time: 0.05, volume: 0.32, filter: 3200, filterType: 'bandpass' }); syn({ type: 'square', from: 240, to: 160, time: 0.04, volume: 0.12 }) },
    dry() { syn({ type: 'square', from: 900, to: 700, time: 0.03, volume: 0.16 }) },
    swap() { syn({ noise: 1, time: 0.09, volume: 0.18, filter: [600, 2400], filterType: 'bandpass' }) },
    hit(head, kill) { syn({ type: 'square', from: kill ? 520 : head ? 1500 : 1050, to: kill ? 180 : head ? 1900 : 900, time: kill ? 0.16 : 0.045, volume: kill ? 0.3 : 0.2 }); if (head) syn({ type: 'sine', from: 2400, time: 0.12, volume: 0.14, delay: 0.02 }) },
    hurt() { syn({ noise: 1, time: 0.12, volume: 0.4, filter: [500, 150] }); syn({ type: 'sine', from: 130, to: 70, time: 0.14, volume: 0.4 }) },
    step(run, mine, d = 0, pan = 0) { const v = (mine ? 0.11 : 0.16 * far(d * 2)) * (run ? 1.3 : 1); if (v > 0.01) syn({ noise: 1, time: 0.06, volume: v, filter: [500 + Math.random() * 300, 160], pan }) },
    knife() { syn({ noise: 1, time: 0.14, volume: 0.3, filter: [900, 4200], filterType: 'bandpass' }) },
    stab() { syn({ noise: 1, time: 0.1, volume: 0.45, filter: [1800, 300] }) },
    toss() { syn({ noise: 1, time: 0.16, volume: 0.2, filter: [500, 1800], filterType: 'bandpass' }) },
    clink(d, pan) { syn({ type: 'triangle', from: 2100 + Math.random() * 500, to: 1500, time: 0.06, volume: 0.2 * far(d), pan }) },
    groan(d, pan) { const v = 0.3 * far(d * 1.4); if (v > 0.01) syn({ type: 'sawtooth', from: 95 + Math.random() * 50, to: 60 + Math.random() * 30, time: 0.5 + Math.random() * 0.4, volume: v, filter: [700, 280], pan, attack: 0.08 }) },
    zhit(d, pan) { syn({ noise: 1, time: 0.16, volume: 0.5 * far(d), filter: [700, 200], pan }) },
    wave() { for (const [f, dl] of [[110, 0], [104, 0.35], [98, 0.7]]) syn({ type: 'sawtooth', from: f, to: f * 0.98, time: 0.9, volume: 0.3, filter: [900, 300], delay: dl, attack: 0.05 }) },
    cleared() { for (const [f, dl] of [[392, 0], [523, 0.12], [659, 0.24]]) syn({ type: 'triangle', from: f, time: 0.3, volume: 0.22, delay: dl }) },
    flag(good) { const n = good ? [523, 659, 784] : [392, 330, 262]; n.forEach((f, i) => syn({ type: 'square', from: f, time: 0.16, volume: 0.16, delay: i * 0.1, filter: 2400 })) },
    buy() { audio.play('coin'); syn({ noise: 1, time: 0.06, volume: 0.3, filter: 2600, filterType: 'bandpass', delay: 0.1 }) },
    power() { for (const [f, dl] of [[440, 0], [660, 0.07], [880, 0.14], [1320, 0.21]]) syn({ type: 'triangle', from: f, time: 0.22, volume: 0.2, delay: dl }) },
    streak() { for (const [f, dl] of [[660, 0], [990, 0.09]]) syn({ type: 'square', from: f, time: 0.14, volume: 0.14, delay: dl, filter: 3000 }) },
    music(kind) {
      if (kind === 'menu') audio.song({ bpm: 92, bars: 4, tracks: [
        { wave: 'sawtooth', volume: 0.09, filter: 700, decay: 0.5, notes: 'd2 - - d2 - - d2 - f2 - - f2 - - c2 -  d2 - - d2 - - d2 - a1 - - a1 - - c2 -' },
        { wave: 'triangle', volume: 0.1, decay: 0.7, notes: 'd4 - - - a4 - - - f4 - - - e4 - - -  d4 - - - a4 - - - c5 - - - a4 - g4 -' },
        { wave: 'square', volume: 0.035, filter: 1800, decay: 0.15, notes: 'd5 a4 d5 a4 d5 a4 d5 a4 f5 c5 f5 c5 e5 c5 e5 c5' }],
      drums: { kick: 'x.....x...x.....', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.xx' } })
      else if (kind === 'fight') audio.song({ bpm: 118, bars: 4, tracks: [
        { wave: 'sawtooth', volume: 0.08, filter: 600, decay: 0.22, notes: 'e2 e2 - e2 - e2 g2 - e2 e2 - e2 - d2 d2 -  e2 e2 - e2 - e2 g2 - a2 a2 - g2 - d2 d2 -' },
        { wave: 'square', volume: 0.03, filter: 1500, decay: 0.12, notes: '- - e4 - - - e4 - - - g4 - - - d4 -' }],
      drums: { kick: 'x..x..x.x..x..x.', snare: '....x.......x..x', hat: '..x...x...x...x.' } })
      else if (kind === 'dead') audio.song({ bpm: 70, bars: 4, tracks: [
        { wave: 'sawtooth', volume: 0.08, filter: 420, decay: 1.4, notes: 'c2 - - - - - - - eb2 - - - - - - -  c2 - - - - - - - b1 - - - - - - -' },
        { wave: 'triangle', volume: 0.06, decay: 0.9, notes: '- - - - g4 - - - - - - - gb4 - - -  - - - - g4 - - - - - eb4 - - - - -' }],
      drums: { kick: 'x.......x.......', hat: '....x.......x...' } })
      else audio.song(null)
    },
  }
}
