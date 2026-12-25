// Title, pickers, how to play and results. Plain DOM buttons, so touch, keys and controllers all work.
import { CLASSES, FIGHTERS, STAGES, TOUR, COURSES, unlocked, fighterById, stageById, tourFoe, courseById } from './data.js'
import { ACTS, actOf } from './story.js'
import { el } from './hud.js'
import { TRACKS, LEVEL_NAMES } from './music.js'

/** One spoken line: a face, a name and the words. */
const line = (l, cls = '') => {
  let face = el('span', 'ri-bell', '🔔')
  if (l.face) { face = el('img'); face.src = l.face; face.alt = '' }
  return el('div', 'ri-line ' + cls, face, el('p', '', l.name ? el('b', '', l.name) : null, l.text))
}
const btn = (label, onclick, cls, sub) => {
  const b = el('button', cls, label, sub ? el('small', '', sub) : null)
  b.type = 'button'; b.onclick = onclick
  return b
}

export function createScreens(root, app) {
  const holder = el('div')
  root.append(holder)
  let back = null
  // Which fighter each "Random" computer place will turn out to be in the coming match.
  const rolls = []
  const show = (cls, ...kids) => {
    const s = el('div', 'ri-screen hit ' + cls, ...kids)
    holder.replaceChildren(s)
    const first = s.querySelector('[data-first]') || s.querySelector('button.go') || s.querySelector('button:not(:disabled)')
    if (first && app.ctx.input.device !== 'touch') first.focus({ preventScroll: true })
  }
  const bar = (title, onBack, ...right) => { back = onBack; return el('div', 'ri-bar', btn('‹ Back', onBack), el('h2', '', title), el('span', 'grow'), ...right) }

  const screens = {
    get back() { return back },
    clear() { holder.replaceChildren(); back = null },

    title() {
      back = null
      app.showcase(null)
      const save = app.ctx.save.data
      const next = TOUR[Math.min(save.tour, TOUR.length - 1)]
      const logo = el('h1', 'ri-logo', 'Ruckus', el('span', '', 'Isles'))
      show('title', logo, el('div', 'ri-menu',
        btn('Isle Tour', () => screens.tour(), 'go', save.tour >= TOUR.length ? 'The story is told. Replay any match.' : `${actOf(save.tour).name}, match ${save.tour + 1} of ${TOUR.length}: ${next.name}`),
        btn('Quick brawl', () => screens.pick('quick'), '', 'You against the computer'),
        btn('Challenges', () => screens.challenges(), '', 'Chime runs, Echo rush and training'),
        btn('Two players', () => screens.pick('versus'), '', 'Same screen: keys or controllers'),
        btn('Play online', () => app.online(), '', 'A friend on another device, by link'),
        btn('Jukebox', () => screens.jukebox()),
        btn('How to play', () => screens.how()),
        btn('Exit to Arcadia', () => app.ctx.exit())))
    },

    tour() {
      app.showcase(null)
      const save = app.ctx.save.data
      const list = el('div', 'ri-acts')
      let cards = null
      const label = f => f.id === 'self' ? 'the Hush' : (f.giant ? 'Giant ' : '') + (f.shade ? 'an echo of ' : '') + fighterById(f.id).name
      TOUR.forEach((t, i) => {
        const act = ACTS.find(a => a.from === i)
        if (act) { cards = el('div', 'ri-cards'); list.append(el('h3', '', act.name, el('span', '', act.title)), cards) }
        const open = i <= save.tour
        const foes = t.foes.filter(f => !f.ally).map(label).join(', ') + (t.foes.some(f => f.ally) ? ', with a friend at your side' : '')
        const won = i < save.tour ? (save.best[i] ? ' ✓ ' + save.best[i] : ' ✓') : ''
        const b = btn(`${i + 1}. ${t.name}${won}`, () => screens.pick('tour', i), i === Math.min(save.tour, TOUR.length - 1) ? 'go' : '', open ? `${stageById(t.stage).name}, against ${foes}${t.reward && i >= save.tour ? '. Win: ' + t.reward : ''}` : 'Win the match before it')
        b.disabled = !open
        if (i === Math.min(save.tour, TOUR.length - 1)) b.dataset.first = '1'
        cards.append(b)
      })
      show('dim', bar('Isle Tour', () => screens.title()), list)
    },

    /** Things to do alone, each with a best to beat. */
    challenges() {
      app.showcase(null)
      const save = app.ctx.save.data
      const cards = el('div', 'ri-stages')
      const card = (pic, name, note, best, run, first) => {
        const b = btn(pic, run)
        b.append(el('b', '', name), el('small', '', note), el('small', 'ri-best', best))
        if (first) b.dataset.first = '1'
        cards.append(b)
      }
      const picture = id => { const img = el('img', 'ri-thumb'); img.src = app.stagePreview(stageById(id)); img.alt = ''; return img }
      COURSES.forEach((c, i) => card(picture(c.stage), c.name, c.note, save.chimes[c.id] ? `Best: ${save.chimes[c.id]} points` : 'Not rung yet', () => screens.pick('chimes', c.id), !i))
      card(picture('triad'), 'Echo rush', 'Grey echoes keep coming, and keep getting better. How many can you scatter with two lives?', save.rush ? `Best: ${save.rush} echoes` : 'Not tried yet', () => screens.pick('rush'))
      card(picture('flat'), 'Training', 'Practise on a dummy with no knockouts.', '', () => screens.pick('training'))
      show('dim', bar('Challenges', () => screens.title()), cards)
    },

    /**
     * Choose who fights. mode: tour, quick, versus, training, chimes (round is the course), rush. Picking only fills the highlighted
     * place in the line-up; the button at the top right is what moves on.
     */
    pick(mode, round, slot = 0) {
      const save = app.ctx.save.data
      const open = f => unlocked(f, save)
      const openIds = () => FIGHTERS.filter(open).map(f => f.id)
      const tour = mode === 'tour' ? TOUR[round] : null, alone = mode === 'chimes' || mode === 'rush'
      const clean = id => id !== 'random' && openIds().includes(id) ? id : 'random'
      const info = el('div', 'ri-info'), roster = el('div', 'ri-roster'), lineup = el('div', 'ri-lineup'), buttons = new Map()
      const box = el('div', 'ri-preview'), names = el('div', 'ri-names')
      box.append(names)

      // Who sits where. Surprise opponents are drawn now, so you can see who is coming.
      const places = () => {
        const list = [{ tag: mode === 'versus' ? 'P1' : 'You', get: () => clean(save.fighter), set: v => { save.fighter = v } }]
        if (tour) return list.concat(tour.foes.map(f => ({ tag: f.ally ? 'Ally' : 'Rival', fixed: f, giant: f.giant, shade: f.shade, self: f.id === 'self' })))
        if (mode === 'versus') list.push({ tag: 'P2', get: () => clean(save.fighter2), set: v => { save.fighter2 = v } })
        const cpus = alone ? 0 : mode === 'versus' ? save.extra : mode === 'training' ? 1 : save.foes
        for (let i = 0; i < cpus; i++) list.push({ tag: mode === 'training' ? 'Dummy' : 'CPU', cpu: i, get: () => clean(save.picks[i]), set: v => { save.picks[i] = v; rolls[i] = null } })
        return list
      }
      const roll = i => {
        const used = [save.fighter, ...rolls.filter(Boolean), ...save.picks.map(clean)]
        const fresh = openIds().filter(id => !used.includes(id))
        const pool = fresh.length ? fresh : openIds()
        return rolls[i] && openIds().includes(rolls[i]) ? rolls[i] : (rolls[i] = pool[Math.random() * pool.length | 0])
      }
      /** The fighter to show in a place, or null while it is still anyone's guess. */
      const mine = () => clean(save.fighter)
      const shown = p => p.fixed ? (p.self && mine() === 'random' ? null : fighterById(tourFoe(p.fixed, mine()))) : p.get() !== 'random' ? fighterById(p.get()) : p.cpu != null ? fighterById(roll(p.cpu)) : null
      const called = (p, f) => p.self ? 'The Hush' : (p.giant ? 'Giant ' : '') + (p.shade ? 'Echo of ' : '') + f.name

      let active = slot
      const paint = () => {
        const list = places()
        if (active >= list.length) active = list.length - 1
        const here = list[active], chosen = shown(here), random = !here.fixed && here.get() === 'random'
        lineup.replaceChildren()
        list.forEach((p, i) => {
          const f = shown(p)
          let face = el('span', 'ri-face', '?')
          if (f) { face = el('img', 'ri-face'); face.src = app.portraits[f.id + 0]; face.alt = '' }
          const b = btn(face, () => { active = i; app.ctx.audio.play('click'); paint() }, 'ri-slot')
          b.append(el('span', '', el('b', '', p.tag), el('small', '', p.self ? 'The Hush' : f ? called(p, f) + (!p.fixed && p.get() === 'random' ? ' (random)' : '') : 'Random')))
          b.setAttribute('aria-pressed', String(i === active))
          if (i && !p.tag.startsWith('P')) lineup.append(el('i', '', p.tag === 'Ally' ? '+' : list[i - 1].tag === 'You' || list[i - 1].tag === 'Ally' ? 'vs' : ''))
          else if (i) lineup.append(el('i', '', 'vs'))
          lineup.append(b)
        })
        if (mode === 'quick' || mode === 'versus') {
          const key = mode === 'versus' ? 'extra' : 'foes', min = mode === 'versus' ? 0 : 1, max = mode === 'versus' ? 2 : 3
          const step = (label, by, name) => { const b = btn(label, () => { save[key] += by; app.ctx.audio.play('click'); paint() }, 'ri-step'); b.disabled = save[key] + by < min || save[key] + by > max; b.setAttribute('aria-label', name); return b }
          lineup.append(step('−', -1, 'Fewer computer fighters'), step('+', 1, 'More computer fighters'))
        }
        for (const [id, b] of buttons) {
          b.setAttribute('aria-pressed', String(!here.fixed && id === (random ? 'random' : chosen.id)))
          b.classList.toggle('dimmed', !!here.fixed)
        }
        if (!chosen) info.replaceChildren(el('b', '', 'Random'), ' Someone different every match.')
        else info.replaceChildren(el('b', '', chosen.name), ` ${chosen.title}. ${chosen.blurb}`, el('div', 'ri-class', `${CLASSES[chosen.kind].name}: ${CLASSES[chosen.kind].text}`), el('div', 'ri-moves', `Special: ${chosen.labels[0]} · side: ${chosen.labels[1]} · up: ${chosen.labels[2]} · down: ${chosen.labels[3]}`))
        // You on the left, everyone you are up against beside you, surprise picks included.
        const first = shown(list[0]), seen = {}
        names.replaceChildren()
        app.showcase(list.map((p, i) => {
          const f = shown(p), palette = f ? seen[f.id] || 0 : 0
          if (f) seen[f.id] = 1
          const surprise = !p.fixed && p.get() === 'random'
          names.append(el('span', i === active ? 'on' : '', el('b', '', (i && p.tag !== 'Ally' && !p.tag.startsWith('P') ? 'vs ' : '') + p.tag), el('small', '', p.self ? 'The Hush' : f ? called(p, f) + (surprise ? ' (random)' : '') : 'Random'), f ? null : el('i', '', '?')))
          return { def: f, palette, giant: p.giant, shade: p.shade, lead: i === active || (i === 0 && !first) }
        }), box)
      }

      const add = (id, pic, label, locked) => {
        const b = btn(pic, () => {
          const here = places()[active]
          // A rival is set by the tour: tapping a fighter goes back to choosing your own.
          if (here.fixed) active = 0
          places()[active].set(id)
          app.ctx.audio.play('click'); paint()
        })
        b.append(label)
        b.disabled = locked
        if (id === clean(save.fighter)) b.dataset.first = '1'
        buttons.set(id, b); roster.append(b)
      }
      for (const f of Object.values(CLASSES).flatMap(c => c.ids).map(fighterById)) {
        const img = el('img'); img.src = app.portraits[f.id + 0]; img.alt = ''
        if (!open(f)) img.style.filter = 'brightness(0) opacity(.55)'
        add(f.id, img, open(f) ? f.name : `Tour ${f.unlock}`, !open(f))
      }
      add('random', el('span', 'ri-q', '?'), 'Random', false)

      const go = () => {
        const list = places()
        for (const p of list) if (p.cpu != null) roll(p.cpu)
        app.ctx.save.commit()
        if (tour) app.startTour(round); else if (alone) app.startChallenge(mode, round); else screens.stage(mode)
      }
      let isle = null
      if (tour || mode === 'chimes') {
        const s = stageById((tour || courseById(round)).stage), img = el('img'); img.src = app.stagePreview(s); img.alt = ''
        isle = el('div', 'ri-isle', img, el('span', '', el('b', '', s.name), el('small', '', s.note)))
      }
      show('pick', bar(tour ? tour.name : mode === 'chimes' ? courseById(round).name : mode === 'rush' ? 'Echo rush' : mode === 'versus' ? 'Choose your fighters' : 'Choose the fighters', () => tour ? screens.tour() : alone || mode === 'training' ? screens.challenges() : screens.title(), btn(tour ? 'Start match ›' : alone ? 'Start ›' : 'Choose stage ›', go, 'go')), el('div', 'ri-picker', el('div', 'ri-left', isle, lineup, roster, info), box))
      paint()
    },

    stage(mode) {
      app.showcase(null)
      const save = app.ctx.save.data
      let top = 0
      const draw = () => {
        const cards = el('div', 'ri-stages'), buttons = []
        const card = (id, stage) => {
          let pic = el('span', 'ri-thumb', '?')
          if (stage) { pic = el('img', 'ri-thumb'); pic.src = app.stagePreview(stage); pic.alt = '' }
          const b = btn(pic, () => { save.stage = id; app.ctx.save.commit(); app.ctx.audio.play('click'); top = b.closest('.ri-screen').scrollTop; draw() })
          b.append(el('b', '', stage ? stage.name : 'Random isle'), el('small', '', stage ? stage.note : 'Let the wind choose.'))
          b.setAttribute('aria-pressed', String(id === save.stage))
          if (id === save.stage) b.dataset.first = '1'
          buttons.push(b); cards.append(b)
        }
        for (const s of STAGES) card(s.id, s)
        card('random', null)
        const opts = el('div', 'ri-opts')
        if (mode !== 'training') {
          const cycle = (label, key, values, names = v => v) => btn(`${label}: ${names(save[key])}`, () => { save[key] = values[(values.indexOf(save[key]) + 1) % values.length]; app.ctx.audio.play('click'); draw() })
          opts.append(cycle('Lives', 'stocks', [1, 2, 3, 5]), cycle('Items', 'items', [true, false], v => v ? 'On' : 'Off'))
        }
        opts.append(btn(`Hazards: ${save.hazards ? 'On' : 'Off'}`, () => { save.hazards = !save.hazards; app.ctx.audio.play('click'); draw() }))
        const picked = save.stage === 'random' ? 'Random isle' : stageById(save.stage).name
        const start = btn('Start match ›', () => { app.ctx.save.commit(); app.startFree(mode, rolls) }, 'go')
        show('dim', bar('Choose a stage', () => screens.pick(mode), el('span', 'ri-picked', picked), start), opts, cards)
        holder.firstChild.scrollTop = top
      }
      draw()
    },

    jukebox() {
      app.showcase(null)
      const save = app.ctx.save.data
      const draw = () => {
        const cards = el('div', 'ri-cards')
        const card = (id, name, note) => {
          const b = btn(name, () => { save.track = id; app.ctx.save.commit(); app.preview(id); draw() }, save.track === id ? 'go' : '', note)
          if (save.track === id) b.dataset.first = '1'
          cards.append(b)
        }
        card('stage', 'Match the isle', 'Each arena plays its own tune.')
        card('shuffle', 'Shuffle', 'A different track every fight.')
        for (const t of TRACKS) card(t.id, t.name, 'Play in every fight.')
        const level = btn(`Music: ${LEVEL_NAMES[save.music]}`, () => { save.music = (save.music + 1) % LEVEL_NAMES.length; app.ctx.save.commit(); app.volume(save.music); draw() })
        show('dim', bar('Jukebox', () => screens.title(), level), cards)
      }
      draw()
    },

    how() {
      app.showcase(null)
      const d = app.ctx.input.device
      const rows = [
        ['Goal', 'Damage makes rivals fly further. Knock them off the screen to take a life.'],
        ['Move', d === 'touch' ? 'Left thumb. Push down on a ledge platform to drop through it.' : d === 'pad' ? 'Left stick.' : 'Arrows or WASD. Down drops through thin platforms.'],
        ['Jump', (d === 'keys' ? 'Space. ' : d === 'pad' ? 'X or Y. ' : 'Jump button. ') + 'Press again in mid-air for a second jump.'],
        ['Attack', (d === 'keys' ? 'J or Z. ' : d === 'pad' ? 'A. ' : '') + 'Tap for a combo. Hold a direction first for a quick tilt. Flick and attack together for a smash, and hold to charge it.'],
        ['Special', (d === 'keys' ? 'K or X. ' : d === 'pad' ? 'B. ' : '') + 'Alone, or with side, up or down. Up special gets you back to the stage.'],
        ['Shield', (d === 'keys' ? 'L or Shift. ' : d === 'pad' ? 'Triggers. ' : '') + 'Block. Add left or right to roll. Press in mid-air to dodge.'],
        ['Fair play', 'A neutral special needs a breather (your portrait dims). Repeated moves weaken, and any attack can swat a shot away.'],
        ['Advanced', 'Tap jump for a short hop. Hold across a launch to bend it. A parry throws shots back.'],
        ['Grab', 'Hold Shield and press Attack, then push a direction to throw. Beats shields.'],
        ['Parry', 'Raise your shield at the last instant. Press Shield as you hit the floor to roll back up.'],
        ['Classes', 'Lights string hits together. Heavies armour their smashes. Sword tips hit hardest. Archers shoot with smash, forward-tilt and forward-air. Mages strike from a step away.'],
        ['Ledge', 'Hanging from the edge: jump, climb, roll in with Shield, or climb up swinging with Attack.'],
        ['Items', 'Apple heals. Bomb: attack to throw. Bell: attack to ring it and throw back everyone near. Mallet hits hard. Star powers you up. Winged boots make you quick and springy.'],
        ['Challenges', 'Chime runs: ring all ten chimes with any attack, as fast as you can. Echo rush: echoes fly far but never stop coming.'],
      ]
      const dl = el('dl', 'ri-how')
      for (const [k, v] of rows) dl.append(el('dt', '', k), el('dd', '', v))
      const two = d === 'touch' ? null : el('div', 'ri-how', 'Two players on one keyboard. Player 1: WASD, Space jump, F attack, G special, H shield,. Player 2: arrows, right Shift jump, comma attack, period special, slash shield. With controllers, each player uses their own.')
      show('dim', bar('How to play', () => screens.title()), dl, two)
    },

    /**
     * A conversation. lines: [{ name, face (picture address or null), text }]. One line at a time; the last button starts
     * whatever comes next, and Skip goes straight there.
     */
    scene(title, lines, done) {
      app.showcase(null)
      back = null
      let i = 0
      const draw = () => {
        const last = i >= lines.length - 1
        const next = btn(last ? (title.fight ? 'Fight ›' : 'Continue ›') : 'Next ›', () => { app.ctx.audio.play('click'); if (last) done(); else { i++; draw() } }, 'go')
        next.dataset.first = '1'
        const dots = el('span', 'ri-dots', ...lines.map((l, n) => el('u', n <= i ? 'on' : '')))
        const skip = last ? null : btn('Skip', () => done())
        show('scene', el('div', 'ri-chapter', el('small', '', title.small), el('b', '', title.big)), el('span', 'grow'),
          el('div', 'ri-talk', line(lines[i]), el('div', 'ri-opts', dots, el('span', 'grow'), skip, next)))
      }
      draw()
    },

    /** A screen another part of the game fills in, with the usual bar on top. */
    custom(cls, title, onBack, right, ...kids) {
      app.showcase(null)
      show(cls, bar(title, onBack, ...(right || [])), ...kids)
    },

    results(r) {
      const rows = el('table')
      rows.append(el('tr', '', el('th', '', ''), el('th', '', 'Knockouts'), el('th', '', 'Falls'), el('th', '', 'Damage dealt')))
      for (const f of r.rows) rows.append(el('tr', '', el('th', '', f.name), el('td', '', String(f.kos)), el('td', '', String(f.falls)), el('td', '', String(Math.round(f.dealt)))))
      const actions = el('div', 'ri-opts')
      if (r.next != null) actions.append(btn('Next match ›', () => screens.pick('tour', r.next), 'go'))
      const again = btn(r.againLabel || (r.won ? 'Play again' : 'Try again'), r.again, r.next == null ? 'go' : '')
      const menu = r.menu || (() => app.toTitle())
      actions.append(again, btn('Menu', menu))
      back = menu
      show('dim', el('div', 'ri-result', el('h2', '', r.title), r.quote ? line(r.quote, 'ri-quote') : null, r.note ? el('div', '', r.note) : null, rows, actions))
    },
  }
  return screens
}
