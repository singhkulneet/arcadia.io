// Lamplight Fives: five-a-side football in a cage. This file runs the menus and the match around sim.js and view.js.
import { TEAMS, teamById, fullName, squad, CALLS, BOOST_STEP, BOOST_MAX } from './data.js'
import { Sim, TUNING, tuning, IDLE, PITCH } from './sim.js'
import { View } from './view.js'
import { createHud } from './hud.js'
import { createScreens } from './screens.js'
import { createSound } from './sound.js'
import { newSeason, nextGame, finishGame, simulate, newCup, cupNext, cupFinish, ROUNDS } from './season.js'
import { el } from './dom.js'
import { CSS } from './style.js'
import { seeded } from './data.js'
import { nightOf, NIGHT_NAMES, GRIP } from './night.js'
import { ensure, preview, report, review, chapter, OBJECTIVES } from './story.js'

const newCareer = () => ({ games: 0, wins: 0, goals: 0, tackles: 0, clean: 0, bestMargin: 0, bestGoals: 0, streak: 0, bestStreak: 0, titles: 0, cups: 0, hardWins: 0, hatTricks: 0, longGoals: 0, lateGoals: 0, headers: 0, volleys: 0, curlers: 0, skills: 0, targets: 0, derbies: 0 })
const newSave = () => ({ career: newCareer(), season: null, cup: null, resume: null, quick: { home: 'lamplighters', away: 'herons', half: 2 }, points: 0, boosts: {}, club: 'lamplighters', history: [] })

const controls = {
  sets: {
    play: {
      actions: {
        shoot: { keys: ['KeyJ', 'Space'], pad: ['X', 'B'], label: 'Shoot (hold) or tackle' },
        pass: { keys: ['KeyK'], pad: ['A'], label: 'Pass (hold to loft it) or switch player' },
        sprint: { keys: ['ShiftLeft', 'ShiftRight', 'KeyL'], pad: ['RT', 'RB'], label: 'Sprint' },
        skill: { keys: ['KeyI', 'KeyE'], pad: ['Y', 'LB'], label: 'Skill move, or send a team mate to press' },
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
          { action: 'sprint', label: 'Sprint' },
          { action: 'skill', label: 'Skill', size: 's' },
        ],
      },
    },
    menu: { ui: true },
  },
  start: 'menu',
}

async function create(ctx) {
  const style = document.createElement('style'); style.textContent = CSS
  const root = el('div.lf-root')
  ctx.ui.append(style, root)

  const save = ctx.save.data
  for (const [k, v] of Object.entries(newSave())) if (save[k] === undefined) save[k] = v
  for (const [k, v] of Object.entries(newCareer())) if (save.career[k] === undefined) save.career[k] = v
  if (!TEAMS.some(t => t.id === save.club)) save.club = TEAMS[0].id

  const view = new View(ctx)
  const hud = createHud(root)
  const sound = createSound(ctx.audio)

  let sim = null, match = null      // the game in progress
  let mode = 'menu'                 // menu | game
  let five = [], fiveTeam = ''
  let pick = save.club
  let endIn = 0, excite = 0, lastTick = 0, chantIn = 8, painted = ''
  const seen = { attack: 0, defend: 0 }

  const screens = createScreens(root, { sound: n => ctx.audio.play(n), device: () => ctx.input.device })

  /** The ground behind the menus, with one club's five waiting on the pitch. */
  function lineUp(teamId) {
    if (fiveTeam === teamId) return
    fiveTeam = teamId
    const team = teamById(teamId)
    view.setMatch(team, TEAMS.find(t => t.id !== teamId), team)
    view.resize(ctx.view)
    five = squad(teamId, save.boosts).map((def, i) => ({ def, team: 0, role: def.role, x: 0.4 + i * 1.05, z: -(i % 2) * 0.8, px: 0, pz: 0, vx: 0, vz: 0, face: Math.PI / 2 + (i - 2) * 0.1, act: null, t: 0, dur: 1, charge: 0, stun: 0 }))
    view.ground.paint([team, team], ['', ''], team.ground, '')
  }

  // ---- menus
  function toMenu() {
    mode = 'menu'; sim = null; match = null
    ctx.setControls('menu')
    hud.show(false)
    sound.crowd(0.015); sound.menuMusic(true)
    fiveTeam = ''
    lineUp(save.club)
  }
  const setClub = id => { save.club = id; lineUp(id) }

  function go(name) {
    if (name === 'title') {
      lineUp(save.club)
      return screens.title(save, { resume, quick: () => go('quick'), league: () => go('league'), cup: () => go('cup'), squad: () => go('squad'), help: () => screens.help(ctx.input.device, () => go('title')), exit: () => ctx.exit() })
    }
    if (name === 'quick') {
      const q = save.quick
      lineUp(q.home)
      return screens.quick(q, save.boosts, change => {
        Object.assign(q, change)
        if (q.away === q.home) q.away = TEAMS.find(t => t.id !== q.home && (change.home ? true : t.id !== change.away)).id
        save.club = q.home
        go('quick')
      }, () => guard(() => startMatch({ mode: 'quick', home: q.home, away: q.away, half: q.half, host: q.home })), () => go('title'))
    }
    if (name === 'league') {
      const s = save.season
      if (!s) {
        lineUp(pick)
        return screens.pickClub('League season', 'Eleven matches, one against every other club. Most points wins the Lamplight League.', pick, save.boosts, id => { pick = id; go('league') }, () => {
          save.season = newSeason(pick); ensure(save.season); setClub(pick); ctx.save.commit(); go('league')
        }, () => go('title'))
      }
      lineUp(s.team)
      ensure(s)
      const pv = preview(s)
      return screens.league(s, save.quick.half, {
        tale: pv, verdict: pv ? null : review(s),
        story: () => screens.story(s, save.history, () => go('league')),
        play: () => guard(() => { const [home, away] = nextGame(s); startMatch({ mode: 'league', home: s.team, away: home === s.team ? away : home, half: save.quick.half, host: home, goal: pv.goal, special: 0, assists: 0, late: false }) }),
        length: m => { save.quick.half = m; go('league') },
        sim: () => guard(() => {
          const [a, b] = nextGame(s)
          let [x, y] = simulate(a, b, seeded(Date.now() % 100000), save.boosts)
          if (a !== s.team) [x, y] = [y, x]
          const opp = a === s.team ? b : a
          finishGame(s, [x, y], save.boosts)
          report(s, { mine: x, theirs: y, opp, played: false, scorers: [] }); award()
          ctx.toast(`Final score ${x} to ${y}`); ctx.save.commit(); go('league')
        }),
        squad: () => go('squad'),
        another: () => { const next = newSeason(s.team); next.year = s.year + 1; ensure(next, { place: review(s).place }); save.season = next; ctx.save.commit(); go('league') },
        quit: () => screens.confirm('Start again with another club?', 'This league table is cleared. Career records and training stay.', () => { save.season = null; dropResume('league'); ctx.save.commit(); go('league') }, () => go('league')),
        back: () => go('title'),
      })
    }
    if (name === 'cup') {
      const c = save.cup
      if (!c) {
        lineUp(pick)
        return screens.pickClub('The Copper Kettle', 'A knockout cup for all twelve clubs. Lose once and you are out.', pick, save.boosts, id => { pick = id; go('cup') }, () => {
          save.cup = newCup(pick); setClub(pick); ctx.save.commit(); go('cup')
        }, () => go('title'))
      }
      lineUp(c.team)
      return screens.cup(c, save.quick.half, {
        play: () => guard(() => { const t = cupNext(c); startMatch({ mode: 'cup', home: c.team, away: t[0] === c.team ? t[1] : t[0], half: save.quick.half, host: t[0], decide: true }) }),
        length: m => { save.quick.half = m; go('cup') },
        squad: () => go('squad'),
        another: () => { save.cup = newCup(c.team); ctx.save.commit(); go('cup') },
        quit: () => { save.cup = null; dropResume('cup'); ctx.save.commit(); go('cup') },
        back: () => go('title'),
      })
    }
    if (name === 'squad') {
      lineUp(save.club)
      return screens.squad(save.club, save.boosts, save.points, (id, key) => {
        const b = save.boosts[id] || (save.boosts[id] = {})
        if (save.points < 1 || (b[key] || 0) >= BOOST_MAX) return
        b[key] = (b[key] || 0) + BOOST_STEP; save.points--
        ctx.audio.play('coin'); ctx.save.commit()
        fiveTeam = ''; go('squad')
      }, id => { setClub(id); go('squad') }, () => go('title'))
    }
  }

  const dropResume = kind => { if (save.resume && save.resume.mode === kind) save.resume = null }
  /** Starting something new would throw away an unfinished match. */
  function guard(run) {
    if (!save.resume) return run()
    screens.confirm('Leave your unfinished match?', 'It will be thrown away.', () => { save.resume = null; ctx.save.commit(); run() }, () => go('title'))
  }

  // ---- the match
  const tune = () => ctx.difficulty.mix ? ctx.difficulty.mix(TUNING) : tuning(ctx.difficulty.level)

  function startMatch(setup, snap) {
    screens.clear()
    match = setup
    fiveTeam = ''
    const teams = [setup.home, setup.away].map((id, i) => ({ ...teamById(id), squad: squad(id, i === 0 ? save.boosts : null) }))
    sim = new Sim({ teams, halfSec: setup.half * 60, tune: tune(), human: 0, decide: !!setup.decide, kick: setup.host === setup.home ? 0 : 1, grip: GRIP[nightOf(teamById(setup.host))] })
    view.setMatch(teamById(setup.home), teamById(setup.away), teamById(setup.host))
    view.resize(ctx.view)
    hud.teams(sim.teams[0], sim.teams[1])
    if (snap) sim.restore(snap)
    sim.events.length = 0
    painted = ''; tape = []; replay = null; replayAt = 0; view.replay = 0; hud.replay(false)
    play()
    hud.big(snap ? 'PLAY ON' : 'KICK OFF', `${teamById(setup.host).ground} · ${NIGHT_NAMES[nightOf(teamById(setup.host))]}`)
    view.sweep = snap ? 0 : 1.5
    say('kickoff', null, sim.teams[sim.side])
    sound.whistle()
  }

  function play() {
    mode = 'game'
    screens.clear()
    ctx.setControls('play')
    sound.menuMusic(false)
    hud.show(true)
  }

  function resume() {
    const r = save.resume
    if (!r) return go('title')
    startMatch(r, r.snap)
  }

  const keep = () => { stopReplay(); if (sim && match && sim.phase !== 'over') save.resume = { ...match, snap: sim.snapshot() } }
  const quitToMenu = () => { keep(); ctx.save.commit(); toMenu(); go('title') }

  function halftime() {
    mode = 'menu'
    ctx.setControls('menu')
    hud.show(false)
    keep(); ctx.save.commit()
    screens.halftime(sim, match.goal ? `Tonight's target: ${OBJECTIVES[match.goal].text.toLowerCase()}` : '', { next: () => { sim.nextHalf(); play(); hud.big('SECOND HALF'); sound.whistle() }, quit: quitToMenu })
  }

  /** Titles are counted once, when they are decided. */
  function award() {
    const s = save.season, c = save.cup
    if (s && s.champion && !s.counted) {
      s.counted = true; if (s.champion === s.team) save.career.titles++
      // The season goes into the club's history.
      save.history.push(chapter(s)); if (save.history.length > 10) save.history.shift()
    }
    if (c && c.winner && !c.counted) { c.counted = true; if (c.winner === c.team) save.career.cups++ }
  }

  function finish(givenUp) {
    stopReplay()
    const c = save.career, mine = givenUp ? 0 : sim.score[0], theirs = givenUp ? Math.max(3, sim.score[1]) : sim.score[1], won = mine > theirs
    c.games++; c.goals += sim.score[0]; c.tackles += sim.stats[0].tackles
    c.bestGoals = Math.max(c.bestGoals, sim.score[0])
    if (theirs === 0 && !givenUp) c.clean++
    if (sim.all[0].some(p => p.stats.goals >= 3)) c.hatTricks++
    if (won) {
      c.wins++; c.streak++
      c.bestMargin = Math.max(c.bestMargin, mine - theirs); c.bestStreak = Math.max(c.bestStreak, c.streak)
      if (ctx.difficulty.level > 0) c.hardWins++
    } else c.streak = 0
    let note = '', earned = match.mode === 'quick' ? (won ? 1 : 0) : won ? 3 : mine === theirs ? 2 : 1
    if (givenUp) earned = 0
    if (match.mode === 'league' && save.season) {
      finishGame(save.season, [mine, theirs], save.boosts)
      const rep = report(save.season, { mine, theirs, opp: match.away, goal: match.goal, played: !givenUp, tackles: sim.stats[0].tackles, special: match.special, assists: match.assists, late: !!match.late && won,
        scorers: sim.goals.filter(g => g.team === 0 && !g.own).map(g => g.name.split('-')[0]) })
      award()
      earned += rep.bonus
      if (rep.done) c.targets++
      if (won && match.away === save.season.story.rival) c.derbies++
      note = `${rep.head}. ${rep.best ? rep.best + '. ' : ''}`
      if (match.goal && !givenUp) note += rep.done ? `Target met: ${rep.goalText.toLowerCase()}. ` : `Target missed: ${rep.goalText.toLowerCase()}. `
      if (save.season.champion) note += save.season.champion === save.season.team ? 'You are champions of the Lamplight League! ' : 'The season is over. '
    } else if (match.mode === 'cup' && save.cup) {
      const round = ROUNDS[save.cup.round]
      cupFinish(save.cup, [mine, theirs], save.boosts); award()
      note = save.cup.winner === save.cup.team ? 'You lift the Copper Kettle! ' : save.cup.out ? `Out in the ${round.toLowerCase()}. ` : `Through to the ${ROUNDS[save.cup.round].toLowerCase()}. `
    }
    save.points += earned
    if (earned) note += `You earned ${earned} training point${earned > 1 ? 's' : ''}.`
    save.resume = null
    ctx.save.commit()
    const after = match.mode
    if (givenUp) { toMenu(); return go(after === 'quick' ? 'title' : after) }
    mode = 'menu'
    ctx.setControls('menu')
    hud.show(false)
    ctx.audio.play(won ? 'win' : mine === theirs ? 'confirm' : 'lose')
    screens.result(sim, note, () => { toMenu(); go(after === 'quick' ? 'title' : after) })
  }

  // ---- what the match sounds and reads like
  function say(kind, p, team) {
    const list = CALLS[kind]
    if (!list) return
    hud.say(list[Math.floor(Math.random() * list.length)].replace('%s', p ? p.def.last.split('-')[0] : '').replace('%t', team ? team.name : ''))
  }
  const pan = p => Math.max(-0.7, Math.min(0.7, (p.x - view.cam.x) / 14))

  function hear(e) {
    view.event(e, sim)
    const p = e.p, mine = p && p.team === 0
    switch (e.type) {
      case 'kick': e.kind === 'shot' ? sound.kick(1, pan(p)) : sound.kick(Math.min(0.6, e.speed / 30), pan(p)); if (e.kind === 'shot' && mine) ctx.input.rumble(0.3, 60); break
      case 'take': sound.touch(pan(p)); if (e.turned && e.from && Math.random() < 0.15) say('press', null, sim.teams[p.team]); break
      case 'bounce': sound.bounce(e.speed); break
      case 'wall': sound.boards(e.speed); if (e.speed > 12 && Math.random() < 0.4) say('wall'); break
      case 'wide': sound.fence(); sound.groan(); say('wide', p); excite = Math.max(excite, 0.3); break
      case 'post': sound.post(); sound.groan(); say('post'); hud.big('OFF THE POST!', '', '#ffffff'); excite = 0.7; ctx.input.rumble(0.5, 100); break
      case 'slide': sound.slide(pan(p)); break
      case 'skill': sound.touch(pan(p)); break
      case 'beat': say('beat', p); excite = Math.max(excite, 0.35); if (mine) { save.career.skills++; ctx.input.rumble(0.3, 60) } break
      case 'first': say(e.head ? 'header' : 'volley', p); excite = Math.max(excite, 0.4); break
      case 'tackle': ctx.audio.play('hit', { volume: 0.5 }); if (Math.random() < 0.6) say('tackle', p); if (mine) { save.career; ctx.input.rumble(0.4, 80) } excite = Math.max(excite, mine ? 0.4 : 0.2); break
      case 'block': ctx.audio.play('hit', { volume: 0.4 }); say('block', p); break
      case 'save':
        if (!e.shot) { if (e.caught) sound.gloves(); break }
        sound.gloves(); say(e.caught ? 'catch' : 'save', p); excite = Math.max(excite, 0.6)
        if (!e.caught || mine) hud.big(e.caught ? 'HELD!' : 'SAVED!', `${p.def.first} ${p.def.last}`, sim.teams[p.team].main)
        break
      case 'foul': sound.whistle(); say('foul', p); hud.big('FREE KICK', '', '#ffffff'); break
      case 'penalty': sound.whistle(true); say('penalty', p); hud.big('PENALTY!', '', '#ffffff'); excite = 0.8; break
      case 'whistle': break
      case 'kickoff': if (sim.time > 1) sound.whistle(); break
      case 'half': sound.whistle(true); say('half'); break
      case 'sudden': sound.whistle(true); say('sudden'); hud.big('NEXT GOAL WINS', 'The keepers are tiring', '#ffc94d'); break
      case 'final': sound.whistle(true); say('full'); break
      case 'goal': {
        const t = sim.teams[e.team]
        sound.net(); excite = 1
        if (e.team === 0) { sound.roar(); sound.chant([294, 370, 440, 587]); ctx.input.rumble(0.9, 260) } else sound.groan()
        hud.big(e.own ? 'OWN GOAL' : e.first === 'header' ? 'HEADER!' : e.first === 'volley' ? 'VOLLEY!' : 'GOAL!', e.own ? t.name : `${p.def.first} ${p.def.last}${e.assist ? ` · from ${e.assist.def.last.split('-')[0]}` : ''}`, t.main)
        say(e.own ? 'own' : e.late ? 'late' : e.first === 'header' ? 'headed' : e.first === 'volley' ? 'volleyed' : e.dist > 11 ? 'long' : e.curl ? 'curled' : e.dist < 3.5 ? 'tap' : 'goal', p)
        if (e.team === 0 && !e.own) { const c = save.career; if (e.dist > 11) c.longGoals++; if (e.late) c.lateGoals++; if (e.first === 'header') c.headers++; if (e.first === 'volley') c.volleys++; if (e.curl) c.curlers++ }
        if (e.team === 0 && !e.own && match) { if (e.first || e.curl) match.special = (match.special || 0) + 1; if (e.assist) match.assists = (match.assists || 0) + 1; if (e.late) match.late = true }
        replayAt = 1.7
        break
      }
    }
  }

  function hints(s) {
    if (s.phase !== 'live') return ''
    const d = ctx.input.device, keys = d === 'keys', pad = d === 'pad', def = defending(s)
    // Keys and pads have no button to rename, so the line stays up and changes with the ball.
    if (keys) return def ? 'J Tackle · K Switch player · I Press · Shift Sprint' : 'J Shoot (hold) · K Pass (hold to loft) · I Skill · Shift Sprint'
    if (pad) return def ? 'X Tackle · A Switch player · Y Press · RT Sprint' : 'X Shoot (hold) · A Pass (hold to loft) · Y Skill · RT Sprint'
    if (!def) return seen.attack < 22 ? 'Tap Pass, or hold it to loft the ball. Hold Shoot for power' : seen.attack < 40 ? 'Skill steps past a tackle. A short, soft shot curls' : ''
    return seen.defend < 22 ? 'Defending: Tackle slides in, Switch takes the nearest player' : seen.defend < 36 ? 'Hold Press and a team mate goes in as well' : ''
  }

  // The touch buttons are named for what they do right now: Shoot and Pass with the ball, Tackle and Switch without it.
  const NAMES = { attack: ['Shoot', 'Pass', 'Sprint', 'Skill'], defend: ['Tackle', 'Switch', 'Sprint', 'Press'] }
  let pads = [], padsNamed = ''
  function nameButtons(defending) {
    if (pads.length !== 4 || !pads[0].isConnected) { pads = [...(ctx.canvas.parentNode || document).querySelectorAll('.tbtn')]; padsNamed = '' }
    const key = defending ? 'defend' : 'attack'
    if (pads.length !== 4 || padsNamed === key) return
    padsNamed = key
    pads.forEach((b, i) => { b.textContent = NAMES[key][i] })
  }
  const defending = s => !(s.ball.owner ? s.ball.owner.team === 0 : s.side === 0)

  // ---- the goal again, slowly, from another seat
  const TAPE = 150, KEEP = ['x', 'z', 'vx', 'vz', 'face', 'act', 't', 'dur', 'charge', 'stun', 'diveDir', 'diveY', 'kickPow']
  let tape = [], tapeSkip = 0, replay = null, replayAt = 0
  function record() {
    if ((tapeSkip ^= 1)) return
    const b = sim.ball
    tape.push({ ps: sim.players.map(p => KEEP.map(k => p[k])), ball: [b.x, b.y, b.z, b.vx, b.vz], owner: b.owner })
    if (tape.length > TAPE) tape.shift()
  }
  const put = (f, g, k) => {
    sim.players.forEach((p, i) => {
      const a = f.ps[i], c = g.ps[i]
      KEEP.forEach((key, n) => { p[key] = typeof a[n] === 'number' && typeof c[n] === 'number' && key !== 'face' && key !== 't' ? a[n] + (c[n] - a[n]) * k : a[n] })
      let turn = c[4] - a[4]
      while (turn > Math.PI) turn -= 2 * Math.PI
      while (turn < -Math.PI) turn += 2 * Math.PI
      p.face = a[4] + turn * k
      p.px = p.x; p.pz = p.z
    })
    const b = sim.ball, u = f.ball, v = g.ball
    b.x = b.px = u[0] + (v[0] - u[0]) * k; b.y = b.py = u[1] + (v[1] - u[1]) * k; b.z = b.pz = u[2] + (v[2] - u[2]) * k; b.vx = u[3]; b.vz = u[4]; b.owner = f.owner
  }
  function startReplay() {
    if (tape.length < 40 || ctx.settings.reducedMotion) return
    const b = sim.ball
    replay = { frames: tape.slice(-126), at: 0, real: sim.players.map(p => KEEP.map(k => p[k])), ball: [b.x, b.y, b.z, b.vx, b.vz, b.owner] }
    tape = []
    hud.replay(true); view.replay = sim.lastGoal === 0 ? 1 : -1; view.cut = -2
  }
  function stopReplay() {
    if (!replay) return
    sim.players.forEach((p, i) => { KEEP.forEach((key, n) => { p[key] = replay.real[i][n] }); p.px = p.x; p.pz = p.z })
    const b = sim.ball, u = replay.ball
    b.x = b.px = u[0]; b.y = b.py = u[1]; b.z = b.pz = u[2]; b.vx = u[3]; b.vz = u[4]; b.owner = u[5]
    replay = null; hud.replay(false); view.replay = 0; view.cut = -2
  }
  /** One step of the replay: slower still as the ball goes in. */
  function runReplay(dt) {
    const i = ctx.input, n = replay.frames.length - 1
    if (i.pressed('shoot') || i.pressed('pass') || i.pressed('skill') || i.pressed('sprint')) return stopReplay()
    replay.at += dt * 30 * (replay.at > n - 50 && replay.at < n - 20 ? 0.3 : 0.6)
    if (replay.at >= n) return stopReplay()
    const at = Math.floor(replay.at)
    put(replay.frames[at], replay.frames[at + 1], replay.at - at)
  }

  const input = { x: 0, z: 0, sprint: false, pass: false, shoot: false, skill: false }
  function inputs() {
    const i = ctx.input
    input.x = i.axis('moveX'); input.z = i.axis('moveY'); input.sprint = i.down('sprint'); input.pass = i.down('pass'); input.shoot = i.down('shoot'); input.skill = i.down('skill')
    return input
  }

  toMenu()
  go('title')

  return {
    update(dt) {
      if (mode !== 'game' || !sim) return
      if (replay) return runReplay(dt)
      if (replayAt > 0 && sim.phase === 'goal' && (replayAt -= dt) <= 0) return startReplay()
      const inp = sim.human == null ? IDLE : inputs()
      if (!ctx.difficulty.mix) sim.tune = tune()
      sim.step(dt, inp)
      const c = sim.ctl
      view.passHint = c && sim.ball.owner === c && sim.phase === 'live' ? sim.passTarget(c, inp.x, inp.z) : null
      if (sim.phase === 'live') seen[sim.side === 0 ? 'attack' : 'defend'] += dt
      nameButtons(sim.phase === 'live' && defending(sim))
      for (const e of sim.events.splice(0)) hear(e)
      if (sim.phase === 'live' || sim.phase === 'goal') record()
      // The last seconds tick, and the home end sings now and then.
      const left = Math.ceil(sim.clock)
      if (sim.phase === 'live' && !sim.sudden && sim.half === 2 && left <= 5 && left > 0 && left !== lastTick) { sound.tick(); lastTick = left }
      if (sim.phase === 'live' && (chantIn -= dt) <= 0) { chantIn = 14 + Math.random() * 14; sound.chant(Math.random() < 0.5 ? [294, 294, 349, 294, 440] : [392, 349, 294, 349, 392]); excite = Math.max(excite, 0.25) }
      if (sim.phase === 'over' || sim.phase === 'half') {
        endIn = endIn || 1.8
        endIn -= dt
        if (endIn <= 0) { endIn = 0; sim.phase === 'over' ? finish() : halftime() }
      }
    },
    render(alpha, dt) {
      const playing = mode === 'game'
      view.render(sim, playing ? alpha : 1, dt, { five })
      if (!sim) return
      if (playing) {
        excite = Math.max(0, excite - dt * 0.4)
        const close = sim.half === 2 && sim.clock < 30 && Math.abs(sim.score[0] - sim.score[1]) < 2 ? 0.03 : 0
        const near = Math.max(0, (Math.abs(sim.ball.x) - PITCH.L * 0.45) / PITCH.L) * 0.05
        sound.crowd(0.03 + close + near + excite * 0.13)
        view.excite = Math.max(view.excite, excite * 0.6)
        hud.update(sim, view, ctx.view, dt, replay ? '' : hints(sim), !!replay)
      }
      const stamp = `${sim.score[0]}-${sim.score[1]}-${Math.ceil(sim.clock)}-${sim.sudden}`
      if (stamp !== painted) {
        painted = stamp
        const s = Math.ceil(sim.clock)
        view.ground.paint(sim.teams, sim.score, sim.sudden ? 'NEXT GOAL WINS' : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, sim.sudden ? '' : sim.half === 1 ? '1ST' : '2ND')
      }
    },
    resize(v) { view.resize(v) },
    setQuality(q) { view.setQuality(q); painted = '' },
    pause() { sound.crowd(0) },
    beforeSave() { if (sim && match && mode === 'game') keep() },
    pauseItems() {
      if (mode !== 'game' || !sim) return []
      return [
        { label: 'Finish later', run: quitToMenu },
        { label: 'Give up this match', run: () => finish(true) },
      ]
    },
    destroy() { sound.destroy(); view.dispose(); root.remove(); style.remove() },
    gate: { phase: () => mode !== 'game' || !sim ? 'menu' : sim.phase === 'over' ? 'over' : 'play' },
    debug: () => ({ sim, view, mode, screens, startMatch, save }),
  }
}

export default {
  id: 'lamplight-fives',
  saveVersion: 1,
  newSave,
  describe(d) {
    const c = d.career || {}, s = d.season
    return s && !s.champion ? `${teamById(s.team).name}, league week ${s.week + 1}, ${c.wins || 0} wins` : `${c.wins || 0} wins from ${c.games || 0} matches`
  },
  controls,
  create,
}
