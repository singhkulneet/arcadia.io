// Runs story jobs and side work: spawns what they need, watches for success or failure.
import { STORY } from './story.js'
import { PLACES, PROPERTIES, NX, NZ, ROAD, BLOCK, roadX, roadZ } from './map.js'
import { makeCar, driveTo } from './cars.js'
import { makePerson } from './folk.js'
import { beginScenario, updateScenario, scenarioTarget, scenarioText, SCENARIOS } from './scenarios.js'
import { dist, pick, rng } from './util.js'

export const RACES = [
  { id: 'harbor', name: 'Harbor Loop', at: [3, 7], car: 'coupe', pay: 1500, points: [[1, 7], [1, 3], [4, 3], [4, 7], [3, 8]] },
  { id: 'glass', name: 'Glassline Sprint', at: [6, 4], car: 'muscle', pay: 3000, points: [[9, 4], [9, 1], [4, 1], [4, 6], [9, 7], [6, 4]] },
  { id: 'rim', name: 'City Rim', at: [11, 7], car: 'coupe', pay: 6000, points: [[13, 7], [13, 0], [7, 0], [0, 0], [0, 8], [6, 9], [11, 7]] },
]
export const TURF = [
  { id: 'pier', name: 'Pier Kings', i: 1, j: 4 }, { id: 'marsh', name: 'Marsh Kings', i: 13, j: 6 },
  { id: 'flats', name: 'Flats Kings', i: 12, j: 4 }, { id: 'north', name: 'North Kings', i: 2, j: 1 },
]
export const CONCHES = (() => {
  const r = rng(404), out = []
  for (let k = 0; k < 20; k++) {
    const i = (k * 5 + 2) % NX, j = (k * 3 + 1) % NZ
    out.push({ id: k, x: roadX(i) + 9 + r() * 1.4, z: roadZ(j) + 15 + r() * 55 })
  }
  return out
})()

export function createMissions(W) {
  let job = null // { def, step, data, kind }
  const save = () => W.ctx.save.data

  const point = (at, kind = 'road') => {
    if (!at) return null
    if (typeof at === 'string') return W.map.place(at, kind)
    if (!Array.isArray(at)) return { x: at.x, z: at.z }
    return W.map.spot(at[0], at[1], kind)
  }
  const yard = at => (typeof at === 'string' ? (PLACES[at] && PLACES[at].lot ? W.map.place(at, 'yard') : W.map.place(at, 'walk')) : W.map.spot(at[0], at[1], 'walk'))

  const nextStory = () => STORY[save().story] || null

  /** Markers that start something when walked or driven into. */
  function markers() {
    if (job) return []
    const out = []
    const s = nextStory()
    if (s) out.push({ kind: 'story', id: s.id, label: s.title, color: 0xffc63a, icon: '!', ...point(s.giver, 'walk') })
    if (save().story >= 2) for (const r of RACES) out.push({ kind: 'race', id: r.id, label: r.name, color: 0x39d0ff, icon: 'F', ...point(r.at, 'road') })
    if (save().story >= 4) for (const t of TURF) if (!save().turf.includes(t.id)) out.push({ kind: 'turf', id: t.id, label: t.name, color: 0xff4d5e, icon: 'K', ...point([t.i, t.j], 'walk') })
    return out
  }

  function foe(x, z, step, k, extra = {}) {
    const weapons = step.weapons || ['fist']
    const p = makePerson('foe', x, z, { weapon: weapons[k % weapons.length], hp: step.hp || 60, mission: true, watch: 30, ...step.who, ...extra })
    W.people.push(p)
    return p
  }
  function gang(step, at, n) {
    const c = yard(at), list = []
    for (let k = 0; k < n; k++) {
      const a = (k / n) * 6.28, r = 3 + (k % 3) * 3
      const p = { x: c.x + Math.cos(a) * r * 2.2, z: c.z + Math.sin(a) * r * 0.7 }
      W.map.collide(p, 0.6)
      list.push(foe(p.x, p.z, step, k))
    }
    return list
  }

  const helpers = () => ({ W, job, step: job.def.steps[job.step], d: job.data, foe, point, yard, advance, fail })

  function beginStep() {
    const step = job.def.steps[job.step], d = job.data
    d.t = step.time || 0; d.index = 0; d.wave = 0; d.hunters = null
    d.age = 0; d.said = 0; d.cargo = 100; d.lastHp = d.car ? d.car.hp : 0; d.fuse = 0; d.armed = false
    if (step.say) W.say(step.say)
    if (step.wanted) W.setWanted(step.wanted)
    const type = step.type
    if (type === 'car') {
      const p = point(step.at, 'road')
      d.car = makeCar(step.car, p.x, p.z, -Math.PI / 2, { color: step.color, keep: true, mission: true })
      W.cars.push(d.car)
      d.wantedDone = false
    } else if (SCENARIOS.has(type)) {
      beginScenario(helpers())
    } else if (type === 'kill') {
      const at = step.at || [d.car ? Math.floor(d.car.x / BLOCK + NX / 2) : 7, d.car ? Math.floor(d.car.z / BLOCK + NZ / 2) : 3]
      d.foes = step.at ? gang(step, at, step.n - (step.boss ? 0 : 0)) : []
      if (!step.at) { const c = d.car || W.you(); d.foes = [foe(c.x + 3, c.z + 3, step, 0)] }
      d.phase = 0; d.boss = null
      if (step.boss) {
        const c = step.at ? yard(at) : d.foes[0]
        if (step.at) d.foes.push(foe(c.x, c.z, step, 0, { hp: step.boss.hp, weapon: step.boss.weapon, scale: 1.12, name: step.boss.name, shirt: 0xa8312c }))
        else Object.assign(d.foes[0], { hp: step.boss.hp, maxHp: step.boss.hp, weapon: step.boss.weapon, name: step.boss.name, scale: 1.1 })
        d.boss = d.foes[d.foes.length - 1]
      }
      // A player who is slightly outgunned at the start shouldn't be: top up health for the fight.
      if (W.diff.assist === 1) W.player.hp = Math.max(W.player.hp, 80)
    } else if (type === 'survive') spawnWave()
    else if (type === 'destroy') {
      const c = yard(step.at)
      d.cars = []
      for (let k = 0; k < step.n; k++) {
        const car = makeCar(step.car, c.x - 18 + k * 18, c.z, 0.2 * k, { color: 0xe0a33a, keep: true, mission: true })
        W.cars.push(car); d.cars.push(car)
      }
      gang(step, step.at, step.guards)
    } else if (type === 'chase') {
      const p = point(step.from, 'road')
      const car = makeCar(step.car, p.x, p.z, Math.PI / 2, { color: step.color, keep: true, mission: true, mode: 'flee', driver: 'ai', ai: {} })
      car.hp = car.maxHp = car.maxHp * (W.diff.level === 0 ? 0.8 : 1 + W.diff.level * 0.2)
      car.fleeTo = null
      W.cars.push(car)
      d.car = car; d.started = false; d.escorts = []
      for (let k = 0; k < (step.escort || 0) && (W.diff.level > 0 || k < 1); k++) {
        const e = makeCar('sedan', p.x - 12 - k * 9, p.z, Math.PI / 2, { color: 0x15161b, keep: true, mode: 'ram', driver: 'ai', ai: {} })
        W.cars.push(e); d.escorts.push(e)
      }
    } else if (type === 'grab') {
      const c = d.car && !d.foes ? d.car : d.foes && d.foes.length ? yard(job.def.steps[job.step - 1].at || 'tower') : d.car || W.you()
      const spot = { x: c.x, z: c.z }
      if (d.car && job.def.steps[job.step - 1].type === 'chase') { spot.x = d.car.x - Math.sin(d.car.h) * (d.car.spec.len / 2 + 1.2); spot.z = d.car.z - Math.cos(d.car.h) * (d.car.spec.len / 2 + 1.2) }
      W.map.collide(spot, 0.8)
      d.spot = spot
    } else if (type === 'choice') {
      W.choose(step.text, step.options.map(o => ({ label: o.label, run: () => { save()[step.key || 'ending'] = o.id; if (o.money) save().money += Math.round(o.money * W.diff.reward); W.playScene(o.lines, advance) } })))
    }
    W.markDirty()
  }

  function spawnWave() {
    const step = job.def.steps[job.step], d = job.data
    const c = yard(step.at), n = Math.max(2, step.waves[d.wave] - (W.diff.level === 0 ? 1 : 0))
    d.foes = []
    for (let k = 0; k < n; k++) {
      const side = k % 2 ? 1 : -1
      const p = foe(c.x + side * (28 + k * 3), c.z + 2 + (k % 3), step, k + d.wave)
      p.state = 'fight'; d.foes.push(p)
    }
    W.ctx.toast(`Wave ${d.wave + 1} of ${step.waves.length}`)
  }

  function start(m) {
    if (job) return
    if (m.kind === 'story') {
      const def = STORY.find(s => s.id === m.id)
      if (def.hour !== undefined) W.hour = def.hour
      W.playScene(def.intro, () => {
        if (def.gift) W.give(def.gift)
        job = { def, step: 0, data: {}, kind: 'story' }
        beginStep()
      }, { title: def.title, chapter: def.chapter })
    } else if (m.kind === 'race') startRace(RACES.find(r => r.id === m.id))
    else if (m.kind === 'turf') {
      const t = TURF.find(t => t.id === m.id)
      const def = { id: t.id, title: t.name, pay: 2500, steps: [{ type: 'kill', at: [t.i, t.j], n: 6, hp: 65, weapons: ['pistol', 'bat', 'smg', 'pistol', 'shotgun'], text: `Take the corner from the ${t.name}.`, who: { shirt: 0x1f8b91, cap: 0x1f8b91 } }] }
      job = { def, step: 0, data: {}, kind: 'turf' }
      beginStep()
    }
  }

  function startRace(race) {
    const p = point(race.at, 'road')
    let car = W.player.car
    if (!car) { car = makeCar(race.car, p.x, p.z, Math.PI / 2, { color: 0x39a0ff, keep: true }); W.cars.push(car); W.enter(car) }
    const rivals = []
    for (let k = 0; k < 3; k++) {
      const c = makeCar(pick(['coupe', 'muscle']), p.x - 8 - k * 7, p.z + (k % 2 ? 2.5 : -1), Math.PI / 2, { keep: true, mode: 'race', driver: 'ai', ai: {} })
      c.next = 0; W.cars.push(c); rivals.push(c)
    }
    const def = { id: race.id, title: race.name, pay: race.pay, steps: [{ type: 'race', points: race.points, text: `${race.name}: first through every checkpoint wins.` }] }
    job = { def, step: 0, data: { rivals, countdown: 3.5, index: 0, last: 4 }, kind: 'race' }
    W.ctx.audio.play('countdown')
  }

  function cleanup() {
    const d = job.data
    for (const c of W.cars) if (c.keep) { c.keep = false; c.mission = false; if (c.mode === 'flee' || c.mode === 'race' || c.mode === 'ram' || c.mode === 'tail') { c.mode = 'parked'; c.driver = null } }
    for (const p of W.people) { if (p.mission) p.mission = false; p.sentry = false; if (p.kind === 'ally' || p.kind === 'mark' || p.kind === 'runner' || p.kind === 'actor') p.gone = true }
    W.scope = null
    if (W.gunner) { W.gunner = null; W.controls() }
    d.foes = null
  }

  function fail(why) {
    if (!job) return
    const failed = job
    cleanup(); job = null
    W.banner('JOB FAILED', why, 'bad')
    W.ctx.audio.play('lose')
    W.markDirty()
    if (failed.kind === 'story') W.offerRetry(() => {
      // clear away what the last try left behind, then start again beside the marker without the chat
      W.reset()
      const at = point(failed.def.giver, 'walk')
      W.teleport(at.x, at.z + 1.5)
      job = { def: failed.def, step: 0, data: {}, kind: 'story' }
      beginStep()
    })
  }

  function pass() {
    const done = job
    cleanup(); job = null
    const pay = Math.round(done.def.pay * W.diff.reward)
    save().money += pay
    W.ctx.audio.play('win')
    W.banner(done.kind === 'race' ? 'RACE WON' : done.kind === 'turf' ? 'CORNER TAKEN' : 'JOB DONE', pay ? `+$${pay.toLocaleString()}` : done.def.title, 'good')
    if (done.kind === 'story') {
      save().story++
      const ending = () => { if (save().story === STORY.length) W.epilogue() }
      if (done.def.outro) W.playScene(done.def.outro, ending); else ending()
    } else if (done.kind === 'turf') save().turf.push(done.def.id)
    else if (!save().races.includes(done.def.id)) save().races.push(done.def.id)
    W.setWanted(0)
    W.checkpoint()
  }

  function advance() {
    if (!job) return
    W.ctx.audio.play('confirm')
    job.step++
    if (job.step >= job.def.steps.length) return pass()
    beginStep()
  }

  /** A boss who is losing calls for help. */
  function bossPhases(step, d) {
    const phases = step.boss && step.boss.phases
    if (!phases || !d.boss || d.boss.dead || d.phase >= phases.length) return
    if (d.boss.hp > d.boss.maxHp * (0.66 - d.phase * 0.33)) return
    W.say([phases[d.phase]])
    d.phase++
    for (let k = 0; k < 2 + W.diff.level; k++) {
      const s = { x: d.boss.x + (k % 2 ? 14 : -14), z: d.boss.z + 5 + k * 2 }
      W.map.collide(s, 0.6)
      const f = foe(s.x, s.z, step, k + d.phase)
      f.state = 'fight'; d.foes.push(f)
    }
  }

  function updateRace(dt) {
    const d = job.data, step = job.def.steps[0]
    const points = step.points.map(p => ({ x: roadX(p[0]), z: roadZ(p[1]) }))
    if (d.countdown > 0) {
      d.countdown -= dt
      if (Math.ceil(d.countdown) < d.last && d.countdown > 0) { d.last = Math.ceil(d.countdown); W.ctx.audio.play('countdown') }
      if (d.countdown <= 0) W.ctx.audio.play('go')
      return
    }
    if (!W.player.car) return fail('You left your car.')
    for (const c of d.rivals) {
      if (c.dead || c.next >= points.length) continue
      const t = points[c.next]
      c.boost = W.diff.mix([0.82, 0.93, 1.02])
      driveTo(c, t.x, t.z, dt, W, { speed: c.spec.top })
      if (dist(c.x, c.z, t.x, t.z) < 14) c.next++
      if (c.next >= points.length) return fail('Somebody else got there first.')
    }
    const me = points[d.index]
    if (dist(W.player.car.x, W.player.car.z, me.x, me.z) < 14) {
      d.index++
      W.ctx.audio.play('coin')
      if (d.index >= points.length) pass()
    }
  }

  function update(dt) {
    if (!job) return
    if (job.kind === 'race') return updateRace(dt)
    const step = job.def.steps[job.step], d = job.data, p = W.player
    const pos = W.you()
    d.age += dt
    while (step.banter && d.said < step.banter.length && d.age >= step.banter[d.said][0]) { const b = step.banter[d.said++]; W.say([[b[1], b[2]]]) }
    if (step.time) { d.t -= dt * (W.diff.level === 0 ? 0.8 : 1); if (d.t <= 0) return fail('Out of time.') }
    if (d.car && d.car.dead && (step.type === 'car' || step.type === 'deliver')) return fail(step.hot ? 'Boom. That was the car.' : 'The car is scrap.')
    if (job.ally && job.ally.dead) return fail(`${job.ally.name} didn’t make it.`)
    if (SCENARIOS.has(step.type)) return updateScenario(helpers(), dt)
    if (step.chasers && d.hunters) updateScenario(helpers(), dt)
    switch (step.type) {
      case 'go': { const t = point(step.at); if (dist(pos.x, pos.z, t.x, t.z) < 9) advance(); break }
      case 'car':
        if (p.car === d.car) { if (step.wantedOnEnter) W.setWanted(step.wantedOnEnter); advance() }
        break
      case 'deliver': {
        const t = point(step.at), c = d.car
        if (step.fragile) { // what's in the back feels every knock
          d.cargo = Math.max(0, d.cargo - Math.max(0, d.lastHp - c.hp) * step.fragile); d.lastHp = c.hp
          if (d.cargo <= 0) return fail(step.broken || 'The cargo is ruined.')
        }
        if (step.hot && p.car === c) { // wired to the speedometer
          const speed = Math.abs(c.speed)
          if (!d.armed) { if (speed > step.hot + 2 || d.age > 9) { d.armed = true; d.fuse = 1 } }
          else {
            d.fuse = Math.min(1, d.fuse + dt * (speed >= step.hot ? 0.25 : -1 / W.diff.mix([6, 4.5, 3.2])))
            if (d.fuse <= 0 && !c.burn) c.burn = 0.05
          }
        } else if (step.hot && d.armed && !c.burn) c.burn = 0.3 // bailing early sets it off too
        if (p.car === c && dist(pos.x, pos.z, t.x, t.z) < (step.hot ? 16 : 10)) {
          if (step.hot) { W.exit(true); c.burn = 1.1; c.blame = false; W.ctx.toast('Out! Out! Out!') }
          advance()
        }
        break
      }
      case 'kill': bossPhases(step, d); if (d.foes.every(f => f.dead)) advance(); break
      case 'survive':
        if (dist(pos.x, pos.z, yard(step.at).x, yard(step.at).z) > 130) return fail(step.leave || 'You ran out on Raine.')
        if (d.foes.every(f => f.dead)) { if (++d.wave >= step.waves.length) advance(); else spawnWave() }
        break
      case 'destroy': if (d.cars.every(c => c.dead)) advance(); break
      case 'chase': {
        const c = d.car, away = dist(pos.x, pos.z, c.x, c.z)
        if (!d.started && away < 70) { d.started = true; W.ctx.toast('They’ve seen you') }
        if (c.dead || c.hp < c.maxHp * 0.3) {
          c.mode = 'parked'; c.driver = null; c.vx *= 0.3; c.vz *= 0.3
          if (!c.dead) c.hp = c.maxHp * 0.3
          for (const e of d.escorts) { e.mode = 'parked'; e.driver = null }
          advance(); break
        }
        if (d.started) {
          if (!c.fleeTo || dist(c.x, c.z, c.fleeTo.x, c.fleeTo.z) < 20) {
            // the far intersection that is furthest from the player
            let best = null
            for (let k = 0; k < 8; k++) {
              const t = { x: roadX(Math.floor(Math.random() * (NX + 1))), z: roadZ(Math.floor(Math.random() * (NZ + 1))) }
              const score = dist(t.x, t.z, pos.x, pos.z) - dist(t.x, t.z, c.x, c.z) * 0.6
              if (!best || score > best.score) best = { ...t, score }
            }
            c.fleeTo = best
          }
          // rubber band: eases off when you fall behind, so a mistake isn't the end
          const pace = W.diff.mix([0.62, 0.76, 0.86]) * (away > 90 ? 0.65 : away < 25 ? 1.1 : 1)
          driveTo(c, c.fleeTo.x, c.fleeTo.z, dt, W, { speed: c.spec.top * pace })
          for (const e of d.escorts) if (!e.dead && e.mode === 'ram') driveTo(e, pos.x, pos.z, dt, W, { speed: e.spec.top * 0.85 })
          if (away > (W.diff.level === 0 ? 420 : 300)) return fail('They got away.')
        }
        break
      }
      case 'grab': if (!p.car && dist(p.x, p.z, d.spot.x, d.spot.z) < 2.2) { W.ctx.audio.play('coin'); advance() } break
      case 'lose': if (!W.wanted) advance(); break
      case 'route': {
        const t = step.points[d.index]
        if (dist(pos.x, pos.z, roadX(t[0]), roadZ(t[1])) < 15) { d.index++; W.ctx.audio.play('coin'); if (d.index >= step.points.length) advance() }
        break
      }
    }
  }

  /** Where the player should go now, or null. */
  function target() {
    if (!job) return null
    const step = job.def.steps[job.step], d = job.data
    if (SCENARIOS.has(step.type)) return scenarioTarget(helpers())
    const nearest = list => { const me = W.you(); let best = null, bd = 1e9; for (const o of list) { if (o.dead) continue; const k = dist(o.x, o.z, me.x, me.z); if (k < bd) { bd = k; best = o } } return best }
    switch (step.type) {
      case 'go': case 'deliver': return point(step.at)
      case 'car': case 'chase': return d.car
      case 'kill': case 'survive': return nearest(d.foes || [])
      case 'destroy': return nearest(d.cars)
      case 'grab': return d.spot
      case 'route': case 'race': { const t = step.points[d.index]; return t && { x: roadX(t[0]), z: roadZ(t[1]) } }
    }
    return null
  }

  return {
    markers, start, update, target, fail,
    get step() { return job && job.def.steps[job.step] },
    get data() { return job && job.data },
    abort() { if (job) { cleanup(); job = null; W.markDirty() } },
    get active() { return !!job },
    get frozen() { return !!job && job.kind === 'race' && job.data.countdown > 0 },
    get countdown() { return job && job.kind === 'race' && job.data.countdown > 0 ? Math.min(3, Math.ceil(job.data.countdown)) : 0 },
    text() {
      if (!job) return ''
      const step = job.def.steps[job.step], d = job.data
      if (SCENARIOS.has(step.type)) return scenarioText(helpers())
      let s = step.text
      if (step.time) s += `  ${Math.ceil(d.t)}s`
      if (step.fragile) s += `  ${step.cargo || 'Cargo'} ${Math.round(d.cargo)}%`
      if (step.hot) s = d.armed ? `${Math.abs(d.car.speed) < step.hot ? 'FASTER! ' : ''}Stay above ${Math.round(step.hot * 3.6)} km/h. Get to the beach.  Fuse ${'▮'.repeat(Math.ceil(d.fuse * 6))}` : s
      if (step.type === 'kill' || step.type === 'survive') s += `  (${(d.foes || []).filter(f => !f.dead).length} left)`
      if (step.type === 'destroy') s += `  (${d.cars.filter(c => !c.dead).length} left)`
      if (step.type === 'chase' && d.started) s += `  ${Math.round(100 * Math.max(0, d.car.hp / d.car.maxHp - 0.3) / 0.7)}%`
      if (step.type === 'race') s += `  checkpoint ${d.index + 1}/${step.points.length}`
      return s
    },
    title: () => (job ? job.def.title : ''),
    nextStory,
    point,
  }
}
export { STORY, PROPERTIES }
