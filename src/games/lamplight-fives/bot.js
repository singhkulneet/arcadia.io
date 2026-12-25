// Stand-in players for tests and the quality gate: they press the same buttons a person would.
import { PITCH, dirOf } from './sim.js'

const hyp = Math.hypot

/** skill 0: clumsy, wanders and mashes. skill 1: plays sensibly. Returns a function giving the input for the next step. */
export function makeBot(skill, random = Math.random) {
  let wobble = 0, wx = 0, wz = 0, hold = 0, want = 0, passIn = 1 + random() * 2, tap = 0, tackleIn = 0.5
  return function input(sim, dt = 1 / 60) {
    const p = sim.ctl, b = sim.ball, d = dirOf(p.team), gx = PITCH.L * d
    const out = { x: 0, z: 0, sprint: false, pass: false, shoot: false, skill: false }
    if ((wobble -= dt) <= 0) { wobble = 0.4 + random() * 0.5; const n = skill ? 0.25 : 1.1; wx = (random() - 0.5) * n; wz = (random() - 0.5) * n }
    if (tap > 0) { tap -= dt; out.pass = true }
    if (b.owner === p) {
      const dG = hyp(gx - p.x, p.z)
      let dx = gx - d * 2 - p.x, dz = -p.z * 0.7
      const len = hyp(dx, dz) || 1
      out.x = dx / len + wx; out.z = dz / len + wz
      if (skill) {
        let nd = 1e9
        for (const o of sim.all[1 - p.team]) { const dd = hyp(o.x - p.x, o.z - p.z); if (o.role !== 'GK' && (o.x - p.x) * d > -0.5) nd = Math.min(nd, dd) }
        out.sprint = nd > 2.5
        if (nd < 1.6 && dG > 8 && (passIn -= dt * 6) <= 0) { passIn = 1 + random(); if (random() < 0.3) out.skill = true; else tap = random() < 0.2 ? 0.3 : 0.05 }
      } else if ((passIn -= dt) <= 0) { passIn = 2 + random() * 4; const r = random(); if (r < 0.25) out.skill = true; else tap = r < 0.5 ? 0.35 : 0.05 }
      if (hold > 0 && skill) { const k = sim.all[1 - p.team][0]; out.z = (k.z > 0 ? -1 : 1) * 0.8; out.x = d * 0.6 }
      if (hold > 0) { out.shoot = true; if ((hold -= dt) <= 0) { out.shoot = false; want = 0 } }
      else if (dG < (skill ? 8.5 : 11) && !want) { want = 1; hold = skill ? 0.45 + random() * 0.2 : 0.15 + random() * 0.8 }
      else if (dG >= 11) want = 0
    } else {
      hold = 0; want = 0
      const tx = b.x + b.vx * 0.25, tz = b.z + b.vz * 0.25, len = hyp(tx - p.x, tz - p.z) || 1
      out.x = (tx - p.x) / len + wx * 0.6; out.z = (tz - p.z) / len + wz * 0.6
      out.sprint = len > 4
      const theirs = b.owner && b.owner.team !== p.team
      if (theirs && !skill && !process.env.NOPRESS) out.skill = random() < 0.3
      if (theirs && (tackleIn -= dt) <= 0) {
        if (skill ? len < 1.4 : len < 2.5) { out.shoot = true; tackleIn = skill ? 0.9 : 1 + random() * 2 }
        else if (len > 9 && random() < 0.5) { tap = 0.05; tackleIn = 1 } else tackleIn = 0.2
      }
    }
    return out
  }
}
