import { h } from '../../shell/dom.js'
import { ARENAS, ARCHERS, BOTS, CHARMS } from './data.js'
import { Sim } from './sim.js'
import { Bot, buildNav } from './ai.js'
import { Renderer, clearSprites } from './render.js'
import { createSound } from './sound.js'
import { CONTROLS, readCommand } from './controls.js'
import { setupScreen, resultScreen, stageResult, sceneBox } from './screens.js'
import { STAGES, SCENES, BOSS_NAMES, starsFor } from './story.js'
import { CSS } from './style.js'

const DEFAULTS = { mode: 'story', humans: 1, cpus: 3, teams: false, goal: 5, charms: true, arena: 'belfry', allies: 1 }

export default {
  id: 'lantern-quarrel',
  ready: true,
  saveVersion: 1,
  newSave: () => ({ setup: { ...DEFAULTS }, matches: 0, wins: 0, knockouts: 0, waves: {}, score: 0, story: {}, bosses: [], seen: {} }),
  describe(d) {
    const wave = Math.max(0, ...Object.values(d.waves))
    const told = Object.keys(d.story || {}).length
    if (told) return `Long Night ${told}/${STAGES.length}, ${d.wins} duels won`
    return `${d.wins} duels won${wave ? `, night watch wave ${wave}` : ''}`
  },
  controls: CONTROLS,

  async create(ctx) {
    const data = ctx.save.data
    const setup = data.setup = { ...DEFAULTS, ...data.setup }
    if (!data.story) { data.story = {}; data.bosses = []; setup.mode = 'story' } // a save from before the story: show it once
    data.bosses ||= []; data.seen ||= {}
    let stage = null, played = 0, slow = 0, slowFor = 0
    let level = ctx.difficulty.level
    ctx.difficulty.onChange(d => { level = d.level; if (sim) sim.level = level; for (const b of bots || []) if (b) b.level = level })
    const renderer = new Renderer(ctx.canvas), sound = createSound(ctx.audio)
    const style = h('style', CSS), hud = h('div'), score = h('div.lq-score'), banner = h('div.lq-banner.off'), screen = h('div')
    const bossBar = h('b'), bossName = h('span'), boss = h('div.lq-boss', { hidden: true }, bossName, h('i', bossBar))
    hud.append(score, boss, banner)
    ctx.ui.append(style, hud, screen)

    let sim, nav, bots = [], state = 'setup', round = 1, wait = 0, bannerFor = 0, dead = false
    const arenaById = id => ARENAS.find(a => a.id === id) || ARENAS[0]
    const nameOf = p => (p.bot ? (stage ? renderer.lookOf(p).name : `${ARCHERS[p.archer].name} (CPU)`) : setup.humans > 1 ? `P${p.seat + 1} ${ARCHERS[p.archer].name}` : 'You')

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
      demo(arenaById(setup.mode === 'story' ? STAGES[Math.max(0, STAGES.findIndex(s => !data.story[s.id]))].arena : setup.arena))
      sound.music('menu')
      screen.replaceChildren(setupScreen({
        setup, records: data, device: ctx.input.device, pads: ctx.input.pads().length,
        sound: () => ctx.audio.play('click'), onStart: s => { stage = s; start() }, onExit: () => ctx.exit(), onPreview: demo,
      }))
    }

    function start() {
      ctx.audio.play('confirm')
      ctx.save.commit()
      const watch = !stage && setup.mode === 'watch'
      const count = stage ? 1 + (stage.rivals || 0) + (stage.ally ? 1 : 0) : setup.humans + (watch ? setup.allies : setup.cpus)
      const people = stage ? 1 : setup.humans
      const seats = Array.from({ length: count }, (_, i) => {
        const bot = i >= people
        const team = stage ? (stage.type !== 'duel' || i === 0 || (stage.ally && i === 1) ? 0 : stage.ally ? 1 : i) : watch ? 0 : setup.teams ? i % 2 : i
        return { archer: i, bot, team, shade: !!(stage && stage.shade && bot) }
      })
      // a little help with aim: more for thumbs, none on Brutal
      for (const s of seats) if (!s.bot) s.assist = Math.max(ctx.difficulty.assist, ctx.input.device === 'touch' && level < 2 ? 0.8 : 0)
      screen.replaceChildren()
      const mode = watch || (stage && stage.type !== 'duel') ? 'vigil' : 'duel'
      build(arenaById(stage ? stage.arena : setup.arena), { seats, mode, quest: mode === 'vigil' ? stage : null, charms: stage ? stage.id !== 'a-rival' : setup.charms, ward: level === 0 && (mode === 'vigil' || count > people) })
      round = 1
      played = 0; slowFor = 0
      boss.hidden = true
      banner.classList.add('off')
      const talk = stage && SCENES[stage.id]?.before
      if (talk && !data.seen[stage.id + ':before']) { data.seen[stage.id + ':before'] = 1; scene(talk, 'Begin', () => begin(people, mode, watch)) } else begin(people, mode, watch)
    }

    /** People talk over the waiting arena. Each scene is shown once; after that the stage starts straight away. */
    function scene(lines, last, then) {
      state = 'scene'
      hud.hidden = true
      ctx.setControls('menu')
      sound.music('menu')
      screen.replaceChildren(sceneBox({ lines, last, sound: () => sound.talk(), onDone() { ctx.save.commit(); screen.replaceChildren(); then() } }))
      focusFirst()
    }

    function begin(people, mode, watch) {
      state = 'play'
      hud.hidden = false
      ctx.setControls(people > 1 ? 'shared' : 'solo')
      sound.music(stage?.type === 'boss' ? 'boss' : mode === 'vigil' ? 'watch' : 'duel')
      drawScore()
      if (stage) say(stage.name, stage.type === 'targets' ? 'Burst every paper moon' : stage.type === 'duel' ? `Take ${stage.goal} rounds` : stage.type === 'waves' ? `Hold out for ${stage.waves} waves` : 'Put it out', 2)
      else say(watch ? 'Night Watch' : 'Round 1', watch ? 'Keep the lanterns lit' : `First to ${setup.goal} rounds`, 1.6)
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
      const lanterns = () => chip('#ffc873', `${sim.lives} spare ${sim.lives === 1 ? 'lantern' : 'lanterns'}`)
      const q = sim.quest
      score.replaceChildren(...(q
        ? [chip(null, q.type === 'targets' ? `${sim.foes.length} moons left` : q.type === 'waves' ? `Wave ${Math.max(1, sim.wave)} of ${q.waves}` : stage.name), lanterns()]
        : sim.mode === 'vigil'
          ? [chip(null, `Wave ${Math.max(1, sim.wave)}`), chip(null, `${sim.score} points`), lanterns()]
          : sim.players.map(p => chip(renderer.lookOf(p).light, `${setup.teams && !stage ? (p.team ? 'B ' : 'A ') : ''}${p.bot ? (stage?.ally && p.team === 0 ? 'Ally' : 'CPU') : !stage && setup.humans > 1 ? 'P' + (p.seat + 1) : 'You'} ${sim.scores[p.seat]}`))))
    }

    function endStage(won) {
      const talk = won && SCENES[stage.id]?.after
      if (talk && !data.seen[stage.id + ':after']) { data.seen[stage.id + ':after'] = 1; banner.classList.add('off'); boss.hidden = true; return scene(talk, 'Continue', () => endStage(won)) }
      state = 'results'
      ctx.setControls('menu')
      banner.classList.add('off'); boss.hidden = true
      const i = STAGES.indexOf(stage), falls = sim.falls, stars = won ? starsFor(stage, { falls, time: played }) : 0
      if (won) {
        data.story[stage.id] = Math.max(stars, data.story[stage.id] || 0)
        if (stage.type === 'boss' && !data.bosses.includes(stage.boss)) data.bosses.push(stage.boss)
        sound.win()
      } else sound.lose()
      for (const p of sim.players) if (!p.bot) data.knockouts += p.kills
      if (stage.type === 'duel') { data.matches++; if (won) data.wins++ }
      ctx.save.commit()
      const last = i === STAGES.length - 1
      const s = stage
      screen.replaceChildren(stageResult({
        title: !won ? 'Your light went out' : last ? 'Dawn at last' : `${s.name}: cleared`,
        line: !won ? s.text : last ? 'The moon is lit and so is every lantern in Wickhollow. Night Watch is waiting if you miss the dark.' : `Next: ${STAGES[i + 1].name}.`,
        won, stars, stage: s, falls, time: played,
        onNext: won && !last ? () => { stage = STAGES[i + 1]; start() } : null,
        onAgain: start, onSetup: showSetup, onExit: () => ctx.exit(),
      }))
      focusFirst()
    }

    const focusFirst = () => { const first = screen.querySelector('[data-first]'); if (first && ctx.input.device !== 'touch') first.focus() }

    function finish(winner) {
      if (stage) return endStage(sim.players.some(p => !p.bot && p.team === winner))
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
      focusFirst()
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

    const color = seat => renderer.lookOf(sim.players[seat]).light
    function handle(e) {
      const live = state === 'play'
      if (live) {
        const fn = sound[e.type]
        if (fn) fn(e.x, e.kind ?? e.how ?? e.dead)
      }
      switch (e.type) {
        case 'jump': case 'land': renderer.burst(e.x, e.y, 'rgba(220,215,235,0.7)', 5, 90, { add: false, g: 120, r: 2.5, life: 0.35 }); if (e.type === 'land') renderer.look(e.seat).squash = 0.45; else renderer.look(e.seat).squash = -0.25; break
        case 'leap': renderer.burst(e.x, e.y, color(e.seat), 12, 200, { g: 200, life: 0.4 }); renderer.ring(e.x, e.y, color(e.seat), 30); break
        case 'clash': if (live) renderer.word(e.x, e.y - 20, 'Clash!', '#fff6d8'); renderer.burst(e.x, e.y, '#fff6d8', 18, 300, { r: 2, life: 0.3 }); renderer.ring(e.x, e.y, '#ffffff', 36); break
        case 'clang': renderer.burst(e.x, e.y, '#dcd4f0', 10, 240, { r: 2, life: 0.3 }); renderer.ring(e.x, e.y, '#cfc6e6', 26); break
        case 'bramble': renderer.burst(e.x, e.y, '#b4e04a', 16, 200, { life: 0.5 }); renderer.ring(e.x, e.y, '#b4e04a', 40); break
        case 'fizz': renderer.burst(e.x, e.y, '#ff7ad0', 6, 120, { g: 0, r: 2, life: 0.3 }); break
        case 'tell': renderer.ring(e.x, e.y, '#ff5a6e', 30); break
        case 'spit': renderer.burst(e.x, e.y, '#ff7ad0', 6, 140, { g: 0, life: 0.25 }); break
        case 'dash': renderer.burst(e.x, e.y, color(e.seat), 10, 120, { g: 0, life: 0.35 }); break
        case 'shoot': renderer.burst(e.x + Math.cos(e.aim) * 20, e.y + Math.sin(e.aim) * 20, '#fff0c8', 4, 120, { g: 0, life: 0.2 }); break
        case 'stick': case 'ping': renderer.burst(e.x, e.y, '#ffdca0', 7, 180, { r: 2, life: 0.35 }); break
        case 'pickup': renderer.ring(e.x, e.y, '#fff0c0', 22); break
        case 'catch': if (live) renderer.word(e.x, e.y - 30, 'Caught!', '#ffffff'); renderer.ring(e.x, e.y, '#ffffff', 50); renderer.burst(e.x, e.y, '#fff6d8', 16, 260, { g: 0 }); break
        case 'ward': renderer.ring(e.x, e.y, '#ffe9c0', 70); renderer.burst(e.x, e.y, '#ffe9c0', 24, 300); break
        case 'charm': renderer.ring(e.x, e.y, '#ffd873', 60); renderer.burst(e.x, e.y, '#ffd873', 24, 240, { up: 100 }); break
        case 'chest': renderer.ring(e.x, e.y, '#ffd873', 40); break
        case 'spawn': renderer.ring(e.x, e.y, '#9c88ff', 36); break
        case 'foehit':
          if (e.kind === 'target') { renderer.burst(e.x, e.y, '#ffe7a0', 26, 320); renderer.ring(e.x, e.y, '#fff2c0', 44) }
          else if (e.kind === 'bolt') { renderer.burst(e.x, e.y, '#ff7ad0', 8, 160, { g: 0, life: 0.3 }); break }
          else renderer.burst(e.x, e.y, '#a993ff', e.dead ? 22 : 8, 260)
          if (live && BOSS_NAMES[e.kind]) {
            renderer.burst(e.x, e.y, '#ffd0a0', 24, 340); renderer.shake = 6; slow = 0.15; slowFor = 0.09
            if (e.dead) { renderer.burst(e.x, e.y, '#fff0c8', 70, 520, { r: 5, life: 1.3 }); renderer.ring(e.x, e.y, '#ffffff', 220); renderer.flash = 1; renderer.punch(e.x, e.y); slow = 0.2; slowFor = 0.8 }
          } else if (live && e.dead) { slow = 0.15; slowFor = Math.max(slowFor, 0.05) }
          break
        case 'slam': renderer.ring(e.x, e.y, '#ffb060', 110); renderer.burst(e.x, e.y, 'rgba(240,200,170,0.8)', 22, 260, { add: false, g: 500 }); renderer.shake = 10; if (live) sound.boom(); break
        case 'eclipse': renderer.ring(e.x, e.y, '#b0a4ff', 130); renderer.burst(e.x, e.y, '#b0a4ff', 30, 300, { g: 0, life: 0.6 }); if (live) sound.eclipse(e.x); break
        case 'ringburst': renderer.ring(e.x, e.y, '#ff7ad0', 150); renderer.shake = 5; if (live) sound.spit(e.x); break
        case 'warn': renderer.ring(e.x, e.y, '#ff5a6e', 90); if (live) sound.toll(); break
        case 'boom': renderer.burst(e.x, e.y, '#ff9a40', 40, 420, { r: 4 }); renderer.ring(e.x, e.y, '#ffb060', 90); renderer.shake = 9; break
        case 'out':
          renderer.burst(e.x, e.y, color(e.seat), 34, 380, { r: 4, life: 0.9 }); renderer.burst(e.x, e.y, '#fff4d0', 12, 200)
          renderer.burst(e.x, e.y - 10, 'rgba(40,30,55,0.8)', 10, 80, { add: false, g: -120, r: 6, life: 0.8 })
          renderer.ring(e.x, e.y, color(e.seat), 80); renderer.shake = 7; if (live) renderer.flash = 0.6
          renderer.husk(e.x, e.y, renderer.lookOf(sim.players[e.seat]))
          if (live && !sim.players[e.seat].bot) ctx.input.rumble(0.9, 180)
          if (live) shout(e)
          break
      }
      if (!live) return
      if (e.type === 'toll') say('The snuffer is out', 'Finish it before it finds you', 1.8)
      if (e.type === 'wave') { say(`Wave ${e.wave}`, null, 1.4); if (!stage) noteWave() }
      if (e.type === 'boss') { bossName.textContent = BOSS_NAMES[e.kind]; boss.hidden = false; sound.toll() }
      if (e.type === 'victory') {
        wait = 1.7; state = 'won'
        // every lantern colour goes up at once
        for (const [i, a] of ARCHERS.entries()) { const x = 200 + i * 290, y = 200 + (i % 2) * 120; renderer.burst(x, y, a.light, 36, 420, { r: 3.5, life: 1.2, up: 160 }); renderer.ring(x, y, a.light, 120) }
        if (stage?.type !== 'boss') renderer.flash = 0.5
      }
      if (e.type === 'cleared') { sound.round(); say('Wave cleared', null, 1.4) }
      if (e.type === 'charm') say(CHARMS[e.charm].name, null, 0.9)
      if (e.type === 'dusk') { if (stage) endStage(false); else { noteWave(); finish(null) } }
      if (e.type === 'round') {
        sound.round()
        const champs = sim.players.filter(p => p.team === e.winner)
        say(e.winner == null ? 'Nobody left standing' : `${champs.map(nameOf).join(' and ')} ${champs.length > 1 || (champs[0] && nameOf(champs[0]) === 'You') ? 'take' : 'takes'} the round`, null, 2)
        wait = 2.2; state = 'between'
      }
      if (['out', 'foehit', 'return', 'wave', 'round'].includes(e.type)) { const was = state; state = 'play'; drawScore(); state = was }
    }

    /** A knockout: name it, and lean in on the one that settles the round. */
    function shout(e) {
      const by = e.by != null && e.by !== e.seat ? sim.players[e.by] : null
      const word = e.how === 'stomp' ? 'Stomp!' : e.how === 'boom' ? 'Boom!' : e.how === 'dark' ? 'Snuffed!' : e.how === 'thorn' ? 'Snagged!' : e.by === e.seat ? 'Own goal!' : 'Skewered!'
      renderer.word(e.x, e.y - 30, word, by ? renderer.lookOf(by).light : '#ffd0d8')
      const left = new Set(sim.players.filter(p => p.alive).map(p => p.team))
      if (sim.mode === 'duel' && left.size <= 1) { slow = 0.3; slowFor = 0.55; renderer.punch(e.x, e.y) } else { slow = 0.12; slowFor = 0.08 }
    }

    function nextRound() {
      const champ = sim.players.find(p => sim.scores[p.seat] >= (stage ? stage.goal : setup.goal))
      if (champ) return finish(champ.team)
      sim.newRound()
      renderer.newRound()
      state = 'play'
      say(`Round ${++round}`, null, 1.1)
    }

    showSetup()

    return {
      update(dt) {
        if (dead || state === 'scene') return
        // hit-stop and slow motion shrink the step, so no button press is ever skipped
        const step = slowFor > 0 ? dt * slow : dt
        slowFor -= dt
        if (state === 'play' || state === 'between') played += step
        if (bannerFor > 0 && (bannerFor -= dt) <= 0) banner.classList.add('off')
        const cmds = sim.players.map(p => (p.bot ? bots[p.seat].think(sim, nav, step) : readCommand(ctx.input, p.seat)))
        sim.step(cmds, step)
        for (const p of sim.players) p.guide = !p.bot && p.drawing && level < 2 ? { aim: p.assist ? sim.assistAim(p, p.aim, p.assist) : p.aim, length: level === 0 ? 42 : 20 } : null
        if (sim.boss && !boss.hidden) bossBar.style.transform = `scaleX(${Math.max(0, sim.boss.hp) / sim.boss.max})`
        if (state === 'won' && (wait -= dt) <= 0) endStage(true)
        const events = sim.events.splice(0)
        for (const e of events) handle(e)
        if (state === 'between' && (wait -= dt) <= 0) nextRound()
        if (state === 'setup' && sim.ended) sim.newRound()
      },
      render(alpha, frameDt) { renderer.draw(sim, alpha, frameDt, ctx.settings) },
      gate: { phase: () => (state === 'setup' || state === 'scene' ? 'menu' : state === 'results' ? 'over' : 'play'), sim: () => sim },
      resize(view) { renderer.resize(view, ctx.quality) },
      setQuality(q) { renderer.quality = q },
      pauseItems() {
        if (state === 'setup' || state === 'scene') return []
        return [{ label: stage ? 'Restart stage' : 'Restart match', run: start }, { label: 'Change setup', run: showSetup }]
      },
      destroy() { dead = true; clearSprites() },
    }
  },
}
