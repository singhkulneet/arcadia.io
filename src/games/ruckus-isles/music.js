// The jukebox: the game's own tracks, played step by step so the player can pick, skip and turn them down.
import { SONGS } from './sound.js'

const NOTE = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 }
const freq = n => { const m = /^([A-G]#?)(-?\d)$/.exec(n); return m ? 440 * 2 ** ((NOTE[m[1]] - 9) / 12 + (+m[2] - 4)) : 0 }
export const LEVELS = [0, 0.3, 0.65, 1]
export const LEVEL_NAMES = ['Off', 'Low', 'Medium', 'Full']

export const TRACKS = [
  { id: 'menu', name: 'Harbour Lights' }, { id: 'meadow', name: 'Kite Weather' }, { id: 'harbor', name: 'Salt and Rope' },
  { id: 'forge', name: 'Red Anvil' }, { id: 'frost', name: 'Bell Under Aurora' }, { id: 'clock', name: 'Runaway Gears' },
  { id: 'duel', name: 'Two Moons' }, { id: 'sunrise', name: 'Over the Last Isle' }, { id: 'royale', name: 'Royal Ruckus' },
]

export function createMusic(audio) {
  let gain = null, echo = null, song = null, step = 0, next = 0, timer = 0, level = 1, current = null, held = false

  function wire() {
    if (gain || !audio.ctx) return !!gain
    const c = audio.ctx
    gain = c.createGain(); gain.gain.value = level; gain.connect(audio.music)
    // A short, quiet echo gives the melodies some air.
    echo = c.createGain(); echo.gain.value = 0.28
    const delay = c.createDelay(1), back = c.createGain()
    delay.delayTime.value = 0.27; back.gain.value = 0.3
    echo.connect(delay); delay.connect(back); back.connect(delay); delay.connect(gain)
    return true
  }

  function tick() {
    const c = audio.ctx
    if (!song || !c || c.state !== 'running' || !level) return
    if (next < c.currentTime) next = c.currentTime + 0.04
    while (next < c.currentTime + 0.25) {
      for (const t of song.tracks) {
        const n = t.steps[step % t.steps.length]
        if (!n || n === '-') continue
        for (const one of n.split('+')) {
          const f = freq(one)
          if (!f) continue
          const o = { type: t.wave || 'triangle', from: f, time: t.decay ?? 0.25, volume: t.volume ?? 0.15, filter: t.filter }
          audio.synth(o, gain, next)
          // Melody lines get a detuned twin and the echo.
          if (t.lead) { audio.synth({ ...o, volume: o.volume * 0.5, detune: 9 }, gain, next); audio.synth({ ...o, volume: o.volume * 0.45 }, echo, next) }
        }
      }
      for (const [k, pat] of song.drums) {
        if (pat[step % pat.length] !== 'x') continue
        if (k === 'kick') audio.synth({ from: 140, to: 38, time: 0.22, volume: 0.7 }, gain, next)
        else if (k === 'snare') { audio.synth({ noise: 1, time: 0.15, volume: 0.3, filter: 1900, filterType: 'bandpass' }, gain, next); audio.synth({ type: 'triangle', from: 190, to: 120, time: 0.09, volume: 0.2 }, gain, next) } else if (k === 'hat') audio.synth({ noise: 1, time: 0.04, volume: 0.13, filter: 7500, filterType: 'highpass' }, gain, next)
      }
      step = (step + 1) % song.len
      next += song.dur
    }
  }

  const api = {
    get current() { return current },
    name: () => (TRACKS.find(t => t.id === current) || TRACKS[0]).name,
    play(id) {
      const def = SONGS[id] || SONGS.menu
      current = SONGS[id] ? id : 'menu'
      if (song && song.def === def) return
      song = { def, tracks: def.tracks.map((t, i) => ({ ...t, lead: i === 0, steps: t.notes.trim().split(/\s+/) })), drums: Object.entries(def.drums || {}), len: def.bars * 16, dur: 15 / def.bpm }
      step = 0; next = 0
      api.resume()
    },
    skip() { api.play(TRACKS[(TRACKS.findIndex(t => t.id === current) + 1) % TRACKS.length].id); return api.name() },
    volume(i) { level = LEVELS[i] ?? 1; if (gain) gain.gain.value = level },
    resume() { held = false; clearInterval(timer); timer = setInterval(() => { if (!held && wire()) tick() }, 100) },
    pause() { held = true; clearInterval(timer); timer = 0 },
    stop() { api.pause(); song = null; current = null; if (gain) { gain.disconnect(); echo.disconnect(); gain = null } },
  }
  return api
}
