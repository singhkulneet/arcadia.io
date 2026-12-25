// Ink Riot: a chaotic stick-figure brawler. sim.js is the fight, render.js draws it, screens.js holds the menus.
import { World, makeRng } from './sim.js'
import { makeBrain, think, SKILL } from './ai.js'
import { Renderer } from './render.js'
import { Screens } from './screens.js'
import { SONGS } from './music.js'
import { STORY } from './story.js'
import { TOUR, ARENAS, ARENA_IDS, INKS, HATS, FOE_INKS, WEAPONS, RULES, HELPERS } from './data.js'

const solo = {
  actions: {
    jump: { keys: ['Space', 'KeyW', 'ArrowUp'], pad: ['A'], label: 'Jump' },
    attack: { keys: ['KeyJ', 'KeyF', 'Enter'], pad: ['X', 'RT'], label: 'Hit' },
    throw: { keys: ['KeyK', 'KeyG'], pad: ['B', 'RB', 'Y'], label: 'Throw or kick' },
    burst: { keys: ['KeyL', 'KeyE'], pad: ['LB', 'LT'], label: 'Ink burst' },
  },
  axes: {
    x: { neg: ['ArrowLeft', 'KeyA'], pos: ['ArrowRight', 'KeyD'], pad: 'LX', label: 'Move' },
    y: { neg: ['ArrowUp', 'KeyW'], pos: ['ArrowDown', 'KeyS'], pad: 'LY', label: 'Aim or duck' },
  },
  touch: { left: { type: 'stick', x: 'x', y: 'y' }, right: [{ action: 'attack', label: 'Hit', size: 'l' }, { action: 'jump', label: 'Jump' }, { action: 'throw', label: 'Throw' }, { action: 'burst', label: 'Burst', size: 's' }] },
}

const seat = p => ({ left: { type: 'stick', x: p + 'x', y: p + 'y' }, right: [{ action: p + 'attack', label: 'Hit', size: 'l' }, { action: p + 'jump', label: 'Jump' }, { action: p + 'throw', label: 'Throw' }, { action: p + 'burst', label: 'Burst', size: 's' }] })
const duo = {
  actions: {
    p1jump: { keys: ['KeyW', 'Space'], pad: ['A'], label: 'P1 jump' },
    p1attack: { keys: ['KeyF'], pad: ['X', 'RT'], label: 'P1 hit' },
    p1throw: { keys: ['KeyG'], pad: ['B', 'RB', 'Y'], label: 'P1 throw' },
    p1burst: { keys: ['KeyH'], pad: ['LB', 'LT'], label: 'P1 burst' },
    p2jump: { keys: ['ArrowUp'], pad2: ['A'], label: 'P2 jump' },
    p2attack: { keys: ['Comma', 'Numpad1'], pad2: ['X', 'RT'], label: 'P2 hit' },
    p2throw: { keys: ['Period', 'Numpad2'], pad2: ['B', 'RB', 'Y'], label: 'P2 throw' },
    p2burst: { keys: ['Slash', 'Numpad3'], pad2: ['LB', 'LT'], label: 'P2 burst' },
  },
  axes: {
    p1x: { neg: ['KeyA'], pos: ['KeyD'], pad: 'LX', label: 'P1 move' }, p1y: { neg: ['KeyW'], pos: ['KeyS'], pad: 'LY', label: 'P1 aim' },
    p2x: { neg: ['ArrowLeft'], pos: ['ArrowRight'], pad2: 'LX', label: 'P2 move' }, p2y: { neg: ['ArrowUp'], pos: ['ArrowDown'], pad2: 'LY', label: 'P2 aim' },
  },
  touch: { seats: [seat('p1'), seat('p2')] },
}

const newSave = () => ({ stars: TOUR.map(() => 0), unlocked: 1, wave: 0, wins: 0, kos: 0, ink: 0, hat: 0, players: 1, brawl: { cpus: 1, target: 3, arena: 'random' }, survivalArena: 'desk', combo: 0 })

export default {
  id: 'ink-riot',
  saveVersion: 1,
  newSave,
  describe: d => `Tour ${d.stars.filter(Boolean).length}/${TOUR.length}${d.wave ? `, best wave ${d.wave}` : ''}`,
  controls: { sets: { solo, duo, menu: { ui: true } }, start: 'menu' },

  async create(ctx) {
    const save = ctx.save.data
    // Saves from before the fifth world: give the new pages a place, and open the first of them to anyone who had finished.
    while (save.stars.length < TOUR.length) save.stars.push(0)
    for (let i = save.unlocked; i < TOUR.length && save.stars[i - 1]; i++) save.unlocked = i + 1
    const rules = ctx.difficulty.mix(RULES), skill = ctx.difficulty.mix(SKILL)
    let level = ctx.difficulty.level
    ctx.difficulty.onChange(d => { level = d.level; if (world) for (const f of world.fighters) if (!f.human) { f.power = rules.foePower; f.speedScale = rules.foeSpeed; f.rest = rules.foeRest } })
    const view = new Renderer(ctx.canvas)
    view.setQuality(ctx.quality)
    view.resize(ctx.view)
    let match = null, world = null, attract = 0, paused = false
    let seed = (Date.now() % 100000) + 1

    const screens = new Screens(ctx, {
      tour: (i, talk) => talk ? openTour(i) : startTour(i),
      brawl: () => startBrawl(),
      survival: () => startSurvival(),
    })

    const newWorld = (arena, opts) => {
      world = new World(arena, { seed: seed++, assist: ctx.difficulty.assist, ...opts })
      view.reduced = ctx.settings.reducedMotion
      view.setWorld(world)
      return world
    }

    // ---- people and computers
    const spawnAt = i => { const s = ARENAS[world.arenaId].spawns; return s[i % s.length] }
    function addHuman(n, team) {
      const [x, y] = spawnAt(n)
      let ink = INKS[save.ink].color
      if (n === 1) ink = INKS[save.ink === 1 ? 0 : 1].color
      const f = world.addFighter({ x, y, team, color: ink, hat: n === 0 ? save.hat : (save.hat + 1) % 3, human: true, name: match.humanCount === 2 ? `P${n + 1}` : 'You', invuln: 1 })
      f.power = rules.humanPower; f.armor = rules.humanArmor; f.slot = n
      match.humans.push(f)
      return f
    }
    function addFoe(spec, team, where, i) {
      const [x, y] = where
      const boss = !!spec.boss
      const f = world.addFighter({
        x, y, team, weapon: spec.weapon, hp: Math.round(spec.hp * rules.foeHp), size: spec.size, boss: spec.boss, move: spec.move, invuln: spec.invuln,
        color: spec.ink || FOE_INKS[i % FOE_INKS.length], hat: boss ? (spec.boss === 'Fair Copy' ? save.hat : spec.boss === 'The Shredder' || spec.boss === 'The Editor' ? 7 : spec.boss === 'The Smudge King' ? 6 : spec.boss === 'The Headmaster' ? 5 : 2) : spec.hat || 0,
      })
      f.power = rules.foePower; f.speedScale = rules.foeSpeed; f.rest = rules.foeRest
      f.ai = makeBrain(skill, world.rng)
      if (boss) f.ammo = WEAPONS[spec.weapon].ammo ? 99 : 0
      return f
    }
    /** A computer fighter on the players' side. */
    function addAlly(spec, where) {
      const f = world.addFighter({ x: where[0], y: where[1], team: 0, weapon: spec.weapon, hp: spec.hp, size: spec.size, color: spec.ink, hat: spec.hat, name: spec.name })
      f.power = 0.55; f.ai = makeBrain(SKILL[1], world.rng); f.ally = true
      return f
    }

    function begin(m) {
      match = m
      match.humans = []; match.done = 0; match.slow = 0; match.stop = 0; match.time = 0
      screens.hide(); screens.clearHud()
      ctx.setControls(match.humanCount === 2 ? 'duo' : 'solo')
      ctx.input.clear()
    }
    function ready() {
      match.world = world
      screens.updateHud(match)
      ctx.audio.song(SONGS[ARENAS[world.arenaId].song]); ctx.audio.intensity(0.85)
    }

    /** From the menu or "Next page": the story's lines first, if the person has them on. */
    function openTour(i) {
      if (save.story === false || !STORY[i]) return startTour(i)
      if (match) { match = null; screens.clearHud(); ctx.setControls('menu'); ctx.audio.song(SONGS.menu) }
      startAttract(TOUR[i].arena) // the talk happens on the page it is about
      screens.show('story', { i, done: () => startTour(i) })
    }

    function startTour(i) {
      const page = TOUR[i]
      begin({ mode: 'tour', page: i, humanCount: save.players, label: `Page ${i + 1}: ${page.name}` })
      newWorld(page.arena, { drops: i === 0 ? 9 : 7, perks: i === 0 ? 14 : 10 })
      for (let n = 0; n < match.humanCount; n++) addHuman(n, 0)
      if (page.ally) { const [x, y] = spawnAt(match.humanCount === 1 ? 2 : 0); addAlly(page.ally, [x + 50, y - 200]) }
      page.foes.forEach((spec, k) => { const [x, y] = spawnAt(k + match.humanCount + (match.humanCount === 1 && k === 0 ? 0 : 0)); addFoe(spec, 1, [x + (k > 2 ? 60 : 0), y - (k > 2 ? 220 : 0)], k) })
      ready()
      screens.banner(page.boss ? page.foes[0].boss + '!' : 'Fight!', page.boss ? '#ff6b5e' : '#ffd23f', page.boss ? 1.6 : 1)
      if (i === 0 && !save.stars[0]) screens.hint(ctx.input.device === 'touch' ? 'Walk over a weapon to grab it. Throw works as a flying kick with empty hands.' : `Walk over a weapon to grab it. ${ctx.input.hint('attack') || 'X'} hits, ${ctx.input.hint('throw') || 'B'} throws or kicks.`, 8)
    }

    function startBrawl(scores, round = 1, arenaOrder) {
      const b = save.brawl, humanCount = save.players
      const cpus = Math.min(4 - humanCount, Math.max(humanCount === 2 ? 0 : 1, b.cpus))
      begin({ mode: 'brawl', humanCount, cpus, target: b.target, scores: scores || Array(humanCount + cpus).fill(0), round, label: '' })
      const arena = b.arena === 'random' ? ARENA_IDS[(round - 1 + (arenaOrder ?? (arenaOrder = Math.floor(makeRng(seed)() * ARENA_IDS.length)))) % ARENA_IDS.length] : b.arena
      match.arenaOrder = arenaOrder
      newWorld(arena, { drops: 3.8, perks: 8, perksForAll: true })
      for (let n = 0; n < humanCount; n++) addHuman(n, n)
      for (let k = 0; k < cpus; k++) {
        const f = addFoe({ weapon: 'fists', hp: 100 / rules.foeHp * (level === 0 ? 0.8 : 1), ink: ['#8ee64b', '#b48cff', '#ffa14a'][k] }, humanCount + k, spawnAt(humanCount + k), k)
        f.hp = f.maxHp
      }
      match.names = world.fighters.map((f, i) => f.name || `CPU ${i - humanCount + 1}`)
      match.colors = world.fighters.map(f => f.color)
      match.label = `Round ${round}  |  ` + match.scores.map((s, i) => `${match.names[i]}: ${s}`).join('   ')
      ready()
      screens.banner(`Round ${round}`, '#ffd23f', 0.9)
    }

    function startSurvival() {
      begin({ mode: 'survival', humanCount: save.players, wave: 0, next: 0.8, label: 'Get ready', kills: 0 })
      newWorld(save.survivalArena, { drops: 6, perks: 9 })
      for (let n = 0; n < match.humanCount; n++) addHuman(n, 0)
      ready()
    }

    function nextWave() {
      const n = ++match.wave
      const rng = world.rng
      const boss = n % 5 === 0
      const count = boss ? 1 + Math.min(2, Math.floor(n / 10)) : Math.min(5, 1 + Math.floor((n + (level > 0 ? 1 : 0)) / 2))
      const pool = ['fists', 'fists', 'ruler', 'pencil', 'stapler', 'umbrella', 'square', 'glue', 'hammer', 'plane', 'bands', 'pen', 'marker', 'eraser'].slice(0, Math.min(14, 2 + n))
      // Fallen bodies and last wave's computer fighters leave the page.
      world.fighters = world.fighters.filter(f => f.human)
      for (const f of match.humans) {
        if (f.dead) { // back for the next wave, at half health
          const [x, y] = spawnAt(f.slot)
          Object.assign(f, { dead: false, down: 0, deadFor: 0, hp: 50, x, y: y - 250, vx: 0, vy: 0, invuln: 2, weapon: 'fists' }); world.pose(f, 1)
        } else f.hp = Math.min(f.maxHp, f.hp + rules.heal)
      }
      for (let k = 0; k < count; k++) {
        const side = k % 2 ? 0.2 + rng() * 0.2 : 0.6 + rng() * 0.2
        const at = [1600 * side, -40 - k * 90]
        const spec = boss && k === 0 ? { weapon: ['hammer', 'stapler', 'pencil', 'umbrella'][n / 5 % 4 | 0], hp: 180 + n * 14, boss: ['Big Blot', 'Sir Staples', 'The Headmaster', 'The Shredder'][n / 5 % 4 | 0], move: ['quake', 'barrage', 'charge', 'storm'][n / 5 % 4 | 0], size: 1.65, ink: '#ffb020' } : { weapon: pool[Math.floor(rng() * pool.length)], hp: 40 + Math.min(40, n * 3) }
        addFoe(spec, 1, at, k)
      }
      match.label = `Wave ${n}`
      screens.banner(boss ? `Wave ${n}: boss!` : `Wave ${n}`, boss ? '#ff6b5e' : '#ffd23f', 1)
      if (n - 1 > save.wave) { save.wave = n - 1; ctx.save.commit() }
    }

    function toMenu(screen = 'home') {
      match = null
      screens.clearHud()
      ctx.setControls('menu')
      startAttract()
      screens.show(screen)
      ctx.audio.song(SONGS.menu)
    }

    function startAttract(arena) {
      newWorld(arena || ARENA_IDS[Math.floor(makeRng(seed * 31)() * ARENA_IDS.length)], { drops: 3, assist: 0 })
      for (let k = 0; k < 4; k++) {
        const [x, y] = spawnAt(k)
        const f = world.addFighter({ x, y, team: k, color: ['#38d6ff', '#ff6b5e', '#8ee64b', '#b48cff'][k], weapon: k === 1 ? 'ruler' : k === 2 ? 'pencil' : 'fists' })
        f.ai = makeBrain(1, world.rng); f.power = 0.6
      }
      attract = 0
    }

    // ---- the end of a round
    function decide() {
      const alive = world.fighters.filter(f => !f.dead)
      if (match.mode === 'brawl') {
        if (new Set(alive.map(f => f.team)).size <= 1) { match.done = 2.2; match.winner = alive[0] ? alive[0].team : -1; slowmo(); if (alive[0]) { match.scores[match.winner]++; screens.banner(`${match.names[match.winner]} ${match.names[match.winner] === 'You' ? 'win' : 'wins'} the round`, match.colors[match.winner], 1.8) } else screens.banner('Draw!', '#f6f3ea', 1.8) }
        return
      }
      const humansUp = match.humans.some(f => !f.dead)
      const foesUp = alive.some(f => f.team !== 0)
      if (!humansUp) { match.done = 2.2; match.lost = true; slowmo(); screens.banner(match.humanCount === 2 ? 'You both got smudged' : 'Smudged!', '#ff6b5e', 2) }
      else if (!foesUp) {
        if (match.mode === 'tour') { match.done = 2.6; slowmo(); screens.banner('Page cleared!', '#8ee64b', 2); ctx.audio.play('win'); for (const f of world.fighters) if (!f.dead && f.team === 0) f.cheer = true }
        else if (match.wave && !match.next) { match.next = 2; screens.banner('Wave cleared', '#8ee64b', 1); ctx.audio.play('coin') }
      }
    }
    const slowmo = () => { match.slow = ctx.settings.reducedMotion ? 0 : 1.1; view.focus = lastKo }

    function finish() {
      const m = match
      const out = { lines: [], buttons: [] }
      const menu = ['Ink Riot menu', () => toMenu()]
      if (m.mode === 'tour') {
        const i = m.page
        if (m.lost) {
          out.title = 'Smudged'
          out.lines = [`${TOUR[i].name} got the better of you. Weapons lying around help.`]
          out.buttons = [['Try again', () => startTour(i)], menu]
          ctx.audio.play('lose')
        } else {
          const health = m.humans.reduce((s, f) => s + Math.max(0, f.hp) / f.maxHp, 0) / m.humans.length
          out.title = 'Cleared!'
          out.stars = health > 0.6 ? 3 : health > 0.25 ? 2 : 1
          const before = save.stars.filter(Boolean).length
          save.stars[i] = Math.max(save.stars[i], out.stars)
          save.unlocked = Math.max(save.unlocked, Math.min(TOUR.length, i + 2))
          ctx.save.commit()
          const pages = save.stars.filter(Boolean).length
          const unlocked = [...INKS, ...HATS].filter(x => x.need > before && x.need <= pages).map(x => x.name)
          if (unlocked.length) out.lines.push(`Unlocked: ${unlocked.join(', ')}. Find it under Ink and hats.`)
          if (STORY[i] && STORY[i].outro) out.lines.unshift(STORY[i].outro)
          if (i === TOUR.length - 1) out.lines.push('You finished the tour.')
          const ending = () => { toMenu(); screens.show('ending', { done: () => screens.show('tour') }) }
          out.buttons = i < TOUR.length - 1 ? [['Next page', () => openTour(i + 1)], ['Again', () => startTour(i)], menu] : [[STORY.length === TOUR.length ? 'Continue' : 'Tour', STORY.length === TOUR.length ? ending : () => toMenu('tour')], menu]
        }
      } else if (m.mode === 'survival') {
        const reached = m.wave
        const best = reached - 1 > save.wave
        save.wave = Math.max(save.wave, reached - 1)
        ctx.save.commit()
        out.title = `Wave ${reached}`
        out.lines = [`${m.kills} ${m.kills === 1 ? 'fighter' : 'fighters'} smudged. ${best ? 'A new best!' : `Your best: ${save.wave} ${save.wave === 1 ? 'wave' : 'waves'} cleared.`}`]
        out.buttons = [['Again', startSurvival], menu]
        ctx.audio.play('lose')
      } else {
        const top = Math.max(...m.scores)
        if (top < m.target) return startBrawl(m.scores, m.round + 1, m.arenaOrder)
        const w = m.scores.indexOf(top)
        const human = w < m.humanCount
        if (human) { save.wins++; ctx.save.commit() }
        out.title = `${m.names[w]} ${m.names[w] === 'You' ? 'win!' : 'wins!'}`
        out.lines = [m.scores.map((s, i) => `${m.names[i]}: ${s}`).join('   ')]
        out.buttons = [['Rematch', () => startBrawl()], menu]
        ctx.audio.play(human ? 'win' : 'lose')
      }
      match.over = true
      ctx.setControls('menu')
      screens.clearHud()
      screens.show('results', out)
    }

    // ---- sound and feel for what the simulation reports
    let lastSwing = 0, lastKo = null
    function react(e) {
      view.event(e)
      if (match && !match.over && e.type === 'hit' && e.chain > (save.combo || 0)) save.combo = e.chain
      const a = ctx.audio, pan = e.x !== undefined ? Math.max(-0.8, Math.min(0.8, (e.x - 800) / 800)) : 0
      const quiet = !match || match.over ? 0 : 1
      if (!quiet) return
      switch (e.type) {
        case 'summon': for (let k = 0; k < e.n; k++) addFoe({ ...HELPERS[e.kind || 'smudge'], invuln: 0.6 }, e.team, [Math.max(80, Math.min(1520, e.x + (k ? 150 : -150))), -40 - k * 60], k + 3); a.synth({ type: 'sawtooth', from: 90, to: 320, time: 0.5, volume: 0.22, filter: 900 }); screens.banner({ copy: 'Copies!', red: 'Red ink!' }[e.kind] || 'Smudgelings!', e.kind === 'red' ? '#ff6b5e' : e.kind === 'copy' ? '#f4f7ff' : '#b48cff', 1.2); break
        case 'tell': a.synth({ type: 'square', from: 300, to: 620, time: 0.28, volume: 0.2, filter: 1800, pan }); a.play('countdown', { pan, volume: 0.35, rate: 1.4 }); break
        case 'enrage': a.synth({ type: 'sawtooth', from: 110, to: 60, time: 0.7, volume: 0.3, filter: 700 }); screens.banner(`${e.name} is furious!`, '#ff6b5e', 1.3); break
        case 'poof': a.synth({ type: 'sine', from: 700, to: 180, time: 0.2, noise: 0.8, volume: 0.2, pan }); break
        case 'presswarn': a.play('countdown', { volume: 0.5, rate: 0.8 }); break
        case 'stamp': a.play('explode', { pan, volume: 0.8, rate: 0.5 }); ctx.input.rumble(0.9, 200); break
        case 'strikewarn': a.synth({ type: 'sawtooth', from: 880, to: 880, time: 0.3, volume: 0.12, filter: 2400 }); break
        case 'strike': a.synth({ type: 'sawtooth', from: 1400, to: 200, time: 0.3, volume: 0.25, filter: 3000, noise: 0.3 }); break
        case 'beam': a.synth({ type: 'sawtooth', from: 1800, to: 500, time: 0.25, volume: 0.22, filter: 3600, pan }); match.stop = Math.max(match.stop, 0.04); break
        case 'glued': a.synth({ type: 'sine', from: 300, to: 120, time: 0.18, volume: 0.2, pan }); break
        case 'gale': a.play('whoosh', { pan, volume: 0.8, rate: 0.5 }); break
        case 'hit': {
          a.play(e.big ? 'bighit' : 'hit', { pan, volume: e.big ? 0.8 : 0.55, rate: 0.85 + Math.random() * 0.35 })
          const mine = match.humans.find(f => f.id === e.f)
          if (e.big) { match.stop = Math.max(match.stop, 0.055); ctx.input.rumble(mine ? 0.8 : 0.45, 90) }
          break
        }
        case 'ko':
          lastKo = { x: e.x, y: e.y }
          a.synth({ type: 'sawtooth', from: 420, to: 60, time: 0.3, volume: 0.22, filter: 1400, pan })
          a.play('bighit', { pan, rate: 0.7 }); match.stop = 0.1; ctx.input.rumble(1, 200)
          if (!match.humans.some(f => f.id === e.f) && (match.mode === 'brawl' || e.team !== 0)) { match.kills = (match.kills || 0) + 1; save.kos++ }
          break
        case 'burst': a.play('explode', { pan, rate: 1.3 }); a.synth({ type: 'sine', from: 140, to: 900, time: 0.35, volume: 0.3, pan }); match.stop = 0.12; ctx.input.rumble(1, 260); break
        case 'guard': a.synth({ type: 'triangle', from: 520, to: 260, time: 0.07, noise: 0.4, volume: 0.2, pan }); break
        case 'parry': a.synth({ type: 'triangle', from: 1500, to: 2400, time: 0.16, volume: 0.28, pan }); a.synth({ type: 'square', from: 900, to: 300, time: 0.05, noise: 0.6, volume: 0.14, pan }); match.stop = Math.max(match.stop, 0.07); ctx.input.rumble(0.6, 80); break
        case 'guardbreak': a.synth({ type: 'square', from: 400, to: 70, time: 0.2, noise: 0.9, volume: 0.28, pan }); break
        case 'crunch': a.play('bighit', { pan, volume: 0.7, rate: 0.6 }); a.play('land', { pan, volume: 0.6, rate: 0.7 }); match.stop = Math.max(match.stop, 0.05); break
        case 'bowl': a.play('hit', { pan, volume: 0.6, rate: 1.4 }); break
        case 'dive': a.play('whoosh', { pan, volume: 0.5, rate: 0.7 }); break
        case 'slam': a.play('explode', { pan, volume: 0.5, rate: 0.6 }); ctx.input.rumble(0.8, 160); break
        case 'dash': a.play('whoosh', { pan, volume: 0.45, rate: 1.7 }); break
        case 'perk': a.play('power', { pan, volume: 0.6 }); break
        case 'block': a.synth({ type: 'sine', from: e.broke ? 700 : 1100, to: e.broke ? 120 : 800, time: 0.12, volume: 0.22, pan }); break
        case 'thud': a.play('land', { pan, volume: 0.7, rate: 0.6 }); break
        case 'boom': a.play('explode', { pan }); match.stop = 0.08; ctx.input.rumble(1, 250); break
        case 'swing': if (world.t - lastSwing > 0.08) { lastSwing = world.t; a.play('whoosh', { pan, volume: e.heavy ? 0.6 : 0.3, rate: e.heavy ? 0.6 : 1.2 }) } break
        case 'shot': a.synth({ type: 'square', from: e.weapon === 'pen' ? 900 : 620, to: 140, time: 0.07, volume: 0.1, noise: 0.5, pan }); break
        case 'throw': a.play('whoosh', { pan, volume: 0.5, rate: 0.9 }); break
        case 'jump': case 'jump2': a.play('jump', { pan, volume: 0.22, rate: e.type === 'jump2' ? 1.35 : 1 }); break
        case 'land': a.play('land', { pan, volume: 0.3 }); break
        case 'boing': a.synth({ type: 'sine', from: 180, to: 760, time: 0.22, volume: 0.25, pan }); break
        case 'pickup': a.play('coin', { pan, volume: 0.35, rate: 1.3 }); break
        case 'clink': case 'stick': a.synth({ type: 'triangle', from: 1800, to: 900, time: 0.06, volume: 0.12, pan }); break
        case 'snap': a.synth({ type: 'square', from: 300, to: 80, time: 0.12, noise: 0.8, volume: 0.25, pan }); break
        case 'crack': case 'crumble': a.synth({ type: 'triangle', from: 220, to: 60, time: 0.18, noise: 0.9, volume: e.type === 'crack' ? 0.12 : 0.3, pan }); break
        case 'warn': a.play('countdown', { volume: 0.5 }); break
        case 'sweep': case 'gust': a.synth({ type: 'sine', from: 200, to: 420, time: 0.9, noise: 1, filter: 900, volume: 0.18, attack: 0.3 }); break
      }
    }

    // ---- input to fighters
    function readHuman(f) {
      const p = match.humanCount === 2 ? `p${f.slot + 1}` : ''
      const i = f.input, input = ctx.input
      i.x = input.axis(p + 'x'); i.y = input.axis(p + 'y')
      i.jump = input.down(p + 'jump') || input.pressed(p + 'jump')
      i.attack = input.down(p + 'attack') || input.pressed(p + 'attack')
      i.throw = input.down(p + 'throw') || input.pressed(p + 'throw')
      i.burst = input.down(p + 'burst') || input.pressed(p + 'burst')
    }

    let carry = 0
    function advance(dt) {
      for (const f of world.fighters) { if (f.ai) think(world, f, dt); else if (match) readHuman(f) }
      world.step(dt)
      for (const e of world.events) react(e)
      world.events.length = 0
    }

    startAttract()
    screens.show('home')
    ctx.audio.song(SONGS.menu)

    return {
      update(dt) {
        screens.tick(dt)
        if (!match) {
          advance(dt)
          if (world.fighters.filter(f => !f.dead).length <= 1) attract += dt
          attract += dt / 30
          if (attract > 2) startAttract()
          return
        }
        if (match.stop > 0) { match.stop -= dt; return }
        let speed = 1
        if (match.slow > 0) { match.slow -= dt; speed = 0.35; if (match.slow <= 0.25) view.focus = null }
        // Slow motion takes fewer simulation steps, not smaller ones, so the ragdolls stay steady.
        carry += speed
        while (carry >= 1) { carry -= 1; advance(dt) }
        if (match.over) return
        match.time += dt
        if (match.mode === 'survival' && match.next && !match.done && (match.next -= dt) <= 0) { match.next = 0; nextWave() }
        if (!match.done && !(match.mode === 'survival' && (match.wave === 0))) decide()
        screens.updateHud(match)
        if (match.done && (match.done -= dt) <= 0) { match.done = 0; finish() }
      },
      render(alpha, frameDt) {
        // Thumbs cover the bottom of a touchscreen, so the fight is framed a little higher.
        const inset = match && !match.over && ctx.input.device === 'touch' ? Math.min(72, ctx.view.h * 0.18) : 0
        view.draw(match && match.stop > 0 ? 1 : alpha, paused ? 0 : frameDt, inset)
      },
      resize(v) { view.resize(v) },
      setQuality(q) { view.setQuality(q) },
      gate: { phase: () => !match ? 'menu' : match.over ? 'over' : 'play' },
      pause() { paused = true },
      resume() { paused = false; if (!match && screens.name) screens.redraw() },
      pauseItems() {
        if (!match || match.over) return []
        const m = match
        return [
          { label: m.mode === 'tour' ? 'Restart page' : 'Start over', run: () => m.mode === 'tour' ? startTour(m.page) : m.mode === 'survival' ? startSurvival() : startBrawl() },
          { label: 'Ink Riot menu', run: () => toMenu() },
        ]
      },
      destroy() { view.destroy() },
      // For tests.
      debug: { get world() { return world }, get match() { return match }, startTour, startBrawl, startSurvival, toMenu, screens },
    }
  },
}
