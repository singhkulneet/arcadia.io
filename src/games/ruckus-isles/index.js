// Ruckus Isles: the game module the arcade shell loads.
import { FIGHTERS, STAGES, TOUR, CLASSES, stageById, unlocked, tourFoe, fighterById, courseById, runPoints } from './data.js'
import { STORY, VOICE, actOf } from './story.js'
import { makeMatch, step, noInput } from './sim.js'
import { makeBrain } from './ai.js'
import { createView } from './view.js'
import { createSound } from './sound.js'
import { createMusic, TRACKS } from './music.js'
import { createHud, el } from './hud.js'
import { createScreens } from './screens.js'
import { CSS } from './style.js'
import { createOnline } from './online.js'

const BUTTONS = ['attack', 'special', 'jump', 'shield']
const act = (keys, pad, label, pad2) => ({ keys, pad, label, ...(pad2 ? { pad2 } : {}) })
const axis = (neg, pos, pad, pad2) => ({ neg, pos, pad, ...(pad2 ? { pad2 } : {}) })
const touch = {
  left: { type: 'stick', x: 'x', y: 'y' },
  right: [{ action: 'attack', label: 'Attack', size: 'l' }, { action: 'jump', label: 'Jump' }, { action: 'special', label: 'Special' }, { action: 'shield', label: 'Shield', size: 's' }],
}
const controls = {
  sets: {
    fight: {
      actions: {
        attack: act(['KeyJ', 'KeyZ'], ['A'], 'Attack'), special: act(['KeyK', 'KeyX'], ['B'], 'Special'),
        jump: act(['Space'], ['X', 'Y'], 'Jump'), shield: act(['KeyL', 'ShiftLeft', 'KeyC'], ['RT', 'LT', 'RB'], 'Shield'),
      },
      axes: { x: axis(['ArrowLeft', 'KeyA'], ['ArrowRight', 'KeyD'], 'LX'), y: axis(['ArrowUp', 'KeyW'], ['ArrowDown', 'KeyS'], 'LY') },
      touch,
    },
    duel: {
      actions: {
        attack: act(['KeyF'], ['A'], 'P1 attack'), special: act(['KeyG'], ['B'], 'P1 special'),
        jump: act(['Space'], ['X', 'Y'], 'P1 jump'), shield: act(['KeyH'], ['RT', 'LT', 'RB'], 'P1 shield'),
        p2attack: act(['Comma', 'Numpad1'], [], 'P2 attack', ['A']), p2special: act(['Period', 'Numpad2'], [], 'P2 special', ['B']),
        p2jump: act(['ShiftRight', 'Numpad0'], [], 'P2 jump', ['X', 'Y']), p2shield: act(['Slash', 'Numpad3'], [], 'P2 shield', ['RT', 'LT', 'RB']),
      },
      axes: {
        x: axis(['KeyA'], ['KeyD'], 'LX'), y: axis(['KeyW'], ['KeyS'], 'LY'),
        p2x: axis(['ArrowLeft'], ['ArrowRight'], null, 'LX'), p2y: axis(['ArrowUp'], ['ArrowDown'], null, 'LY'),
      },
      touch,
    },
    menu: { ui: true },
  },
  start: 'menu',
}

const newSave = () => ({ tour: 0, best: [], wins: 0, fights: 0, kos: 0, fighter: 'tamsin', fighter2: 'gruff', stage: 'meadow', foes: 1, extra: 0, stocks: 3, items: true, hazards: true, picks: [], track: 'stage', music: 3, chimes: {}, rush: 0 })

async function create(ctx) {
  const save = ctx.save.data
  for (const [k, v] of Object.entries(newSave())) if (save[k] === undefined) save[k] = v
  const view = createView(ctx)
  const portraits = view.portraits()
  const style = document.createElement('style'); style.textContent = CSS
  const root = el('div', 'ri')
  ctx.ui.append(style, root)
  const hud = createHud(root, portraits)
  const sound = createSound(ctx.audio)
  const music = createMusic(ctx.audio)
  music.volume(save.music)
  const veil = el('div', 'ri-veil')
  root.prepend(veil)
  const any = list => list[Math.random() * list.length | 0]

  let scattered = 0
  let match = null, brains = [], mode = 'demo', config = null, phase = 'menu', clock = 0, slow = 0, skipped = false, held = 0, veiled = null

  const level = () => ctx.difficulty.level
  ctx.difficulty.onChange(d => {
    if (match) match.assist = d.assist
    if (config) config.players.forEach((p, i) => { if (brains[i] && p.base !== undefined) brains[i].setSkill(cpuSkill(p.base)) })
  })

  /** The fight that plays behind the menus. */
  function demo() {
    const pool = [...FIGHTERS].sort(() => Math.random() - 0.5)
    mode = 'demo'; phase = 'menu'; config = null
    match = makeMatch({ stage: STAGES[Math.random() * STAGES.length | 0].id, players: [{ id: pool[0].id }, { id: pool[1].id }], stocks: 99, items: true })
    brains = [makeBrain(1.6), makeBrain(1.6)]
    for (let i = 0; i < 90; i++) step(match, match.fighters.map((f, n) => brains[n](match, f)))
    view.load(match)
    hud.hide()
    ctx.audio.intensity(1)
    music.play('menu')
  }

  function start(cfg) {
    config = cfg; mode = cfg.mode; phase = 'count'; clock = 0; slow = 0
    screens.clear()
    view.setShowcase(null)
    // Doubles of a fighter get the second colours.
    const seen = {}
    for (const p of cfg.players) { p.palette = seen[p.id] || 0; seen[p.id] = 1 }
    match = makeMatch({ stage: cfg.stage, players: cfg.players, stocks: cfg.stocks, items: cfg.items, hazards: cfg.hazards, assist: mode === 'online' ? 0 : ctx.difficulty.assist, endless: mode === 'training' || mode === 'chimes', seed: cfg.seed, targets: cfg.targets, horde: mode === 'rush' })
    scattered = 0
    brains = match.fighters.map(f => f.human ? null : mode === 'training' ? null : makeBrain(f.cpu, Math.random, cfg.players[f.i].style))
    view.load(match)
    const names = match.fighters.map((f, i) => mode === 'online' ? (i === net.mine ? 'You' : 'Friend') : mode === 'versus' && f.human ? `P${i + 1} ${f.def.name}` : cfg.players[i].name || (f.giant ? 'Giant ' : '') + (f.shade ? 'Echo of ' : '') + f.def.name)
    ctx.setControls(mode === 'versus' ? 'duel' : 'fight')
    hud.show(match, names, ctx.input.device === 'touch')
    ctx.audio.intensity(1)
    music.play(save.track === 'stage' ? cfg.round >= 9 ? 'royale' : { moon: 'duel', works: 'clock', flat: 'sunrise', triad: 'frost', wings: 'duel' }[cfg.stage] || cfg.stage : save.track === 'shuffle' ? any(TRACKS.filter(t => t.id !== music.current)).id : save.track)
    hud.announce(cfg.title || stageById(cfg.stage).name, 'Ready', 1.2)
    if (mode === 'chimes') hud.help('Ring all ten chimes with any attack. Falling only costs time.')
    else if (mode === 'rush') hud.help('Echoes fly far from a good hit. They never stop coming: count how many you scatter.')
    else if (mode !== 'versus' && mode !== 'online' && (save.fights < 3 || mode === 'training')) {
      const d = ctx.input.device
      hud.help(d === 'touch' ? 'Tap Attack for combos. Flick the stick while tapping for other moves. Up + Special saves you.' : d === 'pad' ? 'A attack, B special, X jump, triggers shield. Up + B gets you back.' : 'J attack, K special, Space jump, L shield. Up + K gets you back.')
    }
  }

  /** Stronger foes on higher difficulties, on top of each match's own level. */
  const cpuSkill = base => Math.min(3, base * (level() ? 0.6 : 0.5) + ctx.difficulty.mix([0, 1.5, 2.6]))

  /** Story lines as the screens want them: a name, a face and the words. me: the player's fighter id. */
  function spoken(lines, t, me) {
    const ally = t.foes.find(f => f.ally)
    return lines.map(([who, text]) => {
      if (who === 'n') return { name: '', face: null, text }
      const id = who === 'you' ? me : who === 'ally' ? tourFoe(ally, me) : who
      // If you play the fighter who is speaking, a second one of them says it.
      return { name: fighterById(id).name + (who === 'you' ? ' (you)' : ''), face: portraits[id + (who !== 'you' && id === me ? 1 : 0)], text: who === 'you' ? VOICE[id][text] : text }
    })
  }

  function startTour(i) {
    const t = TOUR[i], me = chosen(save.fighter)
    const cfg = {
      mode: 'tour', round: i, title: t.name, stage: t.stage, stocks: t.stocks, items: i > 0, me,
      players: [{ id: me, human: true, team: 0 }, ...t.foes.map(f => ({ id: tourFoe(f, me), name: f.id === 'self' ? 'The Hush' : null, cpu: cpuSkill(f.cpu), base: f.cpu, team: f.ally ? 0 : 1, giant: f.giant, frail: f.frail, shade: f.shade, style: f.style, stocks: t.foeStocks }))],
    }
    const act = actOf(i)
    ctx.setControls('menu')
    screens.scene({ small: `${act.name}: ${act.title}`, big: `${i + 1}. ${t.name}`, fight: true }, spoken(STORY[i].before, t, me), () => start(cfg))
  }

  /** How good the echoes in a rush are: better with every one you scatter, and with the difficulty. */
  const rushSkill = n => Math.min(3, 0.15 + n * 0.06 + ctx.difficulty.mix([0, 0.5, 1]))
  function startChallenge(kind, id) {
    const me = chosen(save.fighter)
    if (kind === 'chimes') {
      const c = courseById(id)
      return start({ mode: 'chimes', course: c.id, title: c.name, stage: c.stage, stocks: 1, items: false, hazards: true, targets: c.targets, players: [{ id: me, human: true, team: 0 }], again: () => startChallenge(kind, id) })
    }
    // Three echoes from three different classes, none of them you.
    const kinds = Object.values(CLASSES).sort(() => Math.random() - 0.5).slice(0, 3)
    const echoes = kinds.map(k => ({ id: any(k.ids.filter(x => x !== me)), cpu: rushSkill(0), team: 1, shade: true, frail: 2.4, start: 35, stocks: 999, style: any(['rush', 'wild', undefined]) }))
    start({ mode: 'rush', title: 'Echo rush', stage: any(['triad', 'flat', 'wings', 'meadow']), stocks: 2, items: true, hazards: false, players: [{ id: me, human: true, team: 0 }, ...echoes], again: () => startChallenge(kind) })
  }

  const openFighters = () => FIGHTERS.filter(f => unlocked(f, save))
  /** A saved choice, or a surprise. */
  const chosen = (id, avoid = []) => id && id !== 'random' ? id : any(openFighters().filter(f => !avoid.includes(f.id))).id

  function startFree(kind, rolls = []) {
    const players = [{ id: chosen(save.fighter), human: true }]
    if (kind === 'versus') players.push({ id: chosen(save.fighter2), human: true })
    const cpus = kind === 'versus' ? save.extra : kind === 'training' ? 1 : save.foes
    for (let i = 0; i < cpus; i++) players.push({ id: chosen(save.picks[i] && save.picks[i] !== 'random' ? save.picks[i] : rolls[i], players.map(p => p.id)), cpu: cpuSkill(0.5), base: 0.5 })
    players.forEach((p, i) => { p.team = i })
    const stage = save.stage === 'random' ? any(STAGES).id : save.stage
    // The line-up you saw is the one you get. Playing again re-rolls anything left to chance.
    start({ mode: kind, stage, stocks: kind === 'training' ? 1 : save.stocks, items: kind !== 'training' && save.items, hazards: save.hazards, players, again: () => startFree(kind) })
  }

  function finish() {
    const winner = match.winner != null ? match.fighters[match.winner] : null
    const me = match.fighters[mode === 'online' ? net.mine : 0]
    // With a friend at your side you still have to be standing at the end.
    const won = !!winner && winner.team === me.team && !(mode === 'tour' && me.out)
    let title = won ? 'You win!' : 'Knocked out', note = '', next = null, quote = null, ending = null
    if (mode === 'online' && !winner) title = 'Draw'
    if (mode === 'versus') title = winner ? `${winner.human ? 'Player ' + (winner.i + 1) : 'The computer'} wins` : 'Draw'
    const solo = mode === 'chimes' || mode === 'rush'
    save.kos += me.kos
    if (!solo) { save.fights++; if (won && mode !== 'versus') save.wins++ }
    if (mode === 'chimes') {
      const points = runPoints(match.frame), old = save.chimes[config.course] || 0
      title = `All ten in ${(match.frame / 60).toFixed(1)} seconds`; note = `${points} points. ` + (points > old ? (old ? `New best! It was ${old}.` : 'That is your first time on the board.') : `Your best is ${old}.`)
      if (points > old) save.chimes[config.course] = points
    }
    if (mode === 'rush') {
      title = `${scattered} ${scattered === 1 ? 'echo' : 'echoes'} scattered`; note = scattered > save.rush ? (save.rush ? `New best! It was ${save.rush}.` : 'That is your first time on the board.') : `Your best is ${save.rush}.`
      save.rush = Math.max(save.rush, scattered)
    }
    if (mode === 'tour') {
      const i = config.round, t = TOUR[i]
      if (won) {
        const grade = ['Fun', 'Hard', 'Brutal'][level()]
        if (['Fun', 'Hard', 'Brutal'].indexOf(save.best[i] || '') < level()) save.best[i] = grade
        if (i >= save.tour) { save.tour = i + 1; if (t.reward) note = t.reward + '!' }
        quote = spoken([STORY[i].after], t, config.me)[0]
        if (i + 1 < TOUR.length) next = i + 1
        else { title = 'The isles ring again'; note = 'You have finished the Isle Tour. Every match can be replayed, and Hard and Brutal earn more stars.'; ending = spoken(STORY[i].ending, t, config.me) }
      } else note = level() ? 'Try again, or lower the difficulty from Pause.' : 'Tip: shield, then answer. Up + Special brings you back.'
    }
    // Whoever won has the last word.
    if (!quote && winner && !solo && !(mode === 'tour' && !won)) quote = { name: (winner.shade ? 'Echo of ' : '') + winner.def.name, face: portraits[winner.def.id + winner.palette], text: VOICE[winner.def.id][1] }
    // Saved before any celebration: people close the app the moment they see they won.
    ctx.save.commit()
    phase = 'results'
    ctx.setControls('menu')
    const rows = match.fighters.filter(f => !solo || f.human).map(f => ({ name: (mode === 'online' ? (f.i === net.mine ? 'You, ' : 'Friend, ') : mode === 'versus' && f.human ? `P${f.i + 1} ` : f.human ? 'You, ' : '') + f.def.name, kos: f.kos, falls: f.falls, dealt: f.dealt }))
    const cfg = config
    ctx.audio.intensity(0.7)
    if (mode === 'online') { net.finished(); return screens.results({ title, note, next, won, rows, again: cfg.again, againLabel: 'Back to the lobby', menu: () => { net.leave(); demo(); screens.title() } }) }
    const results = () => screens.results({ title, note, next, won, rows, quote, again: cfg.again || (() => start(cfg)) })
    if (ending) screens.scene({ small: 'Isle Tour', big: 'Bare Summit' }, ending, results); else results()
  }

  function read(prefix) {
    const i = noInput(), inp = ctx.input
    i.x = inp.axis(prefix + 'x'); i.y = inp.axis(prefix + 'y')
    for (const b of BUTTONS) { i[b] = inp.down(prefix + b); i[b + 'P'] = inp.pressed(prefix + b) }
    return i
  }

  /** A press made while someone is frozen mid-hit would vanish, so hold on to it. */
  const queued = []
  function inputs() {
    return match.fighters.map((f, i) => {
      let inp
      if (f.human) {
        inp = read(mode === 'versus' && i === 1 ? 'p2' : '')
        const q = queued[i] || (queued[i] = {})
        for (const b of BUTTONS) {
          const k = b + 'P'
          if (inp[k]) q[k] = 9
          else if (q[k] > 0) { q[k]--; if (!f.hitlag && (f.state === 'idle' || f.state === 'run' || f.state === 'air')) inp[k] = true }
          if (inp[k] && !f.hitlag && (f.state === 'idle' || f.state === 'run' || f.state === 'air')) q[k] = 0
        }
      } else inp = brains[i] ? brains[i](match, f) : noInput()
      return inp
    })
  }

  /** The fight is decided: a slow look at the last blow, then the results. */
  function endFight() {
    phase = 'end'; clock = 0; slow = 0
    const w = match.fighters[match.winner]
    hud.announce(mode === 'chimes' ? 'Rung!' : 'Game!', '', 1.8)
    music.pause()
    ctx.audio.play(mode === 'rush' ? (scattered > save.rush ? 'win' : 'lose') : w && (mode === 'online' ? w.i === net.mine : w.human) ? 'win' : 'lose')
  }

  const screens = createScreens(root, {
    online: () => net.open(),
    ctx, portraits,
    showcase: (list, box) => view.setShowcase(list, box),
    stagePreview: s => view.stagePreview(s),
    startTour, startFree, startChallenge,
    preview: id => music.play(id === 'shuffle' ? any(TRACKS).id : id === 'stage' ? 'menu' : id),
    volume: i => music.volume(i),
    toTitle() { demo(); screens.title() },
  })

  const net = createOnline({
    ctx, screens, portraits, start, end: endFight,
    toTitle() { ctx.setControls('menu'); demo() },
    waiting(text) { if (text) hud.announce('Hold on', text, 600); else hud.announce('Go!', '', 0.5) },
  })

  demo()
  screens.title()
  if (net.invited) net.open() // a friend's invite link opened the game

  return {
    update(dt) {
      if (phase === 'count') {
        clock += dt
        if (clock > 1.3) { phase = 'fight'; hud.announce('Brawl!', '', 0.7); ctx.audio.play('go') }
        return
      }
      view.mark()
      if (phase === 'end') {
        // A slow-motion look at the final blow.
        clock += dt; slow++
        if (slow % (clock < 1 ? 4 : 1) === 0) { step(match, match.fighters.map(noInput)); view.events(); sound.events(match) }
        if (clock > 1.1 && match.winner != null) { const w = match.fighters[match.winner]; if (w.grounded && w.state !== 'cheer') { w.state = 'cheer'; w.t = 0 } }
        if (clock > 3) finish()
        return
      }
      if (mode === 'online' && phase === 'fight') { if (!net.step(match, inputs()[net.mine])) return }
      else step(match, phase === 'fight' ? inputs() : match.fighters.map((f, i) => brains[i] ? brains[i](match, f) : noInput()))
      view.events()
      if (phase !== 'menu' && phase !== 'results') sound.events(match)
      for (const e of match.events) {
        if (e.type === 'ko' && phase === 'fight') {
          ctx.input.rumble(match.fighters[e.f].human ? 1 : 0.5, 220)
          if (mode === 'rush' && !match.fighters[e.f].human) {
            // Every echo scattered makes the next ones sharper.
            scattered++
            brains.forEach(b => { if (b) b.setSkill(rushSkill(scattered)) })
            if (scattered % 10 === 0) hud.announce(String(scattered), 'echoes', 0.8)
          } else if (!match.over && mode !== 'chimes') hud.announce('K.O.', '', 0.8)
        }
        if (e.type === 'target' && phase === 'fight') ctx.input.rumble(0.4, 60)
        if (e.type === 'combo' && phase === 'fight') { const v = match.fighters[e.f], at = view.project(v.x, v.y + 3.1 * v.size); hud.combo(e.n, at.x, at.y) }
        if (e.type === 'hit' && phase === 'fight' && match.fighters[e.f].human) ctx.input.rumble(Math.min(1, e.speed / 25), 40 + e.speed * 3)
        // Online, only the host's device decides that the match is over.
        if (e.type === 'over' && phase === 'fight' && (mode !== 'online' || net.host)) { if (mode === 'online') net.over(match); endFight() }
      }
      if (phase === 'fight' && mode === 'training') for (const f of match.fighters) if (!f.human && f.state === 'idle' && f.t > 240) f.damage = 0
      if (phase === 'menu' && match.fighters.some(f => f.out)) demo()
    },
    render(alpha, frameDt) {
      // Behind the menus, half the frames are plenty.
      if ((phase === 'menu' || phase === 'results') && ctx.quality.level < 3 && (skipped = !skipped)) { held = frameDt; return }
      const dt = frameDt + held; held = 0
      view.render(alpha, dt, phase === 'end' && match.winner != null && clock > 1.1 ? [match.winner] : null)
      const spot = phase === 'fight' ? view.spot : null
      if (spot !== veiled) {
        veiled = spot
        if (spot != null) { const f = match.fighters[spot], p = view.project(f.x, f.y + f.size); veil.style.setProperty('--x', p.x + 'px'); veil.style.setProperty('--y', p.y + 'px') }
        veil.classList.toggle('on', spot != null && !ctx.settings.reducedMotion)
      }
      if (phase !== 'menu') hud.update(match, view, ctx, frameDt)
      if (phase === 'fight' || phase === 'count' || phase === 'end') {
        if (mode === 'chimes') { const left = match.targets.filter(t => t.alive).length; hud.counter(`${left ? left + (left === 1 ? ' chime' : ' chimes') + ' left' : 'All rung'} · ${(match.frame / 60).toFixed(1)} s`) }
        else if (mode === 'rush') hud.counter(`Echoes scattered: ${scattered}`)
      }
    },
    pause() { music.pause(); if (mode === 'online') net.hold(true) },
    resume() { if (phase !== 'end') music.resume(); if (mode === 'online') net.hold(false) },
    resize() { view.resize() },
    setQuality(q) { view.setQuality(q) },
    pauseItems() {
      if (phase !== 'fight' && phase !== 'count') return []
      const cfg = config
      const vol = (save.music + 1) % 4
      if (mode === 'online') return [{ label: 'Next track', run: () => ctx.toast(music.skip()) }, { label: 'Leave match', run: () => { net.leave(); ctx.setControls('menu'); demo() } }]
      return [{ label: 'Next track', run: () => ctx.toast(music.skip()) }, { label: `Music: ${['Off', 'Low', 'Medium', 'Full'][save.music]} (tap to change)`, run: () => { save.music = vol; music.volume(vol); ctx.save.commit(); ctx.toast('Music: ' + ['Off', 'Low', 'Medium', 'Full'][vol]) } }, { label: 'Restart match', run: () => start(cfg) }, { label: 'Quit match', run: () => { ctx.setControls('menu'); demo(); screens.title() } }]
    },
    destroy() { net.close(); music.stop(); view.destroy(); root.remove(); style.remove() },
    /** For the tests. */
    debug: { get match() { return match }, get phase() { return phase }, get mode() { return mode }, start, startTour, startChallenge, screens, net },
  }
}

export default {
  id: 'ruckus-isles',
  saveVersion: 1,
  newSave,
  describe: d => `Tour ${Math.min(d.tour, TOUR.length)}/${TOUR.length}, ${d.wins} wins, ${d.kos} knockouts`,
  controls,
  create,
}
