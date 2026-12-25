// How the computer plays, for both the opponent and your four teammates.
import { COURT, dist, dirOf, rimOf, rimDist, isThree } from './sim.js'

const clamp = (v, a, b) => v < a ? a : v > b ? b : v

// Where the five positions space themselves in the half court, as [distance out from the rim, sideways].
const SPOTS = [[7.6, 0], [5.8, 5.2], [0.6, 6.7], [3.6, -4.2], [1.1, -2.3]]
const MIRROR = [[7.6, 0.8], [5.8, -5.2], [0.6, -6.7], [3.6, 4.2], [1.1, 2.3]]

function goTo(p, x, z, turbo, ease = 0.9) {
  const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz)
  if (d < 0.18) { p.want = { x: 0, z: 0 }; return }
  const k = Math.min(1, d / ease)
  p.want = { x: dx / d * k, z: dz / d * k, turbo: turbo && d > 2.5 }
}

/** Is the straight path from p to (x, z) free of defenders? Returns how much room there is, in metres. */
function lane(sim, p, x, z) {
  const dx = x - p.x, dz = z - p.z, len2 = dx * dx + dz * dz || 1
  let room = 9
  for (const q of sim.court[1 - p.team]) {
    const t = clamp(((q.x - p.x) * dx + (q.z - p.z) * dz) / len2, 0, 1)
    if (t < 0.06) continue
    room = Math.min(room, Math.hypot(p.x + dx * t - q.x, p.z + dz * t - q.z))
  }
  return room
}

const openness = (sim, p) => dist(p, sim.nearest(1 - p.team, p))

/** Expected points from shooting right now. */
function value(sim, p) {
  const d = rimDist(p, p.team)
  if (d < 1.9) return 2 * (0.55 + p.def.ins / 300) * (1 - sim.contest(p) * 0.45)
  return (isThree(p, p.team) ? 2.75 : 2) * sim.odds(p) * (1 - sim.contest(p) * 0.55) * (d > 9 ? 0.2 : 1)
}

function handler(sim, p, dt) {
  const ai = p.ai, rim = rimOf(p.team), d = dirOf(p.team)
  ai.guard = false
  ai.held = (ai.held || 0) + dt
  // Bring it up the floor first.
  const back = p.x * d < 1
  ai.think = (ai.think || 0) - dt
  if (ai.think <= 0 && !p.act) {
    ai.think = 0.28 + sim.random() * 0.25
    const mine = value(sim, p), urgent = sim.shotClock < 4 || (sim.clock < 3 && sim.clock > 0)
    const dr = rimDist(p, p.team)
    const near = sim.nearest(1 - p.team, p), gap = dist(p, near)
    if (urgent && dr < 11) return void sim.shootStart(p)
    if (!back) {
      if (dr < 3.6 && lane(sim, p, rim.x, rim.z) > 0.4 && sim.random() < 0.85) return void sim.shootStart(p, p.stamina > 0.5)
      // Sell a shot to get a close defender off their feet.
      if (gap < 1.5 && dr < 7.6 && sim.shotClock > 7 && !p.act && sim.random() < 0.07) { sim.fake(p); ai.think = 0.45; return }
      // The longer a possession goes, the less fussy the shooter gets.
      const enough = clamp(0.3 + (sim.shotClock - 6) * 0.042, 0.42, 1.02)
      if (mine > enough && ai.held > 0.3 && sim.random() < 0.7) return void sim.shootStart(p)
    }
    // Look for someone better placed.
    let best = null, gain = 0
    for (const q of sim.court[p.team]) {
      if (q === p || q.act) continue
      const room = lane(sim, p, q.x, q.z)
      if (room < 0.8) continue
      let g = value(sim, q) - mine + (openness(sim, q) - 1.5) * 0.08 + (back && q.x * d > p.x * d + 3 && openness(sim, q) > 3 ? 0.6 : 0) - dist(p, q) * 0.008
      // A person calls for the ball by being open; teammates find them a bit more often.
      if (q === sim.controlled) g += 0.2
      if (g > gain) { gain = g; best = q }
    }
    if (best && (gain > 0.22 || (ai.held > 3.5 && gain > 0.02)) && sim.random() < 0.7) return void sim.passTo(p, best)
    if (!back && lane(sim, p, rim.x, rim.z) > (sim.shotClock < 14 ? 0.5 : 0.85) && sim.random() < 0.6) ai.drive = 1.3
    if (gap < 1.3 && p.cool <= 0 && sim.random() < 0.07 + p.def.hnd / 900) {
      const away = p.z > near.z ? 1 : -1, pick = sim.random()
      if (pick < 0.2 && dr > 4) sim.dribbleMove(p, -d, away * 0.2)
      else if (pick < 0.4) sim.dribbleMove(p, d, 0)
      else sim.dribbleMove(p, d * 0.5, away, pick > 0.88)
      ai.drive = 0.8
    }
  }
  if (back) return goTo(p, d * 4.5, clamp(p.z * 0.6, -4, 4), sim.court[1 - p.team].every(q => q.x * d < p.x * d))
  // Come off the screen shoulder to shoulder, then turn the corner.
  const k = sim.pick
  if (k && k.h === p && k.stage === 'set' && p.x * d < k.s.x * d + 0.4) { ai.drive = 1.1; return goTo(p, k.s.x + d * 0.6, k.s.z + k.side * 1.0, true, 0.3) }
  if (ai.drive > 0) {
    ai.drive -= dt
    // Bend round whoever is in the way.
    const near = sim.nearest(1 - p.team, p)
    let z = rim.z
    if (dist(p, near) < 1.6 && (near.x - p.x) * d > 0) z = p.z + (p.z > near.z ? 2 : -2)
    return goTo(p, rim.x - d * 0.6, z, true, 0.3)
  }
  const [out, side] = (sim.time % 16 < 8 ? SPOTS : MIRROR)[0]
  goTo(p, rim.x - d * out + Math.sin(sim.time * 0.9) * 0.6, side + Math.sin(sim.time * 0.6 + p.def.num) * 2.4, false)
}

function offBall(sim, p, slot, dt) {
  const ai = p.ai, b = sim.ball, d = dirOf(p.team), rim = rimOf(p.team)
  ai.guard = false
  if (b.state === 'pass' && b.target === p) return p.run ? goTo(p, p.run.x, p.run.z, true, 0.2) : goTo(p, p.x + b.vx * 0.1, p.z + b.vz * 0.1, false)
  ai.cut = (ai.cut || 0) - dt
  if (ai.cut <= -5 - slot && sim.random() < 0.012 && sim.ball.x * d > 0) ai.cut = 1.3
  if (ai.cut > 0) return goTo(p, rim.x - d * 0.9, clamp(p.z * 0.3, -1.5, 1.5), true)
  // Each player picks a new spot in their own time, then holds it, so the floor isn't forever on the move.
  if (ai.until == null || sim.time > ai.until || ai.until - sim.time > 12) { ai.until = sim.time + 3.5 + sim.random() * 5; ai.table = sim.random() < 0.5 ? 0 : 1; ai.nx = (sim.random() - 0.5) * 1.4; ai.nz = (sim.random() - 0.5) * 1.4 }
  let [out, side] = (ai.table ? SPOTS : MIRROR)[slot]
  out += ai.nx; side += ai.nz
  // In transition the wings run ahead and the big trails.
  if (b.x * d < 0) { out += slot < 3 ? 0 : 4 }
  let x = rim.x - d * out, z = side
  // Don't stand on the ball handler.
  if (b.holder && Math.hypot(b.holder.x - x, b.holder.z - z) < 2.4) z += z > b.holder.z ? 2.2 : -2.2
  goTo(p, x, clamp(z, -6.9, 6.9), b.x * d < -2)
}

function defend(sim, p, man, dt) {
  const ai = p.ai, b = sim.ball, rim = rimOf(man.team)
  // A defender sees where their man was a moment ago.
  ai.see = (ai.see || 0) - dt
  const react = p.team === sim.human ? 0.2 : sim.tune.react
  if (ai.see <= 0 || !ai.at) { ai.see = react * (1.2 - p.def.def / 250); ai.at = { x: man.x + man.vx * 0.2, z: man.z + man.vz * 0.2 } }
  const at = ai.at
  const holder = b.holder
  const onBall = holder === man
  ai.guard = true
  const toRim = Math.hypot(rim.x - at.x, rim.z - at.z) || 1
  let gap = onBall ? (rimDist(man, man.team) > 7.5 ? 1.5 : 1.05) : clamp(toRim * 0.22, 0.9, 2.2)
  if (onBall && man.def.thr > 76 && rimDist(man, man.team) < 8.2) gap = 0.95
  let x = at.x + (rim.x - at.x) / toRim * gap, z = at.z + (rim.z - at.z) / toRim * gap
  if (!onBall && holder && holder.team === man.team) {
    // Sag off towards the ball, more when the ball is being driven at the rim.
    const help = rimDist(holder, holder.team) < 4 && toRim < 6 ? 0.55 : 0.16
    x += (holder.x - x) * help; z += (holder.z - z) * help
  }
  goTo(p, x, z, dist(p, { x, z }) > 3 || b.x * dirOf(man.team) < 0, 0.6)
  if (p === sim.controlled || p.act) return
  p.handsUp = onBall && man.act === 'shoot'
  const side = p.team === sim.human ? 0.7 : sim.tune.cpuBlock
  // Contest the shot.
  for (const s of sim.court[man.team]) {
    if (!(s.act === 'shoot' || s.act === 'layup' || s.act === 'dunk') || s.released || dist(p, s) > 1.7) continue
    if (s.t < (s.act === 'shoot' ? 0.3 : 0.12) || p.y > 0 || p.ai.jumped === s.t) continue
    if (sim.random() < dt * 5 * side * (0.3 + p.def.blk / 100)) sim.jump(p, 'block', 0.62, sim.jumpPower(p))
    return
  }
  const steals = p.team === sim.human ? 0.25 : sim.tune.cpuSteal
  if (onBall && dist(p, man) < 1.25 && sim.random() < dt * 0.2 * steals * (p.def.stl / 70)) sim.steal(p)
}

/** Pick and roll: a big comes up to screen the ball handler's defender, holds, then rolls to the rim. */
function pickAndRoll(sim, dt) {
  const b = sim.ball, h = b.holder
  let k = sim.pick
  const stop = wait => { if (sim.pick) sim.pick.s.screen = false; sim.pick = null; sim.pickAt = sim.time + wait }
  if (k && (sim.phase !== 'live' || b.state !== 'held' || h !== k.h || !sim.court[h.team].includes(k.s) || !sim.court[1 - h.team].includes(k.q) || sim.time > k.until || k.s.act || ['shoot', 'layup', 'dunk'].includes(h.act))) { stop(7); k = null }
  if (sim.phase !== 'live' || b.state !== 'held') return
  const d = dirOf(h.team)
  if (!k) {
    if (sim.time < sim.pickAt) return
    const dr = rimDist(h, h.team), q = sim.nearest(1 - h.team, h)
    if (h.x * d < 2.5 || dr < 5.4 || dr > 9.6 || dist(h, q) > 2.4 || sim.time - (h.gotAt || 0) < 1.2 || sim.shotClock < 8 || h.act) return
    const five = sim.court[h.team]
    const s = [five[4], five[3]].filter(p => p !== h && !p.act && p.y === 0).sort((a, c) => dist(a, h) - dist(c, h))[0]
    if (!s || dist(s, h) > 9 || sim.random() < 0.4) { sim.pickAt = sim.time + 2.5; return }
    // Screen on the side with more floor to turn into.
    const side = Math.abs(h.z) > 1.2 ? -Math.sign(h.z) : sim.random() < 0.5 ? -1 : 1
    k = sim.pick = { h, s, q, side, stage: 'come', until: sim.time + 5, held: 0 }
    sim.emit('screen', { p: s, on: q })
  }
  const s = k.s
  if (k.stage === 'come') {
    const x = k.q.x - d * 0.05, z = k.q.z + k.side * 0.9
    goTo(s, x, z, true, 0.3)
    if (Math.hypot(s.x - x, s.z - z) < 0.5) { k.stage = 'set'; s.screen = true }
  } else {
    s.want = { x: 0, z: 0 }
    k.held += dt
    // Roll once the handler has turned the corner, or the screen has stood long enough.
    if (k.held > 1.6 || rimDist(h, h.team) < rimDist(s, s.team) - 0.5 || dist(h, s) > 3.6) { s.ai.cut = 1.6; s.ai.until = null; stop(9 + sim.random() * 8) }
  }
}

/** Who guards whom: by position, so the matchups stay sensible through substitutions. */
export const manFor = (sim, p) => sim.court[1 - p.team][sim.court[p.team].indexOf(p)]

export function step(sim, dt) {
  const b = sim.ball
  const all = sim.onCourt()
  const free = sim.phase === 'live' && (b.state === 'loose' || (b.state === 'shot' && !b.make && b.age > b.T * 0.55))
  // Where a loose ball or a miss is heading.
  let land = null, chasers = []
  if (free) {
    if (b.state === 'shot') { const d = Math.sign(b.tx); land = { x: b.tx - d * 1.2, z: b.tz * 2.5 } }
    else {
      const t = Math.min(0.8, Math.max(0, (b.vy + Math.sqrt(Math.max(0, b.vy * b.vy + 2 * 9.8 * Math.max(0, b.y - 1.6)))) / 9.8))
      land = { x: clamp(b.x + b.vx * t, -13.8, 13.8), z: clamp(b.z + b.vz * t, -7.3, 7.3) }
    }
    for (let team = 0; team < 2; team++) chasers.push(...sim.court[team].slice().sort((a, c) => dist(a, land) - dist(c, land)).slice(0, 3))
  }
  pickAndRoll(sim, dt)
  for (const p of all) {
    if (p === sim.controlled && sim.phase === 'live' && (sim.hands > 0 || b.holder === p)) continue
    if (sim.pick && sim.pick.s === p) continue
    if (sim.phase === 'dead') {
      const d = dirOf(sim.possession), slot = sim.court[p.team].indexOf(p)
      if (p === sim.spot.p) goTo(p, sim.spot.x, sim.spot.z, true)
      else if (p.team === sim.possession) goTo(p, d * ([0, 2, 5, -2, -4][slot]), [0, 5, -5, 3, -2][slot], false)
      else goTo(p, d * ([3, 5, 7, 8, 10][slot]), [0, 3.5, -3.5, 2, -1][slot], false)
      p.ai.guard = false
      continue
    }
    if (sim.phase !== 'live') { p.want = { x: 0, z: 0 }; continue }
    if (b.holder === p && b.state === 'held') { handler(sim, p, dt); continue }
    if (free && chasers.includes(p)) {
      goTo(p, land.x, land.z, true, 0.2)
      if (!p.act && p.y === 0 && b.y > p.def.height + 0.2 && b.y < p.def.height + 1.1 && dist(p, b) < 1 && b.vy < 0 && sim.random() < dt * 8) sim.jump(p, 'block', 0.55, sim.jumpPower(p))
      continue
    }
    if (b.state === 'pass' && b.target === p) { offBall(sim, p, 0, dt); continue }
    const slot = sim.court[p.team].indexOf(p)
    if (p.team === sim.possession) offBall(sim, p, slot, dt)
    else defend(sim, p, manFor(sim, p), dt)
  }
}
