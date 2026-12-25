// The computer's hands. It only presses the same buttons a player has.
import { WEAPONS } from './data.js'

// by difficulty: how often it thinks, how eagerly it strikes, how well it aims to stay alive
export const SKILL = [
  { think: 0.3, aggro: 0.4, swing: 0.38, dodge: 0.08, hesitate: 0.45, pickup: 0.5 },
  { think: 0.15, aggro: 0.75, swing: 0.7, dodge: 0.3, hesitate: 0.12, pickup: 0.8 },
  { think: 0.07, aggro: 1, swing: 0.95, dodge: 0.6, hesitate: 0, pickup: 1 },
]

export function makeBrain(skill, rng) {
  return { s: skill, rng, wait: rng() * 0.3, mx: 0, my: 0, tap: {}, pause: 0, target: null }
}

export function think(world, f, dt) {
  const b = f.ai, i = f.input, s = b.s, rng = b.rng
  // Buttons are tapped: down for one step, then up.
  i.jump = i.jump && b.holdJump > 0; b.holdJump = (b.holdJump || 0) - dt
  i.attack = false; i.throw = false
  if (f.dead || f.down > 0) { i.x = i.y = 0; return }

  // Saving itself comes before anything, and needs no thinking time.
  const under = world.groundBelow(f.x, f.y - 8, 900)
  if (!f.grounded && !under && f.vy > 60) {
    const p = nearestPlat(world, f)
    if (p) {
      const tx = Math.max(p.x + 25, Math.min(p.x + p.w - 25, f.x))
      i.x = Math.sign(tx - f.x); i.y = 0
      if ((f.wall || f.jumps > 0) && f.y > p.y - 60) press(b, i, 0.3)
      return
    }
  }

  if ((b.wait -= dt) <= 0) {
    b.wait = s.think * (0.7 + rng() * 0.6)
    decide(world, f, b)
  }
  i.x = b.mx; i.y = b.my
  // Guard: stand still and hold down for a moment.
  if (b.guardFor > 0) { b.guardFor -= dt; if (f.grounded) { i.x = 0; i.y = 1; return } }
  if (b.jumpNow) { b.jumpNow = false; press(b, i, 0.22) }
  if (b.attackNow) { i.attack = !f.prev.attack }
  if (b.throwNow) { b.throwNow = false; i.throw = true }
  if (WEAPONS[f.weapon].auto && b.attackNow) i.attack = true

  // What the page itself is about to do: a press coming down, a red line, a belt running off an edge.
  if (f.grounded && !(f.sp && f.sp.name)) {
    const pr = world.press
    if (world.arena.hazard === 'press' && (pr.warn > 0 || (pr.t >= 0 && pr.t < 0.6)) && Math.abs(f.x - pr.x) < pr.w / 2 + 40 && f.y > pr.top && b.heed !== false) i.x = f.x < pr.x ? -1 : 1
    for (const k of world.strikes) if (k.team !== f.team && k.warn > 0 && k.warn < 0.22 && Math.abs(k.y - f.y) < 50) { if (b.line !== k) { b.line = k; b.hop = rng() < 0.3 + s.dodge } if (b.hop) press(b, i, 0.3) }
    if (f.on && f.on.belt && !i.x && !world.groundBelow(f.x + Math.sign(f.on.belt) * 70, f.y - 30, 330)) i.x = -Math.sign(f.on.belt)
  }
  if ((b.heedIn = (b.heedIn || 0) - dt) <= 0) { b.heedIn = 2; b.heed = rng() < 0.45 + s.dodge }

  // Don't stroll off the edge.
  if (f.grounded && i.x && !(f.attack && f.attack.name === 'kick')) {
    const ahead = f.x + Math.sign(i.x) * 48
    if (!world.groundBelow(ahead, f.y - 30, 330)) {
      const across = [120, 200, 280].some(d => world.groundBelow(f.x + Math.sign(i.x) * d, f.y - 110, 260))
      if (across) press(b, i, 0.3); else { i.x = 0; b.mx = 0 }
    }
  }
}

function press(b, i, hold) { if (!i.jump) { i.jump = true; b.holdJump = hold } else b.holdJump = 0 }

function nearestPlat(world, f) {
  let best = null, score = 1e9
  for (const p of world.plats) {
    if (p.gone || p.bounce) continue
    const dx = Math.max(p.x - f.x, 0, f.x - p.x - p.w), dy = Math.max(0, f.y - p.y)
    const d = dx + dy * 1.6
    if (d < score) { score = d; best = p }
  }
  return best
}

function decide(world, f, b) {
  const s = b.s, rng = b.rng
  b.mx = 0; b.my = 0; b.attackNow = false
  let target = null, best = 1e9
  for (const o of world.fighters) {
    if (o.dead || o.team === f.team) continue
    // Prefers whoever is close; a little stubborn so it doesn't flip between two.
    const d = Math.hypot(o.x - f.x, (o.y - f.y) * 1.4) * (o === b.target ? 0.8 : 1) * (o.down > 0 ? 1.6 : 1)
    if (d < best) { best = d; target = o }
  }
  b.target = target
  if (!target) return
  if (rng() < s.hesitate) { b.mx = rng() < 0.4 ? (rng() < 0.5 ? -1 : 1) : 0; return }

  let gx = target.x, gy = target.y
  const w = WEAPONS[f.weapon]
  const spent = (w.kind === 'shot' || w.kind === 'beam' || w.kind === 'boomerang') && f.ammo <= 0
  if (spent) { b.throwNow = true; return }
  let fetching = false
  if (f.weapon === 'fists' && f.size <= 1.2 && rng() < s.pickup) {
    for (const it of world.items) {
      const d = Math.hypot(it.x - f.x, it.y - f.y)
      if (!it.hot && d < best * 0.9 && d < 520 && it.y > -20) { best = d; gx = it.x; gy = it.y + 4; fetching = true }
    }
  }
  const dx = gx - f.x, dy = gy - f.y, ax = Math.abs(dx)
  // Sees a blow coming and covers up. Better fighters do it more, and so more often in time.
  const ta = target.attack
  if (!fetching && !f.boss && f.grounded && ta && ta.t < ta.wind + 0.06 && ax < 150 && Math.abs(dy) < 70 && rng() < s.dodge * 0.55) { b.guardFor = 0.32; return }
  const reach = f.weapon === 'fists' ? 44 * f.size : (w.len + 34) * f.size
  const ranged = !fetching && (w.kind === 'shot' || w.kind === 'beam' || w.kind === 'boomerang' || w.kind === 'bomb')
  if (f.boss && f.grounded && ax < 240 && Math.abs(dy) < 90 && rng() < s.aggro * 0.07) b.jumpNow = true

  if (ranged) {
    const ideal = w.kind === 'bomb' ? 280 : 330
    b.mx = ax > ideal + 90 ? Math.sign(dx) : ax < ideal - 160 ? -Math.sign(dx) : 0
    if ((w.homing || Math.abs(dy) < 70) && ax < 620 && rng() < s.swing) { if (!b.mx || b.mx === Math.sign(dx)) b.attackNow = true; face(f, dx, b) }
  } else if (fetching || ax > reach * 0.75) {
    b.mx = Math.sign(dx)
    if (rng() > s.aggro && !fetching && ax < 200) b.mx = 0
  }
  // Higher ground: hop up. Target below: drop through.
  if (dy < -70 && ax < 300 && (f.grounded || (f.vy > 0 && f.jumps > 0))) b.jumpNow = true
  else if (dy > 90 && f.on && f.on.thin && ax < 200) { b.my = 1; b.jumpNow = true }
  else if (rng() < s.dodge * 0.25) b.jumpNow = true

  if (!fetching && !ranged && ax < reach + 14 && Math.abs(dy) < 70 * Math.max(f.size, target.size) && rng() < s.swing) {
    face(f, dx, b); b.attackNow = true
    if (dy < -40) b.my = -1
  }
  // Boss leap, flying kick and the odd thrown weapon.
  if (!fetching && ax > 120 && ax < 260 && Math.abs(dy) < 60 && f.grounded && rng() < s.aggro * (f.boss ? 0.2 : 0.09)) { face(f, dx, b); if (f.weapon === 'fists' || (!f.boss && rng() < 0.4)) b.throwNow = true; else b.jumpNow = true }
}

function face(f, dx, b) { if (Math.sign(dx) && Math.sign(dx) !== f.facing) { b.mx = Math.sign(dx); f.facing = Math.sign(dx) } }
