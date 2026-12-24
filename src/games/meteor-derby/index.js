// Meteor Derby: car soccer. This file runs the menus and the match around sim.js (rules), ai.js (drivers) and view.js (picture).
import { Sim, seeded, STEP } from './sim.js'
import { Bot, skillSet } from './ai.js'
import { View } from './view.js'
import { createHud } from './hud.js'
import { createScreens, unlocksAt } from './screens.js'
import { createSound } from './sound.js'
import { CARS, PAINTS, TRAILS, ARENAS, CLUBS, MATES, HOME, RIVAL_SKILL, MATE_SKILL, byId, kmh } from './data.js'
import { el } from './dom.js'
import { CSS } from './style.js'
import * as THREE from 'three'

const newCareer = () => ({ games: 0, wins: 0, goals: 0, assists: 0, saves: 0, shots: 0, flips: 0, airGoals: 0, flipGoals: 0, fastest: 0, bestMargin: 0, bestGoals: 0, streak: 0, bestStreak: 0, cleanSheets: 0, overtimeWins: 0, hardWins: 0, titles: 0 })
const newSave = () => ({ car: 'pip', paint: 'signal', trail: 'ember', ballCam: true, minutes: 3, hints: 0, quick: { size: 2, arena: 'cinder', minutes: 3 }, ladder: CLUBS.map(() => 0), career: newCareer() })
const SKILL = [0, 1, 2].map(i => ({ rival: RIVAL_SKILL[i], mate: MATE_SKILL[i] }))

const controls = {
  sets: {
    play: {
      actions: {
        jump: { keys: ['Space'], pad: ['A'], label: 'Jump, and flip in the air' },
        boost: { keys: ['ShiftLeft', 'ShiftRight'], pad: ['B', 'RB', 'X'], label: 'Boost' },
        gas: { keys: ['ArrowUp', 'KeyW'], pad: ['RT'], label: 'Drive' },
        brake: { keys: ['ArrowDown', 'KeyS'], pad: ['LT'], label: 'Brake and reverse' },
        cam: { keys: ['KeyC'], pad: ['Y'], label: 'Swap camera' },
      },
      axes: {
        steer: { neg: ['ArrowLeft', 'KeyA'], pos: ['ArrowRight', 'KeyD'], pad: 'LX', label: 'Steer' },
        pitch: { neg: ['ArrowUp', 'KeyW'], pos: ['ArrowDown', 'KeyS'], pad: 'LY', label: 'Tip the nose in the air' },
      },
      touch: {
        left: { type: 'stick', x: 'steer', y: 'pitch' },
        right: [{ action: 'jump', label: 'Jump', size: 'l' }, { action: 'boost', label: 'Boost', size: 'l' }],
      },
    },
    menu: { ui: true },
  },
  start: 'menu',
}

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
const near = (a, b) => { const p = rgb(a), q = rgb(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 150 }
const snap = sim => ({ ball: { x: sim.ball.x, y: sim.ball.y, z: sim.ball.z }, cars: sim.cars.map(c => ({ x: c.x, y: c.y, z: c.z })) })

async function create(ctx) {
  const style = document.createElement('style'); style.textContent = CSS
  const root = el('div.md-root')
  ctx.ui.append(style, root)

  const save = ctx.save.data
  for (const [k, v] of Object.entries(newSave())) if (save[k] === undefined) save[k] = v
  for (const [k, v] of Object.entries(newCareer())) if (save.career[k] === undefined) save.career[k] = v
  while (save.ladder.length < CLUBS.length) save.ladder.push(0)
  const wins = () => save.ladder.filter(x => x > 0).length
  const nextClub = () => { const i = save.ladder.findIndex(x => !(x > 0)); return i < 0 ? CLUBS.length : i }

  const view = new View(ctx)
  const sound = createSound(ctx.audio)
  const hud = createHud(root, () => swapCam())
  const skill = ctx.difficulty.mix(SKILL)

  let mode = 'menu'           // menu | match
  let sim = null, bots = [], prev = null, match = null
  let endIn = 0, dry = false, lastDevice = ''
  const P = new THREE.Vector3()

  const screens = createScreens(root, {
    sound: n => ctx.audio.play(n),
    device: () => ctx.input.device,
    go: (name, arg) => go(name, arg),
    exit: () => ctx.exit(),
    mates: n => MATES.slice(0, n),
  })

  function swapCam() { save.ballCam = !save.ballCam; view.ballCam = save.ballCam; hud.cam(save.ballCam); ctx.audio.play('click') }

  /** The car on the centre spot behind the menus. */
  function garageCar(close) {
    const myColor = HOME.colors[0], trail = byId(TRAILS, save.trail)
    view.setArena(byId(ARENAS, CLUBS[Math.min(nextClub(), CLUBS.length - 1)].arena), [myColor, CLUBS[Math.min(nextClub(), CLUBS.length - 1)].colors[0]])
    view.setCars([{ def: byId(CARS, save.car), paint: byId(PAINTS, save.paint), accent: myColor, hot: trail.hot, cool: trail.cool, human: true }])
    view.mode = 'menu'; view.close = !!close
    view.resize(ctx.view)
  }

  function toMenu() {
    mode = 'menu'; sim = null; bots = []; match = null
    ctx.setControls('menu')
    hud.show(false)
    sound.quiet(); sound.music('menu')
    garageCar(false)
  }

  function go(name, arg) {
    if (mode !== 'menu') toMenu()
    view.close = name === 'garage'
    if (name === 'title') return screens.title(save, wins(), nextClub())
    if (name === 'help') return screens.help()
    if (name === 'ladder') return screens.ladder(save, i => go('fixture', i))
    if (name === 'fixture') { const club = CLUBS[arg]; return screens.fixture(club, arg, save, byId(ARENAS, club.arena), () => start({ kind: 'ladder', club: arg, size: club.size, arena: club.arena, minutes: save.minutes })) }
    if (name === 'quick') return screens.quick(save.quick, change => { Object.assign(save.quick, change); go('quick') }, () => start({ kind: 'quick', club: (save.career.games * 5 + 3) % CLUBS.length, ...save.quick }))
    if (name === 'free') return start({ kind: 'free', club: 0, size: 1, arena: save.quick.arena, minutes: 99 })
    if (name === 'garage') return screens.garage(save, wins(), change => { Object.assign(save, change); ctx.save.commit(); garageCar(true); go('garage') })
  }

  function start(opts) {
    screens.hide()
    const club = CLUBS[opts.club], free = opts.kind === 'free'
    const mine = near(HOME.colors[0], club.colors[0]) ? HOME.alt[0] : HOME.colors[0], theirs = club.colors[0]
    const trail = byId(TRAILS, save.trail), my = byId(CARS, save.car)
    const defs = [], specs = [], names = []
    const add = (team, def, human, name, paint, accent, hot, cool) => {
      defs.push({ team, human, name, top: def.top, accel: def.accel, turn: def.turn, thrust: def.thrust, weight: def.weight })
      specs.push({ def, paint, accent, hot, cool, human }); names.push(name)
    }
    add(0, my, true, 'You', byId(PAINTS, save.paint), mine, trail.hot, trail.cool)
    for (let i = 1; i < opts.size; i++) add(0, CARS[(CARS.indexOf(my) + i * 2 + 1) % CARS.length], false, MATES[i - 1], { color: mine, metal: 0.5, rough: 0.35 }, mine, '#ffffff', mine)
    if (!free) for (let i = 0; i < opts.size; i++) add(1, i ? CARS[(CARS.indexOf(byId(CARS, club.car)) + i * 3) % CARS.length] : byId(CARS, club.car), false, club.drivers[i], { color: theirs, metal: 0.5, rough: 0.35 }, theirs, '#ffffff', theirs)
    const random = seeded((Date.now() ^ (save.career.games * 7919)) >>> 0)
    sim = new Sim({ cars: defs, seconds: opts.minutes * 60, random, assist: ctx.difficulty.assist, practice: free })
    bots = sim.cars.filter(c => !c.human).map(c => new Bot(sim, c, skillFor(c, club), random))
    match = { ...opts, clubDef: club, names, colors: [mine, theirs], left: opts.size === 1 ? 'YOU' : HOME.short, air: 0, flip: 0, fastest: 0, done: false }
    prev = snap(sim)
    view.setArena(byId(ARENAS, opts.arena), match.colors)
    view.setCars(specs)
    view.mode = 'match'; view.focus = 0; view.ballCam = save.ballCam; view.close = false
    view.resize(ctx.view)
    hud.teams(match.left, free ? '' : club.short, match.colors); hud.score(sim.score); hud.cam(save.ballCam); hud.show(true); hud.arrow(null)
    mode = 'match'; endIn = 0; dry = false
    ctx.setControls('play')
    sound.music('match'); ctx.audio.intensity(0.5)
    if (save.hints < 3 || free) {
      const d = ctx.input.device
      hud.hint(free ? 'Free play. Drive up a wall, jump off it, chase the ring on the floor.' : d === 'touch' ? 'Push the stick to drive. Hold Boost and go through the ball. Jump twice with the stick pushed to flip.' : d === 'pad' ? 'Right trigger drives, B boosts, A jumps. Press A again in the air with the stick pushed to flip.' : 'W drives, Shift boosts, Space jumps. Press Space again in the air while holding W to flip.', 9)
    }
  }

  const skillFor = (c, club) => skillSet(c.team === 0 ? skill.mate : Math.max(0.02, Math.min(1, skill.rival + club.edge)))
  ctx.difficulty.onChange(d => {
    if (!sim) return
    sim.assist = d.assist
    for (const b of bots) { b.skill = skillFor(b.car, match.clubDef); b.car.aim = b.skill.aim; b.car.power = b.skill.power }
  })

  function finish() {
    const c = save.career, me = sim.cars[0].stats, free = match.kind === 'free'
    const won = sim.winner === 0, margin = sim.score[0] - sim.score[1]
    const before = wins()
    let starCount = null, title = false
    c.games++; c.goals += me.goals; c.assists += me.assists; c.saves += me.saves; c.shots += me.shots; c.flips += me.flips
    c.airGoals += match.air; c.flipGoals += match.flip; c.fastest = Math.max(c.fastest, match.fastest); c.bestGoals = Math.max(c.bestGoals, me.goals)
    if (won) {
      c.wins++; c.streak++; c.bestStreak = Math.max(c.bestStreak, c.streak); c.bestMargin = Math.max(c.bestMargin, margin)
      if (sim.score[1] === 0) c.cleanSheets++
      if (sim.overtime) c.overtimeWins++
      if (ctx.difficulty.level >= 1) c.hardWins++
      if (match.kind === 'ladder') {
        starCount = 1 + (margin >= 2 ? 1 : 0) + (ctx.difficulty.level >= 1 || sim.score[1] === 0 ? 1 : 0)
        save.ladder[match.club] = Math.max(save.ladder[match.club] || 0, starCount)
        if (match.club === CLUBS.length - 1) { title = before < CLUBS.length; c.titles = Math.max(c.titles, 1) }
      }
    } else { c.streak = 0; if (match.kind === 'ladder') starCount = 0 }
    save.hints++
    ctx.save.commit()        // earned: write it before any ceremony
    const now = wins(), gifts = now > before ? unlocksAt(now) : []
    const table = sim.cars.map((car, i) => ({ name: match.names[i], color: match.colors[car.team], me: car.human, ...car.stats })).sort((a, b) => b.points - a.points)
    sound.quiet(); sound.over(won)
    hud.show(false)
    ctx.setControls('menu')
    const opts = { kind: match.kind, club: match.club, size: match.size, arena: match.arena, minutes: match.minutes }
    const up = match.kind === 'ladder' && won && match.club + 1 < CLUBS.length ? { label: `Next: ${CLUBS[match.club + 1].name}`, run: () => go('fixture', match.club + 1) } : null
    screens.result({ won, title, score: sim.score, names: [match.left === 'YOU' ? 'You' : HOME.name, match.clubDef.name], overtime: sim.overtime, stars: starCount, gifts, table, again: () => start(opts) }, up)
    void free
  }

  function handle(e) {
    const mine = e.car === 0
    if (e.type === 'count') { hud.count(String(e.n)); sound.count(false) }
    else if (e.type === 'go') { hud.count('GO!'); sound.count(true) }
    else if (e.type === 'hit') {
      const c = sim.cars[e.car], d = Math.hypot(c.x - sim.cars[0].x, c.z - sim.cars[0].z)
      if (mine || d < 45) sound.hit(e.power * (mine ? 1 : Math.max(0.3, 1 - d / 60)), e.flip)
      if (mine) ctx.input.rumble(Math.min(1, 0.3 + e.power / 40), 70)
    } else if (e.type === 'bounce') sound.bounce(e.power)
    else if (e.type === 'bump') { if (e.a === 0 || e.b === 0) { sound.bump(e.power); ctx.input.rumble(0.6, 90) } }
    else if (e.type === 'jump') { if (mine) sound.jump(e.second) }
    else if (e.type === 'dodge') { if (mine) sound.dodge() }
    else if (e.type === 'land') { if (mine) sound.land(e.power) }
    else if (e.type === 'pad') { if (mine) { sound.pad(e.pad.big); hud.pulse() } }
    else if (e.type === 'save') { sound.save(); if (mine) hud.note('Save!') }
    else if (e.type === 'tick') sound.tick()
    else if (e.type === 'overtime') hud.call('Extra time', 'Next goal wins', '#ffd76a', 2.4)
    else if (e.type === 'goal') {
      const ours = e.team === 0, who = e.car >= 0 ? match.names[e.car] : 'Own goal'
      const sub = `${who}${e.assist >= 0 ? `, from ${match.names[e.assist]}` : ''} · ${kmh(e.speed)} km/h`
      hud.call(sim.practice ? 'Goal!' : ours ? 'GOAL!' : 'They score', sub, match.colors[e.team], 2.8)
      hud.score(sim.score, e.team)
      sound.goal(ours); ctx.input.rumble(1, 300)
      if (e.car === 0 && !sim.practice) { match.fastest = Math.max(match.fastest, kmh(e.speed)); if (e.air) match.air++; if (e.flip) match.flip++ }
    } else if (e.type === 'over') {
      hud.call(e.winner === 0 ? 'Full time: you win' : 'Full time', `${sim.score[0]} – ${sim.score[1]}`, match.colors[e.winner], 3)
      endIn = 2.6
    }
  }

  toMenu()
  go('title')

  return {
    update(dt) {
      if (mode !== 'match') return
      const inp = ctx.input
      if (inp.pressed('cam')) swapCam()
      if (sim.phase === 'over') { if (endIn > 0 && (endIn -= dt) <= 0 && !match.done) { match.done = true; finish() } }
      const me = sim.inputs[0], touch = inp.device === 'touch'
      const sx = inp.axis('steer'), sy = inp.axis('pitch')
      me.steer = sx; me.pitch = sy
      if (touch) {
        // One thumb drives: any push goes forward, a pull straight back reverses.
        const m = Math.min(1, Math.hypot(sx, sy))
        me.throttle = sy > 0.6 && Math.abs(sx) < 0.55 ? -1 : m > 0.12 ? Math.max(0.5, m) : 0
        if (me.throttle < 0) me.steer = sx
      } else me.throttle = inp.value('gas') - inp.value('brake')
      me.boost = inp.down('boost'); me.jump = inp.down('jump')
      if (inp.pressed('jump')) sim.cars[0].jumpLatch = false   // a fresh press always counts, however quick the tap before it
      if (me.boost && sim.cars[0].boost <= 0) { if (!dry) { dry = true; sound.dry() } } else dry = false
      prev = snap(sim)
      for (const b of bots) b.update()
      sim.step()
      if (sim.events.length) { view.events(sim.events, sim); for (const e of sim.events) handle(e); sim.events.length = 0 }
    },

    render(alpha, frameDt) {
      const dt = Math.min(0.1, frameDt || STEP)
      if (mode !== 'match' || !sim) { view.showcase(dt); view.draw(dt, null); return }
      view.sync(sim, prev, alpha, dt)
      view.draw(dt, sim)
      const c = sim.cars[0], speed = Math.hypot(c.vx, c.vy, c.vz)
      hud.boost(c.boost, c.boost >= 100 ? '#ffd76a' : '#ffb42e'); hud.speed(speed); hud.clock(sim); hud.tick(dt)
      if (ctx.input.device !== lastDevice) { lastDevice = ctx.input.device; hud.keys(lastDevice !== 'touch') }
      const threat = Math.max(0, 1 - Math.min(Math.abs(sim.ball.x - 48), Math.abs(sim.ball.x + 48)) / 40)
      sound.drive(speed, c.boosting, sim.phase !== 'over', view.excite + threat * 0.25)
      ctx.audio.intensity(Math.min(1, 0.45 + threat * 0.55))
      view.stadium.scoreboard(match.left, sim.score[0], match.kind === 'free' ? '' : match.clubDef.short, sim.score[1], sim.practice ? '' : `${Math.floor(Math.max(0, Math.ceil(sim.clock)) / 60)}:${String(Math.max(0, Math.ceil(sim.clock)) % 60).padStart(2, '0')}`, sim.overtime ? 'NEXT GOAL WINS' : 'METEOR DERBY')
      // Point at the ball when it is out of sight.
      P.copy(view.ball.position).project(view.camera)
      const behind = P.z > 1
      if (sim.phase === 'play' && (behind || Math.abs(P.x) > 1.02 || Math.abs(P.y) > 1.02)) {
        let x = behind ? -P.x : P.x, y = behind ? -P.y : P.y
        const k = 0.88 / Math.max(Math.abs(x), Math.abs(y), 0.001); x *= k; y *= k
        hud.arrow((x + 1) / 2 * ctx.view.w, (1 - y) / 2 * ctx.view.h, Math.atan2(x, y))
      } else hud.arrow(null)
    },

    resize(v) { view.resize(v) },
    setQuality(q) { view.setQuality(q); if (view.theme) view.setArena(view.theme, view.colors) },
    pause() { sound.quiet() },
    pauseItems() {
      if (mode !== 'match') return []
      const items = [{ label: save.ballCam ? 'Camera: watch the ball' : 'Camera: look ahead', run: swapCam }]
      if (sim.practice) items.push({ label: 'Put the ball back', run() { sim.kickoff(); sim.timer = 0.6 } })
      else items.push({ label: 'Restart match', run() { start({ kind: match.kind, club: match.club, size: match.size, arena: match.arena, minutes: match.minutes }) } })
      items.push({ label: 'Leave match', run() { go('title') } })
      return items
    },
    gate: {
      phase: () => mode !== 'match' ? 'menu' : sim.phase === 'over' ? 'over' : 'play',
      /** Draw calls and triangles of the last frame, for the speed check. */
      cost: () => ({ calls: view.renderer.info.render.calls, triangles: view.renderer.info.render.triangles }),
    },
    get sim() { return sim },
    get view() { return view },
    destroy() { sound.destroy(); view.destroy(); style.remove(); root.remove() },
  }
}

export default {
  id: 'meteor-derby',
  saveVersion: 1,
  newSave,
  describe(d) { const n = (d.ladder || []).filter(x => x > 0).length; return n >= CLUBS.length ? 'Ladder champion' : `${n} of ${CLUBS.length} clubs beaten, ${(d.career || {}).goals || 0} goals` },
  controls,
  create,
}
