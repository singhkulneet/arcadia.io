// The fight itself: physics, moves, hits, items. No drawing and no browser APIs, so it can run headless.
import { NORMALS, fighterById, stageById } from './data.js'

export const DT = 1 / 60
const GRAV = 42, FALL = 19, FASTFALL = 27, LAUNCH_DRAG = 24
const clamp = (v, a, b) => v < a ? a : v > b ? b : v
const sign = v => v < 0 ? -1 : 1
export const noInput = () => ({ x: 0, y: 0, attack: false, special: false, jump: false, shield: false, attackP: false, specialP: false, jumpP: false, shieldP: false })

/** opts: { stage, players: [{ id, cpu, team, human, giant, palette }], stocks, items, assist, endless, rand } */
export function makeMatch(opts) {
  const stage = stageById(opts.stage)
  const m = {
    stage, t: 0, frame: 0, over: false, winner: null, items: [], shots: [], events: [], nextItem: 420,
    itemsOn: opts.items !== false, assist: opts.assist ?? 0, endless: !!opts.endless, rand: opts.rand || Math.random,
    platforms: stage.platforms.map(p => ({ ...p, bx: p.x, by: p.y, dx: 0, dy: 0 })),
    vents: stage.vents ? [{ x: -6, t: 0 }, { x: 6, t: 300 }] : [],
    fighters: [],
  }
  opts.players.forEach((p, i) => {
    const def = fighterById(p.id)
    const size = p.giant ? 1.6 : def.big || 1
    m.fighters.push({
      i, def, size, giant: !!p.giant, human: !!p.human, cpu: p.cpu ?? 0, team: p.team ?? i, palette: p.palette || 0,
      x: stage.spawns[i], y: 0, vx: 0, vy: 0, kx: 0, ky: 0, facing: stage.spawns[i] > 0 ? -1 : 1,
      grounded: true, ground: null, jumps: 1, usedUp: false, state: 'idle', t: 0, move: null, moveName: '', charge: 0,
      damage: 0, stocks: opts.stocks || 3, shield: 100, invuln: 60, hitlag: 0, stun: 0, hitDone: new Set(),
      buff: null, buffT: 0, carry: null, drop: 0, ledgeCool: 0, out: false, kos: 0, falls: 0, dealt: 0, lastHit: -1, flash: 0, combo: 0,
    })
  })
  return m
}

const emit = (m, type, data) => m.events.push({ type, ...data })
export const actionable = f => f.state === 'idle' || f.state === 'run' || f.state === 'air'

function setState(f, s) { f.state = s; f.t = 0; if (s !== 'attack') { f.move = null; f.moveName = ''; f.charge = 0 } }

function startMove(m, f, move, name) {
  setState(f, 'attack'); f.move = move; f.moveName = name; f.hitDone = new Set(); f.queued = false
  emit(m, 'swing', { f: f.i, big: move.dmg >= 11, special: !!move.kind })
}

function chooseAttack(m, f, inp) {
  if (f.carry === 'bomb') {
    f.carry = null
    const up = inp.y < -0.5
    m.shots.push({ kind: 'bomb', owner: f.i, x: f.x + f.facing * 0.7, y: f.y + 1.5 * f.size, vx: up ? f.facing * 3 : f.facing * 15, vy: up ? 17 : 5, gravity: 30, size: 0.45, life: 150, dmg: 16, kb: 11, grow: 17, angle: 60, bounce: 0 })
    emit(m, 'throw', { f: f.i }); startMove(m, f, { ...NORMALS.jab1, dmg: 0, r: 0, next: null, anim: 'throw' }, 'throw'); return
  }
  if (f.buff === 'mallet') return startMove(m, f, NORMALS.mallet, 'mallet')
  const { x, y } = inp
  let name
  if (!f.grounded) {
    if (y < -0.5) name = 'uair'
    else if (y > 0.5) name = 'dair'
    else if (Math.abs(x) > 0.4) name = sign(x) === f.facing ? 'fair' : 'bair'
    else name = 'nair'
  } else {
    if (y < -0.5) name = 'up'
    else if (y > 0.5) name = 'down'
    else if (Math.abs(x) > 0.4) { f.facing = sign(x); name = f.state === 'run' && f.t > 16 ? 'dash' : 'side' } else name = 'jab1'
  }
  startMove(m, f, NORMALS[name], name)
}

function chooseSpecial(m, f, inp) {
  let key = 'neutral'
  if (inp.y < -0.5) key = 'up'
  else if (inp.y > 0.5) key = 'down'
  else if (Math.abs(inp.x) > 0.4) { key = 'side'; f.facing = sign(inp.x) }
  if (key === 'up') { if (f.usedUp) return; f.usedUp = true }
  if (key === 'side' && !f.grounded) { if (f.usedSide) return; f.usedSide = true }
  startMove(m, f, f.def.specials[key], key)
}

/** Apply one hit. src: {dmg, kb, grow, angle}; dir: +1 or -1; owner: fighter index or -1 for hazards. */
export function hurt(m, v, src, dir, owner, at) {
  if (v.invuln > 0 || v.state === 'dead') return false
  const a = owner >= 0 ? m.fighters[owner] : null
  if (a && a !== v && a.team === v.team) return false
  let dmg = src.dmg * 1.3 * (a ? a.def.power : 1) * (a && a.buff === 'star' ? 1.4 : 1)
  // Fun mode: the person playing hits a bit harder and is launched a bit less.
  if (m.assist) { if (a && a.human) dmg *= 1 + 0.25 * m.assist; if (v.human && !(a && a.human)) dmg *= 1 - 0.3 * m.assist }

  if (v.state === 'shield' && v.shield > 0) {
    v.shield -= dmg * 2.3; v.vx = dir * (3 + dmg * 0.35); v.hitlag = 5
    if (a) a.hitlag = 5
    emit(m, 'block', { x: at.x, y: at.y, f: v.i })
    if (v.shield <= 0) { v.shield = 30; setState(v, 'dizzy'); v.stun = 120; v.vy = 10; v.grounded = false; emit(m, 'break', { f: v.i }) }
    return true
  }
  if (v.state === 'attack' && v.move && v.move.kind === 'counter' && v.t >= v.move.start && v.t < v.move.start + v.move.active && a && a !== v) {
    v.invuln = 24; v.facing = -dir; v.t = v.move.start + v.move.active
    emit(m, 'counter', { f: v.i, x: at.x, y: at.y })
    hurt(m, a, v.move, -dir, v.i, { x: a.x, y: a.y + 1 })
    return true
  }
  v.damage = Math.min(999, v.damage + dmg)
  if (a && a !== v) { a.dealt += dmg; v.lastHit = a.i }
  v.flash = 8
  const resist = (v.buff === 'star' ? 1.5 : 1) * (v.giant ? 1.45 : 1) * v.def.weight
  let speed = 1.16 * (src.kb + src.grow * v.damage / 100) / resist
  if (m.assist && v.human) speed *= 1 - 0.14 * m.assist
  const armored = v.state === 'attack' && v.move && v.move.armor && speed < 20
  const lag = Math.min(14, 3 + dmg * 0.55) | 0
  v.hitlag = lag; if (a && a !== v) a.hitlag = lag
  emit(m, 'hit', { x: at.x, y: at.y, dmg, speed, dir, f: v.i, a: owner })
  if (armored || speed < 0.1) return true
  let ang = src.angle
  if (v.grounded && ang > 180) ang = 80
  const rad = ang * Math.PI / 180
  v.kx = Math.cos(rad) * speed * dir
  v.ky = Math.sin(rad) * speed
  if (v.grounded && v.ky < 6 && speed > 9) v.ky = 6
  v.vx = v.vy = 0
  if (v.ky > 0.5) { v.grounded = false; v.ground = null }
  v.facing = -dir
  setState(v, 'hit')
  v.stun = Math.round(7 + speed * 1.15)
  v.usedUp = false; v.usedSide = false; v.jumps = 1
  if (v.carry) v.carry = null
  return true
}

function hitCircle(m, f, move, hx, hy, r, tag) {
  for (const v of m.fighters) {
    if (v === f || v.out || v.state === 'dead' || f.hitDone.has(tag + v.i)) continue
    const vy = v.y + 1.0 * v.size, half = 0.55 * v.size
    const dx = v.x - hx, dy = vy - hy, cy = clamp(dy, -half, half)
    if (dx * dx + (dy - cy) * (dy - cy) > (r + 0.45 * v.size) ** 2) continue
    f.hitDone.add(tag + v.i)
    const dir = move.both ? sign(v.x - f.x) : move.angle > 90 && move.angle < 270 ? f.facing : (move.hx === 0 ? sign(v.x - f.x) : f.facing)
    const src = f.charge > 0 ? { ...move, dmg: move.dmg * (1 + f.charge / 90), kb: move.kb * (1 + f.charge / 110), grow: move.grow * (1 + f.charge / 110) } : move
    hurt(m, v, move.angle > 90 && move.angle < 270 && !move.both ? { ...src, angle: 180 - src.angle } : src, dir, f.i, { x: (hx + v.x) / 2, y: (hy + vy) / 2 })
  }
}

function runMove(m, f, inp) {
  const mv = f.move, sz = f.size * (f.def.reach || 1)
  // Holding attack during a strike's wind-up charges it.
  if (mv.charge && f.t === mv.start - 3 && inp.attack && f.charge < 60) { f.charge++; if (f.charge % 12 === 1) emit(m, 'charging', { f: f.i }); return }
  f.t++
  const t = f.t, live = t >= mv.start && t < mv.start + mv.active
  if (mv.next && inp.attackP && t > 2) f.queued = true
  if (mv.lunge && t === mv.start - 2 && f.grounded) f.vx = f.facing * mv.lunge
  if (mv.dive && t === mv.start && !f.grounded) f.vy = mv.dive
  const k = mv.kind
  if (!k) {
    if (live && mv.r > 0) hitCircle(m, f, mv, f.x + f.facing * mv.hx * sz, f.y + mv.hy * f.size, mv.r * sz, 'n')
  } else if (k === 'lunge') {
    if (t === mv.start && mv.hop) { f.vy = mv.hop; f.grounded = false }
    if (live) { f.vx = f.facing * mv.speed; if (!f.grounded && !mv.hop) f.vy = 0; hitCircle(m, f, mv, f.x + f.facing * mv.hx * sz, f.y + mv.hy * f.size, mv.r * sz, 'l') }
    if (t === mv.start + mv.active) f.vx *= 0.25
  } else if (k === 'rise') {
    if (t < mv.start) { f.vx *= 0.8; f.vy = 0 }
    if (t === mv.start) { f.vy = mv.speed; f.grounded = false; f.ground = null; emit(m, 'rise', { f: f.i }) }
    if (t >= mv.start) f.vx = inp.x * mv.drift
    if (live) hitCircle(m, f, mv, f.x, f.y + 1.6 * f.size, 1.1 * sz, 'r')
  } else if (k === 'spin') {
    if (live) {
      f.vx = inp.x * f.def.speed * 0.6; if (!f.grounded) f.vy = Math.max(f.vy, -3)
      const n = ((t - mv.start) / mv.every) | 0
      const last = t >= mv.start + mv.active - mv.every
      hitCircle(m, f, last ? { ...mv, kb: 9, grow: 12, angle: 60, dmg: mv.dmg * 2 } : { ...mv, grow: 0, kb: 3.5, angle: 80 }, f.x, f.y + 1.1 * f.size, mv.r * sz, 's' + n + ':')
    }
  } else if (k === 'slam') {
    if (!f.grounded && t < mv.start + 2) { f.t = Math.min(f.t, mv.start - 4); f.vy = Math.min(f.vy, t < 6 ? 6 : -24); f.vx *= 0.9; if (f.vy < -20) hitCircle(m, f, { ...mv, angle: 270, r: 1 }, f.x, f.y, 1, 'd') }
    if (t === mv.start) emit(m, 'slam', { f: f.i, x: f.x, y: f.y })
    if (live) hitCircle(m, f, { ...mv, both: true }, f.x, f.y + mv.hy, mv.r * sz, 'm')
  } else if (k === 'burst') {
    if (t < mv.start) { f.vy *= 0.8; f.vx *= 0.9; if (t % 6 === 0) emit(m, 'gather', { f: f.i }) }
    if (t === mv.start) emit(m, 'burst', { f: f.i, x: f.x, y: f.y + 1, r: mv.r })
    if (live) hitCircle(m, f, { ...mv, both: true }, f.x, f.y + mv.hy * f.size, mv.r * sz, 'b')
  } else if (k === 'bolt') {
    if (t === 4) f.boltX = clamp(f.x + f.facing * 3.5, -16, 16)
    if (t === mv.start) emit(m, 'bolt', { x: f.boltX, f: f.i })
    if (live) for (const h of [0.5, 2.5, 4.5, 6.5]) hitCircle(m, f, mv, f.boltX, h, mv.r, 'z')
  } else if (k === 'teleport') {
    if (t < mv.start) { f.vx = 0; f.vy = 0 }
    if (t === mv.start) {
      emit(m, 'blink', { x: f.x, y: f.y + 1, f: f.i })
      let dx = mv.up ? inp.x : f.facing, dy = mv.up ? (inp.y > 0.3 ? inp.y : Math.abs(inp.x) > 0.3 ? inp.y : -1) : 0
      const len = Math.hypot(dx, dy) || 1
      f.x += dx / len * mv.dist; f.y -= dy / len * mv.dist; f.grounded = false; f.ground = null; f.vx = dx / len * 4; f.vy = -dy / len * 5
      for (const p of m.platforms) if (p.solid && Math.abs(f.x - p.x) < p.w / 2 && f.y < p.y && f.y > p.y - 3) f.y = p.y
      emit(m, 'blink', { x: f.x, y: f.y + 1, f: f.i })
    }
    if (live) hitCircle(m, f, { ...mv, both: true }, f.x, f.y + f.size, mv.r, 't')
  } else if (k === 'shot' || k === 'boomerang') {
    if (t === mv.start) {
      const count = mv.count || 1
      for (let n = 0; n < count; n++) m.shots.push({
        kind: k === 'boomerang' ? 'kite' : mv.shot, owner: f.i, x: f.x + f.facing * 0.9 * f.size, y: f.y + 1.2 * f.size + n * 0.25,
        vx: f.facing * (k === 'boomerang' ? 21 : mv.speed * (1 - n * 0.18)), vy: (mv.lift || 0) + n * 1.2, gravity: mv.gravity || 0,
        size: mv.size || 0.55, life: mv.life || 100, dmg: mv.dmg, kb: mv.kb, grow: mv.grow, angle: mv.angle, bounce: mv.bounce || 0, back: k === 'boomerang', age: 0, hit: new Set(),
      })
      emit(m, 'shoot', { f: f.i, kind: mv.shot || 'kite' })
    }
  } else if (k === 'mine') {
    if (t === mv.start) {
      const mine = m.shots.filter(s => s.kind === 'mine' && s.owner === f.i)
      if (mine.length >= 2) mine[0].life = 0
      m.shots.push({ kind: 'mine', owner: f.i, x: f.x, y: f.y + 0.3, vx: 0, vy: -4, gravity: 30, size: 0.5, life: 420, dmg: mv.dmg, kb: mv.kb, grow: mv.grow, angle: mv.angle, age: 0 })
    }
  }
  if (mv.next && f.queued && t >= mv.start + mv.active + 2) return startMove(m, f, NORMALS[mv.next], mv.next)
  if (t >= mv.start + mv.active + mv.rec) setState(f, f.grounded ? 'idle' : 'air')
}

function land(m, f, p) {
  if (f.vy + f.ky < -8) emit(m, 'land', { x: f.x, y: p.y, hard: f.state === 'hit' || f.state === 'dizzy' })
  f.y = p.y; f.vy = 0; f.ky = 0; f.grounded = true; f.ground = p; f.jumps = 1; f.usedUp = false; f.usedSide = false; f.fast = false
  if (f.state === 'air') setState(f, 'idle')
  else if (f.state === 'attack' && !f.move.kind && /air$/.test(f.moveName)) { setState(f, 'lag'); f.stun = 8 }
  else if (f.state === 'attack' && f.move.kind === 'rise' && f.t > f.move.start + 4) { setState(f, 'lag'); f.stun = 14 }
  else if (f.state === 'dodge' && f.air) { setState(f, 'lag'); f.stun = 8 }
}

function tryLedge(m, f) {
  if (f.ledgeCool > 0 || f.vy + f.ky > 1 || f.state === 'hit' && f.stun > 8) return
  const reach = 1.1 + (f.human ? 0.7 * m.assist : 0)
  for (const p of m.platforms) {
    if (!p.solid) continue
    for (const side of [-1, 1]) {
      const ex = p.x + side * p.w / 2
      if ((f.x - ex) * side < -0.25 || (f.x - ex) * side > reach) continue
      if (f.y > p.y - 0.2 || f.y < p.y - 2.3 * f.size - (f.human ? m.assist : 0)) continue
      if (m.fighters.some(o => o !== f && o.state === 'ledge' && o.ledge.p === p && o.ledge.side === side)) continue
      setState(f, 'ledge'); f.ledge = { p, side }; f.facing = -side; f.vx = f.vy = f.kx = f.ky = 0; f.jumps = 1; f.usedUp = false; f.usedSide = false
      f.invuln = Math.max(f.invuln, 40); f.damage = Math.max(0, f.damage)
      emit(m, 'ledge', { f: f.i, x: ex, y: p.y })
      return
    }
  }
}

function jump(m, f, air) {
  f.vy = f.def.jump * (air ? 0.94 : 1); f.ky = 0; f.grounded = false; f.ground = null; f.fast = false
  if (air) f.jumps--
  setState(f, 'air')
  emit(m, 'jump', { f: f.i, air, x: f.x, y: f.y })
}

function control(m, f, inp) {
  const def = f.def, ice = m.stage.ice && f.grounded
  const s = f.state
  if (s === 'attack') {
    runMove(m, f, inp)
    if (f.state === 'attack') {
      const k = f.move.kind
      if (!f.grounded && !k) f.vx += (inp.x * def.air - f.vx) * 0.05
      else if (f.grounded && !(k === 'lunge' && f.t >= f.move.start && f.t < f.move.start + f.move.active) && k !== 'spin') f.vx *= ice ? 0.95 : 0.84
    }
    return
  }
  f.t++
  if (s === 'hit') {
    // Nudge the launch with the stick.
    if (inp.x) f.kx += inp.x * 0.11
    if (inp.y) f.ky -= inp.y * 0.08
    if (--f.stun <= 0) setState(f, f.grounded ? 'idle' : 'air')
    return
  }
  if (s === 'dizzy' || s === 'lag') { f.vx *= 0.9; if (--f.stun <= 0) setState(f, f.grounded ? 'idle' : 'air'); return }
  if (s === 'ledge') {
    const { p, side } = f.ledge
    f.x = p.x + side * (p.w / 2 + 0.35); f.y = p.y - 1.75 * f.size; f.vx = f.vy = 0
    const toward = inp.x * -side > 0.5
    if (f.t > 6 && (inp.jumpP || inp.y < -0.6)) { f.ledgeCool = 40; f.y = p.y - 0.6; jump(m, f, false); f.vx = -side * 3 } else if (f.t > 8 && (toward || inp.attackP || inp.shieldP)) {
      f.x = p.x + side * (p.w / 2 - 0.8); f.y = p.y; f.grounded = true; f.ground = p; f.invuln = 20; setState(f, 'idle')
      if (inp.attackP) startMove(m, f, NORMALS.dash, 'dash')
    } else if (inp.y > 0.6 || inp.x * side > 0.6 || f.t > 260) { f.ledgeCool = 30; setState(f, 'air') }
    return
  }
  if (s === 'dodge') {
    if (f.air) { if (f.t > 26) setState(f, 'air') } else { f.vx = f.dodgeDir * 12 * Math.max(0, 1 - f.t / 24); if (f.t > 28) setState(f, 'idle') }
    return
  }
  if (s === 'shield') {
    f.vx *= 0.8
    f.shield -= 0.22
    if (inp.jumpP) return jump(m, f, false)
    if (Math.abs(inp.x) > 0.7) { f.dodgeDir = sign(inp.x); f.air = false; setState(f, 'dodge'); f.invuln = 18; emit(m, 'dodge', { f: f.i }); return }
    if (inp.y > 0.7) { f.dodgeDir = 0; f.air = false; setState(f, 'dodge'); f.invuln = 20; return }
    if (!inp.shield || !f.grounded) setState(f, f.grounded ? 'idle' : 'air')
    if (f.shield <= 0) { f.shield = 30; setState(f, 'dizzy'); f.stun = 110; emit(m, 'break', { f: f.i }) }
    return
  }
  // idle, run, air
  if (inp.attackP) return chooseAttack(m, f, inp)
  if (inp.specialP) return chooseSpecial(m, f, inp)
  if (f.grounded) {
    if (inp.jumpP) return jump(m, f, false)
    if (inp.shield) { setState(f, 'shield'); return }
    if (inp.y > 0.8 && Math.abs(inp.x) < 0.5 && f.ground && !f.ground.solid) { f.drop = 14; f.grounded = false; f.ground = null; setState(f, 'air'); return }
    const want = Math.abs(inp.x) > 0.2 ? inp.x * def.speed : 0
    f.vx += (want - f.vx) * (ice ? 0.06 : 0.32)
    if (want) { f.facing = sign(want); if (s !== 'run') setState(f, 'run'); if (f.t % 14 === 1) emit(m, 'step', { f: f.i, x: f.x, y: f.y }) } else if (s !== 'idle') setState(f, 'idle')
  } else {
    if (s !== 'air') setState(f, 'air')
    if (inp.jumpP && f.jumps > 0) return jump(m, f, true)
    if (inp.shieldP && !f.airDodged) { f.airDodged = true; f.air = true; setState(f, 'dodge'); f.invuln = 20; f.vx = inp.x * 11; f.vy = -inp.y * 11; emit(m, 'dodge', { f: f.i }); return }
    f.vx += (inp.x * def.air - f.vx) * 0.09
    if (Math.abs(inp.x) > 0.6 && f.t > 4 && f.vy > 0 === false) f.facing = sign(inp.x)
    if (inp.y > 0.7 && f.vy < 2) f.fast = true
    // Short hop: letting go of jump early.
    if (f.vy > 7 && !inp.jump && f.t > 3 && f.t < 9 && f.human) f.vy *= 0.8
  }
}

function physics(m, f) {
  if (f.grounded) f.airDodged = false
  const floaty = f.def.floaty || 1
  if (f.state !== 'ledge') {
    if (f.grounded && f.ground) {
      f.x += f.ground.dx; f.y = f.ground.y
      if (Math.abs(f.x - f.ground.x) > f.ground.w / 2 + 0.15) { f.grounded = false; f.ground = null; if (actionable(f)) setState(f, 'air') }
    }
    const busy = f.state === 'attack' && f.move.kind && ((f.move.kind === 'rise' && f.t < f.move.start) || (f.move.kind === 'teleport' && f.t < f.move.start) || (f.move.kind === 'lunge' && !f.move.hop && f.t >= f.move.start && f.t < f.move.start + f.move.active))
    if (!f.grounded && !busy) {
      const g = f.state === 'hit' ? GRAV * 0.62 : GRAV * (f.state === 'dodge' && f.t < 14 ? 0.25 : floaty)
      f.vy = Math.max(f.fast ? -FASTFALL : -FALL * floaty, f.vy - g * DT)
    }
  }
  const oy = f.y
  f.x += (f.vx + f.kx) * DT
  f.y += (f.vy + f.ky) * DT
  const ksp = Math.hypot(f.kx, f.ky)
  if (ksp > 0) { const n = Math.max(0, ksp - LAUNCH_DRAG * DT * (f.grounded ? 2.2 : 1)) / ksp; f.kx *= n; f.ky *= n }
  if (f.drop > 0) f.drop--
  if (f.ledgeCool > 0) f.ledgeCool--
  if (!f.grounded && f.state !== 'ledge') {
    for (const p of m.platforms) {
      const half = p.w / 2
      if (Math.abs(f.x - p.x) <= half && oy >= p.y - p.dy - 0.05 && f.y <= p.y && (p.solid || f.drop === 0 && !(f.intent && f.intent.y > 0.8 && f.state === 'air'))) {
        if (f.state === 'hit' && f.ky + f.vy < -16) { f.y = p.y; f.ky = -(f.ky + f.vy) * 0.6; f.vy = 0; emit(m, 'land', { x: f.x, y: p.y, hard: true }) } else land(m, f, p)
        break
      }
      // The sides and underside of a main island are solid rock.
      if (p.solid && f.y < p.y && f.y > p.y - 2.2 && Math.abs(f.x - p.x) < half + 0.3 && oy < p.y - 0.05) {
        f.x = p.x + sign(f.x - p.x) * (half + 0.3); f.vx = 0; if (f.state === 'hit') f.kx *= -0.6
      }
    }
    if (!f.grounded && (f.state === 'air' || f.state === 'hit' || f.state === 'attack' && f.move.kind === 'rise' && f.vy <= 2)) tryLedge(m, f)
  }
}

function ko(m, f) {
  const b = m.stage.blast
  emit(m, 'ko', { f: f.i, x: clamp(f.x, b.left + 3, b.right - 3), y: clamp(f.y, b.bottom + 3, b.top - 3), by: f.lastHit })
  f.falls++
  if (f.lastHit >= 0) m.fighters[f.lastHit].kos++
  f.lastHit = -1
  if (!m.endless) f.stocks--
  setState(f, 'dead'); f.stun = 70; f.buff = null; f.carry = null; f.vx = f.vy = f.kx = f.ky = 0
  if (f.stocks <= 0) { f.out = true; emit(m, 'out', { f: f.i }) }
}

function respawn(m, f) {
  f.x = m.stage.spawns[f.i] * 0.5; f.y = 9; f.vx = f.vy = f.kx = f.ky = 0; f.damage = 0; f.shield = 100
  f.grounded = false; f.ground = null; f.invuln = 150; f.jumps = 1; f.usedUp = false; f.usedSide = false; f.fast = false
  setState(f, 'air'); f.vy = 2
  emit(m, 'respawn', { f: f.i, x: f.x, y: f.y })
}

const ITEM_KINDS = ['apple', 'apple', 'bomb', 'bomb', 'mallet', 'star']

function items(m) {
  if (m.itemsOn && --m.nextItem <= 0) {
    m.nextItem = 480 + (m.rand() * 420 | 0)
    if (m.items.length < 2) {
      const p = m.platforms[m.rand() * m.platforms.length | 0]
      const it = { kind: ITEM_KINDS[m.rand() * ITEM_KINDS.length | 0], x: p.x + (m.rand() - 0.5) * p.w * 0.8, y: 13, vy: 0, t: 0, life: 900 }
      m.items.push(it); emit(m, 'item', { x: it.x, y: it.y, kind: it.kind })
    }
  }
  for (const it of m.items) {
    it.t++; it.life--
    const oy = it.y
    it.vy = Math.max(-5, it.vy - 14 * DT); it.y += it.vy * DT
    for (const p of m.platforms) if (Math.abs(it.x - p.x) < p.w / 2 && oy >= p.y - p.dy - 0.06 && it.y <= p.y) { it.y = p.y; it.vy = 0; it.x += p.dx }
    if (it.y < m.stage.blast.bottom) it.life = 0
    for (const f of m.fighters) {
      if (it.life <= 0 || f.out || f.state === 'dead' || f.state === 'hit' || (f.carry || f.buff) && it.kind !== 'apple') continue
      if (Math.abs(f.x - it.x) < 0.9 * f.size && it.y - f.y > -0.6 && it.y - f.y < 2.2 * f.size) {
        it.life = 0
        if (it.kind === 'apple') f.damage = Math.max(0, f.damage - 30)
        else if (it.kind === 'bomb') f.carry = 'bomb'
        else { f.buff = it.kind; f.buffT = it.kind === 'mallet' ? 480 : 540 }
        emit(m, 'pickup', { f: f.i, kind: it.kind })
      }
    }
  }
  m.items = m.items.filter(i => i.life > 0)
}

function explode(m, s) {
  s.life = 0
  emit(m, 'explode', { x: s.x, y: s.y })
  for (const v of m.fighters) {
    if (v.out || v.state === 'dead') continue
    if (Math.hypot(v.x - s.x, v.y + v.size - s.y) < 2.3 + 0.4 * v.size) {
      // Your own blast never counts as your team, so bombs stay risky to hold.
      hurt(m, v, v.i === s.owner ? { ...s, dmg: s.dmg * 0.5 } : s, sign(v.x - s.x), v.i === s.owner ? -1 : s.owner, { x: v.x, y: v.y + 1 })
    }
  }
}

function shots(m) {
  for (const s of m.shots) {
    s.life--; s.age = (s.age || 0) + 1
    const owner = m.fighters[s.owner]
    if (s.back) {
      if (s.age > 16) {
        const dx = owner.x - s.x, dy = owner.y + 1.2 - s.y, d = Math.hypot(dx, dy) || 1
        s.vx += dx / d * 80 * DT; s.vy += dy / d * 80 * DT
        s.vx *= 0.97; s.vy *= 0.97
        if (d < 1 && s.age > 26) s.life = 0
        if (s.age === 17) s.hit.clear()
      } else s.vx *= 0.93
    }
    s.vy -= s.gravity * DT
    const oy = s.y
    s.x += s.vx * DT; s.y += s.vy * DT
    for (const p of m.platforms) {
      if (s.back || Math.abs(s.x - p.x) > p.w / 2 || !(oy >= p.y && s.y < p.y + 0.001)) continue
      if (s.kind === 'mine') { s.y = p.y + 0.01; s.vy = 0; s.x += p.dx } else if (s.bounce > 0) { s.bounce--; s.y = p.y; s.vy = Math.abs(s.vy) * 0.8 + 3 } else if (s.kind === 'bomb') explode(m, s)
      else if (s.gravity > 0) { s.life = 0; emit(m, 'puff', { x: s.x, y: p.y }) }
    }
    if (s.life <= 0) continue
    for (const v of m.fighters) {
      if (v.out || v.state === 'dead' || v.i === s.owner || v.team === owner.team) continue
      if (s.hit && s.hit.has(v.i)) continue
      const half = 0.55 * v.size, dy = s.y - (v.y + v.size)
      if (Math.hypot(v.x - s.x, dy - clamp(dy, -half, half)) > s.size + 0.4 * v.size) continue
      if (s.kind === 'mine' && s.age < 40) continue
      if (s.kind === 'bomb' || s.kind === 'mine') { explode(m, s); break }
      s.hit.add(v.i)
      if (hurt(m, v, s, sign(s.vx), s.owner, { x: s.x, y: s.y }) && !s.back) { s.life = 0; break }
    }
  }
  m.shots = m.shots.filter(s => s.life > 0 && Math.abs(s.x) < 26 && s.y > -14)
}

function vents(m) {
  for (const v of m.vents) {
    v.t = (v.t + 1) % 600
    if (v.t === 420) emit(m, 'ventwarn', { x: v.x })
    if (v.t === 510) emit(m, 'vent', { x: v.x })
    if (v.t >= 510 && v.t < 540) for (const f of m.fighters) {
      if (!f.out && f.state !== 'dead' && f.invuln <= 0 && Math.abs(f.x - v.x) < 1.1 && f.y > -0.5 && f.y < 5) {
        hurt(m, f, { dmg: 10, kb: 13, grow: 6, angle: 88 }, 1, -1, { x: f.x, y: f.y + 0.5 }); f.invuln = 45
      }
    }
  }
}

/** One 60th of a second. inputs[i] is what fighter i is doing. */
export function step(m, inputs) {
  m.events.length = 0
  m.frame++; m.t += DT
  for (const p of m.platforms) {
    if (!p.move) continue
    const a = m.t / p.move.period * Math.PI * 2, x = p.bx + Math.sin(a) * p.move.ax, y = p.by + Math.sin(a) * p.move.ay
    p.dx = x - p.x; p.dy = y - p.y; p.x = x; p.y = y
  }
  for (const f of m.fighters) {
    if (f.out) continue
    const inp = f.intent = inputs[f.i] || noInput()
    if (f.state === 'dead') { if (--f.stun <= 0) respawn(m, f); continue }
    if (f.flash > 0) f.flash--
    if (f.invuln > 0) f.invuln--
    if (f.hitlag > 0) { f.hitlag--; continue }
    if (f.buffT > 0 && --f.buffT === 0) f.buff = null
    if (f.state !== 'shield' && f.shield < 100) f.shield = Math.min(100, f.shield + 0.12)
    control(m, f, inp)
    physics(m, f)
    const b = m.stage.blast
    if (f.x < b.left || f.x > b.right || f.y < b.bottom || (f.y > b.top && f.state === 'hit')) ko(m, f)
  }
  // Fighters standing in each other drift apart.
  for (let i = 0; i < m.fighters.length; i++) for (let j = i + 1; j < m.fighters.length; j++) {
    const a = m.fighters[i], b = m.fighters[j]
    if (a.out || b.out || !a.grounded || !b.grounded || a.state === 'dead' || b.state === 'dead' || a.state === 'dodge' || b.state === 'dodge') continue
    const d = b.x - a.x, min = 0.4 * (a.size + b.size)
    if (Math.abs(d) < min && Math.abs(a.y - b.y) < 1) { const push = (min - Math.abs(d)) * 0.12 * sign(d || 1); a.x -= push; b.x += push }
  }
  shots(m)
  items(m)
  vents(m)
  if (!m.over && !m.endless) {
    const teams = new Set(m.fighters.filter(f => !f.out).map(f => f.team))
    const humanOut = m.fighters.some(f => f.human) && !m.fighters.some(f => f.human && !f.out)
    if (teams.size <= 1 || humanOut) {
      m.over = true
      const alive = m.fighters.filter(f => !f.out).sort((a, b) => b.stocks - a.stocks || a.damage - b.damage)
      m.winner = alive[0] ? alive[0].i : null
      emit(m, 'over', { winner: m.winner })
    }
  }
}
