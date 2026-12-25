// Engine, tyres, nitro and sirens, plus two original music loops. Uses the shell's audio buses.
import { clamp } from './core.js';

export function createSound(audio) {
  let nodes = null, rpm = 0, gear = 0;
  function start() {
    const a = audio.ctx;
    if (nodes || !a) return;
    const gain = v => { const g = a.createGain(); g.gain.value = v; return g; };
    const osc = (type, freq) => { const o = a.createOscillator(); o.type = type; o.frequency.value = freq; o.start(); return o; };
    const buf = a.createBuffer(1, a.sampleRate, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const noise = a.createBufferSource(); noise.buffer = buf; noise.loop = true; noise.start();
    const filt = (type, f, q) => { const b = a.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };

    const engA = osc('sawtooth', 60), engB = osc('square', 30), engF = filt('lowpass', 500, 2), engG = gain(0);
    engA.connect(engF); const sub = gain(0.6); engB.connect(sub); sub.connect(engF); engF.connect(engG); engG.connect(audio.sfx);
    const skidF = filt('bandpass', 1500, 4), skidG = gain(0); noise.connect(skidF); skidF.connect(skidG); skidG.connect(audio.sfx);
    const boostF = filt('highpass', 2600, 0.7), boostG = gain(0); noise.connect(boostF); boostF.connect(boostG); boostG.connect(audio.sfx);
    const siren = osc('triangle', 700), lfo = osc('square', 1.6), depth = gain(160), sirenG = gain(0);
    lfo.connect(depth); depth.connect(siren.frequency); siren.connect(sirenG); sirenG.connect(audio.sfx);
    // A second, slightly detuned voice thickens the engine; filtered noise is the wind at speed.
    const engC = osc('sawtooth', 61), thick = gain(0.5); engC.connect(thick); thick.connect(engF);
    const windF = filt('lowpass', 420, 0.6), windG = gain(0); noise.connect(windF); windF.connect(windG); windG.connect(audio.sfx);
    nodes = { sources: [engA, engB, engC, noise, siren, lfo], all: [engF, engG, sub, thick, skidF, skidG, boostF, boostG, depth, sirenG, windF, windG], engA, engB, engC, engF, engG, skidF, skidG, boostG, sirenG, windF, windG };
  }

  return {
    update(car, throttle, sirenLevel, dt) {
      start();
      if (!nodes || !car) return;
      const t = audio.ctx.currentTime;
      const set = (p, v) => p.setTargetAtTime(v, t, 0.05);
      const sp = Math.abs(car.speed) / car.stats.speed;
      // Six imaginary gears: pitch climbs and drops back on each shift.
      const g = Math.min(5, Math.floor(sp * 5.4));
      const inGear = clamp(sp * 5.4 - g, 0, 1.3);
      const target = 0.25 + inGear * 0.6 + g * 0.05 + (car.boosting ? 0.15 : 0);
      rpm += (target - rpm) * Math.min(1, dt * (g !== gear ? 20 : 8));
      gear = g;
      // Bigger engines sit lower: each car has its own voice.
      const f = (42 + rpm * 120) * clamp(1.5 - car.stats.accel / 46, 0.82, 1.12);
      set(nodes.engA.frequency, f); set(nodes.engB.frequency, f * 0.5); set(nodes.engC.frequency, f * 1.006 + 0.7);
      const wind = clamp(Math.abs(car.speed) / 85, 0, 1.2);
      set(nodes.windG.gain, wind * wind * 0.075); set(nodes.windF.frequency, 300 + wind * 700);
      set(nodes.engF.frequency, 250 + rpm * 1400 + throttle * 500);
      set(nodes.engG.gain, 0.05 + throttle * 0.06);
      const slide = car.drifting ? clamp(Math.abs(car.slip) * 2.2, 0, 1) : 0;
      set(nodes.skidG.gain, Math.max(slide * 0.09, car.scrape * 0.14));
      set(nodes.skidF.frequency, car.scrape > 0 ? 3200 : 1300);
      set(nodes.boostG.gain, car.boosting ? 0.11 : 0);
      set(nodes.sirenG.gain, sirenLevel * 0.06);
    },
    quiet() {
      if (!nodes) return;
      for (const g of [nodes.engG, nodes.skidG, nodes.boostG, nodes.sirenG, nodes.windG]) g.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.05);
    },
    destroy() {
      if (!nodes) return;
      nodes.sources.forEach(s => { try { s.stop(); } catch (e) { /* already stopped */ } s.disconnect(); });
      nodes.all.forEach(n => n.disconnect());
      nodes = null;
    }
  };
}

const rep = (s, n) => Array(n).fill(s).join(' ');
export const SONGS = {
  menu: { bpm: 92, bars: 4, tracks: [
    { wave: 'triangle', volume: 0.5, decay: 0.5, notes: [rep('A2 - - - - - A2 - - - A2 - - - - -', 1), 'F2 - - - - - F2 - - - F2 - - - - -', 'C3 - - - - - C3 - - - C3 - - - - -', 'G2 - - - - - G2 - - - G2 - - - - -'].join(' ') },
    { wave: 'sine', volume: 0.3, decay: 0.3, notes: ['- - E4 - - - C4 - - - A3 - - - C4 -', '- - F4 - - - C4 - - - A3 - - - C4 -', '- - G4 - - - E4 - - - C4 - - - E4 -', '- - D4 - - - B3 - - - G3 - B3 - D4 -'].join(' ') }
  ], drums: { hat: '..x...x...x...x.' } },
  race: { bpm: 128, bars: 4, tracks: [
    { wave: 'sawtooth', volume: 0.28, filter: 700, decay: 0.16, notes: ['E2', 'E2', 'C2', 'D2'].map(n => rep(`${n} ${n} - ${n}`, 4)).join(' ') },
    { wave: 'square', volume: 0.12, filter: 2600, decay: 0.12, notes: ['E4 - B4 - G4 - E4 - B4 - D5 - B4 - G4 -', 'E4 - B4 - G4 - E4 - D5 - E5 - D5 - B4 -', 'C4 - G4 - E4 - C4 - G4 - B4 - G4 - E4 -', 'D4 - A4 - F#4 - D4 - A4 - C5 - A4 - F#4 -'].join(' ') }
  ], drums: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...xx' } }
};
