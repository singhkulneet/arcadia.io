// Iron Circuit: a one-on-one fighter. This file runs the menus and the match flow around sim.js and view.js.
import { FIGHTERS, ROSTER, RIG, fighterById } from './fighters.js'
import { Sim, IDLE_PAD } from './sim.js'
import { AI } from './ai.js'
import { View } from './view.js'
import { STAGES } from './stages.js'
import { createHud } from './hud.js'
import { createScreens, ladderFor, stepOf, paletteOpen, bossOpen, LADDER } from './screens.js'
import { SONGS, createSfx } from './music.js'
import { STORY, sceneFor, winLine } from './story.js'
import { CSS } from './style.js'

const RIG_HP = 1.8 // times the rig's own 1000: about what a clean twenty seconds can break

const newSave = () => ({ wins: 0, losses: 0, fighter: 'juno', colour: {}, stage: 'auto', arcade: null, cleared: {}, bestCombo: 0, survival: null, bestStreak: 0, parries: 0, bestScore: 0, rigs: 0 })

// What difficulty does to the person playing; how the computer thinks is in ai.js.
const HANDICAP = [
  { you: { dealt: 1.2, taken: 0.6, easyGuard: true, buffer: 15, dazeTaken: 0.5 }, cpu: { hpScale: 0.88, buffer: 10 } },
  { you: { dealt: 1, taken: 0.95, buffer: 11 }, cpu: { buffer: 10 } },
  { you: { dealt: 1, taken: 1.1, buffer: 9 }, cpu: { buffer: 10 } },
]

const key = (keys, pad) => ({ keys, pad })
const duoActions = (n, keys, two) => Object.fromEntries(['punch', 'kick', 'special', 'block', 'grab', 'super'].map((a, i) =>
  [n + a, { keys: keys[i], [two ? 'pad2' : 'pad']: [['X'], ['A'], ['Y'], ['RB', 'RT'], ['B'], ['LB', 'LT']][i] }]))

const controls = {
  sets: {
    fight: {
      actions: {
        punch: { ...key(['KeyJ', 'KeyZ'], ['X']), label: 'Punch' },
        kick: { ...key(['KeyK', 'KeyX'], ['A']), label: 'Kick' },
        special: { ...key(['KeyL', 'KeyC'], ['Y']), label: 'Special' },
        block: { ...key(['KeyI', 'Space'], ['RB', 'RT']), label: 'Block' },
        grab: { ...key(['KeyU', 'KeyV'], ['B']), label: 'Grab' },
        super: { ...key(['KeyO', 'KeyF'], ['LB', 'LT']), label: 'Super' },
        padL: { pad: ['LEFT'] }, padR: { pad: ['RIGHT'] }, padU: { pad: ['UP'] }, padD: { pad: ['DOWN'] },
      },
      axes: {
        moveX: { neg: ['ArrowLeft', 'KeyA'], pos: ['ArrowRight', 'KeyD'], pad: 'LX', label: 'Move' },
        moveY: { neg: ['ArrowUp', 'KeyW'], pos: ['ArrowDown', 'KeyS'], pad: 'LY', label: 'Jump and crouch' },
      },
      touch: {
        left: { type: 'stick', x: 'moveX', y: 'moveY' },
        right: [
          { action: 'punch', label: 'Punch', size: 'l' },
          { action: 'kick', label: 'Kick' },
          { action: 'special', label: 'Special' },
          { action: 'block', label: 'Block' },
          { action: 'grab', label: 'Grab', size: 's' },
          { action: 'super', label: 'Super', size: 's' },
        ],
      },
    },
    duo: {
      actions: {
        ...duoActions('p1', [['KeyF'], ['KeyG'], ['KeyH'], ['KeyR'], ['KeyT'], ['KeyY']]),
        ...duoActions('p2', [['KeyJ', 'Numpad1'], ['KeyK', 'Numpad2'], ['KeyL', 'Numpad3'], ['KeyI', 'Numpad0'], ['KeyO', 'Numpad4'], ['KeyU', 'Numpad5']], true),
        p1padL: { pad: ['LEFT'] }, p1padR: { pad: ['RIGHT'] }, p1padU: { pad: ['UP'] }, p1padD: { pad: ['DOWN'] },
        p2padL: { pad2: ['LEFT'] }, p2padR: { pad2: ['RIGHT'] }, p2padU: { pad2: ['UP'] }, p2padD: { pad2: ['DOWN'] },
      },
      axes: {
        p1X: { neg: ['KeyA'], pos: ['KeyD'], pad: 'LX' }, p1Y: { neg: ['KeyW'], pos: ['KeyS'], pad: 'LY' },
        p2X: { neg: ['ArrowLeft'], pos: ['ArrowRight'], pad2: 'LX' }, p2Y: { neg: ['ArrowUp'], pos: ['ArrowDown'], pad2: 'LY' },
      },
      touch: null,
    },
    menu: { ui: true },
  },
  start: 'menu',
}

async function create(ctx) {
  const style = document.createElement('style'); style.textContent = CSS
  const root = document.createElement('div'); root.className = 'ic-root'
  const vignette = document.createElement('div'); vignette.className = 'ic-vignette'
  root.append(vignette)
  ctx.ui.append(style, root)

  const save = ctx.save.data
  for (const [k, v] of Object.entries(newSave())) if (save[k] === undefined) save[k] = v
  // A ladder begun before the bonus round and the old-acquaintance fight existed keeps its place on the longer one.
  if (save.arcade && !save.arcade.v) { save.arcade.rung = [0, 1, 2, 4, 5, 6, 7][save.arcade.rung] ?? 0; save.arcade.v = 2 }
  if (!fighterById(save.fighter) || fighterById(save.fighter).id !== save.fighter) save.fighter = 'juno'
  let level = ctx.difficulty.level
  ctx.difficulty.onChange(d => { level = d.level; if (match && match.ai) match.ai.setLevel(d.t); if (mode === 'menu' && screen) screen() })
  const view = new View(ctx)
  const hud = createHud(root)
  const sfx = createSfx(ctx.audio)
  view.setStage('rooftop')
  view.setActors([[fighterById(save.fighter), save.colour[save.fighter] || 0]])
  view.resize(ctx.view)
  const pictured = [...FIGHTERS, RIG]
  const portraits = Object.fromEntries(view.portraits(pictured).map((p, i) => [pictured[i].id, p]))

  let mode = 'menu'        // menu | talk | versus | fight | moves
  let versusT = 0, pending = null // the face-off card before a fight, and the fight it leads to
  let speaker = -1         // who is talking in a story scene
  let slow = 0             // counts updates while a knockout plays in slow motion
  let fireworks = 0
  let match = null         // the fight in progress
  let screen = null        // redraws the current menu screen
  let after = 0            // updates until the result screen appears

  const commit = () => ctx.save.commit()
  const app = {
    device: () => ctx.input.device,
    sound: n => ctx.audio.play(n),
    difficultyLabel: () => ctx.difficulty.label,
    exit: () => ctx.exit(),
    select: m => selectFlow(m),
    ladder: () => showLadder(),
    survival: () => (save.survival ? showSurvival() : selectFlow('survival')),
    help: () => { screen = () => screens.help(title, () => movesOf(save.fighter)); screen() },
  }
  const screens = createScreens(root, app)

  function movesOf(id) {
    const i = FIGHTERS.findIndex(f => f.id === id)
    screen = () => screens.moves(FIGHTERS[i], touchHint, app.help)
    screen()
  }
  const touchHint = (action, word) => ctx.input.device === 'touch' ? word : ctx.input.device === 'pad'
    ? { punch: 'X', kick: 'A', special: 'Y', block: 'RB', grab: 'B', super: 'LB' }[action]
    : { punch: 'J', kick: 'K', special: 'L', block: 'I', grab: 'U', super: 'O' }[action]

  function toMenu(next) {
    mode = 'menu'; match = null; after = 0; fireworks = 0; slow = 0
    ctx.setControls('menu')
    hud.show(false)
    view.fx.clear()
    ctx.audio.song(SONGS.menu)
    next()
  }
  function preview(list, stage) {
    if (stage) view.setStage(stage)
    const want = list.map(([id, c]) => id + c).join()
    if (want !== view.previewKey) { view.setActors(list.map(([id, c]) => [fighterById(id), c])); view.previewKey = want }
  }

  /** Plays story lines between two fighters standing face to face, then calls done. */
  function playScene(lines, a, b, stage, done) {
    let n = 0
    const end = () => { screens.clear(); screen = null; done() }
    toMenu(() => {
      mode = 'talk'
      preview([[a.id, a.palette], [b.id, b.palette]], stage)
      ctx.audio.song(SONGS.menu)
      screen = () => {
        const [id, text] = lines[n]
        speaker = id === '' ? -1 : id.endsWith('*') ? 1 : id === a.id ? 0 : id === b.id ? 1 : -1 // anyone else is heard, not seen
        const def = id === '' ? null : fighterById(id.replace('*', ''))
        screens.talk({
          who: id.endsWith('*') ? 'Echo' : def ? def.name : 'The Circuit', colour: def ? def.colour : '#b794ff', text, last: n === lines.length - 1, instant: id === '',
          onNext: () => { if (++n >= lines.length) end(); else screen() },
          onSkip: end, blip: () => sfx.blip(def ? 0.7 + FIGHTERS.indexOf(def) * 0.11 : 0.5),
        })
      }
      screen()
    })
  }

  function title() {
    screen = () => {
      preview([[save.arcade ? save.arcade.fighter : save.fighter, save.colour[save.fighter] || 0]], 'rooftop')
      screens.title(save, { twoPlayer: ctx.input.device !== 'touch' || !!(navigator.getGamepads && [...navigator.getGamepads()].some(Boolean)) })
    }
    screen()
  }

  function selectFlow(kind) {
    const mine = { id: save.fighter, palette: save.colour[save.fighter] || 0 }
    const theirs = { id: ROSTER[(ROSTER.findIndex(f => f.id === save.fighter) + 1) % ROSTER.length].id, palette: 0 }
    const run = kind === 'arcade' || kind === 'survival' // these are climbed with the six regulars
    if (run && fighterById(mine.id).boss) { mine.id = ROSTER[0].id; mine.palette = 0 }
    const choose = (pick, heading, next, back, { stage = false, label } = {}) => {
      screen = () => {
        const def = fighterById(pick.id)
        preview([[pick.id, pick.palette]], stage && save.stage !== 'auto' ? save.stage : def.stage)
        screens.select({
          title: heading, pick, save, portraits, stage: save.stage, fightLabel: label, boss: !run,
          onPick: id => { pick.id = id; pick.palette = pick === mine && paletteOpen(save, save.colour[id] || 0) ? save.colour[id] || 0 : 0; screen() },
          onColour: i => { pick.palette = i; screen() },
          onStage: stage ? id => { save.stage = id; commit(); screen() } : null,
          onFight: next, onBack: back,
        })
      }
      screen()
    }
    const keep = () => { save.fighter = mine.id; save.colour[mine.id] = mine.palette }
    const first = () => choose(mine, kind === 'duo' ? 'Player 1, choose' : 'Choose your fighter', () => {
      keep()
      if (kind === 'arcade') {
        save.arcade = { v: 2, fighter: mine.id, palette: mine.palette, rung: 0, score: 0, seed: 1 + Math.floor(Math.random() * 1e6) }
        commit(); showLadder()
      } else if (kind === 'survival') {
        save.survival = { fighter: mine.id, palette: mine.palette, wins: 0, hp: 1, seed: 1 + Math.floor(Math.random() * 1e6) }
        commit(); showSurvival()
      } else { commit(); second() }
    }, title, { label: kind === 'arcade' ? 'Start the ladder' : kind === 'survival' ? 'Start' : 'Choose' })
    const second = () => choose(theirs, kind === 'duo' ? 'Player 2, choose' : kind === 'training' ? 'Choose a sparring partner' : 'Choose your opponent', () => {
      begin({ kind, a: mine, b: theirs, stage: save.stage === 'auto' ? fighterById(theirs.id).stage : save.stage })
    }, first, { stage: true, label: 'Fight' })
    first()
  }

  function showLadder() {
    const run = save.arcade
    if (!run) return title()
    const id = ladderFor(run.fighter, run.seed)[run.rung], step = stepOf(run.rung), echo = step === 'echo', boss = step === 'boss', bonus = step === 'bonus'
    const rival = fighterById(id)
    const me = { id: run.fighter, palette: run.palette }, them = { id, palette: echo ? 3 : run.fighter === id ? 1 : 0 }
    const stage = echo ? 'foundry' : rival.stage
    screen = () => {
      preview([[me.id, me.palette], [them.id, them.palette]], stage)
      screens.ladder({
        run, rival,
        onFight: () => playScene(sceneFor(run.fighter, step, id, { first: run.rung === 0, offer: run.rung === 4 }), me, them, stage, () => begin({ kind: 'arcade', a: me, b: them, stage, echo, boss, bonus })),
        onQuit: title,
        onAbandon: () => { save.arcade = null; commit(); title() },
      })
    }
    screen()
  }

  /** The rival waiting at this point of a survival run: anyone, with the owner himself every fifth time. */
  function survivalRival(run) {
    if (run.wins % 5 === 4) return 'voss'
    return ROSTER[(run.seed + run.wins * 7 + Math.floor(run.wins / 6)) % ROSTER.length].id
  }

  function showSurvival() {
    const run = save.survival
    if (!run) return title()
    const id = survivalRival(run), rival = fighterById(id)
    const me = { id: run.fighter, palette: run.palette }, them = { id, palette: run.fighter === id ? 1 : 0 }
    screen = () => {
      preview([[me.id, me.palette], [them.id, them.palette]], rival.stage)
      screens.result({
        title: `Survival ${run.wins + 1}`, colour: rival.colour,
        lines: [`Next: ${rival.name}. One round, no second chances.`, `Your health: ${Math.round(run.hp * 100)}%. Best run so far: ${save.bestStreak}.`],
        buttons: [
          { label: 'Fight', run: () => begin({ kind: 'survival', a: me, b: them, stage: rival.stage, boss: rival.boss }) },
          { label: 'Main menu', run: title },
          { label: 'End this run', run: () => { save.survival = null; commit(); title() } },
        ],
      })
    }
    screen()
  }

  /** The face-off card, then the fight. */
  function begin(setup) {
    const da = fighterById(setup.a.id), db = fighterById(setup.b.id)
    toMenu(() => {
      mode = 'versus'; versusT = 170; pending = setup
      preview([[setup.a.id, setup.a.palette], [setup.b.id, setup.b.palette]], setup.stage)
      sfx.bell()
      screen = () => screens.versus({
        a: da, b: db, names: [da.name, setup.echo ? 'Echo' : db.name], pictures: [portraits[da.id], portraits[db.id]], echo: setup.echo,
        stage: STAGES.find(s => s.id === setup.stage).name, onFight: () => start(setup),
      })
      screen()
    })
  }

  function start(setup) {
    const { kind, a, b, echo, boss, bonus } = setup
    const da = fighterById(a.id), db = fighterById(b.id)
    const hc = ctx.difficulty.mix(HANDICAP)
    const run = kind === 'survival' ? save.survival : null
    // Rivals get sharper the higher you climb.
    const edge = kind === 'arcade' && save.arcade ? save.arcade.rung / (LADDER - 1) : run ? Math.min(1, run.wins / 10) : 0.3
    const duo = kind === 'duo'
    const sim = new Sim(da, db, {
      optsA: duo ? { buffer: 11 } : run ? { ...hc.you, startHp: run.hp } : hc.you,
      optsB: duo ? { buffer: 11 } : bonus ? { hpScale: RIG_HP, dazeTaken: 0 } : { ...hc.cpu, hpScale: (hc.cpu.hpScale || 1) * (echo || (boss && !run) ? 1.1 : run ? 0.8 : 1) },
      training: kind === 'training',
      rounds: run || bonus ? 1 : 2,
      time: bonus ? 20 : level === 0 && !duo ? 90 : 60,
    })
    view.setStage(setup.stage)
    view.setActors([[da, a.palette], [db, b.palette]])
    view.previewKey = ''
    versusT = 0; pending = null
    match = { ...setup, sim, ai: duo || bonus ? null : new AI(ctx.difficulty.t, edge), dummy: 'stand', names: [da.name, echo ? 'Echo' : db.name], bestCombo: 0, score: 0, scored: kind !== 'training' && !duo, mult: 1 + ctx.difficulty.t * 0.5 }
    screens.clear(); screen = null
    hud.show(true)
    hud.setup(match.names, sim.need)
    ctx.audio.song(SONGS[setup.stage]); ctx.audio.intensity(0.8)
    mode = 'fight'; after = 0; slow = 0; fireworks = 0
    ctx.setControls(duo ? 'duo' : 'fight')
    if (kind === 'training') hud.call('Training', 'Pause for the move list', 90)
    handle(sim.events.splice(0))
  }

  function readPad(prefix, axisX, axisY) {
    const inp = ctx.input, n = a => inp.down(prefix + a)
    let x = inp.axis(axisX), y = inp.axis(axisY)
    if (n('padL')) x = -1; if (n('padR')) x = 1; if (n('padU')) y = -1; if (n('padD')) y = 1
    return { x, y, punch: n('punch'), kick: n('kick'), special: n('special'), block: n('block'), grab: n('grab'), super: n('super') }
  }

  function cpuPad() {
    const { sim, ai, kind, dummy } = match
    if (!ai) return IDLE_PAD // the sparring rig only stands there
    if (kind !== 'training') return ai.pad(sim, 1)
    if (dummy === 'fight') return ai.pad(sim, 1)
    return dummy === 'block' ? { ...IDLE_PAD, block: true } : IDLE_PAD
  }

  function handle(events) {
    const { sim } = match
    const pan = x => Math.max(-0.7, Math.min(0.7, (x - view.cam.x) / 5))
    const points = (i, n) => { if (i === 0 && match.scored) match.score += Math.round(n * match.mult) }
    for (const e of events) {
      const f = e.i != null ? sim.f[e.i] : null
      switch (e.type) {
        case 'round': if (match.bonus) { view.fx.clear(); hud.call('Bonus round', 'Wreck the rig before the bell', 80) } else if (match.kind !== 'training') { view.fx.clear(); hud.call(sim.f[0].wins === sim.need - 1 && sim.f[1].wins === sim.need - 1 ? 'Final round' : `Round ${e.n}`, `${match.names[0]} vs ${match.names[1]}`, 70); ctx.audio.intensity(0.8) } break
        case 'ready': hud.call('Ready', '', 55); ctx.audio.play('countdown'); break
        case 'go': hud.call('Fight!', '', 45); sfx.bell(); ctx.audio.intensity(1); break
        case 'swing': sfx.swing(e.move.big, pan(f.x)); if (e.move.special) sfx.element(f.def.element); break
        case 'shoot': sfx.element(f.def.element); view.fx.flash('glow', f.x + f.face * 0.8, f.move && f.move.proj ? f.move.proj.y : 1.2, 0.3, f.def.colour, 1.1, 0.15); break
        case 'hit': {
          view.fx.hit(e)
          if (e.blocked) { sfx.block(pan(e.x)); view.kick(0.015) } else {
            sfx.hit(e.big, pan(e.x))
            if (e.element) sfx.element(e.element)
            view.kick(e.big ? 0.07 : 0.028)
            if (e.big) view.stage.cheer(0.45)
            if (e.combo === 4 || e.combo === 8) { view.stage.cheer(0.9); sfx.cheer(e.combo / 8) }
            hud.combo(e.from, e.combo, e.total)
            points(e.from, e.dmg + (e.combo >= 3 ? e.combo * 10 : 0))
            if (e.from === 0) match.bestCombo = Math.max(match.bestCombo, e.combo)
          }
          if (match.kind !== 'duo') ctx.input.rumble(e.to === 0 ? (e.big ? 0.9 : 0.5) : (e.big ? 0.5 : 0.25), e.big ? 90 : 40)
          break
        }
        case 'throw': sfx.swing(true, pan(f.x)); break
        case 'parry':
          view.fx.flash('ring', e.x, e.y, 0.6, '#ffffff', 0.4, 0.32, 5); view.fx.flash('star', e.x, e.y, 0.6, '#aef4ff', 1.1, 0.18, 1.4)
          view.fx.burst(e.x, e.y, '#dffaff', 24, 6, { g: 2 })
          sfx.parry(); view.zoom(0.07); view.stage.cheer(0.6); hud.call('Parry!', '', 28); points(e.i, 150)
          break
        case 'clean': hud.note(e.i, e.name); break
        case 'beat': hud.note(e.i, `Beat ×${e.n}`); sfx.beat(e.n); view.fx.flash('ring', f.x, 1.2, 0.3, f.def.colour, 0.5 + e.n * 0.25, 0.25, 3); break
        case 'first': hud.note(e.i, 'First hit'); points(e.i, 200); break
        case 'counterhit':
          hud.note(e.i, 'Counter!'); points(e.i, 100)
          view.fx.flash('ring', e.x, e.y, 0.4, '#ff5a4a', 0.7, 0.26, 3.6); view.zoom(0.04)
          break
        case 'dazed':
          view.fx.flash('ring', e.x, 1.7, 0.5, '#ffe14a', 0.6, 0.4, 4); view.fx.burst(e.x, 1.7, '#fff2a0', 26, 5, { g: 6 })
          sfx.parry(); view.stage.cheer(0.9); hud.call('Dizzy!', '', 40); points(1 - e.i, 300)
          break
        case 'tech':
          view.fx.flash('ring', e.x, 1.25, 0.5, '#ffffff', 0.6, 0.3, 4); view.fx.burst(e.x, 1.25, '#dffaff', 16, 5, { g: 2 })
          sfx.block(pan(e.x)); sfx.bell(); hud.note(e.i, 'Throw broken'); points(e.i, 100)
          break
        case 'quickrise': view.fx.dust(e.x, 9); ctx.audio.play('whoosh', { volume: 0.3, rate: 1.7 }); break
        case 'guardbreak':
          view.fx.flash('ring', e.x, 1.2, 0.6, '#ffb03a', 0.6, 0.4, 5); view.fx.burst(e.x, 1.2, '#8fd8ff', 34, 6, { g: 8 })
          sfx.parry(); sfx.hit(true, pan(e.x)); view.kick(0.12); view.zoom(0.09); view.stage.cheer(0.8); hud.call('Guard break!', '', 45)
          break
        case 'splat':
          view.fx.flash('ring', e.x, 1.4, 0.4, '#ffffff', 0.8, 0.35, 4); view.fx.burst(e.x, 1.4, '#ffe7b0', 30, 6, { dir: -e.side })
          sfx.hit(true, pan(e.x)); ctx.audio.play('explode', { volume: 0.35 }); view.kick(0.14); view.stage.cheer(0.8)
          break
        case 'ex': view.fx.flash('ring', f.x, 1.1, 0.3, f.def.colour, 1.4, 0.3, 2.4); ctx.audio.play('power', { volume: 0.6, rate: 1.4 }); hud.superCall(e.i, e.name, f.def.colour); break
        case 'slam': sfx.hit(true, pan(e.x)); sfx.element(e.element); view.fx.dust(e.x, 22); view.fx.hit({ x: e.x, y: 0.35, big: true, element: e.element, face: 1 }); view.kick(0.12); break
        case 'thud': sfx.hit(false, pan(e.x)); view.fx.dust(e.x, 12); view.kick(0.03); break
        case 'land': ctx.audio.play('land', { volume: 0.5, pan: pan(e.x) }); view.fx.dust(e.x, 7); break
        case 'jump': ctx.audio.play('whoosh', { volume: 0.25, rate: 1.4 }); view.fx.dust(f.x, 5); break
        case 'dash': sfx.swing(false, pan(f.x)); view.fx.dust(f.x, 6); break
        case 'vanish': view.fx.flash('glow', e.x, 1.1, 0.3, '#a45bff', 1.8, 0.2, 0.4); view.fx.burst(e.x, 1.1, '#c58bff', 18, 3, { g: 0 }); sfx.element('shade'); break
        case 'counter': view.fx.flash('ring', e.x, e.y, 0.5, '#fff', 0.6, 0.3, 4); sfx.bell(); break
        case 'burst': {
          const m = e.move, el = f.def.element
          if (m.quake) { view.fx.dust(e.x + 0.6, 30); view.fx.dust(e.x - 0.5, 18); view.kick(0.13); ctx.audio.play('explode', { volume: 0.5 }) }
          view.fx.flash('ring', e.x + f.face * 0.7, m.quake ? 0.3 : 1.3, 0.3, f.def.colour, 0.8, 0.4, 4.5)
          view.fx.burst(e.x + f.face * 1.1, m.quake ? 0.2 : 1.35, f.def.colour, 34, 6, { dir: m.quake ? 0 : f.face, g: m.quake ? 9 : 0, up: m.quake ? 2 : 0 })
          if (m.pull) for (let k = 0; k < 4; k++) { view.fx.burst(e.x + f.face * (1 + k * 0.6), 0.5 + k * 0.25, '#e4fdff', 9, 5, { dir: -f.face, g: 0, life: 0.4 }); view.fx.flash('glow', e.x + f.face * (1 + k * 0.6), 1, 0.2, f.def.colour, 0.9, 0.22, 0.6) } // water rushing back toward her
          sfx.element(el)
          break
        }
        case 'beam': ctx.audio.play('explode', { volume: 0.6 }); view.kick(0.1); break
        case 'splash': view.fx.hit({ x: e.x, y: e.y, big: false, element: e.element, face: 0 }); break
        case 'super': view.stage.cheer(0.6); hud.superCall(e.i, e.name, f.def.colour); ctx.audio.play('power'); sfx.element(f.def.element); view.fx.flash('ring', f.x, 1.1, 0.3, f.def.colour, 2.4, 0.4, 0.25); break
        case 'ko': case 'timeup': {
          const w = e.winner
          if (match.bonus) hud.call(e.type === 'ko' ? 'Wrecked!' : 'Time!', e.type === 'ko' ? 'Bonus earned' : `${Math.round(100 - sim.f[1].hp / sim.f[1].maxHp * 100)}% wrecked`, 120)
          else hud.call(e.type === 'ko' ? (e.perfect ? 'Perfect!' : 'K.O.') : 'Time!', w === null ? 'Draw' : `${match.names[w]} takes the round`, 120)
          if (w === 0 && (!match.bonus || e.type === 'ko')) points(0, Math.round(sim.f[0].hp / sim.f[0].maxHp * 1000) + Math.ceil(Math.max(0, sim.clock) / 60) * 10 + (e.perfect ? 2000 : 0))
          if (e.type === 'ko') { sfx.ko(); view.kick(0.14) } else sfx.bell()
          ctx.audio.intensity(0.3)
          view.stage.cheer(1); sfx.cheer(1)
          break
        }
        case 'over': finish(e.winner); break
      }
    }
  }

  function finish(winner) {
    const { kind, a, b, names, bestCombo, sim, bonus } = match
    const wrecked = bonus && sim.f[1].hp <= 0
    const won = winner === 0 || !!bonus // the bonus round can't be lost
    if (wrecked) save.rigs = (save.rigs || 0) + 1
    if (kind !== 'duo' && winner !== null && !bonus) { if (won) save.wins++; else save.losses++ }
    if (kind !== 'duo') save.parries += sim.f[0].parries
    save.bestCombo = Math.max(save.bestCombo, bestCombo)
    let champion = false, firstTime = false, streak = 0, total = 0
    if (kind === 'arcade' && save.arcade && won) {
      total = save.arcade.score = (save.arcade.score || 0) + match.score
      save.bestScore = Math.max(save.bestScore, total)
      save.arcade.rung++
      if (save.arcade.rung >= LADDER) {
        champion = true
        firstTime = !bossOpen(save)
        save.cleared[a.id] = Math.max(save.cleared[a.id] || 0, level + 1)
        save.arcade = null
      }
    }
    if (kind === 'survival' && save.survival) {
      const run = save.survival
      if (won) {
        run.wins++
        run.hp = Math.min(1, sim.f[0].hp / sim.f[0].maxHp + 0.3) // a breather between fights
        save.bestStreak = Math.max(save.bestStreak, run.wins)
      } else { streak = run.wins; save.survival = null }
    }
    commit()
    ctx.audio.play(won || kind === 'duo' ? 'win' : 'lose')
    const quote = winner === null || bonus ? null : (w => `${names[winner]}: “${winLine(w)}”`)(winner ? b.id : a.id)
    match.result = { winner: bonus ? 0 : winner, won, champion, firstTime, streak, names, bestCombo, quote, total, wrecked }
    after = 100
  }

  function showResult() {
    const { result, kind, a, b, stage, echo, boss } = match
    const rematch = () => begin({ kind, a, b, stage })
    const { winner, won, champion, firstTime, streak, names, bestCombo, quote, total } = result
    const tally = match.scored && match.score ? [kind === 'arcade' && won ? `Score: ${match.score}. Ladder total: ${total}. Best ever: ${save.bestScore}.` : `Score: ${match.score}.`] : []
    const colour = fighterById(winner === 1 ? b.id : a.id).colour
    const said = quote && !echo ? [quote] : []
    const combo = bestCombo > 1 ? [`Best combo this match: ${bestCombo} hits.`] : []
    let heading, lines = [...said, ...combo], buttons
    if (champion) {
      heading = 'Champion!'
      lines = ['The Circuit has a new name at the top.', ...(firstTime ? ['Unlocked: Echo colours, and Marshal Voss as a fighter.'] : []), ...tally, ...combo]
      buttons = [{ label: 'Main menu', run: title }]
    } else if (match.bonus) {
      heading = result.wrecked ? 'Rig wrecked!' : 'Time!'
      lines = [result.wrecked ? 'The crowd loved that. The Circuit’s accountants did not.' : 'It is still standing, just about. On with the ladder.', ...tally, ...combo]
      buttons = [{ label: 'Next fight', run: showLadder }, { label: 'Main menu', run: title }]
    } else if (kind === 'arcade') {
      heading = won ? 'You win' : winner === null ? 'Draw' : 'So close'
      buttons = [{ label: won ? 'Next fight' : 'Try again', run: showLadder }, { label: 'Main menu', run: title }]
      if (won) lines = [...said, ...tally, ...combo]
    } else if (kind === 'survival') {
      heading = won ? 'Still standing' : 'Run over'
      lines = won ? [...said, `${save.survival.wins} beaten. Health after a breather: ${Math.round(save.survival.hp * 100)}%.`] : [...said, `You beat ${streak} in a row. Your best is ${save.bestStreak}.`]
      buttons = [won ? { label: 'Next fight', run: showSurvival } : { label: 'New run', run: () => selectFlow('survival') }, { label: 'Main menu', run: title }]
    } else {
      heading = winner === null ? 'Draw' : kind === 'duo' ? `${names[winner]} wins` : won ? 'You win' : 'You lose'
      buttons = [{ label: 'Rematch', run: rematch }, { label: 'Change fighters', run: () => selectFlow(kind) }, { label: 'Main menu', run: title }]
    }
    const show = () => toMenu(() => {
      screen = () => screens.result({ title: heading, lines, buttons, colour })
      preview([[winner === 1 ? b.id : a.id, winner === 1 ? b.palette : a.palette]])
      if (champion) fireworks = 600
      screen()
    })
    if (champion) playScene(STORY[a.id].end, a, b, 'summit', show); else show()
  }

  function showMoves() {
    const def = fighterById(match.a.id)
    mode = 'moves'
    ctx.setControls('menu')
    hud.show(false)
    screens.moves(def, touchHint, () => { screens.clear(); hud.show(true); mode = 'fight'; ctx.setControls(match.kind === 'duo' ? 'duo' : 'fight') })
  }

  toMenu(title)

  return {
    update(dt) {
      if (mode === 'menu') {
        if (fireworks > 0 && --fireworks % 22 === 0 && !ctx.settings.reducedMotion) { view.fx.firework((Math.random() - 0.3) * 5, 1.6 + Math.random() * 1.4); ctx.audio.play('explode', { volume: 0.12, rate: 1.8 }); view.stage.cheer(0.8) }
        return view.idle(dt)
      }
      if (mode === 'talk') return view.idle(dt, 0, speaker)
      if (mode === 'versus') { if (--versusT <= 0 && pending) start(pending); else view.idle(dt, 0, -1); return }
      if (mode === 'moves') return
      const { sim, kind } = match
      // The last blow of a round plays at a third of the speed.
      if (sim.phase === 'ko' && sim.phaseT < 45 && !ctx.settings.reducedMotion) { if (++slow % 3) return } else slow = 0
      const duo = kind === 'duo'
      const p1 = duo ? readPad('p1', 'p1X', 'p1Y') : readPad('', 'moveX', 'moveY')
      const p2 = duo ? readPad('p2', 'p2X', 'p2Y') : cpuPad()
      if (sim.phase !== 'over') sim.step(p1, p2)
      handle(sim.events.splice(0))
      view.update(dt, sim)
      hud.update(sim)
      hud.score(match.scored ? match.score : null)
      if (kind === 'training') hud.hint(ctx.input.device === 'touch' ? 'Punch x3, then Special. Or roll the stick ↓ ↘ → and tap Punch' : 'J J J then L. Or roll ↓ ↘ → and press J')
      if (after > 0 && --after === 0) showResult()
    },
    render(alpha, frameDt) { view.render(mode === 'moves' ? 1 : slow ? (slow % 3 + alpha) / 3 : alpha, frameDt) },
    resize(v) { view.resize(v) },
    setQuality(q) { view.setQuality(q) },
    resume() { if (mode !== 'fight') screens.focus() },
    pauseItems() {
      if (mode !== 'fight') return []
      const items = [{ label: 'Move list', run: showMoves }]
      if (match.kind === 'training') {
        for (const [id, label] of [['stand', 'Partner stands still'], ['block', 'Partner blocks'], ['fight', 'Partner fights back']]) if (match.dummy !== id) items.push({ label, run: () => { match.dummy = id } })
      }
      items.push({ label: 'Quit this fight', run: () => toMenu(title) })
      return items
    },
    destroy() {
      screens.clear()
      root.remove(); style.remove()
      view.dispose()
    },
    // for tests
    debug: { view, get match() { return match }, get mode() { return mode }, start, begin, title, showLadder, showSurvival, save },
    gate: { phase: () => mode === 'fight' ? 'play' : 'menu' },
  }
}

export default {
  id: 'iron-circuit',
  saveVersion: 1,
  newSave,
  describe: d => d.arcade ? `Ladder: ${fighterById(d.arcade.fighter).name.split(' ')[0]}, fight ${d.arcade.rung + 1} of ${LADDER}` : `${d.wins || 0} wins, ${Object.keys(d.cleared || {}).length} of ${ROSTER.length} ladders`,
  controls,
  create,
}
