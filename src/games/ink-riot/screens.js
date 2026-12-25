// Menus, results and the in-fight readout, as DOM over the canvas.
import { TOUR, ARENAS, ARENA_IDS, INKS, HATS, WEAPONS } from './data.js'
import { CAST, STORY, ENDING } from './story.js'

const CSS = `
.ik { position:absolute; inset:0; pointer-events:none; color:#f6f3ea; font-family:ui-rounded, system-ui, sans-serif; }
.ik button { font-family:inherit; }
.ik-screen { position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; gap:10px; overflow-y:auto; pointer-events:auto; -webkit-overflow-scrolling:touch;
  padding:calc(var(--st) + 10px) calc(var(--sr) + 16px) calc(var(--sb) + 24px) calc(var(--sl) + 16px); background:linear-gradient(rgba(10,8,22,.55), rgba(10,8,22,.82)); }
.ik-screen > :first-child { margin-top:auto; } .ik-screen > :nth-last-child(1) { margin-bottom:auto; }
.ik-screen > * { flex:none; }
.ik-title { margin:0; font-size:clamp(34px, 9vmin, 76px); font-weight:900; letter-spacing:.04em; transform:rotate(-2deg); text-shadow:0 4px 0 #14101f, -3px 0 0 #38d6ff, 3px 0 0 #ff6b5e; }
.ik h2 { margin:0; font-size:26px; font-weight:900; text-shadow:0 3px 0 #14101f; }
.ik p { margin:0; opacity:.85; text-align:center; max-width:60ch; font-size:14px; }
.ik-row { display:flex; flex-wrap:wrap; gap:10px; justify-content:center; align-items:center; }
.ik .ik-btn { background:rgba(24,20,44,.92); border:2px solid #f6f3ea55; color:#f6f3ea; border-radius:14px; padding:8px 18px; min-height:44px; font-size:16px; font-weight:700; }
.ik .ik-btn:focus-visible, .ik .ik-btn:hover { border-color:#fff; outline:none; }
.ik .ik-btn[aria-pressed=true] { background:#f6f3ea; color:#14101f; }
.ik .ik-btn.go { background:#ff6b5e; border-color:#ffd2cc; color:#1a0b12; font-size:19px; }
.ik .ik-btn:disabled { opacity:.38; }
.ik .ik-card { width:min(29vw, 220px); min-height:112px; display:grid; gap:4px; align-content:center; text-align:center; border-bottom-width:6px; }
.ik .ik-card b { font-size:clamp(19px, 3.4vmin, 26px); } .ik .ik-card span { font-size:12px; opacity:.8; font-weight:500; }
.ik-pages { display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:8px; width:min(640px, 100% - 104px); }
@media (max-width:520px) { .ik-pages { width:100%; } }
/* Wide screens: one column for each world, its boss at the bottom. */
@media (min-width:720px) { .ik-pages { grid-template-columns:repeat(7, minmax(0, 1fr)); grid-template-rows:repeat(3, auto); grid-auto-flow:column; gap:6px; width:min(1040px, 100% - 112px); } .ik .ik-page { padding:5px 7px; font-size:12px; } }
.ik .ik-page b { overflow-wrap:anywhere; }
.ik .ik-page { display:grid; gap:2px; text-align:left; padding:6px 10px; font-size:13px; line-height:1.2; min-width:0; } .ik .ik-page i { font-style:normal; color:#ffd23f; letter-spacing:2px; font-size:13px; }
.ik .ik-page.boss { border-color:#ff6b5e99; }
.ik-say { display:flex; gap:14px; align-items:center; width:min(620px, 100%); box-sizing:border-box; background:rgba(24,20,44,.94); border:2px solid #f6f3ea55; border-radius:16px; padding:12px 16px; text-align:left; animation:ik-in .18s ease-out; }
.ik-say p { text-align:left; font-size:clamp(14px, 2.6vmin, 17px); opacity:1; line-height:1.35; max-width:none; } .ik-say b { display:block; font-size:13px; letter-spacing:.04em; margin-bottom:3px; }
.ik-face { flex:none; width:52px; height:52px; border-radius:50%; border:4px solid #14101f; position:relative; box-shadow:0 3px 0 #14101f; }
.ik-face.drop { border-radius:50% 50% 50% 50% / 68% 68% 36% 36%; }
.ik-face::before, .ik-face::after { content:''; position:absolute; top:19px; width:8px; height:8px; border-radius:50%; background:#14101f; }
.ik-face::before { left:15px; } .ik-face::after { left:31px; }
.ik-face.angry::before { height:5px; border-radius:1px 1px 5px 5px; transform:rotate(22deg); } .ik-face.angry::after { height:5px; border-radius:1px 1px 5px 5px; transform:rotate(-22deg); }
.ik-step { font-size:12px; opacity:.6; }
@keyframes ik-in { from { transform:translateY(8px); opacity:0 } }
.ik-swatch { display:inline-block; width:16px; height:16px; border-radius:50%; margin-right:6px; vertical-align:-2px; border:2px solid #14101f; }
.ik-hud { position:absolute; top:calc(var(--st) + 8px); left:calc(var(--sl) + 12px); display:flex; gap:8px; }
.ik-chip { background:rgba(14,11,28,.7); border-radius:10px; padding:4px 10px 6px; min-width:112px; font-size:12px; font-weight:700; border-left:5px solid; }
.ik-bar { height:7px; border-radius:4px; background:#0006; overflow:hidden; margin:3px 0; } .ik-bar i { display:block; height:100%; }
.ik-top { position:absolute; top:calc(var(--st) + 8px); left:50%; transform:translateX(-50%); text-align:center; font-weight:900; font-size:15px; background:rgba(14,11,28,.62); border-radius:10px; padding:3px 14px; white-space:nowrap; }
.ik-boss { width:min(360px, 40vw); margin-top:3px; }
.ik-meter { height:5px; border-radius:3px; background:#0006; overflow:hidden; margin-top:4px; } .ik-meter i { display:block; height:100%; background:#c58bff; }
.ik-ready { color:#e2c4ff; animation:ik-blink .5s steps(2) infinite; } @keyframes ik-blink { 50% { opacity:.45 } }
.ik-banner { position:absolute; top:30%; left:0; right:0; text-align:center; font-size:clamp(34px, 8vw, 72px); font-weight:900; transform:rotate(-2deg); text-shadow:0 5px 0 #14101f, 0 0 24px #0008; animation:ik-pop .25s ease-out; }
.ik-hint { position:absolute; left:50%; transform:translateX(-50%); top:calc(var(--st) + 66px); background:rgba(14,11,28,.8); border-radius:10px; padding:6px 14px; font-size:13px; white-space:nowrap; }
@keyframes ik-pop { from { transform:scale(1.7) rotate(-2deg); opacity:0 } }
@media (max-height:420px) { .ik-screen { gap:7px; } .ik .ik-card { min-height:92px; } .ik .ik-page { min-height:40px; } }
`

function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag)
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v)
    else if (k === 'class') n.className = v
    else if (k === 'style') n.style.cssText = v
    else if (v !== false && v != null) n.setAttribute(k, v === true ? '' : v)
  }
  n.append(...kids.flat(Infinity).filter(k => k != null && k !== false))
  return n
}
const stars = n => '★'.repeat(n) + '☆'.repeat(3 - n)

export class Screens {
  /** act: what the buttons do, supplied by the game. */
  constructor(ctx, act) {
    this.ctx = ctx; this.act = act
    this.root = el('div', { class: 'ik' })
    this.hud = el('div')
    this.layer = el('div')
    this.root.append(el('style', {}, CSS), this.hud, this.layer)
    ctx.ui.append(this.root)
    this.name = null
    this.last = ''
  }

  btn(label, fn, props = {}) {
    return el('button', { ...props, class: 'ik-btn ' + (props.class || ''), onclick: () => { this.ctx.audio.play(props.sound || 'click'); fn() } }, label)
  }

  show(name, extra) {
    const same = this.name === name
    const old = this.layer.firstChild, scroll = same && old ? old.scrollTop : 0
    const focused = same && old ? [...old.querySelectorAll('button')].indexOf(document.activeElement) : -1
    this.name = name; this.extra = extra
    const screen = el('div', { class: 'ik-screen hit' }, this[name](extra))
    this.layer.replaceChildren(screen)
    screen.scrollTop = scroll
    if (this.ctx.input.device !== 'touch') {
      const target = focused >= 0 ? screen.querySelectorAll('button')[focused] : screen.querySelector('[data-first]')
      if (target) target.focus()
    }
  }
  redraw() { if (this.name) this.show(this.name, this.extra) }
  hide() { this.name = null; this.layer.replaceChildren() }

  home() {
    const d = this.ctx.save.data, pages = d.stars.filter(Boolean).length
    const card = (title, note, fn, first) => this.btn([el('b', {}, title), el('span', {}, note)], fn, { class: 'ik-card', 'data-first': first })
    const players = n => this.btn(n === 1 ? '1 player' : '2 players', () => { d.players = n; this.ctx.save.commit(); this.redraw() }, { 'aria-pressed': String(d.players === n) })
    return [
      el('h1', { class: 'ik-title' }, 'INK RIOT'),
      el('div', { class: 'ik-row' },
        card('Tour', `${pages} of ${TOUR.length} pages${d.players === 2 ? ', together' : ''}`, () => this.show('tour'), true),
        card('Brawl', d.players === 2 ? 'Fight each other' : 'Rounds against the computer', () => this.show('brawl')),
        card('Survival', d.wave ? `Best wave ${d.wave}` : 'How long can you last?', () => this.show('survival'))),
      el('div', { class: 'ik-row' }, players(1), players(2), this.btn('Ink and hats', () => this.show('style')), this.btn('All games', () => this.ctx.exit())),
      el('p', {}, this.help(d.players)),
    ]
  }

  help(players) {
    const dev = this.ctx.input.device
    const extra = ' Flick a direction twice to dash. Hold down to guard, and guard at the last moment to parry. Down and Hit in the air is a dive. Fill the purple bar by fighting, then Burst.'
    if (dev === 'touch') return (players === 2 ? 'Each player takes one half of the screen: stick to move, Hit, Jump, and Throw.' : 'Stick to move and aim. Hit, Jump twice for a double jump, and Throw your weapon (a flying kick with empty hands).') + extra
    if (dev === 'pad') return 'Stick to move and aim, A jumps, X hits, B throws, LB bursts.' + extra
    return (players === 2 ? 'Player 1: A D move, W jump, F hit, G throw, H burst. Player 2: arrows, comma hits, full stop throws, slash bursts.' : 'A D or arrows move, W or Space jumps, J hits, K throws or kicks, L bursts. Hold up or down to aim.') + extra
  }

  tour() {
    const d = this.ctx.save.data
    return [
      el('h2', {}, d.players === 2 ? 'Tour, two players together' : 'Tour'),
      el('div', { class: 'ik-pages' }, TOUR.map((t, i) => this.btn([el('b', {}, `${i + 1}. ${t.name}`), el('i', {}, i < d.unlocked ? stars(d.stars[i]) : 'Locked')], () => this.act.tour(i, true),
        { class: 'ik-page' + (t.boss ? ' boss' : ''), disabled: i >= d.unlocked, 'data-first': i === Math.min(d.unlocked, TOUR.length) - 1 }))),
      el('div', { class: 'ik-row' }, this.btn('Back', () => this.show('home'), { sound: 'back' }), this.btn(d.story === false ? 'Story: off' : 'Story: on', () => { d.story = d.story === false; this.ctx.save.commit(); this.redraw() }, { 'aria-pressed': String(d.story !== false) })),
    ]
  }

  /** The talk before a page: one line at a time. o: { i, n, done } */
  story(o) {
    const lines = STORY[o.i].intro, n = o.n || 0, [who, text] = lines[n], c = CAST[who], last = n === lines.length - 1
    return [
      o.i % 3 === 0 && n === 0 ? el('span', { class: 'ik-step', style: 'letter-spacing:.14em;text-transform:uppercase;opacity:.8' }, `World ${o.i / 3 + 1} · ${ARENAS[TOUR[o.i].arena].name}`) : null,
      el('h2', {}, `Page ${o.i + 1}: ${TOUR[o.i].name}`),
      this.say(c, text),
      el('div', { class: 'ik-row' },
        this.btn(last ? 'Fight!' : 'Next', () => last ? o.done() : this.show('story', { ...o, n: n + 1 }), { class: 'go', 'data-first': true, sound: last ? 'confirm' : 'click' }),
        last ? null : this.btn('Skip', () => o.done(), { sound: 'back' }),
        el('span', { class: 'ik-step' }, `${n + 1} of ${lines.length}`)),
    ]
  }

  say(c, text) {
    return el('div', { class: 'ik-say' }, el('div', { class: 'ik-face' + (c.shape ? ' ' + c.shape : '') + (c.angry ? ' angry' : ''), style: `background:${c.color}` }), el('div', {}, el('b', { style: `color:${c.color}` }, c.name), el('p', {}, text)))
  }

  /** After the last page. o: { n, done } */
  ending(o) {
    const n = o.n || 0, last = n === ENDING.length - 1
    return [
      el('h2', {}, last ? 'The End' : 'Morning'),
      el('div', { class: 'ik-say' }, el('p', {}, ENDING[n])),
      el('div', { class: 'ik-row' }, this.btn(last ? 'Close the notebook' : 'Next', () => last ? o.done() : this.show('ending', { ...o, n: n + 1 }), { class: 'go', 'data-first': true })),
    ]
  }

  arenaRow(value, set, random = true) {
    const ids = random ? ['random', ...ARENA_IDS] : ARENA_IDS
    return el('div', { class: 'ik-row' }, ids.map(id => this.btn(id === 'random' ? 'Any page' : ARENAS[id].name, () => { set(id); this.ctx.save.commit(); this.redraw() }, { 'aria-pressed': String(value === id) })))
  }

  brawl() {
    const d = this.ctx.save.data, b = d.brawl
    const min = d.players === 2 ? 0 : 1, cpus = Math.max(min, b.cpus)
    const pick = (label, value, now, key) => this.btn(label, () => { b[key] = value; this.ctx.save.commit(); this.redraw() }, { 'aria-pressed': String(now === value) })
    return [
      el('h2', {}, 'Brawl'),
      el('div', { class: 'ik-row' }, el('span', {}, 'Computer fighters'), [0, 1, 2, 3].filter(n => n >= min && n <= 4 - d.players).map(n => pick(String(n), n, Math.min(cpus, 4 - d.players), 'cpus'))),
      el('div', { class: 'ik-row' }, el('span', {}, 'First to'), [3, 5, 8].map(n => pick(`${n} wins`, n, b.target, 'target'))),
      this.arenaRow(b.arena, v => { b.arena = v }),
      el('div', { class: 'ik-row' }, this.btn('Back', () => this.show('home'), { sound: 'back' }), this.btn('Fight!', () => this.act.brawl(), { class: 'go', 'data-first': true, sound: 'confirm' })),
    ]
  }

  survival() {
    const d = this.ctx.save.data
    return [
      el('h2', {}, d.players === 2 ? 'Survival, two players together' : 'Survival'),
      el('p', {}, `Waves keep coming, with a boss every fifth. You get some health back between them.${d.wave ? ` Your best: wave ${d.wave}.` : ''}`),
      this.arenaRow(d.survivalArena, v => { d.survivalArena = v }, false),
      el('div', { class: 'ik-row' }, this.btn('Back', () => this.show('home'), { sound: 'back' }), this.btn('Start', () => this.act.survival(), { class: 'go', 'data-first': true, sound: 'confirm' })),
    ]
  }

  style() {
    const d = this.ctx.save.data, pages = d.stars.filter(Boolean).length
    const item = (x, i, key) => this.btn([x.color && el('i', { class: 'ik-swatch', style: `background:${x.color}` }), x.need > pages ? `${x.name} (${x.need} pages)` : x.name],
      () => { d[key] = i; this.ctx.save.commit(); this.redraw() }, { 'aria-pressed': String(d[key] === i), disabled: x.need > pages, 'data-first': key === 'ink' && i === d.ink })
    return [
      el('h2', {}, 'Ink and hats'), el('p', {}, 'Clear tour pages to unlock more.'),
      el('div', { class: 'ik-row' }, INKS.map((x, i) => item(x, i, 'ink'))),
      el('div', { class: 'ik-row' }, HATS.map((x, i) => item(x, i, 'hat'))),
      this.btn('Back', () => this.show('home'), { sound: 'back' }),
    ]
  }

  results(r) {
    return [
      el('h1', { class: 'ik-title' }, r.title),
      r.stars ? el('h2', { style: 'color:#ffd23f;letter-spacing:6px' }, stars(r.stars)) : null,
      r.lines.map(l => el('p', {}, l)),
      el('div', { class: 'ik-row' }, r.buttons.map((b, i) => this.btn(b[0], b[1], { class: i === 0 ? 'go' : '', 'data-first': i === 0 }))),
    ]
  }

  // ---------------- in the fight
  clearHud() { this.hud.replaceChildren(); this.last = ''; this.bannerEl = null; this.hintEl = null }

  updateHud(match) {
    if (!match) return
    const humans = match.humans, boss = match.world.fighters.find(f => f.boss && !f.dead)
    const ammo = f => { const w = WEAPONS[f.weapon]; return w.ammo ? `${w.name} ×${f.ammo}` : w.name }
    const key = humans.map(f => `${Math.ceil(f.hp)}|${f.weapon}|${f.ammo}|${Math.floor(f.meter / 4)}`).join(';') + match.label + (boss ? Math.ceil(boss.hp) : '')
    if (key === this.last) return
    this.last = key
    const bar = (f, c) => el('div', { class: 'ik-bar' }, el('i', { style: `width:${Math.max(0, f.hp / f.maxHp * 100)}%;background:${c}` }))
    this.hud.querySelectorAll('.ik-hud, .ik-top').forEach(n => n.remove())
    this.hud.append(
      el('div', { class: 'ik-hud' }, humans.map(f => el('div', { class: 'ik-chip', style: `border-color:${f.color}` }, f.name, bar(f, f.color), f.dead ? 'Out' : ammo(f), el('div', { class: 'ik-meter' }, el('i', { style: `width:${f.meter}%` })),
        f.meter >= 100 && !f.dead ? el('div', { class: 'ik-ready' }, this.ctx.input.device === 'touch' ? 'Tap Burst!' : `Burst: ${this.ctx.input.hint(match.humanCount === 2 ? `p${f.slot + 1}burst` : 'burst')}`) : null))),
      el('div', { class: 'ik-top' }, match.label, boss ? el('div', { class: 'ik-boss' }, boss.boss, bar(boss, boss.color)) : null))
  }

  banner(text, color = '#f6f3ea', time = 1.1) {
    if (this.bannerEl) this.bannerEl.remove()
    this.bannerEl = el('div', { class: 'ik-banner', style: `color:${color}` }, text)
    this.bannerLeft = time
    this.hud.append(this.bannerEl)
  }
  hint(text, time = 6) {
    if (this.hintEl) this.hintEl.remove()
    this.hintEl = el('div', { class: 'ik-hint' }, text); this.hintLeft = time
    this.hud.append(this.hintEl)
  }
  tick(dt) {
    if (this.bannerEl && (this.bannerLeft -= dt) <= 0) { this.bannerEl.remove(); this.bannerEl = null }
    if (this.hintEl && (this.hintLeft -= dt) <= 0) { this.hintEl.remove(); this.hintEl = null }
  }
}
