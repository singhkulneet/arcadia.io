// Crown Yards: the flow of a game. The football itself is in sim.js, the rulebook in rules.js.
import * as THREE from 'three'
import { createRenderer, applyView } from '../../core/gfx.js'
import { h } from '../../shell/dom.js'
import { teamOf, TEAMS, PLAYS, DEFENSES, LETTERS, TARGETS, HALF_W, roster } from './data.js'
import { makeFootball, makeFx, makeTape } from './fx.js'
import { callOf } from './calls.js'
import { Play, SKILL } from './sim.js'
import * as R from './rules.js'
import { makeSquads } from './players.js'
import { makeStadium } from './stadium.js'
import { makeSound, ANTHEM } from './sound.js'
import * as S from './screens.js'
import * as T from './story.js'
import { CSS } from './style.js'

const move = { moveX: { neg: ['ArrowLeft', 'KeyA'], pos: ['ArrowRight', 'KeyD'], pad: 'LX' }, moveY: { neg: ['ArrowUp', 'KeyW'], pos: ['ArrowDown', 'KeyS'], pad: 'LY' } }
const stick = { type: 'stick', x: 'moveX', y: 'moveY' }
const sprint = { keys: ['ShiftLeft', 'ShiftRight'], pad: ['RT'], label: 'Sprint' }
const THROW_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'], THROW_ALT = ['KeyJ', 'KeyK', 'KeyL', 'KeyI', 'KeyU'], THROW_PAD = ['A', 'B', 'X', 'Y', 'RB']
const throws = Object.fromEntries(LETTERS.map((l, i) => ['t' + i, { keys: [THROW_KEYS[i], THROW_ALT[i]], pad: [THROW_PAD[i]], label: `Pass to ${l} (hold to fire it)` }]))

const controls = {
  sets: {
    menu: { ui: true },
    pre: { touches: true, actions: { snap: { keys: ['Space', 'Enter'], pad: ['A'], label: 'Snap' }, again: { keys: ['KeyR', 'Backspace'], pad: ['B'], label: 'Change play' } }, touch: { right: [{ action: 'snap', label: 'Snap', size: 'l' }, { action: 'again', label: 'Plays' }] } },
    preD: { actions: { change: { keys: ['KeyQ', 'Tab'], pad: ['Y', 'LB'], label: 'Change defender' } }, touch: { right: [{ action: 'change', label: 'Swap', size: 'l' }] } },
    wait: {}, // nothing to press: a kick in the air, or the whistle has gone
    replay: { touches: true, actions: { skip: { keys: ['Space', 'Enter', 'KeyR'], pad: ['A', 'B'], label: 'Skip the replay' } }, touch: { right: [{ action: 'skip', label: 'Skip', size: 'l' }] } },
    pass: { touches: true, axes: move, actions: { ...throws, away: { keys: ['KeyT', 'Space'], pad: ['LB'], label: 'Throw it away' } },
      touch: { left: stick, right: [...LETTERS.map((l, i) => ({ action: 't' + i, label: l, size: 's' })), { action: 'away', label: 'Toss', size: 's' }] } },
    run: { axes: move, actions: { sprint: { ...sprint, pad: ['RT', 'A'] }, juke: { keys: ['Space', 'KeyJ'], pad: ['X'], label: 'Juke' }, arm: { keys: ['KeyE', 'KeyL'], pad: ['Y', 'LB'], label: 'Stiff arm' }, dive: { keys: ['KeyK'], pad: ['B'], label: 'Dive' } },
      touch: { left: stick, right: [{ action: 'juke', label: 'Juke', size: 'l' }, { action: 'sprint', label: 'Sprint' }, { action: 'arm', label: 'Stiff arm' }, { action: 'dive', label: 'Dive' }] } },
    chase: { axes: move, actions: { grab: { keys: ['Space', 'KeyJ'], pad: ['X', 'A'], label: 'Jump for the catch' }, sprint: { ...sprint, pad: ['RT'] } }, touch: { left: stick, right: [{ action: 'grab', label: 'Catch', size: 'l' }, { action: 'sprint', label: 'Sprint' }] } },
    defend: { axes: move, actions: { sprint: { ...sprint, pad: ['RT', 'A'] }, dive: { keys: ['Space', 'KeyK'], pad: ['X', 'B'], label: 'Tackle, or swat a pass' }, change: { keys: ['KeyQ', 'Tab'], pad: ['Y', 'LB'], label: 'Change defender' } },
      touch: { left: stick, right: [{ action: 'dive', label: 'Tackle', size: 'l' }, { action: 'sprint', label: 'Sprint' }, { action: 'change', label: 'Swap' }] } },
    kick: { touches: true, actions: { kick: { keys: ['Space', 'Enter'], pad: ['A'], label: 'Kick' } }, touch: { right: [{ action: 'kick', label: 'Kick', size: 'l' }] } },
  },
  start: 'menu',
}

const GRIP = { snow: 0.84, rain: 0.88 }
const SKY_WORDS = { day: 'a clear afternoon', dusk: 'a golden evening', night: 'under the lights', snow: 'snow falling', rain: 'steady rain' }
const windText = w => !w ? 'No wind' : `Wind ${Math.abs(w)} mph ${w > 0 ? '→' : '←'}`

const fresh = () => ({ stats: { games: 0, wins: 0, points: 0, tds: 0, passYds: 0, rushYds: 0, takeaways: 0, fgs: 0, longFg: 0, margin: 0, titles: 0, shutouts: 0 }, prefs: { team: 'ott', rival: 'fox', len: 120 }, season: null, match: null, career: null })

export default {
  id: 'crown-yards',
  saveVersion: 1,
  newSave: fresh,
  migrate: d => ({ ...fresh(), ...d }),
  describe: d => d.season && !d.season.done ? `${teamOf(d.season.team).name}, ${S.weekName(d.season)}` : `${d.stats.wins} wins, ${d.stats.titles} titles`,
  controls,
  async create(ctx) {
    const data = ctx.save.data
    const base = fresh()
    for (const k in base) if (data[k] === undefined) data[k] = base[k]
    data.stats = { ...base.stats, ...data.stats }

    const renderer = createRenderer(ctx)
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(42, 1, 0.5, 400)
    const stadium = makeStadium(scene, renderer, ctx.quality.level)
    const squads = makeSquads(scene, ctx.quality.level)
    const sound = makeSound(ctx.audio)
    const style = h('style', CSS)
    const hud = S.hud()
    const tags = LETTERS.map(l => h('div.cy-tag', { hidden: true }, l))
    ctx.ui.append(style, ...tags, ...hud.els)

    const ball3 = makeFootball(), football = ball3.mesh
    scene.add(football)
    const fx = makeFx(scene, ctx.quality.level)
    const tape = makeTape(6)
    const badge = h('div.cy-replay', { hidden: true }, 'Replay')
    ctx.ui.append(badge)
    // Three officials: one on each sideline and one behind the offense. They are scenery and never touch the play.
    const refs = [0, 1, 2].map(i => ({ x: i === 0 ? -28 : i === 1 ? 28 : -5, y: 40, px: 0, py: 40, vx: 0, vy: 0, face: 0, state: 'run', t: 0, phase: i * 2, role: 'REF', team: 2, i: 22 + i, signal: false }))
    function moveRefs(dt) {
      if (!play) return
      // Kept ahead of the ball as the camera sees it, so they are in the picture: two on the sidelines, one deep in the middle.
      const b = play.ball, d = play.o.user === 'def' ? -1 : 1, lim = y => Math.max(-8, Math.min(108, y))
      const deep = d > 0 ? Math.max(play.los + 24, b.y + 15) : Math.min(play.los - 16, b.y - 15)
      const spots = [[-HALF_W - 1.6, lim(b.y + 9 * d)], [HALF_W + 1.6, lim(b.y + 14 * d)], [-5, lim(deep)]]
      refs.forEach((q, i) => {
        q.px = q.x; q.py = q.y
        let wx = (spots[i][0] - q.x) * 3, wy = (spots[i][1] - q.y) * 3
        const w = Math.hypot(wx, wy)
        if (w > 6.5) { wx *= 6.5 / w; wy *= 6.5 / w }
        if (w < 0.4) wx = wy = 0
        q.vx += (wx - q.vx) * Math.min(1, dt * 6); q.vy += (wy - q.vy) * Math.min(1, dt * 6)
        q.x += q.vx * dt; q.y += q.vy * dt
        const sp = Math.hypot(q.vx, q.vy)
        q.phase += sp * dt * 1.9
        const want = sp > 1.5 ? Math.atan2(q.vx, q.vy) : Math.atan2(b.x - q.x, b.y - q.y)
        q.face += Math.atan2(Math.sin(want - q.face), Math.cos(want - q.face)) * Math.min(1, dt * 8)
        q.signal = signal
      })
    }
    const holdsOf = q => play.ball.holder === q && q.state === 'run' && (q.i !== 0 || q.team !== 0 || play.thrown)
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.82, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd45c', transparent: true, opacity: 0.95, depthWrite: false }))
    const target = new THREE.Mesh(ring.geometry, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.7, depthWrite: false }))
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.5, 2.4, 4).rotateX(-Math.PI / 2).translate(0, 0, -3), new THREE.MeshBasicMaterial({ color: '#ffd45c' }))
    scene.add(ring, target, arrow)

    // Difficulty may arrive as a live blend of the three rows; keep the object, don't copy it.
    const skill = ctx.difficulty.mix ? ctx.difficulty.mix(SKILL) : SKILL[ctx.difficulty.level]

    let view = ctx.view, state = 'menu', timer = 0, time = 0, excite = 0, layer = null
    const tabs = { off: 'short', def: 'zone' }
    let hinting = false
    let match = null, play = null, offCall = null, defCall = null, lastOff = PLAYS[2], flip = false
    let held = null, kick = null, flight = null, meter = null, cheer = null, twoPoint = false, weather = 'day', shake = 0
    let replay = null, replayDue = false, signal = false
    const eye = new THREE.Vector3(0, 9, 14), look = new THREE.Vector3(0, 0, -20), want = new THREE.Vector3(), wantLook = new THREE.Vector3()
    const proj = new THREE.Vector3()

    const close = () => { if (layer) { layer.remove(); layer = null } }
    /** The side as it takes the field: in a career the person's club has its upgrades and this week's plan. */
    const club = i => i === 0 && match && match.season && data.career ? T.fielded(match.teams[0], data.career, match.plan) : teamOf(match.teams[i])
    // Drawn inside the game, not as a layer over it, so the pause button still takes taps on every screen.
    function show(node) {
      close()
      layer = node
      ctx.ui.append(node)
      ctx.setControls('menu')
      const first = node.querySelector('[data-first]')
      if (first) first.focus({ preventScroll: true })
    }
    const click = () => ctx.audio.play('click')
    const save = () => ctx.save.commit()

    // ---- menus
    function dressIdle(a, b) {
      weather = 'dusk'
      fx.ground(false); fx.stop()
      stadium.setup(teamOf(a), weather)
      squads.dress(teamOf(a), teamOf(b), true)
      play = new Play({ los: 50, off: PLAYS[3], def: { id: 'cover', rush: 0, man: false, deep: 2 }, user: null, offTeam: teamOf(a), defTeam: teamOf(b) })
      stadium.lines(50, null)
    }
    function title() {
      state = 'menu'; match = null; meter = drop(meter); kick = flight = null
      hud.banner(''); hud.hint(''); sound.quiet(); ctx.audio.song(ANTHEM); ctx.audio.intensity(1)
      dressIdle(data.prefs.team, data.prefs.rival)
      show(S.titleScreen({
        save: data, trust: data.career ? T.trustName(data.career.trust) : '', onExit: () => ctx.exit(),
        onQuick: resume => { click(); resume ? begin(structuredClone(data.match)) : setup(false) },
        onSeason: () => { click(); data.season ? season() : setup(true) },
      }))
    }
    function setup(isSeason) {
      const prefs = data.prefs
      show(S.setupScreen({
        prefs, season: isSeason, sound: () => { click(); dressIdle(prefs.team, isSeason ? TEAMS.find(t => t.id !== prefs.team).id : prefs.rival) },
        onBack: () => title(),
        onStart: () => {
          ctx.audio.play('confirm')
          if (isSeason) { data.career = T.newCareer(); data.season = T.ensure(R.newSeason(prefs.team, prefs.len), data.career); if (data.match && data.match.season) data.match = null; save(); season() }
          else { begin(R.newMatch({ home: prefs.team, away: prefs.rival, quarter: prefs.len })) }
        },
      }))
    }
    function season() {
      const s = data.season
      if (!data.career) data.career = T.newCareer()
      const career = data.career
      T.ensure(s, career)
      if (s.done && !s.closed) { s.summary = T.closeSeason(s, career); save() }
      show(S.seasonScreen({
        season: s, career, onBack: () => title(), onNew: () => setup(true),
        onNext: () => { click(); offseason() },
        onPlay: () => {
          click()
          if (data.match && data.match.season) return begin(structuredClone(data.match))
          briefing()
        },
      }))
    }
    /** Before each career game: the week's story, the owner's ask and the game plan. */
    function briefing() {
      const s = data.season, career = data.career
      const draw = () => show(S.briefScreen({
        brief: T.brief(s, career), season: s, career,
        onPlan: k => { s.plan = k; click(); draw(); const b = layer.querySelector(`[data-k="${k}"]`); if (b) b.focus({ preventScroll: true }) },
        onBack: () => season(),
        onPlay: () => {
          ctx.audio.play('confirm')
          const g = R.myGame(s), rival = g.a === s.team ? g.b : g.a
          const m = R.newMatch({ home: s.team, away: rival, quarter: s.quarter, season: true, playoff: s.week >= 7 })
          m.plan = s.plan; m.tds = 0
          save(); begin(m)
        },
      }))
      draw()
    }
    /** Between seasons: spend what the year earned, then go again with the same club. */
    function offseason() {
      const s = data.season, career = data.career
      const draw = () => show(S.offseasonScreen({
        career, team: T.fielded(s.team, career), summary: s.summary,
        onPick: k => { if (T.upgrade(career, s.team, k)) { ctx.audio.play('power'); save() } draw() },
        onBack: () => season(),
        onGo: () => {
          ctx.audio.play('confirm')
          career.year++; career.points = 0
          data.season = T.ensure(R.newSeason(s.team, s.quarter), career)
          save(); season()
        },
      }))
      draw()
    }

    // ---- a game
    function begin(m) {
      match = m
      close()
      ctx.audio.song(null)
      if (!m.weather) {
        m.weather = !m.season ? ['day', 'dusk', 'night', 'snow', 'rain', 'day'][Math.floor(Math.random() * 6)] : m.playoff ? 'night' : ['day', 'day', 'dusk', 'night', 'rain', 'dusk', 'snow'][data.season.week % 7]
        m.wind = Math.round((Math.random() * 2 - 1) * (m.weather === 'snow' ? 14 : m.weather === 'rain' ? 12 : 8))
      }
      weather = m.weather
      fx.ground(weather === 'snow'); fx.stop()
      stadium.setup(teamOf(m.teams[0]), weather)
      hud.banner(`${teamOf(m.teams[1]).name} at ${teamOf(m.teams[0]).name}`, m.season && data.season ? `${S.weekName(data.season).replace(/^./, c => c.toUpperCase())}, ${SKY_WORDS[weather] || 'kickoff'}. ${windText(m.wind)}` : `${windText(m.wind)}, ${SKY_WORDS[weather] || 'kickoff'}`)
      play = null
      state = 'pause'; timer = 1.6; ctx.setControls('wait')
    }

    function keep() { data.match = structuredClone(match); save() }

    /** Decides what happens next after anything that stops play. */
    function next() {
      hud.banner(''); hud.hint(''); cheer = null; twoPoint = false; signal = false; replayDue = false
      for (const t of tags) t.hidden = true
      if (match.clock <= 0 && match.phase !== 'try') {
        const what = R.endQuarter(match)
        if (what === 'final') return final()
        if (what) {
          sound.horn()
          hud.banner({ quarter: `Quarter ${match.q}`, half: 'Halftime', overtime: 'Overtime: next score wins' }[what], `${teamOf(match.teams[0]).name} ${match.score[0]}, ${teamOf(match.teams[1]).name} ${match.score[1]}`)
          keep(); state = 'pause'; timer = 2.4; ctx.setControls('wait')
          return
        }
      }
      keep()
      if (match.phase === 'kickoff') return lineKick('kickoff', match.kicker)
      if (match.phase === 'try') {
        if (match.poss === 0) return call('try')
        const behind = match.score[0] - match.score[1]
        if (match.q >= 4 && behind === 2) { twoPoint = true; match.ball = 98; return call('def') }
        return lineKick('pat', 1)
      }
      if (match.poss === 0) return call('off')
      const choice = R.cpuOffense(match)
      if (choice === 'fg' || choice === 'punt') return lineKick(choice, 1)
      offCall = choice
      call('def')
    }

    /** The playbook over a lined-up field. */
    function call(side) {
      state = 'call'
      meter = drop(meter)
      const los = match.phase === 'try' ? 98 : match.ball
      if (side === 'def' && match.phase === 'try') offCall = R.cpuOffense({ ...match, down: 1, toGo: 2 })
      lineUp(side === 'def' ? offCall : lastOff, { id: 'cover', rush: 0, man: false, deep: 2 }, side === 'def' ? 'def' : 'off', los)
      const canTimeout = !!(match.runoff && match.timeouts[0] && match.phase === 'play' && match.clock > 0)
      const which = side === 'def' ? 'def' : 'off'
      // The coach's pick is marked and its tab opens first; any play can still be called.
      const [so, sd] = R.suggest(side === 'try' ? { ...match, down: 1, toGo: 2, ball: 98 } : match)
      const tip = which === 'def' ? DEFENSES.find(d => d.id === sd) : PLAYS.find(q => q.id === so)
      if (tip) tabs[which] = tip.group
      const book = () => show(S.playbook({
        match, side, flip, tab: tabs[which], canTimeout: canTimeout && !!match.runoff, tip: tip && tip.id, canKneel: side === 'off' && R.canKneel(match),
        onKneel: () => { click(); close(); const out = R.kneel(match); sound.whistle(); settle(out.text, `${roster(match.teams[0]).off[0].name} lets the clock run`, 1.5) },
        onTab: id => { tabs[which] = id; click(); book(); const t = layer.querySelector(`[data-tab="${id}"]`); if (t) t.focus({ preventScroll: true }) },
        onFlip: () => { flip = !flip; click(); book() },
        onTimeout: () => { if (R.callTimeout(match)) { sound.whistle(); keep(); book() } },
        onKick: kind => { click(); close(); if (match.phase !== 'try') match.phase = 'play'; lineKick(kind, 0) },
        onPlay: p => {
          click(); close()
          if (side === 'try') { twoPoint = true; match.ball = 98 }
          if (side === 'def') { defCall = p; preSnap('def') }
          else { offCall = lastOff = p; defCall = R.cpuDefense(match, ctx.difficulty.level); preSnap('off') }
        },
      }))
      book()
    }

    function lineUp(off, def, user, los, returning) {
      const offense = club(match.poss), defense = club(1 - match.poss)
      squads.dress(offense, defense, match.poss === 0)
      play = new Play({ los, off, def, user, toGo: match.toGo, flip: flip && match.poss === 0 || match.poss === 1 && Math.random() < 0.5, level: ctx.difficulty.level, skill, offTeam: offense, defTeam: defense, grip: GRIP[weather] })
      stadium.lines(los, match.phase === 'play' ? los + match.toGo : null)
    }

    function preSnap(user) {
      state = 'presnap'
      lineUp(offCall, defCall, user, match.phase === 'try' || twoPoint ? 98 : match.ball)
      if (user === 'off') {
        ctx.setControls('pre')
        hud.hint(ctx.input.device === 'touch' ? `${offCall.name}. Tap Snap when ready.` : `${offCall.name}. ${ctx.input.hint('snap')} to snap, ${ctx.input.hint('again')} to change.`)
      } else {
        timer = 2.2
        ctx.setControls('preD')
        hud.hint(ctx.input.device === 'touch' ? 'You control the ringed defender. Swap picks another.' : `You control the ringed defender. ${ctx.input.hint('change')} picks another.`)
      }
    }

    function snap() {
      state = 'live'
      held = null
      tape.clear()
      play.snap()
      sound.snap()
      const passing = play.user === 'off' && offCall.type === 'pass'
      hinting = passing
      ctx.setControls(play.user === 'def' ? 'defend' : passing ? 'pass' : 'run')
      hud.hint(passing ? (ctx.input.device === 'touch' ? 'Tap a receiver or a letter to throw. Hold for a bullet.' : `Throw: keys 1 to 5 or the pad buttons. Hold for a bullet.`) : '')
    }

    // ---- kicking
    const drop = el => { if (el) el.remove(); return null }
    function lineKick(kind, team) {
      state = 'kick'
      const fromBall = kind === 'kickoff' ? 35 : kind === 'pat' ? 85 : match.ball
      kick = { kind, team, ball: fromBall, stage: 0, aim: 0, power: 0, t: team ? -1.1 : 0 }
      // The kicking side lines up at the spot, shown with the kicker behind the ball.
      const offense = club(team), defense = club(1 - team)
      squads.dress(offense, defense, team === 0)
      play = new Play({ los: fromBall, off: PLAYS[0], def: { id: 'cover', rush: 0, man: false, deep: kind === 'punt' ? 3 : 2 }, user: null, offTeam: offense, defTeam: defense })
      const kicker = play.players[0]
      kicker.y = kicker.py = fromBall - (kind === 'punt' ? 12 : 7); kicker.x = kicker.px = 0
      play.players[1].x = play.players[1].px = -6
      if (kind === 'kickoff') play.players.forEach((p, i) => {
        if (i === 0) return
        p.x = p.px = i < 11 ? (i - 5.5) * 4.6 : (i - 16) * 4.6
        p.y = p.py = i < 11 ? fromBall - 1 - (i % 2) : fromBall + 30 + (i % 3) * 9
        p.state = 'run'
      })
      stadium.lines(kind === 'kickoff' ? null : fromBall, null)
      const label = { kickoff: 'Kickoff', punt: 'Punt', fg: `Field goal from ${Math.round(R.fgDistance(fromBall))} yards`, pat: 'Extra point' }[kind]
      if (team === 0) {
        meter = drop(meter)
        const windy = (kind === 'fg' || kind === 'pat') && match.wind ? `. ${windText(match.wind)}` : ''
        const aim = h('i'), power = h('i'), text = h('b', `${label}: tap to set your aim${windy}`)
        meter = h('div.cy-meter', text, h('div', h('span.zone'), aim), h('div.power', power))
        meter.parts = { aim, power, text, label }
        ctx.ui.append(meter)
        ctx.setControls('kick')
      } else { ctx.setControls('wait'); hud.banner(label, teamOf(match.teams[1]).name) }
    }

    function kickTick(dt) {
      const k = kick
      k.t += dt
      if (k.team === 1) {
        if (k.t < 0.3) return
        const miss = ctx.difficulty.level === 0 ? 0.3 : ctx.difficulty.level === 1 ? 0.2 : 0.12
        return boot((Math.random() - 0.5) * miss * 2, 0.72 + Math.random() * 0.24)
      }
      const press = ctx.input.pressed('kick') || ctx.input.touches.some(t => t.fresh)
      const slow = 1 - 0.3 * ctx.difficulty.assist
      if (k.stage === 0) {
        k.aim = Math.sin(k.t * 2.6 * slow)
        meter.parts.aim.style.left = 50 + k.aim * 49 + '%'
        if (press) { k.stage = 1; k.t = 0; click(); meter.parts.text.textContent = `${meter.parts.label}: tap again for power` }
      } else {
        k.power = 0.5 - 0.5 * Math.cos(k.t * 2.9 * slow)
        meter.parts.power.style.width = k.power * 100 + '%'
        if (press) boot(k.aim, k.power)
      }
    }

    function boot(aim, power) {
      const { kind, ball, team } = kick
      sound.kick()
      meter = drop(meter)
      hud.banner(''); ctx.setControls('wait')
      const start = { x: 0, y: ball - (kind === 'punt' ? 11 : 6) }
      if (kind === 'fg' || kind === 'pat') {
        const res = R.fieldGoal(ball, aim * 0.8, power, Math.random, (match.wind || 0) * (team ? 0.35 : 1)) // the computer's kicker allows for most of the wind
        const reach = res.good || res.carry >= res.distance
        flight = { kind, team, good: res.good, t: 0, T: 2, from: start, to: { x: res.x * 1.15, y: reach ? 112 : start.y + res.carry }, h: reach ? 11 : 6, z: reach ? 4.5 : 0 }
      } else {
        const to = R.kickLanding(kind, ball, aim * (kind === 'punt' ? 0.7 : 0.6), power)
        // The kick is flown from the receivers' side of the field.
        const receiving = 1 - team
        if (to.touchback) flight = { kind, team, touchback: true, t: 0, T: 2.4, from: start, to: { x: to.x, y: 100 - to.land + 0 }, h: 12, z: 0 }
        else return startReturn(to, receiving)
      }
      play.players[0].state = 'throw'; play.players[0].t = 0
      state = 'flight'
    }

    function startReturn(to, receiving) {
      match.kicker = 1 - receiving
      match.poss = receiving
      const offense = club(receiving), defense = club(1 - receiving)
      squads.dress(offense, defense, receiving === 0)
      play = new Play({ kind: 'return', los: Math.max(1, to.land), from: to.from, hang: to.hang, x: to.x, user: receiving === 0 ? 'off' : 'def', level: ctx.difficulty.level, skill, offTeam: offense, defTeam: defense, grip: GRIP[weather] })
      stadium.lines(null, null)
      state = 'live'; held = null
      tape.clear()
      ctx.setControls(receiving === 0 ? 'run' : 'defend')
      hud.hint(receiving === 0 ? 'Field it and run it back.' : 'Cover the return.')
      snapCamera()
    }

    function flightTick(dt) {
      flight.t += dt
      if (flight.t < flight.T + 0.5) return
      const f = flight
      flight = null
      if (f.touchback) {
        match.kicker = f.team
        R.takeOver(match, null)
        return settle('Touchback', `The ${teamOf(match.teams[match.poss]).name} start at their 25`, 1.6)
      }
      match.poss = f.team
      const wasTry = match.phase === 'try' || f.kind === 'pat'
      if (wasTry) match.phase = 'try'
      const distance = Math.round(R.fgDistance(match.ball))
      R.applyFieldGoal(match, f.good)
      if (f.good) {
        sound.horn(); excite = f.team === 0 ? 1 : 0.3; cheer = 0
        if (f.team === 0 && f.kind === 'fg') { data.stats.fgs++; data.stats.longFg = Math.max(data.stats.longFg, distance) }
      } else excite = f.team === 1 ? 0.8 : 0.2
      settle(f.good ? 'It\'s good!' : 'No good!', f.kind === 'pat' ? 'Extra point' : `${distance}-yard field goal`, 1.8)
    }

    function settle(text, sub, wait) { hud.banner(text, sub); hud.hint(''); state = 'pause'; timer = wait; ctx.setControls('wait') }

    // ---- the whistle
    function whistle(r) {
      const p = play
      let out
      state = 'whistle'
      sound.whistle()
      ctx.setControls('wait')
      hud.hint('')
      for (const t of tags) t.hidden = true
      const names = [roster(match.teams[match.poss]), roster(match.teams[1 - match.poss])]
      if (p.kind === 'return') out = R.applyReturn(match, r, p.time)
      else if (twoPoint) {
        const good = r.type === 'td' && !r.intercepted && r.team === 0
        if (good) match.score[match.poss] += 2
        if (good && match.q >= 5) match.clock = 0
        R.kickoffNext(match, match.poss)
        out = { kind: good ? 'td' : 'failed', team: match.poss, text: good ? 'Two points!' : 'No good. The two-point try fails.' }
      } else out = R.applyPlay(match, r, { los: p.los, offPlay: p.o.off, playTime: p.time })
      const good = out.team === 0
      if (out.kind === 'td') {
        sound.horn(); excite = 1; cheer = out.team === (p.o.user === 'off' ? 0 : 1) ? 0 : 1
        if (good && !twoPoint) { data.stats.tds++; match.tds = (match.tds || 0) + 1 }
        ctx.audio.play(good ? 'win' : 'lose')
      } else if (out.kind === 'turnover' || out.kind === 'safety') { excite = good ? 1 : 0.35; if (good) data.stats.takeaways++; ctx.audio.play(good ? 'power' : 'error') }
      else if (out.kind === 'first') excite = good ? 0.75 : 0.35
      else if (r.sack) excite = p.o.user === 'def' ? 0.9 : 0.2
      else excite = Math.max(excite, 0.2)
      let sub = twoPoint ? '' : callOf(r, out, p.o.off, names[0], names[1], Math.floor(time * 7), p.kind === 'return')
      if (out.kind === 'td' && !twoPoint && p.kind !== 'return' && !r.intercepted && match.drive && match.drive.plays > 1) sub += `. Drive: ${match.drive.plays} plays, ${match.drive.yards} yards`
      hud.banner(out.text, sub)
      signal = out.kind === 'td' || out.kind === 'safety'
      // The person's best moments are shown again: scores, takeaways and long gains.
      replayDue = good && tape.length > 80 && (out.kind === 'td' || out.kind === 'turnover' && !!r.intercepted || out.kind === 'first' && (out.yards || 0) >= 30)
      timer = out.kind === 'td' ? 3 : 1.9
      twoPoint = false
    }

    function final() {
      state = 'over'
      const m = match, mine = m.score[0], theirs = m.score[1], st = data.stats
      st.games++; st.points += mine; st.passYds += m.stats[0].pass; st.rushYds += m.stats[0].rush
      st.margin = Math.max(st.margin, mine - theirs)
      if (mine > theirs) { st.wins++; if (!theirs) st.shutouts++ }
      let note = mine > theirs ? 'A win to remember.' : mine < theirs ? 'Regroup and go again.' : 'All square.'
      const squads2 = [roster(m.teams[0]), roster(m.teams[1])], star = R.gameBall(m, squads2)
      const extra = []
      if (m.season && data.season && !data.season.done) {
        const s = T.ensure(data.season, data.career || (data.career = T.newCareer()))
        const res = T.afterGame(s, data.career, m, star)
        note = res.headline
        extra.push(`Owner's ask, "${res.goal.text}": ${res.met ? 'done' : 'not this time'}. Trust ${res.trust >= 0 ? 'up' : 'down'} ${Math.abs(res.trust)} to ${data.career.trust} (${T.trustName(data.career.trust).toLowerCase()}).`)
        R.finishWeek(s, mine, theirs)
        if (s.done && s.champion === s.team) st.titles++
      }
      data.match = null
      save()
      sound.horn(); ctx.audio.play(mine > theirs ? 'win' : 'lose'); excite = mine > theirs ? 1 : 0.2
      if (mine > theirs) { const t = teamOf(m.teams[0]); fx.confetti([t.color, t.trim, '#ffd45c', '#ffffff'], 0, 50) }
      hud.banner('')
      show(S.finalScreen({
        match: m, note, lines: [...extra, ...(m.box ? [...R.leaders(m.box[0], squads2[0]), ...R.leaders(m.box[1], squads2[1], false).slice(0, 1)] : [])],
        star: star ? `Game ball: ${star.name}, ${teamOf(m.teams[star.team]).name} ${star.pos}. ${star.text}.` : '', title: mine > theirs ? `${teamOf(m.teams[0]).name} win!` : mine < theirs ? `${teamOf(m.teams[1]).name} win` : 'A tie',
        nextLabel: m.season ? 'Back to the office' : 'Play again', onExit: () => ctx.exit(),
        onNext: () => m.season ? (match = null, ctx.audio.song(ANTHEM), season()) : begin(R.newMatch({ home: m.teams[0], away: m.teams[1], quarter: m.quarter })),
      }))
    }

    // ---- per step
    function throwInput(input) {
      // A quick tap floats the pass, holding fires it.
      const p = play
      if (!p.live || p.thrown || p.ball.holder !== p.players[0]) { held = null; return }
      if (!held) {
        for (let i = 0; i < 5; i++) if (ctx.input.pressed('t' + i)) held = { i, t: 0, down: () => ctx.input.down('t' + i) }
        const finger = !held && ctx.input.touches.find(t => t.fresh)
        if (finger) {
          let best = null, near = 60
          TARGETS.forEach((pi, i) => {
            // the man himself or the letter over his head
            for (const high of [1.3, 3]) {
              const at = screenOf(p.players[pi], high)
              const d = Math.hypot(at.x - finger.x, Math.max(50, at.y) - finger.y)
              if (d < near) { near = d; best = i }
            }
          })
          if (best != null) held = { i: best, t: 0, down: () => !finger.up && ctx.input.touches.includes(finger) }
        }
      }
      if (!held) return
      held.t += 1 / 60
      const bullet = held.t >= 0.2
      if (bullet || !held.down()) { input.throwTo = held.i; input.bullet = bullet; held = null }
    }

    const camDir = () => play && play.o.user === 'def' ? -1 : 1

    function liveTick(dt) {
      const p = play, i = ctx.input
      const dir = camDir()
      let input = null
      if (p.control) {
        let ax = i.axis('moveX'), ay = i.axis('moveY')
        const pushed = Math.hypot(ax, ay) > 0.12
        // A new man under control starts by doing his job. A thumb still on the stick from the throw doesn't drag the receiver off his route.
        if (p.control !== p.lastControl) { p.manual = false; p.stickLock = pushed && !!p.ball.flight && p.user === 'off'; p.lastControl = p.control }
        if (p.stickLock && (!pushed || !p.ball.flight)) p.stickLock = false
        if (p.stickLock) ax = ay = 0
        else if (pushed) p.manual = true
        input = { mx: ax * dir, my: -ay * dir, sprint: i.down('sprint'), juke: i.pressed('juke'), arm: i.pressed('arm'), dive: i.pressed('dive'), away: i.pressed('away'), grab: i.pressed('grab'), manual: p.manual }
        if (i.pressed('change')) { p.switchDefender(); p.manual = false; click() }
        if (p.user === 'off' && offCall && offCall.type === 'pass' && p.kind === 'scrimmage') throwInput(input)
      }
      const holderBefore = p.ball.holder
      p.step(dt, input)
      for (const ev of p.events.splice(0)) {
        if (ev.type === 'handoff') ctx.audio.play('click')
        else if (ev.type === 'throw') sound.throw()
        else if (ev.type === 'catch') { sound.catch(); excite = Math.max(excite, ev.kick ? 0.4 : ev.yards > 15 ? 0.8 : 0.45) }
        else if (ev.type === 'interception') { sound.catch(); excite = 1; hud.banner('Picked off!') }
        else if (ev.type === 'tackle') { sound.thud(false); fx.burst(ev.x, ev.y, 10, 2.6) }
        else if (ev.type === 'swat') { sound.catch(); excite = Math.max(excite, p.user === 'def' ? 0.7 : 0.3) }
        else if (ev.type === 'bighit') { sound.thud(true); ctx.input.rumble(0.8, 120); shake = 0.35; fx.burst(ev.x, ev.y, 24, 4.2); excite = Math.max(excite, 0.7) }
        else if (ev.type === 'broken') { excite = Math.max(excite, 0.6); sound.snap() }
        else if (ev.type === 'juke' || ev.type === 'dive') { ctx.audio.play('whoosh', { volume: 0.4, rate: 1.6 }); const c = p.ball.holder || p.control; if (c) fx.burst(c.x, c.y, 6, 2) }
        else if (ev.type === 'whistle') return whistle(ev.result)
      }
      tape.record(p, holdsOf)
      use(liveControls(p))
      if (p.thrown && hinting) { hinting = false; hud.hint('') }
    }

    /** Which buttons fit what is happening right now. */
    function liveControls(p) {
      const holder = p.ball.holder
      if (p.user === 'def') return p.intercepted ? 'run' : 'defend'
      if (p.intercepted) return 'defend'
      if (p.kind === 'return') return 'run'
      if (p.ball.flight) return 'chase'
      return offCall.type === 'pass' && !p.thrown && holder === p.players[0] && holder.y < p.los + 0.3 ? 'pass' : 'run'
    }
    function use(name) { if (ctx.input.set !== controls.sets[name]) ctx.setControls(name) }
    // While the quarterback is looking, the stick keeps to its corner so that a tap on a receiver on the left is a throw, not a steer.
    const stage = ctx.ui.parentElement
    const narrow = () => { if (stage) stage.classList.toggle('cy-pass', ctx.input.set === controls.sets.pass) }

    /** Buttons that keep their place but change their name with the moment, so a thumb on the stick isn't lost. */
    function relabel() {
      let names = null
      const p = play, set = ctx.input.set
      if (set === controls.sets.defend && p) {
        const h = p.ball.holder, air = p.ball.flight && !p.ball.flight.kick
        const rushing = h && h.team === 0 && h.i === 0 && !p.thrown && p.kind === 'scrimmage'
        names = [air ? 'Swat' : 'Tackle', rushing ? 'Rush' : 'Sprint', 'Swap']
      } else if (set === controls.sets.kick && kick) names = [kick.stage ? 'Kick!' : 'Aim']
      if (!names) return
      ctx.ui.parentElement.querySelectorAll('.tbtn').forEach((el, i) => { if (names[i] && el.textContent !== names[i]) el.textContent = names[i] })
    }

    // ---- the replay: the end of the play again, at half speed, from low down beside it
    function startReplay() {
      const from = Math.max(0, tape.length - 60 * 3.4)
      replay = { k: from, from, end: tape.length - 1.01, side: Math.random() < 0.5 ? -1 : 1 }
      state = 'replay'; replayDue = false
      hud.banner(''); badge.hidden = false
      ctx.setControls('replay')
      snapCamera()
    }
    function replayTick() {
      replay.k += 0.5
      if (replay.k >= replay.end || ctx.input.pressed('skip') || ctx.input.touches.some(t => t.fresh)) { replay = null; badge.hidden = true; state = 'pause'; timer = 0; ctx.setControls('wait') }
    }

    function screenOf(p, height) {
      proj.set(p.x, height, -p.y).project(camera)
      return { x: (proj.x + 1) / 2 * view.w, y: (1 - proj.y) / 2 * view.h, behind: proj.z > 1 }
    }

    // ---- camera
    function aimCamera() {
      const wide = view.w / view.h
      const back = wide < 1.5 ? 1.18 : 1
      if (state === 'replay') {
        const fb = tape.at(replay.k).ball, bx = fb.px + (fb.x - fb.px) * 0.5, by = fb.py + (fb.y - fb.py) * 0.5
        const a = replay.side * (0.9 + (replay.k - replay.from) * 0.003)
        want.set(bx + Math.sin(a) * 9.5, 2.3, -(by - Math.cos(a) * 9.5)); wantLook.set(bx, 1.2, -by)
        return
      }
      if (!match || state === 'over') {
        const a = time * 0.05
        want.set(Math.sin(a) * 30, 14, -50 + Math.cos(a) * 30); wantLook.set(0, 0, -52)
        return
      }
      if (flight) {
        const k = Math.min(1, flight.t / flight.T), y = flight.from.y + (flight.to.y - flight.from.y) * k
        const d = flight.kind === 'fg' || flight.kind === 'pat' ? 1 : flight.team === 1 ? -1 : 1
        want.set(flight.to.x * k * 0.3, 9 + Math.sin(k * Math.PI) * 4, -(flight.from.y - 13 * d + (y - flight.from.y) * 0.45)); wantLook.set(flight.to.x * k * 0.5, 3, -(y + 8 * d))
        return
      }
      if (!play) return
      const dir = camDir(), ball = play.ball, holder = ball.holder
      let x = 0, y = play.los, high = 10.5, off = 13.5, ahead = 8
      if (state === 'live' || state === 'whistle') {
        const f = ball.flight
        if (f) { x = (ball.x + f.tx) / 2; y = dir > 0 ? Math.min(ball.y, f.ty) : Math.max(ball.y, f.ty); high = 14; off = 17; ahead = 10 }
        else {
          x = ball.x; y = ball.y
          const run = holder && (holder.i !== 0 || play.thrown || holder.y > play.los)
          if (run) { high = 9.5; off = 12.5; ahead = 7 } else y = Math.max(ball.y, play.los - 7) + 2
          // From the defense's side the backfield is far away and the defenders are near, so stand further back.
          if (dir < 0) { high += 4; off += 6; ahead = 4; if (!run) y = play.los }
        }
      } else if (state === 'kick') { y = kick.ball - 4; high = 10; off = 20; ahead = 14 }
      if (state === 'presnap') { high = 14; off = 19; ahead = dir > 0 ? 5 : 1 }
      if (state === 'call') { high = 22; off = 20; ahead = -3 }
      const side = x * 0.62
      want.set(side, high * back, -(y - off * dir * back)); wantLook.set(x * 0.72, 0, -(y + ahead * dir))
    }
    function snapCamera() { aimCamera(); eye.copy(want); look.copy(wantLook) }

    dressIdle(data.prefs.team, data.prefs.rival)
    title()
    snapCamera()

    return {
      update(dt) {
        time += dt
        excite = Math.max(0, excite - dt * 0.28)
        shake = Math.max(0, shake - dt)
        if (match && state !== 'over') sound.crowd(excite)
        moveRefs(dt)
        if (state === 'presnap') {
          play.step(dt)
          if (play.user === 'off') {
            if (ctx.input.pressed('again')) { click(); call(twoPoint ? 'try' : 'off') }
            else if (ctx.input.pressed('snap')) snap()
          } else {
            if (ctx.input.pressed('change')) { play.switchDefender(); click(); timer = Math.max(timer, 1.2) }
            timer -= dt
            if (timer <= 0) snap()
          }
        } else if (state === 'live') liveTick(dt)
        else if (state === 'whistle') {
          if (!play.ball.flight || play.after < 1.5) play.step(dt)
          play.events.length = 0
          if (play.after < 0.9) tape.record(play, holdsOf)
          timer -= dt
          if (timer <= 0) replayDue ? startReplay() : next()
        } else if (state === 'replay') replayTick()
        else if (state === 'kick') { play.step(dt); kickTick(dt) }
        else if (state === 'flight') { play.step(dt); flightTick(dt) }
        else if (state === 'pause') { timer -= dt; if (timer <= 0) next() }
      },
      render(alpha, frameDt) {
        const dt = frameDt || 1 / 60
        aimCamera()
        const k = 1 - Math.exp(-dt * (state === 'replay' ? 9 : state === 'live' ? 4.5 : 3))
        eye.lerp(want, k); look.lerp(wantLook, k)
        camera.position.copy(eye)
        if (shake > 0 && !ctx.settings.reducedMotion) camera.position.x += Math.sin(time * 70) * shake * 0.5
        camera.lookAt(look)
        camera.updateMatrixWorld()
        const p = state === 'replay' ? null : play
        if (state === 'replay') {
          const fr = tape.at(replay.k), b = fr.ball, a = fr.alpha
          squads.pose(fr.players, a, time, { ballTo: -1, cheer: null })
          football.visible = true
          football.position.set(b.px + (b.x - b.px) * a, b.pz + (b.z - b.pz) * a, -(b.py + (b.y - b.py) * a))
          if (b.air === 1) ball3.spiral(b.x - b.px, b.z - b.pz, -(b.y - b.py), replay.k * 0.9); else if (b.air) ball3.tumble(replay.k * 0.3); else ball3.rest()
          ring.visible = target.visible = false
          for (const el of tags) el.hidden = true
        }
        if (p) {
          for (const q of p.players) q.holds = p.ball.holder === q && q.state === 'run' && (state === 'live' || state === 'whistle') && (q.i !== 0 || q.team !== 0 || p.thrown)
          const f = p.ball.flight
          squads.pose(p.players, p.live ? alpha : 1, time, { ballTo: f && !f.kick && f.to >= 0 && f.t > f.T - 0.45 ? f.to : -1, cheer, refs: match ? refs : null })
          const b = p.ball
          football.visible = !flight
          if (p.live) football.position.set(b.px + (b.x - b.px) * alpha, b.pz + (b.z - b.pz) * alpha || b.z, -(b.py + (b.y - b.py) * alpha))
          else football.position.set(state === 'kick' ? 0 : p.players[2].x, 0.2, -(state === 'kick' ? kick.ball - (kick.kind === 'punt' ? 11 : 6) : p.los))
          // A pass spirals nose first, a kick or a loose ball tumbles, a carried ball points the way the runner faces.
          if (f && !f.kick) ball3.spiral(b.x - b.px, b.z - b.pz, -(b.y - b.py), time * 26)
          else if (f || b.loose) ball3.tumble(time * (f ? 14 : 9), b.loose ? 0.6 : 0)
          else ball3.rest(b.holder ? -b.holder.face : Math.PI / 2)
          const c = p.control
          ring.visible = !!c && (state === 'live' || state === 'presnap') && !(state === 'presnap' && p.user === 'off')
          if (ring.visible) ring.position.set(c.px + (c.x - c.px) * alpha, 0.05, -(c.py + (c.y - c.py) * alpha))
          target.visible = !!f && state === 'live'
          if (target.visible) { target.position.set(f.tx, 0.06, -f.ty); target.scale.setScalar(1 + Math.max(0, f.T - f.t) * 0.8) }
          const tagging = p.user === 'off' && p.kind === 'scrimmage' && offCall && offCall.type === 'pass' && !p.thrown && (state === 'presnap' || state === 'live')
          tags.forEach((el, i) => {
            el.hidden = !tagging
            if (!tagging) return
            const at = screenOf(p.players[TARGETS[i]], 3)
            const x = Math.max(16, Math.min(view.w - 16, at.x)), y = Math.max(50, at.y)
            el.style.transform = `translate(${x}px, ${y}px)`
            el.classList.toggle('hot', !!held && held.i === i)
            const gap = p.live ? p.openness(p.players[TARGETS[i]]) : 3
            el.classList.toggle('open', gap > 4.2); el.classList.toggle('tight', gap < 2.3)
          })
        }
        if (flight) {
          const t = Math.min(1, flight.t / flight.T)
          football.visible = true
          football.position.set(flight.from.x + (flight.to.x - flight.from.x) * t, 0.3 + (flight.z - 0.3) * t + Math.sin(t * Math.PI) * flight.h, -(flight.from.y + (flight.to.y - flight.from.y) * t))
          ball3.tumble(time * 16)
        }
        arrow.visible = state === 'kick' && kick.team === 0
        if (arrow.visible) { arrow.position.set(0, 0.3, -(kick.ball - 6)); arrow.rotation.y = -kick.aim * 0.3 }
        relabel(); narrow()
        hud.update(state === 'over' || state === 'menu' ? null : match)
        if (match) { const c = Math.ceil(match.clock); stadium.board(teamOf(match.teams[0]), teamOf(match.teams[1]), match.score, match.over ? 'FINAL' : `${match.q > 4 ? 'OT' : 'Q' + match.q}   ${Math.floor(c / 60)}:${String(c % 60).padStart(2, '0')}`) }
        else stadium.board(teamOf(data.prefs.team), teamOf(data.prefs.rival), [0, 0], 'CROWN YARDS')
        fx.update(dt, time, excite, ctx.settings.reducedMotion)
        stadium.update(dt, look.z, excite, time)
        renderer.render(scene, camera)
      },
      resize(v) { view = v; applyView(renderer, camera, v); camera.fov = v.w / v.h < 1.2 ? 58 : 42; camera.updateProjectionMatrix() },
      setQuality(q) { renderer.shadowMap.enabled = q.shadows && q.level >= 3 },
      pause() { sound.quiet() },
      // For the quality gate: "play" only while there is something to press.
      gate: { phase: () => state === 'over' ? 'over' : state === 'presnap' || state === 'live' || state === 'kick' && kick.team === 0 ? 'play' : 'menu' },
      // For tests: the live state, to read and to set up a situation.
      peek: () => ({ state, match, play, kick, offCall, defCall, data }),
      pauseItems: () => match && state !== 'over' ? [{ label: 'Leave this game (progress is kept)', run() { title() } }] : [],
      destroy() {
        close()
        if (stage) stage.classList.remove('cy-pass')
        sound.destroy()
        squads.dispose(); stadium.dispose()
        ball3.dispose(); fx.dispose(); ring.geometry.dispose(); ring.material.dispose(); target.material.dispose(); arrow.geometry.dispose(); arrow.material.dispose()
        renderer.dispose()
      },
    }
  },
}
