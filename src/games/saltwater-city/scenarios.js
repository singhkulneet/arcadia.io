// The kinds of job that are more than driving somewhere: sneaking, tailing, chases on foot, sniping,
// riding shotgun, planting charges and getting people out alive.
import { CAST } from './story.js'
import { makeCar, driveTo } from './cars.js'
import { makePerson, walk } from './folk.js'
import { BLOCK, NX, NZ, roadX, roadZ, ROAD, WALK } from './map.js'
import { dist, clamp, damp, pick } from './util.js'

/** h: { W, job, step, d, foe, point, yard, advance, fail } */
export function beginScenario(h) {
  const { W, step, d } = h
  const level = W.diff.level
  d.progress = 0; d.meter = 0; d.lost = 0; d.spot = null; d.runner = null; d.spots = null; d.fuse = 0

  if (step.type === 'scene') { d.wait = true; W.playScene(step.lines, () => h.advance()) }

  else if (step.type === 'sneak') {
    const c = h.yard(step.at), n = step.n - (level === 0 ? 1 : 0)
    d.foes = []
    for (let k = 0; k < n; k++) {
      // beats spread across the yard, each a short walk back and forth
      const ax = c.x - 22 + (k % 3) * 20 + (k > 2 ? 9 : 0), az = c.z - 16 + Math.floor(k / 3) * 13
      const a = { x: ax, z: az }, b = { x: ax + (k % 2 ? 0 : 10), z: az + (k % 2 ? 10 : 0) }
      W.map.collide(a, 0.7); W.map.collide(b, 0.7)
      const f = h.foe(a.x, a.z, step, k)
      Object.assign(f, { sentry: true, beat: [a, b], leg: 1, seen: 0, pause: Math.random() * 2 })
      d.foes.push(f)
    }
    d.goal = { x: c.x - 6, z: c.z - 22 }
    W.map.collide(d.goal, 0.8)
    d.quiet = true
    W.ctx.toast('Come up behind a guard and attack to take them down quietly')
  }

  else if (step.type === 'plant') {
    const c = h.yard(step.at)
    d.spots = []
    for (let k = 0; k < step.n; k++) {
      const s = { x: c.x + (step.n > 1 ? (k - 1) * 17 : 0), z: c.z - (k % 2 ? 13 : 3), done: false }
      W.map.collide(s, 1)
      d.spots.push(s)
    }
    d.center = c
    if (step.guards) { d.foes = []; for (let k = 0; k < step.guards; k++) { const s = d.spots[k % d.spots.length]; const p = { x: s.x + 3 - k, z: s.z + 4 }; W.map.collide(p, 0.6); d.foes.push(h.foe(p.x, p.z, step, k)) } }
  }

  else if (step.type === 'tail') {
    const p = h.point(step.from, 'road')
    const car = makeCar(step.car, p.x, p.z, -Math.PI / 2, { color: step.color, keep: true, mission: true, mode: 'tail', driver: 'ai', ai: {} })
    car.hp = car.maxHp = 1e6
    W.cars.push(car)
    d.car = car; d.route = step.route.map(([i, j]) => ({ x: roadX(i), z: roadZ(j) })); d.next = 0; d.started = false
  }

  else if (step.type === 'footchase') {
    let at
    if (step.from === 'car' && d.car) at = { x: d.car.x + 2.5, z: d.car.z }
    else at = h.point(step.from, 'walk')
    W.map.collide(at, 0.5)
    const p = makePerson('runner', at.x, at.z, { shirt: 0x8a8578, pants: 0x26314a, mission: true, name: 'runner', ...(step.from === 'car' ? { shirt: 0x262b36 } : CAST.Mouse.look) })
    W.people.push(p)
    d.runner = p; d.corner = null
    d.started = step.from === 'car' && dist(W.you().x, W.you().z, p.x, p.z) < 60
  }

  else if (step.type === 'snipe') {
    const c = h.yard(step.at), n = step.n - (level === 0 ? 1 : 0)
    if (W.player.car) W.exit(true)
    W.teleport(c.x, c.z + 27)
    d.ally = makePerson('actor', c.x, c.z + 1, { ...CAST.Pim.look, hp: 100, mission: true })
    W.people.push(d.ally)
    d.foes = []
    for (let k = 0; k < n; k++) {
      const a = (k / n) * 6.28 + 0.4, r = 7 + (k % 3) * 4
      const s = { x: c.x + Math.cos(a) * r * 1.5, z: c.z + Math.sin(a) * r * 0.8 }
      W.map.collide(s, 0.6)
      const f = h.foe(s.x, s.z, step, k)
      Object.assign(f, { kind: 'mark', weapon: 'pistol', beat: [{ ...s }, { x: c.x + Math.cos(a) * 3, z: c.z + Math.sin(a) * 3 }], leg: 1, pause: 1 + k * 0.7 })
      d.foes.push(f)
    }
    d.allyHp = 100; d.alarm = false
    W.scope = { x: c.x, z: c.z + 4, cx: c.x, cz: c.z }
    W.ctx.setControls('foot')
  }

  else if (step.type === 'gunner') {
    const p = W.map.spot(step.route[0][0], step.route[0][1], 'road')
    if (W.player.car) W.exit(true)
    const car = makeCar(step.car, p.x, p.z, -Math.PI / 2, { color: 0x6b3f7c, keep: true, mission: true })
    car.hp = car.maxHp = [900, 600, 450][level]
    W.cars.push(car)
    W.teleport(p.x, p.z + 2)
    W.enter(car)
    W.gunner = car
    W.controls()
    d.car = car; d.route = step.route.map(([i, j]) => ({ x: roadX(i), z: roadZ(j) })); d.next = 1; d.wave = 0; d.hunters = []; d.clock = 4
    if (!W.ctx.save.data.weapons.smg) W.give('smg')
    else W.ctx.save.data.weapons.smg = Math.max(W.ctx.save.data.weapons.smg, 200)
    W.player.weapon = 'smg'
  }

  else if (step.type === 'join') {
    const c = h.yard(step.at)
    const at = { x: c.x - 6, z: c.z - 18 }
    W.map.collide(at, 0.6)
    const near = W.you()
    if (dist(at.x, at.z, near.x, near.z) > 60) { at.x = near.x + 4; at.z = near.z; W.map.collide(at, 0.6) }
    const p = makePerson('ally', at.x, at.z, { ...CAST[step.who].look, hp: 100, weapon: step.who === 'Pim' ? 'pistol' : 'fist', name: step.who, following: false, mission: true })
    W.people.push(p)
    d.ally = p
  }

  else if (step.type === 'escort') {
    const p = h.point(step.from, 'road')
    const car = makeCar(step.car, p.x, p.z, Math.PI / 2, { color: step.color, keep: true, mission: true, mode: 'tail', driver: 'ai', ai: {} })
    car.hp = car.maxHp = car.spec.hp * [3.2, 2.3, 1.7][level]
    W.cars.push(car)
    d.car = car; d.route = step.route.map(([i, j]) => ({ x: roadX(i), z: roadZ(j) })); d.next = 0; d.started = false; d.wave = 0; d.hunters = []
  }

  if (step.chasers) spawnHunters(h, step.chasers, h.d.hunters = [])
}

function spawnHunters(h, n, list, around) {
  const { W } = h
  const me = around || W.you()
  for (let k = 0; k < n; k++) {
    const i = clamp(Math.round(me.x / BLOCK + NX / 2) + (k % 2 ? 2 : -2), 0, NX), j = clamp(Math.round(me.z / BLOCK + NZ / 2) + (k > 1 ? 1 : 0), 0, NZ)
    const c = makeCar(k % 2 ? 'muscle' : 'sedan', roadX(i), roadZ(j) + k, k % 2 ? -Math.PI / 2 : Math.PI / 2, { color: 0x15161b, keep: true, mission: true, mode: 'ram', driver: 'ai', ai: {} })
    c.hp = c.maxHp = [45, 70, 100][W.diff.level]
    c.gunT = 3 + k
    W.cars.push(c); list.push(c)
  }
}

/** Cars that follow and shoot: at you, or at a car you are looking after. */
function hunt(h, dt, list, ward) {
  const { W } = h, me = ward || W.you()
  for (const c of list) {
    if (c.dead || c.mode !== 'ram') continue
    const away = dist(c.x, c.z, me.x, me.z)
    driveTo(c, me.x, me.z, dt, W, { speed: c.spec.top * W.diff.mix([0.62, 0.75, 0.9]) * (away > 60 ? 1.25 : 1), stopAt: ward ? 0 : W.player.car ? 8 : 10 })
    if (away > 220) { const a = Math.random() * 6.28; c.x = roadX(clamp(Math.round((me.x + Math.sin(a) * 90) / BLOCK + NX / 2), 0, NX)); c.z = roadZ(clamp(Math.round((me.z + Math.cos(a) * 90) / BLOCK + NZ / 2), 0, NZ)); c.vx = c.vz = 0 }
    c.gunT -= dt
    if (c.gunT <= 0 && away < 30 && W.map.sees(c.x, c.z, me.x, me.z)) {
      c.gunT = W.diff.mix([2.4, 1.5, 1])
      if (!ward) W.shoot(c, 'pistol', Math.atan2(me.x - c.x, me.z - c.z), away)
      else { W.fx.muzzle(c.x, 1.35, c.z); W.fx.tracer(c.x, 1.35, c.z, me.x, 1.2, me.z); W.fx.spark(me.x, 1.2, me.z, 3); me.hp -= W.diff.mix([4, 7, 10]) }
    }
  }
}

export function updateScenario(h, dt) {
  const { W, step, d } = h
  const you = W.you(), p = W.player, level = W.diff.level
  if (d.hunters && step.chasers) hunt(h, dt, d.hunters)

  switch (step.type) {
    case 'sneak': {
      const alarm = d.foes.some(f => !f.dead && f.state === 'fight')
      if (alarm && d.quiet) { d.quiet = false; W.ctx.audio.play('error'); W.ctx.toast('Spotted! They’re all coming') }
      if (!p.car && dist(p.x, p.z, d.goal.x, d.goal.z) < 2.4 && (d.quiet || d.foes.filter(f => !f.dead).length <= 1)) {
        if (d.quiet && step.bonus) { W.ctx.save.data.money += step.bonus; W.banner('UNSEEN', `+$${step.bonus.toLocaleString()}`, 'good') }
        for (const f of d.foes) { f.sentry = false; if (!f.dead) f.gone = true }
        h.advance()
      }
      break
    }
    case 'plant': {
      if (d.fuse > 0) {
        const before = Math.ceil(d.fuse)
        d.fuse -= dt
        if (Math.ceil(d.fuse) !== before && d.fuse > 0 && d.fuse < 6) W.ctx.audio.play('countdown')
        if (d.fuse <= 0) {
          for (const s of d.spots) W.explode(s.x, s.z, 14, 260, true)
          if (dist(you.x, you.z, d.center.x, d.center.z) < 38) return h.fail('You stayed for the show.')
          h.advance()
        }
        break
      }
      const s = d.spots.find(s => !s.done && !p.car && dist(p.x, p.z, s.x, s.z) < 2.2)
      if (s && p.moving < 0.3) {
        d.progress += dt / W.diff.mix([1.3, 1.9, 2.6])
        if (d.progress >= 1) {
          s.done = true; d.progress = 0
          W.ctx.audio.play('confirm')
          if (d.spots.every(s => s.done)) {
            if (step.escape) { d.fuse = step.escape * W.diff.mix([1.3, 1, 0.85]); W.say([['Pim', 'Lit! Lit! Why are you still reading this?']]) } else h.advance()
          }
        }
      } else d.progress = 0
      break
    }
    case 'tail': {
      const c = d.car, away = dist(you.x, you.z, c.x, c.z)
      if (!d.started) { if (away < 45) { d.started = true; W.ctx.toast('Stay with them, but not on their bumper') } break }
      const to = d.route[d.next]
      driveTo(c, to.x, to.z, dt, W, { speed: W.diff.mix([10, 12, 14]) })
      if (dist(c.x, c.z, to.x, to.z) < 13) d.next++
      if (d.next >= d.route.length) { c.mode = 'parked'; c.driver = null; c.vx = c.vz = 0; return h.advance() }
      const close = away < W.diff.mix([13, 17, 21])
      d.meter = clamp(d.meter + dt * (close ? 0.35 : -0.22), 0, 1)
      if (d.meter >= 1) return h.fail('They made you.')
      d.lost = away > W.diff.mix([130, 105, 85]) ? d.lost + dt : 0
      if (d.lost > 6) return h.fail('You lost them.')
      break
    }
    case 'footchase': {
      const r = d.runner
      const away = dist(you.x, you.z, r.x, r.z)
      if (!d.started) { if (away < 28) d.started = true; break }
      if (!d.corner || dist(r.x, r.z, d.corner.x, d.corner.z) < 3) {
        // the neighbouring corner that gets furthest from you
        const i = clamp(Math.round(r.x / BLOCK + NX / 2), 0, NX), j = clamp(Math.round(r.z / BLOCK + NZ / 2), 0, NZ)
        const options = [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]].filter(([a, b]) => a >= 0 && a <= NX && b >= 0 && b <= NZ)
          .map(([a, b]) => ({ x: roadX(a) + ROAD + WALK * 0.5, z: roadZ(b) + ROAD + WALK * 0.5 }))
        options.sort((a, b) => dist(b.x, b.z, you.x, you.z) - dist(a.x, a.z, you.x, you.z))
        d.corner = options[Math.random() < 0.75 ? 0 : 1]
      }
      r.px = r.x; r.pz = r.z; r.ph = r.h
      // he tires, so persistence always pays
      d.progress += dt
      const pace = Math.max(3.6, W.diff.mix([5.6, 6.4, 7]) - d.progress * 0.06)
      walk(r, Math.atan2(d.corner.x - r.x, d.corner.z - r.z), away > 45 ? pace * 0.6 : pace, dt, W)
      if (away < (p.car ? 3.2 : 1.7)) {
        r.down = 99; r.vx = r.vz = 0
        W.ctx.audio.play('hit'); r.mission = false
        h.advance()
      } else if (away > W.diff.mix([140, 110, 90])) h.fail('He got away.')
      break
    }
    case 'snipe': {
      const s = W.scope, input = W.ctx.input, drag = input.look()
      // aim with the stick, the arrows, a drag or the mouse
      s.x += input.axis('moveX') * 13 * dt + drag.x * 0.05 + (drag.x ? 0 : input.axis('lookX') * 13 * dt)
      s.z += input.axis('moveY') * 13 * dt + drag.y * 0.05 + (drag.y ? 0 : input.axis('lookY') * 13 * dt)
      s.x = clamp(s.x, s.cx - 30, s.cx + 30); s.z = clamp(s.z, s.cz - 20, s.cz + 20)
      s.cool = Math.max(0, (s.cool || 0) - dt)
      if (input.pressed('fire') && !s.cool) {
        s.cool = 0.8
        W.ctx.audio.play('explode', { volume: 0.25 }); W.ctx.input.rumble(0.7, 80)
        W.fx.spark(s.x, 0.3, s.z, 6)
        const r = W.diff.mix([1.9, 1.3, 0.9])
        let hit = null, best = r
        for (const f of d.foes) if (!f.dead) { const k = dist(f.x, f.z, s.x, s.z); if (k < best) { best = k; hit = f } }
        if (hit) { hit.hp = 0; hit.dead = true; hit.deadT = 0; W.fx.blood(hit.x, 1.2, hit.z, 0, 1); W.fx.stain(hit.x, hit.z, 0.9); W.ctx.save.data.stats.down++ }
        else if (dist(d.ally.x, d.ally.z, s.x, s.z) < 0.9) return h.fail('You shot Pim.')
        if (!d.alarm) { d.alarm = true; d.grace = W.diff.mix([3.5, 2.5, 1.5]); W.say([['Pim', 'That’s my cue to scream!']]) }
      }
      for (const f of d.foes) {
        if (f.dead) continue
        f.px = f.x; f.pz = f.z; f.ph = f.h
        const to = d.alarm ? d.ally : f.beat[f.leg]
        const gap = dist(f.x, f.z, to.x, to.z)
        if (!d.alarm) {
          if (gap < 0.8) { f.leg = 1 - f.leg; f.pause = 1 + Math.random() * 2.5 }
          f.pause -= dt
          walk(f, Math.atan2(to.x - f.x, to.z - f.z), f.pause > 0 ? 0 : 1.3, dt, W)
        } else {
          walk(f, Math.atan2(to.x - f.x, to.z - f.z), gap > 9 ? 2.4 : 0, dt, W)
          f.aim = damp(f.aim, gap < 14 ? 1 : 0, 6, dt)
        }
      }
      if (d.alarm) {
        d.grace -= dt
        const shooters = d.foes.filter(f => !f.dead && dist(f.x, f.z, d.ally.x, d.ally.z) < 14)
        if (d.grace <= 0 && shooters.length) {
          d.allyHp -= dt * shooters.length * W.diff.mix([2.5, 4, 6])
          if (Math.random() < dt * shooters.length) { const f = pick(shooters); W.fx.muzzle(f.x, 1.35, f.z); W.fx.tracer(f.x, 1.35, f.z, d.ally.x, 1, d.ally.z); W.ctx.audio.play('hit', { volume: 0.3 }) }
        }
        d.ally.surrender = true
      }
      if (d.allyHp <= 0) return h.fail('Pim didn’t make it.')
      if (d.foes.every(f => f.dead)) { W.scope = null; d.ally.gone = true; h.advance() }
      break
    }
    case 'gunner': {
      const c = d.car
      if (c.dead) return h.fail('The truck is scrap.')
      const to = d.route[d.next]
      driveTo(c, to.x, to.z, dt, W, { speed: W.diff.mix([16, 18, 20]) })
      c.throttle = 1
      if (dist(c.x, c.z, to.x, to.z) < 13) d.next++
      if (d.next >= d.route.length) { d.route.push(d.route[Math.floor(Math.random() * 4) + 1]) }
      hunt(h, dt, d.hunters)
      if (d.hunters.every(e => e.dead || e.hp <= 0)) {
        d.clock -= dt
        if (d.clock <= 0) {
          if (d.wave >= step.waves.length) { W.gunner = null; W.controls(); c.vx = c.vz = 0; return h.advance() }
          d.hunters = []
          spawnHunters(h, step.waves[d.wave], d.hunters)
          d.wave++; d.clock = 3
          W.ctx.toast(`Car chase: wave ${d.wave} of ${step.waves.length}`)
        }
      }
      break
    }
    case 'escort': {
      const c = d.car
      if (c.dead || c.hp <= 0) return h.fail(step.lost || 'The truck is scrap.')
      const away = dist(you.x, you.z, c.x, c.z)
      if (!d.started) { if (away < 40) { d.started = true; W.ctx.toast('Stay close. Ram or shoot whoever goes for the truck') } break }
      const to = d.route[d.next]
      // it waits for you rather than driving off alone
      driveTo(c, to.x, to.z, dt, W, { speed: away > 90 ? 2 : W.diff.mix([11, 12, 13]) })
      c.throttle = 1
      if (dist(c.x, c.z, to.x, to.z) < 13) d.next++
      if (d.next >= d.route.length) {
        c.mode = 'parked'; c.driver = null; c.vx = c.vz = 0
        for (const e of d.hunters) if (!e.dead) { e.mode = 'parked'; e.driver = null }
        return h.advance()
      }
      // a new wave at each part of the way
      if (d.wave < step.waves.length && d.next >= 1 + Math.floor((d.wave * (d.route.length - 1)) / step.waves.length) && d.hunters.every(e => e.dead || e.hp <= 0)) {
        spawnHunters(h, Math.max(1, step.waves[d.wave] - (level === 0 ? 1 : 0)), d.hunters = [], c)
        d.wave++
        W.ctx.toast(`Here they come: ${d.wave} of ${step.waves.length}`)
      }
      hunt(h, dt, d.hunters, c)
      break
    }
    case 'join': {
      const a = d.ally
      if (a.dead) return h.fail(`${a.name} didn’t make it.`)
      if (!p.car && dist(p.x, p.z, a.x, a.z) < 2.4) {
        a.following = true
        h.job.ally = a
        W.ctx.audio.play('confirm')
        h.advance()
      }
      break
    }
  }
}

export function scenarioTarget(h) {
  const { step, d, W } = h
  switch (step.type) {
    case 'sneak': return d.goal
    case 'plant': { if (d.fuse > 0) return null; const me = W.you(); return d.spots.filter(s => !s.done).sort((a, b) => dist(a.x, a.z, me.x, me.z) - dist(b.x, b.z, me.x, me.z))[0] || null }
    case 'tail': return d.car
    case 'escort': return d.hunters.find(e => !e.dead && e.mode === 'ram') || d.car
    case 'footchase': return d.runner
    case 'gunner': return d.hunters.find(e => !e.dead) || null
    case 'join': return d.ally
  }
  return null
}

export function scenarioText({ step, d }) {
  let s = step.text
  if (step.type === 'sneak') s += d.quiet ? '  (unseen)' : `  (${d.foes.filter(f => !f.dead).length} left)`
  if (step.type === 'plant') s = d.fuse > 0 ? `GET CLEAR!  ${Math.ceil(d.fuse)}s` : d.progress > 0 ? `${step.verb}… ${Math.round(d.progress * 100)}%` : `${s}  (${d.spots.filter(s => s.done).length}/${d.spots.length}) Stand on the marker.`
  if (step.type === 'tail' && d.started) s += d.meter > 0.05 ? `  Suspicion ${Math.round(d.meter * 100)}%` : d.lost > 0 ? '  You’re losing them!' : ''
  if (step.type === 'snipe') s += `  (${d.foes.filter(f => !f.dead).length} left)  Pim ${Math.max(0, Math.round(d.allyHp))}%`
  if (step.type === 'escort') s += `  Truck ${Math.max(0, Math.round((d.car.hp / d.car.maxHp) * 100))}%`
  if (step.type === 'gunner') s += `  Truck ${Math.max(0, Math.round((d.car.hp / d.car.maxHp) * 100))}%`
  return s
}

export const SCENARIOS = new Set(['scene', 'sneak', 'plant', 'tail', 'footchase', 'snipe', 'gunner', 'join', 'escort'])
