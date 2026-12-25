// The menus drawn over the arena: main menu, fighter select, ladder, move list and results.
import { FIGHTERS, ROSTER, PALETTES, fighterById } from './fighters.js'
import { STAGES } from './stages.js'
import { STORY, NEMESIS } from './story.js'

export const LADDER = 8 // three rivals, a bonus round, one more rival, the old acquaintance, your echo, then the owner
const STEPS = ['rival', 'rival', 'rival', 'bonus', 'rival', 'nemesis', 'echo', 'boss']
export const stepOf = rung => STEPS[rung] || 'rival'

/** The opponents of one arcade run, in order. Four of the six strangers are drawn by the run's seed. */
export function ladderFor(id, seed) {
  let s = seed || 1
  const rest = ROSTER.map(f => f.id).filter(f => f !== id && f !== NEMESIS[id])
  for (let i = rest.length - 1; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [rest[i], rest[j]] = [rest[j], rest[i]] }
  return [rest[0], rest[1], rest[2], 'rig', rest[3], NEMESIS[id], id, 'voss']
}

export const paletteOpen = (save, i) => i === 0 || (i === 1 && save.wins >= 3) || (i === 2 && save.wins >= 10) || (i === 3 && Object.keys(save.cleared).length > 0)
export const bossOpen = save => Object.keys(save.cleared).length > 0
const UNLOCK = ['', 'Win 3 fights', 'Win 10 fights', 'Finish a ladder']

export function moveRows(def, hint) {
  const P = hint('punch', 'Punch'), K = hint('kick', 'Kick'), S = hint('special', 'Special'), G = hint('grab', 'Grab'), U = hint('super', 'Super'), B = hint('block', 'Block')
  return [
    ['Combo', `${P}, ${P}, ${P}`], ['Strong kick', K], ['Sweep', `↓ + ${K}`], ['Launcher', `↓ + ${P}`], ['Overhead', `→ + ${K}`], ['Head kick', `← + ${K}`], ['Throw', G], ['Guard', `${B} or hold ←`], ['Dash', 'tap → → or ← ←'],
    [def.specials.n.name, `${S}, or ↓ ↘ → ${P}`], [def.specials.f.name, `→ + ${S}, or ↓ ↘ → ${K}`], [def.specials.d.name, `↓ + ${S}, or → ↓ ↘ ${P}`], [def.specials.b.name, `← + ${S}, or ↓ ↙ ← ${K}`],
    [`${def.super.name} (full bar)`, `${U}, or ↓ ↘ → ↓ ↘ → ${P}`],
    ['Powered special (half bar)', `${U}, with any direction`], ['Parry', `tap ${B} just as a hit lands`],
    ['Break a throw', `${G} as you are grabbed`], ['Quick rise', `hold ${B} as you land`],
  ]
}

export function createScreens(ui, app) {
  let box = null
  let timer = 0
  const clear = () => { clearInterval(timer); timer = 0; if (box) box.remove(); box = null }
  const node = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e }
  const button = (label, run, { sub, cls, off, first, sound = 'click' } = {}) => {
    const e = node('button', 'hit ' + (cls || ''), label + (sub ? `<small>${sub}</small>` : ''))
    e.type = 'button'; e.disabled = !!off
    if (first) e.dataset.first = '1'
    e.onclick = () => { app.sound(sound); run() }
    return e
  }
  const focus = () => { if (box && app.device() !== 'touch') { const f = box.querySelector('[data-first]') || box.querySelector('button'); if (f) f.focus({ preventScroll: true }) } }
  const show = (items, cls) => {
    const keep = box ? box.scrollTop : 0, same = box && box.dataset.cls === (cls || '')
    clear()
    box = node('div', 'ic-screen hit ' + (cls || ''))
    box.dataset.cls = cls || ''
    for (const it of items) if (it) box.append(typeof it === 'string' ? node('div', '', it) : it)
    ui.append(box)
    if (same) box.scrollTop = keep
    focus()
  }
  const row = (...items) => { const r = node('div', 'ic-row'); r.append(...items.filter(Boolean)); return r }
  const col = (...items) => { const r = node('div', 'ic-col'); r.append(...items.filter(Boolean)); return r }

  return {
    clear, focus,

    title(save, { twoPlayer }) {
      const run = save.arcade
      show([
        '<h1>IRON CIRCUIT</h1>',
        `<p>${save.wins ? `${save.wins} wins, ${save.losses} losses. ` : ''}Difficulty: ${app.difficultyLabel()} (change it any time from Pause).</p>`,
        col(
          run && button('Continue ladder', () => app.ladder(), { cls: 'go', first: true, sub: `${fighterById(run.fighter).name}, fight ${run.rung + 1} of ${LADDER}` }),
          button('Arcade ladder', () => app.select('arcade'), { cls: run ? '' : 'go', first: !run, sub: 'The story: eight stages to the top' }),
          button(save.survival ? 'Continue survival' : 'Survival', () => app.survival(), { sub: save.survival ? `${save.survival.wins} beaten so far` : `How long can you last? Best: ${save.bestStreak || 0}` }),
          row(button('Versus', () => app.select('versus'), { sub: 'One fight against the computer' }), twoPlayer && button('Two players', () => app.select('duo'), { sub: 'Keyboard or controllers' }), button('Training', () => app.select('training'), { sub: 'Practise your combos' })),
          row(button('How to play', () => app.help()), button('Back to Arcadia', () => app.exit(), { sound: 'back' })),
        ),
      ])
    },

    /** pick: { id, palette }. title says whose turn it is. */
    select({ title, pick, save, stage, portraits, boss, onPick, onColour, onStage, onFight, onBack, fightLabel }) {
      const def = fighterById(pick.id)
      const cards = node('div', 'ic-cards')
      const list = boss && bossOpen(save) ? FIGHTERS : ROSTER
      cards.style.setProperty('--n', list.length)
      list.forEach((f, i) => {
        const b = button(`<img alt="" src="${portraits[f.id]}">${f.name.split(' ')[0]}`, () => (f.id === pick.id ? onFight() : onPick(f.id)), { cls: 'ic-card' + (f.id === pick.id ? ' on' : ''), first: f.id === pick.id })
        b.style.setProperty('--c', f.colour)
        b.setAttribute('aria-label', f.name)
        cards.append(b)
      })
      const stat = (n, v) => `<span>${n}</span><i><b style="width:${v * 20}%"></b></i>`
      const info = node('div', '', `<h2>${def.name}</h2><p><b>${def.tag}.</b> ${def.blurb}</p><div class="ic-stats">${stat('Power', def.stats.power)}${stat('Speed', def.stats.speed)}${stat('Reach', def.stats.reach)}</div>`)
      info.style.setProperty('--c', def.colour)
      const colours = row(...PALETTES.map((p, i) => button(paletteOpen(save, i) ? p.name : `🔒 ${UNLOCK[i]}`, () => onColour(i), { cls: 'ic-swatch' + (pick.palette === i ? ' on' : ''), off: !paletteOpen(save, i) })))
      const stages = onStage && row(node('span', '', 'Arena:'), ...[{ id: 'auto', name: 'Rival’s' }, ...STAGES].map(s => button(s.name, () => onStage(s.id), { cls: 'ic-swatch' + (stage === s.id ? ' on' : '') })))
      show([`<h2>${title}</h2>`, cards, info, colours, stages, row(button(fightLabel || 'Fight', onFight, { cls: 'go', sound: 'confirm' }), button('Back', onBack, { sound: 'back' }))], 'select')
    },

    ladder({ run, rival, onFight, onQuit, onAbandon }) {
      const step = stepOf(run.rung)
      const list = ladderFor(run.fighter, run.seed).map((id, i) => `${i < run.rung ? '✔' : i === run.rung ? '▶' : '·'} ${stepOf(i) === 'echo' ? 'Your echo' : stepOf(i) === 'bonus' ? 'Bonus round' : i > run.rung && (stepOf(i) === 'boss' || stepOf(i) === 'nemesis') ? '???' : fighterById(id).name.split(' ')[0]}`).join(' &nbsp; ')
      show([
        `<h2>Stage ${run.rung + 1} of ${LADDER}</h2>`,
        `<p>${run.rung === 0 ? STORY[run.fighter].start[0] : step === 'echo' ? 'The next one wears your face.' : step === 'bonus' ? 'Bonus round: wreck the sparring rig before the bell.' : step === 'boss' ? 'The lift is waiting.' : `Next up: ${rival.name}, ${rival.tag.toLowerCase()}.`}${run.score ? ` Score so far: ${run.score}.` : ''}</p>`,
        `<p>${list}</p>`,
        row(button('Fight', onFight, { cls: 'go', first: true, sound: 'confirm' }), button('Main menu', onQuit, { sound: 'back' }), button('Give up this run', onAbandon, { sound: 'back' })),
      ])
    },

    /** One line of a story scene, typed out. Tapping Next first finishes the line, then moves on. */
    talk({ who, text, colour, last, instant, onNext, onSkip, blip }) {
      clear()
      box = node('div', 'ic-talk hit')
      box.style.setProperty('--c', colour)
      const p = node('p'), h = node('h3'); h.textContent = who
      let n = 0
      const done = () => { clearInterval(timer); timer = 0; p.textContent = text }
      clearInterval(timer)
      if (instant) { p.textContent = text; p.className = 'ic-fade' } // the narrator's lines arrive whole, so one tap moves on
      else timer = setInterval(() => { n += 2; p.textContent = text.slice(0, n); if (n % 6 === 0) blip(); if (n >= text.length) done() }, 28)
      const next = button(last ? 'Fight' : 'Next', () => (timer ? done() : onNext()), { cls: 'go', first: true })
      box.append(h, p, row(button('Skip', onSkip, { sound: 'back' }), next))
      ui.append(box)
      focus()
    },

    /** The two fighters' cards either side of the screen for a moment before the bell. */
    versus({ a, b, names, pictures, echo, stage, onFight }) {
      clear()
      box = node('div', 'ic-vs hit')
      const card = (def, name, pic, cls) => {
        const c = node('div', 'ic-vs-card ' + cls)
        c.style.setProperty('--c', def.colour)
        const img = node('img'); img.alt = ''; img.src = pic
        const h = node('h2'); h.textContent = name
        const p = node('p'); p.textContent = def.tag
        c.append(img, h, p)
        return c
      }
      const mid = node('div', 'ic-vs-mid')
      const vs = node('b'); vs.textContent = 'VS'
      const where = node('small'); where.textContent = stage
      mid.append(vs, where, button('Fight', onFight, { cls: 'go', first: true, sound: 'confirm' }))
      box.append(card(a, names[0], pictures[0], ''), mid, card(b, names[1], pictures[1], 'r' + (echo ? ' echo' : '')))
      ui.append(box)
      focus()
    },

    result({ title, lines, buttons, colour }) {
      const h = node('h1', '', title)
      if (colour) h.style.textShadow = `0 0 18px ${colour},4px 4px 0 #3a1466`
      show([h, ...lines.map(l => `<p>${l}</p>`), row(...buttons.map((b, i) => button(b.label, b.run, { cls: i ? '' : 'go', first: !i })))])
    },

    moves(def, hint, onBack) {
      const rows = moveRows(def, hint).map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`)
      const half = Math.ceil(rows.length / 2)
      show([row(button('Back', onBack, { cls: 'go', first: true, sound: 'back' }), node('h2', '', `${def.name}: moves`)), row(node('table', 'ic-table', rows.slice(0, half).join('')), node('table', 'ic-table', rows.slice(half).join(''))), '<p>→ means toward your opponent. A punch or kick that lands can be followed at once by a stronger move, then a special. Rolling the stick for a special makes it hit harder than the Special button does.</p>'], 'wide')
    },

    help(onBack, onMoves) {
      show([
        '<h2>How to play</h2>',
        '<p>Empty your rival’s health bar. Win two rounds to take the match. The arcade ladder is each fighter’s story: eight stages, with your progress saved after every one.</p>',
        '<p><b>Easy start:</b> walk in, tap Punch three times for a combo, then Special. On Fun difficulty the Block button stops everything.</p>',
        '<p><b>Then learn:</b> sweeps must be blocked crouching, overheads and jump attacks standing. Throws beat blocking, and blocking too long breaks your guard. Tap Block just as a hit lands to parry it.</p>',
        '<p><b>The fine points:</b> roll the stick ↓ ↘ → and press Punch for a stronger special than the button gives. A hit that catches a rival mid-attack is a counter and hurts more. Too many blows in a row leave a fighter dizzy. Press Grab as you are grabbed to break free, and hold Block as you land to roll back up.</p>',
        '<p><b>Your bar:</b> at half, Super gives a powered-up version of a special. Full, it unleashes the super move. Heavy hits near a wall pin your rival there for one more.</p>',
        '<p><b>Keyboard:</b> move WASD or arrows, J punch, K kick, L special, I or Space block, U grab, O super.<br><b>Controller:</b> X punch, A kick, Y special, RB or RT block, B grab, LB or LT super.<br><b>Two players:</b> one side uses WASD with F G H, R block, T grab, Y super. The other uses arrows with J K L, I block, O grab, U super.</p>',
        row(button('Back', onBack, { cls: 'go', first: true, sound: 'back' }), button('Move lists', onMoves)),
      ], 'wide')
    },
  }
}
