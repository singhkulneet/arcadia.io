// Meteor Derby: car soccer. This file runs the menus and the match around sim.js (rules), ai.js (drivers) and view.js (picture).
import { Sim, seeded, STEP } from './sim.js'
import { Bot, skillSet } from './ai.js'
import { View } from './view.js'
import { createHud } from './hud.js'
import { createScreens, unlocksAt } from './screens.js'
import { createSound } from './sound.js'
import { CARS, PAINTS, TRAILS, ARENAS, CLUBS, MATES, HOME, RIVAL_SKILL, MATE_SKILL, SCENES, CUP_ROUNDS, leagueOf, byId, kmh } from './data.js'
import { Tape } from './replay.js'
import { DRILLS, Drill, drillStars } from './drills.js'
import { el } from './dom.js'
import { CSS } from './style.js'
import * as THREE from 'three'

const newCareer = () => ({ games: 0, wins: 0, goals: 0, assists: 0, saves: 0, shots: 0, flips: 0, airGoals: 0, flipGoals: 0, fastest: 0, bestMargin: 0, bestGoals: 0, streak: 0, bestStreak: 0, cleanSheets: 0, overtimeWins: 0, hardWins: 0, titles: 0, wrecks: 0, cupWins: 0 })
const newSave = () => ({ car: 'pip', paint: 'signal', trail: 'ember', ballCam: true, replays: true, minutes: 3, hints: 0, drills: {}, story: 0, cup: null, cups: 0, quick: { size: 2, arena: 'cinder', minutes: 3 }, ladder: CLUBS.map(() => 0), career: newCareer() })
const SKILL = [0, 1, 2].map(i => ({ rival: RIVAL_SKILL[i], mate: MATE_SKILL[i] }))

const controls = {
  sets: {
    play: {
      actions: {
        jump: { keys: ['Space'], pad: ['A'], label: 'Jump, and flip in the air' },
        boost: { keys: ['ShiftLeft', 'ShiftRight'], pad: ['B', 'RB'], label: 'Boost' },
        slide: { keys: ['KeyE', 'KeyX'], pad: ['X', 'LB'], label: 'Powerslide' },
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
        right: [{ action: 'jump', label: 'Jump', size: 'l' }, { action: 'boost', label: 'Boost', size: 'l' }, { action: 'slide', label: 'Slide' }],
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
  let tape = null, replay = null, replayIn = 0, lastGoal = null, drill = null, filmA = null, filmB = null
  const P = new THREE.Vector3()

  const screens = createScreens(root, {
    sound: n => ctx.audio.play(n),
    device: () => ctx.input.device,
    go: (name, arg) => go(name, arg),
    exit: () => ctx.exit(),
    mates: n => MATES.slice(0, n),
  })

  /** Three different clubs for the cup, weakest first, drawn from those already met and the next one up. */
  function drawCup() {
    const pool = CLUBS.map((_, i) => i).filter(i => i <= Math.min(CLUBS.length - 1, nextClub())), picks = []
    let seed = (Date.now() ^ (save.career.games * 2654435761)) >>> 0
    while (picks.length < 3 && pool.length) { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; picks.push(pool.splice(seed % pool.length, 1)[0]) }
    return picks.sort((a, b) => a - b)
  }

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
    mode = 'menu'; sim = null; bots = []; match = null; drill = null; tape = null; stopReplay()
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
    if (name === 'fixture') {
      // The pit chief has a word the first time each league is reached.
      const scene = arg === 0 ? SCENES.start : arg === 4 ? SCENES.lantern : arg === 8 ? SCENES.night : null
      if (scene && !(save.story & scene.bit)) return screens.story(scene, () => { save.story |= scene.bit; ctx.save.commit(); go('fixture', arg) })
    }
    if (name === 'story') return screens.story(arg, () => { save.story |= arg.bit; ctx.save.commit(); go('title') })
    if (name === 'cup') return screens.cup(save, wins(), null, () => { const at = save.cup.round, club = CLUBS[save.cup.clubs[at]]; start({ kind: 'cup', club: save.cup.clubs[at], size: club.size, arena: club.arena, minutes: save.minutes, edge: CUP_ROUNDS[at].edge }) }, () => { save.cup = { round: 0, clubs: drawCup() }; ctx.save.commit(); go('cup') })
    if (name === 'fixture') { const club = CLUBS[arg]; return screens.fixture(club, arg, save, byId(ARENAS, club.arena), () => start({ kind: 'ladder', club: arg, size: club.size, arena: club.arena, minutes: save.minutes })) }
    if (name === 'quick') return screens.quick(save.quick, change => { Object.assign(save.quick, change); go('quick') }, () => start({ kind: 'quick', club: (save.career.games * 5 + 3) % CLUBS.length, ...save.quick }))
    if (name === 'free') return start({ kind: 'free', club: 0, size: 1, arena: save.quick.arena, minutes: 99 })
    if (name === 'training') return screens.training(DRILLS, save.drills, drillStars, id => start({ kind: 'drill', drill: id, club: 0, size: 1, arena: save.quick.arena, minutes: 99 }))
    if (name === 'garage') return screens.garage(save, wins(), change => { Object.assign(save, change); ctx.save.commit(); garageCar(true); go('garage') })
  }

  function start(opts) {
    screens.hide()
    const def = opts.kind === 'drill' ? byId(DRILLS, opts.drill) : null
    const club = CLUBS[opts.club], free = opts.kind === 'free' || !!def
    const mine = near(HOME.colors[0], club.colors[0]) ? HOME.alt[0] : HOME.colors[0], theirs = club.colors[0]
    const trail = byId(TRAILS, save.trail), my = byId(CARS, save.car)
    const defs = [], specs = [], names = []
    const add = (team, def, human, name, paint, accent, hot, cool) => {
      defs.push({ team, human, name, top: def.top, accel: def.accel, turn: def.turn, thrust: def.thrust, weight: def.weight })
      specs.push({ def, paint, accent, hot, cool, human, name }); names.push(name)
    }
    add(0, my, true, 'You', byId(PAINTS, save.paint), mine, trail.hot, trail.cool)
    for (let i = 1; i < opts.size; i++) add(0, CARS[(CARS.indexOf(my) + i * 2 + 1) % CARS.length], false, MATES[i - 1], { color: mine, metal: 0.5, rough: 0.35 }, mine, '#ffffff', mine)
    if (!free) for (let i = 0; i < opts.size; i++) add(1, i ? CARS[(CARS.indexOf(byId(CARS, club.car)) + i * 3) % CARS.length] : byId(CARS, club.car), false, club.drivers[i], { color: theirs, metal: 0.5, rough: 0.35 }, theirs, '#ffffff', theirs)
    const random = seeded((Date.now() ^ (save.career.games * 7919)) >>> 0)
    sim = new Sim({ cars: defs, seconds: opts.minutes * 60, random, assist: ctx.difficulty.assist, practice: free })
    bots = sim.cars.filter(c => !c.human).map(c => new Bot(sim, c, skillFor(c, club, opts.edge || 0), random))
    match = { ...opts, clubDef: club, names, colors: [mine, theirs], left: def ? def.count : opts.size === 1 ? 'YOU' : HOME.short, right: def ? 'BALL' : free ? '' : club.short, air: 0, flip: 0, fastest: 0, done: false }
    stopReplay()
    drill = def ? new Drill(sim, def) : null
    tape = free ? null : new Tape(sim)
    if (tape) { filmA = tape.frame(); filmB = tape.frame() }
    sim.events.length = 0
    prev = snap(sim)
    view.setArena(byId(ARENAS, opts.arena), match.colors)
    view.setCars(specs)
    view.mode = 'match'; view.focus = 0; view.ballCam = save.ballCam; view.close = false; view.cut = true
    view.resize(ctx.view)
    hud.teams(match.left, match.right, match.colors); hud.score(drill ? [0, 1] : sim.score); hud.cam(save.ballCam); hud.show(true); hud.arrow(null); hud.replay(null)
    if (!free) hud.intro(opts.size === 1 ? 'You' : HOME.name, club.name, `${byId(ARENAS, opts.arena).name} · ${opts.size} v ${opts.size} · ${opts.minutes} minutes`, match.colors)
    mode = 'match'; endIn = 0; dry = false
    ctx.setControls('play')
    sound.music('match'); ctx.audio.intensity(0.5)
    if (def) hud.hint(def.tip, 7)
    else if (save.hints < 3 || free) {
      const d = ctx.input.device
      match.hint = (free ? 'Free play. Drive up a wall, jump off it, chase the ring on the floor.' : d === 'touch' ? 'Push the stick to drive. Hold Boost and go through the ball. Jump twice with the stick pushed to flip.' : d === 'pad' ? 'Right trigger drives, B boosts, A jumps. Press A again in the air with the stick pushed to flip.' : 'W drives, Shift boosts, Space jumps. Press Space again in the air while holding W to flip.')
      if (free) hud.hint(match.hint, 9)
    }
  }

  const skillFor = (c, club, edge = 0) => skillSet(c.team === 0 ? skill.mate : Math.max(0.02, Math.min(1, skill.rival + club.edge + edge)))
  ctx.difficulty.onChange(d => {
    if (!sim) return
    sim.assist = d.assist
    for (const b of bots) { b.skill = skillFor(b.car, match.clubDef, match.edge || 0); b.car.aim = b.skill.aim; b.car.power = b.skill.power }
  })

  function finish() {
    const c = save.career, me = sim.cars[0].stats, free = match.kind === 'free'
    const won = sim.winner === 0, margin = sim.score[0] - sim.score[1]
    const before = wins()
    let starCount = null, title = false, note = '', cupNext = false
    const club = match.clubDef
    c.games++; c.goals += me.goals; c.assists += me.assists; c.saves += me.saves; c.shots += me.shots; c.flips += me.flips; c.wrecks += me.wrecks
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
      if (match.kind === 'ladder' && (match.club === 3 || match.club === 7) && before === match.club) note = `That is the ${leagueOf(match.club).name} won. The ${leagueOf(match.club + 1).name} is next.`
    } else { c.streak = 0; if (match.kind === 'ladder') starCount = 0 }
    if (match.kind === 'cup' && save.cup) {
      if (!won) { save.cup = null; note = 'Out of the cup. Enter again whenever you like.' }
      else if (save.cup.round + 1 >= CUP_ROUNDS.length) { save.cup = null; save.cups++; c.cupWins++; note = 'The Meteor Cup is yours.' }
      else { save.cup.round++; cupNext = true; note = `Through to the ${CUP_ROUNDS[save.cup.round].name.toLowerCase()}.` }
    }
    save.hints++
    ctx.save.commit()        // earned: write it before any ceremony
    const now = wins(), gifts = now > before ? unlocksAt(now) : []
    const table = sim.cars.map((car, i) => ({ name: match.names[i], color: match.colors[car.team], me: car.human, ...car.stats })).sort((a, b) => b.points - a.points)
    sound.quiet(); sound.over(won)
    hud.show(false)
    ctx.setControls('menu')
    const opts = { kind: match.kind, club: match.club, size: match.size, arena: match.arena, minutes: match.minutes }
    const up = cupNext ? { label: 'On to the next round', run: () => go('cup') }
      : title && !(save.story & SCENES.end.bit) ? { label: 'Back to the pit', run: () => go('story', SCENES.end) }
      : match.kind === 'ladder' && won && match.club + 1 < CLUBS.length ? { label: `Next: ${CLUBS[match.club + 1].name}`, run: () => go('fixture', match.club + 1) } : null
    const quote = free ? null : { text: won ? club.beaten : club.gloats, who: `${club.drivers[0]}, ${club.name}` }
    screens.result({ won, title, score: sim.score, names: [match.left === 'YOU' ? 'You' : HOME.name, match.clubDef.name], overtime: sim.overtime, stars: starCount, gifts, table, note, quote, cup: match.kind === 'cup', again: match.kind === 'cup' ? () => go('cup') : () => start(opts) }, up)
    void free
  }

  /** Shows the last seconds before a goal again, slower, from the side of the pitch. */
  function startReplay() {
    const from = Math.max(0, tape.count - 150)
    replay = { pos: from, hold: 0, burst: false }
    tape.read(from, filmA); tape.read(from, filmB)
    view.mode = 'replay'; view.cut = true
    view.film = { x: Math.sign(lastGoal.x), side: (sim.score[0] + sim.score[1]) % 2 ? 1 : -1 }
    for (const c of view.cars) c.fresh = true
    const d = ctx.input.device
    hud.replay(d === 'touch' ? 'Jump skips' : d === 'pad' ? 'A skips' : 'Space skips')
  }
  function stopReplay() {
    replayIn = 0
    if (!replay) return
    replay = null
    hud.replay(null)
    view.mode = 'match'; view.cut = true
    for (const c of view.cars) c.fresh = true
    if (sim && sim.phase === 'goal') sim.timer = Math.min(sim.timer, 0.5)
  }
  function stepReplay(inp) {
    if (inp.pressed('jump') || inp.pressed('boost')) return stopReplay()
    const end = tape.count - 1, before = replay.pos
    replay.pos = Math.min(end, before + (end - before < 30 ? 0.35 : 0.7))
    for (let i = Math.floor(before) + 1; i <= Math.floor(replay.pos); i++) {
      const list = tape.eventsAt(i)
      if (!list.length) continue
      tape.read(i, filmB)
      view.events(list, filmB)
      for (const e of list) if (e.type === 'hit') sound.hit(e.power * 0.7, e.flip); else if (e.type === 'bounce') sound.bounce(e.power * 0.7)
    }
    tape.read(before, filmA); tape.read(replay.pos, filmB)
    if (replay.pos >= end) {
      if (!replay.burst) { replay.burst = true; view.events([lastGoal], filmB); sound.hit(30, true) }
      filmB.phase = 'goal'
      if ((replay.hold += STEP) > 0.8) stopReplay()
    } else filmB.phase = 'play'
  }

  /** A drill ball has been settled, or the drill is over. */
  function drilled(out) {
    const id = drill.def.id
    if (out === 'done') return finishDrill()
    const good = out === 'made'
    hud.call(good ? (id === 'striker' ? 'Goal!' : id === 'keeper' ? 'Saved!' : 'Hit!') : id === 'striker' ? 'Out of time' : id === 'keeper' ? 'It went in' : 'Too late', `${drill.made} of ${drill.results.length}`, good ? '#8dffb0' : '#ff7a5c', 1.1)
    hud.score([drill.made, Math.min(drill.total, drill.results.length + 1)], good ? 0 : null)
    if (good) { if (id === 'striker') sound.goal(true); else sound.save(); ctx.input.rumble(0.7, 120) } else sound.dry()
  }
  function finishDrill() {
    const id = drill.def.id, best = save.drills[id] || 0, made = drill.made
    if (made > best) save.drills[id] = made
    ctx.save.commit()
    sound.quiet(); sound.over(drillStars(made) > 0)
    hud.show(false)
    ctx.setControls('menu')
    const at = DRILLS.indexOf(drill.def), opts = { kind: 'drill', club: 0, size: 1, arena: match.arena, minutes: 99 }
    screens.drill({ def: drill.def, made, total: drill.total, stars: drillStars(made), best: Math.max(best, made), record: made > best && best > 0,
      again: () => start({ ...opts, drill: id }), next: at + 1 < DRILLS.length ? { label: `Next drill: ${DRILLS[at + 1].name}`, run: () => start({ ...opts, drill: DRILLS[at + 1].id }) } : null })
  }

  function handle(e) {
    const mine = e.car === 0
    if (e.type === 'count') { hud.count(String(e.n)); sound.count(false) }
    else if (e.type === 'go') { hud.count('GO!'); sound.count(true); if (match.hint && !sim.practice && sim.kickoffs === 1) hud.hint(match.hint, 9) }
    else if (e.type === 'hit') {
      const c = sim.cars[e.car], d = Math.hypot(c.x - sim.cars[0].x, c.z - sim.cars[0].z)
      if (mine || d < 45) sound.hit(e.power * (mine ? 1 : Math.max(0.3, 1 - d / 60)), e.flip)
      if (mine) { ctx.input.rumble(Math.min(1, 0.3 + e.power / 40), 70); if (e.air && !drill) hud.note('Aerial hit') }
    } else if (e.type === 'shot') { if (mine) hud.note('Shot on goal') }
    else if (e.type === 'kickoff') { if (tape) tape.clear() }
    else if (e.type === 'bounce') sound.bounce(e.power)
    else if (e.type === 'bump') { if (e.a === 0 || e.b === 0) { sound.bump(e.power); ctx.input.rumble(0.6, 90) } }
    else if (e.type === 'jump') { if (mine) sound.jump(e.second) }
    else if (e.type === 'dodge') { if (mine) sound.dodge() }
    else if (e.type === 'land') { if (mine) sound.land(e.power) }
    else if (e.type === 'pad') { if (mine) { sound.pad(e.pad.big); hud.pulse() } }
    else if (e.type === 'save') { sound.save(); if (mine) hud.note('Save!') }
    else if (e.type === 'tick') sound.tick()
    else if (e.type === 'wreck') {
      const d = Math.hypot(e.x - sim.cars[0].x, e.z - sim.cars[0].z)
      sound.bump(40 * Math.max(0.4, 1 - d / 70)); sound.hit(34 * Math.max(0.3, 1 - d / 70), true)
      if (mine) { hud.call('Wrecked!', `${match.names[e.by]} got you. Back in a moment.`, '#ff7a5c', 2.2); ctx.input.rumble(1, 350) }
      else if (e.by === 0) { hud.note('Wreck  +25'); ctx.input.rumble(0.8, 160) }
    }
    else if (e.type === 'overtime') hud.call('Extra time', 'Next goal wins', '#ffd76a', 2.4)
    else if (e.type === 'goal' && drill) { /* the drill says how it went */ }
    else if (e.type === 'goal') {
      const ours = e.team === 0, who = e.car >= 0 ? match.names[e.car] : 'Own goal'
      const sub = `${who}${e.assist >= 0 ? `, from ${match.names[e.assist]}` : ''} · ${kmh(e.speed)} km/h`
      hud.call(sim.practice ? 'Goal!' : ours ? 'GOAL!' : 'They score', sub, match.colors[e.team], 2.8)
      hud.score(sim.score, e.team)
      sound.goal(ours); ctx.input.rumble(1, 300)
      if (e.car === 0 && !sim.practice) { match.fastest = Math.max(match.fastest, kmh(e.speed)); if (e.air) match.air++; if (e.flip) match.flip++ }
      if (tape && save.replays && tape.count >= 50) { replayIn = 1.25; lastGoal = e }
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
      if (drill && drill.done) return
      if (replay) return stepReplay(inp)
      if (replayIn > 0 && (replayIn -= dt) <= 0) { if (sim.phase === 'goal') return startReplay() }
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
      me.boost = inp.down('boost'); me.jump = inp.down('jump'); me.slide = inp.down('slide')
      if (inp.pressed('jump')) sim.cars[0].jumpLatch = false   // a fresh press always counts, however quick the tap before it
      if (me.boost && sim.cars[0].boost <= 0) { if (!dry) { dry = true; sound.dry() } } else dry = false
      prev = snap(sim)
      for (const b of bots) b.update()
      sim.step()
      if (tape && sim.phase === 'play') tape.record(sim)
      const out = drill ? drill.after(sim.events) : null
      if (sim.events.length) { view.events(sim.events, sim); for (const e of sim.events) handle(e); sim.events.length = 0 }
      if (out) drilled(out)
    },

    render(alpha, frameDt) {
      const dt = Math.min(0.1, frameDt || STEP)
      if (mode !== 'match' || !sim) { view.showcase(dt); view.draw(dt, null); return }
      const film = replay ? filmB : sim
      view.sync(film, replay ? filmA : prev, alpha, dt)
      view.draw(dt, film)
      const c = film.cars[0], speed = Math.hypot(c.vx, c.vy, c.vz)
      if (drill) sim.tag = drill.done ? 'Done' : sim.phase === 'countdown' ? 'Ready' : drill.left.toFixed(1)
      hud.boost(sim.cars[0].boost, sim.cars[0].boost >= 100 ? '#ffd76a' : '#ffb42e'); hud.speed(speed); hud.clock(sim); hud.tick(dt)
      if (ctx.input.device !== lastDevice) { lastDevice = ctx.input.device; hud.keys(lastDevice !== 'touch') }
      const threat = Math.max(0, 1 - Math.min(Math.abs(sim.ball.x - 48), Math.abs(sim.ball.x + 48)) / 40)
      sound.drive(speed, c.boosting, sim.phase !== 'over', view.excite + threat * 0.25)
      ctx.audio.intensity(Math.min(1, 0.45 + threat * 0.55))
      view.stadium.scoreboard(match.left, drill ? drill.made : sim.score[0], match.right, drill ? Math.min(drill.total, drill.index + 1) : sim.score[1], sim.practice ? '' : `${Math.floor(Math.max(0, Math.ceil(sim.clock)) / 60)}:${String(Math.max(0, Math.ceil(sim.clock)) % 60).padStart(2, '0')}`, sim.overtime ? 'NEXT GOAL WINS' : drill ? 'TRAINING' : 'METEOR DERBY')
      // Point at the ball when it is out of sight.
      P.copy(view.ball.position).project(view.camera)
      const behind = P.z > 1
      if (sim.phase === 'play' && !replay && (behind || Math.abs(P.x) > 1.02 || Math.abs(P.y) > 1.02)) {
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
      if (drill) items.push({ label: 'Start the drill again', run() { start({ kind: 'drill', drill: drill.def.id, club: 0, size: 1, arena: match.arena, minutes: 99 }) } })
      else if (sim.practice) items.push({ label: 'Put the ball back', run() { sim.kickoff(); sim.timer = 0.6 } })
      else if (match.kind !== 'cup') items.push({ label: 'Restart match', run() { start({ kind: match.kind, club: match.club, size: match.size, arena: match.arena, minutes: match.minutes }) } })
      if (!sim.practice) items.push({ label: save.replays ? 'Goal replays: on' : 'Goal replays: off', run() { save.replays = !save.replays; if (!save.replays) stopReplay(); ctx.save.commit() } })
      items.push({ label: drill ? 'Leave training' : 'Leave match', run() { go(drill ? 'training' : 'title') } })
      return items
    },
    gate: {
      phase: () => mode !== 'match' ? 'menu' : sim.phase === 'over' || (drill && drill.done) ? 'over' : 'play',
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
