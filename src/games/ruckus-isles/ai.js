// CPU fighters. They press the same buttons a person does; skill changes how fast and how well they choose.
import { noInput, actionable } from './sim.js'

// reaction: frames between decisions. aggro: how often it goes in. guard: chance to shield or dodge a swing.
const SKILL = [
  { reaction: 30, aggro: 0.34, guard: 0.02, recover: 0.6, smash: 0.1, special: 0.1, edge: 0, combo: 0 },
  { reaction: 17, aggro: 0.66, guard: 0.1, recover: 0.85, smash: 0.3, special: 0.2, edge: 0.15, combo: 0.15 },
  { reaction: 9, aggro: 0.9, guard: 0.22, recover: 1, smash: 0.55, special: 0.28, edge: 0.55, combo: 0.5 },
  { reaction: 4, aggro: 1, guard: 0.45, recover: 1, smash: 0.75, special: 0.3, edge: 1, combo: 0.9 },
]
const lerp = (a, b, t) => a + (b - a) * t
// How a rival likes to fight, on top of how good they are.
const STYLES = {
  rush: { aggro: 1.25, guard: 0.6, special: 0.7, combo: 1.3 },
  zone: { aggro: 0.85, special: 1.9, edge: 1.2 },
  wall: { aggro: 0.8, guard: 1.9, smash: 1.25 },
  wild: { aggro: 1.15, smash: 1.6, special: 1.3, guard: 0.5 },
}
export function skillOf(level, style) {
  const l = Math.max(0, Math.min(3, level)), i = Math.min(2, l | 0), t = l - i, out = {}
  for (const k in SKILL[0]) out[k] = lerp(SKILL[i][k], SKILL[i + 1][k], t)
  const bend = STYLES[style]
  if (bend) for (const k in bend) out[k] = Math.min(k === 'guard' ? 0.7 : 1, out[k] * bend[k])
  return out
}

export function makeBrain(level, rand = Math.random, style) {
  let s = skillOf(level, style), chase = 0
  const off = o => !o.grounded && !m0.platforms.some(p => Math.abs(o.x - p.x) < p.w / 2 && o.y >= p.y - 0.4)
  let m0 = null
  let wait = 20 + rand() * 20, plan = { x: 0, y: 0 }, tap = {}, hold = { attack: 0, shield: 0, jump: 0 }, prevY = 0
  think.setSkill = l => { s = skillOf(l, style) }
  return think
  function think(m, f) {
    const inp = noInput()
    m0 = m
    if (f.out || f.state === 'dead') return inp
    const foes = m.fighters.filter(o => o.team !== f.team && !o.out && o.state !== 'dead')
    let target = null, best = 1e9
    for (const o of foes) { const d = Math.hypot(o.x - f.x, o.y - f.y) - (o.human ? 2 * s.aggro : 0); if (d < best) { best = d; target = o } }

    const solids = m.platforms.filter(p => p.solid)
    const under = solids.find(p => Math.abs(f.x - p.x) < p.w / 2 - 0.1 && f.y >= p.y - 0.1)
    const offstage = !f.grounded && !under && !m.platforms.some(p => Math.abs(f.x - p.x) < p.w / 2 && f.y >= p.y)

    if (f.state === 'grabbed') return inp
    // Bend launches back toward the middle, and tech the floor.
    if (f.state === 'hit') { if (s.recover > 0.7) { inp.x = -Math.sign(f.x); inp.y = -0.5 } if (f.ky + f.vy < -4 && f.y < 2.5 && rand() < s.guard * 0.3) inp.shieldP = inp.shield = true; return inp }
    // See a shot coming: block it, or jump it.
    const shot = actionable(f) && m.shots.find(o => o.owner !== f.i && m.fighters[o.owner].team !== f.team && Math.abs(o.y - f.y - 1) < 1.3 && (f.x - o.x) * o.vx > 0 && Math.abs(f.x - o.x) < 3.2)
    if (shot && rand() < s.guard * 0.5) { if (f.grounded) hold.shield = 16; else inp.jumpP = inp.jump = true }
    if (f.state === 'holding') {
      if (f.t > 10 + s.reaction) { const r = rand(); if (r < 0.3) inp.y = -1; else inp.x = Math.abs(f.x) > 4 ? Math.sign(f.x) : f.facing } else if (rand() < s.aggro * 0.15) inp.attackP = inp.attack = true
      return inp
    }
    // Charged specials: keep holding for a while, longer when nobody is close.
    if (f.state === 'attack' && (f.move.kind === 'charge' || f.move.kind === 'cleave')) {
      inp.special = f.charge < 15 + s.aggro * 30 && (!target || Math.abs(target.x - f.x) > (f.move.kind === 'charge' ? 5 : 2))
      return inp
    }
    if (f.state === 'ledge') { if (f.t > 12 + s.reaction) { if (rand() < 0.5) inp.jumpP = inp.jump = true; else inp.x = f.facing } return inp }

    if (offstage && chase > 0 && target) {
      // Jumped out after someone: one swing, then turn for home.
      chase--
      const near = Math.hypot(target.x - f.x, target.y - f.y) < 2.3 * f.size
      if (near && actionable(f)) { inp.x = Math.sign(target.x - f.x) || 1; inp.y = target.y > f.y + 1 ? -1 : 0; inp.attackP = inp.attack = true; chase = 0; return inp }
      if (chase > 14 && f.y > -1) { inp.x = Math.sign(target.x - f.x); return inp }
      chase = 0
    }
    if (offstage) {
      // Get home: drift back, use the second jump, then the up special.
      const home = solids.reduce((a, b) => Math.abs(b.x - f.x) < Math.abs(a.x - f.x) ? b : a)
      const edge = home.x + Math.sign(f.x - home.x) * (home.w / 2)
      inp.x = Math.sign(edge - f.x) || Math.sign(home.x - f.x)
      if (actionable(f) && f.vy < 0) {
        if (f.jumps > 0 && (f.y < home.y + 0.5 || rand() < 0.05)) inp.jumpP = inp.jump = true
        else if (!f.usedUp && f.y < home.y - 0.5 && rand() < s.recover * 0.4) { inp.y = -1; inp.specialP = inp.special = true }
      }
      if (f.state === 'attack' && f.move.kind === 'teleport') inp.y = -1
      if (f.state === 'attack' && f.move.kind === 'jet') { inp.y = f.y < home.y + 1.5 ? -1 : 0; inp.x = Math.sign(edge - f.x) * (inp.y ? 0.5 : 1) }
      if (f.y < home.y - 1) inp.jump = true
      return inp
    }

    if (--wait <= 0) {
      wait = s.reaction * (0.6 + rand() * 0.8)
      plan = { x: 0, y: 0 }; tap = {}
      let goal = target
      const item = m.items.find(i => Math.abs(i.x - f.x) < 7 && i.y - f.y < 4 && i.y - f.y > -4)
      if (item && !f.carry && !f.buff && rand() < 0.3 + s.aggro * 0.5) goal = item
      if (!goal) return inp
      const dx = goal.x - f.x, dy = goal.y - f.y, ax = Math.abs(dx)
      const dir = Math.sign(dx) || 1
      const kind = f.def.kind
      const reach = (kind === 'sword' ? 2.4 : kind === 'heavy' ? 2 : 1.7) * f.size * (f.def.reach || 1)

      // Don't walk off into the gap or the edge.
      const ahead = f.x + dir * 1.6
      const safe = !f.grounded || m.platforms.some(p => Math.abs(ahead - p.x) < p.w / 2 && p.y <= f.y + 0.2)

      const swinging = target && target.state === 'attack' && Math.abs(target.x - f.x) < 3 && Math.abs(target.y - f.y) < 2
      // A gang takes turns, more politely on the gentler settings: whoever is not nearest hangs back and watches.
      if (goal === target && target.human && !swinging && m.fighters.some(o => o !== f && o.team === f.team && !o.out && o.state !== 'dead' && Math.hypot(o.x - target.x, o.y - target.y) < best) && rand() < 0.55 + 0.35 * (m.assist || 0)) {
        plan.x = ax < 4 && safe ? -dir : 0
        if (f.grounded && !m.platforms.some(p => Math.abs(f.x + plan.x * 1.6 - p.x) < p.w / 2 && p.y <= f.y + 0.2)) plan.x = 0
        tap.face = dir
        return inp
      }
      // A rival is off the edge: meet them there instead of waiting in the middle.
      const g = f.ground
      const prey = goal === target && f.grounded && g && g.solid && off(target) && target.state !== 'ledge' && Math.abs(target.x - g.x) > g.w / 2 && rand() < s.edge
      if (prey) {
        const side = Math.sign(target.x - g.x) || 1, lip = g.x + side * (g.w / 2 - 0.9)
        if (Math.abs(lip - f.x) > 0.8) plan.x = Math.sign(lip - f.x)
        else {
          tap.face = side
          if (ax < reach + 0.5 && Math.abs(dy) < 1.5) { tap.attack = true; tap.smash = rand() < s.smash; plan.x = side; if (!tap.smash && dy < -0.3) { plan.x = 0; plan.y = 1 } }
          else if (ax < 8 && dy > -1.2 && dy < 1.8 && f.cool <= 0 && rand() < s.special * 1.6) tap.special = true
          else if (s.edge > 0.75 && ax < 4.5 && dy > -2.5 && dy < 3 && rand() < 0.3) { tap.jump = true; hold.jump = 8; plan.x = side; chase = 34 }
        }
        wait = Math.min(wait, 8)
      } else if (goal === target && target.state === 'hit' && dy > 1.2 && dy < 6.5 && ax < 3.6 && f.jumps + (f.grounded ? 1 : 0) > 0 && rand() < s.combo) {
        // They are still reeling above: go up after them.
        tap.jump = true; hold.jump = 12; plan.x = ax > 0.8 ? dir : 0; wait = 7
      } else if ((kind === 'archer' || kind === 'mage') && goal === target && f.grounded && safe && ax < 1.9 && Math.abs(dy) < 1.4 && !swinging && rand() < s.guard) {
        // Shooters and casters roll away to make room.
        const away = Math.abs(f.x - dir * 4) < (g ? g.w / 2 - 1 : 6) ? -dir : dir
        hold.shield = 3; plan.x = away; wait = 10
      } else if (target && target.state === 'shield' && f.grounded && ax < 1.6 && Math.abs(dy) < 0.6 && rand() < s.aggro * 0.7) { hold.shield = 2; tap.attack = true } else if (swinging && rand() < s.guard) { if (f.grounded) hold.shield = 12 + rand() * 14; else tap.shield = true } else if (goal !== target) {
        plan.x = dir; if (dy > 1.2) tap.jump = true
      } else if (kind === 'archer' && f.grounded && goal === target && ax > 4 && ax < 13 && Math.abs(dy) < 1.4 && rand() < s.aggro * 0.6) {
        // Archers draw and loose from a distance.
        tap.face = dir; tap.attack = true; tap.smash = true; plan.x = dir; hold.attack = rand() * 30; wait = 30
      } else if (kind === 'mage' && f.grounded && goal === target && ax > 1.8 && ax < 3.8 && Math.abs(dy) < 1.3 && rand() < s.aggro * s.smash) {
        tap.face = dir; tap.attack = true; tap.smash = true; plan.x = dir; hold.attack = rand() * 16
      } else if (ax < reach && Math.abs(dy) < 1.6 && rand() < s.aggro) {
        const r = rand()
        if (r < s.special) {
          tap.special = true
          const pick = rand()
          plan.x = pick < 0.45 || f.cool > 0 ? dir : 0; plan.y = pick > 0.75 ? 1 : 0
        } else {
          tap.attack = true
          const strong = rand() < s.smash
          plan.x = strong || !f.grounded ? dir : rand() < 0.4 ? dir : 0
          if (!f.grounded && dy < -0.8) { plan.x = 0; plan.y = 1 } else if (dy > 0.9) { plan.x = 0; plan.y = -1 } else if (f.grounded && strong && rand() < 0.3) { plan.y = 1; plan.x = 0 }
          tap.smash = strong
          if (strong && f.grounded && target.state !== 'idle') hold.attack = rand() * 25
          if (f.grounded && plan.x !== dir) tap.face = dir
        }
      } else if (ax < reach * 1.2 && dy > 1.6 && dy < 5) {
        tap.jump = true; hold.jump = 14
      } else if (ax > 5 && Math.abs(dy) < 1.5 && rand() < s.special * 0.8) {
        tap.special = true; tap.face = dir
      } else if (f.carry === 'bell' && ax < 4 && Math.abs(dy) < 3 && rand() < s.aggro) {
        tap.attack = true
      } else if (f.carry === 'bomb' && ax < 10 && rand() < s.aggro) {
        tap.attack = true; plan.x = dir
      } else if (rand() < s.aggro) {
        if (safe) plan.x = dir
        else { plan.x = dir; if (ax > 2.5) { tap.jump = true; hold.jump = 18 } else plan.x = 0 }
        if (dy > 2 && rand() < 0.7) { tap.jump = true; hold.jump = 16 }
        if (dy < -2 && f.ground && !f.ground.solid) plan.y = 1
      } else if (rand() < 0.3) plan.x = safe ? (rand() < 0.5 ? -dir : 0) : 0
      if (!f.grounded && f.vy < 0 && f.jumps > 0 && dy > 2 && rand() < s.recover * 0.5) tap.jump = true
      // Step out from a warning vent.
      for (const v of m.vents) if (v.t > 430 && v.t < 540 && Math.abs(f.x - v.x) < 1.6 && rand() < s.recover) { plan.x = v.x > 0 ? -1 : 1; tap = {} }
    }

    inp.x = plan.x; inp.y = plan.y
    if (tap.face) inp.face = tap.face
    if (tap.attack) { inp.attackP = inp.attack = true; inp.smash = !!tap.smash }
    if (tap.special) { inp.specialP = inp.special = true }
    if (tap.jump) { inp.jumpP = inp.jump = true }
    if (tap.shield) inp.shieldP = inp.shield = true
    if (tap.attack || tap.special || tap.jump || tap.shield) { tap = {}; plan.y = 0 }
    if (hold.attack > 0) { hold.attack--; inp.attack = true }
    if (hold.shield > 0) { hold.shield--; inp.shield = true }
    if (hold.jump > 0) { hold.jump--; inp.jump = true }
    // Never run off the stage on foot.
    if (f.grounded && inp.x && !m.platforms.some(p => Math.abs(f.x + inp.x * 0.9 - p.x) < p.w / 2 && p.y <= f.y + 0.2)) inp.x = 0
    prevY = inp.y
    return inp
  }
}
