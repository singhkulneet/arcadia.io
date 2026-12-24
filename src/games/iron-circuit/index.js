// Iron Circuit: a one-on-one fighter. This file runs the menus and the match flow around sim.js and view.js.
import { FIGHTERS, fighterById } from './fighters.js'
import { Sim, IDLE_PAD } from './sim.js'
import { AI } from './ai.js'
import { View } from './view.js'
import { STAGES } from './stages.js'
import { createHud } from './hud.js'
import { createScreens, ladderFor, paletteOpen, moveRows, STORY, LADDER } from './screens.js'
import { SONGS, createSfx } from './music.js'
import { CSS } from './style.js'

const newSave = () => ({ wins: 0, losses: 0, fighter: 'juno', colour: {}, stage: 'auto', arcade: null, cleared: {}, bestCombo: 0 })

// What difficulty does to the person playing; how the computer thinks is in ai.js.
const HANDICAP = [
  { you: { dealt: 1.2, taken: 0.6, easyGuard: true, buffer: 15 }, cpu: { hpScale: 0.88, buffer: 10 } },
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
  let level = ctx.difficulty.level
  ctx.difficulty.onChange(d => { level = d.level; if (match && match.ai) match.ai.setLevel(d.t); if (mode === 'menu' && screen) screen() })
  const view = new View(ctx)
  const hud = createHud(root)
  const sfx = createSfx(ctx.audio)
  view.setStage('rooftop')
  view.setActors([[fighterById(save.fighter), save.colour[save.fighter] || 0]])
  view.resize(ctx.view)
  const portraits = view.portraits(FIGHTERS)

  let mode = 'menu'        // menu | fight | moves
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
    mode = 'menu'; match = null; after = 0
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

  function title() {
    screen = () => {
      preview([[save.arcade ? save.arcade.fighter : save.fighter, save.colour[save.fighter] || 0]], 'rooftop')
      screens.title(save, { twoPlayer: ctx.input.device !== 'touch' || !!(navigator.getGamepads && [...navigator.getGamepads()].some(Boolean)) })
    }
    screen()
  }

  function selectFlow(kind) {
    const mine = { id: save.fighter, palette: save.colour[save.fighter] || 0 }
    const theirs = { id: FIGHTERS[(FIGHTERS.findIndex(f => f.id === save.fighter) + 1) % FIGHTERS.length].id, palette: 0 }
    const choose = (pick, heading, next, back, { stage = false, label } = {}) => {
      screen = () => {
        const def = fighterById(pick.id)
        preview([[pick.id, pick.palette]], stage && save.stage !== 'auto' ? save.stage : def.stage)
        screens.select({
          title: heading, pick, save, portraits, stage: save.stage, fightLabel: label,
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
        save.arcade = { fighter: mine.id, palette: mine.palette, rung: 0, seed: 1 + Math.floor(Math.random() * 1e6) }
        commit(); showLadder()
      } else { commit(); second() }
    }, title, { label: kind === 'arcade' ? 'Start the ladder' : 'Choose' })
    const second = () => choose(theirs, kind === 'duo' ? 'Player 2, choose' : kind === 'training' ? 'Choose a sparring partner' : 'Choose your opponent', () => {
      start({ kind, a: mine, b: theirs, stage: save.stage === 'auto' ? fighterById(theirs.id).stage : save.stage })
    }, first, { stage: true, label: 'Fight' })
    first()
  }

  function showLadder() {
    const run = save.arcade
    if (!run) return title()
    const id = ladderFor(run.fighter, run.seed)[run.rung], echo = run.rung === LADDER - 1
    const rival = fighterById(id)
    screen = () => {
      preview([[run.fighter, run.palette], [id, echo ? 3 : run.fighter === id ? 1 : 0]], echo ? 'foundry' : rival.stage)
      screens.ladder({
        run, rival,
        onFight: () => start({ kind: 'arcade', a: { id: run.fighter, palette: run.palette }, b: { id, palette: echo ? 3 : 0 }, stage: echo ? 'foundry' : rival.stage }),
        onQuit: title,
        onAbandon: () => { save.arcade = null; commit(); title() },
      })
    }
    screen()
  }

  function start(setup) {
    const { kind, a, b } = setup
    const da = fighterById(a.id), db = fighterById(b.id)
    const hc = ctx.difficulty.mix(HANDICAP)
    const echo = kind === 'arcade' && save.arcade && save.arcade.rung === LADDER - 1
    const edge = kind === 'arcade' && save.arcade ? save.arcade.rung / (LADDER - 1) : 0.3
    const duo = kind === 'duo'
    const sim = new Sim(da, db, {
      optsA: duo ? { buffer: 11 } : hc.you,
      optsB: duo ? { buffer: 11 } : { ...hc.cpu, hpScale: (hc.cpu.hpScale || 1) * (echo ? 1.15 : 1) },
      training: kind === 'training',
      time: level === 0 && !duo ? 90 : 60,
    })
    view.setStage(setup.stage)
    view.setActors([[da, a.palette], [db, b.palette]])
    view.previewKey = ''
    match = { ...setup, sim, ai: duo ? null : new AI(ctx.difficulty.t, edge), dummy: 'stand', names: [da.name, echo ? 'Echo' : db.name], bestCombo: 0 }
    screens.clear(); screen = null
    hud.show(true)
    hud.setup(match.names, sim.need)
    ctx.audio.song(SONGS[setup.stage]); ctx.audio.intensity(0.8)
    mode = 'fight'; after = 0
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
    if (kind !== 'training') return ai.pad(sim, 1)
    if (dummy === 'fight') return ai.pad(sim, 1)
    return dummy === 'block' ? { ...IDLE_PAD, block: true } : IDLE_PAD
  }

  function handle(events) {
    const { sim } = match
    const pan = x => Math.max(-0.7, Math.min(0.7, (x - view.cam.x) / 5))
    for (const e of events) {
      const f = e.i != null ? sim.f[e.i] : null
      switch (e.type) {
        case 'round': if (match.kind !== 'training') { view.fx.clear(); hud.call(sim.f[0].wins === sim.need - 1 && sim.f[1].wins === sim.need - 1 ? 'Final round' : `Round ${e.n}`, `${match.names[0]} vs ${match.names[1]}`, 70); ctx.audio.intensity(0.8) } break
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
            hud.combo(e.from, e.combo, e.total)
            if (e.from === 0) match.bestCombo = Math.max(match.bestCombo, e.combo)
          }
          if (match.kind !== 'duo') ctx.input.rumble(e.to === 0 ? (e.big ? 0.9 : 0.5) : (e.big ? 0.5 : 0.25), e.big ? 90 : 40)
          break
        }
        case 'throw': sfx.swing(true, pan(f.x)); break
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
          sfx.element(el)
          break
        }
        case 'beam': ctx.audio.play('explode', { volume: 0.6 }); view.kick(0.1); break
        case 'splash': view.fx.hit({ x: e.x, y: e.y, big: false, element: e.element, face: 0 }); break
        case 'super': hud.superCall(e.i, e.name, f.def.colour); ctx.audio.play('power'); sfx.element(f.def.element); view.fx.flash('ring', f.x, 1.1, 0.3, f.def.colour, 2.4, 0.4, 0.25); break
        case 'ko': case 'timeup': {
          const w = e.winner
          hud.call(e.type === 'ko' ? (e.perfect ? 'Perfect!' : 'K.O.') : 'Time!', w === null ? 'Draw' : `${match.names[w]} takes the round`, 120)
          if (e.type === 'ko') { sfx.ko(); view.kick(0.14) } else sfx.bell()
          ctx.audio.intensity(0.3)
          break
        }
        case 'over': finish(e.winner); break
      }
    }
  }

  function finish(winner) {
    const { kind, a, names, bestCombo } = match
    const won = winner === 0
    if (kind !== 'duo' && winner !== null) { if (won) save.wins++; else save.losses++ }
    save.bestCombo = Math.max(save.bestCombo, bestCombo)
    let champion = false
    if (kind === 'arcade' && save.arcade && won) {
      save.arcade.rung++
      if (save.arcade.rung >= LADDER) {
        champion = true
        save.cleared[a.id] = Math.max(save.cleared[a.id] || 0, level + 1)
        save.arcade = null
      }
    }
    commit()
    ctx.audio.play(won || kind === 'duo' ? 'win' : 'lose')
    match.result = { winner, won, champion, names, bestCombo }
    after = 100
  }

  function showResult() {
    const { result, kind, a, b, stage } = match
    const rematch = () => start({ kind, a, b, stage })
    const { winner, won, champion, names, bestCombo } = result
    const colour = fighterById(winner === 1 ? b.id : a.id).colour
    const combo = bestCombo > 1 ? [`Best combo this match: ${bestCombo} hits.`] : []
    let heading, lines = combo, buttons
    if (champion) {
      heading = 'Champion!'
      lines = [STORY[a.id].end, ...(Object.keys(save.cleared).length === 1 ? ['New colours unlocked: Echo.'] : []), ...combo]
      buttons = [{ label: 'Main menu', run: title }]
    } else if (kind === 'arcade') {
      heading = won ? 'You win' : winner === null ? 'Draw' : 'So close'
      buttons = [{ label: won ? 'Next fight' : 'Try again', run: showLadder }, { label: 'Main menu', run: title }]
      if (won) lines = ['Progress saved.', ...combo]
    } else {
      heading = winner === null ? 'Draw' : kind === 'duo' ? `${names[winner]} wins` : won ? 'You win' : 'You lose'
      buttons = [{ label: 'Rematch', run: rematch }, { label: 'Change fighters', run: () => selectFlow(kind) }, { label: 'Main menu', run: title }]
    }
    toMenu(() => {
      screen = () => screens.result({ title: heading, lines, buttons, colour })
      preview([[winner === 1 ? b.id : a.id, winner === 1 ? b.palette : a.palette]])
      screen()
    })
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
      if (mode === 'menu') return view.idle(dt)
      if (mode === 'moves') return
      const { sim, kind } = match
      const duo = kind === 'duo'
      const p1 = duo ? readPad('p1', 'p1X', 'p1Y') : readPad('', 'moveX', 'moveY')
      const p2 = duo ? readPad('p2', 'p2X', 'p2Y') : cpuPad()
      if (sim.phase !== 'over') sim.step(p1, p2)
      handle(sim.events.splice(0))
      view.update(dt, sim)
      hud.update(sim)
      if (kind === 'training') hud.hint(ctx.input.device === 'touch' ? 'Tap Punch three times, then Special' : 'J J J then L for a first combo')
      if (after > 0 && --after === 0) showResult()
    },
    render(alpha, frameDt) { view.render(mode === 'moves' ? 1 : alpha, frameDt) },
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
    debug: { view, get match() { return match }, get mode() { return mode }, start, title, showLadder },
  }
}

export default {
  id: 'iron-circuit',
  saveVersion: 1,
  newSave,
  describe: d => d.arcade ? `Ladder: ${fighterById(d.arcade.fighter).name.split(' ')[0]}, fight ${d.arcade.rung + 1} of ${LADDER}` : `${d.wins || 0} wins, ${Object.keys(d.cleared || {}).length} of ${FIGHTERS.length} ladders`,
  controls,
  create,
}
