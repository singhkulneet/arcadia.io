// Computer archers. They press the same buttons a person does.
import { T, COLS, ROWS, W, H, BOTS } from './data.js'
import { delta, dist, mod, solidAt, noCommand, ARROW_SPEED, ARROW_STRAIGHT, ARROW_GRAVITY, PH } from './sim.js'

/** Places an archer can stand, and which of them can be reached from which. */
export function buildNav(solid) {
  const open = (c, r) => !solid[mod(r, ROWS) * COLS + mod(c, COLS)]
  const stand = (c, r) => open(c, r) && !open(c, r + 1)
  const id = (c, r) => mod(r, ROWS) * COLS + mod(c, COLS)
  const edges = new Map()
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (!stand(c, r)) continue
    const out = []
    for (const dir of [-1, 1]) {
      if (stand(c + dir, r)) out.push([id(c + dir, r), 1])
      // walking off a ledge: fall straight down the next column
      else if (open(c + dir, r)) for (let d = 1; d < ROWS; d++) if (stand(c + dir, r + d)) { out.push([id(c + dir, r + d), 1 + d * 0.3]); break }
    }
    for (let up = -2; up <= 4; up++) for (let dx = -5; dx <= 5; dx++) {
      if (!dx || (up === 0 && Math.abs(dx) === 1) || !stand(c + dx, r - up)) continue
      if (up < 4 && Math.abs(dx) > 5 - Math.max(0, up - 1) + (up === 3 ? 1 : 0)) continue
      // rise above both ends, then cross
      const top = r - Math.max(up, 0) - (up < 4 ? 1 : 0)
      let clear = true
      for (let y = r - 1; y >= top && clear; y--) clear = open(c, y)
      for (let y = top; y <= r - up && clear; y++) clear = open(c + dx, y)
      for (let x = 1; x < Math.abs(dx) && clear; x++) clear = open(c + x * Math.sign(dx), top)
      if (clear) out.push([id(c + dx, r - up), 1.6 + Math.abs(dx) * 0.6 + Math.max(0, up)])
    }
    edges.set(id(c, r), out)
  }
  return edges
}

const cellOf = (x, y) => mod(Math.floor(y / T), ROWS) * COLS + mod(Math.floor(x / T), COLS)
function footing(nav, x, y) {
  for (let d = 0; d < ROWS; d++) { const k = cellOf(x, y + d * T); if (nav.has(k)) return k }
  return null
}

/** First step of the cheapest way from one standing place to another. */
export function route(nav, from, to) {
  if (from == null || to == null || from === to) return null
  const cost = new Map([[from, 0]]), first = new Map(), queue = [from]
  while (queue.length) {
    let bi = 0
    for (let i = 1; i < queue.length; i++) if (cost.get(queue[i]) < cost.get(queue[bi])) bi = i
    const k = queue.splice(bi, 1)[0]
    if (k === to) return first.get(k)
    for (const [n, w] of nav.get(k) || []) {
      const c = cost.get(k) + w
      if (cost.has(n) && cost.get(n) <= c) continue
      cost.set(n, c); first.set(n, k === from ? n : first.get(k))
      queue.push(n)
    }
  }
  return null
}

/** Would an arrow loosed at this angle reach the target? Returns the time it takes, or 0. */
export function flight(solid, x, y, angle, tx, ty, tvx = 0, tvy = 0, ghost = false) {
  let vx = Math.cos(angle) * ARROW_SPEED, vy = Math.sin(angle) * ARROW_SPEED
  const dt = 1 / 45
  for (let t = 0; t < 1; t += dt) {
    if (t > ARROW_STRAIGHT) vy = Math.min(900, vy + ARROW_GRAVITY * dt)
    x = mod(x + vx * dt, W); y = mod(y + vy * dt, H)
    if (!ghost && solidAt(solid, x, y)) return 0
    if (Math.abs(delta(x, mod(tx + tvx * t, W), W)) < 22 && Math.abs(delta(y, mod(ty + tvy * t, H), H)) < 24) return t || dt
  }
  return 0
}

export class Bot {
  constructor(seat, level, random = Math.random) {
    this.seat = seat; this.level = level; this.k = BOTS[level]; this.random = random
    this.t = 0; this.rest = 1; this.cmd = noCommand(); this.drawFor = 0; this.goal = null; this.step = null
    this.stuck = 0; this.lastX = 0; this.seen = new Set()
  }

  think(sim, nav, dt) {
    const p = sim.players[this.seat], k = this.k, cmd = noCommand()
    cmd.jump = this.cmd.jump
    if (!p.alive) return (this.cmd = noCommand())
    this.t -= dt; this.rest -= dt
    // a breath at the start of a round, longer when the game is meant to be gentle
    if (sim.roundTime < [1.8, 1.1, 0.7][this.level]) return (this.cmd = noCommand())

    const enemies = [...sim.players.filter(o => o.alive && o.team !== p.team), ...sim.foes.filter(f => f.type !== 'bolt' && !f.ghost)]
    let foe = null, near = 1e9
    // on Fun they'd rather squabble among themselves than gang up on a person
    for (const o of enemies) { const d = dist(p.x, p.y, o.x, o.y) * (this.level === 0 && o.bot === false ? 2 : 1); if (d < near) { near = d; foe = o } }

    // an arrow coming: dash into it
    for (const a of sim.arrows) {
      if (a.state !== 'fly' || (a.owner === p.seat && a.age < 0.5) || this.seen.has(a.id)) continue
      const dx = delta(a.x, p.x, W), dy = delta(a.y, p.y, H), d = Math.hypot(dx, dy)
      if (d < 170 && dx * a.vx + dy * a.vy > 0 && Math.abs(dx * a.vy - dy * a.vx) / Math.hypot(a.vx, a.vy) < 30) {
        this.seen.add(a.id)
        if (this.random() < k.dodge) cmd.dashPressed = true
      }
    }

    // drawing: hold, then let go on the best angle
    if (this.drawFor > 0) {
      this.drawFor -= dt
      cmd.loose = true; cmd.x = Math.cos(this.aim); cmd.y = Math.sin(this.aim)
      if (this.drawFor <= 0) { cmd.loose = false; cmd.looseReleased = true; this.rest = k.rest * (0.6 + this.random() * 0.8) }
      return (this.cmd = cmd)
    }

    if (foe && p.arrows.length && this.rest <= 0 && this.t <= 0) {
      const base = Math.atan2(delta(p.y, foe.y, H), delta(p.x, foe.x, W))
      const lift = [0, -0.12, -0.25, -0.4, -0.6, -0.85, 0.15, 0.4, -1.15]
      const flip = Math.cos(base) >= 0 ? 1 : -1
      for (const off of lift) {
        const angle = base + off * flip
        if (!flight(sim.solid, p.x, p.y - 3, angle, foe.x, foe.y, (foe.vx || 0) * k.lead, (foe.ground ? 0 : (foe.vy || 0) * 0.3) * k.lead, p.arrows[p.arrows.length - 1] === 'ghost')) continue
        this.aim = angle + (this.random() - 0.5) * 2 * k.aimError
        this.drawFor = k.draw
        cmd.loose = true; cmd.x = Math.cos(this.aim); cmd.y = Math.sin(this.aim)
        return (this.cmd = cmd)
      }
    }

    // where to go: arrows when empty, a chest if close, otherwise the enemy
    if (this.t <= 0) {
      this.t = k.think
      let goal = null
      const loose = sim.arrows.filter(a => a.state !== 'fly' && !a.temp)
      const nearest = list => list.reduce((b, o) => !b || dist(p.x, p.y, o.x, o.y) < dist(p.x, p.y, b.x, b.y) ? o : b, null)
      if (p.arrows.length === 0 && loose.length) goal = nearest(loose)
      else if (sim.chestList.length && dist(p.x, p.y, sim.chestList[0].x, sim.chestList[0].y) < 420) goal = sim.chestList[0]
      else if (p.arrows.length < 2 && loose.length && this.random() < 0.5) goal = nearest(loose)
      else goal = foe
      this.goal = goal ? { x: goal.x, y: goal.y } : null
      const from = footing(nav, p.x, p.y), to = goal ? footing(nav, goal.x, goal.y) : null
      if (p.ground || this.step == null) this.step = route(nav, from, to)
    }

    let tx = this.goal ? this.goal.x : p.x, ty = this.goal ? this.goal.y : p.y
    if (this.step != null) {
      tx = (this.step % COLS) * T + T / 2; ty = (Math.floor(this.step / COLS) + 1) * T - PH / 2
      if (p.ground && Math.abs(delta(p.x, tx, W)) < 12 && Math.abs(delta(p.y, ty, H)) < 20) { this.step = null; this.t = 0 }
    }
    const dx = delta(p.x, tx, W), dy = delta(p.y, ty, H)
    // keep some distance from an enemy when armed
    const chasing = this.goal && foe && Math.abs(this.goal.x - foe.x) < 1
    if (!(chasing && p.arrows.length && near < 150)) cmd.x = Math.abs(dx) > 8 ? Math.sign(dx) * k.run : 0
    else cmd.x = -Math.sign(delta(p.x, foe.x, W)) * k.run
    if (p.ground) {
      const ahead = cmd.x && !solidAt(sim.solid, p.x + Math.sign(cmd.x) * 24, p.y + PH / 2 + 8)
      const wall = cmd.x && solidAt(sim.solid, p.x + Math.sign(cmd.x) * 18, p.y)
      if (dy < -24 || wall || (ahead && dy < 20 && Math.abs(dx) > 50)) { cmd.jumpPressed = true; cmd.jump = true }
    } else {
      cmd.jump = p.vy < 0
      // rising straight up beside a ledge: don't drift under it
      if (dy < -20 && p.vy < -100 && solidAt(sim.solid, p.x + Math.sign(cmd.x || 1) * 16, p.y - PH)) cmd.x = 0
      if (dy < -30 && p.vy > 40 && (p.wings || solidAt(sim.solid, p.x + 17, p.y) || solidAt(sim.solid, p.x - 17, p.y)) && this.random() < 0.15) { cmd.jumpPressed = true; cmd.jump = true }
    }

    this.stuck = Math.abs(delta(p.x, this.lastX, W)) < 0.5 ? this.stuck + dt : 0
    this.lastX = p.x
    if (this.stuck > 1.2) { this.stuck = 0; this.step = null; cmd.jumpPressed = true; cmd.jump = true; cmd.x = this.random() < 0.5 ? -1 : 1 }
    return (this.cmd = cmd)
  }
}
