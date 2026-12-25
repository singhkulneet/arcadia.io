// The whole game as plain numbers: no drawing, no sound, no DOM, so it can run in a test.
// Each step takes one command per archer and returns nothing; what happened is left in `events`.
import { T, COLS, ROWS, W, H, CHARMS } from './data.js'

export const PW = 22, PH = 34
const LEAP = 520, DIVE_MAX = 1080
const GRAVITY = 1900, RUN = 290, JUMP = 830, FALL_MAX = 760, DASH_SPEED = 760, DASH_TIME = 0.17, DASH_REST = 0.55
export const ARROW_SPEED = 980, ARROW_STRAIGHT = 0.16, ARROW_GRAVITY = 1150
export const MAX_ARROWS = 6, START_ARROWS = 3
export const BRAMBLE_R = 34, BRAMBLE_LIFE = 6

export const mod = (v, m) => ((v % m) + m) % m
/** Shortest way from a to b on a ring of size m. */
export const delta = (a, b, m) => mod(b - a + m / 2, m) - m / 2
export const dist = (ax, ay, bx, by) => Math.hypot(delta(ax, bx, W), delta(ay, by, H))

export const noCommand = () => ({ x: 0, y: 0, jump: false, jumpPressed: false, loose: false, looseReleased: false, dashPressed: false })

export function parseArena(arena) {
  const solid = new Uint8Array(COLS * ROWS), spawns = [], chests = []
  arena.map.forEach((row, r) => [...row].forEach((ch, c) => {
    if (ch === '#') solid[r * COLS + c] = 1
    const at = { x: c * T + T / 2, y: (r + 1) * T - PH / 2 }
    if (ch === 'S') spawns.push(at)
    if (ch === 'C') chests.push(at)
  }))
  return { solid, spawns, chests }
}

export const solidAt = (solid, x, y) => solid[mod(Math.floor(y / T), ROWS) * COLS + mod(Math.floor(x / T), COLS)] === 1
export function boxHits(solid, x, y, hw, hh) {
  const c0 = Math.floor((x - hw) / T), c1 = Math.floor((x + hw - 0.001) / T)
  const r0 = Math.floor((y - hh) / T), r1 = Math.floor((y + hh - 0.001) / T)
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (solid[mod(r, ROWS) * COLS + mod(c, COLS)]) return true
  return false
}

/** Moves a box, stopping at stone. Returns which sides touched. */
function move(solid, b, dx, dy, hw, hh) {
  const hit = { x: 0, y: 0 }
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 8))
  for (let i = 0; i < steps; i++) {
    if (!hit.x && dx) {
      const nx = b.x + dx / steps
      if (boxHits(solid, nx, b.y, hw, hh)) hit.x = Math.sign(dx); else b.x = nx
    }
    if (!hit.y && dy) {
      const ny = b.y + dy / steps
      if (boxHits(solid, b.x, ny, hw, hh)) {
        hit.y = Math.sign(dy)
        // settle flush against the surface
        b.y = dy > 0 ? Math.floor((ny + hh) / T) * T - hh - 0.001 : Math.ceil((ny - hh) / T) * T + hh + 0.001
      } else b.y = ny
    }
  }
  b.x = mod(b.x, W); b.y = mod(b.y, H)
  return hit
}

export class Sim {
  /**
   * seats: [{ archer, team, bot, assist }]. mode: 'duel' (archers against each other) or 'vigil' (together against the dark).
   */
  constructor({ arena, seats, mode = 'duel', level = 0, charms = true, ward = false, quest = null, random = Math.random }) {
    this.quest = quest; this.falls = 0
    this.charms = charms; this.ward = ward
    this.arena = arena
    Object.assign(this, parseArena(arena))
    this.mode = mode; this.level = level; this.random = random
    this.events = []
    this.time = 0; this.nextId = 1
    this.scores = seats.map(() => 0)
    this.players = seats.map((s, i) => ({ seat: i, ...s }))
    this.wave = 0; this.score = 0; this.lives = 0
    if (mode === 'vigil') this.lives = [4, 3, 2][level] + (seats.length - 1)
    if (quest && mode === 'vigil') this.lives = [8, 4, 3][level]
    this.pace = quest && level === 0 ? 0.75 : 1 // the story's monsters are gentler on Fun
    this.newRound()
  }

  emit(type, data) { this.events.push({ type, ...data }) }

  newRound() {
    this.arrows = []; this.foes = []; this.chestList = []; this.blasts = []; this.brambles = []
    this.roundTime = 0; this.over = 0; this.ended = false; this.winner = null
    this.chestIn = 6; this.hunterIn = 40
    const order = this.spawns.map((_, i) => i)
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(this.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]] }
    const chosen = []
    for (const p of this.players) {
      // spread out: take the spawn farthest from those already placed
      let best = order[0], far = -1
      for (const i of order) {
        if (chosen.includes(i)) continue
        const s = this.spawns[i], near = chosen.length ? Math.min(...chosen.map(j => dist(s.x, s.y, this.spawns[j].x, this.spawns[j].y))) : 1
        if (near > far) { far = near; best = i }
      }
      chosen.push(best)
      this.place(p, this.spawns[best])
      p.kills = p.kills || 0
      p.ward = this.ward && !p.bot // Fun: people start each round with one free hit
    }
    if (this.mode === 'vigil') this.waveIn = 2
    this.boss = null
    if (this.quest?.type === 'targets') {
      for (let i = 0; i < this.quest.count; i++) this.spawnTarget(this.quest.drift)
      if (this.quest.arrows) for (const p of this.players) p.arrows = Array(5).fill(this.quest.arrows)
    }
    if (this.quest?.type === 'boss') this.bossIn = 1.8
  }

  place(p, at) {
    Object.assign(p, {
      x: at.x, y: at.y, vx: 0, vy: 0, alive: true, facing: at.x < W / 2 ? 1 : -1, ground: false, wall: 0, coyote: 0, buffer: 0,
      arrows: Array(START_ARROWS).fill('plain'), charge: 0, drawing: false, aim: at.x < W / 2 ? 0 : Math.PI,
      dash: 0, dashRest: 0, dashX: 1, dashY: 0, duck: false, boost: 0, ward: false, wings: false, air: 0, safe: 1.2, respawn: 0,
    })
  }

  step(commands, dt = 1 / 60) {
    this.time += dt; this.roundTime += dt
    for (const p of this.players) this.stepPlayer(p, commands[p.seat] || noCommand(), dt)
    this.stomps()
    for (const a of this.arrows) this.stepArrow(a, dt)
    this.arrows = this.arrows.filter(a => !a.gone)
    this.stepChests(dt)
    for (const f of this.foes) this.stepFoe(f, dt)
    this.foes = this.foes.filter(f => !f.gone)
    this.blasts = this.blasts.filter(b => (b.age += dt) < 0.3)
    this.stepBrambles(dt)
    if (this.mode === 'vigil') this.stepVigil(dt); else this.stepDuel(dt)
  }

  stepPlayer(p, cmd, dt) {
    if (!p.alive) return
    p.safe = Math.max(0, p.safe - dt)
    p.dashRest = Math.max(0, p.dashRest - dt)
    const s = this.solid, hw = PW / 2, hh = PH / 2
    const x = cmd.x, y = cmd.y
    if (Math.abs(x) > 0.25) p.facing = Math.sign(x)

    if (cmd.dashPressed && p.dashRest <= 0 && p.dash <= 0) {
      let dx = Math.abs(x) > 0.3 ? Math.sign(x) : 0, dy = Math.abs(y) > 0.5 ? Math.sign(y) : 0
      if (!dx && !dy) dx = p.facing
      const n = Math.hypot(dx, dy)
      p.dash = DASH_TIME; p.dashRest = DASH_REST; p.dashX = dx / n; p.dashY = dy / n
      this.emit('dash', { x: p.x, y: p.y, seat: p.seat })
    }

    p.buffer = cmd.jumpPressed ? 0.12 : Math.max(0, p.buffer - dt)
    p.coyote = p.ground ? 0.1 : Math.max(0, p.coyote - dt)
    p.wall = !p.ground && boxHits(s, p.x + 3, p.y, hw, hh - 4) && x > 0.3 ? 1 : !p.ground && boxHits(s, p.x - 3, p.y, hw, hh - 4) && x < -0.3 ? -1 : 0
    const nearWall = boxHits(s, p.x + 5, p.y, hw, hh - 4) ? 1 : boxHits(s, p.x - 5, p.y, hw, hh - 4) ? -1 : 0

    const dashing = p.dash > 0 || p.dashRest > DASH_REST - DASH_TIME - 0.09
    if (p.dash > 0) {
      p.duck = false
      p.dash -= dt
      p.vx = p.dashX * DASH_SPEED; p.vy = p.dashY * DASH_SPEED
      if (p.dash <= 0) { p.vx *= 0.35; p.vy *= 0.35 }
    } else {
      // straight down on the ground: crouch under a shot. Straight down in the air: drop fast, for a stomp
      const down = !p.drawing && y > 0.6 && Math.abs(x) < 0.5
      p.duck = down && p.ground
      const dive = down && !p.ground && !p.wall
      p.boost = Math.max(0, p.boost - dt)
      const target = p.duck ? 0 : x * RUN * (p.drawing && p.ground ? 0.35 : 1)
      const grip = p.ground ? 16 : p.boost > 0 ? 1.5 : 9
      p.vx += (target - p.vx) * Math.min(1, grip * dt)
      // every jump goes full height, so a quick tap on a touchscreen is enough
      p.vy = Math.min(p.wall ? 130 : dive ? DIVE_MAX : Math.max(FALL_MAX, p.vy - 2400 * dt), p.vy + GRAVITY * (dive ? 1.7 : 1) * dt)
    }

    if (p.buffer > 0) {
      let jumped = false
      if (p.coyote > 0) {
        p.vy = -JUMP; jumped = true
        // jumping out of a dash along the ground carries its speed: a long, low leap
        if (dashing && p.dashX && p.dashY >= 0) { p.vx = Math.sign(p.dashX) * LEAP; p.vy = -JUMP * 0.86; p.boost = 0.42; this.emit('leap', { x: p.x, y: p.y + hh, seat: p.seat }) }
      }
      else if (nearWall) { p.vy = -JUMP * 0.94; p.vx = -nearWall * RUN * 1.15; p.facing = -nearWall; jumped = true }
      else if (p.wings && p.air < 1) { p.vy = -JUMP * 0.9; p.air++; jumped = true }
      if (jumped) { p.buffer = p.coyote = 0; p.dash = 0; this.emit('jump', { x: p.x, y: p.y + hh, seat: p.seat }) }
    }

    this.forgive(p, x, dt)
    const wasGround = p.ground, fell = p.vy
    const hit = move(s, p, p.vx * dt, p.vy * dt, hw, hh)
    if (hit.x) p.vx = 0
    if (hit.y) p.vy = 0
    p.ground = boxHits(s, p.x, p.y + 1.5, hw, hh)
    if (p.ground) { p.air = 0; if (!wasGround && fell > 300) this.emit('land', { x: p.x, y: p.y + hh, seat: p.seat }) }

    this.stepBow(p, cmd, dt)
  }

  /** Jumps that very nearly make it, make it. */
  forgive(p, x, dt) {
    const s = this.solid, hw = PW / 2, hh = PH / 2
    // head about to clip the corner of a ledge: slip around it
    const up = p.y + p.vy * dt
    if (p.vy < 0 && boxHits(s, p.x, up, hw, hh)) {
      for (let n = 2; n <= 14; n += 2) {
        const side = [n, -n].find(d => !boxHits(s, p.x + d, up, hw, hh) && !boxHits(s, p.x + d, p.y, hw, hh))
        if (side) { p.x = mod(p.x + side, W); break }
      }
    }
    // steering into a ledge with feet just short of its top: clamber up
    if (p.ground || p.vy < -250 || Math.abs(x) < 0.3) return
    const ahead = p.x + Math.sign(x) * 6
    if (!boxHits(s, ahead, p.y, hw, hh)) return
    for (let n = 2; n <= 18; n += 2) {
      if (boxHits(s, p.x, p.y - n, hw, hh) || boxHits(s, ahead, p.y - n, hw, hh)) continue
      p.x = mod(ahead, W); p.y = mod(p.y - n, H); p.vy = Math.min(p.vy, 0)
      return
    }
  }

  stepBow(p, cmd, dt) {
    const want = Math.hypot(cmd.x, cmd.y) > 0.35
    if (want) p.aim = Math.atan2(cmd.y, cmd.x)
    else if (!p.drawing || (Math.cos(p.aim) * p.facing < 0)) p.aim = p.facing > 0 ? 0 : Math.PI
    if (cmd.loose && !p.drawing && !p.wasLoose) {
      if (p.arrows.length) { p.drawing = true; p.charge = 0; this.emit('draw', { seat: p.seat }) }
      else this.emit('empty', { seat: p.seat })
    }
    p.wasLoose = cmd.loose
    if (!p.drawing) return
    p.charge = Math.min(1, p.charge + dt / 0.28)
    if (cmd.loose && !cmd.looseReleased) return
    p.drawing = false
    this.shoot(p, p.assist ? this.assistAim(p, p.aim, p.assist) : p.aim)
  }

  /** Nudges a shot toward a nearby target, for thumbs and for first-timers. */
  assistAim(p, aim, strength) {
    let best = aim, off = 0.3 * strength
    const targets = [...this.foes, ...this.players.filter(o => o !== p && o.alive && o.team !== p.team)]
    for (const o of targets) {
      const dx = delta(p.x, o.x, W), dy = delta(p.y, o.y, H), d = Math.hypot(dx, dy)
      if (d > 620) continue
      const t = d / ARROW_SPEED, fall = t > ARROW_STRAIGHT ? 0.5 * ARROW_GRAVITY * (t - ARROW_STRAIGHT) ** 2 : 0
      const want = Math.atan2(dy - fall, dx), diff = Math.abs(delta(aim, want, Math.PI * 2))
      if (diff < off) { off = diff; best = want }
    }
    return best
  }

  shoot(p, aim) {
    const kind = p.arrows.pop()
    if (!kind) return
    const spread = kind === 'split' ? [-0.17, 0, 0.17] : [0]
    for (const off of spread) {
      const a = aim + off, speed = ARROW_SPEED * (0.82 + 0.18 * p.charge) * (kind === 'comet' ? 1.25 : 1)
      this.arrows.push({
        id: this.nextId++, x: p.x, y: p.y - 3, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, angle: a, kind,
        owner: p.seat, team: p.team, age: 0, state: 'fly', bounces: kind === 'skip' ? 3 : 0, phase: kind === 'ghost' ? 0.22 : 0, pierce: kind === 'comet' ? 2 : 0,
        temp: off !== 0, // the side arrows of a split shot can't be picked up
      })
    }
    p.facing = Math.cos(aim) >= 0 ? 1 : -1
    // a little kick
    if (!p.ground) { p.vx -= Math.cos(aim) * 70; p.vy -= Math.sin(aim) * 50 }
    this.emit('shoot', { x: p.x, y: p.y, seat: p.seat, kind, aim })
  }

  stepArrow(a, dt) {
    a.age += dt
    if (a.state === 'fly') {
      if (a.age > ARROW_STRAIGHT && a.kind !== 'comet') a.vy = Math.min(900, a.vy + ARROW_GRAVITY * dt) // a comet flies dead straight
      a.angle = Math.atan2(a.vy, a.vx)
      const n = Math.max(1, Math.ceil(Math.hypot(a.vx, a.vy) * dt / 9))
      for (let i = 0; i < n && a.state === 'fly' && !a.gone; i++) {
        const nx = a.x + a.vx * dt / n, ny = a.y + a.vy * dt / n
        if (a.phase <= 0 && solidAt(this.solid, nx, ny)) {
          if (a.bounces > 0) {
            a.bounces--
            if (solidAt(this.solid, nx, a.y)) a.vx = -a.vx
            if (solidAt(this.solid, a.x, ny)) a.vy = -a.vy * 0.96
            this.emit('ping', { x: a.x, y: a.y })
          } else this.stick(a, nx, ny)
          break
        }
        a.x = mod(nx, W); a.y = mod(ny, H)
        this.arrowHits(a)
      }
      a.phase -= dt
      if (a.state === 'fly' && a.age > (a.kind === 'comet' ? 1.5 : 5)) this.drop(a)
    } else if (a.state === 'fall') {
      a.vy = Math.min(600, a.vy + 1400 * dt); a.vx *= 0.97
      a.angle += a.spin * dt
      const hit = move(this.solid, a, a.vx * dt, a.vy * dt, 4, 4)
      if (hit.x) a.vx = -a.vx * 0.4
      if (hit.y > 0) { a.state = 'rest'; a.angle = a.vx < 0 ? Math.PI : 0; a.vx = a.vy = 0; a.restFor = 0 }
      else if (hit.y) a.vy = 0
      this.pickUp(a)
    } else {
      a.restFor = (a.restFor || 0) + dt
      this.pickUp(a)
      if (a.temp && a.restFor > 1.5) a.gone = true
    }
  }

  stick(a, nx, ny) {
    if (a.kind === 'ember') return this.explode(a)
    if (a.kind === 'thorn') { // takes root where it lands
      a.gone = true
      this.brambles.push({ id: this.nextId++, x: a.x, y: a.y, age: 0, owner: a.owner, team: a.team })
      this.emit('bramble', { x: a.x, y: a.y })
      return
    }
    a.state = 'stuck'; a.restFor = 0
    this.emit('stick', { x: nx, y: ny, angle: a.angle })
    if (a.kind !== 'ghost') a.kind = 'plain'
  }

  drop(a) {
    a.state = 'fall'; a.spin = 7; a.kind = 'plain'; a.pierce = 0
    a.vx *= -0.12; a.vy = -180
  }

  explode(a) {
    a.gone = true
    this.blast(a.x, a.y, a.owner)
  }

  blast(x, y, owner) {
    this.blasts.push({ x, y, age: 0 })
    this.emit('boom', { x, y })
    for (const p of this.players) if (p.alive && dist(x, y, p.x, p.y) < 70) this.hurt(p, owner, 'boom')
    for (const f of this.foes) if (dist(x, y, f.x, f.y) < 46 + f.r) this.killFoe(f, owner)
  }

  /** Thorn patches: for a few seconds they catch anyone but the side that planted them. */
  stepBrambles(dt) {
    for (const b of this.brambles) {
      b.age += dt
      if (b.age < 0.35) continue // still growing
      for (const p of this.players) if (p.alive && p.team !== b.team && p.dash <= 0 && dist(b.x, b.y, p.x, p.y) < BRAMBLE_R) this.hurt(p, b.owner, 'thorn')
      for (const f of this.foes) if (!f.gone && !f.ghost && f.type !== 'target' && dist(b.x, b.y, f.x, f.y) < BRAMBLE_R + f.r - 8) this.killFoe(f, b.owner)
    }
    this.brambles = this.brambles.filter(b => b.age < BRAMBLE_LIFE)
  }

  arrowHits(a) {
    // two arrows from different sides meeting in the air knock each other down
    for (const b of this.arrows) {
      if (b === a || b.gone || b.state !== 'fly' || b.team === a.team || dist(a.x, a.y, b.x, b.y) > 13) continue
      this.emit('clash', { x: a.x, y: a.y })
      if (b.kind === 'ember') this.explode(b); else this.drop(b)
      if (a.kind === 'ember') return this.explode(a)
      return this.drop(a)
    }
    for (const f of this.foes) {
      if (f.gone || f.ghost || dist(a.x, a.y, f.x, f.y) > f.r + 5) continue
      if (f.type === 'bolt') { this.killFoe(f, a.owner); continue } // snuffs it and flies on
      if (f.type === 'shell' && a.kind !== 'ember' && a.vx * f.face < 0 && a.vy <= Math.abs(a.vx)) { // its hood turns a shot from the front
        this.emit('clang', { x: a.x, y: a.y })
        return this.drop(a)
      }
      this.killFoe(f, a.owner)
      if (a.kind === 'ember') return this.explode(a)
      if (a.pierce > 0 && !f.max) { a.pierce--; continue }
      return this.drop(a)
    }
    for (const p of this.players) {
      if (!p.alive || (p.seat === a.owner && a.age < 0.3)) continue
      if (p.seat !== a.owner && p.team === a.team) continue // arrows pass by your own side
      const up = delta(p.y, a.y, H)
      if (Math.abs(delta(a.x, p.x, W)) > PW / 2 + 3 || up > PH / 2 + 2 || up < (p.duck ? -1 : -PH / 2 - 2)) continue // a crouch lets a level shot pass overhead
      if (p.dash > 0 || p.dashRest > DASH_REST - DASH_TIME - 0.05) {
        // dashing into an arrow catches it
        if (p.arrows.length < MAX_ARROWS) p.arrows.push(a.kind)
        a.gone = true
        this.emit('catch', { x: p.x, y: p.y, seat: p.seat })
        return
      }
      if (p.safe > 0) continue
      if (a.kind === 'ember') { this.explode(a); return }
      this.hurt(p, a.owner, 'arrow')
      if (a.pierce > 0) { a.pierce--; continue }
      return this.drop(a)
    }
  }

  pickUp(a) {
    if (a.temp) return
    for (const p of this.players) {
      if (!p.alive || p.arrows.length >= MAX_ARROWS) continue
      if (Math.abs(delta(a.x, p.x, W)) > PW / 2 + 16 || Math.abs(delta(a.y, p.y, H)) > PH / 2 + 12) continue
      p.arrows.push(a.kind); a.gone = true
      this.emit('pickup', { x: a.x, y: a.y, seat: p.seat })
      return
    }
  }

  stomps() {
    for (const p of this.players) {
      if (!p.alive || p.vy < 230) continue
      for (const o of this.players) {
        if (o === p || !o.alive || o.safe > 0 || o.team === p.team) continue
        const dx = Math.abs(delta(p.x, o.x, W)), dy = delta(p.y, o.y, H)
        if (dx < PW && dy > PH * 0.45 && dy < PH + 4) { p.vy = -520; this.hurt(o, p.seat, 'stomp') }
      }
    }
  }

  hurt(p, by, how) {
    if (!p.alive || p.safe > 0) return
    if (p.ward) {
      p.ward = false; p.safe = 0.9
      this.emit('ward', { x: p.x, y: p.y, seat: p.seat })
      return
    }
    p.alive = false; p.drawing = false
    if (!p.bot) this.falls++
    this.emit('out', { x: p.x, y: p.y, seat: p.seat, by, how })
    if (by != null && by !== p.seat && this.players[by]) this.players[by].kills++
    // their arrows scatter for others to take
    for (const kind of p.arrows.splice(0)) {
      this.arrows.push({ id: this.nextId++, x: p.x, y: p.y - 6, vx: (this.random() - 0.5) * 360, vy: -200 - this.random() * 220, angle: 0, spin: 9, kind, owner: p.seat, team: p.team, age: 1, state: 'fall', bounces: 0, phase: 0 })
    }
    if (this.mode === 'vigil' && this.lives > 0) { this.lives--; p.respawn = 2.2 }
  }

  stepChests(dt) {
    this.chestIn -= dt
    if (this.charms && this.chestIn <= 0 && this.chestList.length < 1 && this.chests.length) {
      this.chestIn = 9 + this.random() * 5
      const spot = this.chests[Math.floor(this.random() * this.chests.length)]
      const names = Object.keys(CHARMS)
      this.chestList.push({ x: spot.x, y: spot.y + 5, charm: names[Math.floor(this.random() * names.length)], age: 0 })
      this.emit('chest', { x: spot.x, y: spot.y })
    }
    for (const c of this.chestList) {
      c.age += dt
      const p = this.players.find(p => p.alive && c.age > 0.6 && Math.abs(delta(c.x, p.x, W)) < 26 && Math.abs(delta(c.y, p.y, H)) < 30)
      if (!p) continue
      c.gone = true
      this.give(p, c.charm)
      this.emit('charm', { x: c.x, y: c.y, charm: c.charm, seat: p.seat })
    }
    this.chestList = this.chestList.filter(c => !c.gone)
  }

  give(p, charm) {
    if (charm === 'ward') p.ward = true
    else if (charm === 'wings') p.wings = true
    else {
      const add = charm === 'quiver' ? ['plain', 'plain', 'plain'] : [charm, charm]
      for (const k of add) { if (p.arrows.length >= MAX_ARROWS) p.arrows.shift(); p.arrows.push(k) }
    }
  }

  // ---- the dark: creatures for Night Watch, and the snuffer that ends slow duels
  spawnFoe(type) {
    let x = 0, y = 0
    for (let i = 0; i < 30; i++) {
      x = this.random() * W; y = this.random() * H * (type === 'hopper' || type === 'shell' ? 0.5 : 1)
      if (!boxHits(this.solid, x, y, 16, 16) && this.players.every(p => !p.alive || dist(x, y, p.x, p.y) > 260)) break
    }
    const f = { id: this.nextId++, type, x, y, vx: 0, vy: 0, r: type === 'brute' ? 24 : type === 'shell' ? 16 : 15, hp: type === 'brute' ? 3 : 1, age: 0, wait: this.random() * 2, face: 1, tell: 0 }
    this.foes.push(f)
    this.emit('spawn', { x, y })
    return f
  }

  /** A slow dark spark. Stone stops it, an arrow snuffs it, a dash goes through it. */
  spawnBolt(x, y, angle, speed) {
    this.foes.push({ id: this.nextId++, type: 'bolt', x: mod(x, W), y: mod(y, H), vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, r: 9, hp: 1, age: 1, life: 0, wait: 0, free: false })
  }

  /** A paper moon: drifts about an open spot and harms nobody. */
  spawnTarget(drift) {
    let x = 0, y = 0
    for (let i = 0; i < 80; i++) {
      x = (1 + Math.floor(this.random() * (COLS - 2))) * T + T / 2; y = (2 + Math.floor(this.random() * (ROWS - 4))) * T + T / 2
      if (!boxHits(this.solid, x, y, 30, 30) && this.players.every(p => dist(x, y, p.x, p.y) > 200) && this.foes.every(f => dist(x, y, f.x, f.y) > 130)) break
    }
    this.foes.push({ id: this.nextId++, type: 'target', x, y, ax: x, ay: y, drift, vx: 0, vy: 0, r: 19, hp: 1, age: 1, wait: this.random() * 6 })
  }

  spawnBoss(kind) {
    const hp = Math.round(({ queen: 14, umbra: 19 }[kind] || 9) * [0.7, 1, 1.35][this.level])
    const f = { id: this.nextId++, type: kind, x: W / 2, y: kind === 'toad' ? 90 : 150, vx: 0, vy: 0, r: kind === 'queen' ? 44 : kind === 'umbra' ? 46 : 40, cast: 0, spin: 0, hp, max: hp, age: 0, wait: 2, guard: 0, mood: 'drift', call: 6 }
    this.foes.push(f); this.boss = f
    this.emit('boss', { x: f.x, y: f.y, kind })
  }

  stepBoss(f, dt, target) {
    f.guard = Math.max(0, f.guard - dt)
    const speed = [0.8, 1, 1.2][this.level] * this.pace
    const dx = target ? delta(f.x, target.x, W) : 0, dy = target ? delta(f.y, target.y, H) : 0, d = Math.hypot(dx, dy) || 1
    f.call -= dt
    if (f.call <= 0 && this.foes.filter(o => o.type !== 'bolt').length < 4 + this.level) { f.call = (f.type === 'umbra' ? 10 : 8) / speed; this.spawnFoe(f.type === 'toad' ? 'hopper' : 'moth') }
    if (f.type === 'umbra') return this.stepUmbra(f, dt, target, speed)
    if (f.type === 'toad') {
      const hw = 30, hh = 28
      if (f.mood === 'leap') { // a great bound, clean through the brickwork, to where someone stood
        const l = f.leap, k = Math.min(1, (l.t += dt * speed) / 1.15)
        f.x = mod(l.x + l.dx * k, W); f.y = mod(l.y + l.dy * k - Math.sin(k * Math.PI) * 190, H); f.vy = k < 0.5 ? -1 : 1
        if (k < 1) return
        f.mood = 'drift'; f.vx = f.vy = 0; f.wait = 1.6 / speed; f.air = 1
        this.slam(f, hh)
        return
      }
      f.vy = Math.min(800, f.vy + 1500 * dt); f.wait -= dt
      const grounded = f.vy >= 0 && boxHits(this.solid, f.x, f.y + 2, hw, hh)
      if (grounded) {
        if (f.air > 0.3) this.slam(f, hh)
        f.air = 0; f.vx *= 0.8
        if (f.wait <= 0 && target && (f.hops = (f.hops || 0) + 1) % 3 === 0) {
          f.mood = 'leap'; f.leap = { t: 0, x: f.x, y: f.y, dx, dy: delta(f.y, target.y + PH / 2 - hh - 1, H) }
          this.emit('warn', { x: target.x, y: target.y })
        } else if (f.wait <= 0) { f.wait = 2.2 / speed; f.vy = -(dy < -60 ? 820 : 620); f.vx = Math.sign(dx || 1) * Math.min(260, Math.abs(dx) * 1.1) * speed }
      } else f.air = (f.air || 0) + dt
      const hit = move(this.solid, f, f.vx * dt, f.vy * dt, hw, hh)
      if (hit.x) f.vx = -f.vx
      if (hit.y) f.vy = 0
      return
    }
    // the queen floats through stone: drift, gather herself, dive
    f.wait -= dt
    if (f.mood === 'drift') {
      const tx = W / 2 + Math.sin(f.age * 0.5) * 430, ty = 170 + Math.sin(f.age * 1.1) * 90
      f.vx += (delta(f.x, mod(tx, W), W) * 1.4 - f.vx) * Math.min(1, 2 * dt); f.vy += (delta(f.y, ty, H) * 1.4 - f.vy) * Math.min(1, 2 * dt)
      if (f.wait <= 0 && target) { f.mood = 'gather'; f.wait = [1.1, 0.8, 0.6][this.level]; this.emit('warn', { x: f.x, y: f.y }) }
    } else if (f.mood === 'gather') {
      f.vx *= 1 - Math.min(1, 6 * dt); f.vy *= 1 - Math.min(1, 6 * dt)
      if (f.wait <= 0) { f.mood = 'dive'; f.wait = 0.9; f.vx = (dx / d) * 520 * speed; f.vy = (dy / d) * 520 * speed }
    } else if (f.wait <= 0) { f.mood = 'drift'; f.wait = 3.2 / speed }
    f.x = mod(f.x + f.vx * dt, W); f.y = mod(f.y + f.vy * dt, H)
  }

  /** The unlit moon: drifts, then either throws a ring of sparks with one gap in it, or goes out and comes back somewhere else. */
  stepUmbra(f, dt, target, speed) {
    const rage = f.hp <= f.max / 2
    f.wait -= dt; f.spin += dt * (rage ? 1.6 : 1)
    if (f.mood === 'drift') {
      const tx = W / 2 + Math.sin(f.age * 0.4) * 380, ty = 210 + Math.sin(f.age * 0.9) * 110
      f.vx += (delta(f.x, mod(tx, W), W) * 1.2 - f.vx) * Math.min(1, 2 * dt); f.vy += (delta(f.y, ty, H) * 1.2 - f.vy) * Math.min(1, 2 * dt)
      if (f.wait <= 0 && target) { f.mood = 'gather'; f.wait = [1.25, 0.9, 0.7][this.level]; f.cast++; this.emit('warn', { x: f.x, y: f.y }) }
    } else if (f.mood === 'gather') {
      f.vx *= 1 - Math.min(1, 6 * dt); f.vy *= 1 - Math.min(1, 6 * dt)
      if (f.wait <= 0 && f.cast % 3 === 0) {
        // goes dark: nothing can touch it, and it can touch nothing
        f.mood = 'eclipse'; f.wait = 1.5; f.ghost = true
        f.to = { x: mod(f.x + W / 2 + (this.random() - 0.5) * 300, W), y: 130 + this.random() * 220 }
        this.emit('eclipse', { x: f.x, y: f.y })
      } else if (f.wait <= 0) {
        const n = [7, 9, 11][this.level] + (rage ? 2 : 0), gap = Math.floor(this.random() * n)
        const aim = target ? Math.atan2(delta(f.y, target.y, H), delta(f.x, target.x, W)) : 0
        // the gap opens toward whoever it is looking at on Fun, and anywhere at all on Brutal
        const turn = this.level === 0 ? aim - (gap + 0.5) * (Math.PI * 2 / n) : this.random() * 6.28
        for (let i = 0; i < n; i++) {
          if (i === gap || (this.level < 2 && i === (gap + 1) % n)) continue
          const a = turn + i * (Math.PI * 2 / n)
          this.spawnBolt(f.x + Math.cos(a) * (f.r + 6), f.y + Math.sin(a) * (f.r + 6), a, 235 * speed)
        }
        this.emit('ringburst', { x: f.x, y: f.y })
        f.mood = 'drift'; f.wait = (rage ? 2.3 : 3.3) / speed
      }
    } else { // eclipse
      const before = f.wait > 0.75
      if (before && f.wait - dt <= 0.75) { f.x = f.to.x; f.y = f.to.y; f.vx = f.vy = 0; this.emit('eclipse', { x: f.x, y: f.y }) }
      f.fade = Math.abs(f.wait - 0.75) / 0.75 // 1 lit, 0 gone
      if (f.wait <= 0) { f.mood = 'drift'; f.ghost = false; f.fade = 1; f.wait = (rage ? 1.2 : 2) / speed }
      return
    }
    f.x = mod(f.x + f.vx * dt, W); f.y = mod(f.y + f.vy * dt, H)
  }

  /** The toad lands: anyone standing close is caught by the shock. */
  slam(f, hh) {
    this.emit('slam', { x: f.x, y: f.y + hh })
    for (const p of this.players) if (p.alive && p.ground && p.dash <= 0 && dist(f.x, f.y, p.x, p.y) < 110) this.hurt(p, null, 'dark')
  }

  stepFoe(f, dt) {
    f.age += dt
    if (f.type === 'target') {
      f.x = mod(f.ax + Math.sin(f.age * 0.9 + f.wait) * f.drift, W); f.y = mod(f.ay + Math.sin(f.age * 1.7 + f.wait * 2) * f.drift * 0.35, H)
      return
    }
    if (f.type === 'bolt') {
      f.life += dt
      f.x = mod(f.x + f.vx * dt, W); f.y = mod(f.y + f.vy * dt, H)
      const inStone = solidAt(this.solid, f.x, f.y)
      if (!inStone) f.free = true // one loosed from inside the brickwork has to get out first
      if ((inStone && f.free) || f.life > 4.5) { f.gone = true; this.emit('fizz', { x: f.x, y: f.y }); return }
    } else
    if (f.age < 0.9) return // still forming
    let target = null, near = 1e9
    for (const p of this.players) if (p.alive) { const d = dist(f.x, f.y, p.x, p.y); if (d < near) { near = d; target = p } }
    const speed = [0.8, 1, 1.25][this.level] * this.pace
    const dx = target ? delta(f.x, target.x, W) : 0, dy = target ? delta(f.y, target.y, H) : 0, d = Math.hypot(dx, dy) || 1
    if (f.type === 'bolt') { /* moved above */ }
    else if (f.max) this.stepBoss(f, dt, target)
    else if (f.type === 'shell') {
      // a hooded walker: plods after the nearest light and is slow to turn round
      f.wait -= dt
      if (f.wait <= 0) { f.wait = 1.1 / speed; f.face = Math.sign(dx) || f.face }
      f.vy = Math.min(700, f.vy + 1500 * dt)
      f.vx = f.face * 62 * speed
      const grounded = boxHits(this.solid, f.x, f.y + 2, 13, 14)
      const hit = move(this.solid, f, f.vx * dt, f.vy * dt, 13, 14)
      if (hit.x && grounded) f.vy = -540 // steps up over a block
      if (hit.y) f.vy = 0
    } else if (f.type === 'spitter') {
      // hangs back at a distance and spits a spark, with a red glow as warning
      const want = d > 330 ? 1 : d < 210 ? -1 : 0, top = 80 * speed
      const wob = Math.sin(f.age * 2 + f.id) * 55
      f.vx += ((dx / d) * top * want - (dy / d) * wob - f.vx) * Math.min(1, 2.5 * dt)
      f.vy += ((dy / d) * top * want + (dx / d) * wob - f.vy) * Math.min(1, 2.5 * dt)
      f.x = mod(f.x + f.vx * dt, W); f.y = mod(f.y + f.vy * dt, H)
      if (f.tell > 0) {
        if ((f.tell -= dt) <= 0 && target) { this.spawnBolt(f.x, f.y, Math.atan2(dy, dx), 240 * speed); this.emit('spit', { x: f.x, y: f.y }) }
      } else if ((f.wait -= dt) <= 0 && target && d < 560) { f.tell = 0.7; f.wait = 3.4 / speed; this.emit('tell', { x: f.x, y: f.y }) }
    } else if (f.type === 'hopper') {
      f.vy = Math.min(700, f.vy + 1500 * dt)
      const grounded = boxHits(this.solid, f.x, f.y + 2, 12, 14)
      f.wait -= dt
      if (grounded) { f.vx *= 0.8; if (f.wait <= 0) { f.wait = 1.4 / speed; f.vy = -(dy < -40 ? 640 : 460); f.vx = Math.sign(dx || 1) * 170 * speed } }
      const hit = move(this.solid, f, f.vx * dt, f.vy * dt, 12, 14)
      if (hit.x) f.vx = -f.vx
      if (hit.y) f.vy = 0
    } else {
      // flyers drift through stone
      const top = (f.type === 'hunter' ? 100 + Math.min(120, f.age * 6) : f.type === 'brute' ? 55 : 85) * speed
      const wob = Math.sin(f.age * 3 + f.id) * 40
      f.vx += ((dx / d) * top - (dy / d) * wob - f.vx) * Math.min(1, 2.5 * dt)
      f.vy += ((dy / d) * top + (dx / d) * wob - f.vy) * Math.min(1, 2.5 * dt)
      f.x = mod(f.x + f.vx * dt, W); f.y = mod(f.y + f.vy * dt, H)
    }
    for (const p of this.players) {
      if (!p.alive || f.gone || f.ghost) continue
      const ox = Math.abs(delta(f.x, p.x, W)), oy = delta(p.y, f.y, H)
      if (ox > f.r + PW / 2 - 3 || Math.abs(oy) > f.r + PH / 2 - 3) continue
      if (p.dash > 0) continue
      if (p.vy > 120 && oy > PH * 0.35) { p.vy = -560; this.killFoe(f, p.seat) }
      else if (f.type !== 'target') { this.hurt(p, null, 'dark'); if (f.type === 'bolt') f.gone = true }
    }
  }

  killFoe(f, by) {
    if (f.gone || f.guard > 0 || f.ghost) return
    if (f.max) f.guard = 0.3 // a boss can't be hit twice at once
    f.hp--
    this.emit('foehit', { x: f.x, y: f.y, dead: f.hp <= 0, kind: f.type })
    if (f.hp > 0) return
    f.gone = true
    if (by != null && this.players[by] && f.type !== 'bolt') this.players[by].kills++
    if (f.max) for (const o of this.foes) if (o !== f) { o.gone = true; this.emit('foehit', { x: o.x, y: o.y, dead: true, kind: o.type }) }
    this.score += f.max ? 500 : ({ brute: 50, shell: 25, spitter: 20, hopper: 15, bolt: 0 })[f.type] ?? 10
  }

  stepDuel(dt) {
    if (this.ended) return
    const alive = this.players.filter(p => p.alive)
    const teams = new Set(alive.map(p => p.team))
    this.hunterIn -= dt
    if (this.hunterIn <= 0 && teams.size > 1) { this.hunterIn = 9; this.spawnFoe('hunter'); this.emit('toll', {}) }
    if (teams.size > 1) return
    this.over += dt
    if (this.over < 1.3) return
    this.ended = true
    this.winner = alive.length ? alive[0].team : null
    if (this.winner != null) for (const p of this.players) if (p.team === this.winner) this.scores[p.seat]++
    this.emit('round', { winner: this.winner })
  }

  stepVigil(dt) {
    if (this.ended) return
    for (const p of this.players) {
      if (p.alive || p.respawn <= 0) continue
      p.respawn -= dt
      if (p.respawn > 0) continue
      const spot = [...this.spawns].sort((a, b) => Math.min(...this.foes.map(f => dist(f.x, f.y, b.x, b.y)), 999) - Math.min(...this.foes.map(f => dist(f.x, f.y, a.x, a.y)), 999))[0]
      this.place(p, spot); p.safe = 2
      this.emit('return', { x: p.x, y: p.y, seat: p.seat })
    }
    if (this.players.every(p => !p.alive && p.respawn <= 0)) {
      this.over += dt
      if (this.over > 1.4) { this.ended = true; this.emit('dusk', {}) }
      return
    }
    const q = this.quest
    if (q?.type === 'targets') {
      if (!this.foes.length) return this.win()
      return this.restock(dt, 2)
    }
    if (q?.type === 'boss') {
      if (!this.boss) { if ((this.bossIn -= dt) <= 0) this.spawnBoss(q.boss) }
      else if (this.boss.gone) return this.win()
      return this.restock(dt, 2.5)
    }
    this.waveAge = (this.waveAge || 0) + dt
    // a hopper stuck where no one can follow takes wing
    if (this.waveAge > 35) for (const f of this.foes) if (f.type === 'hopper') f.type = 'moth'; else if (f.type === 'shell' && this.waveAge > 50) { f.type = 'moth'; this.emit('foehit', { x: f.x, y: f.y, dead: false, kind: 'shell' }) }
    if (q && this.ward && this.wave !== this.warded) { this.warded = this.wave; for (const p of this.players) if (p.alive) p.ward = true }
    if (this.foes.length === 0) {
      if (q?.waves && this.wave >= q.waves) return this.win()
      if (this.waveIn == null) {
        this.waveIn = 2.6
        if (this.wave > 0) { this.score += this.wave * 20; this.emit('cleared', { wave: this.wave }) }
      }
      this.waveIn -= dt
      if (this.waveIn <= 0) this.startWave()
    }
    this.restock(dt, 4)
  }

  // nobody can finish with no arrows in hand: fresh ones drift down
  restock(dt, after) {
    const starved = this.players.some(p => p.alive) && this.players.every(p => !p.arrows.length)
    this.dry = starved ? (this.dry || 0) + dt : 0
    if (this.dry > after) { this.dry = 0; const p = this.players.find(p => p.alive); p.arrows.push('plain', 'plain'); this.emit('pickup', { x: p.x, y: p.y, seat: p.seat }) }
  }

  win() {
    this.ended = true
    this.emit('victory', {})
  }

  startWave() {
    this.waveIn = null
    this.waveAge = 0
    this.wave++
    const n = this.wave, extra = this.players.length - 1
    const gentle = this.pace < 1
    const script = this.quest?.script?.[n - 1]
    if (script) for (const [type, count] of script) for (let i = 0; i < count; i++) this.spawnFoe(type)
    else this.spawnWave(n, extra, gentle)
    if (n > 1 && n % 4 === 1 && this.lives < 9) this.lives++
    for (const p of this.players) if (p.alive) while (p.arrows.length < START_ARROWS) p.arrows.push('plain')
    this.emit('wave', { wave: n })
  }

  spawnWave(n, extra, gentle) {
    const moths = gentle ? 2 + Math.floor(n / 2) : 2 + Math.floor(n * 0.8) + extra
    for (let i = 0; i < Math.min(moths, 10); i++) this.spawnFoe('moth')
    if (n >= 3) for (let i = 0; i < Math.min(1 + Math.floor((n - 3) / (gentle ? 3 : 2)), 5); i++) this.spawnFoe('hopper')
    if (n % 5 === 0) for (let i = 0; i < n / 5 && i < 3; i++) this.spawnFoe('brute')
    if (this.quest) return
    // night watch grows stranger the longer it lasts
    if (n >= 4) for (let i = 0; i < Math.min(Math.floor((n - 1) / 3), 3); i++) this.spawnFoe('spitter')
    if (n >= 6) for (let i = 0; i < Math.min(Math.floor((n - 3) / 3), 3); i++) this.spawnFoe('shell')
  }
}
