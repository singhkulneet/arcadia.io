// What there is to do: lessons, an approach and a sightseeing flight at every place, and a tour round the world.
// A Mission watches one flight and says what to do next. No DOM, no three.js.
import { PLACES, placeById } from './places.js'
import { FT } from './sim.js'
const D = Math.PI / 180

const TOUR = ['sf', 'canyon', 'nyc', 'rio', 'cape', 'alps', 'dubai', 'everest', 'tokyo', 'sydney', 'lakes', 'hawaii', 'sf']
const BEST = { everest: 'marmot', lakes: 'finch', alps: 'finch', canyon: 'finch' }

export const MISSIONS = [
  { id: 'school-1', group: 'school', title: 'First flight', place: 'sf', plane: 'finch', start: 'runway', steps: [{ t: 'takeoff' }, { t: 'climb', agl: 300 }],
    text: 'Open the throttle, ease back at speed and climb to 1,000 feet over the bay.' },
  { id: 'school-2', group: 'school', title: 'Follow the rings', place: 'sf', plane: 'finch', start: 'air', steps: [{ t: 'gates', gates: 'bay' }],
    text: 'Turns, climbs and descents: fly through eight rings between the airport and the city.' },
  { id: 'school-3', group: 'school', title: 'First landing', place: 'sf', plane: 'finch', start: 'final', dist: 4500, steps: [{ t: 'land' }],
    text: 'You are lined up with the runway. Keep the rings in the middle, ease the power off, and let it settle.' },
  { id: 'school-4', group: 'school', title: 'Once round the field', place: 'sf', plane: 'finch', start: 'runway', steps: [{ t: 'takeoff' }, { t: 'gates', gates: 'circuit' }, { t: 'land' }],
    text: 'Take off, fly a box around the airport and land where you started. The whole of flying in five minutes.' },
  ...PLACES.map(p => ({ id: 'land-' + p.id, group: 'approach', title: `${p.airports[0].name} approach`, place: p.id, best: BEST[p.id] || 'finch', short: p.airports[0].length, start: 'final', dist: 5500, steps: [{ t: 'land' }],
    text: p.id === 'everest' ? 'A short strip on a mountain shelf with a wall at the far end. One try, no going round.' : `Fly the approach and land at ${p.airports[0].name}.` })),
  ...PLACES.map(p => ({ id: 'see-' + p.id, group: 'sights', title: `${p.name} sights`, place: p.id, best: p.id === 'everest' ? 'tern' : BEST[p.id] || 'finch', start: 'air', steps: [{ t: 'gates', gates: 'sights' }],
    text: `A ring at each landmark: ${p.sights.slice(0, 3).map(s => s.name).join(', ')}${p.sights.length > 3 ? ' and more' : ''}.` })),
  ...TOUR.slice(0, -1).map((from, i) => {
    const to = TOUR[i + 1], a = placeById(from), b = placeById(to)
    return { id: `tour-${i + 1}`, group: 'tour', title: `${a.airports[0].name} to ${b.airports[0].name}`, place: from, to, best: to === 'everest' || from === 'everest' ? 'marmot' : null, short: Math.min(a.airports[0].length, b.airports[0].length), start: 'runway',
      steps: [{ t: 'takeoff' }, { t: 'climb', agl: 450 }, { t: 'cruise' }, { t: 'land' }], text: `Leg ${i + 1} of 12. Take off from ${a.name}, cruise, and land in ${b.name}.` }
  }),
]
export const missionById = id => MISSIONS.find(m => m.id === id)
export const GROUPS = [['school', 'Flight school'], ['tour', 'World tour'], ['approach', 'Approaches'], ['sights', 'Sightseeing']]

/** Great-circle distance in kilometres and initial bearing in degrees. */
export function between(a, b) {
  const p1 = a.lat * D, p2 = b.lat * D, dl = (b.lon - a.lon) * D
  const h = Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2
  return { km: 2 * 6371 * Math.asin(Math.sqrt(h)), bearing: (Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl)) / D + 360) % 360 }
}

/** Rings to fly through, for a place and a kind of flight. Each: { x, y, z, r, name }. */
export function gatesFor(world, kind, plane) {
  const a = world.airports[0], out = [], r = Math.max(110, plane.span * 5)
  const at = (along, across, agl, name) => { const x = a.x + a.dx * along - a.dz * across, z = a.z + a.dz * along + a.dx * across; out.push({ x, z, y: Math.max(a.elev + agl, world.surface(x, z) + 150), r, name }) }
  if (kind === 'circuit') { at(a.half + 1100, 0, 170); at(a.half + 2000, 900, 280); at(a.half + 900, 1800, 300); at(-a.half - 1000, 1800, 300); at(-a.half - 2900, 1000, 260); at(-a.half - 3100, 0, 190) }
  else if (kind === 'bay') { at(1500, 0, 330); at(3100, 350, 400); at(4600, 1500, 480); at(5300, 3300, 480); at(4500, 5000, 400); at(2900, 5600, 360); at(1300, 4900, 360); at(200, 3500, 330) }
  else {
    const list = []
    for (const s of world.place.sights) {
      const ll = s.gate || s.at || [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2], p = world.local(ll[0], ll[1])
      if (Math.max(Math.abs(p.x), Math.abs(p.z)) > world.size / 2 - 3000) continue
      // a ring beside a peak too high to fly over: step back towards the airport until the ground is low enough
      for (let n = 0; n < 60 && s.kind === 'peak' && world.surface(p.x, p.z) > 5300; n++) { const d = Math.hypot(a.x - p.x, a.z - p.z); p.x += (a.x - p.x) / d * 500; p.z += (a.z - p.z) / d * 500 }
      let g = world.surface(p.x, p.z)
      if (s.kind === 'peak') for (let k = 0; k < 24; k++) { const r = k < 12 ? 1200 : 2600, an = k / 12 * 6.283; g = Math.max(g, Math.min(6600, world.surface(p.x + Math.cos(an) * r, p.z + Math.sin(an) * r))) } // clear of the ridges around it
      const y = s.kind === 'peak' ? g + 240 : g + (s.h || s.towers || s.arch || 60) + 140
      list.push({ x: p.x, z: p.z, y, r: r * 1.3, name: s.name })
    }
    for (const c of world.cities) if (c.n >= 0.9) list.push({ x: c.x, z: c.z, y: world.surface(c.x, c.z) + c.tall + 180, r: r * 1.3, name: 'City centre' })
    let cx = a.x, cz = a.z // nearest first, starting from the airport
    let far = 0
    while (list.length && out.length < 5) { list.sort((p, q) => Math.hypot(p.x - cx, p.z - cz) - Math.hypot(q.x - cx, q.z - cz)); const g = list.shift(); far += Math.hypot(g.x - cx, g.z - cz); if (out.length >= 2 && far > 30000) break; out.push(g); cx = g.x; cz = g.z }
  }
  return out
}

export function landingScore(e, lvl = 1) {
  if (!e.runway) return { score: e.field ? 35 : 20, sink: e.sink, notes: [e.field ? 'On the grass beside the runway' : 'Off the airport'] }
  const a = e.runway.airport, notes = []
  const sink = Math.max(0, Math.min(100, 100 - (e.sink - 1) * 26)), centre = Math.max(20, 100 - Math.abs(e.across) / (a.width / 2) * 75)
  const from = e.reverse ? a.length - e.along : e.along, zone = from < a.length * 0.45 ? 100 : Math.max(25, 100 - (from / a.length - 0.45) * 190)
  notes.push(e.sink < 1.3 ? 'Smooth as butter' : e.sink < 2.6 ? 'A firm arrival' : 'A hard landing')
  notes.push(Math.abs(e.across) < a.width * 0.15 ? 'On the centre line' : Math.abs(e.across) < a.width * 0.35 ? 'A little off centre' : 'Near the edge')
  if (zone < 100) notes.push('Touched down long')
  return { score: Math.round(sink * 0.5 + centre * 0.3 + zone * 0.2), sink: e.sink, notes, feet: Math.round(e.sink * FT * 60) }
}

export class Mission {
  constructor(def, world, flight) { this.def = def; this.step = 0; this.time = 0; this.done = false; this.failed = null; this.result = null; this.stalls = 0; this.landing = null; this.gates = []; this.gate = 0; this.enter(world, flight) }

  /** (Re)attach to a world and a flight: at the start, and again on arriving somewhere after a cruise. */
  enter(world, flight) {
    this.world = world; this.f = flight; this.airport = world.airports[0]
    const s = this.current; if (s && s.t === 'gates') this.setGates(s.gates)
  }
  setGates(kind) { this.gates = gatesFor(this.world, kind, this.f.plane); this.gate = 0; let d = 0, x = this.f.x, z = this.f.z; for (const g of this.gates) { d += Math.hypot(g.x - x, g.z - z); x = g.x; z = g.z } this.par = d / (this.f.vs0 * 1.9) * 1.9 + 60 }
  get current() { return this.def.steps[this.step] }
  next() { this.step++; const s = this.current; if (!s) return this.finish(); if (s.t === 'gates') this.setGates(s.gates); this.changed = true }
  finish() {
    if (this.done) return
    this.done = true
    let stars = 1
    if (this.landing) stars = this.landing.score >= 80 ? 3 : this.landing.score >= 58 ? 2 : 1
    else if (this.par) stars = this.time <= this.par ? 3 : this.time <= this.par * 1.5 ? 2 : 1
    else stars = this.stalls ? 2 : 3
    this.result = { stars, time: this.time, landing: this.landing, par: this.par || 0 }
  }

  /** Call after every step of the flight, before clearing its events. */
  update(dt) {
    if (this.done || this.failed) return
    const f = this.f, s = this.current
    this.time += dt
    for (const e of f.events) {
      if (e.type === 'crash') { this.failed = e.why; return }
      if (e.type === 'stall') this.stalls++
      if (e.type === 'touchdown' && s.t === 'land') this.landing = landingScore(e, f.aid.level)
    }
    if (s.t === 'takeoff') { if (!f.onGround && f.agl > 25) this.next() }
    else if (s.t === 'climb') { if (f.y - this.airport.elev >= s.agl) this.next() }
    else if (s.t === 'gates') {
      const g = this.gates[this.gate]
      if (!g) return this.next()
      if (Math.hypot(g.x - f.x, g.y - f.y, g.z - f.z) < g.r) { this.gate++; this.passed = true; if (this.gate >= this.gates.length) this.next() }
    } else if (s.t === 'land') {
      if (f.onGround && this.landing && f.gs < 4) {
        if (f.world.runwayAt(f.x, f.z, 8) || f.world.fieldAt(f.x, f.z)) this.finish(); else this.failed = 'off'
      }
      if (f.onGround && !this.landing && f.groundTime > 1 && f.gs < 1 && this.step > 0) this.landing = { score: 30, sink: 0, notes: ['Back on the ground'] }
    }
  }
}

/** Put a flight in the air over the airport, pointed at the first ring. */
export function startAir(flight, mission, airport) {
  const g = mission.gates[0], hd = g ? Math.atan2(g.x - airport.x, -(g.z - airport.z)) : airport.rad
  const far = g ? Math.hypot(g.x - airport.x, g.z - airport.z) : 9000
  let top = 0; for (let d = 0; d <= far; d += 300) top = Math.max(top, flight.world.surface(airport.x + Math.sin(hd) * d, airport.z - Math.cos(hd) * d))
  flight.inAir({ x: airport.x, z: airport.z, alt: Math.max(airport.elev + 450, top + 350, g ? Math.min(g.y, airport.elev + 900) : 0), heading: hd, speed: flight.vs0 * 1.8 })
  mission.enter(flight.world, flight)
}
