// Computer soldiers. Each one looks, decides where to go, walks the map's graph and aims with a hand that wanders.
// Pure maths: think() fills in the same input a person's controls would.
import { weapon, PLAYER, MATE_SKILL, FRAG } from './data.js'
import { clear, nodeAt, findPath } from './world.js'

const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a }
const clamp = (v, a, b) => v < a ? a : v > b ? b : v
// how near each kind of gun likes to be: [too close, too far, will not fire beyond]
const BAND = { rifle: [7, 26, 90], smg: [3, 13, 45], shotgun: [1.5, 6, 16], sniper: [16, 45, 200], lmg: [8, 28, 90], pistol: [3, 14, 40], launcher: [9, 26, 60], special: [5, 22, 70] }

function fresh(b, m, p) {
  Object.assign(b, { ready: true, path: null, pi: 0, goalT: 0, tgt: null, tgtKind: '', seen: 0, lost: 9, lx: 0, ly: 0, lz: 0, ex: 0, ey: 0, etx: 0, ety: 0, errT: 0, strafe: 1, strafeT: 0, stuckT: 0, sx: p.x, sz: p.z, stuck: 0, scan: (p.i * 7) % 6, head: false, burstT: 0, look: p.yaw, role: 0, jump: 0, hold: 0 })
  const mates = m.players.filter(q => q.team === p.team && !q.human)
  b.role = mates.indexOf(p) % 3 // capture the flag: 0 and 1 go for the flag, 2 guards
}

function setGoal(m, p, b, x, y, z) {
  const nav = m.world.nav, a = nodeAt(nav, p.x, p.y, p.z), g = nodeAt(nav, x, y, z)
  b.path = findPath(nav, a, g); b.pi = 1; b.goalT = 1.2 + ((p.i * 13 + m.tick) % 20) * 0.03
  return b.path.length > 0
}

function objective(m, p, b) {
  const rng = m.rng, foes = m.players.filter(o => o.alive && o !== p && (!m.teams || o.team !== p.team))
  if (m.z) {
    const down = m.players.find(o => o.down && o !== p)
    if (down) return [down.x, down.y, down.z]
    const lead = m.players.find(o => o.human && o.alive) || p
    const a = (p.i * 2.4 + Math.floor(m.t / 6)) % 6.28
    return [lead.x + Math.cos(a) * 3.5, lead.y, lead.z + Math.sin(a) * 3.5]
  }
  if (m.mode === 'ctf') {
    const mine = m.flags[p.team], theirs = m.flags[1 - p.team]
    if (p.flag >= 0) return [mine.home.x, mine.home.y, mine.home.z]
    if (mine.state === 'dropped') { const d = Math.hypot(p.x - mine.x, p.z - mine.z); if (b.role === 2 || d < 22) return [mine.x, mine.y, mine.z] }
    if (mine.state === 'held' && (b.role !== 0 || theirs.state === 'held')) return [mine.x, mine.y, mine.z]
    if (b.role === 2) { const a = rng() * 6.28, r = 3 + rng() * 6; return [mine.home.x + Math.cos(a) * r, 0, mine.home.z + Math.sin(a) * r] }
    if (theirs.state === 'held') { const c = m.players[theirs.carrier]; return [c.x + (rng() - 0.5) * 5, c.y, c.z + (rng() - 0.5) * 5] } // escort
    return [theirs.x, theirs.y, theirs.z]
  }
  // deathmatch: head for where the fighting is, or wander
  if (foes.length && rng() < 0.6) { const f = foes[Math.floor(rng() * foes.length)]; return [f.x + (rng() - 0.5) * 8, f.y, f.z + (rng() - 0.5) * 8] }
  const nodes = m.world.nav.nodes; let n; for (let k = 0; k < 8; k++) { n = nodes[Math.floor(rng() * nodes.length)]; if (n.ok) break }
  return [n.x, n.y, n.z]
}

export function think(m, p, dt) {
  const b = p.bot, inp = p.in, w = m.world, sk = p.skill || MATE_SKILL, rng = m.rng
  if (!b.ready) fresh(b, m, p)
  inp.mx = 0; inp.mf = 0; inp.dyaw = 0; inp.dpitch = 0; inp.fire = false; inp.ads = false; inp.reload = false; inp.swap = false; inp.nade = false; inp.melee = false; inp.jump = false; inp.sprint = false; inp.use = false
  const g = p.guns[p.cur], gw = weapon(g.id), band = BAND[gw.cls]
  const ex = p.x, ey = p.y + PLAYER.eye, ez = p.z

  // look for someone to shoot, a few times a second
  if (++b.scan >= 6) {
    b.scan = 0
    let best = null, bd = 1e9, kind = ''
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw)
    const see = (o, k, s) => {
      const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz)
      if (d > 70) return
      const facing = (dx * fx + dz * fz) / (d || 1)
      if (facing < 0.25 && d > 7 && !(k === 'p' && p.lastBy === o.i && m.t - p.hurtT < 2) && !(k === 'p' && m.t - o.shotT < 0.6 && d < 30)) return
      const score = d * (o === b.tgt ? 0.7 : 1)
      if (score < bd && clear(w, ex, ey, ez, o.x, o.y + 1.2 * s, o.z)) { bd = score; best = o; kind = k }
    }
    for (const o of m.players) if (o.alive && o !== p && (!m.teams || o.team !== p.team) && !o.down) see(o, 'p', 1)
    if (m.z) for (const q of m.zombies) if (q.alive && q.rise < 0.6) see(q, 'z', q.scale)
    if (best) {
      if (best !== b.tgt) { b.seen = b.tgt && b.lost < 1 ? b.seen * 0.5 : 0; b.head = rng() < sk.head; b.strafe = rng() < 0.5 ? 1 : -1 }
      b.tgt = best; b.tgtKind = kind; b.lost = 0; b.lx = best.x; b.ly = best.y; b.lz = best.z
    } else if (b.tgt) { b.lost += 0.1; if (b.lost > 2.5 || !b.tgt.alive) { b.tgt = null; b.seen = 0 } }
  }
  const t = b.tgt && b.tgt.alive && b.lost === 0 ? b.tgt : null
  let wantYaw = b.look, wantPitch = 0, dist = 0

  if (t) {
    b.seen += dt
    const s = b.tgtKind === 'z' ? t.scale : 1
    const ax = t.x - ex, ay = t.y + (gw.shell ? 0.1 : b.head ? 1.58 : 1.12) * s - ey, az = t.z - ez
    dist = Math.hypot(ax, az)
    // the hand wanders, less the longer it has had its target
    if ((b.errT -= dt) <= 0) { b.errT = 0.22 + rng() * 0.2; const amp = sk.wander * (1 + Math.hypot(t.vx || 0, t.vz || 0) * 0.16) * Math.max(0.4, 1 - b.seen * 0.3) * (b.tgtKind === 'z' ? 0.5 : t.human ? 1 : 1.8); b.etx = (rng() - 0.5) * 2 * amp; b.ety = (rng() - 0.5) * 1.4 * amp }
    b.ex += (b.etx - b.ex) * 0.12; b.ey += (b.ety - b.ey) * 0.12
    wantYaw = Math.atan2(-ax, -az) + b.ex; wantPitch = Math.atan2(ay, dist) + b.ey
    if (gw.shell && gw.shell.gravity) { const v2 = gw.shell.speed ** 2, gr = gw.shell.gravity, q = v2 * v2 - gr * (gr * dist * dist + 2 * ay * v2); wantPitch = (q > 0 ? Math.atan((v2 - Math.sqrt(q)) / (gr * dist)) : 0.6) - 0.06 + b.ey }
  } else if (b.tgt && b.lost < 2.5) { wantYaw = Math.atan2(-(b.lx - ex), -(b.lz - ez)) }

  // walk
  b.goalT -= dt
  let moveX = 0, moveZ = 0, urgent = false
  const flagRun = m.mode === 'ctf' && (p.flag >= 0)
  if (t && !flagRun && !(m.z && dist > 5)) {
    // fighting: keep the range this gun likes
    const close = dist < band[0], far = dist > band[1]
    const tx = (t.x - p.x) / (dist || 1), tz = (t.z - p.z) / (dist || 1)
    if (m.z && dist < 4.5) { moveX = -tx; moveZ = -tz } // back away from the dead
    else if (far && (rng() < 0.5 + sk.chase || b.path)) { if (b.goalT <= 0 || !b.path) setGoal(m, p, b, t.x, t.y, t.z); urgent = true }
    else if (close) { moveX = -tx; moveZ = -tz; b.path = null }
    else b.path = null
    if (!far || !b.path) {
      if ((b.strafeT -= dt) <= 0) { b.strafeT = 0.5 + rng() * 1.1; b.strafe = rng() < sk.strafe ? (rng() < 0.5 ? 1 : -1) : 0 }
      moveX += -tz * b.strafe * 0.8; moveZ += tx * b.strafe * 0.8
    }
  } else {
    if (b.goalT <= 0 || !b.path || b.pi >= b.path.length) {
      const chase = b.tgt && b.lost > 0 && b.lost < 2.5 && rng() < sk.chase && !flagRun
      const [gx, gy, gz] = chase ? [b.lx, b.ly, b.lz] : objective(m, p, b)
      if (!setGoal(m, p, b, gx, gy, gz)) b.goalT = 0.3
      else if (!chase && m.mode !== 'ctf' && !m.z) b.goalT = 6 + rng() * 5
      else if (m.mode === 'ctf') b.goalT = 1.5 + rng()
    }
  }
  if (b.path && b.pi < b.path.length && !moveX && !moveZ) {
    const nodes = w.nav.nodes
    let n = nodes[b.path[b.pi]]
    if (Math.hypot(n.x - p.x, n.z - p.z) < 0.55 && Math.abs(n.y - p.y) < 1) { b.pi++; n = b.pi < b.path.length ? nodes[b.path[b.pi]] : null }
    if (n) {
      const dx = n.x - p.x, dz = n.z - p.z, d = Math.hypot(dx, dz) || 1
      moveX = dx / d; moveZ = dz / d
      if (!t) { const far = nodes[b.path[Math.min(b.path.length - 1, b.pi + 3)]]; b.look = Math.atan2(-(far.x - p.x), -(far.z - p.z)); if (!(b.tgt && b.lost < 2.5)) wantYaw = b.look; wantPitch = clamp((far.y - p.y) * 0.12, -0.4, 0.4) }
      inp.sprint = flagRun || (!t && b.path.length - b.pi > 6)
    }
  } else if (!t && !moveX && !moveZ && !b.tgt) { if ((b.hold -= dt) <= 0) { b.hold = 1 + rng() * 2; b.look = p.yaw + (rng() - 0.5) * 2.4 } wantYaw = b.look }

  // stuck? hop and think again
  if ((b.stuckT -= dt) <= 0) {
    b.stuckT = 0.6
    const moved = Math.hypot(p.x - b.sx, p.z - b.sz); b.sx = p.x; b.sz = p.z
    if ((moveX || moveZ) && moved < 0.25) { b.stuck++; b.jump = 0.12; if (b.stuck > 1) { b.path = null; b.goalT = 0; b.strafe = -b.strafe } if (b.stuck > 3) { b.stuck = 0 } } else b.stuck = 0
  }
  if (b.jump > 0) { b.jump -= dt; inp.jump = true }

  // turn the wish to walk into stick positions
  const s = Math.sin(p.yaw), c = Math.cos(p.yaw), ml = Math.hypot(moveX, moveZ)
  if (ml > 0.01) { moveX /= Math.max(1, ml); moveZ /= Math.max(1, ml); inp.mx = c * moveX - s * moveZ; inp.mf = -s * moveX - c * moveZ }

  // turn
  const turn = sk.turn * dt * (t ? 1 : 0.7)
  inp.dyaw = clamp(wrap(wantYaw - p.yaw), -turn, turn); inp.dpitch = clamp(wantPitch - p.pitch, -turn, turn)

  // shoot
  if (t) {
    const off = Math.abs(wrap(wantYaw - b.ex - p.yaw)), offP = Math.abs(wantPitch - b.ey - p.pitch)
    const lined = gw.shell ? off < 0.06 && offP < 0.04 : off < Math.max(0.05, 0.5 / (dist + 1)) + sk.wander && offP < 0.12 + sk.wander
    const ready = b.seen >= sk.react * (b.tgtKind === 'z' ? 0.5 : 1)
    inp.ads = dist > 11 && !gw.shell
    if (dist < 1.9 && p.meleeT <= 0 && (b.tgtKind === 'p' || g.ammo === 0)) inp.melee = true
    else if (ready && lined && dist < band[2] && !(gw.shell && dist < 7) && !(flagRun && dist > 9)) {
      if (gw.cls === 'sniper' && inp.ads && p.ads < 0.9) { /* wait for the scope */ }
      else if (dist > 24 && gw.rpm > 400) { b.burstT += dt; inp.fire = b.burstT % 0.75 < 0.45 } else inp.fire = true
    }
    if (g.ammo === 0 && p.guns.length > 1 && p.guns[1 - p.cur].ammo > 0 && dist < 14 && p.swapT <= 0 && p.reloadT <= 0) inp.swap = true
  } else {
    if (g.ammo < Math.ceil(weapon(g.id).mag * 0.45) && g.reserve > 0 && p.reloadT <= 0) inp.reload = true
    else if (p.cur === 1 && p.guns[0].ammo + p.guns[0].reserve > 0 && !b.tgt) inp.swap = true
    // a grenade for someone who ducked behind cover
    if (b.tgt && b.lost > 0.5 && b.lost < 1.2 && p.nades > 0 && p.nadeCd <= 0 && !m.z && rng() < sk.nade * 0.02) {
      const d = Math.hypot(b.lx - p.x, b.lz - p.z)
      if (d > 8 && d < 24 && Math.abs(wrap(Math.atan2(-(b.lx - ex), -(b.lz - ez)) - p.yaw)) < 0.2) { inp.dpitch = clamp(d * FRAG.gravity / (2 * FRAG.speed * FRAG.speed) - 0.1 - p.pitch, -0.3, 0.3); inp.nade = true }
    }
  }
  return inp
}
