// Saltwater City: an open-world crime story in an original beach city.
import * as THREE from 'three'
import { createRenderer, applyView } from '../../core/gfx.js'
import { buildMap, PLACES, PROPERTIES, BLOCK, NX, NZ, ROAD, roadX, roadZ, SHORE, district } from './map.js'
import { createScenery } from './scenery.js'
import { createModels } from './models.js'
import { createFx } from './fx.js'
import { makeCar, drive, coast, hitWalls, collideCars, spawnTraffic, updateTraffic, driveTo } from './cars.js'
import { makePerson, updatePerson, spawnPed, walk } from './folk.js'
import { createMissions, CONCHES, STORY } from './missions.js'
import { createUI } from './ui.js'
import { createSound } from './sound.js'
import { createCine } from './cine.js'
import { createLife } from './life.js'
import { createStreet } from './street.js'
import { createEvents } from './events.js'
import { FIRST_EDITION, SECOND_EDITION, ENDINGS, NEWS, PEOPLE, CHAPTERS } from './story.js'
import { VEHICLES, WEAPONS, WEAPON_ORDER, OUTFITS, STATIONS, CHASE_SONG, PAINTS } from './data.js'
import { clamp, lerp, damp, wrap, dist, pick } from './util.js'

const CONTROLS = {
  sets: {
    foot: {
      actions: {
        fire: { keys: ['Space', 'KeyF', 'Mouse0'], pad: ['RT', 'X'], label: 'Attack' },
        use: { keys: ['KeyE', 'Enter'], pad: ['Y'], label: 'Enter or use' },
        swap: { keys: ['KeyQ', 'Tab'], pad: ['RB'], label: 'Next weapon' },
        sprint: { keys: ['ShiftLeft', 'ShiftRight'], pad: ['A'], label: 'Sprint' },
        map: { keys: ['KeyM'], pad: ['BACK'], label: 'Map' },
        roll: { keys: ['KeyC', 'KeyV'], pad: ['B'], label: 'Dodge roll' },
      },
      axes: {
        moveX: { neg: ['KeyA', 'ArrowLeft'], pos: ['KeyD', 'ArrowRight'], pad: 'LX', label: 'Move' },
        moveY: { neg: ['KeyW', 'ArrowUp'], pos: ['KeyS', 'ArrowDown'], pad: 'LY' },
        lookX: { neg: ['KeyJ', 'Comma'], pos: ['KeyL', 'Period'], pad: 'RX', label: 'Camera' },
        lookY: { neg: ['KeyI'], pos: ['KeyK'], pad: 'RY' },
      },
      mouse: { x: 'lookX', y: 'lookY' },
      touch: {
        left: { type: 'stick', x: 'moveX', y: 'moveY' },
        look: { x: 'lookX', y: 'lookY' },
        right: [{ action: 'fire', label: 'Attack', size: 'l' }, { action: 'use', label: 'Use' }, { action: 'swap', label: 'Swap', size: 's' }, { action: 'roll', label: 'Roll', size: 's' }],
      },
    },
    drive: {
      actions: {
        gas: { keys: ['KeyW', 'ArrowUp'], pad: ['RT'], label: 'Accelerate' },
        brake: { keys: ['KeyS', 'ArrowDown'], pad: ['LT'], label: 'Brake and reverse' },
        hand: { keys: ['Space'], pad: ['A'], label: 'Handbrake' },
        use: { keys: ['KeyE', 'Enter'], pad: ['Y'], label: 'Get out' },
        fire: { keys: ['KeyF', 'Mouse0'], pad: ['X', 'RB'], label: 'Drive-by' },
        radio: { keys: ['KeyR'], pad: ['LB'], label: 'Radio' },
        horn: { keys: ['KeyH'], pad: ['L3'], label: 'Horn' },
        map: { keys: ['KeyM'], pad: ['BACK'], label: 'Map' },
      },
      axes: {
        steer: { neg: ['KeyA', 'ArrowLeft'], pos: ['KeyD', 'ArrowRight'], pad: 'LX', label: 'Steer' },
        lookX: { neg: ['KeyJ', 'Comma'], pos: ['KeyL', 'Period'], pad: 'RX' },
        lookY: { neg: ['KeyI'], pos: ['KeyK'], pad: 'RY' },
      },
      mouse: { x: 'lookX', y: 'lookY' },
      touch: {
        left: { type: 'slider', x: 'steer' },
        look: { x: 'lookX', y: 'lookY' },
        right: [{ action: 'gas', label: 'Gas', size: 'l' }, { action: 'brake', label: 'Brake' }, { action: 'fire', label: 'Shoot', size: 's' }, { action: 'use', label: 'Exit', size: 's' }, { action: 'hand', label: 'Drift', size: 's' }, { action: 'radio', label: 'Radio', size: 's' }],
      },
    },
    gunner: { // someone else is driving
      actions: { fire: { keys: ['Space', 'KeyF', 'Mouse0'], pad: ['RT', 'X', 'RB'], label: 'Shoot' }, map: { keys: ['KeyM'], pad: ['BACK'], label: 'Map' } },
      axes: { lookX: { neg: ['KeyJ', 'Comma'], pos: ['KeyL', 'Period'], pad: 'RX', label: 'Camera' }, lookY: { neg: ['KeyI'], pos: ['KeyK'], pad: 'RY' } },
      mouse: { x: 'lookX', y: 'lookY' },
      touch: { look: { x: 'lookX', y: 'lookY' }, right: [{ action: 'fire', label: 'Shoot', size: 'l' }] },
    },
    menu: { ui: true },
  },
  start: 'foot',
}

const newSave = () => ({
  story: 0, money: 150, weapons: { fist: 1 }, weapon: 'fist', outfit: 'street', outfits: ['street'], armor: 0,
  cam: 'follow', props: [], turf: [], races: [], conches: [], hour: 17.3, at: null, ending: null, sal: null, rang: '', exports: [], taxi: 0, repo: 0, stats: { down: 0, wrecks: 0, deaths: 0 },
})

const HEAT = [0, 8, 30, 75, 150, 270] // heat needed for each star
/** What Pim pays for one of each kind of vehicle, driven into his yard. */
const EXPORTS = { sedan: 1200, taxi: 1500, pickup: 1800, van: 2000, bike: 2500, muscle: 3000, coupe: 3500, police: 6000 }
const POINTS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west']
const compass = (x, z, to) => POINTS[(Math.round(Math.atan2(to.x - x, z - to.z) / (Math.PI / 4)) + 8) % 8]

async function create(ctx) {
  const map = buildMap()
  const renderer = createRenderer(ctx)
  renderer.toneMappingExposure = 1.05
  renderer.shadowMap.type = THREE.PCFShadowMap
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(62, 1, 0.5, 1800)
  const scenery = createScenery(scene, map)
  const models = createModels(scene, renderer)
  const fx = createFx(scene)
  const sound = createSound(ctx.audio)
  const life = createLife(scene)
  const street = createStreet(scene, map)

  const save = ctx.save.data
  const def = newSave()
  for (const k in def) if (save[k] === undefined) save[k] = def[k]
  let level = ctx.difficulty.level
  ctx.difficulty.onChange(d => { level = d.level })

  // Markers: glowing columns for jobs and the objective, and floating pickups.
  const beamGeo = new THREE.CylinderGeometry(1.1, 1.1, 6, 20, 1, true).translate(0, 3, 0)
  const beams = [...Array(14)].map(() => {
    const m = new THREE.Mesh(beamGeo, new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'varying float vY; void main(){ vY = position.y / 6.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'varying float vY; uniform vec3 uColor; void main(){ gl_FragColor = vec4(uColor, (1.0 - vY) * (1.0 - vY) * 0.34); }',
    }))
    m.visible = false; scene.add(m); return m
  })
  const gemGeo = new THREE.OctahedronGeometry(0.35)
  const gems = new THREE.InstancedMesh(gemGeo, new THREE.MeshBasicMaterial(), 60)
  gems.frustumCulled = false
  const gemColor = new THREE.Color(), gemMatrix = new THREE.Matrix4(), gemEuler = new THREE.Euler()
  for (let i = 0; i < 60; i++) gems.setColorAt(i, gemColor.set(0xffffff))
  scene.add(gems)
  const GEM = { cash: 0x5cf07a, health: 0xff4d6a, armor: 0x55a8ff, ammo: 0xffc040, conch: 0xff9ad5 }

  // Arrows painted on the road, leading to wherever you're headed.
  const arrowShape = new THREE.Shape()
  ;[[0, 1.5], [1.4, -0.4], [0.75, -0.4], [0, 0.6], [-0.75, -0.4], [-1.4, -0.4]].forEach(([x, y], i) => (i ? arrowShape.lineTo(x, y) : arrowShape.moveTo(x, y)))
  const arrows = new THREE.InstancedMesh(new THREE.ShapeGeometry(arrowShape).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd93a, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide, fog: false }), 16)
  arrows.frustumCulled = false; arrows.count = 0
  scene.add(arrows)

  // What each guard on a beat can see.
  const coneGeo = new THREE.CircleGeometry(1, 16, -Math.PI / 2 - 0.72, 1.44).rotateX(-Math.PI / 2)
  const cones = new THREE.InstancedMesh(coneGeo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide }), 12)
  cones.frustumCulled = false; cones.count = 0
  for (let i = 0; i < 12; i++) cones.setColorAt(i, new THREE.Color(0xffffff))
  scene.add(cones)

  // A ring at your feet, so you can find yourself from above.
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.82, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x7ff6ff, transparent: true, opacity: 0.9, depthWrite: false, fog: false }))
  halo.visible = false; scene.add(halo)

  // Police helicopter.
  const heli = new THREE.Group()
  {
    const mat = new THREE.MeshLambertMaterial({ color: 0x1b2740 })
    const part = (w, h, d, x, y, z, m = mat) => { const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); mesh.position.set(x, y, z); heli.add(mesh); return mesh }
    part(2.2, 1.7, 3.6, 0, 0, 0); part(0.5, 0.5, 3.6, 0, 0.2, -3.4); part(0.15, 1.3, 0.6, 0, 0.7, -5)
    heli.rotor = part(9, 0.06, 0.35, 0, 1.15, 0, new THREE.MeshBasicMaterial({ color: 0x222222 }))
    const cone = new THREE.Mesh(new THREE.ConeGeometry(7, 30, 20, 1, true).translate(0, -15, 0), new THREE.MeshBasicMaterial({ color: 0xbfd8ff, transparent: true, opacity: 0.11, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }))
    heli.add(cone)
    heli.visible = false; scene.add(heli)
  }

  const sites = Object.entries(PLACES).filter(([, p]) => p.icon).map(([id, p]) => ({ id, icon: p.icon, name: p.name, css: { R: '#d98c5f', H: '#69d6b4', G: '#e0b64c', '+': '#ffffff', P: '#7f98d0', S: '#5cc8e8', V: '#cfd8e6', $: '#b5d24c', M: '#b990e0' }[p.icon], ...map.place(id, p.lot ? 'yard' : 'walk') }))
    .filter(s => ['home', 'guns', 'hospital', 'spray1', 'spray2'].includes(s.id))
  for (const p of PROPERTIES) sites.push({ id: p.id, icon: '£', name: p.name, css: '#e486c4', ...map.place(p.id, 'walk') })

  const exportSpot = map.place('garage', 'yard')
  const wantedByPim = car => !!car && save.story > 2 && EXPORTS[car.type] && !save.exports.includes(car.type) && !car.mission && !car.keep
  const start = save.at ? { x: save.at[0], z: save.at[1] } : map.place('bar', 'walk')
  if (!save.at) start.z += 0.8
  const player = makePerson('player', start.x, start.z, { hp: 100, h: Math.PI, hair: 0x1b1411, skin: 0xb5784a, female: false, style: 0, armor: save.armor, weapon: save.weapon, car: null, scale: 1.02 })

  const W = {
    ctx, map, fx, sites, diff: ctx.difficulty, player, cars: [], people: [], pickups: [], rockets: [],
    time: 0, hour: save.hour, wanted: 0, heat: 0, unseen: 0, waypoint: null,
    you: () => (player.car ? player.car : player),
  }
  W.heading = () => cam.yaw
  W.light = axis => street.light(axis, W.time)
  W.seenAt = null; W.wet = 0
  W.north = () => save.cam === 'north'
  W.toggleView = () => {
    save.cam = W.north() ? 'follow' : 'north'
    cam.free = 0; cam.pitch = 0.22
    ctx.toast(W.north() ? 'Camera: north stays at the top' : 'Camera: follows you')
    ctx.save.commit()
  }
  const ui = createUI(W, ctx.ui)
  const missions = createMissions(W)
  W.missions = missions
  const cine = createCine(W, ctx.ui)
  const events = createEvents(W, { say: lines => ui.say(lines), money: n => { save.money += n; ctx.audio.play('coin'); dirty = true }, drop: (x, z, n) => drop(x, z, 'cash', n) })
  W.eventBlip = () => events.blip()
  const fountains = []
  W.playScene = (lines, done, opts) => { ui.hush(); cine.play(lines, done, opts) }
  let wet = 0, weather = 0, weatherT = 150

  const cam = { yaw: player.h, pitch: 0.22, dist: 5, free: 0, shake: 0, x: 0, y: 3, z: 0 }
  let hurt = 0, sinceHit = 9, bust = 0, down = null, promptText = '', radioStation = 0, radioT = 4, songKey = '', popT = 0, callT = 0, policeT = 0, blockT = 12, sightT = 0, propT = 0, prompted = {}
  let quality = ctx.quality, view = ctx.view, dirty = true, aimTarget = null

  const hint = (key, text) => { if (!prompted[key]) { prompted[key] = true; ctx.toast(text) } }
  const keyName = a => ctx.input.hint(a) || { use: 'Use', fire: 'Attack', swap: 'Swap' }[a] || a

  // ---- money, gear, saving ----
  function applyOutfit() { const o = OUTFITS.find(o => o.id === save.outfit) || OUTFITS[0]; player.shirt = o.shirt; player.pants = o.pants }
  applyOutfit()
  function give(id, ammo) {
    save.weapons[id] = (save.weapons[id] || 0) + (ammo ?? WEAPONS[id].ammo ?? 1)
    player.weapon = save.weapon = id
    ctx.toast(`Got: ${WEAPONS[id].name}`)
  }
  /** Where to start next time: only somewhere calm. */
  function remember() {
    if (down || W.wanted || missions.active) return
    const p = player.car ? { x: player.car.x, z: player.car.z } : { x: player.x, z: player.z }
    map.collide(p, 1.5)
    save.at = [Math.round(p.x), Math.round(p.z)]
  }
  function checkpoint() {
    remember()
    save.hour = Math.round(W.hour * 100) / 100
    save.armor = Math.round(player.armor)
    ctx.save.commit()
    dirty = false
  }

  // ---- police ----
  function setWanted(n) {
    if (n <= 0) { W.wanted = 0; W.heat = 0; W.unseen = 0; bust = 0; for (const c of W.cars) if (c.mode === 'police' || c.block) { c.mode = 'parked'; c.driver = null; c.siren = false; c.block = false } return }
    if (n > W.wanted) { W.seenAt = { x: W.you().x, z: W.you().z }; W.wanted = Math.min(5, n); W.heat = Math.max(W.heat, HEAT[W.wanted]); W.unseen = 0; policeT = 0.6; ctx.audio.play('error') }
  }
  /** Raises heat if anyone is there to see it. */
  function crime(amount, x, z, always = false) {
    const seen = always || W.wanted > 0 || W.people.some(p => !p.dead && (p.kind === 'cop' ? dist(p.x, p.z, x, z) < 60 : p.kind === 'ped' && dist(p.x, p.z, x, z) < 28)) || W.cars.some(c => c.mode === 'police' && dist(c.x, c.z, x, z) < 70)
    if (!seen) return
    W.heat += amount * ctx.difficulty.mix([0.6, 1, 1.35])
    W.unseen = 0
    W.seenAt = { x: W.you().x, z: W.you().z }
    let n = 0
    while (n < 5 && W.heat >= HEAT[n + 1]) n++
    if (n > W.wanted) { W.wanted = n; policeT = Math.min(policeT, 0.6); ctx.audio.play('error'); hint('wanted', 'Wanted! Get out of sight, or drive into a respray shop (S).') }
  }

  function panic(x, z, r) {
    for (const p of W.people) {
      if (p.dead) continue
      const d = dist(p.x, p.z, x, z)
      if (p.kind === 'ped' && d < r) { p.fear = 5 + Math.random() * 4; p.from = { x, z }; p.coward = Math.random() < 0.4 }
      if (p.kind === 'foe' && p.state !== 'fight' && d < r * 1.6) alert(p)
    }
  }
  function alert(p) {
    for (const o of W.people) if (!o.dead && o.kind === 'foe' && (o === p || dist(o.x, o.z, p.x, p.z) < 55)) o.state = 'fight'
  }

  // ---- damage ----
  function drop(x, z, type, amount) { W.pickups.push({ x, z, type, amount, t: 40 }); if (W.pickups.length > 40) W.pickups.shift() }

  function damagePlayer(amount) {
    if (down || cine.active) return
    if (player.rolling) amount *= 0.25
    amount *= ctx.difficulty.mix([0.4, 0.75, 1.1])
    const soak = Math.min(player.armor, amount * 0.75)
    player.armor -= soak
    player.hp -= amount - soak
    hurt = Math.min(0.85, hurt + 0.25 + amount / 60)
    sinceHit = 0; player.hurt = 1
    ctx.input.rumble(0.5, 70)
    if (!ctx.settings.reducedMotion) cam.shake = Math.min(0.5, cam.shake + 0.08)
    if (player.hp <= 0) die('WASTED')
  }

  function damagePerson(p, dmg, dx, dz, byPlayer, quiet) {
    if (p === player) return damagePlayer(dmg)
    if (p.dead || p.kind === 'ally' || p.kind === 'actor' || p.kind === 'runner' || p.kind === 'mark') return
    p.hp -= dmg
    p.hurt = 1
    fx.blood(p.x, 1.2 - p.fall * 0.9, p.z, dx, dz)
    if (p.kind === 'foe' && !quiet) alert(p)
    if (p.kind === 'ped') { p.fear = 8; p.from = { x: player.x, z: player.z } }
    if (byPlayer && p.kind === 'cop') crime(14, p.x, p.z, true)
    else if (byPlayer && p.kind === 'ped') crime(6, p.x, p.z)
    if (p.hp > 0) return
    p.dead = true; p.deadT = 0
    p.vx = dx * 2.5; p.vz = dz * 2.5
    fx.stain(p.x - dx * 0.7, p.z - dz * 0.7, 0.7 + Math.random() * 0.5)
    if (!byPlayer) return
    save.stats.down++
    if (p.kind === 'cop') crime(30, p.x, p.z, true)
    else if (p.kind === 'ped') crime(16, p.x, p.z)
    drop(p.x + 0.8, p.z, 'cash', Math.round((p.kind === 'ped' ? 5 + Math.random() * 40 : 20 + Math.random() * 60) * ctx.difficulty.reward))
    if ((p.kind === 'foe' || p.kind === 'cop') && p.weapon !== 'fist' && p.weapon !== 'bat') drop(p.x - 0.8, p.z + 0.4, 'ammo', p.weapon)
    if (p.kind === 'foe' && level === 0 && Math.random() < 0.3) drop(p.x, p.z + 1, 'health', 30)
  }

  function damageCar(car, dmg, byPlayer) {
    if (car.dead) return
    car.hp -= dmg
    if (car === player.car && car.hp < car.maxHp * 0.3) hint('burning' + Math.floor(W.time / 60), 'The car is about to catch fire. Get out!')
    if (byPlayer && car !== player.car) car.blame = true
    if (car.mode === 'traffic' && byPlayer) disturb(car, player.car)
    if (byPlayer && car.mode === 'police') crime(3, car.x, car.z, true)
    if (car.hp <= 0 && !car.burn) car.burn = 3.5
  }

  function crash(car, force, x, z, other) {
    const mine = car === player.car
    if (force > 7) {
      let dmg = (force - 7) * 1.5
      if (mine) dmg *= ctx.difficulty.mix([0.35, 0.7, 1])
      damageCar(car, dmg, mine || other === player.car)
      fx.spark(x, 0.7, z, Math.min(14, force))
    }
    if (mine || other === player.car) {
      if (mine && force > 8) {
        ctx.audio.play(force > 18 ? 'bighit' : 'hit', { volume: clamp(force / 22, 0.2, 1) })
        ctx.input.rumble(clamp(force / 25, 0.2, 1), 140)
        if (!ctx.settings.reducedMotion) cam.shake = Math.min(0.7, force / 45)
        if (force > 22 && level > 0) damagePlayer((force - 22) * 0.8)
      }
      if (mine && other && other.mode === 'police') crime(3, x, z, true)
    }
  }

  function disturb(car) {
    if (car.mode !== 'traffic') return
    car.mode = 'flee'; car.ai = {}; car.fleeT = 9
    car.flee = { x: car.x + (Math.random() - 0.5) * 400, z: car.z + (Math.random() - 0.5) * 400 }
  }

  function explode(x, z, radius, dmg, byPlayer) {
    fx.explosion(x, 0.4, z)
    ctx.audio.play('explode', { volume: clamp(1.4 - dist(x, z, W.you().x, W.you().z) / 90, 0.1, 1) })
    const near = dist(x, z, W.you().x, W.you().z)
    if (near < 40 && !ctx.settings.reducedMotion) cam.shake = Math.min(1, cam.shake + (1 - near / 40))
    fx.stain(x, z, 0.1)
    for (const p of W.people) {
      const d = dist(p.x, p.z, x, z)
      if (p.dead || d > radius) continue
      const k = 1 - d / radius, ux = (p.x - x) / (d || 1), uz = (p.z - z) / (d || 1)
      p.down = 1.2; p.vx = ux * 10 * k; p.vz = uz * 10 * k
      damagePerson(p, dmg * k, ux, uz, byPlayer)
    }
    if (!player.car) { const d = dist(player.x, player.z, x, z); if (d < radius) damagePlayer(dmg * (1 - d / radius) * 0.6) }
    for (const c of W.cars) {
      const d = dist(c.x, c.z, x, z)
      if (d > radius + 1 || d < 0.1) continue
      const k = Math.max(0.2, 1 - d / (radius + 1))
      c.vx += ((c.x - x) / d) * 9 * k / c.spec.mass; c.vz += ((c.z - z) / d) * 9 * k / c.spec.mass
      if (c.mode === 'parked') c.mode = 'phys'
      damageCar(c, dmg * k * (c === player.car ? 0.5 : 1), byPlayer)
    }
    panic(x, z, 45)
    if (byPlayer) crime(20, x, z)
  }

  function wreck(car) {
    car.dead = true; car.deadT = 0; car.burn = 0; car.siren = false
    const inside = player.car === car
    if (inside) { exit(true); damagePlayer(level === 0 ? 60 : 110) }
    else if (car.driver === 'ai' && car.mode !== 'police') { car.driver = null }
    car.mode = 'phys'; car.driver = null
    if (car.type === 'armored' && !car.mission && car.blame) { for (let k = 0; k < 6; k++) drop(car.x + Math.cos(k) * 3.5, car.z + Math.sin(k) * 3.5, 'cash', Math.round((350 + Math.random() * 500) * ctx.difficulty.reward)); crime(60, car.x, car.z, true); ctx.toast('The cash box burst open') }
    if (car.blame) { save.stats.wrecks++; if (car.type === 'police') crime(20, car.x, car.z, true) }
    explode(car.x, car.z, 8, 150, car.blame || inside)
  }

  // ---- shooting ----
  const HOSTILE = p => p.kind === 'foe' || (p.kind === 'cop' && W.wanted > 0)

  /** The way an attack goes when there is nothing to lock on to. */
  const aimDir = () => (!W.north() ? cam.yaw : player.car ? player.car.h : player.h)

  /** Picks what the player most likely means to hit near a heading. */
  function findTarget(heading, range, from) {
    // with a fixed camera you can't aim by looking, so the lock is wider
    const cone = ctx.difficulty.mix([0.62, 0.34, 0.15]) * (W.north() ? 2.4 : 1), me = from || W.you()
    let best = null, score = 1e9
    const consider = (o, limit, bias) => {
      const d = dist(me.x, me.z, o.x, o.z)
      if (d > range || d < 0.3) return
      const a = Math.abs(wrap(Math.atan2(o.x - me.x, o.z - me.z) - heading))
      if (a > limit + 1.2 / (d + 1)) return
      const s = a * 28 + d + bias
      if (s < score && map.sees(me.x, me.z, o.x, o.z)) { score = s; best = o }
    }
    for (const p of W.people) if (!p.dead) { if (HOSTILE(p)) consider(p, cone, 0); else consider(p, 0.06, 40) }
    const inCar = !!player.car
    for (const c of W.cars) if (!c.dead && c !== player.car && c.mode !== 'tail' && (c.mission || c.mode === 'police' || c.mode === 'ram')) consider(c, W.gunner ? 3.2 : inCar && level === 0 ? 1.2 : cone, 12)
    return best
  }

  function hitscan(x, z, heading, range, ignore) {
    const dx = Math.sin(heading), dz = Math.cos(heading)
    let best = map.ray(x, z, dx, dz, range), person = null, car = null
    const test = (ox, oz, r) => {
      const t = (ox - x) * dx + (oz - z) * dz
      if (t < 0 || t > best) return -1
      return Math.abs((ox - x) * dz - (oz - z) * dx) < r ? t : -1
    }
    for (const p of W.people) if (!p.dead && p !== ignore) { const t = test(p.x, p.z, ctx.difficulty.mix([0.75, 0.55, 0.45])); if (t >= 0) { best = t; person = p; car = null } }
    for (const c of W.cars) if (c !== ignore && !c.dead) {
      const fx_ = Math.sin(c.h) * c.spec.len * 0.27, fz_ = Math.cos(c.h) * c.spec.len * 0.27
      for (const k of [-1, 0, 1]) { const t = test(c.x + fx_ * k, c.z + fz_ * k, c.spec.wid * 0.55); if (t >= 0) { best = t; car = c; person = null } }
    }
    return { d: best, person, car, x: x + dx * best, z: z + dz * best }
  }

  const gunSound = id => {
    const big = id === 'shotgun' ? 1 : id === 'rifle' ? 0.7 : 0.35
    ctx.audio.synth({ noise: 1, time: 0.08 + big * 0.16, volume: 0.35 + big * 0.25, filter: [4200, 300] })
    ctx.audio.synth({ type: 'square', from: 210 - big * 80, to: 40, time: 0.07 + big * 0.08, volume: 0.18 })
  }

  /** Someone who isn't the player fires at the player: a fair dice roll, not a physics shot. */
  function shoot(p, id, heading, d) {
    const w = WEAPONS[id], me = W.you()
    const mx = p.x + Math.sin(heading) * 0.8, mz = p.z + Math.cos(heading) * 0.8
    fx.muzzle(mx, 1.35, mz)
    if (dist(p.x, p.z, me.x, me.z) < 50) gunSound(id)
    const acc = ctx.difficulty.mix([0.3, 0.48, 0.64]) * clamp(1.25 - d / w.range, 0.3, 1) * (player.car ? 0.8 : player.moving > 1 ? 0.65 : 1)
    const hit = Math.random() < acc
    const miss = hit ? 0 : (Math.random() < 0.5 ? -1 : 1) * (0.6 + Math.random())
    const tx = me.x + Math.cos(heading) * miss, tz = me.z - Math.sin(heading) * miss
    fx.tracer(mx, 1.35, mz, tx, 1.1, tz)
    if (!hit) return fx.spark(tx, 0.2, tz, 3)
    const dmg = w.dmg * (w.pellets ? clamp(1.2 - d / w.range, 0.2, 1) * w.pellets * 0.5 : 1) * 0.5
    if (player.car) { damageCar(player.car, dmg * 0.6, false); damagePlayer(dmg * 0.25); fx.spark(tx, 1, tz, 4) }
    else { damagePlayer(dmg); fx.blood(me.x, 1.2, me.z, Math.sin(heading), Math.cos(heading)) }
  }

  function melee(p, id) {
    const w = WEAPONS[id], mine = p === player
    let hit = false
    const list = mine ? W.people : [player]
    for (const o of list) {
      if (o.dead || (o === player && player.car)) continue
      const d = dist(p.x, p.z, o.x, o.z)
      if (d > w.range + 0.4 || Math.abs(wrap(Math.atan2(o.x - p.x, o.z - p.z) - p.h)) > 1.1) continue
      const ux = (o.x - p.x) / (d || 1), uz = (o.z - p.z) / (d || 1)
      // from behind, on someone who hasn't noticed: one quiet hit
      const quiet = mine && o.kind === 'foe' && o.state !== 'fight' && Math.sin(o.h) * ux + Math.cos(o.h) * uz > 0.25
      damagePerson(o, quiet ? 999 : w.dmg * (mine ? ctx.difficulty.mix([1.6, 1.15, 1]) : 0.55), ux, uz, mine, quiet)
      if (quiet) { ctx.audio.play('hit', { volume: 0.4 }); ctx.input.rumble(0.3, 40); return }
      if (!o.dead && id === 'bat' && mine) { o.down = 1; o.vx = ux * 4; o.vz = uz * 4 } else if (!o.dead) { o.x += ux * 0.3; o.z += uz * 0.3 }
      hit = true
      if (mine) break
    }
    if (mine && !hit) for (const c of W.cars) if (dist(p.x + Math.sin(p.h) * 1.4, p.z + Math.cos(p.h) * 1.4, c.x, c.z) < c.spec.wid) { damageCar(c, w.dmg * 0.25, true); if (c.mode === 'parked') crime(1, p.x, p.z); fx.spark(p.x + Math.sin(p.h), 0.9, p.z + Math.cos(p.h), 3); hit = true; break }
    if (hit) { ctx.audio.play('hit', { volume: 0.7 }); if (mine) { ctx.input.rumble(0.5, 60); panic(p.x, p.z, 14) } }
  }

  function playerAttack() {
    const inCar = player.car
    let id = player.weapon
    if (inCar && !['pistol', 'smg'].includes(id)) id = save.weapons.smg > 0 ? 'smg' : save.weapons.pistol > 0 ? 'pistol' : null
    if (!id) return hint('nogun', 'You need a pistol or SMG to shoot from a car. Ram them instead.')
    const w = WEAPONS[id]
    if (w.melee) {
      const t = findTarget(aimDir(), 3.5)
      if (t && t.kind) player.h = Math.atan2(t.x - player.x, t.z - player.z)
      player.punch = 1; player.cool = w.rate
      ctx.audio.play('whoosh', { volume: 0.3 })
      return melee(player, id)
    }
    if ((save.weapons[id] || 0) <= 0) { hint('dry', 'Out of ammo. Swap weapons or buy more at the pawn shop (G).'); player.cool = 0.4; return ctx.audio.play('click') }
    save.weapons[id]--
    player.cool = w.rate
    const me = W.you()
    const target = findTarget(aimDir(), w.range)
    let heading = aimDir()
    if (target) heading = Math.atan2(target.x - me.x, target.z - me.z)
    if (!inCar) { player.h = heading; player.aimT = 1.2 }
    const reach = inCar ? 2.4 : 0.9
    const mx = me.x + Math.sin(heading) * reach, mz = me.z + Math.cos(heading) * reach
    fx.muzzle(mx, 1.35, mz)
    gunSound(id)
    ctx.input.rumble(w.dmg > 30 || w.pellets ? 0.6 : 0.25, 50)
    if (!ctx.settings.reducedMotion) cam.shake = Math.min(0.25, cam.shake + (w.pellets ? 0.12 : 0.025))
    if (w.rocket) {
      W.rockets.push({ x: mx, z: mz, h: heading, t: w.range / 45 })
    } else {
      for (let k = 0; k < (w.pellets || 1); k++) {
        const a = heading + (Math.random() - 0.5) * 2 * w.spread * ctx.difficulty.mix([0.5, 0.8, 1])
        const r = hitscan(mx, mz, a, w.range, inCar || player)
        fx.tracer(mx, 1.35, mz, r.x, 1.15, r.z)
        const dmg = w.dmg * ctx.difficulty.mix([1.35, 1.1, 1])
        if (r.person) damagePerson(r.person, dmg, Math.sin(a), Math.cos(a), true)
        else if (r.car) { damageCar(r.car, dmg * 0.55, true); fx.spark(r.x, 1, r.z, 4); if (r.car.mode === 'parked') crime(0.5, r.x, r.z) }
        else if (r.d < w.range) fx.spark(r.x, 1.2, r.z, 3)
      }
    }
    panic(me.x, me.z, 30)
    crime(0.8, me.x, me.z)
  }

  // ---- getting in and out ----
  function enter(car) {
    if (car.mode === 'tail') return
    if (car.driver === 'ai') {
      // drag the driver out
      const side = car.h + Math.PI / 2
      if (car.mode === 'police') crime(20, car.x, car.z, true)
      else {
        const p = makePerson('ped', car.x + Math.sin(side) * 2, car.z + Math.cos(side) * 2, { fear: 8, from: { x: car.x, z: car.z }, down: 0.8 })
        W.people.push(p)
        crime(10, car.x, car.z)
      }
    } else if (car.type === 'police') crime(12, car.x, car.z)
    else if (!car.mine && !car.keep) crime(2, car.x, car.z)
    car.driver = player; car.mode = 'drive'; car.mine = true; car.siren = false; car.ai = null
    player.car = car; player.seated = true
    cam.free = 0
    ctx.setControls('drive')
    radioT = 1
    ctx.audio.play('click')
  }

  function exit(forced) {
    const car = player.car
    if (!car || (!forced && car === W.gunner)) return
    if (!forced && Math.abs(car.speed) > 9) return ctx.toast('Slow down to get out')
    const fx_ = Math.sin(car.h), fz_ = Math.cos(car.h)
    // the driver's side first, then the other one
    for (const side of [1, -1]) {
      player.x = car.x + fz_ * side * (car.spec.wid / 2 + 0.6); player.z = car.z - fx_ * side * (car.spec.wid / 2 + 0.6)
      const p = { x: player.x, z: player.z }
      if (!map.collide(p, 0.4)) break
    }
    map.collide(player, 0.4)
    player.h = car.h; player.vx = player.vz = 0
    player.car = null; player.seated = false
    car.driver = null; car.mode = 'phys'
    ui.radio('')
    ctx.setControls('foot')
  }

  function nearestCar() {
    let best = null, bd = 3.4
    for (const c of W.cars) {
      if (c.dead || (c.mode === 'flee' && c.mission) || (c.mode === 'race' && c.keep) || c.mode === 'ram' || c.mode === 'tail') continue
      const d = dist(player.x, player.z, c.x, c.z) - c.spec.wid / 2
      if (d < bd) { bd = d; best = c }
    }
    return best
  }

  // ---- dying ----
  function die(title) {
    if (down) return
    if (player.car) exit(true)
    player.hp = 0
    down = { title, t: 3 }
    ui.banner(title, title === 'BUSTED' ? 'You’ll be out by dinner' : 'St. Brine will send the bill', 'bad')
    ctx.audio.play('lose')
    ctx.input.rumble(1, 400)
  }

  function respawn() {
    const busted = down.title === 'BUSTED'
    down = null
    const fee = Math.min(ctx.difficulty.mix([500, 2500, 8000]), Math.round(save.money * ctx.difficulty.mix([0.05, 0.1, 0.18])))
    save.money -= fee
    save.stats.deaths++
    if (busted && level === 2) for (const id in save.weapons) if (WEAPONS[id].ammo) save.weapons[id] = 0
    const at = map.place(busted ? 'police' : 'hospital', 'walk')
    const failing = missions.active
    setWanted(0)
    teleport(at.x, at.z + 1.5)
    player.hp = 100; player.fall = 0; player.dead = false; player.vx = player.vz = 0
    for (const p of W.people) if (p.kind === 'cop') p.gone = true
    if (fee) ctx.toast(`${busted ? 'Bail' : 'Hospital bill'}: $${fee}`)
    if (failing) missions.fail(busted ? 'You were arrested.' : 'You were taken down.')
    checkpoint()
  }

  function teleport(x, z) {
    if (player.car) exit(true)
    player.x = player.px = x; player.z = player.pz = z
    player.h = Math.PI; cam.yaw = Math.PI
    cam.x = x; cam.z = z
  }

  /** Clears the streets around a retried job. */
  function reset() {
    setWanted(0)
    ui.hush()
    W.scope = null; W.gunner = null
    W.people.length = 0
    W.cars = W.cars.filter(c => c === player.car)
    player.hp = 100; player.armor = Math.max(player.armor, level === 0 ? 50 : 0)
    parked.clear()
  }

  // ---- panels ----
  function panelOpened() { ctx.setControls('menu'); sound.silence() }
  function panelClosed() { controls() }
  function controls() { ctx.setControls(W.gunner ? 'gunner' : player.car ? 'drive' : 'foot') }

  function gunShop() {
    const items = []
    for (const id of WEAPON_ORDER) {
      const w = WEAPONS[id]
      if (!w.price) continue
      const have = save.weapons[id] !== undefined
      const price = !have ? w.price : w.ammo ? w.ammoPrice : 0
      if (have && !w.ammo) { items.push({ label: w.name, value: 'Owned', disabled: true }); continue }
      items.push({ label: have ? `${w.name} ammo (+${w.ammo}), have ${save.weapons[id]}` : w.name, value: `$${price.toLocaleString()}`, disabled: save.money < price, run: () => { save.money -= price; give(id); ctx.audio.play('coin'); checkpoint(); gunShop() } })
    }
    items.push({ label: 'Body armour', value: '$250', disabled: save.money < 250 || player.armor >= 100, run: () => { save.money -= 250; player.armor = 100; ctx.audio.play('coin'); checkpoint(); gunShop() } })
    ui.list('Liberty Pawn & Ammo', `“No questions, no refunds.”  You have $${save.money.toLocaleString()}.`, items)
  }

  function homeMenu() {
    ui.list('Dez’s flat', 'Progress saves here and after every job. Use the pause screen to copy it to a slot.', [
      { label: 'Sleep until morning', run: () => { W.hour = 8; player.hp = 100; checkpoint(); ui.close(); ctx.toast('Saved') } },
      { label: 'Sleep until night', run: () => { W.hour = 20.5; player.hp = 100; checkpoint(); ui.close(); ctx.toast('Saved') } },
      ...OUTFITS.map(o => {
        const own = save.outfits.includes(o.id)
        return { label: o.name, value: save.outfit === o.id ? 'Wearing' : own ? 'Wear' : `$${o.price.toLocaleString()}`, disabled: !own && save.money < o.price, run: () => { if (!own) { save.money -= o.price; save.outfits.push(o.id) } save.outfit = o.id; applyOutfit(); checkpoint(); homeMenu() } }
      }),
      { label: 'Notebook: people', value: `${people().length}/${PEOPLE.length}`, run: notebook },
      { label: 'Notes', value: `${save.conches.length}/20 conches · ${save.turf.length}/4 corners · ${save.races.length}/3 races · ${save.exports.length}/8 cars for Pim`, disabled: true },
    ])
  }

  const doneJobs = () => new Set(STORY.slice(0, save.story).map(s => s.id))
  const people = () => { const done = doneJobs(); return PEOPLE.filter(p => !p[0] || done.has(p[0])) }
  function notebook() {
    const next = STORY[save.story]
    const kids = people().map(([, name, text]) => { const p = document.createElement('p'); const b = document.createElement('b'); b.textContent = name + '. '; p.append(b, text); return p })
    const head = document.createElement('p')
    head.textContent = next ? `Chapter ${next.chapter + 1}, ${CHAPTERS[next.chapter]}. Job ${save.story + 1} of ${STORY.length}.` : 'The story is told. The city is yours.'
    ui.open('Notebook', [head, ...kids], [ui.button('Back', homeMenu, { primary: true, 'data-first': true })])
  }

  function propertyMenu(p) {
    const own = save.props.includes(p.id)
    ui.list(p.name, own ? `Yours. It pays $${p.pays} every few minutes of play.` : `Buy it and it pays $${p.pays} every few minutes of play.`, [
      own ? { label: 'Owned', disabled: true } : { label: 'Buy', value: `$${p.price.toLocaleString()}`, disabled: save.money < p.price, run: () => { save.money -= p.price; save.props.push(p.id); ctx.audio.play('win'); checkpoint(); propertyMenu(p) } },
    ])
  }

  // ---- side hustle: taxi fares ----
  let fare = null
  function updateTaxi(dt) {
    const car = player.car
    if (!car || car.type !== 'taxi' || missions.active) { if (fare) { ctx.toast('Fare abandoned'); fare = null } return }
    if (!fare) {
      hint('taxi', 'You’re in a cab. Pick up the fare marked in green.')
      const b = pick(map.blocks.filter(b => { const d = dist(b.x0, b.z0, car.x, car.z); return d > 60 && d < 260 }))
      if (b) fare = { x: roadX(b.i) + BLOCK / 2, z: roadZ(b.j + 1) - 3.4, stage: 'pickup' }
      return
    }
    if (dist(car.x, car.z, fare.x, fare.z) < 7 && Math.abs(car.speed) < 3) {
      if (fare.stage === 'pickup') {
        let b
        do b = pick(map.blocks); while (dist(b.x0, b.z0, car.x, car.z) < 250)
        const d = dist(car.x, car.z, roadX(b.i) + BLOCK / 2, roadZ(b.j + 1))
        fare = { x: roadX(b.i) + BLOCK / 2, z: roadZ(b.j + 1) - 3.4, stage: 'drop', pay: Math.round(d * 0.8), t: d / ctx.difficulty.mix([8, 11, 14]) + 15 }
        ui.say([['Passenger', pick(['Just drive. If anyone asks, I’ve been in this cab since noon.', 'Airport. There is no airport? Then somewhere with drinks.', 'My ex lives there. Slow down as we pass. No, faster.', 'I’m a life coach. Please don’t look at my life.'])]])
      } else {
        const pay = Math.round((fare.pay + Math.max(0, fare.t) * 3) * ctx.difficulty.reward)
        save.money += pay; save.taxi++
        ctx.audio.play('coin'); ctx.toast(`Fare paid: $${pay}`)
        fare = null
        checkpoint()
      }
    }
    if (fare && fare.stage === 'drop') fare.t -= dt
  }

  /** A friend's shot: usually on target. */
  function allyShoot(p, foe) {
    const heading = Math.atan2(foe.x - p.x, foe.z - p.z)
    const mx = p.x + Math.sin(heading) * 0.8, mz = p.z + Math.cos(heading) * 0.8
    fx.muzzle(mx, 1.35, mz); gunSound('pistol')
    fx.tracer(mx, 1.35, mz, foe.x, 1.1, foe.z)
    if (Math.random() < 0.55) damagePerson(foe, 18, Math.sin(heading), Math.cos(heading), false)
  }

  Object.assign(W, {
    explode, exit, allyShoot, controls,
    alert, shoot, melee, crash, disturb, setWanted, crime, give, checkpoint, teleport, reset, enter, panelOpened, panelClosed,
    arrest: dt => { if (!player.car && !down) { bust += dt * 2; if (bust > ctx.difficulty.mix([2.6, 1.6, 1])) die('BUSTED') } },
    markDirty: () => { dirty = true },
    say: lines => ui.say(lines),
    choose: (text, options) => ui.open('Your call', [Object.assign(document.createElement('p'), { textContent: text })], options.map((o, i) => ui.button(o.label, () => { ui.close(); o.run() }, { primary: true, 'data-first': i === 0 }))),
    banner: (a, b, c) => ui.banner(a, b, c),
    offerRetry: again => ui.open('Job failed', [Object.assign(document.createElement('p'), { textContent: 'Try it again from the start of the job, without the chat?' })], [ui.button('Later', () => ui.close()), ui.button('Retry', () => { ui.close(); again() }, { primary: true, 'data-first': true })]),
    epilogue: () => { save.done = true; ui.say(ENDINGS[save.ending] || ENDINGS.air) },
    objective() {
      if (missions.active) return missions.target() || W.waypoint
      if (fare) return fare
      const ev = events.target()
      if (ev) return ev
      return W.waypoint || missions.markers().find(m => m.kind === 'story') || null
    },
  })

  // ---- streets ----
  const parked = new Set()
  function populate() {
    const me = W.you()
    const want = [8, 13, 17, 20][quality.level], folk = [10, 18, 26, 32][quality.level]
    W.cars = W.cars.filter(c => c === player.car || c.keep || (dist(c.x, c.z, me.x, me.z) < (c.mine ? 320 : 230) && !(c.dead && c.deadT > 25 && dist(c.x, c.z, me.x, me.z) > 30)))
    W.people = W.people.filter(p => !p.gone && (p.mission && !p.dead ? true : dist(p.x, p.z, me.x, me.z) < 140 && !(p.dead && p.deadT > (p.mission ? 45 : 18) && dist(p.x, p.z, me.x, me.z) > 16)))
    const first = W.time < 1
    let traffic = W.cars.filter(c => c.mode === 'traffic').length
    for (let k = 0; traffic < want && k < (first ? 30 : 2); k++) { if (spawnTraffic(W, me, first ? 18 : 80, 200)) traffic++ }
    let peds = W.people.filter(p => p.kind === 'ped' && !p.dead).length
    for (let k = 0; peds < folk && k < (first ? 40 : 3) && W.people.length < 50; k++) { if (spawnPed(W, me, first ? 6 : 55, 100)) peds++ }
    map.parking.forEach((s, i) => {
      const d = dist(s.x, s.z, me.x, me.z)
      if (d < 150 && !parked.has(i) && (first || d > 60) && W.cars.length < 38) { parked.add(i); if (!W.cars.some(c => dist(c.x, c.z, s.x, s.z) < 6)) W.cars.push(makeCar(pick(['sedan', 'coupe', 'muscle', 'pickup', 'van']), s.x, s.z, s.h)) }
      else if (d > 240) parked.delete(i)
    })
    // Things lying about that are always somewhere to be found.
    for (const [id, type] of [['bar', 'health'], ['home', 'health'], ['guns', 'armor']]) {
      const at = map.place(id, 'walk', 0.78)
      if (!W.pickups.some(p => p.fixed === id)) { if (dist(at.x, at.z, me.x, me.z) > 30 || first) W.pickups.push({ x: at.x, z: at.z, type, amount: type === 'health' ? 60 : 50, t: 1e9, fixed: id }) }
    }
    for (const c of CONCHES) if (!save.conches.includes(c.id) && dist(c.x, c.z, me.x, me.z) < 80 && !W.pickups.some(p => p.conch === c.id)) W.pickups.push({ x: c.x, z: c.z, type: 'conch', conch: c.id, t: 1e9 })
  }

  function police(dt) {
    const me = W.you(), stars = W.wanted
    heli.visible = stars >= (level === 0 ? 5 : 4)
    if (heli.visible) {
      const t = W.time * 0.35
      heli.position.x = damp(heli.position.x, me.x + Math.cos(t) * 14, 0.9, dt)
      heli.position.z = damp(heli.position.z, me.z + Math.sin(t) * 14, 0.9, dt)
      heli.position.y = 30
      heli.rotation.y = -t
      heli.rotor.rotation.y += dt * 25
      hint('heli', 'Police helicopter! Hug a building to stay out of its light.')
    } else heli.position.set(me.x + 120, 30, me.z)
    if (!stars) return
    sightT -= dt
    if (sightT <= 0) {
      sightT = 0.5
      let seen = W.people.some(p => p.kind === 'cop' && !p.dead && dist(p.x, p.z, me.x, me.z) < 55 && map.sees(p.x, p.z, me.x, me.z)) ||
        W.cars.some(c => c.mode === 'police' && !c.dead && dist(c.x, c.z, me.x, me.z) < ctx.difficulty.mix([45, 65, 80]) && map.sees(c.x, c.z, me.x, me.z))
      if (heli.visible && dist(heli.position.x, heli.position.z, me.x, me.z) < 30) {
        let cover = false
        map.near(me.x, me.z, 5, b => { if (b.h > 5 && Math.hypot(me.x - clamp(me.x, b.x0, b.x1), me.z - clamp(me.z, b.z0, b.z1)) < 4.5) cover = true })
        if (!cover) seen = true
      }
      W.unseen = seen ? 0 : W.unseen + 0.5
      if (seen || !W.seenAt) W.seenAt = { x: me.x, z: me.z }
      const patience = ctx.difficulty.mix([10, 14, 20]) + stars * ctx.difficulty.mix([2, 3, 4])
      if (W.unseen >= patience) { setWanted(0); ctx.audio.play('confirm'); ctx.toast('You lost them'); if (!missions.active) checkpoint() }
    }
    blockT -= dt
    if (stars >= 3 && blockT <= 0 && player.car && Math.abs(player.car.speed) > 12 && !W.gunner) { blockT = ctx.difficulty.mix([42, 28, 19]); roadblock() }
    policeT -= dt
    if (policeT > 0 || !W.wanted) return
    policeT = ctx.difficulty.mix([4, 2.5, 1.8])
    const cars = W.cars.filter(c => c.mode === 'police' && !c.dead).length
    const limit = Math.max(1, [0, 1, 2, 3, 4, 5][W.wanted] - (level === 0 ? 1 : 0))
    if (cars < limit) {
      // backup arrives where they think you are, which stops being where you are once you're out of sight
      const c = spawnTraffic(W, W.unseen < 1.5 || !W.seenAt ? me : W.seenAt, 65, 160)
      if (c) { Object.assign(c, { type: 'police', spec: VEHICLES.police, color: 0x1c2a4a, hp: 130, maxHp: 130, mode: 'police', ai: {}, siren: true, crew: 2 }) }
    }
  }

  /** Two cruisers nose to tail across the street ahead, with officers behind them. The pavements stay open. */
  function roadblock() {
    const car = player.car, alongX = Math.abs(car.vx) > Math.abs(car.vz), dir = Math.sign(alongX ? car.vx : car.vz) || 1
    const lane = alongX ? clamp(Math.round(car.z / BLOCK + NZ / 2), 0, NZ) : clamp(Math.round(car.x / BLOCK + NX / 2), 0, NX)
    const block = Math.floor((alongX ? car.x / BLOCK + NX / 2 : car.z / BLOCK + NZ / 2)) + dir * 2
    if (block < 0 || block >= (alongX ? NX : NZ)) return false
    if (Math.abs((alongX ? car.z - roadZ(lane) : car.x - roadX(lane))) > ROAD) return false
    const x = alongX ? roadX(block) + BLOCK / 2 : roadX(lane), z = alongX ? roadZ(lane) : roadZ(block) + BLOCK / 2
    W.cars = W.cars.filter(c => c.keep || c.mine || c === player.car || dist(c.x, c.z, x, z) > 12)
    for (const k of [-1, 1]) {
      const cx = alongX ? x + k * 0.5 : x + k * 2.55, cz = alongX ? z + k * 2.55 : z + k * 0.5
      W.cars.push(makeCar('police', cx, cz, alongX ? 0 : Math.PI / 2, { siren: true, block: true }))
      if (W.people.length < 50) W.people.push(makePerson('cop', (alongX ? x + dir * 3.2 : cx), (alongX ? cz : z + dir * 3.2), { weapon: W.wanted >= 4 ? 'smg' : 'pistol', hp: 60 + W.wanted * 6, shirt: 0x1c2a4a, pants: 0x14182a, cap: 0x10162a, h: alongX ? -dir * Math.PI / 2 : dir > 0 ? Math.PI : 0 }))
    }
    hint('block', 'Roadblock ahead! Squeeze past on the pavement, or turn off.')
    return true
  }

  /** What a car does to the things on the pavement. */
  function propHit(t, c, v) {
    const mine = c === player.car, near = dist(t.x, t.z, W.you().x, W.you().z)
    if (near < 60) ctx.audio.play('hit', { volume: clamp(1 - near / 60, 0.1, 0.8) * (t.kind === 'cone' ? 0.4 : 1) })
    fx.spark(t.x, 0.6, t.z, t.kind === 'mast' ? 12 : 4)
    if (t.kind === 'hydrant') { fountains.push({ x: t.hx, z: t.hz, t: 16 }); if (fountains.length > 4) fountains.shift() }
    if (t.kind === 'mast' || t.kind === 'hydrant') { damageCar(c, t.kind === 'mast' ? 6 + v * 0.5 : 3, false); if (mine) crime(1, t.x, t.z) }
    if (mine) { ctx.input.rumble(t.kind === 'mast' ? 0.7 : 0.3, 90); if (t.kind === 'mast' && !ctx.settings.reducedMotion) cam.shake = Math.min(0.5, cam.shake + 0.25) }
  }

  /** Rubber on the road behind the back wheels of anything sliding, braking hard or spinning its tyres. */
  function skid(c, dt) {
    const speed = Math.abs(c.speed), mine = c === player.car
    const launch = mine && c.throttle > 0.9 && speed < 7 && speed > 0.4 && c.spec.accel >= 15
    const on = c.spec.mass >= 1 && (c.drift > 5.5 || (c.braking && speed > 13 && mine) || (mine && ctx.input.down('hand') && speed > 7) || launch)
    if (!on) { c.skid = null; return }
    const fx_ = Math.sin(c.h), fz_ = Math.cos(c.h), back = c.spec.len * 0.31, half = c.spec.wid / 2 - 0.2
    const now = [-1, 1].map(s => ({ x: c.x - fx_ * back - fz_ * half * s, z: c.z - fz_ * back + fx_ * half * s }))
    if (c.skid) for (const k of [0, 1]) street.mark(c.skid[k].x, c.skid[k].z, now[k].x, now[k].z)
    c.skid = now
    if (mine && Math.random() < dt * (launch ? 30 : 14)) fx.smoke(now[Math.random() < 0.5 ? 0 : 1].x, 0.25, now[0].z)
  }

  function updateCars(dt) {
    const me = W.you(), input = ctx.input
    for (const c of W.cars) {
      c.px = c.x; c.pz = c.z; c.ph = c.h
      c.horn = Math.max(0, c.horn - dt)
      if (c.dead) { c.deadT += dt; coast(c, dt, W); hitWalls(c, W); if (c.deadT < 8 && Math.random() < dt * 8) fx.smoke(c.x, 1.4, c.z, true); if (c.deadT < 4 && Math.random() < dt * 14) fx.fire(c.x, 0.9, c.z); continue }
      if (c === W.gunner) hitWalls(c, W) // the job is driving
      else if (c === player.car) {
        const frozen = missions.frozen
        const inp = { steer: input.axis('steer'), throttle: frozen ? 0 : input.value('gas'), brake: frozen ? 0 : input.value('brake'), hand: input.down('hand') }
        c.boost = level === 0 ? 1.04 : 1
        // a light hand on the wheel in the easy mode: pull away from walls before touching them
        if (level === 0 && c.speed > 10) {
          const look = c.speed * 0.45, ahead = a => map.ray(c.x, c.z, Math.sin(c.h + a), Math.cos(c.h + a), look)
          const l = ahead(0.28), r = ahead(-0.28)
          if (Math.abs(l - r) > 1) inp.steer = clamp(inp.steer + (l > r ? -1 : 1) * 0.3 * (1 - Math.min(l, r) / look), -1, 1)
        }
        drive(c, inp, dt, W); c.throttle = inp.throttle
        hitWalls(c, W)
        if (c.drift > 6 && Math.random() < dt * 20) fx.dust(c.x - Math.sin(c.h) * 2, c.z - Math.cos(c.h) * 2)
      } else if (c.mode === 'traffic') updateTraffic(c, dt, W)
      else if (c.mode === 'police') {
        const d = dist(c.x, c.z, me.x, me.z), onFoot = !player.car, hot = W.unseen < 1.5 || !W.seenAt
        if (hot) { c.search = null; driveTo(c, me.x, me.z, dt, W, { speed: c.spec.top * ctx.difficulty.mix([0.66, 0.82, 0.95]), stopAt: onFoot ? 9 : 0 }) }
        else {
          // out of sight: sweep the streets around where you were last seen
          if (!c.search || dist(c.x, c.z, c.search.x, c.search.z) < 14) {
            const n = map.nodeAt(W.seenAt.x, W.seenAt.z)
            c.search = { x: roadX(clamp(n.i + Math.floor(Math.random() * 3) - 1, 0, NX)), z: roadZ(clamp(n.j + Math.floor(Math.random() * 3) - 1, 0, NZ)) }
          }
          driveTo(c, c.search.x, c.search.z, dt, W, { speed: c.spec.top * 0.5 })
        }
        hitWalls(c, W)
        // from three stars they shoot from the car
        if (W.wanted >= 3 && hot && d < 28 && !c.dead && (c.gunT = (c.gunT ?? 2) - dt) <= 0) { c.gunT = ctx.difficulty.mix([3.2, 2.1, 1.4]); if (map.sees(c.x, c.z, me.x, me.z)) shoot(c, 'pistol', Math.atan2(me.x - c.x, me.z - c.z), d) }
        const slow = !onFoot && Math.abs(player.car.speed) < 3
        if (c.crew > 0 && hot && d < 16 && (onFoot || slow) && Math.abs(c.speed) < 4 && W.people.length < 52) {
          for (let k = 0; k < c.crew; k++) {
            const a = c.h + (k ? -1.57 : 1.57)
            W.people.push(makePerson('cop', c.x + Math.sin(a) * 1.8, c.z + Math.cos(a) * 1.8, { weapon: W.wanted >= 4 && k ? 'smg' : 'pistol', hp: 60 + W.wanted * 6, shirt: 0x1c2a4a, pants: 0x14182a, cap: 0x10162a }))
          }
          c.crew = 0; c.mode = 'parked'; c.driver = null
        }
      } else if (c.mode === 'flee' && !c.mission) {
        driveTo(c, c.flee.x, c.flee.z, dt, W, { speed: 22 }); hitWalls(c, W)
        if ((c.fleeT -= dt) < 0) { c.mode = 'parked'; c.driver = null }
      } else if (c.mode === 'flee' || c.mode === 'race' || c.mode === 'ram' || c.mode === 'tail') hitWalls(c, W) // driven by the mission
      else if (c.mode === 'phys' || Math.abs(c.vx) + Math.abs(c.vz) > 0.05) { coast(c, dt, W); hitWalls(c, W); if (c.mode === 'phys' && Math.abs(c.vx) + Math.abs(c.vz) < 0.1) c.mode = 'parked' }
      c.spin += (c.speed / 0.39) * dt
      skid(c, dt)
      if (c.burn) { c.burn -= dt; if (Math.random() < dt * 20) fx.fire(c.x + Math.sin(c.h) * 1.5, 1.1, c.z + Math.cos(c.h) * 1.5); if (c.burn <= 0) wreck(c) }
      else if (c.hp < c.maxHp * 0.45 && Math.random() < dt * 7) fx.smoke(c.x + Math.sin(c.h) * 1.7, 1.1, c.z + Math.cos(c.h) * 1.7, c.hp < c.maxHp * 0.25)
    }
    collideCars(W)
    street.update(dt, W.time, W.cars, propHit)
    for (let i = fountains.length - 1; i >= 0; i--) { const f = fountains[i]; if ((f.t -= dt) <= 0) fountains.splice(i, 1); else if (dist(f.x, f.z, me.x, me.z) < 90 && Math.random() < dt * 22 * quality.particles) fx.jet(f.x, f.z) }
    // cars against people
    for (const c of W.cars) {
      const v = Math.hypot(c.vx, c.vz)
      if (v < 2.5) continue
      const fx_ = Math.sin(c.h), fz_ = Math.cos(c.h)
      const bodies = player.car ? W.people : [...W.people, player]
      for (const p of bodies) {
        if (p.dead || p.down > 0) continue
        const dx = p.x - c.x, dz = p.z - c.z
        const f = dx * fx_ + dz * fz_, s = -dx * fz_ + dz * fx_
        if (Math.abs(f) > c.spec.len / 2 + 0.4 || Math.abs(s) > c.spec.wid / 2 + 0.35) continue
        const mine = c === player.car
        p.vx = c.vx * 0.8 + dx * 2; p.vz = c.vz * 0.8 + dz * 2
        p.down = 1.3
        if (mine) ctx.audio.play('hit', { volume: 0.8 })
        if (p === player) damagePlayer(v * (level === 0 ? 1.5 : 2.4))
        else if (v > 5) damagePerson(p, v * 5, c.vx / v, c.vz / v, mine)
      }
    }
  }

  function updateFoot(dt) {
    const input = ctx.input
    const mx = input.axis('moveX'), my = input.axis('moveY')
    let mag = Math.min(1, Math.hypot(mx, my))
    player.px = player.x; player.pz = player.z; player.ph = player.h
    player.cool = Math.max(0, player.cool - dt); player.punch = Math.max(0, player.punch - dt * 4); player.hurt = Math.max(0, player.hurt - dt * 4)
    player.aimT = Math.max(0, (player.aimT || 0) - dt)
    if (player.down > 0) { player.down -= dt; player.fall = Math.min(1, player.fall + dt * 5); player.x += player.vx * dt; player.z += player.vz * dt; player.vx *= 1 - dt * 3; player.vz *= 1 - dt * 3; map.collide(player, 0.4); return }
    player.fall = Math.max(0, player.fall - dt * 3)
    if (input.pressed('roll') && !player.rollT) { player.rollT = 0.5; player.rollH = mag > 0.1 ? Math.atan2(Math.sin(cam.yaw) * -my - Math.cos(cam.yaw) * mx, Math.cos(cam.yaw) * -my + Math.sin(cam.yaw) * mx) : player.h; ctx.audio.play('whoosh', { volume: 0.4 }) }
    if (player.rollT) {
      player.rollT = Math.max(0, player.rollT - dt)
      player.rolling = player.rollT ? 1 - player.rollT / 0.5 : 0
      walk(player, player.rollH, 9, dt, W)
      return
    }
    const gun = !WEAPONS[player.weapon].melee
    player.aim = damp(player.aim, gun && (player.aimT > 0 || input.down('fire')) ? 1 : 0, 14, dt)
    let speed = 0, heading = player.h
    if (mag > 0.1 && !missions.frozen) {
      const fx_ = Math.sin(cam.yaw), fz_ = Math.cos(cam.yaw)
      heading = Math.atan2(fx_ * -my - fz_ * mx, fz_ * -my + fx_ * mx)
      const sprint = input.down('sprint') || (input.device === 'touch' && mag > 0.97)
      speed = sprint ? 8 : mag < 0.6 ? 2.6 : 5.2
    }
    walk(player, heading, speed, dt, W, player.aimT > 0 ? player.h : speed ? heading : player.h)
    street.push(player, 0.35)
    if (player.z > SHORE - 3 && Math.random() < dt * 6) fx.splash(player.x, player.z, 0x9fd8ff)
    for (const c of W.cars) { // don't walk through parked cars
      const d = dist(player.x, player.z, c.x, c.z)
      if (d > 4) continue
      const fx_ = Math.sin(c.h), fz_ = Math.cos(c.h), dx = player.x - c.x, dz = player.z - c.z
      const f = dx * fx_ + dz * fz_, s = -dx * fz_ + dz * fx_
      const ox = c.spec.len / 2 + 0.35 - Math.abs(f), os = c.spec.wid / 2 + 0.35 - Math.abs(s)
      if (ox <= 0 || os <= 0) continue
      if (os < ox) { player.x += -fz_ * os * Math.sign(s); player.z += fx_ * os * Math.sign(s) }
      else { player.x += fx_ * ox * Math.sign(f); player.z += fz_ * ox * Math.sign(f) }
    }
  }

  function interactions() {
    const input = ctx.input, me = W.you()
    promptText = ''
    // shops and doors
    let site = null
    for (const s of sites) if (dist(me.x, me.z, s.x, s.z) < (s.id.startsWith('spray') ? 9 : 3)) site = s
    if (site && site.id.startsWith('spray')) {
      const car = player.car
      if (car && Math.abs(car.speed) < 7) {
        const price = W.wanted ? 200 : 100
        if ((W.wanted || car.hp < car.maxHp) && !car.sprayed) {
          car.sprayed = true
          if (save.money < price && level > 0) ctx.toast(`Respray costs $${price}`)
          else {
            save.money = Math.max(0, save.money - price)
            const had = W.wanted
            setWanted(0); car.hp = car.maxHp; car.burn = 0; car.color = pick(PAINTS)
            ctx.audio.play('confirm'); ctx.toast(had ? 'New paint. The police have lost you.' : 'Repaired')
            checkpoint()
          }
        }
      } else if (!car) promptText = 'Drive in to respray'
      site = null
    } else if (player.car) player.car.sprayed = false
    // Pim buys one of every kind of vehicle
    const mine = player.car
    if (wantedByPim(mine) && !missions.active) {
      hint('pim-' + mine.type, `Pim will pay for a ${mine.spec.name}. Drive it into his yard (M on the map).`)
      if (!W.wanted && dist(mine.x, mine.z, exportSpot.x, exportSpot.z) < 8 && Math.abs(mine.speed) < 2) {
        exit(true)
        W.cars = W.cars.filter(c => c !== mine)
        save.exports.push(mine.type)
        const all = save.exports.length === Object.keys(EXPORTS).length
        const pay = Math.round((EXPORTS[mine.type] + (all ? 20000 : 0)) * ctx.difficulty.reward)
        save.money += pay
        ctx.audio.play('win')
        ui.banner(all ? 'PIM’S LIST COMPLETE' : 'CAR SOLD', `+$${pay.toLocaleString()} · ${save.exports.length}/${Object.keys(EXPORTS).length}`, 'good')
        ui.say([['Pim', all ? 'That’s the whole list! I’m naming a wrench after you.' : pick(['Beautiful. By tonight it’s three other cars.', 'No questions. Mostly because I’d hate the answers.', 'I’ll have the numbers filed off before you’re out the gate.'])]])
        checkpoint()
        return
      }
    }
    if (player.car) {
      if (input.pressed('use')) exit()
      return
    }
    // start a job
    for (const m of missions.markers()) {
      if (dist(me.x, me.z, m.x, m.z) < 2.2) {
        promptText = `${keyName('use')}: ${m.label}`
        if (input.pressed('use')) return missions.start(m)
      }
    }
    if (site) {
      const prop = PROPERTIES.find(p => p.id === site.id)
      if (site.id === 'hospital') promptText = player.hp < 100 ? `${keyName('use')}: Patch up ($60)` : ''
      else promptText = `${keyName('use')}: ${site.name}`
      if (input.pressed('use')) {
        if (site.id === 'guns') return gunShop()
        if (site.id === 'home') return missions.active || W.wanted ? ctx.toast('Not while you’re busy') : homeMenu()
        if (prop) return propertyMenu(prop)
        if (site.id === 'hospital' && player.hp < 100 && save.money >= 60) { save.money -= 60; player.hp = 100; return ctx.audio.play('confirm') }
      }
    }
    const car = nearestCar()
    if (car && !promptText) promptText = `${keyName('use')}: ${car.driver === 'ai' ? 'Take' : 'Drive'} ${car.spec.name}`
    if (car && input.pressed('use')) enter(car)
  }

  function pickups(dt) {
    const me = W.you(), reach = player.car ? 2.6 : 1.3
    for (let i = W.pickups.length - 1; i >= 0; i--) {
      const p = W.pickups[i]
      p.t -= dt
      let got = false
      if (dist(p.x, p.z, me.x, me.z) < reach) {
        if (p.type === 'cash') { save.money += p.amount; got = true }
        else if (p.type === 'health' && player.hp < 100) { player.hp = Math.min(100, player.hp + p.amount); got = true }
        else if (p.type === 'armor' && player.armor < 100) { player.armor = Math.min(100, player.armor + p.amount); got = true }
        else if (p.type === 'ammo') { const w = WEAPONS[p.amount]; const first = save.weapons[p.amount] === undefined; save.weapons[p.amount] = (save.weapons[p.amount] || 0) + Math.ceil(w.ammo / (level === 0 ? 3 : 5)); if (first) ctx.toast(`Picked up: ${w.name}`); got = true }
        else if (p.type === 'conch') {
          save.conches.push(p.conch); got = true
          const n = save.conches.length
          save.money += 250 + (n === 20 ? 20000 : 0)
          ui.banner(`CONCH ${n}/20`, n === 20 ? 'All found: $20,000' : '+$250', 'good')
          if (n % 5 === 0) { give(n === 5 ? 'shotgun' : n === 10 ? 'rifle' : 'rocket') }
          checkpoint()
        }
        if (got) ctx.audio.play('coin', { volume: 0.6 })
      }
      if (got || p.t <= 0) W.pickups.splice(i, 1)
    }
  }

  function music(dt) {
    const car = player.car
    const fighting = W.wanted >= 2 || W.people.some(p => p.kind === 'foe' && p.state === 'fight' && !p.dead)
    if (car && ctx.input.pressed('radio')) { radioStation = (radioStation + 1) % (STATIONS.length + 1); ui.radio(radioStation < STATIONS.length ? `♪ ${STATIONS[radioStation].name} · ${STATIONS[radioStation].dj}` : 'Radio off'); radioT = 6 }
    const station = car && radioStation < STATIONS.length ? STATIONS[radioStation] : null
    const song = fighting ? CHASE_SONG : station ? station.song : null
    const key = fighting ? 'chase' : station ? station.name : ''
    if (key !== songKey) { songKey = key; ctx.audio.song(song); if (station && !fighting) ui.radio(`♪ ${station.name} · ${station.dj}`) }
    if (station && !fighting && (radioT -= dt) <= 0) {
      radioT = 26
      // the talk station keeps up with what you've done
      const done = doneJobs(), news = station.dj === 'Chip Harrow' ? NEWS.filter(n => done.has(n[0])).slice(-3).map(n => n[1]) : []
      ui.radio(`${station.dj}: “${news.length && Math.random() < 0.6 ? pick(news) : pick(station.lines)}”`)
    }
    ctx.audio.intensity(fighting ? 1 : 0.75)
  }

  function update(dt) {
    W.time += dt
    if (cine.active) cine.update(dt)
    if (ui.isOpen || cine.active) { player.px = player.x; player.pz = player.z; player.ph = player.h; for (const c of [...W.cars, ...W.people]) { c.px = c.x; c.pz = c.z; c.ph = c.h } return }
    const input = ctx.input
    W.hour = (W.hour + dt / 50) % 24
    // the weather turns now and then
    if ((weatherT -= dt) <= 0) { weather = weather ? 0 : Math.random() < 0.45 ? 1 : 0; weatherT = weather ? 70 + Math.random() * 60 : 160 + Math.random() * 120 }
    wet = damp(wet, weather, 0.15, dt)
    W.wet = wet
    sinceHit += dt
    hurt = Math.max(0, hurt - dt * 1.4)
    bust = Math.max(0, bust - dt)
    cam.shake = Math.max(0, cam.shake - dt * 1.8)

    // camera input
    const drag = input.look()
    const ax = drag.x ? 0 : input.axis('lookX'), ay = drag.y ? 0 : input.axis('lookY')
    if (W.north()) cam.yaw = Math.PI
    else {
      if (drag.x || drag.y || ax || ay) cam.free = 1.6
      cam.yaw = wrap(cam.yaw - drag.x * 0.0062 - ax * 2.6 * dt)
      cam.pitch = clamp(cam.pitch + drag.y * 0.004 + ay * 1.4 * dt, -0.05, 1.05)
      cam.free -= dt
    }

    if (down) {
      player.fall = Math.min(1, player.fall + dt * 2.5); player.moving = 0; player.px = player.x; player.pz = player.z
      if ((down.t -= dt) <= 0) respawn()
    } else if (!W.scope) {
      if (!player.car) updateFoot(dt)
      if (input.pressed('swap') && !player.car) {
        const have = WEAPON_ORDER.filter(id => save.weapons[id] !== undefined && (!WEAPONS[id].ammo || save.weapons[id] > 0))
        player.weapon = save.weapon = have[(have.indexOf(player.weapon) + 1) % have.length]
        ctx.audio.play('click')
      }
      const w = WEAPONS[player.weapon]
      if (player.cool <= 0 && !missions.frozen && (player.car ? input.down('fire') : w.auto ? input.down('fire') : input.pressed('fire'))) playerAttack()
      if (player.car) player.cool = Math.max(0, player.cool - dt)
      if (player.car && input.pressed('horn')) ctx.audio.synth({ type: 'square', from: 370, time: 0.3, volume: 0.14 })
      if (player.car && input.pressed('horn')) panic(player.car.x + Math.sin(player.car.h) * 6, player.car.z + Math.cos(player.car.h) * 6, 7)
      // health comes back on the easier settings once the shooting stops
      if (player.hp < ctx.difficulty.mix([100, 60, 0]) && sinceHit > ctx.difficulty.mix([3, 6, 0])) player.hp = Math.min(ctx.difficulty.mix([100, 60, 0]), player.hp + ctx.difficulty.mix([9, 3, 0]) * dt)
    }

    updateCars(dt)
    for (const p of W.people) updatePerson(p, dt, W)
    if (player.car) { player.x = player.car.x; player.z = player.car.z; player.h = player.car.h }
    police(dt)

    for (let i = W.rockets.length - 1; i >= 0; i--) {
      const r = W.rockets[i]
      const hit = hitscan(r.x, r.z, r.h, 45 * dt, player.car || player)
      fx.smoke(r.x, 1.3, r.z); fx.fire(r.x, 1.3, r.z)
      r.x = hit.x; r.z = hit.z; r.t -= dt
      if (hit.d < 45 * dt - 0.01 || r.t <= 0) { explode(r.x, r.z, 9, 230, true); W.rockets.splice(i, 1) }
    }

    if (!down && !W.scope) { interactions(); pickups(dt); updateTaxi(dt) }
    events.update(dt, !!down || !!fare)
    if (!ui.isOpen && !cine.active) missions.update(dt)
    if (input.pressed('map') && !ui.isOpen) ui.map()
    if (W.waypoint && dist(W.you().x, W.you().z, W.waypoint.x, W.waypoint.z) < 12) W.waypoint = null
    music(dt)
    life.update(dt, W.time, W.scope || W.you(), player.car ? 11 : player.moving > 1.2 ? 6 : 2.5, scenery.night || 0, quality.particles, W)

    if ((popT -= dt) <= 0) { popT = 0.5; populate(); street.tidy(W.you().x, W.you().z) }
    // whoever has the next job rings once things are quiet
    const nextJob = STORY[save.story]
    if (nextJob && nextJob.call && save.rang !== nextJob.id && !missions.active && !W.wanted && !down) {
      if ((callT += dt) > 7) { callT = 0; save.rang = nextJob.id; ctx.audio.synth({ type: 'sine', from: 880, to: 880, time: 0.14, volume: 0.2 }); ctx.audio.synth({ type: 'sine', from: 1175, to: 1175, time: 0.3, volume: 0.2 }); ui.say(nextJob.call) }
    } else callT = 0
    if ((save.props.length || save.sal === 'take') && (propT += dt) > 240) {
      propT = 0
      const pay = PROPERTIES.filter(p => save.props.includes(p.id)).reduce((s, p) => s + p.pays, 0) + (save.sal === 'take' ? 600 : 0)
      save.money += pay; ctx.toast(`Your businesses paid $${pay.toLocaleString()}`); checkpoint()
    }
    fx.update(dt)
  }

  // ---- drawing ----
  const look = new THREE.Vector3(), projected = new THREE.Vector3()
  /** The follow camera's place, once its heading is settled. */
  function chase(car, x, z, frameDt) {
    const aiming = !car && player.aim > 0.3
    // sneaking needs a view over the walls, so the guards and what they can see are in sight
    const over = !car && missions.step && missions.step.type === 'sneak'
    if (over && cam.free <= 0) cam.pitch = damp(cam.pitch, 0.95, 3, frameDt)
    cam.dist = damp(cam.dist, over ? 17 : car ? car.spec.len * 1.15 + 1.4 + Math.abs(car.speed) * 0.035 : aiming ? 3.6 : 5.2, 4, frameDt)
    const fx_ = Math.sin(cam.yaw), fz_ = Math.cos(cam.yaw)
    const shoulder = car ? 0 : aiming ? 0.85 : 0.35
    const tx = x - fz_ * shoulder, tz = z + fx_ * shoulder, ty = car ? 1.5 : 1.55 - player.fall * 0.8
    const want = cam.dist * Math.cos(cam.pitch)
    const height = ty + cam.dist * Math.sin(cam.pitch) + (car ? 0.9 : 0.35)
    const clear = over ? want : Math.max(1.4, map.ray(tx, tz, -fx_, -fz_, want + 0.5, 2) - 0.5)
    const d = Math.min(want, clear)
    cam.x = tx - fx_ * d; cam.z = tz - fz_ * d
    cam.y = damp(cam.y, Math.max(0.6, height + Math.max(0, want - d) * 0.6), 14, frameDt)
    const sh = cam.shake * (ctx.settings.reducedMotion ? 0 : 1)
    camera.position.set(cam.x + (Math.random() - 0.5) * sh, cam.y + (Math.random() - 0.5) * sh, cam.z + (Math.random() - 0.5) * sh)
    look.set(tx + fx_ * 3, ty - Math.sin(cam.pitch) * 1.4, tz + fz_ * 3)
    camera.lookAt(look)
    const fov = car ? 62 + Math.min(16, Math.max(0, Math.abs(car.speed) - 15) * 0.5) : aiming ? 52 : 62
    const base = view.w / view.h < 1.3 ? fov + 14 : fov
    if (Math.abs(camera.fov - base) > 0.1) { camera.fov = damp(camera.fov, base, 6, frameDt); camera.updateProjectionMatrix() }
  }

  const coneDummy = new THREE.Object3D(), coneColor = new THREE.Color()
  function drawCones() {
    let n = 0
    for (const p of W.people) {
      if (!p.sentry || p.dead || p.state === 'fight' || n >= 12) continue
      coneDummy.position.set(p.x, 0.12, p.z); coneDummy.rotation.set(0, p.h, 0); coneDummy.scale.setScalar(ctx.difficulty.mix([10, 13, 15])); coneDummy.updateMatrix()
      cones.setMatrixAt(n, coneDummy.matrix); cones.setColorAt(n, coneColor.set(p.seen > 0.05 ? 0xff3b30 : 0xffe680)); n++
    }
    cones.count = n; cones.instanceMatrix.needsUpdate = true; cones.instanceColor.needsUpdate = true
  }

  /** Arrows along the streets towards the objective. */
  const arrowAt = new THREE.Object3D()
  function guide(x, z) {
    const goal = W.objective()
    let n = 0
    if (goal && dist(x, z, goal.x, goal.z) > 14) {
      const pts = map.route(x, z, goal.x, goal.z)
      let next = 8, travelled = 0
      for (let i = 1; i < pts.length && n < 16; i++) {
        const a = pts[i - 1], b = pts[i], len = dist(a.x, a.z, b.x, b.z)
        if (len < 0.1) continue
        for (; next < travelled + len && n < 16; next += 7) {
          const t = (next - travelled) / len
          arrowAt.position.set(a.x + (b.x - a.x) * t, 0.13, a.z + (b.z - a.z) * t)
          arrowAt.rotation.y = Math.atan2(b.x - a.x, b.z - a.z)
          arrowAt.scale.setScalar(W.north() ? 1.25 : 0.85)
          arrowAt.updateMatrix(); arrows.setMatrixAt(n++, arrowAt.matrix)
        }
        travelled += len
      }
    }
    arrows.count = n; arrows.instanceMatrix.needsUpdate = true
  }

  function render(alpha, frameDt) {
    const car = player.car
    const me = car || player
    const x = lerp(me.px, me.x, alpha), z = lerp(me.pz, me.z, alpha)
    const h = me.ph + wrap(me.h - me.ph) * alpha

    // camera: fixed to the north from above, or behind the car, or orbiting on foot
    const scope = W.scope, inScene = cine.active
    const north = W.north() && !scope && !inScene
    ui.hidden(inScene)
    if (inScene) cine.shot(camera)
    else if (scope) {
      camera.position.set(scope.cx * 0.5 + scope.x * 0.5, 17, scope.z + 18)
      camera.lookAt(scope.x, 0, scope.z)
      if (camera.fov !== 40) { camera.fov = 40; camera.updateProjectionMatrix() }
    } else if (north) {
      cam.yaw = Math.PI
      // look a little ahead of the car, so there is time to react whichever way it points
      cam.lx = damp(cam.lx || 0, car ? clamp(car.vx * 0.55, -16, 16) : 0, 2.5, frameDt)
      cam.lz = damp(cam.lz || 0, car ? clamp(car.vz * 0.55, -12, 12) : 0, 2.5, frameDt)
      cam.dist = damp(cam.dist, car ? 23 + Math.abs(car.speed) * 0.32 : 14.5, 3, frameDt)
      const tx = x + cam.lx, tz = z + cam.lz, tilt = 1.08
      cam.x = tx; cam.z = tz + cam.dist * Math.cos(tilt); cam.y = cam.dist * Math.sin(tilt)
      const sh = cam.shake * (ctx.settings.reducedMotion ? 0 : 1)
      camera.position.set(cam.x + (Math.random() - 0.5) * sh, cam.y, cam.z + (Math.random() - 0.5) * sh)
      camera.lookAt(look.set(tx, 1, tz))
      const fov = view.w / view.h < 1.3 ? 66 : 54
      if (Math.abs(camera.fov - fov) > 0.1) { camera.fov = fov; camera.updateProjectionMatrix() }
    } else if (car && W.gunner === car && cam.free <= 0) {
      // face whoever is chasing
      const foe = missions.target()
      const to = foe ? Math.atan2(foe.x - x, foe.z - z) : h
      cam.yaw = wrap(cam.yaw + wrap(to - cam.yaw) * (1 - Math.exp(-3 * frameDt))); cam.pitch = damp(cam.pitch, 0.36, 2, frameDt)
    } else if (car) {
      if (cam.free <= 0) { const back = car.speed < -3 ? h + Math.PI : h; cam.yaw = wrap(cam.yaw + wrap(back - cam.yaw) * (1 - Math.exp(-4 * frameDt))); cam.pitch = damp(cam.pitch, 0.24, 2, frameDt) }
    } else if (cam.free <= 0 && player.moving > 0.5 && ctx.input.device !== 'keys') {
      const off = wrap(player.h - cam.yaw)
      if (Math.abs(off) < 2.6) cam.yaw = wrap(cam.yaw + off * (1 - Math.exp(-2.1 * frameDt)))
    } else if (cam.free <= 0 && player.moving > 0.5) {
      // with keys only, turning with A and D swings the view too
      cam.yaw = wrap(cam.yaw - ctx.input.axis('moveX') * 1.9 * frameDt)
    }
    if (!north && !scope && !inScene) chase(car, x, z, frameDt)
    scenery.cut(north || (!car && !scope && !inScene && missions.step && missions.step.type === 'sneak') ? { x, y: 1.2, z } : null)

    const focus = scope ? { x: scope.x, z: scope.z } : me
    const night = scenery.setTime(W.hour, W.time, focus, wet)
    scenery.night = night
    life.rain(wet, W.time, camera)
    scenery.follow(camera)
    street.follow(camera.position, scene.fog.far)
    guide(x, z)
    halo.visible = north && !car
    drawCones()
    halo.position.set(x, 0.14, z)

    models.begin()
    for (const c of W.cars) {
      const cx = lerp(c.px, c.x, alpha), cz = lerp(c.pz, c.z, alpha)
      if (dist(cx, cz, focus.x, focus.z) < 260 * quality.drawDistance + 40) models.car(c, cx, cz, c.ph + wrap(c.h - c.ph) * alpha, night, W.time)
    }
    for (const p of W.people) {
      const px = lerp(p.px, p.x, alpha), pz = lerp(p.pz, p.z, alpha)
      if (p.riding || (inScene && cine.actors.some(a => dist(a.x, a.z, px, pz) < 3))) continue
      if (dist(px, pz, focus.x, focus.z) < 110) models.person(p, px, pz, p.ph + wrap(p.h - p.ph) * alpha)
    }
    if (inScene) for (const a of cine.actors) models.person(a, a.x, a.z, a.h)
    else if (!car) models.person(player, x, z, h)
    // riders sit on their bikes where they can be seen
    for (const c of W.cars) if (c.type === 'bike' && !c.dead && (c.driver || c === player.car) && dist(c.x, c.z, focus.x, focus.z) < 90) {
      const mine = c === player.car
      const rider = mine ? player : (c.rider || (c.rider = makePerson('actor', 0, 0, {})))
      const bx = lerp(c.px, c.x, alpha), bz = lerp(c.pz, c.z, alpha), bh = c.ph + wrap(c.h - c.ph) * alpha
      const seat = { ...rider, seated: true, y: 0.42, fall: 0, moving: 0, aim: mine ? player.aim : 0, punch: 0, rolling: 0, scale: 1 }
      models.person(seat, bx - Math.sin(bh) * 0.25, bz - Math.cos(bh) * 0.25, bh)
    }
    models.end()

    // pickups and job markers
    let n = 0
    if (missions.step && missions.step.type === 'plant' && missions.data.spots) for (const s of missions.data.spots) {
      gemMatrix.makeRotationFromEuler(gemEuler.set(0, W.time * 2, 0)); gemMatrix.setPosition(s.x, 1.1, s.z)
      gems.setMatrixAt(n, gemMatrix); gems.setColorAt(n, gemColor.set(s.done ? 0xff4040 : 0xffe14d)); n++
    }
    for (const p of W.pickups) {
      if (n >= 60 || dist(p.x, p.z, x, z) > 100) continue
      gemMatrix.makeRotationFromEuler(gemEuler.set(0, W.time * 2, 0))
      gemMatrix.setPosition(p.x, 0.8 + Math.sin(W.time * 3 + p.x) * 0.15, p.z)
      gems.setMatrixAt(n, gemMatrix); gems.setColorAt(n, gemColor.set(GEM[p.type])); n++
    }
    gems.count = n; gems.instanceMatrix.needsUpdate = true; gems.instanceColor.needsUpdate = true
    let b = 0
    const beam = (bx, bz, color, s = 1, tall = 1) => {
      if (b >= beams.length) return
      const m = beams[b++]
      m.visible = true; m.position.set(bx, 0, bz); m.scale.set(s, tall, s); m.material.uniforms.uColor.value.set(color)
    }
    for (const m of missions.markers()) beam(m.x, m.z, m.color)
    const goal = W.objective()
    if (goal && !goal.kind && goal !== W.waypoint) beam(goal.x, goal.z, fare === goal ? 0x4dff88 : 0xffe14d, missions.active ? 1.6 : 1.2, 5)
    else if (goal && goal.maxHp && goal.kind) beam(goal.x, goal.z, 0xff5040, 0.4, 3)
    if (goal && goal.spec) beam(goal.x, goal.z, 0xffe14d, 0.5)
    if (goal && goal === W.waypoint) beam(goal.x, goal.z, 0xc77dff, 1.2, 5)
    if (wantedByPim(car) && !missions.active) beam(exportSpot.x, exportSpot.z, 0xb990e0, 2.6, 2)
    for (const s of sites) if (dist(s.x, s.z, x, z) < 70 && !missions.active) beam(s.x, s.z, s.id.startsWith('spray') ? 0x2a7fa0 : 0x2f6a58, s.id.startsWith('spray') ? 2.4 : 0.55)
    for (; b < beams.length; b++) beams[b].visible = false

    fx.draw(view.h * view.dpr * 0.5 / Math.tan((camera.fov * Math.PI) / 360))
    renderer.render(scene, camera)

    // HUD, a few times a second
    ui.update(frameDt)
    if (!ui.isOpen) {
      let siren = null
      for (const c of W.cars) if (c.siren && !c.dead) { const d = dist(c.x, c.z, x, z); if (siren == null || d < siren) siren = d }
      sound.update(car ? { speed: Math.abs(car.speed), throttle: car.throttle || 0, drift: car.drift || 0, top: car.spec.top } : null, siren, clamp((z - roadZ(NZ) + 40) / 80, 0, 1), W.time)
    }
    hudT -= frameDt
    if (hudT <= 0 || scope) {
      hudT = 1 / 15
      let cross = null
      if (scope) aimTarget = scope
      else if (!car && !WEAPONS[player.weapon].melee && !ui.isOpen) aimTarget = findTarget(aimDir(), WEAPONS[player.weapon].range)
      else if (car && W.cars.some(c => c.mission && c.mode === 'flee') && (save.weapons.smg > 0 || save.weapons.pistol > 0)) aimTarget = findTarget(aimDir(), 55)
      else aimTarget = null
      if (aimTarget) {
        projected.set(aimTarget.x, scope ? 1 : 1.2, aimTarget.z).project(camera)
        if (projected.z < 1 && Math.abs(projected.x) < 1) cross = { x: (projected.x * 0.5 + 0.5) * view.w, y: (-projected.y * 0.5 + 0.5) * view.h }
      }
      let objective = missions.text()
      if (!objective && events.text()) objective = events.text()
      if (!objective && fare) objective = fare.stage === 'pickup' ? 'Pick up the fare' : `Take them there  ${Math.ceil(Math.max(0, fare.t))}s`
      const goal = W.objective()
      if (!objective && save.story === 0 && goal && dist(x, z, goal.x, goal.z) <= 14) objective = `Walk into the gold light and press ${keyName('use')}`
      else if (!objective && goal && goal.kind === 'story') objective = `Next job: ${goal.label}`
      if (goal) { const d = dist(x, z, goal.x, goal.z); if (d > 14) objective = `${objective || 'Waypoint'}  ·  ${Math.round(d / 10) * 10} m ${compass(x, z, goal)}` }
      ui.hud({
        district: district(Math.floor(x / BLOCK + NX / 2), Math.floor(z / BLOCK + NZ / 2)),
        objective, prompt: ui.isOpen ? '' : scope ? 'Move to aim, Attack to fire' : promptText, scope: !!scope, countdown: missions.countdown, hurt: Math.min(0.85, hurt + (player.hp < 25 && !down ? 0.3 : 0)), cross,
      })
    }
  }
  let hudT = 0

  function resize(v) {
    view = v
    applyView(renderer, camera, v)
  }
  function setQuality(q) {
    quality = q
    renderer.shadowMap.enabled = q.shadows
    scenery.setQuality(q)
    fx.amount = q.particles
    camera.far = 1800
    scene.traverse(o => { if (o.material) o.material.needsUpdate = true })
  }

  // first frame's worth of world
  player.px = player.x; player.pz = player.z; player.ph = player.h
  cam.x = player.x; cam.z = player.z + 5
  setQuality(quality)
  populate()
  if (!save.at && save.story === 0) ui.say([['Dez', 'Saltwater City. Still smells like sunscreen and bad decisions.'], ['Dez', 'Raine’s bar is right here. Better show my face.']])
  checkpoint()

  return {
    update, render, resize, setQuality,
    beforeSave() { save.hour = Math.round(W.hour * 100) / 100; save.armor = Math.round(player.armor); remember() },
    pause() { sound.silence() },
    pauseItems() {
      const items = [{ label: 'Map and jobs', run: () => ui.map() }, { label: W.north() ? 'Camera: follow me' : 'Camera: north at the top', run: () => W.toggleView() }]
      if (missions.active) items.push({ label: 'Abandon job', run: () => missions.abort() })
      items.push({ label: 'Go home', run: () => { missions.abort(); setWanted(0); const at = map.place('home', 'walk'); teleport(at.x, at.z + 1.5) } })
      return items
    },
    destroy() {
      sound.destroy()
      ctx.audio.song(null)
      scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose() } })
      models.env.dispose()
      renderer.dispose()
      ctx.ui.replaceChildren()
    },
    // for tests and screenshots
    debug: { W, cam, missions, enter, exit, ui, cine, renderer, events, street, roadblock, police },
  }
}

export default {
  id: 'saltwater-city',
  saveVersion: 3,
  newSave,
  // The story grew from 14 jobs to 20 and then 24: carry on from the same point in it.
  migrate(data, from) {
    if (from < 3 && data && data.story > 0) {
      const next = (from < 2 ? FIRST_EDITION : SECOND_EDITION)[data.story]
      data.story = next ? STORY.findIndex(s => s.id === next) : STORY.length
    }
    return data
  },
  describe: d => (d.done ? `Story done · $${d.money.toLocaleString()}` : `Job ${d.story + 1}/${STORY.length} · $${d.money.toLocaleString()}`),
  controls: CONTROLS,
  create,
}
