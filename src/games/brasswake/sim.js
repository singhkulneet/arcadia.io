// Brasswake's rules: soldiers, guns, grenades, flags and the walking dead. No DOM and no three.js, so node can play it.
import { TICK, WEAPONS, weapon, KNIFE, FRAG, PLAYER, MODES, ZTYPES, zombieHp, waveSize, PERKS, POWERUPS, CRATE_COST, OVERCLOCK_COST, START_PAY, CRATE_POOL } from './data.js'
import { buildWorld, moveBody, rayWorld, clear, nodeAt, flowTo, blocked, floorUnder, fixtures } from './world.js'
import { think } from './ai.js'

export function seeded(seed) { let a = seed >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
const clamp = (v, a, b) => v < a ? a : v > b ? b : v
export const noInput = () => ({ mx: 0, mf: 0, dyaw: 0, dpitch: 0, fire: false, ads: false, reload: false, swap: false, nade: false, melee: false, jump: false, sprint: false, use: false })
/** Where a soldier is looking, as a unit vector. */
export function aimDir(yaw, pitch, out = {}) { const c = Math.cos(pitch); out.x = -Math.sin(yaw) * c; out.y = Math.sin(pitch); out.z = -Math.cos(yaw) * c; return out }

const worlds = new Map()
function worldFor(map, zombies) { const k = map.id + (zombies ? ':z' : ''); if (!worlds.has(k)) worlds.set(k, buildWorld(map, zombies)); return worlds.get(k) }

function gun(id) { const w = weapon(id); return { id: w.id, ammo: w.mag, reserve: w.reserve, oc: false } }
const magOf = g => Math.round(weapon(g.id).mag * (g.oc ? 1.5 : 1))

/**
 * opts: { mode, map, seed, players: [{ name, team, human, ctrl: 'local' | 'bot' | 'remote', primary, secondary, skill }],
 *         limit, time, zrules, client }
 */
export function createMatch(opts) {
  const mode = MODES[opts.mode], zom = opts.mode === 'zom'
  const m = {
    mode: opts.mode, teams: mode.teams, map: opts.map, world: worldFor(opts.map, zom), rng: seeded(opts.seed || 1), t: 0, tick: 0,
    phase: 'warm', warm: 3, over: 0, winner: -2, limit: opts.limit || mode.limit?.(opts.players.filter(p => p.team === 0).length) || 0, time: opts.time ?? mode.time ?? 0,
    players: [], zombies: [], shells: [], drops: [], flags: [], strikes: [], score: [0, 0], events: [], dying: [], client: !!opts.client, nextId: 1,
    z: zom ? { wave: 0, left: 0, between: 4, spawnCd: 0, lethal: 0, double: 0, dropped: 0, flow: null, flowT: 0, goal: opts.goalWave || 0, rules: opts.zrules, fixtures: fixtures(opts.map), kills: 0, gameOver: false } : null,
  }
  opts.players.forEach((o, i) => {
    const p = {
      i, name: o.name, team: o.team, human: !!o.human, ctrl: o.ctrl || (o.human ? 'local' : 'bot'), skill: o.skill || null, rival: !!o.rival, assist: o.assist || 0,
      x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, ground: true, hp: 100, maxHp: 100, alive: false, respawn: 0, prot: 0,
      guns: [], cur: 0, loadout: [o.primary || 'kestrel', o.secondary || 'sparrow'], cd: 0, reloadT: 0, swapT: 0, ads: 0, burst: 0, bloom: 0, punch: 0, nades: FRAG.count, nadeCd: 0, meleeT: 0,
      hurtT: -9, kills: 0, deaths: 0, score: 0, streak: 0, best: 0, heads: 0, recon: 0, flag: -1, sprinting: false, stride: 0, shotT: -9, lastBy: -1,
      pay: START_PAY, perks: {}, down: false, bleed: 0, revive: 0, out: false, used: false, in: noInput(), bot: null, stats: { knife: 0, nade: 0, caps: 0, returns: 0, longest: 0, shots: 0, hits: 0, zkills: 0 },
    }
    m.players.push(p)
  })
  if (m.mode === 'ctf') m.flags = opts.map.flags.map((f, team) => ({ team, x: f.x, y: f.y, z: f.z, home: f, state: 'home', carrier: -1, back: 0 }))
  for (const p of m.players) spawn(m, p, true)
  return m
}

const enemies = (m, a, b) => a !== b && (!m.teams || a.team !== b.team)

function spawn(m, p, first) {
  const zom = !!m.z, list = m.teams ? m.map.spawns[p.team] : [...m.map.spawns[0], ...m.map.spawns[1]]
  let best = list[0], score = -1e9
  list.forEach((s, k) => {
    let near = 1e9, crowd = 0
    for (const o of m.players) if (o !== p && o.alive) { const d = Math.hypot(o.x - s.x, o.z - s.z); if (enemies(m, p, o)) near = Math.min(near, d); if (d < 1.2) crowd = 1 }
    const v = (first && m.teams ? -((k + p.i * 3) % list.length) : Math.min(near, 40) + m.rng() * 6) - crowd * 1000
    if (v > score) { score = v; best = s }
  })
  Object.assign(p, { x: best.x, y: best.y, z: best.z, vx: 0, vy: 0, vz: 0, ground: true, alive: true, down: false, out: false, respawn: 0, prot: zom ? 0 : 1.6, cd: 0.3, reloadT: 0, swapT: 0, ads: 0, burst: 0, bloom: 0, punch: 0, streak: 0, flag: -1 })
  p.yaw = Math.atan2(best.x, best.z); p.pitch = 0 // face the middle
  if (zom) { if (first || !p.guns.length) { p.guns = [gun('sparrow')]; p.cur = 0 } p.maxHp = p.perks.iron ? 200 : 100 }
  else { p.guns = [gun(p.loadout[0]), gun(p.loadout[1])]; p.cur = 0; p.nades = FRAG.count; p.maxHp = p.rival && p.skill ? p.skill.rivalHp : 100 }
  p.hp = p.maxHp; p.spawns = (p.spawns || 0) + 1
  if (p.bot) p.bot.path = null
  if (!first) m.events.push({ type: 'spawn', p: p.i })
}

// ---- hitting things

/** Where a ray meets a standing body: returns distance or -1, and sets ray.head. feet at x y z, scaled by s. */
const ray = { head: false }
function rayBody(ox, oy, oz, dx, dy, dz, x, y, z, s, grow, max) {
  const hx = x - ox, hy = y + 1.6 * s - oy, hz = z - oz, hr = 0.21 * s * grow
  let best = -1; ray.head = false
  // head: a ball
  const b = hx * dx + hy * dy + hz * dz, c = hx * hx + hy * hy + hz * hz - hr * hr, disc = b * b - c
  if (disc >= 0 && b > 0) { const t = b - Math.sqrt(disc); if (t > 0 && t < max) { best = t; ray.head = true } }
  // body: an upright tube
  const r = 0.37 * s * grow, px = ox - x, pz = oz - z, a2 = dx * dx + dz * dz
  if (a2 > 1e-9) {
    const b2 = px * dx + pz * dz, c2 = px * px + pz * pz - r * r, d2 = b2 * b2 - a2 * c2
    if (d2 >= 0) {
      let t0 = (-b2 - Math.sqrt(d2)) / a2, t1 = (-b2 + Math.sqrt(d2)) / a2
      const y0 = y, y1 = y + 1.46 * s
      if (dy > 1e-9) { t0 = Math.max(t0, (y0 - oy) / dy); t1 = Math.min(t1, (y1 - oy) / dy) } else if (dy < -1e-9) { t0 = Math.max(t0, (y1 - oy) / dy); t1 = Math.min(t1, (y0 - oy) / dy) } else if (oy < y0 || oy > y1) t0 = 1e9
      if (t0 <= t1 && t0 > 0 && t0 < max && (best < 0 || t0 < best)) { best = t0; ray.head = false }
    }
  }
  return best
}

/** Fires one ray for p. Returns { t, kind: 'wall' | 'p' | 'z' | 'none', who, head }. */
const shotOut = { t: 0, kind: 'none', who: null, head: false }
export function trace(m, p, ox, oy, oz, d, max) {
  const out = shotOut
  out.t = rayWorld(m.world, ox, oy, oz, d.x, d.y, d.z, max); out.kind = out.t < max ? 'wall' : 'none'; out.who = null; out.head = false
  const grow = 1 + (p.assist || 0) * 0.55
  for (const o of m.players) {
    if (!o.alive || o === p || !enemies(m, p, o)) continue
    const t = rayBody(ox, oy, oz, d.x, d.y, d.z, o.x, o.y, o.z, 1, grow, out.t)
    if (t >= 0) { out.t = t; out.kind = 'p'; out.who = o; out.head = ray.head }
  }
  for (const zb of m.zombies) {
    if (!zb.alive || zb.rise > 0.5) continue
    const t = rayBody(ox, oy, oz, d.x, d.y, d.z, zb.x, zb.y, zb.z, zb.scale, grow, out.t)
    if (t >= 0) { out.t = t; out.kind = 'z'; out.who = zb; out.head = ray.head }
  }
  return out
}

/** Damage to a soldier. by is the attacker (soldier, or null for the dead and the world). */
export function hurt(m, o, dmg, by, info = {}) {
  if (!o.alive || o.hp <= 0 || o.down || o.prot > 0 || m.phase !== 'live' || dmg <= 0) return
  if (by && !by.human && o.human && by.skill) dmg *= by.skill.hurt // computer soldiers are gentler on people at low difficulty
  o.hp -= dmg; o.hurtT = m.t; if (by) o.lastBy = by.i
  m.events.push({ type: 'hurt', p: o.i, by: by ? by.i : -1, dmg, x: info.x ?? (by ? by.x : o.x), z: info.z ?? (by ? by.z : o.z), head: !!info.head })
  if (by && by !== o) { by.stats.hits++; m.events.push({ type: 'hit', p: by.i, head: !!info.head, kill: o.hp <= 0, dmg }) }
  if (o.hp <= 0) m.dying.push([o, by, info]) // settled when the tick ends, so two soldiers who fire together can both fall
}
function reap(m) {
  for (const [o, by, info] of m.dying) { if (!o.alive) continue; if (m.z) fall(m, o); else kill(m, o, by, info) }
  m.dying.length = 0
}

function kill(m, o, by, info) {
  o.alive = false; o.hp = 0; o.deaths++; o.respawn = PLAYER.respawn + (m.mode === 'ctf' ? 3 : 0); o.streak = 0; o.ads = 0
  dropFlag(m, o)
  if (by && by !== o) {
    by.kills++; by.streak++; by.best = Math.max(by.best, by.streak); by.score += 100 + (info.head ? 25 : 0)
    if (info.head) by.heads++
    if (info.w === 'knife') by.stats.knife++
    if (info.w === 'frag' || info.blast) by.stats.nade++
    by.stats.longest = Math.max(by.stats.longest, Math.round(Math.hypot(o.x - by.x, o.z - by.z)))
    if (by.streak === 3 || by.streak === 6 || by.streak === 9) { by.recon = 20; m.events.push({ type: 'streak', p: by.i, n: by.streak }) }
    if (by.human && (by.streak === 5 || by.streak === 10)) callStrike(m, by) // people only: between computer squads it let the side ahead run away with a match
    if (m.mode === 'tdm') m.score[by.team]++
  } else if (m.mode === 'tdm') m.score[1 - o.team]++
  m.events.push({ type: 'kill', p: o.i, by: by ? by.i : -1, w: info.w || '', head: !!info.head, x: o.x, y: o.y, z: o.z, dx: info.dx || 0, dz: info.dz || 0 })
}

/** Deadwake: a soldier at no health goes down, or gets back up with Second Wind. */
function fall(m, o) {
  if (o.perks.wind) {
    o.perks.wind = false; o.hp = o.maxHp * 0.6; o.prot = 3
    for (const zb of m.zombies) if (zb.alive && Math.hypot(zb.x - o.x, zb.z - o.z) < 5) { zb.stun = 1.6; hurtZombie(m, zb, zb.maxHp * 0.5, o, {}) }
    m.events.push({ type: 'wind', p: o.i }); return
  }
  o.hp = 0; o.deaths++; o.ads = 0
  const mates = m.players.some(q => q !== o && q.alive && !q.down)
  if (mates && o.human) { o.down = true; o.bleed = 30; o.revive = 0; m.events.push({ type: 'down', p: o.i }) }
  else { o.alive = false; o.out = true; o.perks = {}; m.events.push({ type: 'kill', p: o.i, by: -1, w: 'dead', head: false, x: o.x, y: o.y, z: o.z, dx: 0, dz: 0 }) }
}

export function hurtZombie(m, zb, dmg, by, info = {}) {
  if (!zb.alive) return
  if (by && m.z.lethal > 0) dmg = zb.hp + 1
  zb.hp -= dmg; zb.flinch = 0.18
  const pay = by ? (m.z.double > 0 ? 2 : 1) : 0
  if (by && !info.blast) by.pay += 10 * pay
  if (by) { by.stats.hits++; m.events.push({ type: 'hit', p: by.i, head: !!info.head, kill: zb.hp <= 0, dmg, z: true }) }
  if (zb.hp > 0) return
  zb.alive = false; zb.dead = 0; m.z.kills++
  if (by) {
    by.kills++; by.streak++; by.best = Math.max(by.best, by.streak); by.stats.zkills++
    if (info.head) by.heads++
    if (info.w === 'knife') by.stats.knife++
    const gain = ZTYPES[zb.type].pay + (info.head ? 40 : 0) + (info.w === 'knife' ? 70 : 0)
    by.pay += gain * pay; by.score += gain
  }
  m.events.push({ type: 'zdie', id: zb.id, by: by ? by.i : -1, head: !!info.head, x: zb.x, y: zb.y, z: zb.z, kind: zb.type, dx: info.dx || 0, dz: info.dz || 0 })
  if (ZTYPES[zb.type].bursts) explode(m, zb.x, zb.y + 1, zb.z, 3.4, 45, null, 'bloat', 420)
  if (m.z.dropped < 4 && m.rng() < 0.045 && !blocked(m.world, zb.x, zb.y, zb.z, 0.3, 1)) { m.z.dropped++; m.drops.push({ id: m.nextId++, kind: POWERUPS[Math.floor(m.rng() * POWERUPS.length)].id, x: zb.x, y: zb.y, z: zb.z, t: 22 }) }
}

export function explode(m, x, y, z, radius, dmg, by, w, zdmg) {
  m.events.push({ type: 'boom', x, y, z, r: radius, w })
  if (m.client) return
  for (const o of m.players) {
    if (!o.alive) continue
    if (by && o !== by && !enemies(m, by, o)) continue
    if (!by && w === 'bloat' && false) continue
    const d = Math.hypot(o.x - x, o.y + 1 - y, o.z - z)
    if (d > radius || !clear(m.world, x, y + 0.1, z, o.x, o.y + 1.2, o.z)) continue
    hurt(m, o, dmg * (1 - d / radius) ** 0.8 * (o === by ? 0.5 : 1), by && o !== by ? by : by, { w, blast: true, x, z, dx: o.x - x, dz: o.z - z })
  }
  for (const zb of m.zombies) {
    if (!zb.alive) continue
    const d = Math.hypot(zb.x - x, zb.y + 1 - y, zb.z - z)
    if (d > radius * 1.15 || !clear(m.world, x, y + 0.1, z, zb.x, zb.y + 1.2, zb.z)) continue
    hurtZombie(m, zb, (zdmg || dmg * 4) * (1 - d / (radius * 1.15)) ** 0.6, by, { w, blast: true, dx: zb.x - x, dz: zb.z - z })
  }
}

// ---- kill streak: a mortar strike

/** Five kills without falling: three mortar rounds come down on the enemies furthest from your own squad. */
function callStrike(m, by) {
  const foes = m.players.filter(o => o.alive && enemies(m, by, o))
  const safe = o => Math.min(...m.players.filter(q => q.alive && !enemies(m, by, q)).map(q => Math.hypot(q.x - o.x, q.z - o.z)), 99)
  foes.sort((a, b) => safe(b) - safe(a))
  const marks = foes.filter(o => safe(o) > 7).slice(0, 3)
  if (!marks.length) return
  marks.forEach((o, k) => m.strikes.push({ t: 2.4 + k * 0.5, x: o.x + (m.rng() - 0.5) * 2, y: o.y, z: o.z + (m.rng() - 0.5) * 2, by: by.i }))
  m.events.push({ type: 'strike', p: by.i, n: marks.length })
}
function stepStrikes(m, dt) {
  for (let i = m.strikes.length - 1; i >= 0; i--) {
    const s = m.strikes[i]
    if ((s.t -= dt) > 0) { if (!s.told && s.t < 1.1) { s.told = true; m.events.push({ type: 'incoming', x: s.x, y: s.y, z: s.z }) } continue }
    m.strikes.splice(i, 1)
    explode(m, s.x, s.y + 0.2, s.z, 6.5, 190, m.players[s.by], 'mortar')
  }
}

// ---- guns

const eye = { x: 0, y: 0, z: 0 }, dir = { x: 0, y: 0, z: 0 }
function falloff(w, d) { return d <= w.range ? 1 : Math.max(w.far, 1 - (1 - w.far) * (d - w.range) / (w.range * 0.9)) }

function fireGun(m, p, g, w) {
  g.ammo--; p.cd = 60 / w.rpm; p.shotT = m.t; p.stats.shots++
  const moving = Math.hypot(p.vx, p.vz) > 2 ? 1.35 : 1, spread = (w.hip + (w.aim - w.hip) * p.ads) * (1 + p.bloom) * moving * (p.ground ? 1 : 1.8) * (p.human ? 1 - p.assist * 0.25 : 1)
  eye.x = p.x; eye.y = p.y + PLAYER.eye; eye.z = p.z
  const power = (p.perks.hot ? 1.33 : 1) * (g.oc ? 2 : 1)
  if (w.shell) {
    aimDir(p.yaw, p.pitch + (w.shell.gravity ? 0.06 : 0), dir)
    if (!m.client) m.shells.push({ id: m.nextId++, kind: w.shell.rocket ? 'rocket' : 'shell', x: eye.x + dir.x * 0.6, y: eye.y - 0.12 + dir.y * 0.6, z: eye.z + dir.z * 0.6, vx: dir.x * w.shell.speed, vy: dir.y * w.shell.speed, vz: dir.z * w.shell.speed, g: w.shell.gravity, fuse: 6, by: p.i, w: w.id, dmg: w.dmg * power, r: w.shell.radius })
    m.events.push({ type: 'shot', p: p.i, w: w.id, launch: true })
  } else for (let k = 0; k < w.pellets; k++) {
    const a = m.rng() * 6.2832, r = Math.sqrt(m.rng()) * spread
    aimDir(p.yaw + Math.cos(a) * r, p.pitch + Math.sin(a) * r, dir)
    const h = trace(m, p, eye.x, eye.y, eye.z, dir, 220)
    m.events.push({ type: 'shot', p: p.i, w: w.id, x: eye.x + dir.x * h.t, y: eye.y + dir.y * h.t, z: eye.z + dir.z * h.t, hit: h.kind, head: h.head, ax: m.world.hit.ax, sign: m.world.hit.sign, first: k === 0 })
    if (!h.who) continue
    const dmg = w.dmg * falloff(w, h.t) * (h.head ? w.head : 1) * power
    if (m.client) m.events.push({ type: 'claim', kind: h.kind, id: h.kind === 'p' ? h.who.i : h.who.id, dmg, head: h.head, w: w.id })
    else if (h.kind === 'p') hurt(m, h.who, dmg, p, { head: h.head, w: w.id, dx: dir.x, dz: dir.z })
    else hurtZombie(m, h.who, dmg, p, { head: h.head, w: w.id, dx: dir.x, dz: dir.z })
  }
  const k = w.kick * (1 - p.ads * 0.35)
  p.pitch = clamp(p.pitch + k * 0.32, -1.5, 1.5); p.yaw += (m.rng() - 0.5) * k * 0.3; p.punch = Math.min(0.14, p.punch + k); p.bloom = Math.min(1.6, p.bloom + (w.pellets > 1 ? 0 : 0.16))
}

function startReload(m, p, g, w) {
  if (p.reloadT > 0 || g.reserve <= 0 || g.ammo >= magOf(g)) return
  p.reloadT = w.reload * (p.perks.quick ? 0.5 : 1); p.burst = 0
  m.events.push({ type: 'reload', p: p.i, w: w.id, t: p.reloadT })
}

function useGuns(m, p, inp, dt) {
  const g = p.guns[p.cur], w = weapon(g.id)
  p.cd -= dt; p.nadeCd -= dt; p.bloom = Math.max(0, p.bloom - dt * 2.6); p.punch *= 0.86
  const wantAds = inp.ads && p.reloadT <= 0 && p.swapT <= 0 && !p.sprinting && p.meleeT <= 0
  p.ads = clamp(p.ads + (wantAds ? dt : -dt) / (w.scope ? 0.3 : 0.17), 0, 1)
  if (p.meleeT > 0) {
    p.meleeT -= dt
    if (p.meleeHit && p.meleeT < KNIFE.time - 0.14) { p.meleeHit = false; stab(m, p) }
    return
  }
  if (p.swapT > 0) { p.swapT -= dt; return }
  if (inp.melee) { p.meleeT = KNIFE.time; p.meleeHit = true; p.reloadT = 0; p.burst = 0; m.events.push({ type: 'melee', p: p.i }); return }
  if (inp.swap && p.guns.length > 1) { p.cur = (p.cur + 1) % p.guns.length; p.swapT = 0.38; p.reloadT = 0; p.burst = 0; p.cd = 0; m.events.push({ type: 'swap', p: p.i, w: p.guns[p.cur].id }); return }
  if (inp.nade && p.nades > 0 && p.nadeCd <= 0) {
    p.nades--; p.nadeCd = 1.1; p.reloadT = 0
    aimDir(p.yaw, p.pitch + 0.16, dir)
    if (!m.client) m.shells.push({ id: m.nextId++, kind: 'frag', x: p.x + dir.x * 0.5, y: p.y + PLAYER.eye - 0.1, z: p.z + dir.z * 0.5, vx: dir.x * FRAG.speed + p.vx * 0.5, vy: dir.y * FRAG.speed, vz: dir.z * FRAG.speed + p.vz * 0.5, g: FRAG.gravity, fuse: FRAG.fuse, by: p.i, w: 'frag', dmg: FRAG.dmg, r: FRAG.radius })
    m.events.push({ type: 'throw', p: p.i }); return
  }
  if (p.reloadT > 0) {
    p.reloadT -= dt
    if (w.shells && inp.fire && g.ammo > 0 && p.reloadT < w.reload * 0.6) { p.reloadT = 0; return } // a shotgun can stop loading to shoot
    if (p.reloadT <= 0) {
      const mag = magOf(g), take = w.shells ? Math.min(1, g.reserve) : Math.min(mag - g.ammo, g.reserve)
      g.ammo += take; g.reserve -= take
      if (w.shells && g.ammo < mag && g.reserve > 0) { p.reloadT = w.reload * (p.perks.quick ? 0.5 : 1); m.events.push({ type: 'shell', p: p.i }) } else m.events.push({ type: 'loaded', p: p.i })
    }
    return
  }
  if (inp.reload) return startReload(m, p, g, w)
  if (p.burst > 0 && p.cd <= 0) { if (g.ammo > 0) { fireGun(m, p, g, w); if (--p.burst === 0) p.cd = w.burstGap } else p.burst = 0 }
  else if (inp.fire && p.cd <= 0 && !p.sprinting) {
    if (g.ammo > 0) { if (w.burst) { p.burst = w.burst - 1; fireGun(m, p, g, w) } else fireGun(m, p, g, w) }
    else if (g.reserve > 0) startReload(m, p, g, w)
    else { p.cd = 0.35; m.events.push({ type: 'dry', p: p.i }); if (p.guns.length > 1 && p.guns.some(q => q.ammo > 0)) { p.cur = (p.cur + 1) % p.guns.length; p.swapT = 0.38; m.events.push({ type: 'swap', p: p.i, w: p.guns[p.cur].id }) } }
  }
  if (g.ammo === 0 && g.reserve > 0 && !inp.fire && p.cd <= 0) startReload(m, p, g, w)
}

function stab(m, p) {
  aimDir(p.yaw, p.pitch, dir)
  let best = null, bd = KNIFE.reach, kind = ''
  const tryOne = (o, k) => { const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz); if (d < bd && Math.abs(o.y - p.y) < 1.6 && (dx * dir.x + dz * dir.z) / (d || 1) > 0.45) { best = o; bd = d; kind = k } }
  for (const o of m.players) if (o.alive && enemies(m, p, o)) tryOne(o, 'p')
  for (const zb of m.zombies) if (zb.alive) tryOne(zb, 'z')
  if (!best || !clear(m.world, p.x, p.y + 1.4, p.z, best.x, best.y + 1.2, best.z)) return
  const dmg = KNIFE.dmg * (p.perks.hot ? 1.33 : 1)
  if (m.client) m.events.push({ type: 'claim', kind, id: kind === 'p' ? best.i : best.id, dmg, head: false, w: 'knife' })
  else if (kind === 'p') hurt(m, best, dmg, p, { w: 'knife', dx: dir.x, dz: dir.z }); else hurtZombie(m, best, dmg, p, { w: 'knife', dx: dir.x, dz: dir.z })
  m.events.push({ type: 'stab', p: p.i })
}

// ---- moving

function movePlayer(m, p, inp, dt) {
  p.yaw += inp.dyaw; p.pitch = clamp(p.pitch + inp.dpitch, -1.48, 1.48)
  if (p.yaw > Math.PI) p.yaw -= 2 * Math.PI; else if (p.yaw < -Math.PI) p.yaw += 2 * Math.PI
  const w = weapon(p.guns[p.cur].id)
  let mx = inp.mx, mf = inp.mf; const len = Math.hypot(mx, mf); if (len > 1) { mx /= len; mf /= len }
  p.sprinting = inp.sprint && mf > 0.6 && Math.abs(mx) < 0.5 && p.ground && !inp.ads && !inp.fire && p.reloadT <= 0
  const speed = (p.sprinting ? PLAYER.sprint : PLAYER.walk) * w.move * (1 - p.ads * (1 - PLAYER.aimMove)) * (p.flag >= 0 ? 0.92 : 1)
  const s = Math.sin(p.yaw), c = Math.cos(p.yaw)
  const wx = (c * mx - s * mf) * speed, wz = (-s * mx - c * mf) * speed
  const acc = (p.ground ? PLAYER.accel : PLAYER.air) * dt, ax = wx - p.vx, az = wz - p.vz, al = Math.hypot(ax, az)
  if (al <= acc) { p.vx = wx; p.vz = wz } else { p.vx += ax / al * acc; p.vz += az / al * acc }
  if (inp.jump && p.ground) { p.vy = PLAYER.jump; p.ground = false; m.events.push({ type: 'jump', p: p.i }) }
  p.vy -= PLAYER.gravity * dt
  const was = p.ground, fallV = p.vy
  const bumped = moveBody(m.world, p, p.vx * dt, p.vy * dt, p.vz * dt, PLAYER.radius, PLAYER.height, PLAYER.step)
  // climbing: jump at a ledge up to chest height while pushing towards it, and you pull yourself up
  p.climbT = Math.max(0, (p.climbT || 0) - dt)
  if (bumped && !p.ground && p.vy > -7 && len > 0.3 && mf > 0.2) {
    const fx = -s * 0.55, fz = -c * 0.55, top = floorUnder(m.world, p.x + fx, p.y + PLAYER.climb, p.z + fz, PLAYER.radius * 0.6, PLAYER.climb)
    if (top > p.y + 0.05 && top - (p.gy || 0) <= PLAYER.climb + 0.01 && !blocked(m.world, p.x + fx, top + 0.02, p.z + fz, PLAYER.radius, PLAYER.height) && !blocked(m.world, p.x, top + 0.02, p.z, PLAYER.radius, PLAYER.height - 0.4)) {
      // a pull upwards, just enough to clear the lip; the push forwards then carries the soldier onto it
      const need = Math.sqrt(2 * PLAYER.gravity * (top - p.y + 0.12))
      if (p.vy < need) p.vy = need
      if (!p.climbT) { m.events.push({ type: 'climb', p: p.i }); p.cd = Math.max(p.cd, 0.25) }
      p.climbT = 0.5
    }
  }
  if (p.ground) p.gy = p.y
  if (p.ground) { if (!was && fallV < -4) m.events.push({ type: 'land', p: p.i, v: -fallV }); p.vy = 0 }
  const sp = Math.hypot(p.vx, p.vz)
  if (p.ground && sp > 1) { const before = Math.floor(p.stride); p.stride += sp * dt * 0.55; if (Math.floor(p.stride) !== before) m.events.push({ type: 'step', p: p.i, run: p.sprinting }) }
}

// ---- grenades and rockets

function stepShells(m, dt) {
  for (let i = m.shells.length - 1; i >= 0; i--) {
    const s = m.shells[i], by = m.players[s.by]
    s.fuse -= dt; s.vy -= s.g * dt
    const v = Math.hypot(s.vx, s.vy, s.vz), d = v * dt
    let burst = s.fuse <= 0
    if (!burst && v > 0.05) {
      dir.x = s.vx / v; dir.y = s.vy / v; dir.z = s.vz / v
      const h = s.kind === 'frag' ? null : trace(m, by, s.x, s.y, s.z, dir, d)
      const t = h ? h.t : rayWorld(m.world, s.x, s.y, s.z, dir.x, dir.y, dir.z, d)
      if (t < d) {
        s.x += dir.x * (t - 0.02); s.y += dir.y * (t - 0.02); s.z += dir.z * (t - 0.02)
        if (s.kind === 'frag') {
          const ax = m.world.hit.ax
          if (ax === 0) s.vx *= -0.42; else if (ax === 2) s.vz *= -0.42; else { s.vy *= -0.38; s.vx *= 0.7; s.vz *= 0.7; if (Math.abs(s.vy) < 1.2) { s.vy = 0; s.g = 0; s.vx *= 0.5; s.vz *= 0.5 } }
          if (v > 3) m.events.push({ type: 'clink', x: s.x, y: s.y, z: s.z })
        } else burst = true
      } else { s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt }
      if (s.g === 0 && s.kind === 'frag' && s.y > 0.08 && !blocked(m.world, s.x, s.y - 0.1, s.z, 0.05, 0.05)) s.g = FRAG.gravity // rolled off an edge
    }
    if (burst) { m.shells.splice(i, 1); explode(m, s.x, Math.max(0.15, s.y), s.z, s.r, s.dmg, by, s.w) }
  }
}

// ---- capture the flag

function dropFlag(m, p) {
  if (p.flag < 0) return
  const f = m.flags[p.flag]; p.flag = -1
  f.state = 'dropped'; f.carrier = -1; f.x = p.x; f.y = p.y; f.z = p.z; f.back = 18
  m.events.push({ type: 'flag', what: 'drop', team: f.team, p: p.i })
}
function stepFlags(m, dt) {
  for (const f of m.flags) {
    if (f.state === 'held') { const c = m.players[f.carrier]; f.x = c.x; f.y = c.y; f.z = c.z; continue }
    if (f.state === 'dropped' && (f.back -= dt) <= 0) { Object.assign(f, { state: 'home', x: f.home.x, y: f.home.y, z: f.home.z }); m.events.push({ type: 'flag', what: 'back', team: f.team, p: -1 }) }
    for (const p of m.players) {
      if (!p.alive || Math.hypot(p.x - f.x, p.z - f.z) > 1.5 || Math.abs(p.y - f.y) > 2) continue
      if (p.team !== f.team) { if (p.flag < 0 && f.state !== 'held') { f.state = 'held'; f.carrier = p.i; p.flag = f.team; p.score += 50; m.events.push({ type: 'flag', what: 'take', team: f.team, p: p.i }); break } }
      else if (f.state === 'dropped') { Object.assign(f, { state: 'home', x: f.home.x, y: f.home.y, z: f.home.z }); p.score += 75; p.stats.returns++; m.events.push({ type: 'flag', what: 'return', team: f.team, p: p.i }) }
      else if (f.state === 'home' && p.flag >= 0) {
        const theirs = m.flags[p.flag]; p.flag = -1
        Object.assign(theirs, { state: 'home', carrier: -1, x: theirs.home.x, y: theirs.home.y, z: theirs.home.z })
        m.score[p.team]++; p.score += 300; p.stats.caps++; m.events.push({ type: 'flag', what: 'cap', team: theirs.team, p: p.i })
      }
    }
  }
}

// ---- Deadwake

function spawnZombie(m, type) {
  const z = m.z, w = m.world
  let spot = null
  for (let k = 0; k < 12 && !spot; k++) {
    const s = w.zspawns[Math.floor(m.rng() * w.zspawns.length)]
    let near = 1e9
    for (const p of m.players) if (p.alive) near = Math.min(near, Math.hypot(p.x - s.x, p.z - s.z))
    if (near > 9 && (near < 34 || k > 7) && !m.zombies.some(o => o.alive && Math.hypot(o.x - s.x, o.z - s.z) < 1)) spot = s
  }
  if (!spot) return false
  const T = ZTYPES[type], hp = zombieHp(z.wave) * T.hp * z.rules.hp
  m.zombies.push({ id: m.nextId++, type, x: spot.x, y: 0, z: spot.z, vx: 0, vz: 0, vy: 0, yaw: m.rng() * 6.28, hp, maxHp: hp, alive: true, rise: 1.3, swing: 0, atk: 0.4, stun: 0, flinch: 0, dead: 0, scale: T.scale, phase: m.rng() * 6, node: -1, nodeT: 0, ground: true, tx: spot.x, tz: spot.z, pace: 0.85 + m.rng() * 0.3 })
  m.events.push({ type: 'zrise', x: spot.x, z: spot.z })
  return true
}

function stepZombies(m, dt) {
  const z = m.z, w = m.world, nav = w.nav
  const people = m.players.filter(p => p.alive && !p.down)
  // waves
  if (z.between > 0) {
    z.between -= dt
    if (z.between <= 0) {
      z.wave++; z.left = Math.round(waveSize(z.wave, m.players.filter(p => p.human).length) * z.rules.many); z.dropped = 0; z.brutes = z.wave % 5 === 0 ? Math.max(1, Math.floor(z.wave / 5)) : 0
      for (const p of m.players) { if (!p.alive && !p.human) spawn(m, p, false); else if (p.out && m.players.some(q => q.alive && !q.down)) { spawn(m, p, false) } if (p.alive && !p.human) botGear(p, z.wave) }
      m.events.push({ type: 'wave', n: z.wave })
    }
  } else {
    const alive = m.zombies.reduce((n, q) => n + (q.alive ? 1 : 0), 0)
    z.spawnCd -= dt
    if (z.left > 0 && alive < Math.min(24, 7 + z.wave * 2) && z.spawnCd <= 0) {
      const r = m.rng(), type = z.brutes > 0 && z.left <= z.brutes + 2 ? 'brute' : z.wave >= 4 && r < 0.09 ? 'bloater' : r < clamp((z.wave - 2) * 0.085, 0, 0.6) + 0.09 && z.wave >= 3 ? 'sprinter' : 'shambler'
      if (spawnZombie(m, type)) { z.left--; if (type === 'brute') z.brutes--; z.spawnCd = Math.max(0.25, 1.5 - z.wave * 0.07) }
    }
    if (z.left <= 0 && alive === 0) {
      z.between = 9; m.events.push({ type: 'cleared', n: z.wave }); for (const p of m.players) if (p.alive) { p.hp = p.maxHp; p.score += 100 }
      if (z.goal && z.wave >= z.goal) { endMatch(m, 0); return } // a story mission: the squad held long enough
    }
  }
  z.lethal -= dt; z.double -= dt
  // which way to walk from anywhere
  if ((z.flowT -= dt) <= 0 && people.length) { z.flowT = 0.4; z.flow = flowTo(nav, people.map(p => nodeAt(nav, p.x, p.y, p.z)), z.flow) }
  for (let i = m.zombies.length - 1; i >= 0; i--) {
    const q = m.zombies[i], T = ZTYPES[q.type]
    if (!q.alive) { q.dead += dt; if (q.dead > 6) m.zombies.splice(i, 1); continue }
    q.phase += dt; q.flinch -= dt
    if (q.rise > 0) { q.rise -= dt; continue }
    if (q.stun > 0) { q.stun -= dt; continue }
    let tgt = null, td = 1e9
    for (const p of people) { const d = Math.hypot(p.x - q.x, p.z - q.z) + Math.abs(p.y - q.y) * 2; if (d < td) { td = d; tgt = p } }
    if (!tgt) continue
    // swing
    q.atk -= dt
    const reach = T.reach * q.scale
    if (q.swing > 0) { q.swing -= dt; if (q.swing <= 0 && td < reach + 0.45) hurt(m, tgt, z.rules.dmg * (T.dmg || 1), null, { x: q.x, z: q.z, w: 'dead' }) }
    else if (td < reach && q.atk <= 0) { q.swing = 0.36; q.atk = 1.05; m.events.push({ type: 'zswing', id: q.id, x: q.x, z: q.z }) }
    // walk
    if ((q.nodeT -= dt) <= 0) {
      q.nodeT = 0.2 + (q.id % 5) * 0.02
      if (td < 7 && Math.abs(tgt.y - q.y) < 0.7 && clear(w, q.x, q.y + 1, q.z, tgt.x, tgt.y + 1, tgt.z)) { q.tx = tgt.x; q.tz = tgt.z }
      else if (z.flow) {
        const n = nodeAt(nav, q.x, q.y, q.z); let best = n, bd = n >= 0 ? z.flow[n] : 32767
        if (n >= 0) for (const j of nav.nodes[n].nb) if (z.flow[j] < bd || (z.flow[j] === bd && (j + q.id) % 3 === 0)) { bd = z.flow[j]; best = j }
        if (best >= 0) { const nd = nav.nodes[best]; q.tx = nd.x + ((q.id * 7) % 5 - 2) * 0.08; q.tz = nd.z + ((q.id * 3) % 5 - 2) * 0.08 }
      }
    }
    let dx = q.tx - q.x, dz = q.tz - q.z; const dl = Math.hypot(dx, dz) || 1
    const speed = td < reach * 0.8 ? 0 : T.speed * z.rules.speed * q.pace * (1 + Math.min(z.wave, 20) * 0.012) * (q.flinch > 0 ? 0.35 : 1) * (q.swing > 0 ? 0.3 : 1)
    dx /= dl; dz /= dl
    for (const o of m.zombies) { // keep off each other
      if (o === q || !o.alive) continue
      const ex = q.x - o.x, ez = q.z - o.z, e2 = ex * ex + ez * ez
      if (e2 < 0.64 && e2 > 1e-6) { const e = Math.sqrt(e2); dx += ex / e * (0.8 - e) * 2.2; dz += ez / e * (0.8 - e) * 2.2 }
    }
    q.vy -= PLAYER.gravity * dt
    moveBody(w, q, dx * speed * dt, q.vy * dt, dz * speed * dt, 0.3, 1.6, PLAYER.step)
    if (q.ground) q.vy = 0
    q.moving = speed > 0.2
    const want = Math.atan2(-(tgt.x - q.x) * (td < 4 ? 1 : 0) - dx * (td < 4 ? 0 : 1), -(tgt.z - q.z) * (td < 4 ? 1 : 0) - dz * (td < 4 ? 0 : 1))
    let da = want - q.yaw; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI
    q.yaw += clamp(da, -6 * dt, 6 * dt)
  }
  // power-ups on the ground
  for (let i = m.drops.length - 1; i >= 0; i--) {
    const d = m.drops[i]; d.t -= dt
    const p = m.players.find(p => p.alive && !p.down && p.human && Math.hypot(p.x - d.x, p.z - d.z) < 1.4 && Math.abs(p.y - d.y) < 2)
    if (p) {
      if (d.kind === 'ammo') for (const o of m.players) { for (const g of o.guns) { g.reserve = weapon(g.id).reserve; g.ammo = magOf(g) } o.nades = FRAG.count }
      else if (d.kind === 'lethal') z.lethal = 20
      else if (d.kind === 'double') z.double = 25
      else for (const q of m.zombies) if (q.alive) { q.hp = 0; q.alive = false; q.dead = 0; z.kills++; p.pay += 40; m.events.push({ type: 'zdie', id: q.id, by: p.i, head: false, x: q.x, y: q.y, z: q.z, kind: q.type, dx: 0, dz: 0 }) }
      m.events.push({ type: 'power', kind: d.kind, p: p.i, x: d.x, y: d.y, z: d.z }); m.drops.splice(i, 1)
    } else if (d.t <= 0) m.drops.splice(i, 1)
  }
  // down, bleeding, revived
  for (const p of m.players) {
    if (!p.down) continue
    const helper = m.players.find(q => q !== p && q.alive && !q.down && Math.hypot(q.x - p.x, q.z - p.z) < 2.2)
    if (helper) { p.revive += dt; if (p.revive >= 3) { p.down = false; p.hp = p.maxHp * 0.5; p.prot = 2.5; helper.score += 100; m.events.push({ type: 'revive', p: p.i, by: helper.i }) } }
    else { p.revive = Math.max(0, p.revive - dt); p.bleed -= dt; if (p.bleed <= 0) { p.down = false; p.alive = false; p.out = true; p.perks = {}; m.events.push({ type: 'kill', p: p.i, by: -1, w: 'dead', head: false, x: p.x, y: p.y, z: p.z, dx: 0, dz: 0 }) } }
  }
}

function botGear(p, wave) {
  const id = wave >= 12 ? 'anvil' : wave >= 8 ? 'orrin' : wave >= 5 ? 'kestrel' : wave >= 3 ? 'wasp' : 'sparrow'
  if (p.guns[0].id !== id) { p.guns = [gun(id)]; p.cur = 0 } else p.guns[0].reserve = weapon(id).reserve
}

/** What the soldier could buy or use right here, or null: { kind, text, cost, can, at } */
export function useTarget(m, p) {
  if (!m.z || !p.alive || p.down) return null
  const near = (x, z, y = 0, r = 2.3) => Math.hypot(p.x - x, p.z - z) < r && Math.abs(p.y - y) < 1.5
  const g = p.guns[p.cur], cw = weapon(g.id)
  for (const b of m.map.buys) {
    if (!near(b.x, b.z)) continue
    const w = weapon(b.w), own = p.guns.find(q => q.id === b.w)
    if (own) { const cost = Math.round(w.cost / 2) * (own.oc ? 3 : 1), full = own.reserve >= w.reserve && own.ammo >= magOf(own); return { kind: 'ammo', w: b.w, text: full ? `${w.name}: ammo full` : `Ammo for ${w.name}`, cost, can: !full && p.pay >= cost, at: b } }
    return { kind: 'gun', w: b.w, text: `Buy ${w.name}`, cost: w.cost, can: p.pay >= w.cost, at: b }
  }
  for (const f of m.z.fixtures) {
    if (!near(f.x, f.z, f.y, 2.4)) continue
    if (f.kind === 'crate') return { kind: 'crate', text: 'Supply crate: a random gun', cost: CRATE_COST, can: p.pay >= CRATE_COST, at: f }
    if (f.kind === 'bench') return g.oc ? { kind: 'bench', text: `${cw.name} is already overclocked`, cost: OVERCLOCK_COST, can: false, at: f } : { kind: 'bench', text: `Overclock ${cw.name}: double damage`, cost: OVERCLOCK_COST, can: p.pay >= OVERCLOCK_COST, at: f }
    const k = PERKS.find(k => k.id === f.id)
    return p.perks[k.id] ? { kind: 'perk', id: k.id, text: `${k.name}: you have it`, cost: k.cost, can: false, at: f } : { kind: 'perk', id: k.id, text: `${k.name}: ${k.text}`, cost: k.cost, can: p.pay >= k.cost, at: f }
  }
  return null
}

function takeGun(p, id) {
  const g = gun(id)
  if (p.guns.length < 2) { p.guns.push(g); p.cur = p.guns.length - 1 } else p.guns[p.cur] = g
  p.reloadT = 0; p.swapT = 0.4; p.burst = 0
}

export function buy(m, p) {
  const u = useTarget(m, p)
  if (!u) return
  if (!u.can) { m.events.push({ type: 'deny', p: p.i }); return }
  p.pay -= u.cost
  if (u.kind === 'gun') takeGun(p, u.w)
  else if (u.kind === 'ammo') { const g = p.guns.find(q => q.id === u.w); g.reserve = weapon(g.id).reserve; g.ammo = magOf(g) }
  else if (u.kind === 'crate') { const pool = CRATE_POOL.filter(id => !p.guns.some(g => g.id === id)); u.w = pool[Math.floor(m.rng() * pool.length)]; takeGun(p, u.w) }
  else if (u.kind === 'bench') { const g = p.guns[p.cur]; g.oc = true; g.ammo = magOf(g); g.reserve = weapon(g.id).reserve }
  else if (u.kind === 'perk') { p.perks[u.id] = true; if (u.id === 'iron') { p.maxHp = 200; p.hp = 200 } }
  m.events.push({ type: 'buy', p: p.i, kind: u.kind, w: u.w || '', id: u.id || '', cost: u.cost })
}

// ---- the match

export function endMatch(m, winner) {
  if (m.phase === 'over') return
  m.phase = 'over'; m.winner = winner; m.over = 0
  m.events.push({ type: 'over', winner })
}
/** Who is ahead: a team, a soldier's number in free-for-all, or -1 for level. */
export function leader(m) {
  if (m.teams) return m.score[0] === m.score[1] ? -1 : m.score[0] > m.score[1] ? 0 : 1
  const top = [...m.players].sort((a, b) => b.kills - a.kills)
  return top.length > 1 && top[0].kills === top[1].kills ? -1 : top[0].i
}

/** One sixtieth of a second. inputs[i] is the input for soldier i if a person drives it. */
export function step(m, inputs = []) {
  const dt = TICK
  m.tick++
  if (m.client) { if (m.phase === 'live') m.t += dt }
  else if (m.phase === 'warm') { m.warm -= dt; if (m.warm <= 0) { m.phase = 'live'; m.events.push({ type: 'go' }) } }
  else if (m.phase === 'over') { m.over += dt }
  else m.t += dt
  const live = m.phase === 'live'
  for (const p of m.players) {
    if (m.client && p.ctrl !== 'local') continue // the host's device says where they are
    if (!p.alive) {
      if (!m.client && !m.z && live && (p.respawn -= dt) <= 0) spawn(m, p, false)
      continue
    }
    p.prot -= dt; p.recon -= dt
    if (p.ctrl === 'remote') { // a friend's device moves and shoots for them; health is kept here
      if (live && !p.down && m.t - p.hurtT > (m.z ? m.z.rules.regenDelay : PLAYER.regenDelay) && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + PLAYER.regen * dt)
      continue
    }
    let inp = inputs[p.i]
    if (!inp) { if (!p.bot) p.bot = {}; inp = think(m, p, dt) }
    if (!live || p.down) { inp = Object.assign(p.in, noInput(), live ? null : { dyaw: inp.dyaw, dpitch: inp.dpitch }) }
    if (inp.fire || inp.nade || inp.melee) p.prot = Math.min(p.prot, 0)
    movePlayer(m, p, inp, dt)
    if (live && !p.down) {
      useGuns(m, p, inp, dt)
      if (inp.use && !p.used) { if (m.client) m.events.push({ type: 'askbuy', p: p.i }); else buy(m, p) }
      p.used = inp.use
      if (!m.client && m.t - p.hurtT > (m.z ? m.z.rules.regenDelay : PLAYER.regenDelay) && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + PLAYER.regen * dt)
    }
  }
  if (m.client) { stepShellsClient(m, dt); return }
  stepShells(m, dt)
  if (!live) return
  if (m.strikes.length) stepStrikes(m, dt)
  if (m.z) stepZombies(m, dt)
  reap(m)
  if (m.mode === 'ctf') stepFlags(m, dt)
  if (m.z) { const humans = m.players.filter(p => p.human); if (humans.length && humans.every(p => !p.alive || p.down) && !humans.some(p => p.down && m.players.some(q => q.alive && !q.down))) endMatch(m, -1) }
  else {
    const lead = leader(m)
    const top = m.teams ? Math.max(m.score[0], m.score[1]) : Math.max(...m.players.map(p => p.kills))
    if (m.limit && top >= m.limit) endMatch(m, lead)
    else if (m.time && m.t >= m.time) endMatch(m, lead)
  }
}

/** On a friend's device grenades only fly for show: the host decides what they hit. */
function stepShellsClient(m, dt) {
  for (const s of m.shells) { s.x += s.vx * dt; s.y = Math.max(0.05, s.y + s.vy * dt); s.z += s.vz * dt; s.vy -= s.g * dt }
}

// ---- a friend on another device (see online.js)

/** Friend's device: fresh guns after the host has put you back on your feet. */
export function rearm(m, p, first) {
  if (m.z) { if (first || !p.guns.length) { p.guns = [gun('sparrow')]; p.cur = 0 } }
  else { p.guns = [gun(p.loadout[0]), gun(p.loadout[1])]; p.cur = 0; p.nades = FRAG.count }
  Object.assign(p, { cd: 0.3, reloadT: 0, swapT: 0, ads: 0, burst: 0, bloom: 0, punch: 0, meleeT: 0 })
}
/** Friend's device: what the host says you bought. */
export function applyBuy(p, e) {
  if (e.kind === 'gun' || e.kind === 'crate') { if (WEAPONS.some(w => w.id === e.w)) takeGun(p, e.w) }
  else if (e.kind === 'ammo') { const g = p.guns.find(q => q.id === e.w); if (g) { g.reserve = weapon(g.id).reserve; g.ammo = magOf(g) } }
  else if (e.kind === 'bench') { const g = p.guns[p.cur]; g.oc = true; g.ammo = magOf(g); g.reserve = weapon(g.id).reserve }
}
export function resupply(p) { for (const g of p.guns) { g.reserve = weapon(g.id).reserve; g.ammo = magOf(g) } p.nades = FRAG.count }
/** Host: a hit the friend's device saw. Nothing in it is trusted further than it has to be. */
export function claimHit(m, p, c) {
  if (m.phase !== 'live' || !p.alive || p.down || !c || !Number.isFinite(c.dmg) || c.dmg <= 0) return
  const dmg = Math.min(c.dmg, 700), w = c.w === 'knife' || WEAPONS.some(x => x.id === c.w) ? c.w : 'kestrel'
  const o = c.kind === 'z' ? m.zombies.find(q => q.id === c.id) : c.kind === 'p' ? m.players[c.id] : null
  if (!o || !o.alive || (c.kind === 'p' && !enemies(m, p, o))) return
  const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz) || 1
  p.shotT = m.t
  if (c.kind === 'p') hurt(m, o, dmg, p, { head: !!c.head, w, dx: dx / d, dz: dz / d }); else hurtZombie(m, o, dmg, p, { head: !!c.head, w, dx: dx / d, dz: dz / d })
}
/** Host: the friend threw a grenade ('frag') or fired the launcher in their hands. */
export function remoteLaunch(m, p, kind) {
  if (m.phase !== 'live' || !p.alive || p.down || m.shells.filter(s => s.by === p.i).length >= 6) return
  if (kind === 'frag') {
    aimDir(p.yaw, p.pitch + 0.16, dir)
    m.shells.push({ id: m.nextId++, kind: 'frag', x: p.x + dir.x * 0.5, y: p.y + PLAYER.eye - 0.1, z: p.z + dir.z * 0.5, vx: dir.x * FRAG.speed + p.vx * 0.5, vy: dir.y * FRAG.speed, vz: dir.z * FRAG.speed + p.vz * 0.5, g: FRAG.gravity, fuse: FRAG.fuse, by: p.i, w: 'frag', dmg: FRAG.dmg, r: FRAG.radius })
    return
  }
  const g = p.guns[p.cur], w = weapon(g.id)
  if (!w.shell) return
  aimDir(p.yaw, p.pitch + (w.shell.gravity ? 0.06 : 0), dir)
  const ex = p.x, ey = p.y + PLAYER.eye, ez = p.z
  m.shells.push({ id: m.nextId++, kind: w.shell.rocket ? 'rocket' : 'shell', x: ex + dir.x * 0.6, y: ey - 0.12 + dir.y * 0.6, z: ez + dir.z * 0.6, vx: dir.x * w.shell.speed, vy: dir.y * w.shell.speed, vz: dir.z * w.shell.speed, g: w.shell.gravity, fuse: 6, by: p.i, w: w.id, dmg: w.dmg * (p.perks.hot ? 1.33 : 1) * (g.oc ? 2 : 1), r: w.shell.radius })
}
