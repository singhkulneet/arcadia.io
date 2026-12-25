// Things that happen on the street between jobs: a mugging to break up, a stranger who needs a lift, a gang car out for you.
import { makePerson, spawnPed, walk } from './folk.js'
import { spawnTraffic, driveTo } from './cars.js'
import { BLOCK, NX, NZ, ROAD, WALK, roadX, roadZ } from './map.js'
import { STORY } from './story.js'
import { VEHICLES } from './data.js'
import { dist, clamp, pick } from './util.js'

const RIDES = [
  ['My wedding is in ten minutes. I’m the groom. I think.', 'If she asks, traffic was murder.'],
  ['Follow that… no. Just drive. I’ve always wanted to say it.', 'Worth every cent.'],
  ['The bus comes every ten minutes, they said. That was Tuesday.', 'You’re a saint. A fast, frightening saint.'],
  ['I need to be somewhere I can say I was all night.', 'You never saw me. Here, for your poor memory.'],
  ['My parole officer thinks I’m at work. So, work. Quickly.', 'I was never in this car. Neither were you.'],
  ['I just sold a boat that wasn’t mine. Anywhere but here.', 'Keep the change. It isn’t mine either.'],
]
const THANKS = ['Thank you! Nobody ever stops in this city.', 'My rent was in there. Bless you, you terrifying man.', 'You got it back! Take this. No, take it.']

export function createEvents(W, api) {
  let cur = null, timer = 35
  const you = () => W.you()
  const save = () => W.ctx.save.data
  const done = id => save().story > STORY.findIndex(s => s.id === id)

  function end() {
    if (!cur) return
    for (const p of cur.people || []) p.gone = true
    if (cur.car && !cur.car.dead) { cur.car.mode = 'parked'; cur.car.driver = null }
    cur = null
    timer = 45 + Math.random() * 60
  }

  const kinds = {
    mugging() {
      const victim = spawnPed(W, you(), 40, 75)
      if (!victim) return null
      Object.assign(victim, { kind: 'actor', loop: null, surrender: false })
      const thief = makePerson('runner', victim.x + 1.2, victim.z + 0.4, { shirt: 0x1d1d22, pants: 0x1d1d22, cap: 0x15161b, name: 'thief' })
      W.people.push(thief)
      api.say([['Stranger', 'HEY! That’s my bag! Somebody stop him!']])
      return {
        kind: 'mugging', people: [victim, thief], t: 50, corner: null, age: 0,
        blip: () => ({ x: thief.x, z: thief.z, color: '#58c7ff', icon: '?' }),
        target: () => thief,
        text: () => 'Stop the thief',
        update(dt) {
          const me = you(), away = dist(me.x, me.z, thief.x, thief.z)
          this.age += dt
          if (!this.corner || dist(thief.x, thief.z, this.corner.x, this.corner.z) < 3) {
            const i = clamp(Math.round(thief.x / BLOCK + NX / 2), 0, NX), j = clamp(Math.round(thief.z / BLOCK + NZ / 2), 0, NZ)
            const options = [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]].filter(([a, b]) => a >= 0 && a <= NX && b >= 0 && b <= NZ).map(([a, b]) => ({ x: roadX(a) + ROAD + WALK * 0.5, z: roadZ(b) + ROAD + WALK * 0.5 }))
            options.sort((a, b) => dist(b.x, b.z, me.x, me.z) - dist(a.x, a.z, me.x, me.z))
            this.corner = options[0]
          }
          thief.px = thief.x; thief.pz = thief.z; thief.ph = thief.h
          walk(thief, Math.atan2(this.corner.x - thief.x, this.corner.z - thief.z), Math.max(3.8, W.diff.mix([5.4, 6.2, 6.8]) - this.age * 0.05), dt, W)
          if (away < (W.player.car ? 3.2 : 1.8)) {
            const pay = Math.round((120 + Math.random() * 230) * W.diff.reward)
            thief.down = 99
            api.money(pay); api.say([['Stranger', pick(THANKS)]]); W.ctx.toast(`Bag returned: $${pay}`)
            save().good = (save().good || 0) + 1
            cur = { ...this, update(dt) { if ((this.t2 = (this.t2 || 4) - dt) <= 0) end() }, blip: () => null, target: () => null, text: () => '' }
          } else if ((this.t -= dt) <= 0 || away > 140) end()
        },
      }
    },
    ride() {
      const car = W.player.car
      if (!car || car.type === 'taxi' || car.type === 'bike') return null
      const rider = spawnPed(W, you(), 45, 85)
      if (!rider) return null
      Object.assign(rider, { kind: 'actor', loop: null, surrender: true })
      const lines = pick(RIDES)
      W.ctx.toast('Someone is waving you down')
      return {
        kind: 'ride', people: [rider], t: 60, to: null,
        blip() { const p = this.to || rider; return { x: p.x, z: p.z, color: '#58c7ff', icon: '?' } },
        target() { return this.to || rider },
        text() { return this.to ? `Drop them off  ${Math.ceil(Math.max(0, this.t))}s` : 'Someone needs a lift' },
        update(dt) {
          const c = W.player.car, me = you()
          this.t -= dt
          if (!this.to) {
            if (this.t <= 0 || dist(me.x, me.z, rider.x, rider.z) > 160) return end()
            if (c && dist(c.x, c.z, rider.x, rider.z) < 7 && Math.abs(c.speed) < 3) {
              let b
              for (let k = 0; k < 20 && (!b || dist(b.x0, b.z0, c.x, c.z) < 240); k++) b = pick(W.map.blocks)
              const d = dist(c.x, c.z, roadX(b.i) + BLOCK / 2, roadZ(b.j + 1))
              this.to = { x: roadX(b.i) + BLOCK / 2, z: roadZ(b.j + 1) - 3.4 }
              this.pay = Math.round(d * 0.9); this.t = d / W.diff.mix([8, 10.5, 13]) + 18
              rider.gone = true
              api.say([['Stranger', lines[0]]])
            }
          } else if (!c) { W.ctx.toast('Your passenger walked off'); end() }
          else if (dist(c.x, c.z, this.to.x, this.to.z) < 8 && Math.abs(c.speed) < 3) {
            const pay = Math.round((this.pay + Math.max(0, this.t) * 4) * W.diff.reward)
            api.money(pay); api.say([['Stranger', lines[1]]]); W.ctx.toast(`Lift given: $${pay}`)
            save().good = (save().good || 0) + 1
            end()
          } else if (this.t < -20) { api.say([['Stranger', 'Stop the car. I’ll walk. I’ll crawl.']]); end() }
        },
      }
    },
    ambush() {
      if (!done('lastorders') || W.diff.level === 0 && Math.random() < 0.5) return null
      const car = spawnTraffic(W, you(), 70, 130)
      if (!car) return null
      const boss = save().story > STORY.findIndex(s => s.id === 'rook')
      Object.assign(car, { type: 'sedan', spec: VEHICLES.sedan, mode: 'ram', ai: {}, color: boss ? 0x15161b : 0x1f8b91, hp: [50, 80, 110][W.diff.level], gunT: 3, event: true })
      car.maxHp = car.hp
      api.say([['Dez', boss ? 'Black sedan. Vale’s people. Here we go.' : 'Teal paint. Kings. Here we go.']])
      return {
        kind: 'ambush', car, t: 70,
        blip: () => ({ x: car.x, z: car.z, color: '#ff4d4d', icon: '' }),
        target: () => null,
        text: () => '',
        update(dt) {
          const me = you(), away = dist(me.x, me.z, car.x, car.z)
          if (car.dead || car.hp <= 0) { api.drop(car.x + 2, car.z, 300 + Math.round(Math.random() * 400)); cur = null; timer = 60 + Math.random() * 60; return }
          if ((this.t -= dt) <= 0 || away > 260 || !W.cars.includes(car) || car.mode !== 'ram') return end()
          driveTo(car, me.x, me.z, dt, W, { speed: car.spec.top * W.diff.mix([0.6, 0.74, 0.88]), stopAt: W.player.car ? 7 : 11 })
          car.gunT -= dt
          if (car.gunT <= 0 && away < 30 && W.map.sees(car.x, car.z, me.x, me.z)) { car.gunT = W.diff.mix([2.6, 1.7, 1.1]); W.shoot(car, 'pistol', Math.atan2(me.x - car.x, me.z - car.z), away) }
        },
      }
    },
  }

  return {
    get current() { return cur },
    /** Starts one by name, for tests. */
    start(kind) { end(); cur = kinds[kind](); return !!cur },
    end,
    update(dt, busy) {
      if (busy || W.missions.active) { if (cur) end(); timer = Math.max(timer, 25); return }
      if (cur) return cur.update(dt)
      if (W.wanted) return
      if ((timer -= dt) > 0) return
      const order = W.player.car ? ['ride', 'ambush', 'mugging'] : ['mugging', 'ambush']
      const first = Math.random() < 0.22 ? 'ambush' : order[0]
      cur = kinds[first]() || kinds[order[order.length - 1]]()
      if (!cur) timer = 15
    },
    blip: () => (cur && cur.blip ? cur.blip() : null),
    target: () => (cur ? cur.target() : null),
    text: () => (cur ? cur.text() : ''),
  }
}
