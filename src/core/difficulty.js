// Nine steps from Fun to Brutal. Games are tuned at three of them (1, 5 and 9) and `mix` fills in the ones between.
export const STEPS = 9
export const TIERS = [
  { id: 'fun', label: 'Fun', assist: 1, reward: 1 },
  { id: 'hard', label: 'Hard', assist: 0.4, reward: 1.5 },
  { id: 'brutal', label: 'Brutal', assist: 0, reward: 2.25 },
]
const NOTES = ['Forgiving, with light assists.', 'A little less help.', 'Opponents wake up.', 'Nearly Hard, still counts as Fun.', 'Smarter opponents, better rewards.', 'Fewer second chances.', 'They read your habits.', 'One step from Brutal.', 'No assists. Mistakes get punished.']

/** Reads a stored difficulty: a step, or a name from before there were steps. */
export const toStep = d => typeof d === 'string' ? Math.max(0, TIERS.findIndex(t => t.id === d)) * 4 + 1 : Math.min(STEPS, Math.max(1, Math.round(d) || 1))
const tierOf = step => Math.floor((step - 1) / 4)
export const stepLabel = step => `${step} · ${TIERS[tierOf(step)].label}`
export const stepNote = step => NOTES[step - 1]

const lerp3 = (a, b, c, t) => t <= 1 ? a + (b - a) * t : b + (c - b) * (t - 1)
function blend(v, t) {
  if (v.every(x => typeof x === 'number')) { const n = lerp3(...v, t); return v.every(Number.isInteger) ? Math.round(n) : n }
  if (v.every(x => Array.isArray(x) && x.length === v[0].length)) return v[0].map((_, i) => blend(v.map(x => x[i]), t))
  return v[Math.floor(t)] // names, colours and on/off rules arrive with their tier
}

/** What a game sees as ctx.difficulty. It can change while the game runs, and everything read from it follows. */
export class Difficulty {
  constructor(step) { this.tables = new Map(); this.listeners = new Set(); this.set(step) }

  set(step) {
    this.step = toStep(step)
    this.t = (this.step - 1) / 4                // 0 Fun, 1 Hard, 2 Brutal, and between
    this.level = tierOf(this.step)              // 0, 1 or 2: the last tier reached. Records and stars use this
    const tier = TIERS[this.level]
    this.id = tier.id; this.label = stepLabel(this.step)
    this.assist = lerp3(...TIERS.map(x => x.assist), this.t)
    this.reward = lerp3(...TIERS.map(x => x.reward), this.t)
    for (const [rows, live] of this.tables) this.fill(rows, live)
    for (const f of this.listeners) f(this)
  }

  /**
   * mix([a, b, c]) gives the value for this difficulty from its Fun, Hard and Brutal values.
   * With three objects it gives one object that is kept up to date, so it can be read once and held on to.
   */
  mix(rows) {
    const plain = rows.every(r => r && typeof r === 'object' && !Array.isArray(r))
    if (!plain) return blend(rows, this.t)
    if (!this.tables.has(rows)) this.tables.set(rows, this.fill(rows, {}))
    return this.tables.get(rows)
  }
  fill(rows, live) {
    for (const k of new Set(rows.flatMap(Object.keys))) live[k] = blend(rows.map(r => r[k]), this.t)
    return live
  }

  /** Runs f whenever the player changes the difficulty during this session. */
  onChange(f) { this.listeners.add(f) }
}
