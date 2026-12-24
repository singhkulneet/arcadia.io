// Title, pickers, how to play and results. Plain DOM buttons, so touch, keys and controllers all work.
import { FIGHTERS, STAGES, TOUR, unlocked, fighterById, stageById } from './data.js'
import { el } from './hud.js'
import { TRACKS, LEVEL_NAMES } from './music.js'

const btn = (label, onclick, cls, sub) => {
  const b = el('button', cls, label, sub ? el('small', '', sub) : null)
  b.type = 'button'; b.onclick = onclick
  return b
}

export function createScreens(root, app) {
  const holder = el('div')
  root.append(holder)
  let back = null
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
        btn('Isle Tour', () => screens.tour(), 'go', save.tour >= TOUR.length ? 'All eight won. Replay any.' : `Match ${save.tour + 1} of ${TOUR.length}: ${next.name}`),
        btn('Quick brawl', () => screens.pick('quick'), '', 'You against the computer'),
        btn('Two players', () => screens.pick('versus'), '', 'Same screen: keys or controllers'),
        btn('Training', () => screens.pick('training'), '', 'Practise with no knockouts'),
        btn('Jukebox', () => screens.jukebox()),
        btn('How to play', () => screens.how()),
        btn('Exit to Arcadia', () => app.ctx.exit())))
    },

    tour() {
      app.showcase(null)
      const save = app.ctx.save.data
      const cards = el('div', 'ri-cards')
      TOUR.forEach((t, i) => {
        const open = i <= save.tour
        const foes = t.foes.map(f => (f.giant ? 'Giant ' : '') + fighterById(f.id).name).join(', ')
        const won = i < save.tour ? (save.best[i] ? ' ✓ ' + save.best[i] : ' ✓') : ''
        const b = btn(`${i + 1}. ${t.name}${won}`, () => screens.pick('tour', i), i === Math.min(save.tour, TOUR.length - 1) ? 'go' : '', open ? `${stageById(t.stage).name}, against ${foes}${t.reward && i >= save.tour ? '. Win: ' + t.reward : ''}` : 'Win the match before it')
        b.disabled = !open
        if (i === Math.min(save.tour, TOUR.length - 1)) b.dataset.first = '1'
        cards.append(b)
      })
      show('dim', bar('Isle Tour', () => screens.title()), cards)
    },

    /** Choose a fighter. mode: tour, quick, versus, training. */
    pick(mode, round, player = 0, first = null) {
      const save = app.ctx.save.data
      const two = mode === 'versus'
      const key = player ? 'fighter2' : 'fighter'
      const open = f => unlocked(f, save)
      let chosen = save[key] === 'random' ? null : fighterById(save[key])
      if (chosen && !open(chosen)) chosen = FIGHTERS[0]
      const info = el('div', 'ri-info'), roster = el('div', 'ri-roster'), buttons = new Map()
      const paint = () => {
        for (const [id, b] of buttons) b.setAttribute('aria-pressed', String(id === (chosen ? chosen.id : 'random')))
        if (!chosen) { info.replaceChildren(el('b', '', 'Random'), ' Someone different every match.'); app.showcase(null); return }
        info.replaceChildren(el('b', '', chosen.name), ` ${chosen.title}. ${chosen.blurb}`, el('div', 'ri-moves', `Special: ${chosen.labels[0]} · side: ${chosen.labels[1]} · up: ${chosen.labels[2]} · down: ${chosen.labels[3]} · burst: ${chosen.superName}`))
        app.showcase(chosen, first && first === chosen.id ? 1 : 0)
      }
      const confirm = () => {
        save[key] = chosen ? chosen.id : 'random'
        if (two && !player) return screens.pick(mode, round, 1, save[key])
        app.ctx.save.commit()
        if (mode === 'tour') app.startTour(round); else screens.stage(mode)
      }
      const add = (id, pic, label, f, locked) => {
        const b = btn(pic, () => { if (buttons.get(id).getAttribute('aria-pressed') === 'true') confirm(); else { chosen = f; app.ctx.audio.play('click'); paint() } })
        b.append(label)
        b.disabled = locked
        b.onfocus = () => { if (!locked && app.ctx.input.device !== 'touch' && b.matches(':focus-visible') && chosen !== f) { chosen = f; paint() } }
        if (f === chosen) b.dataset.first = '1'
        buttons.set(id, b); roster.append(b)
      }
      for (const f of FIGHTERS) {
        const img = el('img'); img.src = app.portraits[f.id + 0]; img.alt = ''
        if (!open(f)) img.style.filter = 'brightness(0) opacity(.55)'
        add(f.id, img, open(f) ? f.name : `Tour ${f.unlock}`, f, !open(f))
      }
      add('random', el('span', 'ri-q', '?'), 'Random', null, false)
      show('', bar(two ? `Player ${player + 1}, choose` : 'Choose your fighter', () => player ? screens.pick(mode, round, 0) : mode === 'tour' ? screens.tour() : screens.title(), btn('Ready ›', confirm, 'go')), roster, info)
      paint()
    },

    stage(mode) {
      app.showcase(null)
      const save = app.ctx.save.data
      const slots = mode === 'versus' ? save.extra : mode === 'training' ? 1 : save.foes
      const draw = () => {
        const cards = el('div', 'ri-cards')
        const card = (id, name, note) => {
          const b = btn(name, () => { save.stage = id; app.ctx.save.commit(); app.startFree(mode) }, '', note)
          if (id === save.stage) { b.dataset.first = '1'; b.className = 'go' }
          cards.append(b)
        }
        for (const s of STAGES) card(s.id, s.name, s.note)
        card('random', 'Random isle', 'Let the wind choose.')
        const cycle = (label, value, values, names, set) => btn(`${label}: ${names(value)}`, () => { set(values[(values.indexOf(value) + 1) % values.length]); app.ctx.audio.play('click'); draw() })
        const opt = (label, key, values, names = v => v) => cycle(label, save[key], values, names, v => { save[key] = v })
        const opts = el('div', 'ri-opts')
        if (mode !== 'training') {
          opts.append(mode === 'versus' ? opt('Extra CPU fighters', 'extra', [0, 1, 2]) : cycle('Opponents', save.foes, [1, 2, 3], v => v, v => { save.foes = v; screens.stage(mode) }),
            opt('Lives', 'stocks', [1, 2, 3, 5]), opt('Items', 'items', [true, false], v => v ? 'On' : 'Off'))
        }
        const names = el('div', 'ri-opts')
        const pool = ['random', ...FIGHTERS.filter(f => unlocked(f, save)).map(f => f.id)]
        for (let i = 0; i < slots; i++) names.append(cycle(mode === 'training' ? 'Dummy' : `CPU ${i + 1}`, pool.includes(save.picks[i]) ? save.picks[i] : 'random', pool, v => v === 'random' ? 'Random' : fighterById(v).name, v => { save.picks[i] = v }))
        show('dim', bar('Set up the brawl', () => screens.pick(mode)), opts, names, cards)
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
        ['Burst', (d === 'keys' ? 'I or V. ' : d === 'pad' ? 'LB. ' : 'Burst button. ') + 'Fill the gold bar by fighting, then unleash your big move.'],
        ['Items', 'Apple heals. Bomb: attack to throw. Mallet hits hard. Star powers you up.'],
      ]
      const dl = el('dl', 'ri-how')
      for (const [k, v] of rows) dl.append(el('dt', '', k), el('dd', '', v))
      const two = d === 'touch' ? null : el('div', 'ri-how', 'Two players on one keyboard. Player 1: WASD, Space jump, F attack, G special, H shield, R burst. Player 2: arrows, right Shift jump, comma attack, period special, slash shield, quote burst. With controllers, each player uses their own.')
      show('dim', bar('How to play', () => screens.title()), dl, two)
    },

    results(r) {
      const rows = el('table')
      rows.append(el('tr', '', el('th', '', ''), el('th', '', 'Knockouts'), el('th', '', 'Falls'), el('th', '', 'Damage dealt')))
      for (const f of r.rows) rows.append(el('tr', '', el('th', '', f.name), el('td', '', String(f.kos)), el('td', '', String(f.falls)), el('td', '', String(Math.round(f.dealt)))))
      const actions = el('div', 'ri-opts')
      if (r.next != null) actions.append(btn('Next match ›', () => screens.pick('tour', r.next), 'go'))
      const again = btn(r.won ? 'Play again' : 'Try again', r.again, r.next == null ? 'go' : '')
      actions.append(again, btn('Menu', () => app.toTitle()))
      back = () => app.toTitle()
      show('dim', el('div', 'ri-result', el('h2', '', r.title), r.note ? el('div', '', r.note) : null, rows, actions))
    },
  }
  return screens
}
