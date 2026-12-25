// The courier board: title, chapters, upgrades and the how-to.
import { CHAPTERS, UPGRADES, TRIALS, COATS, PEOPLE } from './story.js'
import { h } from '../../shell/dom.js'

export function createScreens(ctx, app) {
  let box = null
  function close() {
    if (!box) return
    box.remove(); box = null
    ctx.setControls('play'); app.onClose()
  }
  function show(kids) {
    const first = !box
    if (box) box.remove()
    box = h('div.sk-screen.hit', kids)
    ctx.ui.append(box)
    if (first) { ctx.setControls('menu'); app.onOpen() }
    const f = box.querySelector('[data-first]') || box.querySelector('button')
    if (f) f.focus({ preventScroll: true })
  }
  const btn = (label, sub, run, o = {}) => h('button.hit' + (o.primary ? '.primary' : ''), { type: 'button', disabled: o.off, 'data-first': o.primary, onclick: () => { ctx.audio.play(o.sound || 'click'); run() } }, label, sub ? h('small', sub) : null)
  const back = () => btn('Back', null, title, { sound: 'back' })

  function title() {
    const d = app.save.data
    const next = CHAPTERS[d.ch]
    const fresh = !d.completed.length && d.ch === 0 && d.step === 0 && !d.sparks.length
    const done = d.finished && d.completed.length === CHAPTERS.length
    show([
      h('h1', 'SKY', h('em', 'TETHER')),
      h('p', fresh ? 'Port Verity runs on couriers. You are the one who does not use the streets.' : `${d.completed.length} of ${CHAPTERS.length} chapters, ${d.sparks.length} sparks, ${d.credits} credits. ${ctx.difficulty.label || ''}`),
      done ? null : btn(fresh ? 'Start the first delivery' : `Continue: ${next.title}`, fresh ? next.blurb : `Chapter ${d.ch + 1}${d.step ? ', from your checkpoint' : ''}`, () => { close(); app.story(d.ch, d.step) }, { primary: true, sound: 'confirm' }),
      btn('Free roam', 'Street crimes, courier trials and hidden sparks', () => { close(); app.roam() }, { primary: done }),
      fresh ? null : btn('Chapters', 'Replay any delivery you have reached', chapters),
      fresh ? null : btn('Workshop', `Upgrade your kit. ${d.credits} credits`, workshop),
      fresh ? null : btn('Dispatch log', 'The story so far, and who is who', log),
      btn('Suit and sky', 'Colours, evening, night or rain', style),
      btn('How to move', null, howto),
      btn('Leave Port Verity', 'Back to the Arcadia menu', () => ctx.exit(), { sound: 'back' }),
    ])
  }
  function chapters() {
    const d = app.save.data
    show([h('h2', 'Chapters'), back(), h('div.sk-grid', CHAPTERS.map((c, i) => {
      const open = i <= d.ch || d.completed.includes(c.id)
      return btn(`${i + 1}. ${open ? c.title : 'Locked'}`, open ? (d.completed.includes(c.id) ? 'Delivered' : c.blurb) : 'Finish the one before', () => { close(); app.story(i, i === d.ch ? d.step : 0) }, { off: !open })
    }))])
  }
  function log() {
    const d = app.save.data, n = d.completed.length
    const told = CHAPTERS.filter(c => d.completed.includes(c.id))
    show([h('h2', 'Dispatch log'), back(),
      told.length ? null : h('p', 'Nothing delivered yet. The log fills in as chapters are finished.'),
      ...told.map(c => h('p', h('b', `${CHAPTERS.indexOf(c) + 1}. ${c.title}. `), c.log)),
      h('h2', 'Who is who'),
      ...PEOPLE.filter(p => p[1] <= n).map(p => h('p', h('b', `${p[0]}. `), p[2])),
      n < CHAPTERS.length ? h('p', 'More names turn up as the story goes on.') : null,
    ])
  }
  function workshop() {
    const d = app.save.data
    show([h('h2', `Workshop: ${d.credits} credits`), back(), h('div.sk-grid', UPGRADES.map(u => {
      const lvl = d.up[u.id] || 0, cost = u.costs[lvl]
      return btn(`${u.name} ${'●'.repeat(lvl)}${'○'.repeat(u.costs.length - lvl)}`, cost === undefined ? `${u.text} Maxed.` : `${u.text} ${cost} credits`, () => {
        d.credits -= cost; d.up[u.id] = lvl + 1; app.save.commit(); app.upgraded(); ctx.audio.play('power'); workshop()
      }, { off: cost === undefined || d.credits < cost })
    })), h('p', 'Credits come from chapters, street crimes, courier trials and sparks.')])
  }
  function style() {
    const d = app.save.data, set = (key, val) => { d[key] = val; app.save.commit(); app.restyle(); style() }
    const on = v => v ? 'Wearing' : null
    show([h('h2', 'Suit and sky'), back(),
      h('div.sk-grid', COATS.map(c => btn(c.name, c.need(d) ? on((d.coat || 'teal') === c.id) || 'Put it on' : c.how, () => set('coat', c.id), { off: !c.need(d) }))),
      h('div.sk-grid', [['auto', 'Follow the story', 'The hour each chapter calls for'], ['evening', 'Evening', 'Always golden hour'], ['night', 'Night', 'Lit windows and stars'], ['rain', 'Rain', 'Wet streets and lightning']].map(([id, name, sub]) => btn(name, (d.sky || 'auto') === id ? 'Chosen' : sub, () => set('sky', id)))),
      d.best ? h('p', `Best combo: ${d.best} hits. People rescued: ${d.rescues || 0}.`) : null,
    ])
  }
  function howto() {
    const dev = ctx.input.device
    const k = dev === 'touch' ? { move: 'the left stick', swing: 'hold Swing', jump: 'Jump', strike: 'Strike', dodge: 'Dodge', tether: 'Tether', look: 'drag on the right side' }
      : dev === 'pad' ? { move: 'the left stick', swing: 'hold RT', jump: 'A', strike: 'X', dodge: 'B', tether: 'Y', look: 'right stick' }
        : { move: 'WASD or arrows', swing: 'hold Shift', jump: 'Space', strike: 'J or click', dodge: 'K', tether: 'E', look: 'mouse (or Z and X)' }
    show([h('h2', 'How to move'), back(),
      h('p', `Move with ${k.move}. Look with ${k.look}.`),
      h('p', `Swing: ${k.swing}. Let go while rising for a speed boost. Keep holding to chain swings.`),
      h('p', `Walls: push into one to run up it, or brush one at speed to run along it and fling off the corner. ${k.tether}: zip to a ledge you are looking at, then ${k.jump} to fling off. With no ledge in sight, ${k.tether} in the air is a quick dash.`),
      h('p', `Slingshot: hold ${k.jump} on the ground, then release. Dive: hold ${k.dodge} in the air.`),
      h('p', `Fights: ${k.strike} lunges and hits. ${k.dodge} when the warning ring closes. ${k.tether} yanks an enemy, and ties up a dazed one.`),
      h('p', `From high up, ${k.strike} slams down. ${k.tether} a glowing canister to hurl it.`),
      h('p', `Tap ${k.dodge} in open air for a trick. Catch falling people, or ride a runaway van and break its engine.`),
      h('p', `Full teal Flow bar: hold ${k.strike} to release a Pulse.`),
    ])
  }
  function complete(ch, pay, next) {
    const d = app.save.data
    show([
      h('h2', `Delivered: ${ch.title}`),
      h('p', `+${pay} credits. You have ${d.credits}.`),
      next != null ? btn(`Next: ${CHAPTERS[next].title}`, CHAPTERS[next].blurb, () => { close(); app.story(next, 0) }, { primary: true, sound: 'confirm' }) : h('p', 'Port Verity is lit, and it is staying lit. That was the last chapter. The city is yours: trials, sparks and crimes are waiting, and Hard and Brutal pay more.'),
      btn('Workshop', 'Spend your pay', workshop),
      btn('Free roam', null, () => { close(); app.roam() }, { primary: next == null }),
    ])
  }
  return { title, workshop, complete, close, get open() { return !!box } }
}
