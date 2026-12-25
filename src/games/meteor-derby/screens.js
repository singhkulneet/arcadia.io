// The menus: title, ladder, garage, quick match, how to play and the result of a match.
import { el, button } from './dom.js'
import { CARS, PAINTS, TRAILS, ARENAS, CLUBS, LEAGUES, CUP_ROUNDS, CUP_NEED, leagueOf, byId, unlocksAt } from './data.js'

const stars = n => '★'.repeat(n) + '☆'.repeat(3 - n)
const sizeText = n => `${n} v ${n}`

export function createScreens(root, api) {
  let screen = null
  const show = (cls, ...kids) => {
    if (screen) screen.remove()
    screen = el('div.md-screen' + (cls ? '.' + cls : ''), ...kids)
    root.append(screen)
    const first = screen.querySelector('button:not(:disabled)')
    if (first && api.device() !== 'touch') first.focus({ preventScroll: true })
    return screen
  }
  const tap = (f, sound = 'click') => () => { api.sound(sound); f() }
  const back = to => button('', tap(to, 'back'), 'Back')

  return {
    hide() { if (screen) screen.remove(); screen = null },
    get open() { return !!screen },

    title(save, wins, next) {
      const club = next < CLUBS.length ? CLUBS[next] : null
      show('',
        el('h1', 'Meteor ', el('i', 'Derby')),
        el('p', 'Rocket cars, one glowing rock, two goals. Boost through it, flip into it, drive up the walls after it.'),
        el('div.md-col',
          button('go', tap(() => api.go('fixture', club ? next : CLUBS.length - 1), 'confirm'), club ? `Play ${club.name}` : 'Defend the title', el('small', club ? `Ladder match ${next + 1} of ${CLUBS.length} · ${sizeText(club.size)}` : 'You hold the ladder. Play The Long Dark again.')),
          button('', tap(() => api.go('ladder')), 'Ladder', el('small', `${wins} of ${CLUBS.length} clubs beaten · ${leagueOf(Math.min(next, CLUBS.length - 1)).name}`)),
          button('', tap(() => api.go('cup')), 'Meteor Cup', el('small', wins < CUP_NEED ? `Opens after ${CUP_NEED} ladder wins` : save.cup ? `${CUP_ROUNDS[save.cup.round].name} next` : save.cups ? `Won ${save.cups} time${save.cups > 1 ? 's' : ''}. Three knockout rounds.` : 'Three knockout rounds. Lose once and you are out.')),
          button('', tap(() => api.go('quick')), 'Quick match', el('small', 'Pick the sides, the arena and the length')),
          button('', tap(() => api.go('training')), 'Training', el('small', 'Three drills and free play. Learn the ball and the walls.')),
          button('', tap(() => api.go('garage')), 'Garage', el('small', `${byId(CARS, save.car).name} · ${byId(PAINTS, save.paint).name}`)),
          button('', tap(() => api.exit(), 'back'), 'Leave'),
        ))
    },

    ladder(save, pick) {
      show('full', el('h2', 'The ladder'), el('p', 'Beat a club to meet the next. Two stars for winning by two, three for doing it on Hard or without letting one in.'),
        LEAGUES.map(l => [el('h3', l.name), el('div.md-grid', CLUBS.map((c, i) => {
          if (leagueOf(i) !== l) return null
          const open = i === 0 || save.ladder[i - 1] > 0
          const b = button('md-club', tap(() => pick(i)), el('em', stars(save.ladder[i] || 0)), el('div', c.name, el('small', open ? c.motto : 'Beat the club before')), el('span', sizeText(c.size)))
          b.style.setProperty('--c', c.colors[0]); b.disabled = !open
          return b
        }))]),
        el('div.md-row', back(() => api.go('title'))))
    },

    fixture(club, index, save, arena, start) {
      show('', el('h3', `${leagueOf(index).name} · Ladder match ${index + 1}`), el('h2', club.name),
        el('p.md-quote', `“${club.says}”`, el('small', `${club.drivers[0]}, ${club.name}`)),
        el('p', `${sizeText(club.size)} at ${arena.name}, ${save.minutes} minutes.${club.size > 1 ? ` With you: ${api.mates(club.size - 1).join(' and ')}.` : ''}`),
        el('div.md-col', button('go', tap(start, 'confirm'), 'Kick off', el('small', save.ladder[index] ? `Best so far ${stars(save.ladder[index])}` : 'First meeting')), back(() => api.go('title'))))
    },

    training(drills, bests, starsFor, start) {
      show('', el('h2', 'Training'), el('p', 'Eight balls a drill. Three earn a star, five earn two, seven earn three.'),
        el('div.md-col',
          drills.map(d => { const best = bests[d.id] || 0; return button('md-drill', tap(() => start(d.id), 'confirm'), el('div', d.name, el('small', d.text)), el('em', stars(starsFor(best)), el('small', best ? `Best ${best} of ${d.balls.length}` : 'Not tried'))) }),
          button('', tap(() => api.go('free'), 'confirm'), 'Free play', el('small', 'The arena to yourself, no clock.')),
          button('', tap(() => api.go('help')), 'How to play'),
          back(() => api.go('title'))))
    },

    drill(r) {
      show('', el('h3', 'Training'), el('h2', r.def.name),
        el('div.md-score', `${r.made} of ${r.total}`),
        el('div.md-stars', stars(r.stars)),
        el('p', r.record ? 'A new best.' : r.stars === 3 ? 'Nothing left to teach you here.' : r.made >= r.best ? r.def.tip : `Your best is ${r.best}. ${r.def.tip}`),
        el('div.md-col',
          r.next && r.stars > 0 ? button('go', tap(r.next.run, 'confirm'), r.next.label) : null,
          button(r.next && r.stars > 0 ? '' : 'go', tap(r.again, 'confirm'), 'Go again'),
          button('', tap(() => api.go('training')), 'Training menu')))
    },

    /** A few lines from the pit between matches. */
    story(scene, next) {
      show('', el('h3', scene.who), el('h2', scene.title), scene.lines.map(t => el('p', t)),
        el('div.md-col', button('go', tap(next, 'confirm'), 'On we go')))
    },

    cup(save, wins, draw, start, begin) {
      if (wins < CUP_NEED) return show('', el('h2', 'Meteor Cup'), el('p', `The cup takes crews with ${CUP_NEED} ladder wins. You have ${wins}.`), el('div.md-col', back(() => api.go('title'))))
      const cup = save.cup
      show('', el('h3', save.cups ? `Won ${save.cups} time${save.cups > 1 ? 's' : ''}` : 'Knockout'), el('h2', 'Meteor Cup'),
        el('p', 'Three rounds against clubs drawn from the ladder, each sharper than in the league. Extra time settles a draw. Lose once and you are out.'),
        cup ? el('table', CUP_ROUNDS.map((r, i) => el('tr' + (i === cup.round ? '.me' : ''), el('td', r.name), el('td', CLUBS[cup.clubs[i]].name), el('td', i < cup.round ? 'Won' : i === cup.round ? 'Next' : '')))) : null,
        el('div.md-col',
          cup ? button('go', tap(start, 'confirm'), `Play the ${CUP_ROUNDS[cup.round].name.toLowerCase()}`, el('small', `${CLUBS[cup.clubs[cup.round]].name} · ${sizeText(CLUBS[cup.clubs[cup.round]].size)}`)) : button('go', tap(begin, 'confirm'), 'Enter the cup', el('small', 'The draw is made when you enter')),
          back(() => api.go('title'))))
      void draw
    },

    quick(q, change, start) {
      const pick = (label, list, value, key, text) => el('div.md-col', el('h3', label), el('div.md-row', list.map(v => { const b = button(v === value ? 'on' : '', tap(() => change({ [key]: v })), text(v)); return b })))
      show('full', el('h2', 'Quick match'),
        pick('Sides', [1, 2, 3], q.size, 'size', sizeText),
        pick('Arena', ARENAS.map(a => a.id), q.arena, 'arena', id => byId(ARENAS, id).name),
        pick('Length', [2, 3, 5], q.minutes, 'minutes', m => `${m} min`),
        el('div.md-col', button('go', tap(start, 'confirm'), 'Kick off'), back(() => api.go('title'))))
    },

    garage(save, wins, change) {
      const car = byId(CARS, save.car)
      const bar = (label, v) => [el('span', label), el('i', Object.assign(el('u'), { style: `width:${Math.round(40 + (v - 0.92) / 0.22 * 60)}%` }))]
      show('', el('h2', 'Garage'),
        el('h3', 'Car'),
        el('div.md-row', CARS.map(c => { const b = button(c.id === save.car ? 'on' : '', tap(() => change({ car: c.id })), c.name, c.need > wins ? el('small', `${c.need} ladder wins`) : null); b.disabled = c.need > wins; return b })),
        el('p', car.text),
        el('div.md-bars', bar('Top speed', car.top), bar('Pick-up', car.accel), bar('Turning', car.turn), bar('Burner', car.thrust), bar('Weight', car.weight)),
        el('h3', 'Paint'),
        el('div.md-row', PAINTS.map(p => { const b = button('md-sw' + (p.id === save.paint ? '.on' : ''), tap(() => change({ paint: p.id }))); b.style.setProperty('--c', p.color); b.title = p.name; b.setAttribute('aria-label', p.need > wins ? `${p.name}, locked` : p.name); b.disabled = p.need > wins; return b })),
        el('p', byId(PAINTS, save.paint).name),
        el('h3', 'Boost trail'),
        el('div.md-row', TRAILS.map(t => { const b = button(t.id === save.trail ? 'on' : '', tap(() => change({ trail: t.id })), t.name, t.need > wins ? el('small', `${t.need} ladder wins`) : null); b.disabled = t.need > wins; return b })),
        el('div.md-row', back(() => api.go('title'))))
    },

    help() {
      const d = api.device()
      const lines = d === 'touch' ? [
        ['Drive', 'Push the left stick. Any push drives forward, pull straight back to reverse.'],
        ['Boost', 'Hold Boost. Glowing pads on the floor refill it; the big orbs fill the tank.'],
        ['Jump', 'Tap Jump. Hold it a little for more height.'],
        ['Second jump', 'Tap Jump again in the air with the stick centred.'],
        ['Flip', 'Tap Jump again in the air while pushing the stick. A forward flip into the ball is the hardest hit there is.'],
        ['Slide', 'Hold Slide in a bend and the back steps out and the nose comes round twice as fast.'],
        ['Wrecks', 'Hit a rival flat out and they are gone for three seconds. On Hard and above they can do it to you.'],
        ['In the air', 'The stick tips the nose. Hold Boost to fly.'],
        ['Camera', 'CAM in the top corner swaps between watching the ball and looking ahead.'],
      ] : d === 'pad' ? [
        ['Drive', 'Right trigger to go, left trigger to brake and reverse, left stick to steer.'],
        ['Boost', 'Hold B or the right bumper. Glowing pads refill it; the big orbs fill the tank.'],
        ['Jump', 'A. Hold it a little for more height. Press again in the air for a second jump.'],
        ['Flip', 'Press A in the air while pushing the stick. A forward flip into the ball is the hardest hit there is.'],
        ['Slide', 'Hold X or the left bumper in a bend and the back steps out and the nose comes round twice as fast.'],
        ['Wrecks', 'Hit a rival flat out and they are gone for three seconds. On Hard and above they can do it to you.'],
        ['In the air', 'The stick tips the nose. Hold boost to fly.'],
        ['Camera', 'Y swaps between watching the ball and looking ahead.'],
      ] : [
        ['Drive', 'W or ↑ to go, S or ↓ to brake and reverse, A and D or ← → to steer.'],
        ['Boost', 'Hold Shift. Glowing pads refill it; the big orbs fill the tank.'],
        ['Jump', 'Space. Hold it a little for more height. Press again in the air for a second jump.'],
        ['Flip', 'Press Space in the air while holding a direction. A forward flip into the ball is the hardest hit there is.'],
        ['Slide', 'Hold E or X in a bend and the back steps out and the nose comes round twice as fast.'],
        ['Wrecks', 'Hit a rival flat out and they are gone for three seconds. On Hard and above they can do it to you.'],
        ['In the air', 'W and S tip the nose. Hold Shift to fly.'],
        ['Camera', 'C swaps between watching the ball and looking ahead.'],
      ]
      show('full', el('h2', 'How to play'),
        el('p', 'Knock the ball into the other goal. The ring on the floor shows where it will come down. Every wall is a ramp: keep your speed and you can drive right over the roof.'),
        el('table', lines.map(([a, b]) => el('tr', el('td', a), Object.assign(el('td', b), { style: 'text-align:left;white-space:normal' })))),
        el('div.md-row', back(() => api.go('training'))))
    },

    result(r, next) {
      const rows = r.table.map((p, at) => { const tr = el('tr' + (p.me ? '.me' : ''), el('td', Object.assign(el('i'), { style: `--c:${p.color}` }), p.name, at === 0 && r.table.length > 2 ? el('small', 'MVP') : null), el('td', String(p.goals)), el('td', String(p.assists)), el('td', String(p.saves)), el('td', String(p.shots)), el('td', String(p.points))); return tr })
      show('full',
        el('h2', r.won ? (r.title ? 'Champions of the ladder' : 'You win') : 'Beaten this time'),
        el('div.md-score', `${r.score[0]} – ${r.score[1]}`),
        el('p', `${r.names[0]} against ${r.names[1]}${r.overtime ? ', settled in extra time' : ''}.`),
        r.note ? el('p', r.note) : null,
        r.quote ? el('p.md-quote', `“${r.quote.text}”`, el('small', r.quote.who)) : null,
        r.stars != null ? el('div.md-stars', stars(r.stars)) : null,
        r.gifts.map(g => el('div.md-gift', `Unlocked · ${g.kind}: ${g.name}`)),
        el('table', el('tr', el('th', 'Driver'), el('th', 'Goals'), el('th', 'Assists'), el('th', 'Saves'), el('th', 'Shots'), el('th', 'Points')), rows),
        el('div.md-row',
          next ? button('go', tap(next.run, 'confirm'), next.label) : null,
          button(next ? '' : 'go', tap(r.again, 'confirm'), r.cup ? 'Meteor Cup' : 'Play again'),
          button('', tap(() => api.go('title')), 'Menu')))
    },
  }
}
export { unlocksAt }
