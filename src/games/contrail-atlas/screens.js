// The menus: title, missions, briefing, free flight, hangar, how to fly, and the end of a flight.
import { el, button } from './dom.js'
import { PLACES, placeById } from './places.js'
import { PLANES, planeById } from './hangar.js'
import { MISSIONS, GROUPS, between } from './missions.js'
import { TIMES, WEATHER } from './sky.js'
import { stallSpeed, KT } from './sim.js'
import { drawAtlas } from './atlas.js'

const stars = n => '★'.repeat(n) + '☆'.repeat(3 - n)

export function createScreens(root, api) {
  let screen = null
  const show = (cls, ...kids) => {
    if (screen) screen.remove()
    screen = el('div.ca-screen' + (cls ? '.' + cls : ''), ...kids)
    const acts = screen.querySelector(':scope > .ca-acts')
    if (acts) { const body = el('div.ca-body'); body.append(...[...screen.children].filter(k => k !== acts)); screen.classList.add('split'); screen.append(body, acts) }
    root.append(screen)
    const first = screen.querySelector('button.go:not(:disabled)') || screen.querySelector('button:not(:disabled)')
    if (first && api.device() !== 'touch') first.focus({ preventScroll: true })
    return screen
  }
  const tap = (f, sound = 'click') => () => { api.sound(sound); f() }
  const back = (to = 'title') => button('', tap(() => api.go(to), 'back'), 'Back')
  const pick = (label, list, value, text, change, locked) => el('div.ca-col', el('h3', label), el('div.ca-row', list.map(v => { const b = button(v === value ? 'on' : '', tap(() => change(v)), text(v)); if (locked && locked(v)) b.disabled = true; return b })))
  // a few lines of dialogue: who speaks, then what they say
  const talk = lines => (lines || []).map(([who, text]) => el('p.ca-say', el('b', who), text))
  const planeLine = p => `${p.cls} · stalls at ${Math.round(stallSpeed(p, 1) * KT)} knots · needs ${p.runway} m of runway`

  return {
    hide() { if (screen) screen.remove(); screen = null },
    get open() { return !!screen },

    title(save, total, next, rank) {
      show('',
        el('h1', 'Contrail ', el('b', 'Atlas')),
        el('p', 'Fly real places around the world: the bay at San Francisco, the Alps, Manhattan, Rio, Everest. Take off, find the horizon, and land.'),
        el('div.ca-col',
          button('go', tap(() => api.go('brief', next.id), 'confirm'), `Start: ${next.title}`, el('small', next.text)),
          button('', tap(() => api.go('free')), 'Free flight', el('small', 'Any place, any aeroplane, any hour. Go where you like.')),
          button('', tap(() => api.go('missions')), 'Flights', el('small', `${rank} · ${total} of ${MISSIONS.length * 3} stars`)),
          button('', tap(() => api.go('hangar')), 'Hangar', el('small', planeById(save.plane).name)),
          button('', tap(() => api.go('help')), 'How to fly'),
          button('', tap(() => api.exit(), 'back'), 'Leave'),
        ))
    },

    missions(save, open) {
      show('full', el('h2', 'Flights'), el('p', 'Up to three stars each: for a landing, how soft and how central it is; for rings, how quick you are. Every aeroplane is yours from the start.'),
        GROUPS.map(([id, name]) => [el('h3', name), el('div.ca-grid', MISSIONS.filter(m => m.group === id).map(m => {
          const b = button('ca-item', tap(() => api.go('brief', m.id)), el('div', m.title, el('small', open(m) ? placeById(m.to || m.place).name : 'Fly the one before first')), el('em', stars(save.stars[m.id] || 0)))
          b.disabled = !open(m); return b
        }))]),
        el('div.ca-row', back()))
    },

    brief(m, save, opt, change, start, planes) {
      const from = placeById(m.place), to = m.to && placeById(m.to), hop = to && between(from, to), map = to ? el('canvas.ca-map') : null
      if (map) drawAtlas(map, { from, to })
      show('', el('h3', GROUPS.find(g => g[0] === m.group)[1]), el('h2', m.title), el('p', m.text), talk(m.story && m.story.before),
        to ? el('p', `${from.name} to ${to.name}: ${Math.round(hop.km).toLocaleString('en')} km. You fly the departure and the arrival; the crossing between runs as fast or as slow as you like.`) : el('p', `${from.name}, ${from.country}. ${from.text}`),
        map,
        m.plane ? el('p', `Aeroplane: ${planeById(m.plane).name}.`) : pick('Aeroplane', planes.map(p => p.id), opt.plane, id => planeById(id).name, v => change({ plane: v })),
        m.time ? el('p', `${TIMES.find(t => t.id === m.time).name}, ${WEATHER.find(t => t.id === m.weather).name.toLowerCase()}.`) : [pick('Time of day', TIMES.map(t => t.id), opt.time, id => TIMES.find(t => t.id === id).name, v => change({ time: v })),
        pick('Weather', WEATHER.map(t => t.id), opt.weather, id => WEATHER.find(t => t.id === id).name, v => change({ weather: v }))],
        el('div.ca-row.ca-acts', button('go', tap(start, 'confirm'), 'Start flight', el('small', save.stars[m.id] ? `Best so far ${stars(save.stars[m.id])}` : 'Not flown yet')), back(m.group === 'school' && !save.stars[m.id] ? 'title' : 'missions')))
    },

    free(opt, change, start, planes, seen) {
      const map = el('canvas.ca-map'); drawAtlas(map, { pick: opt.place, seen })
      const place = placeById(opt.place)
      show('full', el('h2', 'Free flight'), map,
        pick('Place', PLACES.map(p => p.id), opt.place, id => placeById(id).name, v => change({ place: v })),
        el('p', `${place.name}, ${place.country}. ${place.text}`),
        pick('Aeroplane', PLANES.map(p => p.id), opt.plane, id => planeById(id).name, v => change({ plane: v }), id => !planes.some(p => p.id === id)),
        el('p', planeLine(planeById(opt.plane))),
        pick('Time of day', TIMES.map(t => t.id), opt.time, id => TIMES.find(t => t.id === id).name, v => change({ time: v })),
        pick('Weather', WEATHER.map(t => t.id), opt.weather, id => WEATHER.find(t => t.id === id).name, v => change({ weather: v })),
        pick('Begin', ['runway', 'air'], opt.begin, v => v === 'runway' ? 'On the runway' : 'In the air', v => change({ begin: v })),
        el('div.ca-row.ca-acts', button('go', tap(start, 'confirm'), 'Start flight'), back()))
    },

    hangar(save, total, change) {
      const p = planeById(save.plane)
      const bar = (label, v) => [el('span', label), el('i', Object.assign(el('u'), { style: `width:${Math.round(Math.max(8, Math.min(100, v * 100)))}%` }))]
      const top = q => q.engine === 'jet' ? q.vne * 0.92 : Math.min(q.vne, 55 + q.power / q.mass * 0.25)
      show('', el('h2', 'Hangar'), el('p', `Thirteen aeroplanes, all unlocked. Pick one and it circles behind this menu.`),
        el('div.ca-row', PLANES.map(q => { const b = button(q.id === save.plane ? 'on' : '', tap(() => change(q.id)), q.name, el('small', q.need > total ? `${q.need} stars` : q.cls)); b.disabled = q.need > total; return b })),
        el('h3', p.cls), el('p', p.text), el('p', planeLine(p)),
        el('div.ca-bars', bar('Speed', top(p) / 300), bar('Climb', (p.engine === 'jet' ? p.thrust : p.staticT) / (p.mass * 9.81) * 1.6), bar('Agility', p.rollRate / 5), bar('Short field', 1 - p.runway / 2000), bar('Easy to land', 1 - stallSpeed(p, 1) / 75)),
        el('div.ca-row', back()))
    },

    help(invert, toggle, full, toggleFull) {
      const d = api.device(), up = invert ? 'push forward' : 'pull back'
      const lines = d === 'touch' ? [
        ['Stick', `Left thumb. Slide left and right to bank; ${invert ? 'push up' : 'pull down'} to raise the nose. Let go and the aeroplane holds its path.`],
        ['Rudder', 'The two small Yaw buttons swing the nose left and right.'],
        ['Power', 'Hold Power + or Power − on the right. More power climbs, less descends.'],
        ['Brake', 'Wheel brakes on the ground, air brakes in the air.'],
        ['Look', 'Drag anywhere on the right side to look around. View changes the camera.'],
        ['Auto', 'The autopilot holds your heading and height. Touch the stick to take over.'],
        ['1×', 'Makes time run 2, 4 or 8 times faster for long legs. It drops back near the ground.'],
      ] : d === 'pad' ? [
        ['Stick', `Left stick. Left and right bank; ${up} to raise the nose.`], ['Power', 'Right trigger adds power, left trigger takes it off.'], ['Brake', 'A. Wheels on the ground, air brakes in the air.'],
        ['Gear, flaps', 'X and Y. On the easier levels both look after themselves.'], ['View', 'B changes the camera, the right stick looks around.'], ['Autopilot', 'Right bumper. Time speed: left bumper.'],
      ] : [
        ['Stick', `Arrow keys. Left and right bank; ${invert ? 'up' : 'down'} raises the nose.`], ['Power', 'W adds power, S takes it off.'], ['Rudder', 'A and D, or Q and E: yaw the nose left and right.'],
        ['Brake', 'Space. Wheels on the ground, air brakes in the air.'], ['Gear, flaps', 'G and F. On the easier levels both look after themselves.'], ['View', 'C changes the camera. Drag with the mouse to look around.'], ['Autopilot', 'Z holds heading and height. T makes time run faster.'],
      ]
      show('full', el('h2', 'How to fly'),
        el('p', 'Take-off: full power, keep straight, and at flying speed raise the nose a little. Landing: line up early, come down the row of rings with the power low, and just above the runway ease the nose up and close the throttle.'),
        el('table', lines.map(([a, b]) => el('tr', el('td', a), el('td', b)))),
        el('p.ca-fine', 'The shape of the land comes from real elevation data: Terrain Tiles, hosted on AWS and assembled by Mapzen from open sources including SRTM, GMTED2010 and ETOPO1. Aeroplanes, names and paint are made up for this game.'),
        el('div.ca-row', button(invert ? 'on' : '', tap(toggle), invert ? 'Stick: push forward to climb' : 'Stick: pull back to climb', el('small', 'Tap to change')), button(full ? 'on' : '', tap(toggleFull), full ? 'Controls: full' : 'Controls: assisted', el('small', full ? 'Free roll, pitch and yaw: loops and rolls' : 'Wings level themselves when you let go')), back()))
    },

    result(r) {
      const L = r.landing
      show('', el('h3', r.title), el('h2', r.failed ? r.failed : r.stars === 3 ? 'Beautifully flown' : 'Flight complete'),
        r.failed ? el('p', r.why) : el('div.ca-stars', stars(r.stars)), r.failed ? null : talk(r.say),
        L && !r.failed ? [el('div.ca-big', `${L.score}`), el('p', `Landing score. ${L.notes.join('. ')}.${L.feet ? ` Touched down at ${L.feet} feet a minute.` : ''}`)] : null,
        !L && !r.failed && r.par ? el('p', `Time ${Math.floor(r.time / 60)}:${String(Math.round(r.time % 60)).padStart(2, '0')}. Three stars under ${Math.floor(r.par / 60)}:${String(Math.round(r.par % 60)).padStart(2, '0')}.`) : null,
        (r.gifts || []).map(g => el('div.ca-gift', `Unlocked · ${g.cls}: ${g.name}`)),
        el('div.ca-col',
          r.next ? button('go', tap(() => api.go('brief', r.next.id), 'confirm'), `Next: ${r.next.title}`) : null,
          button(r.next ? '' : 'go', tap(r.again, 'confirm'), r.failed ? 'Try again' : 'Fly it again'),
          r.keep ? button('', tap(r.keep), 'Keep flying here') : null,
          button('', tap(() => api.go('title')), 'Menu')))
    },
  }
}
