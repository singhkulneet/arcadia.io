import { settings, onSetting } from './settings.js'

const NOTE = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 }
const freq = n => {
  const m = /^([A-G]#?)(-?\d)$/.exec(n)
  return m ? 440 * 2 ** ((NOTE[m[1]] - 9) / 12 + (+m[2] - 4)) : 0
}

const SOUNDS = {
  click: [{ type: 'triangle', from: 620, to: 780, time: 0.05, volume: 0.25 }],
  back: [{ type: 'triangle', from: 520, to: 340, time: 0.08, volume: 0.25 }],
  confirm: [{ type: 'triangle', from: 660, time: 0.08, volume: 0.25 }, { type: 'triangle', from: 990, time: 0.16, volume: 0.25, delay: 0.07 }],
  error: [{ type: 'square', from: 180, to: 130, time: 0.18, volume: 0.15 }],
  coin: [{ type: 'square', from: 988, time: 0.06, volume: 0.12 }, { type: 'square', from: 1319, time: 0.22, volume: 0.12, delay: 0.06 }],
  whoosh: [{ noise: 1, time: 0.35, volume: 0.3, attack: 0.12, filter: [500, 2600], q: 1.2 }],
  hit: [{ noise: 1, time: 0.09, volume: 0.5, filter: [2400, 500] }, { type: 'sine', from: 190, to: 60, time: 0.12, volume: 0.6 }],
  bighit: [{ noise: 1, time: 0.25, volume: 0.6, filter: [3200, 200] }, { type: 'sine', from: 150, to: 34, time: 0.35, volume: 0.9 }],
  explode: [{ noise: 1, time: 1.1, volume: 0.8, filter: [2200, 70] }, { type: 'sine', from: 110, to: 24, time: 0.8, volume: 0.9 }],
  jump: [{ type: 'square', from: 240, to: 560, time: 0.14, volume: 0.12 }],
  land: [{ noise: 1, time: 0.08, volume: 0.35, filter: [900, 200] }],
  power: [{ type: 'sawtooth', from: 180, to: 980, time: 0.45, volume: 0.16 }, { type: 'square', from: 360, to: 1960, time: 0.45, volume: 0.07 }],
  countdown: [{ type: 'square', from: 440, time: 0.16, volume: 0.16 }],
  go: [{ type: 'square', from: 880, time: 0.5, volume: 0.18 }],
  win: ['C5', 'E5', 'G5', 'C6'].map((n, i) => ({ type: 'triangle', from: freq(n), time: i === 3 ? 0.6 : 0.16, volume: 0.35, delay: i * 0.12 })),
  lose: ['E4', 'D#4', 'D4'].map((n, i) => ({ type: 'triangle', from: freq(n), time: i === 2 ? 0.7 : 0.2, volume: 0.35, delay: i * 0.2 })),
}

class Audio {
  constructor() {
    this.ctx = null
    this.wanted = null
    this.current = null
    this.level = 1
    onSetting(k => { if (['music', 'sfx', 'muted'].includes(k)) this.applyVolume() })
  }

  /** Must run inside a tap or key press the first time: browsers block sound before that. */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext
      if (!AC) return
      const c = this.ctx = new AC({ latencyHint: 'interactive' })
      this.out = c.createDynamicsCompressor()
      this.out.threshold.value = -12
      this.out.connect(c.destination)
      this.sfx = c.createGain(); this.sfx.connect(this.out)
      this.music = c.createGain()
      this.musicFilter = c.createBiquadFilter(); this.musicFilter.type = 'lowpass'; this.musicFilter.Q.value = 0.6
      this.music.connect(this.musicFilter); this.musicFilter.connect(this.out)
      const len = c.sampleRate * 2
      this.noiseBuf = c.createBuffer(1, len, c.sampleRate)
      const d = this.noiseBuf.getChannelData(0)
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
      this.applyVolume()
      this.intensity(this.level)
      if (this.wanted) this.song(this.wanted)
    }
    if (!this.suspended && this.ctx.state !== 'running') this.ctx.resume().catch(() => {})
  }

  applyVolume() {
    if (!this.ctx) return
    const t = this.ctx.currentTime, on = settings.muted ? 0 : 1
    this.sfx.gain.setTargetAtTime(on * settings.sfx ** 1.6, t, 0.02)
    this.music.gain.setTargetAtTime(on * 0.7 * settings.music ** 1.6, t, 0.05)
  }

  /** Suspending the context stops all sound work, which matters for battery. */
  suspend() { this.suspended = true; clearInterval(this.timer); this.timer = 0; if (this.ctx) this.ctx.suspend().catch(() => {}) }
  resume() {
    this.suspended = false
    if (!this.ctx) return
    this.ctx.resume().catch(() => {})
    if (this.current) this.startTimer()
  }

  play(name, opts = {}) {
    const parts = SOUNDS[name]
    if (!parts) return
    for (const p of parts) this.synth({ ...p, volume: p.volume * (opts.volume ?? 1), rate: opts.rate, pan: opts.pan })
  }

  synth(o, dest, at) {
    const c = this.ctx
    if (!c || this.suspended || (settings.muted && !dest)) return
    const t = (at ?? c.currentTime) + (o.delay || 0)
    const time = o.time ?? 0.2, rate = o.rate ?? 1, attack = Math.min(o.attack ?? 0.004, time * 0.8)
    let src
    if (o.noise) {
      src = c.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true; src.playbackRate.value = rate
      src.start(t, Math.random())
    } else {
      src = c.createOscillator(); src.type = o.type || 'sine'
      src.frequency.setValueAtTime((o.from ?? 440) * rate, t)
      if (o.to) src.frequency.exponentialRampToValueAtTime(Math.max(1, o.to * rate), t + time)
      if (o.detune) src.detune.value = o.detune
      src.start(t)
    }
    let node = src
    if (o.filter) {
      const f = c.createBiquadFilter(); f.type = o.filterType || 'lowpass'; f.Q.value = o.q ?? 0.8
      const [a, b] = Array.isArray(o.filter) ? o.filter : [o.filter, o.filter]
      f.frequency.setValueAtTime(a, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, b), t + time)
      node.connect(f); node = f
    }
    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.volume ?? 0.3), t + attack)
    g.gain.exponentialRampToValueAtTime(0.0001, t + time)
    node.connect(g); node = g
    if (o.pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, o.pan)); node.connect(p); node = p }
    node.connect(dest || this.sfx)
    src.stop(t + time + 0.03)
    src.onended = () => node.disconnect()
  }

  song(def) {
    this.wanted = def
    if (!this.ctx) return
    if (this.current && this.current.def === def) return
    const c = this.ctx
    if (this.current) {
      const old = this.current.gain
      old.gain.setTargetAtTime(0, c.currentTime, 0.25)
      setTimeout(() => old.disconnect(), 1800)
      this.current = null
    }
    clearInterval(this.timer); this.timer = 0
    if (!def) return
    const gain = c.createGain(); gain.gain.value = 0; gain.gain.setTargetAtTime(1, c.currentTime, 0.3); gain.connect(this.music)
    const tracks = (def.tracks || []).map(t => ({ ...t, steps: t.notes.trim().split(/\s+/) }))
    const drums = Object.entries(def.drums || {}).map(([k, s]) => [k, s.replace(/[\s|]/g, '')])
    this.current = { def, gain, tracks, drums, step: 0, next: c.currentTime + 0.08, len: (def.bars || 1) * 16, dur: 15 / (def.bpm || 110) }
    if (!this.suspended) this.startTimer()
  }

  startTimer() {
    clearInterval(this.timer)
    this.timer = setInterval(() => this.schedule(), 100)
    this.schedule()
  }

  schedule() {
    const s = this.current, c = this.ctx
    if (!s || c.state !== 'running') return
    if (s.next < c.currentTime) s.next = c.currentTime + 0.03
    while (s.next < c.currentTime + 0.25) {
      if (!settings.muted && settings.music > 0) this.stepSong(s, s.step, s.next)
      s.step = (s.step + 1) % s.len
      s.next += s.dur
    }
  }

  stepSong(s, i, t) {
    for (const tr of s.tracks) {
      const n = tr.steps[i % tr.steps.length]
      if (!n || n === '-') continue
      for (const one of n.split('+')) {
        const f = freq(one)
        if (!f) continue
        this.synth({ type: tr.wave || 'triangle', from: f, time: tr.decay ?? 0.25, volume: tr.volume ?? 0.15, attack: tr.attack, filter: tr.filter, pan: tr.pan, detune: tr.detune, q: tr.q }, s.gain, t)
      }
    }
    for (const [k, pat] of s.drums) {
      if (pat[i % pat.length] !== 'x') continue
      if (k === 'kick') this.synth({ from: 140, to: 38, time: 0.22, volume: 0.7 }, s.gain, t)
      else if (k === 'snare') this.synth({ noise: 1, time: 0.15, volume: 0.32, filter: 1900, filterType: 'bandpass' }, s.gain, t)
      else if (k === 'hat') this.synth({ noise: 1, time: 0.04, volume: 0.16, filter: 7500, filterType: 'highpass' }, s.gain, t)
    }
  }

  intensity(x) {
    this.level = Math.max(0, Math.min(1, x))
    if (this.ctx) this.musicFilter.frequency.setTargetAtTime(350 * 50 ** this.level, this.ctx.currentTime, 0.2)
  }
}

export const audio = new Audio()
