import { h } from '../../shell/dom.js'
import { ARENAS, ARCHERS, BOTS, CHARMS } from './data.js'
import { Sim } from './sim.js'
import { Bot, buildNav } from './ai.js'
import { Renderer, clearSprites } from './render.js'
import { createSound } from './sound.js'
import { CONTROLS, readCommand } from './controls.js'
import { setupScreen, resultScreen } from './screens.js'
import { CSS } from './style.js'

const DEFAULTS = { mode: 'duel', humans: 1, cpus: 3, teams: false, goal: 5, charms: true, arena: 'belfry', allies: 1 }

export default {
  id: 'lantern-quarrel',
  ready: true,
  saveVersion: 1,
  newSave: () => ({ setup: { ...DEFAULTS }, matches: 0, wins: 0, knockouts: 0, waves: {}, score: 0 }),
  describe(d) {
    const wave = Math.max(0, ...Object.values(d.waves))
    return `${d.wins} duels won${wave ? `, night watch wave ${wave}` : ''}`
  },
  controls: CONTROLS,

  async create(ctx) {
    const data = ctx.save.data
    const setup = data.setup = { ...DEFAULTS, ...data.setup }
    let level = ctx.difficulty.level
    ctx.difficulty.onChange(d => { level = d.level; if (sim) sim.level = level; for (const b of bots || []) if (b) b.level = level })
    const renderer = new Renderer(ctx.canvas), sound = createSound(ctx.audio)
    const style = h('style', CSS), hud = h('div'), score = h('div.lq-score'), banner = h('div.lq-banner.off'), screen = h('div')
    hud.append(score, banner)
    ctx.ui.append(style, hud, screen)

    let sim, nav, bots = [], state = 'setup', round = 1, wait = 0, bannerFor = 0, dead = false
    const arenaById = id => ARENAS.find(a => a.id === id) || ARENAS[0]
    const nameOf = p => (p.bot ? `${ARCHERS[p.archer].name} (CPU)` : setup.humans > 1 ? `P${p.seat + 1} ${ARCHERS[p.archer].name}` : 'You')

    function build(arena, opts) {
      sim = new Sim({ arena, level, ...opts })
      nav = buildNav(sim.solid)
      bots = sim.players.map(p => (p.bot ? Object.assign(new Bot(p.seat, level), { k: ctx.difficulty.mix(BOTS) }) : null))
      renderer.setArena(arena, sim.solid)
    }

    /** Computer archers play behind the menu. */
    function demo(arena) {
      build(arena, { seats: ARCHERS.map((_, i) => ({ archer: i, team: i, bot: true })) })
    }

    function showSetup() {
      state = 'setup'
      ctx.setControls('menu')
      hud.hidden = true
      demo(arenaById(setup.arena))
      sound.music('menu')
      screen.replaceChildren(setupScreen({
        setup, records: data, device: ctx.input.device, pads: ctx.input.pads().length,
        sound: () => ctx.audio.play('click'), onStart: start, onExit: () => ctx.exit(), onPreview: demo,
      }))
    }

    function start() {
      ctx.audio.play('confirm')
      ctx.save.commit()
      const watch = setup.mode === 'watch'
      const seats = Array.from({ length: setup.humans + (watch ? setup.allies : setup.cpus) }, (_, i) => {
        const bot = i >= setup.humans
        return { archer: i, bot, team: watch ? 0 : setup.teams ? i % 2 : i }
      })
      // a little help with aim: more for thumbs, none on Brutal
      for (const s of seats) if (!s.bot) s.assist = Math.max(ctx.difficulty.assist, ctx.input.device === 'touch' && level < 2 ? 0.8 : 0)
      screen.replaceChildren()
      build(arenaById(setup.arena), { seats, mode: watch ? 'vigil' : 'duel', charms: setup.charms, ward: level === 0 && (watch || setup.cpus > 0) })
      state = 'play'
      round = 1
      hud.hidden = false
      ctx.setControls(setup.humans > 1 ? 'shared' : 'solo')
      sound.music(watch ? 'watch' : 'duel')
      drawScore()
      say(watch ? 'Night Watch' : 'Round 1', watch ? 'Keep the lanterns lit' : `First to ${setup.goal} rounds`, 1.6)
      if (document.activeElement) document.activeElement.blur()
    }

    function say(text, small, seconds) {
      banner.replaceChildren(text, small ? h('small', small) : '')
      banner.classList.remove('off')
      bannerFor = seconds
    }

    function drawScore() {
      if (state !== 'play') return
      const chip = (color, text) => h('div.lq-chip', color ? h('i', { style: `background:${color}` }) : null, text)
      score.replaceChildren(...(sim.mode === 'vigil'
        ? [chip(null, `Wave ${Math.max(1, sim.wave)}`), chip(null, `${sim.score} points`), chip('#ffc873', `${sim.lives} spare ${sim.lives === 1 ? 'lantern' : 'lanterns'}`)]
        : sim.players.map(p => chip(ARCHERS[p.archer].light, `${setup.teams ? (p.team ? 'B ' : 'A ') : ''}${p.bot ? 'CPU' : setup.humans > 1 ? 'P' + (p.seat + 1) : 'You'} ${sim.scores[p.seat]}`))))
    }

    function finish(winner) {
      state = 'results'
      ctx.setControls('menu')
      banner.classList.add('off')
      let title, line
      if (sim.mode === 'vigil') {
        const best = data.waves[sim.arena.id] || 0
        title = 'The lanterns went out'
        line = `You reached wave ${sim.wave} with ${sim.score} points in ${sim.arena.name}.${sim.wave > best && best ? ' A new best.' : ''}`
        sound.lose()
      } else {
        const champs = sim.players.filter(p => p.team === winner)
        const humanWon = champs.some(p => !p.bot)
        title = setup.teams ? `${champs.map(nameOf).join(' and ')} win` : champs[0].bot || setup.humans > 1 ? `${nameOf(champs[0])} wins` : 'You win'
        line = `${sim.arena.name}, ${ctx.difficulty.label}.`
        humanWon ? sound.win() : sound.lose()
      }
      record(winner)
      screen.replaceChildren(resultScreen({
        title, line, mode: sim.mode,
        players: sim.players.map(p => ({ archer: p.archer, name: nameOf(p), rounds: sim.scores[p.seat], kills: p.kills })),
        onAgain: start, onSetup: showSetup, onExit: () => ctx.exit(),
      }))
      const first = screen.querySelector('[data-first]')
      if (first && ctx.input.device !== 'touch') first.focus()
    }

    function record(winner) {
      if (sim.mode === 'duel') {
        data.matches++
        if (sim.players.some(p => !p.bot && p.team === winner) && sim.players.some(p => p.bot)) data.wins++
      }
      for (const p of sim.players) if (!p.bot) data.knockouts += p.kills
      ctx.save.commit()
    }

    function noteWave() {
      const id = sim.arena.id
      if (sim.wave > (data.waves[id] || 0)) data.waves[id] = sim.wave
      data.score = Math.max(data.score, sim.score)
      ctx.save.commit()
    }

    const color = seat => ARCHERS[sim.players[seat].archer].light
    function handle(e) {
      const live = state === 'play'
      if (live) {
        const fn = sound[e.type]
        if (fn) fn(e.x, e.kind ?? e.how ?? e.dead)
      }
      switch (e.type) {
        case 'jump': case 'land': renderer.burst(e.x, e.y, 'rgba(220,215,235,0.7)', 5, 90, { add: false, g: 120, r: 2.5, life: 0.35 }); if (e.type === 'land') renderer.look(e.seat).squash = 0.45; else renderer.look(e.seat).squash = -0.25; break
        case 'dash': renderer.burst(e.x, e.y, color(e.seat), 10, 120, { g: 0, life: 0.35 }); break
        case 'shoot': renderer.burst(e.x + Math.cos(e.aim) * 20, e.y + Math.sin(e.aim) * 20, '#fff0c8', 4, 120, { g: 0, life: 0.2 }); break
        case 'stick': case 'ping': renderer.burst(e.x, e.y, '#ffdca0', 7, 180, { r: 2, life: 0.35 }); break
        case 'pickup': renderer.ring(e.x, e.y, '#fff0c0', 22); break
        case 'catch': renderer.ring(e.x, e.y, '#ffffff', 50); renderer.burst(e.x, e.y, '#fff6d8', 16, 260, { g: 0 }); break
        case 'ward': renderer.ring(e.x, e.y, '#ffe9c0', 70); renderer.burst(e.x, e.y, '#ffe9c0', 24, 300); break
        case 'charm': renderer.ring(e.x, e.y, '#ffd873', 60); renderer.burst(e.x, e.y, '#ffd873', 24, 240, { up: 100 }); break
        case 'chest': renderer.ring(e.x, e.y, '#ffd873', 40); break
        case 'spawn': renderer.ring(e.x, e.y, '#9c88ff', 36); break
        case 'foehit': renderer.burst(e.x, e.y, '#a993ff', e.dead ? 22 : 8, 260); break
        case 'boom': renderer.burst(e.x, e.y, '#ff9a40', 40, 420, { r: 4 }); renderer.ring(e.x, e.y, '#ffb060', 90); renderer.shake = 9; break
        case 'out':
          renderer.burst(e.x, e.y, color(e.seat), 34, 380, { r: 4, life: 0.9 }); renderer.burst(e.x, e.y, '#fff4d0', 12, 200)
          renderer.burst(e.x, e.y - 10, 'rgba(40,30,55,0.8)', 10, 80, { add: false, g: -120, r: 6, life: 0.8 })
          renderer.ring(e.x, e.y, color(e.seat), 80); renderer.shake = 7; if (live) renderer.flash = 0.6
          if (live && !sim.players[e.seat].bot) ctx.input.rumble(0.9, 180)
          break
      }
      if (!live) return
      if (e.type === 'toll') say('The snuffer is out', 'Finish it before it finds you', 1.8)
      if (e.type === 'wave') { say(`Wave ${e.wave}`, null, 1.4); noteWave() }
      if (e.type === 'cleared') { sound.round(); say('Wave cleared', null, 1.4) }
      if (e.type === 'charm') say(CHARMS[e.charm].name, null, 0.9)
      if (e.type === 'dusk') { noteWave(); finish(null) }
      if (e.type === 'round') {
        sound.round()
        const champs = sim.players.filter(p => p.team === e.winner)
        say(e.winner == null ? 'Nobody left standing' : `${champs.map(nameOf).join(' and ')} ${champs.length > 1 || (champs[0] && nameOf(champs[0]) === 'You') ? 'take' : 'takes'} the round`, null, 2)
        wait = 2.2; state = 'between'
      }
      if (['out', 'foehit', 'return', 'wave', 'round'].includes(e.type)) { const was = state; state = 'play'; drawScore(); state = was }
    }

    function nextRound() {
      const champ = sim.players.find(p => sim.scores[p.seat] >= setup.goal)
      if (champ) return finish(champ.team)
      sim.newRound()
      renderer.parts.length = 0
      state = 'play'
      say(`Round ${++round}`, null, 1.1)
    }

    showSetup()

    return {
      update(dt) {
        if (dead) return
        if (bannerFor > 0 && (bannerFor -= dt) <= 0) banner.classList.add('off')
        const cmds = sim.players.map(p => (p.bot ? bots[p.seat].think(sim, nav, dt) : readCommand(ctx.input, p.seat)))
        sim.step(cmds, dt)
        const events = sim.events.splice(0)
        for (const e of events) handle(e)
        if (state === 'between' && (wait -= dt) <= 0) nextRound()
        if (state === 'setup' && sim.ended) sim.newRound()
      },
      render(alpha, frameDt) { renderer.draw(sim, alpha, frameDt, ctx.settings) },
      resize(view) { renderer.resize(view, ctx.quality) },
      setQuality(q) { renderer.quality = q },
      pauseItems() {
        if (state === 'setup') return []
        return [{ label: 'Restart match', run: start }, { label: 'Change setup', run: showSetup }]
      },
      destroy() { dead = true; clearSprites() },
    }
  },
}
