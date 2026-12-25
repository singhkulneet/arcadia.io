// Contrail Atlas: a flight simulator over real places. This file runs the menus and a flight around world.js (the ground),
// sim.js (the aeroplane), pilot.js (the autopilot), missions.js (what to do) and view.js (the picture).
import { PLACES, placeById } from './places.js'
import { PLANES, planeById } from './hangar.js'
import { LAND } from './land/index.js'
import { loadWorld } from './world.js'
import { Flight, STEP, KT, FT, seeded } from './sim.js'
import { Pilot } from './pilot.js'
import { MISSIONS, missionById, Mission, landingScore, startAir, between } from './missions.js'
import { View, CAMERAS } from './view.js'
import { TIMES, WEATHER } from './sky.js'
import { createHud } from './hud.js'
import { createScreens } from './screens.js'
import { createSound } from './sound.js'
import { el } from './dom.js'
import { CSS } from './style.js'
import * as THREE from 'three'

const D = Math.PI / 180
const clamp = (v, a, b) => v < a ? a : v > b ? b : v
const newCareer = () => ({ flights: 0, landings: 0, smooth: 0, bestLanding: 0, places: [], km: 0, gates: 0, tours: 0, lukla: 0, night: 0, topSpeed: 0, topAlt: 0, crashes: 0, jobs: 0 })
const newSave = () => ({ full: false, plane: 'finch', place: 'sf', time: 'morning', weather: 'fair', begin: 'runway', cam: 'chase', invert: false, auto: true, hints: 0, stars: {}, career: newCareer() })
const totalStars = d => Object.values((d && d.stars) || {}).reduce((a, b) => a + (b || 0), 0)
const WIND = [0.3, 0.8, 1.25].map(k => ({ k }))
const RATES = [1, 2, 4, 8], WARP = [60, 240, 900, 3200, 12000]
const WHY = { hard: 'That arrival was harder than the wheels can take. Ease the nose up just above the runway.', water: 'Into the water. Keep an eye on your height.', terrain: 'Flew into the hillside. Climb early, or go round it.', gear: 'Landed with the wheels up.', attitude: 'Touched down crooked: level the wings and keep the nose a little up.', off: 'Stopped off the airfield.' }

const controls = {
  sets: {
    play: {
      actions: {
        powerUp: { keys: ['KeyW', 'Equal', 'PageUp'], pad: ['RT'], label: 'More power' },
        powerDown: { keys: ['KeyS', 'Minus', 'PageDown'], pad: ['LT'], label: 'Less power' },
        brake: { keys: ['Space', 'KeyB'], pad: ['A'], label: 'Brakes: wheels on the ground, air brakes in the air' },
        gear: { keys: ['KeyG'], pad: ['X'], label: 'Wheels up or down' },
        flaps: { keys: ['KeyF'], pad: ['Y'], label: 'Flaps: up, half, full' },
        cam: { keys: ['KeyC'], pad: ['B'], label: 'Change the view' },
        ap: { keys: ['KeyZ'], pad: ['RB'], label: 'Autopilot: hold heading and height' },
        rate: { keys: ['KeyT'], pad: ['LB'], label: 'Make time run faster' },
        yawLeft: { keys: ['KeyQ'], label: 'Rudder left' },
        yawRight: { keys: ['KeyE'], label: 'Rudder right' },
      },
      axes: {
        roll: { neg: ['ArrowLeft'], pos: ['ArrowRight'], pad: 'LX', label: 'Bank left and right' },
        pitch: { neg: ['ArrowUp'], pos: ['ArrowDown'], pad: 'LY', label: 'Nose down and up' },
        rudder: { neg: ['KeyA'], pos: ['KeyD'], label: 'Rudder' },
        lookX: { pad: 'RX' }, lookY: { pad: 'RY' },
      },
      touch: {
        left: { type: 'stick', x: 'roll', y: 'pitch' },
        right: [{ action: 'powerUp', label: 'Power +', size: 'l' }, { action: 'powerDown', label: 'Power −', size: 'l' }, { action: 'brake', label: 'Brake' }, { action: 'yawLeft', label: '◄ Yaw', size: 's' }, { action: 'yawRight', label: 'Yaw ►', size: 's' }],
        look: true,
      },
    },
    // crossing between places: nothing to steer, and the panel's buttons need the whole screen
    cruise: { actions: { cam: { keys: ['KeyC'], pad: ['B'], label: 'Change the view' } } },
    menu: { ui: true },
  },
  start: 'menu',
}

async function create(ctx) {
  const style = document.createElement('style'); style.textContent = CSS
  const root = el('div.ca-root')
  ctx.ui.append(style, root)

  const save = ctx.save.data
  for (const [k, v] of Object.entries(newSave())) if (save[k] === undefined) save[k] = v
  for (const [k, v] of Object.entries(newCareer())) if (save.career[k] === undefined) save.career[k] = v
  if (!placeById(save.place)) save.place = 'sf'
  if (planeById(save.plane).need > totalStars(save)) save.plane = 'finch'

  const view = new View(ctx)
  const sound = createSound(ctx.audio)
  const aid = { get level() { return ctx.difficulty.assist } }
  // full control: the stick rolls and pitches as far as you like, with nothing levelling the wings for you
  const flyAid = { get level() { return save.full ? Math.min(ctx.difficulty.assist, 0.44) : ctx.difficulty.assist } }
  const windy = ctx.difficulty.mix(WIND)
  const hash = new URLSearchParams(location.hash.slice(1))

  let mode = 'menu'              // menu | flight | cruise
  let world = null, flight = null, pilot = null, mission = null, opt = null
  let stick = { x: 0, y: 0 }, power = 0, rate = 0, ap = false, endIn = 0, over = false, cruise = null, busy = false, whiteOut = 0, lastDevice = '', shown = false, lastStep = -1, lastGate = -1, landedFree = null
  const P3 = new THREE.Vector3()

  const hud = createHud(root, {
    cam: () => nextCam(), gear: () => toggleGear(), flaps: () => cycleFlaps(), ap: () => toggleAp(), rate: () => cycleRate(),
    cruise: d => { if (!cruise) return; ctx.audio.play('click'); if (d === 0) cruise.t = Math.max(cruise.t, 0.999); else cruise.warp = clamp(cruise.warp + d, 0, WARP.length - 1) },
  })
  const screens = createScreens(root, { sound: n => ctx.audio.play(n), device: () => ctx.input.device, go: (name, arg) => go(name, arg), exit: () => ctx.exit() })

  const unlocked = () => PLANES.filter(p => p.need <= totalStars(save))
  const fits = (m, p) => !m.short || p.runway <= m.short
  const openFor = m => {
    if (m.group === 'tour') { const i = +m.id.split('-')[1]; return i === 1 ? !!save.stars['school-3'] || !!save.stars['tour-1'] : !!save.stars[`tour-${i - 1}`] }
    if (m.group === 'career') { const i = +m.id.split('-')[1]; return i === 1 ? !!save.stars['school-1'] || !!save.stars['job-1'] : !!save.stars[`job-${i - 1}`] }
    if (m.group === 'school') { const i = +m.id.split('-')[1]; return i === 1 || !!save.stars[`school-${i - 1}`] || !!save.stars[m.id] }
    return true
  }
  const nextMission = () => MISSIONS.find(m => m.group === 'school' && !save.stars[m.id]) || MISSIONS.find(m => m.group === 'career' && !save.stars[m.id]) || MISSIONS.find(m => m.group === 'tour' && !save.stars[m.id]) || MISSIONS.find(m => !save.stars[m.id]) || MISSIONS[4]

  // ---------------------------------------------------------------- the aeroplane behind the menus
  async function demo(placeId = save.place, planeId = save.plane) {
    if (world && world.place.id === placeId && flight && flight.plane.id === planeId && mode === 'menu' && !cruise) return
    const w = await loadWorld(placeById(placeId), LAND[placeId])
    world = w; mission = null; cruise = null
    view.setCruise(null)
    view.setSky(TIMES.find(t => t.id === (hash.get('time') || 'golden')), WEATHER.find(t => t.id === 'fair'))
    view.setWorld(w); view.setPlane(planeById(planeId)); view.setRings([])
    const a = w.airports[0]
    flight = new Flight({ world: w, plane: planeById(planeId), aid: { level: 1 } })
    const pts = [0, 1, 2, 3, 4, 5].map(i => { const an = i / 6 * 6.283, x = a.x + Math.cos(an) * 3200, z = a.z + Math.sin(an) * 3200; return { x, z, alt: Math.max(a.elev + 420, w.surface(x, z) + 380) } })
    flight.inAir({ x: pts[5].x, z: pts[5].z, alt: pts[5].alt, heading: Math.atan2(pts[0].x - pts[5].x, -(pts[0].z - pts[5].z)), speed: flight.vs0 * 1.7 })
    pilot = new Pilot(flight).fly(pts, true)
    view.mode = 'chase'; view.orbit.yaw = 2.4; view.orbit.pitch = -0.08; view.fwd.set(flight.f[0], 0, flight.f[2])
  }

  function toMenu() {
    mode = 'menu'; over = false; cruise = null; ap = false; rate = 0
    ctx.setControls('menu')
    hud.show(false); hud.white(0); whiteOut = 0
    sound.quiet(); sound.menu()
  }

  async function go(name, arg) {
    if (busy) return
    if (mode !== 'menu') { toMenu(); busy = true; try { await demo() } finally { busy = false } }
    if (name === 'title') return screens.title(save, totalStars(save), nextMission(), ['Trainee', 'Trainee', 'Line pilot', 'Line pilot', 'First officer', 'First officer', 'Senior first officer', 'Captain', 'Captain', 'Senior captain', 'Chief pilot'][Math.min(10, save.career.jobs || 0)])
    if (name === 'missions') return screens.missions(save, openFor)
    if (name === 'help') return screens.help(save.invert, () => { save.invert = !save.invert; ctx.save.commit(); go('help') }, save.full, () => { save.full = !save.full; ctx.save.commit(); go('help') })
    if (name === 'hangar') return screens.hangar(save, totalStars(save), async id => { save.plane = id; ctx.save.commit(); busy = true; try { await demo(save.place, id) } finally { busy = false } go('hangar') })
    if (name === 'brief') {
      const m = missionById(arg), planes = unlocked().filter(p => fits(m, p))
      let plane = m.plane || (planes.some(p => p.id === save.plane) ? save.plane : (planes.find(p => p.id === m.best) || planes[0]).id)
      if (!opt || opt.mission !== m.id) opt = { mission: m.id, plane, time: m.time || save.time, weather: m.weather || (m.group === 'school' ? 'fair' : save.weather) }
      return screens.brief(m, save, opt, change => { Object.assign(opt, change); if (m.time) return go('brief', arg); if (change.time) save.time = change.time; if (change.weather) save.weather = change.weather; go('brief', arg) }, () => start({ mission: m.id, place: m.place, plane: opt.plane, time: opt.time, weather: opt.weather, begin: m.start }), planes)
    }
    if (name === 'free') {
      if (!opt || opt.mission) opt = { mission: null, place: save.place, plane: save.plane, time: save.time, weather: save.weather, begin: save.begin }
      return screens.free(opt, change => { Object.assign(opt, change); Object.assign(save, change); go('free') }, () => start({ ...opt }), unlocked(), save.career.places)
    }
  }

  // ---------------------------------------------------------------- a flight
  async function start(o) {
    if (busy) return
    busy = true
    try {
      screens.hide()
      const def = o.mission ? missionById(o.mission) : null, P = planeById(o.plane)
      world = await loadWorld(placeById(o.place), LAND[o.place])
      view.setCruise(null)
      view.setSky(TIMES.find(t => t.id === o.time) || TIMES[1], WEATHER.find(t => t.id === o.weather) || WEATHER[1])
      view.setWorld(world); view.setPlane(P)
      const a = world.airports[0], wx = view.weather
      flight = new Flight({ world, plane: P, aid: flyAid, random: seeded((Date.now() ^ (save.career.flights * 7919)) >>> 0), auto: save.auto, wind: { from: (a.heading + 25 + save.career.flights * 37) % 360, speed: wx.wind * windy.k, gust: wx.gust * windy.k } })
      if (o.begin === 'runway') flight.onRunway(a); else if (o.begin === 'final') flight.onFinal(a, def && def.dist ? def.dist : 6000)
      else flight.inAir({ x: a.x, z: a.z, alt: a.elev + 700, heading: a.rad, speed: flight.vs0 * 1.8 })
      mission = def ? new Mission(def, world, flight) : null
      if (def && o.begin === 'air') startAir(flight, mission, a)
      pilot = new Pilot(flight)
      power = flight.input.throttle; stick.x = stick.y = 0; ap = false; rate = 0; over = false; endIn = 0; cruise = null; lastStep = -1; lastGate = -1; landedFree = null
      opt = o; mode = 'flight'; flight.autoAlways = save.full && save.auto
      view.mode = save.cam; view.orbit.yaw = view.orbit.pitch = 0; view.orbit.idle = 9; view.fwd.set(flight.f[0], 0, flight.f[2])
      save.career.flights++
      if (!save.career.places.includes(o.place)) save.career.places.push(o.place)
      ctx.setControls('play'); hud.show(true); hud.cruise(null); sound.song(true); ctx.audio.song(null)
      view.effects.clear(); rings(); firstHint(o.begin)
    } finally { busy = false }
  }

  function rings() {
    const list = []
    if (mission && mission.current && mission.current.t === 'gates') for (const g of mission.gates) list.push({ ...g, kind: 1 })
    else if (mission && mission.current && mission.current.t === 'land' && aid.level > 0.45) {
      const a = mission.airport, gl = Math.tan(a.approach.glide * D), aim = Math.min(260, a.length * 0.22)
      for (let d = 600; d <= Math.min(a.approach.dist, 6000); d += 600) list.push({ x: a.x - a.dx * (a.half - aim + d), z: a.z - a.dz * (a.half - aim + d), y: a.elev + d * gl + flight.plane.gearH, r: 40 + flight.plane.span * 1.2, kind: 2, flat: true, from: { x: a.x, y: 0, z: a.z } })
    }
    view.setRings(list); lastGate = -1
  }

  function firstHint(begin) {
    const d = ctx.input.device, back = save.invert ? (d === 'touch' ? 'push the stick up' : 'push forward') : (d === 'touch' ? 'pull the stick down' : d === 'pad' ? 'pull the stick back' : 'press the down arrow')
    if (begin === 'runway') hud.note(d === 'touch' ? `Hold Power + until the bar is full. Keep straight with the stick, and at ${Math.round(flight.vs1 * 1.15 * KT)} knots ${back} a little.` : d === 'pad' ? `Squeeze the right trigger for full power. At ${Math.round(flight.vs1 * 1.15 * KT)} knots ${back} a little.` : `Hold W for full power. Steer with the arrows, and at ${Math.round(flight.vs1 * 1.15 * KT)} knots ${back}.`, 11)
    else if (begin === 'final') hud.note(`The runway is straight ahead. Follow the rings down, keep about ${Math.round(flight.vs1 * 1.3 * KT)} knots, and just above the runway take the power off and ${back} gently.`, 11)
    else hud.note(mission ? `Fly through the gold ring. To climb, ${back}; add power to keep your speed.` : `You are over ${world.place.name}. To climb, ${back}. The View button changes the camera.`, 9)
  }

  const nextCam = () => { const label = view.nextCamera(); save.cam = view.mode; ctx.audio.play('click'); hud.note(label + ' view', 1.5) }
  function toggleGear() { if (!flight || !flight.plane.retract || flight.onGround) return; flight.auto = false; flight.input.gear = !flight.input.gear; sound.gear() }
  function cycleFlaps() { if (!flight || flight.plane.noFlaps) return; flight.auto = false; flight.input.flaps = (flight.input.flaps + 1) % 3; sound.flaps() }
  function toggleAp() { if (!flight || flight.onGround || mode !== 'flight') return; ap = !ap; if (ap) pilot.keep(flight.heading, flight.y, Math.max(flight.ias, flight.vs0 * 1.4)); ctx.audio.play('click'); hud.note(ap ? 'Autopilot on: holding this heading and height. Move the stick to take over.' : 'Autopilot off', 3) }
  function cycleRate() { if (mode !== 'flight') return; rate = (rate + 1) % RATES.length; if (flight.agl < 60 && !flight.onGround) rate = 0; ctx.audio.play('click') }

  // ---------------------------------------------------------------- crossing to another place
  function beginCruise(toId) {
    const from = world.place, to = placeById(toId), hop = between(from, to), P = flight.plane
    const alt = P.engine === 'jet' ? 11000 : P.engines > 1 ? 7200 : 4200
    cruise = { from, to, km: hop.km, t: 0, warp: 2, phase: 'up', timer: 0.5, alt, swapped: false, speed: P.engine === 'jet' ? Math.min(P.vne * 0.92, 235) : Math.min(P.vne * 0.85, flight.vs0 * 2.6) }
    const eta = w => hop.km * 1000 / (cruise.speed * WARP[w]); cruise.warp = WARP.reduce((b, _, i) => Math.abs(eta(i) - 40) < Math.abs(eta(b) - 40) ? i : b, 0)
    mode = 'cruise'; ap = false; rate = 0
    ctx.setControls('cruise')
    hud.note(`Climbing away from ${from.name}`, 3)
  }
  async function arrive() {
    busy = true
    try {
      const c = cruise
      world = await loadWorld(c.to, LAND[c.to.id])
      view.setCruise(null); view.setWorld(world)
      const a = world.airports[0]
      flight.world = world; flight.onFinal(a, 7500); power = flight.input.throttle
      if (mission) { mission.enter(world, flight); mission.next() }
      pilot = new Pilot(flight)
      if (!save.career.places.includes(c.to.id)) save.career.places.push(c.to.id)
      save.career.km += c.km; save.place = c.to.id; opt.place = c.to.id
      cruise = null; mode = 'flight'; ctx.setControls('play'); view.fwd.set(flight.f[0], 0, flight.f[2]); hud.cruise(null); rings(); lastStep = mission ? mission.step : -1
      hud.note(`Descending into ${c.to.name}. ${a.name} is straight ahead.`, 8)
      ctx.save.commit()
    } finally { busy = false }
  }
  function cruiseStep(dt) {
    const c = cruise, f = flight
    if (c.phase === 'up') { whiteOut = Math.min(1, whiteOut + dt * 2.5); if ((c.timer -= dt) <= 0 && whiteOut >= 1) { f.inAir({ x: 0, z: 0, alt: c.alt, heading: between(c.from, c.to).bearing * D, speed: c.speed }); f.y = c.alt; f.input.throttle = power = 0.75; f.wind = { from: 0, speed: 0, gust: 0 }; view.setCruise(c.alt); view.fwd.set(f.f[0], 0, f.f[2]); pilot = new Pilot(f).keep(f.heading, c.alt, c.speed / Math.sqrt(1.225 / (1.225 * Math.exp(-c.alt / 8500)))); c.phase = 'over' } return }
    if (c.phase === 'over') {
      whiteOut = Math.max(0, whiteOut - dt * 1.5)
      pilot.update(); f.step(); f.events.length = 0
      // the aeroplane stays over the middle and the clouds slide by underneath
      view.drift.x -= f.x; view.drift.y -= f.z; f.x = 0; f.z = 0
      c.t = Math.min(1, c.t + f.gs * WARP[c.warp] * dt / (c.km * 1000))
      const left = (1 - c.t) * c.km, secs = left * 1000 / (Math.max(50, f.gs) * WARP[c.warp])
      hud.cruise({ from: c.from, to: c.to, progress: c.t, text: `${c.from.name} to ${c.to.name} · ${Math.round(left).toLocaleString('en')} km to go · about ${secs > 90 ? Math.round(secs / 60) + ' min' : Math.max(1, Math.round(secs)) + ' s'} at this pace` })
      if (c.t >= 1) { c.phase = 'down'; c.timer = 0.4 }
      return
    }
    whiteOut = Math.min(1, whiteOut + dt * 2.5)
    if ((c.timer -= dt) <= 0 && whiteOut >= 1 && !busy) arrive()
  }

  // ---------------------------------------------------------------- how a flight ends
  function finish() {
    const r = mission.result, def = mission.def, before = totalStars(save), c = save.career
    const best = Math.max(save.stars[def.id] || 0, r.stars)
    save.stars[def.id] = best
    if (def.group === 'career') c.jobs = Math.max(c.jobs || 0, +def.id.split('-')[1])
    if (def.group === 'tour') c.tours = Math.max(c.tours, +def.id.split('-')[1])
    save.hints++
    ctx.save.commit()
    const now = totalStars(save), gifts = PLANES.filter(p => p.need > before && p.need <= now)
    ctx.audio.play('win')
    const i = MISSIONS.indexOf(def), nxt = MISSIONS[i + 1] && MISSIONS[i + 1].group === def.group ? MISSIONS[i + 1] : nextMission()
    showResult({ title: def.title, say: def.story && def.story.after, stars: r.stars, landing: r.landing, par: r.par, time: r.time, gifts, next: nxt && nxt.id !== def.id && openFor(nxt) ? nxt : null, keep: () => { screens.hide(); mission = null; over = false; mode = 'flight'; ctx.setControls('play'); hud.show(true); view.setRings([]); sound.song(true); ctx.audio.song(null) } })
  }
  function showResult(r) {
    over = true; sound.quiet(); hud.show(false); ctx.setControls('menu')
    const o = { ...opt }
    screens.result({ ...r, again: () => start(o) })
  }

  function handle(e) {
    const c = save.career
    if (e.type === 'liftoff') hud.note('Airborne. Hold the nose a little above the horizon and let the speed build.', 5)
    else if (e.type === 'touchdown') {
      sound.touchdown(e.sink); view.effects.smoke(flight); ctx.input.rumble(Math.min(1, 0.3 + e.sink * 0.2), 160)
      const s = landingScore(e, aid.level)
      c.landings++; c.bestLanding = Math.max(c.bestLanding, e.runway ? s.score : 0); if (e.sink < 1.3 && e.runway) c.smooth++
      if (view.state.night > 0.5 && e.runway) c.night++
      if (e.runway && e.runway.airport.id === 'LUA') c.lukla++
      if (!mission || mission.current.t !== 'land') { landedFree = s; hud.note(`Down. Landing score ${s.score}: ${s.notes.join(', ').toLowerCase()}.`, 6) } else hud.note(`${s.notes[0]}. Brake to a stop.`, 5)
    } else if (e.type === 'stopped') { if (landedFree) { landedFree = null; ctx.save.commit() } }
    else if (e.type === 'crash') { sound.crash(); ctx.input.rumble(1, 400); c.crashes++; endIn = 1.8 }
  }

  await demo(hash.get('place') && placeById(hash.get('place')) ? hash.get('place') : save.place)
  toMenu()
  go('title')

  return {
    update(dt) {
      if (mode === 'menu') { if (flight && pilot && !busy) { pilot.update(); flight.step(); flight.events.length = 0 } return }
      if (busy) return
      const inp = ctx.input, f = flight
      if (mode === 'cruise') { if (inp.pressed('cam')) nextCam(); cruiseStep(dt); return }
      if (over) return
      // ---- the controls
      const quick = inp.device === 'keys' ? 7 : 16, tx = inp.axis('roll'), ty = inp.axis('pitch') * (save.invert ? -1 : 1)
      stick.x += (tx - stick.x) * Math.min(1, dt * quick); stick.y += (ty - stick.y) * Math.min(1, dt * quick)
      power = clamp(power + (inp.value('powerUp') - inp.value('powerDown')) * dt * 0.55, 0, 1)
      if (inp.pressed('cam')) nextCam()
      if (inp.pressed('gear')) toggleGear()
      if (inp.pressed('flaps')) cycleFlaps()
      if (inp.pressed('ap')) toggleAp()
      if (inp.pressed('rate')) cycleRate()
      if (ap && (Math.abs(tx) > 0.3 || Math.abs(ty) > 0.3 || f.onGround)) { ap = false; hud.note('Autopilot off: you have control', 2.5) }
      const look = inp.look(); view.lookBy(look.x || inp.axis('lookX') * 9, look.y || inp.axis('lookY') * 7)
      if (rate && !f.onGround && f.agl < 60) { rate = 0; hud.note('Back to normal time near the ground', 2.5) }
      const n = f.crashed ? 1 : RATES[rate]
      for (let i = 0; i < n; i++) {
        if (ap) { pilot.update(); power = f.input.throttle } else { f.input.roll = stick.x; f.input.pitch = stick.y; f.input.yaw = clamp(inp.axis('rudder') + inp.value('yawRight') - inp.value('yawLeft'), -1, 1); f.input.throttle = power; f.input.brake = inp.value('brake') }
        const gearWas = f.input.gear, flapWas = f.input.flaps
        f.step()
        if (f.input.gear !== gearWas) sound.gear(); if (f.input.flaps !== flapWas) sound.flaps()
        if (mission) mission.update(STEP)
        for (const e of f.events) handle(e)
        f.events.length = 0
        save.career.km += f.gs * STEP / 1000
        if (mission && (mission.done || mission.failed)) break
      }
      const c = save.career; if (!f.onGround) { c.topSpeed = Math.max(c.topSpeed, Math.round(f.ias * KT)); c.topAlt = Math.max(c.topAlt, Math.round(f.y * FT / 100) * 100) }
      // ---- the flight plan
      if (mission) {
        if (mission.step !== lastStep) {
          lastStep = mission.step; const s = mission.current
          if (s) { rings(); if (s.t === 'cruise') beginCruise(mission.def.to); else if (s.t === 'land' && mission.step > 0 && !cruise) hud.note(`Now land at ${mission.airport.name}. Line up with the runway and follow the rings down.`, 7); else if (s.t === 'climb') hud.note(`Climb to ${Math.round((mission.airport.elev + s.agl) * FT / 100) * 100} feet.`, 5) }
        }
        if (mission.gate !== lastGate) { if (lastGate >= 0 && mission.gate > lastGate) { sound.ring(); c.gates++ } lastGate = mission.gate }
        if (mission.done && !over) { if (!endIn) endIn = 1.2; if ((endIn -= dt) <= 0) finish() }
        else if (mission.failed && !over) { if (!endIn) endIn = 1.6; if ((endIn -= dt) <= 0) { ctx.save.commit(); showResult({ title: mission.def.title, failed: 'Not this time', why: WHY[mission.failed] || 'The flight ended early.' }) } }
      } else if (f.crashed && !over && (endIn -= dt) <= 0) { ctx.save.commit(); showResult({ title: world.place.name, failed: 'That one hurt', why: WHY[f.crashed] || '' }) }
    },

    render(alpha, frameDt) {
      const dt = Math.min(0.1, frameDt || STEP), f = flight
      if (!f) return
      if (mode === 'menu') { view.orbit.yaw += dt * 0.06; view.orbit.idle = 0; view.follow(f, alpha, dt, true); view.draw(dt); return }
      view.follow(f, busy || over ? 1 : alpha, dt)
      // rain falls under a dark sky, below and inside the cloud; cloud itself is bumpy
      const wet = mode === 'flight' && view.weather.dark ? Math.min(1, view.weather.dark * 1.8) * (f.y < ((view.clouds.layout || {}).base || 0) + 500 ? 1 : 0) : 0
      f.rough = mode === 'flight' ? view.clouds.inside * (0.35 + (view.weather.dark || 0)) : 0
      view.effects.update(dt, f, mode === 'cruise' && cruise && cruise.phase === 'over', wet, ctx.view.dpr * ctx.view.h / 720)
      view.draw(dt, mission && mission.current && mission.current.t === 'gates' ? mission.gate : -1)
      const inCloud = mode === 'flight' ? view.clouds.inside * 0.9 : 0
      hud.white(Math.max(whiteOut, inCloud)); if (mode === 'flight') whiteOut = Math.max(0, whiteOut - dt * 1.2)
      if (ctx.input.device !== lastDevice) { lastDevice = ctx.input.device; hud.touch(lastDevice === 'touch') }
      sound.fly(f, view.mode === 'cockpit' ? 1 : 0, mode === 'cruise')
      hud.tick(dt); hud.labels(RATES[rate] + '×', 'View')
      if (mode === 'cruise') { hud.guide(null); hud.set(f, { warn: '', ap: false, speedNote: '' }); hud.goal(cruise ? `Crossing to ${cruise.to.name}` : '', ''); hud.mark(null); return }
      if (mode !== 'flight' || over) { hud.mark(null); return }
      // warnings
      let warn = ''
      const ahead = f.onGround ? 0 : world.surface(f.x + f.vx * 7, f.z + f.vz * 7), landing = mission && mission.current && mission.current.t === 'land'
      if (f.crashed) warn = ''
      else if (f.stalled) warn = 'STALL · NOSE DOWN'
      else if (!f.onGround && f.y + f.vy * 7 < ahead + 25 && !(world.fieldAt(f.x + f.vx * 7, f.z + f.vz * 7)) && f.agl > 12) warn = 'PULL UP'
      else if (!f.onGround && f.plane.retract && f.gear < 0.5 && f.agl < 120 && f.vs < -0.5) warn = 'WHEELS UP'
      else if (f.ias > f.plane.vne) warn = 'TOO FAST'
      const slow = !f.onGround && f.ias < f.vs1 * 1.12
      hud.set(f, { warn, slow, ap, speedNote: f.onGround && f.input.throttle > 0.5 ? `lift off ${Math.round(f.vs1 * 1.15 * KT)}` : landing && !f.onGround ? `aim for ${Math.round(f.vs1 * 1.3 * KT)}` : slow ? 'too slow' : '' })
      // where to go
      let tgt = null, text = '', strong = ''
      if (mission && mission.current) {
        const s = mission.current, a = mission.airport
        if (s.t === 'takeoff') text = 'Take off'
        else if (s.t === 'climb') { text = 'Climb to'; strong = `${(Math.round((a.elev + s.agl) * FT / 100) * 100).toLocaleString('en')} ft` }
        else if (s.t === 'gates') { const g = mission.gates[mission.gate]; if (g) { tgt = g; text = `${g.name ? g.name + ' · ' : ''}Ring ${mission.gate + 1} of ${mission.gates.length}` } }
        else if (s.t === 'land') { tgt = { x: a.x - a.dx * (a.half - 200), y: a.elev, z: a.z - a.dz * (a.half - 200) }; text = f.onGround ? 'Brake to a stop' : `Land at ${a.name}` }
      } else { const a = world.airports.reduce((b, q) => Math.hypot(q.x - f.x, q.z - f.z) < Math.hypot(b.x - f.x, b.z - f.z) ? q : b); text = `${a.name} airport`; strong = `${(Math.hypot(a.x - f.x, a.z - f.z) / 1000).toFixed(1)} km`; if (!f.onGround) tgt = { x: a.x, y: a.elev, z: a.z, quiet: true } }
      if (tgt) {
        const d = Math.hypot(tgt.x - f.x, tgt.y - f.y, tgt.z - f.z)
        if (!strong) strong = d > 2000 ? `${(d / 1000).toFixed(1)} km` : `${Math.round(d / 10) * 10} m`
        P3.set(tgt.x, tgt.y, tgt.z).project(view.camera)
        const behind = P3.z > 1, off = behind || Math.abs(P3.x) > 0.94 || Math.abs(P3.y) > 0.9
        if (tgt.quiet && d < 1500) hud.mark(null)
        else if (off) { let x = behind ? -P3.x : P3.x, y = behind ? -P3.y : P3.y; const k = 0.86 / Math.max(Math.abs(x), Math.abs(y), 0.001); x *= k; y *= k; hud.mark((x + 1) / 2 * ctx.view.w, (1 - y) / 2 * ctx.view.h, Math.atan2(x, y), strong) }
        else if (!tgt.quiet && d > 400) hud.mark((P3.x + 1) / 2 * ctx.view.w, (1 - P3.y) / 2 * ctx.view.h - 26, Math.PI, strong)
        else hud.mark(null)
      } else hud.mark(null)
      hud.goal(text, strong)
      // the two needles: where the way down is, left or right and above or below
      const la = landing ? mission.airport : !mission && !f.onGround ? world.airports.find(q => Math.hypot(q.x - f.x, q.z - f.z) < 14000 && Math.cos(f.heading - q.rad) > 0.75) : null
      if (la && !f.onGround) { const aim = Math.min(260, la.length * 0.22), px = f.x - (la.x - la.dx * (la.half - aim)), pz = f.z - (la.z - la.dz * (la.half - aim)), back = -(px * la.dx + pz * la.dz), across = px * -la.dz + pz * la.dx; if (back > 60) hud.guide(clamp(-Math.atan2(across, back) / (3 * D), -1, 1), clamp((la.approach.glide * D - Math.atan2(f.y - f.plane.gearH - la.elev, back)) / (1 * D), -1, 1)); else hud.guide(null) } else hud.guide(null)
    },

    resize(v) { view.resize(v) },
    setQuality(q) { view.setQuality(q) },
    pause() { sound.quiet() },
    beforeSave() { save.career.km = Math.round(save.career.km * 10) / 10 },
    pauseItems() {
      if (mode === 'menu' || over) return []
      const items = [{ label: 'Restart flight', run() { start({ ...opt, place: mission ? mission.def.place : opt.place }) } }]
      items.push({ label: save.invert ? 'Stick: push forward to climb' : 'Stick: pull back to climb', run() { save.invert = !save.invert } })
      items.push({ label: save.full ? 'Controls: full (free roll, loops)' : 'Controls: assisted (wings level themselves)', run() { save.full = !save.full; if (flight) flight.autoAlways = save.full && save.auto } })
      items.push({ label: save.auto ? 'Wheels and flaps: automatic' : 'Wheels and flaps: by hand', run() { save.auto = !save.auto; if (flight) flight.auto = save.auto } })
      if (!mission && mode === 'flight' && flight && !flight.onGround) for (const p of PLACES) if (p.id !== world.place.id && items.length < 9) items.push({ label: `Fly to ${p.name}`, run() { beginCruise(p.id) } })
      items.push({ label: 'Leave flight', run() { go('title') } })
      return items
    },
    gate: {
      phase: () => mode === 'menu' ? 'menu' : over ? 'over' : 'play',
      cost: () => ({ calls: view.renderer.info.render.calls, triangles: view.renderer.info.render.triangles }),
    },
    get flight() { return flight }, get view() { return view }, get mission() { return mission }, get mode() { return mode }, get cruise() { return cruise }, get world() { return world },
    destroy() { sound.destroy(); hud.destroy(); view.destroy(); style.remove(); root.remove() },
  }
}

export default {
  id: 'contrail-atlas',
  saveVersion: 1,
  newSave,
  describe(d) { const c = (d && d.career) || {}; return `${totalStars(d)} stars, ${c.landings || 0} landings, ${(c.places || []).length} of ${PLACES.length} places` },
  controls,
  create,
}
void CAMERAS
