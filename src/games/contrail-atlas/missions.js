// What there is to do: lessons, an approach and a sightseeing flight at every place, and a tour round the world.
// A Mission watches one flight and says what to do next. No DOM, no three.js.
import { PLACES, placeById } from './places.js'
import { FT } from './sim.js'
const D = Math.PI / 180

const TOUR = ['sf', 'canyon', 'nyc', 'rio', 'cape', 'alps', 'dubai', 'everest', 'tokyo', 'sydney', 'lakes', 'hawaii', 'sf']
const BEST = { everest: 'marmot', lakes: 'finch', alps: 'finch', canyon: 'finch' }

// The career: a small made-up air service, told in ten jobs. Each fixes the aeroplane, the hour and the weather.
const O = 'Odile, dispatch', T = 'Tam, mechanic', R = 'Rook, chief pilot'
const job = (n, title, o) => ({ id: 'job-' + n, group: 'career', title, ...o })
const CAREER = [
  job(1, 'First day', { place: 'sf', plane: 'finch', time: 'morning', weather: 'fair', start: 'runway', steps: [{ t: 'takeoff' }, { t: 'gates', gates: 'circuit' }, { t: 'land' }],
    text: 'Your first morning at Atlas Air Service, a three-aeroplane outfit that has not yet lost a parcel. Fly one circuit so the chief pilot can watch.',
    story: { before: [[O, 'So you are the new one. The Finch is fuelled. Rook wants one circuit, nothing fancy.'], [R, 'Round the field and back on the numbers. I will be the one on the grass with the coffee.']], after: [[R, 'That will do. You start on the mail tomorrow.'], [T, 'Bring her back like that every time and you and I will get along.']] } }),
  job(2, 'The canyon mail', { place: 'sf', to: 'canyon', plane: 'marmot', time: 'morning', weather: 'clear', start: 'runway', steps: [{ t: 'takeoff' }, { t: 'climb', agl: 450 }, { t: 'cruise' }, { t: 'land' }],
    text: 'Six sacks of mail for the rim of the Grand Canyon. The field is high and the air is thin: carry a little extra speed.',
    story: { before: [[O, 'Canyon Field has not had post in a week. The Marmot is loaded.'], [T, 'It is seven thousand feet up there. She will use more runway than you expect.']], after: [[O, 'The postmistress called. She says you waved. Do not wave, fly.']] } }),
  job(3, 'A part for Sion', { place: 'alps', plane: 'tern', time: 'afternoon', weather: 'broken', start: 'final', dist: 6500, steps: [{ t: 'land' }],
    text: 'A grounded rescue helicopter in the Rhône valley needs a gearbox today. The valley is full of broken cloud.',
    story: { before: [[O, 'The part is strapped in the Tern and you are already on the way down. Cloud is sitting on the valley walls.'], [R, 'Stay on the needles. The mountains do not move out of the way.']], after: [[T, 'Their mechanic says the helicopter flew within the hour. Good work.']] } }),
  job(4, 'Night freight', { place: 'nyc', plane: 'pelican', time: 'night', weather: 'fair', start: 'final', dist: 7000, steps: [{ t: 'land' }],
    text: 'Nineteen tonnes of freighter, a city of lights and one long runway. Your first landing after dark.',
    story: { before: [[O, 'Kennedy has you number one. The Pelican is heavy tonight, so be gentle with her.'], [R, 'Red over white on the slope lights and you are all right.']], after: [[O, 'On time. The night shift sends its thanks and a cold sandwich.']] } }),
  job(5, 'The film crew', { place: 'rio', plane: 'bramble', time: 'golden', weather: 'fair', start: 'air', steps: [{ t: 'gates', gates: 'sights' }],
    text: 'A director wants the old biplane in front of every postcard view of Rio before the light goes.',
    story: { before: [[O, 'The camera ship is behind you. Hit each mark and keep it smooth.'], [T, 'She is eighty years younger than she looks. Do not bend her.']], after: [[O, 'They want you for the sequel. I told them your rate doubled.']] } }),
  job(6, 'Storm over the bay', { place: 'tokyo', plane: 'heron', time: 'dusk', weather: 'storm', start: 'final', dist: 7000, steps: [{ t: 'land' }],
    text: 'Seventy-five passengers and a storm front crossing Tokyo Bay. Everyone else has diverted.',
    story: { before: [[O, 'Haneda is open, just. Gusts across the runway and rain on the glass.'], [R, 'Fly the aeroplane all the way to the ground. If it looks wrong, add power and go round.']], after: [[R, 'I watched the trace. I would have signed that landing myself.']] } }),
  job(7, 'The shelf', { place: 'dubai', to: 'everest', plane: 'marmot', time: 'morning', weather: 'clear', start: 'runway', steps: [{ t: 'takeoff' }, { t: 'climb', agl: 450 }, { t: 'cruise' }, { t: 'land' }],
    text: 'Medicine for a clinic above Lukla. The strip is short, steep and ends in a wall of rock. There is no second try.',
    story: { before: [[O, 'The clinic radioed at dawn. They need the box today and the weather window is short.'], [R, 'Lukla slopes uphill. Aim for the very start of it and do not float.']], after: [[O, 'The doctor says the box arrived unbroken. So, I gather, did you.'], [T, 'I have never been so glad to see mud on a Marmot.']] } }),
  job(8, 'Long haul', { place: 'sydney', to: 'hawaii', plane: 'atlas', time: 'dusk', weather: 'fair', start: 'runway', steps: [{ t: 'takeoff' }, { t: 'climb', agl: 600 }, { t: 'cruise' }, { t: 'land' }],
    text: 'Atlas Air Service has leased its first giant. Four engines, three hundred seats and eight thousand kilometres of ocean.',
    story: { before: [[O, 'Do not look at what the lease costs. Just bring her to Honolulu.'], [R, 'She is slow to answer. Think a minute ahead and she is a pussycat.']], after: [[O, 'Three hundred people clapped. I am told that is normal and you should not let it go to your head.']] } }),
  job(9, 'The air show', { place: 'cape', plane: 'zest', time: 'afternoon', weather: 'clear', start: 'air', steps: [{ t: 'gates', gates: 'bay' }],
    text: 'Cape Town is holding an air show and the service has a display slot. Thread the rings in front of the crowd.',
    story: { before: [[R, 'I flew this display for ten years. Today it is yours.'], [T, 'Full control is in the pause menu if you want to roll her. I did not tell you that.']], after: [[R, 'The crowd liked it. More to the point, so did I.']] } }),
  job(10, 'Home', { place: 'hawaii', to: 'sf', plane: 'aurelia', time: 'golden', weather: 'fair', start: 'runway', steps: [{ t: 'takeoff' }, { t: 'climb', agl: 600 }, { t: 'cruise' }, { t: 'land' }],
    text: 'One last leg: the company jet, home across the Pacific to the bay where you started.',
    story: { before: [[O, 'Rook is in the back with a folder and will not say what is in it. Fly nicely.']], after: [[R, 'The folder is a contract. Chief pilot, when I retire in the spring. You have earned it.'], [O, 'Welcome home, Captain. The Finch is fuelled, if you ever miss her.']] } }),
]

export const MISSIONS = [
  { id: 'school-1', group: 'school', title: 'First flight', place: 'sf', plane: 'finch', start: 'runway', steps: [{ t: 'takeoff' }, { t: 'climb', agl: 300 }],
    text: 'Open the throttle, ease back at speed and climb to 1,000 feet over the bay.' },
  { id: 'school-2', group: 'school', title: 'Follow the rings', place: 'sf', plane: 'finch', start: 'air', steps: [{ t: 'gates', gates: 'bay' }],
    text: 'Turns, climbs and descents: fly through eight rings between the airport and the city.' },
  { id: 'school-3', group: 'school', title: 'First landing', place: 'sf', plane: 'finch', start: 'final', dist: 4500, steps: [{ t: 'land' }],
    text: 'You are lined up with the runway. Keep the rings in the middle, ease the power off, and let it settle.' },
  { id: 'school-4', group: 'school', title: 'Once round the field', place: 'sf', plane: 'finch', start: 'runway', steps: [{ t: 'takeoff' }, { t: 'gates', gates: 'circuit' }, { t: 'land' }],
    text: 'Take off, fly a box around the airport and land where you started. The whole of flying in five minutes.' },
  ...CAREER,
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
export const GROUPS = [['school', 'Flight school'], ['career', 'Atlas Air Service'], ['tour', 'World tour'], ['approach', 'Approaches'], ['sights', 'Sightseeing']]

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
