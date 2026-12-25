// The computer opponent. It plays through the same pad as a person, sees the player a little late, and
// gets sharper with difficulty: how fast it reacts, how often it guards, and how it follows up a hit.
import { IDLE_PAD } from './sim.js'
import { METER_MAX } from './combat.js'

const SKILL = [
  { react: 26, guard: 0.14, think: [26, 56], aggress: 0.45, combo: 1, anti: 0.1, punish: 0.05, special: 0.14, super: 0.25, low: 0, parry: 0, tech: 0 },
  { react: 14, guard: 0.52, think: [10, 28], aggress: 0.65, combo: 3, anti: 0.5, punish: 0.45, special: 0.25, super: 0.7, low: 0.6, parry: 0.1, tech: 0.25 },
  { react: 7, guard: 0.84, think: [2, 12], aggress: 0.78, combo: 5, anti: 0.85, punish: 0.9, special: 0.3, super: 1, low: 0.95, parry: 0.32, tech: 0.65 },
]

export class AI {
  /** t 0..2 is the difficulty, edge 0..1 sharpens it a little further up the arcade ladder. */
  constructor(t, edge = 0, rand = Math.random) {
    this.edge = edge
    this.setLevel(t)
    this.rand = rand
    this.queue = []
    this.history = []
    this.wait = 30
    this.seen = ''
    this.wasHitting = false
  }

  setLevel(t) {
    const at = Math.min(2, t + this.edge * 0.6), i = Math.min(1, Math.floor(at)), a = SKILL[i], b = SKILL[i + 1], u = at - i
    this.k = {}
    for (const key in a) this.k[key] = Array.isArray(a[key]) ? a[key].map((v, n) => v + (b[key][n] - v) * u) : a[key] + (b[key] - a[key]) * u
  }

  press(button, dir = {}, frames = 3) { return { n: frames, pad: { ...dir, [button]: true } } }
  hold(dir, n) { return { n, pad: dir } }

  pad(sim, i) {
    const me = sim.f[i], foe = sim.f[1 - i], k = this.k, r = this.rand
    if (sim.phase !== 'fight') { this.queue.length = 0; return IDLE_PAD }
    this.history.push({ state: foe.state, move: foe.move, t: foe.t, y: foe.y, x: foe.x })
    if (this.history.length > 40) this.history.shift()
    const then = this.history[Math.max(0, this.history.length - 1 - Math.round(k.react))]
    const dist = Math.abs(foe.x - me.x), toward = foe.x > me.x ? 1 : -1
    const fwd = { x: toward }, back = { x: -toward }, down = { y: 1 }

    if (['hit', 'airhit', 'down', 'thrown', 'getup', 'dizzy', 'splat'].includes(me.state)) this.queue.length = 0

    // A sharp opponent sometimes taps guard at the last instant for a parry.
    const fm = foe.move
    if (k.parry && foe.state === 'attack' && fm.box && foe.t === Math.max(1, fm.st - 3) && dist < 1.8 && me.neutral && !me.prev.block && r() < k.parry) {
      this.queue = [this.hold({ block: true }, 12)]
    }
    // Sharper opponents break throws and roll back to their feet.
    if (me.state === 'thrown' && me.techT === 8 && r() < k.tech) return { ...IDLE_PAD, grab: true }
    if (me.state === 'airhit') { if (this.rise == null) this.rise = r() < k.tech; if (this.rise && me.vy < 0 && me.y < 0.6) return { ...IDLE_PAD, block: true } } else this.rise = null
    // A stunned player is an invitation.
    if (me.neutral && (foe.state === 'dizzy' || foe.state === 'splat') && dist < 2.2 && !this.queue.length && r() < 0.1 + k.punish * 0.3) this.combo(me, true)

    // Follow up a connected hit.
    const hitting = me.state === 'attack' && me.connected && (foe.state === 'hit' || foe.state === 'airhit')
    if (hitting && !this.wasHitting && k.combo > 1 && r() < 0.3 + k.punish * 0.6) this.combo(me)
    this.wasHitting = hitting || (this.wasHitting && foe.combo > 0)

    // Answer an attack or a projectile, once per attack.
    const threat = then.state === 'attack' && then.move && dist < (then.move.special ? 3.4 : 1.9)
    const shot = sim.projectiles.find(p => p.owner !== i && Math.abs(p.x - me.x) < 1.2 + Math.abs(p.vx) * k.react / 60 && (me.x - p.x) * p.vx > 0)
    const id = threat ? then.move.name + (sim.clock + then.t) : shot ? 'shot' + shot.move.name + shot.life : ''
    if (id && id !== this.seen && me.neutral) {
      this.seen = id
      if (r() < k.guard) {
        const low = (threat ? then.move.h === 'low' : shot.wave) && r() < k.low
        this.queue = [this.hold(low ? { block: true, y: 1 } : { block: true }, threat ? 24 : 30)]
      } else if (shot && r() < k.anti) this.queue = [this.hold({ y: -1, x: toward }, 6)]
    }

    // Punish a whiffed or blocked attack.
    if (me.neutral && then.state === 'attack' && then.move && then.t > then.move.st + then.move.ac && dist < 1.7 && foe.state === 'attack' && r() < k.punish / 8) {
      this.queue = []
      this.combo(me, true)
    }

    // Swat a jumper out of the air.
    if (me.neutral && then.y > 0.5 && dist < 1.9 && this.history.length > 8 && then.state !== 'airhit' && r() < k.anti / 9) {
      this.queue = [r() < 0.5 ? this.press('special', down) : this.press('punch', down)]
    }

    const step = this.queue[0]
    if (step) {
      if (--step.n <= 0) this.queue.shift()
      return { ...IDLE_PAD, ...step.pad }
    }
    if (this.wait > 0) { this.wait--; return IDLE_PAD }
    if (!me.neutral) return IDLE_PAD
    this.plan(me, foe, dist, fwd, back)
    this.wait = Math.round(k.think[0] + r() * (k.think[1] - k.think[0]))
    return IDLE_PAD
  }

  combo(me, fresh) {
    const k = this.k, r = this.rand, q = []
    const n = Math.max(1, Math.round(k.combo * (0.5 + r() * 0.5)))
    if (fresh) q.push(this.press('punch'), this.hold({}, 7))
    for (let j = 0; j < Math.min(2, n); j++) q.push(this.press('punch'), this.hold({}, 9))
    if (n >= 3) {
      if (me.meter >= METER_MAX && r() < k.super) q.push(this.press('super'))
      else q.push(this.press('special', r() < 0.5 ? { x: me.face } : {}))
    }
    this.queue = q
  }

  plan(me, foe, dist, fwd, back) {
    const k = this.k, r = this.rand, toward = fwd.x
    const specials = me.def.specials
    const zoner = Object.entries(specials).filter(([, m]) => m.kind === 'proj' || m.kind === 'wave')
    const dirOf = key => key === 'd' ? { y: 1 } : key === 'f' ? fwd : key === 'b' ? back : {}
    const useSpecial = key => this.press('special', dirOf(key))
    let q
    if (foe.state === 'down' || foe.state === 'getup') q = dist < 1.6 ? [this.hold(back, 10)] : [this.hold(fwd, 14)]
    else if (me.meter >= METER_MAX && dist < 2 && r() < k.super * 0.35) q = [this.press('super')]
    else if (me.meter >= 50 && me.meter < METER_MAX && dist < 2.4 && r() < k.super * 0.08) q = [this.press('super', r() < 0.5 ? fwd : {})]
    else if (dist > 2.6) {
      if (zoner.length && r() < k.special * 1.4) q = [useSpecial(zoner[Math.floor(r() * zoner.length)][0])]
      else if (r() < k.aggress) q = r() < 0.3 ? [this.hold(fwd, 3), this.hold({}, 3), this.hold(fwd, 4)] : [this.hold(fwd, 20 + r() * 24 | 0)]
      else q = [this.hold({}, 20)]
    } else if (dist > 1.5) {
      const x = r()
      if (x < k.special) {
        const keys = Object.keys(specials).filter(key => specials[key].kind !== 'counter' && specials[key].kind !== 'grabx')
        q = [useSpecial(keys[Math.floor(r() * keys.length)])]
      } else if (x < k.special + 0.18) q = [this.hold({ y: -1, x: toward }, 6), this.hold({}, 18), this.press('kick'), this.hold({}, 14), this.press('punch')]
      else if (x < k.aggress + 0.2) q = [this.hold(fwd, 14 + r() * 14 | 0), this.press('punch'), this.hold({}, 9), this.press('punch')]
      else if (x < 0.9) q = [this.press('kick')]
      else q = [this.hold(back, 16)]
    } else {
      const x = r()
      if (x < k.aggress * 0.55) q = [this.press('punch'), this.hold({}, 10), this.press('punch'), this.hold({}, 10), this.press(r() < k.special + 0.2 ? 'special' : 'punch')]
      else if (x < k.aggress * 0.55 + 0.14) q = [this.press('kick', r() < 0.4 ? { y: 1 } : {})]
      else if (x < k.aggress * 0.55 + 0.24) q = [this.press('grab')]
      else if (x < k.aggress * 0.55 + 0.32) q = [this.press('kick', fwd)]
      else if (x < k.aggress * 0.55 + 0.32 + k.special * 0.6) { const keys = Object.keys(specials); q = [useSpecial(keys[Math.floor(r() * keys.length)])] }
      else if (x < 0.9) q = [this.hold(back, 12 + r() * 16 | 0)]
      else q = [this.hold({ block: true }, 20)]
    }
    this.queue = q
  }
}
