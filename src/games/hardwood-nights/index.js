// Hardwood Nights: five on five basketball. This file runs the menus and the match around sim.js and view.js.
import { TEAMS, teamById, roster, seeded, CALLS } from './data.js'
import { Sim, TUNING, tuning, IDLE } from './sim.js'
import { View } from './view.js'
import { createHud } from './hud.js'
import { createScreens, TRAIN_STEP, TRAIN_MAX } from './screens.js'
import { createSound } from './sound.js'
import { newSeason, nextGame, finishGame, simulate, seasonBoosts } from './season.js'
import { pending, resolve, briefing, checkGoals, headlines, awards, rivalOf } from './story.js'
import { el } from './dom.js'
import { CSS } from './style.js'

const newCareer = () => ({ games: 0, wins: 0, points: 0, threes: 0, dunks: 0, assists: 0, steals: 0, blocks: 0, perfect: 0, bestPoints: 0, bestMargin: 0, streak: 0, bestStreak: 0, titles: 0, seasons: 0, hardWins: 0 })
const newSave = () => ({ career: newCareer(), season: null, resume: null, legacy: [], quick: { home: 'beacons', away: 'forge', quarter: 2 } })

const controls = {
  sets: {
    play: {
      actions: {
        shoot: { keys: ['KeyJ', 'Space'], pad: ['X'], label: 'Shoot or block' },
        pass: { keys: ['KeyK'], pad: ['A'], label: 'Pass or switch' },
        move: { keys: ['KeyL'], pad: ['B'], label: 'Dribble move or steal' },
        turbo: { keys: ['ShiftLeft', 'ShiftRight'], pad: ['RT', 'RB'], label: 'Turbo' },
      },
      axes: {
        moveX: { neg: ['ArrowLeft', 'KeyA'], pos: ['ArrowRight', 'KeyD'], pad: 'LX', label: 'Left and right' },
        moveY: { neg: ['ArrowUp', 'KeyW'], pos: ['ArrowDown', 'KeyS'], pad: 'LY', label: 'Up and down' },
      },
      touch: {
        left: { type: 'stick', x: 'moveX', y: 'moveY' },
        right: [
          { action: 'shoot', label: 'Shoot', size: 'l' },
          { action: 'pass', label: 'Pass' },
          { action: 'move', label: 'Moves' },
          { action: 'turbo', label: 'Turbo', size: 's' },
        ],
      },
    },
    menu: { ui: true },
  },
  start: 'menu',
}

async function create(ctx) {
  const style = document.createElement('style'); style.textContent = CSS
  const root = el('div.hn-root')
  ctx.ui.append(style, root)

  const save = ctx.save.data
  for (const [k, v] of Object.entries(newSave())) if (save[k] === undefined) save[k] = v
  for (const [k, v] of Object.entries(newCareer())) if (save.career[k] === undefined) save.career[k] = v

  const view = new View(ctx)
  const hud = createHud(root)
  const sound = createSound(ctx.audio)

  let sim = null, match = null      // the game in progress
  let mode = 'menu'                 // menu | game
  let five = [], fiveTeam = ''
  let seasonPick = { team: save.quick.home, rounds: 1, quarter: save.quick.quarter }
  let trainee = null
  let held = false                  // shoot was down when play started: wait for it to be let go
  let restIn = 0, bounce = {}, squeak = 0, lastTick = 0, excite = 0
  // The last few seconds of play, kept for replays: copies of what the view needs of each player and the ball.
  const TAPE = 200, KEPT = ['team', 'def', 'x', 'z', 'y', 'vx', 'vz', 'face', 'act', 't', 'dur', 'style', 'hand', 'from', 'released', 'handsUp']
  const BALL = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'state', 'holder', 'target', 'perfect']
  const tape = Array.from({ length: TAPE }, () => ({ players: Array.from({ length: 10 }, () => ({})), ball: {}, live: true, possession: 0 }))
  let head = 0, taped = 0, replay = null, replayIn = 0, replayRim = null, lastReplay = -99
  const badge = el('div.hn-replay', 'REPLAY', el('small', 'any button skips'))
  badge.hidden = true
  root.append(badge)

  function record() {
    const f = tape[head], list = sim.onCourt()
    head = (head + 1) % TAPE; taped = Math.min(TAPE, taped + 1)
    for (let i = 0; i < 10; i++) { const p = list[i], c = f.players[i]; c.src = p; for (const k of KEPT) c[k] = p[k] }
    for (const k of BALL) f.ball[k] = sim.ball[k]
    f.live = sim.phase !== 'tip'; f.possession = sim.possession
  }

  /** Shows the last couple of seconds again at half speed from beside the basket. */
  function startReplay() {
    const frames = Math.min(taped, 126)
    if (frames < 60) return
    replay = { at: taped - frames, frame: null, rim: replayRim, k: 0, fresh: true, age: 0 }
    lastReplay = sim.time
    badge.hidden = false
    hud.show(false)
    stepReplay(0)
  }

  function stepReplay(dt) {
    replay.age += dt
    replay.at += dt * 60 * 0.5
    const i = Math.min(taped - 1, Math.floor(replay.at))
    replay.frame = tape[(head - taped + i + TAPE * 2) % TAPE]
    replay.k = Math.min(1, replay.age / 4)
    const skip = replay.age > 0.4 && (ctx.input.pressed('shoot') || ctx.input.pressed('pass') || ctx.input.pressed('move'))
    if (replay.at >= taped - 1 || skip) { replay = null; badge.hidden = true; hud.show(mode === 'game'); held = true }
  }
  const hintsSeen = { offence: 0, defence: 0 }

  const screens = createScreens(root, {
    sound: n => ctx.audio.play(n),
    device: () => ctx.input.device,
    go: name => go(name),
    resume: () => resume(),
    exit: () => ctx.exit(),
  })

  /** The arena behind the menus, with one team's starting five waiting on the floor. */
  function lineUp(teamId) {
    if (fiveTeam === teamId) return
    fiveTeam = teamId
    const team = teamById(teamId)
    view.setMatch(team, TEAMS.find(t => t.id !== teamId))
    view.resize(ctx.view)
    five = roster(teamId, save.season && save.season.team === teamId ? save.season.boosts : null).slice(0, 5).map((def, i) => ({
      def, team: 0, x: 0.6 + i * 1.5, z: 2.6 - (i % 2) * 1.3, y: 0, vx: 0, vz: 0, face: Math.PI / 2 + (i - 2) * 0.12, act: null, t: 0, dur: 1,
    }))
    view.arena.paint([0, 0], '1st', '0:00')
  }

  // ---- menus
  function toMenu() {
    mode = 'menu'; sim = null; match = null; replay = null; replayIn = 0; badge.hidden = true
    ctx.setControls('menu')
    hud.show(false)
    sound.crowd(0.02); sound.menuMusic(true)
    fiveTeam = ''
    lineUp(save.season ? save.season.team : save.quick.home)
  }

  function go(name) {
    if (name === 'title') { lineUp(save.season ? save.season.team : save.quick.home); return screens.title(save) }
    if (name === 'help') return screens.help(() => go('title'))
    if (name === 'quick') {
      return screens.quick(save.quick, change => {
        Object.assign(save.quick, change)
        if (save.quick.away === save.quick.home) save.quick.away = TEAMS.find(t => t.id !== save.quick.home).id
        lineUp(save.quick.home)
      }, () => guard(() => startMatch({ mode: 'quick', home: save.quick.home, away: save.quick.away, quarter: save.quick.quarter })), () => go('title'))
    }
    if (name === 'season') {
      if (!save.season) {
        lineUp(seasonPick.team)
        return screens.newSeason(seasonPick, change => { Object.assign(seasonPick, change); lineUp(seasonPick.team) }, () => {
          save.season = newSeason(seasonPick.team, seasonPick.rounds)
          save.quick.quarter = seasonPick.quarter
          ctx.save.commit()
          go('season')
        }, () => go('title'))
      }
      const s = save.season
      upgrade(s)
      lineUp(s.team)
      // The story comes first: anything said in the locker room since the last visit.
      const scene = pending(s)
      if (scene) {
        return screens.scene(scene, choice => {
          resolve(s, scene, choice)
          ctx.save.commit()
          if (choice) { ctx.audio.play('coin'); fiveTeam = ''; screens.reply(scene, choice, () => go('season')) } else go('season')
        })
      }
      return screens.season(s, save.quick.quarter, {
        rival: rivalOf(s.team),
        honours: save.legacy.length ? () => screens.honours(save.legacy, () => go('season')) : null,
        play: () => guard(() => {
          const [home, away] = nextGame(s), b = briefing(s, save.quick.quarter)
          screens.briefing(b, {
            // You always attack left to right; "home" decides whose building it is.
            play: () => startMatch({ mode: 'season', home: s.team, away: home === s.team ? away : home, quarter: save.quick.quarter, away_game: home !== s.team, goals: b.goals, title: b.rival ? 'RIVALRY NIGHT' : s.phase === 'final' ? 'THE FINAL' : s.phase === 'semi' ? 'SEMI-FINAL' : '' }),
            back: () => go('season'),
          })
        }),
        length: m => { save.quick.quarter = m; go('season') },
        sim: () => guard(() => {
          const [a, b] = nextGame(s)
          let [x, y] = simulate(a, b, seeded(Date.now() % 100000), seasonBoosts(s))
          if (a !== s.team) [x, y] = [y, x]
          finishGame(s, [x, y])
          after(s)
          ctx.toast(`Final score ${x} to ${y}`)
          ctx.save.commit()
          go('season')
        }),
        train: () => go('training'),
        leaders: () => screens.leaders(s, () => go('season')),
        another: () => {
          const next = newSeason(s.team, s.rounds)
          next.boosts = s.boosts; next.points = s.points; next.year = (s.year || 1) + 1
          next.titles = (s.titles || 0) + (s.champion === s.team ? 1 : 0)
          next.before = s.champion === s.team ? 'champion' : s.made || 'league'
          save.season = next
          ctx.save.commit()
          go('season')
        },
        quit: () => confirm('End this season?', 'Your table and training are cleared. Career records stay.', () => { save.season = null; if (save.resume && save.resume.mode === 'season') save.resume = null; ctx.save.commit(); go('title') }, () => go('season')),
        back: () => go('title'),
      })
    }
    if (name === 'training') {
      const s = save.season
      return screens.training(s, trainee, id => { trainee = id; go('training') }, (id, key) => {
        const boost = s.boosts[id] || (s.boosts[id] = {})
        if (s.points < 1 || (boost[key] || 0) >= TRAIN_MAX) return
        boost[key] = (boost[key] || 0) + TRAIN_STEP
        s.points--
        ctx.audio.play('coin')
        ctx.save.commit()
        go('training')
      }, () => go('season'))
    }
  }

  function confirm(title, body, yes, no) {
    screens.clear()
    const box = el('div.hn-screen.hit', el('h2', title), el('p', body))
    const b = (label, run) => { const e = el('button.hit', label); e.type = 'button'; e.onclick = () => { box.remove(); ctx.audio.play('click'); run() }; return e }
    const cancel = b('Cancel', no)
    box.append(el('div.hn-row', cancel, b('Yes', yes)))
    root.append(box)
    if (ctx.input.device !== 'touch') cancel.focus()
  }

  /** Starting something new would throw away an unfinished game. */
  function guard(run) {
    if (!save.resume) return run()
    confirm('Leave your unfinished game?', 'It will be thrown away.', () => { save.resume = null; ctx.save.commit(); run() }, () => go('title'))
  }

  // ---- the match
  function tune() {
    const d = ctx.difficulty
    // The shell's blend updates by itself when the difficulty is changed during a game.
    if (d.mix) return d.mix(TUNING)
    return tuning(d.level / 2)
  }

  function makeSim({ home, away, quarter, mode: kind }) {
    const boosts = kind === 'season' && save.season ? seasonBoosts(save.season) : null
    const teams = [home, away].map(id => ({ ...teamById(id), roster: roster(id, boosts) }))
    return new Sim({ teams, quarterSec: quarter * 60, tune: tune(), human: 0 })
  }

  function startMatch(setup, snap) {
    screens.clear()
    match = setup
    fiveTeam = ''
    const arenaTeam = setup.away_game ? teamById(setup.away) : teamById(setup.home)
    sim = makeSim(setup)
    taped = 0; replay = null; replayIn = 0; badge.hidden = true
    view.setMatch(teamById(setup.home), teamById(setup.away))
    if (arenaTeam.id !== setup.home) view.setVenue(arenaTeam)
    view.resize(ctx.view)
    hud.teams(sim.teams[0], sim.teams[1])
    if (snap) sim.restore(snap)
    play()
    if (sim.phase === 'break') rest()
    else hud.big(snap ? 'PLAY ON' : setup.title || 'TIP OFF', arenaTeam.arena)
  }

  function play() {
    mode = 'game'
    screens.clear()
    ctx.setControls('play')
    sound.menuMusic(false)
    hud.show(true)
    held = true
  }

  function resume() {
    const r = save.resume
    if (!r) return go('title')
    startMatch(r, r.snap)
  }

  const keep = () => { if (sim && sim.phase !== 'over' && sim.phase !== 'tip') save.resume = { mode: match.mode, home: match.home, away: match.away, quarter: match.quarter, away_game: !!match.away_game, goals: match.goals || null, title: match.title || '', snap: sim.snapshot() } }
  const goalsNow = () => match && match.mode === 'season' && match.goals && save.season ? checkGoals(match.goals, sim, save.season) : []

  function rest() {
    mode = 'menu'
    ctx.setControls('menu')
    hud.show(false)
    keep(); ctx.save.commit()
    screens.rest(sim, sim.teams, {
      goals: goalsNow(),
      next: () => { sim.nextQuarter(); play() },
      subs: () => subs(rest),
      quit: () => { keep(); ctx.save.commit(); toMenu(); go('title') },
    })
  }

  function subs(done) {
    const state = { pick: null, on: false }
    const draw = () => screens.subs(sim, 0, state, {
      pick: (p, onCourt) => {
        if (!state.pick || state.on === onCourt) { state.pick = state.pick === p ? null : p; state.on = onCourt } else {
          sim.requestSub(state.on ? state.pick : p, state.on ? p : state.pick)
          state.pick = null
        }
        draw()
      },
      auto: () => { sim.autoSub = !sim.autoSub; draw() },
      done,
    })
    mode = 'menu'
    ctx.setControls('menu')
    hud.show(false)
    draw()
  }

  /** A season saved before the story existed: fill in what the story reads, without replaying its opening. */
  function upgrade(s) {
    if (s.beats) return
    s.beats = { 'y1:open': 1, [`y${s.year || 1}:open`]: 1 }
    s.year = s.year || 1
    s.played = s.phase === 'league' ? s.week : s.week + (s.phase === 'final' ? 1 : 0)
    s.news = []
    if (!s.champion && s.playoffs && s.playoffs.games.some(g => g.includes(s.team))) s.made = s.phase
  }

  /** After every season game, played or skipped: the papers, and at the end the honours. Titles are counted once. */
  function after(s, box) {
    upgrade(s)
    s.news = headlines(s, s.results || [], box).concat(s.news || []).slice(0, 8)
    if (s.champion && !s.counted) {
      s.counted = true
      save.career.seasons++
      if (s.champion === s.team) save.career.titles++
      s.awards = awards(s)
      save.legacy.push({ year: s.year || 1, team: s.team, record: s.awards.record, finish: s.awards.finish, mvp: s.awards.teamMvp ? s.awards.teamMvp.name : '' })
      if (save.legacy.length > 40) save.legacy.shift()
    }
  }

  function finish() {
    const c = save.career, mine = sim.score[0], theirs = sim.score[1], won = mine > theirs
    const sum = k => sim.all[0].reduce((n, p) => n + p.stats[k], 0)
    c.games++; c.points += mine
    c.threes += sum('tpm'); c.assists += sum('ast'); c.steals += sum('stl'); c.blocks += sum('blk')
    c.bestPoints = Math.max(c.bestPoints, ...sim.all[0].map(p => p.stats.pts))
    if (won) {
      c.wins++; c.streak++
      c.bestMargin = Math.max(c.bestMargin, mine - theirs)
      c.bestStreak = Math.max(c.bestStreak, c.streak)
      if (ctx.difficulty.level > 0) c.hardWins++
    } else c.streak = 0
    let note = '', goals = []
    const s = save.season
    if (match.mode === 'season' && s) {
      const before = s.points, box = sim.all[0].filter(p => p.stats.sec > 0).map(p => ({ id: p.def.id, ...p.stats }))
      goals = goalsNow()
      finishGame(s, [mine, theirs], box)
      s.points += goals.filter(g => g.done).length
      after(s, box)
      note = s.champion === s.team ? 'You are the Northline champions!' : `You earned ${s.points - before} training point${s.points - before > 1 ? 's' : ''}${s.last && s.last.rival && won ? ', one of them for beating your rivals' : ''}.`
    }
    save.resume = null
    ctx.save.commit()
    mode = 'menu'
    ctx.setControls('menu')
    hud.show(false)
    ctx.audio.play(won ? 'win' : 'lose')
    const next = match.mode
    screens.result(sim, sim.teams, note, () => { toMenu(); go(next === 'season' && save.season ? 'season' : 'title') }, goals)
  }

  // ---- what the game sounds and reads like
  const line = (kind, p) => {
    const list = CALLS[kind], text = list[Math.floor(Math.random() * list.length)]
    hud.say(text.replace('%s', p ? p.def.last : '').replace('%t', p ? sim.teams[p.team].name : ''))
  }
  const pan = p => Math.max(-0.7, Math.min(0.7, (p.x - view.cam.x) / 10))

  function hear(e) {
    view.event(e, sim)
    const p = e.p, mine = p && p.team === 0
    switch (e.type) {
      case 'switch': ctx.audio.play('click'); break
      case 'jump': sound.squeak(pan(p)); break
      case 'fake': sound.squeak(pan(p)); break
      case 'alley': excite = 1; hud.big('ALLEY-OOP!', `${p.def.first} ${p.def.last}`, sim.teams[p.team].main); break
      case 'stumble': if (!mine) { hud.say(`${p.def.last} is left stumbling!`); excite = Math.max(excite, 0.7) } break
      case 'dribble': sound.dribble(pan(p)); break
      case 'bounce': sound.dribble(0); break
      case 'whistle': sound.whistle(); break
      case 'catch': sound.catch(); break
      case 'move': sound.squeak(pan(p)); sound.squeak(pan(p)); break
      case 'land': if (Math.random() < 0.4) sound.squeak(pan(p)); break
      case 'rim': sound.rim(Math.min(1.3, e.speed / 4)); break
      case 'glass': sound.dribble(0); break
      case 'hot': hud.big('HEATING UP', `${p.def.first} ${p.def.last}`, sim.teams[p.team].main); line('hot', p); excite = Math.max(excite, mine ? 0.8 : 0.3); break
      case 'airball': line('airball', p); break
      case 'screen': if (mine) line('screen', p); else if (sim.controlled === e.on) hud.say(`Screen coming from ${p.def.last}!`); break
      case 'score': {
        excite = mine ? 1 : 0.4
        // The best of it gets shown again: your dunks, and anything on the buzzer.
        if (save.quick.replays !== false && ((mine && e.kind === 'dunk') || e.buzzer) && sim.time - lastReplay > 20) { replayIn = 0.55; replayRim = { x: sim.ball.x > 0 ? 12.42 : -12.42 } }
        if (e.kind === 'dunk') { sound.slam(); hud.big('SLAM!', `${p.def.first} ${p.def.last}`, sim.teams[p.team].main); line(e.andOne ? 'andone' : 'dunk', p) }
        else {
          sound.swish()
          if (e.buzzer) { hud.big('BUZZER BEATER!', '', sim.teams[p.team].main); line('buzzer', p) }
          else if (e.points === 3) { hud.big('THREE!', `${p.def.first} ${p.def.last}`, sim.teams[p.team].main); line('three', p) }
          else line(e.andOne ? 'andone' : e.rattle ? 'rattle' : e.kind === 'layup' ? 'layup' : e.perfect ? 'swish' : 'bucket', p)
        }
        if (mine) { sound.organ([392, 494, 587, 784]); if (e.kind === 'dunk') { save.career.dunks++; ctx.input.rumble(0.9, 200) } if (e.perfect) save.career.perfect++ }
        break
      }
      case 'shot': if (e.perfect && mine) sound.green(); break
      case 'miss': if (Math.random() < 0.6) line('miss', p); break
      case 'block': sound.block(); hud.big('BLOCKED!', `${p.def.first} ${p.def.last}`, sim.teams[p.team].main); line('block', p); excite = 0.8; if (mine) ctx.input.rumble(0.7, 120); break
      case 'steal': sound.catch(); line('steal', p); excite = mine ? 0.7 : 0.3; if (mine) { hud.big('STEAL!', '', sim.teams[0].main); ctx.input.rumble(0.4, 80) } break
      case 'foul': sound.whistle(); line('foul', p); break
      case 'fouledout': ctx.toast(`${p.def.last} has fouled out`); break
      case 'clock': sound.buzzer(); line('clock', p); break
      case 'oob': sound.whistle(); line('oob'); break
      case 'run': if (CALLS.run) hud.say(CALLS.run[0].replace('%t', sim.teams[e.team].name)); break
      case 'sub': if (e.inP.team === 0) hud.say(`${e.inP.def.last} in for ${e.outP.def.last}`); break
      case 'horn': sound.buzzer(); break
      case 'final': sound.buzzer(); break
      case 'ftmade': sound.swish(); break
    }
  }

  function hints(s) {
    if (s.phase === 'ft') return s.ft.p.team === 0 && s.ft.stage === 'set' ? 'Free throw: hold Shoot, let go in the green' : ''
    if (s.phase !== 'live' || ctx.input.device !== 'touch' && ctx.input.device !== 'keys') return ''
    const keys = ctx.input.device === 'keys'
    if (s.possession === 0) return hintsSeen.offence < 40 ? (keys ? 'J hold to shoot, tap to fake · K pass, hold to lob · L with a direction for moves' : 'Hold Shoot, tap to fake · Moves follows the stick · hold Pass to lob') : ''
    return hintsSeen.defence < 40 ? (keys ? 'Defence: J block (hold for hands up), K switch to the blue ring, L steal' : 'Block: hold for hands up · Switch takes the blue ring · Steal from the ball side') : ''
  }

  function inputs() {
    const i = ctx.input
    const down = i.down('shoot')
    if (held && !down) held = false
    return {
      x: i.axis('moveX'), z: i.axis('moveY'), turbo: i.down('turbo'),
      shootDown: down && !held, shootPressed: i.pressed('shoot') && !held, pass: i.pressed('pass'), passDown: i.down('pass'), move: i.pressed('move'),
    }
  }

  function passHint(input) {
    const p = sim.controlled
    const ours = sim.ball.holder && sim.ball.holder.team === 0
    view.passHint = p && sim.ball.holder === p && sim.phase === 'live' ? sim.passTarget(p, input) : null
    view.switchHint = p && sim.phase === 'live' && !ours && sim.possession === 1 ? sim.switchTarget(input) : null
  }

  // The touch buttons say what they will do right now. The shell draws them, in the order of the control set.
  const LABELS = { offence: ['Shoot', 'Pass', 'Moves', 'Turbo'], layup: ['Shoot', 'Pass', 'Euro', 'Turbo'], defence: ['Block', 'Switch', 'Steal', 'Turbo'], loose: ['Jump', 'Switch', 'Steal', 'Turbo'] }
  function relabel() {
    if (mode !== 'game' || !sim) return
    const h = sim.ball.holder, p = sim.controlled
    const set = h ? (h.team !== 0 ? LABELS.defence : h.act === 'layup' ? LABELS.layup : LABELS.offence)
      : sim.ball.state === 'loose' ? LABELS.loose : sim.possession === 0 ? LABELS.offence : LABELS.defence
    const buttons = ctx.ui.parentElement ? ctx.ui.parentElement.querySelectorAll('.touch .tbtn') : []
    buttons.forEach((b, i) => { if (set[i] && b.textContent !== set[i]) b.textContent = set[i] })
  }

  toMenu()
  screens.title(save)

  return {
    update(dt) {
      if (mode !== 'game' || !sim) return
      if (replay) return stepReplay(dt)
      const input = sim.human == null ? IDLE : inputs()
      // Difficulty can be changed from the pause screen.
      if (!ctx.difficulty.mix) sim.tune = tune()
      sim.step(dt, input)
      passHint(input)
      relabel()
      if (sim.phase === 'live') hintsSeen[sim.possession === 0 ? 'offence' : 'defence'] += dt
      for (const e of sim.events.splice(0)) hear(e)
      record()
      if (replayIn > 0) { replayIn -= dt; if (replayIn <= 0) startReplay() }
      // Sneakers on hard changes of direction.
      squeak -= dt
      const c = sim.controlled
      if (c && squeak <= 0 && c.want && c.y === 0 && Math.hypot(c.vx, c.vz) > 3 && c.vx * c.want.x + c.vz * c.want.z < 0.4) { sound.squeak(pan(c)); squeak = 0.3 }
      const sc = Math.ceil(sim.shotClock)
      if (sim.phase === 'live' && sim.possession === 0 && sc <= 4 && sc > 0 && sc !== lastTick) { sound.tick(); lastTick = sc }
      if (sim.phase === 'over' || sim.phase === 'break') {
        restIn = restIn || 2.2
        restIn -= dt
        if (restIn <= 0) { restIn = 0; sim.phase === 'over' ? finish() : rest() }
      }
    },
    render(alpha, dt) {
      const playing = mode === 'game'
      view.render(sim, playing ? alpha : 0, dt, { menu: !sim, five, replay: playing ? replay : null })
      if (!sim) return
      if (playing) {
        excite = Math.max(0, excite - dt * 0.5)
        const close = sim.quarter >= 4 && sim.clock < 30 && Math.abs(sim.score[0] - sim.score[1]) < 5 ? 0.04 : 0
        sound.crowd(0.035 + close + excite * 0.14)
        if (!replay) hud.update(sim, view, ctx.view, dt, hints)
      }
      const stamp = `${sim.score[0]}-${sim.score[1]}-${sim.quarter}-${Math.ceil(sim.clock)}`
      if (stamp !== bounce.stamp) {
        bounce.stamp = stamp
        const s = Math.ceil(sim.clock)
        view.arena.paint(sim.score, sim.quarter > 4 ? 'OT' : `Q${sim.quarter}`, `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`)
      }
    },
    resize(v) { view.resize(v) },
    setQuality(q) { view.setQuality(q) },
    pause() { sound.crowd(0) },
    beforeSave() { if (sim && match) keep() },
    pauseItems() {
      if (mode !== 'game' || !sim) return []
      return [
        { label: save.quick.replays === false ? 'Replays: off' : 'Replays: on', run: () => { save.quick.replays = save.quick.replays === false; ctx.save.commit() } },
        { label: 'Substitutions', run: () => subs(play) },
        { label: 'Finish later', run: () => { keep(); ctx.save.commit(); toMenu(); go('title') } },
        { label: 'Give up this game', run: () => { save.resume = null; save.career.streak = 0; if (match.mode === 'season' && save.season) { finishGame(save.season, [0, 20]); after(save.season) } ctx.save.commit(); const m = match.mode; toMenu(); go(m === 'season' && save.season ? 'season' : 'title') } },
      ]
    },
    destroy() { sound.destroy(); view.dispose(); root.remove(); style.remove() },
    debug: () => ({ sim, view, mode, screens, startMatch }),
  }
}

export default {
  id: 'hardwood-nights',
  saveVersion: 1,
  newSave,
  describe(d) {
    const c = d.career || {}, s = d.season
    return s ? `${teamById(s.team).name}, ${s.champion ? 'season over' : s.phase === 'league' ? `week ${s.week + 1}` : 'playoffs'}, ${c.wins || 0} wins` : `${c.wins || 0} wins from ${c.games || 0} games`
  },
  controls,
  create,
}
