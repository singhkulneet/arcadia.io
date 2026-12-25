// Plays the story, the courier trials, street crimes and the collectible sparks.
import * as THREE from 'three'
import { CHAPTERS, TRIALS, PARCELS, RADIO, districtOf } from './story.js'
import { PITCH, HALF, SPIRE } from './city.js'
import { Rig, pose } from './rig.js'
import { rng, clamp } from './util.js'
import { createEvents } from './events.js'

const glowMat = (rgb, opacity = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(...rgb, THREE.LinearSRGBColorSpace), transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })

export function sparkPlaces(city) {
  const r = rng(404), out = [], roofs = city.roofs.filter(x => !x.spire)
  for (let i = 0; i < 40; i++) {
    const roof = roofs[Math.floor(r() * roofs.length)]
    if (i % 4 === 3) out.push([roof.x1 + 9, Math.max(14, roof.y * 0.7), roof.z])   // hanging over a street
    else out.push([roof.x0 + 2 + r() * (roof.x1 - roof.x0 - 4), roof.y + 1.6, roof.z0 + 2 + r() * (roof.z1 - roof.z0 - 4)])
  }
  return out
}

export function createDirector(api) {
  const { city, view, combat, save, difficulty, crowd } = api
  const scene = view.scene

  // ---- props
  const ringGeo = new THREE.TorusGeometry(4.6, 0.28, 8, 40)
  const ringMeshes = Array.from({ length: 3 }, (_, i) => { const m = new THREE.Mesh(ringGeo, glowMat(i === 0 ? [0.3, 1, 0.9] : [1, 0.7, 0.25], i === 0 ? 0.95 : 0.45)); m.visible = false; scene.add(m); return m })
  const beamGeo = new THREE.CylinderGeometry(1.1, 1.1, 90, 14, 1, true).translate(0, 45, 0)
  const beam = new THREE.Mesh(beamGeo, glowMat([1, 0.7, 0.25], 0.2)); scene.add(beam); beam.visible = false
  const trialBeams = TRIALS.map(() => { const m = new THREE.Mesh(beamGeo, glowMat([0.3, 0.9, 1], 0.16)); m.scale.set(0.8, 0.5, 0.8); scene.add(m); return m })
  const trialSpots = TRIALS.map(t => { const roof = city.roofNear(...t.start); return { x: roof.x, y: roof.y, z: roof.z } })
  const places = sparkPlaces(city)
  const sparkMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.6), glowMat([1, 0.8, 0.3], 0.95), places.length)
  sparkMesh.frustumCulled = false; scene.add(sparkMesh)
  const carrier = new THREE.Group()
  carrier.add(new THREE.Mesh(new THREE.OctahedronGeometry(1.1), glowMat([1, 0.3, 0.55])), new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.1, 6, 24), glowMat([1, 0.6, 0.8], 0.7)))
  carrier.visible = false; scene.add(carrier)
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), s = new THREE.Vector3()

  // ---- state
  const D = {
    mode: 'roam', chapter: -1, step: 0, stepData: null, wave: 0, waveWait: 0, clock: 0, time: 0, idx: 0,
    chase: null, trial: null, crime: null, job: null, crimeWait: 25, radioWait: 40, failWait: 0, done: false,
    objective: { text: '', sub: '' }, marker: null, power: 1, targetPower: 1,
  }
  const civ = { rig: new Rig(), on: false, x: 0, y: 0, z: 0 }
  const events = createEvents(api)

  /** Where a step happens. */
  function site(step) {
    const at = step.at
    if (typeof at === 'string') { // ledges of the Spire
      const k = +at.slice(5), half = SPIRE[k - 1][1]
      const y = SPIRE.slice(0, k).reduce((n, t) => n + t[0], 0)
      if (k === SPIRE.length) return { x: 4, y, z: 4, home: { x0: -half + 0.5, x1: half - 0.5, z0: -half + 0.5, z1: half - 0.5, y }, r: 9 }
      const inner = SPIRE[k][1], z = (half + inner) / 2
      return { x: 0, y, z, home: { x0: -half, x1: half, z0: inner + 0.2, z1: half, y }, r: 8 }
    }
    if (step.street) {
      const snap = n => -HALF + PITCH * clamp(Math.round((n + HALF) / PITCH), 0, 9)
      const x = snap(at[0]), z = at[1]
      return { x, y: 0, z, home: { x0: x - 12, x1: x + 12, z0: z - 24, z1: z + 24, y: 0 }, r: 9 }
    }
    let roof = city.roofNear(at[0], at[1], 18)
    if (step.high) roof = city.roofs.filter(r => !r.spire && Math.hypot(r.x - at[0], r.z - at[1]) < 90 && Math.min(r.x1 - r.x0, r.z1 - r.z0) > 17).sort((a, b) => b.y - a.y)[0] || roof
    return { x: roof.x, y: roof.y, z: roof.z, home: { x0: roof.x0 + 0.8, x1: roof.x1 - 0.8, z0: roof.z0 + 0.8, z1: roof.z1 - 0.8, y: roof.y }, r: 8 }
  }

  function spawnGroup(types, where) {
    const h = where.home
    types.forEach((type, i) => {
      const a = (i / types.length) * Math.PI * 2 + 0.6
      const x = clamp(where.x + Math.cos(a) * 7, h.x0 + 1, h.x1 - 1), z = clamp(where.z + Math.sin(a) * 9, h.z0 + 1, h.z1 - 1)
      combat.spawn(type, x, city.floorAt(x, z, h.y + 1), z, h)
    })
  }

  function beginStep() {
    const ch = CHAPTERS[D.chapter], st = ch.steps[D.step]
    D.stepData = st; D.wave = 0; D.waveWait = 1.2; D.time = 0; D.idx = 0; D.chase = null; D.failWait = 0; D.boss = null
    combat.clear(); events.clear()
    if (st.type === 'rescue') { const f = events.fallSite(st.at[0], st.at[1]); D.fall = f; events.fall(f.x, f.z, f.y) }
    if (st.type === 'van') events.startVan(st.at[0], st.at[1])
    if (st.power != null) D.targetPower = st.power
    else D.targetPower = ch.dark ? D.targetPower : 1
    D.site = st.at && st.type !== 'rescue' && st.type !== 'van' ? site(st) : null
    if (st.say) api.say(st.say)
    if (st.hint) api.hint(st.hint)
    D.objective = { text: st.label, sub: '' }
    if (st.type === 'chase') D.chase = { at: 0, t: 0, hits: 0, grace: 1.5, x: st.path[0][0], y: st.path[0][2], z: st.path[0][1] }
    if (st.type === 'boss') { D.objective.sub = '' }
  }

  /** Where the hero should stand to (re)try the current step. */
  function startPoint() {
    if (D.chapter < 0) return null
    const ch = CHAPTERS[D.chapter]
    for (let i = D.step; i >= 0; i--) {
      const st = ch.steps[i]
      if (i < D.step && st.at && st.type !== 'rescue' && st.type !== 'van') { const s0 = site(st); return { x: s0.x, y: s0.y, z: s0.z } }
      if (i === D.step && (st.type === 'fight' || st.type === 'boss') && typeof st.at === 'string') { const s0 = site(st); return { x: s0.x, y: s0.y, z: s0.z } }
    }
    const first = ch.steps[D.step]
    if (first.type === 'rescue' || first.type === 'van') { const roof = city.roofNear(first.at[0] - 30, first.at[1], 16); return { x: roof.x, y: roof.y, z: roof.z } }
    if (first.type === 'fight' || first.type === 'boss') { const s0 = site(first); return { x: s0.home.x0 + 2, y: s0.y, z: s0.home.z0 + 2 } }
    return null
  }

  function startChapter(i, step = 0) {
    D.mode = 'story'; D.chapter = i; D.step = step; D.targetPower = 1
    const ch = CHAPTERS[i]
    if (ch.dark) D.targetPower = [...ch.steps.slice(0, step)].reverse().find(x => x.power != null)?.power ?? (ch.id === 'blackout' ? 0.12 : 0.35)
    D.trial = null; D.job = null; endCrime()
    persist()
    beginStep()
    if (step === 0 && ch.intro) api.scene(ch.intro, { site: D.site })
  }

  function startRoam() {
    D.mode = 'roam'; D.chapter = -1; D.stepData = null; D.marker = null; D.targetPower = 1; D.chase = null
    combat.clear(); events.clear(); D.trial = null; D.job = null; endCrime(); D.crimeWait = 10; D.radioWait = 45
    persist()
  }

  function persist() {
    const d = save.data
    d.mode = D.mode
    if (D.mode === 'story') { d.ch = D.chapter; d.step = D.step }
    save.commit()
  }

  function nextStep() {
    const ch = CHAPTERS[D.chapter]
    D.step++
    api.cue('step')
    if (D.step >= ch.steps.length) return finishChapter()
    api.checkpoint()
    persist()
    beginStep()
  }

  function finishChapter() {
    const ch = CHAPTERS[D.chapter], d = save.data
    const first = !d.completed.includes(ch.id)
    const pay = Math.round(ch.pay * difficulty.reward * (first ? 1 : 0.3))
    d.credits += pay
    if (first) d.completed.push(ch.id)
    const next = D.chapter + 1
    d.ch = Math.max(d.ch, next < CHAPTERS.length ? next : D.chapter); d.step = 0
    if (next >= CHAPTERS.length) d.finished = true
    D.mode = 'roam'; D.chapter = -1; D.stepData = null; D.marker = null; D.targetPower = 1; combat.clear(); events.clear()
    d.mode = 'roam'; D.crimeWait = 30
    api.checkpoint(); save.commit()
    api.complete(ch, pay, next < CHAPTERS.length ? next : null)
  }

  // ---- courier rings, shared by story steps and trials
  function ringAt(points, idx) {
    for (let k = 0; k < 3; k++) {
      const p = points[idx + k], m = ringMeshes[k]
      m.visible = !!p
      if (!p) continue
      m.position.set(p[0], p[2], p[1])
      const n = points[idx + k + 1] || [p[0] * 2 - points[idx + k - 1]?.[0], p[1] * 2 - points[idx + k - 1]?.[1], p[2]]
      m.rotation.set(0, Math.atan2(n[0] - p[0], n[1] - p[1]) || 0, 0)
      m.scale.setScalar(k === 0 ? 1 + Math.sin(D.clock * 5) * 0.06 : 0.8)
    }
  }
  const hideRings = () => ringMeshes.forEach(m => { m.visible = false })
  const through = (h, p) => Math.hypot(h.x - p[0], h.y + 1 - p[2], h.z - p[1]) < (difficulty.level ? 6 : 8.5)

  function runStory(h, dt) {
    const st = D.stepData
    if (!st) return
    const where = D.site
    if (st.type === 'go') {
      D.marker = { x: where.x, y: where.y + 1.5, z: where.z }
      const d = Math.hypot(h.x - where.x, h.z - where.z)
      if (d < where.r && Math.abs(h.y - where.y) < 4 && h.mode !== 'air' && h.mode !== 'swing') nextStep()
    } else if (st.type === 'rings') {
      const p = st.points[D.idx]
      D.marker = { x: p[0], y: p[2], z: p[1] }
      D.time += dt
      const limit = difficulty.mix(st.time) * 1.15
      D.objective.sub = `${D.idx}/${st.points.length} beacons · ${Math.max(0, limit - D.time).toFixed(0)} s`
      ringAt(st.points, D.idx)
      if (through(h, p)) { D.idx++; api.cue('ring'); if (D.idx >= st.points.length) { hideRings(); nextStep() } }
      else if (D.time > limit) {
        if (difficulty.level === 0) { D.time -= 20; api.say([['O', "Running late. I told them it was traffic. Keep going."]]) }
        else { api.toast('Out of time. From the top.'); D.idx = 0; D.time = 0 }
      }
    } else if (st.type === 'fight' || st.type === 'boss') {
      D.marker = { x: where.x, y: where.y + 2, z: where.z }
      const d = Math.hypot(h.x - where.x, h.z - where.z), near = d < 45 && Math.abs(h.y - where.y) < 30
      const waves = st.type === 'boss' ? 1 : st.waves.length
      if (D.wave === 0) {
        if (!near) return
        if (st.type === 'boss') {
          const home = where.home
          D.boss = combat.spawn(st.boss, (home.x0 + home.x1) / 2, where.y, (home.z0 + home.z1) / 2 - 3, home)
          combat.setBarrels(home, 3)
          D.boss.cd = 2
          if (st.scene) api.scene(st.scene, { boss: D.boss })
        } else { spawnGroup(st.waves[0], where); if (where.home.x1 - where.home.x0 > 12 && where.home.z1 - where.home.z0 > 8) { combat.setBarrels(where.home, 3); api.hint('barrel') } }
        D.wave = 1; api.cue('fight')
        return
      }
      const left = combat.alive().filter(e => !e.summoned || st.type !== 'boss').length
      D.objective.sub = st.type === 'boss' ? '' : `${left} left${waves > 1 ? ` · wave ${D.wave} of ${waves}` : ''}`
      if (left) D.marker = null
      // wandering far off resets the fight instead of leaving it half done
      if (d > 110) { combat.clear(); D.wave = 0; return }
      if (st.type === 'boss') {
        if (D.boss && D.boss.hp <= 0) { combat.enemies.forEach(e => { if (e !== D.boss && e.hp > 0) combat.damage(e, 999, { force: true }) }); D.waveWait -= dt; if (D.waveWait < 0) nextStep() }
      } else if (!left) {
        D.waveWait -= dt
        if (D.waveWait < 0) {
          if (D.wave < waves) { spawnGroup(st.waves[D.wave], where); D.wave++; D.waveWait = 1.2; api.cue('fight') }
          else nextStep()
        }
      }
    } else if (st.type === 'rescue') {
      const r = events.stepFall(h, dt), f = events.falling
      if (!f) return
      D.marker = f.state === 'carried' ? null : { x: f.x, y: f.y, z: f.z }
      D.objective.sub = f.state === 'carried' ? 'Land to set them down' : `${Math.max(0, f.y - city.floorAt(f.x, f.z, f.y)).toFixed(0)} m from the ground`
      if (r === 'caught') { api.cue('catch', f); api.say([['O', "Got them! Now set them down somewhere solid."]]) }
      else if (r === 'missed') api.say([['O', "Dispatch drone had them. It can't hold on long. Again!"]])
      else if (r === 'saved') nextStep()
    } else if (st.type === 'van') {
      const r = events.stepVan(h, dt), c = events.van
      D.marker = c.riding ? null : { x: c.x, y: 2, z: c.z }
      D.objective.sub = c.riding ? `Engine ${c.hits}/${c.need}: Strike!` : 'Get on the roof'
      if (r === 'board') api.cue('board')
      if (c.stopped && (D.waveWait -= dt) < 0) nextStep()
    } else if (st.type === 'chase') {
      const c = D.chase, path = st.path
      const goal = path[(c.at + 1) % path.length]
      const dx = goal[0] - c.x, dy = goal[2] - c.y, dz = goal[1] - c.z, l = Math.hypot(dx, dy, dz) || 1
      const dist = Math.hypot(h.x - c.x, h.y + 1 - c.y, h.z - c.z)
      // it waits when you fall behind and bolts when you close in
      const speed = (dist > 70 ? 6 : dist > 30 ? 13 : 17) * difficulty.mix([0.82, 1, 1.15])
      c.x += dx / l * speed * dt; c.y += dy / l * speed * dt; c.z += dz / l * speed * dt
      if (l < speed * dt + 1) c.at = (c.at + 1) % path.length
      c.grace -= dt
      if (c.grace < 0 && dist < difficulty.mix([6.5, 5, 4])) {
        c.hits++; c.grace = 2.4; api.cue('catch', c)
        const jump = path[(c.at + 2) % path.length]
        c.at = (c.at + 2) % path.length; c.x = jump[0]; c.y = jump[2]; c.z = jump[1]
        if (c.hits >= st.catches) return nextStep()
      }
      D.objective.sub = `${c.hits}/${st.catches} caught · ${dist.toFixed(0)} m`
      D.marker = { x: c.x, y: c.y, z: c.z }
    }
  }

  // ---- free roam
  function endCrime() {
    if (D.emergency) { D.emergency = null; events.clear() }
    if (!D.crime) return
    D.crime = null; civ.on = false; combat.clear()
  }

  function newEmergency(h, kind) {
    const a = Math.random() * 6.28, d = 90 + Math.random() * 60
    const x = clamp(h.x + Math.cos(a) * d, -HALF + 30, HALF - 30), z = clamp(h.z + Math.sin(a) * d, -HALF + 30, HALF - 30)
    D.emergency = { kind, t: 0 }
    if (kind === 'rescue') { const f = events.fallSite(x, z); events.fall(f.x, f.z, Math.max(f.y, 90)); api.say([['O', "Window washer's rig just gave way. Somebody's falling!"]]) }
    else { events.startVan(x, z); api.say([['O', "Runaway van on your block. Land on it and break the engine."]]) }
  }

  function runEmergency(h, dt) {
    const e = D.emergency
    e.t += dt
    let done = 0
    if (e.kind === 'rescue') {
      const r = events.stepFall(h, dt), f = events.falling
      if (!f) { D.emergency = null; return }
      D.objective = { text: 'Rescue', sub: f.state === 'carried' ? 'Land to set them down' : `${Math.max(0, f.y - city.floorAt(f.x, f.z, f.y)).toFixed(0)} m from the ground` }
      D.marker = f.state === 'carried' ? null : { x: f.x, y: f.y, z: f.z }
      if (r === 'caught') api.cue('catch', f)
      else if (r === 'missed') { api.toast('A rescue drone got there first.'); events.clear(); D.emergency = null; D.crimeWait = 20; return }
      else if (r === 'saved') done = 70
    } else {
      events.stepVan(h, dt)
      const c = events.van
      D.objective = { text: 'Runaway van', sub: c.riding ? `Engine ${c.hits}/${c.need}: Strike!` : `${Math.hypot(h.x - c.x, h.z - c.z).toFixed(0)} m away` }
      D.marker = c.riding ? null : { x: c.x, y: 2, z: c.z }
      if (c.stopped) done = 90
      else if (e.t > 100 && !c.riding) { api.toast('The van got away.'); events.clear(); D.emergency = null; D.crimeWait = 25 }
    }
    if (done) {
      const pay = Math.round(done * difficulty.reward)
      save.data.credits += pay; save.data.crimes++
      if (e.kind === 'rescue') save.data.rescues = (save.data.rescues || 0) + 1
      api.checkpoint(); save.commit()
      api.toast(`${e.kind === 'rescue' ? 'Saved them' : 'Van stopped'}. +${pay} credits`); api.cue('step')
      D.emergency = null; D.crimeWait = 35
      if (e.kind === 'van') events.van.t = 0
    }
  }

  // ---- rush parcels: a pickup, a clock, and a run of them if you keep being early
  const jobRoofs = city.roofs.filter(r => !r.spire && Math.min(r.x1 - r.x0, r.z1 - r.z0) > 14)
  function jobRoof(from, lo, hi) {
    const list = jobRoofs.filter(r => { const d = Math.hypot(r.x - from.x, r.z - from.z); return d > lo && d < hi })
    return list[Math.floor(Math.random() * list.length)] || null
  }
  function newJob(h, from, chain = 0) {
    const a = from || jobRoof(h, 60, 160), b = a && jobRoof(a, 240, 460)
    if (!a || !b) return false
    const dist = Math.hypot(b.x - a.x, b.z - a.z), parcel = PARCELS[Math.floor(Math.random() * PARCELS.length)]
    D.job = { a, b, dist, parcel, chain, state: from ? 'carry' : 'pickup', t: 0, limit: Math.round(dist / difficulty.mix([14, 17, 20]) + 8), to: districtOf(b.x, b.z) }
    if (from) api.say([['O', `There's another one on that roof. ${parcel[0]} for ${D.job.to}. ${D.job.limit} seconds.`]])
    else api.say([['O', `Rush parcel on the marked roof, going to ${D.job.to}. If you have a minute.`]])
    return true
  }
  const onRoof = (h, r) => Math.hypot(h.x - r.x, h.z - r.z) < 9 && Math.abs(h.y - r.y) < 4 && h.mode !== 'air' && h.mode !== 'swing' && h.mode !== 'zip'
  function runJob(h, dt) {
    const j = D.job
    j.t += dt
    if (j.state === 'pickup') {
      D.marker = { x: j.a.x, y: j.a.y + 1.5, z: j.a.z }
      D.objective = { text: 'Rush parcel', sub: `Pickup ${Math.hypot(h.x - j.a.x, h.z - j.a.z).toFixed(0)} m away` }
      if (onRoof(h, j.a)) { j.state = 'carry'; j.t = 0; api.cue('step'); api.say([['O', `${j.parcel[0]} for ${j.to}. ${j.parcel[1]}`], ['O', `${j.limit} seconds on the clock.`]]) }
      else if (j.t > 75) { D.job = null; D.crimeWait = 15; api.toast('Another courier took the parcel.') }
      return
    }
    const left = j.limit - j.t, d = Math.hypot(h.x - j.b.x, h.z - j.b.z)
    D.marker = { x: j.b.x, y: j.b.y + 1.5, z: j.b.z }
    D.objective = { text: `${j.parcel[0]} for ${j.to}`, sub: left >= 0 ? `${Math.ceil(left)} s · ${d.toFixed(0)} m` : `Late · ${d.toFixed(0)} m` }
    if (!onRoof(h, j.b)) return
    const data = save.data, early = left >= 0, express = j.t < j.limit * 0.55
    data.run = early ? (data.run || 0) + 1 : 0
    const pay = Math.round((20 + j.dist * 0.07) * (early ? (express ? 1.5 : 1) : 0.4) * (1 + 0.15 * Math.min(5, Math.max(0, data.run - 1))) * difficulty.reward)
    data.credits += pay
    if (early) { data.parcels = (data.parcels || 0) + 1; data.bestRun = Math.max(data.bestRun || 0, data.run) }
    api.checkpoint(); save.commit(); api.cue('step')
    api.toast(early ? `${express ? 'Express delivery' : 'Delivered on time'}${data.run > 1 ? `, ${data.run} in a row` : ''}. +${pay} credits` : `Late, but it got there. +${pay} credits`)
    D.job = null; D.crimeWait = 22
    // early again and again: the next parcel is already waiting where you landed
    if (early && j.chain < 2) newJob(h, j.b, j.chain + 1)
    else if (early) api.say([['O', 'Three for three. Go and breathe somewhere high.']])
  }

  // ---- the radio: Odette and the others talk when the city is quiet
  const heard = new Set()
  function radio(dt) {
    if ((D.radioWait -= dt) > 0) return
    D.radioWait = 75 + Math.random() * 40
    const done = save.data.completed.length
    const open = RADIO.map((r, i) => [r, i]).filter(([r, i]) => r[0] <= done && !heard.has(i))
    if (!open.length) return
    const [r, i] = open[Math.max(0, open.length - 1 - Math.floor(Math.random() * 3))]
    heard.add(i); api.say(r[1])
  }

  function newCrime(h) {
    const snap = n => -HALF + PITCH * clamp(Math.round((n + HALF) / PITCH), 1, 8)
    const a = Math.random() * 6.28, d = 80 + Math.random() * 80
    const x = snap(h.x + Math.cos(a) * d), z = snap(h.z + Math.sin(a) * d)
    if (Math.hypot(x - h.x, z - h.z) < 45) return
    const tier = Math.min(3, Math.floor(save.data.completed.length / 3) + difficulty.level)
    const sets = [['thug', 'thug', 'thug'], ['thug', 'thug', 'gunner', 'shield'], ['shield', 'gunner', 'heavy', 'thug'], ['heavy', 'gunner', 'gunner', 'shield', 'drone']]
    const names = ['Mugging', 'Stick-up', 'Cargo theft', 'Crew takeover']
    D.crime = { x, z, types: sets[tier], name: names[tier], started: false, t: 0, pay: 40 + tier * 30 }
    Object.assign(civ, { on: true, x: x + 6, y: 0, z: z + 2 })
    api.say([['O', `${names[tier]} on the street near you. Marked, if you have a minute.`]])
  }

  function runRoam(h, dt) {
    D.objective = { text: districtOf(h.x, h.z), sub: `Free roam · ${save.data.sparks.length}/${places.length} sparks` }
    D.marker = null
    if (D.trial) {
      const t = D.trial, p = t.def.points[t.idx]
      t.time += dt
      D.objective = { text: t.def.name, sub: `${t.idx}/${t.def.points.length} · ${t.time.toFixed(1)} s (gold ${t.def.time[2]} s)` }
      D.marker = { x: p[0], y: p[2], z: p[1] }
      ringAt(t.def.points, t.idx)
      if (through(h, p)) {
        t.idx++; api.cue('ring')
        if (t.idx >= t.def.points.length) {
          const medal = t.time <= t.def.time[2] ? 3 : t.time <= t.def.time[1] ? 2 : t.time <= t.def.time[0] ? 1 : 0
          const d = save.data, old = d.trials[t.def.id] || { best: 1e9, medal: 0 }
          const pay = Math.round(Math.max(0, medal - old.medal) * 60 * difficulty.reward) + 10
          d.credits += pay
          d.trials[t.def.id] = { best: Math.round(Math.min(old.best, t.time) * 100) / 100, medal: Math.max(old.medal, medal) }
          api.checkpoint(); save.commit()
          api.toast(`${t.def.name}: ${t.time.toFixed(1)} s, ${['no medal', 'bronze', 'silver', 'gold'][medal]}. +${pay}`)
          D.trial = null; D.crimeWait = 20; hideRings()
        }
      } else if (t.time > t.def.time[0] * 3) { D.trial = null; hideRings(); api.toast('Trial abandoned.') }
      return
    }
    for (let i = 0; i < TRIALS.length; i++) {
      const p = trialSpots[i]
      if (!D.crime?.started && !D.emergency && !(D.job && D.job.state === 'carry') && Math.hypot(h.x - p.x, h.z - p.z) < 3 && Math.abs(h.y - p.y) < 3) {
        if (D.armed === i) continue
        D.trial = { def: TRIALS[i], idx: 0, time: 0 }; D.armed = i; D.job = null; endCrime(); api.cue('fight')
        api.toast(`${TRIALS[i].name}: go!`)
        return
      } else if (D.armed === i && Math.hypot(h.x - p.x, h.z - p.z) > 12) D.armed = -1
    }
    D.crimeWait -= dt
    if (D.emergency) return runEmergency(h, dt)
    if (D.job) return runJob(h, dt)
    if (!D.crime) {
      // a stopped van stays where it was for a while
      if (events.van?.stopped) events.stepVan(h, dt)
      if (D.crimeWait <= 0) {
        const turn = (D.turn = (D.turn || 0) + 1) % 5
        if (turn === 0) newCrime(h); else if (turn % 2) newJob(h); else newEmergency(h, turn === 2 ? 'rescue' : 'van')
        D.crimeWait = 8
      } else radio(dt)
      return
    }
    const c = D.crime
    c.t += dt
    const d = Math.hypot(h.x - c.x, h.z - c.z)
    if (!c.started) {
      D.marker = { x: c.x, y: 3, z: c.z }
      D.objective = { text: c.name, sub: `${d.toFixed(0)} m away` }
      if (d < 45 && h.y < 40) { c.started = true; if (h.y > 6) api.hint('quiet'); spawnGroup(c.types, { x: c.x, z: c.z, home: { x0: c.x - 11, x1: c.x + 11, z0: c.z - 24, z1: c.z + 24, y: 0 } }) }
      else if (c.t > 70) { endCrime(); D.crimeWait = 20 }
    } else {
      const left = combat.alive().length
      D.objective = { text: `Stop the ${c.name.toLowerCase()}`, sub: `${left} left` }
      if (!left) {
        const pay = Math.round(c.pay * difficulty.reward)
        save.data.credits += pay; save.data.crimes++
        api.checkpoint(); save.commit()
        api.toast(`Street safe. +${pay} credits`); api.cue('step')
        D.crime = null; civ.on = false; D.crimeWait = 40
      } else if (d > 120) { endCrime(); D.crimeWait = 20 }
    }
  }

  function step(h, dt) {
    D.clock += dt
    D.power += clamp(D.targetPower - D.power, -dt * 0.5, dt * 0.35)
    if (D.mode === 'story') runStory(h, dt); else runRoam(h, dt)
    // sparks
    const got = save.data.sparks
    for (let i = 0; i < places.length; i++) {
      const p = places[i]
      if (Math.abs(p[0] - h.x) < 2.4 && Math.abs(p[1] - h.y - 1) < 2.8 && Math.abs(p[2] - h.z) < 2.4 && !got.includes(i)) {
        got.push(i); save.data.credits += 15
        if (got.length === places.length) save.data.credits += 500
        save.commit(); api.cue('spark', { x: p[0], y: p[1], z: p[2] }); api.toast(`Spark ${got.length} of ${places.length}. +15 credits`)
      }
    }
  }

  function draw(h, t, dt, quiet) {
    events.draw(t, dt)
    const got = save.data.sparks
    for (let i = 0; i < places.length; i++) {
      const p = places[i], gone = got.includes(i)
      q.setFromAxisAngle(up, t * 2 + i)
      sparkMesh.setMatrixAt(i, m4.compose(v.set(p[0], p[1] + Math.sin(t * 2 + i) * 0.25, p[2]), q, s.set(gone ? 0 : 0.8, gone ? 0 : 1.3, gone ? 0 : 0.8)))
    }
    sparkMesh.instanceMatrix.needsUpdate = true
    const roam = D.mode === 'roam'
    trialBeams.forEach((m, i) => { m.visible = roam && !D.trial; m.position.set(trialSpots[i].x, trialSpots[i].y, trialSpots[i].z) })
    const m = D.marker
    beam.visible = !quiet && !!m && D.stepData?.type !== 'rings' && !D.trial && D.stepData?.type !== 'chase' && D.stepData?.type !== 'rescue' && D.stepData?.type !== 'van' && !D.emergency
    if (beam.visible) beam.position.set(m.x, m.y - 1.5, m.z)
    if (!(D.trial || D.stepData?.type === 'rings')) hideRings()
    carrier.visible = !!D.chase
    if (D.chase) {
      carrier.position.set(D.chase.x, D.chase.y, D.chase.z); carrier.rotation.set(t * 1.7, t * 2.3, 0)
      view.particles.emit(D.chase.x, D.chase.y, D.chase.z, { n: 1, color: [1, 0.3, 0.6], size: 1.1, life: 0.9, spread: 0.6 })
    }
    if (civ.on) {
      civ.rig.apply(pose('perch', t), dt)
      civ.rig.root.position.set(civ.x, 0.1, civ.z); civ.rig.root.rotation.y = -1.6
      crowd.add(civ.rig, { coat: [0.3, 0.7, 0.6], head: [0.8, 0.6, 0.45], legs: [0.3, 0.3, 0.45] })
    }
  }

  return {
    state: D, step, draw, startChapter, startRoam, beginStep, startPoint, trialSpots, events, newEmergency, newJob,
    retry() {
      if (D.mode === 'story') beginStep()
      else { D.trial = null; D.job = null; hideRings(); endCrime(); events.clear(); D.crimeWait = 20 }
    },
    destroy() {
      events.destroy()
      for (const o of [ringGeo, beamGeo, sparkMesh.geometry]) o.dispose()
      carrier.children.forEach(c => { c.geometry.dispose(); c.material.dispose() })
      ;[...ringMeshes, beam, ...trialBeams, sparkMesh].forEach(x => x.material.dispose())
      sparkMesh.dispose()
    },
  }
}
