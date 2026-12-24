// Last Straw: a pass-the-phone party game. Short mini-games, and each round names who takes the penalty.
import { h } from '../../shell/dom.js'
import { CSS } from './style.js'
import { MINIS } from './minis.js'
import * as P from './scene.js'

const DEFAULT_PENALTY = 'takes the penalty'
const DEFAULT_NAMES = ['Ace', 'Bix', 'Coco', 'Dash', 'Echo', 'Fizz', 'Gigi', 'Hopper']
const LENGTHS = [[6, 'Short (6)'], [12, 'Party (12)'], [20, 'Long (20)'], [0, 'Endless']]
const SONG = {
  bpm: 104, bars: 4,
  tracks: [
    { wave: 'triangle', volume: 0.13, decay: 0.22, notes: 'C3 - - G2 - - C3 - A2 - - E2 - - A2 - F2 - - C3 - - F2 - G2 - - D3 - - G2 -' },
    { wave: 'sine', volume: 0.07, decay: 0.35, notes: '- - E4+G4 - - - E4+G4 - - - C4+E4 - - - C4+E4 - - - F4+A4 - - - F4+A4 - - - D4+G4 - - B3+D4 -' },
  ],
  drums: { kick: 'x.......x.......', hat: '..x...x...x...x.', snare: '....x.......x...' },
}

const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }

export default {
  id: 'last-straw',
  saveVersion: 1,
  newSave: () => ({ count: 4, names: DEFAULT_NAMES.slice(), penalty: '', length: 12, off: [], rounds: 0, match: null }),
  describe: d => (d.match ? `${d.match.players.length} players, round ${d.match.round + 1}` : `${d.rounds} rounds played`),
  controls: { sets: { party: { ui: true, actions: { act: { keys: ['Space'], pad: ['X', 'RT'], label: 'Press the big button' } } } }, start: 'party' },

  async create(ctx) {
    const g = ctx.canvas.getContext('2d', { alpha: false })
    const data = ctx.save.data
    const back = document.createElement('canvas')
    const style = h('style'); style.textContent = CSS
    const root = h('div.ls')
    ctx.ui.append(style, root)
    let view = ctx.view, quality = ctx.quality, dirty = true, mini = null, primary = null, pending = null
    const bits = []

    // ---- helpers the screens and mini-games share
    const show = (...kids) => { root.replaceChildren(...kids.filter(Boolean)); dirty = true; primary = null }
    const focusFirst = () => { if (ctx.input.device !== 'touch') { const b = root.querySelector('[data-first], button:not(:disabled)'); if (b) b.focus({ preventScroll: true }) } }
    const card = (...kids) => { show(h('div.card', kids)); focusFirst() }
    /** Acts on finger down, not on release, so timing games feel immediate. Keyboard and controller arrive as a click. */
    const plainTap = (el, run) => {
      el.onpointerdown = e => { if (e.button === 0 && !el.disabled) run() }
      el.onclick = e => { if (e.detail === 0 && !el.disabled) run() }
      return el
    }
    const key = () => { const k = ctx.input.hint('act'); return k ? h('small', { style: 'display:block;opacity:.6;font-size:.55em' }, k) : null }
    const tapButton = (label, run) => { const b = plainTap(h('button.go.big', { 'data-first': true }, label, key()), run); primary = { el: b, tap: () => { if (!b.disabled) run() } }; return b }
    const holdButton = (label, down, up) => {
      const b = h('button.go.big', { 'data-first': true }, label, key())
      let on = false
      const start = () => { if (!on && !b.disabled) { on = true; down() } }
      const stop = () => { if (on) { on = false; up() } }
      b.onpointerdown = e => { b.setPointerCapture(e.pointerId); start() }
      b.onpointerup = b.onpointercancel = b.onlostpointercapture = stop
      b.onclick = e => { if (e.detail === 0) { if (on) stop(); else start() } } // Enter or controller A: once to start, once to stop
      primary = { el: b, down: start, up: stop, drop: () => { on = false } }
      return b
    }

    const env = {
      get level() { return ctx.difficulty.level }, get players() { return data.match.players }, get first() { return data.match.round % data.match.players.length },
      get W() { return view.w }, get H() { return view.h },
      audio: ctx.audio, sound: (n, o) => ctx.audio.play(n, o), rumble: (s, ms) => ctx.input.rumble(s, ms),
      burst(fx, fy, n) { if (!ctx.settings.reducedMotion) P.burst(bits, fx * view.w, fy * view.h, Math.round(n * quality.particles)) },
      card, plainTap, tapButton, holdButton, header: () => header(),
      layout({ left = [], mid = [], right = [], wide }) {
        const p = primary // show() forgets the button that was just made for this screen
        show(header(), h('div.play', { style: wide ? 'grid-template-columns:minmax(0,1fr) minmax(0,2.4fr)' : '' },
          h('div.side', left), h('div.mid', mid), wide ? null : h('div.side.right', right)))
        primary = p; focusFirst()
      },
    }

    const header = () => {
      const m = data.match
      return h('p.tagline', `Round ${m.round + 1}${m.length ? ' of ' + m.length : ''} · ${m.current.name}`)
    }
    const nameTag = i => h('b', { style: `color:${P.PLAYER_COLORS[i]}` }, data.match.players[i])
    const penalty = () => data.penalty.trim() || DEFAULT_PENALTY

    // ---- setup
    function setup() {
      mini = null
      const m = data.match
      const count = h('h3', `${data.count} players`), names = h('div.names')
      const drawNames = () => names.replaceChildren(...Array.from({ length: data.count }, (_, i) =>
        h('input', { type: 'text', value: data.names[i], maxLength: 12, 'aria-label': `Name of player ${i + 1}`, style: `border-color:${P.PLAYER_COLORS[i]}`, oninput(e) { data.names[i] = e.target.value } })))
      const change = d => { data.count = Math.max(2, Math.min(8, data.count + d)); count.textContent = `${data.count} players`; drawNames(); ctx.audio.play('click') }
      drawNames()
      const toggles = MINIS.map(x => {
        const b = h('button', { 'aria-pressed': String(!data.off.includes(x.id)), onclick() {
          const on = data.off.includes(x.id)
          if (!on && data.off.length === MINIS.length - 1) return ctx.toast('Keep at least one mini-game')
          data.off = on ? data.off.filter(i => i !== x.id) : [...data.off, x.id]; b.setAttribute('aria-pressed', String(on)); ctx.audio.play('click')
        } }, x.name)
        return b
      })
      const lengths = LENGTHS.map(([n, label]) => h('button', { 'aria-pressed': String(data.length === n), onclick(e) { data.length = n; for (const b of lengths) b.setAttribute('aria-pressed', String(b === e.currentTarget)); ctx.audio.play('click') } }, label))
      // The list scrolls on small screens and the start buttons stay put below it, so nothing hides behind them.
      card(
        h('div.scroll',
          h('div.title', h('h2', 'Last Straw'), h('p.soft', 'Pass the phone. Every round, someone comes up short.')),
          h('div.col',
            h('div.stepper', h('button', { 'aria-label': 'Fewer players', onclick: () => change(-1) }, '−'), count, h('button', { 'aria-label': 'More players', onclick: () => change(1) }, '+')),
            names,
            h('label.house', h('span.soft', 'The loser of each round…'), h('input', { type: 'text', value: data.penalty, maxLength: 60, placeholder: DEFAULT_PENALTY, oninput(e) { data.penalty = e.target.value } }))),
          h('div.col', h('p.soft', 'Rounds'), h('div.picks', lengths), h('p.soft', 'Mini-games (tap to leave one out)'), h('div.picks', toggles))),
        h('div.startbar',
          m ? h('button.go', { 'data-first': true, onclick: () => { ctx.audio.play('confirm'); intro() } }, `Carry on: round ${m.round + 1} with ${m.players.join(', ')}`) : null,
          h('button.go.start', { 'data-first': m ? null : true, onclick: newMatch }, m ? 'Start a new match' : 'Start')),
      )
      root.firstChild.classList.add('setup')
    }

    function newMatch() {
      const players = Array.from({ length: data.count }, (_, i) => (data.names[i] || '').trim() || DEFAULT_NAMES[i])
      data.match = { players, straws: players.map(() => 0), round: 0, length: data.length, bag: [], last: null, current: null }
      ctx.audio.play('confirm'); nextMini(); ctx.save.commit(); intro()
    }

    /** Draws from a shuffled bag, so every mini-game comes up before any repeats. */
    function nextMini() {
      const m = data.match, on = MINIS.filter(x => !data.off.includes(x.id)).map(x => x.id)
      m.bag = m.bag.filter(id => on.includes(id))
      if (!m.bag.length) { m.bag = shuffle(on.slice()); if (m.bag.length > 1 && m.bag[0] === m.last) m.bag.push(m.bag.shift()) }
      m.last = m.bag.shift()
      m.current = { id: m.last, name: MINIS.find(x => x.id === m.last).name }
    }

    // ---- a round
    function intro() {
      mini = null; bits.length = 0
      const def = MINIS.find(x => x.id === data.match.current.id)
      card(h('p.tagline', `Round ${data.match.round + 1}${data.match.length ? ' of ' + data.match.length : ''} · ${def.kind}`), h('h2', def.name), h('p', def.how),
        h('button.go', { 'data-first': true, onclick: () => { ctx.audio.play('confirm'); def.turn ? turns(def) : play(def) } }, def.turn ? 'Everyone ready' : 'Go'))
    }

    function play(def) {
      env.lose = (who, why) => result(who, why)
      mini = def.group(env); dirty = true
    }

    function turns(def) {
      const m = data.match, n = m.players.length, order = Array.from({ length: n }, (_, k) => (m.round + k) % n)
      const scores = [], shared = def.setup ? def.setup() : null
      let k = 0
      const hand = () => {
        mini = null
        const i = order[k]
        card(h('p.tagline', `${def.name} · turn ${k + 1} of ${n}`), h('p', 'Pass the phone to'), h('h2', nameTag(i)),
          h('button.go', { 'data-first': true, onclick: go }, 'I’ve got it'))
      }
      const go = () => {
        const i = order[k]
        ctx.audio.play('click')
        env.score = (value, words) => {
          scores.push({ i, value, words })
          pending = { t: 1.3, run: () => after(i, words) }
          const side = root.querySelector('.side')
          if (side) side.append(h('h3', { style: `color:${P.PLAYER_COLORS[i]}` }, words))
        }
        mini = def.turn(env, i, shared); dirty = true
        const side = root.querySelector('.side')
        if (side) side.prepend(h('h2', nameTag(i)))
      }
      const after = () => {
        if (++k < n) return hand()
        const sorted = scores.slice().sort((a, b) => (def.better === 'low' ? a.value - b.value : b.value - a.value))
        const worst = sorted[n - 1].value
        const losers = sorted.filter(s => s.value === worst).map(s => s.i)
        result(losers.length === n ? [] : losers, losers.length === n ? 'A dead heat. Everyone is safe.' : null, sorted)
      }
      hand()
    }

    function result(losers, why, sorted) {
      mini = null; pending = null
      const m = data.match
      for (const i of losers) m.straws[i]++
      data.rounds++
      m.round++
      const over = m.length > 0 && m.round >= m.length
      if (!over) nextMini()
      ctx.save.commit()
      ctx.audio.play(losers.length ? 'lose' : 'win')
      card(
        losers.length ? h('h2', losers.flatMap((i, k) => [k ? ' and ' : '', nameTag(i)]), ' ', losers.length > 1 ? 'come up short' : 'comes up short') : h('h2', 'Nobody loses'),
        why ? h('p.soft', why) : null,
        losers.length ? h('h3.tagline', `${losers.map(i => m.players[i]).join(' and ')}: ${penalty()}`) : null,
        sorted ? table(sorted.map(s => ({ i: s.i, value: s.words, lost: losers.includes(s.i) }))) : null,
        h('p.soft', 'Straws so far: ' + m.players.map((p, i) => `${p} ${m.straws[i]}`).join(' · ')),
        h('div.row', over ? h('button.go', { 'data-first': true, onclick: standings }, 'See who got the last straw') : h('button.go', { 'data-first': true, onclick: () => { ctx.audio.play('click'); intro() } }, 'Next round'),
          over || m.length ? null : h('button', { onclick: standings }, 'Finish match')),
      )
      env.burst(0.5, 0.2, 40)
    }

    const table = rows => h('table', rows.map(r => h('tr' + (r.lost ? '.lost' : ''), h('td', nameTag(r.i)), h('td', r.value))))

    function standings() {
      mini = null; pending = null
      const m = data.match
      if (!m) return setup()
      const rows = m.players.map((p, i) => ({ i, n: m.straws[i] })).sort((a, b) => a.n - b.n)
      const low = rows[0].n, high = rows[rows.length - 1].n
      const names = v => rows.filter(r => r.n === v).map(r => m.players[r.i]).join(' and ')
      data.match = null
      ctx.save.commit(); ctx.audio.play('win')
      card(
        low === high ? h('h2', 'All square!') : h('h2', `${names(low)} ${rows.filter(r => r.n === low).length > 1 ? 'win' : 'wins'}`),
        low === high ? null : h('h3.tagline', `The last straw goes to ${names(high)}`),
        table(rows.map(r => ({ i: r.i, value: r.n === 1 ? '1 straw' : `${r.n} straws`, lost: r.n === high && low !== high }))),
        h('div.row', h('button.go', { 'data-first': true, onclick: newMatch }, 'Same players again'), h('button', { onclick: setup }, 'Change players')),
      )
      env.burst(0.5, 0.35, 120)
    }

    // ---- canvas taps (the fireflies)
    ctx.canvas.addEventListener('pointerdown', e => { if (mini && mini.tap) mini.tap(e.clientX, e.clientY) })
    function paintBack() {
      back.width = ctx.canvas.width; back.height = ctx.canvas.height
      const b = back.getContext('2d'); b.setTransform(view.dpr, 0, 0, view.dpr, 0, 0)
      P.backdrop(b, view.w, view.h, quality.level)
      dirty = true
    }

    ctx.audio.song(SONG)
    setup()

    return {
      update(dt) {
        const input = ctx.input
        // The act key (Space, or X on a controller) presses the focused button, or else the big one.
        if (input.pressed('act')) {
          const f = document.activeElement
          if (f && f.tagName === 'BUTTON' && root.contains(f) && !(primary && f === primary.el)) f.click()
          else if (primary) (primary.tap || primary.down)()
        }
        if (input.released('act') && primary && primary.up) primary.up()
        if (mini && mini.update) mini.update(dt)
        if (pending && (pending.t -= dt) <= 0) { const p = pending; pending = null; p.run() }
        if (bits.length) { P.stepBits(bits, dt); dirty = true }
      },
      render() {
        if (!dirty && !(mini && mini.moving)) return // a still screen costs no drawing
        dirty = false
        g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(back, 0, 0)
        g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0)
        if (mini && mini.draw) mini.draw(g, view.w, view.h)
        P.drawBits(g, bits)
      },
      resize(v) { view = v; ctx.canvas.width = Math.round(v.w * v.dpr); ctx.canvas.height = Math.round(v.h * v.dpr); paintBack() },
      setQuality(q) { quality = q },
      // Pausing mustn't cost anyone their go: whatever was mid-pour or counting down starts over.
      pause() { if (primary && primary.drop) primary.drop(); if (mini && mini.interrupt) mini.interrupt() },
      resume() { dirty = true },
      pauseItems() {
        const m = data.match
        if (!m) return []
        return [
          { label: 'Skip this mini-game', run() { pending = null; nextMini(); ctx.save.commit(); intro() } },
          { label: 'End match and see standings', run: standings },
          { label: 'Change players', run: setup },
        ]
      },
      destroy() { mini = null; bits.length = 0; back.width = back.height = 1 },
    }
  },
}
