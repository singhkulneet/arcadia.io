// People: passers-by, gang members, police, and every fight between them.
import { WEAPONS, SKINS, HAIRS, SHIRTS, PANTS } from './data.js'
import { BLOCK, NX, NZ, roadX, roadZ, ROAD, WALK } from './map.js'
import { clamp, damp, wrap, dist, pick } from './util.js'

export function makePerson(kind, x, z, opts = {}) {
  const p = {
    kind, x, z, px: x, pz: z, y: 0, h: Math.random() * 6.28, ph: 0, vx: 0, vz: 0, hp: kind === 'ped' ? 40 : 70, gait: 0, moving: 0,
    aim: 0, punch: 0, cool: 0.5, hurt: 0, fall: 0, dead: false, deadT: 0, weapon: 'fist', state: 'idle', t: Math.random() * 3,
    female: Math.random() < 0.45, style: Math.floor(Math.random() * 4), scale: 0.93 + Math.random() * 0.12, talk: 0,
    skin: pick(SKINS), hair: pick(HAIRS), shirt: pick(SHIRTS), pants: pick(PANTS), ...opts,
  }
  p.maxHp = p.hp
  return p
}

/** Turns and walks a person towards a heading at a speed (m/s). */
export function walk(p, heading, speed, dt, W, face = heading) {
  p.h = wrap(p.h + wrap(face - p.h) * Math.min(1, dt * 12))
  p.vx = damp(p.vx, Math.sin(heading) * speed, 14, dt); p.vz = damp(p.vz, Math.cos(heading) * speed, 14, dt)
  p.x += p.vx * dt; p.z += p.vz * dt
  const v = Math.hypot(p.vx, p.vz)
  p.moving = v / 3.2
  p.gait += v * dt * (v > 4 ? 1.7 : 2.3)
  W.map.collide(p, 0.38)
}

const stand = (p, dt, W) => walk(p, p.h, 0, dt, W)

/** Sidewalk loop around a block, used by passers-by. */
function corners(b) {
  const x0 = roadX(b.i) + ROAD + WALK * 0.5, x1 = roadX(b.i + 1) - ROAD - WALK * 0.5, z0 = roadZ(b.j) + ROAD + WALK * 0.5, z1 = roadZ(b.j + 1) - ROAD - WALK * 0.5
  return [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]
}

export function spawnPed(W, around, minR, maxR) {
  for (let tries = 0; tries < 8; tries++) {
    const a = Math.random() * 6.28, r = minR + Math.random() * (maxR - minR)
    const x = around.x + Math.sin(a) * r, z = around.z + Math.cos(a) * r
    const b = W.map.blockAt(Math.floor(x / BLOCK + NX / 2), Math.floor(z / BLOCK + NZ / 2))
    if (!b) continue
    const c = corners(b), k = Math.floor(Math.random() * 4), t = Math.random(), dir = Math.random() < 0.5 ? 1 : 3
    const n = (k + dir) % 4
    const p = makePerson('ped', c[k][0] + (c[n][0] - c[k][0]) * t, c[k][1] + (c[n][1] - c[k][1]) * t, { loop: c, next: n, dir, pace: 1 + Math.random() * 0.7, state: 'walk' })
    if (dist(p.x, p.z, around.x, around.z) < minR) continue
    W.people.push(p)
    return p
  }
  return null
}

function pedThink(p, dt, W) {
  if (p.fear > 0) {
    p.fear -= dt
    const away = Math.atan2(p.x - p.from.x, p.z - p.from.z) + Math.sin(p.t * 1.7) * 0.5
    p.t += dt
    walk(p, away, 5, dt, W)
    p.surrender = p.coward && p.fear < 3
    return
  }
  if (!p.loop) return stand(p, dt, W)
  const [tx, tz] = p.loop[p.next]
  if (dist(p.x, p.z, tx, tz) < 1) p.next = (p.next + p.dir) % 4
  walk(p, Math.atan2(tx - p.x, tz - p.z), p.pace, dt, W)
}

/** Armed people: keep a sensible distance, shoot when they can see you, and don't stand still. */
function fighterThink(p, dt, W, target) {
  const d = dist(p.x, p.z, target.x, target.z)
  p.losT = (p.losT || 0) - dt
  if (p.losT <= 0) { p.losT = 0.3 + Math.random() * 0.2; p.los = d < 70 && W.map.sees(p.x, p.z, target.x, target.z) }
  const to = Math.atan2(target.x - p.x, target.z - p.z)
  const gun = WEAPONS[p.weapon]
  const want = gun.melee ? 1.4 : p.weapon === 'shotgun' ? 8 : 15
  p.t -= dt
  if (p.t <= 0) { p.t = 0.8 + Math.random() * 1.6; p.strafe = Math.random() < W.diff.mix([0.25, 0.55, 0.55]) ? (Math.random() < 0.5 ? -1 : 1) : 0 }
  if (p.kind === 'foe' && p.hold && d > 4) { // guards with a post only turn and shoot
    stand(p, dt, W); p.h = wrap(p.h + wrap(to - p.h) * Math.min(1, dt * 8))
  } else if (!p.los || d > want * 1.3) {
    let heading = to
    if (!p.los && d > 25) { const r = W.map.route(p.x, p.z, target.x, target.z); const n = r.find((q, k) => k > 0 && dist(p.x, p.z, q.x, q.z) > 6); if (n) heading = Math.atan2(n.x - p.x, n.z - p.z) }
    else if (!p.los) heading = to + (p.side || (p.side = Math.random() < 0.5 ? 1.2 : -1.2))
    walk(p, heading, 4.2, dt, W)
  } else if (p.strafe) walk(p, to + p.strafe * 1.57, 2.2, dt, W, to)
  else if (d < want * 0.4 && !gun.melee) walk(p, to + 3.14, 2, dt, W, to)
  else walk(p, to, 0, dt, W)
  p.aim = damp(p.aim, p.los && d < gun.range * 1.2 && !gun.melee ? 1 : 0, 10, dt)
  if (!p.los) { p.react = 0.5 + (2 - W.diff.t) * 0.3; return }
  p.react = (p.react ?? 0.8) - dt
  if (p.react > 0 || p.cool > 0 || Math.abs(wrap(to - p.h)) > 0.5) return
  if (gun.melee) {
    if (d < gun.range + 0.3) { p.cool = 1.1; p.punch = 1; W.melee(p, p.weapon) }
  } else if (d < gun.range) {
    p.burst = (p.burst ?? 3) - 1
    p.cool = gun.auto && p.burst > 0 ? gun.rate * 1.3 : gun.rate + 0.5 + Math.random() * (1.4 - W.diff.t * 0.45)
    if (p.burst <= 0) p.burst = 3
    W.shoot(p, p.weapon, to, d)
  }
}

/** A guard on a beat: sees what's in front of them, and takes a moment to be sure. */
function sentryThink(p, dt, W, you) {
  const to = p.beat[p.leg]
  p.pause -= dt
  if (dist(p.x, p.z, to.x, to.z) < 0.8) { p.leg = 1 - p.leg; p.pause = 1.5 + Math.random() * 2 }
  if (p.pause > 0) stand(p, dt, W); else walk(p, Math.atan2(to.x - p.x, to.z - p.z), 1.35, dt, W)
  const d = dist(p.x, p.z, you.x, you.z)
  const ahead = Math.abs(wrap(Math.atan2(you.x - p.x, you.z - p.z) - p.h)) < 0.72
  const seen = d < W.diff.mix([10, 13, 15]) && ahead && W.map.sees(p.x, p.z, you.x, you.z)
  p.seen = clamp(p.seen + dt * (seen ? (d < 5 ? 2.6 : 1.1) * W.diff.mix([0.75, 1, 1.4]) : -0.5), 0, 1)
  if (p.seen >= 1) W.alert(p)
}

/** A friend who keeps up, rides along and shoots back. */
function allyThink(p, dt, W) {
  const car = W.player.car
  if (p.riding) {
    p.x = W.you().x; p.z = W.you().z
    if (!car) { p.riding = false; p.x += 1.6; W.map.collide(p, 0.4) }
    return
  }
  if (!p.following) return stand(p, dt, W)
  const me = W.you(), d = dist(p.x, p.z, me.x, me.z)
  if (car) {
    if (d < 6) { p.riding = true; return }
  } else if (d > 45) { p.x = me.x - Math.sin(me.h) * 3; p.z = me.z - Math.cos(me.h) * 3; W.map.collide(p, 0.4) }
  let foe = null, best = 20
  if (p.weapon !== 'fist') for (const o of W.people) if (o.kind === 'foe' && !o.dead && o.state === 'fight') { const k = dist(p.x, p.z, o.x, o.z); if (k < best && W.map.sees(p.x, p.z, o.x, o.z)) { best = k; foe = o } }
  if (foe && d < 12) {
    const at = Math.atan2(foe.x - p.x, foe.z - p.z)
    walk(p, at, 0, dt, W, at); p.aim = damp(p.aim, 1, 10, dt)
    if (!p.cool) { p.cool = 0.9; W.allyShoot(p, foe) }
    return
  }
  p.aim = damp(p.aim, 0, 8, dt)
  walk(p, Math.atan2(me.x - p.x, me.z - p.z), d > 9 ? 7.5 : d > 2.6 ? 4.6 : 0, dt, W)
}

export function updatePerson(p, dt, W) {
  if (p.kind === 'runner' || p.kind === 'mark' || p.kind === 'actor') { // moved by the job they belong to
    p.punch = 0; p.hurt = 0
    if (p.dead) { p.px = p.x; p.pz = p.z; p.deadT += dt; p.fall = Math.min(1, p.fall + dt * 3.5); p.moving = 0; p.aim = 0 }
    else if (p.down > 0) { p.px = p.x; p.pz = p.z; p.fall = Math.min(1, p.fall + dt * 5); p.moving = 0 }
    return
  }
  p.px = p.x; p.pz = p.z; p.ph = p.h
  p.cool = Math.max(0, p.cool - dt); p.punch = Math.max(0, p.punch - dt * 4); p.hurt = Math.max(0, p.hurt - dt * 4)
  if (p.dead) {
    p.deadT += dt; p.fall = Math.min(1, p.fall + dt * 3.5); p.moving = 0; p.aim = 0
    if (p.vx || p.vz) { p.x += p.vx * dt; p.z += p.vz * dt; p.vx *= 1 - dt * 3; p.vz *= 1 - dt * 3; W.map.collide(p, 0.3) }
    return
  }
  if (p.down > 0) { // knocked over, then back up
    p.down -= dt; p.fall = Math.min(1, p.fall + dt * 5); p.moving = 0
    p.x += p.vx * dt; p.z += p.vz * dt; p.vx *= 1 - dt * 3; p.vz *= 1 - dt * 3; W.map.collide(p, 0.3)
    return
  }
  p.fall = Math.max(0, p.fall - dt * 2.5)
  if (p.fall > 0.1) return
  const you = W.you()
  if (p.kind === 'ped') pedThink(p, dt, W)
  else if (p.kind === 'ally') allyThink(p, dt, W)
  else if (p.kind === 'foe') {
    if (p.state !== 'fight' && p.sentry) sentryThink(p, dt, W, you)
    else if (p.state !== 'fight') {
      stand(p, dt, W)
      p.t -= dt
      if (p.t <= 0) { p.t = 2 + Math.random() * 3; p.h += (Math.random() - 0.5) * 2 }
      const d = dist(p.x, p.z, you.x, you.z)
      if (d < (p.watch ?? 22) && Math.abs(wrap(Math.atan2(you.x - p.x, you.z - p.z) - p.h)) < 1.6 && W.map.sees(p.x, p.z, you.x, you.z)) W.alert(p)
    } else fighterThink(p, dt, W, you)
  } else if (p.kind === 'cop') {
    if (!W.wanted) { p.aim = 0; p.state = 'idle'; pedThink(p, dt, W); return }
    const d = dist(p.x, p.z, you.x, you.z)
    if (W.wanted === 1 && !W.player.car) { // try to arrest before anyone gets shot
      p.aim = damp(p.aim, d < 9 ? 1 : 0, 8, dt)
      walk(p, Math.atan2(you.x - p.x, you.z - p.z), d > 1 ? 4.6 : 0, dt, W)
      if (d < 1.5) W.arrest(dt)
    } else if (W.unseen > 2.5 && W.seenAt) { // lost sight: go and look where you were last seen
      const d2 = dist(p.x, p.z, W.seenAt.x, W.seenAt.z)
      p.aim = damp(p.aim, 0, 8, dt)
      if (d2 > 4) walk(p, Math.atan2(W.seenAt.x - p.x, W.seenAt.z - p.z), 3.6, dt, W); else { walk(p, p.h, 0, dt, W); p.h += dt * 1.2 }
    } else fighterThink(p, dt, W, you)
  }
}
