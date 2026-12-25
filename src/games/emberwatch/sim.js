// The rules of a watch: foes, towers, shots, money. No DOM or sound; it reports events for the view to show.
import { COLS, ROWS, TOWERS, FOES, RULES, MAPS, towerStats, kindleCost, makeWave, hpScale, FOX_LEVELS, foxStats } from './data.js'

function buildPath(points) {
  const segs = []; let length = 0
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1], [bx, by] = points[i], len = Math.hypot(bx - ax, by - ay)
    segs.push({ ax: ax + 0.5, ay: ay + 0.5, dx: (bx - ax) / len, dy: (by - ay) / len, len, start: length }); length += len
  }
  return { segs, length, points }
}
export function pathAt(p, d) {
  let s = p.segs[0]
  for (const seg of p.segs) { if (d >= seg.start) s = seg; else break }
  const k = d - s.start
  return { x: s.ax + s.dx * k, y: s.ay + s.dy * k, dx: s.dx, dy: s.dy }
}
export function pathCells(map) {
  const set = new Set()
  for (const pts of map.paths) for (let i = 1; i < pts.length; i++) {
    let [x, y] = pts[i - 1]; const [bx, by] = pts[i]
    for (;;) { set.add(x + ',' + y); if (x === bx && y === by) break; x += Math.sign(bx - x); y += Math.sign(by - y) }
  }
  return set
}

export const TARGETS = ['First', 'Strong', 'Close', 'Last']

export class Watch {
  /** run: a saved checkpoint, or { map, d } for a fresh watch. */
  constructor(run, perks = {}) {
    this.map = MAPS.find(m => m.id === run.map) || MAPS[0]
    this.d = run.d || 0
    this.rule = run.rule || RULES[this.d] // the game passes one that follows the difficulty setting
    this.perks = perks
    this.paths = this.map.paths.map(buildPath)
    const end = this.map.paths[0][this.map.paths[0].length - 1]
    this.hearth = { x: end[0] + 0.5, y: end[1] + 0.5 }
    this.road = pathCells(this.map)
    this.rocks = new Set([...this.map.rocks, ...(this.map.water || [])].map(r => r.join(',')))
    this.maxWarmth = this.rule.warmth + 3 * (perks.stones || 0)
    this.warmth = run.warmth ?? this.maxWarmth
    this.embers = run.embers ?? this.rule.embers + 40 * (perks.kindling || 0)
    this.wave = run.wave || 0         // waves started
    this.endless = !!run.endless
    this.towers = []
    for (const [type, x, y, level, spec, mode, spent, kills] of run.towers || []) if (TOWERS[type]) { const t = this.newTower(type, x, y, level, spec, mode, spent); t.kills = kills || 0; this.towers.push(t) }
    const f = run.fox || [this.hearth.x - 1, this.hearth.y, FOX_LEVELS[Math.min(4, perks.den || 0)]]
    this.fox = { x: f[0], y: f[1], px: f[0], py: f[1], tx: f[0], ty: f[1], xp: f[2], wait: 0, kick: 0, face: -1, moving: false }
    this.felled = run.felled || 0
    this.rekindled = !!run.rekindled
    this.refresh()
    this.foes = []; this.shots = []; this.queue = []; this.events = []
    this.clock = 0; this.waveClock = 0; this.countdown = null // a new or resumed watch waits for you
    this.flareWait = run.flareWait || 0
    this.over = null                  // 'won' | 'lost'
    this.cleared = this.wave          // waves fully beaten
    this.seen = new Set(run.seen || [])
    this.nextId = 1
  }

  get total() { return this.rule.waves }
  get busy() { return this.queue.length > 0 || this.foes.length > 0 }

  checkpoint() {
    return { map: this.map.id, d: this.d, warmth: this.warmth, embers: Math.floor(this.embers), wave: this.cleared, endless: this.endless, flareWait: Math.round(this.flareWait), seen: [...this.seen], felled: this.felled, rekindled: this.rekindled,
      fox: [+this.fox.tx.toFixed(2), +this.fox.ty.toFixed(2), this.fox.xp],
      towers: this.towers.map(t => [t.type, t.x, t.y, t.level, t.spec, t.mode, t.spent, t.kills]) }
  }

  newTower(type, x, y, level = 1, spec = null, mode = 0, spent = TOWERS[type].cost) {
    return { id: 0, type, x, y, cx: x + 0.5, cy: y + 0.5, level, spec, mode, spent, s: towerStats(type, level, spec), wait: 0.2, count: 0, angle: -Math.PI / 2, kick: 0, born: 0, kills: 0, chill: 0, lit: false }
  }
  /** Works out every tower's numbers again, with the lift of the best Lantern Post that reaches it. */
  refresh() {
    const lamps = this.towers.filter(t => t.type === 'lantern').map(t => ({ t, s: towerStats(t.type, t.level, t.spec) }))
    for (const t of this.towers) {
      const s = t.s = towerStats(t.type, t.level, t.spec)
      let rate = 0, reach = 0, dmg = 0; t.lit = t.type === 'lantern'
      for (const l of lamps) if (l.t !== t && Math.hypot(l.t.cx - t.cx, l.t.cy - t.cy) <= l.s.range + 0.01) { t.lit = true; rate = Math.max(rate, l.s.lift[0]); reach = Math.max(reach, l.s.lift[1]); dmg = Math.max(dmg, l.s.lift[2]) }
      if (t.type === 'lantern' || !s.cd) continue
      s.cd *= 1 - rate; s.range *= 1 + reach; s.dmg *= 1 + dmg; s.burn *= 1 + dmg
      if (t.lit) t.chill = 0
    }
  }
  towerAt(x, y) { return this.towers.find(t => t.x === x && t.y === y) }
  canBuild(x, y) { return x >= 0 && y >= 0 && x < COLS && y < ROWS && !this.road.has(x + ',' + y) && !this.rocks.has(x + ',' + y) && !this.towerAt(x, y) }
  build(type, x, y) {
    const t = TOWERS[type]
    if (this.over || !this.canBuild(x, y) || this.embers < t.cost) return false
    this.embers -= t.cost
    const tw = this.newTower(type, x, y); tw.born = 1
    this.towers.push(tw); this.refresh(); this.events.push({ k: 'build', x: tw.cx, y: tw.cy, color: t.color })
    return tw
  }
  /** What the next step up costs: a number for levels 2 and 3, or the two final forms. */
  nextUpgrade(t) { return t.level < 3 ? { cost: TOWERS[t.type].up[t.level - 1] } : t.level === 3 ? { specs: TOWERS[t.type].specs } : t.level === 4 && t.spec ? { cost: kindleCost(TOWERS[t.type].specs.find(p => p.id === t.spec)), kindle: true } : null }
  upgrade(t, which = 0) {
    const n = this.nextUpgrade(t)
    if (!n || this.over) return false
    const spec = n.specs ? n.specs[which] : null, cost = spec ? spec.cost : n.cost
    if (this.embers < cost) return false
    this.embers -= cost; t.spent += cost; t.level++; if (spec) t.spec = spec.id
    this.refresh(); t.born = 1
    this.events.push({ k: 'upgrade', x: t.cx, y: t.cy, color: TOWERS[t.type].color })
    return true
  }
  value(t) { return Math.floor(t.spent * this.rule.refund) }
  sell(t) {
    const i = this.towers.indexOf(t)
    if (i < 0 || this.over) return
    this.towers.splice(i, 1); this.embers += this.value(t); this.refresh()
    this.events.push({ k: 'sell', x: t.cx, y: t.cy })
  }

  /** Start the next wave. Calling it early pays for the seconds skipped. */
  callWave() {
    if (this.over || this.queue.length || (this.wave >= this.total && !this.endless)) return false
    if (this.countdown > 0 && this.wave) this.embers += this.earlyPay()
    if (this.busy) this.harvest() // the overlapping wave still pays its hives
    this.wave++
    this.queue = makeWave(this.wave, this.map, this.rule)
    this.waveClock = 0; this.countdown = null
    for (const q of this.queue) if (FOES[q.type].tip && !this.seen.has(q.type)) { this.seen.add(q.type); this.events.push({ k: 'tip', text: FOES[q.type].tip }) }
    const boss = this.queue.find(q => FOES[q.type].boss)
    this.events.push({ k: 'wave', n: this.wave, boss: !!boss, name: boss && FOES[boss.type].name })
    return true
  }

  earlyPay() { return this.countdown > 0 ? Math.round(this.countdown * 2 * (1 + 0.5 * (this.perks.horn || 0))) : 0 }

  harvest() {
    let sum = 0
    for (const t of this.towers) if (t.s.income) { const got = Math.round(t.s.income * (1 + 0.12 * (this.perks.honey || 0))); sum += got; this.events.push({ k: 'honey', x: t.cx, y: t.cy, n: got }) }
    this.embers += sum
  }

  spawn(type, path, d = 0) {
    const f = FOES[type]
    const hp = f.hp * hpScale(this.wave) * this.rule.hp * this.map.hp * (f.boss ? 1 + this.wave / 30 : 1)
    const e = { id: this.nextId++, type, f, path, d, hp, max: hp, x: 0, y: 0, px: 0, py: 0, slow: 0, slowFor: 0, stun: 0, burn: 0, burnFor: 0, expose: 1, exposeFor: 0, armor: f.armor || 0, shield: f.shield || 0, seenFor: 0, flash: 0, spawnT: 0, spawned: 0, dead: false, phase: this.nextId * 1.7, under: false, pulled: 0, diveT: 0, cast: 2, stage: 0, hasted: false }
    if (f.fly) { // straight from where its path enters to the hearth
      const s = this.paths[path].segs[0]
      e.sx = Math.max(-0.5, Math.min(COLS + 0.5, s.ax)); e.sy = Math.max(-0.5, Math.min(ROWS + 0.5, s.ay))
      e.len = Math.hypot(this.hearth.x - e.sx, this.hearth.y - e.sy)
    } else e.len = this.paths[path].length
    this.place(e); e.px = e.x; e.py = e.y
    this.foes.push(e)
    return e
  }
  place(e) {
    if (e.f.fly) { const k = e.d / e.len, w = Math.sin(e.d * 2.2 + e.phase) * 0.22 * Math.min(1, (e.len - e.d)); e.x = e.sx + (this.hearth.x - e.sx) * k - (this.hearth.y - e.sy) / e.len * w; e.y = e.sy + (this.hearth.y - e.sy) * k + (this.hearth.x - e.sx) / e.len * w; return }
    const p = pathAt(this.paths[e.path], e.d), w = Math.sin(e.phase) * 0.16
    e.x = p.x - p.dy * w; e.y = p.y + p.dx * w
  }

  visible(e) { return !e.f.hidden || e.seenFor > 0 }

  /** Brings a tunnelling foe to the surface for a while. */
  dig(e, time) { if (e.f.dive) { e.pulled = Math.max(e.pulled, time); if (e.under) { e.under = false; this.events.push({ k: 'surface', x: e.x, y: e.y }) } } }

  hurt(e, dmg, { pierce = false, quiet = false, by = null, crack = 1 } = {}) {
    if (e.dead || e.under) return
    if (e.shield > 0) { // the ice shell takes whole hits, however big; burning does nothing to it
      if (quiet) return
      e.shield = Math.max(0, e.shield - crack); e.flash = 0.1
      this.events.push({ k: e.shield ? 'chip' : 'crack', x: e.x, y: e.y })
      return
    }
    if (!pierce && e.armor) dmg = Math.max(dmg * 0.2, dmg - e.armor)
    if (!quiet && e.burnFor > 0 && e.slow > 0) dmg *= 1.2 // fire on frozen things: thermal shock
    e.hp -= dmg * e.expose
    if (!quiet) e.flash = 0.1
    if (by) e.lastBy = by
    if (e.hp <= 0) return this.kill(e)
    // The Hush falters in thirds: a new shell of ice, a guard out of the snow, and a cold breath over the towers near it.
    if (e.f.phases) {
      const stage = Math.floor((1 - e.hp / e.max) * e.f.phases)
      if (stage > e.stage) {
        e.stage = stage; e.shield = 10
        for (let i = 0; i < 6; i++) this.spawn(i % 2 ? 'shell' : 'veil', e.path, Math.max(0, e.d - 0.4 - i * 0.3))
        for (const t of this.towers) if (!t.lit && t.s.cd && Math.hypot(t.cx - e.x, t.cy - e.y) < 3.2) t.chill = 4
        this.events.push({ k: 'hush', x: e.x, y: e.y, n: stage })
      }
    }
  }
  kill(e) {
    e.dead = true
    const pay = Math.round(e.f.pay * this.rule.pay), fox = this.fox
    this.embers += pay; this.felled++
    if (e.lastBy && e.lastBy !== fox) e.lastBy.kills++
    // Cinder learns from anything that falls to it or beside it.
    if (e.lastBy === fox || Math.hypot(e.x - fox.x, e.y - fox.y) < 1.6) {
      const before = this.foxLevel; fox.xp += e.f.boss ? 10 : 1
      if (this.foxLevel > before) this.events.push({ k: 'level', x: fox.x, y: fox.y, n: this.foxLevel })
    }
    this.events.push({ k: 'die', x: e.x, y: e.y, color: e.f.color, size: e.f.size, pay, boss: !!e.f.boss })
    if (e.f.split) for (let i = 0; i < e.f.split; i++) { const m = this.spawn('mote', e.path, Math.max(0, e.d - i * 0.22)); m.hp = m.max = m.max * 0.7 }
  }

  get foxLevel() { let n = 1; while (n < FOX_LEVELS.length && this.fox.xp >= FOX_LEVELS[n]) n++; return n }
  sendFox(x, y) {
    if (this.over) return false
    this.fox.tx = Math.max(0.3, Math.min(COLS - 0.3, x)); this.fox.ty = Math.max(0.3, Math.min(ROWS - 0.3, y))
    this.events.push({ k: 'send', x: this.fox.tx, y: this.fox.ty })
    return true
  }
  stepFox(dt) {
    const o = this.fox
    o.px = o.x; o.py = o.y
    if (o.kick > 0) o.kick = Math.max(0, o.kick - dt * 4)
    const dx = o.tx - o.x, dy = o.ty - o.y, d = Math.hypot(dx, dy), go = 4.2 * dt
    o.moving = d > 0.02
    if (d <= go) { o.x = o.tx; o.y = o.ty } else { o.x += dx / d * go; o.y += dy / d * go; if (Math.abs(dx) > 0.05) o.face = Math.sign(dx) }
    if (o.wait > 0) { o.wait -= dt; return }
    if (o.moving) return
    const s = foxStats(this.foxLevel)
    // Cinder keeps the towers beside it from freezing.
    for (const t of this.towers) if (t.chill > 0 && Math.hypot(t.cx - o.x, t.cy - o.y) < 1.6) { t.chill = 0; this.events.push({ k: 'thaw', x: t.cx, y: t.cy }) }
    const near = this.foes.filter(e => !e.dead && Math.hypot(e.x - o.x, e.y - o.y) <= s.range + e.f.size * 0.5).sort((a, b) => b.d / b.len - a.d / a.len).slice(0, s.bites)
    if (!near.length) return
    o.wait = s.cd; o.kick = 1; o.face = near[0].x >= o.x ? 1 : -1
    for (const e of near) {
      e.seenFor = Math.max(e.seenFor, 1); this.dig(e, 2)
      this.events.push({ k: 'swipe', x: e.x, y: e.y })
      this.hurt(e, s.dmg * (1 + this.wave * 0.07), { by: o, crack: 2 })
    }
    this.foes = this.foes.filter(e => !e.dead)
  }

  /** What the next wave brings: [[type, count]]. Null once there are no more. */
  preview() {
    if (this.wave >= this.total && !this.endless) return null
    const n = {}
    for (const q of makeWave(this.wave + 1, this.map, this.rule)) n[q.type] = (n[q.type] || 0) + 1
    return Object.entries(n)
  }

  flarePower() { const l = this.perks.flare || 0; return { radius: 1.6 + 0.15 * l, dmg: (60 + 30 * l) * (1 + this.wave * 0.12), wait: 34 - 4 * l } }
  flare(x, y) {
    if (this.over || this.flareWait > 0) return false
    const p = this.flarePower()
    this.flareWait = p.wait
    this.events.push({ k: 'flare', x, y, r: p.radius })
    for (const e of [...this.foes]) if (Math.hypot(e.x - x, e.y - y) < p.radius + e.f.size) { e.seenFor = 4; e.stun = e.f.boss ? 0.3 : 0.8; e.shield = 0; this.dig(e, 4); this.push(e, 0.5); this.hurt(e, p.dmg, { pierce: true }) }
    this.foes = this.foes.filter(e => !e.dead)
    return true
  }

  /** Knocks a walker back down its trail. Titans and flyers don't budge. */
  push(e, by) { if (!e.f.boss && !e.f.fly && !e.dead) { e.d = Math.max(0, e.d - by); this.place(e) } }

  step(dt) {
    if (this.over) return
    this.clock += dt
    if (this.flareWait > 0) this.flareWait = Math.max(0, this.flareWait - dt)
    if (this.queue.length) {
      this.waveClock += dt
      while (this.queue.length && this.queue[0].at <= this.waveClock) { const q = this.queue.shift(); this.spawn(q.type, q.path) }
    }
    this.moveFoes(dt)
    if (this.over) return
    this.stepFox(dt)
    this.aim(dt)
    this.fly(dt)
    this.foes = this.foes.filter(e => !e.dead)
    if (!this.busy && this.cleared < this.wave) {
      this.cleared = this.wave
      const bonus = 20 + this.wave * 3
      this.embers += bonus
      this.harvest()
      if (this.wave >= this.total && !this.endless) { this.over = 'won'; this.events.push({ k: 'won' }) } else { this.countdown = this.rule.gap; this.events.push({ k: 'clear', n: this.wave, bonus }) }
    }
    if (this.countdown !== null && !this.busy) { this.countdown -= dt; if (this.countdown <= 0) this.callWave() }
  }

  moveFoes(dt) {
    const heralds = this.foes.filter(e => e.f.haste)
    for (const e of this.foes) {
      e.px = e.x; e.py = e.y
      if (e.pulled > 0) e.pulled -= dt
      if (e.f.dive) { e.diveT += dt; const under = e.pulled <= 0 && e.stun <= 0 && e.diveT % (e.f.dive[0] + e.f.dive[1]) > e.f.dive[0]; if (under !== e.under) { e.under = under; this.events.push({ k: under ? 'dive' : 'surface', x: e.x, y: e.y }) } }
      if (e.f.chill && (e.cast += dt) > 4.5) {
        let best = null, bd = 2.3
        for (const t of this.towers) { const d = Math.hypot(t.cx - e.x, t.cy - e.y); if (d < bd && t.s.cd && !t.lit && t.chill <= 0) { bd = d; best = t } }
        if (best) { e.cast = 0; best.chill = e.f.chill; this.events.push({ k: 'chill', x: best.cx, y: best.cy, from: [e.x, e.y] }) }
      }
      e.hasted = !e.f.haste && heralds.some(h => Math.hypot(h.x - e.x, h.y - e.y) < 1.5)
      if (e.flash > 0) e.flash -= dt
      if (e.seenFor > 0) e.seenFor -= dt
      if (e.exposeFor > 0 && (e.exposeFor -= dt) <= 0) e.expose = 1
      if (e.slowFor > 0 && (e.slowFor -= dt) <= 0) e.slow = 0
      if (e.burnFor > 0) { e.burnFor -= dt; this.hurt(e, e.burn * dt, { pierce: true, quiet: true }); if (e.dead) continue }
      e.spawnT += dt
      if (e.f.heal) for (const o of this.foes) if (o !== e && !o.dead && Math.hypot(o.x - e.x, o.y - e.y) < 1.3) o.hp = Math.min(o.max, o.hp + o.max * e.f.heal * dt * (o.f.boss ? 0.15 : 1))
      if (e.f.boss && this.rule.titanSpawns && e.spawnT > 6 && e.spawned < 5) { e.spawnT = 0; e.spawned++; for (let i = 0; i < 2; i++) this.spawn('mote', e.path, Math.max(0, e.d - 0.3 * i)) }
      if (e.stun > 0) { e.stun -= dt; continue }
      const rage = e.f.boss && this.rule.titanRage && e.hp < e.max / 2 ? 1.5 : 1
      e.d += e.f.speed * this.rule.speed * rage * (e.hasted ? 1 + heralds[0].f.haste : 1) * (1 - e.slow * (e.f.boss ? 0.5 : 1)) * dt
      this.place(e)
      // hidden ones are only noticed by a tower right beside them
      if (e.f.hidden && this.towers.some(t => t.s.cd && Math.hypot(e.x - t.cx, e.y - t.cy) < 1.35)) e.seenFor = Math.max(e.seenFor, 0.2)
      if (e.d >= e.len) {
        e.dead = true
        this.warmth = Math.max(0, this.warmth - e.f.warmth)
        this.events.push({ k: 'leak', x: e.x, y: e.y, n: e.f.warmth })
        if (!this.warmth && this.perks.coals && !this.rekindled && !e.f.phases) { this.rekindled = true; this.warmth = 3 * this.perks.coals; this.events.push({ k: 'rekindle', x: this.hearth.x, y: this.hearth.y }) }
        if (!this.warmth) { this.over = 'lost'; this.events.push({ k: 'lost' }); return }
      }
    }
    this.foes = this.foes.filter(e => !e.dead)
  }

  pick(t, list, n) {
    const score = [e => e.len - e.d, e => -e.hp, e => Math.hypot(e.x - t.cx, e.y - t.cy), e => e.d - e.len][t.mode]
    return list.sort((a, b) => score(a) - score(b)).slice(0, n)
  }

  aim(dt) {
    for (const t of this.towers) {
      const s = t.s
      if (t.kick > 0) t.kick = Math.max(0, t.kick - dt * 4)
      if (t.born > 0) t.born = Math.max(0, t.born - dt * 2)
      if (t.chill > 0) t.chill = Math.max(0, t.chill - dt)
      if (!s.cd) continue
      if (t.wait > 0) { t.wait -= dt * (t.chill > 0 ? 0.35 : 1); continue }
      const wide = t.type === 'bell' || t.type === 'lantern'
      const near = this.foes.filter(e => !e.dead && !(s.ground && e.f.fly) && Math.hypot(e.x - t.cx, e.y - t.cy) <= s.range + e.f.size * 0.6 && (wide || ((s.sees || this.visible(e)) && !e.under)))
      if (!near.length) continue
      t.wait = s.cd; t.kick = 1; t.count++
      if (t.type === 'lantern') { // the Vigil Flame: its light itself burns
        this.events.push({ k: 'glow', x: t.cx, y: t.cy, r: s.range })
        for (const e of near) { e.seenFor = Math.max(e.seenFor, s.cd + 0.4); e.burn = Math.max(e.burnFor > 0 ? e.burn : 0, s.dmg * 0.5); e.burnFor = 1.5; this.hurt(e, s.dmg, { pierce: true, by: t }) }
        continue
      }
      if (t.type === 'bell') {
        const freeze = s.freeze && t.count % s.freeze === 0
        this.events.push({ k: 'toll', x: t.cx, y: t.cy, r: s.range, freeze })
        for (const e of near) {
          e.seenFor = s.cd + 0.4; e.slow = Math.max(e.slow, s.slow); e.slowFor = s.cd + 0.1; this.dig(e, 2.5)
          if (freeze) e.stun = Math.max(e.stun, e.f.boss ? 0.25 : 1)
          if (s.expose) { e.expose = s.expose; e.exposeFor = s.cd + 0.1 }
          this.hurt(e, s.dmg, { pierce: true, by: t })
        }
        continue
      }
      const targets = this.pick(t, near, s.shots || 1), first = targets[0]
      t.angle = Math.atan2(first.y - t.cy, first.x - t.cx)
      if (s.sees) for (const e of targets) e.seenFor = Math.max(e.seenFor, 1)
      if (t.type === 'ballista') { // a real bolt: it flies straight and strikes whatever it meets on the way
        const v = 15, lead = Math.hypot(first.x - t.cx, first.y - t.cy) / v
        let tx = first.x, ty = first.y
        if (!first.f.fly && first.stun <= 0) { const p = pathAt(this.paths[first.path], Math.min(first.len, first.d + first.f.speed * this.rule.speed * (1 - first.slow) * lead)); tx = p.x; ty = p.y }
        const a = t.angle = Math.atan2(ty - t.cy, tx - t.cx)
        this.shots.push({ k: 'lance', x: t.cx, y: t.cy - 0.1, px: t.cx, py: t.cy - 0.1, vx: Math.cos(a) * v, vy: Math.sin(a) * v, left: s.range * 1.2, hits: s.line, hit: new Set(), s, by: t })
        this.events.push({ k: 'twang', x: t.cx, y: t.cy })
        continue
      }
      if (t.type === 'brazier') for (const e of targets) this.shots.push({ k: 'bolt', x: t.cx, y: t.cy - 0.25, px: t.cx, py: t.cy - 0.25, target: e, tx: e.x, ty: e.y, v: 9, s, by: t })
      else if (t.type === 'kiln') {
        const dist = Math.hypot(first.x - t.cx, first.y - t.cy), time = 0.35 + dist * 0.11
        // lead the target so shells land where it will be
        let tx = first.x, ty = first.y
        if (!first.f.fly && first.stun <= 0) { const p = pathAt(this.paths[first.path], first.d + first.f.speed * this.rule.speed * (1 - first.slow) * time); tx = p.x; ty = p.y }
        this.shots.push({ k: 'shell', x: t.cx, y: t.cy, px: t.cx, py: t.cy, sx: t.cx, sy: t.cy, tx, ty, t: 0, time, s, by: t })
      } else if (t.type === 'coil') {
        const over = s.over && t.count % s.over === 0, chain = [first]
        while (chain.length < s.chain) {
          const last = chain[chain.length - 1]
          let best = null, bd = 1.7
          for (const e of this.foes) { if (e.dead || e.under || chain.includes(e) || !this.visible(e)) continue; const d = Math.hypot(e.x - last.x, e.y - last.y); if (d < bd) { bd = d; best = e } }
          if (!best) break
          chain.push(best)
        }
        this.events.push({ k: 'zap', pts: [[t.cx, t.cy - 0.4], ...chain.map(e => [e.x, e.y])], over })
        chain.forEach((e, i) => { if (over) e.stun = Math.max(e.stun, e.f.boss ? 0.15 : 0.6); this.hurt(e, s.dmg * (over ? 3 : 1) * Math.pow(0.85, i), { by: t }) })
      } else if (t.type === 'lens') for (const e of targets) {
        this.events.push({ k: 'beam', a: [t.cx, t.cy - 0.3], b: [e.x, e.y], big: !!s.titan })
        this.hurt(e, s.dmg * (e.f.boss && s.titan ? s.titan : 1), { pierce: true, by: t, crack: 3 })
      } else if (t.type === 'hive') this.shots.push({ k: 'bee', x: t.cx, y: t.cy, px: t.cx, py: t.cy, target: first, tx: first.x, ty: first.y, v: 7, s, by: t })
    }
  }

  fly(dt) {
    for (const p of this.shots) {
      p.px = p.x; p.py = p.y
      if (p.k === 'shell') {
        p.t += dt
        const k = Math.min(1, p.t / p.time)
        p.x = p.sx + (p.tx - p.sx) * k; p.y = p.sy + (p.ty - p.sy) * k
        if (k >= 1) {
          p.done = true
          this.events.push({ k: 'boom', x: p.tx, y: p.ty, r: p.s.splash })
          for (const e of [...this.foes]) if (!e.dead && !e.f.fly && Math.hypot(e.x - p.tx, e.y - p.ty) < p.s.splash + e.f.size * 0.5) {
            if (p.s.strip) e.armor = 0
            if (p.s.stun) e.stun = Math.max(e.stun, e.f.boss ? 0.15 : p.s.stun)
            e.seenFor = Math.max(e.seenFor, 0.5)
            if (!e.under) this.push(e, p.s.splash > 1.5 ? 0.4 : 0.15) // the blast shoves them back
            this.hurt(e, p.s.dmg, { pierce: true, by: p.by, crack: 4 })
          }
        }
        continue
      }
      if (p.k === 'lance') {
        const go = Math.hypot(p.vx, p.vy) * dt, ux = p.vx * dt / go, uy = p.vy * dt / go
        for (const e of this.foes) {
          if (p.hits <= 0) break
          if (e.dead || e.under || p.hit.has(e.id) || !(p.s.sees || this.visible(e))) continue
          const rx = e.x - p.x, ry = e.y - (e.f.fly ? 0.2 : 0) - p.y, along = Math.max(0, Math.min(go, rx * ux + ry * uy))
          if (Math.hypot(rx - ux * along, ry - uy * along) > e.f.size * 0.75 + 0.12) continue
          p.hit.add(e.id); p.hits--
          if (p.s.pin) { e.stun = Math.max(e.stun, e.f.boss ? 0.1 : p.s.pin); this.push(e, 0.3) }
          this.events.push({ k: 'thunk', x: e.x, y: e.y })
          this.hurt(e, p.s.dmg * (e.f.fly ? p.s.air : 1), { by: p.by, crack: 2 })
        }
        p.x += p.vx * dt; p.y += p.vy * dt; p.left -= go
        if (p.left <= 0 || p.hits <= 0) p.done = true
        continue
      }
      if (!p.target.dead) { p.tx = p.target.x; p.ty = p.target.y }
      const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy), go = p.v * dt
      if (d <= go) {
        p.done = true
        const e = p.target
        if (e.dead) continue
        if (p.k === 'bolt') {
          e.burn = Math.max(e.burnFor > 0 ? e.burn : 0, p.s.burn); e.burnFor = 2.5
          if (p.s.spread) for (const o of this.foes) if (o !== e && Math.hypot(o.x - e.x, o.y - e.y) < 0.9) { o.burn = Math.max(o.burnFor > 0 ? o.burn : 0, p.s.burn * 0.6); o.burnFor = 2.5 }
          this.events.push({ k: 'spark', x: e.x, y: e.y })
        }
        this.hurt(e, p.s.dmg, { by: p.by })
      } else { p.x += dx / d * go; p.y += dy / d * go }
    }
    this.shots = this.shots.filter(p => !p.done)
  }
}
