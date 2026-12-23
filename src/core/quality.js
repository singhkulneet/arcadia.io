import { settings, reducedMotion } from './settings.js'

const LEVELS = [
  { shadows: false, reflections: false, bloom: false, particles: 0.3, drawDistance: 0.5, dprCap: 1.25 },
  { shadows: false, reflections: false, bloom: true, particles: 0.5, drawDistance: 0.7, dprCap: 1.5 },
  { shadows: true, reflections: true, bloom: true, particles: 0.8, drawDistance: 0.9, dprCap: 2 },
  { shadows: true, reflections: true, bloom: true, particles: 1, drawDistance: 1, dprCap: 3 },
]

export function makeQuality(tier, level) {
  const { dprCap, ...detail } = LEVELS[level]
  return { tier, level, fps: tier === 'saver' ? 30 : 60, ...detail, dprCap }
}

const COMPUTER = matchMedia('(pointer: fine)').matches

/**
 * Picks the detail level, and on "balanced" lowers it when frames run late.
 * An iPhone in Low Power Mode holds pages to 30 fps whatever we draw, so a drop
 * that doesn't help is undone, and adapting stops.
 */
export class QualityGovernor {
  constructor(onChange) {
    this.onChange = onChange
    this.reset()
  }

  reset() {
    this.tier = settings.quality
    this.level = this.tier === 'saver' ? 0 : this.tier === 'max' ? 3 : COMPUTER ? 3 : 2 // computers start at full detail and step down if they must
    this.frozen = this.tier !== 'balanced'
    this.trial = null
    this.restartWindow(90)
    this.current = makeQuality(this.tier, this.level)
  }

  restartWindow(skip = 30) { this.skip = skip; this.samples = [] }

  apply(level) {
    this.level = level
    this.current = makeQuality(this.tier, level)
    this.restartWindow(45)
    this.onChange(this.current)
  }

  /** interval: ms between drawn frames. */
  frame(interval) {
    if (this.frozen || interval > 250) return
    if (this.skip > 0) { this.skip--; return }
    this.samples.push(interval)
    if (this.samples.length < 120) return
    const sorted = this.samples.sort((a, b) => a - b)
    const typical = sorted[60]
    this.restartWindow(0)

    if (this.trial) {
      const { from, before } = this.trial
      if (typical < before * 0.88) this.trial = null           // it helped, keep it
      else if (this.level > 0 && from - this.level < 2) return this.apply(this.level - 1)
      else { this.trial = null; this.frozen = true; return this.apply(from) } // capped by the system
    }
    if (typical > 20 && this.level > 0) {
      this.trial = { from: this.level, before: typical }
      this.apply(this.level - 1)
    }
  }
}

export function measureView(quality) {
  const w = window.innerWidth, h = window.innerHeight
  let dpr = Math.min(window.devicePixelRatio || 1, quality.dprCap)
  // Never render more pixels than a 1440p-ish screen (4K-ish on max): beyond that it costs heat, not looks.
  const cap = quality.tier === 'max' ? 8.3e6 : quality.level >= 2 ? 3.7e6 : 2e6
  dpr = Math.min(dpr, Math.sqrt(cap / Math.max(1, w * h)))
  return { w, h, dpr, portrait: h > w }
}

export const publicSettings = () => ({ reducedMotion: reducedMotion(), haptics: settings.haptics })
