// Title, pickers, how to play and results. Plain DOM buttons, so touch, keys and controllers all work.
import { FIGHTERS, STAGES, TOUR, unlocked, fighterById, stageById } from './data.js'
import { el } from './hud.js'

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
      let chosen = fighterById(player ? save.fighter2 : save.fighter)
      if (!unlocked(chosen, save)) chosen = FIGHTERS[0]
      const info = el('div', 'ri-info'), roster = el('div', 'ri-roster'), buttons = new Map()
      const paint = () => {
        for (const [id, b] of buttons) b.setAttribute('aria-pressed', String(id === chosen.id))
        info.replaceChildren(el('b', '', chosen.name), ` ${chosen.title}. ${chosen.blurb}`, el('div', 'ri-moves', `Special: ${chosen.labels[0]} · side: ${chosen.labels[1]} · up: ${chosen.labels[2]} · down: ${chosen.labels[3]}`))
        app.showcase(chosen, first && first === chosen.id ? 1 : 0)
      }
      const confirm = () => {
        save[player ? 'fighter2' : 'fighter'] = chosen.id
        if (two && !player) return screens.pick(mode, round, 1, chosen.id)
        app.ctx.save.commit()
        if (mode === 'tour') app.startTour(round); else screens.stage(mode)
      }
      for (const f of FIGHTERS) {
        const open = unlocked(f, save)
        const img = el('img'); img.src = app.portraits[f.id + 0]; img.alt = ''
        if (!open) img.style.filter = 'brightness(0) opacity(.55)'
        const b = btn(img, () => { if (chosen === f) confirm(); else { chosen = f; app.ctx.audio.play('click'); paint() } })
        b.append(open ? f.name : `Tour match ${f.unlock}`)
        b.disabled = !open
        b.onfocus = () => { if (open && app.ctx.input.device !== 'touch' && b.matches(':focus-visible') && chosen !== f) { chosen = f; paint() } }
        if (f === chosen) b.dataset.first = '1'
        buttons.set(f.id, b); roster.append(b)
      }
      show('', bar(two ? `Player ${player + 1}, choose` : 'Choose your fighter', () => player ? screens.pick(mode, round, 0) : mode === 'tour' ? screens.tour() : screens.title(), btn('Ready ›', confirm, 'go')), roster, info)
      paint()
    },

    stage(mode) {
      app.showcase(null)
      const save = app.ctx.save.data
      const draw = () => {
        const cards = el('div', 'ri-cards')
        for (const s of STAGES) {
          const b = btn(s.name, () => { save.stage = s.id; app.ctx.save.commit(); app.startFree(mode) }, '', s.note)
          if (s.id === save.stage) { b.dataset.first = '1'; b.className = 'go' }
          cards.append(b)
        }
        const cycle = (label, key, values, names) => btn(`${label}: ${names(save[key])}`, () => { save[key] = values[(values.indexOf(save[key]) + 1) % values.length]; app.ctx.audio.play('click'); draw() })
        const opts = el('div', 'ri-opts')
        if (mode !== 'training') {
          opts.append(cycle(mode === 'versus' ? 'Extra CPU fighters' : 'Opponents', mode === 'versus' ? 'extra' : 'foes', mode === 'versus' ? [0, 1, 2] : [1, 2, 3], v => v),
            cycle('Lives', 'stocks', [1, 2, 3, 5], v => v), cycle('Items', 'items', [true, false], v => v ? 'On' : 'Off'))
        }
        show('dim', bar('Choose an isle', () => screens.pick(mode)), opts, cards)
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
        ['Attack', (d === 'keys' ? 'J or Z. ' : d === 'pad' ? 'A. ' : '') + 'Tap for a combo. Add a direction for other moves. Hold to charge a smash.'],
        ['Special', (d === 'keys' ? 'K or X. ' : d === 'pad' ? 'B. ' : '') + 'Alone, or with side, up or down. Up special gets you back to the stage.'],
        ['Shield', (d === 'keys' ? 'L or Shift. ' : d === 'pad' ? 'Triggers. ' : '') + 'Block. Add left or right to roll. Press in mid-air to dodge.'],
        ['Items', 'Apple heals. Bomb: attack to throw. Mallet hits hard. Star powers you up.'],
      ]
      const dl = el('dl', 'ri-how')
      for (const [k, v] of rows) dl.append(el('dt', '', k), el('dd', '', v))
      const two = d === 'touch' ? null : el('div', 'ri-how', 'Two players on one keyboard. Player 1: WASD, Space jump, F attack, G special, H shield. Player 2: arrows, right Shift jump, comma attack, period special, slash shield. With controllers, each player uses their own.')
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
