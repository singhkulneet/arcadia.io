// How Kite gets around: running, leaping, swinging on tethers, running up walls, zipping to ledges and diving.
import { clamp, damp, wrap } from './util.js'
import { HALF } from './city.js'

export const R = 0.45, HEIGHT = 1.75, GRAVITY = 29, TOP = 58
const LIMIT = HALF + 40

export function createHero(x, y, z) {
  return {
    x, y, z, vx: 0, vy: 0, vz: 0, px: x, py: y, pz: z, yaw: 0, pyaw: 0,
    mode: 'ground', t: 0, anchor: null, rope: 0, side: 1, wallN: null, zip: null, charge: 0, airDash: 0,
    wallLock: 0, wallRun: 0, dashT: 0, swingWait: 0, stride: 0, landT: 0, flipT: 0, iframes: 0, safe: { x, y, z }, events: [], fallFrom: y,
  }
}

export function setMode(h, mode) { if (h.mode !== mode) { h.mode = mode; h.t = 0 } }

/** Push the hero out of buildings. Returns the wall normal hit, or null. */
export function collide(h, city, prevY) {
  let wall = null
  for (const s of city.near(h.x, h.z, R + 1)) {
    if (h.x <= s.x0 - R || h.x >= s.x1 + R || h.z <= s.z0 - R || h.z >= s.z1 + R) continue
    if (h.y >= s.y1 || h.y + HEIGHT <= s.y0) continue
    if (prevY >= s.y1 - 0.55) { h.y = s.y1; if (h.vy < 0) h.vy = 0; h.onTop = true; continue }
    if (prevY + HEIGHT <= s.y0 + 0.3) { h.y = s.y0 - HEIGHT; if (h.vy > 0) h.vy = 0; continue }
    const px0 = h.x - (s.x0 - R), px1 = (s.x1 + R) - h.x, pz0 = h.z - (s.z0 - R), pz1 = (s.z1 + R) - h.z
    const m = Math.min(px0, px1, pz0, pz1)
    let nx = 0, nz = 0
    if (m === px0) { nx = -1; h.x = s.x0 - R } else if (m === px1) { nx = 1; h.x = s.x1 + R } else if (m === pz0) { nz = -1; h.z = s.z0 - R } else { nz = 1; h.z = s.z1 + R }
    const into = h.vx * nx + h.vz * nz
    if (into < 0) { h.vx -= nx * into; h.vz -= nz * into }
    wall = { nx, nz, into: -into, solid: s }
  }
  return wall
}

/** Where a tether would catch. Looks for building faces and edges around a point ahead and above. */
export function findAnchor(h, city, dx, dz, assist) {
  const tx = h.x + dx * 21 - dz * h.side * 8, ty = h.y + 24, tz = h.z + dz * 21 + dx * h.side * 8
  let best = null, score = 1e9
  for (const s of city.near(h.x + dx * 18, h.z + dz * 18, 40)) {
    if (s.y1 < h.y + 7) continue
    let cx = clamp(tx, s.x0, s.x1), cz = clamp(tz, s.z0, s.z1)
    const cy = clamp(ty, Math.max(s.y0, h.y + 9), s.y1)
    if (cx === tx && cz === tz && ty <= s.y1) { // the ideal point is inside this building: use its nearest face
      const d = [tx - s.x0, s.x1 - tx, tz - s.z0, s.z1 - tz], m = Math.min(...d)
      if (m === d[0]) cx = s.x0; else if (m === d[1]) cx = s.x1; else if (m === d[2]) cz = s.z0; else cz = s.z1
    }
    const ex = cx - h.x, ey = cy - h.y, ez = cz - h.z, dist = Math.hypot(ex, ey, ez)
    if (dist < 9 || dist > 62) continue
    const ahead = ex * dx + ez * dz
    if (ahead < -2) continue
    const sc = Math.hypot(cx - tx, cy - ty, cz - tz) - (ahead > 8 ? 4 : 0)
    if (sc < score) { score = sc; best = { x: cx, y: cy, z: cz, sky: false } }
  }
  if (best && score < 26 + assist * 20) return best
  // In the gaps a courier drone catches the line, so a swing never fails where help is on.
  if (assist >= 1) return { x: tx, y: ty, z: tz, sky: true }
  if (assist > 0 && h.y < 40) return { x: tx, y: ty, z: tz, sky: true }
  return best
}

/** The ledge to zip to: the roof edge nearest the line of sight. */
export function findPerch(h, city, dx, dy, dz) {
  let best = null, score = 0.94
  const ox = h.x, oy = h.y + 1.4, oz = h.z
  for (const s of city.near(h.x + dx * 35, h.z + dz * 35, 45)) {
    if (s.x1 - s.x0 < 2.4 || s.y1 < 4) continue
    for (let k = 0.3; k <= 1; k += 0.14) { // walk along the sight line and snap to this roof's rim
      const ax = ox + dx * 65 * k, az = oz + dz * 65 * k
      let px = clamp(ax, s.x0 + 0.5, s.x1 - 0.5), pz = clamp(az, s.z0 + 0.5, s.z1 - 0.5)
      if (px === ax && pz === az) {
        const d = [ax - s.x0, s.x1 - ax, az - s.z0, s.z1 - az], m = Math.min(...d)
        if (m === d[0]) px = s.x0 + 0.5; else if (m === d[1]) px = s.x1 - 0.5; else if (m === d[2]) pz = s.z0 + 0.5; else pz = s.z1 - 0.5
      }
      const ex = px - ox, ey = s.y1 - oy, ez = pz - oz, l = Math.hypot(ex, ey, ez)
      if (l < 7 || l > 75) continue
      const dot = (ex * dx + ey * dy + ez * dz) / l
      if (dot > score && city.floorAt(px, pz, s.y1 + 2) <= s.y1 + 0.1) { score = dot; best = { x: px, y: s.y1, z: pz } }
    }
  }
  return best
}

const ev = (h, type, extra) => h.events.push({ type, ...extra })

export function jumpOff(h, up, fwd, dx, dz) {
  h.vy = up
  if (fwd) { h.vx += dx * fwd; h.vz += dz * fwd }
  setMode(h, 'air'); h.fallFrom = h.y; h.anchor = null
}

function release(h, c, boost) {
  const speed = Math.hypot(h.vx, h.vz), perfect = h.vy > 3 && speed > 15
  if (boost) {
    const k = perfect ? 1.14 : 1.04
    h.vx *= k; h.vz *= k; h.vy += perfect ? 8 : 4
  }
  h.anchor = null; h.swingWait = 0.22; h.fallFrom = h.y
  setMode(h, 'air')
  if (perfect) h.flipT = 0.55
  ev(h, 'release', { perfect })
}

function startSwing(h, c, city) {
  const sp = Math.hypot(h.vx, h.vz)
  let dx = c.moving ? c.dx : sp > 6 ? h.vx / sp : c.fx, dz = c.moving ? c.dz : sp > 6 ? h.vz / sp : c.fz
  h.side = -h.side
  const a = findAnchor(h, city, dx, dz, c.assist)
  if (!a) return false
  h.anchor = a
  h.rope = Math.hypot(a.x - h.x, a.y - h.y - 1.4, a.z - h.z)
  if (h.mode === 'ground' || h.mode === 'perch') { h.vy = 13; h.y += 0.2 }
  // A first swing from standing still needs a push.
  if (sp < 14) { h.vx += dx * (14 - sp); h.vz += dz * (14 - sp) }
  if (h.vy < -12) h.vy = -12 - (h.vy + 12) * -0.35
  h.airDash = 0
  setMode(h, 'swing'); ev(h, 'swing', { anchor: a })
  return true
}

/** A tether fired at nothing in particular: a short, flat pull along the line of sight. One for each time in the air. */
export function lineDash(h, ux, uy, uz) {
  if (h.dashT > 0 || h.airDash >= 9 || (h.mode !== 'air' && h.mode !== 'swing')) return false
  const sp = clamp(Math.hypot(h.vx, h.vy, h.vz) * 0.85 + 8, 30, TOP * 0.8)
  h.vx = ux * sp; h.vz = uz * sp; h.vy = Math.max(uy * sp, h.vy * 0.5) + 4
  h.anchor = null; h.dashT = 0.6; h.airDash += 9; h.swingWait = 0.18; h.fallFrom = h.y
  setMode(h, 'air'); ev(h, 'dash')
  return true
}

/** With help on, a fast line that would clip a building bends past it. A wall met head on is still a wall to run up. */
function bendPast(h, city, assist, dt) {
  const sp = Math.hypot(h.vx, h.vz)
  if (assist <= 0 || sp < 16) return
  const dx = h.vx / sp, dz = h.vz / sp, look = sp * 0.55, y = h.y + 1
  const mid = city.ray(h.x, y, h.z, dx, 0, dz, look)
  if (mid >= look) return
  const ca = 0.8776, sa = 0.4794 // half a radian to each side
  const left = city.ray(h.x, y, h.z, dx * ca + dz * sa, 0, dz * ca - dx * sa, look)
  const right = city.ray(h.x, y, h.z, dx * ca - dz * sa, 0, dz * ca + dx * sa, look)
  if (Math.abs(left - right) < 0.75) return
  const turn = (left > right ? 1 : -1) * assist * 1.7 * dt * (1 - mid / look), c = Math.cos(turn), s = Math.sin(turn)
  const vx = h.vx * c + h.vz * s, vz = h.vz * c - h.vx * s
  h.vx = vx; h.vz = vz
}

/** Nothing the hero does adds speed past this; what is over bleeds away. */
function topOut(h, top, dt) {
  const sp = Math.hypot(h.vx, h.vz)
  if (sp > top) { const k = Math.max(top / sp, Math.exp(-2.5 * dt)); h.vx *= k; h.vz *= k }
}

/** Timers and last position, shared with the fighting moves. */
export function tick(h, dt) {
  h.t += dt; h.pyaw = h.yaw
  h.px = h.x; h.py = h.y; h.pz = h.z
  h.wallLock -= dt; h.dashT -= dt; h.swingWait -= dt; h.landT -= dt; h.flipT -= dt; h.iframes -= dt
}

/**
 * One 1/60 s step of free movement. c: { dx, dz, moving, mag, fx, fz (camera forward), jump, jumpHeld, jumpUp,
 * swing, swingHeld, dodgeHeld, assist, mods }. Attacks and dodges drive velocity themselves (combat.js).
 */
export function stepHero(h, c, city, dt) {
  tick(h, dt)
  const floor = city.floorAt(h.x, h.z, h.y)
  const busy = h.mode === 'attack' || h.mode === 'dodge' || h.mode === 'hurt' || h.mode === 'down'
  const run = 14.5 * c.mods.speed

  if (h.mode === 'zip') {
    const z = h.zip, ex = z.x - h.x, ey = z.y - h.y, ez = z.z - h.z, l = Math.hypot(ex, ey, ez)
    const sp = Math.min(72, 30 + h.t * 160)
    if (l <= sp * dt + 0.2) {
      h.x = z.x; h.y = z.y; h.z = z.z; h.vx = h.vy = h.vz = 0; h.zip = null
      setMode(h, 'perch'); ev(h, 'perch')
    } else { h.vx = ex / l * sp; h.vy = ey / l * sp; h.vz = ez / l * sp; h.x += h.vx * dt; h.y += h.vy * dt; h.z += h.vz * dt; h.yaw = Math.atan2(ex, ez) }
    if (c.jump && l < 9) { h.zip = null; jumpOff(h, 17, 0, 0, 0); h.vx *= 0.75; h.vz *= 0.75; h.flipT = 0.55; ev(h, 'launch') }
    return
  }

  if (h.mode === 'perch') {
    if (c.jump) { jumpOff(h, 15, 16, c.moving ? c.dx : c.fx, c.moving ? c.dz : c.fz); h.flipT = 0.55; ev(h, 'launch') }
    else if (c.swing) startSwing(h, c, city)
    else if (c.moving && c.mag > 0.4 && h.t > 0.15) setMode(h, 'ground')
    return
  }

  if (h.mode === 'ground') {
    const tx = c.moving ? c.dx * run * c.mag : 0, tz = c.moving ? c.dz * run * c.mag : 0
    // a fast landing runs out its speed instead of stopping dead, as long as the stick agrees with it
    const sp0 = Math.hypot(h.vx, h.vz), carried = c.moving && sp0 > run * 1.12 && h.vx * c.dx + h.vz * c.dz > sp0 * 0.6
    if (carried) {
      const keep = Math.exp(-1.5 * dt), turn = damp(5, dt)
      h.vx = (h.vx + (c.dx * sp0 - h.vx) * turn) * keep; h.vz = (h.vz + (c.dz * sp0 - h.vz) * turn) * keep
    } else {
      const k = damp(c.moving ? 9 : 14, dt)
      h.vx += (tx - h.vx) * k; h.vz += (tz - h.vz) * k
    }
    h.vy = 0
    if (c.moving) h.yaw += wrap(Math.atan2(c.dx, c.dz) - h.yaw) * damp(14, dt)
    h.airDash = 0
    // hold jump to wind up a tether slingshot
    if (c.jumpHeld && h.charge >= 0) { h.charge += dt; h.vx *= 0.9; h.vz *= 0.9 }
    if (c.jumpUp && h.charge > 0) {
      if (h.charge > 0.42) { const k2 = clamp((h.charge - 0.42) / 0.6, 0, 1); jumpOff(h, 24 + 16 * k2, 8 + 8 * k2, c.moving ? c.dx : c.fx, c.moving ? c.dz : c.fz); h.flipT = 0.55; ev(h, 'sling') }
      else { jumpOff(h, 12.5, 0, 0, 0); ev(h, 'jump') }
      h.charge = 0
    } else if (!c.jumpHeld) h.charge = 0
    if (c.swing) startSwing(h, c, city)
  } else if (h.mode === 'air') {
    const diving = c.dodgeHeld && h.vy < 6
    h.vy -= GRAVITY * (diving ? 1.9 : h.vy < 0 ? 0.92 : 1) * dt
    if (c.moving) {
      const sp = Math.hypot(h.vx, h.vz), cap = Math.max(sp, 17)
      h.vx += c.dx * 22 * dt; h.vz += c.dz * 22 * dt
      const now = Math.hypot(h.vx, h.vz)
      if (now > cap) { h.vx *= cap / now; h.vz *= cap / now }
    }
    const drag = Math.exp(-0.12 * dt); h.vx *= drag; h.vz *= drag
    if (h.vy < -(diving ? 62 : 40)) h.vy = -(diving ? 62 : 40)
    bendPast(h, city, c.assist, dt); topOut(h, TOP * c.mods.speed, dt)
    if (c.jump && h.airDash % 9 < c.mods.gust) { // Gust: a burst of air from the gauntlets
      h.airDash++; h.vy = 13; const gx = c.moving ? c.dx : c.fx, gz = c.moving ? c.dz : c.fz
      h.vx += gx * 9; h.vz += gz * 9; h.flipT = 0.5; ev(h, 'gust')
    }
    if (c.swing || (c.swingHeld && h.swingWait <= 0 && h.vy < 1)) startSwing(h, c, city)
    if (Math.hypot(h.vx, h.vz) > 1.5) h.yaw += wrap(Math.atan2(h.vx, h.vz) - h.yaw) * damp(9, dt)
  } else if (h.mode === 'swing') {
    const a = h.anchor
    h.vy -= GRAVITY * dt
    const sp = Math.hypot(h.vx, h.vy, h.vz) || 1
    const pump = sp < 34 * c.mods.speed ? 9 : 0
    h.vx += h.vx / sp * pump * dt; h.vy += h.vy / sp * pump * dt * 0.4; h.vz += h.vz / sp * pump * dt
    if (c.moving) { h.vx += c.dx * 17 * dt; h.vz += c.dz * 17 * dt }
    bendPast(h, city, c.assist, dt); topOut(h, TOP * c.mods.speed, dt)
    // Keep the bottom of the arc off the street and roofs by reeling in.
    const low = a.y - h.rope - 1.4, want = floor + 3.5
    if (low < want) h.rope = Math.max(7, h.rope - Math.min(26, (want - low) * 6) * dt)
    else h.rope = Math.max(7, h.rope - 1.5 * dt)
    h.x += h.vx * dt; h.y += h.vy * dt; h.z += h.vz * dt
    const ex = h.x - a.x, ey = h.y + 1.4 - a.y, ez = h.z - a.z, l = Math.hypot(ex, ey, ez)
    if (l > h.rope) {
      const nx = ex / l, ny = ey / l, nz = ez / l, k = l - h.rope
      h.x -= nx * k; h.y -= ny * k; h.z -= nz * k
      const vr = h.vx * nx + h.vy * ny + h.vz * nz
      if (vr > 0) { h.vx -= nx * vr; h.vy -= ny * vr; h.vz -= nz * vr }
    }
    h.yaw += wrap(Math.atan2(h.vx, h.vz) - h.yaw) * damp(10, dt)
    const passed = (a.x - h.x) * h.vx + (a.z - h.z) * h.vz < 0
    const spent = passed && h.vy > 0 && (a.y - h.y - 1.4) < h.rope * (c.assist >= 1 ? 0.5 : 0.3)
    if (c.jump) { release(h, c, true); h.vy += 6 }
    else if (!c.swingHeld && h.t > 0.12) release(h, c, true)
    else if (spent || h.t > 3.2) release(h, c, true)
  } else if (h.mode === 'wall') {
    const n = h.wallN, tx = -n.nz, tz = n.nx
    const into = c.moving ? -(c.dx * n.nx + c.dz * n.nz) : 0, along = c.moving ? c.dx * tx + c.dz * tz : 0
    // Speed brought along the wall carries on as a wall run; the stick steers it, and the extra bleeds off slowly.
    const pace = 13 * c.mods.speed
    let runSp = h.wallRun
    if (Math.abs(along) > 0.3) {
      const s = Math.sign(along)
      if (s * runSp < pace) runSp += (s * pace - runSp) * damp(8, dt)
      else runSp -= s * Math.min(s * runSp - pace, 5 * dt)
    } else runSp *= Math.exp(-(h.t < 0.5 && !c.moving ? 0.6 : 5) * dt)
    h.wallRun = runSp
    const climb = c.moving ? (into > -0.3 ? 18 * Math.max(into, 0.35) * c.mods.speed : -12) : (h.t < 0.5 ? 9 : -3)
    h.vy += (climb - h.vy) * damp(h.vy > climb && h.vy > 0 ? 2.2 : 9, dt)
    h.vx = tx * runSp - n.nx * 2; h.vz = tz * runSp - n.nz * 2
    h.yaw = Math.abs(runSp) > 7 ? Math.atan2(tx * runSp - n.nx * 4, tz * runSp - n.nz * 4) : Math.atan2(-n.nx, -n.nz)
    h.airDash = 0
    if (c.jump) { jumpOff(h, 13, 0, 0, 0); h.vx = n.nx * 12 + tx * runSp * 0.9; h.vz = n.nz * 12 + tz * runSp * 0.9; h.wallLock = 0.35; h.flipT = 0.55; ev(h, 'jump') }
    else if (c.swing) { h.x += n.nx * 0.6; h.z += n.nz * 0.6; h.vx = n.nx * 8 + tx * runSp * 0.8; h.vz = n.nz * 8 + tz * runSp * 0.8; h.wallLock = 0.4; h.side = -h.side; const l = Math.hypot(h.vx, h.vz); startSwing(h, { ...c, moving: true, dx: h.vx / l, dz: h.vz / l }, city) }
    else if (c.dodge) { setMode(h, 'air'); h.vx = n.nx * 6; h.vz = n.nz * 6; h.wallLock = 0.4 }
  }

  // integrate with collision, in two halves so nothing tunnels at speed
  if (h.mode !== 'perch') {
    let hit = null
    const steps = 2, moveDt = h.mode === 'swing' ? 0 : dt / steps
    let prevY = h.py
    h.onTop = false
    for (let i = 0; i < steps; i++) {
      h.x += h.vx * moveDt; h.y += h.vy * moveDt; h.z += h.vz * moveDt
      hit = collide(h, city, prevY) || hit
      prevY = h.y
    }
    const under = city.floorAt(h.x, h.z, h.py)
    if (h.mode === 'wall') {
      const n = h.wallN, s = n.solid
      if (h.y >= s.y1 - 0.9) { // over the top
        h.y = s.y1; h.x -= n.nx * 1.3; h.z -= n.nz * 1.3; jumpOff(h, 9, 0, 0, 0); h.vx = -n.nx * 7; h.vz = -n.nz * 7; h.wallLock = 0.3; ev(h, 'vault')
      } else if (h.y <= under + 0.05 && h.vy < 0) setMode(h, 'ground')
      else {
        const along = n.nx ? h.z : h.x, lo = n.nx ? s.z0 : s.x0, hi = n.nx ? s.z1 : s.x1
        if (along < lo - R || along > hi + R) { setMode(h, 'air'); h.wallLock = 0.2; h.fallFrom = h.y; if (Math.abs(h.wallRun) > 9) { h.vy = Math.max(h.vy, 5); ev(h, 'corner') } }
      }
    } else if (h.y <= under && h.vy <= 0 && under > -2) {
      h.y = under
      if (h.mode === 'air' || h.mode === 'swing') {
        const impact = -h.vy, fall = h.fallFrom - h.y
        h.anchor = null; h.vy = 0; setMode(h, 'ground'); h.landT = impact > 26 ? 0.3 : impact > 12 ? 0.14 : 0
        ev(h, 'land', { impact, fall, dive: c.dodgeHeld && impact > 24 })
      } else h.vy = 0
    } else if (h.mode === 'ground' && h.y > under + 0.3) { setMode(h, 'air'); h.fallFrom = h.y; h.vy = 0 }
    else if (h.mode === 'ground') h.y = under

    // grabbing a wall
    if (hit && !busy && h.wallLock <= 0 && h.y > under + 0.8) {
      const toward = c.moving ? -(c.dx * hit.nx + c.dz * hit.nz) : 0
      // a glancing touch at speed is a wall run too, unless the stick says to peel away
      const glance = Math.abs(hit.nx * h.vz - hit.nz * h.vx) > 12 && toward > -0.25
      if ((h.mode === 'air' || h.mode === 'swing') && (toward > 0.3 || hit.into > 7 || glance)) {
        h.wallN = hit; h.anchor = null; h.wallRun = -hit.nz * h.vx + hit.nx * h.vz; setMode(h, 'wall'); h.vy = Math.max(h.vy, 6 + Math.min(12, hit.into * 0.4)); ev(h, 'wall')
      }
    } else if (hit && h.mode === 'ground' && c.moving && h.charge === 0 && -(c.dx * hit.nx + c.dz * hit.nz) > 0.75 && hit.solid.y1 - h.y > 2.2) {
      h.wallN = hit; h.wallRun = 0; h.y += 0.9; setMode(h, 'wall'); h.vy = 12; ev(h, 'wall')
    }
  }

  // the city limits and the water
  if (Math.abs(h.x) > LIMIT) { h.x = Math.sign(h.x) * LIMIT; h.vx *= -0.3 }
  if (Math.abs(h.z) > LIMIT) { h.z = Math.sign(h.z) * LIMIT; h.vz *= -0.3 }
  if (h.y < -1.2) { h.x = h.safe.x; h.y = h.safe.y + 1; h.z = h.safe.z; h.vx = h.vy = h.vz = 0; setMode(h, 'air'); ev(h, 'splash') }
  if (h.mode === 'ground' && city.floorAt(h.x, h.z, h.y) === h.y && Math.abs(h.x) < HALF && Math.abs(h.z) < HALF) { h.safe.x = h.x; h.safe.y = h.y; h.safe.z = h.z }
  h.stride += Math.hypot(h.vx, h.vz) * dt * 0.62
}
